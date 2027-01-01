import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  Settings,
  Table2,
} from 'lucide-react';
import {
  CATEGORIES,
  UNITS,
  formatTarikhDMY,
  getUnitMeta,
  isStudentInUnit,
} from '../data/sksjData';
import { fetchUnitAttendance } from '../services/api';
import { exportAttendanceUnitPdf } from '../utils/pdfEngine';
import { exportAttendanceExcel } from '../utils/exportExcel';
import { UNIT_SHORT_BUTTON_LABEL } from '../utils/unitUiHelpers';
import { ensureMinProgressDuration } from '../components/SaveProgressBanner';
import KehadiranTopRefreshOverlay from '../components/KehadiranTopRefreshOverlay';
import UnitAttendanceHeaderCard from '../components/shared/UnitAttendanceHeaderCard';
import AttendanceRecordsSection from '../components/shared/AttendanceRecordsSection';

const PAGE_SIZE = 50;

export default function KehadiranPage({
  db,
  initialUnit,
  isAppRefreshing = false,
  sidebarRefreshSeq = 0,
  onReload,
  onNavigate,
  showToast,
}) {
  const defaultUnit = initialUnit || UNITS[0].nama;
  const [selectedUnit, setSelectedUnit] = useState(defaultUnit);
  const [activeView, setActiveView] = useState('rekod'); // 'rekod' | 'takwim'
  const [tableMode, setTableMode] = useState('sesi'); // 'sesi' | 'matriks'
  const [selectedP, setSelectedP] = useState(1);
  const [query, setQuery] = useState('');
  const [pageIdx, setPageIdx] = useState(1);
  const [takwimCat, setTakwimCat] = useState(() => (getUnitMeta(defaultUnit) || UNITS[0]).kategori);

  const [unitDetail, setUnitDetail] = useState(null);
  const [loadingUnit, setLoadingUnit] = useState(false);
  const [loadingFresh, setLoadingFresh] = useState(false);
  const [unitError, setUnitError] = useState('');
  const [refreshingAll, setRefreshingAll] = useState(false);
  const [exportingType, setExportingType] = useState('');
  const fetchSeqRef = useRef(0);
  const exportingRef = useRef(false);
  const prevSidebarRefreshSeqRef = useRef(sidebarRefreshSeq);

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

  const unitSessionCounts = useMemo(() => {
    const map = {};
    (db.kehadiranSesi || []).forEach((s) => {
      if (!s.Unit) return;
      map[s.Unit] = (map[s.Unit] || 0) + 1;
    });
    return map;
  }, [db.kehadiranSesi]);

  const loadUnitDetail = useCallback(
    async (unitName, fresh = false, autoSelectLatest = false) => {
      const seq = ++fetchSeqRef.current;
      const startedAt = Date.now();
      setLoadingUnit(true);
      setLoadingFresh(Boolean(fresh));
      setUnitError('');
      try {
        const data = await fetchUnitAttendance(unitName, fresh, db);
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
        const msg = err?.message || 'Gagal memuatkan data kehadiran unit.';
        setUnitError(msg);
        return { ok: false, error: msg };
      } finally {
        if (seq === fetchSeqRef.current) {
          setLoadingUnit(false);
          setLoadingFresh(false);
        }
      }
    },
    [db, maxP]
  );

  useEffect(() => {
    setPageIdx(1);
    setQuery('');
    setUnitDetail(null);
    setTakwimCat(unitMeta.kategori);
    if (activeView === 'rekod') {
      loadUnitDetail(selectedUnit, false, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedUnit]);

  useEffect(() => {
    if (activeView === 'rekod' && (!unitDetail || unitDetail.unit !== selectedUnit) && !loadingUnit) {
      loadUnitDetail(selectedUnit, false, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeView]);

  useEffect(() => {
    if (sidebarRefreshSeq === prevSidebarRefreshSeqRef.current) return;
    prevSidebarRefreshSeqRef.current = sidebarRefreshSeq;
    loadUnitDetail(selectedUnit, true, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sidebarRefreshSeq]);

  const handleManualRefresh = async () => {
    const startedAt = Date.now();
    const targetUnit = selectedUnit;
    setRefreshingAll(true);
    try {
      const detailRes = await loadUnitDetail(targetUnit, true, false);
      const reloadRes = onReload ? await onReload(true) : true;
      await ensureMinProgressDuration(startedAt, 450);
      if (detailRes?.stale) return;
      if (!detailRes?.ok) {
        showToast?.(detailRes?.error || 'Gagal mengemas kini data kehadiran.', 'error');
        return;
      }
      if (onReload && !reloadRes) return;
      showToast?.(`Data kehadiran ${targetUnit} telah dikemas kini.`, 'success');
    } catch (err) {
      showToast?.(err?.message || 'Gagal mengemas kini data kehadiran.', 'error');
    } finally {
      setRefreshingAll(false);
    }
  };

  const activeUnitDetail = unitDetail && unitDetail.unit === selectedUnit ? unitDetail : null;
  const kehadiranMeta = db.kehadiranMeta || {};
  const isExternalConnected = Boolean(
    kehadiranMeta.connected || activeUnitDetail?.source === 'external_sheet'
  );
  const sheetDirectUrl =
    activeUnitDetail?.sheetUrl ||
    kehadiranMeta.unitLinks?.[selectedUnit]?.url ||
    kehadiranMeta.sheetUrl ||
    db.tetapan?.kehadiran_sheet_url ||
    '';

  const sessions = useMemo(() => {
    const list =
      activeUnitDetail?.sessions || (db.kehadiranSesi || []).filter((s) => s.Unit === selectedUnit);
    return [...list].sort((a, b) => Number(a.Perjumpaan) - Number(b.Perjumpaan));
  }, [activeUnitDetail, db.kehadiranSesi, selectedUnit]);

  const sessionMap = useMemo(() => {
    const map = {};
    sessions.forEach((s) => {
      map[Number(s.Perjumpaan)] = s;
    });
    return map;
  }, [sessions]);

  const unitStudentsFallback = useMemo(() => {
    return (db.murid || [])
      .filter((m) => isStudentInUnit(m, selectedUnit))
      .sort((a, b) => `${a.Kelas || ''} ${a.Nama || ''}`.localeCompare(`${b.Kelas || ''} ${b.Nama || ''}`));
  }, [db.murid, selectedUnit]);

  const matrix = useMemo(() => {
    if (activeUnitDetail?.matrix && activeUnitDetail.matrix.length > 0) {
      return activeUnitDetail.matrix;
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
  }, [activeUnitDetail, unitStudentsFallback, selectedUnit, unitMeta.kategori]);

  const teachers = activeUnitDetail?.teachers || [];

  const canExportUnit =
    matrix.length > 0 &&
    !unitError &&
    (!isExternalConnected || Boolean(activeUnitDetail)) &&
    !loadingUnit &&
    !refreshingAll;

  const handleUnitExport = async (type) => {
    if (exportingRef.current || exportingType || !canExportUnit) return;
    exportingRef.current = true;
    setExportingType(type);
    try {
      if (type === 'pdf') {
        await exportAttendanceUnitPdf(selectedUnit, sessions, matrix, db.tetapan);
      } else {
        await exportAttendanceExcel(
          `Kehadiran_${selectedUnit}_${db.tetapan?.sesi || '2027'}`,
          matrix,
          selectedUnit
        );
      }
      showToast?.(`${type === 'pdf' ? 'PDF' : 'Excel'} Kehadiran ${selectedUnit} berjaya dijana.`, 'success');
    } catch (err) {
      showToast?.(err?.message || 'Gagal menjana fail kehadiran.', 'error');
    } finally {
      exportingRef.current = false;
      setExportingType('');
    }
  };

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
    return matrix.filter((r) =>
      `${r.Nama || ''} ${r.Kelas || ''} ${r.ID_Murid || ''}`.toLowerCase().includes(q)
    );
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

  const isRefreshingNow = refreshingAll || isAppRefreshing || loadingFresh;
  const isTopLoading = isRefreshingNow || loadingUnit;
  const shortUnitLabel = UNIT_SHORT_BUTTON_LABEL[unitMeta.id] || selectedUnit;
  const topLoadingLabel = isRefreshingNow
    ? `Menyegar semula kehadiran ${shortUnitLabel}...`
    : `Memuatkan rekod kehadiran ${shortUnitLabel}...`;
  const topLoadingSublabel = isRefreshingNow ? 'Memuatkan data terkini' : 'Sila tunggu sebentar';

  return (
    <div className="space-y-5">
      <KehadiranTopRefreshOverlay
        active={isTopLoading}
        label={topLoadingLabel}
        sublabel={topLoadingSublabel}
      />

      {/* Eyebrow & 2-Tab Navigation Strip */}
      <div className="space-y-3">
        <div className="k-eyebrow">Pengurusan Mingguan</div>

        <div
          role="tablist"
          aria-label="Paparan Kehadiran"
          className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs max-w-lg"
        >
          {[
            { id: 'rekod', label: 'Rekod Kehadiran', mobileLabel: 'Rekod', meta: `${sessions.length} sesi`, icon: Table2 },
            { id: 'takwim', label: 'Takwim Perjumpaan', mobileLabel: 'Takwim', meta: `P1–P${maxP}`, icon: CalendarDays },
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

      <UnitAttendanceHeaderCard
        units={UNITS}
        selectedUnit={selectedUnit}
        onSelectUnit={setSelectedUnit}
        unitMeta={unitMeta}
        unitSessionCounts={unitSessionCounts}
        sheetDirectUrl={sheetDirectUrl}
        onRefresh={handleManualRefresh}
        isRefreshing={isRefreshingNow}
        isBusyRefreshing={refreshingAll || loadingUnit || isAppRefreshing}
        matrixCount={matrix.length}
        sessionsCount={sessions.length}
        minP={minP}
        selectedP={selectedP}
        activeSession={activeSession}
        teachersCount={teachers.length}
      />

      {activeView === 'rekod' && (
        <AttendanceRecordsSection
          isTahun3={false}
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
          displayRows={pagedMatrix}
          rowOffset={(safePage - 1) * PAGE_SIZE}
          pagination={{ safePage, totalPages, pageSize: PAGE_SIZE, onPageChange: setPageIdx }}
          teachers={teachers}
          sessionsCount={sessions.length}
          canExportUnit={canExportUnit}
          exportingType={exportingType}
          onExport={handleUnitExport}
        />
      )}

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
                      <td className="py-3 px-3 text-slate-600 whitespace-nowrap">{item.hari || '—'}</td>
                      <td className="py-3 px-3 text-slate-700">{item.catatan || <span className="text-slate-400">—</span>}</td>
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
