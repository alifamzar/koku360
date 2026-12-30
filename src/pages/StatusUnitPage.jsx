import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Trophy,
} from 'lucide-react';
import { CATEGORIES, SCHOOL_INFO, UNITS } from '../data/sksjData';

function resolveUnitDriveLink(unit, activeSesi) {
  const drive = unit.drive || {};
  const yearMatch = String(activeSesi || '').match(/\d{4}/);
  const sesiNum = yearMatch ? Number(yearMatch[0]) : Number(activeSesi);
  if (sesiNum && String(drive[sesiNum] || '').trim()) {
    return { url: String(drive[sesiNum]).trim(), year: sesiNum, isArchive: false };
  }
  const fallbackYears = [2027, 2026, 2025, 2024];
  for (const yr of fallbackYears) {
    const val = String(drive[yr] || '').trim();
    if (val) return { url: val, year: yr, isArchive: yr !== sesiNum };
  }
  return null;
}

export default function StatusUnitPage({ db, onOpenUnitAction }) {
  const [selectedCat, setSelectedCat] = useState('Semua');
  const minP = Math.min(15, Math.max(1, Number(db.tetapan?.min_perjumpaan || 12)));
  const activeSesi = db.tetapan?.sesi || SCHOOL_INFO.sesi;

  const unitRows = useMemo(() => {
    return UNITS.filter((u) => selectedCat === 'Semua' || u.kategori === selectedCat).map((u) => {
      const sessions = (db.kehadiranSesi || []).filter((s) => s.Unit === u.nama);
      const rphs = (db.rph || []).filter((r) => r.Unit === u.nama);
      const swots = (db.swot || []).filter((s) => s.Unit === u.nama);
      const ajk =
        (db.ajk || []).find(
          (a) => a.Unit === u.nama && String(a.Sesi || '') === String(activeSesi)
        ) || (db.ajk || []).find((a) => a.Unit === u.nama);
      const members = (db.murid || []).filter(
        (m) =>
          m.Unit_Beruniform === u.nama ||
          m.Kelab_Persatuan === u.nama ||
          m.Sukan_Permainan === u.nama
      ).length;

      const incompleteRph = rphs.filter(
        (r) => !String(r.Tajuk || '').trim() || !String(r.Objektif || '').trim() || !String(r.Refleksi || '').trim()
      ).length;

      const attScore = Math.min(1, sessions.length / minP) * 35;
      const rphScore = Math.min(1, rphs.length / minP) * 35;
      const swotScore = Math.min(1, swots.length / 3) * 15;
      const ajkScore = ajk ? 15 : 0;
      const overallPct = Math.round(attScore + rphScore + swotScore + ajkScore);

      return {
        unit: u,
        members,
        sesiCount: sessions.length,
        rphCount: rphs.length,
        swotCount: swots.length,
        hasAjk: Boolean(ajk),
        incompleteRph,
        overallPct,
      };
    });
  }, [db, selectedCat, minP, activeSesi]);

  const summary = useMemo(() => {
    const avgPct =
      unitRows.length > 0
        ? Math.round(unitRows.reduce((acc, r) => acc + r.overallPct, 0) / unitRows.length)
        : 0;
    const lengkapRph = unitRows.filter((r) => r.rphCount >= minP).length;
    const topProactive = [...unitRows]
      .filter((r) => r.overallPct > 0)
      .sort(
        (a, b) =>
          b.overallPct - a.overallPct ||
          b.sesiCount + b.rphCount + b.swotCount - (a.sesiCount + a.rphCount + a.swotCount) ||
          a.unit.nama.localeCompare(b.unit.nama)
      )
      .slice(0, 3);
    const pertandinganCount = (db.pertandingan || []).length;
    const penyertaanCount = (db.penyertaan || []).length;
    const totalPajskRecords = pertandinganCount + penyertaanCount;
    return { avgPct, lengkapRph, topProactive, pertandinganCount, penyertaanCount, totalPajskRecords };
  }, [unitRows, minP, db.pertandingan, db.penyertaan]);

  return (
    <div className="space-y-6">
      {/* KPI Overview */}
      <section className="space-y-3">
        <div className="k-eyebrow">Pemantauan &amp; Prestasi</div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* Card 1: Purata kelengkapan */}
          <div className="k-card p-5 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <span className="text-[13px] font-medium text-slate-600">Purata kelengkapan</span>
              <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-[#fdf2f3] text-[#a91d26]">
                <BarChart3 className="w-[18px] h-[18px]" />
              </span>
            </div>
            <div className="mt-3 text-2xl sm:text-[26px] font-display font-extrabold text-slate-950 tabular-nums leading-none">
              {summary.avgPct}%
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-100 text-xs text-slate-500">
              Merentas {unitRows.length} unit
            </div>
          </div>

          {/* Card 2: RPH */}
          <div className="k-card p-5 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <span className="text-[13px] font-medium text-slate-600">RPH</span>
              <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-emerald-50 text-emerald-700">
                <ClipboardCheck className="w-[18px] h-[18px]" />
              </span>
            </div>
            <div className="mt-3 text-2xl sm:text-[26px] font-display font-extrabold text-slate-950 tabular-nums leading-none">
              {summary.lengkapRph}/{unitRows.length}
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-100 text-xs text-slate-500">
              Unit lengkap sasaran
            </div>
          </div>

          {/* Card 3: Unit Proaktif (Top 3 Progress) */}
          <div className="k-card p-5 flex flex-col">
            <div className="flex items-start justify-between gap-3">
              <span className="text-[13px] font-medium text-slate-600">Unit Proaktif</span>
              <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-[#fef9e7] text-[#9a7209]">
                <Award className="w-[18px] h-[18px]" />
              </span>
            </div>
            <div className="mt-2.5 flex-1 flex flex-col justify-center">
              {summary.topProactive.length > 0 ? (
                <ol className="space-y-1.5">
                  {summary.topProactive.map((row, idx) => (
                    <li key={row.unit.id} className="flex items-center gap-2 text-xs">
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center text-[10.5px] font-bold tabular-nums shrink-0 ${
                          idx === 0
                            ? 'bg-[#fef9e7] text-[#9a7209] ring-1 ring-[#e8c660]/70'
                            : idx === 1
                              ? 'bg-slate-100 text-slate-600 ring-1 ring-slate-200/80'
                              : 'bg-amber-50/80 text-amber-800 ring-1 ring-amber-200/70'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span
                        className="flex-1 min-w-0 truncate font-semibold text-slate-800"
                        title={row.unit.nama}
                      >
                        {row.unit.singkatan || row.unit.nama}
                      </span>
                      <span
                        className={`font-bold tabular-nums shrink-0 ${
                          row.overallPct >= 85
                            ? 'text-emerald-700'
                            : idx === 0
                              ? 'text-[#9a7209]'
                              : 'text-slate-600'
                        }`}
                      >
                        {row.overallPct}%
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="pt-2.5 border-t border-slate-100 text-xs text-slate-400">
                  Belum ada rekod kemajuan
                </div>
              )}
            </div>
          </div>

          {/* Card 4: Pertandingan / Rekod PAJSK */}
          <div className="k-card p-5 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <span className="text-[13px] font-medium text-slate-600">
                Pertandingan / Rekod PAJSK
              </span>
              <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-indigo-50 text-indigo-700">
                <Trophy className="w-[18px] h-[18px]" />
              </span>
            </div>
            <div className="mt-3 text-2xl sm:text-[26px] font-display font-extrabold text-slate-950 tabular-nums leading-none">
              {summary.totalPajskRecords}
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-100 text-xs text-slate-500">
              {summary.pertandinganCount} pertandingan · {summary.penyertaanCount} penyertaan
            </div>
          </div>
        </div>
      </section>

      {/* Main Unit Status Table Card */}
      <section className="k-card overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="font-bold text-[15.5px] text-slate-950">Senarai status unit</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-[#fdf2f3] text-[#a91d26] text-xs font-bold tabular-nums">
              {unitRows.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {['Semua', ...CATEGORIES.map((c) => c.id)].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCat(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  selectedCat === cat
                    ? 'bg-[#a91d26] text-white shadow-xs'
                    : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-950'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-[13.5px]">
            <thead className="bg-slate-50/90 text-slate-500 text-[11px] uppercase tracking-[0.06em] border-b border-slate-200/80">
              <tr>
                <th className="py-3.5 px-5 text-left font-semibold">Unit Kokurikulum</th>
                <th className="py-3.5 px-3 text-center font-semibold">Ahli</th>
                <th className="py-3.5 px-3 text-center font-semibold">Kehadiran</th>
                <th className="py-3.5 px-3 text-center font-semibold">RPH</th>
                <th className="py-3.5 px-3 text-center font-semibold">SWOT</th>
                <th className="py-3.5 px-3 text-center font-semibold">AJK</th>
                <th className="py-3.5 px-4 text-left w-44 font-semibold">Kemajuan</th>
                <th className="py-3.5 px-5 text-right font-semibold">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {unitRows.map((row) => (
                <tr key={row.unit.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-5">
                    <div className="font-semibold text-slate-900">{row.unit.nama}</div>
                    <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                      <span>{row.unit.kategori}</span>
                      {row.incompleteRph > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[#a91d26] font-semibold">
                          <AlertTriangle className="w-3 h-3" />
                          {row.incompleteRph} RPH tidak lengkap
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-3 text-center text-slate-600 tabular-nums">{row.members}</td>
                  <td className="py-3.5 px-3 text-center tabular-nums">
                    <span
                      className={`font-semibold ${
                        row.sesiCount >= minP
                          ? 'text-emerald-700'
                          : row.sesiCount > 0
                            ? 'text-slate-900'
                            : 'text-slate-400'
                      }`}
                    >
                      {row.sesiCount}/{minP}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-center tabular-nums">
                    <span
                      className={`font-semibold ${
                        row.rphCount >= minP
                          ? 'text-emerald-700'
                          : row.rphCount > 0
                            ? 'text-slate-900'
                            : 'text-slate-400'
                      }`}
                    >
                      {row.rphCount}/{minP}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-center tabular-nums">
                    <span
                      className={`font-semibold ${
                        row.swotCount >= 3
                          ? 'text-emerald-700'
                          : row.swotCount > 0
                            ? 'text-slate-800'
                            : 'text-slate-400'
                      }`}
                    >
                      {row.swotCount}/3
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-center">
                    {row.hasAjk ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold text-[11px]">
                        <CheckCircle2 className="w-3 h-3" />
                        Siap
                      </span>
                    ) : (
                      <span className="text-slate-400 text-xs">—</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2.5">
                      <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            row.overallPct >= 85
                              ? 'bg-emerald-600'
                              : row.overallPct >= 25
                                ? 'bg-[#a91d26]'
                                : 'bg-slate-300'
                          }`}
                          style={{ width: `${row.overallPct}%` }}
                        />
                      </div>
                      <span className="text-xs font-bold text-slate-700 w-9 text-right tabular-nums">
                        {row.overallPct}%
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenUnitAction('kehadiran', row.unit.nama)}
                        className="min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 py-2 sm:py-1 rounded-lg text-xs font-semibold bg-[#fdf2f3] text-[#a91d26] border border-[#f5cfd3] hover:bg-[#a91d26] hover:text-white hover:border-[#a91d26] shadow-2xs transition cursor-pointer inline-flex items-center justify-center"
                      >
                        Kehadiran
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenUnitAction('rph', row.unit.nama)}
                        className="min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 py-2 sm:py-1 rounded-lg text-xs font-semibold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-950 shadow-2xs transition cursor-pointer inline-flex items-center justify-center"
                      >
                        RPH
                      </button>
                      {(() => {
                        const driveInfo = resolveUnitDriveLink(row.unit, activeSesi);
                        if (!driveInfo) return null;
                        return (
                          <a
                            href={driveInfo.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={
                              driveInfo.isArchive
                                ? `Buka folder Arkib ${driveInfo.year} (folder ${activeSesi} belum dikemaskini)`
                                : `Buka folder Sesi ${driveInfo.year}`
                            }
                            className="min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 py-2 sm:py-1 rounded-lg text-xs font-semibold bg-slate-50 text-slate-600 border border-slate-200/90 hover:bg-white hover:border-[#e8b4b8] hover:text-[#a91d26] shadow-2xs transition inline-flex items-center justify-center"
                          >
                            {driveInfo.isArchive ? `Fail ${driveInfo.year} ↗` : 'Fail ↗'}
                          </a>
                        );
                      })()}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
