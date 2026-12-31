import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileStack,
  Trash2,
} from 'lucide-react';
import {
  CATEGORIES,
  MASA_PRESETS,
  SCHOOL_INFO,
  UNITS,
  formatTarikhDMY,
  getHariFromDate,
  getTodayLocalIso,
  getUnitMeta,
} from '../data/sksjData';
import { exportRphCompilationPdf, exportRphSinglePdf } from '../utils/pdfEngine';
import { getCategoryVisual, normalizeMasa } from '../utils/unitUiHelpers';
import { useConfirm } from '../components/ConfirmDialog';
import {
  SaveActionHint,
  SaveFeedbackBanner,
  SaveSubmitButton,
  ensureMinProgressDuration,
  formatSaveTime,
} from '../components/SaveProgressBanner';

const DEFAULT_MASA = MASA_PRESETS[0];

export default function RphPage({ db, initialUnit, onSaveAction, showToast, onDirtyChange }) {
  const defaultUnit = initialUnit || UNITS[0].nama;
  const [selectedUnit, setSelectedUnit] = useState(defaultUnit);
  const [perjumpaan, setPerjumpaan] = useState(1);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const isDirtyRef = useRef(false);
  const activeKeyRef = useRef(`${defaultUnit}__1`);
  const [saveFeedback, setSaveFeedback] = useState({ status: 'idle' });

  const confirm = useConfirm();
  const tetapan = db.tetapan || {};
  const minP = Math.min(15, Math.max(1, Number(tetapan.min_perjumpaan || 12)));
  const maxP = Math.min(15, Math.max(minP, Number(tetapan.max_perjumpaan || 15)));
  const defaultPkKoku = tetapan.pk_koku || SCHOOL_INFO.pkKoku;

  const [form, setForm] = useState({
    tarikh: getTodayLocalIso(),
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
    isDirtyRef.current = isDirty;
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

  const linkedTakwim = useMemo(() => {
    const list = db.takwim?.[unitMeta.kategori] || [];
    return list.find((item) => Number(item.perjumpaan) === Number(perjumpaan)) || null;
  }, [db.takwim, unitMeta.kategori, perjumpaan]);

  const exportingPdfRef = useRef(false);

  useEffect(() => {
    const nextKey = `${selectedUnit}__${perjumpaan}`;
    const keyChanged = activeKeyRef.current !== nextKey;
    if (!keyChanged && isDirtyRef.current) return;
    activeKeyRef.current = nextKey;

    const attendanceAhli = linkedAttendance
      ? `${linkedAttendance.Hadir_Murid}/${linkedAttendance.Jumlah_Murid}`
      : '';
    const attendanceGuru = linkedAttendance?.Jumlah_Guru || '';
    const fallbackDate = linkedAttendance?.Tarikh || linkedTakwim?.tarikh || getTodayLocalIso();

    if (existingRph) {
      const attTime = linkedAttendance?.Kemaskini ? Date.parse(linkedAttendance.Kemaskini) : NaN;
      const rphTime = existingRph?.Kemaskini ? Date.parse(existingRph.Kemaskini) : NaN;
      const attendanceIsNewer =
        Boolean(linkedAttendance) &&
        !Number.isNaN(attTime) &&
        (Number.isNaN(rphTime) || attTime > rphTime);

      setForm({
        tarikh: existingRph.Tarikh || fallbackDate,
        masa: normalizeMasa(existingRph.Masa || linkedAttendance?.Masa, DEFAULT_MASA),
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
        tarikh: fallbackDate,
        masa: normalizeMasa(linkedAttendance?.Masa, DEFAULT_MASA),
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
  }, [selectedUnit, perjumpaan, existingRph, linkedAttendance, linkedTakwim, defaultPkKoku, unitRphs]);

  // Reset status pengesahan hanya apabila tukar unit atau nombor perjumpaan
  useEffect(() => {
    setSaveFeedback({ status: 'idle' });
    isDirtyRef.current = false;
    setIsDirty(false);
  }, [selectedUnit, perjumpaan]);

  const markDirty = () => {
    isDirtyRef.current = true;
    setIsDirty(true);
    setSaveFeedback((prev) => (prev.status === 'idle' ? prev : { status: 'idle' }));
  };

  const handleSelectUnit = async (nextUnit) => {
    if (nextUnit === selectedUnit || saving || deleting) return;
    if (isDirty) {
      const ok = await confirm({
        title: 'Perubahan Belum Disimpan',
        message: 'Anda mempunyai borang RPH yang belum disimpan. Tukar unit tanpa menyimpan?',
        confirmLabel: 'Tukar Tanpa Simpan',
        cancelLabel: 'Kembali ke Borang',
        variant: 'warning',
      });
      if (!ok) return;
      isDirtyRef.current = false;
      setIsDirty(false);
    }
    setSelectedUnit(nextUnit);
  };

  const handleSelectPerjumpaan = async (nextP, scrollTop = false) => {
    const pNum = Number(nextP);
    if (pNum === Number(perjumpaan) || saving || deleting) {
      if (scrollTop) window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (isDirty) {
      const ok = await confirm({
        title: 'Perubahan Belum Disimpan',
        message: 'Anda mempunyai borang RPH yang belum disimpan. Tukar perjumpaan tanpa menyimpan?',
        confirmLabel: 'Tukar Tanpa Simpan',
        cancelLabel: 'Kembali ke Borang',
        variant: 'warning',
      });
      if (!ok) return;
      isDirtyRef.current = false;
      setIsDirty(false);
    }
    setPerjumpaan(pNum);
    if (scrollTop) window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const setField = (k, v) => {
    setForm((prev) => ({ ...prev, [k]: v }));
    markDirty();
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving || deleting) return;

    if (
      !String(form.tarikh || '').trim() ||
      !String(form.tempat || '').trim() ||
      !String(form.kehadiranAhli || '').trim() ||
      !String(form.kehadiranGuru || '').trim() ||
      !String(form.tajuk || '').trim() ||
      !String(form.objektif || '').trim() ||
      !String(form.aktiviti || '').trim() ||
      !String(form.refleksi || '').trim() ||
      !String(form.disediakanOleh || '').trim()
    ) {
      const msg =
        'Sila lengkapkan semua medan wajib (Tarikh, Tempat, Kehadiran, Tajuk, Objektif, Aktiviti, Refleksi dan Disediakan Oleh) sebelum menyimpan.';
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
          masa: String(form.masa || '').trim() || DEFAULT_MASA,
          tempat: String(form.tempat || '').trim(),
          kehadiranAhli: String(form.kehadiranAhli || '').trim(),
          kehadiranGuru: String(form.kehadiranGuru || '').trim(),
          tajuk: String(form.tajuk || '').trim(),
          objektif: String(form.objektif || '').trim(),
          aktiviti: String(form.aktiviti || '').trim(),
          pikebm: form.pikebm,
          refleksi: String(form.refleksi || '').trim(),
          disediakanOleh: String(form.disediakanOleh || '').trim(),
          disahkanOleh: String(form.disahkanOleh || '').trim() || defaultPkKoku,
        },
      });

      if (!res || res.ok !== true) {
        throw new Error(res?.error || 'Pengesahan simpan tidak diterima daripada pelayan.');
      }

      await ensureMinProgressDuration(startedAt);
      const savedAt = formatSaveTime(res.timestamp);

      isDirtyRef.current = false;
      setIsDirty(false);
      setSaveFeedback({
        status: 'success',
        perjumpaan: Number(perjumpaan),
        tajuk: String(form.tajuk || '').trim(),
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
    if (!existingRph || saving || deleting) return;
    const ok = await confirm({
      title: 'Padam Rekod RPH?',
      message: `Padam RPH ${selectedUnit} Perjumpaan ${perjumpaan} ("${existingRph.Tajuk}")?`,
      confirmLabel: 'Padam RPH',
      variant: 'danger',
    });
    if (!ok) return;
    setDeleting(true);
    try {
      await onSaveAction('deleteRph', { id: existingRph.RPH_ID });
      isDirtyRef.current = false;
      setIsDirty(false);
      setSaveFeedback({ status: 'idle' });
      showToast(`RPH Perjumpaan ${perjumpaan} telah dipadam.`, 'success');
    } catch (err) {
      showToast(err.message || 'Gagal memadam RPH.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleDownloadCurrentPdf = async () => {
    if (exportingPdfRef.current || exportingPdf) return;
    if (!existingRph && !String(form.tajuk || '').trim()) {
      showToast('Sila isi sekurang-kurangnya Tajuk RPH sebelum memuat turun PDF.', 'error');
      return;
    }
    exportingPdfRef.current = true;
    setExportingPdf(true);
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
    } finally {
      exportingPdfRef.current = false;
      setExportingPdf(false);
    }
  };

  const handleDownloadCompilation = async () => {
    if (exportingPdfRef.current || exportingPdf) return;
    if (unitRphs.length === 0) {
      showToast(`Belum ada RPH disimpan bagi unit ${selectedUnit}.`, 'error');
      return;
    }
    exportingPdfRef.current = true;
    setExportingPdf(true);
    try {
      await exportRphCompilationPdf(selectedUnit, unitRphs, tetapan);
    } catch (err) {
      showToast(err?.message || 'Gagal menjana kompilasi PDF RPH.', 'error');
    } finally {
      exportingPdfRef.current = false;
      setExportingPdf(false);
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
                  disabled={saving || deleting}
                  onChange={(e) => handleSelectUnit(e.target.value)}
                  className="k-input font-semibold"
                >
                  {CATEGORIES.map((cat) => (
                    <optgroup key={cat.id} label={cat.label}>
                      {UNITS.filter((u) => u.kategori === cat.id).map((u) => (
                        <option key={u.id} value={u.nama}>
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
                  disabled={saving || deleting}
                  onClick={() => handleSelectPerjumpaan(num)}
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
            <button type="button" onClick={handleDelete} disabled={saving || deleting} className="k-btn-danger">
              <Trash2 className="w-3.5 h-3.5" />
              <span>{deleting ? 'Memadam...' : 'Padam RPH'}</span>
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
            <SaveFeedbackBanner
              status={saveFeedback.status}
              savingTitle="Sedang menyimpan RPH..."
              savingDesc="Menghantar rekod dan menunggu pengesahan simpanan. Sila tunggu sebentar."
              successTitle="RPH berjaya disimpan"
              successDetail={
                saveFeedback.status === 'success'
                  ? `Perjumpaan ${saveFeedback.perjumpaan}${
                      saveFeedback.tajuk ? ` · ${saveFeedback.tajuk}` : ''
                    }${saveFeedback.savedAt ? ` · Disahkan pada ${saveFeedback.savedAt}` : ''}`
                  : ''
              }
              errorMessage={saveFeedback.message}
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <SaveActionHint
                saving={saving}
                isDirty={isDirty}
                status={saveFeedback.status}
                submitLabel={submitLabel}
                idleText={`Tekan ${submitLabel} untuk menyimpan rekod P${perjumpaan}.`}
              />

              <SaveSubmitButton
                saving={saving}
                isError={saveFeedback.status === 'error'}
                label={submitLabel}
              />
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
                        disabled={saving || deleting}
                        onClick={() => handleSelectPerjumpaan(Number(r.Perjumpaan), true)}
                        className="px-2 py-1.5 rounded-lg text-xs font-semibold text-[#a91d26] hover:bg-[#fdf2f3] transition cursor-pointer disabled:opacity-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={exportingPdf}
                        onClick={async () => {
                          if (exportingPdfRef.current) return;
                          exportingPdfRef.current = true;
                          setExportingPdf(true);
                          try {
                            await exportRphSinglePdf(r, tetapan);
                          } catch (err) {
                            showToast(err?.message || 'Gagal menjana PDF RPH.', 'error');
                          } finally {
                            exportingPdfRef.current = false;
                            setExportingPdf(false);
                          }
                        }}
                        className="px-2 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-950 transition cursor-pointer disabled:opacity-50"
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
            disabled={exportingPdf || (!existingRph && !String(form.tajuk || '').trim())}
            onClick={handleDownloadCurrentPdf}
            className="k-btn-secondary text-xs py-2 px-3.5"
          >
            <Download className="w-3.5 h-3.5 text-[#a91d26]" />
            <span>{exportingPdf ? 'Menjana PDF...' : `PDF Perjumpaan ${perjumpaan}`}</span>
          </button>
          <button
            type="button"
            disabled={exportingPdf || unitRphs.length === 0}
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
