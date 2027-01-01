/**
 * ============================================================================
 * KOKU360 · UNIT KOKURIKULUM SK SUBANG JAYA — GOOGLE APPS SCRIPT BACKEND
 * ============================================================================
 * Senibina: 1 Fail Google Spreadsheet Induk (12 Tab: 10 Tahap 2 + 2 Tahun 3)
 *           + Google Sheets Kehadiran Tahap 2 & Tahun 3 + Drive Auto-Arkib
 * Kestabilan: LockService (anti race-condition), CacheService (bacaan pantas),
 *             Batch Read/Write (stabil untuk 20+ guru serentak).
 *
 * CARA PASANG (3 LANGKAH):
 * 1. Cipta 1 fail Google Sheets baharu (cth: "KOKU360_SKSJ_2027").
 * 2. Buka Extensions > Apps Script, tampal keseluruhan kod ini ke Code.gs.
 * 3. Pilih fungsi "setupDatabase" di bar atas & klik RUN (sekali sahaja).
 * 4. Klik Deploy > New deployment > Web app (kali pertama):
 *      - Execute as: Me
 *      - Who has access: Anyone
 *    (Untuk kemas kini seterusnya tanpa tukar URL: Deploy > Manage deployments >
 *     ikon pensel Edit > Version: New version > Deploy)
 * 5. Salin Web App URL (/exec) dan masukkan ke dalam Tetapan Koku360
 *    (atau fail src/config/appConfig.js sebelum push ke GitHub Pages).
 * ============================================================================
 */

var CACHE_TTL = 180; // 3 minit cache untuk bacaan ringan
var UNIT_ATT_CACHE_TTL = 60; // 1 minit cache bacaan matriks per-unit
var CACHE_MAX_CHUNKS = 16; // Had keselamatan cache (~1.44 MB)
var UNIT_CACHE_MAX_CHUNKS = 8; // Had keselamatan cache per-unit (~720 KB)
var APP_TIMEZONE = 'Asia/Kuala_Lumpur';
var T2_MAX_STUDENTS = 130;
var T2_TEACHER_START_ROW = 140;
var T3_MAX_STUDENTS = 50;
var T3_TEACHER_START_ROW = 60;
// Tukar kata laluan lalai melalui Tetapan Admin > Keselamatan sejurus selepas deployment baharu
var DEFAULT_PORTAL_PASSCODE = '1234';
var DEFAULT_ADMIN_PASSCODE = 'admin1234';
var AUTH_MAX_ATTEMPTS = 15;
var AUTH_LOCK_SECONDS = 120; // 2 minit had cubaan salah untuk Admin
var PORTAL_AUTH_MAX_ATTEMPTS = 30;
var PORTAL_AUTH_LOCK_SECONDS = 120; // 2 minit had cubaan salah untuk Portal Guru
var SENSITIVE_TETAPAN_KEYS = { admin_passcode: true, portal_passcode: true };
var ALLOWED_TETAPAN_KEYS = {
  nama_sekolah: true,
  alamat_sekolah: true,
  motto_sekolah: true,
  sesi: true,
  guru_besar: true,
  pk_koku: true,
  min_perjumpaan: true,
  max_perjumpaan: true,
  arkib_folder_id: true,
  kehadiran_sheet_url: true,
  kehadiran_sheet_id: true,
  kehadiran_t3_sheet_url: true,
  kehadiran_t3_sheet_id: true,
  gb_signature_dataurl: true,
  makluman_json: true
};
var ALLOWED_OPR_IMAGE_MIMES = {
  'image/jpeg': true,
  'image/jpg': true,
  'image/png': true,
  'image/webp': true
};
var MAX_OPR_IMAGES = 4;
var MAX_OPR_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB setiap gambar (selepas mampatan klien ~100-250 KB)
var MAX_OPR_PDF_BYTES = 12 * 1024 * 1024;  // 12 MB bagi 1 fail PDF OPR

// Pemetaan nama rasmi unit -> nama tab dalam Google Sheets Kehadiran (gas/KehadiranSheet.gs)
var EXTERNAL_UNIT_TABS = [
  { nama: 'Bulan Sabit Merah Malaysia', tab: 'BSMM', kategori: 'Unit Beruniform' },
  { nama: 'Pengakap', tab: 'PENGAKAP', kategori: 'Unit Beruniform' },
  { nama: 'Tunas Kadet Remaja Sekolah', tab: 'TKRS', kategori: 'Unit Beruniform' },
  { nama: 'Pergerakan Puteri Islam Malaysia', tab: 'PPIM', kategori: 'Unit Beruniform' },
  { nama: 'Pandu Puteri Tunas', tab: 'PPT', kategori: 'Unit Beruniform' },
  { nama: 'Persatuan Bahasa Melayu', tab: 'BM', kategori: 'Kelab & Persatuan' },
  { nama: 'Persatuan Bahasa Inggeris', tab: 'BI', kategori: 'Kelab & Persatuan' },
  { nama: 'Persatuan Agama Islam', tab: 'PAI', kategori: 'Kelab & Persatuan' },
  { nama: 'Kelab STEM', tab: 'STEM', kategori: 'Kelab & Persatuan' },
  { nama: 'Kelab Pencegahan Jenayah', tab: 'KPJ', kategori: 'Kelab & Persatuan' },
  { nama: 'Kelab Kerjaya', tab: 'KERJAYA', kategori: 'Kelab & Persatuan' },
  { nama: 'Olahraga', tab: 'OLAHRAGA', kategori: 'Sukan & Permainan' },
  { nama: 'Bola Sepak', tab: 'BOLA SEPAK', kategori: 'Sukan & Permainan' },
  { nama: 'Bola Jaring', tab: 'BOLA JARING', kategori: 'Sukan & Permainan' },
  { nama: 'Badminton', tab: 'BADMINTON', kategori: 'Sukan & Permainan' },
  { nama: 'Catur', tab: 'CATUR', kategori: 'Sukan & Permainan' }
];

// Kokurikulum Tahun 3: 15 unit sahaja (tiada Kelab Kerjaya)
var T3_EXTERNAL_UNIT_TABS = EXTERNAL_UNIT_TABS.filter(function (u) {
  return u.tab !== 'KERJAYA';
});

var SCHEMA = {
  Tetapan: ['Kunci', 'Nilai', 'Catatan'],
  Murid: [
    'ID_Murid', 'Nama', 'Kelas', 'Tahun', 'Jantina',
    'Unit_Beruniform', 'Kelab_Persatuan', 'Sukan_Permainan', 'Status'
  ],
  Kehadiran_Sesi: [
    'Sesi_ID', 'Unit', 'Kategori', 'Perjumpaan', 'Tarikh', 'Hari',
    'Masa', 'Tempat', 'Guru_Hadir', 'Jumlah_Guru', 'Hadir_Murid',
    'Jumlah_Murid', 'Peratus', 'Catatan', 'Kemaskini', 'Status'
  ],
  Kehadiran_Murid: [
    'Key_ID', 'ID_Murid', 'Nama', 'Kelas', 'Kategori', 'Unit',
    'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10',
    'P11', 'P12', 'P13', 'P14', 'P15', 'Jumlah_Hadir', 'Jumlah_Sesi', 'Peratus'
  ],
  RPH: [
    'RPH_ID', 'Unit', 'Kategori', 'Perjumpaan', 'Tarikh', 'Hari', 'Masa',
    'Tempat', 'Kehadiran_Ahli', 'Kehadiran_Guru', 'Tajuk', 'Objektif',
    'Aktiviti', 'PIKEBM', 'Refleksi', 'Disediakan_Oleh', 'Disahkan_Oleh',
    'Kemaskini', 'Status'
  ],
  Laporan_Aktiviti: [
    'ID', 'Unit', 'Kategori', 'Nama_Program', 'Tarikh', 'Masa', 'Tempat',
    'Anjuran', 'Peringkat', 'Bil_Murid', 'Bil_Guru', 'Objektif', 'Ringkasan',
    'Impak', 'Gambar_JSON', 'PDF_URL', 'Disediakan_Oleh', 'Status_PK',
    'Kemaskini', 'Status'
  ],
  Penyertaan_Pencapaian: [
    'ID', 'Tarikh', 'Nama_Program', 'Peringkat', 'Kategori_Unit', 'Unit',
    'Anjuran', 'Pencapaian', 'Jenis', 'Senarai_Murid_JSON', 'Bil_Murid',
    'Guru_Pengiring', 'Catatan', 'Sumber', 'Kemaskini', 'Status'
  ],
  SWOT: [
    'ID', 'Unit', 'Kategori', 'Fasa', 'Tarikh', 'Kekuatan', 'Kelemahan',
    'Peluang', 'Ancaman', 'Penambahbaikan', 'Disediakan_Oleh', 'Kemaskini', 'Status'
  ],
  Pertandingan_Sekolah: [
    'ID', 'Nama_Pertandingan', 'Tarikh', 'Anjuran', 'Kategori_Unit', 'Unit',
    'Ringkasan', 'Pemenang_JSON', 'Jumlah_Pemenang', 'Siri_Awalan',
    'Disediakan_Oleh', 'Kemaskini', 'Status'
  ],
  AJK_Murid: [
    'ID', 'Unit', 'Kategori', 'Sesi', 'Senarai_AJK_JSON',
    'Disediakan_Oleh', 'Kemaskini', 'Status'
  ],
  Murid_T3: [
    'ID_Murid', 'Nama', 'Kelas', 'Tahun', 'Jantina',
    'Unit_Beruniform', 'Kelab_Persatuan', 'Sukan_Permainan', 'Status'
  ],
  RPH_T3: [
    'RPH_ID', 'Unit', 'Kategori', 'Perjumpaan', 'Tarikh', 'Hari', 'Masa',
    'Tempat', 'Kehadiran_Ahli', 'Kehadiran_Guru', 'Tajuk', 'Objektif',
    'Aktiviti', 'PIKEBM', 'Refleksi', 'Disediakan_Oleh', 'Disahkan_Oleh',
    'Kemaskini', 'Status'
  ]
};

/**
 * FUNGSI SEKALI KLIK: Cipta kesemua 12 tab Google Sheets lengkap dengan header & tetapan SKSJ.
 */
function setupDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Sila jalankan skrip ini dari dalam fail Google Sheets (Extensions > Apps Script).');
  }
  try { ss.setSpreadsheetTimeZone(APP_TIMEZONE); } catch (tzErr) {}
  try { ss.setSpreadsheetLocale('en_GB'); } catch (locErr) {}

  Object.keys(SCHEMA).forEach(function (sheetName) {
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }
    var headers = SCHEMA[sheetName];
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length)
        .setBackground('#0B2246')
        .setFontColor('#FFFFFF')
        .setFontWeight('bold')
        .setHorizontalAlignment('left');
      sheet.setFrozenRows(1);
      sheet.autoResizeColumns(1, Math.min(headers.length, 12));
    }
  });

  // Isi tetapan lalai SK Subang Jaya jika tab Tetapan masih kosong
  var tetapanSheet = ss.getSheetByName('Tetapan');
  if (tetapanSheet.getLastRow() <= 1) {
    var defaults = [
      ['nama_sekolah', 'SEKOLAH KEBANGSAAN SUBANG JAYA', 'Nama rasmi sekolah'],
      ['alamat_sekolah', 'Jalan SS 14/5, 47500 Subang Jaya, Selangor', 'Alamat rasmi surat/PDF'],
      ['motto_sekolah', 'ILMU SULUH HIDUP', 'Motto rasmi SKSJ'],
      ['sesi', '2027', 'Tahun sesi persekolahan aktif'],
      ['guru_besar', 'PUAN FARIDATUL AZNA BINTI DAMAN HURI', 'Nama Guru Besar untuk penandatangan E-Sijil'],
      ['pk_koku', 'ENCIK UMAR DANI BIN AHMAD', 'Nama Penolong Kanan Kokurikulum untuk pengesahan semua laporan rasmi'],
      ['min_perjumpaan', '12', 'Sasaran minimum perjumpaan setahun'],
      ['max_perjumpaan', '15', 'Had maksimum perjumpaan setahun'],
      ['arkib_folder_id', '', 'ID Folder Google Drive Arkib Laporan PK Koku (auto cipta jika kosong)'],
      ['kehadiran_sheet_url', '', 'Pautan Google Sheets Kehadiran Asing (Mod Hybrid)'],
      ['kehadiran_sheet_id', '', 'ID Google Sheets Kehadiran Asing (auto-ekstrak daripada URL)'],
      ['kehadiran_t3_sheet_url', '', 'Pautan Google Sheets Kehadiran Koku Tahun 3 (Mod Hybrid · Maks 50 Murid/Unit)'],
      ['kehadiran_t3_sheet_id', '', 'ID Google Sheets Kehadiran Koku Tahun 3 (auto-ekstrak daripada URL)'],
      ['gb_signature_dataurl', '', 'Imej PNG tandatangan digital Guru Besar untuk E-Sijil (disegerak semua peranti)'],
      ['makluman_json', JSON.stringify([
        'Kemaskini Kehadiran Murid & Guru pada setiap hari perjumpaan kokurikulum (sasaran min 12, maks 15 perjumpaan).',
        'Lengkapkan RPH & Laporan Mingguan (termasuk Elemen PIKEBM, Objektif & Refleksi) sebaik tamat perjumpaan.',
        'Pastikan Analisis SWOT dilengkapkan selepas setiap 4 perjumpaan (Fasa 1: P1-4, Fasa 2: P5-8, Fasa 3: P9-12).',
        'Isi Laporan Aktiviti Kokurikulum (2-4 gambar) serta Data Penyertaan & Pencapaian bagi setiap program/pertandingan.'
      ]), 'Senarai makluman utama portal (JSON array)']
    ];
    tetapanSheet.getRange(2, 1, defaults.length, 3).setValues(defaults);
  }

  // Padam tab lalai "Sheet1" jika masih wujud dan kosong
  var defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && defaultSheet.getLastRow() === 0 && ss.getSheets().length > 1) {
    ss.deleteSheet(defaultSheet);
  }

  clearAllCaches_();
  SpreadsheetApp.flush();
  return 'Berjaya! Kesemua 12 tab Koku360 SKSJ (termasuk Murid_T3 & RPH_T3) telah sedia digunakan.';
}

/**
 * GET Endpoint — Terhad kepada semakan status (ping) sahaja demi melindungi privasi PII murid.
 * Semua bacaan data & mutasi kini mesti melalui doPost dengan pengesahan kata laluan.
 */
function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) ? e.parameter.action : '';

    if (action === 'ping') {
      return jsonResponse_({
        ok: true,
        service: 'Koku360 SKSJ API',
        authMode: 'post_v2',
        time: new Date().toISOString()
      });
    }

    return jsonResponse_({
      ok: false,
      error: 'Akses ditolak: Sila muatkan data melalui permintaan POST dengan pengesahan kata laluan.'
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}

/**
 * POST Endpoint — Bacaan data disahkan (pantas tanpa LockService) & operasi tulis dilindungi LockService.
 */
function doPost(e) {
  var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
  var payload;
  try {
    payload = JSON.parse(raw);
  } catch (parseErr) {
    return jsonResponse_({ ok: false, error: 'Format payload JSON tidak sah.' });
  }

  var action = payload.action;
  var ssAuth = SpreadsheetApp.getActiveSpreadsheet();

  var ADMIN_ACTIONS = {
    saveMurid: true,
    deleteMurid: true,
    importMuridBulk: true,
    saveMuridTahun3: true,
    deleteMuridTahun3: true,
    importMuridTahun3Bulk: true,
    saveTetapan: true,
    toggleSemakLaporan: true,
    changeAdminPasscode: true,
    changePortalPasscode: true,
    cleanupDeletedOprFiles: true
  };

  // 1. Semakan kata laluan Guru (diasingkan sepenuhnya daripada kata laluan Admin)
  if (action === 'verifyPortalPasscode') {
    var portalLockMsg = checkAuthRateLimit_('portal', PORTAL_AUTH_MAX_ATTEMPTS);
    if (portalLockMsg) return jsonResponse_({ ok: false, valid: false, error: portalLockMsg });
    var submittedPortalPin = String(payload.passcode || payload.portalPasscode || '').trim();
    var validPortal =
      submittedPortalPin !== '' && verifyStoredPasscode_(ssAuth, 'portal', submittedPortalPin);
    if (validPortal) {
      clearAuthFailures_('portal');
    } else {
      recordAuthFailure_('portal', PORTAL_AUTH_LOCK_SECONDS);
    }
    return jsonResponse_({ ok: true, valid: validPortal });
  }

  // 2. Semakan kata laluan Admin (dengan had cubaan anti brute-force)
  if (action === 'verifyAdminPasscode') {
    var adminLockMsg = checkAuthRateLimit_('admin', AUTH_MAX_ATTEMPTS);
    if (adminLockMsg) return jsonResponse_({ ok: false, valid: false, error: adminLockMsg });
    var submittedPin = String(payload.passcode || '').trim();
    var validAdmin = submittedPin !== '' && verifyStoredPasscode_(ssAuth, 'admin', submittedPin);
    if (validAdmin) {
      clearAuthFailures_('admin');
    } else {
      recordAuthFailure_('admin', AUTH_LOCK_SECONDS);
    }
    return jsonResponse_({ ok: true, valid: validAdmin });
  }

  // Helper pengesahan peranan bagi semua permintaan operasi:
  // - Hanya semak & rekod kegagalan Admin apabila tindakan memerlukan kuasa Admin (elak sesi lapuk mengunci Admin)
  // - Kata laluan sah daripada sesi aktif tetap melepasi had cubaan salah global (elak serangan DoS)
  var needsAdminAction =
    action === 'testKehadiranSheet' ||
    action === 'testTahun3Sheet' ||
    Boolean(ADMIN_ACTIONS[action]);
  var reqAdmin = String(payload.adminPasscode || '').trim();
  var reqPortal = String(payload.portalPasscode || '').trim();
  var adminRateLimitMsg = '';
  var portalRateLimitMsg = '';

  var isAdminAuth = false;
  if (needsAdminAction || reqPortal === '') {
    if (reqAdmin !== '') {
      if (verifyStoredPasscode_(ssAuth, 'admin', reqAdmin)) {
        isAdminAuth = true;
      } else {
        adminRateLimitMsg = checkAuthRateLimit_('admin', AUTH_MAX_ATTEMPTS);
        if (!adminRateLimitMsg) {
          recordAuthFailure_('admin', AUTH_LOCK_SECONDS);
        }
      }
    } else if (needsAdminAction) {
      adminRateLimitMsg = checkAuthRateLimit_('admin', AUTH_MAX_ATTEMPTS);
    }
  }

  var isPortalAuth = isAdminAuth;
  if (!isPortalAuth && reqPortal !== '') {
    if (verifyStoredPasscode_(ssAuth, 'portal', reqPortal)) {
      isPortalAuth = true;
    } else {
      portalRateLimitMsg = checkAuthRateLimit_('portal', PORTAL_AUTH_MAX_ATTEMPTS);
      if (!portalRateLimitMsg) {
        recordAuthFailure_('portal', PORTAL_AUTH_LOCK_SECONDS);
      }
    }
  } else if (!isPortalAuth && !needsAdminAction) {
    portalRateLimitMsg = checkAuthRateLimit_('portal', PORTAL_AUTH_MAX_ATTEMPTS);
  }

  var portalAuthErr = portalRateLimitMsg || 'Akses ditolak: Kod laluan portal tidak sah.';
  var adminAuthErr = adminRateLimitMsg || 'Akses ditolak: Kata laluan Admin tidak sah.';

  // 3. Operasi BACAAN bersahkan (tanpa LockService supaya guru ramai boleh baca serentak; dilindungi cacheVersion)
  try {
    if (action === 'bootstrap') {
      if (!isPortalAuth) {
        return jsonResponse_({ ok: false, error: portalAuthErr });
      }
      var noCache = Boolean(payload.fresh);
      if (!noCache) {
        var cached = getChunkedCache_('koku360_bootstrap');
        if (cached) return jsonResponse_({ ok: true, cached: true, data: cached });
      }
      var verBeforeBoot = getCacheVersion_();
      var data = loadBootstrapData_();
      if (getCacheVersion_() === verBeforeBoot) {
        setChunkedCache_('koku360_bootstrap', data, CACHE_TTL);
      }
      return jsonResponse_({ ok: true, cached: false, data: data });
    }

    if (action === 'unitAttendance') {
      if (!isPortalAuth) {
        return jsonResponse_({ ok: false, error: portalAuthErr });
      }
      var unitName = String(payload.unit || '').trim();
      if (!unitName) return jsonResponse_({ ok: false, error: 'Parameter unit diperlukan.' });
      var freshUnit = Boolean(payload.fresh);
      var cacheKey = 'koku360_uatt_' + slug_(unitName);
      if (!freshUnit) {
        var cachedUnit = getChunkedCache_(cacheKey);
        if (cachedUnit) return jsonResponse_({ ok: true, cached: true, data: cachedUnit });
      }
      var verBeforeUnit = getCacheVersion_();
      var unitData = loadUnitAttendanceDetail_(unitName);
      if (getCacheVersion_() === verBeforeUnit) {
        setChunkedCache_(cacheKey, unitData, UNIT_ATT_CACHE_TTL);
      }
      return jsonResponse_({ ok: true, cached: false, data: unitData });
    }

    if (action === 'tahun3Bootstrap') {
      if (!isPortalAuth) {
        return jsonResponse_({ ok: false, error: portalAuthErr });
      }
      var noCacheT3 = Boolean(payload.fresh);
      if (!noCacheT3) {
        var cachedT3 = getChunkedCache_('koku360_t3_bootstrap');
        if (cachedT3) return jsonResponse_({ ok: true, cached: true, data: cachedT3 });
      }
      var verBeforeT3 = getCacheVersion_();
      var t3Data = loadTahun3BootstrapData_();
      if (getCacheVersion_() === verBeforeT3) {
        setChunkedCache_('koku360_t3_bootstrap', t3Data, CACHE_TTL);
      }
      return jsonResponse_({ ok: true, cached: false, data: t3Data });
    }

    if (action === 'tahun3UnitAttendance') {
      if (!isPortalAuth) {
        return jsonResponse_({ ok: false, error: portalAuthErr });
      }
      var t3UnitName = String(payload.unit || '').trim();
      if (!t3UnitName) return jsonResponse_({ ok: false, error: 'Parameter unit diperlukan.' });
      var freshT3Unit = Boolean(payload.fresh);
      var t3CacheKey = 'koku360_t3_uatt_' + slug_(t3UnitName);
      if (!freshT3Unit) {
        var cachedT3Unit = getChunkedCache_(t3CacheKey);
        if (cachedT3Unit) return jsonResponse_({ ok: true, cached: true, data: cachedT3Unit });
      }
      var verBeforeT3Unit = getCacheVersion_();
      var t3UnitData = loadTahun3UnitAttendanceDetail_(t3UnitName);
      if (getCacheVersion_() === verBeforeT3Unit) {
        setChunkedCache_(t3CacheKey, t3UnitData, UNIT_ATT_CACHE_TTL);
      }
      return jsonResponse_({ ok: true, cached: false, data: t3UnitData });
    }

    if (action === 'testKehadiranSheet') {
      if (!isAdminAuth) {
        return jsonResponse_({ ok: false, error: adminRateLimitMsg || 'Akses ditolak: Kata laluan Admin diperlukan untuk menguji pautan Sheets.' });
      }
      var targetUrl = String(payload.url || '').trim();
      var info = testExternalKehadiranSheet_(targetUrl, false);
      return jsonResponse_({ ok: true, info: info });
    }

    if (action === 'testTahun3Sheet') {
      if (!isAdminAuth) {
        return jsonResponse_({ ok: false, error: adminRateLimitMsg || 'Akses ditolak: Kata laluan Admin diperlukan untuk menguji pautan Sheets Tahun 3.' });
      }
      var targetT3Url = String(payload.url || '').trim();
      var t3Info = testExternalKehadiranSheet_(targetT3Url, true);
      return jsonResponse_({ ok: true, info: t3Info });
    }

    if (action === 'resolveDriveImages') {
      if (!isPortalAuth) {
        return jsonResponse_({ ok: false, error: portalAuthErr });
      }
      return jsonResponse_({ ok: true, images: resolveDriveImagesBase64_(ssAuth, payload.urls || []) });
    }
  } catch (readErr) {
    return jsonResponse_({ ok: false, error: readErr.message || String(readErr) });
  }

  // 4. Semakan keselamatan mutasi: bezakan tindakan Admin vs tindakan Guru
  if (ADMIN_ACTIONS[action]) {
    if (!isAdminAuth) {
      return jsonResponse_({ ok: false, error: adminAuthErr });
    }
  } else {
    if (!isPortalAuth) {
      return jsonResponse_({ ok: false, error: portalAuthErr });
    }
  }

  // 4b. Muat naik fail Drive OPR SEBELUM ScriptLock supaya 10-25+ guru boleh hantar serentak tanpa kesesakan lock!
  var preparedOpr = null;
  if (action === 'saveLaporanAktiviti') {
    try {
      preparedOpr = prepareLaporanAktivitiUploads_(ssAuth, payload.data || {});
      if (preparedOpr && preparedOpr.deduplicatedResult) {
        return jsonResponse_({ ok: true, result: preparedOpr.deduplicatedResult, timestamp: new Date().toISOString() });
      }
    } catch (prepErr) {
      return jsonResponse_({ ok: false, error: prepErr.message || String(prepErr) });
    }
  }

  var lock = LockService.getScriptLock();
  var hasLock = lock.tryLock(25000);
  if (!hasLock) {
    trashDriveFilesQuietly_(preparedOpr && preparedOpr.createdFileIds);
    return jsonResponse_({
      ok: false,
      error: 'Pelayan sibuk seketika (ramai guru menyimpan serentak). Sila klik Simpan semula.'
    });
  }

  try {
    var result = null;

    switch (action) {
      case 'saveRph':
        result = handleSaveRph_(payload.data);
        break;
      case 'deleteRph':
        result = handleSoftDelete_('RPH', 'RPH_ID', payload.id);
        break;
      case 'saveRphTahun3':
        result = handleSaveRphTahun3_(payload.data);
        break;
      case 'deleteRphTahun3':
        ensureSchemaTab_(SpreadsheetApp.getActiveSpreadsheet(), 'RPH_T3');
        result = handleSoftDelete_('RPH_T3', 'RPH_ID', payload.id);
        break;
      case 'saveLaporanAktiviti':
        result = handleSaveLaporanAktiviti_(payload.data || {}, preparedOpr, isAdminAuth);
        break;
      case 'toggleSemakLaporan':
        result = handleToggleSemakLaporan_(payload.id, payload.statusPk);
        break;
      case 'deleteLaporanAktiviti':
        result = handleSoftDelete_('Laporan_Aktiviti', 'ID', payload.id);
        break;
      case 'cleanupDeletedOprFiles':
        result = cleanupDeletedOprDriveFiles();
        break;
      case 'savePenyertaan':
        result = handleSavePenyertaan_(payload.data);
        break;
      case 'deletePenyertaan':
        result = handleSoftDelete_('Penyertaan_Pencapaian', 'ID', payload.id);
        break;
      case 'saveSwot':
        result = handleSaveSwot_(payload.data);
        break;
      case 'deleteSwot':
        result = handleSoftDelete_('SWOT', 'ID', payload.id);
        break;
      case 'savePertandingan':
        result = handleSavePertandingan_(payload.data);
        break;
      case 'deletePertandingan':
        result = handleSoftDelete_('Pertandingan_Sekolah', 'ID', payload.id);
        break;
      case 'saveAjk':
        result = handleSaveAjk_(payload.data);
        break;
      case 'deleteAjk':
        result = handleSoftDelete_('AJK_Murid', 'ID', payload.id);
        break;
      case 'saveMurid':
        result = handleSaveMurid_(payload.data);
        break;
      case 'deleteMurid':
        result = handleDeleteMurid_(payload.id);
        break;
      case 'importMuridBulk':
        result = handleImportMuridBulk_(payload.rows || []);
        break;
      case 'saveMuridTahun3':
        result = handleSaveMuridTahun3_(payload.data);
        break;
      case 'deleteMuridTahun3':
        result = handleDeleteMuridTahun3_(payload.id);
        break;
      case 'importMuridTahun3Bulk':
        result = handleImportMuridTahun3Bulk_(payload.rows || []);
        break;
      case 'saveTetapan':
        result = handleSaveTetapan_(payload.data);
        break;
      case 'changeAdminPasscode':
        result = handleChangeAdminPasscode_(payload.currentPasscode, payload.newPasscode);
        break;
      case 'changePortalPasscode':
        result = handleChangePortalPasscode_(payload.newPasscode);
        break;
      default:
        return jsonResponse_({ ok: false, error: 'Tindakan POST tidak dikenali: ' + action });
    }

    SpreadsheetApp.flush();
    bumpCacheVersion_();
    clearAllCaches_();
    return jsonResponse_({ ok: true, result: result, timestamp: new Date().toISOString() });
  } catch (err) {
    trashDriveFilesQuietly_(preparedOpr && preparedOpr.createdFileIds);
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * PEMUATAN DATA INDUK (BATCH READ — PANTAS)
 * ============================================================================ */

function loadBootstrapData_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureTabsExist_(ss);

  var tetapanRows = readObjects_(ss.getSheetByName('Tetapan'));
  var tetapan = {};
  tetapanRows.forEach(function (r) {
    if (r.Kunci && !SENSITIVE_TETAPAN_KEYS[r.Kunci]) {
      tetapan[r.Kunci] = r.Nilai;
    }
  });

  var minP = Math.max(1, Number(tetapan.min_perjumpaan) || 12);
  var extId = extractSpreadsheetId_(tetapan.kehadiran_sheet_id || tetapan.kehadiran_sheet_url || '');

  var murid = readObjects_(ss.getSheetByName('Murid')).filter(isActive_);
  var kehadiranSesi = [];
  var kehadiranMurid = [];
  var takwim = { 'Unit Beruniform': [], 'Kelab & Persatuan': [], 'Sukan & Permainan': [] };
  var kehadiranMeta = {
    source: 'master_fallback',
    connected: false,
    sheetId: extId,
    sheetUrl: extId ? ('https://docs.google.com/spreadsheets/d/' + extId + '/edit') : '',
    unitLinks: {},
    error: ''
  };

  if (extId) {
    try {
      var extSummary = loadExternalAttendanceSummary_(extId, minP);
      kehadiranSesi = extSummary.sessions;
      takwim = extSummary.takwim;
      kehadiranMeta = {
        source: 'external_sheet',
        connected: true,
        sheetId: extId,
        sheetUrl: extSummary.sheetUrl,
        sheetName: extSummary.sheetName,
        unitLinks: extSummary.unitLinks,
        error: ''
      };
    } catch (extErr) {
      kehadiranMeta.error = extErr.message || String(extErr);
      kehadiranSesi = readObjects_(ss.getSheetByName('Kehadiran_Sesi')).filter(isActive_);
    }
  } else {
    kehadiranSesi = readObjects_(ss.getSheetByName('Kehadiran_Sesi')).filter(isActive_);
  }

  var rph = readObjects_(ss.getSheetByName('RPH')).filter(isActive_);
  var laporanAktiviti = readObjects_(ss.getSheetByName('Laporan_Aktiviti')).filter(isActive_);
  var penyertaan = readObjects_(ss.getSheetByName('Penyertaan_Pencapaian')).filter(isActive_);
  var swot = readObjects_(ss.getSheetByName('SWOT')).filter(isActive_);
  var pertandingan = readObjects_(ss.getSheetByName('Pertandingan_Sekolah')).filter(isActive_);
  var ajk = readObjects_(ss.getSheetByName('AJK_Murid')).filter(isActive_);

  return {
    tetapan: tetapan,
    murid: murid,
    kehadiranSesi: kehadiranSesi,
    kehadiranMurid: kehadiranMurid,
    kehadiranMeta: kehadiranMeta,
    takwim: takwim,
    rph: rph,
    laporanAktiviti: laporanAktiviti,
    penyertaan: penyertaan,
    swot: swot,
    pertandingan: pertandingan,
    ajk: ajk
  };
}

function isActive_(row) {
  return String(row.Status || 'ACTIVE').toUpperCase() !== 'DELETED';
}

function ensureSchemaTab_(ss, sheetName) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }
  var headers = SCHEMA[sheetName];
  if (headers && sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length)
      .setBackground('#0B2246')
      .setFontColor('#FFFFFF')
      .setFontWeight('bold')
      .setHorizontalAlignment('left');
    sheet.setFrozenRows(1);
    sheet.autoResizeColumns(1, Math.min(headers.length, 12));
  }
  return sheet;
}

function ensureTabsExist_(ss) {
  if (!ss.getSheetByName('Tetapan') || !ss.getSheetByName('RPH')) {
    setupDatabase();
  }
}

/**
 * Muatan data Koku Tahun 3 secara on-demand (Murid_T3, RPH_T3 + RINGKASAN_SESI Sheets T3).
 */
function loadTahun3BootstrapData_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureTabsExist_(ss);
  var muridT3Sheet = ensureSchemaTab_(ss, 'Murid_T3');
  var rphT3Sheet = ensureSchemaTab_(ss, 'RPH_T3');

  var minP = getMinPerjumpaan_(ss);
  var extT3Id = extractSpreadsheetId_(
    getStoredTetapanValue_(ss, 'kehadiran_t3_sheet_id', '') ||
    getStoredTetapanValue_(ss, 'kehadiran_t3_sheet_url', '')
  );
  var extT2Id = extractSpreadsheetId_(
    getStoredTetapanValue_(ss, 'kehadiran_sheet_id', '') ||
    getStoredTetapanValue_(ss, 'kehadiran_sheet_url', '')
  );

  var murid = readObjects_(muridT3Sheet).filter(isActive_);
  var rph = readObjects_(rphT3Sheet).filter(isActive_);
  var kehadiranSesi = [];
  var takwim = { 'Unit Beruniform': [], 'Kelab & Persatuan': [], 'Sukan & Permainan': [] };
  var kehadiranMeta = {
    source: 'unlinked',
    connected: false,
    sheetId: extT3Id,
    sheetUrl: extT3Id ? ('https://docs.google.com/spreadsheets/d/' + extT3Id + '/edit') : '',
    unitLinks: {},
    error: ''
  };

  if (extT3Id) {
    try {
      var extSummary = loadExternalAttendanceSummary_(extT3Id, minP);
      // Kokurikulum Tahun 3 tidak menawarkan Kelab Kerjaya (15 unit sahaja)
      kehadiranSesi = (extSummary.sessions || []).filter(function (s) {
        return !isExcludedTahun3Unit_(s.Unit);
      });
      var filteredLinks = {};
      Object.keys(extSummary.unitLinks || {}).forEach(function (uName) {
        if (!isExcludedTahun3Unit_(uName)) {
          filteredLinks[uName] = extSummary.unitLinks[uName];
        }
      });
      takwim = extSummary.takwim;
      kehadiranMeta = {
        source: 'external_sheet',
        connected: true,
        sheetId: extT3Id,
        sheetUrl: extSummary.sheetUrl,
        sheetName: extSummary.sheetName,
        unitLinks: filteredLinks,
        error: ''
      };
    } catch (extErr) {
      kehadiranMeta.error = extErr.message || String(extErr);
    }
  }

  // Tarikh perjumpaan Tahun 3 sama dengan Tahun 4/5/6 — gabungkan slot kosong dari Takwim Tahap 2 secara automatik
  if (extT2Id) {
    try {
      var t2Takwim = loadExternalTakwim_(SpreadsheetApp.openById(extT2Id));
      ['Unit Beruniform', 'Kelab & Persatuan', 'Sukan & Permainan'].forEach(function (cat) {
        var t3List = takwim[cat] || [];
        var t2List = t2Takwim[cat] || [];
        if (t3List.length === 0) {
          takwim[cat] = t2List;
          return;
        }
        for (var ti = 0; ti < t2List.length; ti++) {
          if (!t3List[ti]) {
            t3List[ti] = t2List[ti];
          } else {
            if (!String(t3List[ti].tarikh || '').trim() && t2List[ti].tarikh) {
              t3List[ti].tarikh = t2List[ti].tarikh;
              t3List[ti].hari = t2List[ti].hari || getHariBMFromIso_(t2List[ti].tarikh);
            }
            if (!String(t3List[ti].catatan || '').trim() && t2List[ti].catatan) {
              t3List[ti].catatan = t2List[ti].catatan;
            }
          }
        }
      });
    } catch (tkErr) {}
  }

  return {
    murid: murid,
    kehadiranSesi: kehadiranSesi,
    kehadiranMeta: kehadiranMeta,
    takwim: takwim,
    rph: rph
  };
}

/* ============================================================================
 * HANDLERS CRUD SETIAP MODUL
 * ============================================================================ */

function getMinPerjumpaan_(ss) {
  var tetapanSheet = ss.getSheetByName('Tetapan');
  if (!tetapanSheet) return 12;
  var rows = readObjects_(tetapanSheet);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].Kunci) === 'min_perjumpaan') {
      var val = Number(rows[i].Nilai);
      if (val > 0) return val;
    }
  }
  return 12;
}

function calcKehadiranPeratus_(jHadir, minPerjumpaan) {
  var target = Math.max(1, Number(minPerjumpaan) || 12);
  var hadir = Math.max(0, Number(jHadir) || 0);
  if (hadir >= target) return 100;
  return Math.round((hadir / target) * 1000) / 10;
}

function handleSaveRph_(data) {
  data = data || {};
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('RPH');
  var unit = String(data.unit || '').trim();
  if (!unit) {
    throw new Error('Nama unit RPH diperlukan.');
  }
  var perjumpaan = Number(data.perjumpaan);
  if (!isFinite(perjumpaan) || Math.floor(perjumpaan) !== perjumpaan || perjumpaan < 1 || perjumpaan > 15) {
    throw new Error('Perjumpaan RPH mesti nombor bulat antara 1 hingga 15.');
  }

  var rphId = data.rphId || (slug_(unit) + '_P' + perjumpaan);
  var rowObj = {
    RPH_ID: rphId,
    Unit: unit,
    Kategori: data.kategori || '',
    Perjumpaan: perjumpaan,
    Tarikh: data.tarikh || '',
    Hari: data.hari || '',
    Masa: data.masa || '',
    Tempat: data.tempat || '',
    Kehadiran_Ahli: data.kehadiranAhli || '',
    Kehadiran_Guru: data.kehadiranGuru || '',
    Tajuk: data.tajuk || '',
    Objektif: data.objektif || '',
    Aktiviti: data.aktiviti || '',
    PIKEBM: data.pikebm || 'DILAKSANAKAN',
    Refleksi: data.refleksi || '',
    Disediakan_Oleh: data.disediakanOleh || '',
    Disahkan_Oleh: data.disahkanOleh || 'ENCIK UMAR DANI BIN AHMAD',
    Kemaskini: new Date().toISOString(),
    Status: 'ACTIVE'
  };

  upsertRow_(sheet, 'RPH', 'RPH_ID', rowObj);
  return { rphId: rphId };
}

function handleSaveRphTahun3_(data) {
  data = data || {};
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ensureSchemaTab_(ss, 'RPH_T3');
  var unit = String(data.unit || '').trim();
  if (!unit) {
    throw new Error('Nama unit RPH Tahun 3 diperlukan.');
  }
  if (isExcludedTahun3Unit_(unit)) {
    throw new Error('Kelab Kerjaya tidak ditawarkan bagi Kokurikulum Tahun 3.');
  }
  var perjumpaan = Number(data.perjumpaan);
  if (!isFinite(perjumpaan) || Math.floor(perjumpaan) !== perjumpaan || perjumpaan < 1 || perjumpaan > 15) {
    throw new Error('Perjumpaan RPH Tahun 3 mesti nombor bulat antara 1 hingga 15.');
  }

  var rphId = data.rphId || ('T3_' + slug_(unit) + '_P' + perjumpaan);
  var rowObj = {
    RPH_ID: rphId,
    Unit: unit,
    Kategori: data.kategori || '',
    Perjumpaan: perjumpaan,
    Tarikh: data.tarikh || '',
    Hari: data.hari || '',
    Masa: data.masa || '',
    Tempat: data.tempat || '',
    Kehadiran_Ahli: data.kehadiranAhli || '',
    Kehadiran_Guru: data.kehadiranGuru || '',
    Tajuk: data.tajuk || '',
    Objektif: data.objektif || '',
    Aktiviti: data.aktiviti || '',
    PIKEBM: data.pikebm || 'DILAKSANAKAN',
    Refleksi: data.refleksi || '',
    Disediakan_Oleh: data.disediakanOleh || '',
    Disahkan_Oleh: data.disahkanOleh || 'ENCIK UMAR DANI BIN AHMAD',
    Kemaskini: new Date().toISOString(),
    Status: 'ACTIVE'
  };

  upsertRow_(sheet, 'RPH_T3', 'RPH_ID', rowObj);
  return { rphId: rphId };
}

function findActiveRowById_(sheet, schemaKey, keyField, idValue) {
  if (!sheet || !idValue || sheet.getLastRow() <= 1) return null;
  var rows = readObjects_(sheet);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][keyField]) === String(idValue) && isActive_(rows[i])) {
      return rows[i];
    }
  }
  return null;
}

function isSafeDriveHttpsUrl_(url) {
  return /^https:\/\/drive\.google\.com\//i.test(String(url || '').trim());
}

function isFileInFolder_(file, targetFolderId) {
  if (!file || !targetFolderId) return false;
  try {
    if (file.isTrashed()) return false;
    var parents = file.getParents();
    while (parents.hasNext()) {
      if (parents.next().getId() === targetFolderId) return true;
    }
  } catch (e) {}
  return false;
}

function isDriveFileIdInOprArchive_(ss, fileId) {
  var fid = String(fileId || '').trim();
  if (!fid) return false;
  try {
    var folder = getOrCreateArchiveFolderFast_(ss, 'Laporan_Aktiviti');
    if (!folder) return false;
    var file = DriveApp.getFileById(fid);
    return isFileInFolder_(file, folder.getId());
  } catch (e) {
    return false;
  }
}

/**
 * Muat naik gambar & PDF OPR ke Google Drive DI LUAR ScriptLock supaya 10-25+ guru
 * boleh menghantar OPR serentak secara selari (~0.5s pegangan lock untuk tulis Sheet sahaja).
 */
function prepareLaporanAktivitiUploads_(ss, data) {
  var id = String(data.id || ('LAP_' + Date.now())).trim();
  var isEdit = Boolean(data.isEdit);
  var sheet = ss.getSheetByName('Laporan_Aktiviti');
  var existing = sheet ? findActiveRowById_(sheet, 'Laporan_Aktiviti', 'ID', id) : null;

  // Elak muat naik berganda ke Drive jika cubaan semula (retry) bagi rekod baharu yang sudah berjaya di pelayan
  if (!isEdit && existing) {
    var exImgs = [];
    try { exImgs = JSON.parse(existing.Gambar_JSON || '[]'); } catch (e) {}
    return {
      id: id,
      deduplicatedResult: {
        id: id,
        pdfUrl: existing.PDF_URL || '',
        gambarCount: Array.isArray(exImgs) ? exImgs.length : 0,
        deduplicated: true
      }
    };
  }

  // Bina senarai ID Drive sedia ada milik rekod asal (untuk edit)
  var existingAllowedImgIds = {};
  var existingPdfId = '';
  if (existing) {
    if (existing.PDF_URL) existingPdfId = extractDriveFileId_(existing.PDF_URL);
    try {
      var prevImgs = JSON.parse(existing.Gambar_JSON || '[]');
      if (Array.isArray(prevImgs)) {
        prevImgs.forEach(function (u) {
          var fid = extractDriveFileId_(u);
          if (fid) existingAllowedImgIds[fid] = true;
        });
      }
    } catch (ePrev) {}
  }

  var rawImages = Array.isArray(data.gambarList) ? data.gambarList.filter(Boolean) : [];
  if (rawImages.length > MAX_OPR_IMAGES) {
    throw new Error('Maksimum ' + MAX_OPR_IMAGES + ' keping gambar aktiviti dibenarkan.');
  }
  var hasNewImageUpload = rawImages.some(function (imgItem) {
    return typeof imgItem === 'string' && imgItem.indexOf('data:image/') === 0;
  });
  var hasRemoteItems = rawImages.some(function (imgItem) {
    return typeof imgItem === 'string' && imgItem.indexOf('data:image/') !== 0;
  }) || Boolean(data.pdfUrl);
  var needsDrive = hasNewImageUpload || Boolean(data.pdfBase64) || hasRemoteItems;
  var folder = needsDrive ? getOrCreateArchiveFolderFast_(ss, 'Laporan_Aktiviti') : null;
  var archiveFolderId = folder ? folder.getId() : '';

  var savedImages = [];
  var createdFileIds = [];
  try {
    rawImages.forEach(function (imgItem, idx) {
      if (typeof imgItem === 'string' && imgItem.indexOf('data:image/') === 0 && folder) {
        var imgSaved = saveDataUrlToDrive_(folder, imgItem, id + '_img' + (idx + 1) + '.jpg', {
          allowedMimes: ALLOWED_OPR_IMAGE_MIMES,
          maxBytes: MAX_OPR_IMAGE_BYTES
        });
        savedImages.push(imgSaved.url);
        if (imgSaved.id) createdFileIds.push(imgSaved.id);
      } else if (typeof imgItem === 'string' && imgItem.trim()) {
        // Sahkan pautan sedia ada mestilah URL Drive sah milik rekod asal atau folder arkib OPR
        var cleanUrl = imgItem.trim();
        var refId = extractDriveFileId_(cleanUrl);
        var inArchive = false;
        if (refId && archiveFolderId) {
          try {
            inArchive = isFileInFolder_(DriveApp.getFileById(refId), archiveFolderId);
          } catch (eChk) {}
        }
        if (!isSafeDriveHttpsUrl_(cleanUrl) || !refId || (!existingAllowedImgIds[refId] && !inArchive)) {
          throw new Error('Pautan gambar Drive tidak sah atau berada di luar folder arkib OPR.');
        }
        savedImages.push(cleanUrl);
      }
    });

    var pdfUrl = '';
    if (data.pdfBase64 && folder) {
      var cleanName = ('Laporan_' + (data.namaProgram || id)).replace(/[^\w\s-]/g, '').slice(0, 60) + '.pdf';
      var pdfSaved = saveDataUrlToDrive_(folder, data.pdfBase64, cleanName, {
        allowedMimes: { 'application/pdf': true },
        maxBytes: MAX_OPR_PDF_BYTES
      });
      pdfUrl = pdfSaved.url;
      if (pdfSaved.id) createdFileIds.push(pdfSaved.id);
    } else if (typeof data.pdfUrl === 'string' && data.pdfUrl.trim()) {
      var rawPdfUrl = data.pdfUrl.trim();
      var pdfFid = extractDriveFileId_(rawPdfUrl);
      var pdfInArchive = false;
      if (pdfFid && archiveFolderId) {
        try {
          pdfInArchive = isFileInFolder_(DriveApp.getFileById(pdfFid), archiveFolderId);
        } catch (ePdfChk) {}
      }
      if (isSafeDriveHttpsUrl_(rawPdfUrl) && pdfFid && (pdfFid === existingPdfId || pdfInArchive)) {
        pdfUrl = rawPdfUrl;
      } else if (existing && existing.PDF_URL && isSafeDriveHttpsUrl_(existing.PDF_URL)) {
        pdfUrl = existing.PDF_URL;
      }
    }

    return {
      id: id,
      savedImages: savedImages,
      pdfUrl: pdfUrl,
      createdFileIds: createdFileIds
    };
  } catch (uploadErr) {
    trashDriveFilesQuietly_(createdFileIds);
    throw uploadErr;
  }
}

function handleSaveLaporanAktiviti_(data, prepared, isAdminAuth) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Laporan_Aktiviti');
  var id = (prepared && prepared.id) || data.id || ('LAP_' + Date.now());
  var isEdit = Boolean(data.isEdit);
  var existing = findActiveRowById_(sheet, 'Laporan_Aktiviti', 'ID', id);

  // Semakan idempotensi kedua di dalam ScriptLock (elak race condition antara 2 retry serentak)
  if (!isEdit && existing) {
    trashDriveFilesQuietly_(prepared && prepared.createdFileIds);
    var exImgs = [];
    try { exImgs = JSON.parse(existing.Gambar_JSON || '[]'); } catch (e) {}
    return {
      id: id,
      pdfUrl: existing.PDF_URL || '',
      gambarCount: Array.isArray(exImgs) ? exImgs.length : 0,
      deduplicated: true
    };
  }

  var resolvedPrepared = prepared || prepareLaporanAktivitiUploads_(ss, data || {});
  var savedImages = resolvedPrepared.savedImages || [];
  var pdfUrl = resolvedPrepared.pdfUrl || '';

  // Hanya Admin (PK Koku) dibenarkan mengubah Status_PK secara langsung
  var safeStatusPk = isAdminAuth
    ? (data.statusPk || (existing && existing.Status_PK) || 'Menunggu Semakan')
    : ((existing && existing.Status_PK) || 'Menunggu Semakan');

  var rowObj = {
    ID: id,
    Unit: data.unit || '',
    Kategori: data.kategori || '',
    Nama_Program: data.namaProgram || '',
    Tarikh: data.tarikh || '',
    Masa: data.masa || '',
    Tempat: data.tempat || '',
    Anjuran: data.anjuran || '',
    Peringkat: data.peringkat || 'Sekolah',
    Bil_Murid: data.bilMurid || '',
    Bil_Guru: data.bilGuru || '',
    Objektif: data.objektif || '',
    Ringkasan: data.ringkasan || '',
    Impak: data.impak || '',
    Gambar_JSON: JSON.stringify(savedImages),
    PDF_URL: pdfUrl,
    Disediakan_Oleh: data.disediakanOleh || '',
    Status_PK: safeStatusPk,
    Kemaskini: new Date().toISOString(),
    Status: 'ACTIVE'
  };

  upsertRow_(sheet, 'Laporan_Aktiviti', 'ID', rowObj);
  return { id: id, pdfUrl: pdfUrl, gambarCount: savedImages.length };
}

function handleToggleSemakLaporan_(id, statusPk) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Laporan_Aktiviti');
  var rows = sheet.getDataRange().getValues();
  var headers = SCHEMA.Laporan_Aktiviti;
  var idIdx = headers.indexOf('ID');
  var stIdx = headers.indexOf('Status_PK');
  var updIdx = headers.indexOf('Kemaskini');
  var statusColIdx = headers.indexOf('Status');
  var safeStatus = sanitizeSheetCell_(String(statusPk || 'Disemak PK Koku').trim());

  for (var i = 1; i < rows.length; i++) {
    if (
      String(rows[i][idIdx]) === String(id) &&
      (statusColIdx < 0 || String(rows[i][statusColIdx] || '').toUpperCase() !== 'DELETED')
    ) {
      sheet.getRange(i + 1, stIdx + 1).setValue(safeStatus);
      sheet.getRange(i + 1, updIdx + 1).setValue(new Date().toISOString());
      return { id: id, statusPk: safeStatus };
    }
  }
  throw new Error('Laporan tidak ditemui: ' + id);
}

function handleSavePenyertaan_(data) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Penyertaan_Pencapaian');
  var id = data.id || ('CAPAI_' + Date.now());
  var muridList = data.senaraiMurid || [];

  var rowObj = {
    ID: id,
    Tarikh: data.tarikh || '',
    Nama_Program: data.namaProgram || '',
    Peringkat: data.peringkat || 'Zon / Daerah',
    Kategori_Unit: data.kategoriUnit || '',
    Unit: data.unit || '',
    Anjuran: data.anjuran || '',
    Pencapaian: data.pencapaian || 'Penyertaan',
    Jenis: data.jenis || (muridList.length > 1 ? 'Kumpulan' : 'Individu'),
    Senarai_Murid_JSON: JSON.stringify(muridList),
    Bil_Murid: muridList.length,
    Guru_Pengiring: data.guruPengiring || '',
    Catatan: data.catatan || '',
    Sumber: data.sumber || 'Manual',
    Kemaskini: new Date().toISOString(),
    Status: 'ACTIVE'
  };

  upsertRow_(sheet, 'Penyertaan_Pencapaian', 'ID', rowObj);
  return { id: id };
}

function handleSaveSwot_(data) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('SWOT');
  var id = data.id || (slug_(data.unit) + '_' + slug_(data.fasa));

  var rowObj = {
    ID: id,
    Unit: data.unit || '',
    Kategori: data.kategori || '',
    Fasa: data.fasa || 'Fasa 1 (P1-P4)',
    Tarikh: data.tarikh || '',
    Kekuatan: data.kekuatan || '',
    Kelemahan: data.kelemahan || '',
    Peluang: data.peluang || '',
    Ancaman: data.ancaman || '',
    Penambahbaikan: data.penambahbaikan || '',
    Disediakan_Oleh: data.disediakanOleh || '',
    Kemaskini: new Date().toISOString(),
    Status: 'ACTIVE'
  };

  upsertRow_(sheet, 'SWOT', 'ID', rowObj);
  return { id: id };
}

function handleSavePertandingan_(data) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Pertandingan_Sekolah');
  var id = data.id || ('TANDING_' + Date.now());
  var pemenang = data.pemenang || []; // [{ kedudukan, kategoriLabel, murid: [{id, nama, kelas, unit}] }]

  var totalPemenang = 0;
  pemenang.forEach(function (g) {
    totalPemenang += (g.murid || []).length;
  });

  var rowObj = {
    ID: id,
    Nama_Pertandingan: data.namaPertandingan || '',
    Tarikh: data.tarikh || '',
    Anjuran: data.anjuran || 'Unit Kokurikulum SK Subang Jaya',
    Kategori_Unit: data.kategoriUnit || '',
    Unit: data.unit || '',
    Ringkasan: data.ringkasan || '',
    Pemenang_JSON: JSON.stringify(pemenang),
    Jumlah_Pemenang: totalPemenang,
    Siri_Awalan: data.siriAwalan || ('SKSJ/KOKU/' + new Date().getFullYear()),
    Disediakan_Oleh: data.disediakanOleh || '',
    Kemaskini: new Date().toISOString(),
    Status: 'ACTIVE'
  };

  upsertRow_(sheet, 'Pertandingan_Sekolah', 'ID', rowObj);

  return { id: id, jumlahPemenang: totalPemenang };
}

function handleSaveAjk_(data) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('AJK_Murid');
  var sesi = data.sesi || '2027';
  var id = data.id || (slug_(data.unit) + '_AJK_' + sesi);

  var rowObj = {
    ID: id,
    Unit: data.unit || '',
    Kategori: data.kategori || '',
    Sesi: sesi,
    Senarai_AJK_JSON: JSON.stringify(data.senaraiAjk || []),
    Disediakan_Oleh: data.disediakanOleh || '',
    Kemaskini: new Date().toISOString(),
    Status: 'ACTIVE'
  };

  upsertRow_(sheet, 'AJK_Murid', 'ID', rowObj);
  return { id: id };
}

function handleSaveMurid_(data) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Murid');
  var id = data.idMurid || ('M' + Date.now().toString().slice(-6));

  // Baca rekod lama murid (jika edit) supaya dapat kesan pertukaran unit untuk auto-segerak Sheets Kehadiran
  var prevUnits = [];
  if (data.idMurid && sheet.getLastRow() > 1) {
    var existingRows = readObjects_(sheet);
    for (var i = 0; i < existingRows.length; i++) {
      if (String(existingRows[i].ID_Murid) === String(id)) {
        [existingRows[i].Unit_Beruniform, existingRows[i].Kelab_Persatuan, existingRows[i].Sukan_Permainan].forEach(function (u) {
          if (u) prevUnits.push(String(u).trim());
        });
        break;
      }
    }
  }

  var rowObj = {
    ID_Murid: id,
    Nama: String(data.nama || '').trim().toUpperCase(),
    Kelas: String(data.kelas || '').trim(),
    Tahun: String(data.tahun || '').trim(),
    Jantina: String(data.jantina || '').trim().toUpperCase(),
    Unit_Beruniform: data.unitBeruniform || '',
    Kelab_Persatuan: data.kelabPersatuan || '',
    Sukan_Permainan: data.sukanPermainan || '',
    Status: 'ACTIVE'
  };

  upsertRow_(sheet, 'Murid', 'ID_Murid', rowObj);
  var extSyncRes = syncStudentToExternalAttendance_(ss, rowObj, prevUnits);
  var out = { idMurid: id, syncedExternal: Boolean(extSyncRes && extSyncRes.synced) };
  if (extSyncRes && extSyncRes.fullUnits && extSyncRes.fullUnits.length > 0) {
    out.syncWarning = 'Amaran: Tab unit Google Sheets penuh (had ' + T2_MAX_STUDENTS + ' murid) bagi: ' + extSyncRes.fullUnits.join(', ') + '.';
  }
  return out;
}

function handleDeleteMurid_(idMurid) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var studentHint = findActiveRowById_(ss.getSheetByName('Murid'), 'Murid', 'ID_Murid', idMurid);
  var res = handleSoftDelete_('Murid', 'ID_Murid', idMurid);
  var extRemoved = removeStudentFromExternalAttendance_(ss, idMurid, studentHint);
  res.syncedExternal = extRemoved;
  return res;
}

function handleImportMuridBulk_(rows) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Murid');
  var toAppend = [];
  var importedObjs = [];
  var base = Date.now().toString().slice(-5);

  rows.forEach(function (r, idx) {
    if (!r.nama) return;
    var obj = {
      ID_Murid: r.idMurid || ('M' + base + '_' + (idx + 1)),
      Nama: String(r.nama).trim().toUpperCase(),
      Kelas: String(r.kelas || '').trim(),
      Tahun: String(r.tahun || '').trim(),
      Jantina: String(r.jantina || '').trim().toUpperCase(),
      Unit_Beruniform: r.unitBeruniform || '',
      Kelab_Persatuan: r.kelabPersatuan || '',
      Sukan_Permainan: r.sukanPermainan || '',
      Status: 'ACTIVE'
    };
    importedObjs.push(obj);
    toAppend.push([
      sanitizeSheetCell_(obj.ID_Murid),
      sanitizeSheetCell_(obj.Nama),
      sanitizeSheetCell_(obj.Kelas),
      sanitizeSheetCell_(obj.Tahun),
      sanitizeSheetCell_(obj.Jantina),
      sanitizeSheetCell_(obj.Unit_Beruniform),
      sanitizeSheetCell_(obj.Kelab_Persatuan),
      sanitizeSheetCell_(obj.Sukan_Permainan),
      'ACTIVE'
    ]);
  });

  if (toAppend.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, toAppend.length, SCHEMA.Murid.length).setValues(toAppend);
    syncBulkStudentsToExternalAttendance_(ss, importedObjs);
  }
  return { imported: toAppend.length };
}

function handleSaveMuridTahun3_(data) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ensureSchemaTab_(ss, 'Murid_T3');
  if (isExcludedTahun3Unit_(data.kelabPersatuan)) {
    throw new Error('Kelab Kerjaya tidak ditawarkan bagi murid Kokurikulum Tahun 3.');
  }
  var id = data.idMurid || ('M3_' + Date.now().toString().slice(-6));

  var prevUnits = [];
  if (data.idMurid && sheet.getLastRow() > 1) {
    var existingRows = readObjects_(sheet);
    for (var i = 0; i < existingRows.length; i++) {
      if (String(existingRows[i].ID_Murid) === String(id)) {
        [existingRows[i].Unit_Beruniform, existingRows[i].Kelab_Persatuan, existingRows[i].Sukan_Permainan].forEach(function (u) {
          if (u) prevUnits.push(String(u).trim());
        });
        break;
      }
    }
  }

  var rowObj = {
    ID_Murid: id,
    Nama: String(data.nama || '').trim().toUpperCase(),
    Kelas: String(data.kelas || '').trim(),
    Tahun: String(data.tahun || '3').trim() || '3',
    Jantina: String(data.jantina || '').trim().toUpperCase(),
    Unit_Beruniform: data.unitBeruniform || '',
    Kelab_Persatuan: data.kelabPersatuan || '',
    Sukan_Permainan: data.sukanPermainan || '',
    Status: 'ACTIVE'
  };

  upsertRow_(sheet, 'Murid_T3', 'ID_Murid', rowObj);
  var extSyncRes = syncStudentToExternalTahun3Attendance_(ss, rowObj, prevUnits);
  var out = { idMurid: id, syncedExternal: Boolean(extSyncRes && extSyncRes.synced) };
  if (extSyncRes && extSyncRes.fullUnits && extSyncRes.fullUnits.length > 0) {
    out.syncWarning = 'Amaran: Tab unit Google Sheets Tahun 3 penuh (had ' + T3_MAX_STUDENTS + ' murid) bagi: ' + extSyncRes.fullUnits.join(', ') + '.';
  }
  return out;
}

function handleDeleteMuridTahun3_(idMurid) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var t3Sheet = ensureSchemaTab_(ss, 'Murid_T3');
  var studentHint = findActiveRowById_(t3Sheet, 'Murid_T3', 'ID_Murid', idMurid);
  var res = handleSoftDelete_('Murid_T3', 'ID_Murid', idMurid);
  var extRemoved = removeStudentFromExternalTahun3Attendance_(ss, idMurid, studentHint);
  res.syncedExternal = extRemoved;
  return res;
}

function handleImportMuridTahun3Bulk_(rows) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ensureSchemaTab_(ss, 'Murid_T3');
  var toAppend = [];
  var importedObjs = [];
  var base = Date.now().toString().slice(-5);

  rows.forEach(function (r, idx) {
    if (!r.nama) return;
    var cleanKp = isExcludedTahun3Unit_(r.kelabPersatuan) ? '' : (r.kelabPersatuan || '');
    var obj = {
      ID_Murid: r.idMurid || ('M3_' + base + '_' + (idx + 1)),
      Nama: String(r.nama).trim().toUpperCase(),
      Kelas: String(r.kelas || '').trim(),
      Tahun: String(r.tahun || '3').trim() || '3',
      Jantina: String(r.jantina || '').trim().toUpperCase(),
      Unit_Beruniform: r.unitBeruniform || '',
      Kelab_Persatuan: cleanKp,
      Sukan_Permainan: r.sukanPermainan || '',
      Status: 'ACTIVE'
    };
    importedObjs.push(obj);
    toAppend.push([
      sanitizeSheetCell_(obj.ID_Murid),
      sanitizeSheetCell_(obj.Nama),
      sanitizeSheetCell_(obj.Kelas),
      sanitizeSheetCell_(obj.Tahun),
      sanitizeSheetCell_(obj.Jantina),
      sanitizeSheetCell_(obj.Unit_Beruniform),
      sanitizeSheetCell_(obj.Kelab_Persatuan),
      sanitizeSheetCell_(obj.Sukan_Permainan),
      'ACTIVE'
    ]);
  });

  if (toAppend.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, toAppend.length, SCHEMA.Murid_T3.length).setValues(toAppend);
    syncBulkStudentsToExternalTahun3Attendance_(ss, importedObjs);
  }
  return { imported: toAppend.length };
}

function handleSaveTetapan_(kvMap) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Tetapan');
  var cleanMap = {};
  Object.keys(kvMap || {}).forEach(function (key) {
    // Hanya terima kunci tetapan yang sah & sekat kunci sensitif (ubah melalui tindakan khas sahaja)
    if (SENSITIVE_TETAPAN_KEYS[key] || !ALLOWED_TETAPAN_KEYS[key]) return;
    cleanMap[key] = kvMap[key];
  });

  if (cleanMap.gb_signature_dataurl !== undefined) {
    var sigVal = String(cleanMap.gb_signature_dataurl || '').trim();
    if (sigVal !== '') {
      if (sigVal.indexOf('data:image/png;base64,') !== 0) {
        throw new Error('Format tandatangan digital tidak sah (hanya PNG lutsinar dibenarkan).');
      }
      if (sigVal.length > 49500) {
        throw new Error('Saiz tandatangan digital melebihi had maksimum sel Google Sheets (49,500 aksara).');
      }
    }
    cleanMap.gb_signature_dataurl = sigVal;
  }

  if (cleanMap.kehadiran_sheet_url !== undefined) {
    var rawT2Url = String(cleanMap.kehadiran_sheet_url || '').trim();
    var extractedId = extractSpreadsheetId_(rawT2Url);
    if (rawT2Url !== '' && !extractedId) {
      throw new Error('URL atau ID Google Sheets Kehadiran Tahap 2 tidak sah.');
    }
    if (extractedId) {
      validateExternalKehadiranStructure_(SpreadsheetApp.openById(extractedId), false);
    }
    cleanMap.kehadiran_sheet_id = extractedId;
    cleanMap.kehadiran_sheet_url = extractedId
      ? ('https://docs.google.com/spreadsheets/d/' + extractedId + '/edit')
      : '';
  } else if (cleanMap.kehadiran_sheet_id !== undefined) {
    var rawT2Id = String(cleanMap.kehadiran_sheet_id || '').trim();
    var eid = extractSpreadsheetId_(rawT2Id);
    if (rawT2Id !== '' && !eid) {
      throw new Error('ID Google Sheets Kehadiran Tahap 2 tidak sah.');
    }
    if (eid) {
      validateExternalKehadiranStructure_(SpreadsheetApp.openById(eid), false);
    }
    cleanMap.kehadiran_sheet_id = eid;
    cleanMap.kehadiran_sheet_url = eid
      ? ('https://docs.google.com/spreadsheets/d/' + eid + '/edit')
      : '';
  }

  if (cleanMap.kehadiran_t3_sheet_url !== undefined) {
    var rawT3Url = String(cleanMap.kehadiran_t3_sheet_url || '').trim();
    var extractedT3Id = extractSpreadsheetId_(rawT3Url);
    if (rawT3Url !== '' && !extractedT3Id) {
      throw new Error('URL atau ID Google Sheets Kehadiran Tahun 3 tidak sah.');
    }
    if (extractedT3Id) {
      validateExternalKehadiranStructure_(SpreadsheetApp.openById(extractedT3Id), true);
    }
    cleanMap.kehadiran_t3_sheet_id = extractedT3Id;
    cleanMap.kehadiran_t3_sheet_url = extractedT3Id
      ? ('https://docs.google.com/spreadsheets/d/' + extractedT3Id + '/edit')
      : '';
  } else if (cleanMap.kehadiran_t3_sheet_id !== undefined) {
    var rawT3Id = String(cleanMap.kehadiran_t3_sheet_id || '').trim();
    var eidT3 = extractSpreadsheetId_(rawT3Id);
    if (rawT3Id !== '' && !eidT3) {
      throw new Error('ID Google Sheets Kehadiran Tahun 3 tidak sah.');
    }
    if (eidT3) {
      validateExternalKehadiranStructure_(SpreadsheetApp.openById(eidT3), true);
    }
    cleanMap.kehadiran_t3_sheet_id = eidT3;
    cleanMap.kehadiran_t3_sheet_url = eidT3
      ? ('https://docs.google.com/spreadsheets/d/' + eidT3 + '/edit')
      : '';
  }

  if (cleanMap.arkib_folder_id !== undefined) {
    try {
      PropertiesService.getScriptProperties().deleteProperty('arkib_sub_LAPORAN_AKTIVITI');
    } catch (eArk) {}
  }

  Object.keys(cleanMap).forEach(function (key) {
    upsertRow_(sheet, 'Tetapan', 'Kunci', {
      Kunci: key,
      Nilai: typeof cleanMap[key] === 'object' ? JSON.stringify(cleanMap[key]) : String(cleanMap[key]),
      Catatan: 'Dikemaskini melalui Koku360'
    });
  });
  return { updated: true };
}

function handleChangeAdminPasscode_(currentPasscode, newPasscode) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var cur = String(currentPasscode || '').trim();
  var next = String(newPasscode || '').trim();

  if (!verifyStoredPasscode_(ss, 'admin', cur)) {
    throw new Error('Kata laluan Admin semasa tidak tepat.');
  }
  if (next.length < 4) {
    throw new Error('Kata laluan baharu mestilah sekurang-kurangnya 4 aksara.');
  }
  if (verifyStoredPasscode_(ss, 'portal', next)) {
    throw new Error('Kata laluan Admin mestilah berbeza daripada kata laluan guru.');
  }

  storeHashedPasscode_('admin', next);
  maskLegacyTetapanPasscode_(ss, 'admin_passcode');
  clearAuthFailures_('admin');
  return { updated: true };
}

function handleChangePortalPasscode_(newPasscode) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var next = String(newPasscode || '').trim();

  if (next.length < 4) {
    throw new Error('Kata laluan guru baharu mestilah sekurang-kurangnya 4 aksara.');
  }
  if (verifyStoredPasscode_(ss, 'admin', next)) {
    throw new Error('Kata laluan guru mestilah berbeza daripada kata laluan Admin.');
  }

  storeHashedPasscode_('portal', next);
  maskLegacyTetapanPasscode_(ss, 'portal_passcode');
  clearAuthFailures_('portal');
  return { updated: true };
}

/**
 * PADAM SELAMAT (SOFT DELETE): Tandakan Status = 'DELETED' supaya SU/PK Koku masih boleh pulihkan jika tersilap padam!
 */
function handleSoftDelete_(sheetName, keyField, idValue) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  var headers = SCHEMA[sheetName];
  var keyIdx = headers.indexOf(keyField);
  var statusIdx = headers.indexOf('Status');
  var updIdx = headers.indexOf('Kemaskini');

  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][keyIdx]) === String(idValue)) {
      if (statusIdx >= 0) sheet.getRange(i + 1, statusIdx + 1).setValue('DELETED');
      if (updIdx >= 0) sheet.getRange(i + 1, updIdx + 1).setValue(new Date().toISOString());
      return { deleted: true, id: idValue };
    }
  }
  return { deleted: false, id: idValue };
}

/* ============================================================================
 * UTILITI DALAMAN (UPSERT, DRIVE ARKIB, CHUNKED CACHE)
 * ============================================================================ */

function readObjects_(sheet) {
  if (!sheet || sheet.getLastRow() <= 1) return [];
  var values = sheet.getDataRange().getValues();
  var headers = values[0];
  var list = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (!row[0] && !row[1]) continue;
    var obj = {};
    for (var j = 0; j < headers.length; j++) {
      var v = row[j];
      if (v instanceof Date) {
        obj[headers[j]] = Utilities.formatDate(v, APP_TIMEZONE, 'yyyy-MM-dd');
      } else {
        obj[headers[j]] = v;
      }
    }
    list.push(obj);
  }
  return list;
}

// Kolum pecahan/teks yang mesti diformat Plain Text (@) agar Google Sheets TIDAK menukar "5/5" kepada tarikh 2026-05-05!
var PLAIN_TEXT_FIELDS = {
  Kehadiran_Ahli: true,
  Kehadiran_Guru: true,
  Jumlah_Guru: true,
  Bil_Murid: true,
  Bil_Guru: true,
  Masa: true,
  Sesi: true
};

// Lindungi semua sel teks daripada salah tafsir formula Google Sheets (termasuk kolum '@',
// formula negatif berhuruf seperti "-HYPERLINK(...)", serta ruang/baris baharu di hadapan)
// tanpa merosakkan tanda sengkang tunggal ("-").
function sanitizeSheetCell_(val) {
  if (typeof val !== 'string') return val;
  var trimmed = val.trim();
  if (trimmed === '-' || trimmed === '—' || trimmed === '–') return val;
  if (/^[=+@\t\r\n]/.test(val) || /^[=+\-@]/.test(trimmed)) {
    return "'" + val;
  }
  return val;
}

function upsertRow_(sheet, schemaKey, keyField, rowObj) {
  var headers = SCHEMA[schemaKey];
  var keyIdx = headers.indexOf(keyField);
  var newRow = headers.map(function (h) {
    var rawVal = rowObj[h] !== undefined ? rowObj[h] : '';
    return sanitizeSheetCell_(rawVal);
  });

  var targetRow = sheet.getLastRow() + 1;
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    var keys = sheet.getRange(2, keyIdx + 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < keys.length; i++) {
      if (String(keys[i][0]) === String(rowObj[keyField])) {
        targetRow = i + 2;
        break;
      }
    }
  }

  // Format sel teks pecahan kepada '@' sebelum setValues supaya nilai seperti "5/5" kekal teks biasa
  headers.forEach(function (h, colIdx) {
    if (PLAIN_TEXT_FIELDS[h]) {
      sheet.getRange(targetRow, colIdx + 1).setNumberFormat('@');
    }
  });

  sheet.getRange(targetRow, 1, 1, headers.length).setValues([newRow]);
}

function getOrCreateArchiveFolder_(ss, subFolderName) {
  var tetapanSheet = ss.getSheetByName('Tetapan');
  var rows = readObjects_(tetapanSheet);
  var rootId = '';
  rows.forEach(function (r) {
    if (r.Kunci === 'arkib_folder_id') rootId = String(r.Nilai || '').trim();
  });

  var rootFolder;
  if (rootId) {
    try {
      rootFolder = DriveApp.getFolderById(rootId);
    } catch (e) {
      rootFolder = null;
    }
  }
  if (!rootFolder) {
    var existing = DriveApp.getFoldersByName('KOKU360_ARKIB_PK_KOKU');
    rootFolder = existing.hasNext() ? existing.next() : DriveApp.createFolder('KOKU360_ARKIB_PK_KOKU');
    upsertRow_(tetapanSheet, 'Tetapan', 'Kunci', {
      Kunci: 'arkib_folder_id',
      Nilai: rootFolder.getId(),
      Catatan: 'Folder Arkib Automatik PK Kokurikulum'
    });
  }

  var subs = rootFolder.getFoldersByName(subFolderName);
  return subs.hasNext() ? subs.next() : rootFolder.createFolder(subFolderName);
}

/**
 * Dapatkan subfolder Arkib Drive dengan pantas daripada cache ScriptProperties (tanpa ScriptLock pada keadaan biasa).
 * Hanya guna ScriptLock ringkas sekali sahaja pada penciptaan folder pertama untuk elak folder berganda.
 */
function getOrCreateArchiveFolderFast_(ss, subFolderName) {
  var props = PropertiesService.getScriptProperties();
  var subPropKey = 'arkib_sub_' + slug_(subFolderName);
  var cachedSubId = props.getProperty(subPropKey);
  if (cachedSubId) {
    try {
      var cachedFolder = DriveApp.getFolderById(cachedSubId);
      if (cachedFolder && !cachedFolder.isTrashed()) {
        return cachedFolder;
      }
    } catch (e) {}
  }

  var initLock = LockService.getScriptLock();
  var gotLock = initLock.tryLock(15000);
  try {
    var retrySubId = props.getProperty(subPropKey);
    if (retrySubId) {
      try {
        var f2 = DriveApp.getFolderById(retrySubId);
        if (f2 && !f2.isTrashed()) return f2;
      } catch (e2) {}
    }
    var subFolder = getOrCreateArchiveFolder_(ss, subFolderName);
    try {
      props.setProperty(subPropKey, subFolder.getId());
    } catch (e3) {}
    return subFolder;
  } finally {
    if (gotLock) initLock.releaseLock();
  }
}

function trashDriveFilesQuietly_(fileIds) {
  if (!Array.isArray(fileIds) || fileIds.length === 0) return 0;
  var trashed = 0;
  for (var i = 0; i < fileIds.length; i++) {
    var fid = String(fileIds[i] || '').trim();
    if (!fid) continue;
    try {
      var f = DriveApp.getFileById(fid);
      if (f && !f.isTrashed()) {
        f.setTrashed(true);
        trashed++;
      }
    } catch (e) {}
  }
  return trashed;
}

/**
 * Utiliti Admin (boleh dijalankan manual dari editor Apps Script atau melalui tindakan POST Admin
 * `cleanupDeletedOprFiles`): memindahkan fail gambar & PDF di Drive bagi rekod Laporan_Aktiviti
 * berstatus `DELETED` ke Trash (hanya jika tidak dirujuk oleh mana-mana rekod ACTIVE).
 */
function cleanupDeletedOprDriveFiles() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Laporan_Aktiviti');
  if (!sheet || sheet.getLastRow() <= 1) return { trashedFiles: 0, scannedDeletedRows: 0 };

  var rows = readObjects_(sheet);
  var activeFileIds = {};
  var candidateIds = {};
  var deletedRowCount = 0;

  rows.forEach(function (rec) {
    var ids = [];
    if (rec.PDF_URL) {
      var pdfId = extractDriveFileId_(rec.PDF_URL);
      if (pdfId) ids.push(pdfId);
    }
    if (rec.Gambar_JSON) {
      try {
        var arr = JSON.parse(rec.Gambar_JSON);
        if (Array.isArray(arr)) {
          arr.forEach(function (u) {
            var gid = extractDriveFileId_(u);
            if (gid) ids.push(gid);
          });
        }
      } catch (e) {}
    }

    if (isActive_(rec)) {
      ids.forEach(function (fid) { activeFileIds[fid] = true; });
    } else {
      deletedRowCount++;
      ids.forEach(function (fid) { candidateIds[fid] = true; });
    }
  });

  var toTrash = Object.keys(candidateIds).filter(function (fid) {
    return !activeFileIds[fid] && isDriveFileIdInOprArchive_(ss, fid);
  });
  var trashedCount = trashDriveFilesQuietly_(toTrash);
  return { trashedFiles: trashedCount, scannedDeletedRows: deletedRowCount };
}

function saveDataUrlToDrive_(folder, dataUrl, fileName, opts) {
  var raw = String(dataUrl || '');
  var commaIdx = raw.indexOf(',');
  if (commaIdx <= 0) {
    throw new Error('Format fail data URL tidak sah.');
  }
  var meta = raw.slice(0, commaIdx);
  var b64 = raw.slice(commaIdx + 1);
  var mimeMatch = meta.match(/^data:([^;]+);.*base64$/i);
  if (!mimeMatch) {
    throw new Error('Format pengekodan base64 fail tidak sah.');
  }
  var mimeType = String(mimeMatch[1] || '').toLowerCase().trim();
  if (opts && opts.allowedMimes && !opts.allowedMimes[mimeType]) {
    throw new Error('Jenis fail tidak dibenarkan (' + mimeType + ').');
  }

  var bytes = Utilities.base64Decode(b64);
  if (opts && opts.maxBytes && bytes.length > opts.maxBytes) {
    throw new Error('Saiz fail melebihi had maksimum yang dibenarkan.');
  }
  var blob = Utilities.newBlob(bytes, mimeType, fileName);
  var file = folder.createFile(blob);

  // Ingat polisi perkongsian Drive (ANYONE vs DOMAIN) dalam ScriptProperties supaya domain MOE tidak buat 2 panggilan gagal setiap fail
  var props = PropertiesService.getScriptProperties();
  var mode = props.getProperty('drive_sharing_mode') || 'ANYONE';
  if (mode === 'DOMAIN') {
    try {
      file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (eDom) {}
  } else if (mode !== 'NONE') {
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (e) {
      try {
        file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
        props.setProperty('drive_sharing_mode', 'DOMAIN');
      } catch (e2) {
        props.setProperty('drive_sharing_mode', 'NONE');
      }
    }
  }
  return { id: file.getId(), url: file.getUrl() };
}

function extractDriveFileId_(urlOrId) {
  var raw = String(urlOrId || '').trim();
  if (!raw) return '';
  var m1 = raw.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  if (m1) return m1[1];
  var m2 = raw.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (m2) return m2[1];
  if (/^[a-zA-Z0-9_-]{20,}$/.test(raw)) return raw;
  return '';
}

function resolveDriveImagesBase64_(ss, urls) {
  if (!Array.isArray(urls) || urls.length === 0) return [];
  // Senarai putih keselamatan: hanya benarkan ID fail yang benar-benar wujud dalam tab Laporan_Aktiviti
  var allowedIds = {};
  var lapSheet = ss.getSheetByName('Laporan_Aktiviti');
  if (lapSheet && lapSheet.getLastRow() > 1) {
    readObjects_(lapSheet).forEach(function (rec) {
      if (!isActive_(rec) || !rec.Gambar_JSON) return;
      try {
        var arr = JSON.parse(rec.Gambar_JSON);
        if (Array.isArray(arr)) {
          arr.forEach(function (u) {
            var fid = extractDriveFileId_(u);
            if (fid) allowedIds[fid] = true;
          });
        }
      } catch (e) {}
    });
  }

  var out = [];
  var capped = urls.slice(0, 4);
  var archiveFolderId = '';
  try {
    var arkFolder = getOrCreateArchiveFolderFast_(ss, 'Laporan_Aktiviti');
    archiveFolderId = arkFolder ? arkFolder.getId() : '';
  } catch (eArk) {}

  for (var i = 0; i < capped.length; i++) {
    var item = String(capped[i] || '').trim();
    if (!item) {
      out.push('');
      continue;
    }
    if (item.indexOf('data:image/') === 0) {
      out.push(item);
      continue;
    }
    var fid = extractDriveFileId_(item);
    if (!fid || !allowedIds[fid]) {
      // Kekalkan kedudukan indeks 1-ke-1 supaya pratonton gambar di klien tidak berganjak
      out.push('');
      continue;
    }
    try {
      var driveFile = DriveApp.getFileById(fid);
      if (archiveFolderId && !isFileInFolder_(driveFile, archiveFolderId)) {
        out.push('');
        continue;
      }
      var blob = driveFile.getBlob();
      var mime = String(blob.getContentType() || '').toLowerCase().trim();
      if (!ALLOWED_OPR_IMAGE_MIMES[mime]) {
        out.push('');
        continue;
      }
      out.push('data:' + mime + ';base64,' + Utilities.base64Encode(blob.getBytes()));
    } catch (err) {
      // Kekalkan slot kosong supaya indeks imej lain tidak berganjak
      out.push('');
    }
  }
  return out;
}

function slug_(str) {
  return String(str || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function setChunkedCache_(key, dataObj, ttl) {
  try {
    var cache = CacheService.getScriptCache();
    var str = JSON.stringify(dataObj);
    var chunkSize = 90000;
    var count = Math.ceil(str.length / chunkSize);
    if (count > CACHE_MAX_CHUNKS) return; // Elak lebihi had cache jika data terlalu besar
    var toPut = {};
    toPut[key + '_meta'] = String(count);
    for (var i = 0; i < count; i++) {
      toPut[key + '_' + i] = str.slice(i * chunkSize, (i + 1) * chunkSize);
    }
    cache.putAll(toPut, ttl);
  } catch (e) {
    // Abaikan ralat cache; sistem terus baca dari Sheets
  }
}

function getChunkedCache_(key) {
  try {
    var cache = CacheService.getScriptCache();
    var countStr = cache.get(key + '_meta');
    if (!countStr) return null;
    var count = Number(countStr);
    var keys = [];
    for (var i = 0; i < count; i++) keys.push(key + '_' + i);
    var chunks = cache.getAll(keys);
    var full = '';
    for (var j = 0; j < count; j++) {
      if (!chunks[key + '_' + j]) return null;
      full += chunks[key + '_' + j];
    }
    return JSON.parse(full);
  } catch (e) {
    return null;
  }
}

function getCacheVersion_() {
  try {
    return String(PropertiesService.getScriptProperties().getProperty('koku360_cache_ver') || '0');
  } catch (e) {
    return '0';
  }
}

function bumpCacheVersion_() {
  try {
    var props = PropertiesService.getScriptProperties();
    var next = String((Number(props.getProperty('koku360_cache_ver') || 0) || 0) + 1);
    props.setProperty('koku360_cache_ver', next);
  } catch (e) {}
}

function clearAllCaches_() {
  try {
    var cache = CacheService.getScriptCache();
    var keys = ['koku360_bootstrap_meta', 'koku360_t3_bootstrap_meta'];
    for (var i = 0; i < CACHE_MAX_CHUNKS; i++) {
      keys.push('koku360_bootstrap_' + i);
      keys.push('koku360_t3_bootstrap_' + i);
    }
    EXTERNAL_UNIT_TABS.forEach(function (u) {
      var uk = 'koku360_uatt_' + slug_(u.nama);
      var ukT3 = 'koku360_t3_uatt_' + slug_(u.nama);
      keys.push(uk + '_meta', ukT3 + '_meta');
      for (var j = 0; j < UNIT_CACHE_MAX_CHUNKS; j++) {
        keys.push(uk + '_' + j, ukT3 + '_' + j);
      }
    });
    cache.removeAll(keys);
  } catch (e) {}
}

/* ============================================================================
 * PENGESAHAN KATA LALUAN (SHA-256 + SALT + RATE LIMIT) & SHEETS KEHADIRAN HYBRID
 * ============================================================================ */

function isExcludedTahun3Unit_(unitName) {
  var needle = String(unitName || '').trim().toLowerCase();
  return needle === 'kelab kerjaya' || needle === 'kerjaya';
}

function sha256Hex_(input) {
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(input || ''), Utilities.Charset.UTF_8);
  var hex = '';
  for (var i = 0; i < digest.length; i++) {
    var b = digest[i] < 0 ? digest[i] + 256 : digest[i];
    hex += (b < 16 ? '0' : '') + b.toString(16);
  }
  return hex;
}

function timingSafeEqual_(a, b) {
  var s1 = String(a || '');
  var s2 = String(b || '');
  var len = Math.max(s1.length, s2.length);
  var diff = s1.length ^ s2.length;
  for (var i = 0; i < len; i++) {
    diff |= (s1.charCodeAt(i) || 0) ^ (s2.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function storeHashedPasscode_(role, plainPasscode) {
  var props = PropertiesService.getScriptProperties();
  var salt = Utilities.getUuid().replace(/-/g, '');
  var hash = sha256Hex_(salt + ':' + String(plainPasscode || '').trim());
  var toSet = {};
  toSet[role + '_pass_salt'] = salt;
  toSet[role + '_pass_hash'] = hash;
  props.setProperties(toSet);
}

function maskLegacyTetapanPasscode_(ss, keyName) {
  try {
    var sheet = ss.getSheetByName('Tetapan');
    if (!sheet || sheet.getLastRow() <= 1) return;
    var rows = sheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0] || '').trim() === keyName) {
        var cur = String(rows[i][1] || '').trim();
        if (cur && cur.indexOf('[TERLINDUNG') !== 0) {
          sheet.getRange(i + 1, 2).setValue('[TERLINDUNG - SCRIPT PROPERTIES]');
        }
        break;
      }
    }
  } catch (e) {}
}

function verifyStoredPasscode_(ss, role, candidate) {
  var clean = String(candidate || '').trim();
  if (!clean) return false;
  var props = PropertiesService.getScriptProperties();
  var salt = props.getProperty(role + '_pass_salt');
  var hash = props.getProperty(role + '_pass_hash');

  if (!salt || !hash) {
    // Auto-migrasi sekali sahaja di bawah ScriptLock ringkas supaya tiada perlumbaan kali pertama
    var migLock = LockService.getScriptLock();
    var gotMigLock = migLock.tryLock(5000);
    try {
      salt = props.getProperty(role + '_pass_salt');
      hash = props.getProperty(role + '_pass_hash');
      if (!salt || !hash) {
        var keyName = role === 'admin' ? 'admin_passcode' : 'portal_passcode';
        var fallback = role === 'admin' ? DEFAULT_ADMIN_PASSCODE : DEFAULT_PORTAL_PASSCODE;
        var legacyVal = getStoredTetapanValue_(ss, keyName, '');
        if (legacyVal.indexOf('[TERLINDUNG') === 0) legacyVal = '';
        var initialPlain = legacyVal || fallback;
        storeHashedPasscode_(role, initialPlain);
        if (legacyVal) maskLegacyTetapanPasscode_(ss, keyName);
        salt = props.getProperty(role + '_pass_salt');
        hash = props.getProperty(role + '_pass_hash');
      }
    } finally {
      if (gotMigLock) migLock.releaseLock();
    }
  }

  return timingSafeEqual_(sha256Hex_(salt + ':' + clean), hash);
}

function checkAuthRateLimit_(role, maxAttempts) {
  try {
    var limit = maxAttempts || AUTH_MAX_ATTEMPTS;
    var count = Number(CacheService.getScriptCache().get('koku360_auth_fail_' + role) || 0);
    if (count >= limit) {
      return 'Terlalu banyak cubaan kata laluan salah. Sila tunggu 2 minit sebelum mencuba semula.';
    }
  } catch (e) {}
  return '';
}

function recordAuthFailure_(role, lockSeconds) {
  try {
    var cache = CacheService.getScriptCache();
    var key = 'koku360_auth_fail_' + role;
    var next = Number(cache.get(key) || 0) + 1;
    cache.put(key, String(next), lockSeconds || AUTH_LOCK_SECONDS);
  } catch (e) {}
}

function clearAuthFailures_(role) {
  try {
    CacheService.getScriptCache().remove('koku360_auth_fail_' + role);
  } catch (e) {}
}

function getStoredTetapanValue_(ss, key, fallback) {
  var sheet = ss.getSheetByName('Tetapan');
  if (!sheet || sheet.getLastRow() <= 1) return fallback;
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0] || '').trim() === key) {
      var val = String(rows[i][1] || '').trim();
      return val || fallback;
    }
  }
  return fallback;
}

function extractSpreadsheetId_(raw) {
  var str = String(raw || '').trim();
  if (!str) return '';
  var m = str.match(/\/spreadsheets\/(?:u\/\d+\/)?d\/([a-zA-Z0-9-_]+)/);
  if (m && m[1]) return m[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(str)) return str;
  return '';
}

function formatIsoDateValue_(v) {
  if (!v) return '';
  if (v instanceof Date) {
    return Utilities.formatDate(v, APP_TIMEZONE, 'yyyy-MM-dd');
  }
  var s = String(v).trim();
  // Sokong format dd/mm/yyyy atau d/m/yyyy dari Google Sheets manual
  var dmy = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);
  if (dmy) {
    var yr = dmy[3].length === 2 ? ('20' + dmy[3]) : dmy[3];
    var mo = ('0' + dmy[2]).slice(-2);
    var dy = ('0' + dmy[1]).slice(-2);
    return yr + '-' + mo + '-' + dy;
  }
  return s;
}

function getHariBMFromIso_(isoStr) {
  if (!isoStr) return '';
  var m = String(isoStr).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  var days = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
  return days[d.getDay()] || '';
}

function findExternalUnitMeta_(unitName) {
  var needle = String(unitName || '').trim().toLowerCase();
  for (var i = 0; i < EXTERNAL_UNIT_TABS.length; i++) {
    var u = EXTERNAL_UNIT_TABS[i];
    if (u.nama.toLowerCase() === needle || u.tab.toLowerCase() === needle) return u;
  }
  return null;
}

function loadExternalTakwim_(extSs) {
  var takwim = { 'Unit Beruniform': [], 'Kelab & Persatuan': [], 'Sukan & Permainan': [] };
  var sh = extSs.getSheetByName('TAKWIM') || extSs.getSheetByName('TARIKH PERJUMPAAN');
  if (!sh || sh.getLastRow() < 4) return takwim;

  var maxCols = Math.min(11, sh.getLastColumn());
  var vals = sh.getRange(4, 1, Math.min(15, sh.getLastRow() - 3), maxCols).getValues();

  // Format baharu (3 kategori bersebelahan: UB col 0-2, KP col 4-6, SP col 8-10)
  var blocks = [
    { cat: 'Unit Beruniform', c: 0 },
    { cat: 'Kelab & Persatuan', c: 4 },
    { cat: 'Sukan & Permainan', c: 8 }
  ];

  blocks.forEach(function (b) {
    if (b.c >= maxCols) return;
    for (var i = 0; i < vals.length; i++) {
      var pNum = Number(vals[i][b.c]) || (i + 1);
      var tarikh = formatIsoDateValue_(vals[i][b.c + 1]);
      var catatan = b.c + 2 < maxCols ? String(vals[i][b.c + 2] || '').trim() : '';
      takwim[b.cat].push({
        perjumpaan: pNum,
        tarikh: tarikh,
        hari: getHariBMFromIso_(tarikh),
        catatan: catatan
      });
    }
  });
  return takwim;
}

/**
 * Baca HANYA tab RINGKASAN_SESI + TAKWIM daripada Google Sheets Kehadiran asing
 * (< 0.4 saat, ~25 KB — mengelakkan bottleneck 1,500 baris dalam bootstrap!).
 */
function loadExternalAttendanceSummary_(extId, minPerjumpaan) {
  var extSs = SpreadsheetApp.openById(extId);
  var baseUrl = 'https://docs.google.com/spreadsheets/d/' + extId + '/edit';
  var ringSheet = extSs.getSheetByName('RINGKASAN_SESI');
  if (!ringSheet || ringSheet.getLastRow() <= 1) {
    throw new Error('Tab "RINGKASAN_SESI" tidak ditemui dalam Google Sheets Kehadiran. Sila jalankan setupKehadiranWorkbook().');
  }

  var extLastUpdated = '';
  try {
    extLastUpdated = DriveApp.getFileById(extId).getLastUpdated().toISOString();
  } catch (eUpd) {}

  var rows = readObjects_(ringSheet);
  var sessions = [];
  var unitLinks = {};

  rows.forEach(function (r) {
    var unit = String(r.Unit || '').trim();
    if (!unit) return;
    var gid = String(r.Gid || '').trim();
    var tab = String(r.Tab || '').trim();
    if (!unitLinks[unit]) {
      unitLinks[unit] = {
        tab: tab,
        gid: gid,
        url: gid ? (baseUrl + '#gid=' + gid) : baseUrl
      };
    }

    var hadirMurid = Number(r.Hadir_Murid || 0);
    var jumlahMurid = Number(r.Jumlah_Murid || 0);
    var hadirGuru = Number(r.Hadir_Guru || 0);
    var jumlahGuruDaftar = Number(r.Jumlah_Guru_Daftar || 0);
    // Sesi dikira dilaksanakan apabila sekurang-kurangnya 1 murid ditanda hadir
    // (elak klik tersasar pada baris guru sahaja menandakan 0% / semua murid TH!)
    if (hadirMurid <= 0) return;

    var tarikh = formatIsoDateValue_(r.Tarikh);
    var peratus = jumlahMurid > 0 ? Math.min(100, Math.round((hadirMurid / jumlahMurid) * 1000) / 10) : 0;

    sessions.push({
      Sesi_ID: String(r.Sesi_ID || (slug_(unit) + '_P' + r.Perjumpaan)),
      Unit: unit,
      Kategori: String(r.Kategori || ''),
      Perjumpaan: Number(r.Perjumpaan || 0),
      Tarikh: tarikh,
      Hari: getHariBMFromIso_(tarikh),
      Masa: String(r.Masa || '').trim(),
      Tempat: String(r.Tempat || '').trim(),
      Guru_Hadir: '',
      Jumlah_Guru: jumlahGuruDaftar > 0 ? (hadirGuru + '/' + jumlahGuruDaftar) : (hadirGuru > 0 ? String(hadirGuru) : ''),
      Hadir_Murid: hadirMurid,
      Jumlah_Murid: jumlahMurid,
      Peratus: peratus,
      Catatan: String(r.Catatan_Takwim || '').trim(),
      Kemaskini: extLastUpdated,
      Status: 'ACTIVE',
      Sumber: 'EXTERNAL_SHEET'
    });
  });

  var takwim = loadExternalTakwim_(extSs);
  return {
    sheetName: extSs.getName(),
    sheetUrl: baseUrl,
    sessions: sessions,
    unitLinks: unitLinks,
    takwim: takwim
  };
}

/**
 * Bacaan ON-DEMAND 1 tab unit sahaja untuk halaman Kehadiran Tahap 2 (View-Only + Export PDF/Excel).
 */
function loadUnitAttendanceDetail_(unitName) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var extId = extractSpreadsheetId_(
    getStoredTetapanValue_(ss, 'kehadiran_sheet_id', '') ||
    getStoredTetapanValue_(ss, 'kehadiran_sheet_url', '')
  );
  return loadExternalUnitAttendanceDetail_(ss, unitName, {
    extId: extId,
    maxStudents: T2_MAX_STUDENTS,
    defaultTeacherStartRow: T2_TEACHER_START_ROW,
    idPrefix: '',
    useMasterFallback: true
  });
}

/**
 * Bacaan ON-DEMAND 1 tab unit sahaja untuk halaman Koku Tahun 3 (maks 50 murid/unit).
 */
function loadTahun3UnitAttendanceDetail_(unitName) {
  if (isExcludedTahun3Unit_(unitName)) {
    throw new Error('Kelab Kerjaya tidak ditawarkan bagi Kokurikulum Tahun 3.');
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var extT3Id = extractSpreadsheetId_(
    getStoredTetapanValue_(ss, 'kehadiran_t3_sheet_id', '') ||
    getStoredTetapanValue_(ss, 'kehadiran_t3_sheet_url', '')
  );
  return loadExternalUnitAttendanceDetail_(ss, unitName, {
    extId: extT3Id,
    maxStudents: T3_MAX_STUDENTS,
    defaultTeacherStartRow: T3_TEACHER_START_ROW,
    idPrefix: 'T3_',
    useMasterFallback: false
  });
}

function loadExternalUnitAttendanceDetail_(ss, unitName, cfg) {
  var minP = getMinPerjumpaan_(ss);
  var extId = cfg.extId || '';
  var maxStudents = cfg.maxStudents || T2_MAX_STUDENTS;
  var defaultTeacherStartRow = cfg.defaultTeacherStartRow || T2_TEACHER_START_ROW;
  var idPrefix = cfg.idPrefix || '';
  var meta = findExternalUnitMeta_(unitName);
  var canonicalUnit = meta ? meta.nama : unitName;

  if (!extId) {
    if (cfg.useMasterFallback) {
      var fallbackSessions = readObjects_(ss.getSheetByName('Kehadiran_Sesi')).filter(function (s) {
        return isActive_(s) && s.Unit === canonicalUnit;
      });
      var fallbackMatrix = readObjects_(ss.getSheetByName('Kehadiran_Murid')).filter(function (m) {
        return m.Unit === canonicalUnit && Number(m.Jumlah_Sesi || 0) > 0;
      });
      return {
        source: 'master_fallback',
        unit: canonicalUnit,
        kategori: meta ? meta.kategori : '',
        sheetUrl: '',
        sessions: fallbackSessions,
        matrix: fallbackMatrix,
        teachers: [],
        dates: []
      };
    }

    var t3Sheet = ensureSchemaTab_(ss, 'Murid_T3');
    var t3Students = readObjects_(t3Sheet).filter(function (m) {
      return isActive_(m) && (
        m.Unit_Beruniform === canonicalUnit ||
        m.Kelab_Persatuan === canonicalUnit ||
        m.Sukan_Permainan === canonicalUnit
      );
    });
    var emptyMatrix = t3Students.map(function (m) {
      return {
        Key_ID: m.ID_Murid + '__' + idPrefix + slug_(canonicalUnit),
        ID_Murid: m.ID_Murid,
        Nama: m.Nama,
        Kelas: m.Kelas,
        Kategori: meta ? meta.kategori : '',
        Unit: canonicalUnit,
        P1: '', P2: '', P3: '', P4: '', P5: '', P6: '', P7: '', P8: '', P9: '', P10: '',
        P11: '', P12: '', P13: '', P14: '', P15: '',
        Jumlah_Hadir: 0,
        Jumlah_Sesi: 0,
        Peratus: 0
      };
    });
    return {
      source: 'unlinked',
      unit: canonicalUnit,
      kategori: meta ? meta.kategori : '',
      sheetUrl: '',
      sessions: [],
      matrix: emptyMatrix,
      teachers: [],
      dates: []
    };
  }

  var extSs = SpreadsheetApp.openById(extId);
  var baseUrl = 'https://docs.google.com/spreadsheets/d/' + extId + '/edit';
  var tabName = meta ? meta.tab : unitName;
  var sheet = extSs.getSheetByName(tabName) || extSs.getSheetByName(canonicalUnit);
  if (!sheet) {
    throw new Error('Tab unit "' + tabName + '" tidak ditemui dalam Google Sheets Kehadiran.');
  }

  var gid = sheet.getSheetId();
  var tabUrl = baseUrl + '#gid=' + gid;

  // Baca sekali gus (1 batch read: A6:T{teacherEnd+1} — sangat pantas!)
  var maxReadRow = defaultTeacherStartRow + 13;
  var lastR = Math.min(maxReadRow, sheet.getLastRow());
  var numCols = Math.min(20, sheet.getLastColumn());
  if (lastR < 6 || numCols < 1) {
    return {
      source: 'external_sheet',
      unit: canonicalUnit,
      tab: tabName,
      kategori: meta ? meta.kategori : '',
      sheetUrl: tabUrl,
      workbookUrl: baseUrl,
      dates: ['', '', '', '', '', '', '', '', '', '', '', '', '', '', ''],
      sessions: [],
      matrix: [],
      teachers: []
    };
  }
  var block = sheet.getRange(6, 1, Math.max(1, lastR - 5), numCols).getValues();
  // Indeks dalam block: row N berada pada block[N - 6]
  var dateRow = block[0] || [];
  var dates = [];
  for (var p = 0; p < 15; p++) {
    dates.push(formatIsoDateValue_(dateRow[4 + p]));
  }

  // 1. Kumpul murid aktif (Baris 7..(6+maxStudents) -> block[1..maxStudents])
  var rawStudents = [];
  var sessionStudentPresent = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (var sr = 1; sr <= maxStudents && sr < block.length; sr++) {
    var row = block[sr];
    var nama = String(row[2] || '').trim();
    if (!nama) continue;
    var flags = [];
    for (var k = 0; k < 15; k++) {
      var isPresent = (row[4 + k] === true || String(row[4 + k]).toUpperCase() === 'TRUE');
      flags.push(isPresent);
      if (isPresent) sessionStudentPresent[k]++;
    }
    rawStudents.push({
      idMurid: String(row[1] || ('S' + sr)).trim(),
      nama: nama,
      kelas: String(row[3] || '').trim(),
      flags: flags
    });
  }

  // 2. Kumpul guru penasihat — auto-kesan jika baris header guru berada di kedudukan tersebut
  var teacherStartBlockIdx = defaultTeacherStartRow - 6;
  if (block[teacherStartBlockIdx] && String(block[teacherStartBlockIdx][2] || '').toUpperCase().indexOf('KEHADIRAN GURU') >= 0) {
    teacherStartBlockIdx += 1;
  }
  var teachers = [];
  var sessionTeacherNames = [];
  var sessionTeacherPresent = [];
  for (var tp = 0; tp < 15; tp++) {
    sessionTeacherNames.push([]);
    sessionTeacherPresent.push(0);
  }
  for (var tr = teacherStartBlockIdx; tr < teacherStartBlockIdx + 12 && tr < block.length; tr++) {
    var tRow = block[tr];
    var tNama = String(tRow[2] || '').trim();
    if (!tNama) continue;
    var tRole = String(tRow[3] || '').trim();
    var tFlags = [];
    var tCount = 0;
    for (var tk = 0; tk < 15; tk++) {
      var tPres = (tRow[4 + tk] === true || String(tRow[4 + tk]).toUpperCase() === 'TRUE');
      tFlags.push(tPres);
      if (tPres) {
        tCount++;
        sessionTeacherPresent[tk]++;
        sessionTeacherNames[tk].push(tNama);
      }
    }
    teachers.push({ nama: tNama, peranan: tRole, flags: tFlags, jumlahHadir: tCount });
  }

  var extLastUpdatedUnit = '';
  try {
    extLastUpdatedUnit = DriveApp.getFileById(extId).getLastUpdated().toISOString();
  } catch (eUpd2) {}

  // Tentukan sesi P1..P15 mana yang benar-benar telah dilaksanakan (ada >=1 murid hadir;
  // elak klik tersasar pada baris guru sahaja menandakan kesemua murid TH)
  var executedFlags = [];
  var sessions = [];
  var totalStudents = rawStudents.length;
  var totalTeachers = teachers.length;
  for (var sp = 0; sp < 15; sp++) {
    var executed = sessionStudentPresent[sp] > 0;
    executedFlags.push(executed);
    if (executed) {
      var pct = totalStudents > 0 ? Math.min(100, Math.round((sessionStudentPresent[sp] / totalStudents) * 1000) / 10) : 0;
      sessions.push({
        Sesi_ID: idPrefix + slug_(canonicalUnit) + '_P' + (sp + 1),
        Unit: canonicalUnit,
        Kategori: meta ? meta.kategori : '',
        Perjumpaan: sp + 1,
        Tarikh: dates[sp] || '',
        Hari: getHariBMFromIso_(dates[sp]),
        Masa: '',
        Tempat: '',
        Guru_Hadir: sessionTeacherNames[sp].join(', '),
        Jumlah_Guru: totalTeachers > 0 ? (sessionTeacherPresent[sp] + '/' + totalTeachers) : (sessionTeacherPresent[sp] > 0 ? String(sessionTeacherPresent[sp]) : ''),
        Hadir_Murid: sessionStudentPresent[sp],
        Jumlah_Murid: totalStudents,
        Peratus: pct,
        Kemaskini: extLastUpdatedUnit,
        Status: 'ACTIVE'
      });
    }
  }

  // 3. Bina matriks Kehadiran_Murid serasi 100% dengan PDF B1 & Excel exporter
  var matrix = rawStudents.map(function (stu) {
    var obj = {
      Key_ID: stu.idMurid + '__' + idPrefix + slug_(canonicalUnit),
      ID_Murid: stu.idMurid,
      Nama: stu.nama,
      Kelas: stu.kelas,
      Kategori: meta ? meta.kategori : '',
      Unit: canonicalUnit
    };
    var jHadir = 0;
    var jSesi = 0;
    for (var m = 0; m < 15; m++) {
      if (executedFlags[m]) {
        jSesi++;
        if (stu.flags[m]) {
          obj['P' + (m + 1)] = 'H';
          jHadir++;
        } else {
          obj['P' + (m + 1)] = 'TH';
        }
      } else {
        obj['P' + (m + 1)] = '';
      }
    }
    obj.Jumlah_Hadir = jHadir;
    obj.Jumlah_Sesi = jSesi;
    obj.Peratus = calcKehadiranPeratus_(jHadir, minP);
    return obj;
  });

  return {
    source: 'external_sheet',
    unit: canonicalUnit,
    tab: tabName,
    kategori: meta ? meta.kategori : '',
    sheetUrl: tabUrl,
    workbookUrl: baseUrl,
    dates: dates,
    sessions: sessions,
    matrix: matrix,
    teachers: teachers
  };
}

function validateExternalKehadiranStructure_(extSs, isTahun3) {
  var hasRingkasan = Boolean(extSs.getSheetByName('RINGKASAN_SESI'));
  if (!hasRingkasan) {
    throw new Error(
      'Fail ditemui ("' +
        extSs.getName() +
        '"), tetapi tab "RINGKASAN_SESI" tiada. Sila jalankan ' +
        (isTahun3
          ? 'setupKehadiranTahun3Workbook() daripada gas/KehadiranTahun3Sheet.gs dahulu.'
          : 'setupKehadiranWorkbook() daripada gas/KehadiranSheet.gs dahulu.')
    );
  }

  // Kesan struktur Tahap 2 (130 murid, label guru di baris 139, tab KERJAYA aktif) vs Tahun 3 (50 murid, label guru di baris 59, tiada KERJAYA)
  var sampleSheet =
    extSs.getSheetByName('BSMM') ||
    extSs.getSheetByName('PENGAKAP') ||
    extSs.getSheetByName('TKRS');
  var detectedCohort = '';
  if (sampleSheet) {
    var maxRow = sampleSheet.getMaxRows();
    var row59Text = maxRow >= 59 ? String(sampleSheet.getRange(59, 1, 1, 3).getValues()[0].join(' ') || '').toUpperCase() : '';
    var row139Text = maxRow >= 139 ? String(sampleSheet.getRange(139, 1, 1, 3).getValues()[0].join(' ') || '').toUpperCase() : '';
    if (row59Text.indexOf('KEHADIRAN GURU') >= 0) {
      detectedCohort = 'tahun3';
    } else if (row139Text.indexOf('KEHADIRAN GURU') >= 0) {
      detectedCohort = 'tahap2';
    }
  }
  if (!detectedCohort) {
    var kerjayaSh = extSs.getSheetByName('KERJAYA');
    var hasVisibleKerjaya = Boolean(kerjayaSh && !kerjayaSh.isSheetHidden());
    detectedCohort = hasVisibleKerjaya ? 'tahap2' : 'tahun3';
  }

  if (isTahun3 && detectedCohort === 'tahap2') {
    throw new Error(
      'Fail "' +
        extSs.getName() +
        '" ialah Google Sheets Kehadiran Tahap 2 (16 unit · maks 130 murid), bukan Koku Tahun 3 (15 unit · maks 50 murid). Sila pautkan fail Tahun 3 yang betul.'
    );
  }
  if (!isTahun3 && detectedCohort === 'tahun3') {
    throw new Error(
      'Fail "' +
        extSs.getName() +
        '" ialah Google Sheets Kehadiran Koku Tahun 3 (15 unit · maks 50 murid), bukan Tahap 2 (16 unit · maks 130 murid). Sila pautkan fail Tahap 2 yang betul.'
    );
  }
}

function testExternalKehadiranSheet_(urlOrId, isTahun3) {
  var id = extractSpreadsheetId_(urlOrId);
  if (!id) {
    throw new Error(
      isTahun3
        ? 'URL atau ID Google Sheets Kehadiran Tahun 3 tidak sah.'
        : 'URL atau ID Google Sheets Kehadiran tidak sah.'
    );
  }
  var extSs = SpreadsheetApp.openById(id);
  validateExternalKehadiranStructure_(extSs, isTahun3);
  var hasRingkasan = Boolean(extSs.getSheetByName('RINGKASAN_SESI'));
  var hasTakwim = Boolean(extSs.getSheetByName('TAKWIM') || extSs.getSheetByName('TARIKH PERJUMPAAN'));
  var summary = loadExternalAttendanceSummary_(id, 12);
  return {
    sheetId: id,
    sheetName: extSs.getName(),
    sheetUrl: 'https://docs.google.com/spreadsheets/d/' + id + '/edit',
    hasRingkasan: hasRingkasan,
    hasTakwim: hasTakwim,
    unitCount: Object.keys(summary.unitLinks).length,
    executedSessions: summary.sessions.length
  };
}

/* ============================================================================
 * AUTO-SEGERAK MURID (TETAPAN ADMIN MASTER -> GOOGLE SHEETS KEHADIRAN ASING)
 * ============================================================================ */

function getLinkedKehadiranSpreadsheet_(ss) {
  var extId = extractSpreadsheetId_(
    getStoredTetapanValue_(ss, 'kehadiran_sheet_id', '') ||
    getStoredTetapanValue_(ss, 'kehadiran_sheet_url', '')
  );
  if (!extId) return null;
  try {
    return SpreadsheetApp.openById(extId);
  } catch (e) {
    return null;
  }
}

function getLinkedKehadiranTahun3Spreadsheet_(ss) {
  var extId = extractSpreadsheetId_(
    getStoredTetapanValue_(ss, 'kehadiran_t3_sheet_id', '') ||
    getStoredTetapanValue_(ss, 'kehadiran_t3_sheet_url', '')
  );
  if (!extId) return null;
  try {
    return SpreadsheetApp.openById(extId);
  } catch (e) {
    return null;
  }
}

/**
 * Kemas kini / tambah murid HANYA pada kolum identiti B:D supaya tidak pernah menimpa
 * kotak semak kehadiran E:S yang mungkin sedang ditanda guru secara serentak.
 */
function upsertStudentInUnitTab_(sheet, studentObj, maxStudents) {
  var cap = maxStudents || T2_MAX_STUDENTS;
  var metaRange = sheet.getRange(7, 2, cap, 3); // B7:D{6+cap} (ID, Nama, Kelas sahaja)
  var vals = metaRange.getValues();
  var targetId = String(studentObj.ID_Murid || '').trim();
  var targetName = String(studentObj.Nama || '').trim().toUpperCase();
  var targetKelas = String(studentObj.Kelas || '').trim();

  var foundIdx = -1;
  var firstEmptyIdx = -1;
  for (var i = 0; i < vals.length; i++) {
    var exId = String(vals[i][0] || '').trim();
    var exName = String(vals[i][1] || '').trim().toUpperCase();
    if ((targetId && exId === targetId) || (!exId && targetName && exName === targetName)) {
      foundIdx = i;
      break;
    }
    if (!exName && !exId && firstEmptyIdx === -1) {
      firstEmptyIdx = i;
    }
  }

  var safeRow = [
    sanitizeSheetCell_(targetId),
    sanitizeSheetCell_(targetName),
    sanitizeSheetCell_(targetKelas)
  ];

  if (foundIdx >= 0) {
    // Tulis HANYA baris tunggal kolum B:D — rekod checkbox E:S semua murid kekal selamat 100%!
    sheet.getRange(7 + foundIdx, 2, 1, 3).setValues([safeRow]);
    return true;
  }

  if (firstEmptyIdx >= 0) {
    sheet.getRange(7 + firstEmptyIdx, 2, 1, 3).setValues([safeRow]);
    sheet.getRange(7 + firstEmptyIdx, 5, 1, 15).setValue(false);
    return true;
  }
  return false;
}

/**
 * Kosongkan baris murid yang dibuang SECARA DI TEMPATNYA (in-place) tanpa menganjak baris di bawah,
 * supaya guru yang sedang menanda kehadiran pada baris bawah tidak tertanda murid yang salah!
 * Slot kosong tersebut akan diguna semula secara automatik apabila murid baharu ditambah.
 */
function removeStudentFromUnitTab_(sheet, idMurid, maxStudents, studentHint) {
  var cap = maxStudents || T2_MAX_STUDENTS;
  var metaRange = sheet.getRange(7, 2, cap, 3); // B7:D{6+cap}
  var vals = metaRange.getValues();
  var targetId = String(idMurid || '').trim();
  var hintName = studentHint ? String(studentHint.Nama || '').trim().toUpperCase() : '';
  var hintKelas = studentHint ? String(studentHint.Kelas || '').trim().toUpperCase() : '';
  var removed = false;

  for (var i = 0; i < vals.length; i++) {
    var exId = String(vals[i][0] || '').trim();
    var exName = String(vals[i][1] || '').trim().toUpperCase();
    var exKelas = String(vals[i][2] || '').trim().toUpperCase();
    var matchById = Boolean(targetId && exId === targetId);
    var matchByHint = Boolean(!exId && hintName && exName === hintName && (!hintKelas || exKelas === hintKelas));
    if (matchById || matchByHint) {
      sheet.getRange(7 + i, 2, 1, 3).setValues([['', '', '']]);
      sheet.getRange(7 + i, 5, 1, 15).setValue(false);
      removed = true;
    }
  }
  return removed;
}

function syncStudentToExternalSheet_(extSs, studentObj, prevUnits, maxStudents, allowedTabs) {
  if (!extSs) return { synced: false, fullUnits: [] };
  try {
    var tabPool = allowedTabs || EXTERNAL_UNIT_TABS;
    var isAllowed = function (uName) {
      return tabPool.some(function (t) { return t.nama === uName; });
    };
    var newUnits = [
      String(studentObj.Unit_Beruniform || '').trim(),
      String(studentObj.Kelab_Persatuan || '').trim(),
      String(studentObj.Sukan_Permainan || '').trim()
    ].filter(function (u) { return Boolean(u) && isAllowed(u); });

    (prevUnits || []).forEach(function (oldU) {
      if (newUnits.indexOf(oldU) === -1) {
        var oldMeta = findExternalUnitMeta_(oldU);
        if (oldMeta) {
          var oldSh = extSs.getSheetByName(oldMeta.tab);
          if (oldSh) removeStudentFromUnitTab_(oldSh, studentObj.ID_Murid, maxStudents, studentObj);
        }
      }
    });

    var fullUnits = [];
    newUnits.forEach(function (uName) {
      var meta = findExternalUnitMeta_(uName);
      if (!meta) return;
      var sh = extSs.getSheetByName(meta.tab);
      if (sh) {
        var ok = upsertStudentInUnitTab_(sh, studentObj, maxStudents);
        if (!ok) fullUnits.push(uName);
      }
    });
    return { synced: fullUnits.length === 0, fullUnits: fullUnits };
  } catch (e) {
    return { synced: false, fullUnits: [] };
  }
}

function removeStudentFromExternalSheet_(extSs, idMurid, maxStudents, allowedTabs, studentHint) {
  if (!extSs) return false;
  try {
    var anyRemoved = false;
    (allowedTabs || EXTERNAL_UNIT_TABS).forEach(function (meta) {
      var sh = extSs.getSheetByName(meta.tab);
      if (sh && removeStudentFromUnitTab_(sh, idMurid, maxStudents, studentHint)) {
        anyRemoved = true;
      }
    });
    return anyRemoved;
  } catch (e) {
    return false;
  }
}

/**
 * Segerak pukal murid secara BATCH (HANYA kolum identiti B:D — tidak pernah menimpa kotak semak E:S!)
 */
function syncBulkStudentsToExternalSheet_(extSs, studentObjs, maxStudents, allowedTabs) {
  if (!extSs || !studentObjs || studentObjs.length === 0) return false;
  try {
    var cap = maxStudents || T2_MAX_STUDENTS;
    (allowedTabs || EXTERNAL_UNIT_TABS).forEach(function (meta) {
      var matched = studentObjs.filter(function (s) {
        return s.Unit_Beruniform === meta.nama || s.Kelab_Persatuan === meta.nama || s.Sukan_Permainan === meta.nama;
      });
      if (matched.length === 0) return;
      var sh = extSs.getSheetByName(meta.tab);
      if (!sh) return;

      var metaRange = sh.getRange(7, 2, cap, 3); // B7:D{6+cap} sahaja!
      var vals = metaRange.getValues();
      var idIdxMap = {};
      for (var i = 0; i < vals.length; i++) {
        var exId = String(vals[i][0] || '').trim();
        if (exId) idIdxMap[exId] = i;
      }

      var dirty = false;
      var newRows = [];
      matched.forEach(function (stu) {
        var targetId = String(stu.ID_Murid || '').trim();
        var targetName = String(stu.Nama || '').trim().toUpperCase();
        var targetKelas = String(stu.Kelas || '').trim();
        if (!targetName) return;

        if (targetId && idIdxMap[targetId] !== undefined) {
          var rowIdx = idIdxMap[targetId];
          vals[rowIdx][0] = sanitizeSheetCell_(targetId);
          vals[rowIdx][1] = sanitizeSheetCell_(targetName);
          vals[rowIdx][2] = sanitizeSheetCell_(targetKelas);
          dirty = true;
          return;
        }

        for (var k = 0; k < vals.length; k++) {
          if (!String(vals[k][1] || '').trim()) {
            vals[k][0] = sanitizeSheetCell_(targetId);
            vals[k][1] = sanitizeSheetCell_(targetName);
            vals[k][2] = sanitizeSheetCell_(targetKelas);
            if (targetId) idIdxMap[targetId] = k;
            newRows.push(k);
            dirty = true;
            break;
          }
        }
      });

      if (dirty) {
        metaRange.setValues(vals);
        // Pastikan slot baharu bermula dengan checkbox kosong tanpa menyentuh baris murid sedia ada
        newRows.forEach(function (rIdx) {
          sh.getRange(7 + rIdx, 5, 1, 15).setValue(false);
        });
      }
    });
    return true;
  } catch (e) {
    return false;
  }
}

function syncStudentToExternalAttendance_(ss, studentObj, prevUnits) {
  return syncStudentToExternalSheet_(getLinkedKehadiranSpreadsheet_(ss), studentObj, prevUnits, T2_MAX_STUDENTS, EXTERNAL_UNIT_TABS);
}

function removeStudentFromExternalAttendance_(ss, idMurid, studentHint) {
  return removeStudentFromExternalSheet_(getLinkedKehadiranSpreadsheet_(ss), idMurid, T2_MAX_STUDENTS, EXTERNAL_UNIT_TABS, studentHint);
}

function syncBulkStudentsToExternalAttendance_(ss, studentObjs) {
  return syncBulkStudentsToExternalSheet_(getLinkedKehadiranSpreadsheet_(ss), studentObjs, T2_MAX_STUDENTS, EXTERNAL_UNIT_TABS);
}

function syncStudentToExternalTahun3Attendance_(ss, studentObj, prevUnits) {
  return syncStudentToExternalSheet_(getLinkedKehadiranTahun3Spreadsheet_(ss), studentObj, prevUnits, T3_MAX_STUDENTS, T3_EXTERNAL_UNIT_TABS);
}

function removeStudentFromExternalTahun3Attendance_(ss, idMurid, studentHint) {
  return removeStudentFromExternalSheet_(getLinkedKehadiranTahun3Spreadsheet_(ss), idMurid, T3_MAX_STUDENTS, T3_EXTERNAL_UNIT_TABS, studentHint);
}

function syncBulkStudentsToExternalTahun3Attendance_(ss, studentObjs) {
  return syncBulkStudentsToExternalSheet_(getLinkedKehadiranTahun3Spreadsheet_(ss), studentObjs, T3_MAX_STUDENTS, T3_EXTERNAL_UNIT_TABS);
}
