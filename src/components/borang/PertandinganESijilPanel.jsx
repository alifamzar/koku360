import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Award, Download, Eye, Loader2, Plus, X } from 'lucide-react';
import {
  KEDUDUKAN_PERTANDINGAN,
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
import { exportESijilBatch, exportPertandinganPdf } from '../../utils/pdfEngine';
import { safeParseArray } from './borangHelpers';

export default function PertandinganESijilPanel({
  db,
  tetapan,
  defaultUnit,
  onSaveAction,
  showToast,
  onDirtyChange,
}) {
  const confirm = useConfirm();
  const createEmptyGroups = () =>
    KEDUDUKAN_PERTANDINGAN.map((rank) => ({
      kedudukan: rank,
      labelKumpulan: '',
      murid: [],
    }));

  const [editId, setEditId] = useState('');
  const [namaPertandingan, setNamaPertandingan] = useState('');
  const [tarikh, setTarikh] = useState(() => getTodayLocalIso());
  const [anjuran, setAnjuran] = useState('Unit Kokurikulum SK Subang Jaya');
  const [unit, setUnit] = useState(defaultUnit);
  const [ringkasan, setRingkasan] = useState('');
  const [siriAwalan, setSiriAwalan] = useState(`SKSJ/KOKU/${tetapan.sesi || '2027'}`);
  const [disediakanOleh, setDisediakanOleh] = useState('');
  const [groups, setGroups] = useState(createEmptyGroups);
  const [pickerRankIdx, setPickerRankIdx] = useState(null);
  const [pasteRankIdx, setPasteRankIdx] = useState(null);
  const [pasteText, setPasteText] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState('');
  const [exportingKey, setExportingKey] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState({ status: 'idle' });
  const [generatingCert, setGeneratingCert] = useState(false);
  const exportLockRef = useRef(false);
  const deletingRef = useRef(false);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    if (pasteRankIdx === null) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setPasteRankIdx(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pasteRankIdx]);

  const markDirty = () => {
    setIsDirty(true);
    setSaveFeedback((prev) => (prev.status === 'idle' ? prev : { status: 'idle' }));
  };

  const totalPemenang = useMemo(
    () => groups.reduce((acc, g) => acc + g.murid.length, 0),
    [groups]
  );

  const updateGroup = (idx, patch) => {
    setGroups((prev) => prev.map((g, i) => (i === idx ? { ...g, ...patch } : g)));
    markDirty();
  };

  const resetForm = (clearFeedback = true) => {
    setEditId('');
    setNamaPertandingan('');
    setTarikh(getTodayLocalIso());
    setAnjuran('Unit Kokurikulum SK Subang Jaya');
    setRingkasan('');
    setSiriAwalan(`SKSJ/KOKU/${tetapan.sesi || '2027'}`);
    setGroups(createEmptyGroups());
    setIsDirty(false);
    if (clearFeedback) setSaveFeedback({ status: 'idle' });
  };

  const handleStartNewPertandingan = async () => {
    if (isDirty) {
      const ok = await confirm({
        title: 'Perubahan Belum Disimpan',
        message:
          'Anda mempunyai rekod pertandingan yang belum disimpan. Kosongkan borang untuk pertandingan baharu?',
        confirmLabel: 'Kosongkan Borang',
        cancelLabel: 'Kembali',
        variant: 'warning',
      });
      if (!ok) return;
    }
    resetForm(true);
  };

  const applyPastedNames = () => {
    if (pasteRankIdx === null) return;
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const officialByName = new Map();
    (db.murid || []).forEach((s) => {
      const key = String(s.Nama || '').trim().toUpperCase();
      if (key && !officialByName.has(key)) officialByName.set(key, s);
    });

    const cur = groups[pasteRankIdx].murid;
    const existingNames = new Set(cur.map((m) => String(m.nama || '').trim().toUpperCase()).filter(Boolean));
    const existingIds = new Set(cur.map((m) => String(m.idMurid || '').trim()).filter(Boolean));

    const added = [];
    let skippedDup = 0;

    lines.forEach((line, i) => {
      const cols = line.includes('\t') ? line.split('\t') : line.split(',');
      const nama = (cols[0] || '').trim().toUpperCase();
      if (!nama) return;
      const official = officialByName.get(nama);
      const idMurid = official?.ID_Murid || `CUSTOM_${Date.now()}_${i}`;

      if (existingNames.has(nama) || (official?.ID_Murid && existingIds.has(official.ID_Murid))) {
        skippedDup++;
        return;
      }

      existingNames.add(nama);
      existingIds.add(idMurid);
      added.push({
        idMurid,
        nama,
        kelas: (cols[1] || official?.Kelas || '').trim(),
        unit: (cols[2] || (unit !== 'Semua Unit Kokurikulum' ? unit : '')).trim(),
      });
    });

    if (added.length === 0) {
      showToast(
        skippedDup > 0
          ? `Semua ${skippedDup} nama yang ditampal sudah wujud dalam ${groups[pasteRankIdx].kedudukan}.`
          : 'Tiada nama murid yang sah ditemui dalam teks yang ditampal.',
        skippedDup > 0 ? 'info' : 'error'
      );
      setPasteText('');
      setPasteRankIdx(null);
      return;
    }

    updateGroup(pasteRankIdx, { murid: [...cur, ...added] });
    setPasteText('');
    setPasteRankIdx(null);
    showToast(
      skippedDup > 0
        ? `${added.length} nama murid ditambah (${skippedDup} nama berganda diabaikan).`
        : `${added.length} nama murid ditambah ke ${groups[pasteRankIdx].kedudukan}.`,
      'success'
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (!namaPertandingan.trim()) {
      const msg = 'Sila masukkan Nama Pertandingan.';
      setSaveFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }
    if (!disediakanOleh.trim()) {
      const msg = 'Sila masukkan nama Guru Penyelaras (Disediakan Oleh).';
      setSaveFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }
    const activeGroups = groups.filter((g) => g.murid.length > 0);
    if (activeGroups.length === 0) {
      const msg = 'Sila pilih sekurang-kurangnya seorang pemenang (Tempat 1 hingga 5).';
      setSaveFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }

    const startedAt = Date.now();
    setSaving(true);
    setSaveFeedback({ status: 'saving' });

    try {
      const meta = getUnitMeta(unit);
      const savedName = namaPertandingan.trim();
      const savedWinners = totalPemenang;
      const res = await onSaveAction('savePertandingan', {
        data: {
          id: editId || undefined,
          namaPertandingan: savedName,
          tarikh,
          anjuran,
          kategoriUnit: meta?.kategori || 'Kokurikulum',
          unit,
          ringkasan,
          pemenang: activeGroups,
          siriAwalan,
          disediakanOleh,
        },
      });

      if (!res || res.ok !== true) {
        throw new Error(res?.error || 'Pengesahan simpan tidak diterima daripada pelayan.');
      }

      await ensureMinProgressDuration(startedAt);
      const savedAt = formatSaveTime(res.timestamp);

      resetForm(false);
      setSaveFeedback({
        status: 'success',
        detail: `${savedName} · ${savedWinners} penerima sijil${savedAt ? ` · Disahkan pada ${savedAt}` : ''}`,
      });
      showToast(`Pertandingan & ${savedWinners} pemenang berjaya disimpan.`, 'success');
    } catch (err) {
      const errMsg = err?.message || 'Gagal menyimpan pertandingan. Sila cuba semula.';
      setSaveFeedback({ status: 'error', message: errMsg });
      showToast(errMsg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const runBatchCerts = async (rec, onlyFirst = false) => {
    if (exportLockRef.current || generatingCert || exportingKey) return;
    exportLockRef.current = true;
    setGeneratingCert(true);
    try {
      const pemenang = safeParseArray(
        typeof rec.Pemenang_JSON === 'string' ? rec.Pemenang_JSON : rec.pemenang
      ).filter(Boolean);

      const flatRecipients = [];
      pemenang.forEach((grp) => {
        const list = Array.isArray(grp.murid) ? grp.murid : [];
        const isGroup = list.length > 1;
        const achText = grp.labelKumpulan
          ? `${grp.kedudukan} · ${grp.labelKumpulan}`
          : `${grp.kedudukan} · ${isGroup ? 'Kategori Kumpulan' : 'Kategori Individu'}`;
        list.forEach((m) => {
          if (!m) return;
          flatRecipients.push({
            tajukSijil: 'SIJIL PENCAPAIAN',
            nama: m.nama,
            kelas: m.kelas,
            unit: m.unit || rec.Unit || '',
            pencapaian: achText,
          });
        });
      });

      if (flatRecipients.length === 0) {
        showToast('Tiada pemenang untuk dijana sijil.', 'error');
        return;
      }

      const targetList = onlyFirst ? flatRecipients.slice(0, 1) : flatRecipients;

      await exportESijilBatch(
        targetList,
        {
          program: rec.Nama_Pertandingan,
          subProgram: `ANJURAN ${rec.Anjuran || 'UNIT KOKURIKULUM SK SUBANG JAYA'} · TAHUN ${tetapan.sesi || '2027'}`,
          tarikh: rec.Tarikh,
          siriAwalan: rec.Siri_Awalan || `SKSJ/KOKU/${tetapan.sesi || '2027'}`,
        },
        tetapan
      );
      showToast(
        onlyFirst
          ? '1 helai sampel E-Sijil berjaya dijana untuk semakan.'
          : `${targetList.length} helai E-Sijil berjaya dijana dalam 1 fail PDF gabungan.`,
        'success'
      );
    } catch (err) {
      showToast(err.message || 'Gagal menjana E-Sijil.', 'error');
    } finally {
      exportLockRef.current = false;
      setGeneratingCert(false);
    }
  };

  const handleExportPertandinganPdf = async (rec) => {
    if (exportLockRef.current || generatingCert || exportingKey) return;
    exportLockRef.current = true;
    setExportingKey(`lap_${rec.ID}`);
    try {
      await exportPertandinganPdf(rec, tetapan);
    } catch (err) {
      showToast(err?.message || 'Gagal menjana PDF laporan pertandingan.', 'error');
    } finally {
      exportLockRef.current = false;
      setExportingKey('');
    }
  };

  const loadForEdit = async (rec) => {
    if (isDirty) {
      const ok = await confirm({
        title: 'Perubahan Belum Disimpan',
        message:
          'Anda mempunyai rekod pertandingan yang belum disimpan. Muatkan rekod lain tanpa menyimpan?',
        confirmLabel: 'Teruskan',
        cancelLabel: 'Kembali',
        variant: 'warning',
      });
      if (!ok) return;
    }
    const parsed = safeParseArray(rec.Pemenang_JSON).filter(Boolean);
    const mapped = KEDUDUKAN_PERTANDINGAN.map((rank) => {
      const found = parsed.find((p) => p && p.kedudukan === rank);
      if (!found) return { kedudukan: rank, labelKumpulan: '', murid: [] };
      return {
        kedudukan: rank,
        labelKumpulan: found.labelKumpulan || '',
        murid: Array.isArray(found.murid) ? found.murid : [],
      };
    });
    setEditId(rec.ID);
    setNamaPertandingan(rec.Nama_Pertandingan || '');
    setTarikh(rec.Tarikh || '');
    setAnjuran(rec.Anjuran || 'Unit Kokurikulum SK Subang Jaya');
    setUnit(rec.Unit || defaultUnit);
    setRingkasan(rec.Ringkasan || '');
    setSiriAwalan(rec.Siri_Awalan || `SKSJ/KOKU/${tetapan.sesi || '2027'}`);
    setDisediakanOleh(rec.Disediakan_Oleh || '');
    setGroups(mapped);
    setIsDirty(false);
    setSaveFeedback({ status: 'idle' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (rec) => {
    if (deletingRef.current || deletingId) return;
    const ok = await confirm({
      title: 'Padam Rekod Pertandingan?',
      message: `Padam rekod pertandingan "${rec.Nama_Pertandingan}"?`,
      confirmLabel: 'Padam',
      variant: 'danger',
    });
    if (!ok) return;
    deletingRef.current = true;
    setDeletingId(rec.ID);
    try {
      await onSaveAction('deletePertandingan', { id: rec.ID });
      if (editId === rec.ID) resetForm(true);
      showToast('Rekod pertandingan dipadam.', 'success');
    } catch (err) {
      showToast(err?.message || 'Gagal memadam rekod pertandingan.', 'error');
    } finally {
      deletingRef.current = false;
      setDeletingId('');
    }
  };

  const records = db.pertandingan || [];

  return (
    <div className="space-y-5">
      <form onSubmit={handleSave} className="k-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200/80 bg-zinc-50/50 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold text-sm text-zinc-950">
              {editId
                ? 'Edit Pertandingan Peringkat Sekolah'
                : 'Laporan Pertandingan Sekolah & Penjana E-Sijil (Tempat 1–5)'}
            </h2>
          </div>
          {editId && (
            <button
              type="button"
              disabled={saving}
              onClick={handleStartNewPertandingan}
              className="text-xs font-semibold text-zinc-700 hover:text-zinc-950 cursor-pointer disabled:opacity-50"
            >
              + Pertandingan Baharu
            </button>
          )}
        </div>

        <div className="p-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2">
              <label htmlFor="tanding-nama" className="k-label">Nama Pertandingan Peringkat Sekolah *</label>
              <input
                id="tanding-nama"
                name="namaPertandingan"
                type="text"
                required
                value={namaPertandingan}
                onChange={(e) => {
                  setNamaPertandingan(e.target.value);
                  markDirty();
                }}
                placeholder="cth: Pertandingan Kawad Kaki Unit Beruniform Peringkat Sekolah"
                className="k-input"
              />
            </div>
            <div>
              <label htmlFor="tanding-tarikh" className="k-label">Tarikh Pertandingan *</label>
              <input
                id="tanding-tarikh"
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
            <div>
              <label htmlFor="tanding-unit" className="k-label">Unit / Kategori</label>
              <select
                id="tanding-unit"
                name="unit"
                value={unit}
                onChange={(e) => {
                  setUnit(e.target.value);
                  markDirty();
                }}
                className="k-input"
              >
                <option value="Semua Unit Kokurikulum">Semua Unit Kokurikulum</option>
                {UNITS.map((u) => (
                  <option key={u.id} value={u.nama}>
                    {u.nama}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="tanding-anjuran" className="k-label">Anjuran</label>
              <input
                id="tanding-anjuran"
                name="anjuran"
                type="text"
                value={anjuran}
                onChange={(e) => {
                  setAnjuran(e.target.value);
                  markDirty();
                }}
                className="k-input"
              />
            </div>
            <div>
              <label htmlFor="tanding-disediakan" className="k-label">Disediakan Oleh *</label>
              <input
                id="tanding-disediakan"
                name="disediakanOleh"
                type="text"
                required
                value={disediakanOleh}
                onChange={(e) => {
                  setDisediakanOleh(e.target.value);
                  markDirty();
                }}
                placeholder="Nama Guru Penyelaras"
                className="k-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="tanding-ringkasan" className="k-label">Ringkasan Pertandingan</label>
              <textarea
                id="tanding-ringkasan"
                name="ringkasan"
                rows={2}
                value={ringkasan}
                onChange={(e) => {
                  setRingkasan(e.target.value);
                  markDirty();
                }}
                placeholder="Ringkasan pelaksanaan dan penyertaan..."
                className="k-input"
              />
            </div>
            <div>
              <label htmlFor="tanding-siri" className="k-label">Awalan No. Siri E-Sijil</label>
              <input
                id="tanding-siri"
                name="siriAwalan"
                type="text"
                value={siriAwalan}
                onChange={(e) => {
                  setSiriAwalan(e.target.value);
                  markDirty();
                }}
                className="k-input font-mono text-xs"
              />
            </div>
          </div>

          {/* Placements 1-5 */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Senarai Pemenang (Tempat 1 hingga 5)
              </span>
              <span className="text-xs font-semibold text-zinc-700 tabular-nums">
                Jumlah penerima: <strong className="text-zinc-950">{totalPemenang}</strong> murid
              </span>
            </div>

            <div className="divide-y divide-zinc-200 border border-zinc-200 rounded-lg overflow-hidden">
              {groups.map((grp, idx) => (
                <div key={grp.kedudukan} className="p-3.5 bg-white space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-zinc-900 bg-zinc-100 border border-zinc-200 px-2.5 py-1 rounded-md w-32 text-center">
                        {grp.kedudukan}
                      </span>
                      <input
                        id={`tanding-group-label-${idx}`}
                        name={`groupLabel_${idx}`}
                        type="text"
                        aria-label={`Label kumpulan ${grp.kedudukan}`}
                        value={grp.labelKumpulan}
                        onChange={(e) => updateGroup(idx, { labelKumpulan: e.target.value })}
                        placeholder="Label kumpulan (opsyenal, cth: Pasukan BSMM)"
                        className="k-input py-1.5 text-xs w-64 max-w-full"
                      />
                      <span className="text-xs text-zinc-500 tabular-nums">
                        {grp.murid.length} murid
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPickerRankIdx(idx)}
                        className="k-btn-secondary text-xs py-1.5 px-2.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Pilih dari Senarai</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPasteRankIdx(idx);
                          setPasteText('');
                        }}
                        className="k-btn-secondary text-xs py-1.5 px-2.5"
                      >
                        Tampal Nama
                      </button>
                    </div>
                  </div>

                  {grp.murid.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pt-1">
                      {grp.murid.map((m, mIdx) => (
                        <span
                          key={`${m.idMurid}_${mIdx}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-100 border border-zinc-200 text-[11.5px] text-zinc-800"
                        >
                          <span className="font-medium">{m.nama}</span>
                          {m.kelas && <span className="text-zinc-400">({m.kelas})</span>}
                          <button
                            type="button"
                            aria-label={`Buang ${m.nama}`}
                            onClick={() =>
                              updateGroup(idx, {
                                murid: grp.murid.filter((_, i) => i !== mIdx),
                              })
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
              ))}
            </div>
          </div>

          {/* Save Action & Server Confirmation Bar */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <SaveFeedbackBanner
              status={saveFeedback.status}
              savingTitle="Sedang menyimpan rekod pertandingan..."
              savingDesc="Menghantar senarai pemenang dan menunggu pengesahan simpanan. Sila tunggu sebentar."
              successTitle="Rekod pertandingan berjaya disimpan"
              successDetail={saveFeedback.detail}
              errorMessage={saveFeedback.message}
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <SaveActionHint
                saving={saving}
                isDirty={isDirty}
                status={saveFeedback.status}
                submitLabel={editId ? 'Kemaskini Pertandingan' : 'Simpan Pertandingan'}
                idleText={`Tekan ${editId ? 'Kemaskini Pertandingan' : 'Simpan Pertandingan'} untuk menyimpan rekod & menjana E-Sijil.`}
              />

              <SaveSubmitButton
                saving={saving}
                isError={saveFeedback.status === 'error'}
                label={editId ? 'Kemaskini Pertandingan' : 'Simpan Pertandingan'}
              />
            </div>
          </div>
        </div>
      </form>

      {/* Saved Competitions & Instant Batch E-Certs */}
      <section className="k-card overflow-hidden">
        <div className="px-5 py-3 border-b border-zinc-200/80 bg-zinc-50/50 text-sm font-semibold text-zinc-900">
          Rekod Pertandingan Peringkat Sekolah ({records.length}) — Jana E-Sijil
        </div>
        {records.length === 0 ? (
          <div className="p-6 text-xs text-zinc-500">Belum ada rekod pertandingan.</div>
        ) : (
          <div className="divide-y divide-zinc-100">
            {records.map((rec) => (
              <div
                key={rec.ID}
                className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-zinc-50/60"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-zinc-950">{rec.Nama_Pertandingan}</span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-zinc-100 border border-zinc-200 text-zinc-700 tabular-nums">
                      {rec.Jumlah_Pemenang || 0} penerima
                    </span>
                  </div>
                  <div className="text-xs text-zinc-500">
                    {formatTarikhDMY(rec.Tarikh)} · {rec.Unit || rec.Anjuran} · Penyelaras: {rec.Disediakan_Oleh || '-'}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={generatingCert || Boolean(exportingKey)}
                    onClick={() => runBatchCerts(rec, true)}
                    className="k-btn-secondary text-xs py-1.5 px-2.5"
                    title="Semak 1 helai sijil sampel dahulu"
                  >
                    <Eye className="w-3.5 h-3.5 text-zinc-500" />
                    <span>Sampel (1 PDF)</span>
                  </button>
                  <button
                    type="button"
                    disabled={generatingCert || Boolean(exportingKey) || Number(rec.Jumlah_Pemenang || 0) === 0}
                    onClick={() => runBatchCerts(rec, false)}
                    className="k-btn-primary text-xs py-1.5 px-3"
                  >
                    <Award className="w-3.5 h-3.5 text-[#f2c14e]" />
                    <span>
                      {generatingCert ? 'Menjana...' : `Semua (${rec.Jumlah_Pemenang || 0}) — 1 PDF`}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={generatingCert || Boolean(exportingKey)}
                    onClick={() => handleExportPertandinganPdf(rec)}
                    className="k-btn-secondary text-xs py-1.5 px-2.5"
                  >
                    {exportingKey === `lap_${rec.ID}` ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-500" />
                    ) : (
                      <Download className="w-3.5 h-3.5 text-zinc-500" />
                    )}
                    <span>{exportingKey === `lap_${rec.ID}` ? 'Menjana...' : 'Laporan PDF'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving || Boolean(deletingId)}
                    onClick={() => loadForEdit(rec)}
                    className="k-btn-secondary text-xs py-1.5 px-2.5"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={saving || Boolean(deletingId)}
                    onClick={() => handleDelete(rec)}
                    className="k-btn-danger py-1.5 px-2.5"
                  >
                    {deletingId === rec.ID ? 'Memadam...' : 'Padam'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {pickerRankIdx !== null && (
        <StudentPickerModal
          open={true}
          onClose={() => setPickerRankIdx(null)}
          students={db.murid || []}
          initialSelected={groups[pickerRankIdx].murid}
          title={`Pilih Pemenang — ${groups[pickerRankIdx].kedudukan}`}
          defaultUnit={unit !== 'Semua Unit Kokurikulum' ? unit : ''}
          onConfirm={(picked) => updateGroup(pickerRankIdx, { murid: picked })}
        />
      )}

      {pasteRankIdx !== null && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setPasteRankIdx(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between">
              <h3 className="font-semibold text-sm text-zinc-950">
                Tampal Senarai Pemenang — {groups[pasteRankIdx].kedudukan}
              </h3>
              <button
                type="button"
                aria-label="Tutup tetingkap tampal nama"
                onClick={() => setPasteRankIdx(null)}
                className="p-1 text-zinc-400 hover:text-zinc-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-2.5">
              <label htmlFor="tanding-paste-textarea" className="text-xs text-zinc-500 block">
                Satu murid setiap baris (format: <code className="bg-zinc-100 px-1 rounded">Nama, Kelas, Unit</code> atau salin terus daripada Excel/Sheets):
              </label>
              <textarea
                id="tanding-paste-textarea"
                name="pasteText"
                rows={7}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={'ALI BIN ABU, 6 Cemerlang, Pengakap\nSITI BINTI AHMAD, 5 Bestari, BSMM'}
                className="k-input font-mono text-xs"
              />
            </div>
            <div className="px-5 py-3 bg-zinc-50 border-t border-zinc-200 flex justify-end gap-2">
              <button type="button" onClick={() => setPasteRankIdx(null)} className="k-btn-secondary">
                Batal
              </button>
              <button type="button" onClick={applyPastedNames} className="k-btn-primary">
                Tambah Senarai
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
