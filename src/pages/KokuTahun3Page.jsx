import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ClipboardCheck,
  Loader2,
  RefreshCw,
  Settings,
} from 'lucide-react';
import {
  CATEGORIES,
  MASA_PRESETS_TAHUN3,
  TAHUN3_MAX_STUDENTS,
  UNITS_TAHUN3,
  getUnitMeta,
  isStudentInUnit,
} from '../data/sksjData';
import { fetchTahun3UnitAttendance } from '../services/api';
import { exportAttendanceUnitPdf } from '../utils/pdfEngine';
import { exportAttendanceExcel } from '../utils/exportExcel';
import { UNIT_SHORT_BUTTON_LABEL } from '../utils/unitUiHelpers';
import { useConfirm } from '../components/ConfirmDialog';
import { ensureMinProgressDuration } from '../components/SaveProgressBanner';
import KehadiranTopRefreshOverlay from '../components/KehadiranTopRefreshOverlay';
import UnitAttendanceHeaderCard from '../components/shared/UnitAttendanceHeaderCard';
import AttendanceRecordsSection from '../components/shared/AttendanceRecordsSection';
import RphWorkspace from '../components/shared/RphWorkspace';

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

  const [activeTab, setActiveTab] = useState('kehadiran'); // 'kehadiran' | 'rph'
  const [selectedUnit, setSelectedUnit] = useState(UNITS_TAHUN3[0].nama);

  // Kehadiran state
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
  const exportingUnitRef = useRef(false);
  const prevSidebarRefreshSeqRef = useRef(sidebarRefreshSeq);

  // RPH dirty/busy coordination
  const [rphResetTick, setRphResetTick] = useState(0);
  const isRphDirtyRef = useRef(false);
  const isRphBusyRef = useRef(false);

  const handleRphDirtyChange = useCallback(
    (dirty) => {
      isRphDirtyRef.current = Boolean(dirty);
      onDirtyChange?.(activeTab === 'rph' && Boolean(dirty));
    },
    [activeTab, onDirtyChange]
  );

  const handleRphBusyChange = useCallback((busy) => {
    isRphBusyRef.current = Boolean(busy);
  }, []);

  useEffect(() => {
    onDirtyChange?.(activeTab === 'rph' && isRphDirtyRef.current);
  }, [activeTab, onDirtyChange]);

  useEffect(() => {
    return () => onDirtyChange?.(false);
  }, [onDirtyChange]);

  const unitMeta = getUnitMeta(selectedUnit) || UNITS_TAHUN3[0];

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
      .filter((m) => isStudentInUnit(m, selectedUnit))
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

  const unitRphsCount = useMemo(
    () => (t3Db?.rph || []).filter((r) => r.Unit === selectedUnit).length,
    [t3Db?.rph, selectedUnit]
  );

  // Gabung sesi terperinci unit semasa supaya RPH auto-tarik jumlah guru & ahli terkini
  const combinedRphSessions = useMemo(() => {
    const otherUnits = (t3Db?.kehadiranSesi || []).filter((s) => s.Unit !== selectedUnit);
    return [...otherUnits, ...sessions];
  }, [t3Db?.kehadiranSesi, selectedUnit, sessions]);

  const handleSwitchTab = async (nextTab) => {
    if (nextTab === activeTab || isRphBusyRef.current) return;
    if (activeTab === 'rph' && isRphDirtyRef.current) {
      const ok = await confirm({
        title: 'Perubahan Belum Disimpan',
        message: 'Anda mempunyai borang RPH Tahun 3 yang belum disimpan. Tukar tab tanpa menyimpan?',
        confirmLabel: 'Tukar Tanpa Simpan',
        cancelLabel: 'Kembali ke Borang',
        variant: 'warning',
      });
      if (!ok) return;
      isRphDirtyRef.current = false;
      onDirtyChange?.(false);
      setRphResetTick((n) => n + 1);
    }
    setActiveTab(nextTab);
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

  return (
    <div className="space-y-5">
      <KehadiranTopRefreshOverlay
        active={isTopLoading}
        label={topLoadingLabel}
        sublabel={topLoadingSublabel}
      />

      {/* Eyebrow & 2-Tab Navigation Strip */}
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
            { id: 'kehadiran', label: 'Kehadiran Murid', mobileLabel: 'Kehadiran', meta: `${sessions.length} sesi`, icon: ClipboardCheck },
            { id: 'rph', label: 'RPH & Laporan', mobileLabel: 'RPH', meta: `${unitRphsCount}/${minP}`, icon: BookOpen },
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

          <UnitAttendanceHeaderCard
            units={UNITS_TAHUN3}
            selectedUnit={selectedUnit}
            onSelectUnit={setSelectedUnit}
            unitMeta={unitMeta}
            unitSessionCounts={unitSessionCounts}
            sheetDirectUrl={sheetDirectUrl}
            onRefresh={handleManualRefresh}
            isRefreshing={isRefreshingNow}
            isBusyRefreshing={refreshingAll || loadingUnit || loadingT3 || isAppRefreshing}
            matrixCount={matrix.length}
            sessionsCount={sessions.length}
            minP={minP}
            selectedP={selectedP}
            activeSession={activeSession}
            teachersCount={teachers.length}
            isTahun3={true}
            maxStudentsCap={TAHUN3_MAX_STUDENTS}
          />

          <AttendanceRecordsSection
            isTahun3={true}
            selectedUnit={selectedUnit}
            unitError={unitError}
            loadingUnit={loadingUnit}
            maxP={maxP}
            sessionMap={sessionMap}
            activeUnitDetail={activeUnitDetail}
            unitTakwimRows={unitTakwimRows}
            selectedP={selectedP}
            onSelectP={setSelectedP}
            activeSession={activeSession}
            activeTakwim={activeTakwim}
            sheetDirectUrl={sheetDirectUrl}
            tableMode={tableMode}
            onTableModeChange={setTableMode}
            query={query}
            onQueryChange={setQuery}
            filteredCount={filteredMatrix.length}
            displayRows={filteredMatrix}
            rowOffset={0}
            pagination={null}
            teachers={teachers}
            sessionsCount={sessions.length}
            canExportUnit={canExportUnit}
            exportingType={exportingType}
            onExport={handleUnitExport}
          />
        </>
      )}

      {activeTab === 'rph' && (
        <RphWorkspace
          isTahun3={true}
          units={UNITS_TAHUN3}
          selectedUnit={selectedUnit}
          onSelectUnit={setSelectedUnit}
          rphList={t3Db?.rph || []}
          sessionsList={combinedRphSessions}
          takwimObj={effectiveTakwim}
          tetapan={tetapan}
          masaPresets={MASA_PRESETS_TAHUN3}
          defaultMasa={MASA_PRESETS_TAHUN3[0]}
          saveActionName="saveRphTahun3"
          deleteActionName="deleteRphTahun3"
          pdfOptions={T3_PDF_OPTIONS}
          saveDisabled={Boolean(t3Db?.gasUpgradeRequired)}
          resetTick={rphResetTick}
          onSaveAction={onSaveAction}
          showToast={showToast}
          onDirtyChange={handleRphDirtyChange}
          onBusyChange={handleRphBusyChange}
        />
      )}
    </div>
  );
}
