import React, { useMemo } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  ChevronRight,
  ClipboardCheck,
  FileSpreadsheet,
  FolderOpen,
  GraduationCap,
  Users,
} from 'lucide-react';
import { SCHOOL_INFO, UNITS } from '../data/sksjData';

export default function DashboardPage({ db, onNavigate }) {
  const tetapan = db.tetapan || {};
  const sesi = tetapan.sesi || SCHOOL_INFO.sesi;

  const sessions = db.kehadiranSesi || [];
  const totalSessions = sessions.length;
  const totalRph = (db.rph || []).length;
  const totalMurid = (db.murid || []).length;
  const totalPertandingan = (db.pertandingan || []).length;

  const avgAttendance = useMemo(() => {
    if (sessions.length === 0) return null;
    const totalHadir = sessions.reduce((acc, s) => acc + Math.max(0, Number(s.Hadir_Murid || 0)), 0);
    const totalMuridSesi = sessions.reduce((acc, s) => acc + Math.max(0, Number(s.Jumlah_Murid || 0)), 0);
    if (totalMuridSesi > 0) {
      return ((totalHadir / totalMuridSesi) * 100).toFixed(1);
    }
    const sum = sessions.reduce((acc, s) => acc + Number(s.Peratus || 0), 0);
    return (sum / sessions.length).toFixed(1);
  }, [sessions]);

  const moduleList = [
    {
      id: 'kehadiran',
      title: 'Kehadiran Kokurikulum',
      meta: `${totalSessions} sesi`,
      icon: ClipboardCheck,
      tile: 'bg-emerald-50 text-emerald-700',
    },
    {
      id: 'rph',
      title: 'RPH & Laporan Mingguan',
      meta: `${totalRph} rekod`,
      icon: BookOpen,
      tile: 'bg-[#fdf2f3] text-[#a91d26]',
    },
    {
      id: 'tahun3',
      title: 'Koku Tahun 3',
      meta: 'Kehadiran & RPH',
      icon: GraduationCap,
      tile: 'bg-amber-50 text-amber-700',
    },
    {
      id: 'fail',
      title: 'Fail Digital',
      meta: `${UNITS.length} unit`,
      icon: FolderOpen,
      tile: 'bg-[#fef9e7] text-[#9a7209]',
    },
    {
      id: 'borang',
      title: 'Borang & E-Sijil',
      meta: `${totalPertandingan} acara`,
      icon: FileSpreadsheet,
      tile: 'bg-indigo-50 text-indigo-700',
    },
    {
      id: 'murid',
      title: 'Senarai Nama Murid',
      meta: `${totalMurid} murid`,
      icon: Users,
      tile: 'bg-blue-50 text-blue-700',
    },
    {
      id: 'status',
      title: 'Status Unit',
      meta: 'Progress Unit',
      icon: BarChart3,
      tile: 'bg-slate-100 text-slate-700',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Main SKSJ School Card: Identity, 3 Key Metrics & Direct Shortcuts */}
      <section className="k-card overflow-hidden">
        {/* Signature SKSJ Split Shield Heritage Bar (Crimson Left | Gold Right) */}
        <div className="h-1 w-full flex shrink-0">
          <div className="w-1/2 bg-[#a91d26]" />
          <div className="w-1/2 bg-[#d4a017]" />
        </div>

        <div className="p-5 sm:p-7 space-y-5 sm:space-y-6">
          {/* School Identity */}
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#fdf2f3] border border-[#f5cfd3]/80 p-1.5 flex items-center justify-center shrink-0">
              <img
                src="./assets/logo_sksj.png"
                alt="Logo SK Subang Jaya"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="k-eyebrow">Unit Kokurikulum · Sesi {sesi}</div>
              <h2 className="font-display text-[17px] sm:text-[23px] leading-snug font-extrabold text-slate-950 tracking-tight mt-0.5 break-words">
                SK Subang Jaya
              </h2>
            </div>
          </div>

          {/* 3 Focused Statistics Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 border-t border-slate-100">
            {[
              {
                label: 'Murid Berdaftar',
                value: totalMurid,
                sub: 'Tahap 2 (Tahun 4–6)',
                accent: 'border-l-[#a91d26]',
                target: 'murid',
              },
              {
                label: 'Unit Aktif',
                value: UNITS.length,
                sub: '5 UB · 6 KP · 5 SP',
                accent: 'border-l-[#c99716]',
                target: 'status',
              },
              {
                label: 'Purata Kehadiran',
                value: avgAttendance !== null ? `${avgAttendance}%` : '—',
                sub:
                  totalSessions > 0
                    ? `Purata daripada ${totalSessions} sesi direkod`
                    : 'Belum ada sesi direkod',
                accent: 'border-l-emerald-600',
                target: 'kehadiran',
              },
            ].map((m) => (
              <button
                key={m.label}
                type="button"
                onClick={() => onNavigate(m.target)}
                className={`group text-left pl-3.5 py-1.5 border-l-[3px] ${m.accent} rounded-r-xl hover:bg-slate-50 transition cursor-pointer`}
              >
                <div className="text-xs font-medium text-slate-500 group-hover:text-slate-700">
                  {m.label}
                </div>
                <div className="font-display text-2xl sm:text-[28px] font-extrabold text-slate-950 tabular-nums mt-1 leading-none">
                  {m.value}
                </div>
                <div className="text-[11.5px] text-slate-400 mt-1.5 leading-snug">{m.sub}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Direct Teacher Shortcuts */}
        <div className="px-5 sm:px-7 py-4 bg-slate-50/80 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('kehadiran')}
            className="k-btn-primary text-xs py-2 px-4"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>Tanda Kehadiran</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('rph')}
            className="k-btn-secondary text-xs py-2 px-4"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#a91d26]" />
            <span>Tulis RPH</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('tahun3')}
            className="k-btn-secondary text-xs py-2 px-4"
          >
            <GraduationCap className="w-3.5 h-3.5 text-amber-700" />
            <span>Koku Tahun 3</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('borang')}
            className="k-btn-secondary text-xs py-2 px-4"
          >
            <Award className="w-3.5 h-3.5 text-[#c99716]" />
            <span>E-Sijil &amp; Borang</span>
          </button>
        </div>
      </section>

      {/* Compact Clean Modul Portal Grid (No Descriptions) */}
      <section className="k-card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-[15.5px] text-slate-950">Modul Portal</h3>
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            {moduleList.length} Modul
          </span>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {moduleList.map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onNavigate(m.id)}
                className="group p-4 rounded-xl border border-slate-200/80 bg-white hover:border-[#e8b4b8] hover:bg-slate-50/60 hover:shadow-xs transition cursor-pointer flex items-center justify-between gap-3 text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${m.tile}`}
                  >
                    <Icon className="w-[18px] h-[18px]" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 group-hover:text-[#a91d26] transition leading-snug">
                      {m.title}
                    </div>
                    <div className="text-[11.5px] font-medium text-slate-400 tabular-nums mt-0.5">
                      {m.meta}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#a91d26] group-hover:translate-x-0.5 transition shrink-0" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
