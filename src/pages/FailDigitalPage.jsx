import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Search,
  Shield,
  Trophy,
} from 'lucide-react';
import {
  CATEGORIES,
  SCHOOL_INFO,
  SENARAI_SEMAK_FAIL,
  SUKAN_SEKOLAH_DRIVE,
  UNITS,
} from '../data/sksjData';

function getCategoryCardStyle(kategori) {
  if (kategori === 'Unit Beruniform') {
    return {
      icon: Shield,
      tile: 'bg-indigo-50 text-indigo-700',
      actionBtn: 'bg-indigo-600 group-hover:bg-indigo-700 text-white',
    };
  }
  if (kategori === 'Kelab & Persatuan') {
    return {
      icon: BookOpen,
      tile: 'bg-blue-50 text-blue-700',
      actionBtn: 'bg-blue-600 group-hover:bg-blue-700 text-white',
    };
  }
  return {
    icon: Trophy,
    tile: 'bg-[#fdf2f3] text-[#a91d26]',
    actionBtn: 'bg-[#a91d26] group-hover:bg-[#8e161e] text-white',
  };
}

const DRIVE_YEARS = [2027, 2026, 2025, 2024];

export default function FailDigitalPage() {
  const [selectedYear, setSelectedYear] = useState(2027);
  const [selectedCat, setSelectedCat] = useState('Semua');
  const [query, setQuery] = useState('');
  const [showChecklist, setShowChecklist] = useState(false);

  const hasAnyLinkForSelectedYear = useMemo(
    () => UNITS.some((u) => Boolean(String(u.drive?.[selectedYear] || '').trim())),
    [selectedYear]
  );

  const filteredUnits = useMemo(() => {
    const q = query.trim().toLowerCase();
    return UNITS.filter((u) => {
      if (selectedCat !== 'Semua' && u.kategori !== selectedCat) return false;
      if (q && !`${u.nama} ${u.singkatan} ${u.kategori}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [selectedCat, query]);

  return (
    <div className="space-y-5">
      {/* Eyebrow Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="k-eyebrow">Dokumentasi &amp; Rekod</div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={SCHOOL_INFO.rujukanFailUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="k-btn-primary text-xs"
          >
            <span>Rujukan Fail Koku</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-85" />
          </a>
          <button
            type="button"
            onClick={() => setShowChecklist((v) => !v)}
            className="k-btn-secondary text-xs"
          >
            <CheckSquare className="w-3.5 h-3.5 text-slate-500" />
            <span>Senarai Semak Fail</span>
            {showChecklist ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Collapsible Checklist */}
      {showChecklist && (
        <section className="k-card p-5 sm:p-6 space-y-3.5 bg-slate-50/70">
          <div className="text-sm font-bold text-slate-950">
            Senarai Semak Kandungan Wajib Fail Digital (Sesi {selectedYear})
          </div>
          <ol className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs text-slate-700">
            {SENARAI_SEMAK_FAIL.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 p-3 rounded-xl bg-white border border-slate-200/80"
              >
                <span className="font-bold text-[#a91d26] tabular-nums">{idx + 1}.</span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
          <p className="text-xs text-slate-500">
            Pastikan versi dokumen Perlembagaan, Carta Gantt &amp; Laporan Tahunan sepadan dengan tahun sesi semasa.
          </p>
        </section>
      )}

      {/* Filter Bar Card */}
      <section className="k-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="flex flex-wrap items-center gap-3">
          {/* Year Switcher — grid 2x2 pada telefon kecil (360px) supaya tiada teks terpotong */}
          <div className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto rounded-xl border border-slate-200 bg-slate-50/80 p-0.5 gap-0.5 sm:gap-0">
            {DRIVE_YEARS.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedYear(yr)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold text-center whitespace-nowrap transition cursor-pointer tabular-nums ${
                  selectedYear === yr
                    ? 'bg-[#a91d26] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {yr === 2027 ? 'Sesi 2027' : `Arkib ${yr}`}
              </button>
            ))}
          </div>

          {/* Category Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {['Semua', ...CATEGORIES.map((c) => c.id)].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCat(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  selectedCat === cat
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100/80 text-slate-600 hover:text-slate-950 hover:bg-slate-200/70'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari unit..."
            className="k-input pl-8 py-1.5 text-xs"
          />
        </div>
      </section>

      {/* Notis mesra jika pautan folder sesi aktif belum dikemaskini */}
      {!hasAnyLinkForSelectedYear && selectedYear === 2027 && (
        <section className="rounded-xl border border-amber-200 bg-amber-50/85 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-amber-950">
          <span>
            Pautan folder Google Drive <strong>Sesi 2027</strong> sedang dikemaskini oleh penyelaras. Anda boleh
            mengakses folder sedia ada pada <strong>Arkib 2026</strong> buat sementara waktu.
          </span>
          <button
            type="button"
            onClick={() => setSelectedYear(2026)}
            className="k-btn-secondary text-xs py-1.5 px-3 shrink-0 border-amber-300 text-amber-950 hover:bg-amber-100/70"
          >
            Lihat Arkib 2026
          </button>
        </section>
      )}

      {/* Folder Unit Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredUnits.map((u) => {
          const url = String(u.drive?.[selectedYear] || '').trim();
          const style = getCategoryCardStyle(u.kategori);
          const CatIcon = style.icon;

          return (
            <div
              key={u.id}
              className="group k-card overflow-hidden flex flex-col justify-between transition hover:shadow-md hover:border-slate-300"
            >
              <div className="p-5 flex items-start gap-3.5">
                <span
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${style.tile}`}
                >
                  <CatIcon className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-bold text-[15px] text-slate-950 leading-snug">
                    {u.nama}
                  </h3>
                  <div className="text-xs text-slate-500 mt-1">{u.kategori}</div>
                </div>
              </div>

              {url ? (
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 hover:bg-slate-50 flex items-center justify-between gap-2 transition"
                >
                  <span className="text-xs font-medium text-slate-500 group-hover:text-slate-800 transition">
                    Buka Google Drive · Folder {selectedYear}
                  </span>
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition ${style.actionBtn}`}
                  >
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </a>
              ) : (
                <div className="px-5 py-3.5 min-h-[56px] border-t border-slate-100 bg-slate-50/40 text-slate-400 text-xs flex items-center">
                  {selectedYear === 2027
                    ? 'Pautan folder 2027 belum dikemaskini'
                    : `Tiada folder arkib bagi sesi ${selectedYear}`}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Pengurusan Sukan Sekolah Bar */}
      <section className="k-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <span className="w-11 h-11 rounded-xl bg-[#fef9e7] border border-[#f3df98] text-[#9a7209] flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </span>
          <h3 className="font-bold text-[15px] text-slate-950">
            Pengurusan Sukan Sekolah SK Subang Jaya
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {DRIVE_YEARS.map((yr) => {
            const url = String(SUKAN_SEKOLAH_DRIVE[yr] || '').trim();
            const btnClass = yr === 2027 ? 'k-btn-primary text-xs py-2' : 'k-btn-secondary text-xs py-2';
            return url ? (
              <a
                key={yr}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className={btnClass}
              >
                <span>Sukan {yr}</span>
                <ExternalLink className="w-3 h-3 opacity-80" />
              </a>
            ) : (
              <button
                key={yr}
                type="button"
                disabled
                title={`Pautan folder Sukan ${yr} belum dikemaskini`}
                className={btnClass}
              >
                <span>Sukan {yr}</span>
                <ExternalLink className="w-3 h-3 opacity-80" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
