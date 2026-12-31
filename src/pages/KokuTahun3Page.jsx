import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileStack,
  Info,
  Loader2,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  CATEGORIES,
  MASA_PRESETS_TAHUN3,
  SCHOOL_INFO,
  TAHUN3_MAX_STUDENTS,
  UNITS_TAHUN3,
  formatTarikhDMY,
  getHariFromDate,
  getTodayLocalIso,
  getUnitMeta,
} from '../data/sksjData';
import { fetchTahun3UnitAttendance } from '../services/api';
import {
  exportAttendanceUnitPdf,
  exportRphCompilationPdf,
  exportRphSinglePdf,
} from '../utils/pdfEngine';
import { exportAttendanceExcel } from '../utils/exportExcel';
import {
  UNIT_SHORT_BUTTON_LABEL,
  getCategoryVisual,
  normalizeMasa,
  shortDateDDMM,
} from '../utils/unitUiHelpers';
import { useConfirm } from '../components/ConfirmDialog';
import {
  SaveActionHint,
  SaveFeedbackBanner,
  SaveSubmitButton,
  ensureMinProgressDuration,
  formatSaveTime,
} from '../components/SaveProgressBanner';
import KehadiranTopRefreshOverlay from '../components/KehadiranTopRefreshOverlay';

const DEFAULT_MASA = MASA_PRESETS_TAHUN3[0];
const T3_PDF_OPTIONS = { cohortLabel: 'Kokurikulum Tahun 3', filePrefix: 'T3' };

function hasAnyTakwimDates(takwimObj) {
  if (!takwimObj) return false;
  return CATEGORIES.some((c) =>
    (takwimObj[c.id] || []).some((item) => Boolean(String(item?.tarikh || '').trim()))
  );
}

export default function KokuTahun3Page({
  db,
  t3Db,
  loadingT3,
  isAppRefreshing = false,
  sidebarRefreshSeq = 0,
  onReloadTahun3,
  onSaveAction,
  onNavigate,
  showToast,
  onDirtyChange,
}) {
  const confirm = useConfirm();
  const tetapan = db?.tetapan || {};
  const minP = Math.min(15, Math.max(1, Number(tetapan.min_perjumpaan || 12)));
  const maxP = Math.min(15, Math.max(minP, Number(tetapan.max_perjumpaan || 15)));
  const defaultPkKoku = tetapan.pk_koku || SCHOOL_INFO.pkKoku;

  const defaultUnit = UNITS_TAHUN3[0].nama;
  const [activeTab, setActiveTab] = useState('kehadiran'); // 'kehadiran' | 'rph'
  const [selectedUnit, setSelectedUnit] = useState(defaultUnit);

  // --- Kehadiran state ---
  const [tableMode, setTableMode] = useState('sesi'); // 'sesi' | 'matriks'
  const [selectedP, setSelectedP] = useState(1);
  const [query, setQuery] = useState('');
  const [unitDetail, setUnitDetail] = useState(null);
  const [loadingUnit, setLoadingUnit] = useState(false);
  const [loadingFresh, setLoadingFresh] = useState(false);
  const [unitError, setUnitError] = useState('');
  const [refreshingAll, setRefreshingAll] = useState(false);
  const [exportingType, setExportingType] = useState('');
  const fetchSeqRef = useRef(0);
  const prevSidebarRefreshSeqRef = useRef(sidebarRefreshSeq);

  // --- RPH state ---
  const [rphPerjumpaan, setRphPerjumpaan] = useState(1);
  const [rphResetTick, setRphResetTick] = useState(0);
  const [savingRph, setSavingRph] = useState(false);
  const [deletingRph, setDeletingRph] = useState(false);
  const [exportingRphPdf, setExportingRphPdf] = useState(false);
  const [isRphDirty, setIsRphDirty] = useState(false);
  const isRphDirtyRef = useRef(false);
  const activeRphKeyRef = useRef(`${defaultUnit}__1__0`);
  const [rphFeedback, setRphFeedback] = useState({ status: 'idle' });
  const [rphForm, setRphForm] = useState({
    tarikh: getTodayLocalIso(),
    masa: DEFAULT_MASA,
    tempat: '',
    kehadiranAhli: '',
    kehadiranGuru: '',
    tajuk: '',
    objektif: '',
    aktiviti: '',
    pikebm: 'DILAKSANAKAN',
    refleksi: '',
    disediakanOleh: '',
    disahkanOleh: defaultPkKoku,
  });

  useEffect(() => {
    isRphDirtyRef.current = isRphDirty;
    onDirtyChange?.(activeTab === 'rph' && isRphDirty);
  }, [activeTab, isRphDirty, onDirtyChange]);

  useEffect(() => {
    return () => onDirtyChange?.(false);
  }, [onDirtyChange]);

  const unitMeta = getUnitMeta(selectedUnit) || UNITS_TAHUN3[0];
  const catVisual = getCategoryVisual(unitMeta.kategori);
  const CatIcon = catVisual.icon;

  // Kongsi takwim dengan Tahap 2 apabila Takwim Tahun 3 belum mempunyai tarikh sendiri
  const effectiveTakwim = useMemo(() => {
    if (hasAnyTakwimDates(t3Db?.takwim)) return t3Db.takwim;
    return db?.takwim || t3Db?.takwim || {};
  }, [t3Db?.takwim, db?.takwim]);

  const unitTakwimRows = useMemo(() => {
    const catList = effectiveTakwim?.[unitMeta.kategori] || [];
    const map = {};
    catList.forEach((item) => {
      map[Number(item.perjumpaan)] = item;
    });
    return map;
  }, [effectiveTakwim, unitMeta.kategori]);

  const unitSessionCounts = useMemo(() => {
    const map = {};
    (t3Db?.kehadiranSesi || []).forEach((s) => {
      if (!s.Unit) return;
      map[s.Unit] = (map[s.Unit] || 0) + 1;
    });
    return map;
  }, [t3Db?.kehadiranSesi]);

  const loadUnitDetail = useCallback(
    async (unitName, fresh = false, autoSelectLatest = false) => {
      if (!t3Db) return { ok: false, error: 'Data Koku Tahun 3 belum dimuatkan.' };
      const seq = ++fetchSeqRef.current;
      const startedAt = Date.now();
      setLoadingUnit(true);
      setLoadingFresh(Boolean(fresh));
      setUnitError('');
      try {
        const data = await fetchTahun3UnitAttendance(unitName, fresh, t3Db);
        if (fresh) await ensureMinProgressDuration(startedAt, 420);
        if (seq !== fetchSeqRef.current) return { ok: false, stale: true };
        setUnitDetail(data);
        if (autoSelectLatest) {
          const executed = (data?.sessions || [])
            .map((s) => Number(s.Perjumpaan))
            .filter((n) => n >= 1 && n <= maxP)
            .sort((a, b) => b - a);
          setSelectedP(Math.min(maxP, Math.max(1, executed[0] || 1)));
        } else {
          setSelectedP((prev) => Math.min(maxP, Math.max(1, prev)));
        }
        return { ok: true, data };
      } catch (err) {
        if (seq !== fetchSeqRef.current) return { ok: false, stale: true };
        setUnitDetail(null);
        const msg = err?.message || 'Gagal memuatkan data kehadiran Koku Tahun 3.';
        setUnitError(msg);
        return { ok: false, error: msg };
      } finally {
        if (seq === fetchSeqRef.current) {
          setLoadingUnit(false);
          setLoadingFresh(false);
        }
      }
    },
    [t3Db, maxP]
  );

  const t3Loaded = Boolean(t3Db);
  const t3SheetId = t3Db?.kehadiranMeta?.sheetId || '';
  const t3SessionCount = t3Db?.kehadiranSesi?.length || 0;
  const t3MuridCount = t3Db?.murid?.length || 0;
  const prevSelectedUnitRef = useRef(selectedUnit);
  const skipEffectReloadRef = useRef(false);
  const exportingUnitRef = useRef(false);
  const exportingRphRef = useRef(false);

  useEffect(() => {
    if (!t3Loaded) return;
    const unitChanged = prevSelectedUnitRef.current !== selectedUnit;
    prevSelectedUnitRef.current = selectedUnit;
    if (!unitChanged && skipEffectReloadRef.current) {
      skipEffectReloadRef.current = false;
      return;
    }
    if (unitChanged) {
      setQuery('');
      setUnitDetail(null);
    }
    loadUnitDetail(selectedUnit, false, unitChanged || !unitDetail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedUnit, t3Loaded, t3SheetId, t3SessionCount, t3MuridCount]);

  useEffect(() => {
    if (sidebarRefreshSeq === prevSidebarRefreshSeqRef.current) return;
    prevSidebarRefreshSeqRef.current = sidebarRefreshSeq;
    if (t3Loaded) {
      skipEffectReloadRef.current = true;
      loadUnitDetail(selectedUnit, true, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sidebarRefreshSeq]);

  const handleManualRefresh = async () => {
    const startedAt = Date.now();
    const targetUnit = selectedUnit;
    setRefreshingAll(true);
    skipEffectReloadRef.current = true;
    try {
      const detailRes = await loadUnitDetail(targetUnit, true, false);
      const reloadRes = onReloadTahun3 ? await onReloadTahun3(true) : true;
      await ensureMinProgressDuration(startedAt, 450);
      if (detailRes?.stale) return;
      if (!detailRes?.ok) {
        showToast?.(detailRes?.error || 'Gagal mengemas kini data Koku Tahun 3.', 'error');
        return;
      }
      if (onReloadTahun3 && !reloadRes) return;
      showToast?.(`Data Koku Tahun 3 (${targetUnit}) telah dikemas kini.`, 'success');
    } catch (err) {
      showToast?.(err?.message || 'Gagal mengemas kini data Koku Tahun 3.', 'error');
    } finally {
      setRefreshingAll(false);
    }
  };

  const activeUnitDetail = unitDetail && unitDetail.unit === selectedUnit ? unitDetail : null;
  const kehadiranMeta = t3Db?.kehadiranMeta || {};
  const isExternalConnected = Boolean(
    kehadiranMeta.connected || activeUnitDetail?.source === 'external_sheet'
  );
  const sheetDirectUrl =
    activeUnitDetail?.sheetUrl ||
    kehadiranMeta.unitLinks?.[selectedUnit]?.url ||
    kehadiranMeta.sheetUrl ||
    tetapan.kehadiran_t3_sheet_url ||
    '';

  const sessions = useMemo(() => {
    const list =
      activeUnitDetail?.sessions || (t3Db?.kehadiranSesi || []).filter((s) => s.Unit === selectedUnit);
    return [...list].sort((a, b) => Number(a.Perjumpaan) - Number(b.Perjumpaan));
  }, [activeUnitDetail, t3Db?.kehadiranSesi, selectedUnit]);

  const sessionMap = useMemo(() => {
    const map = {};
    sessions.forEach((s) => {
      map[Number(s.Perjumpaan)] = s;
    });
    return map;
  }, [sessions]);

  const unitStudentsFallback = useMemo(() => {
    return (t3Db?.murid || [])
      .filter(
        (m) =>
          m.Unit_Beruniform === selectedUnit ||
          m.Kelab_Persatuan === selectedUnit ||
          m.Sukan_Permainan === selectedUnit
      )
      .sort((a, b) => `${a.Kelas || ''} ${a.Nama || ''}`.localeCompare(`${b.Kelas || ''} ${b.Nama || ''}`));
  }, [t3Db?.murid, selectedUnit]);

  const matrix = useMemo(() => {
    if (activeUnitDetail?.matrix && activeUnitDetail.matrix.length > 0) {
      return activeUnitDetail.matrix;
    }
    return unitStudentsFallback.map((m) => ({
      Key_ID: `${m.ID_Murid}__T3_${selectedUnit}`,
      ID_Murid: m.ID_Murid,
      Nama: m.Nama,
      Kelas: m.Kelas,
      Kategori: unitMeta.kategori,
      Unit: selectedUnit,
      P1: '', P2: '', P3: '', P4: '', P5: '', P6: '', P7: '', P8: '', P9: '', P10: '',
      P11: '', P12: '', P13: '', P14: '', P15: '',
      Jumlah_Hadir: 0,
      Jumlah_Sesi: 0,
      Peratus: 0,
    }));
  }, [activeUnitDetail, unitStudentsFallback, selectedUnit, unitMeta.kategori]);

  const teachers = activeUnitDetail?.teachers || [];
  const activeSession = sessionMap[selectedP] || null;
  const activeTakwim = unitTakwimRows[selectedP] || null;

  const filteredMatrix = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return matrix;
    return matrix.filter((r) =>
      `${r.Nama || ''} ${r.Kelas || ''} ${r.ID_Murid || ''}`.toLowerCase().includes(q)
    );
  }, [matrix, query]);

  // --- RPH Computed Data ---
  const unitRphs = useMemo(() => {
    return (t3Db?.rph || [])
      .filter((r) => r.Unit === selectedUnit)
      .sort((a, b) => Number(a.Perjumpaan) - Number(b.Perjumpaan));
  }, [t3Db?.rph, selectedUnit]);

  const existingRph = useMemo(
    () => unitRphs.find((r) => Number(r.Perjumpaan) === Number(rphPerjumpaan)),
    [unitRphs, rphPerjumpaan]
  );

  const linkedRphAttendance = useMemo(() => {
    const fromDetail = sessions.find((s) => Number(s.Perjumpaan) === Number(rphPerjumpaan));
    if (fromDetail) return fromDetail;
    return (t3Db?.kehadiranSesi || []).find(
      (s) => s.Unit === selectedUnit && Number(s.Perjumpaan) === Number(rphPerjumpaan)
    );
  }, [sessions, t3Db?.kehadiranSesi, selectedUnit, rphPerjumpaan]);

  const linkedRphTakwim = unitTakwimRows[rphPerjumpaan] || null;

  useEffect(() => {
    const nextKey = `${selectedUnit}__${rphPerjumpaan}__${rphResetTick}`;
    const keyChanged = activeRphKeyRef.current !== nextKey;
    if (!keyChanged && isRphDirtyRef.current) return;
    activeRphKeyRef.current = nextKey;

    const attendanceAhli = linkedRphAttendance
      ? `${linkedRphAttendance.Hadir_Murid}/${linkedRphAttendance.Jumlah_Murid}`
      : '';
    const attendanceGuru = linkedRphAttendance?.Jumlah_Guru || '';
    const fallbackDate =
      linkedRphAttendance?.Tarikh || linkedRphTakwim?.tarikh || getTodayLocalIso();

    if (existingRph) {
      const attTime = linkedRphAttendance?.Kemaskini ? Date.parse(linkedRphAttendance.Kemaskini) : NaN;
      const rphTime = existingRph?.Kemaskini ? Date.parse(existingRph.Kemaskini) : NaN;
      const attendanceIsNewer =
        Boolean(linkedRphAttendance) &&
        !Number.isNaN(attTime) &&
        (Number.isNaN(rphTime) || attTime > rphTime);

      setRphForm({
        tarikh: existingRph.Tarikh || fallbackDate,
        masa: normalizeMasa(existingRph.Masa || linkedRphAttendance?.Masa, DEFAULT_MASA),
        tempat: existingRph.Tempat || linkedRphAttendance?.Tempat || '',
        kehadiranAhli: attendanceIsNewer
          ? attendanceAhli
          : existingRph.Kehadiran_Ahli || attendanceAhli,
        kehadiranGuru: attendanceIsNewer
          ? attendanceGuru || existingRph.Kehadiran_Guru || ''
          : existingRph.Kehadiran_Guru || attendanceGuru,
        tajuk: existingRph.Tajuk || '',
        objektif: existingRph.Objektif || '',
        aktiviti: existingRph.Aktiviti || '',
        pikebm: existingRph.PIKEBM || 'DILAKSANAKAN',
        refleksi: existingRph.Refleksi || '',
        disediakanOleh: existingRph.Disediakan_Oleh || '',
        disahkanOleh: existingRph.Disahkan_Oleh || defaultPkKoku,
      });
    } else {
      setRphForm({
        tarikh: fallbackDate,
        masa: normalizeMasa(linkedRphAttendance?.Masa, DEFAULT_MASA),
        tempat: linkedRphAttendance?.Tempat || '',
        kehadiranAhli: attendanceAhli,
        kehadiranGuru: attendanceGuru,
        tajuk: '',
        objektif: '',
        aktiviti: '',
        pikebm: 'DILAKSANAKAN',
        refleksi: '',
        disediakanOleh: unitRphs[unitRphs.length - 1]?.Disediakan_Oleh || '',
        disahkanOleh: defaultPkKoku,
      });
    }
  }, [selectedUnit, rphPerjumpaan, rphResetTick, existingRph, linkedRphAttendance, linkedRphTakwim, defaultPkKoku, unitRphs]);

  useEffect(() => {
    setRphFeedback({ status: 'idle' });
    isRphDirtyRef.current = false;
    setIsRphDirty(false);
  }, [selectedUnit, rphPerjumpaan]);

  const handleSwitchTab = async (nextTab) => {
    if (nextTab === activeTab || savingRph || deletingRph) return;
    if (activeTab === 'rph' && isRphDirty) {
      const ok = await confirm({
        title: 'Perubahan Belum Disimpan',
        message: 'Anda mempunyai borang RPH Tahun 3 yang belum disimpan. Tukar tab tanpa menyimpan?',
        confirmLabel: 'Tukar Tanpa Simpan',
        cancelLabel: 'Kembali ke Borang',
        variant: 'warning',
      });
      if (!ok) return;
      isRphDirtyRef.current = false;
      setIsRphDirty(false);
      setRphFeedback({ status: 'idle' });
      setRphResetTick((n) => n + 1);
    }
    setActiveTab(nextTab);
  };

  const handleSelectUnit = async (nextUnit) => {
    if (nextUnit === selectedUnit || savingRph || deletingRph) return;
    if (activeTab === 'rph' && isRphDirty) {
      const ok = await confirm({
        title: 'Perubahan Belum Disimpan',
        message: 'Anda mempunyai borang RPH Tahun 3 yang belum disimpan. Tukar unit tanpa menyimpan?',
        confirmLabel: 'Tukar Tanpa Simpan',
        cancelLabel: 'Kembali ke Borang',
        variant: 'warning',
      });
      if (!ok) return;
      isRphDirtyRef.current = false;
      setIsRphDirty(false);
    }
    setSelectedUnit(nextUnit);
  };

  const handleSelectRphPerjumpaan = async (nextP, scrollTop = false) => {
    const pNum = Number(nextP);
    if (pNum === Number(rphPerjumpaan) || savingRph || deletingRph) {
      if (scrollTop) window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (isRphDirty) {
      const ok = await confirm({
        title: 'Perubahan Belum Disimpan',
        message: 'Anda mempunyai borang RPH Tahun 3 yang belum disimpan. Tukar perjumpaan tanpa menyimpan?',
        confirmLabel: 'Tukar Tanpa Simpan',
        cancelLabel: 'Kembali ke Borang',
        variant: 'warning',
      });
      if (!ok) return;
      isRphDirtyRef.current = false;
      setIsRphDirty(false);
    }
    setRphPerjumpaan(pNum);
    if (scrollTop) window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const setRphField = (k, v) => {
    setRphForm((prev) => ({ ...prev, [k]: v }));
    isRphDirtyRef.current = true;
    setIsRphDirty(true);
    setRphFeedback((prev) => (prev.status === 'idle' ? prev : { status: 'idle' }));
  };

  const canExportUnit =
    matrix.length > 0 &&
    !unitError &&
    (!isExternalConnected || Boolean(activeUnitDetail)) &&
    !loadingUnit &&
    !refreshingAll &&
    !loadingT3;

  const handleUnitExport = async (type) => {
    if (exportingUnitRef.current || exportingType || !canExportUnit) return;
    exportingUnitRef.current = true;
    setExportingType(type);
    try {
      if (type === 'pdf') {
        await exportAttendanceUnitPdf(selectedUnit, sessions, matrix, tetapan, null, T3_PDF_OPTIONS);
      } else {
        await exportAttendanceExcel(
          `Kehadiran_T3_${selectedUnit}_${tetapan.sesi || '2027'}`,
          matrix,
          `T3 ${selectedUnit}`
        );
      }
      showToast?.(
        `${type === 'pdf' ? 'PDF' : 'Excel'} Kehadiran Tahun 3 (${selectedUnit}) berjaya dijana.`,
        'success'
      );
    } catch (err) {
      showToast?.(err?.message || 'Gagal menjana fail kehadiran Tahun 3.', 'error');
    } finally {
      exportingUnitRef.current = false;
      setExportingType('');
    }
  };

  const handleSaveRph = async (e) => {
    e.preventDefault();
    if (savingRph || deletingRph || t3Db?.gasUpgradeRequired) return;

    if (
      !String(rphForm.tarikh || '').trim() ||
      !String(rphForm.tempat || '').trim() ||
      !String(rphForm.kehadiranAhli || '').trim() ||
      !String(rphForm.kehadiranGuru || '').trim() ||
      !String(rphForm.tajuk || '').trim() ||
      !String(rphForm.objektif || '').trim() ||
      !String(rphForm.aktiviti || '').trim() ||
      !String(rphForm.refleksi || '').trim() ||
      !String(rphForm.disediakanOleh || '').trim()
    ) {
      const msg =
        'Sila lengkapkan semua medan wajib (Tarikh, Tempat, Kehadiran, Tajuk, Objektif, Aktiviti, Refleksi dan Disediakan Oleh) sebelum menyimpan.';
      setRphFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }

    const startedAt = Date.now();
    const targetUnit = selectedUnit;
    const targetP = Number(rphPerjumpaan);
    setSavingRph(true);
    setRphFeedback({ status: 'saving' });

    try {
      const res = await onSaveAction('saveRphTahun3', {
        data: {
          rphId: existingRph?.RPH_ID,
          unit: targetUnit,
          kategori: unitMeta.kategori,
          perjumpaan: targetP,
          tarikh: rphForm.tarikh,
          hari: getHariFromDate(rphForm.tarikh),
          masa: String(rphForm.masa || '').trim() || DEFAULT_MASA,
          tempat: String(rphForm.tempat || '').trim(),
          kehadiranAhli: String(rphForm.kehadiranAhli || '').trim(),
          kehadiranGuru: String(rphForm.kehadiranGuru || '').trim(),
          tajuk: String(rphForm.tajuk || '').trim(),
          objektif: String(rphForm.objektif || '').trim(),
          aktiviti: String(rphForm.aktiviti || '').trim(),
          pikebm: rphForm.pikebm,
          refleksi: String(rphForm.refleksi || '').trim(),
          disediakanOleh: String(rphForm.disediakanOleh || '').trim(),
          disahkanOleh: String(rphForm.disahkanOleh || '').trim() || defaultPkKoku,
        },
      });

      if (!res || res.ok !== true) {
        throw new Error(res?.error || 'Pengesahan simpan tidak diterima daripada pelayan.');
      }

      await ensureMinProgressDuration(startedAt);
      const savedAt = formatSaveTime(res.timestamp);

      isRphDirtyRef.current = false;
      setIsRphDirty(false);
      setRphFeedback({
        status: 'success',
        perjumpaan: targetP,
        tajuk: String(rphForm.tajuk || '').trim(),
        savedAt,
      });
      showToast(`RPH Tahun 3 (${targetUnit} · P${targetP}) berjaya disimpan.`, 'success');
    } catch (err) {
      const errMsg = err?.message || 'Gagal menyimpan RPH Tahun 3. Sila cuba semula.';
      setRphFeedback({ status: 'error', message: errMsg });
      showToast(errMsg, 'error');
    } finally {
      setSavingRph(false);
    }
  };

  const handleDeleteRph = async () => {
    if (!existingRph || savingRph || deletingRph) return;
    const ok = await confirm({
      title: 'Padam Rekod RPH Tahun 3?',
      message: `Padam RPH Tahun 3 ${selectedUnit} Perjumpaan ${rphPerjumpaan} ("${existingRph.Tajuk}")?`,
      confirmLabel: 'Padam RPH',
      variant: 'danger',
    });
    if (!ok) return;
    setDeletingRph(true);
    try {
      await onSaveAction('deleteRphTahun3', { id: existingRph.RPH_ID });
      isRphDirtyRef.current = false;
      setIsRphDirty(false);
      setRphFeedback({ status: 'idle' });
      showToast(`RPH Tahun 3 Perjumpaan ${rphPerjumpaan} telah dipadam.`, 'success');
    } catch (err) {
      showToast(err?.message || 'Gagal memadam RPH Tahun 3.', 'error');
    } finally {
      setDeletingRph(false);
    }
  };

  const handleDownloadCurrentRphPdf = async () => {
    if (exportingRphPdf) return;
    setExportingRphPdf(true);
    const payload = {
      Unit: selectedUnit,
      Perjumpaan: rphPerjumpaan,
      Tarikh: rphForm.tarikh,
      Hari: getHariFromDate(rphForm.tarikh),
      Masa: rphForm.masa,
      Tempat: rphForm.tempat,
      Kehadiran_Ahli: rphForm.kehadiranAhli,
      Kehadiran_Guru: rphForm.kehadiranGuru,
      Tajuk: rphForm.tajuk,
      Objektif: rphForm.objektif,
      Aktiviti: rphForm.aktiviti,
      PIKEBM: rphForm.pikebm,
      Refleksi: rphForm.refleksi,
      Disediakan_Oleh: rphForm.disediakanOleh,
      Disahkan_Oleh: rphForm.disahkanOleh || defaultPkKoku,
    };
    try {
      await exportRphSinglePdf(payload, tetapan, T3_PDF_OPTIONS);
    } catch (err) {
      showToast(err?.message || 'Gagal menjana PDF RPH Tahun 3.', 'error');
    } finally {
      setExportingRphPdf(false);
    }
  };

  const handleDownloadRphCompilation = async () => {
    if (exportingRphPdf) return;
    if (unitRphs.length === 0) {
      showToast(`Belum ada RPH Tahun 3 disimpan bagi unit ${selectedUnit}.`, 'error');
      return;
    }
    setExportingRphPdf(true);
    try {
      await exportRphCompilationPdf(selectedUnit, unitRphs, tetapan, T3_PDF_OPTIONS);
    } catch (err) {
      showToast(err?.message || 'Gagal menjana kompilasi PDF RPH Tahun 3.', 'error');
    } finally {
      setExportingRphPdf(false);
    }
  };

  const isKehadiranTab = activeTab === 'kehadiran';
  const isRefreshingNow = refreshingAll || isAppRefreshing || loadingT3 || loadingFresh;
  const isTopLoading = isKehadiranTab && (isRefreshingNow || loadingUnit);
  const shortUnitLabel = UNIT_SHORT_BUTTON_LABEL[unitMeta.id] || selectedUnit;
  const topLoadingLabel = !t3Db
    ? 'Memuatkan kehadiran Koku Tahun 3...'
    : isRefreshingNow
      ? `Menyegar semula kehadiran T3 · ${shortUnitLabel}...`
      : `Memuatkan rekod kehadiran T3 · ${shortUnitLabel}...`;
  const topLoadingSublabel = isRefreshingNow ? 'Memuatkan data terkini' : 'Sila tunggu sebentar';

  if (loadingT3 && !t3Db) {
    return (
      <>
        <KehadiranTopRefreshOverlay
          active={isKehadiranTab}
          label={topLoadingLabel}
          sublabel={topLoadingSublabel}
        />
        <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-[#a91d26]" />
          <p className="text-sm font-medium">Memuatkan rekod Koku Tahun 3...</p>
        </div>
      </>
    );
  }

  if (!t3Db) {
    return (
      <div className="py-20 max-w-md mx-auto text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-[#a91d26] flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h2 className="font-display font-bold text-base text-slate-950">
            Gagal Memuatkan Data Koku Tahun 3
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            Sambungan ke pelayan Google Apps Script terganggu. Sila cuba muat semula untuk mengelakkan kehilangan rekod.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onReloadTahun3?.(true)}
          className="k-btn-primary text-xs py-2.5 px-4"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Cuba Muat Semula</span>
        </button>
      </div>
    );
  }

  const submitLabel = existingRph ? 'Kemaskini RPH' : 'Simpan RPH';

  return (
    <div className="space-y-5">
      <KehadiranTopRefreshOverlay
        active={isTopLoading}
        label={topLoadingLabel}
        sublabel={topLoadingSublabel}
      />

      {/* Eyebrow & 2-Tab Navigation Strip (Kehadiran Murid | RPH & Laporan) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="k-eyebrow">Pengurusan Mingguan · Kokurikulum Tahun 3</div>
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/80">
            Khusus Tahun 3 · Kehadiran &amp; RPH Sahaja
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Paparan Koku Tahun 3"
          className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs max-w-lg"
        >
          {[
            {
              id: 'kehadiran',
              label: 'Kehadiran Murid',
              mobileLabel: 'Kehadiran',
              meta: `${sessions.length} sesi`,
              icon: ClipboardCheck,
            },
            {
              id: 'rph',
              label: 'RPH & Laporan',
              mobileLabel: 'RPH',
              meta: `${unitRphs.length}/${minP}`,
              icon: BookOpen,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSwitchTab(tab.id)}
                className={`min-h-[44px] px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer ${
                  active
                    ? 'bg-[#a91d26] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="sm:hidden">{tab.mobileLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
                <span
                  className={`hidden sm:inline-block px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {tab.meta}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Notice if GAS backend needs upgrade */}
      {t3Db?.gasUpgradeRequired && (
        <section className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-xs text-rose-950 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-[#a91d26] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-bold">
              Google Apps Script (
              <code className="font-mono bg-rose-100 px-1 py-0.2 rounded text-[11px]">gas/Code.gs</code>
              ) Perlu Dikemas Kini
            </div>
            <p className="text-rose-900/90 leading-relaxed">
              {kehadiranMeta.error ||
                'Sila tampal kod terkini gas/Code.gs dan deploy versi baharu (Manage deployments → New version) untuk mengaktifkan Koku Tahun 3.'}
            </p>
          </div>
        </section>
      )}

      {/* ==================== TAB 1: KEHADIRAN MURID (TAHUN 3) ==================== */}
      {activeTab === 'kehadiran' && (
        <>
          {!isExternalConnected && !t3Db?.gasUpgradeRequired && (
            <section className="rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-bold">Google Sheets Kehadiran Tahun 3 Belum Dipautkan</div>
                  <p className="text-amber-900/90 leading-relaxed">
                    {kehadiranMeta.error
                      ? `Ralat sambungan Sheets Tahun 3: ${kehadiranMeta.error}`
                      : 'Kehadiran Tahun 3 diisi di fail Google Sheets Kehadiran Tahun 3 (maks 50 murid/unit · checkbox P1–P15 + pemicu Hadir Semua) dan dipapar secara View-Only di sini. Admin boleh memautkan URL Sheets tersebut di Tetapan.'}
                  </p>
                </div>
              </div>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('tetapan')}
                  className="k-btn-secondary text-xs py-1.5 px-3 shrink-0 border-amber-300 text-amber-950 hover:bg-amber-100/70"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Buka Tetapan</span>
                </button>
              )}
            </section>
          )}

          {/* 15-Unit Quick Picker Card + Google Sheets CTA */}
          <section className="k-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                <span
                  className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${catVisual.tile}`}
                >
                  <CatIcon className="w-5 h-5" />
                </span>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${catVisual.badge}`}>
                      {unitMeta.kategori}
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-600">
                      Tahun 3
                    </span>
                  </div>
                  <select
                    aria-label="Pilih Unit Kokurikulum Tahun 3"
                    value={selectedUnit}
                    onChange={(e) => handleSelectUnit(e.target.value)}
                    className="k-input py-1.5 text-sm font-bold max-w-md"
                  >
                    {CATEGORIES.map((cat) => (
                      <optgroup key={cat.id} label={cat.label}>
                        {UNITS_TAHUN3.filter((u) => u.kategori === cat.id).map((u) => (
                          <option key={u.id} value={u.nama}>
                            {u.nama}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {sheetDirectUrl ? (
                  <a
                    href={sheetDirectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="k-btn-primary min-h-[44px] text-xs py-2.5 px-4"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Isi / Edit di Google Sheets (T3)</span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-85" />
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    title="Pautan Google Sheets Kehadiran Tahun 3 belum ditetapkan di Tetapan Admin"
                    className="k-btn-primary min-h-[44px] text-xs py-2.5 px-4"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Sheets T3 Belum Dipaut</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleManualRefresh}
                  disabled={refreshingAll || loadingUnit || loadingT3 || isAppRefreshing}
                  className="k-btn-secondary min-h-[44px] text-xs py-2.5 px-3.5"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      refreshingAll || loadingUnit || loadingT3 || isAppRefreshing
                        ? 'animate-spin'
                        : ''
                    }`}
                  />
                  <span>{isRefreshingNow ? 'Menyegar...' : 'Refresh'}</span>
                </button>
              </div>
            </div>

            {/* 15 Unit Quick Buttons Grouped by Category (Tanpa Kelab Kerjaya) */}
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              {CATEGORIES.map((cat) => {
                const cStyle = getCategoryVisual(cat.id);
                const catUnits = UNITS_TAHUN3.filter((u) => u.kategori === cat.id);
                return (
                  <div key={cat.id} className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5">
                    <div className="flex items-center gap-1.5 w-36 shrink-0">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${cStyle.catDot}`} />
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {cat.label}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 flex-1">
                      {catUnits.map((u) => {
                        const isSelected = selectedUnit === u.nama;
                        const count = unitSessionCounts[u.nama] || 0;
                        const shortLbl = UNIT_SHORT_BUTTON_LABEL[u.id] || u.singkatan;
                        return (
                          <button
                            key={u.id}
                            type="button"
                            title={u.nama}
                            onClick={() => handleSelectUnit(u.nama)}
                            className={`min-h-[44px] sm:min-h-[36px] px-3 py-2 sm:px-2.5 sm:py-1.5 rounded-xl sm:rounded-lg border text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                              isSelected ? cStyle.activeBtn : cStyle.idleBtn
                            }`}
                          >
                            <span>{shortLbl}</span>
                            {count > 0 && (
                              <span
                                className={`text-[10px] font-bold tabular-nums px-1.5 py-0.2 rounded-full ${
                                  isSelected
                                    ? 'bg-white/25 text-white'
                                    : 'bg-emerald-50 text-emerald-700'
                                }`}
                              >
                                {count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 4 Compact Unit KPI Tiles */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-slate-100">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Ahli Tahun 3
                </div>
                <div className="text-xl font-display font-extrabold text-slate-950 tabular-nums mt-1">
                  {matrix.length}
                  <span className="text-xs font-semibold text-slate-400"> / {TAHUN3_MAX_STUDENTS}</span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Sesi Dilaksana
                </div>
                <div className="text-xl font-display font-extrabold text-[#a91d26] tabular-nums mt-1">
                  {sessions.length}
                  <span className="text-xs font-semibold text-slate-400"> / {minP}</span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Hadir Sesi P{selectedP}
                </div>
                <div className="text-xl font-display font-extrabold text-emerald-700 tabular-nums mt-1">
                  {activeSession ? (
                    <>
                      {activeSession.Hadir_Murid}
                      <span className="text-xs font-semibold text-slate-400">
                        {' '}
                        / {activeSession.Jumlah_Murid}
                      </span>
                    </>
                  ) : (
                    '—'
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Guru Penasihat
                </div>
                <div className="text-xl font-display font-extrabold text-slate-950 tabular-nums mt-1">
                  {teachers.length > 0 ? teachers.length : '—'}
                </div>
              </div>
            </div>
          </section>

          {unitError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#a91d26] shrink-0" />
              <span>{unitError}</span>
            </div>
          )}

          {/* Session Selector Strip (P1 - P15) */}
          <section className="k-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-[15px] text-slate-950">
                  Ringkasan Perjumpaan Tahun 3 (P1–P{maxP})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tarikh perjumpaan selari dengan takwim sekolah. Pilih sesi untuk menyemak kehadiran murid Tahun 3.
                </p>
              </div>
              {loadingUnit && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#a91d26]" />
                  <span>Memuatkan rekod unit...</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-5 sm:grid-cols-8 xl:grid-cols-15 gap-1.5">
              {Array.from({ length: maxP }, (_, idx) => {
                const p = idx + 1;
                const rec = sessionMap[p];
                const tkDate = activeUnitDetail?.dates?.[idx] || unitTakwimRows[p]?.tarikh || rec?.Tarikh || '';
                const isSelected = selectedP === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setSelectedP(p)}
                    className={`relative rounded-xl border px-1.5 py-2 text-center transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#a91d26] border-[#a91d26] text-white shadow-xs'
                        : rec
                          ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950 hover:border-emerald-400'
                          : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-xs font-bold tabular-nums">P{p}</div>
                    <div
                      className={`text-[10px] tabular-nums mt-0.5 truncate ${
                        isSelected ? 'text-rose-100' : rec ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {shortDateDDMM(tkDate) || (rec ? `${rec.Hadir_Murid}/${rec.Jumlah_Murid}` : '—')}
                    </div>
                  </button>
                );
              })}
            </div>

            {activeSession ? (
              <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-700 text-white text-xs font-bold tabular-nums">
                      Perjumpaan {activeSession.Perjumpaan}
                    </span>
                    <span className="text-xs font-semibold text-slate-800">
                      {activeSession.Tarikh
                        ? `${formatTarikhDMY(activeSession.Tarikh)}${activeSession.Hari ? ` (${activeSession.Hari})` : ''}`
                        : activeTakwim?.tarikh
                          ? `${formatTarikhDMY(activeTakwim.tarikh)}${activeTakwim.hari ? ` (${activeTakwim.hari})` : ''}`
                          : 'Tarikh belum diisi dalam Takwim'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                    <span className="px-2.5 py-1 rounded-full bg-white border border-emerald-200 font-bold text-emerald-800">
                      Murid Hadir: {activeSession.Hadir_Murid}/{activeSession.Jumlah_Murid}
                    </span>
                    {activeSession.Jumlah_Guru && (
                      <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 font-semibold text-slate-700">
                        Guru Hadir: {activeSession.Jumlah_Guru}
                      </span>
                    )}
                  </div>
                </div>

                {(activeTakwim?.catatan || activeSession.Guru_Hadir) && (
                  <div className="space-y-1 text-xs text-slate-600 pt-2 border-t border-emerald-200/60">
                    {activeTakwim?.catatan && (
                      <div>
                        <span className="font-semibold text-slate-700">Takwim:</span> {activeTakwim.catatan}
                      </div>
                    )}
                    {activeSession.Guru_Hadir && (
                      <div>
                        <span className="font-semibold text-slate-700">Guru Hadir:</span> {activeSession.Guru_Hadir}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
                <div>
                  <span className="font-bold text-slate-800">Perjumpaan P{selectedP} belum direkodkan</span>
                  {activeTakwim?.tarikh && (
                    <span> · Tarikh Takwim: {formatTarikhDMY(activeTakwim.tarikh)}</span>
                  )}
                  {activeTakwim?.catatan && <span> · {activeTakwim.catatan}</span>}
                </div>
                {sheetDirectUrl && (
                  <a
                    href={sheetDirectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="k-btn-secondary text-xs py-1.5 px-3 shrink-0"
                  >
                    <span>Tanda Kehadiran P{selectedP} di Sheets</span>
                    <ExternalLink className="w-3 h-3 text-[#a91d26]" />
                  </a>
                )}
              </div>
            )}
          </section>

          {/* Student Attendance View-Only Table */}
          <section className="k-card overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-bold text-[15px] text-slate-950">Senarai Kehadiran Murid Tahun 3</h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#fdf2f3] text-[#a91d26] text-xs font-bold tabular-nums">
                  {filteredMatrix.length}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                  {[
                    { id: 'sesi', label: `Sesi P${selectedP}` },
                    { id: 'matriks', label: `Matriks P1–P${maxP}` },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setTableMode(m.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        tableMode === m.id
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari nama atau kelas..."
                    className="k-input pl-8 py-1.5 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="px-5 sm:px-6 py-2.5 bg-sky-50/75 border-b border-sky-100 flex items-start gap-2 text-xs text-sky-900">
              <Info className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <strong className="font-semibold">Makluman:</strong> Sekiranya terdapat murid Tahun 3 baharu masuk atau nama murid tiada dalam senarai, sila rujuk <strong>Setiausaha Kokurikulum</strong>.
              </p>
            </div>

            {filteredMatrix.length === 0 ? (
              <div className="p-10 text-center text-slate-500 space-y-1.5">
                <Users className="w-6 h-6 mx-auto text-slate-400" />
                <p className="text-sm font-medium text-slate-700">
                  Tiada rekod murid Tahun 3 ditemui untuk tapisan ini.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-[13px]">
                  <thead className="bg-slate-50/90 border-b border-slate-200/80 text-slate-500 text-[11px] uppercase tracking-[0.06em]">
                    <tr>
                      <th className="py-3 px-3 sm:px-4 text-left w-10 font-semibold">Bil</th>
                      <th
                        className={`py-3 px-2 sm:px-3 text-left font-semibold ${
                          tableMode === 'matriks'
                            ? 'sticky left-0 z-10 bg-slate-50 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.12)] min-w-[140px]'
                            : ''
                        }`}
                      >
                        Nama Murid
                      </th>
                      <th className="hidden sm:table-cell py-3 px-2.5 text-left font-semibold">Kelas</th>
                      {tableMode === 'sesi' ? (
                        <th className="py-3 px-3 text-center font-semibold whitespace-nowrap">
                          Status P{selectedP}
                        </th>
                      ) : (
                        Array.from({ length: maxP }, (_, idx) => (
                          <th
                            key={idx}
                            className={`py-3 px-1.5 text-center font-semibold tabular-nums ${
                              selectedP === idx + 1 ? 'bg-[#fdf2f3] text-[#a91d26]' : ''
                            }`}
                          >
                            P{idx + 1}
                          </th>
                        ))
                      )}
                      <th className="py-3 px-3 sm:px-4 text-right font-semibold whitespace-nowrap">
                        Jumlah Hadir
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredMatrix.map((row, idx) => {
                      const rowNum = idx + 1;
                      const st = String(row[`P${selectedP}`] || '').toUpperCase();
                      return (
                        <tr key={row.Key_ID || row.ID_Murid || rowNum} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3 sm:px-4 text-slate-400 tabular-nums">{rowNum}</td>
                          <td
                            className={`py-2.5 px-2 sm:px-3 font-medium text-slate-900 ${
                              tableMode === 'matriks'
                                ? 'sticky left-0 z-10 bg-white shadow-[2px_0_4px_-2px_rgba(15,23,42,0.10)] min-w-[140px]'
                                : ''
                            }`}
                          >
                            <div>{row.Nama}</div>
                            <div className="text-[11px] font-normal text-slate-400 sm:hidden">{row.Kelas}</div>
                          </td>
                          <td className="hidden sm:table-cell py-2.5 px-2.5 text-slate-600 whitespace-nowrap">
                            {row.Kelas}
                          </td>

                          {tableMode === 'sesi' ? (
                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                              {st === 'H' || st === 'W' ? (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[11px]">
                                  {st === 'W' ? 'Wakil' : 'Hadir'}
                                </span>
                              ) : st === 'TH' ? (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-rose-50 text-[#a91d26] font-bold text-[11px]">
                                  TH
                                </span>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                          ) : (
                            Array.from({ length: maxP }, (_, pIdx) => {
                              const pv = String(row[`P${pIdx + 1}`] || '').toUpperCase();
                              return (
                                <td
                                  key={pIdx}
                                  className={`py-2.5 px-1.5 text-center font-bold text-[11px] tabular-nums ${
                                    selectedP === pIdx + 1 ? 'bg-[#fdf2f3]/50' : ''
                                  } ${
                                    pv === 'H' || pv === 'W'
                                      ? 'text-emerald-700'
                                      : pv === 'TH'
                                        ? 'text-[#a91d26]'
                                        : 'text-slate-300'
                                  }`}
                                >
                                  {pv || '·'}
                                </td>
                              );
                            })
                          )}

                          <td className="py-2.5 px-3 sm:px-4 text-right font-bold text-slate-800 tabular-nums whitespace-nowrap">
                            {row.Jumlah_Hadir || 0}
                            <span className="text-slate-400 font-normal">/{row.Jumlah_Sesi || 0}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Advisor Teachers Attendance View-Only Card */}
          {teachers.length > 0 && (
            <section className="k-card overflow-hidden">
              <div className="px-5 sm:px-6 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[#a91d26]" />
                  <h3 className="font-bold text-sm text-slate-950">
                    Kehadiran Guru Penasihat Tahun 3 ({teachers.length})
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  Sesi P{selectedP}
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {teachers.map((t, idx) => {
                  const present = Boolean(t.flags?.[selectedP - 1]);
                  return (
                    <div
                      key={`${t.nama}-${idx}`}
                      className="px-5 sm:px-6 py-3 flex items-center justify-between gap-3 text-xs sm:text-[13px]"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-900">{t.nama}</span>
                        {t.peranan && (
                          <span className="ml-2 text-[11px] text-slate-500">({t.peranan})</span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0 tabular-nums">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            present
                              ? 'bg-emerald-50 text-emerald-700'
                              : activeSession
                                ? 'bg-rose-50 text-[#a91d26]'
                                : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {present ? 'Hadir' : activeSession ? 'TH' : '—'}
                        </span>
                        <span className="text-slate-500 font-semibold w-14 text-right">
                          {t.jumlahHadir || 0} sesi
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Unit Export Bar */}
          <section className="k-card px-5 sm:px-6 py-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Eksport Rekod Kehadiran Tahun 3
                </div>
                <div className="text-sm font-semibold text-slate-800 leading-snug mt-0.5">
                  {selectedUnit} · {sessions.length} sesi direkod
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={!canExportUnit || Boolean(exportingType)}
                  title={unitError ? 'Muat semula data kehadiran sebelum mengeksport.' : undefined}
                  onClick={() => handleUnitExport('pdf')}
                  className="k-btn-secondary min-h-[44px] text-xs py-2.5 px-3.5"
                >
                  {exportingType === 'pdf' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#a91d26]" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-[#a91d26]" />
                  )}
                  <span>{exportingType === 'pdf' ? 'Menjana PDF...' : 'PDF Unit (T3)'}</span>
                </button>
                <button
                  type="button"
                  disabled={!canExportUnit || Boolean(exportingType)}
                  title={unitError ? 'Muat semula data kehadiran sebelum mengeksport.' : undefined}
                  onClick={() => handleUnitExport('excel')}
                  className="k-btn-secondary min-h-[44px] text-xs py-2.5 px-3.5"
                >
                  {exportingType === 'excel' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
                  ) : (
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                  )}
                  <span>{exportingType === 'excel' ? 'Menjana Excel...' : 'Excel Unit (T3)'}</span>
                </button>
              </div>
            </div>
          </section>
        </>
      )}

      {/* ==================== TAB 2: RPH & LAPORAN (TAHUN 3) ==================== */}
      {activeTab === 'rph' && (
        <>
          {/* Unit & 15-Session Selector */}
          <section className="k-card p-5 sm:p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="flex items-start gap-3.5 flex-1 max-w-xl">
                <span
                  className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 mt-5 ${catVisual.tile}`}
                >
                  <CatIcon className="w-5 h-5" />
                </span>
                <div className="flex-1 min-w-0">
                  <label className="k-label">Pilih Unit Kokurikulum (Tahun 3)</label>
                  <select
                    value={selectedUnit}
                    onChange={(e) => handleSelectUnit(e.target.value)}
                    className="k-input font-semibold"
                  >
                    {CATEGORIES.map((cat) => (
                      <optgroup key={cat.id} label={cat.label}>
                        {UNITS_TAHUN3.filter((u) => u.kategori === cat.id).map((u) => (
                          <option key={u.id} value={u.nama}>
                            {u.nama}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="px-3 py-1.5 rounded-full bg-slate-100 text-slate-600 tabular-nums">
                  Kemajuan RPH T3: <strong className="text-slate-950">{unitRphs.length} / {minP}</strong>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-5 sm:grid-cols-8 xl:grid-cols-15 gap-1.5 pt-2 border-t border-slate-100">
              {Array.from({ length: maxP }, (_, i) => i + 1).map((num) => {
                const rec = unitRphs.find((r) => Number(r.Perjumpaan) === num);
                const active = Number(rphPerjumpaan) === num;
                return (
                  <button
                    key={num}
                    type="button"
                    disabled={savingRph || deletingRph}
                    onClick={() => handleSelectRphPerjumpaan(num)}
                    className={`py-2 px-1 rounded-xl text-xs font-semibold transition cursor-pointer border tabular-nums flex flex-col items-center justify-center ${
                      active
                        ? 'bg-[#a91d26] text-white border-[#a91d26] shadow-xs'
                        : rec
                          ? 'bg-emerald-50/80 text-emerald-900 border-emerald-200 hover:bg-emerald-100/80'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-1">
                      {rec && !active && <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />}
                      P{num}
                    </span>
                    <span className={`text-[10px] font-normal ${active ? 'text-rose-100' : 'text-slate-400'}`}>
                      {rec ? 'Siap' : num > minP ? 'Opt' : '—'}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 11-Field Official SKSJ RPH Form (Tahun 3) */}
          <form onSubmit={handleSaveRph} className="k-card overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-bold text-[15px] text-slate-950">
                  {selectedUnit} (Tahun 3) — Perjumpaan {rphPerjumpaan}
                </h2>
                <span
                  className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                    existingRph
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {existingRph ? `Mod Edit · ${formatTarikhDMY(existingRph.Tarikh)}` : 'RPH Tahun 3 Baharu'}
                </span>
              </div>

              {existingRph && (
                <button
                  type="button"
                  onClick={handleDeleteRph}
                  disabled={savingRph || deletingRph}
                  className="k-btn-danger"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{deletingRph ? 'Memadam...' : 'Padam RPH'}</span>
                </button>
              )}
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              {/* Items 1 - 6 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="k-label">1. Perjumpaan</label>
                  <input
                    type="text"
                    readOnly
                    value={`Perjumpaan ${rphPerjumpaan} (Tahun 3)`}
                    className="k-input bg-slate-50 text-slate-600 font-medium"
                  />
                </div>

                <div>
                  <label className="k-label">2. Tarikh &amp; Hari *</label>
                  <input
                    type="date"
                    required
                    value={rphForm.tarikh}
                    onChange={(e) => setRphField('tarikh', e.target.value)}
                    className="k-input"
                  />
                  {rphForm.tarikh && (
                    <div className="text-[11px] text-slate-400 mt-1">
                      PDF: {formatTarikhDMY(rphForm.tarikh)} ({getHariFromDate(rphForm.tarikh)})
                    </div>
                  )}
                </div>

                <div>
                  <label className="k-label">3. Masa *</label>
                  <input
                    type="text"
                    required
                    list="rph-t3-masa-list"
                    value={rphForm.masa}
                    onChange={(e) => setRphField('masa', e.target.value)}
                    className="k-input"
                  />
                  <datalist id="rph-t3-masa-list">
                    {MASA_PRESETS_TAHUN3.map((m) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="k-label">4. Tempat *</label>
                  <input
                    type="text"
                    required
                    value={rphForm.tempat}
                    onChange={(e) => setRphField('tempat', e.target.value)}
                    placeholder="cth: Kelas 3 Cemerlang / Dewan PIBG"
                    className="k-input"
                  />
                </div>

                <div>
                  <label className="k-label">5. Kehadiran Ahli (Tahun 3) *</label>
                  <input
                    type="text"
                    required
                    value={rphForm.kehadiranAhli}
                    onChange={(e) => setRphField('kehadiranAhli', e.target.value)}
                    placeholder="cth: 28/30"
                    className="k-input"
                  />
                </div>

                <div>
                  <label className="k-label">6. Kehadiran Guru *</label>
                  <input
                    type="text"
                    required
                    value={rphForm.kehadiranGuru}
                    onChange={(e) => setRphField('kehadiranGuru', e.target.value)}
                    placeholder="cth: 2/2"
                    className="k-input"
                  />
                </div>
              </div>

              <hr className="border-slate-100" />

              {/* Items 7 - 11 */}
              <div className="space-y-4">
                <div>
                  <label className="k-label">7. Tajuk *</label>
                  <input
                    type="text"
                    required
                    value={rphForm.tajuk}
                    onChange={(e) => setRphField('tajuk', e.target.value)}
                    placeholder="cth: PENGENALAN UNIT KOKURIKULUM TAHUN 3"
                    className="k-input font-medium"
                  />
                </div>

                <div>
                  <label className="k-label">8. Objektif Aktiviti Kokurikulum *</label>
                  <textarea
                    required
                    rows={2}
                    value={rphForm.objektif}
                    onChange={(e) => setRphField('objektif', e.target.value)}
                    placeholder="Nyatakan objektif jelas yang ingin dicapai oleh murid Tahun 3..."
                    className="k-input"
                  />
                </div>

                <div>
                  <label className="k-label">9. Aktiviti Kokurikulum Yang Dijalankan *</label>
                  <textarea
                    required
                    rows={4}
                    value={rphForm.aktiviti}
                    onChange={(e) => setRphField('aktiviti', e.target.value)}
                    placeholder={'1. Pendaftaran kehadiran murid Tahun 3\n2. Pelaksanaan aktiviti utama\n3. Rumusan dan bersurai'}
                    className="k-input"
                  />
                </div>

                <div>
                  <label className="k-label">10. Penerapan Elemen PIKEBM *</label>
                  <select
                    value={rphForm.pikebm}
                    onChange={(e) => setRphField('pikebm', e.target.value)}
                    className="k-input font-medium"
                  >
                    <option value="DILAKSANAKAN">DILAKSANAKAN</option>
                    <option value="TIDAK DILAKSANAKAN">TIDAK DILAKSANAKAN</option>
                    <option value="DILAKSANAKAN (SISIPAN BAHASA)">DILAKSANAKAN (SISIPAN BAHASA)</option>
                  </select>
                </div>

                <div>
                  <label className="k-label">11. Refleksi &amp; Laporan Aktiviti Mingguan *</label>
                  <textarea
                    required
                    rows={3}
                    value={rphForm.refleksi}
                    onChange={(e) => setRphField('refleksi', e.target.value)}
                    placeholder="Catatkan pencapaian objektif, respons murid Tahun 3 serta tindakan susulan..."
                    className="k-input"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                  <div>
                    <label className="k-label">Disediakan Oleh (Guru Penasihat) *</label>
                    <input
                      type="text"
                      required
                      value={rphForm.disediakanOleh}
                      onChange={(e) => setRphField('disediakanOleh', e.target.value)}
                      placeholder="Nama Penuh Guru Penasihat"
                      className="k-input"
                    />
                  </div>
                  <div>
                    <label className="k-label">Disahkan Oleh (PK Kokurikulum)</label>
                    <input
                      type="text"
                      value={rphForm.disahkanOleh}
                      onChange={(e) => setRphField('disahkanOleh', e.target.value)}
                      className="k-input bg-slate-50 font-medium"
                    />
                  </div>
                </div>
              </div>

              {/* Save Action & Server Confirmation Bar */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <SaveFeedbackBanner
                  status={rphFeedback.status}
                  savingTitle="Sedang menyimpan RPH Tahun 3..."
                  savingDesc="Menghantar rekod ke tab RPH_T3 dan menunggu pengesahan simpanan."
                  successTitle="RPH Tahun 3 berjaya disimpan"
                  successDetail={
                    rphFeedback.status === 'success'
                      ? `Perjumpaan ${rphFeedback.perjumpaan}${
                          rphFeedback.tajuk ? ` · ${rphFeedback.tajuk}` : ''
                        }${rphFeedback.savedAt ? ` · Disahkan pada ${rphFeedback.savedAt}` : ''}`
                      : ''
                  }
                  errorMessage={rphFeedback.message}
                />

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <SaveActionHint
                    saving={savingRph}
                    isDirty={isRphDirty}
                    status={rphFeedback.status}
                    submitLabel={submitLabel}
                    idleText={`Tekan ${submitLabel} untuk menyimpan rekod Tahun 3 P${rphPerjumpaan}.`}
                  />

                  <SaveSubmitButton
                    saving={savingRph}
                    isError={rphFeedback.status === 'error'}
                    label={submitLabel}
                  />
                </div>
              </div>
            </div>
          </form>

          {/* History List */}
          {unitRphs.length > 0 && (
            <section className="k-card overflow-hidden">
              <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
                <h3 className="font-bold text-[15px] text-slate-950">
                  Rekod RPH Tahun 3 Sedia Ada — {selectedUnit}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-[#fdf2f3] text-[#a91d26] text-xs font-bold tabular-nums">
                  {unitRphs.length}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-[13.5px]">
                  <thead className="bg-slate-50/90 text-slate-500 text-[11px] uppercase tracking-[0.06em] border-b border-slate-200/80">
                    <tr>
                      <th className="py-3 px-5 text-left font-semibold">Sesi</th>
                      <th className="py-3 px-3 text-left font-semibold">Tarikh</th>
                      <th className="py-3 px-3 text-left font-semibold">Tajuk</th>
                      <th className="py-3 px-3 text-left font-semibold">Kehadiran</th>
                      <th className="py-3 px-5 text-right font-semibold">Tindakan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {unitRphs.map((r) => (
                      <tr key={r.RPH_ID} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-5 font-bold text-slate-900 tabular-nums">P{r.Perjumpaan}</td>
                        <td className="py-3.5 px-3 text-slate-500 tabular-nums">{formatTarikhDMY(r.Tarikh)}</td>
                        <td className="py-3.5 px-3 font-medium text-slate-900">{r.Tajuk}</td>
                        <td className="py-3.5 px-3 text-slate-600 tabular-nums">{r.Kehadiran_Ahli}</td>
                        <td className="py-3 px-5 text-right whitespace-nowrap space-x-1">
                          <button
                            type="button"
                            disabled={savingRph || deletingRph}
                            onClick={() => handleSelectRphPerjumpaan(Number(r.Perjumpaan), true)}
                            className="px-2 py-1.5 rounded-lg text-xs font-semibold text-[#a91d26] hover:bg-[#fdf2f3] transition cursor-pointer disabled:opacity-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={exportingRphPdf}
                            onClick={async () => {
                              if (exportingRphRef.current) return;
                              exportingRphRef.current = true;
                              setExportingRphPdf(true);
                              try {
                                await exportRphSinglePdf(r, tetapan, T3_PDF_OPTIONS);
                              } catch (err) {
                                showToast(err?.message || 'Gagal menjana PDF RPH Tahun 3.', 'error');
                              } finally {
                                exportingRphRef.current = false;
                                setExportingRphPdf(false);
                              }
                            }}
                            className="px-2 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-950 transition cursor-pointer disabled:opacity-50"
                          >
                            PDF
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* RPH PDF Export Bar (Bottom) */}
          <section className="k-card px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Eksport Rekod RPH Tahun 3
              </div>
              <div className="text-sm font-semibold text-slate-800 leading-snug mt-0.5">{selectedUnit}</div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={exportingRphPdf || (!existingRph && !String(rphForm.tajuk || '').trim())}
                onClick={() => {
                  if (exportingRphRef.current) return;
                  exportingRphRef.current = true;
                  Promise.resolve(handleDownloadCurrentRphPdf()).finally(() => {
                    exportingRphRef.current = false;
                  });
                }}
                className="k-btn-secondary text-xs py-2 px-3.5"
              >
                <Download className="w-3.5 h-3.5 text-[#a91d26]" />
                <span>{exportingRphPdf ? 'Menjana PDF...' : `PDF Perjumpaan ${rphPerjumpaan}`}</span>
              </button>
              <button
                type="button"
                disabled={exportingRphPdf || unitRphs.length === 0}
                onClick={() => {
                  if (exportingRphRef.current) return;
                  exportingRphRef.current = true;
                  Promise.resolve(handleDownloadRphCompilation()).finally(() => {
                    exportingRphRef.current = false;
                  });
                }}
                className="k-btn-primary text-xs py-2 px-3.5"
              >
                <FileStack className="w-3.5 h-3.5" />
                <span>Kompilasi Semua RPH T3 ({unitRphs.length}) — 1 PDF</span>
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
