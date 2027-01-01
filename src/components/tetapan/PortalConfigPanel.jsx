import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  GraduationCap,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Save,
  Upload,
} from 'lucide-react';
import {
  DEFAULT_GAS_URL,
  getGasUrl,
  getGbSignatureDataUrl,
  getSessionAdminPasscode,
  getSessionPortalPasscode,
  setAdminUnlocked,
  setGasUrl,
  setGbSignatureDataUrl,
  setPortalUnlocked,
} from '../../config/appConfig';
import {
  resetDemoDb,
  testGasConnection,
  testKehadiranSheetConnection,
  testTahun3SheetConnection,
} from '../../services/api';
import { readTransparentPng } from '../../utils/imageCompress';
import { SCHOOL_INFO, TAHUN3_MAX_STUDENTS, UNITS_TAHUN3 } from '../../data/sksjData';
import {
  SaveFeedbackBanner,
  SaveSubmitButton,
  ensureMinProgressDuration,
  formatSaveTime,
} from '../SaveProgressBanner';
import { useConfirm } from '../ConfirmDialog';

function KehadiranSheetLinkCard({
  inputId,
  icon: Icon,
  iconClass,
  title,
  description,
  connectedMeta,
  savedUrlOrId,
  placeholder,
  testFn,
  settingKey,
  unlinkTitle,
  unlinkMessage,
  saveSuccessMsg,
  clearSuccessMsg,
  openLabel,
  stepsHeading,
  steps,
  onSaveAction,
  showToast,
}) {
  const confirm = useConfirm();
  const [urlInput, setUrlInput] = useState(savedUrlOrId);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testInfo, setTestInfo] = useState(null);

  useEffect(() => {
    setUrlInput(savedUrlOrId);
  }, [savedUrlOrId]);

  const handleTest = async () => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      showToast('Sila tampal URL atau ID Google Sheets Kehadiran dahulu.', 'error');
      return;
    }
    setTesting(true);
    setTestInfo(null);
    try {
      const info = await testFn(trimmed);
      setTestInfo(info);
      showToast(
        `Berjaya! "${info.sheetName}" disahkan (${info.unitCount} unit, ${info.executedSessions} sesi direkod).`,
        'success'
      );
    } catch (err) {
      showToast(err?.message || 'Gagal menguji pautan Google Sheets Kehadiran.', 'error');
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    if (saving) return;
    const trimmed = urlInput.trim();
    const hadLinked = Boolean(savedUrlOrId);
    if (!trimmed && hadLinked) {
      const ok = await confirm({
        title: unlinkTitle,
        message: unlinkMessage,
        confirmLabel: 'Nyahpaut Sheets',
        cancelLabel: 'Batal',
        variant: 'danger',
      });
      if (!ok) {
        setUrlInput(savedUrlOrId);
        return;
      }
    }
    setSaving(true);
    try {
      await onSaveAction('saveTetapan', { data: { [settingKey]: trimmed } });
      setTestInfo(null);
      showToast(trimmed ? saveSuccessMsg : clearSuccessMsg, 'success');
    } catch (err) {
      showToast(err?.message || 'Gagal menyimpan pautan Google Sheets Kehadiran.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="k-card p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-bold text-[15px] text-slate-950 flex items-center gap-2">
            <Icon className={`w-4 h-4 ${iconClass}`} />
            <span>{title}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">{description}</p>
        </div>
        {connectedMeta?.connected && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Aktif · {connectedMeta.sheetName || 'Disambung'}
          </span>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          id={inputId}
          name={settingKey}
          type="text"
          aria-label={title}
          value={urlInput}
          onChange={(e) => {
            setUrlInput(e.target.value);
            setTestInfo(null);
          }}
          placeholder={placeholder}
          className="k-input font-mono text-xs flex-1"
        />
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={testing || saving}
            onClick={handleTest}
            className="k-btn-secondary text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
            <span>{testing ? 'Menguji...' : 'Uji Pautan'}</span>
          </button>
          <button
            type="button"
            disabled={saving || testing}
            onClick={handleSave}
            className="k-btn-primary text-xs"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Menyimpan...' : 'Simpan'}</span>
          </button>
        </div>
      </div>

      {testInfo && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs text-emerald-950 flex flex-wrap items-center justify-between gap-2">
          <span>
            Disahkan: <strong>{testInfo.sheetName}</strong> · {testInfo.unitCount} unit
            ditemui · {testInfo.executedSessions} sesi direkod · Takwim:{' '}
            {testInfo.hasTakwim ? 'Ada' : 'Tiada'}. Klik <strong>Simpan</strong> untuk aktifkan.
          </span>
          <a
            href={testInfo.sheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-emerald-800 hover:underline inline-flex items-center gap-1"
          >
            <span>{openLabel}</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}

      <div className="p-4 rounded-xl bg-slate-50/90 border border-slate-200/80 text-xs text-slate-600 space-y-1.5 leading-relaxed">
        <div className="font-semibold text-slate-900">{stepsHeading}</div>
        <ol className="list-decimal pl-4 space-y-1">{steps}</ol>
      </div>
    </section>
  );
}

export default function PortalConfigPanel({
  db,
  t3Db,
  mode,
  onReload,
  onReloadTahun3,
  onSaveAction,
  showToast,
  onSchoolDirtyChange,
}) {
  const confirm = useConfirm();
  const tetapan = db.tetapan || {};

  const [urlInput, setUrlInput] = useState(getGasUrl());
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [schoolFeedback, setSchoolFeedback] = useState({ status: 'idle' });
  const [gbSign, setGbSign] = useState(() => {
    if (Object.prototype.hasOwnProperty.call(tetapan, 'gb_signature_dataurl')) {
      return String(tetapan.gb_signature_dataurl || '').trim();
    }
    return getGbSignatureDataUrl();
  });
  const [savingSign, setSavingSign] = useState(false);

  const [schoolForm, setSchoolForm] = useState({
    nama_sekolah: tetapan.nama_sekolah || SCHOOL_INFO.nama,
    alamat_sekolah: tetapan.alamat_sekolah || SCHOOL_INFO.alamat,
    sesi: tetapan.sesi || SCHOOL_INFO.sesi,
    guru_besar: tetapan.guru_besar || SCHOOL_INFO.guruBesar,
    pk_koku: tetapan.pk_koku || SCHOOL_INFO.pkKoku,
    min_perjumpaan: tetapan.min_perjumpaan || '12',
    max_perjumpaan: tetapan.max_perjumpaan || '15',
  });
  const schoolDirtyRef = useRef(false);

  const [passForm, setPassForm] = useState({ currentPass: '', newPass: '', confirmPass: '' });
  const [showPassFields, setShowPassFields] = useState(false);
  const [savingPass, setSavingPass] = useState(false);
  const [passFeedback, setPassFeedback] = useState({ status: 'idle' });

  const [portalPassForm, setPortalPassForm] = useState({ newPass: '', confirmPass: '' });
  const [showPortalPassFields, setShowPortalPassFields] = useState(false);
  const [savingPortalPass, setSavingPortalPass] = useState(false);
  const [portalPassFeedback, setPortalPassFeedback] = useState({ status: 'idle' });

  useEffect(() => {
    return () => {
      schoolDirtyRef.current = false;
      onSchoolDirtyChange?.(false);
    };
  }, [onSchoolDirtyChange]);

  useEffect(() => {
    if (Object.prototype.hasOwnProperty.call(tetapan, 'gb_signature_dataurl')) {
      const synced = String(tetapan.gb_signature_dataurl || '').trim();
      setGbSign(synced);
      setGbSignatureDataUrl(synced);
    }
  }, [tetapan]);

  useEffect(() => {
    if (schoolDirtyRef.current) return;
    setSchoolForm({
      nama_sekolah: tetapan.nama_sekolah || SCHOOL_INFO.nama,
      alamat_sekolah: tetapan.alamat_sekolah || SCHOOL_INFO.alamat,
      sesi: tetapan.sesi || SCHOOL_INFO.sesi,
      guru_besar: tetapan.guru_besar || SCHOOL_INFO.guruBesar,
      pk_koku: tetapan.pk_koku || SCHOOL_INFO.pkKoku,
      min_perjumpaan: tetapan.min_perjumpaan || '12',
      max_perjumpaan: tetapan.max_perjumpaan || '15',
    });
  }, [tetapan]);

  const updateSchoolField = (key, value) => {
    setSchoolForm((prev) => ({ ...prev, [key]: value }));
    schoolDirtyRef.current = true;
    onSchoolDirtyChange?.(true);
    setSchoolFeedback((prev) => (prev.status === 'idle' ? prev : { status: 'idle' }));
  };

  const handleTestAndSaveUrl = async () => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setTesting(true);
      try {
        setGasUrl('');
        if (DEFAULT_GAS_URL.trim()) {
          setUrlInput(DEFAULT_GAS_URL.trim());
          showToast('Tetapan pelayar dikosongkan — kembali kepada URL GAS lalai sekolah.', 'info');
        } else {
          showToast('URL GAS dikosongkan — bertukar ke Mod Demo.', 'info');
        }
        await onReload(true);
        if (onReloadTahun3) await onReloadTahun3(true);
      } finally {
        setTesting(false);
      }
      return;
    }
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec(?:\?.*)?$/i.test(trimmed)) {
      showToast(
        'URL tidak sah. Sila gunakan Web App URL Google Apps Script yang bermula dengan https://script.google.com/macros/s/... dan berakhir dengan /exec.',
        'error'
      );
      return;
    }
    setTesting(true);
    try {
      await testGasConnection(trimmed);
      setGasUrl(trimmed);
      showToast('Sambungan Google Apps Script berjaya. Memuat data Google Sheets...', 'success');
      await onReload(true);
      if (onReloadTahun3) await onReloadTahun3(true);
    } catch (err) {
      showToast(`Sambungan gagal: ${err.message}`, 'error');
    } finally {
      setTesting(false);
    }
  };

  const handleSaveSchoolSettings = async (e) => {
    e.preventDefault();
    if (saving) return;

    const startedAt = Date.now();
    setSaving(true);
    setSchoolFeedback({ status: 'saving' });

    try {
      const safeMax = Math.min(15, Math.max(12, Number(schoolForm.max_perjumpaan) || 15));
      const safeMin = Math.min(safeMax, Math.max(1, Number(schoolForm.min_perjumpaan) || 12));
      const normalizedPayload = {
        ...schoolForm,
        min_perjumpaan: String(safeMin),
        max_perjumpaan: String(safeMax),
      };
      setSchoolForm(normalizedPayload);

      const res = await onSaveAction('saveTetapan', { data: normalizedPayload });
      if (!res || res.ok !== true) {
        throw new Error(res?.error || 'Pengesahan simpan tidak diterima daripada pelayan.');
      }

      await ensureMinProgressDuration(startedAt);
      const savedAt = formatSaveTime(res.timestamp);

      schoolDirtyRef.current = false;
      onSchoolDirtyChange?.(false);
      setSchoolFeedback({
        status: 'success',
        detail: `Sesi ${normalizedPayload.sesi || SCHOOL_INFO.sesi}${savedAt ? ` · Disahkan pada ${savedAt}` : ''}`,
      });
      showToast('Tetapan sekolah dan penandatangan disimpan.', 'success');
    } catch (err) {
      const errMsg = err?.message || 'Gagal menyimpan tetapan sekolah. Sila cuba semula.';
      setSchoolFeedback({ status: 'error', message: errMsg });
      showToast(errMsg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAdminPasscode = async (e) => {
    e.preventDefault();
    if (savingPass) return;

    const cur = passForm.currentPass.trim();
    const next = passForm.newPass.trim();
    const confirmVal = passForm.confirmPass.trim();

    if (!cur) {
      const msg = 'Sila masukkan kata laluan Admin semasa.';
      setPassFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }
    if (next.length < 4) {
      const msg = 'Kata laluan baharu mestilah sekurang-kurangnya 4 aksara.';
      setPassFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }
    const currentPortalPin = getSessionPortalPasscode();
    if (currentPortalPin && next === currentPortalPin) {
      const msg = 'Kata laluan Admin mestilah berbeza daripada kata laluan guru.';
      setPassFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }
    if (next !== confirmVal) {
      const msg = 'Pengesahan kata laluan baharu tidak sepadan.';
      setPassFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }

    const startedAt = Date.now();
    setSavingPass(true);
    setPassFeedback({ status: 'saving' });

    try {
      const res = await onSaveAction('changeAdminPasscode', {
        currentPasscode: cur,
        newPasscode: next,
      });
      if (!res || res.ok !== true) {
        throw new Error(res?.error || 'Pengesahan simpan tidak diterima daripada pelayan.');
      }

      setAdminUnlocked(true, next);
      await ensureMinProgressDuration(startedAt);
      const savedAt = formatSaveTime(res.timestamp);

      setPassForm({ currentPass: '', newPass: '', confirmPass: '' });
      setPassFeedback({
        status: 'success',
        detail: savedAt ? `Disahkan pada ${savedAt}` : 'Kata laluan baharu telah aktif.',
      });
      showToast('Kata laluan Admin berjaya dikemaskini.', 'success');
    } catch (err) {
      const errMsg = err?.message || 'Gagal mengemaskini kata laluan Admin. Sila cuba semula.';
      setPassFeedback({ status: 'error', message: errMsg });
      showToast(errMsg, 'error');
    } finally {
      setSavingPass(false);
    }
  };

  const handleSavePortalPasscode = async (e) => {
    e.preventDefault();
    if (savingPortalPass) return;

    const next = portalPassForm.newPass.trim();
    const confirmVal = portalPassForm.confirmPass.trim();

    if (next.length < 4) {
      const msg = 'Kata laluan guru baharu mestilah sekurang-kurangnya 4 aksara.';
      setPortalPassFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }
    const currentAdminPin = getSessionAdminPasscode();
    if (currentAdminPin && next === currentAdminPin) {
      const msg = 'Kata laluan guru mestilah berbeza daripada kata laluan Admin.';
      setPortalPassFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }
    if (next !== confirmVal) {
      const msg = 'Pengesahan kata laluan guru baharu tidak sepadan.';
      setPortalPassFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }

    const startedAt = Date.now();
    setSavingPortalPass(true);
    setPortalPassFeedback({ status: 'saving' });

    try {
      const res = await onSaveAction('changePortalPasscode', { newPasscode: next });
      if (!res || res.ok !== true) {
        throw new Error(res?.error || 'Pengesahan simpan tidak diterima daripada pelayan.');
      }

      setPortalUnlocked(true, next);
      await ensureMinProgressDuration(startedAt);
      const savedAt = formatSaveTime(res.timestamp);

      setPortalPassForm({ newPass: '', confirmPass: '' });
      setPortalPassFeedback({
        status: 'success',
        detail: savedAt ? `Disahkan pada ${savedAt}` : 'Kata laluan guru baharu telah aktif.',
      });
      showToast('Kata laluan akses portal guru berjaya dikemaskini.', 'success');
    } catch (err) {
      const errMsg = err?.message || 'Gagal mengemaskini kata laluan portal guru. Sila cuba semula.';
      setPortalPassFeedback({ status: 'error', message: errMsg });
      showToast(errMsg, 'error');
    } finally {
      setSavingPortalPass(false);
    }
  };

  const handleSignatureUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSavingSign(true);
    try {
      const dataUrl = await readTransparentPng(file);
      const res = await onSaveAction('saveTetapan', { data: { gb_signature_dataurl: dataUrl } });
      if (!res || res.ok !== true) {
        throw new Error(res?.error || 'Pengesahan simpan tidak diterima daripada pelayan.');
      }
      setGbSignatureDataUrl(dataUrl);
      setGbSign(dataUrl);
      showToast(
        'Tandatangan Guru Besar disimpan ke Google Sheets (disegerakkan ke semua peranti guru).',
        'success'
      );
    } catch (err) {
      showToast(err?.message || 'Gagal memuat naik tandatangan digital.', 'error');
    } finally {
      setSavingSign(false);
      e.target.value = '';
    }
  };

  const clearSignature = async () => {
    const ok = await confirm({
      title: 'Buang Tandatangan Digital?',
      message: 'Buang imej tandatangan digital Guru Besar daripada semua E-Sijil untuk semua guru?',
      confirmLabel: 'Buang Tandatangan',
      variant: 'danger',
    });
    if (!ok) return;
    setSavingSign(true);
    try {
      const res = await onSaveAction('saveTetapan', { data: { gb_signature_dataurl: '' } });
      if (!res || res.ok !== true) {
        throw new Error(res?.error || 'Pengesahan padam tidak diterima daripada pelayan.');
      }
      setGbSignatureDataUrl('');
      setGbSign('');
      showToast('Imej tandatangan digital Guru Besar telah dibuang daripada sistem.', 'info');
    } catch (err) {
      showToast(err?.message || 'Gagal membuang tandatangan digital.', 'error');
    } finally {
      setSavingSign(false);
    }
  };

  const handleResetDemo = async () => {
    const ok = await confirm({
      title: 'Set Semula Data Demo?',
      message: 'Set semula semua data contoh Mod Demo kepada asal? Perubahan sementara anda akan digantikan.',
      confirmLabel: 'Set Semula Demo',
      variant: 'warning',
    });
    if (!ok) return;
    await resetDemoDb();
    await onReload(true);
    if (onReloadTahun3) await onReloadTahun3(true);
    showToast('Data Mod Demo telah diset semula.', 'success');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* GAS Connection */}
      <section className="k-card p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-bold text-[15px] text-slate-950">
            Sambungan Google Apps Script Web App (
            <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded font-mono text-slate-700">
              gas/Code.gs
            </code>
            )
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Tampal Web App URL yang berakhir dengan <code className="font-mono">/exec</code>{' '}
            untuk menyambungkan portal ini kepada Google Sheets sekolah.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            id="cfg-gas-url"
            name="gasUrl"
            type="url"
            aria-label="URL Google Apps Script Web App"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://script.google.com/macros/s/AKfycb.../exec"
            className="k-input font-mono text-xs flex-1"
          />
          <button
            type="button"
            disabled={testing}
            onClick={handleTestAndSaveUrl}
            className="k-btn-primary shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
            <span>{testing ? 'Menguji...' : 'Uji & Sambung'}</span>
          </button>
        </div>

        <div className="p-4 rounded-xl bg-slate-50/90 border border-slate-200/80 text-xs text-slate-600 space-y-1.5 leading-relaxed">
          <div className="font-semibold text-slate-900">
            Langkah Pemasangan Google Sheets (3 Minit):
          </div>
          <ol className="list-decimal pl-4 space-y-1">
            <li>
              Cipta 1 fail Google Sheets baharu (cth: <strong>KOKU360_SKSJ_2027</strong>).
            </li>
            <li>
              Buka <strong>Extensions → Apps Script</strong>, tampal kod daripada{' '}
              <code className="font-mono bg-white px-1 rounded border border-slate-200">gas/Code.gs</code>{' '}
              dan simpan.
            </li>
            <li>
              Pilih fungsi{' '}
              <code className="font-mono bg-white px-1 rounded border border-slate-200">setupDatabase</code>{' '}
              dan klik <strong>Run</strong> (sekali sahaja untuk membina 12 tab automatik termasuk Tahun 3).
            </li>
            <li>
              Klik <strong>Deploy → New deployment → Web app</strong> (Execute as: <em>Me</em>,
              Who has access: <em>Anyone</em>).
            </li>
            <li>
              Salin Web App URL (<code className="font-mono">/exec</code>) ke kotak di atas atau
              tetapkan dalam{' '}
              <code className="font-mono bg-white px-1 rounded border border-slate-200">src/config/appConfig.js</code>.
            </li>
          </ol>
        </div>

        {mode === 'demo' && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-xs text-slate-500">
              Data Mod Demo disimpan sementara pada pelayar ini sahaja.
            </span>
            <button type="button" onClick={handleResetDemo} className="k-btn-secondary text-xs py-1.5">
              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
              <span>Set Semula Demo</span>
            </button>
          </div>
        )}
      </section>

      {/* External Attendance Google Sheets Connection (Tahap 2) */}
      <KehadiranSheetLinkCard
        inputId="cfg-kehadiran-t2-url"
        icon={FileSpreadsheet}
        iconClass="text-emerald-700"
        title="Pautan Google Sheets Kehadiran (Mod Hybrid)"
        description="Guru menanda kehadiran (checkbox P1–P15 + pemicu Hadir Semua) di Google Sheets ini; Dashboard, Status Unit, RPH & Tab Kehadiran (View-Only) menarik data terus daripadanya."
        connectedMeta={db.kehadiranMeta}
        savedUrlOrId={tetapan.kehadiran_sheet_url || tetapan.kehadiran_sheet_id || ''}
        placeholder="https://docs.google.com/spreadsheets/d/.../edit atau ID fail"
        testFn={testKehadiranSheetConnection}
        settingKey="kehadiran_sheet_url"
        unlinkTitle="Nyahpaut Google Sheets Kehadiran?"
        unlinkMessage="Anda sedang mengosongkan pautan Google Sheets Kehadiran Tahap 2. Paparan kehadiran 16 unit di portal akan terputus sehingga pautan baharu dimasukkan. Teruskan?"
        saveSuccessMsg="Pautan Google Sheets Kehadiran berjaya disimpan & disegerakkan ke Dashboard."
        clearSuccessMsg="Pautan Google Sheets Kehadiran dikosongkan."
        openLabel="Buka Sheets"
        stepsHeading="Langkah Jana Buku Kerja Google Sheets Kehadiran (16 Unit + Takwim):"
        steps={
          <>
            <li>
              Cipta 1 fail Google Sheets baharu (cth: <strong>KOKU360_KEHADIRAN_SKSJ_2027</strong>) menggunakan
              akaun Google yang sama dengan Sheets Induk.
            </li>
            <li>
              Buka <strong>Extensions → Apps Script</strong>, tampal keseluruhan kod daripada{' '}
              <code className="font-mono bg-white px-1 rounded border border-slate-200">gas/KehadiranSheet.gs</code>{' '}
              dan simpan.
            </li>
            <li>
              Jalankan fungsi{' '}
              <code className="font-mono bg-white px-1 rounded border border-slate-200">setupKehadiranWorkbook</code>{' '}
              (bina 16 tab unit + TAKWIM + DASHBOARD + RINGKASAN_SESI), kemudian jalankan{' '}
              <code className="font-mono bg-white px-1 rounded border border-slate-200">syncMuridFromMaster</code>{' '}
              untuk tarik senarai murid induk.
            </li>
            <li>
              Salin URL fail Google Sheets Kehadiran tersebut ke kotak di atas, klik <strong>Uji Pautan</strong>{' '}
              dan <strong>Simpan</strong>!
            </li>
          </>
        }
        onSaveAction={onSaveAction}
        showToast={showToast}
      />

      {/* External Attendance Google Sheets Connection (Tahun 3) */}
      <KehadiranSheetLinkCard
        inputId="cfg-kehadiran-t3-url"
        icon={GraduationCap}
        iconClass="text-[#a91d26]"
        title={`Pautan Google Sheets Kehadiran Koku Tahun 3 (Maks ${TAHUN3_MAX_STUDENTS} Murid/Unit)`}
        description={
          <>
            Fail Google Sheets kehadiran berasingan khusus untuk murid Tahun 3 ({UNITS_TAHUN3.length} unit tanpa Kelab Kerjaya, tarikh takwim disegerak dari Tahap 2). Data murid &amp; RPH Tahun 3 disimpan dalam tab{' '}
            <code className="font-mono bg-slate-100 px-1 rounded">Murid_T3</code> dan{' '}
            <code className="font-mono bg-slate-100 px-1 rounded">RPH_T3</code> pada Sheets Induk.
          </>
        }
        connectedMeta={t3Db?.kehadiranMeta}
        savedUrlOrId={tetapan.kehadiran_t3_sheet_url || tetapan.kehadiran_t3_sheet_id || ''}
        placeholder="https://docs.google.com/spreadsheets/d/.../edit atau ID fail Tahun 3"
        testFn={testTahun3SheetConnection}
        settingKey="kehadiran_t3_sheet_url"
        unlinkTitle="Nyahpaut Google Sheets Kehadiran Tahun 3?"
        unlinkMessage="Anda sedang mengosongkan pautan Google Sheets Kehadiran Tahun 3. Paparan kehadiran 15 unit Tahun 3 akan terputus sehingga pautan baharu dimasukkan. Teruskan?"
        saveSuccessMsg="Pautan Google Sheets Kehadiran Tahun 3 berjaya disimpan & disegerakkan."
        clearSuccessMsg="Pautan Google Sheets Kehadiran Tahun 3 dikosongkan."
        openLabel="Buka Sheets T3"
        stepsHeading={`Langkah Jana Buku Kerja Google Sheets Kehadiran Tahun 3 (${UNITS_TAHUN3.length} Unit tanpa Kelab Kerjaya · Maks ${TAHUN3_MAX_STUDENTS} Murid):`}
        steps={
          <>
            <li>
              Cipta 1 fail Google Sheets baharu (cth: <strong>KOKU360_KEHADIRAN_T3_SKSJ_2027</strong>) menggunakan
              akaun Google yang sama dengan Sheets Induk.
            </li>
            <li>
              Buka <strong>Extensions → Apps Script</strong>, tampal keseluruhan kod daripada{' '}
              <code className="font-mono bg-white px-1 rounded border border-slate-200">gas/KehadiranTahun3Sheet.gs</code>{' '}
              dan simpan.
            </li>
            <li>
              Jalankan fungsi{' '}
              <code className="font-mono bg-white px-1 rounded border border-slate-200">setupKehadiranTahun3Workbook</code>{' '}
              (bina {UNITS_TAHUN3.length} tab unit maks {TAHUN3_MAX_STUDENTS} murid + auto-segerak Takwim Tahap 2 + kunci sel),
              kemudian jalankan{' '}
              <code className="font-mono bg-white px-1 rounded border border-slate-200">syncMuridTahun3FromMaster</code>{' '}
              selepas mengisi tab <code className="font-mono bg-white px-1 rounded border border-slate-200">Murid_T3</code>.
            </li>
            <li>
              Tampal URL Google Sheets Tahun 3 ke kotak di atas, klik <strong>Uji Pautan</strong> dan{' '}
              <strong>Simpan</strong>!
            </li>
          </>
        }
        onSaveAction={onSaveAction}
        showToast={showToast}
      />

      {/* School Info & Signatories */}
      <form onSubmit={handleSaveSchoolSettings} className="k-card p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-bold text-[15px] text-slate-950">
            Maklumat Sekolah &amp; Penandatangan Rasmi
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Semua laporan rasmi (RPH, Kehadiran, Aktiviti, SWOT, Pertandingan, AJK) disahkan oleh{' '}
            <strong>PK Kokurikulum</strong>; <strong>E-Sijil</strong> ditandatangani oleh{' '}
            <strong>Guru Besar</strong>.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="cfg-nama-sekolah" className="k-label">Nama Sekolah</label>
            <input
              id="cfg-nama-sekolah"
              name="nama_sekolah"
              type="text"
              value={schoolForm.nama_sekolah}
              onChange={(e) => updateSchoolField('nama_sekolah', e.target.value)}
              className="k-input"
            />
          </div>
          <div>
            <label htmlFor="cfg-alamat-sekolah" className="k-label">Alamat Rasmi</label>
            <input
              id="cfg-alamat-sekolah"
              name="alamat_sekolah"
              type="text"
              value={schoolForm.alamat_sekolah}
              onChange={(e) => updateSchoolField('alamat_sekolah', e.target.value)}
              className="k-input"
            />
          </div>
          <div>
            <label htmlFor="cfg-guru-besar" className="k-label">Penandatangan E-Sijil (Guru Besar)</label>
            <input
              id="cfg-guru-besar"
              name="guru_besar"
              type="text"
              value={schoolForm.guru_besar}
              onChange={(e) => updateSchoolField('guru_besar', e.target.value)}
              className="k-input font-medium"
            />
          </div>
          <div>
            <label htmlFor="cfg-pk-koku" className="k-label">Pengesahan Semua Laporan (PK Kokurikulum)</label>
            <input
              id="cfg-pk-koku"
              name="pk_koku"
              type="text"
              value={schoolForm.pk_koku}
              onChange={(e) => updateSchoolField('pk_koku', e.target.value)}
              className="k-input font-medium"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:col-span-2">
            <div>
              <label htmlFor="cfg-sesi" className="k-label">Sesi Aktif</label>
              <input
                id="cfg-sesi"
                name="sesi"
                type="text"
                value={schoolForm.sesi}
                onChange={(e) => updateSchoolField('sesi', e.target.value)}
                className="k-input"
              />
            </div>
            <div>
              <label htmlFor="cfg-min-perjumpaan" className="k-label">Min Perjumpaan</label>
              <input
                id="cfg-min-perjumpaan"
                name="min_perjumpaan"
                type="number"
                min={1}
                max={15}
                value={schoolForm.min_perjumpaan}
                onChange={(e) => updateSchoolField('min_perjumpaan', e.target.value)}
                className="k-input"
              />
            </div>
            <div>
              <label htmlFor="cfg-max-perjumpaan" className="k-label">Maks Perjumpaan (Maks 15)</label>
              <input
                id="cfg-max-perjumpaan"
                name="max_perjumpaan"
                type="number"
                min={12}
                max={15}
                value={schoolForm.max_perjumpaan}
                onChange={(e) => updateSchoolField('max_perjumpaan', e.target.value)}
                className="k-input"
              />
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 space-y-3">
          <SaveFeedbackBanner
            status={schoolFeedback.status}
            savingTitle="Sedang menyimpan tetapan sekolah..."
            savingDesc="Menghantar tetapan ke Google Sheets dan menunggu pengesahan simpanan."
            successTitle="Tetapan sekolah berjaya disimpan"
            successDetail={schoolFeedback.detail}
            errorMessage={schoolFeedback.message}
          />
          <div className="flex justify-end">
            <SaveSubmitButton
              saving={saving}
              isError={schoolFeedback.status === 'error'}
              label="Simpan Tetapan"
              className="k-btn-primary"
            />
          </div>
        </div>
      </form>

      {/* Optional Digital Signature PNG for E-Sijil */}
      <section className="k-card p-5 sm:p-6 space-y-3.5">
        <div>
          <h2 className="font-bold text-[15px] text-slate-950">
            Tandatangan Digital Guru Besar pada E-Sijil (Opsyenal)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Muat naik PNG lutsinar jika mahu tandatangan dicetak automatik di atas garisan Guru
            Besar pada E-Sijil.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label
            htmlFor="cfg-gb-signature"
            className={`k-btn-secondary text-xs py-1.5 ${savingSign ? 'opacity-60 pointer-events-none' : ''}`}
          >
            <Upload className="w-3.5 h-3.5 text-slate-500" />
            <span>{savingSign ? 'Menyimpan...' : 'Muat Naik PNG Tandatangan'}</span>
            <input
              id="cfg-gb-signature"
              name="gbSignature"
              type="file"
              accept="image/png"
              disabled={savingSign}
              onChange={handleSignatureUpload}
              className="hidden"
            />
          </label>
          {gbSign && (
            <>
              <img
                src={gbSign}
                alt="Tandatangan"
                className="h-10 px-2 py-1 border border-slate-200 rounded-lg bg-white"
              />
              <span className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Disegerak ke Semua Guru
              </span>
              <button
                type="button"
                disabled={savingSign}
                onClick={clearSignature}
                className="text-xs font-semibold text-[#a91d26] hover:underline cursor-pointer disabled:opacity-50"
              >
                Buang
              </button>
            </>
          )}
        </div>
      </section>

      {/* Admin Passcode Management */}
      <form onSubmit={handleSaveAdminPasscode} className="k-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-bold text-[15px] text-slate-950">Kata Laluan Admin Tetapan</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tukar kata laluan khas untuk mengakses tab Sistem / Tetapan dan pengurusan murid.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowPassFields((v) => !v)}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            {showPassFields ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showPassFields ? 'Sembunyi' : 'Papar'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="cfg-admin-pass-current" className="k-label">Kata Laluan Semasa</label>
            <input
              id="cfg-admin-pass-current"
              name="adminCurrentPass"
              type={showPassFields ? 'text' : 'password'}
              required
              autoComplete="off"
              value={passForm.currentPass}
              onChange={(e) => setPassForm({ ...passForm, currentPass: e.target.value })}
              className="k-input"
            />
          </div>
          <div>
            <label htmlFor="cfg-admin-pass-new" className="k-label">Kata Laluan Baharu</label>
            <input
              id="cfg-admin-pass-new"
              name="adminNewPass"
              type={showPassFields ? 'text' : 'password'}
              required
              minLength={4}
              autoComplete="off"
              value={passForm.newPass}
              onChange={(e) => setPassForm({ ...passForm, newPass: e.target.value })}
              className="k-input"
            />
          </div>
          <div>
            <label htmlFor="cfg-admin-pass-confirm" className="k-label">Sahkan Kata Laluan</label>
            <input
              id="cfg-admin-pass-confirm"
              name="adminConfirmPass"
              type={showPassFields ? 'text' : 'password'}
              required
              minLength={4}
              autoComplete="off"
              value={passForm.confirmPass}
              onChange={(e) => setPassForm({ ...passForm, confirmPass: e.target.value })}
              className="k-input"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 space-y-3">
          <SaveFeedbackBanner
            status={passFeedback.status}
            savingTitle="Sedang mengemaskini kata laluan Admin..."
            savingDesc="Menghantar tetapan keselamatan dan menunggu pengesahan simpanan."
            successTitle="Kata laluan Admin berjaya dikemaskini"
            successDetail={passFeedback.detail}
            errorMessage={passFeedback.message}
          />
          <div className="flex justify-end">
            <SaveSubmitButton
              saving={savingPass}
              isError={passFeedback.status === 'error'}
              label="Kemaskini Kata Laluan Admin"
              savingLabel="Mengemaskini..."
              icon={KeyRound}
              className="k-btn-primary"
            />
          </div>
        </div>
      </form>

      {/* Portal Guru Passcode Management */}
      <form onSubmit={handleSavePortalPasscode} className="k-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-bold text-[15px] text-slate-950">Kata Laluan Akses Portal Guru</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tukar kata laluan log masuk harian untuk semua guru penasihat (disyorkan tukar daripada kata laluan lalai sebelum digunakan secara rasmi).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowPortalPassFields((v) => !v)}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            {showPortalPassFields ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showPortalPassFields ? 'Sembunyi' : 'Papar'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="cfg-portal-pass-new" className="k-label">Kata Laluan Guru Baharu</label>
            <input
              id="cfg-portal-pass-new"
              name="portalNewPass"
              type={showPortalPassFields ? 'text' : 'password'}
              required
              minLength={4}
              autoComplete="off"
              value={portalPassForm.newPass}
              onChange={(e) => setPortalPassForm({ ...portalPassForm, newPass: e.target.value })}
              className="k-input"
            />
          </div>
          <div>
            <label htmlFor="cfg-portal-pass-confirm" className="k-label">Sahkan Kata Laluan Guru</label>
            <input
              id="cfg-portal-pass-confirm"
              name="portalConfirmPass"
              type={showPortalPassFields ? 'text' : 'password'}
              required
              minLength={4}
              autoComplete="off"
              value={portalPassForm.confirmPass}
              onChange={(e) => setPortalPassForm({ ...portalPassForm, confirmPass: e.target.value })}
              className="k-input"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 space-y-3">
          <SaveFeedbackBanner
            status={portalPassFeedback.status}
            savingTitle="Sedang mengemaskini kata laluan portal guru..."
            savingDesc="Menghantar kata laluan baharu ke ScriptProperties (SHA-256 + salt) dan menunggu pengesahan."
            successTitle="Kata laluan portal guru berjaya dikemaskini"
            successDetail={portalPassFeedback.detail}
            errorMessage={portalPassFeedback.message}
          />
          <div className="flex justify-end">
            <SaveSubmitButton
              saving={savingPortalPass}
              isError={portalPassFeedback.status === 'error'}
              label="Kemaskini Kata Laluan Guru"
              savingLabel="Mengemaskini..."
              icon={KeyRound}
              className="k-btn-primary"
            />
          </div>
        </div>
      </form>
    </div>
  );
}
