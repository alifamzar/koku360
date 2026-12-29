import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Medal,
  Network,
  Trophy,
  Users,
} from 'lucide-react';
import { CATEGORIES, SCHOOL_INFO, UNITS } from '../data/sksjData';
import { fetchUnitAttendance } from '../services/api';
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

export default function PusatEksportPanel({ db, showToast }) {
  const tetapan = db.tetapan || {};
  const sesi = tetapan.sesi || SCHOOL_INFO.sesi;
  const minP = Math.min(15, Math.max(1, Number(tetapan.min_perjumpaan || 12)));

  const [busyKey, setBusyKey] = useState('');
  const [fullYearProgress, setFullYearProgress] = useState(0);
  const [unitCatFilter, setUnitCatFilter] = useState('Semua');
  const fullYearCacheRef = useRef(null);

  useEffect(() => {
    fullYearCacheRef.current = null;
  }, [db]);

  const students = db.murid || [];
  const kehadiranSesi = db.kehadiranSesi || [];
  const allRphs = db.rph || [];
  const swotList = db.swot || [];
  const ajkList = db.ajk || [];
  const laporanAktiviti = db.laporanAktiviti || [];
  const penyertaanList = db.penyertaan || [];
  const pertandinganList = db.pertandingan || [];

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
      const ajk = ajkList.find((a) => a.Unit === u.nama) || null;
      map[u.nama] = { members, sessions, rphs, swots, ajk };
    });
    return map;
  }, [students, kehadiranSesi, allRphs, swotList, ajkList]);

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
    if (fullYearCacheRef.current) return fullYearCacheRef.current;

    const allSessions = [];
    const allMatrixRows = [];
    let completed = 0;
    setFullYearProgress(0);

    // Kumpul matriks 16 unit secara berkelompok (4 selari) agar pantas & selamat bagi had GAS
    const queue = [...UNITS];
    const worker = async () => {
      while (queue.length > 0) {
        const u = queue.shift();
        if (!u) return;
        const data = await fetchUnitAttendance(u.nama, false, db);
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
        setFullYearProgress(completed);
      }
    };

    await Promise.all(Array.from({ length: 4 }, () => worker()));
    const result = { allSessions, allMatrixRows };
    fullYearCacheRef.current = result;
    return result;
  };

  const handleFullYearAttendanceExport = async (type) => {
    if (busyKey) return;
    const key = `att-full-${type}`;
    const popup = prepareIframeDownloadPopup();
    setBusyKey(key);
    try {
      const { allSessions, allMatrixRows } = await collectFullYearAttendanceData();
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

  const isBusy = Boolean(busyKey);

  return (
    <div className="space-y-6">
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
    </div>
  );
}
