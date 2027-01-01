import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  GraduationCap,
  Info,
  LayoutDashboard,
  Loader2,
  Lock,
  Menu,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { fetchBootstrap, fetchTahun3Bootstrap, isLiveMode, postAction } from './services/api';
import {
  isAdminUnlocked,
  isPortalUnlocked,
  setAdminUnlocked,
  setPortalUnlocked,
} from './config/appConfig';
import { SCHOOL_INFO } from './data/sksjData';
import { isEmbeddedInIframe, isWhatsAppOrInAppBrowser } from './utils/downloadHelper';
import { useConfirm } from './components/ConfirmDialog';
import ErrorBoundary from './components/ErrorBoundary';
import AccessGate from './components/AccessGate';

const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const KehadiranPage = lazy(() => import('./pages/KehadiranPage'));
const RphPage = lazy(() => import('./pages/RphPage'));
const KokuTahun3Page = lazy(() => import('./pages/KokuTahun3Page'));
const FailDigitalPage = lazy(() => import('./pages/FailDigitalPage'));
const BorangDigitalPage = lazy(() => import('./pages/BorangDigitalPage'));
const SenaraiMuridPage = lazy(() => import('./pages/SenaraiMuridPage'));
const StatusUnitPage = lazy(() => import('./pages/StatusUnitPage'));
const TetapanPage = lazy(() => import('./pages/TetapanPage'));

const NAV_GROUPS = [
  {
    label: 'Utama',
    items: [
      { id: 'utama', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'status', label: 'Status Unit', icon: BarChart3 },
    ],
  },
  {
    label: 'Pengurusan Mingguan',
    items: [
      { id: 'kehadiran', label: 'Kehadiran', icon: ClipboardCheck },
      { id: 'rph', label: 'RPH & Laporan', icon: BookOpen },
      { id: 'tahun3', label: 'Koku Tahun 3', icon: GraduationCap },
    ],
  },
  {
    label: 'Dokumentasi & Rekod',
    items: [
      { id: 'murid', label: 'Senarai Murid', icon: Users },
      { id: 'fail', label: 'Fail Digital', icon: FolderOpen },
      { id: 'borang', label: 'Borang & E-Sijil', icon: FileSpreadsheet },
    ],
  },
  {
    label: 'Sistem',
    items: [{ id: 'tetapan', label: 'Tetapan', icon: Settings }],
  },
];

const PAGE_LABELS = {
  utama: 'Dashboard',
  status: 'Status Unit',
  kehadiran: 'Kehadiran',
  rph: 'RPH & Laporan',
  tahun3: 'Koku Tahun 3',
  fail: 'Fail Digital',
  borang: 'Borang & E-Sijil',
  murid: 'Senarai Murid',
  tetapan: 'Tetapan Sistem',
};

function readPageFromHash() {
  try {
    const raw = String(window.location.hash || '').replace(/^#\/?/, '').trim();
    if (raw && Object.prototype.hasOwnProperty.call(PAGE_LABELS, raw)) {
      return raw;
    }
  } catch {}
  return 'utama';
}

function writePageHash(targetPage) {
  try {
    const nextHash = `#${targetPage}`;
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash);
    }
  } catch {
    try {
      window.location.hash = targetPage;
    } catch {}
  }
}

export default function App() {
  const confirm = useConfirm();
  const [unlocked, setUnlocked] = useState(() => isPortalUnlocked());
  const [adminUnlocked, setAdminUnlockedState] = useState(() => isAdminUnlocked());
  const [page, setPage] = useState(() => readPageFromHash());
  const [focusedUnit, setFocusedUnit] = useState('');
  const [db, setDb] = useState(null);
  const [t3Db, setT3Db] = useState(null);
  const [loadingT3, setLoadingT3] = useState(false);
  const [mode, setMode] = useState(() => (isLiveMode() ? 'connecting' : 'demo'));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [sidebarRefreshSeq, setSidebarRefreshSeq] = useState(0);
  const [toast, setToast] = useState(null);
  const [errorResetSeq, setErrorResetSeq] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [waBannerDismissed, setWaBannerDismissed] = useState(false);
  const hasUnsavedChangesRef = useRef(false);
  const hasLoadedRef = useRef(false);
  const hasLoadedT3Ref = useRef(false);
  const pageRef = useRef(page);

  useEffect(() => {
    pageRef.current = page;
  }, [page]);

  const handleDirtyChange = useCallback((dirty) => {
    hasUnsavedChangesRef.current = Boolean(dirty);
  }, []);

  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (!hasUnsavedChangesRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  const loadData = useCallback(
    async (fresh = false) => {
      try {
        if (hasLoadedRef.current) setRefreshing(true);
        else setLoading(true);
        setLoadError('');
        const res = await fetchBootstrap(fresh);
        hasLoadedRef.current = true;
        setMode(res.mode);
        setDb(res.data);
        return res.data;
      } catch (err) {
        const msg = err.message || 'Gagal memuatkan data portal.';
        if (String(msg).toLowerCase().includes('kod laluan portal tidak sah')) {
          setPortalUnlocked(false);
          setAdminUnlocked(false);
          setUnlocked(false);
          setAdminUnlockedState(false);
          hasLoadedRef.current = false;
          hasLoadedT3Ref.current = false;
          setDb(null);
          setT3Db(null);
          return null;
        }
        if (!hasLoadedRef.current) setLoadError(msg);
        showToast(msg, 'error');
        return null;
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [showToast]
  );

  const loadTahun3Data = useCallback(
    async (fresh = false) => {
      try {
        setLoadingT3(true);
        const res = await fetchTahun3Bootstrap(fresh);
        hasLoadedT3Ref.current = true;
        setT3Db(res.data);
        return res.data;
      } catch (err) {
        showToast(err.message || 'Gagal memuatkan data Koku Tahun 3.', 'error');
        return null;
      } finally {
        setLoadingT3(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (!unlocked) return;
    loadData(false);
  }, [unlocked, loadData]);

  useEffect(() => {
    if (!unlocked) return;
    const needsT3 = page === 'tahun3' || (page === 'tetapan' && adminUnlocked);
    if (needsT3 && !hasLoadedT3Ref.current) {
      loadTahun3Data(false);
    }
  }, [unlocked, page, adminUnlocked, loadTahun3Data]);

  const handleUnlock = (passcode = '') => {
    setPortalUnlocked(true, passcode);
    setUnlocked(true);
  };

  const handleLock = async () => {
    if (!(await confirmLeaveIfDirty())) return;
    setPortalUnlocked(false);
    setAdminUnlocked(false);
    setUnlocked(false);
    setAdminUnlockedState(false);
    setMobileMenuOpen(false);
    setPage('utama');
    writePageHash('utama');
    setFocusedUnit('');
    setDb(null);
    setT3Db(null);
    setLoadError('');
    hasLoadedRef.current = false;
    hasLoadedT3Ref.current = false;
  };

  const handleAdminUnlock = (adminPasscode = '') => {
    setAdminUnlocked(true, adminPasscode);
    setAdminUnlockedState(true);
  };

  const handleAdminLock = () => {
    setAdminUnlocked(false);
    setAdminUnlockedState(false);
  };

  const confirmLeaveIfDirty = useCallback(async () => {
    if (!hasUnsavedChangesRef.current) return true;
    const ok = await confirm({
      title: 'Perubahan Belum Disimpan',
      message: 'Anda mempunyai borang yang belum disimpan. Keluar daripada halaman ini tanpa menyimpan?',
      confirmLabel: 'Keluar Tanpa Simpan',
      cancelLabel: 'Kembali ke Borang',
      variant: 'warning',
    });
    if (ok) hasUnsavedChangesRef.current = false;
    return ok;
  }, [confirm]);

  // Segerakkan navigasi butang Back/Forward pelayar melalui hash URL (#kehadiran, #rph, dll.)
  useEffect(() => {
    if (!unlocked) return;
    const onHashChange = async () => {
      const target = readPageFromHash();
      if (target === pageRef.current) return;
      if (!(await confirmLeaveIfDirty())) {
        try {
          window.history.replaceState(null, '', `#${pageRef.current}`);
        } catch {}
        return;
      }
      setFocusedUnit('');
      setPage(target);
      setMobileMenuOpen(false);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [unlocked, confirmLeaveIfDirty]);

  const handleOpenUnitAction = async (targetPage, unitName) => {
    if (targetPage !== page && !(await confirmLeaveIfDirty())) return;
    setFocusedUnit(unitName);
    setPage(targetPage);
    writePageHash(targetPage);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = async (targetPage) => {
    if (targetPage === page) {
      setMobileMenuOpen(false);
      return;
    }
    if (!(await confirmLeaveIfDirty())) return;
    setFocusedUnit('');
    setPage(targetPage);
    writePageHash(targetPage);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveAction = async (action, payload) => {
    const res = await postAction(action, payload);
    if (!res || res.ok !== true) {
      throw new Error(res?.error || 'Pengesahan simpan tidak diterima daripada pelayan.');
    }

    const isTahun3Action =
      action === 'saveRphTahun3' ||
      action === 'deleteRphTahun3' ||
      action === 'saveMuridTahun3' ||
      action === 'deleteMuridTahun3' ||
      action === 'importMuridTahun3Bulk';

    if (isTahun3Action) {
      if (res.tahun3Data) {
        setT3Db(res.tahun3Data);
      } else {
        await loadTahun3Data(false);
      }
      return res;
    }

    if (res.data) {
      setDb(res.data);
    } else {
      // doPost GAS sudah membersihkan cache; muat dengan fresh=false supaya bacaan pertama terus mengisi cache untuk guru lain
      await loadData(false);
    }

    if (
      action === 'saveTetapan' &&
      hasLoadedT3Ref.current &&
      payload?.data &&
      (Object.prototype.hasOwnProperty.call(payload.data, 'kehadiran_t3_sheet_url') ||
        Object.prototype.hasOwnProperty.call(payload.data, 'kehadiran_t3_sheet_id') ||
        Object.prototype.hasOwnProperty.call(payload.data, 'kehadiran_sheet_url'))
    ) {
      await loadTahun3Data(true);
    }
    return res;
  };

  if (!unlocked) {
    return <AccessGate onUnlock={handleUnlock} />;
  }

  const sesi = db?.tetapan?.sesi || SCHOOL_INFO.sesi;
  const inIframe = isEmbeddedInIframe();
  const isInAppWebView = isWhatsAppOrInAppBrowser();

  const renderSidebarNav = () => (
    <div className="flex flex-col h-full bg-[#141c2b] text-slate-200 select-none">
      {/* Brand Header */}
      <div className="px-4 pt-5 pb-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => handleNavigate('utama')}
          className="flex items-center gap-3 text-left cursor-pointer min-w-0 group"
        >
          <div className="w-10 h-10 rounded-xl bg-white p-1 shadow-sm ring-1 ring-white/15 flex items-center justify-center shrink-0">
            <img
              src="./assets/logo_sksj.png"
              alt="Logo SK Subang Jaya"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="font-display font-extrabold text-[18px] leading-none tracking-tight flex items-baseline">
              <span className="text-white">koku</span>
              <span className="text-[#f2c14e]">360</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-1 truncate">SK Subang Jaya</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          aria-label="Tutup menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto k-dark-scroll px-3 py-3 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-1">
            <div className="px-3 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-slate-500">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = page === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] transition cursor-pointer ${
                      active
                        ? 'bg-[#a91d26] text-white font-semibold shadow-sm shadow-black/25'
                        : 'text-slate-300 hover:bg-white/[0.06] hover:text-white font-medium'
                    }`}
                  >
                    <Icon
                      className={`w-[17px] h-[17px] shrink-0 ${
                        active ? 'text-white' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                    {item.id === 'tetapan' &&
                      (adminUnlocked ? (
                        <ShieldCheck
                          className={`w-3.5 h-3.5 ml-auto shrink-0 ${
                            active ? 'text-rose-100' : 'text-emerald-400'
                          }`}
                        />
                      ) : (
                        <Lock
                          className={`w-3.5 h-3.5 ml-auto shrink-0 ${
                            active ? 'text-rose-100/90' : 'text-slate-500'
                          }`}
                        />
                      ))}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Minimal Status Indicator & Controls Footer (extra bottom space in Google Sites iframe for floating info badge) */}
      <div
        className={`px-4 pt-3 border-t border-white/[0.08] bg-[#101724] flex items-center justify-between gap-2 ${
          inIframe ? 'pb-11 lg:pb-12' : 'pb-3'
        }`}
      >
        <button
          type="button"
          onClick={() => handleNavigate('tetapan')}
          title={
            loading || mode === 'connecting'
              ? 'Sedang memuatkan data daripada Google Sheets...'
              : mode === 'live'
                ? 'Tersambung ke Google Sheets · Klik untuk Tetapan'
                : 'Mod Demo · Klik untuk Tetapan'
          }
          aria-label={
            loading || mode === 'connecting'
              ? 'Memuatkan data'
              : mode === 'live'
                ? 'Status sambungan aktif'
                : 'Mod Demo'
          }
          className="flex items-center gap-2 text-[11.5px] font-medium text-slate-300 hover:text-white cursor-pointer min-w-0 py-1"
        >
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              loading || mode === 'connecting'
                ? 'bg-sky-400 animate-pulse shadow-[0_0_8px_rgba(56,189,248,0.75)]'
                : mode === 'live'
                  ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]'
                  : 'bg-[#f2c14e]'
            }`}
          />
          <span className="truncate">
            {loading || mode === 'connecting'
              ? 'Memuatkan data...'
              : mode === 'live'
                ? 'Tersambung'
                : 'Mod Demo'}
          </span>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSidebarRefreshSeq((n) => n + 1);
              loadData(true);
              if (hasLoadedT3Ref.current || page === 'tahun3' || (page === 'tetapan' && adminUnlocked)) {
                loadTahun3Data(true);
              }
            }}
            disabled={loading || refreshing || loadingT3}
            title="Refresh data terkini"
            aria-label="Refresh data terkini"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading || refreshing || loadingT3 ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={handleLock}
            title="Kunci portal"
            aria-label="Kunci portal"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-slate-900 flex overflow-x-clip">
      {/* Desktop Dark Obsidian Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen shadow-sm z-30">
        {renderSidebarNav()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi portal"
          className="lg:hidden fixed inset-0 z-50 flex"
        >
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[84vw] h-full shadow-2xl">
            {renderSidebarNav()}
          </aside>
        </div>
      )}

      {/* Right Main Column */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen pb-20 lg:pb-0">
        {/* Crisp White Top Context Bar */}
        <header className="sticky top-0 z-20 min-h-[68px] bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-7 py-2.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-1.5 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-[19px] font-bold text-slate-950 leading-tight truncate">
                {PAGE_LABELS[page] || 'Portal'}
              </h1>
              <div className="text-[11.5px] sm:text-xs text-slate-500 truncate mt-0.5">
                SK Subang Jaya · Sesi {sesi}
              </div>
            </div>
          </div>

          {inIframe && (
            <a
              href={window.location.href}
              target="_blank"
              rel="noopener noreferrer"
              title="Buka portal Koku360 dalam tab pelayar penuh"
              className="k-btn-secondary text-xs py-1.5 px-3 shrink-0"
            >
              <span className="hidden sm:inline">Tab Penuh</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#a91d26]" />
            </a>
          )}
        </header>

        {/* WhatsApp / In-App Browser Notice Banner */}
        {isInAppWebView && !waBannerDismissed && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-7 py-2.5 text-xs text-amber-950 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2 max-w-[1200px]">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <strong>Dibuka dalam pelayar WhatsApp:</strong> Untuk muat turun PDF, Excel &amp; E-Sijil tanpa
                gangguan, tekan ikon <strong>3 titik (⋮)</strong> di penjuru kanan atas → pilih{' '}
                <strong>Buka dalam Chrome / Safari</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setWaBannerDismissed(true)}
              aria-label="Tutup peringatan WhatsApp"
              className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-100 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Main Workspace Canvas */}
        <main className="flex-1 w-full max-w-[1260px] mx-auto px-4 sm:px-7 py-6">
          {loading ? (
            <div className="py-28 flex flex-col items-center justify-center gap-3 text-slate-500">
              <RefreshCw className="w-6 h-6 animate-spin text-[#a91d26]" />
              <p className="text-sm font-medium">Memuatkan Koku360 SK Subang Jaya...</p>
            </div>
          ) : !db ? (
            <div className="py-20 max-w-md mx-auto text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-[#a91d26] flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display font-bold text-base text-slate-950">
                  Gagal Memuatkan Data Portal
                </h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {loadError || 'Sambungan ke pelayan Google Apps Script terganggu. Sila semak sambungan internet dan cuba semula.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => loadData(true)}
                className="k-btn-primary text-xs py-2.5 px-4"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Cuba Muat Semula</span>
              </button>
            </div>
          ) : (
            <ErrorBoundary
              key={`${page}:${errorResetSeq}`}
              resetKey={`${page}:${errorResetSeq}`}
              title={`Gangguan Paparan · ${PAGE_LABELS[page] || 'Halaman'}`}
              resetLabel="Cuba Muat Semula Halaman"
              onReset={() => setErrorResetSeq((n) => n + 1)}
            >
              <Suspense
                fallback={
                  <div className="py-24 flex flex-col items-center justify-center gap-2.5 text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin text-[#a91d26]" />
                    <span className="text-xs font-medium">
                      Memuatkan {PAGE_LABELS[page] || 'halaman'}...
                    </span>
                  </div>
                }
              >
                {page === 'utama' && (
                  <DashboardPage
                    db={db}
                    onNavigate={handleNavigate}
                  />
                )}
                {page === 'kehadiran' && (
                  <KehadiranPage
                    db={db}
                    initialUnit={focusedUnit}
                    isAppRefreshing={refreshing}
                    sidebarRefreshSeq={sidebarRefreshSeq}
                    onReload={loadData}
                    onNavigate={handleNavigate}
                    showToast={showToast}
                  />
                )}
                {page === 'rph' && (
                  <RphPage
                    db={db}
                    initialUnit={focusedUnit}
                    onSaveAction={handleSaveAction}
                    showToast={showToast}
                    onDirtyChange={handleDirtyChange}
                  />
                )}
                {page === 'tahun3' && (
                  <KokuTahun3Page
                    db={db}
                    t3Db={t3Db}
                    loadingT3={loadingT3}
                    isAppRefreshing={refreshing}
                    sidebarRefreshSeq={sidebarRefreshSeq}
                    onReloadTahun3={loadTahun3Data}
                    onSaveAction={handleSaveAction}
                    onNavigate={handleNavigate}
                    showToast={showToast}
                    onDirtyChange={handleDirtyChange}
                  />
                )}
                {page === 'fail' && <FailDigitalPage />}
                {page === 'borang' && (
                  <BorangDigitalPage
                    db={db}
                    onSaveAction={handleSaveAction}
                    showToast={showToast}
                    onDirtyChange={handleDirtyChange}
                  />
                )}
                {page === 'murid' && (
                  <SenaraiMuridPage
                    db={db}
                    initialUnit={focusedUnit}
                    showToast={showToast}
                  />
                )}
                {page === 'status' && (
                  <StatusUnitPage db={db} onOpenUnitAction={handleOpenUnitAction} />
                )}
                {page === 'tetapan' && (
                  <TetapanPage
                    db={db}
                    t3Db={t3Db}
                    loadingT3={loadingT3}
                    mode={mode}
                    adminUnlocked={adminUnlocked}
                    onAdminUnlock={handleAdminUnlock}
                    onAdminLock={handleAdminLock}
                    onReload={loadData}
                    onReloadTahun3={loadTahun3Data}
                    onSaveAction={handleSaveAction}
                    showToast={showToast}
                    onDirtyChange={handleDirtyChange}
                  />
                )}
              </Suspense>
            </ErrorBoundary>
          )}
        </main>

        {/* Quiet Institutional Footer */}
        <footer className="hidden lg:flex max-w-[1260px] w-full mx-auto px-7 py-4 items-center justify-between text-[11.5px] text-slate-400 border-t border-slate-200/70">
          <span>Unit Kokurikulum · Sekolah Kebangsaan Subang Jaya</span>
          <span>Ilmu Suluh Hidup · Sesi {sesi}</span>
        </footer>
      </div>

      {/* Minimalist Mobile Bottom Navigation (5 Clean Targets) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] grid grid-cols-5 gap-1">
        {[
          { id: 'utama', label: 'Utama', icon: LayoutDashboard },
          { id: 'kehadiran', label: 'Hadir', icon: ClipboardCheck },
          { id: 'rph', label: 'RPH', icon: BookOpen },
          { id: 'borang', label: 'Borang', icon: FileSpreadsheet },
          { id: 'status', label: 'Status', icon: BarChart3 },
        ].map((item) => {
          const Icon = item.icon;
          const active = page === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => handleNavigate(item.id)}
              className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[10.5px] font-semibold transition cursor-pointer ${
                active ? 'text-[#a91d26] bg-[#fdf2f3]' : 'text-slate-500'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Clean Toast Notification (di bahagian atas kanan supaya TIDAK menutupi butang tindakan baris jadual atau bar navigasi bawah) */}
      {toast && (
        <div className="fixed top-16 lg:top-4 inset-x-4 sm:inset-x-auto sm:right-5 z-40 sm:max-w-sm pointer-events-none">
          <div
            className={`pointer-events-auto px-4 py-3 rounded-xl shadow-xl border text-xs sm:text-[13px] font-medium flex items-center justify-between gap-2.5 ${
              toast.type === 'error'
                ? 'bg-[#7a1219] text-white border-[#a91d26]'
                : 'bg-[#141c2b] text-white border-slate-700'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {toast.type === 'error' ? (
                <XCircle className="w-4 h-4 text-rose-300 shrink-0" />
              ) : toast.type === 'info' ? (
                <Info className="w-4 h-4 text-sky-300 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Tutup notifikasi"
              className="p-0.5 rounded-md text-white/70 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
