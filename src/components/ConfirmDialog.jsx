import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

const ConfirmContext = createContext(null);

/**
 * Dialog pengesahan in-DOM (React) untuk menggantikan window.confirm()
 * yang disekat secara senyap oleh Chrome 92+ & sandbox Google Sites iframe.
 */
export function ConfirmProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const resolverRef = useRef(null);

  const settle = useCallback((answer) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setDialog(null);
    if (resolve) resolve(Boolean(answer));
  }, []);

  const confirm = useCallback((options) => {
    const opts = typeof options === 'string' ? { message: options } : options || {};
    return new Promise((resolve) => {
      if (resolverRef.current) {
        resolverRef.current(false);
      }
      resolverRef.current = resolve;
      setDialog({
        title: opts.title || 'Sahkan Tindakan',
        message: opts.message || '',
        confirmLabel: opts.confirmLabel || 'Teruskan',
        cancelLabel: opts.cancelLabel || 'Batal',
        variant: opts.variant || 'danger', // 'danger' | 'warning'
      });
    });
  }, []);

  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') settle(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialog, settle]);

  const isDanger = dialog?.variant === 'danger';

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}

      {dialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="k-confirm-title"
          className="fixed inset-0 z-[70] bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => settle(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-1 w-full flex shrink-0">
              <div className={`w-full ${isDanger ? 'bg-[#a91d26]' : 'bg-[#d4a017]'}`} />
            </div>

            <div className="p-5 overflow-y-auto flex items-start gap-3.5">
              <span
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  isDanger
                    ? 'bg-rose-50 text-[#a91d26] border border-rose-200'
                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}
              >
                {isDanger ? <Trash2 className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
              </span>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 id="k-confirm-title" className="font-display font-bold text-[15px] text-slate-950 leading-snug">
                    {dialog.title}
                  </h3>
                  <button
                    type="button"
                    onClick={() => settle(false)}
                    aria-label="Tutup dialog"
                    className="p-1 -mr-1 -mt-0.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed whitespace-pre-line">
                  {dialog.message}
                </p>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => settle(false)}
                className="k-btn-secondary text-xs py-2 px-4"
              >
                {dialog.cancelLabel}
              </button>
              <button
                type="button"
                onClick={() => settle(true)}
                className={`text-xs py-2 px-4 ${
                  isDanger
                    ? 'k-btn-primary'
                    : 'inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-amber-600 hover:bg-amber-700 text-white font-semibold shadow-xs transition cursor-pointer'
                }`}
              >
                {dialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const fn = useContext(ConfirmContext);
  if (!fn) {
    throw new Error('useConfirm mesti digunakan di dalam ConfirmProvider.');
  }
  return fn;
}
