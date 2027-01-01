import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Loader2, Network } from 'lucide-react';
import {
  CATEGORIES,
  UNITS,
  getUnitMeta,
  isAjkAppointed,
  isStudentInUnit,
} from '../../data/sksjData';
import CartaOrganisasiModal from '../CartaOrganisasiModal';
import { useConfirm } from '../ConfirmDialog';
import {
  SaveActionHint,
  SaveFeedbackBanner,
  SaveSubmitButton,
  ensureMinProgressDuration,
  formatSaveTime,
} from '../SaveProgressBanner';
import { exportAjkPdf, exportCartaOrganisasiPdf } from '../../utils/pdfEngine';
import { buildAjkRowsFromRecord, safeParseArray } from './borangHelpers';

const AJK_YEAR_GROUPS = [
  { tahun: '6', label: 'Jawatankuasa Tahun 6' },
  { tahun: '5', label: 'Jawatankuasa Tahun 5' },
  { tahun: '4', label: 'Jawatankuasa Tahun 4' },
];

export default function AjkMuridPanel({
  db,
  tetapan,
  defaultUnit,
  onSaveAction,
  showToast,
  onDirtyChange,
}) {
  const confirm = useConfirm();
  const [unit, setUnit] = useState(defaultUnit);
  const [disediakanOleh, setDisediakanOleh] = useState('');
  const [rows, setRows] = useState(() => buildAjkRowsFromRecord([]));
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const isDirtyRef = useRef(false);
  const activeUnitRef = useRef(defaultUnit);
  const [saveFeedback, setSaveFeedback] = useState({ status: 'idle' });
  const [orgChartRecord, setOrgChartRecord] = useState(null);
  const [deletingId, setDeletingId] = useState('');
  const [exportingKey, setExportingKey] = useState('');
  const exportLockRef = useRef(false);
  const deletingRef = useRef(false);
  const formRef = useRef(null);
  const activeSesi = String(tetapan.sesi || '2027');

  useEffect(() => {
    isDirtyRef.current = isDirty;
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const isKerjaya = unit === 'Kelab Kerjaya';

  const unitStudents = useMemo(() => {
    return (db.murid || [])
      .filter((m) => isStudentInUnit(m, unit))
      .sort((a, b) => String(a.Nama || '').localeCompare(String(b.Nama || '')));
  }, [db.murid, unit]);

  const existingRecord = useMemo(
    () =>
      (db.ajk || []).find(
        (a) => a.Unit === unit && String(a.Sesi || activeSesi) === activeSesi
      ),
    [db.ajk, unit, activeSesi]
  );

  useEffect(() => {
    const unitChanged = activeUnitRef.current !== unit;
    if (!unitChanged && isDirtyRef.current) return;
    activeUnitRef.current = unit;

    if (existingRecord) {
      const parsed = safeParseArray(existingRecord.Senarai_AJK_JSON).filter(Boolean);
      setRows(buildAjkRowsFromRecord(parsed));
      setDisediakanOleh(existingRecord.Disediakan_Oleh || '');
    } else {
      setRows(buildAjkRowsFromRecord([]));
      setDisediakanOleh('');
    }
  }, [unit, existingRecord]);

  useEffect(() => {
    setSaveFeedback({ status: 'idle' });
    isDirtyRef.current = false;
    setIsDirty(false);
  }, [unit]);

  const handleSelectAjkUnit = async (nextUnit, scrollToForm = false) => {
    if (nextUnit === unit) {
      if (scrollToForm) formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (isDirtyRef.current) {
      const ok = await confirm({
        title: 'Perubahan Belum Disimpan',
        message: 'Anda mempunyai pilihan AJK Murid yang belum disimpan. Tukar unit tanpa menyimpan?',
        confirmLabel: 'Tukar Tanpa Simpan',
        cancelLabel: 'Kembali',
        variant: 'warning',
      });
      if (!ok) return;
      isDirtyRef.current = false;
      setIsDirty(false);
    }
    setUnit(nextUnit);
    if (scrollToForm) formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleExportAjkPdf = async (rec) => {
    if (exportLockRef.current || exportingKey) return;
    exportLockRef.current = true;
    setExportingKey(`ajk_${rec.ID}`);
    try {
      await exportAjkPdf(rec, tetapan);
    } catch (err) {
      showToast(err?.message || 'Gagal menjana PDF Senarai AJK.', 'error');
    } finally {
      exportLockRef.current = false;
      setExportingKey('');
    }
  };

  const duplicateStudentIds = useMemo(() => {
    const counts = new Map();
    rows.forEach((r) => {
      if (r.idMurid && r.idMurid !== '-') {
        counts.set(r.idMurid, (counts.get(r.idMurid) || 0) + 1);
      }
    });
    const dups = new Set();
    counts.forEach((cnt, id) => {
      if (cnt > 1) dups.add(id);
    });
    return dups;
  }, [rows]);

  const markDirty = () => {
    isDirtyRef.current = true;
    setIsDirty(true);
    setSaveFeedback((prev) => (prev.status === 'idle' ? prev : { status: 'idle' }));
  };

  const selectStudentForRow = (rowKey, selectedVal) => {
    if (selectedVal === '-') {
      setRows((prev) =>
        prev.map((r) => (r.key === rowKey ? { ...r, idMurid: '-', nama: '-', kelas: '-' } : r))
      );
      markDirty();
      return;
    }
    const stu = unitStudents.find((s) => s.ID_Murid === selectedVal);
    setRows((prev) =>
      prev.map((r) =>
        r.key === rowKey
          ? {
              ...r,
              idMurid: stu?.ID_Murid || '',
              nama: stu?.Nama || '',
              kelas: stu?.Kelas || '',
            }
          : r
      )
    );
    markDirty();
  };

  const completionStats = useMemo(() => {
    let selected = 0;
    let appointed = 0;
    let dashed = 0;
    rows.forEach((r) => {
      if (r.idMurid === '-') {
        selected++;
        dashed++;
      } else if (isAjkAppointed(r)) {
        selected++;
        appointed++;
      }
    });
    return {
      total: rows.length,
      selected,
      appointed,
      dashed,
      unfilled: rows.length - selected,
    };
  }, [rows]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (completionStats.unfilled > 0) {
      const msg = `Masih terdapat ${completionStats.unfilled} jawatan yang belum dipilih. Sila pilih murid${
        isKerjaya ? ' atau tanda "-"' : ''
      } bagi kesemua ${completionStats.total} jawatan mengikut templat rasmi.`;
      setSaveFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }

    if (!isKerjaya && completionStats.dashed > 0) {
      const ok = await confirm({
        title: 'Jawatan Bertanda "-" Dikesan',
        message: `Terdapat ${completionStats.dashed} jawatan bertanda "-". Mengikut templat rasmi, semua jawatan wajib diisi kecuali Kelab Kerjaya. Teruskan simpan juga?`,
        confirmLabel: 'Teruskan Simpan',
        variant: 'warning',
      });
      if (!ok) return;
    }

    if (duplicateStudentIds.size > 0) {
      const ok = await confirm({
        title: 'Murid Memegang Lebih 1 Jawatan',
        message: `Terdapat ${duplicateStudentIds.size} orang murid yang dipilih untuk lebih daripada satu jawatan AJK dalam unit ini. Adakah anda pasti mahu meneruskan simpanan?`,
        confirmLabel: 'Teruskan Simpan',
        cancelLabel: 'Semak Semula',
        variant: 'warning',
      });
      if (!ok) return;
    }

    if (!disediakanOleh.trim()) {
      const msg = 'Sila masukkan nama Guru Penasihat (Disediakan Oleh) sebelum menyimpan.';
      setSaveFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }

    const startedAt = Date.now();
    setSaving(true);
    setSaveFeedback({ status: 'saving' });

    try {
      const meta = getUnitMeta(unit);
      const res = await onSaveAction('saveAjk', {
        data: {
          id: existingRecord?.ID,
          unit,
          kategori: meta?.kategori || '',
          sesi: tetapan.sesi || '2027',
          senaraiAjk: rows,
          disediakanOleh: disediakanOleh.trim(),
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
        unit,
        appointed: completionStats.appointed,
        dashed: completionStats.dashed,
        savedAt,
      });
      showToast(`Senarai AJK Murid ${unit} berjaya disimpan.`, 'success');
    } catch (err) {
      const errMsg = err?.message || 'Gagal menyimpan AJK Murid. Sila cuba semula.';
      setSaveFeedback({ status: 'error', message: errMsg });
      showToast(errMsg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAjk = async (rec) => {
    if (deletingRef.current || deletingId) return;
    const ok = await confirm({
      title: 'Padam Senarai AJK Murid?',
      message: `Padam senarai AJK Murid bagi unit ${rec.Unit}?`,
      confirmLabel: 'Padam',
      variant: 'danger',
    });
    if (!ok) return;
    deletingRef.current = true;
    setDeletingId(rec.ID);
    try {
      await onSaveAction('deleteAjk', { id: rec.ID });
      if (rec.Unit === unit) {
        isDirtyRef.current = false;
        setIsDirty(false);
        setSaveFeedback({ status: 'idle' });
      }
      showToast(`Rekod AJK ${rec.Unit} dipadam.`, 'success');
    } catch (err) {
      showToast(err?.message || 'Gagal memadam rekod AJK.', 'error');
    } finally {
      deletingRef.current = false;
      setDeletingId('');
    }
  };

  const openLiveOrgChart = () => {
    const meta = getUnitMeta(unit);
    setOrgChartRecord({
      Unit: unit,
      Kategori: meta?.kategori || '',
      Sesi: tetapan.sesi || '2027',
      Disediakan_Oleh: disediakanOleh.trim() || existingRecord?.Disediakan_Oleh || '',
      Senarai_AJK_JSON: JSON.stringify(rows),
      rows,
    });
  };

  const records = db.ajk || [];
  const activeSesiStr = String(tetapan.sesi || '2027').trim();
  const sesiUnitCount = new Set(
    records
      .filter((r) => !String(r.Sesi || '').trim() || String(r.Sesi).trim() === activeSesiStr)
      .map((r) => r.Unit)
      .filter(Boolean)
  ).size;
  const submitLabel = existingRecord ? 'Kemaskini AJK' : 'Simpan AJK';

  return (
    <div className="space-y-5">
      <form ref={formRef} onSubmit={handleSave} className="k-card overflow-hidden scroll-mt-20">
        <div className="px-5 py-4 border-b border-zinc-200/80 bg-zinc-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold text-sm text-zinc-950">Borang AJK Murid Unit Kokurikulum</h2>
              <span
                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border tabular-nums ${
                  completionStats.unfilled === 0
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {completionStats.selected}/{completionStats.total} diisi
              </span>
            </div>
            <p className="text-xs text-zinc-500 leading-relaxed">
              Semua jawatan mengikut templat rasmi (Tahun 6, Tahun 5 &amp; Tahun 4) wajib diisi kecuali Kelab Kerjaya — pilih tanda <strong>&quot;-&quot;</strong> bagi jawatan yang tidak berkaitan.
            </p>
          </div>
          <select
            id="ajk-unit"
            name="ajkUnit"
            aria-label="Pilih Unit Kokurikulum untuk AJK Murid"
            value={unit}
            disabled={saving}
            onChange={(e) => handleSelectAjkUnit(e.target.value)}
            className="k-input w-full sm:w-64 font-medium shrink-0"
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

        <div className="p-5 space-y-5">
          {duplicateStudentIds.size > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950 leading-relaxed">
              <strong>Amaran Pertindihan Jawatan:</strong> Terdapat <strong>{duplicateStudentIds.size}</strong> murid dipilih untuk lebih daripada satu jawatan AJK (ditandakan warna kuning di bawah). Sila semak semula sebelum menyimpan.
            </div>
          )}

          {AJK_YEAR_GROUPS.map((grp) => {
            const grpRows = rows.filter((r) => r.tahun === grp.tahun);
            const yearStudents = unitStudents.filter(
              (s) =>
                String(s.Tahun || '').trim() === grp.tahun ||
                String(s.Kelas || '').trim().startsWith(grp.tahun)
            );
            const yearIds = new Set(yearStudents.map((s) => s.ID_Murid));
            const otherStudents = unitStudents.filter((s) => !yearIds.has(s.ID_Murid));

            return (
              <div key={grp.tahun} className="border border-zinc-200 rounded-xl overflow-hidden">
                <div className="px-3.5 py-2.5 bg-slate-50/90 border-b border-zinc-200/80 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    {grp.label}
                  </span>
                  <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                    {grpRows.length} jawatan
                  </span>
                </div>

                <div className="divide-y divide-zinc-100">
                  {grpRows.map((row) => {
                    const hasOrphanSelection =
                      row.idMurid &&
                      row.idMurid !== '-' &&
                      !unitStudents.some((s) => s.ID_Murid === row.idMurid);

                    const isDupRole = Boolean(
                      row.idMurid && row.idMurid !== '-' && duplicateStudentIds.has(row.idMurid)
                    );
                    const selectId = `ajk-role-${row.key}`;

                    return (
                      <div
                        key={row.key}
                        className={`grid grid-cols-1 sm:grid-cols-12 gap-2 items-center px-3.5 py-2.5 ${
                          isDupRole ? 'bg-amber-50/80' : 'bg-white hover:bg-zinc-50/60'
                        }`}
                      >
                        <label
                          htmlFor={selectId}
                          className="sm:col-span-4 text-xs font-semibold text-slate-800 flex items-center gap-1.5"
                        >
                          <span>{row.jawatan}</span>
                          {isDupRole && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-200/80 text-amber-950">
                              Bertindih
                            </span>
                          )}
                        </label>
                        <div className="sm:col-span-6">
                          <select
                            id={selectId}
                            name={selectId}
                            value={row.idMurid}
                            onChange={(e) => selectStudentForRow(row.key, e.target.value)}
                            className="k-input py-1.5 text-xs"
                          >
                            <option value="">
                              -- Pilih Murid Ahli {unit} ({unitStudents.length}) --
                            </option>
                            <option value="-">-</option>
                            {hasOrphanSelection && (
                              <option value={row.idMurid}>
                                {row.nama} {row.kelas ? `(${row.kelas})` : ''}
                              </option>
                            )}
                            {yearStudents.length > 0 ? (
                              <>
                                <optgroup label={`Ahli Tahun ${grp.tahun} (${yearStudents.length})`}>
                                  {yearStudents.map((s) => (
                                    <option key={s.ID_Murid} value={s.ID_Murid}>
                                      {s.Nama} ({s.Kelas})
                                    </option>
                                  ))}
                                </optgroup>
                                {otherStudents.length > 0 && (
                                  <optgroup label={`Ahli Tahun Lain (${otherStudents.length})`}>
                                    {otherStudents.map((s) => (
                                      <option key={s.ID_Murid} value={s.ID_Murid}>
                                        {s.Nama} ({s.Kelas})
                                      </option>
                                    ))}
                                  </optgroup>
                                )}
                              </>
                            ) : (
                              unitStudents.map((s) => (
                                <option key={s.ID_Murid} value={s.ID_Murid}>
                                  {s.Nama} ({s.Kelas})
                                </option>
                              ))
                            )}
                          </select>
                        </div>
                        <div className="hidden sm:block sm:col-span-2 text-xs text-zinc-500 sm:text-right px-1">
                          {row.kelas || '—'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div className="max-w-md">
            <label htmlFor="ajk-disediakan-oleh" className="k-label">
              Disediakan Oleh (Guru Penasihat) *
            </label>
            <input
              id="ajk-disediakan-oleh"
              name="disediakanOleh"
              type="text"
              required
              value={disediakanOleh}
              onChange={(e) => {
                setDisediakanOleh(e.target.value);
                markDirty();
              }}
              placeholder="Nama Penuh Guru Penasihat"
              className="k-input"
            />
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <SaveFeedbackBanner
              status={saveFeedback.status}
              savingTitle="Sedang menyimpan senarai AJK Murid..."
              savingDesc="Menghantar rekod dan menunggu pengesahan simpanan. Sila tunggu sebentar."
              successTitle="Senarai AJK Murid berjaya disimpan"
              successDetail={
                saveFeedback.status === 'success'
                  ? `${saveFeedback.unit} · ${saveFeedback.appointed} murid dilantik${
                      saveFeedback.dashed > 0 ? ` (${saveFeedback.dashed} bertanda "-")` : ''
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
                idleText={`Tekan ${submitLabel} untuk menyimpan rekod AJK ${unit}.`}
              />

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={openLiveOrgChart}
                  className="k-btn-secondary min-h-[44px] w-full sm:w-auto py-2.5 px-4"
                >
                  <Network className="w-4 h-4 text-[#a91d26]" />
                  <span>Lihat Carta Organisasi</span>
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

      <section className="k-card overflow-hidden">
        <div className="px-5 py-3 border-b border-zinc-200/80 bg-zinc-50/50 text-sm font-semibold text-zinc-900">
          Rekod AJK Murid Disimpan ({sesiUnitCount} / {UNITS.length} Unit · Sesi {activeSesiStr})
        </div>
        {records.length === 0 ? (
          <div className="p-6 text-xs text-zinc-500">Belum ada rekod AJK Murid disimpan.</div>
        ) : (
          <div className="divide-y divide-zinc-100">
            {records.map((rec) => {
              let appointedCount = 0;
              let dashCount = 0;
              safeParseArray(rec.Senarai_AJK_JSON).forEach((item) => {
                if (!item) return;
                if (item.idMurid === '-' || String(item.nama || '').trim() === '-') dashCount++;
                else if (isAjkAppointed(item)) appointedCount++;
              });
              return (
                <div
                  key={rec.ID}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-zinc-50/60"
                >
                  <div>
                    <div className="font-semibold text-sm text-zinc-950">{rec.Unit}</div>
                    <div className="text-xs text-zinc-500">
                      {appointedCount} murid dilantik
                      {dashCount > 0 ? ` (${dashCount} bertanda "-")` : ''} · Sesi {rec.Sesi} ·{' '}
                      {rec.Disediakan_Oleh || '-'}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setOrgChartRecord(rec)}
                      className="k-btn-primary min-h-[40px] sm:min-h-0 text-xs py-2 sm:py-1.5 px-3 sm:px-2.5"
                    >
                      <Network className="w-3.5 h-3.5" />
                      <span>Carta Organisasi</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(exportingKey)}
                      onClick={() => handleExportAjkPdf(rec)}
                      className="k-btn-secondary min-h-[40px] sm:min-h-0 text-xs py-2 sm:py-1.5 px-3 sm:px-2.5"
                    >
                      {exportingKey === `ajk_${rec.ID}` ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>{exportingKey === `ajk_${rec.ID}` ? 'Menjana...' : 'PDF AJK'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={saving || Boolean(deletingId)}
                      onClick={() => handleSelectAjkUnit(rec.Unit, true)}
                      className="k-btn-secondary min-h-[40px] sm:min-h-0 text-xs py-2 sm:py-1.5 px-3 sm:px-2.5"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={saving || Boolean(deletingId)}
                      onClick={() => handleDeleteAjk(rec)}
                      className="k-btn-danger min-h-[40px] sm:min-h-0 py-2 sm:py-1.5 px-3 sm:px-2.5"
                    >
                      {deletingId === rec.ID ? 'Memadam...' : 'Padam'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <CartaOrganisasiModal
        open={Boolean(orgChartRecord)}
        onClose={() => setOrgChartRecord(null)}
        record={orgChartRecord}
        tetapan={tetapan}
        onExportPdf={
          orgChartRecord
            ? async (selectedYear) => {
                try {
                  await exportCartaOrganisasiPdf(orgChartRecord, tetapan, selectedYear);
                  showToast(`PDF Carta Organisasi ${orgChartRecord.Unit} berjaya dijana.`, 'success');
                } catch (err) {
                  showToast(err?.message || 'Gagal menjana PDF Carta Organisasi.', 'error');
                }
              }
            : undefined
        }
      />
    </div>
  );
}
