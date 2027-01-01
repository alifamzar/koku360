import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { verifyAdminPasscode } from '../../services/api';
import { isEmbeddedInIframe } from '../../utils/downloadHelper';

export default function AdminGateCard({ onAdminUnlock, showToast }) {
  const [adminPin, setAdminPin] = useState('');
  const [showAdminPin, setShowAdminPin] = useState(false);
  const [verifyingAdmin, setVerifyingAdmin] = useState(false);
  const [adminError, setAdminError] = useState('');

  const handleUnlockSubmit = async (e) => {
    e.preventDefault();
    if (verifyingAdmin) return;
    const submitted = adminPin.trim();
    if (!submitted) {
      setAdminError('Sila masukkan kata laluan Admin.');
      return;
    }
    setVerifyingAdmin(true);
    setAdminError('');
    try {
      const check = await verifyAdminPasscode(submitted);
      if (check && check.valid) {
        setAdminPin('');
        onAdminUnlock(submitted);
        showToast('Akses Admin berjaya dibuka.', 'success');
        return;
      }
      setAdminError(check?.error || 'Kata laluan Admin tidak tepat. Sila cuba lagi.');
      setAdminPin('');
    } catch (err) {
      setAdminError(err?.message || 'Gagal mengesahkan kata laluan Admin.');
    } finally {
      setVerifyingAdmin(false);
    }
  };

  return (
    <div className="py-8 sm:py-14 flex items-center justify-center">
      <div className="w-full max-w-[400px] k-card overflow-hidden">
        <div className="h-1.5 w-full flex">
          <div className="w-1/2 bg-[#a91d26]" />
          <div className="w-1/2 bg-[#d4a017]" />
        </div>

        <div className="p-7 sm:p-8 space-y-6">
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-[#fdf2f3] border border-[#f5cfd3] flex items-center justify-center text-[#a91d26] shadow-2xs">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <div>
              <div className="k-eyebrow">Akses Terhad · Admin</div>
              <h2 className="font-display text-xl font-extrabold text-slate-950 tracking-tight mt-1">
                Tetapan Sistem
              </h2>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Masukkan kata laluan Admin untuk mengurus senarai murid dan konfigurasi portal.
              </p>
            </div>
          </div>

          <form onSubmit={handleUnlockSubmit} className="space-y-4">
            <div>
              <label htmlFor="admin-passcode" className="k-label text-center">
                Kata Laluan Admin
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-passcode"
                  name="adminPasscode"
                  type={showAdminPin ? 'text' : 'password'}
                  autoComplete="off"
                  autoFocus={!isEmbeddedInIframe()}
                  value={adminPin}
                  onChange={(e) => {
                    setAdminPin(e.target.value);
                    if (adminError) setAdminError('');
                  }}
                  placeholder="Kata laluan Admin"
                  className={`k-input pl-10 pr-10 py-2.5 text-center text-sm font-semibold tracking-wider ${
                    adminError ? 'border-[#a91d26] ring-2 ring-[#a91d26]/10' : ''
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowAdminPin((v) => !v)}
                  aria-label={showAdminPin ? 'Sembunyi kata laluan' : 'Papar kata laluan'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showAdminPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {adminError && (
                <p role="alert" className="text-xs font-medium text-[#a91d26] text-center mt-2">
                  {adminError}
                </p>
              )}
            </div>

            <button type="submit" disabled={verifyingAdmin} className="k-btn-primary w-full py-2.5 text-sm">
              <span>{verifyingAdmin ? 'Mengesahkan...' : 'Masuk Mod Admin'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>

        <div className="px-6 py-3 bg-slate-50/90 border-t border-slate-100 text-center text-[11px] text-slate-400">
          Hanya Pentadbir Kokurikulum dibenarkan mengubah data induk.
        </div>
      </div>
    </div>
  );
}
