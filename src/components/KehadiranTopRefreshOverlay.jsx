import React, { useEffect, useRef } from 'react';
import { RefreshCw } from 'lucide-react';

/**
 * Indikator muat/refresh berbentuk gradient di bahagian paling atas web
 * khusus untuk halaman Kehadiran utama & tab Kehadiran Koku Tahun 3.
 *
 * - Bar progres gradient beranimasi (4px) merentasi pinggir paling atas skrin
 * - Lapisan glow gradient lembut menurun dari atas ke bawah (non-blocking)
 * - Pil status terapung di tengah atas (selari dengan ruang kandungan desktop)
 */
export default function KehadiranTopRefreshOverlay({
  active = false,
  label = 'Memuatkan data kehadiran...',
  sublabel = '',
}) {
  const lastContentRef = useRef({ label, sublabel });

  useEffect(() => {
    if (active && label) {
      lastContentRef.current = { label, sublabel };
    }
  }, [active, label, sublabel]);

  const displayLabel = active ? label : lastContentRef.current.label;
  const displaySublabel = active ? sublabel : lastContentRef.current.sublabel;

  return (
    <div
      aria-hidden={!active}
      className={`fixed top-0 inset-x-0 z-[45] pointer-events-none transition-opacity duration-300 ease-out ${
        active ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* 1. Bar Progres Gradient Beranimasi di Pinggir Paling Atas Web */}
      <div
        className={`h-1 w-full k-top-gradient-bar ${
          active ? 'k-top-gradient-bar-active' : ''
        }`}
      />

      {/* 2. Lapisan Glow Gradient Lembut Menurun */}
      <div
        className={`h-20 sm:h-24 w-full k-top-gradient-veil ${
          active ? 'k-top-gradient-veil-active' : ''
        }`}
      />

      {/* 3. Pil Status Terapung di Tengah Atas (di bawah header pada telefon/tablet, tengah header pada desktop) */}
      <div className="absolute top-[74px] lg:top-3.5 inset-x-0 px-3 sm:px-6 flex justify-center lg:pl-64">
        <div
          role={active ? 'status' : undefined}
          aria-live={active ? 'polite' : undefined}
          className={`rounded-full p-[1.5px] shadow-[0_8px_24px_rgba(20,28,43,0.22)] k-top-pill-frame transition-all duration-300 ease-out ${
            active
              ? 'k-top-pill-frame-active translate-y-0 scale-100'
              : '-translate-y-2.5 scale-95'
          }`}
        >
          <div className="rounded-full bg-[#141c2b]/92 backdrop-blur-md px-3.5 py-1.5 flex items-center gap-2 text-white max-w-[92vw] sm:max-w-[540px]">
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#f2c14e] shrink-0 ${
                active ? 'animate-spin' : ''
              }`}
            />
            <span className="text-[11.5px] sm:text-xs font-semibold tracking-[-0.01em] truncate">
              {displayLabel}
            </span>
            {displaySublabel && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-300 shrink-0 pl-1 border-l border-white/15">
                <span className="w-1.5 h-1.5 rounded-full bg-[#f2c14e] animate-pulse" />
                <span>{displaySublabel}</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
