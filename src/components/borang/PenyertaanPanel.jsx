import React, { useEffect, useRef, useState } from 'react';
import { Download, FileSpreadsheet, Loader2, Plus, X } from 'lucide-react';
import {
  PERINGKAT_PAJSK_LIST,
  UNITS,
  formatTarikhDMY,
  getTodayLocalIso,
  getUnitMeta,
} from '../../data/sksjData';
import StudentPickerModal from '../StudentPickerModal';
import { useConfirm } from '../ConfirmDialog';
import {
  SaveActionHint,
  SaveFeedbackBanner,
  SaveSubmitButton,
  ensureMinProgressDuration,
  formatSaveTime,
} from '../SaveProgressBanner';
import { exportPenyertaanPdf, exportPenyertaanSinglePdf } from '../../utils/pdfEngine';
import { exportPenyertaanExcel } from '../../utils/exportExcel';
import { safeParseArray } from './borangHelpers';

export default function PenyertaanPanel({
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
    tarikh: getTodayLocalIso(),
    namaProgram: '',
    peringkat: 'Zon / Daerah',
    unit: defaultUnit,
    anjuran: '',
    pencapaian: 'Penyertaan',
    guruPengiring: '',
    catatan: '',
    senaraiMurid: [],
  };

  const [form, setForm] = useState(emptyForm);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState('');
  const [exportingKey, setExportingKey] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState({ status: 'idle' });
  const exportLockRef = useRef(false);
  const deletingRef = useRef(false);

  const runPajskExport = async (key, fn, errMsg) => {
    if (exportLockRef.current || exportingKey) return;
    exportLockRef.current = true;
    setExportingKey(key);
    try {
      await fn();
    } catch (err) {
      showToast(err?.message || errMsg, 'error');
    } finally {
      exportLockRef.current = false;
      setExportingKey('');
    }
  };

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const markDirty = () => {
    setIsDirty(true);
    setSaveFeedback((prev) => (prev.status === 'idle' ? prev : { status: 'idle' }));
  };

  const setField = (k, v) => {
    setForm((p) => ({ ...p, [k]: v }));
    markDirty();
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (!form.namaProgram.trim() || !form.pencapaian.trim() || !form.guruPengiring.trim()) {
      const msg = 'Sila lengkapkan Nama Program, Pencapaian dan Guru Pengiring sebelum menyimpan.';
      setSaveFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }

    if (form.senaraiMurid.length === 0) {
      const msg = 'Sila pilih sekurang-kurangnya seorang murid terlibat.';
      setSaveFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }

    const startedAt = Date.now();
    setSaving(true);
    setSaveFeedback({ status: 'saving' });

    try {
      const meta = getUnitMeta(form.unit);
      const savedProgram = form.namaProgram.trim();
      const savedCount = form.senaraiMurid.length;
      const savedLevel = form.peringkat;
      const res = await onSaveAction('savePenyertaan', {
        data: {
          ...form,
          kategoriUnit: meta?.kategori || 'Kokurikulum',
          jenis: form.senaraiMurid.length > 1 ? 'Kumpulan' : 'Individu',
        },
      });

      if (!res || res.ok !== true) {
        throw new Error(res?.error || 'Pengesahan simpan tidak diterima daripada pelayan.');
      }

      await ensureMinProgressDuration(startedAt);
      const savedAt = formatSaveTime(res.timestamp);

      setIsDirty(false);
      setForm(emptyForm);
      setSaveFeedback({
        status: 'success',
        detail: `${savedProgram} (${savedLevel}) · ${savedCount} murid${savedAt ? ` · Disahkan pada ${savedAt}` : ''}`,
      });
      showToast('Data Penyertaan & Pencapaian berjaya disimpan.', 'success');
    } catch (err) {
      const errMsg = err?.message || 'Gagal menyimpan rekod penyertaan. Sila cuba semula.';
      setSaveFeedback({ status: 'error', message: errMsg });
      showToast(errMsg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const loadForEdit = async (rec) => {
    if (isDirty) {
      const ok = await confirm({
        title: 'Perubahan Belum Disimpan',
        message: 'Anda mempunyai rekod penyertaan yang belum disimpan. Muatkan rekod lain tanpa menyimpan?',
        confirmLabel: 'Teruskan',
        cancelLabel: 'Kembali',
        variant: 'warning',
      });
      if (!ok) return;
    }
    const list = safeParseArray(rec.Senarai_Murid_JSON).filter(Boolean);
    setForm({
      id: rec.ID,
      tarikh: rec.Tarikh || '',
      namaProgram: rec.Nama_Program || '',
      peringkat:
        rec.Peringkat && String(rec.Peringkat).trim()
          ? String(rec.Peringkat).trim()
          : PERINGKAT_PAJSK_LIST[0],
      unit: rec.Unit || defaultUnit,
      anjuran: rec.Anjuran || '',
      pencapaian: rec.Pencapaian || 'Penyertaan',
      guruPengiring: rec.Guru_Pengiring || '',
      catatan: rec.Catatan || '',
      senaraiMurid: list,
    });
    setIsDirty(false);
    setSaveFeedback({ status: 'idle' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartNewPenyertaan = async () => {
    if (isDirty) {
      const ok = await confirm({
        title: 'Perubahan Belum Disimpan',
        message: 'Anda mempunyai rekod penyertaan yang belum disimpan. Kosongkan borang untuk rekod baharu?',
        confirmLabel: 'Kosongkan Borang',
        cancelLabel: 'Kembali',
        variant: 'warning',
      });
      if (!ok) return;
    }
    setForm(emptyForm);
    setIsDirty(false);
    setSaveFeedback({ status: 'idle' });
  };

  const handleDelete = async (rec) => {
    if (deletingRef.current || deletingId) return;
    const ok = await confirm({
      title: 'Padam Rekod Penyertaan?',
      message: `Padam rekod penyertaan "${rec.Nama_Program}"?`,
      confirmLabel: 'Padam',
      variant: 'danger',
    });
    if (!ok) return;
    deletingRef.current = true;
    setDeletingId(rec.ID);
    try {
      await onSaveAction('deletePenyertaan', { id: rec.ID });
      if (form.id === rec.ID) {
        setForm(emptyForm);
        setIsDirty(false);
        setSaveFeedback({ status: 'idle' });
      }
      showToast('Rekod penyertaan dipadam.', 'success');
    } catch (err) {
      showToast(err?.message || 'Gagal memadam rekod penyertaan.', 'error');
    } finally {
      deletingRef.current = false;
      setDeletingId('');
    }
  };

  const records = db.penyertaan || [];
  const submitLabel = form.id ? 'Kemaskini Rekod' : 'Simpan Data Penyertaan';

  return (
    <div className="space-y-5">
      <form onSubmit={handleSave} className="k-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200/80 bg-zinc-50/50 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold text-sm text-zinc-950">
              {form.id
                ? 'Edit Data Penyertaan & Pencapaian'
                : 'Rekod Data Penyertaan & Pencapaian Murid (PAJSK)'}
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5 leading-relaxed">
              Khas untuk rekod penyertaan dan pencapaian murid peringkat luar sekolah (Zon / Daerah, Negeri, Kebangsaan &amp; Antarabangsa) yang mempunyai pengiktirafan PAJSK. Diisi oleh guru pengiring — sila senaraikan semua guru pengiring dan jurulatih yang terlibat.
            </p>
          </div>
          {form.id && (
            <button
              type="button"
              disabled={saving}
              onClick={handleStartNewPenyertaan}
              className="text-xs font-semibold text-zinc-700 hover:text-zinc-950 cursor-pointer disabled:opacity-50"
            >
              + Rekod Baharu
            </button>
          )}
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2">
              <label htmlFor="pajsk-nama-program" className="k-label">Nama Program / Pertandingan *</label>
              <input
                id="pajsk-nama-program"
                name="namaProgram"
                type="text"
                required
                value={form.namaProgram}
                onChange={(e) => setField('namaProgram', e.target.value)}
                placeholder="cth: Kejohanan Catur MSSD Petaling Perdana"
                className="k-input"
              />
            </div>
            <div>
              <label htmlFor="pajsk-tarikh" className="k-label">Tarikh *</label>
              <input
                id="pajsk-tarikh"
                name="tarikh"
                type="date"
                required
                value={form.tarikh}
                onChange={(e) => setField('tarikh', e.target.value)}
                className="k-input"
              />
            </div>
            <div>
              <label htmlFor="pajsk-peringkat" className="k-label">Peringkat *</label>
              <select
                id="pajsk-peringkat"
                name="peringkat"
                value={form.peringkat}
                onChange={(e) => setField('peringkat', e.target.value)}
                className="k-input"
              >
                {form.peringkat && !PERINGKAT_PAJSK_LIST.includes(form.peringkat) && (
                  <option value={form.peringkat}>{form.peringkat}</option>
                )}
                {PERINGKAT_PAJSK_LIST.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pajsk-pencapaian" className="k-label">Pencapaian *</label>
              <input
                id="pajsk-pencapaian"
                name="pencapaian"
                type="text"
                required
                list="pencapaian-presets"
                value={form.pencapaian}
                onChange={(e) => setField('pencapaian', e.target.value)}
                className="k-input"
              />
              <datalist id="pencapaian-presets">
                {[
                  'Penyertaan',
                  'Johan / Tempat Pertama',
                  'Naib Johan / Tempat Kedua',
                  'Tempat Ketiga',
                  'Tempat Keempat',
                  'Tempat Kelima',
                  'Anugerah Emas',
                  'Anugerah Perak',
                  'Anugerah Gangsa',
                ].map((x) => (
                  <option key={x} value={x} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="pajsk-unit" className="k-label">Unit Kokurikulum</label>
              <select
                id="pajsk-unit"
                name="unit"
                value={form.unit}
                onChange={(e) => setField('unit', e.target.value)}
                className="k-input"
              >
                <option value="Umum / Sekolah">Umum / Sekolah</option>
                {UNITS.map((u) => (
                  <option key={u.id} value={u.nama}>
                    {u.nama}
                  </option>
                ))}
                <option value="Lain-Lain">Lain-Lain</option>
              </select>
            </div>
            <div>
              <label htmlFor="pajsk-anjuran" className="k-label">Anjuran</label>
              <input
                id="pajsk-anjuran"
                name="anjuran"
                type="text"
                value={form.anjuran}
                onChange={(e) => setField('anjuran', e.target.value)}
                placeholder="cth: PPD Petaling Perdana / KPM"
                className="k-input"
              />
            </div>
            <div>
              <label htmlFor="pajsk-guru-pengiring" className="k-label">
                Guru Pengiring / Jurulatih Terlibat *
              </label>
              <input
                id="pajsk-guru-pengiring"
                name="guruPengiring"
                type="text"
                required
                value={form.guruPengiring}
                onChange={(e) => setField('guruPengiring', e.target.value)}
                placeholder="Senaraikan semua guru pengiring & jurulatih (cth: Cikgu Azmi, Cikgu Faiz)"
                className="k-input"
              />
            </div>
            <div>
              <label htmlFor="pajsk-catatan" className="k-label">Catatan</label>
              <input
                id="pajsk-catatan"
                name="catatan"
                type="text"
                value={form.catatan}
                onChange={(e) => setField('catatan', e.target.value)}
                className="k-input"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-zinc-50 border border-zinc-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-800 tabular-nums">
                Murid Terlibat ({form.senaraiMurid.length} orang dipilih) *
              </span>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="k-btn-secondary text-xs py-1.5 px-2.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Pilih Murid</span>
              </button>
            </div>
            {form.senaraiMurid.length > 0 && (
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                {form.senaraiMurid.map((m, idx) => (
                  <span
                    key={`${m.idMurid}_${idx}`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-zinc-200 text-[11.5px]"
                  >
                    <strong className="font-medium">{m.nama}</strong>{' '}
                    <span className="text-zinc-400">({m.kelas})</span>
                    <button
                      type="button"
                      aria-label={`Buang ${m.nama}`}
                      onClick={() =>
                        setField('senaraiMurid', form.senaraiMurid.filter((_, i) => i !== idx))
                      }
                      className="text-zinc-400 hover:text-red-600 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <SaveFeedbackBanner
              status={saveFeedback.status}
              savingTitle="Sedang menyimpan data penyertaan & pencapaian..."
              savingDesc="Menghantar rekod PAJSK dan menunggu pengesahan simpanan. Sila tunggu sebentar."
              successTitle="Data Penyertaan & Pencapaian berjaya disimpan"
              successDetail={saveFeedback.detail}
              errorMessage={saveFeedback.message}
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <SaveActionHint
                saving={saving}
                isDirty={isDirty}
                status={saveFeedback.status}
                submitLabel={submitLabel}
                idleText={`Tekan ${submitLabel} untuk merekodkan penyertaan PAJSK.`}
              />

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {form.id && (
                  <button
                    type="button"
                    disabled={Boolean(exportingKey)}
                    onClick={() =>
                      runPajskExport(
                        'form_pdf',
                        () =>
                          exportPenyertaanSinglePdf(
                            {
                              Tarikh: form.tarikh,
                              Nama_Program: form.namaProgram,
                              Peringkat: form.peringkat,
                              Unit: form.unit,
                              Anjuran: form.anjuran,
                              Pencapaian: form.pencapaian,
                              Guru_Pengiring: form.guruPengiring,
                              Catatan: form.catatan,
                              senaraiMurid: form.senaraiMurid,
                            },
                            tetapan
                          ),
                        'Gagal menjana PDF penyertaan.'
                      )
                    }
                    className="k-btn-secondary w-full sm:w-auto"
                  >
                    {exportingKey === 'form_pdf' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    <span>{exportingKey === 'form_pdf' ? 'Menjana...' : 'PDF Program'}</span>
                  </button>
                )}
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

      <section className="k-card overflow-hidden">
        <div className="px-5 py-3 border-b border-zinc-200/80 bg-zinc-50/50 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-sm text-zinc-900">
            Rekod Penyertaan &amp; Pencapaian ({records.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={records.length === 0 || Boolean(exportingKey)}
              onClick={() =>
                runPajskExport(
                  'all_pdf',
                  () => exportPenyertaanPdf(records, tetapan),
                  'Gagal menjana PDF keseluruhan.'
                )
              }
              className="k-btn-secondary text-xs py-1.5"
            >
              {exportingKey === 'all_pdf' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#a91d26]" />
              ) : (
                <Download className="w-3.5 h-3.5 text-[#a91d26]" />
              )}
              <span>{exportingKey === 'all_pdf' ? 'Menjana PDF...' : 'Export PDF Keseluruhan'}</span>
            </button>
            <button
              type="button"
              disabled={records.length === 0 || Boolean(exportingKey)}
              onClick={() =>
                runPajskExport(
                  'all_excel',
                  () => exportPenyertaanExcel('Data_Penyertaan_Keseluruhan_SKSJ', records),
                  'Gagal menjana Excel keseluruhan.'
                )
              }
              className="k-btn-secondary text-xs py-1.5"
            >
              {exportingKey === 'all_excel' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
              ) : (
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              )}
              <span>{exportingKey === 'all_excel' ? 'Menjana Excel...' : 'Export Excel Keseluruhan'}</span>
            </button>
          </div>
        </div>

        {records.length === 0 ? (
          <div className="p-6 text-xs text-zinc-500">Belum ada rekod penyertaan &amp; pencapaian direkodkan.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-[13px]">
              <thead className="bg-zinc-50/80 text-zinc-500 text-[11px] uppercase tracking-wider border-b border-zinc-200/70">
                <tr>
                  <th className="py-2.5 px-3 text-left font-semibold">Tarikh</th>
                  <th className="py-2.5 px-2.5 text-left font-semibold">Program</th>
                  <th className="py-2.5 px-2.5 text-left font-semibold">Peringkat</th>
                  <th className="py-2.5 px-2.5 text-left font-semibold">Pencapaian</th>
                  <th className="py-2.5 px-2 text-center font-semibold">Murid</th>
                  <th className="py-2.5 px-3 text-right font-semibold sticky right-0 bg-zinc-50 shadow-[-2px_0_4px_-2px_rgba(15,23,42,0.08)]">
                    Tindakan
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {records.map((r) => (
                  <tr key={r.ID} className="hover:bg-zinc-50/70">
                    <td className="py-2.5 px-3 text-zinc-500 whitespace-nowrap tabular-nums">
                      {formatTarikhDMY(r.Tarikh)}
                    </td>
                    <td className="py-2.5 px-2.5 max-w-[260px]">
                      <div className="font-medium text-zinc-900">{r.Nama_Program}</div>
                      <div className="text-[11px] text-zinc-400">
                        {r.Unit}
                        {r.Guru_Pengiring ? ` · Pengiring: ${r.Guru_Pengiring}` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded bg-zinc-100 border border-zinc-200 text-zinc-700 text-[11px] font-semibold">
                        {r.Peringkat}
                      </span>
                    </td>
                    <td className="py-2.5 px-2.5 font-medium text-zinc-800">{r.Pencapaian}</td>
                    <td className="py-2.5 px-2 text-center font-semibold tabular-nums">{r.Bil_Murid}</td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap sticky right-0 bg-white shadow-[-2px_0_4px_-2px_rgba(15,23,42,0.08)]">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={Boolean(exportingKey)}
                          onClick={() =>
                            runPajskExport(
                              `row_${r.ID}`,
                              () => exportPenyertaanSinglePdf(r, tetapan),
                              'Gagal menjana PDF penyertaan.'
                            )
                          }
                          className="k-btn-primary text-xs py-1.5 px-2.5"
                        >
                          {exportingKey === `row_${r.ID}` ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Download className="w-3.5 h-3.5" />
                          )}
                          <span>{exportingKey === `row_${r.ID}` ? '...' : 'PDF'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={saving || Boolean(deletingId)}
                          onClick={() => loadForEdit(r)}
                          className="k-btn-secondary text-xs py-1.5 px-2.5"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={saving || Boolean(deletingId)}
                          onClick={() => handleDelete(r)}
                          className="k-btn-danger py-1.5 px-2.5"
                        >
                          {deletingId === r.ID ? '...' : 'Padam'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {pickerOpen && (
        <StudentPickerModal
          open={true}
          onClose={() => setPickerOpen(false)}
          students={db.murid || []}
          initialSelected={form.senaraiMurid}
          title="Pilih Murid Terlibat (Penyertaan / Pencapaian)"
          defaultUnit={form.unit !== 'Umum / Sekolah' && form.unit !== 'Lain-Lain' ? form.unit : ''}
          onConfirm={(picked) => setField('senaraiMurid', picked)}
        />
      )}
    </div>
  );
}
