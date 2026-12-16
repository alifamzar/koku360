import React from 'react';
import { AlertCircle, CheckCircle2, Loader2, RotateCcw, Save } from 'lucide-react';

export function formatSaveTime(isoStr) {
  const d = isoStr ? new Date(isoStr) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const h24 = d.getHours();
  const mins = String(d.getMinutes()).padStart(2, '0');
  const secs = String(d.getSeconds()).padStart(2, '0');
  const suffix = h24 >= 12 ? 'p.m.' : 'a.m.';
  const h12 = h24 % 12 || 12;
  return `${h12}:${mins}:${secs} ${suffix}`;
}

export async function ensureMinProgressDuration(startedAt, minMs = 350) {
  const elapsed = Date.now() - startedAt;
  if (elapsed < minMs) {
    await new Promise((r) => setTimeout(r, minMs - elapsed));
  }
}

export function SaveFeedbackBanner({
  status,
  savingTitle = 'Sedang menyimpan rekod...',
  savingDesc = 'Menghantar data ke pelayan dan menunggu pengesahan simpanan. Sila tunggu sebentar.',
  successTitle = 'Berjaya disimpan',
  successDetail = '',
  errorMessage = '',
}) {
  if (status === 'saving') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-xl border border-amber-200 bg-amber-50/85 px-4 py-3 space-y-2"
      >
        <div className="flex items-center gap-2.5 text-amber-950">
          <Loader2 className="w-4 h-4 animate-spin text-amber-700 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold">{savingTitle}</div>
            <div className="text-[11px] text-amber-800/90">{savingDesc}</div>
          </div>
        </div>
        <div className="h-1.5 w-full rounded-full bg-amber-200/80 overflow-hidden">
          <div className="h-full w-2/5 rounded-full bg-amber-600 k-progress-bar" />
        </div>
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 flex items-start gap-2.5 text-emerald-950"
      >
        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
        <div className="min-w-0">
          <div className="text-xs font-bold">{successTitle}</div>
          {successDetail && (
            <div className="text-[11px] text-emerald-800/90 mt-0.5">{successDetail}</div>
          )}
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div
        role="alert"
        className="rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 flex items-start gap-2.5 text-rose-950"
      >
        <AlertCircle className="w-4 h-4 text-[#a91d26] shrink-0 mt-0.5" />
        <div className="min-w-0">
          <div className="text-xs font-bold">Tidak berjaya disimpan</div>
          <div className="text-[11px] text-rose-800/90 mt-0.5">
            {errorMessage || 'Ralat berlaku semasa menyimpan. Sila cuba semula.'}
          </div>
        </div>
      </div>
    );
  }

  return null;
}

export function SaveActionHint({ saving, isDirty, status, submitLabel, idleText }) {
  return (
    <div className="text-xs text-slate-500 min-h-[1rem]">
      {saving ? (
        <span className="font-medium text-amber-800">
          Jangan tutup halaman sehingga pengesahan dipaparkan.
        </span>
      ) : isDirty ? (
        <span className="inline-flex items-center gap-1.5 font-medium text-amber-700">
          <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
          <span>Perubahan belum disimpan. Tekan {submitLabel} untuk simpan.</span>
        </span>
      ) : status === 'idle' && idleText ? (
        <span>{idleText}</span>
      ) : null}
    </div>
  );
}

export function SaveSubmitButton({
  saving,
  isError,
  label,
  savingLabel = 'Menyimpan...',
  retryLabel = 'Cuba Simpan Semula',
  icon: Icon = Save,
  className = 'k-btn-primary w-full sm:w-auto px-5 py-2.5',
}) {
  return (
    <button type="submit" disabled={saving} className={className}>
      {saving ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{savingLabel}</span>
        </>
      ) : isError ? (
        <>
          <RotateCcw className="w-4 h-4" />
          <span>{retryLabel}</span>
        </>
      ) : (
        <>
          <Icon className="w-4 h-4" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
