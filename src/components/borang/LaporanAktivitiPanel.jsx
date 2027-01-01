import React, { useEffect, useRef, useState } from 'react';
import { Download, ExternalLink, ImagePlus, Loader2, X } from 'lucide-react';
import {
  PERINGKAT_LIST,
  UNITS,
  formatTarikhDMY,
  getTodayLocalIso,
  getUnitMeta,
} from '../../data/sksjData';
import { useConfirm } from '../ConfirmDialog';
import {
  SaveActionHint,
  SaveFeedbackBanner,
  SaveSubmitButton,
  ensureMinProgressDuration,
  formatSaveTime,
} from '../SaveProgressBanner';
import { getDriveImagePreviewUrl, resolveDriveImages } from '../../services/api';
import { compressImageFile } from '../../utils/imageCompress';
import { exportLaporanAktivitiPdf } from '../../utils/pdfEngine';
import { createOprDraftId, safeParseArray } from './borangHelpers';

export default function LaporanAktivitiPanel({
  db,
  tetapan,
  defaultUnit,
  onSaveAction,
  showToast,
  onDirtyChange,
}) {
  const confirm = useConfirm();
  const emptyForm = {
    id: '',
    unit: defaultUnit,
    namaProgram: '',
    tarikh: getTodayLocalIso(),
    masa: '8.00 Pagi - 12.30 Tengah Hari',
    tempat: 'SK Subang Jaya',
    anjuran: 'Unit Kokurikulum SK Subang Jaya',
    peringkat: 'Sekolah',
    bilMurid: '',
    bilGuru: '',
    objektif: '',
    ringkasan: '',
    impak: '',
    disediakanOleh: '',
    gambarList: [],
    pdfUrl: '',
    statusPk: 'Menunggu Semakan',
  };

  const [form, setForm] = useState(emptyForm);
  const [resolvedThumbMap, setResolvedThumbMap] = useState({});
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState('');
  const [exportingOprId, setExportingOprId] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState({ status: 'idle' });
  const draftIdRef = useRef(createOprDraftId());
  const exportingOprRef = useRef(false);
  const deletingOprRef = useRef(false);
  const attemptedThumbUrlsRef = useRef(new Set());

  useEffect(() => {
    const remoteUrls = (form.gambarList || []).filter(
      (src) =>
        typeof src === 'string' &&
        !src.startsWith('data:image/') &&
        !resolvedThumbMap[src] &&
        !attemptedThumbUrlsRef.current.has(src)
    );
    if (remoteUrls.length === 0) return;
    remoteUrls.forEach((u) => attemptedThumbUrlsRef.current.add(u));
    let cancelled = false;
    resolveDriveImages(remoteUrls)
      .then((resolved) => {
        if (cancelled || !Array.isArray(resolved) || resolved.length === 0) return;
        setResolvedThumbMap((prev) => {
          let changed = false;
          const next = { ...prev };
          remoteUrls.forEach((u, i) => {
            if (resolved[i] && resolved[i].startsWith('data:image/') && next[u] !== resolved[i]) {
              next[u] = resolved[i];
              changed = true;
            }
          });
          return changed ? next : prev;
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [form.gambarList, resolvedThumbMap]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const handleExportSavedOprPdf = async (rec) => {
    const key = rec.ID || '__form__';
    if (exportingOprRef.current || exportingOprId) return;
    if (key === '__form__' && !String(rec.Nama_Program || '').trim()) {
      showToast('Sila isi sekurang-kurangnya Nama Program sebelum memuat turun PDF OPR.', 'error');
      return;
    }
    exportingOprRef.current = true;
    setExportingOprId(key);
    try {
      await exportLaporanAktivitiPdf(rec, tetapan, {
        onWarning: (msg) => showToast(msg, 'info'),
      });
    } catch (err) {
      showToast(err?.message || 'Gagal menjana PDF laporan aktiviti.', 'error');
    } finally {
      exportingOprRef.current = false;
      setExportingOprId('');
    }
  };

  const markDirty = () => {
    setIsDirty(true);
    setSaveFeedback((prev) => (prev.status === 'idle' ? prev : { status: 'idle' }));
  };

  const setField = (k, v) => {
    setForm((p) => ({ ...p, [k]: v }));
    markDirty();
  };

  const handlePhotoUpload = async (e) => {
    if (saving) {
      e.target.value = '';
      return;
    }
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const remaining = 4 - form.gambarList.length;
    if (remaining <= 0) {
      e.target.value = '';
      showToast('Maksimum 4 keping gambar dibenarkan.', 'error');
      return;
    }
    try {
      const picked = files.slice(0, remaining);
      const compressed = [];
      for (const f of picked) {
        const dataUrl = await compressImageFile(f, 1100, 0.78);
        compressed.push(dataUrl);
      }
      setField('gambarList', [...form.gambarList, ...compressed]);
      showToast(
        files.length > remaining
          ? `${compressed.length} gambar dimampatkan (had maksimum 4 keping).`
          : `${compressed.length} gambar dimampatkan secara automatik.`,
        'success'
      );
    } catch (err) {
      showToast(err.message || 'Gagal memproses gambar.', 'error');
    }
    e.target.value = '';
  };

  const removePhoto = (idx) => {
    if (saving) return;
    setField('gambarList', form.gambarList.filter((_, i) => i !== idx));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (
      !form.namaProgram.trim() ||
      !form.tempat.trim() ||
      !form.objektif.trim() ||
      !form.ringkasan.trim() ||
      !form.impak.trim() ||
      !form.disediakanOleh.trim()
    ) {
      const msg =
        'Sila lengkapkan semua medan wajib (Nama Program, Tempat, Objektif, Ringkasan, Impak & Disediakan Oleh).';
      setSaveFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }

    if (form.gambarList.length < 2 || form.gambarList.length > 4) {
      const msg = 'Sila muat naik minimum 2 keping dan maksimum 4 keping gambar aktiviti.';
      setSaveFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }

    const startedAt = Date.now();
    setSaving(true);
    setSaveFeedback({ status: 'saving' });

    try {
      const meta = getUnitMeta(form.unit);
      const isEditMode = Boolean(form.id);
      const submissionId = form.id || draftIdRef.current;

      const preResolved = form.gambarList.map((src) =>
        typeof src === 'string' && !src.startsWith('data:image/') && resolvedThumbMap[src]
          ? resolvedThumbMap[src]
          : src
      );
      const hasRemoteImages = preResolved.some(
        (src) => typeof src === 'string' && !src.startsWith('data:image/')
      );
      const resolvedSlots = hasRemoteImages
        ? await resolveDriveImages(preResolved)
        : preResolved;
      const resolvedForPdf = resolvedSlots.filter(
        (src) => typeof src === 'string' && src.startsWith('data:image/')
      );
      const keepExistingDrivePdf =
        Boolean(form.id && form.pdfUrl) &&
        hasRemoteImages &&
        resolvedForPdf.length < form.gambarList.length;

      const pdfBase64 = keepExistingDrivePdf
        ? ''
        : await exportLaporanAktivitiPdf(
            {
              ID: submissionId,
              Unit: form.unit,
              Nama_Program: form.namaProgram.trim(),
              Tarikh: form.tarikh,
              Masa: form.masa,
              Tempat: form.tempat.trim(),
              Anjuran: form.anjuran,
              Peringkat: form.peringkat,
              Bil_Murid: form.bilMurid,
              Bil_Guru: form.bilGuru,
              Objektif: form.objektif.trim(),
              Ringkasan: form.ringkasan.trim(),
              Impak: form.impak.trim(),
              Disediakan_Oleh: form.disediakanOleh.trim(),
              gambarList: resolvedForPdf,
            },
            tetapan,
            { returnBase64: true }
          );

      const res = await onSaveAction('saveLaporanAktiviti', {
        data: {
          ...form,
          id: submissionId,
          isEdit: isEditMode,
          namaProgram: form.namaProgram.trim(),
          tempat: form.tempat.trim(),
          objektif: form.objektif.trim(),
          ringkasan: form.ringkasan.trim(),
          impak: form.impak.trim(),
          disediakanOleh: form.disediakanOleh.trim(),
          kategori: meta?.kategori || 'Kokurikulum',
          statusPk: form.statusPk || 'Menunggu Semakan',
          pdfBase64,
        },
      });

      if (!res || res.ok !== true) {
        throw new Error(res?.error || 'Pengesahan simpan tidak diterima daripada pelayan.');
      }

      await ensureMinProgressDuration(startedAt);
      const savedAt = formatSaveTime(res.timestamp);
      const savedTitle = form.namaProgram.trim();
      const savedUnit = form.unit;

      draftIdRef.current = createOprDraftId();
      setIsDirty(false);
      setForm(emptyForm);
      setSaveFeedback({
        status: 'success',
        detail: `${savedTitle} · ${savedUnit}${savedAt ? ` · Disahkan pada ${savedAt}` : ''}`,
      });
      showToast(
        keepExistingDrivePdf
          ? 'Rekod OPR disimpan (PDF Arkib asal dikekalkan kerana imej Drive tidak dapat ditarik semula).'
          : 'Laporan Aktiviti Kokurikulum (OPR) berjaya disimpan.',
        keepExistingDrivePdf ? 'info' : 'success'
      );
    } catch (err) {
      const errMsg = err?.message || 'Gagal menyimpan laporan aktiviti. Sila cuba semula.';
      setSaveFeedback({ status: 'error', message: errMsg });
      showToast(errMsg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStartNewOpr = async () => {
    if (isDirty) {
      const ok = await confirm({
        title: 'Perubahan Belum Disimpan',
        message:
          'Anda mempunyai suntingan laporan aktiviti yang belum disimpan. Kosongkan borang untuk laporan baharu?',
        confirmLabel: 'Kosongkan Borang',
        cancelLabel: 'Kembali',
        variant: 'warning',
      });
      if (!ok) return;
    }
    draftIdRef.current = createOprDraftId();
    setForm(emptyForm);
    setIsDirty(false);
    setSaveFeedback({ status: 'idle' });
  };

  const loadForEdit = async (rec) => {
    if (isDirty) {
      const ok = await confirm({
        title: 'Perubahan Belum Disimpan',
        message:
          'Anda mempunyai laporan aktiviti yang belum disimpan. Muatkan rekod lain tanpa menyimpan?',
        confirmLabel: 'Teruskan',
        cancelLabel: 'Kembali',
        variant: 'warning',
      });
      if (!ok) return;
    }
    const imgs = safeParseArray(rec.Gambar_JSON).filter((x) => typeof x === 'string' && x.trim());
    setForm({
      id: rec.ID,
      unit: rec.Unit || defaultUnit,
      namaProgram: rec.Nama_Program || '',
      tarikh: rec.Tarikh || '',
      masa: rec.Masa || '',
      tempat: rec.Tempat || '',
      anjuran: rec.Anjuran || '',
      peringkat: rec.Peringkat || 'Sekolah',
      bilMurid: rec.Bil_Murid || '',
      bilGuru: rec.Bil_Guru || '',
      objektif: rec.Objektif || '',
      ringkasan: rec.Ringkasan || '',
      impak: rec.Impak || '',
      disediakanOleh: rec.Disediakan_Oleh || '',
      gambarList: imgs,
      pdfUrl: rec.PDF_URL || '',
      statusPk: rec.Status_PK || 'Menunggu Semakan',
    });
    setIsDirty(false);
    setSaveFeedback({ status: 'idle' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (rec) => {
    if (deletingOprRef.current || deletingId) return;
    const ok = await confirm({
      title: 'Padam Laporan Aktiviti?',
      message: `Padam Laporan Aktiviti "${rec.Nama_Program}"?`,
      confirmLabel: 'Padam',
      variant: 'danger',
    });
    if (!ok) return;
    deletingOprRef.current = true;
    setDeletingId(rec.ID);
    try {
      await onSaveAction('deleteLaporanAktiviti', { id: rec.ID });
      if (form.id === rec.ID) {
        draftIdRef.current = createOprDraftId();
        setForm(emptyForm);
        setIsDirty(false);
        setSaveFeedback({ status: 'idle' });
      }
      showToast('Laporan aktiviti dipadam.', 'success');
    } catch (err) {
      showToast(err?.message || 'Gagal memadam laporan aktiviti.', 'error');
    } finally {
      deletingOprRef.current = false;
      setDeletingId('');
    }
  };

  const records = db.laporanAktiviti || [];
  const submitLabel = form.id ? 'Kemaskini Laporan' : 'Simpan Laporan';

  return (
    <div className="space-y-5">
      <form onSubmit={handleSave} className="k-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200/80 bg-zinc-50/50 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold text-sm text-zinc-950">
              {form.id
                ? 'Edit Laporan Aktiviti Kokurikulum (OPR)'
                : 'Borang Laporan Aktiviti Kokurikulum (OPR)'}
            </h2>
          </div>
          {form.id && (
            <button
              type="button"
              disabled={saving}
              onClick={handleStartNewOpr}
              className="text-xs font-semibold text-zinc-700 hover:text-zinc-950 cursor-pointer disabled:opacity-50"
            >
              + Laporan Baharu
            </button>
          )}
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2">
              <label htmlFor="opr-nama-program" className="k-label">Nama Program / Aktiviti *</label>
              <input
                id="opr-nama-program"
                name="namaProgram"
                type="text"
                required
                value={form.namaProgram}
                onChange={(e) => setField('namaProgram', e.target.value)}
                placeholder="cth: Perkhemahan Perdana Unit Beruniform SKSJ 2027"
                className="k-input"
              />
            </div>
            <div>
              <label htmlFor="opr-unit" className="k-label">Unit Kokurikulum *</label>
              <select
                id="opr-unit"
                name="unit"
                value={form.unit}
                onChange={(e) => setField('unit', e.target.value)}
                className="k-input"
              >
                <option value="Unit Kokurikulum SKSJ (Umum)">Unit Kokurikulum SKSJ (Umum)</option>
                {UNITS.map((u) => (
                  <option key={u.id} value={u.nama}>
                    {u.nama}
                  </option>
                ))}
                <option value="Lain-Lain">Lain-Lain</option>
              </select>
            </div>
            <div>
              <label htmlFor="opr-tarikh" className="k-label">Tarikh *</label>
              <input
                id="opr-tarikh"
                name="tarikh"
                type="date"
                required
                value={form.tarikh}
                onChange={(e) => setField('tarikh', e.target.value)}
                className="k-input"
              />
            </div>
            <div>
              <label htmlFor="opr-masa" className="k-label">Masa</label>
              <input
                id="opr-masa"
                name="masa"
                type="text"
                value={form.masa}
                onChange={(e) => setField('masa', e.target.value)}
                className="k-input"
              />
            </div>
            <div>
              <label htmlFor="opr-tempat" className="k-label">Tempat *</label>
              <input
                id="opr-tempat"
                name="tempat"
                type="text"
                required
                value={form.tempat}
                onChange={(e) => setField('tempat', e.target.value)}
                className="k-input"
              />
            </div>
            <div>
              <label htmlFor="opr-anjuran" className="k-label">Anjuran</label>
              <input
                id="opr-anjuran"
                name="anjuran"
                type="text"
                value={form.anjuran}
                onChange={(e) => setField('anjuran', e.target.value)}
                className="k-input"
              />
            </div>
            <div>
              <label htmlFor="opr-peringkat" className="k-label">Peringkat</label>
              <select
                id="opr-peringkat"
                name="peringkat"
                value={form.peringkat}
                onChange={(e) => setField('peringkat', e.target.value)}
                className="k-input"
              >
                {PERINGKAT_LIST.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="opr-bil-murid" className="k-label">Bil. Murid</label>
                <input
                  id="opr-bil-murid"
                  name="bilMurid"
                  type="text"
                  value={form.bilMurid}
                  onChange={(e) => setField('bilMurid', e.target.value)}
                  placeholder="cth: 120"
                  className="k-input"
                />
              </div>
              <div>
                <label htmlFor="opr-bil-guru" className="k-label">Bil. Guru</label>
                <input
                  id="opr-bil-guru"
                  name="bilGuru"
                  type="text"
                  value={form.bilGuru}
                  onChange={(e) => setField('bilGuru', e.target.value)}
                  placeholder="cth: 12"
                  className="k-input"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="opr-objektif" className="k-label">Objektif Program *</label>
              <textarea
                id="opr-objektif"
                name="objektif"
                required
                rows={2}
                value={form.objektif}
                onChange={(e) => setField('objektif', e.target.value)}
                className="k-input"
              />
            </div>
            <div>
              <label htmlFor="opr-ringkasan" className="k-label">Ringkasan Pelaksanaan *</label>
              <textarea
                id="opr-ringkasan"
                name="ringkasan"
                required
                rows={3}
                value={form.ringkasan}
                onChange={(e) => setField('ringkasan', e.target.value)}
                className="k-input"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="opr-impak" className="k-label">Impak &amp; Penambahbaikan *</label>
                <textarea
                  id="opr-impak"
                  name="impak"
                  required
                  rows={2}
                  value={form.impak}
                  onChange={(e) => setField('impak', e.target.value)}
                  className="k-input"
                />
              </div>
              <div>
                <label htmlFor="opr-disediakan-oleh" className="k-label">Disediakan Oleh *</label>
                <input
                  id="opr-disediakan-oleh"
                  name="disediakanOleh"
                  type="text"
                  required
                  value={form.disediakanOleh}
                  onChange={(e) => setField('disediakanOleh', e.target.value)}
                  placeholder="Nama Guru Penyelaras / Dokumentasi"
                  className="k-input"
                />
              </div>
            </div>
          </div>

          {/* Photo Upload (2-4 Required) */}
          <div className="p-4 rounded-lg bg-zinc-50 border border-zinc-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-zinc-900">
                  Gambar Aktiviti * (Min 2, Maks 4 keping — Dimampat Automatik)
                </div>
                <div className="text-xs text-zinc-500 tabular-nums">
                  Dimuat naik: <strong>{form.gambarList.length} / 4</strong>
                </div>
              </div>
              {form.gambarList.length < 4 && (
                <label
                  htmlFor="opr-gambar-upload"
                  className={`k-btn-secondary text-xs py-1.5 ${saving ? 'opacity-50 pointer-events-none' : ''}`}
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Tambah Gambar</span>
                  <input
                    id="opr-gambar-upload"
                    name="gambarUpload"
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={saving}
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {form.gambarList.some((src) => typeof src === 'string' && !src.startsWith('data:image/')) && (
              <p className="text-[11.5px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                Gambar arkib Google Drive akan ditarik semula secara automatik apabila anda menjana PDF laporan ini.
              </p>
            )}

            {form.gambarList.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {form.gambarList.map((src, idx) => (
                  <div
                    key={idx}
                    className="relative rounded-lg overflow-hidden border border-zinc-200 bg-white aspect-4/3"
                  >
                    <img
                      src={resolvedThumbMap[src] || getDriveImagePreviewUrl(src)}
                      alt={`Gambar ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      disabled={saving}
                      aria-label={`Buang gambar ${idx + 1}`}
                      onClick={() => removePhoto(idx)}
                      className="absolute top-1.5 right-1.5 p-1 rounded-full bg-zinc-900/80 text-white cursor-pointer disabled:opacity-40"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Save Action & Server Confirmation Bar */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <SaveFeedbackBanner
              status={saveFeedback.status}
              savingTitle="Sedang menyimpan Laporan Aktiviti (OPR)..."
              savingDesc="Menghantar laporan, gambar serta PDF dan menunggu pengesahan simpanan. Sila tunggu sebentar."
              successTitle="Laporan Aktiviti Kokurikulum (OPR) berjaya disimpan"
              successDetail={saveFeedback.detail}
              errorMessage={saveFeedback.message}
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <SaveActionHint
                saving={saving}
                isDirty={isDirty}
                status={saveFeedback.status}
                submitLabel={submitLabel}
                idleText={`Tekan ${submitLabel} untuk menyimpan laporan ke rekod portal.`}
              />

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={Boolean(exportingOprId)}
                  onClick={() =>
                    handleExportSavedOprPdf({
                      ID: '__form__',
                      Unit: form.unit,
                      Nama_Program: form.namaProgram,
                      Tarikh: form.tarikh,
                      Masa: form.masa,
                      Tempat: form.tempat,
                      Anjuran: form.anjuran,
                      Peringkat: form.peringkat,
                      Bil_Murid: form.bilMurid,
                      Bil_Guru: form.bilGuru,
                      Objektif: form.objektif,
                      Ringkasan: form.ringkasan,
                      Impak: form.impak,
                      Disediakan_Oleh: form.disediakanOleh,
                      gambarList: form.gambarList,
                    })
                  }
                  className="k-btn-secondary min-h-[44px] w-full sm:w-auto"
                >
                  {exportingOprId === '__form__' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>{exportingOprId === '__form__' ? 'Menjana PDF...' : 'Muat Turun PDF'}</span>
                </button>
                <SaveSubmitButton
                  saving={saving}
                  isError={saveFeedback.status === 'error'}
                  label={submitLabel}
                />
              </div>
            </div>
          </div>
        </div>
      </form>

      {/* Saved Reports List */}
      <section className="k-card overflow-hidden">
        <div className="px-5 py-3 border-b border-zinc-200/80 bg-zinc-50/50 text-sm font-semibold text-zinc-900">
          Rekod Laporan Aktiviti Kokurikulum ({records.length})
        </div>
        {records.length === 0 ? (
          <div className="p-6 text-xs text-zinc-500">Belum ada laporan aktiviti direkodkan.</div>
        ) : (
          <div className="divide-y divide-zinc-100">
            {records.map((rec) => (
              <div
                key={rec.ID}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-zinc-50/70"
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-sm text-zinc-950">{rec.Nama_Program}</div>
                  <div className="text-xs text-zinc-500">
                    {rec.Unit} · {formatTarikhDMY(rec.Tarikh)} · {rec.Peringkat} · {rec.Disediakan_Oleh}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={Boolean(exportingOprId)}
                    onClick={() => handleExportSavedOprPdf(rec)}
                    className="k-btn-primary min-h-[40px] sm:min-h-0 text-xs py-2 sm:py-1.5 px-3 sm:px-2.5"
                  >
                    {exportingOprId === rec.ID ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span>{exportingOprId === rec.ID ? 'Menjana...' : 'PDF'}</span>
                  </button>
                  {rec.PDF_URL && (
                    <a
                      href={rec.PDF_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="k-btn-secondary min-h-[40px] sm:min-h-0 text-xs py-2 sm:py-1.5 px-3 sm:px-2.5"
                    >
                      <span>Arkib Drive</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={saving || Boolean(deletingId)}
                    onClick={() => loadForEdit(rec)}
                    className="k-btn-secondary min-h-[40px] sm:min-h-0 text-xs py-2 sm:py-1.5 px-3 sm:px-2.5"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={saving || Boolean(deletingId)}
                    onClick={() => handleDelete(rec)}
                    className="k-btn-danger min-h-[40px] sm:min-h-0 py-2 sm:py-1.5 px-3 sm:px-2.5"
                  >
                    {deletingId === rec.ID ? 'Memadam...' : 'Padam'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
