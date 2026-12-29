import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Download,
  FileStack,
  Loader2,
  RotateCcw,
  Save,
  Shield,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  MASA_PRESETS,
  SCHOOL_INFO,
  UNITS,
  formatTarikhDMY,
  getHariFromDate,
  getUnitMeta,
} from '../data/sksjData';
import { exportRphCompilationPdf, exportRphSinglePdf } from '../utils/pdfEngine';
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
    return { icon: Shield, tile: 'bg-indigo-50 text-indigo-700 border-indigo-100' };
  }
  if (kategori === 'Kelab & Persatuan') {
    return { icon: BookOpen, tile: 'bg-blue-50 text-blue-700 border-blue-100' };
  }
  return { icon: Trophy, tile: 'bg-[#fdf2f3] text-[#a91d26] border-[#f5cfd3]' };
}

export default function RphPage({ db, initialUnit, myUnits, onSaveAction, showToast, onDirtyChange }) {
  const defaultUnit = initialUnit || myUnits[0] || UNITS[0].nama;
  const [selectedUnit, setSelectedUnit] = useState(defaultUnit);
  const [perjumpaan, setPerjumpaan] = useState(1);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState({ status: 'idle' });

  const confirm = useConfirm();
  const tetapan = db.tetapan || {};
  const minP = Math.min(15, Math.max(1, Number(tetapan.min_perjumpaan || 12)));
  const maxP = Math.min(15, Math.max(minP, Number(tetapan.max_perjumpaan || 15)));
  const defaultPkKoku = tetapan.pk_koku || SCHOOL_INFO.pkKoku;

  const [form, setForm] = useState({
    tarikh: new Date().toISOString().slice(0, 10),
    masa: DEFAULT_MASA,
    tempat: '',
    kehadiranAhli: '',
    kehadiranGuru: '',
    tajuk: '',
    objektif: '',
    aktiviti: '',
    pikebm: 'DILAKSANAKAN',
    refleksi: '',
    disediakanOleh: '',
    disahkanOleh: defaultPkKoku,
  });

  useEffect(() => {
    if (initialUnit) setSelectedUnit(initialUnit);
  }, [initialUnit]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    return () => onDirtyChange?.(false);
  }, [onDirtyChange]);

  const unitMeta = getUnitMeta(selectedUnit) || UNITS[0];
  const catVisual = getCategoryVisual(unitMeta.kategori);
  const CatIcon = catVisual.icon;

  const unitRphs = useMemo(() => {
    return (db.rph || [])
      .filter((r) => r.Unit === selectedUnit)
      .sort((a, b) => Number(a.Perjumpaan) - Number(b.Perjumpaan));
  }, [db.rph, selectedUnit]);

  const existingRph = useMemo(
    () => unitRphs.find((r) => Number(r.Perjumpaan) === Number(perjumpaan)),
    [unitRphs, perjumpaan]
  );

  const linkedAttendance = useMemo(() => {
    return (db.kehadiranSesi || []).find(
      (s) => s.Unit === selectedUnit && Number(s.Perjumpaan) === Number(perjumpaan)
    );
  }, [db.kehadiranSesi, selectedUnit, perjumpaan]);

  useEffect(() => {
    const attendanceAhli = linkedAttendance
      ? `${linkedAttendance.Hadir_Murid}/${linkedAttendance.Jumlah_Murid}`
      : '';
    const attendanceGuru = linkedAttendance?.Jumlah_Guru || '';

    if (existingRph) {
      const attTime = linkedAttendance?.Kemaskini ? Date.parse(linkedAttendance.Kemaskini) : NaN;
      const rphTime = existingRph?.Kemaskini ? Date.parse(existingRph.Kemaskini) : NaN;
      const attendanceIsNewer =
        Boolean(linkedAttendance) &&
        !Number.isNaN(attTime) &&
        (Number.isNaN(rphTime) || attTime > rphTime);

      setForm({
        tarikh: existingRph.Tarikh || linkedAttendance?.Tarikh || new Date().toISOString().slice(0, 10),
        masa: normalizeMasa(existingRph.Masa || linkedAttendance?.Masa),
        tempat: existingRph.Tempat || linkedAttendance?.Tempat || '',
        kehadiranAhli: attendanceIsNewer
          ? attendanceAhli
          : existingRph.Kehadiran_Ahli || attendanceAhli,
        kehadiranGuru: attendanceIsNewer
          ? attendanceGuru || existingRph.Kehadiran_Guru || ''
          : existingRph.Kehadiran_Guru || attendanceGuru,
        tajuk: existingRph.Tajuk || '',
        objektif: existingRph.Objektif || '',
        aktiviti: existingRph.Aktiviti || '',
        pikebm: existingRph.PIKEBM || 'DILAKSANAKAN',
        refleksi: existingRph.Refleksi || '',
        disediakanOleh: existingRph.Disediakan_Oleh || '',
        disahkanOleh: existingRph.Disahkan_Oleh || defaultPkKoku,
      });
    } else {
      setForm({
        tarikh: linkedAttendance?.Tarikh || new Date().toISOString().slice(0, 10),
        masa: normalizeMasa(linkedAttendance?.Masa),
        tempat: linkedAttendance?.Tempat || '',
        kehadiranAhli: attendanceAhli,
        kehadiranGuru: attendanceGuru,
        tajuk: '',
        objektif: '',
        aktiviti: '',
        pikebm: 'DILAKSANAKAN',
        refleksi: '',
        disediakanOleh: unitRphs[unitRphs.length - 1]?.Disediakan_Oleh || '',
        disahkanOleh: defaultPkKoku,
      });
    }
  }, [selectedUnit, perjumpaan, existingRph, linkedAttendance, defaultPkKoku]);

  // Reset status pengesahan hanya apabila tukar unit atau nombor perjumpaan
  useEffect(() => {
    setSaveFeedback({ status: 'idle' });
    setIsDirty(false);
  }, [selectedUnit, perjumpaan]);

  const markDirty = () => {
    setIsDirty(true);
    setSaveFeedback((prev) => (prev.status === 'idle' ? prev : { status: 'idle' }));
  };

  const setField = (k, v) => {
    setForm((prev) => ({ ...prev, [k]: v }));
    markDirty();
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (
      !form.tempat.trim() ||
      !form.kehadiranAhli.trim() ||
      !form.kehadiranGuru.trim() ||
      !form.tajuk.trim() ||
      !form.objektif.trim() ||
      !form.aktiviti.trim() ||
      !form.refleksi.trim() ||
      !form.disediakanOleh.trim()
    ) {
      const msg =
        'Sila lengkapkan semua medan wajib (Tempat, Kehadiran, Tajuk, Objektif, Aktiviti, Refleksi dan Disediakan Oleh) sebelum menyimpan.';
      setSaveFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }

    const startedAt = Date.now();
    setSaving(true);
    setSaveFeedback({ status: 'saving' });

    try {
      const res = await onSaveAction('saveRph', {
        data: {
          rphId: existingRph?.RPH_ID,
          unit: selectedUnit,
          kategori: unitMeta.kategori,
          perjumpaan: Number(perjumpaan),
          tarikh: form.tarikh,
          hari: getHariFromDate(form.tarikh),
          masa: form.masa.trim() || DEFAULT_MASA,
          tempat: form.tempat,
          kehadiranAhli: form.kehadiranAhli,
          kehadiranGuru: form.kehadiranGuru,
          tajuk: form.tajuk.trim(),
          objektif: form.objektif.trim(),
          aktiviti: form.aktiviti.trim(),
          pikebm: form.pikebm,
          refleksi: form.refleksi.trim(),
          disediakanOleh: form.disediakanOleh.trim(),
          disahkanOleh: form.disahkanOleh.trim() || defaultPkKoku,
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

      const savedAt = formatSaveTime(res.timestamp);

      setIsDirty(false);
      setSaveFeedback({
        status: 'success',
        perjumpaan: Number(perjumpaan),
        tajuk: form.tajuk.trim(),
        savedAt,
      });
      showToast(`RPH ${selectedUnit} Perjumpaan ${perjumpaan} berjaya disimpan.`, 'success');
    } catch (err) {
      const errMsg = err?.message || 'Gagal menyimpan RPH. Sila cuba semula.';
      setSaveFeedback({ status: 'error', message: errMsg });
      showToast(errMsg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!existingRph || saving) return;
    const ok = await confirm({
      title: 'Padam Rekod RPH?',
      message: `Padam RPH ${selectedUnit} Perjumpaan ${perjumpaan} ("${existingRph.Tajuk}")?`,
      confirmLabel: 'Padam RPH',
      variant: 'danger',
    });
    if (!ok) return;
    setSaving(true);
    try {
      await onSaveAction('deleteRph', { id: existingRph.RPH_ID });
      setIsDirty(false);
      setSaveFeedback({ status: 'idle' });
      showToast(`RPH Perjumpaan ${perjumpaan} telah dipadam.`, 'success');
    } catch (err) {
      showToast(err.message || 'Gagal memadam RPH.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadCurrentPdf = async () => {
    const payload = {
      Unit: selectedUnit,
      Perjumpaan: perjumpaan,
      Tarikh: form.tarikh,
      Hari: getHariFromDate(form.tarikh),
      Masa: form.masa,
      Tempat: form.tempat,
      Kehadiran_Ahli: form.kehadiranAhli,
      Kehadiran_Guru: form.kehadiranGuru,
      Tajuk: form.tajuk,
      Objektif: form.objektif,
      Aktiviti: form.aktiviti,
      PIKEBM: form.pikebm,
      Refleksi: form.refleksi,
      Disediakan_Oleh: form.disediakanOleh,
      Disahkan_Oleh: form.disahkanOleh || defaultPkKoku,
    };
    try {
      await exportRphSinglePdf(payload, tetapan);
    } catch (err) {
      showToast(err?.message || 'Gagal menjana PDF RPH.', 'error');
    }
  };

  const handleDownloadCompilation = async () => {
    if (unitRphs.length === 0) {
      showToast(`Belum ada RPH disimpan bagi unit ${selectedUnit}.`, 'error');
      return;
    }
    try {
      await exportRphCompilationPdf(selectedUnit, unitRphs, tetapan);
    } catch (err) {
      showToast(err?.message || 'Gagal menjana kompilasi PDF RPH.', 'error');
    }
  };

  const submitLabel = existingRph ? 'Kemaskini RPH' : 'Simpan RPH';

  return (
    <div className="space-y-5">
      {/* Unit & 15-Session Selector */}
      <div className="space-y-3">
        <div className="k-eyebrow">Pengurusan Mingguan</div>

        <section className="k-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="flex items-start gap-3.5 flex-1 max-w-xl">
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

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="px-3 py-1.5 rounded-full bg-slate-100 text-slate-600 tabular-nums">
                Kemajuan: <strong className="text-slate-950">{unitRphs.length} / {minP}</strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-8 xl:grid-cols-15 gap-1.5 pt-2 border-t border-slate-100">
            {Array.from({ length: maxP }, (_, i) => i + 1).map((num) => {
              const rec = unitRphs.find((r) => Number(r.Perjumpaan) === num);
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
                    {rec ? 'Siap' : num > minP ? 'Opt' : '—'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* 11-Field SKSJ RPH Form */}
      <form onSubmit={handleSave} className="k-card overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-bold text-[15px] text-slate-950">
              {selectedUnit} — Perjumpaan {perjumpaan}
            </h2>
            <span
              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                existingRph
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              {existingRph ? `Mod Edit · ${formatTarikhDMY(existingRph.Tarikh)}` : 'RPH Baharu'}
            </span>
          </div>

          {existingRph && (
            <button type="button" onClick={handleDelete} disabled={saving} className="k-btn-danger">
              <Trash2 className="w-3.5 h-3.5" />
              <span>Padam RPH</span>
            </button>
          )}
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Items 1 - 6 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="k-label">1. Perjumpaan</label>
              <input
                type="text"
                readOnly
                value={`Perjumpaan ${perjumpaan}`}
                className="k-input bg-slate-50 text-slate-600 font-medium"
              />
            </div>

            <div>
              <label className="k-label">2. Tarikh &amp; Hari *</label>
              <input
                type="date"
                required
                value={form.tarikh}
                onChange={(e) => setField('tarikh', e.target.value)}
                className="k-input"
              />
              {form.tarikh && (
                <div className="text-[11px] text-slate-400 mt-1">
                  PDF: {formatTarikhDMY(form.tarikh)} ({getHariFromDate(form.tarikh)})
                </div>
              )}
            </div>

            <div>
              <label className="k-label">3. Masa *</label>
              <input
                type="text"
                required
                list="rph-masa-list"
                value={form.masa}
                onChange={(e) => setField('masa', e.target.value)}
                className="k-input"
              />
              <datalist id="rph-masa-list">
                {MASA_PRESETS.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="k-label">4. Tempat *</label>
              <input
                type="text"
                required
                value={form.tempat}
                onChange={(e) => setField('tempat', e.target.value)}
                placeholder="cth: Makmal Komputer 2 / Dewan PIBG"
                className="k-input"
              />
            </div>

            <div>
              <label className="k-label">5. Kehadiran Ahli *</label>
              <input
                type="text"
                required
                value={form.kehadiranAhli}
                onChange={(e) => setField('kehadiranAhli', e.target.value)}
                placeholder="cth: 65/80"
                className="k-input"
              />
            </div>

            <div>
              <label className="k-label">6. Kehadiran Guru *</label>
              <input
                type="text"
                required
                value={form.kehadiranGuru}
                onChange={(e) => setField('kehadiranGuru', e.target.value)}
                placeholder="cth: 5/5"
                className="k-input"
              />
            </div>
          </div>

          <hr className="border-slate-100" />

          {/* Items 7 - 11 */}
          <div className="space-y-4">
            <div>
              <label className="k-label">7. Tajuk *</label>
              <input
                type="text"
                required
                value={form.tajuk}
                onChange={(e) => setField('tajuk', e.target.value)}
                placeholder="cth: MESYUARAT AGUNG DAN PELANTIKAN AJK"
                className="k-input font-medium"
              />
            </div>

            <div>
              <label className="k-label">8. Objektif Aktiviti Kokurikulum *</label>
              <textarea
                required
                rows={2}
                value={form.objektif}
                onChange={(e) => setField('objektif', e.target.value)}
                placeholder="Nyatakan objektif jelas yang ingin dicapai oleh murid..."
                className="k-input"
              />
            </div>

            <div>
              <label className="k-label">9. Aktiviti Kokurikulum Yang Dijalankan *</label>
              <textarea
                required
                rows={4}
                value={form.aktiviti}
                onChange={(e) => setField('aktiviti', e.target.value)}
                placeholder={'1. Pendaftaran ahli dan taklimat guru penasihat\n2. Pelaksanaan aktiviti utama\n3. Rumusan dan bersurai'}
                className="k-input"
              />
            </div>

            <div>
              <label className="k-label">10. Penerapan Elemen PIKEBM *</label>
              <select
                value={form.pikebm}
                onChange={(e) => setField('pikebm', e.target.value)}
                className="k-input font-medium"
              >
                <option value="DILAKSANAKAN">DILAKSANAKAN</option>
                <option value="TIDAK DILAKSANAKAN">TIDAK DILAKSANAKAN</option>
                <option value="DILAKSANAKAN (SISIPAN BAHASA)">DILAKSANAKAN (SISIPAN BAHASA)</option>
              </select>
            </div>

            <div>
              <label className="k-label">11. Refleksi &amp; Laporan Aktiviti Mingguan *</label>
              <textarea
                required
                rows={3}
                value={form.refleksi}
                onChange={(e) => setField('refleksi', e.target.value)}
                placeholder="Catatkan pencapaian objektif, respons murid serta tindakan susulan..."
                className="k-input"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
              <div>
                <label className="k-label">Disediakan Oleh (Guru Penasihat) *</label>
                <input
                  type="text"
                  required
                  value={form.disediakanOleh}
                  onChange={(e) => setField('disediakanOleh', e.target.value)}
                  placeholder="Nama Penuh Guru Penasihat"
                  className="k-input"
                />
              </div>
              <div>
                <label className="k-label">Disahkan Oleh (PK Kokurikulum)</label>
                <input
                  type="text"
                  value={form.disahkanOleh}
                  onChange={(e) => setField('disahkanOleh', e.target.value)}
                  className="k-input bg-slate-50 font-medium"
                />
              </div>
            </div>
          </div>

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
                    <div className="text-xs font-bold">Sedang menyimpan RPH...</div>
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
                  <div className="text-xs font-bold">RPH berjaya disimpan</div>
                  <div className="text-[11px] text-emerald-800/90 mt-0.5">
                    Perjumpaan {saveFeedback.perjumpaan}
                    {saveFeedback.tajuk ? ` · ${saveFeedback.tajuk}` : ''}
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
                    <span>Perubahan belum disimpan. Tekan {submitLabel} untuk simpan.</span>
                  </span>
                ) : saveFeedback.status === 'idle' ? (
                  <span>Tekan {submitLabel} untuk menyimpan rekod P{perjumpaan}.</span>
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
                    <span>{submitLabel}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* History List */}
      {unitRphs.length > 0 && (
        <section className="k-card overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
            <h3 className="font-bold text-[15px] text-slate-950">Rekod RPH Sedia Ada — {selectedUnit}</h3>
            <span className="px-2.5 py-0.5 rounded-full bg-[#fdf2f3] text-[#a91d26] text-xs font-bold tabular-nums">
              {unitRphs.length}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-[13.5px]">
              <thead className="bg-slate-50/90 text-slate-500 text-[11px] uppercase tracking-[0.06em] border-b border-slate-200/80">
                <tr>
                  <th className="py-3 px-5 text-left font-semibold">Sesi</th>
                  <th className="py-3 px-3 text-left font-semibold">Tarikh</th>
                  <th className="py-3 px-3 text-left font-semibold">Tajuk</th>
                  <th className="py-3 px-3 text-left font-semibold">Kehadiran</th>
                  <th className="py-3 px-5 text-right font-semibold">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {unitRphs.map((r) => (
                  <tr key={r.RPH_ID} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-5 font-bold text-slate-900 tabular-nums">P{r.Perjumpaan}</td>
                    <td className="py-3.5 px-3 text-slate-500 tabular-nums">{formatTarikhDMY(r.Tarikh)}</td>
                    <td className="py-3.5 px-3 font-medium text-slate-900">{r.Tajuk}</td>
                    <td className="py-3.5 px-3 text-slate-600 tabular-nums">{r.Kehadiran_Ahli}</td>
                    <td className="py-3 px-5 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => {
                          setPerjumpaan(Number(r.Perjumpaan));
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="px-2 py-1.5 rounded-lg text-xs font-semibold text-[#a91d26] hover:bg-[#fdf2f3] transition cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => exportRphSinglePdf(r, tetapan)}
                        className="px-2 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-950 transition cursor-pointer"
                      >
                        PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* RPH PDF Export Bar (Bottom) */}
      <section className="k-card px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Eksport Rekod RPH
          </div>
          <div className="text-sm font-semibold text-slate-800 leading-snug mt-0.5">{selectedUnit}</div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadCurrentPdf}
            className="k-btn-secondary text-xs py-2 px-3.5"
          >
            <Download className="w-3.5 h-3.5 text-[#a91d26]" />
            <span>PDF Perjumpaan {perjumpaan}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCompilation}
            className="k-btn-primary text-xs py-2 px-3.5"
          >
            <FileStack className="w-3.5 h-3.5" />
            <span>Kompilasi Semua RPH ({unitRphs.length}) — 1 PDF</span>
          </button>
        </div>
      </section>
    </div>
  );
}
