import React from 'react';
import { ExternalLink, FileSpreadsheet, RefreshCw } from 'lucide-react';
import { CATEGORIES } from '../../data/sksjData';
import { UNIT_SHORT_BUTTON_LABEL, getCategoryVisual } from '../../utils/unitUiHelpers';

export default function UnitAttendanceHeaderCard({
  units,
  selectedUnit,
  onSelectUnit,
  unitMeta,
  unitSessionCounts,
  sheetDirectUrl,
  onRefresh,
  isRefreshing,
  isBusyRefreshing,
  matrixCount,
  sessionsCount,
  minP,
  selectedP,
  activeSession,
  teachersCount,
  isTahun3 = false,
  maxStudentsCap = null,
}) {
  const catVisual = getCategoryVisual(unitMeta.kategori);
  const CatIcon = catVisual.icon;

  return (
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
              {isTahun3 && (
                <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-600">
                  Tahun 3
                </span>
              )}
            </div>
            <select
              id={isTahun3 ? 't3-att-unit-select' : 't2-att-unit-select'}
              name={isTahun3 ? 't3AttUnit' : 't2AttUnit'}
              aria-label={isTahun3 ? 'Pilih Unit Kokurikulum Tahun 3' : 'Pilih Unit Kokurikulum'}
              value={selectedUnit}
              onChange={(e) => onSelectUnit(e.target.value)}
              className="k-input py-1.5 text-sm font-bold max-w-md"
            >
              {CATEGORIES.map((cat) => (
                <optgroup key={cat.id} label={cat.label}>
                  {units
                    .filter((u) => u.kategori === cat.id)
                    .map((u) => (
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
              <span>{isTahun3 ? 'Isi / Edit di Google Sheets (T3)' : 'Isi / Edit di Google Sheets'}</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-85" />
            </a>
          ) : (
            <button
              type="button"
              disabled
              title={
                isTahun3
                  ? 'Pautan Google Sheets Kehadiran Tahun 3 belum ditetapkan di Tetapan Admin'
                  : 'Pautan Google Sheets Kehadiran belum ditetapkan di Tetapan Admin'
              }
              className="k-btn-primary min-h-[44px] text-xs py-2.5 px-4"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{isTahun3 ? 'Sheets T3 Belum Dipaut' : 'Sheets Belum Dipaut'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={isBusyRefreshing}
            className="k-btn-secondary min-h-[44px] text-xs py-2.5 px-3.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isBusyRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Menyegar...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Quick Unit Buttons Grouped by Category */}
      <div className="pt-4 border-t border-slate-100 space-y-2.5">
        {CATEGORIES.map((cat) => {
          const cStyle = getCategoryVisual(cat.id);
          const catUnits = units.filter((u) => u.kategori === cat.id);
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
                      onClick={() => onSelectUnit(u.nama)}
                      className={`min-h-[44px] sm:min-h-[36px] px-3 py-2 sm:px-2.5 sm:py-1.5 rounded-xl sm:rounded-lg border text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                        isSelected ? cStyle.activeBtn : cStyle.idleBtn
                      }`}
                    >
                      <span>{shortLbl}</span>
                      {count > 0 && (
                        <span
                          className={`text-[10px] font-bold tabular-nums px-1.5 py-0.2 rounded-full ${
                            isSelected ? 'bg-white/25 text-white' : 'bg-emerald-50 text-emerald-700'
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
            {isTahun3 ? 'Ahli Tahun 3' : 'Ahli Unit'}
          </div>
          <div className="text-xl font-display font-extrabold text-slate-950 tabular-nums mt-1">
            {matrixCount}
            {maxStudentsCap && (
              <span className="text-xs font-semibold text-slate-400"> / {maxStudentsCap}</span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Sesi Dilaksana
          </div>
          <div className="text-xl font-display font-extrabold text-[#a91d26] tabular-nums mt-1">
            {sessionsCount}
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
            {teachersCount > 0 ? teachersCount : '—'}
          </div>
        </div>
      </div>
    </section>
  );
}
