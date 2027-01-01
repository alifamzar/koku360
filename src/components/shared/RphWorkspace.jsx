import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, FileStack, Trash2 } from 'lucide-react';
import {
  CATEGORIES,
  SCHOOL_INFO,
  formatTarikhDMY,
  getHariFromDate,
  getTodayLocalIso,
  getUnitMeta,
} from '../../data/sksjData';
import { exportRphCompilationPdf, exportRphSinglePdf } from '../../utils/pdfEngine';
import { getCategoryVisual, normalizeMasa } from '../../utils/unitUiHelpers';
import { useConfirm } from '../ConfirmDialog';
import {
  SaveActionHint,
  SaveFeedbackBanner,
  SaveSubmitButton,
  ensureMinProgressDuration,
  formatSaveTime,
} from '../SaveProgressBanner';

export default function RphWorkspace({
  isTahun3 = false,
  units,
  selectedUnit,
  onSelectUnit,
  rphList = [],
  sessionsList = [],
  takwimObj = {},
  tetapan = {},
  masaPresets = [],
  defaultMasa,
  saveActionName = 'saveRph',
  deleteActionName = 'deleteRph',
  pdfOptions = {},
  saveDisabled = false,
  resetTick = 0,
  onSaveAction,
  showToast,
  onDirtyChange,
  onBusyChange,
}) {
  const confirm = useConfirm();
  const minP = Math.min(15, Math.max(1, Number(tetapan.min_perjumpaan || 12)));
  const maxP = Math.min(15, Math.max(minP, Number(tetapan.max_perjumpaan || 15)));
  const defaultPkKoku = tetapan.pk_koku || SCHOOL_INFO.pkKoku;
  const idPrefix = isTahun3 ? 'rph-t3' : 'rph';

  const [perjumpaan, setPerjumpaan] = useState(1);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const isDirtyRef = useRef(false);
  const activeKeyRef = useRef(`${selectedUnit}__1__0`);
  const exportingPdfRef = useRef(false);
  const [saveFeedback, setSaveFeedback] = useState({ status: 'idle' });

  const [form, setForm] = useState({
    tarikh: getTodayLocalIso(),
    masa: defaultMasa,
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
    isDirtyRef.current = isDirty;
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    onBusyChange?.(saving || deleting);
  }, [saving, deleting, onBusyChange]);

  useEffect(() => {
    return () => {
      onDirtyChange?.(false);
      onBusyChange?.(false);
    };
  }, [onDirtyChange, onBusyChange]);

  const unitMeta = getUnitMeta(selectedUnit) || units[0];
  const catVisual = getCategoryVisual(unitMeta.kategori);
  const CatIcon = catVisual.icon;

  const unitRphs = useMemo(() => {
    return (rphList || [])
      .filter((r) => r.Unit === selectedUnit)
      .sort((a, b) => Number(a.Perjumpaan) - Number(b.Perjumpaan));
  }, [rphList, selectedUnit]);

  const existingRph = useMemo(
    () => unitRphs.find((r) => Number(r.Perjumpaan) === Number(perjumpaan)),
    [unitRphs, perjumpaan]
  );

  const linkedAttendance = useMemo(() => {
    return (sessionsList || []).find(
      (s) => s.Unit === selectedUnit && Number(s.Perjumpaan) === Number(perjumpaan)
    );
  }, [sessionsList, selectedUnit, perjumpaan]);

  const linkedTakwim = useMemo(() => {
    const list = takwimObj?.[unitMeta.kategori] || [];
    return list.find((item) => Number(item.perjumpaan) === Number(perjumpaan)) || null;
  }, [takwimObj, unitMeta.kategori, perjumpaan]);

  useEffect(() => {
    const nextKey = `${selectedUnit}__${perjumpaan}__${resetTick}`;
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
        masa: normalizeMasa(existingRph.Masa || linkedAttendance?.Masa, defaultMasa),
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
        masa: normalizeMasa(linkedAttendance?.Masa, defaultMasa),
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
  }, [selectedUnit, perjumpaan, resetTick, existingRph, linkedAttendance, linkedTakwim, defaultPkKoku, defaultMasa, unitRphs]);

  useEffect(() => {
    setSaveFeedback({ status: 'idle' });
    isDirtyRef.current = false;
    setIsDirty(false);
  }, [selectedUnit, perjumpaan, resetTick]);

  const markDirty = () => {
    isDirtyRef.current = true;
    setIsDirty(true);
    setSaveFeedback((prev) => (prev.status === 'idle' ? prev : { status: 'idle' }));
  };

  const handleSelectUnit = async (nextUnit) => {
    if (nextUnit === selectedUnit || saving || deleting) return;
    if (isDirtyRef.current) {
      const ok = await confirm({
        title: 'Perubahan Belum Disimpan',
        message: `Anda mempunyai borang RPH${isTahun3 ? ' Tahun 3' : ''} yang belum disimpan. Tukar unit tanpa menyimpan?`,
        confirmLabel: 'Tukar Tanpa Simpan',
        cancelLabel: 'Kembali ke Borang',
        variant: 'warning',
      });
      if (!ok) return;
      isDirtyRef.current = false;
      setIsDirty(false);
    }
    onSelectUnit(nextUnit);
  };

  const handleSelectPerjumpaan = async (nextP, scrollTop = false) => {
    const pNum = Number(nextP);
    if (pNum === Number(perjumpaan) || saving || deleting) {
      if (scrollTop) window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (isDirtyRef.current) {
      const ok = await confirm({
        title: 'Perubahan Belum Disimpan',
        message: `Anda mempunyai borang RPH${isTahun3 ? ' Tahun 3' : ''} yang belum disimpan. Tukar perjumpaan tanpa menyimpan?`,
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
    if (saving || deleting || saveDisabled) return;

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
    const targetUnit = selectedUnit;
    const targetP = Number(perjumpaan);
    setSaving(true);
    setSaveFeedback({ status: 'saving' });

    try {
      const res = await onSaveAction(saveActionName, {
        data: {
          rphId: existingRph?.RPH_ID,
          unit: targetUnit,
          kategori: unitMeta.kategori,
          perjumpaan: targetP,
          tarikh: form.tarikh,
          hari: getHariFromDate(form.tarikh),
          masa: String(form.masa || '').trim() || defaultMasa,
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
        perjumpaan: targetP,
        tajuk: String(form.tajuk || '').trim(),
        savedAt,
      });
      showToast(
        isTahun3
          ? `RPH Tahun 3 (${targetUnit} · P${targetP}) berjaya disimpan.`
          : `RPH ${targetUnit} Perjumpaan ${targetP} berjaya disimpan.`,
        'success'
      );
    } catch (err) {
      const errMsg =
        err?.message || `Gagal menyimpan RPH${isTahun3 ? ' Tahun 3' : ''}. Sila cuba semula.`;
      setSaveFeedback({ status: 'error', message: errMsg });
      showToast(errMsg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!existingRph || saving || deleting) return;
    const ok = await confirm({
      title: isTahun3 ? 'Padam Rekod RPH Tahun 3?' : 'Padam Rekod RPH?',
      message: `Padam RPH${isTahun3 ? ' Tahun 3' : ''} ${selectedUnit} Perjumpaan ${perjumpaan} ("${existingRph.Tajuk}")?`,
      confirmLabel: 'Padam RPH',
      variant: 'danger',
    });
    if (!ok) return;
    setDeleting(true);
    try {
      await onSaveAction(deleteActionName, { id: existingRph.RPH_ID });
      isDirtyRef.current = false;
      setIsDirty(false);
      setSaveFeedback({ status: 'idle' });
      showToast(`RPH${isTahun3 ? ' Tahun 3' : ''} Perjumpaan ${perjumpaan} telah dipadam.`, 'success');
    } catch (err) {
      showToast(err?.message || `Gagal memadam RPH${isTahun3 ? ' Tahun 3' : ''}.`, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleDownloadSinglePdf = async (recordObj) => {
    if (exportingPdfRef.current || exportingPdf) return;
    exportingPdfRef.current = true;
    setExportingPdf(true);
    try {
      await exportRphSinglePdf(recordObj, tetapan, pdfOptions);
    } catch (err) {
      showToast(err?.message || `Gagal menjana PDF RPH${isTahun3 ? ' Tahun 3' : ''}.`, 'error');
    } finally {
      exportingPdfRef.current = false;
      setExportingPdf(false);
    }
  };

  const handleDownloadCurrentPdf = async () => {
    if (!existingRph && !String(form.tajuk || '').trim()) {
      showToast('Sila isi sekurang-kurangnya Tajuk RPH sebelum memuat turun PDF.', 'error');
      return;
    }
    await handleDownloadSinglePdf({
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
    });
  };

  const handleDownloadCompilation = async () => {
    if (exportingPdfRef.current || exportingPdf) return;
    if (unitRphs.length === 0) {
      showToast(`Belum ada RPH${isTahun3 ? ' Tahun 3' : ''} disimpan bagi unit ${selectedUnit}.`, 'error');
      return;
    }
    exportingPdfRef.current = true;
    setExportingPdf(true);
    try {
      await exportRphCompilationPdf(selectedUnit, unitRphs, tetapan, pdfOptions);
    } catch (err) {
      showToast(err?.message || `Gagal menjana kompilasi PDF RPH${isTahun3 ? ' Tahun 3' : ''}.`, 'error');
    } finally {
      exportingPdfRef.current = false;
      setExportingPdf(false);
    }
  };

  const submitLabel = existingRph ? 'Kemaskini RPH' : 'Simpan RPH';

  return (
    <>
      {/* Unit & 15-Session Selector */}
      <section className="k-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex items-start gap-3.5 flex-1 max-w-xl">
            <span
              className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 mt-5 ${catVisual.tile}`}
            >
              <CatIcon className="w-5 h-5" />
            </span>
            <div className="flex-1 min-w-0">
              <label htmlFor={`${idPrefix}-unit-select`} className="k-label">
                {isTahun3 ? 'Pilih Unit Kokurikulum (Tahun 3)' : 'Pilih Unit Kokurikulum'}
              </label>
              <select
                id={`${idPrefix}-unit-select`}
                name="unit"
                value={selectedUnit}
                disabled={saving || deleting}
                onChange={(e) => handleSelectUnit(e.target.value)}
                className="k-input font-semibold"
              >
                {CATEGORIES.map((cat) => (
                  <optgroup key={cat.id} label={cat.label}>
                    {units
                      .filter((u) => u.kategori === cat.id)
                      .map((u) => (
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
              {isTahun3 ? 'Kemajuan RPH T3:' : 'Kemajuan:'}{' '}
              <strong className="text-slate-950">
                {unitRphs.length} / {minP}
              </strong>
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

      {/* 11-Field Official SKSJ RPH Form */}
      <form onSubmit={handleSave} className="k-card overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-bold text-[15px] text-slate-950">
              {selectedUnit}
              {isTahun3 ? ' (Tahun 3)' : ''} — Perjumpaan {perjumpaan}
            </h2>
            <span
              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                existingRph
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              {existingRph
                ? `Mod Edit · ${formatTarikhDMY(existingRph.Tarikh)}`
                : isTahun3
                  ? 'RPH Tahun 3 Baharu'
                  : 'RPH Baharu'}
            </span>
          </div>

          {existingRph && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={saving || deleting}
              className="k-btn-danger"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{deleting ? 'Memadam...' : 'Padam RPH'}</span>
            </button>
          )}
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Items 1 - 6 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor={`${idPrefix}-perjumpaan`} className="k-label">1. Perjumpaan</label>
              <input
                id={`${idPrefix}-perjumpaan`}
                name="perjumpaan"
                type="text"
                readOnly
                value={`Perjumpaan ${perjumpaan}${isTahun3 ? ' (Tahun 3)' : ''}`}
                className="k-input bg-slate-50 text-slate-600 font-medium"
              />
            </div>

            <div>
              <label htmlFor={`${idPrefix}-tarikh`} className="k-label">2. Tarikh &amp; Hari *</label>
              <input
                id={`${idPrefix}-tarikh`}
                name="tarikh"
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
              <label htmlFor={`${idPrefix}-masa`} className="k-label">3. Masa *</label>
              <input
                id={`${idPrefix}-masa`}
                name="masa"
                type="text"
                required
                list={`${idPrefix}-masa-list`}
                value={form.masa}
                onChange={(e) => setField('masa', e.target.value)}
                className="k-input"
              />
              <datalist id={`${idPrefix}-masa-list`}>
                {masaPresets.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor={`${idPrefix}-tempat`} className="k-label">4. Tempat *</label>
              <input
                id={`${idPrefix}-tempat`}
                name="tempat"
                type="text"
                required
                value={form.tempat}
                onChange={(e) => setField('tempat', e.target.value)}
                placeholder={
                  isTahun3
                    ? 'cth: Kelas 3 Cemerlang / Dewan PIBG'
                    : 'cth: Makmal Komputer 2 / Dewan PIBG'
                }
                className="k-input"
              />
            </div>

            <div>
              <label htmlFor={`${idPrefix}-kehadiran-ahli`} className="k-label">
                {isTahun3 ? '5. Kehadiran Ahli (Tahun 3) *' : '5. Kehadiran Ahli *'}
              </label>
              <input
                id={`${idPrefix}-kehadiran-ahli`}
                name="kehadiranAhli"
                type="text"
                required
                value={form.kehadiranAhli}
                onChange={(e) => setField('kehadiranAhli', e.target.value)}
                placeholder={isTahun3 ? 'cth: 28/30' : 'cth: 65/80'}
                className="k-input"
              />
            </div>

            <div>
              <label htmlFor={`${idPrefix}-kehadiran-guru`} className="k-label">6. Kehadiran Guru *</label>
              <input
                id={`${idPrefix}-kehadiran-guru`}
                name="kehadiranGuru"
                type="text"
                required
                value={form.kehadiranGuru}
                onChange={(e) => setField('kehadiranGuru', e.target.value)}
                placeholder={isTahun3 ? 'cth: 2/2' : 'cth: 5/5'}
                className="k-input"
              />
            </div>
          </div>

          <hr className="border-slate-100" />

          {/* Items 7 - 11 */}
          <div className="space-y-4">
            <div>
              <label htmlFor={`${idPrefix}-tajuk`} className="k-label">7. Tajuk *</label>
              <input
                id={`${idPrefix}-tajuk`}
                name="tajuk"
                type="text"
                required
                value={form.tajuk}
                onChange={(e) => setField('tajuk', e.target.value)}
                placeholder={
                  isTahun3
                    ? 'cth: PENGENALAN UNIT KOKURIKULUM TAHUN 3'
                    : 'cth: MESYUARAT AGUNG DAN PELANTIKAN AJK'
                }
                className="k-input font-medium"
              />
            </div>

            <div>
              <label htmlFor={`${idPrefix}-objektif`} className="k-label">
                8. Objektif Aktiviti Kokurikulum *
              </label>
              <textarea
                id={`${idPrefix}-objektif`}
                name="objektif"
                required
                rows={2}
                value={form.objektif}
                onChange={(e) => setField('objektif', e.target.value)}
                placeholder={`Nyatakan objektif jelas yang ingin dicapai oleh murid${isTahun3 ? ' Tahun 3' : ''}...`}
                className="k-input"
              />
            </div>

            <div>
              <label htmlFor={`${idPrefix}-aktiviti`} className="k-label">
                9. Aktiviti Kokurikulum Yang Dijalankan *
              </label>
              <textarea
                id={`${idPrefix}-aktiviti`}
                name="aktiviti"
                required
                rows={4}
                value={form.aktiviti}
                onChange={(e) => setField('aktiviti', e.target.value)}
                placeholder={
                  isTahun3
                    ? '1. Pendaftaran kehadiran murid Tahun 3\n2. Pelaksanaan aktiviti utama\n3. Rumusan dan bersurai'
                    : '1. Pendaftaran ahli dan taklimat guru penasihat\n2. Pelaksanaan aktiviti utama\n3. Rumusan dan bersurai'
                }
                className="k-input"
              />
            </div>

            <div>
              <label htmlFor={`${idPrefix}-pikebm`} className="k-label">
                10. Penerapan Elemen PIKEBM *
              </label>
              <select
                id={`${idPrefix}-pikebm`}
                name="pikebm"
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
              <label htmlFor={`${idPrefix}-refleksi`} className="k-label">
                11. Refleksi &amp; Laporan Aktiviti Mingguan *
              </label>
              <textarea
                id={`${idPrefix}-refleksi`}
                name="refleksi"
                required
                rows={3}
                value={form.refleksi}
                onChange={(e) => setField('refleksi', e.target.value)}
                placeholder={`Catatkan pencapaian objektif, respons murid${isTahun3 ? ' Tahun 3' : ''} serta tindakan susulan...`}
                className="k-input"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
              <div>
                <label htmlFor={`${idPrefix}-disediakan-oleh`} className="k-label">
                  Disediakan Oleh (Guru Penasihat) *
                </label>
                <input
                  id={`${idPrefix}-disediakan-oleh`}
                  name="disediakanOleh"
                  type="text"
                  required
                  value={form.disediakanOleh}
                  onChange={(e) => setField('disediakanOleh', e.target.value)}
                  placeholder="Nama Penuh Guru Penasihat"
                  className="k-input"
                />
              </div>
              <div>
                <label htmlFor={`${idPrefix}-disahkan-oleh`} className="k-label">
                  Disahkan Oleh (PK Kokurikulum)
                </label>
                <input
                  id={`${idPrefix}-disahkan-oleh`}
                  name="disahkanOleh"
                  type="text"
                  value={form.disahkanOleh}
                  onChange={(e) => setField('disahkanOleh', e.target.value)}
                  className="k-input bg-slate-50 font-medium"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <SaveFeedbackBanner
              status={saveFeedback.status}
              savingTitle={isTahun3 ? 'Sedang menyimpan RPH Tahun 3...' : 'Sedang menyimpan RPH...'}
              savingDesc={
                isTahun3
                  ? 'Menghantar rekod ke tab RPH_T3 dan menunggu pengesahan simpanan.'
                  : 'Menghantar rekod dan menunggu pengesahan simpanan. Sila tunggu sebentar.'
              }
              successTitle={isTahun3 ? 'RPH Tahun 3 berjaya disimpan' : 'RPH berjaya disimpan'}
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
                idleText={`Tekan ${submitLabel} untuk menyimpan rekod${isTahun3 ? ' Tahun 3' : ''} P${perjumpaan}.`}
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
            <h3 className="font-bold text-[15px] text-slate-950">
              Rekod RPH{isTahun3 ? ' Tahun 3' : ''} Sedia Ada — {selectedUnit}
            </h3>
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
                        onClick={() => handleDownloadSinglePdf(r)}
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
            {isTahun3 ? 'Eksport Rekod RPH Tahun 3' : 'Eksport Rekod RPH'}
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
            <span>
              Kompilasi Semua RPH{isTahun3 ? ' T3' : ''} ({unitRphs.length}) — 1 PDF
            </span>
          </button>
        </div>
      </section>
    </>
  );
}
