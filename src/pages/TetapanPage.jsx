import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Lock, Settings, Users } from 'lucide-react';
import { useConfirm } from '../components/ConfirmDialog';
import PusatEksportPanel from '../components/PusatEksportPanel';
import AdminGateCard from '../components/tetapan/AdminGateCard';
import AdminStudentManager from '../components/tetapan/AdminStudentManager';
import PortalConfigPanel from '../components/tetapan/PortalConfigPanel';

export default function TetapanPage({
  db,
  t3Db,
  loadingT3,
  mode,
  adminUnlocked,
  onAdminUnlock,
  onAdminLock,
  onReload,
  onReloadTahun3,
  onSaveAction,
  showToast,
  onDirtyChange,
}) {
  const confirm = useConfirm();
  const [activeTab, setActiveTab] = useState('murid'); // 'murid' | 'eksport' | 'sistem'
  const schoolDirtyRef = useRef(false);

  const handleSchoolDirtyChange = useCallback(
    (dirty) => {
      schoolDirtyRef.current = Boolean(dirty);
      onDirtyChange?.(Boolean(dirty));
    },
    [onDirtyChange]
  );

  useEffect(() => {
    return () => {
      schoolDirtyRef.current = false;
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);

  const handleSwitchTab = async (nextTab) => {
    if (nextTab === activeTab) return;
    if (schoolDirtyRef.current) {
      const ok = await confirm({
        title: 'Perubahan Belum Disimpan',
        message:
          'Anda mempunyai perubahan tetapan sekolah yang belum disimpan. Tukar tab tanpa menyimpan?',
        confirmLabel: 'Tukar Tanpa Simpan',
        cancelLabel: 'Kembali ke Borang',
        variant: 'warning',
      });
      if (!ok) return;
      handleSchoolDirtyChange(false);
    }
    setActiveTab(nextTab);
  };

  const handleLockAdmin = async () => {
    if (schoolDirtyRef.current) {
      const ok = await confirm({
        title: 'Perubahan Belum Disimpan',
        message:
          'Anda mempunyai perubahan tetapan sekolah yang belum disimpan. Kunci Mod Admin tanpa menyimpan?',
        confirmLabel: 'Kunci Tanpa Simpan',
        cancelLabel: 'Kembali ke Borang',
        variant: 'warning',
      });
      if (!ok) return;
    }
    handleSchoolDirtyChange(false);
    onAdminLock();
    showToast('Mod Admin telah dikunci semula.', 'info');
  };

  if (!adminUnlocked) {
    return <AdminGateCard onAdminUnlock={onAdminUnlock} showToast={showToast} />;
  }

  const totalManagedStudents = (db.murid || []).length + (t3Db?.murid || []).length;

  return (
    <div className="space-y-5">
      {/* Top Admin Header & Sub-Tab Strip */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="k-eyebrow">Mod Admin · Sistem &amp; Tetapan</div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              title={mode === 'live' ? 'Tersambung ke Google Sheets' : 'Mod Demo Tempatan'}
              aria-label={mode === 'live' ? 'Tersambung ke Google Sheets' : 'Mod Demo Tempatan'}
              className="inline-flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full bg-white border border-slate-200 text-slate-700 shadow-xs"
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  mode === 'live' ? 'bg-emerald-500 ring-2 ring-emerald-100' : 'bg-[#c99716]'
                }`}
              />
              <span>{mode === 'live' ? 'Tersambung' : 'Mod Demo Tempatan'}</span>
            </span>

            <button
              type="button"
              onClick={handleLockAdmin}
              className="k-btn-secondary text-xs py-1.5 px-3"
            >
              <Lock className="w-3.5 h-3.5 text-slate-500" />
              <span>Kunci Admin</span>
            </button>
          </div>
        </div>

        {/* Clean Pill Tab Strip (flex-wrap for 360px/390px mobile without right-edge clipping) */}
        <div className="flex flex-wrap items-center gap-2 pb-1">
          {[
            { id: 'murid', label: 'Pengurusan Murid', icon: Users, count: totalManagedStudents },
            { id: 'eksport', label: 'Pusat Eksport', icon: Download },
            { id: 'sistem', label: 'Konfigurasi Portal', icon: Settings },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSwitchTab(t.id)}
                className={`min-h-[44px] sm:min-h-0 px-3.5 py-2 rounded-xl text-xs sm:text-[13px] whitespace-nowrap transition cursor-pointer inline-flex items-center gap-2 border ${
                  active
                    ? 'bg-[#a91d26] text-white border-[#a91d26] font-semibold shadow-xs'
                    : 'bg-white text-slate-600 border-slate-200/90 hover:bg-slate-50 hover:text-slate-950 font-medium'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-white' : 'text-slate-400'}`} />
                <span>{t.label}</span>
                {typeof t.count === 'number' && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'murid' && (
        <AdminStudentManager
          db={db}
          t3Db={t3Db}
          loadingT3={loadingT3}
          onReloadTahun3={onReloadTahun3}
          onSaveAction={onSaveAction}
          showToast={showToast}
        />
      )}

      {activeTab === 'eksport' && (
        <PusatEksportPanel
          db={db}
          t3Db={t3Db}
          loadingT3={loadingT3}
          onReloadTahun3={onReloadTahun3}
          showToast={showToast}
        />
      )}

      {activeTab === 'sistem' && (
        <PortalConfigPanel
          db={db}
          t3Db={t3Db}
          mode={mode}
          onReload={onReload}
          onReloadTahun3={onReloadTahun3}
          onSaveAction={onSaveAction}
          showToast={showToast}
          onSchoolDirtyChange={handleSchoolDirtyChange}
        />
      )}
    </div>
  );
}
