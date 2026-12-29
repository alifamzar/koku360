import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Table2,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  CATEGORIES,
  UNITS,
  formatTarikhDMY,
  getUnitMeta,
} from '../data/sksjData';
import { fetchUnitAttendance } from '../services/api';
import { prepareIframeDownloadPopup } from '../utils/downloadHelper';
import { exportAttendanceFullYearPdf, exportAttendanceUnitPdf } from '../utils/pdfEngine';
import { exportAttendanceExcel, exportAttendanceFullYearExcel } from '../utils/exportExcel';

const PAGE_SIZE = 50;

// Label ringkas khas untuk 16 butang pantas unit kokurikulum
const UNIT_SHORT_BUTTON_LABEL = {
  BSMM: 'BSMM',
  PENGAKAP: 'Pengakap',
  TKRS: 'TKRS',
  PPIM: 'PPIM',
  PPT: 'PPT',
  BM: 'BM',
  BI: 'BI',
  PAI: 'PAI',
  STEM: 'STEM',
  KPJ: 'KPJ',
  KERJAYA: 'Kerjaya',
  OLAHRAGA: 'Olahraga',
  BOLASEPAK: 'Bola Sepak',
  BOLAJARING: 'Bola Jaring',
  BADMINTON: 'Badminton',
  CATUR: 'Catur',
};

function getCategoryVisual(kategori) {
  if (kategori === 'Unit Beruniform') {
    return {
      icon: Shield,
      tile: 'bg-indigo-50 text-indigo-700 border-indigo-100',
      badge: 'bg-indigo-50 text-indigo-700',
      activeBtn: 'bg-indigo-700 border-indigo-700 text-white shadow-xs',
      idleBtn: 'bg-white border-slate-200 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/60',
      catDot: 'bg-indigo-600',
    };
  }
  if (kategori === 'Kelab & Persatuan') {
    return {
      icon: BookOpen,
      tile: 'bg-blue-50 text-blue-700 border-blue-100',
      badge: 'bg-blue-50 text-blue-700',
      activeBtn: 'bg-blue-700 border-blue-700 text-white shadow-xs',
      idleBtn: 'bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:bg-blue-50/60',
      catDot: 'bg-blue-600',
    };
  }
  return {
    icon: Trophy,
    tile: 'bg-[#fdf2f3] text-[#a91d26] border-[#f5cfd3]',
    badge: 'bg-[#fdf2f3] text-[#a91d26]',
    activeBtn: 'bg-[#a91d26] border-[#a91d26] text-white shadow-xs',
    idleBtn: 'bg-white border-slate-200 text-slate-700 hover:border-[#e8b4b8] hover:bg-[#fdf2f3]/70',
    catDot: 'bg-[#a91d26]',
  };
}

function shortDateDDMM(isoDate) {
  if (!isoDate) return '';
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return '';
  return `${parts[2]}/${parts[1]}`;
}

export default function KehadiranPage({
  db,
  initialUnit,
  myUnits = [],
  onReload,
  onNavigate,
  showToast,
}) {
  const defaultUnit = initialUnit || myUnits[0] || UNITS[0].nama;
  const [selectedUnit, setSelectedUnit] = useState(defaultUnit);
  const [activeView, setActiveView] = useState('rekod'); // 'rekod' | 'takwim'
  const [tableMode, setTableMode] = useState('sesi'); // 'sesi' | 'matriks'
  const [selectedP, setSelectedP] = useState(1);
  const [query, setQuery] = useState('');
  const [pageIdx, setPageIdx] = useState(1);
  const [takwimCat, setTakwimCat] = useState(() => (getUnitMeta(defaultUnit) || UNITS[0]).kategori);

  const [unitDetail, setUnitDetail] = useState(null);
  const [loadingUnit, setLoadingUnit] = useState(false);
  const [unitError, setUnitError] = useState('');
  const [refreshingAll, setRefreshingAll] = useState(false);
  const [exportingFullYear, setExportingFullYear] = useState(''); // '' | 'pdf' | 'excel'
  const [fullYearProgress, setFullYearProgress] = useState(0);
  const fetchSeqRef = useRef(0);
  const fullYearCacheRef = useRef(null);

  useEffect(() => {
    if (initialUnit) {
      setSelectedUnit(initialUnit);
      const m = getUnitMeta(initialUnit);
      if (m) setTakwimCat(m.kategori);
    }
  }, [initialUnit]);

  const unitMeta = getUnitMeta(selectedUnit) || UNITS[0];
  const minP = Math.min(15, Math.max(1, Number(db.tetapan?.min_perjumpaan || 12)));
  const maxP = Math.min(15, Math.max(minP, Number(db.tetapan?.max_perjumpaan || 15)));
  const catVisual = getCategoryVisual(unitMeta.kategori);
  const CatIcon = catVisual.icon;

  // Kiraan sesi setiap unit untuk penunjuk kecil pada 16 butang unit
  const unitSessionCounts = useMemo(() => {
    const map = {};
    (db.kehadiranSesi || []).forEach((s) => {
      if (!s.Unit) return;
      map[s.Unit] = (map[s.Unit] || 0) + 1;
    });
    return map;
  }, [db.kehadiranSesi]);

  const loadUnitDetail = useCallback(
    async (unitName, fresh = false) => {
      const seq = ++fetchSeqRef.current;
      setLoadingUnit(true);
      setUnitError('');
      try {
        const data = await fetchUnitAttendance(unitName, fresh, db);
        if (seq !== fetchSeqRef.current) return; // Abaikan respons lama jika guru cepat tukar unit lain
        setUnitDetail(data);
        const executed = (data?.sessions || [])
          .map((s) => Number(s.Perjumpaan))
          .filter((n) => n >= 1 && n <= 15)
          .sort((a, b) => b - a);
        setSelectedP(executed[0] || 1);
      } catch (err) {
        if (seq !== fetchSeqRef.current) return;
        setUnitError(err?.message || 'Gagal memuatkan data kehadiran unit.');
      } finally {
        if (seq === fetchSeqRef.current) setLoadingUnit(false);
      }
    },
    [db]
  );

  useEffect(() => {
    fullYearCacheRef.current = null;
  }, [db]);

  useEffect(() => {
    setPageIdx(1);
    setQuery('');
    setTakwimCat(unitMeta.kategori);
    loadUnitDetail(selectedUnit, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedUnit]);

  const handleManualRefresh = async () => {
    setRefreshingAll(true);
    fullYearCacheRef.current = null;
    try {
      await loadUnitDetail(selectedUnit, true);
      if (onReload) await onReload(true);
      showToast?.(`Data kehadiran ${selectedUnit} telah dikemas kini.`, 'success');
    } catch (err) {
      showToast?.(err?.message || 'Gagal mengemas kini data kehadiran.', 'error');
    } finally {
      setRefreshingAll(false);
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
          // Jatuh balik senarai ahli unit daripada pangkalan data induk jika tab masih kosong
          (db.murid || [])
            .filter(
              (m) =>
                m.Unit_Beruniform === u.nama ||
                m.Kelab_Persatuan === u.nama ||
                m.Sukan_Permainan === u.nama
            )
            .forEach((m) => {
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

  const handleFullYearExport = async (type) => {
    if (exportingFullYear) return;
    const popup = prepareIframeDownloadPopup();
    setExportingFullYear(type);
    try {
      const { allSessions, allMatrixRows } = await collectFullYearAttendanceData();
      const sesi = db.tetapan?.sesi || '2027';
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
      showToast?.(
        `Eksport ${type === 'pdf' ? 'PDF' : 'Excel'} Penuh 16 Unit berjaya dijana.`,
        'success'
      );
    } catch (err) {
      try {
        popup?.close();
      } catch {}
      showToast?.(err?.message || 'Gagal menjana eksport penuh 16 unit.', 'error');
    } finally {
      setExportingFullYear('');
      setFullYearProgress(0);
    }
  };

  const kehadiranMeta = db.kehadiranMeta || {};
  const isExternalConnected = Boolean(
    kehadiranMeta.connected || unitDetail?.source === 'external_sheet'
  );
  const sheetDirectUrl =
    unitDetail?.sheetUrl ||
    kehadiranMeta.unitLinks?.[selectedUnit]?.url ||
    kehadiranMeta.sheetUrl ||
    db.tetapan?.kehadiran_sheet_url ||
    '';

  const sessions = useMemo(() => {
    const list = unitDetail?.sessions || (db.kehadiranSesi || []).filter((s) => s.Unit === selectedUnit);
    return [...list].sort((a, b) => Number(a.Perjumpaan) - Number(b.Perjumpaan));
  }, [unitDetail, db.kehadiranSesi, selectedUnit]);

  const sessionMap = useMemo(() => {
    const map = {};
    sessions.forEach((s) => {
      map[Number(s.Perjumpaan)] = s;
    });
    return map;
  }, [sessions]);

  const unitStudentsFallback = useMemo(() => {
    return (db.murid || [])
      .filter(
        (m) =>
          m.Unit_Beruniform === selectedUnit ||
          m.Kelab_Persatuan === selectedUnit ||
          m.Sukan_Permainan === selectedUnit
      )
      .sort((a, b) => `${a.Kelas} ${a.Nama}`.localeCompare(`${b.Kelas} ${b.Nama}`));
  }, [db.murid, selectedUnit]);

  const matrix = useMemo(() => {
    if (unitDetail?.matrix && unitDetail.matrix.length > 0) {
      return unitDetail.matrix;
    }
    return unitStudentsFallback.map((m) => ({
      Key_ID: `${m.ID_Murid}__${selectedUnit}`,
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
  }, [unitDetail, unitStudentsFallback, selectedUnit, unitMeta.kategori]);

  const teachers = unitDetail?.teachers || [];

  const unitTakwimRows = useMemo(() => {
    const catList = db.takwim?.[unitMeta.kategori] || [];
    const map = {};
    catList.forEach((item) => {
      map[Number(item.perjumpaan)] = item;
    });
    return map;
  }, [db.takwim, unitMeta.kategori]);

  const activeSession = sessionMap[selectedP] || null;
  const activeTakwim = unitTakwimRows[selectedP] || null;

  const filteredMatrix = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return matrix;
    return matrix.filter((r) => `${r.Nama} ${r.Kelas} ${r.ID_Murid}`.toLowerCase().includes(q));
  }, [matrix, query]);

  const totalPages = Math.max(1, Math.ceil(filteredMatrix.length / PAGE_SIZE));
  const safePage = Math.min(pageIdx, totalPages);
  const pagedMatrix = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredMatrix.slice(start, start + PAGE_SIZE);
  }, [filteredMatrix, safePage]);

  useEffect(() => {
    setPageIdx(1);
  }, [query]);

  const takwimCategoryRows = useMemo(() => {
    const raw = db.takwim?.[takwimCat] || [];
    if (raw.length > 0) return raw;
    return Array.from({ length: maxP }, (_, idx) => ({
      perjumpaan: idx + 1,
      tarikh: '',
      hari: '',
      catatan: '',
    }));
  }, [db.takwim, takwimCat, maxP]);

  return (
    <div className="space-y-5">
      {/* Eyebrow & Clear 2-Tab Navigation Strip */}
      <div className="space-y-3">
        <div className="k-eyebrow">Pengurusan Mingguan · Mod View &amp; Google Sheets</div>

        <div
          role="tablist"
          aria-label="Paparan Kehadiran"
          className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs max-w-lg"
        >
          {[
            {
              id: 'rekod',
              label: 'Rekod Kehadiran',
              mobileLabel: 'Rekod',
              meta: `${sessions.length} sesi`,
              icon: Table2,
            },
            {
              id: 'takwim',
              label: 'Takwim Perjumpaan',
              mobileLabel: 'Takwim',
              meta: `P1–P${maxP}`,
              icon: CalendarDays,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveView(tab.id)}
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

      {/* Notice if external Attendance Google Sheet is not linked yet */}
      {!isExternalConnected && (
        <section className="rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-bold">Google Sheets Kehadiran Asing Belum Dipautkan</div>
              <p className="text-amber-900/90 leading-relaxed">
                {kehadiranMeta.error
                  ? `Ralat sambungan Sheets Kehadiran: ${kehadiranMeta.error}`
                  : 'Kehadiran kini diisi terus di Google Sheets Kehadiran (checkbox P1–P15 + pemicu Hadir Semua) dan dipapar secara View-Only di sini. Admin boleh memautkan URL Sheets tersebut di halaman Tetapan.'}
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

      {/* 16-Unit Quick Picker Card + Dropdown + Google Sheets CTA */}
      <section className="k-card p-5 sm:p-6 space-y-4">
        {/* Selected Unit Header, Dropdown & Action Buttons */}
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
                {isExternalConnected && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                    <CheckCircle2 className="w-3 h-3" />
                    Google Sheets Aktif
                  </span>
                )}
              </div>
              <select
                aria-label="Pilih Unit Kokurikulum"
                value={selectedUnit}
                onChange={(e) => setSelectedUnit(e.target.value)}
                className="k-input py-1.5 text-sm font-bold max-w-md"
              >
                {CATEGORIES.map((cat) => (
                  <optgroup key={cat.id} label={cat.label}>
                    {UNITS.filter((u) => u.kategori === cat.id).map((u) => (
                      <option key={u.id} value={u.nama}>
                        {myUnits.includes(u.nama) ? '★ ' : ''}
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
                <span>Isi / Edit di Google Sheets</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-85" />
              </a>
            ) : (
              <button
                type="button"
                disabled
                title="Pautan Google Sheets Kehadiran belum ditetapkan di Tetapan Admin"
                className="k-btn-primary min-h-[44px] text-xs py-2.5 px-4"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Sheets Belum Dipaut</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={refreshingAll || loadingUnit}
              className="k-btn-secondary min-h-[44px] text-xs py-2.5 px-3.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingAll || loadingUnit ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* 16 Unit Quick Buttons Grouped by Category */}
        <div className="pt-4 border-t border-slate-100 space-y-2.5">
          {CATEGORIES.map((cat) => {
            const cStyle = getCategoryVisual(cat.id);
            const catUnits = UNITS.filter((u) => u.kategori === cat.id);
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
                        onClick={() => setSelectedUnit(u.nama)}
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

        {/* 4 Compact Unit KPI Tiles (Jumlah Sahaja — Tiada %) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-slate-100">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Ahli Unit
            </div>
            <div className="text-xl font-display font-extrabold text-slate-950 tabular-nums mt-1">
              {matrix.length}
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

      {/* ==================== VIEW 1: REKOD KEHADIRAN (VIEW-ONLY) ==================== */}
      {activeView === 'rekod' && (
        <>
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
                  Ringkasan Perjumpaan (P1–P{maxP})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pilih nombor perjumpaan untuk menyemak jumlah kehadiran murid &amp; guru penasihat.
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
                const tkDate = unitDetail?.dates?.[idx] || unitTakwimRows[p]?.tarikh || rec?.Tarikh || '';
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

            {/* Active Session Detail Strip (Jumlah Kehadiran Sahaja) */}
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

          {/* Student Attendance View-Only Table (Tiada Kolum % PAJSK — Jumlah Hadir Sahaja) */}
          <section className="k-card overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-bold text-[15px] text-slate-950">Senarai Kehadiran Murid</h2>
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

            {filteredMatrix.length === 0 ? (
              <div className="p-10 text-center text-slate-500 space-y-1.5">
                <Users className="w-6 h-6 mx-auto text-slate-400" />
                <p className="text-sm font-medium text-slate-700">
                  Tiada rekod murid ditemui untuk tapisan ini.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-[13px]">
                  <thead className="bg-slate-50/90 border-b border-slate-200/80 text-slate-500 text-[11px] uppercase tracking-[0.06em]">
                    <tr>
                      <th className="py-3 px-3 sm:px-4 text-left w-10 font-semibold">Bil</th>
                      <th className="py-3 px-2 sm:px-3 text-left font-semibold">Nama Murid</th>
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
                    {pagedMatrix.map((row, idx) => {
                      const rowNum = (safePage - 1) * PAGE_SIZE + idx + 1;
                      const st = String(row[`P${selectedP}`] || '').toUpperCase();
                      return (
                        <tr key={row.Key_ID || row.ID_Murid || rowNum} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3 sm:px-4 text-slate-400 tabular-nums">{rowNum}</td>
                          <td className="py-2.5 px-2 sm:px-3 font-medium text-slate-900">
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

            {/* Pagination Footer */}
            {totalPages > 1 && (
              <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/60 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span className="tabular-nums">
                  Memaparkan {(safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, filteredMatrix.length)} daripada {filteredMatrix.length} murid
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPageIdx((p) => Math.max(1, p - 1))}
                    className="k-btn-secondary py-1 px-2.5 text-xs"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Sebelum</span>
                  </button>
                  <span className="px-2 font-semibold tabular-nums">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPageIdx((p) => Math.min(totalPages, p + 1))}
                    className="k-btn-secondary py-1 px-2.5 text-xs"
                  >
                    <span>Seterusnya</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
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
                    Kehadiran Guru Penasihat ({teachers.length})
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

          {/* Unit & Full-Year Export Bar (Bottom) */}
          <section className="k-card px-5 sm:px-6 py-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Eksport Rekod Rasmi Unit (B1)
                </div>
                <div className="text-sm font-semibold text-slate-800 leading-snug mt-0.5">
                  {selectedUnit} · {sessions.length} sesi direkod
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={matrix.length === 0}
                  onClick={() => exportAttendanceUnitPdf(selectedUnit, sessions, matrix, db.tetapan)}
                  className="k-btn-secondary min-h-[44px] text-xs py-2.5 px-3.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#a91d26]" />
                  <span>PDF Unit</span>
                </button>
                <button
                  type="button"
                  disabled={matrix.length === 0}
                  onClick={() => exportAttendanceExcel(`Kehadiran_${selectedUnit}`, matrix, selectedUnit, minP)}
                  className="k-btn-secondary min-h-[44px] text-xs py-2.5 px-3.5"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Excel Unit</span>
                </button>
              </div>
            </div>

            <div className="pt-3.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Eksport Penuh Hujung Tahun (Semua 16 Unit)
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Gabungkan rumusan dan matriks kehadiran kesemua 16 unit dalam 1 fail PDF atau Excel rasmi.
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={Boolean(exportingFullYear)}
                  onClick={() => handleFullYearExport('pdf')}
                  className="k-btn-primary min-h-[44px] text-xs py-2.5 px-3.5"
                >
                  {exportingFullYear === 'pdf' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {exportingFullYear === 'pdf'
                      ? `Menjana PDF (${fullYearProgress}/${UNITS.length})...`
                      : 'PDF Penuh 16 Unit'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(exportingFullYear)}
                  onClick={() => handleFullYearExport('excel')}
                  className="k-btn-secondary min-h-[44px] text-xs py-2.5 px-3.5"
                >
                  {exportingFullYear === 'excel' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
                  ) : (
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                  )}
                  <span>
                    {exportingFullYear === 'excel'
                      ? `Menjana Excel (${fullYearProgress}/${UNITS.length})...`
                      : 'Excel Penuh 16 Unit'}
                  </span>
                </button>
              </div>
            </div>
          </section>
        </>
      )}

      {/* ==================== VIEW 2: TAKWIM PERJUMPAAN ==================== */}
      {activeView === 'takwim' && (
        <section className="k-card overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-[15px] text-slate-950">
                Takwim Perjumpaan Kokurikulum · Sesi {db.tetapan?.sesi || '2027'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ditarik secara langsung daripada tab <strong>TAKWIM</strong> dalam Google Sheets Kehadiran.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setTakwimCat(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    takwimCat === cat.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                  }`}
                >
                  {cat.short} · {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-[13px]">
              <thead className="bg-slate-50/90 border-b border-slate-200/80 text-slate-500 text-[11px] uppercase tracking-[0.06em]">
                <tr>
                  <th className="py-3 px-4 text-left w-20 font-semibold">Perjumpaan</th>
                  <th className="py-3 px-3 text-left w-36 font-semibold">Tarikh</th>
                  <th className="py-3 px-3 text-left w-28 font-semibold">Hari</th>
                  <th className="py-3 px-3 text-left font-semibold">Catatan / Aktiviti</th>
                  {takwimCat === unitMeta.kategori && (
                    <th className="py-3 px-4 text-right font-semibold whitespace-nowrap">
                      Status ({UNIT_SHORT_BUTTON_LABEL[unitMeta.id] || unitMeta.singkatan})
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {takwimCategoryRows.map((item) => {
                  const pNum = Number(item.perjumpaan);
                  const unitRec = takwimCat === unitMeta.kategori ? sessionMap[pNum] : null;
                  return (
                    <tr key={pNum} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-bold text-slate-900 tabular-nums">
                        P{pNum}
                        {pNum > minP && (
                          <span className="ml-1.5 text-[10px] font-medium text-slate-400">Tambahan</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-800 tabular-nums whitespace-nowrap">
                        {item.tarikh ? formatTarikhDMY(item.tarikh) : <span className="text-slate-400">Belum ditetapkan</span>}
                      </td>
                      <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                        {item.hari || '—'}
                      </td>
                      <td className="py-3 px-3 text-slate-700">
                        {item.catatan || <span className="text-slate-400">—</span>}
                      </td>
                      {takwimCat === unitMeta.kategori && (
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {unitRec ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold text-[11px] tabular-nums">
                              <CheckCircle2 className="w-3 h-3" />
                              {unitRec.Hadir_Murid}/{unitRec.Jumlah_Murid} hadir
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[11px]">Belum direkod</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {(kehadiranMeta.sheetUrl || db.tetapan?.kehadiran_sheet_url) && (
            <div className="px-5 sm:px-6 py-3.5 border-t border-slate-100 bg-slate-50/60 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-500">
                Penyelaras boleh mengemas kini tarikh pada tab <strong>TAKWIM</strong> di Google Sheets.
              </span>
              <a
                href={kehadiranMeta.sheetUrl || db.tetapan?.kehadiran_sheet_url}
                target="_blank"
                rel="noopener noreferrer"
                className="k-btn-secondary text-xs py-1.5 px-3"
              >
                <span>Kemas Kini Takwim di Sheets</span>
                <ExternalLink className="w-3 h-3 text-[#a91d26]" />
              </a>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
