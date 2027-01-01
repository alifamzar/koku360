import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import {
  FASA_SWOT,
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
import { exportSwotPdf } from '../../utils/pdfEngine';

export default function SwotPanel({
  db,
  tetapan,
  defaultUnit,
  onSaveAction,
  showToast,
  onDirtyChange,
}) {
  const confirm = useConfirm();
  const [unit, setUnit] = useState(defaultUnit);
  const [fasa, setFasa] = useState(FASA_SWOT[0]);
  const [tarikh, setTarikh] = useState(() => getTodayLocalIso());
  const [kekuatan, setKekuatan] = useState('');
  const [kelemahan, setKelemahan] = useState('');
  const [peluang, setPeluang] = useState('');
  const [ancaman, setAncaman] = useState('');
  const [penambahbaikan, setPenambahbaikan] = useState('');
  const [disediakanOleh, setDisediakanOleh] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState('');
  const [exportingKey, setExportingKey] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const isDirtyRef = useRef(false);
  const activeKeyRef = useRef(`${defaultUnit}__${FASA_SWOT[0]}`);
  const exportLockRef = useRef(false);
  const deletingRef = useRef(false);
  const [saveFeedback, setSaveFeedback] = useState({ status: 'idle' });

  const handleSelectSwotTarget = async (nextUnit, nextFasa, scrollTop = false) => {
    if (nextUnit === unit && nextFasa === fasa) {
      if (scrollTop) window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (isDirtyRef.current) {
      const ok = await confirm({
        title: 'Perubahan Belum Disimpan',
        message: 'Anda mempunyai suntingan Analisis SWOT yang belum disimpan. Tukar unit/fasa tanpa menyimpan?',
        confirmLabel: 'Tukar Tanpa Simpan',
        cancelLabel: 'Kembali',
        variant: 'warning',
      });
      if (!ok) return;
      isDirtyRef.current = false;
      setIsDirty(false);
    }
    setUnit(nextUnit);
    setFasa(nextFasa);
    if (scrollTop) window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExportSwotPdf = async (key, rec) => {
    if (exportLockRef.current || exportingKey) return;
    exportLockRef.current = true;
    setExportingKey(key);
    try {
      await exportSwotPdf(rec, tetapan);
    } catch (err) {
      showToast(err?.message || 'Gagal menjana PDF Analisis SWOT.', 'error');
    } finally {
      exportLockRef.current = false;
      setExportingKey('');
    }
  };

  useEffect(() => {
    isDirtyRef.current = isDirty;
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const existingSwot = useMemo(
    () => (db.swot || []).find((r) => r.Unit === unit && r.Fasa === fasa),
    [db.swot, unit, fasa]
  );

  useEffect(() => {
    const nextKey = `${unit}__${fasa}`;
    const keyChanged = activeKeyRef.current !== nextKey;
    if (!keyChanged && isDirtyRef.current) return;
    activeKeyRef.current = nextKey;

    if (existingSwot) {
      setTarikh(existingSwot.Tarikh || getTodayLocalIso());
      setKekuatan(existingSwot.Kekuatan || '');
      setKelemahan(existingSwot.Kelemahan || '');
      setPeluang(existingSwot.Peluang || '');
      setAncaman(existingSwot.Ancaman || '');
      setPenambahbaikan(existingSwot.Penambahbaikan || '');
      setDisediakanOleh(existingSwot.Disediakan_Oleh || '');
    } else {
      const sameUnitSwot = (db.swot || []).find((r) => r.Unit === unit && r.Disediakan_Oleh);
      setTarikh(getTodayLocalIso());
      setKekuatan('');
      setKelemahan('');
      setPeluang('');
      setAncaman('');
      setPenambahbaikan('');
      setDisediakanOleh(sameUnitSwot?.Disediakan_Oleh || '');
    }
  }, [unit, fasa, existingSwot, db.swot]);

  useEffect(() => {
    isDirtyRef.current = false;
    setIsDirty(false);
    setSaveFeedback({ status: 'idle' });
  }, [unit, fasa]);

  const markDirty = () => {
    isDirtyRef.current = true;
    setIsDirty(true);
    setSaveFeedback((prev) => (prev.status === 'idle' ? prev : { status: 'idle' }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (
      !kekuatan.trim() ||
      !kelemahan.trim() ||
      !peluang.trim() ||
      !ancaman.trim() ||
      !penambahbaikan.trim() ||
      !disediakanOleh.trim()
    ) {
      const msg =
        'Sila lengkapkan semua medan Analisis SWOT, Cadangan Penambahbaikan dan Disediakan Oleh.';
      setSaveFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }

    const startedAt = Date.now();
    setSaving(true);
    setSaveFeedback({ status: 'saving' });

    try {
      const meta = getUnitMeta(unit);
      const res = await onSaveAction('saveSwot', {
        data: {
          id: existingSwot?.ID,
          unit,
          kategori: meta?.kategori || '',
          fasa,
          tarikh,
          kekuatan,
          kelemahan,
          peluang,
          ancaman,
          penambahbaikan,
          disediakanOleh,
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
        detail: `${unit} · ${fasa}${savedAt ? ` · Disahkan pada ${savedAt}` : ''}`,
      });
      showToast(`Analisis SWOT ${unit} (${fasa}) berjaya disimpan.`, 'success');
    } catch (err) {
      const errMsg = err?.message || 'Gagal menyimpan Analisis SWOT. Sila cuba semula.';
      setSaveFeedback({ status: 'error', message: errMsg });
      showToast(errMsg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rec) => {
    if (deletingRef.current || deletingId) return;
    const ok = await confirm({
      title: 'Padam Analisis SWOT?',
      message: `Padam Analisis SWOT ${rec.Unit} (${rec.Fasa})?`,
      confirmLabel: 'Padam',
      variant: 'danger',
    });
    if (!ok) return;
    deletingRef.current = true;
    setDeletingId(rec.ID);
    try {
      await onSaveAction('deleteSwot', { id: rec.ID });
      if (rec.Unit === unit && rec.Fasa === fasa) {
        isDirtyRef.current = false;
        setIsDirty(false);
        setSaveFeedback({ status: 'idle' });
      }
      showToast('Rekod SWOT dipadam.', 'success');
    } catch (err) {
      showToast(err?.message || 'Gagal memadam rekod SWOT.', 'error');
    } finally {
      deletingRef.current = false;
      setDeletingId('');
    }
  };

  const records = db.swot || [];
  const submitLabel = existingSwot ? 'Kemaskini SWOT' : 'Simpan Analisis SWOT';

  return (
    <div className="space-y-5">
      <form onSubmit={handleSave} className="k-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200/80 bg-zinc-50/50 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold text-sm text-zinc-950">Borang Analisis SWOT Unit Kokurikulum</h2>
            <p className="text-xs text-zinc-500">
              Wajib selepas setiap 4 perjumpaan (Fasa 1: P1–4, Fasa 2: P5–8, Fasa 3: P9–12).
            </p>
          </div>
          {existingSwot && (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
              Mod Edit Rekod Sedia Ada
            </span>
          )}
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label htmlFor="swot-unit" className="k-label">Unit Kokurikulum *</label>
              <select
                id="swot-unit"
                name="unit"
                value={unit}
                disabled={saving}
                onChange={(e) => handleSelectSwotTarget(e.target.value, fasa)}
                className="k-input"
              >
                {UNITS.map((u) => (
                  <option key={u.id} value={u.nama}>
                    {u.nama}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="swot-fasa" className="k-label">Fasa Perjumpaan *</label>
              <select
                id="swot-fasa"
                name="fasa"
                value={fasa}
                disabled={saving}
                onChange={(e) => handleSelectSwotTarget(unit, e.target.value)}
                className="k-input"
              >
                {FASA_SWOT.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="swot-tarikh" className="k-label">Tarikh *</label>
              <input
                id="swot-tarikh"
                name="tarikh"
                type="date"
                required
                value={tarikh}
                onChange={(e) => {
                  setTarikh(e.target.value);
                  markDirty();
                }}
                className="k-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {[
              { id: 'swot-kekuatan', name: 'kekuatan', label: 'S · Kekuatan (Strengths) *', val: kekuatan, set: setKekuatan },
              { id: 'swot-kelemahan', name: 'kelemahan', label: 'W · Kelemahan (Weaknesses) *', val: kelemahan, set: setKelemahan },
              { id: 'swot-peluang', name: 'peluang', label: 'O · Peluang (Opportunities) *', val: peluang, set: setPeluang },
              { id: 'swot-ancaman', name: 'ancaman', label: 'T · Ancaman (Threats) *', val: ancaman, set: setAncaman },
            ].map((q) => (
              <div key={q.id} className="p-3.5 rounded-lg bg-zinc-50 border border-zinc-200 space-y-1.5">
                <label htmlFor={q.id} className="text-xs font-semibold text-zinc-800 block">
                  {q.label}
                </label>
                <textarea
                  id={q.id}
                  name={q.name}
                  required
                  rows={3}
                  value={q.val}
                  onChange={(e) => {
                    q.set(e.target.value);
                    markDirty();
                  }}
                  className="k-input bg-white"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2">
              <label htmlFor="swot-penambahbaikan" className="k-label">Cadangan Penambahbaikan *</label>
              <textarea
                id="swot-penambahbaikan"
                name="penambahbaikan"
                required
                rows={2}
                value={penambahbaikan}
                onChange={(e) => {
                  setPenambahbaikan(e.target.value);
                  markDirty();
                }}
                className="k-input"
              />
            </div>
            <div>
              <label htmlFor="swot-disediakan-oleh" className="k-label">Disediakan Oleh *</label>
              <input
                id="swot-disediakan-oleh"
                name="disediakanOleh"
                type="text"
                required
                value={disediakanOleh}
                onChange={(e) => {
                  setDisediakanOleh(e.target.value);
                  markDirty();
                }}
                placeholder="Nama Guru Penasihat"
                className="k-input"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <SaveFeedbackBanner
              status={saveFeedback.status}
              savingTitle="Sedang menyimpan Analisis SWOT..."
              savingDesc="Menghantar rekod SWOT dan menunggu pengesahan simpanan. Sila tunggu sebentar."
              successTitle="Analisis SWOT berjaya disimpan"
              successDetail={saveFeedback.detail}
              errorMessage={saveFeedback.message}
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <SaveActionHint
                saving={saving}
                isDirty={isDirty}
                status={saveFeedback.status}
                submitLabel={submitLabel}
                idleText={`Tekan ${submitLabel} untuk menyimpan analisis ${unit}.`}
              />

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {existingSwot && (
                  <button
                    type="button"
                    disabled={Boolean(exportingKey)}
                    onClick={() => handleExportSwotPdf('form_swot', existingSwot)}
                    className="k-btn-secondary w-full sm:w-auto"
                  >
                    {exportingKey === 'form_swot' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    <span>{exportingKey === 'form_swot' ? 'Menjana...' : 'PDF SWOT'}</span>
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
        <div className="px-5 py-3 border-b border-zinc-200/80 bg-zinc-50/50 text-sm font-semibold text-zinc-900">
          Rekod Analisis SWOT ({records.length})
        </div>
        {records.length === 0 ? (
          <div className="p-6 text-xs text-zinc-500">Belum ada rekod Analisis SWOT disimpan.</div>
        ) : (
          <div className="divide-y divide-zinc-100">
            {records.map((r) => (
              <div
                key={r.ID}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-zinc-50/60"
              >
                <div>
                  <div className="font-semibold text-sm text-zinc-950">
                    {r.Unit} · <span className="text-zinc-600 font-medium">{r.Fasa}</span>
                  </div>
                  <div className="text-xs text-zinc-500">
                    {formatTarikhDMY(r.Tarikh)} · Oleh: {r.Disediakan_Oleh || '-'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={Boolean(exportingKey)}
                    onClick={() => handleExportSwotPdf(`row_${r.ID}`, r)}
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
                    onClick={() => handleSelectSwotTarget(r.Unit, r.Fasa, true)}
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
                    {deletingId === r.ID ? 'Memadam...' : 'Padam'}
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
