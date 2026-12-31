import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Users, X } from 'lucide-react';
import { JAWATAN_AJK_TEMPLATE, SCHOOL_INFO } from '../data/sksjData';

const YEAR_TABS = [
  { id: 'semua', label: 'Semua Tahun' },
  { id: '6', label: 'Tahun 6' },
  { id: '5', label: 'Tahun 5' },
  { id: '4', label: 'Tahun 4' },
];

function isAppointed(entry) {
  if (!entry) return false;
  const nama = String(entry.nama || '').trim();
  return Boolean(nama && nama !== '-' && entry.idMurid !== '-');
}

function OrgNodeCard({ role, entry, variant = 'default' }) {
  const filled = isAppointed(entry);
  const styles = {
    chair: filled
      ? 'border-[#a91d26] bg-[#fdf2f3] shadow-xs'
      : 'border-dashed border-slate-200 bg-slate-50/70',
    vice: filled
      ? 'border-slate-800/80 bg-slate-900 text-white shadow-xs'
      : 'border-dashed border-slate-200 bg-slate-50/70',
    officer: filled
      ? 'border-[#e6d19a] bg-[#fefcf5] shadow-2xs'
      : 'border-dashed border-slate-200 bg-slate-50/70',
    subofficer: filled
      ? 'border-slate-200 bg-white shadow-2xs'
      : 'border-dashed border-slate-200 bg-slate-50/70',
    member: filled
      ? 'border-slate-200 bg-white shadow-2xs'
      : 'border-dashed border-slate-200 bg-slate-50/70',
  };

  const badgeStyles = {
    chair: filled ? 'bg-[#a91d26] text-white' : 'bg-slate-200 text-slate-600',
    vice: filled ? 'bg-[#f2c14e] text-slate-950' : 'bg-slate-200 text-slate-600',
    officer: filled ? 'bg-[#fef3c7] text-[#92650a]' : 'bg-slate-200 text-slate-600',
    subofficer: filled ? 'bg-slate-100 text-slate-700' : 'bg-slate-200 text-slate-600',
    member: filled ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-200 text-slate-600',
  };

  const isDark = variant === 'vice' && filled;

  return (
    <div className={`rounded-xl border px-3.5 py-2.5 text-center transition ${styles[variant]}`}>
      <div className="flex justify-center">
        <span
          className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${badgeStyles[variant]}`}
        >
          {role}
        </span>
      </div>
      <div
        className={`mt-1.5 text-xs sm:text-[12.5px] font-bold leading-snug break-words ${
          !filled ? 'text-slate-400 font-medium' : isDark ? 'text-white' : 'text-slate-950'
        }`}
      >
        {filled ? entry.nama : '—'}
      </div>
      <div
        className={`text-[11px] mt-0.5 ${
          !filled ? 'text-slate-400' : isDark ? 'text-slate-300' : 'text-slate-500'
        }`}
      >
        {filled ? entry.kelas || '-' : 'Tiada lantikan'}
      </div>
    </div>
  );
}

function YearOrgTree({ tahun, byKey }) {
  const pengerusi = byKey[`PENGERUSI${tahun}`];
  const naibPengerusi = byKey[`NAIBPENGERUSI${tahun}`];
  const setiausaha = byKey[`SETIAUSAHA${tahun}`];
  const naibSetiausaha = byKey[`NAIBSETIAUSAHA${tahun}`];
  const bendahari = byKey[`BENDAHARI${tahun}`];
  const naibBendahari = byKey[`NAIBBENDAHARI${tahun}`];
  const ajk1 = byKey[`AJK1${tahun}`];
  const ajk2 = byKey[`AJK2${tahun}`];

  const allNodes = [
    pengerusi,
    naibPengerusi,
    setiausaha,
    naibSetiausaha,
    bendahari,
    naibBendahari,
    ajk1,
    ajk2,
  ];
  const activeCount = allNodes.filter(isAppointed).length;

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-slate-50/55 overflow-hidden">
      <div className="px-4 sm:px-5 py-3 bg-white border-b border-slate-200/80 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#a91d26]" />
          <h4 className="font-display font-bold text-sm text-slate-950">
            Jawatankuasa Tahun {tahun}
          </h4>
        </div>
        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 tabular-nums">
          {activeCount} / 8 dilantik
        </span>
      </div>

      <div className="p-4 sm:p-6">
        {/* Level 1: Pengerusi */}
        <div className="max-w-xs mx-auto">
          <OrgNodeCard role={`Pengerusi Tahun ${tahun}`} entry={pengerusi} variant="chair" />
        </div>

        {/* Connector 1 -> 2 */}
        <div className="w-0.5 h-5 bg-slate-300 mx-auto" />

        {/* Level 2: Naib Pengerusi */}
        <div className="max-w-xs mx-auto">
          <OrgNodeCard role={`Naib Pengerusi Tahun ${tahun}`} entry={naibPengerusi} variant="vice" />
        </div>

        {/* Connector 2 -> 3 */}
        <div className="w-0.5 h-5 bg-slate-300 mx-auto" />

        {/* Level 3: Setiausaha & Bendahari Branches */}
        <div className="relative max-w-2xl mx-auto">
          {/* Horizontal T-bar on sm+ */}
          <div className="hidden sm:block absolute top-0 left-1/4 right-1/4 h-0.5 bg-slate-300" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            {/* Left Branch: Setiausaha -> Naib Setiausaha */}
            <div className="flex flex-col items-center">
              <div className="hidden sm:block w-0.5 h-4 bg-slate-300" />
              <div className="w-full">
                <OrgNodeCard role={`Setiausaha Tahun ${tahun}`} entry={setiausaha} variant="officer" />
              </div>
              <div className="w-0.5 h-4 bg-slate-300" />
              <div className="w-full">
                <OrgNodeCard
                  role={`Naib Setiausaha Tahun ${tahun}`}
                  entry={naibSetiausaha}
                  variant="subofficer"
                />
              </div>
            </div>

            {/* Right Branch: Bendahari -> Naib Bendahari */}
            <div className="flex flex-col items-center">
              <div className="hidden sm:block w-0.5 h-4 bg-slate-300" />
              <div className="w-full">
                <OrgNodeCard role={`Bendahari Tahun ${tahun}`} entry={bendahari} variant="officer" />
              </div>
              <div className="w-0.5 h-4 bg-slate-300" />
              <div className="w-full">
                <OrgNodeCard
                  role={`Naib Bendahari Tahun ${tahun}`}
                  entry={naibBendahari}
                  variant="subofficer"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Connector 3 -> 4 */}
        <div className="w-0.5 h-5 bg-slate-300 mx-auto" />

        {/* Level 4: Ahli Jawatankuasa (1 & 2) */}
        <div className="relative max-w-2xl mx-auto">
          <div className="hidden sm:block absolute top-0 left-1/4 right-1/4 h-0.5 bg-slate-300" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-6">
            <div className="flex flex-col items-center">
              <div className="hidden sm:block w-0.5 h-4 bg-slate-300" />
              <div className="w-full">
                <OrgNodeCard
                  role={`Ahli Jawatankuasa Tahun ${tahun} (1)`}
                  entry={ajk1}
                  variant="member"
                />
              </div>
            </div>
            <div className="flex flex-col items-center">
              <div className="hidden sm:block w-0.5 h-4 bg-slate-300" />
              <div className="w-full">
                <OrgNodeCard
                  role={`Ahli Jawatankuasa Tahun ${tahun} (2)`}
                  entry={ajk2}
                  variant="member"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function CartaOrganisasiModal({ open, onClose, record, tetapan = {}, onExportPdf }) {
  const [selectedYear, setSelectedYear] = useState('semua');
  const [exportingPdf, setExportingPdf] = useState(false);
  const exportingPdfRef = useRef(false);

  useEffect(() => {
    if (open) {
      setSelectedYear('semua');
      setExportingPdf(false);
      exportingPdfRef.current = false;
    }
  }, [open, record?.Unit]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const { byKey, appointedCount } = useMemo(() => {
    if (!record) return { byKey: {}, appointedCount: 0 };
    let list = [];
    if (Array.isArray(record.rows)) {
      list = record.rows;
    } else {
      try {
        const parsed = JSON.parse(record.Senarai_AJK_JSON || '[]');
        list = Array.isArray(parsed) ? parsed : [];
      } catch {}
    }

    const mapByKey = {};
    const mapByJawatan = {};
    list.forEach((item) => {
      if (!item) return;
      if (item.key) mapByKey[item.key] = item;
      if (item.jawatan) mapByJawatan[String(item.jawatan).trim().toLowerCase()] = item;
    });

    const resolved = {};
    let count = 0;
    JAWATAN_AJK_TEMPLATE.forEach((tpl) => {
      const match = mapByKey[tpl.key] || mapByJawatan[tpl.jawatan.toLowerCase()];
      resolved[tpl.key] = match || { key: tpl.key, jawatan: tpl.jawatan, idMurid: '-', nama: '-', kelas: '-' };
      if (isAppointed(resolved[tpl.key])) count++;
    });

    return { byKey: resolved, appointedCount: count };
  }, [record]);

  if (!open || !record) return null;

  const sesi = record.Sesi || tetapan.sesi || SCHOOL_INFO.sesi;
  const yearsToRender = selectedYear === 'semua' ? ['6', '5', '4'] : [selectedYear];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Carta Organisasi ${record.Unit}`}
      className="fixed inset-0 z-[60] bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* SKSJ Split Shield Bar */}
        <div className="h-1.5 w-full flex shrink-0">
          <div className="w-1/2 bg-[#a91d26]" />
          <div className="w-1/2 bg-[#d4a017]" />
        </div>

        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#fdf2f3] border border-[#f5cfd3] p-1.5 flex items-center justify-center shrink-0">
              <img
                src="./assets/logo_sksj.png"
                alt="Logo SKSJ"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="k-eyebrow">Carta Organisasi Jawatankuasa Murid</div>
              <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-950 leading-snug truncate">
                {record.Unit}
              </h3>
              <div className="text-xs text-slate-500 mt-0.5">
                {record.Kategori ? `${record.Kategori} · ` : ''}Sesi {sesi} ·{' '}
                <strong className="text-slate-700">{appointedCount}</strong> murid dilantik
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup carta organisasi"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Year Filter Strip */}
        <div className="px-4 sm:px-6 py-2.5 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {YEAR_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedYear(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  selectedYear === tab.id
                    ? 'bg-[#a91d26] text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {record.Disediakan_Oleh && (
            <div className="text-[11.5px] text-slate-500 inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-slate-400" />
              <span>Guru Penasihat: {record.Disediakan_Oleh}</span>
            </div>
          )}
        </div>

        {/* Scrollable Org Chart Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-white">
          {yearsToRender.map((yr) => (
            <YearOrgTree key={yr} tahun={yr} byKey={byKey} />
          ))}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="text-[11.5px] text-slate-500">
            {tetapan.nama_sekolah || SCHOOL_INFO.nama}
          </div>
          <div className="flex items-center gap-2">
            {onExportPdf && (
              <button
                type="button"
                disabled={exportingPdf}
                onClick={async () => {
                  if (exportingPdfRef.current || exportingPdf) return;
                  exportingPdfRef.current = true;
                  setExportingPdf(true);
                  try {
                    await onExportPdf(selectedYear);
                  } finally {
                    exportingPdfRef.current = false;
                    setExportingPdf(false);
                  }
                }}
                className="k-btn-secondary text-xs py-1.5 px-3"
              >
                <Download className="w-3.5 h-3.5 text-[#a91d26]" />
                <span>
                  {exportingPdf
                    ? 'Menjana PDF...'
                    : selectedYear === 'semua'
                      ? 'Muat Turun PDF Carta Organisasi'
                      : `Muat Turun PDF Carta Organisasi (Tahun ${selectedYear})`}
                </span>
              </button>
            )}
            <button type="button" onClick={onClose} className="k-btn-primary text-xs py-1.5 px-4">
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
