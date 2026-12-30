import { BookOpen, Shield, Trophy } from 'lucide-react';

/**
 * Label ringkas seragam bagi butang pantas unit kokurikulum
 * (dikongsi oleh KehadiranPage & KokuTahun3Page).
 */
export const UNIT_SHORT_BUTTON_LABEL = {
  BSMM: 'BSMM',
  PENGAKAP: 'Pengakap',
  TKRS: 'TKRS',
  PPIM: 'PPIM',
  PPT: 'PPT',
  BM: 'BM',
  BI: 'BI',
  PAI: 'PAI',
  STEM: 'STEM',
  KPJ: 'KPJ',
  KERJAYA: 'Kerjaya',
  OLAHRAGA: 'Olahraga',
  BOLASEPAK: 'Bola Sepak',
  BOLAJARING: 'Bola Jaring',
  BADMINTON: 'Badminton',
  CATUR: 'Catur',
};

export function getCategoryVisual(kategori) {
  if (kategori === 'Unit Beruniform') {
    return {
      icon: Shield,
      tile: 'bg-indigo-50 text-indigo-700 border-indigo-100',
      badge: 'bg-indigo-50 text-indigo-700',
      activeBtn: 'bg-indigo-700 border-indigo-700 text-white shadow-xs',
      idleBtn: 'bg-white border-slate-200 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/60',
      catDot: 'bg-indigo-600',
    };
  }
  if (kategori === 'Kelab & Persatuan') {
    return {
      icon: BookOpen,
      tile: 'bg-blue-50 text-blue-700 border-blue-100',
      badge: 'bg-blue-50 text-blue-700',
      activeBtn: 'bg-blue-700 border-blue-700 text-white shadow-xs',
      idleBtn: 'bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:bg-blue-50/60',
      catDot: 'bg-blue-600',
    };
  }
  return {
    icon: Trophy,
    tile: 'bg-[#fdf2f3] text-[#a91d26] border-[#f5cfd3]',
    badge: 'bg-[#fdf2f3] text-[#a91d26]',
    activeBtn: 'bg-[#a91d26] border-[#a91d26] text-white shadow-xs',
    idleBtn: 'bg-white border-slate-200 text-slate-700 hover:border-[#e8b4b8] hover:bg-[#fdf2f3]/70',
    catDot: 'bg-[#a91d26]',
  };
}

export function shortDateDDMM(isoDate) {
  if (!isoDate) return '';
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return '';
  return `${parts[2]}/${parts[1]}`;
}

export function normalizeMasa(val, defaultMasa) {
  const clean = String(val || '').trim();
  if (!clean || clean === '12.30 Tengah Hari - 3.00 Petang') return defaultMasa;
  return clean;
}
