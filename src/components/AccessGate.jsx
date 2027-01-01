import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import { SCHOOL_INFO } from '../data/sksjData';
import { isLiveMode, verifyPortalPasscode } from '../services/api';
import { isEmbeddedInIframe, isWhatsAppOrInAppBrowser } from '../utils/downloadHelper';

export default function AccessGate({ onUnlock }) {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const liveMode = isLiveMode();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (verifying) return;
    const submitted = pin.trim();
    if (!submitted) {
      setError('Sila masukkan kata laluan guru.');
      return;
    }

    setVerifying(true);
    setError('');
    try {
      const check = await verifyPortalPasscode(submitted);
      if (check && check.valid) {
        onUnlock(submitted);
        return;
      }
      setError(check?.error || 'Kata laluan tidak tepat. Sila cuba lagi.');
      setPin('');
    } catch (err) {
      setError(err?.message || 'Gagal mengesahkan kata laluan dengan pelayan. Sila cuba semula.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f8fa] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[390px] k-card overflow-hidden">
        {/* SKSJ Split Heritage Bar */}
        <div className="h-1.5 w-full flex">
          <div className="w-1/2 bg-[#a91d26]" />
          <div className="w-1/2 bg-[#d4a017]" />
        </div>

        <div className="p-7 sm:p-8 space-y-6">
          {/* School Emblem & Title */}
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-[#fdf2f3] border border-[#f5cfd3] p-2 flex items-center justify-center shadow-2xs">
              <img
                src="./assets/logo_sksj.png"
                alt="Logo SK Subang Jaya"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="k-eyebrow">Unit Kokurikulum · Sesi {SCHOOL_INFO.sesi}</div>
              <h1 className="font-display text-xl font-extrabold text-slate-950 tracking-tight mt-1">
                Koku360 SK Subang Jaya
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                {liveMode
                  ? 'Masukkan kata laluan akses guru untuk meneruskan.'
                  : 'Mod Demo tempatan aktif — masukkan sebarang kata laluan (4+ aksara) untuk mencuba.'}
              </p>
            </div>
          </div>

          {/* Passcode Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="portal-passcode" className="k-label text-center">
                Kata Laluan Guru
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="portal-passcode"
                  name="portalPasscode"
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  autoComplete="off"
                  disabled={verifying}
                  autoFocus={!isEmbeddedInIframe()}
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="••••"
                  className={`k-input pl-10 pr-10 py-2.5 text-center text-lg font-bold tracking-[0.35em] placeholder:tracking-[0.35em] ${
                    error ? 'border-[#a91d26] ring-2 ring-[#a91d26]/10' : ''
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPin((v) => !v)}
                  aria-label={showPin ? 'Sembunyi kata laluan' : 'Papar kata laluan'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {error && (
                <p role="alert" className="text-xs font-medium text-[#a91d26] text-center mt-2">
                  {error}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={verifying}
              className="k-btn-primary w-full min-h-[44px] py-3 text-sm"
            >
              {verifying ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Mengesahkan...</span>
                </>
              ) : (
                <>
                  <span>Masuk Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {isWhatsAppOrInAppBrowser() && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-[11.5px] text-amber-950 leading-relaxed text-center">
              <strong>Tip WhatsApp:</strong> Tekan <strong>⋮</strong> di kanan atas →{' '}
              <strong>Open in Chrome / Safari</strong> supaya muat turun PDF &amp; E-Sijil sentiasa lancar.
            </div>
          )}
        </div>

        <div className="px-6 py-3 bg-slate-50/90 border-t border-slate-100 text-center text-[11px] text-slate-400">
          Sekolah Kebangsaan Subang Jaya · Ilmu Suluh Hidup
        </div>
      </div>
    </div>
  );
}
