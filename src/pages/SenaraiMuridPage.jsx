import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, FileSpreadsheet, Loader2, Search } from 'lucide-react';
import { CATEGORIES, UNITS, isStudentInUnit } from '../data/sksjData';
import { exportStudentListPdf } from '../utils/pdfEngine';
import { exportStudentsExcel } from '../utils/exportExcel';

const PAGE_SIZE = 50;

export default function SenaraiMuridPage({ db, initialUnit, showToast }) {
  const [viewMode, setViewMode] = useState(initialUnit ? 'unit' : 'semua');
  const [selectedUnit, setSelectedUnit] = useState(initialUnit || UNITS[0].nama);
  const [selectedKelas, setSelectedKelas] = useState('Semua');
  const [selectedTahun, setSelectedTahun] = useState('Semua');
  const [query, setQuery] = useState('');
  const [pageIdx, setPageIdx] = useState(1);
  const [exportingType, setExportingType] = useState('');
  const exportingRef = useRef(false);

  useEffect(() => {
    if (initialUnit) {
      setViewMode('unit');
      setSelectedUnit(initialUnit);
    }
  }, [initialUnit]);

  const students = db.murid || [];

  const kelasList = useMemo(
    () => Array.from(new Set(students.map((s) => s.Kelas).filter(Boolean))).sort(),
    [students]
  );

  const tahunList = useMemo(
    () => Array.from(new Set(students.map((s) => String(s.Tahun || '')).filter(Boolean))).sort(),
    [students]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students
      .filter((s) => {
        if (viewMode === 'unit' && selectedUnit) {
          if (!isStudentInUnit(s, selectedUnit)) return false;
        }
        if (viewMode === 'kelas') {
          if (selectedTahun !== 'Semua' && String(s.Tahun) !== selectedTahun) return false;
          if (selectedKelas !== 'Semua' && s.Kelas !== selectedKelas) return false;
        }
        if (q) {
          const hay = `${s.Nama} ${s.Kelas} ${s.Unit_Beruniform} ${s.Kelab_Persatuan} ${s.Sukan_Permainan}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => `${a.Kelas || ''} ${a.Nama || ''}`.localeCompare(`${b.Kelas || ''} ${b.Nama || ''}`));
  }, [students, viewMode, selectedUnit, selectedKelas, selectedTahun, query]);

  const genderCounts = useMemo(() => {
    let lelaki = 0;
    let perempuan = 0;
    filtered.forEach((m) => {
      const j = String(m.Jantina || '').toUpperCase();
      if (j === 'L') lelaki++;
      else if (j === 'P') perempuan++;
    });
    return { lelaki, perempuan };
  }, [filtered]);

  useEffect(() => {
    setPageIdx(1);
  }, [viewMode, selectedUnit, selectedKelas, selectedTahun, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(pageIdx, totalPages);
  const pagedStudents = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  const exportSubtitle =
    viewMode === 'unit'
      ? `UNIT: ${selectedUnit}`
      : viewMode === 'kelas'
        ? selectedKelas !== 'Semua'
          ? `KELAS: ${selectedKelas}`
          : selectedTahun !== 'Semua'
            ? `TAHUN ${selectedTahun}`
            : 'SEMUA KELAS'
        : 'SEMUA MURID TAHAP 2';

  const exportDisplayLabel =
    viewMode === 'unit'
      ? selectedUnit
      : viewMode === 'kelas'
        ? selectedKelas !== 'Semua'
          ? `Kelas ${selectedKelas}`
          : selectedTahun !== 'Semua'
            ? `Tahun ${selectedTahun}`
            : 'Semua Kelas'
        : 'Semua Murid Tahap 2';

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="k-eyebrow">Pengurusan Sekolah</div>

        {/* Main Unified Student Table Card (Read-Only Reference) */}
        <section className="k-card overflow-hidden">
          {/* Card Header with Count Badge & Inline Filters */}
          <div className="px-5 sm:px-6 py-4 border-b border-slate-100 space-y-3.5">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-bold text-[16px] text-slate-950">Senarai murid</h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#fdf2f3] text-[#a91d26] text-xs font-bold tabular-nums">
                  {filtered.length}
                </span>
                <span className="text-xs text-slate-400 tabular-nums ml-1">
                  L: {genderCounts.lelaki} · P: {genderCounts.perempuan}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* View Mode Switcher */}
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50/80 p-0.5">
                  {[
                    { id: 'semua', label: 'Semua' },
                    { id: 'kelas', label: 'Ikut Kelas' },
                    { id: 'unit', label: 'Ikut Unit' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setViewMode(m.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        viewMode === m.id
                          ? 'bg-[#a91d26] text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {/* Search Input */}
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    id="murid-search"
                    name="muridSearch"
                    type="text"
                    aria-label="Cari nama, kelas atau unit"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari nama, kelas atau unit..."
                    className="k-input pl-8 py-1.5 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Conditional Sub-Filters (Kelas / Unit) */}
            {viewMode === 'kelas' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 max-w-xl">
                <div>
                  <label htmlFor="murid-filter-tahun" className="k-label">Tahun</label>
                  <select
                    id="murid-filter-tahun"
                    name="muridFilterTahun"
                    value={selectedTahun}
                    onChange={(e) => {
                      setSelectedTahun(e.target.value);
                      setSelectedKelas('Semua');
                    }}
                    className="k-input py-1.5 text-xs"
                  >
                    <option value="Semua">Semua Tahun (4, 5 &amp; 6)</option>
                    {tahunList.map((t) => (
                      <option key={t} value={t}>
                        Tahun {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="murid-filter-kelas" className="k-label">Kelas</label>
                  <select
                    id="murid-filter-kelas"
                    name="muridFilterKelas"
                    value={selectedKelas}
                    onChange={(e) => setSelectedKelas(e.target.value)}
                    className="k-input py-1.5 text-xs"
                  >
                    <option value="Semua">Semua Kelas</option>
                    {kelasList
                      .filter((k) => selectedTahun === 'Semua' || k.startsWith(selectedTahun))
                      .map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            )}

            {viewMode === 'unit' && (
              <div className="pt-2 border-t border-slate-100 max-w-md">
                <label htmlFor="murid-filter-unit" className="k-label">Unit Kokurikulum</label>
                <select
                  id="murid-filter-unit"
                  name="muridFilterUnit"
                  value={selectedUnit}
                  onChange={(e) => setSelectedUnit(e.target.value)}
                  className="k-input py-1.5 text-xs font-semibold"
                >
                  {CATEGORIES.map((cat) => (
                    <optgroup key={cat.id} label={cat.label}>
                      {UNITS.filter((u) => u.kategori === cat.id).map((u) => (
                        <option key={u.id} value={u.nama}>
                          {u.nama}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Clean Read-Only Data Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-[13.5px]">
              <thead className="bg-slate-50/90 text-slate-500 text-[11px] uppercase tracking-[0.06em] border-b border-slate-200/80">
                <tr>
                  <th className="py-3.5 px-5 text-left w-12 font-semibold">Bil</th>
                  <th className="py-3.5 px-3 text-left font-semibold">Nama Murid</th>
                  <th className="py-3.5 px-3 text-left font-semibold">Kelas</th>
                  <th className="py-3.5 px-2 text-center font-semibold">Jantina</th>
                  <th className="py-3.5 px-3 text-left font-semibold">Unit Beruniform</th>
                  <th className="py-3.5 px-3 text-left font-semibold">Kelab &amp; Persatuan</th>
                  <th className="py-3.5 px-5 text-left font-semibold">Sukan &amp; Permainan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      Tiada murid ditemui bagi tapisan ini.
                    </td>
                  </tr>
                ) : (
                  pagedStudents.map((s, idx) => (
                    <tr key={s.ID_Murid} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-5 text-slate-400 tabular-nums">
                        {(safePage - 1) * PAGE_SIZE + idx + 1}
                      </td>
                      <td className="py-3.5 px-3 font-medium text-slate-900">{s.Nama}</td>
                      <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap">{s.Kelas}</td>
                      <td className="py-3.5 px-2 text-center">
                        {(() => {
                          const j = String(s.Jantina || '').toUpperCase();
                          return (
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                j === 'L'
                                  ? 'bg-blue-50 text-blue-700'
                                  : j === 'P'
                                    ? 'bg-[#fdf2f3] text-[#a91d26]'
                                    : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {j === 'L' ? 'Lelaki' : j === 'P' ? 'Perempuan' : s.Jantina || '—'}
                            </span>
                          );
                        })()}
                      </td>
                      <td className="py-3.5 px-3 text-slate-700">{s.Unit_Beruniform || '—'}</td>
                      <td className="py-3.5 px-3 text-slate-700">{s.Kelab_Persatuan || '—'}</td>
                      <td className="py-3.5 px-5 text-slate-700">{s.Sukan_Permainan || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/60 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span className="tabular-nums">
                Memaparkan {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filtered.length)} daripada {filtered.length} murid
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
      </div>

      {/* Student List Export Bar (Bottom) */}
      <section className="k-card px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Eksport Senarai Murid
          </div>
          <div className="text-sm font-semibold text-slate-800 leading-snug mt-0.5">
            {exportDisplayLabel}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={filtered.length === 0 || Boolean(exportingType)}
            onClick={async () => {
              if (exportingRef.current || exportingType) return;
              exportingRef.current = true;
              setExportingType('pdf');
              try {
                await exportStudentListPdf(
                  'SENARAI NAMA MURID KOKURIKULUM',
                  exportSubtitle,
                  filtered,
                  db.tetapan,
                  viewMode === 'unit' ? 'unit' : 'kelas'
                );
              } catch (err) {
                showToast?.(err?.message || 'Gagal menjana PDF senarai murid.', 'error');
              } finally {
                exportingRef.current = false;
                setExportingType('');
              }
            }}
            className="k-btn-secondary text-xs py-2 px-3.5"
          >
            {exportingType === 'pdf' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#a91d26]" />
            ) : (
              <Download className="w-3.5 h-3.5 text-[#a91d26]" />
            )}
            <span>{exportingType === 'pdf' ? 'Menjana PDF...' : `Export PDF (${filtered.length})`}</span>
          </button>
          <button
            type="button"
            disabled={filtered.length === 0 || Boolean(exportingType)}
            onClick={async () => {
              if (exportingRef.current || exportingType) return;
              exportingRef.current = true;
              setExportingType('excel');
              try {
                await exportStudentsExcel(`Senarai_Murid_${exportSubtitle}`, filtered);
              } catch (err) {
                showToast?.(err?.message || 'Gagal menjana Excel senarai murid.', 'error');
              } finally {
                exportingRef.current = false;
                setExportingType('');
              }
            }}
            className="k-btn-secondary text-xs py-2 px-3.5"
          >
            {exportingType === 'excel' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
            ) : (
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            )}
            <span>{exportingType === 'excel' ? 'Menjana Excel...' : 'Export Excel'}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
