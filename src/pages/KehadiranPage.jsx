import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  RotateCcw,
  Save,
  Shield,
  Trash2,
  Trophy,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import {
  MASA_PRESETS,
  UNITS,
  formatTarikhDMY,
  getHariFromDate,
  getUnitMeta,
} from '../data/sksjData';
import { exportAttendanceUnitPdf } from '../utils/pdfEngine';
import { exportAttendanceExcel } from '../utils/exportExcel';
import { useConfirm } from '../components/ConfirmDialog';

const DEFAULT_MASA = MASA_PRESETS[0];

function normalizeMasa(val) {
  const clean = String(val || '').trim();
  if (!clean || clean === '12.30 Tengah Hari - 3.00 Petang') return DEFAULT_MASA;
  return clean;
}

function formatSaveTime(isoStr) {
  const d = isoStr ? new Date(isoStr) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const h24 = d.getHours();
  const mins = String(d.getMinutes()).padStart(2, '0');
  const secs = String(d.getSeconds()).padStart(2, '0');
  const suffix = h24 >= 12 ? 'p.m.' : 'a.m.';
  const h12 = h24 % 12 || 12;
  return `${h12}:${mins}:${secs} ${suffix}`;
}

function getCategoryVisual(kategori) {
  if (kategori === 'Unit Beruniform') {
    return {
      icon: Shield,
      tile: 'bg-indigo-50 text-indigo-700 border-indigo-100',
      ring: '#4338ca',
    };
  }
  if (kategori === 'Kelab & Persatuan') {
    return {
      icon: BookOpen,
      tile: 'bg-blue-50 text-blue-700 border-blue-100',
      ring: '#1d4ed8',
    };
  }
  return {
    icon: Trophy,
    tile: 'bg-[#fdf2f3] text-[#a91d26] border-[#f5cfd3]',
    ring: '#a91d26',
  };
}

export default function KehadiranPage({
  db,
  initialUnit,
  myUnits,
  onSaveAction,
  showToast,
}) {
  const defaultUnit = initialUnit || myUnits[0] || UNITS[0].nama;
  const [selectedUnit, setSelectedUnit] = useState(defaultUnit);
  const [perjumpaan, setPerjumpaan] = useState(1);
  const [tarikh, setTarikh] = useState(new Date().toISOString().slice(0, 10));
  const [masa, setMasa] = useState(DEFAULT_MASA);
  const [tempat, setTempat] = useState('');
  const [guruHadir, setGuruHadir] = useState('');
  const [jumlahGuru, setJumlahGuru] = useState('5/5');
  const [catatan, setCatatan] = useState('');
  const [statusMap, setStatusMap] = useState({});
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState({ status: 'idle' });

  useEffect(() => {
    if (initialUnit) setSelectedUnit(initialUnit);
  }, [initialUnit]);

  const confirm = useConfirm();
  const unitMeta = getUnitMeta(selectedUnit) || UNITS[0];
  const minP = Math.min(15, Math.max(1, Number(db.tetapan?.min_perjumpaan || 12)));
  const maxP = Math.min(15, Math.max(minP, Number(db.tetapan?.max_perjumpaan || 15)));
  const catVisual = getCategoryVisual(unitMeta.kategori);
  const CatIcon = catVisual.icon;

  const unitStudents = useMemo(() => {
    return (db.murid || [])
      .filter(
        (m) =>
          m.Unit_Beruniform === selectedUnit ||
          m.Kelab_Persatuan === selectedUnit ||
          m.Sukan_Permainan === selectedUnit
      )
      .sort((a, b) => `${a.Kelas} ${a.Nama}`.localeCompare(`${b.Kelas} ${b.Nama}`));
  }, [db.murid, selectedUnit]);

  const unitSessions = useMemo(() => {
    return (db.kehadiranSesi || [])
      .filter((s) => s.Unit === selectedUnit)
      .sort((a, b) => Number(a.Perjumpaan) - Number(b.Perjumpaan));
  }, [db.kehadiranSesi, selectedUnit]);

  const unitMatrix = useMemo(() => {
    const existingById = {};
    (db.kehadiranMurid || [])
      .filter((r) => r.Unit === selectedUnit)
      .forEach((r) => {
        existingById[r.ID_Murid] = r;
      });

    return unitStudents.map((m) => {
      if (existingById[m.ID_Murid]) return existingById[m.ID_Murid];
      const empty = {
        Key_ID: `${m.ID_Murid}__${selectedUnit}`,
        ID_Murid: m.ID_Murid,
        Nama: m.Nama,
        Kelas: m.Kelas,
        Kategori: unitMeta.kategori,
        Unit: selectedUnit,
        Jumlah_Hadir: 0,
        Jumlah_Sesi: 0,
        Peratus: 0,
      };
      for (let p = 1; p <= 15; p++) empty[`P${p}`] = '';
      return empty;
    });
  }, [db.kehadiranMurid, unitStudents, selectedUnit, unitMeta.kategori]);

  const existingSession = useMemo(
    () => unitSessions.find((s) => Number(s.Perjumpaan) === Number(perjumpaan)),
    [unitSessions, perjumpaan]
  );

  useEffect(() => {
    if (existingSession) {
      setTarikh(existingSession.Tarikh || new Date().toISOString().slice(0, 10));
      setMasa(normalizeMasa(existingSession.Masa));
      setTempat(existingSession.Tempat || '');
      setGuruHadir(existingSession.Guru_Hadir || '');
      setJumlahGuru(existingSession.Jumlah_Guru || '5/5');
      setCatatan(existingSession.Catatan || '');
    } else {
      const latestUnitSession = unitSessions[unitSessions.length - 1];
      setTarikh(new Date().toISOString().slice(0, 10));
      setMasa(normalizeMasa(latestUnitSession?.Masa));
      setTempat('');
      setGuruHadir(latestUnitSession?.Guru_Hadir || '');
      setJumlahGuru(latestUnitSession?.Jumlah_Guru || '5/5');
      setCatatan('');
    }

    const nextMap = {};
    unitMatrix.forEach((row) => {
      const saved = String(row[`P${perjumpaan}`] || '').toUpperCase();
      nextMap[row.ID_Murid] = saved === 'W' ? 'H' : saved === 'H' || saved === 'TH' ? saved : '';
    });
    setStatusMap(nextMap);
  }, [selectedUnit, perjumpaan, existingSession, unitMatrix]);

  // Reset status pengesahan hanya apabila tukar unit atau nombor perjumpaan
  useEffect(() => {
    setSaveFeedback({ status: 'idle' });
    setIsDirty(false);
  }, [selectedUnit, perjumpaan]);

  const markDirty = () => {
    setIsDirty(true);
    setSaveFeedback((prev) => (prev.status === 'idle' ? prev : { status: 'idle' }));
  };

  const markAll = (val) => {
    const next = {};
    unitStudents.forEach((m) => {
      next[m.ID_Murid] = val;
    });
    setStatusMap(next);
    markDirty();
  };

  const setOne = (idMurid, val) => {
    setStatusMap((prev) => ({ ...prev, [idMurid]: val }));
    markDirty();
  };

  const stats = useMemo(() => {
    let h = 0;
    let th = 0;
    let kosong = 0;
    unitStudents.forEach((m) => {
      const v = statusMap[m.ID_Murid];
      if (v === 'H') h++;
      else if (v === 'TH') th++;
      else kosong++;
    });
    const total = unitStudents.length;
    const pct = total > 0 ? ((h / total) * 100).toFixed(1) : '0.0';
    return { h, th, kosong, total, pct };
  }, [unitStudents, statusMap]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (unitStudents.length === 0) {
      const msg = 'Tiada ahli murid didaftarkan di bawah unit ini.';
      setSaveFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }

    if (stats.kosong > 0) {
      const ok = await confirm({
        title: 'Murid Belum Ditanda Sepenuhnya',
        message: `Masih terdapat ${stats.kosong} murid yang belum ditanda status. Teruskan simpan (murid belum ditanda akan direkodkan Tidak Hadir)?`,
        confirmLabel: 'Teruskan Simpan',
        variant: 'warning',
      });
      if (!ok) return;
    }

    const startedAt = Date.now();
    setSaving(true);
    setSaveFeedback({ status: 'saving' });

    try {
      const records = unitStudents.map((m) => ({
        idMurid: m.ID_Murid,
        nama: m.Nama,
        kelas: m.Kelas,
        status: statusMap[m.ID_Murid] === 'H' ? 'H' : 'TH',
      }));

      const res = await onSaveAction('saveAttendance', {
        data: {
          sesiId: existingSession?.Sesi_ID,
          unit: selectedUnit,
          kategori: unitMeta.kategori,
          perjumpaan: Number(perjumpaan),
          tarikh,
          hari: getHariFromDate(tarikh),
          masa: masa.trim() || DEFAULT_MASA,
          tempat,
          guruHadir,
          jumlahGuru,
          catatan,
          records,
        },
      });

      if (!res || res.ok !== true) {
        throw new Error(res?.error || 'Pengesahan simpan tidak diterima daripada pelayan.');
      }

      // Pastikan animasi progress sempat dipaparkan jelas sebelum menukar ke pengesahan
      const elapsed = Date.now() - startedAt;
      if (elapsed < 350) {
        await new Promise((r) => setTimeout(r, 350 - elapsed));
      }

      const hadirCount = res.result?.hadir ?? records.filter((r) => r.status === 'H').length;
      const totalCount = res.result?.jumlah ?? records.length;
      const savedAt = formatSaveTime(res.timestamp);

      setIsDirty(false);
      setSaveFeedback({
        status: 'success',
        perjumpaan: Number(perjumpaan),
        hadir: hadirCount,
        total: totalCount,
        savedAt,
      });
      showToast(`Kehadiran ${selectedUnit} (Perjumpaan ${perjumpaan}) berjaya disimpan.`, 'success');
    } catch (err) {
      const errMsg = err?.message || 'Gagal menyimpan kehadiran. Sila cuba semula.';
      setSaveFeedback({ status: 'error', message: errMsg });
      showToast(errMsg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSession = async () => {
    if (!existingSession || saving) return;
    const ok = await confirm({
      title: 'Padam Rekod Kehadiran?',
      message: `Padam rekod sesi kehadiran ${selectedUnit} Perjumpaan ${perjumpaan}? Rekod matriks P${perjumpaan} bagi unit ini turut akan dikosongkan.`,
      confirmLabel: 'Padam Sesi',
      variant: 'danger',
    });
    if (!ok) return;
    setSaving(true);
    try {
      await onSaveAction('deleteAttendance', { id: existingSession.Sesi_ID });
      setIsDirty(false);
      setSaveFeedback({ status: 'idle' });
      showToast(`Rekod kehadiran Perjumpaan ${perjumpaan} telah dipadam.`, 'success');
    } catch (err) {
      showToast(err.message || 'Gagal memadam rekod.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const sessionProgressPct = Math.min(100, Math.round((unitSessions.length / Math.max(minP, 1)) * 100));
  const ringRadius = 22;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - sessionProgressPct / 100);

  return (
    <div className="space-y-5">
      {/* Unit Selector & Compact 15-Session Strip */}
      <div className="space-y-3">
        <div className="k-eyebrow">Rekod Penyertaan</div>

        <section className="k-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 flex-1 min-w-0 max-w-xl">
              <span
                className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 mt-5 ${catVisual.tile}`}
              >
                <CatIcon className="w-5 h-5" />
              </span>
              <div className="flex-1 min-w-0">
                <label className="k-label">Pilih Unit Kokurikulum</label>
                <select
                  value={selectedUnit}
                  onChange={(e) => setSelectedUnit(e.target.value)}
                  className="k-input font-semibold"
                >
                  {['Unit Beruniform', 'Kelab & Persatuan', 'Sukan & Permainan'].map((cat) => (
                    <optgroup key={cat} label={cat}>
                      {UNITS.filter((u) => u.kategori === cat).map((u) => (
                        <option key={u.id} value={u.nama}>
                          {myUnits.includes(u.nama) ? '★ ' : ''}
                          {u.nama}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
            </div>

            {/* Circular Ring Readout + Members Count */}
            <div className="flex items-center justify-between md:justify-end gap-4 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100 shrink-0">
              <div className="text-left md:text-right">
                <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                  Ahli Berdaftar
                </div>
                <div className="text-base font-bold text-slate-900 tabular-nums mt-0.5">
                  {unitStudents.length}{' '}
                  <span className="text-xs font-normal text-slate-500">murid</span>
                </div>
              </div>

              <div className="hidden md:block h-10 w-px bg-slate-200/80" />

              <div className="flex items-center gap-2.5">
                <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
                  <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
                    <circle
                      cx="28"
                      cy="28"
                      r={ringRadius}
                      fill="none"
                      stroke="#eef0f5"
                      strokeWidth="4.5"
                    />
                    <circle
                      cx="28"
                      cy="28"
                      r={ringRadius}
                      fill="none"
                      stroke={unitSessions.length >= minP ? '#15803d' : catVisual.ring}
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringDashOffset}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                    <span className="text-[12px] font-extrabold text-slate-950 tabular-nums">
                      {unitSessions.length}/{minP}
                    </span>
                    <span className="text-[8.5px] font-semibold text-slate-400 mt-0.5">Sesi</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-1 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-2">
              <span className="font-semibold uppercase tracking-wider">
                Sesi Perjumpaan (P1–P{maxP}) · Klik untuk isi baharu atau kemaskini
              </span>
              <span className="inline-flex items-center gap-1.5 shrink-0">
                <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block" />
                <span>Telah direkod</span>
              </span>
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-8 xl:grid-cols-15 gap-1.5">
              {Array.from({ length: maxP }, (_, i) => i + 1).map((num) => {
                const rec = unitSessions.find((s) => Number(s.Perjumpaan) === num);
                const active = Number(perjumpaan) === num;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPerjumpaan(num)}
                    className={`py-2 px-1 rounded-xl text-xs font-semibold transition cursor-pointer border tabular-nums flex flex-col items-center justify-center ${
                      active
                        ? 'bg-[#a91d26] text-white border-[#a91d26] shadow-xs'
                        : rec
                          ? 'bg-emerald-50/80 text-emerald-900 border-emerald-200 hover:bg-emerald-100/80'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-1">
                      {rec && !active && <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />}
                      P{num}
                    </span>
                    <span className={`text-[10px] font-normal ${active ? 'text-rose-100' : 'text-slate-400'}`}>
                      {rec ? `${rec.Peratus}%` : num > minP ? 'Opt' : '—'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Attendance Sheet Form */}
      <form onSubmit={handleSave} className="k-card overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-bold text-[15px] text-slate-950">
              {selectedUnit} — Perjumpaan {perjumpaan}
            </h2>
            <span
              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                existingSession
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              {existingSession ? `Mod Edit · ${formatTarikhDMY(existingSession.Tarikh)}` : 'Rekod Baharu'}
            </span>
          </div>

          {existingSession && (
            <button type="button" onClick={handleDeleteSession} disabled={saving} className="k-btn-danger">
              <Trash2 className="w-3.5 h-3.5" />
              <span>Padam Sesi</span>
            </button>
          )}
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Session Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5">
            <div className="lg:col-span-3">
              <label className="k-label">Tarikh</label>
              <input
                type="date"
                value={tarikh}
                onChange={(e) => {
                  setTarikh(e.target.value);
                  markDirty();
                }}
                required
                className="k-input"
              />
              {tarikh && (
                <div className="text-[11px] text-slate-400 mt-1">Hari: {getHariFromDate(tarikh)}</div>
              )}
            </div>

            <div className="lg:col-span-4">
              <label className="k-label">Masa</label>
              <input
                type="text"
                value={masa}
                onChange={(e) => {
                  setMasa(e.target.value);
                  markDirty();
                }}
                required
                placeholder="12.30 p.m. - 3.00 p.m."
                className="k-input"
              />
            </div>

            <div className="lg:col-span-3">
              <label className="k-label">Tempat</label>
              <input
                type="text"
                value={tempat}
                onChange={(e) => {
                  setTempat(e.target.value);
                  markDirty();
                }}
                placeholder="cth: Makmal Komputer 2"
                className="k-input"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="k-label">Kehadiran Guru</label>
              <input
                type="text"
                value={jumlahGuru}
                onChange={(e) => {
                  setJumlahGuru(e.target.value);
                  markDirty();
                }}
                placeholder="cth: 5/5"
                className="k-input"
              />
            </div>

            <div className="sm:col-span-1 lg:col-span-6">
              <label className="k-label">Senarai Guru Penasihat Hadir</label>
              <input
                type="text"
                value={guruHadir}
                onChange={(e) => {
                  setGuruHadir(e.target.value);
                  markDirty();
                }}
                placeholder="Cikgu Alif, Cikgu Amzar, Cikgu Iman..."
                className="k-input"
              />
            </div>

            <div className="sm:col-span-1 lg:col-span-6">
              <label className="k-label">Catatan (Opsyenal)</label>
              <input
                type="text"
                value={catatan}
                onChange={(e) => {
                  setCatatan(e.target.value);
                  markDirty();
                }}
                placeholder="cth: Aktiviti pindah ke dewan kerana hujan"
                className="k-input"
              />
            </div>
          </div>

          {/* Bulk Quick Actions + Live Readout */}
          <div className="px-4 py-3 rounded-xl bg-slate-50/90 border border-slate-200/80 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => markAll('H')}
                className="k-btn-secondary text-xs py-1.5 text-emerald-800 border-emerald-200 bg-emerald-50/80 hover:bg-emerald-100/80"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Murid Hadir Semua</span>
              </button>
              <button
                type="button"
                onClick={() => markAll('TH')}
                className="k-btn-secondary text-xs py-1.5 text-[#a91d26] border-[#f5cfd3] bg-[#fdf2f3] hover:bg-rose-100/80"
              >
                <UserX className="w-3.5 h-3.5" />
                <span>Tidak Hadir Semua</span>
              </button>
              <button
                type="button"
                onClick={() => markAll('')}
                className="k-btn-secondary text-xs py-1.5"
              >
                Kosongkan
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs tabular-nums">
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 font-bold text-emerald-800">
                Hadir: {stats.h}/{stats.total} ({stats.pct}%)
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 font-semibold text-slate-600">
                TH: {stats.th}
              </span>
            </div>
          </div>

          {/* Attendance Table */}
          {unitStudents.length === 0 ? (
            <div className="p-8 text-center rounded-xl border border-dashed border-slate-300 text-slate-500 space-y-1.5">
              <Users className="w-6 h-6 mx-auto text-slate-400" />
              <p className="text-sm font-medium text-slate-700">Tiada ahli murid di bawah {selectedUnit}.</p>
              <p className="text-xs">Tambah atau import senarai murid di modul Senarai Murid.</p>
            </div>
          ) : (
            <div className="border border-slate-200/80 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50/90 border-b border-slate-200/80 text-slate-500 text-[11px] uppercase tracking-[0.06em]">
                    <tr>
                      <th className="py-3 px-2.5 sm:px-4 text-left w-10 sm:w-12 font-semibold">Bil</th>
                      <th className="py-3 px-2 sm:px-3 text-left font-semibold">Nama Murid</th>
                      <th className="hidden sm:table-cell py-3 px-3 text-left w-32 font-semibold">Kelas</th>
                      <th className="py-3 px-2.5 sm:px-4 text-right w-32 sm:w-44 font-semibold">Status (P{perjumpaan})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {unitStudents.map((m, idx) => {
                      const st = statusMap[m.ID_Murid] || '';
                      return (
                        <tr key={m.ID_Murid} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-2.5 px-2.5 sm:px-4 text-xs text-slate-400 tabular-nums align-top sm:align-middle">{idx + 1}</td>
                          <td className="py-2.5 px-2 sm:px-3 font-medium text-slate-900 text-xs sm:text-[13.5px] leading-snug">
                            <div>{m.Nama}</div>
                            <div className="text-[11px] font-normal text-slate-400 sm:hidden mt-0.5">{m.Kelas}</div>
                          </td>
                          <td className="hidden sm:table-cell py-2.5 px-3 text-xs text-slate-500">{m.Kelas}</td>
                          <td className="py-2 px-2.5 sm:px-4 text-right whitespace-nowrap">
                            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                              {[
                                { code: 'H', label: 'Hadir', cls: 'bg-emerald-700 text-white shadow-xs' },
                                { code: 'TH', label: 'TH', cls: 'bg-[#a91d26] text-white shadow-xs' },
                              ].map((opt) => (
                                <button
                                  key={opt.code}
                                  type="button"
                                  onClick={() => setOne(m.ID_Murid, opt.code)}
                                  className={`px-3 sm:px-3.5 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                                    st === opt.code
                                      ? opt.cls
                                      : 'text-slate-600 hover:text-slate-950'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Save Action & Server Confirmation Bar */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            {saveFeedback.status === 'saving' && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl border border-amber-200 bg-amber-50/85 px-4 py-3 space-y-2"
              >
                <div className="flex items-center gap-2.5 text-amber-950">
                  <Loader2 className="w-4 h-4 animate-spin text-amber-700 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold">Sedang menyimpan kehadiran...</div>
                    <div className="text-[11px] text-amber-800/90">
                      Menghantar rekod dan menunggu pengesahan simpanan. Sila tunggu sebentar.
                    </div>
                  </div>
                </div>
                <div className="h-1.5 w-full rounded-full bg-amber-200/80 overflow-hidden">
                  <div className="h-full w-2/5 rounded-full bg-amber-600 k-progress-bar" />
                </div>
              </div>
            )}

            {saveFeedback.status === 'success' && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 flex items-start gap-2.5 text-emerald-950"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-bold">Kehadiran berjaya disimpan</div>
                  <div className="text-[11px] text-emerald-800/90 mt-0.5">
                    Perjumpaan {saveFeedback.perjumpaan} · Hadir {saveFeedback.hadir}/{saveFeedback.total} murid
                    {saveFeedback.savedAt ? ` · Disahkan pada ${saveFeedback.savedAt}` : ''}
                  </div>
                </div>
              </div>
            )}

            {saveFeedback.status === 'error' && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 flex items-start gap-2.5 text-rose-950"
              >
                <AlertCircle className="w-4 h-4 text-[#a91d26] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-bold">Gagal disimpan</div>
                  <div className="text-[11px] text-rose-800/90 mt-0.5">{saveFeedback.message}</div>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-slate-500 min-h-[1rem]">
                {saving ? (
                  <span className="font-medium text-amber-800">
                    Jangan tutup halaman sehingga pengesahan dipaparkan.
                  </span>
                ) : isDirty ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-amber-700">
                    <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                    <span>Perubahan belum disimpan. Tekan Kemaskini Kehadiran untuk simpan.</span>
                  </span>
                ) : saveFeedback.status === 'idle' ? (
                  <span>Tekan Kemaskini Kehadiran untuk menyimpan rekod P{perjumpaan}.</span>
                ) : null}
              </div>

              <button type="submit" disabled={saving} className="k-btn-primary w-full sm:w-auto px-5 py-2.5">
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : saveFeedback.status === 'error' ? (
                  <>
                    <RotateCcw className="w-4 h-4" />
                    <span>Cuba Simpan Semula</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Kemaskini Kehadiran</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Unit Export Bar (Bottom) */}
      <section className="k-card px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Eksport Rekod Unit
          </div>
          <div className="text-sm font-semibold text-slate-800 leading-snug mt-0.5">{selectedUnit}</div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportAttendanceUnitPdf(selectedUnit, unitSessions, unitMatrix, db.tetapan)}
            className="k-btn-secondary text-xs py-2 px-3.5"
          >
            <Download className="w-3.5 h-3.5 text-[#a91d26]" />
            <span>PDF Unit</span>
          </button>
          <button
            type="button"
            onClick={() => exportAttendanceExcel(`Kehadiran_${selectedUnit}`, unitMatrix, selectedUnit, minP)}
            className="k-btn-secondary text-xs py-2 px-3.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            <span>Excel Unit</span>
          </button>
        </div>
      </section>
    </div>
  );
}
