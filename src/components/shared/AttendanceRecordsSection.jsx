import React from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Info,
  Loader2,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import { formatTarikhDMY } from '../../data/sksjData';
import { shortDateDDMM } from '../../utils/unitUiHelpers';

export default function AttendanceRecordsSection({
  isTahun3 = false,
  selectedUnit,
  unitError,
  loadingUnit,
  maxP,
  sessionMap,
  activeUnitDetail,
  unitTakwimRows,
  selectedP,
  onSelectP,
  activeSession,
  activeTakwim,
  sheetDirectUrl,
  tableMode,
  onTableModeChange,
  query,
  onQueryChange,
  filteredCount,
  displayRows,
  rowOffset = 0,
  pagination = null, // { safePage, totalPages, pageSize, onPageChange }
  teachers,
  sessionsCount,
  canExportUnit,
  exportingType,
  onExport,
}) {
  return (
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
              {isTahun3
                ? `Ringkasan Perjumpaan Tahun 3 (P1–P${maxP})`
                : `Ringkasan Perjumpaan (P1–P${maxP})`}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isTahun3
                ? 'Tarikh perjumpaan selari dengan takwim sekolah. Pilih sesi untuk menyemak kehadiran murid Tahun 3.'
                : 'Pilih nombor perjumpaan untuk menyemak jumlah kehadiran murid & guru penasihat.'}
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
                onClick={() => onSelectP(p)}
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
                  {activeSession.Tarikh || activeTakwim?.tarikh
                    ? `${formatTarikhDMY(activeSession.Tarikh || activeTakwim?.tarikh)}${
                        activeSession.Hari || activeTakwim?.hari
                          ? ` (${activeSession.Hari || activeTakwim?.hari})`
                          : ''
                      }`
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
            <h2 className="font-bold text-[15px] text-slate-950">
              {isTahun3 ? 'Senarai Kehadiran Murid Tahun 3' : 'Senarai Kehadiran Murid'}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-[#fdf2f3] text-[#a91d26] text-xs font-bold tabular-nums">
              {filteredCount}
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
                  onClick={() => onTableModeChange(m.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    tableMode === m.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                id={isTahun3 ? 't3-att-search' : 't2-att-search'}
                name={isTahun3 ? 't3AttSearch' : 't2AttSearch'}
                type="text"
                aria-label="Cari nama atau kelas murid"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder="Cari nama atau kelas..."
                className="k-input pl-8 py-1.5 text-xs"
              />
            </div>
          </div>
        </div>

        <div className="px-5 sm:px-6 py-2.5 bg-sky-50/75 border-b border-sky-100 flex items-start gap-2 text-xs text-sky-900">
          <Info className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong className="font-semibold">Makluman:</strong> Sekiranya terdapat murid
            {isTahun3 ? ' Tahun 3' : ''} baharu masuk atau nama murid tiada dalam senarai, sila rujuk{' '}
            <strong>Setiausaha Kokurikulum</strong>.
          </p>
        </div>

        {filteredCount === 0 ? (
          <div className="p-10 text-center text-slate-500 space-y-1.5">
            <Users className="w-6 h-6 mx-auto text-slate-400" />
            <p className="text-sm font-medium text-slate-700">
              Tiada rekod murid{isTahun3 ? ' Tahun 3' : ''} ditemui untuk tapisan ini.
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
                        ? 'sticky left-0 z-10 bg-slate-50 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.12)] min-w-[140px] max-w-[165px] sm:max-w-[240px]'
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
                {displayRows.map((row, idx) => {
                  const rowNum = rowOffset + idx + 1;
                  const st = String(row[`P${selectedP}`] || '').toUpperCase();
                  return (
                    <tr key={row.Key_ID || row.ID_Murid || rowNum} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 sm:px-4 text-slate-400 tabular-nums">{rowNum}</td>
                      <td
                        className={`py-2.5 px-2 sm:px-3 font-medium text-slate-900 ${
                          tableMode === 'matriks'
                            ? 'sticky left-0 z-10 bg-white shadow-[2px_0_4px_-2px_rgba(15,23,42,0.10)] min-w-[140px] max-w-[165px] sm:max-w-[240px] break-words'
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

        {pagination && pagination.totalPages > 1 && (
          <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/60 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span className="tabular-nums">
              Memaparkan {(pagination.safePage - 1) * pagination.pageSize + 1}–
              {Math.min(pagination.safePage * pagination.pageSize, filteredCount)} daripada {filteredCount} murid
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={pagination.safePage <= 1}
                onClick={() => pagination.onPageChange(Math.max(1, pagination.safePage - 1))}
                className="k-btn-secondary py-1 px-2.5 text-xs"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Sebelum</span>
              </button>
              <span className="px-2 font-semibold tabular-nums">
                {pagination.safePage} / {pagination.totalPages}
              </span>
              <button
                type="button"
                disabled={pagination.safePage >= pagination.totalPages}
                onClick={() => pagination.onPageChange(Math.min(pagination.totalPages, pagination.safePage + 1))}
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
                Kehadiran Guru Penasihat{isTahun3 ? ' Tahun 3' : ''} ({teachers.length})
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
                    {t.peranan && <span className="ml-2 text-[11px] text-slate-500">({t.peranan})</span>}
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
              {isTahun3 ? 'Eksport Rekod Kehadiran Tahun 3' : 'Eksport Rekod Rasmi Unit'}
            </div>
            <div className="text-sm font-semibold text-slate-800 leading-snug mt-0.5">
              {selectedUnit} · {sessionsCount} sesi direkod
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!canExportUnit || Boolean(exportingType)}
              title={unitError ? 'Muat semula data kehadiran sebelum mengeksport.' : undefined}
              onClick={() => onExport('pdf')}
              className="k-btn-secondary min-h-[44px] text-xs py-2.5 px-3.5"
            >
              {exportingType === 'pdf' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#a91d26]" />
              ) : (
                <Download className="w-3.5 h-3.5 text-[#a91d26]" />
              )}
              <span>{exportingType === 'pdf' ? 'Menjana PDF...' : isTahun3 ? 'PDF Unit (T3)' : 'PDF Unit'}</span>
            </button>
            <button
              type="button"
              disabled={!canExportUnit || Boolean(exportingType)}
              title={unitError ? 'Muat semula data kehadiran sebelum mengeksport.' : undefined}
              onClick={() => onExport('excel')}
              className="k-btn-secondary min-h-[44px] text-xs py-2.5 px-3.5"
            >
              {exportingType === 'excel' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
              ) : (
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              )}
              <span>
                {exportingType === 'excel' ? 'Menjana Excel...' : isTahun3 ? 'Excel Unit (T3)' : 'Excel Unit'}
              </span>
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
