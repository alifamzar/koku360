import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  DEFAULT_GAS_URL,
  PORTAL_PASSCODE,
  getGasUrl,
  getGbSignatureDataUrl,
  setAdminUnlocked,
  setGasUrl,
  setGbSignatureDataUrl,
} from '../config/appConfig';
import {
  fetchUnitAttendance,
  resetDemoDb,
  testGasConnection,
  testKehadiranSheetConnection,
  verifyAdminPasscode,
} from '../services/api';
import { readTransparentPng } from '../utils/imageCompress';
import { SCHOOL_INFO, UNITS } from '../data/sksjData';
import {
  SaveFeedbackBanner,
  SaveSubmitButton,
  ensureMinProgressDuration,
  formatSaveTime,
} from '../components/SaveProgressBanner';
import { useConfirm } from '../components/ConfirmDialog';
import { isEmbeddedInIframe, prepareIframeDownloadPopup } from '../utils/downloadHelper';
import { exportAttendanceFullYearPdf } from '../utils/pdfEngine';
import { exportAttendanceFullYearExcel } from '../utils/exportExcel';

export default function TetapanPage({
  db,
  mode,
  adminUnlocked,
  onAdminUnlock,
  onAdminLock,
  onReload,
  onSaveAction,
  showToast,
}) {
  const confirm = useConfirm();
  const tetapan = db.tetapan || {};
  const PAGE_SIZE = 50;

  // Admin Gate state
  const [adminPin, setAdminPin] = useState('');
  const [showAdminPin, setShowAdminPin] = useState(false);
  const [verifyingAdmin, setVerifyingAdmin] = useState(false);
  const [adminError, setAdminError] = useState('');

  // Admin Tab state ('murid' | 'sistem')
  const [activeTab, setActiveTab] = useState('murid');

  // Portal settings state
  const [urlInput, setUrlInput] = useState(getGasUrl());
  const [testing, setTesting] = useState(false);
  const [kehadiranUrlInput, setKehadiranUrlInput] = useState(
    tetapan.kehadiran_sheet_url || tetapan.kehadiran_sheet_id || ''
  );
  const [testingKehadiran, setTestingKehadiran] = useState(false);
  const [savingKehadiranUrl, setSavingKehadiranUrl] = useState(false);
  const [kehadiranTestInfo, setKehadiranTestInfo] = useState(null);
  const [saving, setSaving] = useState(false);
  const [schoolFeedback, setSchoolFeedback] = useState({ status: 'idle' });
  const [gbSign, setGbSign] = useState(() => {
    if (Object.prototype.hasOwnProperty.call(tetapan, 'gb_signature_dataurl')) {
      return String(tetapan.gb_signature_dataurl || '').trim();
    }
    return getGbSignatureDataUrl();
  });
  const [savingSign, setSavingSign] = useState(false);
  const [studentPage, setStudentPage] = useState(1);
  const [exportingFullYear, setExportingFullYear] = useState(''); // '' | 'pdf' | 'excel'
  const [fullYearProgress, setFullYearProgress] = useState(0);
  const fullYearCacheRef = useRef(null);

  const minP = Math.min(15, Math.max(1, Number(tetapan.min_perjumpaan || 12)));

  useEffect(() => {
    fullYearCacheRef.current = null;
  }, [db]);

  useEffect(() => {
    setKehadiranUrlInput(tetapan.kehadiran_sheet_url || tetapan.kehadiran_sheet_id || '');
  }, [tetapan.kehadiran_sheet_url, tetapan.kehadiran_sheet_id]);

  useEffect(() => {
    if (Object.prototype.hasOwnProperty.call(tetapan, 'gb_signature_dataurl')) {
      const synced = String(tetapan.gb_signature_dataurl || '').trim();
      setGbSign(synced);
      setGbSignatureDataUrl(synced);
    }
  }, [tetapan]);

  const [schoolForm, setSchoolForm] = useState({
    nama_sekolah: tetapan.nama_sekolah || SCHOOL_INFO.nama,
    alamat_sekolah: tetapan.alamat_sekolah || SCHOOL_INFO.alamat,
    sesi: tetapan.sesi || SCHOOL_INFO.sesi,
    guru_besar: tetapan.guru_besar || SCHOOL_INFO.guruBesar,
    pk_koku: tetapan.pk_koku || SCHOOL_INFO.pkKoku,
    min_perjumpaan: tetapan.min_perjumpaan || '12',
    max_perjumpaan: tetapan.max_perjumpaan || '15',
  });

  // Admin passcode update form
  const [passForm, setPassForm] = useState({
    currentPass: '',
    newPass: '',
    confirmPass: '',
  });
  const [showPassFields, setShowPassFields] = useState(false);
  const [savingPass, setSavingPass] = useState(false);
  const [passFeedback, setPassFeedback] = useState({ status: 'idle' });

  // Admin Student Management state
  const [viewMode, setViewMode] = useState('semua');
  const [selectedUnit, setSelectedUnit] = useState(UNITS[0].nama);
  const [selectedKelas, setSelectedKelas] = useState('Semua');
  const [selectedTahun, setSelectedTahun] = useState('Semua');
  const [query, setQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [savingStudent, setSavingStudent] = useState(false);
  const [studentFeedback, setStudentFeedback] = useState({ status: 'idle' });
  const [deletingId, setDeletingId] = useState('');

  const emptyStudent = useMemo(
    () => ({
      idMurid: '',
      nama: '',
      kelas: '6 Cemerlang',
      tahun: '6',
      jantina: 'L',
      unitBeruniform: UNITS.find((u) => u.kategori === 'Unit Beruniform')?.nama || '',
      kelabPersatuan: UNITS.find((u) => u.kategori === 'Kelab & Persatuan')?.nama || '',
      sukanPermainan: UNITS.find((u) => u.kategori === 'Sukan & Permainan')?.nama || '',
    }),
    []
  );
  const [studentForm, setStudentForm] = useState(emptyStudent);

  useEffect(() => {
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

  const students = db.murid || [];

  const kelasList = useMemo(
    () => Array.from(new Set(students.map((s) => s.Kelas).filter(Boolean))).sort(),
    [students]
  );

  const tahunList = useMemo(
    () => Array.from(new Set(students.map((s) => String(s.Tahun || '')).filter(Boolean))).sort(),
    [students]
  );

  const filteredStudents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students
      .filter((s) => {
        if (viewMode === 'unit' && selectedUnit) {
          const match =
            s.Unit_Beruniform === selectedUnit ||
            s.Kelab_Persatuan === selectedUnit ||
            s.Sukan_Permainan === selectedUnit;
          if (!match) return false;
        }
        if (viewMode === 'kelas') {
          if (selectedTahun !== 'Semua' && String(s.Tahun) !== selectedTahun) return false;
          if (selectedKelas !== 'Semua' && s.Kelas !== selectedKelas) return false;
        }
        if (q) {
          const hay = `${s.Nama} ${s.Kelas} ${s.Unit_Beruniform} ${s.Kelab_Persatuan} ${s.Sukan_Permainan}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => `${a.Kelas} ${a.Nama}`.localeCompare(`${b.Kelas} ${b.Nama}`));
  }, [students, viewMode, selectedUnit, selectedKelas, selectedTahun, query]);

  useEffect(() => {
    setStudentPage(1);
  }, [viewMode, selectedUnit, selectedKelas, selectedTahun, query]);

  const totalStudentPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const safeStudentPage = Math.min(studentPage, totalStudentPages);
  const pagedStudents = useMemo(() => {
    const start = (safeStudentPage - 1) * PAGE_SIZE;
    return filteredStudents.slice(start, start + PAGE_SIZE);
  }, [filteredStudents, safeStudentPage]);

  const handleUnlockSubmit = async (e) => {
    e.preventDefault();
    if (verifyingAdmin) return;
    const submitted = adminPin.trim();
    if (!submitted) {
      setAdminError('Sila masukkan kata laluan Admin.');
      return;
    }
    setVerifyingAdmin(true);
    setAdminError('');
    try {
      const check = await verifyAdminPasscode(submitted);
      if (check && check.valid) {
        setAdminPin('');
        onAdminUnlock(submitted);
        showToast('Akses Admin berjaya dibuka.', 'success');
        return;
      }
      setAdminError('Kata laluan Admin tidak tepat. Sila cuba lagi.');
      setAdminPin('');
    } catch (err) {
      setAdminError(err?.message || 'Gagal mengesahkan kata laluan Admin.');
    } finally {
      setVerifyingAdmin(false);
    }
  };

  const handleLockAdmin = () => {
    setShowAddModal(false);
    setPassForm({ currentPass: '', newPass: '', confirmPass: '' });
    onAdminLock();
    showToast('Mod Admin telah dikunci semula.', 'info');
  };

  const handleSaveStudent = async (e) => {
    e.preventDefault();
    if (savingStudent) return;
    if (!studentForm.nama.trim()) {
      const msg = 'Sila masukkan Nama Penuh Murid.';
      setStudentFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }

    const startedAt = Date.now();
    setSavingStudent(true);
    setStudentFeedback({ status: 'saving' });

    try {
      const isEdit = Boolean(studentForm.idMurid);
      const savedName = studentForm.nama.trim().toUpperCase();
      const savedKelas = studentForm.kelas.trim();
      const res = await onSaveAction('saveMurid', { data: studentForm });
      if (!res || res.ok !== true) {
        throw new Error(res?.error || 'Pengesahan simpan tidak diterima daripada pelayan.');
      }

      await ensureMinProgressDuration(startedAt);
      const savedAt = formatSaveTime(res.timestamp);

      setStudentFeedback({
        status: 'success',
        detail: `${savedName}${savedKelas ? ` (${savedKelas})` : ''}${savedAt ? ` · Disahkan pada ${savedAt}` : ''}`,
      });
      showToast(isEdit ? 'Maklumat murid dikemaskini.' : 'Murid baharu ditambah.', 'success');
      setShowAddModal(false);
      setStudentForm(emptyStudent);
    } catch (err) {
      const errMsg = err?.message || 'Gagal menyimpan maklumat murid. Sila cuba semula.';
      setStudentFeedback({ status: 'error', message: errMsg });
      showToast(errMsg, 'error');
    } finally {
      setSavingStudent(false);
    }
  };

  const handleEditStudent = (s) => {
    setStudentForm({
      idMurid: s.ID_Murid,
      nama: s.Nama,
      kelas: s.Kelas,
      tahun: String(s.Tahun || ''),
      jantina: s.Jantina || 'L',
      unitBeruniform: s.Unit_Beruniform || '',
      kelabPersatuan: s.Kelab_Persatuan || '',
      sukanPermainan: s.Sukan_Permainan || '',
    });
    setStudentFeedback({ status: 'idle' });
    setShowAddModal(true);
  };

  const handleDeleteStudent = async (s) => {
    const ok = await confirm({
      title: 'Padam Rekod Murid?',
      message: `Padam murid "${s.Nama}" daripada senarai aktif?`,
      confirmLabel: 'Padam Murid',
      variant: 'danger',
    });
    if (!ok) return;
    setDeletingId(s.ID_Murid);
    try {
      await onSaveAction('deleteMurid', { id: s.ID_Murid });
      showToast(`Rekod ${s.Nama} dipadam.`, 'success');
    } catch (err) {
      showToast(err.message || 'Gagal memadam rekod murid.', 'error');
    } finally {
      setDeletingId('');
    }
  };

  const handleTestAndSaveUrl = async () => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setGasUrl('');
      if (DEFAULT_GAS_URL.trim()) {
        setUrlInput(DEFAULT_GAS_URL.trim());
        showToast('Tetapan pelayar dikosongkan — kembali kepada URL GAS lalai sekolah.', 'info');
      } else {
        showToast('URL GAS dikosongkan — bertukar ke Mod Demo.', 'info');
      }
      await onReload(true);
      return;
    }
    setTesting(true);
    try {
      await testGasConnection(trimmed);
      setGasUrl(trimmed);
      showToast('Sambungan Google Apps Script berjaya. Memuat data Google Sheets...', 'success');
      await onReload(true);
    } catch (err) {
      showToast(`Sambungan gagal: ${err.message}`, 'error');
    } finally {
      setTesting(false);
    }
  };

  const handleTestKehadiranSheet = async () => {
    const trimmed = kehadiranUrlInput.trim();
    if (!trimmed) {
      showToast('Sila tampal URL atau ID Google Sheets Kehadiran dahulu.', 'error');
      return;
    }
    setTestingKehadiran(true);
    setKehadiranTestInfo(null);
    try {
      const info = await testKehadiranSheetConnection(trimmed);
      setKehadiranTestInfo(info);
      showToast(
        `Berjaya! "${info.sheetName}" disahkan (${info.unitCount} unit, ${info.executedSessions} sesi direkod).`,
        'success'
      );
    } catch (err) {
      showToast(err?.message || 'Gagal menguji pautan Google Sheets Kehadiran.', 'error');
    } finally {
      setTestingKehadiran(false);
    }
  };

  const handleSaveKehadiranSheetUrl = async () => {
    if (savingKehadiranUrl) return;
    const trimmed = kehadiranUrlInput.trim();
    setSavingKehadiranUrl(true);
    try {
      await onSaveAction('saveTetapan', { data: { kehadiran_sheet_url: trimmed } });
      setKehadiranTestInfo(null);
      showToast(
        trimmed
          ? 'Pautan Google Sheets Kehadiran berjaya disimpan & disegerakkan ke Dashboard.'
          : 'Pautan Google Sheets Kehadiran dikosongkan.',
        'success'
      );
    } catch (err) {
      showToast(err?.message || 'Gagal menyimpan pautan Google Sheets Kehadiran.', 'error');
    } finally {
      setSavingKehadiranUrl(false);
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

      setSchoolFeedback({
        status: 'success',
        detail: `Sesi ${schoolForm.sesi || SCHOOL_INFO.sesi}${savedAt ? ` · Disahkan pada ${savedAt}` : ''}`,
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
    if (next === PORTAL_PASSCODE) {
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

  const handleSignatureUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSavingSign(true);
    try {
      const dataUrl = await readTransparentPng(file);
      setGbSignatureDataUrl(dataUrl);
      setGbSign(dataUrl);
      await onSaveAction('saveTetapan', { data: { gb_signature_dataurl: dataUrl } });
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
    setSavingSign(true);
    try {
      setGbSignatureDataUrl('');
      setGbSign('');
      await onSaveAction('saveTetapan', { data: { gb_signature_dataurl: '' } });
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
    resetDemoDb();
    await onReload(true);
    showToast('Data Mod Demo telah diset semula.', 'success');
  };

  const collectFullYearAttendanceData = async () => {
    if (fullYearCacheRef.current) return fullYearCacheRef.current;

    const allSessions = [];
    const allMatrixRows = [];
    let completed = 0;
    setFullYearProgress(0);

    // Kumpul matriks 16 unit secara berkelompok (4 selari) agar pantas & selamat bagi had GAS
    const queue = [...UNITS];
    const worker = async () => {
      while (queue.length > 0) {
        const u = queue.shift();
        if (!u) return;
        const data = await fetchUnitAttendance(u.nama, false, db);
        if (Array.isArray(data?.sessions)) allSessions.push(...data.sessions);
        if (Array.isArray(data?.matrix) && data.matrix.length > 0) {
          allMatrixRows.push(...data.matrix);
        } else {
          // Jatuh balik senarai ahli unit daripada pangkalan data induk jika tab masih kosong
          (db.murid || [])
            .filter(
              (m) =>
                m.Unit_Beruniform === u.nama ||
                m.Kelab_Persatuan === u.nama ||
                m.Sukan_Permainan === u.nama
            )
            .forEach((m) => {
              allMatrixRows.push({
                Key_ID: `${m.ID_Murid}__${u.nama}`,
                ID_Murid: m.ID_Murid,
                Nama: m.Nama,
                Kelas: m.Kelas,
                Kategori: u.kategori,
                Unit: u.nama,
                Jumlah_Hadir: 0,
                Jumlah_Sesi: 0,
              });
            });
        }
        completed++;
        setFullYearProgress(completed);
      }
    };

    await Promise.all(Array.from({ length: 4 }, () => worker()));
    const result = { allSessions, allMatrixRows };
    fullYearCacheRef.current = result;
    return result;
  };

  const handleFullYearExport = async (type) => {
    if (exportingFullYear) return;
    const popup = prepareIframeDownloadPopup();
    setExportingFullYear(type);
    try {
      const { allSessions, allMatrixRows } = await collectFullYearAttendanceData();
      const sesi = tetapan.sesi || '2027';
      if (type === 'pdf') {
        await exportAttendanceFullYearPdf(UNITS, allSessions, allMatrixRows, db.tetapan, popup);
      } else {
        await exportAttendanceFullYearExcel(
          `Kehadiran_Penuh_Koku_SKSJ_${sesi}`,
          UNITS,
          allMatrixRows,
          allSessions,
          minP,
          popup
        );
      }
      showToast(
        `Eksport ${type === 'pdf' ? 'PDF' : 'Excel'} Penuh 16 Unit berjaya dijana.`,
        'success'
      );
    } catch (err) {
      try {
        popup?.close();
      } catch {}
      showToast(err?.message || 'Gagal menjana eksport penuh 16 unit.', 'error');
    } finally {
      setExportingFullYear('');
      setFullYearProgress(0);
    }
  };

  // Gate: Require separate Admin password before entering Tetapan Sistem
  if (!adminUnlocked) {
    return (
      <div className="py-8 sm:py-14 flex items-center justify-center">
        <div className="w-full max-w-[400px] k-card overflow-hidden">
          <div className="h-1.5 w-full flex">
            <div className="w-1/2 bg-[#a91d26]" />
            <div className="w-1/2 bg-[#d4a017]" />
          </div>

          <div className="p-7 sm:p-8 space-y-6">
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#fdf2f3] border border-[#f5cfd3] flex items-center justify-center text-[#a91d26] shadow-2xs">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <div>
                <div className="k-eyebrow">Akses Terhad · Admin</div>
                <h2 className="font-display text-xl font-extrabold text-slate-950 tracking-tight mt-1">
                  Tetapan Sistem
                </h2>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Masukkan kata laluan Admin untuk mengurus senarai murid dan konfigurasi portal.
                </p>
              </div>
            </div>

            <form onSubmit={handleUnlockSubmit} className="space-y-4">
              <div>
                <label htmlFor="admin-passcode" className="k-label text-center">
                  Kata Laluan Admin
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-passcode"
                    type={showAdminPin ? 'text' : 'password'}
                    autoComplete="off"
                    autoFocus={!isEmbeddedInIframe()}
                    value={adminPin}
                    onChange={(e) => {
                      setAdminPin(e.target.value);
                      if (adminError) setAdminError('');
                    }}
                    placeholder="Kata laluan Admin"
                    className={`k-input pl-10 pr-10 py-2.5 text-center text-sm font-semibold tracking-wider ${
                      adminError ? 'border-[#a91d26] ring-2 ring-[#a91d26]/10' : ''
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPin((v) => !v)}
                    aria-label={showAdminPin ? 'Sembunyi kata laluan' : 'Papar kata laluan'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showAdminPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {adminError && (
                  <p className="text-xs font-medium text-[#a91d26] text-center mt-2">{adminError}</p>
                )}
              </div>

              <button type="submit" disabled={verifyingAdmin} className="k-btn-primary w-full py-2.5 text-sm">
                <span>{verifyingAdmin ? 'Mengesahkan...' : 'Masuk Mod Admin'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>

          <div className="px-6 py-3 bg-slate-50/90 border-t border-slate-100 text-center text-[11px] text-slate-400">
            Hanya Pentadbir Kokurikulum dibenarkan mengubah data induk.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Admin Header & Sub-Tab Strip */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="k-eyebrow">Mod Admin · Sistem &amp; Tetapan</div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              title={mode === 'live' ? 'Sambungan aktif' : 'Mod Demo Tempatan'}
              className="inline-flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full bg-white border border-slate-200 text-slate-700 shadow-xs"
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  mode === 'live' ? 'bg-emerald-500 ring-2 ring-emerald-100' : 'bg-[#c99716]'
                }`}
              />
              {mode !== 'live' && <span>Mod Demo Tempatan</span>}
            </span>

            <button
              type="button"
              onClick={handleLockAdmin}
              className="k-btn-secondary text-xs py-1.5 px-3"
            >
              <Lock className="w-3.5 h-3.5 text-slate-500" />
              <span>Kunci Admin</span>
            </button>
          </div>
        </div>

        {/* Clean Pill Tab Strip (flex-wrap for 360px/390px mobile without right-edge clipping) */}
        <div className="flex flex-wrap items-center gap-2 pb-1">
          {[
            { id: 'murid', label: 'Pengurusan Murid', icon: Users, count: students.length },
            { id: 'sistem', label: 'Konfigurasi Portal', icon: Settings },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`min-h-[44px] sm:min-h-0 px-3.5 py-2 rounded-xl text-xs sm:text-[13px] whitespace-nowrap transition cursor-pointer inline-flex items-center gap-2 border ${
                  active
                    ? 'bg-[#a91d26] text-white border-[#a91d26] font-semibold shadow-xs'
                    : 'bg-white text-slate-600 border-slate-200/90 hover:bg-slate-50 hover:text-slate-950 font-medium'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-white' : 'text-slate-400'}`} />
                <span>{t.label}</span>
                {typeof t.count === 'number' && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: PENGURUSAN MURID (ADMIN ONLY — ADD / EDIT / DELETE) */}
      {activeTab === 'murid' && (
        <section className="k-card overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-slate-100 space-y-3.5">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-bold text-[16px] text-slate-950">Pengurusan senarai murid</h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#fdf2f3] text-[#a91d26] text-xs font-bold tabular-nums">
                  {filteredStudents.length}
                </span>
                <span className="text-xs text-slate-400 tabular-nums ml-1">
                  L: {filteredStudents.filter((m) => m.Jantina === 'L').length} · P:{' '}
                  {filteredStudents.filter((m) => m.Jantina === 'P').length}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* View Mode Switcher */}
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50/80 p-0.5">
                  {[
                    { id: 'semua', label: 'Semua' },
                    { id: 'kelas', label: 'Ikut Kelas' },
                    { id: 'unit', label: 'Ikut Unit' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setViewMode(m.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        viewMode === m.id
                          ? 'bg-[#a91d26] text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {/* Search Input */}
                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari nama, kelas atau unit..."
                    className="k-input pl-8 py-1.5 text-xs"
                  />
                </div>

                {/* Admin Add Student CTA */}
                <button
                  type="button"
                  onClick={() => {
                    setStudentForm(emptyStudent);
                    setStudentFeedback({ status: 'idle' });
                    setShowAddModal(true);
                  }}
                  className="k-btn-primary text-xs py-2 px-3.5 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Murid</span>
                </button>
              </div>
            </div>

            {/* Conditional Sub-Filters (Kelas / Unit) */}
            {viewMode === 'kelas' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 max-w-xl">
                <div>
                  <label className="k-label">Tahun</label>
                  <select
                    value={selectedTahun}
                    onChange={(e) => {
                      setSelectedTahun(e.target.value);
                      setSelectedKelas('Semua');
                    }}
                    className="k-input py-1.5 text-xs"
                  >
                    <option value="Semua">Semua Tahun (4, 5 &amp; 6)</option>
                    {tahunList.map((t) => (
                      <option key={t} value={t}>
                        Tahun {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="k-label">Kelas</label>
                  <select
                    value={selectedKelas}
                    onChange={(e) => setSelectedKelas(e.target.value)}
                    className="k-input py-1.5 text-xs"
                  >
                    <option value="Semua">Semua Kelas</option>
                    {kelasList
                      .filter((k) => selectedTahun === 'Semua' || k.startsWith(selectedTahun))
                      .map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            )}

            {viewMode === 'unit' && (
              <div className="pt-2 border-t border-slate-100 max-w-md">
                <label className="k-label">Unit Kokurikulum</label>
                <select
                  value={selectedUnit}
                  onChange={(e) => setSelectedUnit(e.target.value)}
                  className="k-input py-1.5 text-xs font-semibold"
                >
                  {['Unit Beruniform', 'Kelab & Persatuan', 'Sukan & Permainan'].map((cat) => (
                    <optgroup key={cat} label={cat}>
                      {UNITS.filter((u) => u.kategori === cat).map((u) => (
                        <option key={u.id} value={u.nama}>
                          {u.nama}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
            )}

            {!showAddModal && studentFeedback.status === 'success' && (
              <SaveFeedbackBanner
                status="success"
                successTitle="Maklumat murid berjaya disimpan"
                successDetail={studentFeedback.detail}
              />
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-[13.5px]">
              <thead className="bg-slate-50/90 text-slate-500 text-[11px] uppercase tracking-[0.06em] border-b border-slate-200/80">
                <tr>
                  <th className="py-3.5 px-5 text-left w-12 font-semibold">Bil</th>
                  <th className="py-3.5 px-3 text-left font-semibold">Nama Murid</th>
                  <th className="py-3.5 px-3 text-left font-semibold">Kelas</th>
                  <th className="py-3.5 px-2 text-center font-semibold">Jantina</th>
                  <th className="py-3.5 px-3 text-left font-semibold">Unit Beruniform</th>
                  <th className="py-3.5 px-3 text-left font-semibold">Kelab &amp; Persatuan</th>
                  <th className="py-3.5 px-3 text-left font-semibold">Sukan &amp; Permainan</th>
                  <th className="py-3.5 px-5 text-right font-semibold">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-500">
                      Tiada murid ditemui bagi tapisan ini.
                    </td>
                  </tr>
                ) : (
                  pagedStudents.map((s, idx) => (
                    <tr key={s.ID_Murid} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-5 text-slate-400 tabular-nums">
                        {(safeStudentPage - 1) * PAGE_SIZE + idx + 1}
                      </td>
                      <td className="py-3.5 px-3 font-medium text-slate-900">{s.Nama}</td>
                      <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap">{s.Kelas}</td>
                      <td className="py-3.5 px-2 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            s.Jantina === 'L'
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-[#fdf2f3] text-[#a91d26]'
                          }`}
                        >
                          {s.Jantina === 'L' ? 'Lelaki' : s.Jantina === 'P' ? 'Perempuan' : s.Jantina}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-slate-700">{s.Unit_Beruniform || '—'}</td>
                      <td className="py-3.5 px-3 text-slate-700">{s.Kelab_Persatuan || '—'}</td>
                      <td className="py-3.5 px-3 text-slate-700">{s.Sukan_Permainan || '—'}</td>
                      <td className="py-3 px-5 text-right whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          onClick={() => handleEditStudent(s)}
                          className="px-2 py-1.5 rounded-lg text-xs font-semibold text-[#a91d26] hover:bg-[#fdf2f3] transition cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === s.ID_Murid}
                          onClick={() => handleDeleteStudent(s)}
                          className="px-2 py-1.5 rounded-lg text-xs font-semibold text-rose-700/80 hover:bg-rose-50 hover:text-red-700 transition cursor-pointer disabled:opacity-50"
                        >
                          {deletingId === s.ID_Murid ? 'Memadam...' : 'Padam'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalStudentPages > 1 && (
            <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/60 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span className="tabular-nums">
                Memaparkan {(safeStudentPage - 1) * PAGE_SIZE + 1}–
                {Math.min(safeStudentPage * PAGE_SIZE, filteredStudents.length)} daripada{' '}
                {filteredStudents.length} murid
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeStudentPage <= 1}
                  onClick={() => setStudentPage((p) => Math.max(1, p - 1))}
                  className="k-btn-secondary py-1 px-2.5 text-xs"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Sebelum</span>
                </button>
                <span className="px-2 font-semibold tabular-nums">
                  {safeStudentPage} / {totalStudentPages}
                </span>
                <button
                  type="button"
                  disabled={safeStudentPage >= totalStudentPages}
                  onClick={() => setStudentPage((p) => Math.min(totalStudentPages, p + 1))}
                  className="k-btn-secondary py-1 px-2.5 text-xs"
                >
                  <span>Seterusnya</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: KONFIGURASI PORTAL */}
      {activeTab === 'sistem' && (
        <div className="space-y-6 max-w-4xl">
          {/* Eksport Penuh Kehadiran Hujung Tahun (Semua 16 Unit — Admin Sahaja) */}
          <section className="k-card p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Admin Sahaja · Laporan Kehadiran
                </div>
                <h2 className="font-bold text-[15px] text-slate-950">
                  Eksport Penuh Hujung Tahun (Semua 16 Unit)
                </h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Gabungkan rumusan dan matriks kehadiran kesemua 16 unit kokurikulum dalam 1 fail PDF atau Excel rasmi.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={Boolean(exportingFullYear)}
                  onClick={() => handleFullYearExport('pdf')}
                  className="k-btn-primary min-h-[44px] text-xs py-2.5 px-3.5"
                >
                  {exportingFullYear === 'pdf' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {exportingFullYear === 'pdf'
                      ? `Menjana PDF (${fullYearProgress}/${UNITS.length})...`
                      : 'PDF Penuh 16 Unit'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(exportingFullYear)}
                  onClick={() => handleFullYearExport('excel')}
                  className="k-btn-secondary min-h-[44px] text-xs py-2.5 px-3.5"
                >
                  {exportingFullYear === 'excel' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
                  ) : (
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                  )}
                  <span>
                    {exportingFullYear === 'excel'
                      ? `Menjana Excel (${fullYearProgress}/${UNITS.length})...`
                      : 'Excel Penuh 16 Unit'}
                  </span>
                </button>
              </div>
            </div>
          </section>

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
                type="url"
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
                  <code className="font-mono bg-white px-1 rounded border border-slate-200">
                    gas/Code.gs
                  </code>{' '}
                  dan simpan.
                </li>
                <li>
                  Pilih fungsi{' '}
                  <code className="font-mono bg-white px-1 rounded border border-slate-200">
                    setupDatabase
                  </code>{' '}
                  dan klik <strong>Run</strong> (sekali sahaja untuk membina 10 tab automatik).
                </li>
                <li>
                  Klik <strong>Deploy → New deployment → Web app</strong> (Execute as: <em>Me</em>,
                  Who has access: <em>Anyone</em>).
                </li>
                <li>
                  Salin Web App URL (<code className="font-mono">/exec</code>) ke kotak di atas atau
                  tetapkan dalam{' '}
                  <code className="font-mono bg-white px-1 rounded border border-slate-200">
                    src/config/appConfig.js
                  </code>
                  .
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

          {/* External Attendance Google Sheets Connection (Hybrid Mode) */}
          <section className="k-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-bold text-[15px] text-slate-950 flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                  <span>Pautan Google Sheets Kehadiran (Mod Hybrid)</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Guru menanda kehadiran (checkbox P1–P15 + pemicu Hadir Semua) di Google Sheets ini; Dashboard,
                  Status Unit, RPH &amp; Tab Kehadiran (View-Only) menarik data terus daripadanya.
                </p>
              </div>
              {db.kehadiranMeta?.connected && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Aktif · {db.kehadiranMeta.sheetName || 'Disambung'}
                </span>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={kehadiranUrlInput}
                onChange={(e) => setKehadiranUrlInput(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/.../edit atau ID fail"
                className="k-input font-mono text-xs flex-1"
              />
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={testingKehadiran || savingKehadiranUrl}
                  onClick={handleTestKehadiranSheet}
                  className="k-btn-secondary text-xs"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${testingKehadiran ? 'animate-spin' : ''}`} />
                  <span>{testingKehadiran ? 'Menguji...' : 'Uji Pautan'}</span>
                </button>
                <button
                  type="button"
                  disabled={savingKehadiranUrl || testingKehadiran}
                  onClick={handleSaveKehadiranSheetUrl}
                  className="k-btn-primary text-xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingKehadiranUrl ? 'Menyimpan...' : 'Simpan'}</span>
                </button>
              </div>
            </div>

            {kehadiranTestInfo && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs text-emerald-950 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Disahkan: <strong>{kehadiranTestInfo.sheetName}</strong> · {kehadiranTestInfo.unitCount} unit
                  ditemui · {kehadiranTestInfo.executedSessions} sesi direkod · Takwim:{' '}
                  {kehadiranTestInfo.hasTakwim ? 'Ada' : 'Tiada'}. Klik <strong>Simpan</strong> untuk aktifkan.
                </span>
                <a
                  href={kehadiranTestInfo.sheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-emerald-800 hover:underline inline-flex items-center gap-1"
                >
                  <span>Buka Sheets</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}

            <div className="p-4 rounded-xl bg-slate-50/90 border border-slate-200/80 text-xs text-slate-600 space-y-1.5 leading-relaxed">
              <div className="font-semibold text-slate-900">
                Langkah Jana Buku Kerja Google Sheets Kehadiran (16 Unit + Takwim):
              </div>
              <ol className="list-decimal pl-4 space-y-1">
                <li>
                  Cipta 1 fail Google Sheets baharu (cth: <strong>KOKU360_KEHADIRAN_SKSJ_2027</strong>) menggunakan
                  akaun Google yang sama dengan Sheets Induk.
                </li>
                <li>
                  Buka <strong>Extensions → Apps Script</strong>, tampal keseluruhan kod daripada{' '}
                  <code className="font-mono bg-white px-1 rounded border border-slate-200">
                    gas/KehadiranSheet.gs
                  </code>{' '}
                  dan simpan.
                </li>
                <li>
                  Jalankan fungsi{' '}
                  <code className="font-mono bg-white px-1 rounded border border-slate-200">
                    setupKehadiranWorkbook
                  </code>{' '}
                  (bina 16 tab unit + TAKWIM + DASHBOARD + RINGKASAN_SESI), kemudian jalankan{' '}
                  <code className="font-mono bg-white px-1 rounded border border-slate-200">
                    syncMuridFromMaster
                  </code>{' '}
                  untuk tarik senarai murid induk.
                </li>
                <li>
                  Salin URL fail Google Sheets Kehadiran tersebut ke kotak di atas, klik <strong>Uji Pautan</strong>{' '}
                  dan <strong>Simpan</strong>!
                </li>
              </ol>
            </div>
          </section>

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
                <label className="k-label">Nama Sekolah</label>
                <input
                  type="text"
                  value={schoolForm.nama_sekolah}
                  onChange={(e) => setSchoolForm({ ...schoolForm, nama_sekolah: e.target.value })}
                  className="k-input"
                />
              </div>
              <div>
                <label className="k-label">Alamat Rasmi</label>
                <input
                  type="text"
                  value={schoolForm.alamat_sekolah}
                  onChange={(e) => setSchoolForm({ ...schoolForm, alamat_sekolah: e.target.value })}
                  className="k-input"
                />
              </div>
              <div>
                <label className="k-label">Penandatangan E-Sijil (Guru Besar)</label>
                <input
                  type="text"
                  value={schoolForm.guru_besar}
                  onChange={(e) => setSchoolForm({ ...schoolForm, guru_besar: e.target.value })}
                  className="k-input font-medium"
                />
              </div>
              <div>
                <label className="k-label">Pengesahan Semua Laporan (PK Kokurikulum)</label>
                <input
                  type="text"
                  value={schoolForm.pk_koku}
                  onChange={(e) => setSchoolForm({ ...schoolForm, pk_koku: e.target.value })}
                  className="k-input font-medium"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:col-span-2">
                <div>
                  <label className="k-label">Sesi Aktif</label>
                  <input
                    type="text"
                    value={schoolForm.sesi}
                    onChange={(e) => setSchoolForm({ ...schoolForm, sesi: e.target.value })}
                    className="k-input"
                  />
                </div>
                <div>
                  <label className="k-label">Min Perjumpaan</label>
                  <input
                    type="number"
                    min={1}
                    max={15}
                    value={schoolForm.min_perjumpaan}
                    onChange={(e) => setSchoolForm({ ...schoolForm, min_perjumpaan: e.target.value })}
                    className="k-input"
                  />
                </div>
                <div>
                  <label className="k-label">Maks Perjumpaan (Maks 15)</label>
                  <input
                    type="number"
                    min={12}
                    max={15}
                    value={schoolForm.max_perjumpaan}
                    onChange={(e) => setSchoolForm({ ...schoolForm, max_perjumpaan: e.target.value })}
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
              <label className={`k-btn-secondary text-xs py-1.5 ${savingSign ? 'opacity-60 pointer-events-none' : ''}`}>
                <Upload className="w-3.5 h-3.5 text-slate-500" />
                <span>{savingSign ? 'Menyimpan...' : 'Muat Naik PNG Tandatangan'}</span>
                <input type="file" accept="image/png" disabled={savingSign} onChange={handleSignatureUpload} className="hidden" />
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
                <label className="k-label">Kata Laluan Semasa</label>
                <input
                  type={showPassFields ? 'text' : 'password'}
                  required
                  autoComplete="off"
                  value={passForm.currentPass}
                  onChange={(e) => setPassForm({ ...passForm, currentPass: e.target.value })}
                  className="k-input"
                />
              </div>
              <div>
                <label className="k-label">Kata Laluan Baharu</label>
                <input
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
                <label className="k-label">Sahkan Kata Laluan</label>
                <input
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
        </div>
      )}

      {/* Add/Edit Student Modal (Admin Only) */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
          onClick={() => !savingStudent && setShowAddModal(false)}
        >
          <form
            onSubmit={handleSaveStudent}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <h3 className="font-bold text-[15px] text-slate-950">
                {studentForm.idMurid ? 'Kemaskini Maklumat Murid' : 'Tambah Murid Baharu'}
              </h3>
              <button
                type="button"
                disabled={savingStudent}
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
              <div>
                <label className="k-label">Nama Penuh Murid *</label>
                <input
                  type="text"
                  required
                  value={studentForm.nama}
                  onChange={(e) => setStudentForm({ ...studentForm, nama: e.target.value })}
                  className="k-input"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="k-label">Kelas *</label>
                  <input
                    type="text"
                    required
                    list="admin-kelas-list"
                    value={studentForm.kelas}
                    onChange={(e) => {
                      const val = e.target.value;
                      const autoTahun = (val.match(/^[456]/) || [''])[0];
                      setStudentForm((prev) => ({
                        ...prev,
                        kelas: val,
                        tahun: autoTahun || prev.tahun,
                      }));
                    }}
                    className="k-input"
                  />
                  <datalist id="admin-kelas-list">
                    {kelasList.map((k) => (
                      <option key={k} value={k} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="k-label">Tahun</label>
                  <select
                    value={studentForm.tahun}
                    onChange={(e) => setStudentForm({ ...studentForm, tahun: e.target.value })}
                    className="k-input"
                  >
                    <option value="4">4</option>
                    <option value="5">5</option>
                    <option value="6">6</option>
                  </select>
                </div>
                <div>
                  <label className="k-label">Jantina</label>
                  <select
                    value={studentForm.jantina}
                    onChange={(e) => setStudentForm({ ...studentForm, jantina: e.target.value })}
                    className="k-input"
                  >
                    <option value="L">L</option>
                    <option value="P">P</option>
                  </select>
                </div>
              </div>
              {[
                { key: 'unitBeruniform', label: 'Unit Beruniform', cat: 'Unit Beruniform' },
                { key: 'kelabPersatuan', label: 'Kelab & Persatuan', cat: 'Kelab & Persatuan' },
                { key: 'sukanPermainan', label: 'Sukan & Permainan', cat: 'Sukan & Permainan' },
              ].map((cfg) => (
                <div key={cfg.key}>
                  <label className="k-label">{cfg.label}</label>
                  <select
                    value={studentForm[cfg.key]}
                    onChange={(e) => setStudentForm({ ...studentForm, [cfg.key]: e.target.value })}
                    className="k-input"
                  >
                    <option value="">-- Tiada --</option>
                    {UNITS.filter((u) => u.kategori === cfg.cat).map((u) => (
                      <option key={u.id} value={u.nama}>
                        {u.nama}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
              {studentFeedback.status !== 'idle' && (
                <SaveFeedbackBanner
                  status={studentFeedback.status}
                  savingTitle="Sedang menyimpan maklumat murid..."
                  savingDesc="Menghantar rekod murid ke Google Sheets dan menunggu pengesahan simpanan."
                  successTitle="Maklumat murid berjaya disimpan"
                  successDetail={studentFeedback.detail}
                  errorMessage={studentFeedback.message}
                />
              )}
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end gap-2 shrink-0">
              <button
                type="button"
                disabled={savingStudent}
                onClick={() => setShowAddModal(false)}
                className="k-btn-secondary"
              >
                Batal
              </button>
              <SaveSubmitButton
                saving={savingStudent}
                isError={studentFeedback.status === 'error'}
                label="Simpan"
                className="k-btn-primary"
              />
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
