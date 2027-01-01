import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  FileText,
  Medal,
  Trophy,
  Users,
} from 'lucide-react';
import { UNITS } from '../data/sksjData';
import { useConfirm } from '../components/ConfirmDialog';
import LaporanAktivitiPanel from '../components/borang/LaporanAktivitiPanel';
import PertandinganESijilPanel from '../components/borang/PertandinganESijilPanel';
import PenyertaanPanel from '../components/borang/PenyertaanPanel';
import SwotPanel from '../components/borang/SwotPanel';
import AjkMuridPanel from '../components/borang/AjkMuridPanel';

export default function BorangDigitalPage({ db, onSaveAction, showToast, onDirtyChange }) {
  const confirm = useConfirm();
  const [activeTab, setActiveTab] = useState('pertandingan');
  const panelRef = useRef(null);
  const panelDirtyRef = useRef(false);
  const tetapan = db.tetapan || {};
  const defaultUnit = UNITS[0].nama;

  const handlePanelDirtyChange = useCallback(
    (dirty) => {
      panelDirtyRef.current = Boolean(dirty);
      onDirtyChange?.(Boolean(dirty));
    },
    [onDirtyChange]
  );

  useEffect(() => {
    return () => {
      panelDirtyRef.current = false;
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);

  const activeSesi = String(tetapan.sesi || '2027').trim();
  const ajkSesiCount = useMemo(() => {
    const list = db.ajk || [];
    const matched = list.filter((r) => !String(r.Sesi || '').trim() || String(r.Sesi).trim() === activeSesi);
    return new Set((matched.length > 0 ? matched : list).map((r) => r.Unit).filter(Boolean)).size;
  }, [db.ajk, activeSesi]);

  const formOptions = [
    {
      id: 'pertandingan',
      label: 'Pertandingan & E-Sijil',
      meta: `${(db.pertandingan || []).length} rekod`,
      icon: Trophy,
      tile: 'bg-[#fdf2f3] text-[#a91d26]',
    },
    {
      id: 'laporan',
      label: 'Laporan Aktiviti Kokurikulum (OPR)',
      meta: `${(db.laporanAktiviti || []).length} laporan`,
      icon: FileText,
      tile: 'bg-blue-50 text-blue-700',
    },
    {
      id: 'penyertaan',
      label: 'Penyertaan & Pencapaian',
      meta: `${(db.penyertaan || []).length} rekod`,
      icon: Medal,
      tile: 'bg-[#fef9e7] text-[#9a7209]',
    },
    {
      id: 'swot',
      label: 'Analisis SWOT',
      meta: `${(db.swot || []).length} rekod`,
      icon: ClipboardList,
      tile: 'bg-emerald-50 text-emerald-700',
    },
    {
      id: 'ajk',
      label: 'AJK Murid',
      meta: `${ajkSesiCount} / ${UNITS.length} unit`,
      icon: Users,
      tile: 'bg-indigo-50 text-indigo-700',
    },
  ];

  const handleSelectTab = async (tabId) => {
    if (tabId === activeTab) return;
    if (panelDirtyRef.current) {
      const ok = await confirm({
        title: 'Perubahan Belum Disimpan',
        message: 'Anda mempunyai perubahan borang yang belum disimpan. Tukar borang tanpa menyimpan?',
        confirmLabel: 'Tukar Tanpa Simpan',
        cancelLabel: 'Kembali ke Borang',
        variant: 'warning',
      });
      if (!ok) return;
      handlePanelDirtyChange(false);
    }
    setActiveTab(tabId);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      requestAnimationFrame(() => {
        panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="k-eyebrow">Dokumentasi &amp; Pengiktirafan</div>

        {/* Pilihan Borang — Gaya Modul Portal (Susun menegak pada mobile, tiada scroll tepi) */}
        <section className="k-card overflow-hidden">
          <div className="px-5 sm:px-6 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-bold text-[15px] text-slate-950">Pilihan Borang</h2>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              {formOptions.length} Borang
            </span>
          </div>

          <div className="p-3.5 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
            {formOptions.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleSelectTab(t.id)}
                  className={`group p-3.5 sm:p-4 rounded-xl border transition cursor-pointer flex items-center justify-between gap-3 text-left ${
                    active
                      ? 'border-[#a91d26] bg-[#fdf2f3]/70 ring-1 ring-[#a91d26]/20 shadow-xs'
                      : 'border-slate-200/80 bg-white hover:border-[#e8b4b8] hover:bg-slate-50/60 hover:shadow-xs'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition ${
                        active ? 'bg-[#a91d26] text-white' : t.tile
                      }`}
                    >
                      <Icon className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`text-sm transition leading-snug ${
                          active
                            ? 'font-bold text-[#a91d26]'
                            : 'font-semibold text-slate-900 group-hover:text-[#a91d26]'
                        }`}
                      >
                        {t.label}
                      </div>
                      <div
                        className={`text-[11.5px] font-medium tabular-nums mt-0.5 ${
                          active ? 'text-[#a91d26]/80' : 'text-slate-400'
                        }`}
                      >
                        {t.meta}
                      </div>
                    </div>
                  </div>
                  {active ? (
                    <CheckCircle2 className="w-4 h-4 text-[#a91d26] shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#a91d26] group-hover:translate-x-0.5 transition shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <div ref={panelRef} className="scroll-mt-20">
        {activeTab === 'laporan' && (
          <LaporanAktivitiPanel
            db={db}
            tetapan={tetapan}
            defaultUnit={defaultUnit}
            onSaveAction={onSaveAction}
            showToast={showToast}
            onDirtyChange={handlePanelDirtyChange}
          />
        )}
        {activeTab === 'pertandingan' && (
          <PertandinganESijilPanel
            db={db}
            tetapan={tetapan}
            defaultUnit={defaultUnit}
            onSaveAction={onSaveAction}
            showToast={showToast}
            onDirtyChange={handlePanelDirtyChange}
          />
        )}
        {activeTab === 'penyertaan' && (
          <PenyertaanPanel
            db={db}
            tetapan={tetapan}
            defaultUnit={defaultUnit}
            onSaveAction={onSaveAction}
            showToast={showToast}
            onDirtyChange={handlePanelDirtyChange}
          />
        )}
        {activeTab === 'swot' && (
          <SwotPanel
            db={db}
            tetapan={tetapan}
            defaultUnit={defaultUnit}
            onSaveAction={onSaveAction}
            showToast={showToast}
            onDirtyChange={handlePanelDirtyChange}
          />
        )}
        {activeTab === 'ajk' && (
          <AjkMuridPanel
            db={db}
            tetapan={tetapan}
            defaultUnit={defaultUnit}
            onSaveAction={onSaveAction}
            showToast={showToast}
            onDirtyChange={handlePanelDirtyChange}
          />
        )}
      </div>
    </div>
  );
}
