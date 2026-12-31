import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  ImagePlus,
  Loader2,
  Medal,
  Network,
  Plus,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  FASA_SWOT,
  JAWATAN_AJK_TEMPLATE,
  KEDUDUKAN_PERTANDINGAN,
  PERINGKAT_LIST,
  PERINGKAT_PAJSK_LIST,
  UNITS,
  formatTarikhDMY,
  getTodayLocalIso,
  getUnitMeta,
} from '../data/sksjData';
import StudentPickerModal from '../components/StudentPickerModal';
import CartaOrganisasiModal from '../components/CartaOrganisasiModal';
import { useConfirm } from '../components/ConfirmDialog';
import {
  SaveActionHint,
  SaveFeedbackBanner,
  SaveSubmitButton,
  ensureMinProgressDuration,
  formatSaveTime,
} from '../components/SaveProgressBanner';
import { getDriveImagePreviewUrl, resolveDriveImages } from '../services/api';
import { compressImageFile } from '../utils/imageCompress';
import {
  exportAjkPdf,
  exportCartaOrganisasiPdf,
  exportESijilBatch,
  exportLaporanAktivitiPdf,
  exportPenyertaanPdf,
  exportPenyertaanSinglePdf,
  exportPertandinganPdf,
  exportSwotPdf,
} from '../utils/pdfEngine';
import { exportPenyertaanExcel } from '../utils/exportExcel';

export default function BorangDigitalPage({ db, onSaveAction, showToast, onDirtyChange }) {
  const confirm = useConfirm();
  const [activeTab, setActiveTab] = useState('pertandingan');
  const panelRef = useRef(null);
  const panelDirtyRef = useRef(false);
  const tetapan = db.tetapan || {};
  const defaultUnit = UNITS[0].nama;

  const handlePanelDirtyChange = useCallback(
    (dirty) => {
      panelDirtyRef.current = Boolean(dirty);
      onDirtyChange?.(Boolean(dirty));
    },
    [onDirtyChange]
  );

  useEffect(() => {
    return () => {
      panelDirtyRef.current = false;
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);

  const activeSesi = String(tetapan.sesi || '2027').trim();
  const ajkSesiCount = useMemo(() => {
    const list = db.ajk || [];
    const matched = list.filter((r) => !String(r.Sesi || '').trim() || String(r.Sesi).trim() === activeSesi);
    return new Set((matched.length > 0 ? matched : list).map((r) => r.Unit).filter(Boolean)).size;
  }, [db.ajk, activeSesi]);

  const formOptions = [
    {
      id: 'pertandingan',
      label: 'Pertandingan & E-Sijil',
      meta: `${(db.pertandingan || []).length} rekod`,
      icon: Trophy,
      tile: 'bg-[#fdf2f3] text-[#a91d26]',
    },
    {
      id: 'laporan',
      label: 'Laporan Aktiviti Kokurikulum (OPR)',
      meta: `${(db.laporanAktiviti || []).length} laporan`,
      icon: FileText,
      tile: 'bg-blue-50 text-blue-700',
    },
    {
      id: 'penyertaan',
      label: 'Penyertaan & Pencapaian',
      meta: `${(db.penyertaan || []).length} rekod`,
      icon: Medal,
      tile: 'bg-[#fef9e7] text-[#9a7209]',
    },
    {
      id: 'swot',
      label: 'Analisis SWOT',
      meta: `${(db.swot || []).length} rekod`,
      icon: ClipboardList,
      tile: 'bg-emerald-50 text-emerald-700',
    },
    {
      id: 'ajk',
      label: 'AJK Murid',
      meta: `${ajkSesiCount} / ${UNITS.length} unit`,
      icon: Users,
      tile: 'bg-indigo-50 text-indigo-700',
    },
  ];

  const handleSelectTab = async (tabId) => {
    if (tabId === activeTab) return;
    if (panelDirtyRef.current) {
      const ok = await confirm({
        title: 'Perubahan Belum Disimpan',
        message: 'Anda mempunyai perubahan borang yang belum disimpan. Tukar borang tanpa menyimpan?',
        confirmLabel: 'Tukar Tanpa Simpan',
        cancelLabel: 'Kembali ke Borang',
        variant: 'warning',
      });
      if (!ok) return;
      handlePanelDirtyChange(false);
    }
    setActiveTab(tabId);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      requestAnimationFrame(() => {
        panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="k-eyebrow">Dokumentasi &amp; Pengiktirafan</div>

        {/* Pilihan Borang — Gaya Modul Portal (Susun menegak pada mobile, tiada scroll tepi) */}
        <section className="k-card overflow-hidden">
          <div className="px-5 sm:px-6 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-bold text-[15px] text-slate-950">Pilihan Borang</h2>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              {formOptions.length} Borang
            </span>
          </div>

          <div className="p-3.5 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
            {formOptions.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleSelectTab(t.id)}
                  className={`group p-3.5 sm:p-4 rounded-xl border transition cursor-pointer flex items-center justify-between gap-3 text-left ${
                    active
                      ? 'border-[#a91d26] bg-[#fdf2f3]/70 ring-1 ring-[#a91d26]/20 shadow-xs'
                      : 'border-slate-200/80 bg-white hover:border-[#e8b4b8] hover:bg-slate-50/60 hover:shadow-xs'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition ${
                        active ? 'bg-[#a91d26] text-white' : t.tile
                      }`}
                    >
                      <Icon className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`text-sm transition leading-snug ${
                          active
                            ? 'font-bold text-[#a91d26]'
                            : 'font-semibold text-slate-900 group-hover:text-[#a91d26]'
                        }`}
                      >
                        {t.label}
                      </div>
                      <div
                        className={`text-[11.5px] font-medium tabular-nums mt-0.5 ${
                          active ? 'text-[#a91d26]/80' : 'text-slate-400'
                        }`}
                      >
                        {t.meta}
                      </div>
                    </div>
                  </div>
                  {active ? (
                    <CheckCircle2 className="w-4 h-4 text-[#a91d26] shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#a91d26] group-hover:translate-x-0.5 transition shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <div ref={panelRef} className="scroll-mt-20">
        {activeTab === 'laporan' && (
          <LaporanAktivitiPanel
            db={db}
            tetapan={tetapan}
            defaultUnit={defaultUnit}
            onSaveAction={onSaveAction}
            showToast={showToast}
            onDirtyChange={handlePanelDirtyChange}
          />
        )}
        {activeTab === 'pertandingan' && (
          <PertandinganESijilPanel
            db={db}
            tetapan={tetapan}
            defaultUnit={defaultUnit}
            onSaveAction={onSaveAction}
            showToast={showToast}
            onDirtyChange={handlePanelDirtyChange}
          />
        )}
        {activeTab === 'penyertaan' && (
          <PenyertaanPanel
            db={db}
            tetapan={tetapan}
            defaultUnit={defaultUnit}
            onSaveAction={onSaveAction}
            showToast={showToast}
            onDirtyChange={handlePanelDirtyChange}
          />
        )}
        {activeTab === 'swot' && (
          <SwotPanel
            db={db}
            tetapan={tetapan}
            defaultUnit={defaultUnit}
            onSaveAction={onSaveAction}
            showToast={showToast}
            onDirtyChange={handlePanelDirtyChange}
          />
        )}
        {activeTab === 'ajk' && (
          <AjkMuridPanel
            db={db}
            tetapan={tetapan}
            defaultUnit={defaultUnit}
            onSaveAction={onSaveAction}
            showToast={showToast}
            onDirtyChange={handlePanelDirtyChange}
          />
        )}
      </div>
    </div>
  );
}

function safeParseArray(raw) {
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function createOprDraftId() {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return `LAP_${rand}`;
}

/* ============================================================================
 * 1. LAPORAN AKTIVITI KOKURIKULUM (OPR — 2-4 GAMBAR + PROGRESS SIMPAN)
 * ============================================================================ */

function LaporanAktivitiPanel({ db, tetapan, defaultUnit, onSaveAction, showToast, onDirtyChange }) {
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

  useEffect(() => {
    const remoteUrls = (form.gambarList || []).filter(
      (src) => typeof src === 'string' && !src.startsWith('data:image/') && !resolvedThumbMap[src]
    );
    if (remoteUrls.length === 0) return;
    let cancelled = false;
    resolveDriveImages(remoteUrls)
      .then((resolved) => {
        if (cancelled || !Array.isArray(resolved) || resolved.length === 0) return;
        setResolvedThumbMap((prev) => {
          const next = { ...prev };
          remoteUrls.forEach((u, i) => {
            if (resolved[i] && resolved[i].startsWith('data:image/')) {
              next[u] = resolved[i];
            }
          });
          return next;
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
      // Mampatkan secara berjujukan (sequential) untuk elak lonjakan RAM 150-200MB pada telefon Android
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
      const msg = 'Sila lengkapkan semua medan wajib (Nama Program, Tempat, Objektif, Ringkasan, Impak & Disediakan Oleh).';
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

      // Tarik semula HANYA gambar Drive jauh (imej base64 baharu kekal di klien tanpa round-trip!)
      const hasRemoteImages = form.gambarList.some(
        (src) => typeof src === 'string' && !src.startsWith('data:image/')
      );
      const resolvedSlots = hasRemoteImages
        ? await resolveDriveImages(form.gambarList)
        : form.gambarList;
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
        message: 'Anda mempunyai suntingan laporan aktiviti yang belum disimpan. Kosongkan borang untuk laporan baharu?',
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
        message: 'Anda mempunyai laporan aktiviti yang belum disimpan. Muatkan rekod lain tanpa menyimpan?',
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
              {form.id ? 'Edit Laporan Aktiviti Kokurikulum (OPR)' : 'Borang Laporan Aktiviti Kokurikulum (OPR)'}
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
              <label className="k-label">Nama Program / Aktiviti *</label>
              <input
                type="text"
                required
                value={form.namaProgram}
                onChange={(e) => setField('namaProgram', e.target.value)}
                placeholder="cth: Perkhemahan Perdana Unit Beruniform SKSJ 2027"
                className="k-input"
              />
            </div>
            <div>
              <label className="k-label">Unit Kokurikulum *</label>
              <select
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
              <label className="k-label">Tarikh *</label>
              <input
                type="date"
                required
                value={form.tarikh}
                onChange={(e) => setField('tarikh', e.target.value)}
                className="k-input"
              />
            </div>
            <div>
              <label className="k-label">Masa</label>
              <input
                type="text"
                value={form.masa}
                onChange={(e) => setField('masa', e.target.value)}
                className="k-input"
              />
            </div>
            <div>
              <label className="k-label">Tempat *</label>
              <input
                type="text"
                required
                value={form.tempat}
                onChange={(e) => setField('tempat', e.target.value)}
                className="k-input"
              />
            </div>
            <div>
              <label className="k-label">Anjuran</label>
              <input
                type="text"
                value={form.anjuran}
                onChange={(e) => setField('anjuran', e.target.value)}
                className="k-input"
              />
            </div>
            <div>
              <label className="k-label">Peringkat</label>
              <select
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
                <label className="k-label">Bil. Murid</label>
                <input
                  type="text"
                  value={form.bilMurid}
                  onChange={(e) => setField('bilMurid', e.target.value)}
                  placeholder="cth: 120"
                  className="k-input"
                />
              </div>
              <div>
                <label className="k-label">Bil. Guru</label>
                <input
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
              <label className="k-label">Objektif Program *</label>
              <textarea
                required
                rows={2}
                value={form.objektif}
                onChange={(e) => setField('objektif', e.target.value)}
                className="k-input"
              />
            </div>
            <div>
              <label className="k-label">Ringkasan Pelaksanaan *</label>
              <textarea
                required
                rows={3}
                value={form.ringkasan}
                onChange={(e) => setField('ringkasan', e.target.value)}
                className="k-input"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="k-label">Impak &amp; Penambahbaikan *</label>
                <textarea
                  required
                  rows={2}
                  value={form.impak}
                  onChange={(e) => setField('impak', e.target.value)}
                  className="k-input"
                />
              </div>
              <div>
                <label className="k-label">Disediakan Oleh *</label>
                <input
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
                <label className={`k-btn-secondary text-xs py-1.5 ${saving ? 'opacity-50 pointer-events-none' : ''}`}>
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Tambah Gambar</span>
                  <input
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

/* ============================================================================
 * 2. PERTANDINGAN SEKOLAH + PENJANA E-SIJIL PUKAL (ARTCRAFT E1)
 * ============================================================================ */

function PertandinganESijilPanel({ db, tetapan, defaultUnit, onSaveAction, showToast, onDirtyChange }) {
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
        message: 'Anda mempunyai rekod pertandingan yang belum disimpan. Kosongkan borang untuk pertandingan baharu?',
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
        message: 'Anda mempunyai rekod pertandingan yang belum disimpan. Muatkan rekod lain tanpa menyimpan?',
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
              {editId ? 'Edit Pertandingan Peringkat Sekolah' : 'Laporan Pertandingan Sekolah & Penjana E-Sijil (Tempat 1–5)'}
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
              <label className="k-label">Nama Pertandingan Peringkat Sekolah *</label>
              <input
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
              <label className="k-label">Tarikh Pertandingan *</label>
              <input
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
              <label className="k-label">Unit / Kategori</label>
              <select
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
              <label className="k-label">Anjuran</label>
              <input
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
              <label className="k-label">Disediakan Oleh *</label>
              <input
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
              <label className="k-label">Ringkasan Pertandingan</label>
              <textarea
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
              <label className="k-label">Awalan No. Siri E-Sijil</label>
              <input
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
                        type="text"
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
                    disabled={generatingCert}
                    onClick={() => runBatchCerts(rec, true)}
                    className="k-btn-secondary text-xs py-1.5 px-2.5"
                    title="Semak 1 helai sijil sampel dahulu"
                  >
                    <Eye className="w-3.5 h-3.5 text-zinc-500" />
                    <span>Sampel (1 PDF)</span>
                  </button>
                  <button
                    type="button"
                    disabled={generatingCert || Number(rec.Jumlah_Pemenang || 0) === 0}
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
                onClick={() => setPasteRankIdx(null)}
                className="p-1 text-zinc-400 hover:text-zinc-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-2.5">
              <p className="text-xs text-zinc-500">
                Satu murid setiap baris (format: <code className="bg-zinc-100 px-1 rounded">Nama, Kelas, Unit</code> atau salin terus daripada Excel/Sheets):
              </p>
              <textarea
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

/* ============================================================================
 * 3. DATA PENYERTAAN & PENCAPAIAN MURID (PAJSK)
 * ============================================================================ */

function PenyertaanPanel({ db, tetapan, defaultUnit, onSaveAction, showToast, onDirtyChange }) {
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
              {form.id ? 'Edit Data Penyertaan & Pencapaian' : 'Rekod Data Penyertaan & Pencapaian Murid (PAJSK)'}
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
              <label className="k-label">Nama Program / Pertandingan *</label>
              <input
                type="text"
                required
                value={form.namaProgram}
                onChange={(e) => setField('namaProgram', e.target.value)}
                placeholder="cth: Kejohanan Catur MSSD Petaling Perdana"
                className="k-input"
              />
            </div>
            <div>
              <label className="k-label">Tarikh *</label>
              <input
                type="date"
                required
                value={form.tarikh}
                onChange={(e) => setField('tarikh', e.target.value)}
                className="k-input"
              />
            </div>
            <div>
              <label className="k-label">Peringkat *</label>
              <select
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
              <label className="k-label">Pencapaian *</label>
              <input
                type="text"
                required
                list="pencapaian-presets"
                value={form.pencapaian}
                onChange={(e) => setField('pencapaian', e.target.value)}
                className="k-input"
              />
              <datalist id="pencapaian-presets">
                {['Penyertaan', 'Johan / Tempat Pertama', 'Naib Johan / Tempat Kedua', 'Tempat Ketiga', 'Tempat Keempat', 'Tempat Kelima', 'Anugerah Emas', 'Anugerah Perak', 'Anugerah Gangsa'].map((x) => (
                  <option key={x} value={x} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="k-label">Unit Kokurikulum</label>
              <select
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
              <label className="k-label">Anjuran</label>
              <input
                type="text"
                value={form.anjuran}
                onChange={(e) => setField('anjuran', e.target.value)}
                placeholder="cth: PPD Petaling Perdana / KPM"
                className="k-input"
              />
            </div>
            <div>
              <label className="k-label">Guru Pengiring / Jurulatih Terlibat *</label>
              <input
                type="text"
                required
                value={form.guruPengiring}
                onChange={(e) => setField('guruPengiring', e.target.value)}
                placeholder="Senaraikan semua guru pengiring & jurulatih (cth: Cikgu Azmi, Cikgu Faiz)"
                className="k-input"
              />
            </div>
            <div>
              <label className="k-label">Catatan</label>
              <input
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

          {/* Save Action & Server Confirmation Bar */}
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

/* ============================================================================
 * 4. ANALISIS SWOT (AUTO-KESAN REKOD SEDIA ADA + PDF LAPORAN RASMI)
 * ============================================================================ */

function SwotPanel({ db, tetapan, defaultUnit, onSaveAction, showToast, onDirtyChange }) {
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

  // Auto-muat rekod SWOT jika sudah wujud bagi Unit + Fasa dipilih (jangan timpa suntingan pengguna semasa refresh latar)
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
      const msg = 'Sila lengkapkan semua medan Analisis SWOT, Cadangan Penambahbaikan dan Disediakan Oleh.';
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
    const ok = await confirm({
      title: 'Padam Analisis SWOT?',
      message: `Padam Analisis SWOT ${rec.Unit} (${rec.Fasa})?`,
      confirmLabel: 'Padam',
      variant: 'danger',
    });
    if (!ok) return;
    if (deletingRef.current || deletingId) return;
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
              <label className="k-label">Unit Kokurikulum *</label>
              <select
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
              <label className="k-label">Fasa Perjumpaan *</label>
              <select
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
              <label className="k-label">Tarikh *</label>
              <input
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
              { label: 'S · Kekuatan (Strengths) *', val: kekuatan, set: setKekuatan },
              { label: 'W · Kelemahan (Weaknesses) *', val: kelemahan, set: setKelemahan },
              { label: 'O · Peluang (Opportunities) *', val: peluang, set: setPeluang },
              { label: 'T · Ancaman (Threats) *', val: ancaman, set: setAncaman },
            ].map((q) => (
              <div key={q.label} className="p-3.5 rounded-lg bg-zinc-50 border border-zinc-200 space-y-1.5">
                <label className="text-xs font-semibold text-zinc-800 block">{q.label}</label>
                <textarea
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
              <label className="k-label">Cadangan Penambahbaikan *</label>
              <textarea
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
              <label className="k-label">Disediakan Oleh *</label>
              <input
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

          {/* Save Action & Server Confirmation Bar */}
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

/* ============================================================================
 * 5. BORANG AJK MURID (TEMPLAT RASMI 24 JAWATAN + PROGRESS SIMPAN + PDF)
 * ============================================================================ */

const AJK_YEAR_GROUPS = [
  { tahun: '6', label: 'Jawatankuasa Tahun 6' },
  { tahun: '5', label: 'Jawatankuasa Tahun 5' },
  { tahun: '4', label: 'Jawatankuasa Tahun 4' },
];

function buildAjkRowsFromRecord(parsed = []) {
  const byKey = {};
  const byJawatan = {};
  parsed.forEach((item) => {
    if (!item) return;
    if (item.key) byKey[item.key] = item;
    if (item.jawatan) byJawatan[String(item.jawatan).trim().toLowerCase()] = item;
  });

  return JAWATAN_AJK_TEMPLATE.map((tpl) => {
    const match = byKey[tpl.key] || byJawatan[tpl.jawatan.toLowerCase()];
    if (!match) {
      return {
        key: tpl.key,
        tahun: tpl.tahun,
        jawatan: tpl.jawatan,
        idMurid: '',
        nama: '',
        kelas: '',
      };
    }
    const isDash = match.idMurid === '-' || String(match.nama || '').trim() === '-';
    return {
      key: tpl.key,
      tahun: tpl.tahun,
      jawatan: tpl.jawatan,
      idMurid: isDash ? '-' : match.idMurid || '',
      nama: isDash ? '-' : match.nama || '',
      kelas: isDash ? '-' : match.kelas || '',
    };
  });
}

function AjkMuridPanel({ db, tetapan, defaultUnit, onSaveAction, showToast, onDirtyChange }) {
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
  const formRef = useRef(null);
  const activeSesi = String(tetapan.sesi || '2027');

  useEffect(() => {
    isDirtyRef.current = isDirty;
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const isKerjaya = unit === 'Kelab Kerjaya';

  const unitStudents = useMemo(() => {
    return (db.murid || [])
      .filter(
        (m) =>
          m.Unit_Beruniform === unit ||
          m.Kelab_Persatuan === unit ||
          m.Sukan_Permainan === unit
      )
      .sort((a, b) => String(a.Nama || '').localeCompare(String(b.Nama || '')));
  }, [db.murid, unit]);

  const existingRecord = useMemo(
    () =>
      (db.ajk || []).find(
        (a) => a.Unit === unit && String(a.Sesi || activeSesi) === activeSesi
      ),
    [db.ajk, unit, activeSesi]
  );

  // Auto-muat rekod AJK sedia ada mengikut templat tetap 24 jawatan apabila mula dibuka atau bertukar unit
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

  // Reset status pengesahan hanya apabila bertukar unit
  useEffect(() => {
    setSaveFeedback({ status: 'idle' });
    isDirtyRef.current = false;
    setIsDirty(false);
  }, [unit]);

  const [deletingId, setDeletingId] = useState('');
  const [exportingKey, setExportingKey] = useState('');
  const exportLockRef = useRef(false);
  const deletingRef = useRef(false);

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
      } else if (r.idMurid && r.nama.trim()) {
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

                    const isDupRole = Boolean(row.idMurid && row.idMurid !== '-' && duplicateStudentIds.has(row.idMurid));

                    return (
                      <div
                        key={row.key}
                        className={`grid grid-cols-1 sm:grid-cols-12 gap-2 items-center px-3.5 py-2.5 ${
                          isDupRole ? 'bg-amber-50/80' : 'bg-white hover:bg-zinc-50/60'
                        }`}
                      >
                        <div className="sm:col-span-4 text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                          <span>{row.jawatan}</span>
                          {isDupRole && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-200/80 text-amber-950">
                              Bertindih
                            </span>
                          )}
                        </div>
                        <div className="sm:col-span-6">
                          <select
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
            <label className="k-label">Disediakan Oleh (Guru Penasihat) *</label>
            <input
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

          {/* Save Action & Server Confirmation Bar (Selaras dengan RPH & Kehadiran) */}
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
              try {
                const parsed = JSON.parse(rec.Senarai_AJK_JSON || '[]');
                parsed.forEach((item) => {
                  if (!item) return;
                  if (item.idMurid === '-' || String(item.nama || '').trim() === '-') dashCount++;
                  else if (item.nama && String(item.nama).trim()) appointedCount++;
                });
              } catch {}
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
