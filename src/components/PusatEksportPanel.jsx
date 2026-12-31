import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Loader2,
  Medal,
  Network,
  Trophy,
  Users,
} from 'lucide-react';
import { CATEGORIES, SCHOOL_INFO, TAHUN3_MAX_STUDENTS, UNITS, UNITS_TAHUN3 } from '../data/sksjData';
import { fetchTahun3UnitAttendance, fetchUnitAttendance } from '../services/api';
import { prepareIframeDownloadPopup } from '../utils/downloadHelper';
import {
  exportAjkAllUnitsPdf,
  exportAjkPdf,
  exportAttendanceFullYearPdf,
  exportAttendanceUnitPdf,
  exportCartaOrganisasiAllUnitsPdf,
  exportCartaOrganisasiPdf,
  exportLaporanAktivitiAllPdf,
  exportPenyertaanPdf,
  exportPertandinganAllPdf,
  exportRphAllUnitsPdf,
  exportRphCompilationPdf,
  exportStudentListAllUnitsPdf,
  exportStudentListPdf,
  exportSwotAllUnitsPdf,
  exportSwotPdf,
} from '../utils/pdfEngine';
import {
  exportAttendanceExcel,
  exportAttendanceFullYearExcel,
  exportPenyertaanExcel,
  exportStudentsExcel,
} from '../utils/exportExcel';

const T3_PDF_OPTIONS = { cohortLabel: 'Kokurikulum Tahun 3', filePrefix: 'T3' };

export default function PusatEksportPanel({ db, t3Db, loadingT3, onReloadTahun3, showToast }) {
  const tetapan = db.tetapan || {};
  const sesi = tetapan.sesi || SCHOOL_INFO.sesi;
  const minP = Math.min(15, Math.max(1, Number(tetapan.min_perjumpaan || 12)));

  const [cohort, setCohort] = useState('tahap2'); // 'tahap2' | 'tahun3'
  const [busyKey, setBusyKey] = useState('');
  const [fullYearProgress, setFullYearProgress] = useState(0);
  const [unitCatFilter, setUnitCatFilter] = useState('Semua');
  const fullYearCacheRef = useRef(null);
  const fullYearT3CacheRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    fullYearCacheRef.current = null;
  }, [db]);

  useEffect(() => {
    fullYearT3CacheRef.current = null;
  }, [t3Db]);

  const students = db.murid || [];
  const kehadiranSesi = db.kehadiranSesi || [];
  const allRphs = db.rph || [];
  const swotList = db.swot || [];
  const ajkList = db.ajk || [];
  const laporanAktiviti = db.laporanAktiviti || [];
  const penyertaanList = db.penyertaan || [];
  const pertandinganList = db.pertandingan || [];

  const t3Students = t3Db?.murid || [];
  const t3KehadiranSesi = t3Db?.kehadiranSesi || [];
  const t3Rphs = t3Db?.rph || [];

  const t3UnitSet = useMemo(() => new Set(UNITS_TAHUN3.map((u) => u.nama)), []);

  const t3SummaryCounts = useMemo(() => {
    const rphUnits = new Set(t3Rphs.map((r) => r.Unit).filter((u) => t3UnitSet.has(u))).size;
    const attUnits = new Set(t3KehadiranSesi.map((s) => s.Unit).filter((u) => t3UnitSet.has(u))).size;
    return { rphUnits, attUnits };
  }, [t3Rphs, t3KehadiranSesi, t3UnitSet]);

  const t3UnitDataMap = useMemo(() => {
    const map = {};
    UNITS_TAHUN3.forEach((u) => {
      const members = t3Students
        .filter(
          (m) =>
            m.Unit_Beruniform === u.nama ||
            m.Kelab_Persatuan === u.nama ||
            m.Sukan_Permainan === u.nama
        )
        .sort((a, b) => `${a.Kelas || ''} ${a.Nama || ''}`.localeCompare(`${b.Kelas || ''} ${b.Nama || ''}`));
      const sessions = t3KehadiranSesi.filter((s) => s.Unit === u.nama);
      const rphs = t3Rphs
        .filter((r) => r.Unit === u.nama)
        .sort((a, b) => Number(a.Perjumpaan) - Number(b.Perjumpaan));
      map[u.nama] = { members, sessions, rphs };
    });
    return map;
  }, [t3Students, t3KehadiranSesi, t3Rphs]);

  const t3VisibleUnits = useMemo(() => {
    if (unitCatFilter === 'Semua') return UNITS_TAHUN3;
    return UNITS_TAHUN3.filter((u) => u.kategori === unitCatFilter);
  }, [unitCatFilter]);

  const summaryCounts = useMemo(() => {
    const rphUnits = new Set(allRphs.map((r) => r.Unit).filter(Boolean)).size;
    const swotUnits = new Set(swotList.map((r) => r.Unit).filter(Boolean)).size;
    const attUnits = new Set(kehadiranSesi.map((s) => s.Unit).filter(Boolean)).size;
    return { rphUnits, swotUnits, attUnits };
  }, [allRphs, swotList, kehadiranSesi]);

  const unitDataMap = useMemo(() => {
    const map = {};
    UNITS.forEach((u) => {
      const members = students
        .filter(
          (m) =>
            m.Unit_Beruniform === u.nama ||
            m.Kelab_Persatuan === u.nama ||
            m.Sukan_Permainan === u.nama
        )
        .sort((a, b) => `${a.Kelas || ''} ${a.Nama || ''}`.localeCompare(`${b.Kelas || ''} ${b.Nama || ''}`));
      const sessions = kehadiranSesi.filter((s) => s.Unit === u.nama);
      const rphs = allRphs
        .filter((r) => r.Unit === u.nama)
        .sort((a, b) => Number(a.Perjumpaan) - Number(b.Perjumpaan));
      const swots = swotList.filter((s) => s.Unit === u.nama);
      const ajk =
        ajkList.find((a) => a.Unit === u.nama && String(a.Sesi || '') === String(sesi)) ||
        ajkList.find((a) => a.Unit === u.nama) ||
        null;
      map[u.nama] = { members, sessions, rphs, swots, ajk };
    });
    return map;
  }, [students, kehadiranSesi, allRphs, swotList, ajkList, sesi]);

  const visibleUnits = useMemo(() => {
    if (unitCatFilter === 'Semua') return UNITS;
    return UNITS.filter((u) => u.kategori === unitCatFilter);
  }, [unitCatFilter]);

  const runExport = async (key, fn, successMsg) => {
    if (busyKey) return;
    setBusyKey(key);
    try {
      await fn();
      if (successMsg) showToast(successMsg, 'success');
    } catch (err) {
      showToast(err?.message || 'Gagal menjana fail eksport.', 'error');
    } finally {
      setBusyKey('');
    }
  };

  const collectFullYearAttendanceData = async () => {
    const cached = fullYearCacheRef.current;
    if (cached && Date.now() - cached.ts < 30000) return cached.data;

    const allSessions = [];
    const allMatrixRows = [];
    let completed = 0;
    setFullYearProgress(0);

    // Kumpul matriks 16 unit secara berkelompok (4 selari) agar pantas & selamat bagi had GAS
    const queue = [...UNITS];
    const worker = async () => {
      while (queue.length > 0 && mountedRef.current) {
        const u = queue.shift();
        if (!u) return;
        const data = await fetchUnitAttendance(u.nama, false, db);
        if (!mountedRef.current) return;
        if (Array.isArray(data?.sessions)) allSessions.push(...data.sessions);
        if (Array.isArray(data?.matrix) && data.matrix.length > 0) {
          allMatrixRows.push(...data.matrix);
        } else {
          (unitDataMap[u.nama]?.members || []).forEach((m) => {
            allMatrixRows.push({
              Key_ID: `${m.ID_Murid}__${u.nama}`,
              ID_Murid: m.ID_Murid,
              Nama: m.Nama,
              Kelas: m.Kelas,
              Kategori: u.kategori,
              Unit: u.nama,
              Jumlah_Hadir: 0,
              Jumlah_Sesi: 0,
            });
          });
        }
        completed++;
        if (mountedRef.current) setFullYearProgress(completed);
      }
    };

    await Promise.all(Array.from({ length: 4 }, () => worker()));
    if (!mountedRef.current || completed < UNITS.length) {
      return null;
    }
    const result = { allSessions, allMatrixRows };
    fullYearCacheRef.current = { ts: Date.now(), data: result };
    return result;
  };

  const handleFullYearAttendanceExport = async (type) => {
    if (busyKey) return;
    const key = `att-full-${type}`;
    const popup = prepareIframeDownloadPopup();
    setBusyKey(key);
    try {
      const collected = await collectFullYearAttendanceData();
      if (!collected || !mountedRef.current) {
        try {
          popup?.close();
        } catch {}
        return;
      }
      const { allSessions, allMatrixRows } = collected;
      if (type === 'pdf') {
        await exportAttendanceFullYearPdf(UNITS, allSessions, allMatrixRows, db.tetapan, popup);
      } else {
        await exportAttendanceFullYearExcel(
          `Kehadiran_Penuh_Koku_SKSJ_${sesi}`,
          UNITS,
          allMatrixRows,
          allSessions,
          minP,
          popup
        );
      }
      showToast(
        `Eksport ${type === 'pdf' ? 'PDF' : 'Excel'} Kehadiran Penuh 16 Unit berjaya dijana.`,
        'success'
      );
    } catch (err) {
      try {
        popup?.close();
      } catch {}
      showToast(err?.message || 'Gagal menjana eksport penuh 16 unit.', 'error');
    } finally {
      setBusyKey('');
      setFullYearProgress(0);
    }
  };

  const handleUnitAttendanceExport = async (u, type) => {
    if (busyKey) return;
    const key = `unit-att-${u.id}-${type}`;
    const popup = prepareIframeDownloadPopup();
    setBusyKey(key);
    try {
      const data = await fetchUnitAttendance(u.nama, false, db);
      const sessions = Array.isArray(data?.sessions) ? data.sessions : unitDataMap[u.nama]?.sessions || [];
      const matrix =
        Array.isArray(data?.matrix) && data.matrix.length > 0
          ? data.matrix
          : (unitDataMap[u.nama]?.members || []).map((m) => ({
              Key_ID: `${m.ID_Murid}__${u.nama}`,
              ID_Murid: m.ID_Murid,
              Nama: m.Nama,
              Kelas: m.Kelas,
              Kategori: u.kategori,
              Unit: u.nama,
              Jumlah_Hadir: 0,
              Jumlah_Sesi: 0,
            }));
      if (type === 'pdf') {
        await exportAttendanceUnitPdf(u.nama, sessions, matrix, tetapan, popup);
      } else {
        await exportAttendanceExcel(`Kehadiran_${u.singkatan}_${sesi}`, matrix, u.nama, popup);
      }
      showToast(`${type === 'pdf' ? 'PDF' : 'Excel'} Kehadiran ${u.nama} berjaya dijana.`, 'success');
    } catch (err) {
      try {
        popup?.close();
      } catch {}
      showToast(err?.message || 'Gagal menjana fail eksport.', 'error');
    } finally {
      setBusyKey('');
    }
  };

  const collectFullYearTahun3AttendanceData = async () => {
    const cached = fullYearT3CacheRef.current;
    if (cached && Date.now() - cached.ts < 30000) return cached.data;

    const allSessions = [];
    const allMatrixRows = [];
    let completed = 0;
    setFullYearProgress(0);

    const queue = [...UNITS_TAHUN3];
    const worker = async () => {
      while (queue.length > 0 && mountedRef.current) {
        const u = queue.shift();
        if (!u) return;
        const data = await fetchTahun3UnitAttendance(u.nama, false, t3Db);
        if (!mountedRef.current) return;
        if (Array.isArray(data?.sessions)) allSessions.push(...data.sessions);
        if (Array.isArray(data?.matrix) && data.matrix.length > 0) {
          allMatrixRows.push(...data.matrix);
        } else {
          (t3UnitDataMap[u.nama]?.members || []).forEach((m) => {
            allMatrixRows.push({
              Key_ID: `${m.ID_Murid}__T3_${u.nama}`,
              ID_Murid: m.ID_Murid,
              Nama: m.Nama,
              Kelas: m.Kelas,
              Kategori: u.kategori,
              Unit: u.nama,
              Jumlah_Hadir: 0,
              Jumlah_Sesi: 0,
            });
          });
        }
        completed++;
        if (mountedRef.current) setFullYearProgress(completed);
      }
    };

    await Promise.all(Array.from({ length: 4 }, () => worker()));
    if (!mountedRef.current || completed < UNITS_TAHUN3.length) {
      return null;
    }
    const result = { allSessions, allMatrixRows };
    fullYearT3CacheRef.current = { ts: Date.now(), data: result };
    return result;
  };

  const handleFullYearTahun3AttendanceExport = async (type) => {
    if (busyKey) return;
    const key = `t3-att-full-${type}`;
    const popup = prepareIframeDownloadPopup();
    setBusyKey(key);
    try {
      const collected = await collectFullYearTahun3AttendanceData();
      if (!collected || !mountedRef.current) {
        try {
          popup?.close();
        } catch {}
        return;
      }
      const { allSessions, allMatrixRows } = collected;
      if (type === 'pdf') {
        await exportAttendanceFullYearPdf(UNITS_TAHUN3, allSessions, allMatrixRows, tetapan, popup, T3_PDF_OPTIONS);
      } else {
        await exportAttendanceFullYearExcel(
          `Kehadiran_Penuh_Koku_T3_SKSJ_${sesi}`,
          UNITS_TAHUN3,
          allMatrixRows,
          allSessions,
          minP,
          popup
        );
      }
      showToast(
        `Eksport ${type === 'pdf' ? 'PDF' : 'Excel'} Kehadiran Penuh Tahun 3 (${UNITS_TAHUN3.length} Unit) berjaya dijana.`,
        'success'
      );
    } catch (err) {
      try {
        popup?.close();
      } catch {}
      showToast(err?.message || 'Gagal menjana eksport penuh Tahun 3.', 'error');
    } finally {
      setBusyKey('');
      setFullYearProgress(0);
    }
  };

  const handleTahun3UnitAttendanceExport = async (u, type) => {
    if (busyKey) return;
    const key = `t3-unit-att-${u.id}-${type}`;
    const popup = prepareIframeDownloadPopup();
    setBusyKey(key);
    try {
      const data = await fetchTahun3UnitAttendance(u.nama, false, t3Db);
      const sessions = Array.isArray(data?.sessions) ? data.sessions : t3UnitDataMap[u.nama]?.sessions || [];
      const matrix =
        Array.isArray(data?.matrix) && data.matrix.length > 0
          ? data.matrix
          : (t3UnitDataMap[u.nama]?.members || []).map((m) => ({
              Key_ID: `${m.ID_Murid}__T3_${u.nama}`,
              ID_Murid: m.ID_Murid,
              Nama: m.Nama,
              Kelas: m.Kelas,
              Kategori: u.kategori,
              Unit: u.nama,
              Jumlah_Hadir: 0,
              Jumlah_Sesi: 0,
            }));
      if (type === 'pdf') {
        await exportAttendanceUnitPdf(u.nama, sessions, matrix, tetapan, popup, T3_PDF_OPTIONS);
      } else {
        await exportAttendanceExcel(`Kehadiran_T3_${u.singkatan}_${sesi}`, matrix, `T3 ${u.nama}`, popup);
      }
      showToast(
        `${type === 'pdf' ? 'PDF' : 'Excel'} Kehadiran Tahun 3 (${u.nama}) berjaya dijana.`,
        'success'
      );
    } catch (err) {
      try {
        popup?.close();
      } catch {}
      showToast(err?.message || 'Gagal menjana fail eksport Tahun 3.', 'error');
    } finally {
      setBusyKey('');
    }
  };

  const isBusy = Boolean(busyKey);

  return (
    <div className="space-y-6">
      {/* Cohort Switcher for Pusat Eksport */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
          {[
            { id: 'tahap2', label: 'Tahap 2 (Tahun 4–6)' },
            { id: 'tahun3', label: 'Koku Tahun 3' },
          ].map((c) => {
            const active = cohort === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setCohort(c.id);
                  if (c.id === 'tahun3' && !t3Db && onReloadTahun3) {
                    onReloadTahun3(false);
                  }
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {c.id === 'tahun3' && <GraduationCap className="w-3.5 h-3.5" />}
                <span>{c.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {cohort === 'tahun3' ? (
        loadingT3 && !t3Db ? (
          <div className="k-card p-12 flex flex-col items-center justify-center gap-2 text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-[#a91d26]" />
            <span className="text-xs font-medium">Memuatkan data eksport Koku Tahun 3...</span>
          </div>
        ) : (
          <>
            {/* BAHAGIAN 1 (TAHUN 3): EKSPORT KESELURUHAN */}
            <section className="space-y-3.5">
              <div>
                <div className="k-eyebrow">Admin Sahaja · Fail Gabungan Koku Tahun 3</div>
                <h2 className="font-display font-bold text-base sm:text-lg text-slate-950 mt-0.5">
                  Eksport Keseluruhan Koku Tahun 3 (Semua {UNITS_TAHUN3.length} Unit · Tanpa Kelab Kerjaya)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Himpunan rekod Kehadiran, RPH &amp; Laporan Mingguan dan Senarai Murid Tahun 3 Sesi {sesi}.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {/* 1. Kehadiran Penuh Tahun 3 */}
                <div className="k-card p-4 sm:p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className="w-10 h-10 rounded-xl bg-[#fdf2f3] text-[#a91d26] flex items-center justify-center shrink-0">
                      <ClipboardCheck className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-sm text-slate-950">
                          Kehadiran Tahun 3 ({UNITS_TAHUN3.length} Unit)
                        </h3>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 tabular-nums">
                          {t3KehadiranSesi.length} sesi · {t3SummaryCounts.attUnits}/{UNITS_TAHUN3.length} unit
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        Rumusan kehadiran murid &amp; guru Koku Tahun 3 bagi kesemua {UNITS_TAHUN3.length} unit.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleFullYearTahun3AttendanceExport('pdf')}
                      className="k-btn-primary text-xs py-2 px-3"
                    >
                      {busyKey === 't3-att-full-pdf' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {busyKey === 't3-att-full-pdf'
                          ? `Menjana PDF (${fullYearProgress}/${UNITS_TAHUN3.length})...`
                          : 'PDF Penuh (T3)'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleFullYearTahun3AttendanceExport('excel')}
                      className="k-btn-secondary text-xs py-2 px-3"
                    >
                      {busyKey === 't3-att-full-excel' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
                      ) : (
                        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                      )}
                      <span>
                        {busyKey === 't3-att-full-excel'
                          ? `Menjana Excel (${fullYearProgress}/${UNITS_TAHUN3.length})...`
                          : 'Excel Penuh (T3)'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* 2. RPH & Laporan Tahun 3 */}
                <div className="k-card p-4 sm:p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                      <BookOpen className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-sm text-slate-950">RPH &amp; Laporan Tahun 3</h3>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 tabular-nums">
                          {t3Rphs.length} RPH · {t3SummaryCounts.rphUnits}/{UNITS_TAHUN3.length} unit
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        Jadual rumusan status RPH Tahun 3 diikuti kompilasi penuh setiap helaian RPH yang direkodkan.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      disabled={isBusy || t3Rphs.length === 0}
                      onClick={() =>
                        runExport(
                          't3-rph-all',
                          () => exportRphAllUnitsPdf(UNITS_TAHUN3, t3Rphs, tetapan, T3_PDF_OPTIONS),
                          'PDF Kompilasi RPH Tahun 3 Semua Unit berjaya dijana.'
                        )
                      }
                      className="k-btn-primary text-xs py-2 px-3"
                    >
                      {busyKey === 't3-rph-all' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>{busyKey === 't3-rph-all' ? 'Menjana PDF...' : 'PDF RPH T3 Semua Unit'}</span>
                    </button>
                  </div>
                </div>

                {/* 3. Senarai Murid Tahun 3 */}
                <div className="k-card p-4 sm:p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                      <Users className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-sm text-slate-950">Senarai Murid Tahun 3</h3>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 tabular-nums">
                          {t3Students.length} murid aktif
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        Senarai penuh murid Tahun 3 ikut {UNITS_TAHUN3.length} unit, semua kelas (PDF), atau data lengkap Excel.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      disabled={isBusy || t3Students.length === 0}
                      onClick={() =>
                        runExport(
                          't3-murid-units',
                          () => exportStudentListAllUnitsPdf(UNITS_TAHUN3, t3Students, tetapan, T3_PDF_OPTIONS),
                          `PDF Senarai Ahli Tahun 3 Semua ${UNITS_TAHUN3.length} Unit berjaya dijana.`
                        )
                      }
                      className="k-btn-primary text-xs py-2 px-3"
                    >
                      {busyKey === 't3-murid-units' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>PDF Ikut {UNITS_TAHUN3.length} Unit</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy || t3Students.length === 0}
                      onClick={() =>
                        runExport(
                          't3-murid-all-pdf',
                          () =>
                            exportStudentListPdf(
                              'SENARAI PENUH MURID KOKURIKULUM TAHUN 3',
                              `SEMUA KELAS TAHUN 3 · SESI ${sesi}`,
                              [...t3Students].sort((a, b) =>
                                `${a.Kelas || ''} ${a.Nama || ''}`.localeCompare(`${b.Kelas || ''} ${b.Nama || ''}`)
                              ),
                              tetapan,
                              'kelas'
                            ),
                          'PDF Senarai Penuh Murid Tahun 3 berjaya dijana.'
                        )
                      }
                      className="k-btn-secondary text-xs py-2 px-3"
                    >
                      <Download className="w-3.5 h-3.5 text-[#a91d26]" />
                      <span>PDF Semua</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy || t3Students.length === 0}
                      onClick={() =>
                        runExport(
                          't3-murid-all-excel',
                          () =>
                            exportStudentsExcel(
                              `Senarai_Murid_Koku_T3_SKSJ_${sesi}`,
                              [...t3Students].sort((a, b) =>
                                `${a.Kelas || ''} ${a.Nama || ''}`.localeCompare(`${b.Kelas || ''} ${b.Nama || ''}`)
                              )
                            ),
                          'Excel Senarai Penuh Murid Tahun 3 berjaya dijana.'
                        )
                      }
                      className="k-btn-secondary text-xs py-2 px-3"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Excel</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* BAHAGIAN 2 (TAHUN 3): EKSPORT MENGIKUT UNIT */}
            <section className="k-card overflow-hidden">
              <div className="px-5 sm:px-6 py-4 border-b border-slate-100 space-y-3">
                <div>
                  <h2 className="font-bold text-[15px] text-slate-950">
                    Eksport Mengikut Unit Tahun 3 ({t3VisibleUnits.length} Unit)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Muat turun Kehadiran, Kompilasi RPH penuh dan Senarai Ahli Tahun 3 bagi setiap unit (tanpa Kelab Kerjaya).
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: 'Semua', label: `Semua (${UNITS_TAHUN3.length})` },
                    ...CATEGORIES.map((c) => ({
                      id: c.id,
                      label: `${c.label} (${UNITS_TAHUN3.filter((u) => u.kategori === c.id).length})`,
                    })),
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setUnitCatFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        unitCatFilter === tab.id
                          ? 'bg-[#a91d26] text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {t3VisibleUnits.map((u) => {
                  const info = t3UnitDataMap[u.nama] || { members: [], sessions: [], rphs: [] };
                  const attPdfKey = `t3-unit-att-${u.id}-pdf`;
                  const attXlsKey = `t3-unit-att-${u.id}-excel`;
                  const rphKey = `t3-unit-rph-${u.id}`;
                  const ahliKey = `t3-unit-ahli-${u.id}`;

                  return (
                    <div
                      key={u.id}
                      className="px-5 sm:px-6 py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-slate-950">{u.nama}</span>
                          <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                            {u.kategori}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-slate-500 tabular-nums">
                          <span>
                            Ahli T3: <strong className="text-slate-700">{info.members.length}/{TAHUN3_MAX_STUDENTS}</strong>
                          </span>
                          <span>
                            Sesi Hadir: <strong className="text-slate-700">{info.sessions.length}/{minP}</strong>
                          </span>
                          <span>
                            RPH T3: <strong className="text-slate-700">{info.rphs.length}/{minP}</strong>
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleTahun3UnitAttendanceExport(u, 'pdf')}
                          className="k-btn-secondary text-xs py-1.5 px-2.5"
                        >
                          {busyKey === attPdfKey ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#a91d26]" />
                          ) : (
                            <Download className="w-3.5 h-3.5 text-[#a91d26]" />
                          )}
                          <span>Hadir PDF</span>
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleTahun3UnitAttendanceExport(u, 'excel')}
                          className="k-btn-secondary text-xs py-1.5 px-2.5"
                        >
                          {busyKey === attXlsKey ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
                          ) : (
                            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                          )}
                          <span>Hadir Excel</span>
                        </button>

                        <button
                          type="button"
                          disabled={isBusy || info.rphs.length === 0}
                          onClick={() =>
                            runExport(
                              rphKey,
                              () => exportRphCompilationPdf(u.nama, info.rphs, tetapan, T3_PDF_OPTIONS),
                              `PDF Kompilasi RPH Tahun 3 (${u.nama}) berjaya dijana.`
                            )
                          }
                          className="k-btn-secondary text-xs py-1.5 px-2.5"
                        >
                          {busyKey === rphKey ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" />
                          ) : (
                            <BookOpen className="w-3.5 h-3.5 text-blue-700" />
                          )}
                          <span>RPH ({info.rphs.length})</span>
                        </button>

                        <button
                          type="button"
                          disabled={isBusy || info.members.length === 0}
                          onClick={() =>
                            runExport(
                              ahliKey,
                              () =>
                                exportStudentListPdf(
                                  'SENARAI NAMA AHLI UNIT (KOKURIKULUM TAHUN 3)',
                                  `${u.nama} (${u.kategori}) · TAHUN 3 · SESI ${sesi}`,
                                  info.members,
                                  tetapan,
                                  'unit'
                                ),
                              `PDF Senarai Ahli Tahun 3 (${u.nama}) berjaya dijana.`
                            )
                          }
                          className="k-btn-secondary text-xs py-1.5 px-2.5"
                        >
                          {busyKey === ahliKey ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-700" />
                          ) : (
                            <Users className="w-3.5 h-3.5 text-indigo-700" />
                          )}
                          <span>Ahli</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )
      ) : (
        <>
      {/* BAHAGIAN 1: EKSPORT KESELURUHAN SEMUA UNIT */}
      <section className="space-y-3.5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="k-eyebrow">Admin Sahaja · Fail Gabungan Sekolah</div>
            <h2 className="font-display font-bold text-base sm:text-lg text-slate-950 mt-0.5">
              Eksport Keseluruhan (Semua {UNITS.length} Unit)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Muat turun himpunan penuh rekod kokurikulum Sesi {sesi} dalam satu fail PDF atau Excel rasmi untuk arkib hujung tahun.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* 1. Kehadiran Penuh 16 Unit */}
          <div className="k-card p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#fdf2f3] text-[#a91d26] flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-sm text-slate-950">Kehadiran Penuh (16 Unit)</h3>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 tabular-nums">
                    {kehadiranSesi.length} sesi · {summaryCounts.attUnits}/{UNITS.length} unit
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Rumusan hujung tahun berserta matriks kehadiran murid &amp; guru bagi kesemua 16 unit.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleFullYearAttendanceExport('pdf')}
                className="k-btn-primary text-xs py-2 px-3"
              >
                {busyKey === 'att-full-pdf' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>
                  {busyKey === 'att-full-pdf'
                    ? `Menjana PDF (${fullYearProgress}/${UNITS.length})...`
                    : 'PDF Penuh 16 Unit'}
                </span>
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleFullYearAttendanceExport('excel')}
                className="k-btn-secondary text-xs py-2 px-3"
              >
                {busyKey === 'att-full-excel' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
                ) : (
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                )}
                <span>
                  {busyKey === 'att-full-excel'
                    ? `Menjana Excel (${fullYearProgress}/${UNITS.length})...`
                    : 'Excel Penuh 16 Unit'}
                </span>
              </button>
            </div>
          </div>

          {/* 2. Kompilasi Penuh RPH & Laporan Mingguan */}
          <div className="k-card p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-sm text-slate-950">RPH &amp; Laporan Mingguan (Semua Unit)</h3>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 tabular-nums">
                    {allRphs.length} RPH · {summaryCounts.rphUnits}/{UNITS.length} unit
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Jadual rumusan status RPH semua 16 unit diikuti kompilasi penuh setiap helaian RPH yang direkodkan.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isBusy || allRphs.length === 0}
                onClick={() =>
                  runExport(
                    'rph-all',
                    () => exportRphAllUnitsPdf(UNITS, allRphs, tetapan),
                    'PDF Kompilasi RPH Semua Unit berjaya dijana.'
                  )
                }
                className="k-btn-primary text-xs py-2 px-3"
              >
                {busyKey === 'rph-all' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{busyKey === 'rph-all' ? 'Menjana PDF...' : 'PDF RPH Semua Unit'}</span>
              </button>
            </div>
          </div>

          {/* 3. Senarai Penuh Murid Kokurikulum */}
          <div className="k-card p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-sm text-slate-950">Senarai Murid Kokurikulum</h3>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 tabular-nums">
                    {students.length} murid aktif
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Senarai penuh murid ikut 16 unit, senarai menyeluruh semua kelas (PDF), atau data lengkap Excel.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isBusy || students.length === 0}
                onClick={() =>
                  runExport(
                    'murid-units',
                    () => exportStudentListAllUnitsPdf(UNITS, students, tetapan),
                    'PDF Senarai Ahli Semua 16 Unit berjaya dijana.'
                  )
                }
                className="k-btn-primary text-xs py-2 px-3"
              >
                {busyKey === 'murid-units' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>PDF Ikut 16 Unit</span>
              </button>
              <button
                type="button"
                disabled={isBusy || students.length === 0}
                onClick={() =>
                  runExport(
                    'murid-all-pdf',
                    () =>
                      exportStudentListPdf(
                        'SENARAI PENUH MURID KOKURIKULUM',
                        `SEMUA KELAS · SESI ${sesi}`,
                        [...students].sort((a, b) =>
                          `${a.Kelas || ''} ${a.Nama || ''}`.localeCompare(`${b.Kelas || ''} ${b.Nama || ''}`)
                        ),
                        tetapan,
                        'kelas'
                      ),
                    'PDF Senarai Penuh Murid berjaya dijana.'
                  )
                }
                className="k-btn-secondary text-xs py-2 px-3"
              >
                <Download className="w-3.5 h-3.5 text-[#a91d26]" />
                <span>PDF Semua Kelas</span>
              </button>
              <button
                type="button"
                disabled={isBusy || students.length === 0}
                onClick={() =>
                  runExport(
                    'murid-all-excel',
                    () =>
                      exportStudentsExcel(
                        `Senarai_Murid_Koku_SKSJ_${sesi}`,
                        [...students].sort((a, b) =>
                          `${a.Kelas || ''} ${a.Nama || ''}`.localeCompare(`${b.Kelas || ''} ${b.Nama || ''}`)
                        )
                      ),
                    'Excel Senarai Penuh Murid berjaya dijana.'
                  )
                }
                className="k-btn-secondary text-xs py-2 px-3"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                <span>Excel</span>
              </button>
            </div>
          </div>

          {/* 4. Penyertaan & Pencapaian (Keseluruhan) */}
          <div className="k-card p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#fef9e7] text-[#9a7209] flex items-center justify-center shrink-0">
                <Medal className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-sm text-slate-950">Penyertaan &amp; Pencapaian</h3>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 tabular-nums">
                    {penyertaanList.length} program
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Himpunan keseluruhan rekod penyertaan &amp; pencapaian murid peringkat luar sekolah (PAJSK).
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isBusy || penyertaanList.length === 0}
                onClick={() =>
                  runExport(
                    'penyertaan-pdf',
                    () => exportPenyertaanPdf(penyertaanList, tetapan),
                    'PDF Penyertaan & Pencapaian Keseluruhan berjaya dijana.'
                  )
                }
                className="k-btn-primary text-xs py-2 px-3"
              >
                {busyKey === 'penyertaan-pdf' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>PDF Keseluruhan</span>
              </button>
              <button
                type="button"
                disabled={isBusy || penyertaanList.length === 0}
                onClick={() =>
                  runExport(
                    'penyertaan-excel',
                    () => exportPenyertaanExcel('Data_Penyertaan_Keseluruhan_SKSJ', penyertaanList),
                    'Excel Penyertaan & Pencapaian Keseluruhan berjaya dijana.'
                  )
                }
                className="k-btn-secondary text-xs py-2 px-3"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                <span>Excel Keseluruhan</span>
              </button>
            </div>
          </div>

          {/* 5. Analisis SWOT Semua Unit */}
          <div className="k-card p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <ClipboardList className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-sm text-slate-950">Analisis SWOT (Semua Unit)</h3>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 tabular-nums">
                    {swotList.length} rekod · {summaryCounts.swotUnits}/{UNITS.length} unit
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Kompilasi keseluruhan laporan Analisis SWOT (Fasa 1–3) semua unit kokurikulum dalam 1 fail PDF.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isBusy || swotList.length === 0}
                onClick={() =>
                  runExport(
                    'swot-all',
                    () => exportSwotAllUnitsPdf(swotList, tetapan, 'Semua_Unit'),
                    'PDF Kompilasi SWOT Semua Unit berjaya dijana.'
                  )
                }
                className="k-btn-primary text-xs py-2 px-3"
              >
                {busyKey === 'swot-all' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{busyKey === 'swot-all' ? 'Menjana PDF...' : 'PDF SWOT Semua Unit'}</span>
              </button>
            </div>
          </div>

          {/* 6. AJK Murid & Carta Organisasi Semua Unit */}
          <div className="k-card p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center shrink-0">
                <Network className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-sm text-slate-950">AJK Murid &amp; Carta Organisasi</h3>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 tabular-nums">
                    {ajkList.length}/{UNITS.length} unit diisi
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Eksport senarai penuh AJK Murid semua unit ataupun kompilasi visual Carta Organisasi semua unit.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isBusy || ajkList.length === 0}
                onClick={() =>
                  runExport(
                    'ajk-all',
                    () => exportAjkAllUnitsPdf(UNITS, ajkList, tetapan),
                    'PDF Senarai AJK Semua Unit berjaya dijana.'
                  )
                }
                className="k-btn-primary text-xs py-2 px-3"
              >
                {busyKey === 'ajk-all' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>PDF Senarai AJK</span>
              </button>
              <button
                type="button"
                disabled={isBusy || ajkList.length === 0}
                onClick={() =>
                  runExport(
                    'carta-all',
                    () => exportCartaOrganisasiAllUnitsPdf(UNITS, ajkList, tetapan),
                    'PDF Carta Organisasi Semua Unit berjaya dijana.'
                  )
                }
                className="k-btn-secondary text-xs py-2 px-3"
              >
                {busyKey === 'carta-all' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#a91d26]" />
                ) : (
                  <Network className="w-3.5 h-3.5 text-[#a91d26]" />
                )}
                <span>PDF Carta Organisasi</span>
              </button>
            </div>
          </div>

          {/* 7. Laporan Aktiviti Kokurikulum (OPR) */}
          <div className="k-card p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-sm text-slate-950">Laporan Aktiviti Kokurikulum (OPR)</h3>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 tabular-nums">
                    {laporanAktiviti.length} laporan
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Kompilasi semua laporan aktiviti bergambar (OPR) merentasi semua unit &amp; program umum sekolah.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isBusy || laporanAktiviti.length === 0}
                onClick={() =>
                  runExport(
                    'opr-all',
                    () => exportLaporanAktivitiAllPdf(laporanAktiviti, tetapan),
                    'PDF Kompilasi Laporan Aktiviti (OPR) berjaya dijana.'
                  )
                }
                className="k-btn-primary text-xs py-2 px-3"
              >
                {busyKey === 'opr-all' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{busyKey === 'opr-all' ? 'Menjana PDF...' : 'PDF Semua OPR'}</span>
              </button>
            </div>
          </div>

          {/* 8. Laporan Pertandingan Peringkat Sekolah */}
          <div className="k-card p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-rose-50 text-[#a91d26] flex items-center justify-center shrink-0">
                <Trophy className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-sm text-slate-950">Pertandingan Peringkat Sekolah</h3>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 tabular-nums">
                    {pertandinganList.length} pertandingan
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Kompilasi semua laporan pertandingan peringkat sekolah berserta senarai lengkap pemenang tempat 1–5.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isBusy || pertandinganList.length === 0}
                onClick={() =>
                  runExport(
                    'tanding-all',
                    () => exportPertandinganAllPdf(pertandinganList, tetapan),
                    'PDF Kompilasi Pertandingan Sekolah berjaya dijana.'
                  )
                }
                className="k-btn-primary text-xs py-2 px-3"
              >
                {busyKey === 'tanding-all' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{busyKey === 'tanding-all' ? 'Menjana PDF...' : 'PDF Semua Pertandingan'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* BAHAGIAN 2: EKSPORT MENGIKUT UNIT (16 UNIT KOKURIKULUM) */}
      <section className="k-card overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-bold text-[15px] text-slate-950">
                Eksport Mengikut Unit ({visibleUnits.length} Unit)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Muat turun Kehadiran, Kompilasi RPH penuh, SWOT, AJK, Carta Organisasi dan Senarai Ahli bagi setiap unit secara berasingan.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[{ id: 'Semua', label: `Semua (${UNITS.length})` }, ...CATEGORIES.map((c) => ({
              id: c.id,
              label: `${c.label} (${UNITS.filter((u) => u.kategori === c.id).length})`,
            }))].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setUnitCatFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  unitCatFilter === tab.id
                    ? 'bg-[#a91d26] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {visibleUnits.map((u) => {
            const info = unitDataMap[u.nama] || {
              members: [],
              sessions: [],
              rphs: [],
              swots: [],
              ajk: null,
            };
            const attPdfKey = `unit-att-${u.id}-pdf`;
            const attXlsKey = `unit-att-${u.id}-excel`;
            const rphKey = `unit-rph-${u.id}`;
            const swotKey = `unit-swot-${u.id}`;
            const ajkKey = `unit-ajk-${u.id}`;
            const cartaKey = `unit-carta-${u.id}`;
            const ahliKey = `unit-ahli-${u.id}`;

            return (
              <div
                key={u.id}
                className="px-5 sm:px-6 py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-slate-950">{u.nama}</span>
                    <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {u.kategori}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-slate-500 tabular-nums">
                    <span>Ahli: <strong className="text-slate-700">{info.members.length}</strong></span>
                    <span>Sesi Hadir: <strong className="text-slate-700">{info.sessions.length}/{minP}</strong></span>
                    <span>RPH: <strong className="text-slate-700">{info.rphs.length}/{minP}</strong></span>
                    <span>SWOT: <strong className="text-slate-700">{info.swots.length}/3</strong></span>
                    <span>AJK: <strong className={info.ajk ? 'text-emerald-700' : 'text-slate-400'}>{info.ajk ? 'Diisi' : 'Belum'}</strong></span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleUnitAttendanceExport(u, 'pdf')}
                    className="k-btn-secondary text-xs py-1.5 px-2.5"
                    title="Muat turun PDF Kehadiran unit ini"
                  >
                    {busyKey === attPdfKey ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#a91d26]" />
                    ) : (
                      <Download className="w-3.5 h-3.5 text-[#a91d26]" />
                    )}
                    <span>Hadir PDF</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleUnitAttendanceExport(u, 'excel')}
                    className="k-btn-secondary text-xs py-1.5 px-2.5"
                    title="Muat turun Excel Kehadiran unit ini"
                  >
                    {busyKey === attXlsKey ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
                    ) : (
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                    )}
                    <span>Hadir Excel</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy || info.rphs.length === 0}
                    onClick={() =>
                      runExport(
                        rphKey,
                        () => exportRphCompilationPdf(u.nama, info.rphs, tetapan),
                        `PDF Kompilasi RPH ${u.nama} (${info.rphs.length} perjumpaan) berjaya dijana.`
                      )
                    }
                    className="k-btn-secondary text-xs py-1.5 px-2.5"
                    title="Muat turun Kompilasi Penuh RPH unit ini"
                  >
                    {busyKey === rphKey ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" />
                    ) : (
                      <BookOpen className="w-3.5 h-3.5 text-blue-700" />
                    )}
                    <span>RPH ({info.rphs.length})</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy || info.swots.length === 0}
                    onClick={() =>
                      runExport(
                        swotKey,
                        () =>
                          info.swots.length === 1
                            ? exportSwotPdf(info.swots[0], tetapan)
                            : exportSwotAllUnitsPdf(info.swots, tetapan, u.nama),
                        `PDF Analisis SWOT ${u.nama} berjaya dijana.`
                      )
                    }
                    className="k-btn-secondary text-xs py-1.5 px-2.5"
                    title="Muat turun PDF Analisis SWOT unit ini"
                  >
                    {busyKey === swotKey ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
                    ) : (
                      <ClipboardList className="w-3.5 h-3.5 text-emerald-700" />
                    )}
                    <span>SWOT ({info.swots.length})</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy || !info.ajk}
                    onClick={() =>
                      runExport(
                        ajkKey,
                        () => exportAjkPdf(info.ajk, tetapan),
                        `PDF Senarai AJK ${u.nama} berjaya dijana.`
                      )
                    }
                    className="k-btn-secondary text-xs py-1.5 px-2.5"
                    title="Muat turun PDF Senarai AJK unit ini"
                  >
                    {busyKey === ajkKey ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-600" />
                    ) : (
                      <Download className="w-3.5 h-3.5 text-slate-600" />
                    )}
                    <span>AJK</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy || !info.ajk}
                    onClick={() =>
                      runExport(
                        cartaKey,
                        () => exportCartaOrganisasiPdf(info.ajk, tetapan, 'semua'),
                        `PDF Carta Organisasi ${u.nama} berjaya dijana.`
                      )
                    }
                    className="k-btn-secondary text-xs py-1.5 px-2.5"
                    title="Muat turun PDF Carta Organisasi unit ini"
                  >
                    {busyKey === cartaKey ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-700" />
                    ) : (
                      <Network className="w-3.5 h-3.5 text-violet-700" />
                    )}
                    <span>Carta</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy || info.members.length === 0}
                    onClick={() =>
                      runExport(
                        ahliKey,
                        () =>
                          exportStudentListPdf(
                            'SENARAI NAMA AHLI UNIT KOKURIKULUM',
                            `${u.nama} (${u.kategori}) · SESI ${sesi}`,
                            info.members,
                            tetapan,
                            'unit'
                          ),
                        `PDF Senarai Ahli ${u.nama} berjaya dijana.`
                      )
                    }
                    className="k-btn-secondary text-xs py-1.5 px-2.5"
                    title="Muat turun PDF Senarai Ahli unit ini"
                  >
                    {busyKey === ahliKey ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-700" />
                    ) : (
                      <Users className="w-3.5 h-3.5 text-indigo-700" />
                    )}
                    <span>Ahli</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
        </>
      )}
    </div>
  );
}
