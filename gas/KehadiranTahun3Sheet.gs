/**
 * ============================================================================
 * KOKU360 · SK SUBANG JAYA — SKRIP AUTO-JANA GOOGLE SHEETS KEHADIRAN TAHUN 3
 * ============================================================================
 * Ciri-ciri Utama (Khas Kokurikulum Tahun 3):
 *   1. 1 Buku Kerja Berasingan (18 Tab): DASHBOARD, TAKWIM (3 Kategori),
 *      15 Tab Unit Kokurikulum Tahun 3 (tanpa Kelab Kerjaya), dan RINGKASAN_SESI.
 *   2. Had maksimum 50 murid setiap unit (Baris 7–56, Guru Penasihat Baris
 *      60–71) supaya lebih ringkas & selesa diskrol pada telefon bimbit.
 *   3. Auto-segerak tarikh TAKWIM daripada Google Sheets Kehadiran Tahap 2
 *      (kerana tarikh perjumpaan Tahun 3 sama dengan Tahun 4/5/6).
 *   4. Checkbox Pemicu "HADIR SEMUA" (Baris 3) melalui onEdit(e) — berfungsi
 *      di TELEFON BIMBIT (Google Sheets App) & KOMPUTER tanpa Authorize!
 *   5. Kunci Ketat Sel (applySheetProtections): Guru (Editor) HANYA boleh
 *      tick kotak kehadiran murid/guru (E3:S3, E7:S56, E60:S71) dan isi
 *      nama guru penasihat (C60:D71). Header, nama murid & formula dikunci!
 *   6. Segerak Murid Tahun 3 selamat ikut ID_Murid daripada tab "Murid_T3"
 *      dalam Google Sheets Induk (juga auto-segerak dari Tetapan Admin Web).
 *
 * CARA JALANKAN:
 * 1. Cipta 1 fail Google Sheets baharu (cth: KOKU360_KEHADIRAN_T3_SKSJ_2027)
 *    menggunakan akaun Google yang sama dengan Sheets Induk.
 * 2. Buka Extensions > Apps Script, tampal keseluruhan kod ini & simpan.
 * 3. Jalankan "setupKehadiranTahun3Workbook" (rekod sedia ada KEKAL).
 * 4. Jalankan "syncMuridTahun3FromMaster" selepas mengisi tab "Murid_T3".
 * 5. Salin URL Google Sheets ini ke Tetapan Admin Koku360 > Konfigurasi Portal.
 * ============================================================================
 */

// ID Google Sheets Induk Koku360 SKSJ (mengandungi tab "Murid_T3" & "Tetapan")
var MASTER_SHEET_ID = '14byQ8pzfW4hd9UxSLnY0RcREgJHhhT9XkdK75Kubro4';
var MASTER_MURID_TAB = 'Murid_T3';
// Opsyenal: biarkan kosong ('') untuk tarik automatik ID Sheets Kehadiran Tahap 2 daripada tab "Tetapan"
var TAHAP2_KEHADIRAN_SHEET_ID = '';
var SESI_AKTIF = '2027';
var MIN_PERJUMPAAN = 12;

// Susunan baris tetap Koku Tahun 3 (20 kolum: A..T · Maksimum 50 murid/unit)
var ROW_BANNER = 1;
var ROW_KPI = 2;
var ROW_TRIGGER_ALL_H = 3;
var ROW_HIDDEN_GAP = 4; // Baris 4 disembunyikan (serasi struktur baris atas Code.gs)
var ROW_HDR_TOP = 5;
var ROW_HDR_DATE = 6;
var ROW_STUDENT_START = 7;
var MAX_STUDENTS = 50;
var ROW_STUDENT_END = ROW_STUDENT_START + MAX_STUDENTS - 1; // 56
var ROW_STUDENT_SUM = 57;
var ROW_SPACER = 58;
var ROW_TEACHER_HDR = 59;
var ROW_TEACHER_START = 60;
var MAX_TEACHERS = 12;
var ROW_TEACHER_END = ROW_TEACHER_START + MAX_TEACHERS - 1; // 71
var ROW_TEACHER_SUM = 72;

var COL_P_START = 5;  // Kolum E (P1)
var COL_P_END = 19;   // Kolum S (P15)
var COL_TOTAL = 20;   // Kolum T (JUMLAH HADIR)

var KOKU_UNITS = [
  // 5 Unit Beruniform (Indigo)
  { tab: 'BSMM', nama: 'Bulan Sabit Merah Malaysia', kategori: 'Unit Beruniform', field: 'Unit_Beruniform', color: '#3730a3', soft: '#eef2ff', takwimDateCol: 'B', takwimNoteCol: 'C' },
  { tab: 'PENGAKAP', nama: 'Pengakap', kategori: 'Unit Beruniform', field: 'Unit_Beruniform', color: '#3730a3', soft: '#eef2ff', takwimDateCol: 'B', takwimNoteCol: 'C' },
  { tab: 'TKRS', nama: 'Tunas Kadet Remaja Sekolah', kategori: 'Unit Beruniform', field: 'Unit_Beruniform', color: '#3730a3', soft: '#eef2ff', takwimDateCol: 'B', takwimNoteCol: 'C' },
  { tab: 'PPIM', nama: 'Pergerakan Puteri Islam Malaysia', kategori: 'Unit Beruniform', field: 'Unit_Beruniform', color: '#3730a3', soft: '#eef2ff', takwimDateCol: 'B', takwimNoteCol: 'C' },
  { tab: 'PPT', nama: 'Pandu Puteri Tunas', kategori: 'Unit Beruniform', field: 'Unit_Beruniform', color: '#3730a3', soft: '#eef2ff', takwimDateCol: 'B', takwimNoteCol: 'C' },

  // 5 Kelab & Persatuan (Royal Blue · Tahun 3 tiada Kelab Kerjaya)
  { tab: 'BM', nama: 'Persatuan Bahasa Melayu', kategori: 'Kelab & Persatuan', field: 'Kelab_Persatuan', color: '#1d4ed8', soft: '#eff6ff', takwimDateCol: 'F', takwimNoteCol: 'G' },
  { tab: 'BI', nama: 'Persatuan Bahasa Inggeris', kategori: 'Kelab & Persatuan', field: 'Kelab_Persatuan', color: '#1d4ed8', soft: '#eff6ff', takwimDateCol: 'F', takwimNoteCol: 'G' },
  { tab: 'PAI', nama: 'Persatuan Agama Islam', kategori: 'Kelab & Persatuan', field: 'Kelab_Persatuan', color: '#1d4ed8', soft: '#eff6ff', takwimDateCol: 'F', takwimNoteCol: 'G' },
  { tab: 'STEM', nama: 'Kelab STEM', kategori: 'Kelab & Persatuan', field: 'Kelab_Persatuan', color: '#1d4ed8', soft: '#eff6ff', takwimDateCol: 'F', takwimNoteCol: 'G' },
  { tab: 'KPJ', nama: 'Kelab Pencegahan Jenayah', kategori: 'Kelab & Persatuan', field: 'Kelab_Persatuan', color: '#1d4ed8', soft: '#eff6ff', takwimDateCol: 'F', takwimNoteCol: 'G' },

  // 5 Sukan & Permainan (SKSJ Crimson)
  { tab: 'OLAHRAGA', nama: 'Olahraga', kategori: 'Sukan & Permainan', field: 'Sukan_Permainan', color: '#a91d26', soft: '#fdf2f3', takwimDateCol: 'J', takwimNoteCol: 'K' },
  { tab: 'BOLA SEPAK', nama: 'Bola Sepak', kategori: 'Sukan & Permainan', field: 'Sukan_Permainan', color: '#a91d26', soft: '#fdf2f3', takwimDateCol: 'J', takwimNoteCol: 'K' },
  { tab: 'BOLA JARING', nama: 'Bola Jaring', kategori: 'Sukan & Permainan', field: 'Sukan_Permainan', color: '#a91d26', soft: '#fdf2f3', takwimDateCol: 'J', takwimNoteCol: 'K' },
  { tab: 'BADMINTON', nama: 'Badminton', kategori: 'Sukan & Permainan', field: 'Sukan_Permainan', color: '#a91d26', soft: '#fdf2f3', takwimDateCol: 'J', takwimNoteCol: 'K' },
  { tab: 'CATUR', nama: 'Catur', kategori: 'Sukan & Permainan', field: 'Sukan_Permainan', color: '#a91d26', soft: '#fdf2f3', takwimDateCol: 'J', takwimNoteCol: 'K' }
];

var UNIT_TAB_SET = {};
KOKU_UNITS.forEach(function (u) {
  UNIT_TAB_SET[u.tab] = u;
});

/**
 * Menu pantas di bar atas Google Sheets (PC/Laptop)
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Koku360 Tahun 3')
    .addItem('1. Segerak Murid Tahun 3 dari Sheets Induk (Murid_T3)', 'syncMuridTahun3FromMaster')
    .addItem('2. Segerak Tarikh Takwim dari Sheets Tahap 2', 'syncTakwimFromTahap2')
    .addItem('3. Bina / Format Semula Semua Tab Tahun 3 (15 Unit + Takwim)', 'setupKehadiranTahun3Workbook')
    .addItem('4. Kemas Kini Pautan & Ringkasan API', 'buildRingkasanAndDashboard_')
    .addSeparator()
    .addItem('5. Kosongkan 1 Sesi Unit Semasa (Reset P1–P15)', 'resetSessionColumnPrompt')
    .addItem('6. Kunci Ketat Sel (Guru Hanya Boleh Tick & Isi Nama Guru)', 'applySheetProtections')
    .addToUi();
}

/**
 * Baca sesi aktif & min perjumpaan terkini daripada tab Tetapan Sheets Induk (jika boleh dicapai).
 */
function loadMasterConfig_() {
  if (!MASTER_SHEET_ID) return;
  try {
    var masterSs = SpreadsheetApp.openById(MASTER_SHEET_ID);
    var tetapan = masterSs.getSheetByName('Tetapan');
    if (!tetapan || tetapan.getLastRow() <= 1) return;
    var rows = tetapan.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      var k = String(rows[i][0] || '').trim();
      var v = String(rows[i][1] || '').trim();
      if (k === 'sesi' && v) SESI_AKTIF = v;
      if (k === 'min_perjumpaan' && Number(v) > 0) MIN_PERJUMPAAN = Number(v);
    }
  } catch (e) {}
}

/**
 * Menu keselamatan PC: kosongkan satu lajur sesi P1..P15 dengan pengesahan berganda.
 */
function resetSessionColumnPrompt() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getActiveSheet();
  var ui = SpreadsheetApp.getUi();
  if (!UNIT_TAB_SET[sheet.getName()]) {
    ui.alert('Sila buka salah satu tab Unit Tahun 3 dahulu sebelum menjalankan fungsi ini.');
    return;
  }
  var resp = ui.prompt(
    'Kosongkan Sesi Kehadiran T3 (' + sheet.getName() + ')',
    'Masukkan nombor perjumpaan (1 hingga 15) yang hendak dikosongkan semua tanda murid:',
    ui.ButtonSet.OK_CANCEL
  );
  if (resp.getSelectedButton() !== ui.Button.OK) return;
  var pNum = Number(String(resp.getResponseText() || '').trim());
  if (!pNum || pNum < 1 || pNum > 15) {
    ui.alert('Nombor perjumpaan tidak sah. Sila masukkan angka antara 1 hingga 15.');
    return;
  }
  var confirm = ui.alert(
    'Pengesahan Padam Tanda P' + pNum,
    'Adakah anda pasti hendak mengosongkan SEMUA tanda kehadiran murid Tahun 3 bagi ' + sheet.getName() + ' (Perjumpaan ' + pNum + ')?',
    ui.ButtonSet.YES_NO
  );
  if (confirm !== ui.Button.YES) return;

  var col = COL_P_START + pNum - 1;
  sheet.getRange(ROW_STUDENT_START, col, MAX_STUDENTS, 1).setValue(false);
  sheet.getRange(ROW_TRIGGER_ALL_H, col).setValue(false);
  SpreadsheetApp.flush();
  ss.toast('Tanda kehadiran Tahun 3 ' + sheet.getName() + ' (P' + pNum + ') telah dikosongkan.', 'Koku360 Tahun 3', 6);
}

/**
 * ============================================================================
 * SIMPLE TRIGGER: CHECKBOX PEMICU HADIR SEMUA & KAWALAN MISCLICK (TELEFON & PC!)
 * ============================================================================
 */
function onEdit(e) {
  if (!e || !e.range) return;
  var sheet = e.range.getSheet();
  var unitMeta = UNIT_TAB_SET[sheet.getName()];
  if (!unitMeta) return;

  var startRow = e.range.getRow();
  var startCol = e.range.getColumn();
  var numRows = e.range.getNumRows();
  var numCols = e.range.getNumColumns();

  if (numRows !== 1 || numCols !== 1) {
    if (startRow <= ROW_TRIGGER_ALL_H && startRow + numRows - 1 >= ROW_TRIGGER_ALL_H) {
      var cFrom = Math.max(COL_P_START, startCol);
      var cTo = Math.min(COL_P_END, startCol + numCols - 1);
      if (cTo >= cFrom) {
        sheet.getRange(ROW_TRIGGER_ALL_H, cFrom, 1, cTo - cFrom + 1).setValue(false);
      }
    }
    return;
  }

  var row = startRow;
  var col = startCol;
  if (col < COL_P_START || col > COL_P_END) return;

  // A. Kawalan Misclick Baris Kosong (Murid E7:S56 atau Guru E60:S71 tanpa nama di Kolum C)
  var isStudentCell = row >= ROW_STUDENT_START && row <= ROW_STUDENT_END;
  var isTeacherCell = row >= ROW_TEACHER_START && row <= ROW_TEACHER_END;
  if (isStudentCell || isTeacherCell) {
    if (e.value !== 'TRUE' && e.range.getValue() !== true) return;
    var rowName = String(sheet.getRange(row, 3).getValue() || '').trim();
    if (!rowName) {
      e.range.setValue(false);
      try {
        e.source.toast('Baris kosong tanpa nama tidak boleh ditanda hadir.', 'Koku360 Tahun 3', 4);
      } catch (tErr) {}
    }
    return;
  }

  // B. Pemicu 1-Klik Baris 3 (HADIR SEMUA)
  if (row !== ROW_TRIGGER_ALL_H) return;
  if (e.value !== 'TRUE' && e.range.getValue() !== true) return;

  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(5000)) {
    e.range.setValue(false);
    try {
      e.source.toast('Sila tunggu sebentar — guru lain sedang mengemas kini kehadiran.', 'Koku360 Tahun 3', 4);
    } catch (lErr) {}
    return;
  }

  try {
    var pNum = col - COL_P_START + 1;
    var names = sheet.getRange(ROW_STUDENT_START, 3, MAX_STUDENTS, 1).getValues();
    var currentCol = sheet.getRange(ROW_STUDENT_START, col, MAX_STUDENTS, 1).getValues();

    var existingTrueCount = 0;
    var updated = [];
    var countAffected = 0;

    for (var i = 0; i < MAX_STUDENTS; i++) {
      var hasName = String(names[i][0] || '').trim() !== '';
      var isAlreadyChecked = currentCol[i][0] === true || String(currentCol[i][0]).toUpperCase() === 'TRUE';
      if (hasName) {
        if (isAlreadyChecked) existingTrueCount++;
        updated.push([true]);
        countAffected++;
      } else {
        updated.push([false]);
      }
    }

    if (existingTrueCount > 0) {
      e.range.setValue(false);
      try {
        e.source.toast(
          'P' + pNum + ' sudah mempunyai ' + existingTrueCount + ' murid bertanda hadir. HADIR SEMUA hanya untuk sesi kosong bagi mengelak rekod TH terpadam.',
          'Perlindungan Misclick Koku360',
          7
        );
      } catch (wErr) {}
      return;
    }

    if (countAffected > 0) {
      sheet.getRange(ROW_STUDENT_START, col, MAX_STUDENTS, 1).setValues(updated);
      try {
        e.source.toast(
          'P' + pNum + ': ' + countAffected + ' murid Tahun 3 ditanda HADIR. Sila buang tanda bagi murid tidak hadir (TH).',
          'Koku360 Tahun 3',
          5
        );
      } catch (okErr) {}
    }

    e.range.setValue(false);
  } finally {
    lock.releaseLock();
  }
}

/**
 * ============================================================================
 * FUNGSI UTAMA SEKALI KLIK: BINA BUKU KERJA KEHADIRAN KOKU TAHUN 3 (18 TAB)
 * ============================================================================
 */
function setupKehadiranTahun3Workbook() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Sila jalankan skrip ini dari dalam fail Google Sheets.');
  try { ss.setSpreadsheetTimeZone('Asia/Kuala_Lumpur'); } catch (tzErr) {}
  try { ss.setSpreadsheetLocale('en_GB'); } catch (locErr) {}
  loadMasterConfig_();

  // 1. Bina tab TAKWIM dan cuba salin tarikh terkini daripada Sheets Kehadiran Tahap 2
  buildTakwimSheet_(ss);
  var takwimSynced = false;
  try {
    var syncRes = syncTakwimFromTahap2(true);
    takwimSynced = Boolean(syncRes && syncRes.synced);
  } catch (tkErr) {}

  // 2. Bina kesemua 15 tab Unit Kokurikulum Tahun 3 (maks 50 murid/unit · tanpa Kelab Kerjaya)
  KOKU_UNITS.forEach(function (unit) {
    buildUnitSheet_(ss, unit);
  });

  // Sembunyikan tab KERJAYA lama (jika pernah dibina) supaya guru tidak tersilap tanda
  var legacyKerjaya = ss.getSheetByName('KERJAYA');
  if (legacyKerjaya && !legacyKerjaya.isSheetHidden()) {
    try {
      legacyKerjaya.hideSheet();
    } catch (hideErr) {}
  }

  // 3. Bina tab DASHBOARD & RINGKASAN_SESI
  buildRingkasanAndDashboard_();

  // 4. Padam tab lalai "Sheet1" jika masih kosong
  var defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && defaultSheet.getLastRow() === 0 && ss.getSheets().length > 1) {
    ss.deleteSheet(defaultSheet);
  }

  // Susun kedudukan tab: DASHBOARD, TAKWIM, 15 unit, RINGKASAN_SESI
  reorderTabs_(ss);

  // Pasang kunci ketat sel secara automatik
  applySheetProtections();

  ss.setActiveSheet(ss.getSheetByName('DASHBOARD'));
  SpreadsheetApp.flush();

  try {
    ss.toast(
      'Siap! 18 tab Koku Tahun 3 (15 unit tanpa Kelab Kerjaya · maks 50 murid/unit) telah dibina & dikunci ketat' +
        (takwimSynced ? ' · Takwim disegerak dari Tahap 2.' : '.'),
      'Koku360 Tahun 3',
      8
    );
  } catch (err) {}
}

/**
 * ============================================================================
 * SEGERAK TARIKH TAKWIM DARIPADA GOOGLE SHEETS KEHADIRAN TAHAP 2
 * ============================================================================
 * Tarikh perjumpaan Tahun 3 sama dengan Tahun 4/5/6 — jalankan fungsi ini bila
 * tarikh Takwim Tahap 2 dikemas kini supaya tidak perlu menaip dua kali.
 */
function syncTakwimFromTahap2(silent) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var srcId = extractSpreadsheetId_(TAHAP2_KEHADIRAN_SHEET_ID);

  if (!srcId && MASTER_SHEET_ID) {
    var masterSs = SpreadsheetApp.openById(MASTER_SHEET_ID);
    var tetapanSheet = masterSs.getSheetByName('Tetapan');
    if (tetapanSheet && tetapanSheet.getLastRow() > 1) {
      var rows = tetapanSheet.getDataRange().getValues();
      var urlVal = '';
      var idVal = '';
      for (var i = 1; i < rows.length; i++) {
        var k = String(rows[i][0] || '').trim();
        if (k === 'kehadiran_sheet_id') idVal = String(rows[i][1] || '').trim();
        if (k === 'kehadiran_sheet_url') urlVal = String(rows[i][1] || '').trim();
      }
      srcId = extractSpreadsheetId_(idVal || urlVal);
    }
  }

  if (!srcId) {
    if (!silent) {
      throw new Error(
        'ID Google Sheets Kehadiran Tahap 2 belum ditemui dalam tab "Tetapan" Sheets Induk. Sila pautkan Sheets Kehadiran Tahap 2 dahulu atau isi TAHAP2_KEHADIRAN_SHEET_ID.'
      );
    }
    return { synced: false };
  }

  var srcSs = SpreadsheetApp.openById(srcId);
  var srcTakwim = srcSs.getSheetByName('TAKWIM') || srcSs.getSheetByName('TARIKH PERJUMPAAN');
  if (!srcTakwim || srcTakwim.getLastRow() < 4) {
    if (!silent) throw new Error('Tab "TAKWIM" tidak ditemui dalam Google Sheets Kehadiran Tahap 2.');
    return { synced: false };
  }

  var dstTakwim = ss.getSheetByName('TAKWIM');
  if (!dstTakwim) {
    buildTakwimSheet_(ss);
    dstTakwim = ss.getSheetByName('TAKWIM');
  }

  var numCols = Math.min(11, srcTakwim.getLastColumn());
  var numRows = Math.min(15, srcTakwim.getLastRow() - 3);
  if (numRows > 0 && numCols > 0) {
    var vals = srcTakwim.getRange(4, 1, numRows, numCols).getValues();
    dstTakwim.getRange(4, 1, numRows, numCols).setValues(vals);
  }
  SpreadsheetApp.flush();

  if (!silent) {
    try {
      ss.toast('Tarikh TAKWIM Koku Tahun 3 berjaya disegerak daripada Sheets Tahap 2.', 'Koku360 Tahun 3', 6);
    } catch (err) {}
  }
  return { synced: true, rows: numRows };
}

/**
 * ============================================================================
 * SEGERAK SENARAI MURID TAHUN 3 DARI TAB "Murid_T3" SHEETS INDUK (IKUT ID_MURID)
 * ============================================================================
 */
function syncMuridTahun3FromMaster() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!MASTER_SHEET_ID) {
    throw new Error('Sila isi pemboleh ubah MASTER_SHEET_ID di bahagian atas skrip.');
  }

  var masterSs = SpreadsheetApp.openById(MASTER_SHEET_ID);
  var muridSheet = masterSs.getSheetByName(MASTER_MURID_TAB);
  if (!muridSheet || muridSheet.getLastRow() <= 1) {
    throw new Error('Tab "' + MASTER_MURID_TAB + '" tidak ditemui atau masih kosong dalam Google Sheets Induk.');
  }

  var raw = muridSheet.getDataRange().getValues();
  var headers = raw[0];
  var idxId = headers.indexOf('ID_Murid');
  var idxNama = headers.indexOf('Nama');
  var idxKelas = headers.indexOf('Kelas');
  var idxStatus = headers.indexOf('Status');
  var idxUb = headers.indexOf('Unit_Beruniform');
  var idxKp = headers.indexOf('Kelab_Persatuan');
  var idxSp = headers.indexOf('Sukan_Permainan');

  var activeStudents = [];
  for (var i = 1; i < raw.length; i++) {
    var st = String(raw[i][idxStatus] || 'ACTIVE').toUpperCase();
    if (st === 'DELETED') continue;
    var nama = String(raw[i][idxNama] || '').trim();
    if (!nama) continue;
    activeStudents.push({
      id: String(raw[i][idxId] || '').trim(),
      nama: nama,
      kelas: String(raw[i][idxKelas] || '').trim(),
      Unit_Beruniform: String(raw[i][idxUb] || '').trim(),
      Kelab_Persatuan: String(raw[i][idxKp] || '').trim(),
      Sukan_Permainan: String(raw[i][idxSp] || '').trim()
    });
  }

  var totalAdded = 0;
  var totalUpdated = 0;
  var totalRemoved = 0;
  var totalSkipped = 0;

  KOKU_UNITS.forEach(function (unit) {
    var sheet = ss.getSheetByName(unit.tab);
    if (!sheet) return;

    var unitStudents = activeStudents
      .filter(function (s) {
        return s[unit.field] === unit.nama;
      })
      .sort(function (a, b) {
        return a.kelas.localeCompare(b.kelas) || a.nama.localeCompare(b.nama);
      });

    var activeIdSet = {};
    var activeNameSet = {};
    unitStudents.forEach(function (stu) {
      if (stu.id) activeIdSet[stu.id] = true;
      activeNameSet[stu.nama.toUpperCase()] = true;
    });

    var existingRange = sheet.getRange(ROW_STUDENT_START, 2, MAX_STUDENTS, 3);
    var existing = existingRange.getValues();
    var idRowMap = {};
    var nameRowMap = {};
    var lastOccupiedIdx = -1;
    var rowsToClearChecks = [];

    for (var r = 0; r < MAX_STUDENTS; r++) {
      var exId = String(existing[r][0] || '').trim();
      var exName = String(existing[r][1] || '').trim().toUpperCase();
      if (!exId && !exName) continue;
      var stillMember = (exId && activeIdSet[exId]) || (!exId && exName && activeNameSet[exName]);
      if (!stillMember) {
        existing[r][0] = '';
        existing[r][1] = '';
        existing[r][2] = '';
        rowsToClearChecks.push(r);
        totalRemoved++;
        continue;
      }
      if (exId) idRowMap[exId] = r;
      if (exName) {
        nameRowMap[exName] = r;
        lastOccupiedIdx = r;
      }
    }

    unitStudents.forEach(function (stu) {
      var foundIdx = stu.id && idRowMap[stu.id] !== undefined
        ? idRowMap[stu.id]
        : nameRowMap[stu.nama.toUpperCase()];

      if (foundIdx !== undefined) {
        existing[foundIdx][0] = sanitizeSheetCell_(stu.id || existing[foundIdx][0]);
        existing[foundIdx][1] = sanitizeSheetCell_(stu.nama);
        existing[foundIdx][2] = sanitizeSheetCell_(stu.kelas);
        totalUpdated++;
      } else {
        var targetSlot = -1;
        for (var k = lastOccupiedIdx + 1; k < MAX_STUDENTS; k++) {
          if (!String(existing[k][1] || '').trim()) {
            targetSlot = k;
            break;
          }
        }
        if (targetSlot === -1) {
          for (var m = 0; m < MAX_STUDENTS; m++) {
            if (!String(existing[m][1] || '').trim()) {
              targetSlot = m;
              break;
            }
          }
        }
        if (targetSlot >= 0) {
          existing[targetSlot][0] = sanitizeSheetCell_(stu.id);
          existing[targetSlot][1] = sanitizeSheetCell_(stu.nama);
          existing[targetSlot][2] = sanitizeSheetCell_(stu.kelas);
          rowsToClearChecks.push(targetSlot);
          lastOccupiedIdx = Math.max(lastOccupiedIdx, targetSlot);
          totalAdded++;
        } else {
          totalSkipped++;
        }
      }
    });

    existingRange.setValues(existing);
    rowsToClearChecks.forEach(function (rIdx) {
      sheet.getRange(ROW_STUDENT_START + rIdx, COL_P_START, 1, 15).setValue(false);
    });
  });

  SpreadsheetApp.flush();
  try {
    var msg =
      'Segerak murid Tahun 3 selesai! Ditambah: ' +
      totalAdded +
      ' · Dikemaskini: ' +
      totalUpdated +
      ' · Dikeluarkan: ' +
      totalRemoved +
      ' merentas ' +
      KOKU_UNITS.length +
      ' unit.';
    if (totalSkipped > 0) {
      msg += ' (Amaran: ' + totalSkipped + ' rekod melebihi had ' + MAX_STUDENTS + ' murid/unit.)';
    }
    ss.toast(msg, 'Koku360 Tahun 3', 8);
  } catch (err) {}
  return { added: totalAdded, updated: totalUpdated, removed: totalRemoved, skipped: totalSkipped, masterCount: activeStudents.length };
}

/**
 * ============================================================================
 * KUNCI KETAT SEL (STRICT SHEET PROTECTION + UNPROTECTED RANGES)
 * ============================================================================
 * Guru (Editor) HANYA dibenarkan menyunting:
 *   - E3:S3     (Checkbox pemicu HADIR SEMUA sahaja)
 *   - E7:S56    (Checkbox kehadiran murid Tahun 3 P1–P15)
 *   - C60:D71   (Nama & Peranan Guru Penasihat)
 *   - E60:S71   (Checkbox kehadiran guru penasihat P1–P15)
 */
function sanitizeSheetCell_(val) {
  if (typeof val !== 'string') return val;
  var trimmed = val.trim();
  if (trimmed === '-' || trimmed === '—' || trimmed === '–') return val;
  if (/^[=+@\t\r\n]/.test(val) || /^[=+\-@]/.test(trimmed)) {
    return "'" + val;
  }
  return val;
}

function applySheetProtections() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var me = Session.getEffectiveUser();
  var meEmail = '';
  try { meEmail = String(me.getEmail() || '').toLowerCase(); } catch (e) {}
  var ownerEmail = '';
  try { ownerEmail = String(ss.getOwner().getEmail() || '').toLowerCase(); } catch (e) {}
  var failedRemovals = 0;

  function lockStrictlyToOwner_(protection) {
    protection.setWarningOnly(false);
    try {
      protection.addEditor(me);
    } catch (e) {}
    try {
      var editors = protection.getEditors();
      if (editors && editors.length > 0) {
        editors.forEach(function (ed) {
          var email = '';
          try { email = String(ed.getEmail() || '').toLowerCase(); } catch (e2) {}
          if (!email || email === meEmail || (ownerEmail && email === ownerEmail)) return;
          try {
            protection.removeEditor(ed);
          } catch (e3) {
            failedRemovals++;
          }
        });
      }
    } catch (e) {
      failedRemovals++;
    }
    try {
      if (protection.canDomainEdit()) {
        protection.setDomainEdit(false);
      }
    } catch (e) {}
  }

  ['DASHBOARD', 'TAKWIM', 'RINGKASAN_SESI'].forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh) return;
    sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(function (p) { p.remove(); });
    sh.getProtections(SpreadsheetApp.ProtectionType.RANGE).forEach(function (p) { p.remove(); });
    var prot = sh.protect().setDescription('Dikunci untuk Pentadbir Koku360 sahaja.');
    lockStrictlyToOwner_(prot);
  });

  KOKU_UNITS.forEach(function (unit) {
    var sh = ss.getSheetByName(unit.tab);
    if (!sh) return;
    sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(function (p) { p.remove(); });
    sh.getProtections(SpreadsheetApp.ProtectionType.RANGE).forEach(function (p) { p.remove(); });

    var prot = sh.protect().setDescription('Guru hanya dibenarkan tick kehadiran Tahun 3 & isi nama guru penasihat.');
    prot.setUnprotectedRanges([
      sh.getRange(ROW_TRIGGER_ALL_H, COL_P_START, 1, 15),            // E3:S3
      sh.getRange(ROW_STUDENT_START, COL_P_START, MAX_STUDENTS, 15), // E7:S56
      sh.getRange(ROW_TEACHER_START, 3, MAX_TEACHERS, 17)            // C60:S71
    ]);
    lockStrictlyToOwner_(prot);
  });

  try {
    ss.toast(
      failedRemovals > 0
        ? 'Amaran: Sebahagian kunci editor Tahun 3 tidak dapat dibuang (' + failedRemovals + '). Sila jalankan fungsi ini menggunakan akaun Pemilik (Owner) fail Google Sheets.'
        : 'Kunci ketat Koku Tahun 3 berjaya dipasang! Guru hanya boleh tick kotak kehadiran & isi nama guru penasihat.',
      'Koku360 Tahun 3',
      failedRemovals > 0 ? 10 : 6
    );
  } catch (err) {}
}

/* ============================================================================
 * PEMBINA TAB TAKWIM (TARIKH PERJUMPAAN 3 KATEGORI — SAMA SEPERTI TAHAP 2)
 * ============================================================================ */

function buildTakwimSheet_(ss) {
  var sheet = ss.getSheetByName('TAKWIM') || ss.insertSheet('TAKWIM');
  var hasExistingDates = false;
  if (sheet.getLastRow() >= 4 && sheet.getLastColumn() >= 2) {
    var checkCols = Math.min(10, sheet.getLastColumn());
    var checkVals = sheet.getRange(4, 1, Math.min(15, sheet.getLastRow() - 3), checkCols).getValues();
    for (var ti = 0; ti < checkVals.length; ti++) {
      if (
        String(checkVals[ti][1] || '').trim() !== '' ||
        (checkCols > 5 && String(checkVals[ti][5] || '').trim() !== '') ||
        (checkCols > 9 && String(checkVals[ti][9] || '').trim() !== '')
      ) {
        hasExistingDates = true;
        break;
      }
    }
  }

  sheet.setTabColor('#141c2b');
  ensureDimensions_(sheet, 22, 11);

  if (!hasExistingDates) {
    sheet.clear();
  }

  sheet.getRange('A1:K1').merge()
    .setValue('TAKWIM PERJUMPAAN KOKURIKULUM TAHUN 3 · SK SUBANG JAYA · SESI ' + SESI_AKTIF)
    .setBackground('#141c2b').setFontColor('#ffffff').setFontWeight('bold').setFontSize(13)
    .setVerticalAlignment('middle').setHorizontalAlignment('left');
  sheet.setRowHeight(1, 38);

  sheet.getRange('A2:K2').merge()
    .setValue('Tarikh perjumpaan sama dengan Tahap 2 (gunakan menu "Segerak Tarikh Takwim dari Sheets Tahap 2" untuk salin automatik).')
    .setBackground('#fef9e7').setFontColor('#78550a').setFontSize(9.5).setFontStyle('italic')
    .setVerticalAlignment('middle');
  sheet.setRowHeight(2, 24);

  var blocks = [
    { startCol: 1, title: 'UNIT BERUNIFORM (UB)', color: '#3730a3', prefix: 'PERJUMPAAN UB ' },
    { startCol: 5, title: 'KELAB & PERSATUAN (KP)', color: '#1d4ed8', prefix: 'PERJUMPAAN KP ' },
    { startCol: 9, title: 'SUKAN & PERMAINAN (SP)', color: '#a91d26', prefix: 'PERJUMPAAN SP ' }
  ];

  blocks.forEach(function (b) {
    sheet.getRange(3, b.startCol, 1, 3).setValues([['BIL', 'TARIKH (' + b.title + ')', 'CATATAN / AKTIVITI']])
      .setBackground(b.color).setFontColor('#ffffff').setFontWeight('bold').setFontSize(9.5)
      .setHorizontalAlignment('center').setVerticalAlignment('middle');
  });
  sheet.setRowHeight(3, 28);

  if (!hasExistingDates) {
    blocks.forEach(function (b) {
      var rows = [];
      for (var p = 1; p <= 15; p++) {
        var note = p === 1
          ? 'MESYUARAT AGUNG ' + b.title.split(' ')[0] + ' (P1)'
          : (p <= 12 ? b.prefix + p : '');
        rows.push([p, '', note]);
      }
      sheet.getRange(4, b.startCol, 15, 3).setValues(rows);
    });
  }

  blocks.forEach(function (b) {
    var body = sheet.getRange(4, b.startCol, 15, 3);
    body.setFontFamily('Inter').setFontSize(9.5).setVerticalAlignment('middle')
      .setBorder(true, true, true, true, true, true, '#cbd5e1', SpreadsheetApp.BorderStyle.SOLID);
    sheet.getRange(4, b.startCol, 15, 1).setHorizontalAlignment('center').setFontWeight('bold').setBackground('#f8fafc');
    sheet.getRange(4, b.startCol + 1, 15, 1).setHorizontalAlignment('center').setNumberFormat('dd/mm/yyyy');
    sheet.getRange(4, b.startCol + 2, 15, 1).setHorizontalAlignment('left').setWrap(true);
    sheet.getRange(16, b.startCol, 3, 3).setBackground('#f8fafc').setFontColor('#64748b');
  });

  [44, 130, 230, 18, 44, 130, 230, 18, 44, 130, 230].forEach(function (w, i) {
    sheet.setColumnWidth(i + 1, w);
  });
  for (var r = 4; r <= 18; r++) sheet.setRowHeight(r, 24);
  sheet.setFrozenRows(3);
}

/* ============================================================================
 * PEMBINA SETIAP TAB UNIT TAHUN 3 (15 UNIT TANPA KELAB KERJAYA · MAKS 50 MURID)
 * ============================================================================ */

function buildUnitSheet_(ss, unit) {
  var sheet = ss.getSheetByName(unit.tab) || ss.insertSheet(unit.tab);
  sheet.setTabColor(unit.color);
  ensureDimensions_(sheet, ROW_TEACHER_SUM + 6, COL_TOTAL);

  var existingStudents = sheet.getRange(ROW_STUDENT_START, 2, MAX_STUDENTS, 18).getValues();
  var hasExistingData = existingStudents.some(function (row) {
    return String(row[1] || '').trim() !== '';
  });

  var existingTeachers = sheet.getRange(ROW_TEACHER_START, 3, MAX_TEACHERS, 17).getValues().map(function (row) {
    var nm = String(row[0] || '').trim().toUpperCase();
    if (nm.indexOf('KEHADIRAN GURU') >= 0 || nm === 'JUMLAH GURU HADIR') {
      return ['', '', false, false, false, false, false, false, false, false, false, false, false, false, false, false, false];
    }
    return row;
  });

  sheet.setFrozenRows(0);
  sheet.setFrozenColumns(0);
  var clearRows = sheet.getMaxRows();
  var clearCols = sheet.getMaxColumns();
  sheet.showRows(ROW_HIDDEN_GAP);
  sheet.getRange(1, 1, clearRows, clearCols).breakApart().clearFormat().clearDataValidations();
  sheet.clearConditionalFormatRules();

  if (sheet.getMaxColumns() > COL_TOTAL) {
    sheet.getRange(1, COL_TOTAL + 1, clearRows, sheet.getMaxColumns() - COL_TOTAL).clearContent();
  }
  if (clearRows > ROW_TEACHER_SUM) {
    sheet.getRange(ROW_TEACHER_SUM + 1, 1, clearRows - ROW_TEACHER_SUM, COL_TOTAL).clearContent();
  }

  // --- ROW 1: BANNER TAJUK SKSJ TAHUN 3 (sempadan beku D|E) ---
  sheet.getRange('A1:D1').merge()
    .setValue(unit.nama.toUpperCase())
    .setBackground('#141c2b').setFontColor('#ffffff').setFontWeight('bold').setFontSize(12)
    .setVerticalAlignment('middle').setHorizontalAlignment('left');
  sheet.getRange('E1:Q1').merge()
    .setValue('KEHADIRAN KOKURIKULUM TAHUN 3 · SK SUBANG JAYA · SESI ' + SESI_AKTIF)
    .setBackground('#141c2b').setFontColor('#e2e8f0').setFontWeight('bold').setFontSize(10.5)
    .setVerticalAlignment('middle').setHorizontalAlignment('left');
  sheet.getRange('R1:T1').merge()
    .setValue('TAHUN 3 · ' + unit.kategori.toUpperCase())
    .setBackground(unit.color).setFontColor('#ffffff').setFontWeight('bold').setFontSize(8.5)
    .setVerticalAlignment('middle').setHorizontalAlignment('center');
  sheet.setRowHeight(1, 36);

  // --- ROW 2: BAR KPI RINGKAS UNIT (JUMLAH SAHAJA — TIADA %) ---
  sheet.getRange('A2:T2').setBackground('#f8fafc').setVerticalAlignment('middle').setFontSize(9.5);
  sheet.getRange('A2:B2').merge().setValue('AHLI T3:').setFontWeight('bold').setFontColor('#475569').setHorizontalAlignment('right');
  sheet.getRange('C2').setFormula('=COUNTA(C' + ROW_STUDENT_START + ':C' + ROW_STUDENT_END + ') & " / ' + MAX_STUDENTS + ' orang"').setFontWeight('bold').setFontColor('#0f172a').setHorizontalAlignment('left');
  sheet.getRange('D2').setFormula('=COUNTIF(E' + ROW_STUDENT_SUM + ':S' + ROW_STUDENT_SUM + ',">0") & "/' + MIN_PERJUMPAAN + ' sesi"').setFontWeight('bold').setFontColor(unit.color).setHorizontalAlignment('center');
  sheet.getRange('E2:G2').merge().setValue('SESI DILAKSANA:').setFontWeight('bold').setFontColor('#475569').setHorizontalAlignment('right');
  sheet.getRange('H2:J2').merge().setFormula('=COUNTIF(E' + ROW_STUDENT_SUM + ':S' + ROW_STUDENT_SUM + ',">0") & " / ' + MIN_PERJUMPAAN + ' sesi"').setFontWeight('bold').setFontColor(unit.color).setHorizontalAlignment('left');
  sheet.getRange('K2:M2').merge().setValue('JUMLAH KEHADIRAN:').setFontWeight('bold').setFontColor('#475569').setHorizontalAlignment('right');
  sheet.getRange('N2:O2').merge().setFormula('=SUM(E' + ROW_STUDENT_SUM + ':S' + ROW_STUDENT_SUM + ')').setFontWeight('bold').setFontColor('#047857').setHorizontalAlignment('left');
  sheet.getRange('P2:R2').merge().setValue('GURU PENASIHAT:').setFontWeight('bold').setFontColor('#475569').setHorizontalAlignment('right');
  sheet.getRange('S2:T2').merge().setFormula('=COUNTA(C' + ROW_TEACHER_START + ':C' + ROW_TEACHER_END + ') & " orang"').setFontWeight('bold').setFontColor('#0f172a').setHorizontalAlignment('left');
  sheet.setRowHeight(2, 26);

  // --- ROW 3: CHECKBOX PEMICU 1-KLIK (HADIR SEMUA SAHAJA) ---
  sheet.getRange('A3:D3').merge()
    .setValue('HADIR SEMUA (Tanda kotak di bawah P1–P15 →)')
    .setBackground('#ecfdf5').setFontColor('#065f46').setFontWeight('bold').setFontSize(9)
    .setHorizontalAlignment('right').setVerticalAlignment('middle');
  sheet.getRange('E3:S3').insertCheckboxes().setValue(false).setBackground('#ecfdf5').setHorizontalAlignment('center');
  sheet.getRange('T3').setValue('1-Klik').setBackground('#ecfdf5').setFontColor('#047857').setFontSize(8.5).setFontStyle('italic').setHorizontalAlignment('center').setVerticalAlignment('middle');
  sheet.setRowHeight(3, 24);

  // --- ROW 4: DISEMBUNYIKAN ---
  sheet.getRange(ROW_HIDDEN_GAP, 1, 1, COL_TOTAL).clearContent();
  sheet.setRowHeight(ROW_HIDDEN_GAP, 4);

  // --- ROW 5 & 6: HEADER JADUAL UTAMA (20 KOLUM: A..T) ---
  sheet.getRange('A5:A6').merge().setValue('BIL');
  sheet.getRange('B5:B6').merge().setValue('ID MURID');
  sheet.getRange('C5:C6').merge().setValue('NAMA MURID (TAHUN 3)');
  sheet.getRange('D5:D6').merge().setValue('KELAS');
  sheet.getRange('T5:T6').merge().setValue('JUMLAH\nHADIR');

  var pLabels = [];
  var pDateFormulas = [];
  for (var p = 1; p <= 15; p++) {
    pLabels.push('P' + p);
    pDateFormulas.push("='TAKWIM'!" + unit.takwimDateCol + (p + 3));
  }
  sheet.getRange(ROW_HDR_TOP, COL_P_START, 1, 15).setValues([pLabels]);
  sheet.getRange(ROW_HDR_DATE, COL_P_START, 1, 15).setFormulas([pDateFormulas]).setNumberFormat('dd/mm/yy');

  sheet.getRange('A5:T6')
    .setBackground(unit.color).setFontColor('#ffffff').setFontWeight('bold').setFontSize(9)
    .setHorizontalAlignment('center').setVerticalAlignment('middle').setWrap(true)
    .setBorder(true, true, true, true, true, true, '#ffffff', SpreadsheetApp.BorderStyle.SOLID);
  sheet.getRange('E6:S6').setBackground('#1e293b').setFontColor('#f8fafc').setFontSize(8).setFontWeight('normal');
  sheet.setRowHeight(5, 22);
  sheet.setRowHeight(6, 22);

  // --- ROW 7..56: 50 BARIS MURID TAHUN 3 ---
  var bilFormulas = [];
  var sumFormulas = [];
  var defaultChecks = [];
  for (var i = 0; i < MAX_STUDENTS; i++) {
    var rNum = ROW_STUDENT_START + i;
    bilFormulas.push(['=IF(C' + rNum + '="","",ROW()-6)']);
    sumFormulas.push(['=IF(C' + rNum + '="","",COUNTIF(E' + rNum + ':S' + rNum + ',TRUE))']);
    defaultChecks.push([false, false, false, false, false, false, false, false, false, false, false, false, false, false, false]);
  }

  sheet.getRange(ROW_STUDENT_START, 1, MAX_STUDENTS, 1).setFormulas(bilFormulas).setHorizontalAlignment('center').setFontColor('#64748b');
  sheet.getRange(ROW_STUDENT_START, 2, MAX_STUDENTS, 1).setHorizontalAlignment('center').setFontColor('#64748b').setFontSize(8.5);
  sheet.getRange(ROW_STUDENT_START, 3, MAX_STUDENTS, 1).setHorizontalAlignment('left').setFontWeight('normal').setFontColor('#0f172a');
  sheet.getRange(ROW_STUDENT_START, 4, MAX_STUDENTS, 1).setHorizontalAlignment('center').setFontColor('#334155');

  var checkRange = sheet.getRange(ROW_STUDENT_START, COL_P_START, MAX_STUDENTS, 15);
  checkRange.insertCheckboxes().setHorizontalAlignment('center');

  if (hasExistingData) {
    existingStudents = existingStudents.map(function (row) {
      for (var cIdx = 3; cIdx < 18; cIdx++) {
        row[cIdx] = (row[cIdx] === true || String(row[cIdx]).toUpperCase() === 'TRUE');
      }
      return row;
    });
    sheet.getRange(ROW_STUDENT_START, 2, MAX_STUDENTS, 18).setValues(existingStudents);
  } else {
    sheet.getRange(ROW_STUDENT_START, 2, MAX_STUDENTS, 3).clearContent();
    checkRange.setValues(defaultChecks);
  }

  sheet.getRange(ROW_STUDENT_START, COL_TOTAL, MAX_STUDENTS, 1).setFormulas(sumFormulas).setHorizontalAlignment('center').setFontWeight('bold').setFontColor('#0f172a');

  var studentBody = sheet.getRange(ROW_STUDENT_START, 1, MAX_STUDENTS, COL_TOTAL);
  studentBody.setFontFamily('Inter').setFontSize(9.5).setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, '#e2e8f0', SpreadsheetApp.BorderStyle.SOLID);

  var zebraBgs = [];
  for (var z = 0; z < MAX_STUDENTS; z++) {
    var rowBg = (z % 2 === 1) ? '#f8fafc' : '#ffffff';
    var arr = [];
    for (var c = 0; c < COL_TOTAL; c++) arr.push(rowBg);
    zebraBgs.push(arr);
  }
  studentBody.setBackgrounds(zebraBgs);

  // --- ROW 57: JUMLAH MURID HADIR PER SESI (COUNTIFS abaikan baris kosong tanpa nama!) ---
  sheet.getRange('A' + ROW_STUDENT_SUM + ':D' + ROW_STUDENT_SUM).merge().setValue('JUMLAH MURID HADIR').setHorizontalAlignment('right').setFontWeight('bold');
  var colSumF = [];
  for (var p2 = 0; p2 < 15; p2++) {
    var colLetter = colToLetter_(COL_P_START + p2);
    colSumF.push('=COUNTIFS($C$' + ROW_STUDENT_START + ':$C$' + ROW_STUDENT_END + ',"<>",' + colLetter + ROW_STUDENT_START + ':' + colLetter + ROW_STUDENT_END + ',TRUE)');
  }
  sheet.getRange(ROW_STUDENT_SUM, COL_P_START, 1, 15).setFormulas([colSumF]).setHorizontalAlignment('center');
  sheet.getRange(ROW_STUDENT_SUM, COL_TOTAL).setFormula('=SUM(E' + ROW_STUDENT_SUM + ':S' + ROW_STUDENT_SUM + ')').setHorizontalAlignment('center');
  sheet.getRange('A' + ROW_STUDENT_SUM + ':T' + ROW_STUDENT_SUM).setBackground('#e2e8f0').setFontColor('#0f172a').setFontWeight('bold').setFontSize(9.5)
    .setBorder(true, true, true, true, true, true, '#94a3b8', SpreadsheetApp.BorderStyle.SOLID);
  sheet.setRowHeight(ROW_STUDENT_SUM, 26);

  // --- ROW 58: RUANG PEMISAH ---
  sheet.getRange(ROW_SPACER, 1, 1, COL_TOTAL).clearContent();
  sheet.setRowHeight(ROW_SPACER, 12);

  // --- ROW 59..72: BAHAGIAN KEHADIRAN GURU PENASIHAT ---
  sheet.getRange(ROW_TEACHER_HDR, 1).setValue('BIL');
  sheet.getRange(ROW_TEACHER_HDR, 2).setValue('KOD');
  sheet.getRange(ROW_TEACHER_HDR, 3).setValue('KEHADIRAN GURU PENASIHAT (Sila isi nama guru)');
  sheet.getRange(ROW_TEACHER_HDR, 4).setValue('PERANAN');
  sheet.getRange(ROW_TEACHER_HDR, COL_TOTAL).setValue('JUMLAH');
  var tDateF = [];
  for (var p3 = 0; p3 < 15; p3++) {
    tDateF.push('=' + colToLetter_(COL_P_START + p3) + ROW_HDR_DATE);
  }
  sheet.getRange(ROW_TEACHER_HDR, COL_P_START, 1, 15).setFormulas([tDateF]).setNumberFormat('dd/mm/yy');
  sheet.getRange(ROW_TEACHER_HDR, 1, 1, COL_TOTAL).setBackground('#141c2b').setFontColor('#ffffff').setFontWeight('bold').setFontSize(9)
    .setHorizontalAlignment('center').setVerticalAlignment('middle');
  sheet.setRowHeight(ROW_TEACHER_HDR, 26);

  var tNums = [];
  var tCodes = [];
  var tSums = [];
  var tChecks = [];
  for (var t = 0; t < MAX_TEACHERS; t++) {
    var tr = ROW_TEACHER_START + t;
    tNums.push([t + 1]);
    tCodes.push(['G' + (t + 1)]);
    tSums.push(['=IF(C' + tr + '="","",COUNTIF(E' + tr + ':S' + tr + ',TRUE))']);
    tChecks.push([false, false, false, false, false, false, false, false, false, false, false, false, false, false, false]);
  }
  sheet.getRange(ROW_TEACHER_START, 1, MAX_TEACHERS, 1).setValues(tNums).setHorizontalAlignment('center').setFontColor('#64748b');
  sheet.getRange(ROW_TEACHER_START, 2, MAX_TEACHERS, 1).setValues(tCodes).setHorizontalAlignment('center').setFontColor('#64748b').setFontSize(8.5);
  var tCheckRange = sheet.getRange(ROW_TEACHER_START, COL_P_START, MAX_TEACHERS, 15);
  tCheckRange.insertCheckboxes().setHorizontalAlignment('center');

  var hasTeachers = existingTeachers.some(function (row) { return String(row[0] || '').trim() !== ''; });
  if (hasTeachers) {
    existingTeachers = existingTeachers.map(function (row) {
      for (var tc = 2; tc < 17; tc++) {
        row[tc] = (row[tc] === true || String(row[tc]).toUpperCase() === 'TRUE');
      }
      return row;
    });
    sheet.getRange(ROW_TEACHER_START, 3, MAX_TEACHERS, 17).setValues(existingTeachers);
  } else {
    sheet.getRange(ROW_TEACHER_START, 3, MAX_TEACHERS, 2).clearContent();
    tCheckRange.setValues(tChecks);
  }

  sheet.getRange(ROW_TEACHER_START, COL_TOTAL, MAX_TEACHERS, 1).setFormulas(tSums).setHorizontalAlignment('center').setFontWeight('bold');

  sheet.getRange(ROW_TEACHER_START, 1, MAX_TEACHERS, COL_TOTAL)
    .setFontFamily('Inter').setFontSize(9.5).setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, '#e2e8f0', SpreadsheetApp.BorderStyle.SOLID);

  sheet.getRange('A' + ROW_TEACHER_SUM + ':D' + ROW_TEACHER_SUM).merge().setValue('JUMLAH GURU HADIR').setHorizontalAlignment('right').setFontWeight('bold');
  var tColSums = [];
  for (var p4 = 0; p4 < 15; p4++) {
    var cl = colToLetter_(COL_P_START + p4);
    tColSums.push('=COUNTIFS($C$' + ROW_TEACHER_START + ':$C$' + ROW_TEACHER_END + ',"<>",' + cl + ROW_TEACHER_START + ':' + cl + ROW_TEACHER_END + ',TRUE)');
  }
  sheet.getRange(ROW_TEACHER_SUM, COL_P_START, 1, 15).setFormulas([tColSums]).setHorizontalAlignment('center');
  sheet.getRange(ROW_TEACHER_SUM, COL_TOTAL).setFormula('=COUNTA(C' + ROW_TEACHER_START + ':C' + ROW_TEACHER_END + ') & " guru"').setHorizontalAlignment('center');
  sheet.getRange('A' + ROW_TEACHER_SUM + ':T' + ROW_TEACHER_SUM).setBackground('#e2e8f0').setFontColor('#0f172a').setFontWeight('bold').setFontSize(9)
    .setBorder(true, true, true, true, true, true, '#94a3b8', SpreadsheetApp.BorderStyle.SOLID);
  sheet.setRowHeight(ROW_TEACHER_SUM, 25);

  // --- CONDITIONAL FORMATTING ---
  var rules = [
    SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied('=AND($C' + ROW_STUDENT_START + '<>"",E' + ROW_STUDENT_START + '=TRUE)')
      .setBackground('#dcfce7').setFontColor('#166534')
      .setRanges([checkRange])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied('=$C' + ROW_STUDENT_START + '=""')
      .setFontColor('#e2e8f0')
      .setRanges([checkRange])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied('=AND($C' + ROW_TEACHER_START + '<>"",E' + ROW_TEACHER_START + '=TRUE)')
      .setBackground('#dbeafe').setFontColor('#1e40af')
      .setRanges([tCheckRange])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied('=$C' + ROW_TEACHER_START + '=""')
      .setFontColor('#e2e8f0')
      .setRanges([tCheckRange])
      .build()
  ];
  sheet.setConditionalFormatRules(rules);

  sheet.setColumnWidth(1, 38);  // BIL
  sheet.setColumnWidth(2, 76);  // ID MURID
  sheet.setColumnWidth(3, 270); // NAMA MURID
  sheet.setColumnWidth(4, 88);  // KELAS
  for (var pc = COL_P_START; pc <= COL_P_END; pc++) sheet.setColumnWidth(pc, 62);
  sheet.setColumnWidth(COL_TOTAL, 68);

  sheet.setFrozenRows(ROW_HDR_DATE);
  sheet.setFrozenColumns(4);
  sheet.hideRows(ROW_HIDDEN_GAP);
}

/* ============================================================================
 * PEMBINA TAB DASHBOARD & TAB RINGKASAN_SESI (API PANTAS UNTUK WEB KOKU360)
 * ============================================================================ */

function buildRingkasanAndDashboard_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  loadMasterConfig_();
  var baseUrl = ss.getUrl();

  // --- 1. TAB RINGKASAN_SESI (15 unit x 15 perjumpaan = 225 baris formula live) ---
  var ringSheet = ss.getSheetByName('RINGKASAN_SESI') || ss.insertSheet('RINGKASAN_SESI');
  ringSheet.setTabColor('#64748b');
  ringSheet.clear();

  var rHeaders = [
    'Sesi_ID', 'Unit', 'Tab', 'Gid', 'Kategori', 'Perjumpaan', 'Tarikh',
    'Catatan_Takwim', 'Hadir_Murid', 'Jumlah_Murid', 'Peratus',
    'Hadir_Guru', 'Jumlah_Guru_Daftar'
  ];
  ensureDimensions_(ringSheet, KOKU_UNITS.length * 15 + 5, rHeaders.length);
  ringSheet.getRange(1, 1, 1, rHeaders.length).setValues([rHeaders])
    .setBackground('#141c2b').setFontColor('#ffffff').setFontWeight('bold').setFontSize(9);
  ringSheet.setFrozenRows(1);

  var rRows = [];
  KOKU_UNITS.forEach(function (u) {
    var uSheet = ss.getSheetByName(u.tab);
    var gid = uSheet ? uSheet.getSheetId() : 0;
    var tabRef = "'" + u.tab + "'";
    for (var p = 1; p <= 15; p++) {
      var colL = colToLetter_(COL_P_START + p - 1);
      var sesiId = 'T3_' + slug_(u.nama) + '_P' + p;
      rRows.push([
        sesiId,
        u.nama,
        u.tab,
        gid,
        u.kategori,
        p,
        '=' + tabRef + '!' + colL + ROW_HDR_DATE,
        "='TAKWIM'!" + u.takwimNoteCol + (p + 3),
        '=' + tabRef + '!' + colL + ROW_STUDENT_SUM,
        '=COUNTA(' + tabRef + '!$C$' + ROW_STUDENT_START + ':$C$' + ROW_STUDENT_END + ')',
        '=IF(' + tabRef + '!' + colL + ROW_STUDENT_SUM + '=0,0,IFERROR(ROUND(' + tabRef + '!' + colL + ROW_STUDENT_SUM + '/COUNTA(' + tabRef + '!$C$' + ROW_STUDENT_START + ':$C$' + ROW_STUDENT_END + ')*100,1),0))',
        '=' + tabRef + '!' + colL + ROW_TEACHER_SUM,
        '=COUNTA(' + tabRef + '!$C$' + ROW_TEACHER_START + ':$C$' + ROW_TEACHER_END + ')'
      ]);
    }
  });
  ringSheet.getRange(2, 1, rRows.length, rHeaders.length).setValues(rRows);
  ringSheet.getRange(2, 7, rRows.length, 1).setNumberFormat('yyyy-mm-dd');

  // --- 2. TAB DASHBOARD (RUMUSAN VISUAL 15 UNIT TAHUN 3 — TANPA KELAB KERJAYA) ---
  var unitCount = KOKU_UNITS.length;
  var lastDashRow = 7 + unitCount;
  var dash = ss.getSheetByName('DASHBOARD') || ss.insertSheet('DASHBOARD');
  dash.setTabColor('#d4a017');
  dash.clear();
  ensureDimensions_(dash, lastDashRow + 3, 9);

  dash.getRange('A1:I1').merge()
    .setValue('DASHBOARD KEHADIRAN KOKURIKULUM TAHUN 3 · SK SUBANG JAYA · SESI ' + SESI_AKTIF)
    .setBackground('#141c2b').setFontColor('#ffffff').setFontWeight('bold').setFontSize(13)
    .setVerticalAlignment('middle');
  dash.setRowHeight(1, 40);

  dash.getRange('A2:I2').merge()
    .setValue('Khusus Murid Tahun 3 (15 unit tanpa Kelab Kerjaya · maks 50 murid/unit) · Disegerak terus dengan Koku360 SKSJ.')
    .setBackground('#fdf2f3').setFontColor('#8e161e').setFontSize(9.5).setVerticalAlignment('middle');
  dash.setRowHeight(2, 24);

  var kpis = [
    { cols: 'A4:B4', valCols: 'A5:B5', label: 'UNIT AKTIF (T3)', formula: '=COUNTA(C8:C' + lastDashRow + ')', fmt: '0' },
    { cols: 'C4:D4', valCols: 'C5:D5', label: 'JUMLAH SESI DILAKSANA', formula: '=SUM(F8:F' + lastDashRow + ')', fmt: '0' },
    { cols: 'E4:F4', valCols: 'E5:F5', label: 'UNIT CAPAI MIN ' + MIN_PERJUMPAAN + ' SESI', formula: '=COUNTIF(F8:F' + lastDashRow + ',">=' + MIN_PERJUMPAAN + '") & " / ' + unitCount + '"', fmt: '@' },
    { cols: 'G4:I4', valCols: 'G5:I5', label: 'JUMLAH REKOD HADIR MURID T3', formula: '=SUM(G8:G' + lastDashRow + ')', fmt: '#,##0' }
  ];
  kpis.forEach(function (k) {
    dash.getRange(k.cols).merge().setValue(k.label).setBackground('#f1f5f9').setFontColor('#475569').setFontWeight('bold').setFontSize(8.5).setHorizontalAlignment('center').setVerticalAlignment('middle');
    dash.getRange(k.valCols).merge().setFormula(k.formula).setNumberFormat(k.fmt).setBackground('#ffffff').setFontColor('#0f172a').setFontWeight('bold').setFontSize(15).setHorizontalAlignment('center').setVerticalAlignment('middle')
      .setBorder(false, true, true, true, false, false, '#cbd5e1', SpreadsheetApp.BorderStyle.SOLID);
  });
  dash.setRowHeight(3, 10);
  dash.setRowHeight(4, 22);
  dash.setRowHeight(5, 34);
  dash.setRowHeight(6, 12);

  var dHeaders = ['BIL', 'KATEGORI', 'NAMA UNIT', 'AHLI T3', 'GURU PENASIHAT', 'SESI DILAKSANA', 'JUMLAH HADIR', 'STATUS (MIN ' + MIN_PERJUMPAAN + ')', 'BUKA TAB UNIT'];
  dash.getRange('A7:I7').setValues([dHeaders])
    .setBackground('#a91d26').setFontColor('#ffffff').setFontWeight('bold').setFontSize(9.5)
    .setHorizontalAlignment('center').setVerticalAlignment('middle');
  dash.setRowHeight(7, 28);

  var dRows = [];
  KOKU_UNITS.forEach(function (u, idx) {
    var uSheet = ss.getSheetByName(u.tab);
    var gid = uSheet ? uSheet.getSheetId() : 0;
    var tabRef = "'" + u.tab + "'";
    var r = 8 + idx;
    dRows.push([
      idx + 1,
      u.kategori,
      u.nama,
      '=COUNTA(' + tabRef + '!C' + ROW_STUDENT_START + ':C' + ROW_STUDENT_END + ')',
      '=COUNTA(' + tabRef + '!C' + ROW_TEACHER_START + ':C' + ROW_TEACHER_END + ')',
      '=COUNTIF(' + tabRef + '!E' + ROW_STUDENT_SUM + ':S' + ROW_STUDENT_SUM + ',">0")',
      '=SUM(' + tabRef + '!E' + ROW_STUDENT_SUM + ':S' + ROW_STUDENT_SUM + ')',
      '=IF(F' + r + '>=' + MIN_PERJUMPAAN + ',"LENGKAP",IF(F' + r + '>0,"AKTIF (" & F' + r + ' & "/' + MIN_PERJUMPAAN + ')","BELUM MULA"))',
      '=HYPERLINK("' + baseUrl + '#gid=' + gid + '","Buka ' + u.tab + ' ↗")'
    ]);
  });

  dash.getRange(8, 1, dRows.length, 9).setValues(dRows)
    .setFontFamily('Inter').setFontSize(9.5).setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, '#e2e8f0', SpreadsheetApp.BorderStyle.SOLID);
  dash.getRange('A8:A' + lastDashRow).setHorizontalAlignment('center');
  dash.getRange('D8:H' + lastDashRow).setHorizontalAlignment('center');
  dash.getRange('G8:G' + lastDashRow).setNumberFormat('#,##0').setFontWeight('bold');
  dash.getRange('I8:I' + lastDashRow).setHorizontalAlignment('center').setFontWeight('bold').setFontColor('#a91d26');

  for (var dr = 8; dr <= lastDashRow; dr++) dash.setRowHeight(dr, 25);

  var dRules = [
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('LENGKAP').setBackground('#dcfce7').setFontColor('#166534')
      .setRanges([dash.getRange('H8:H' + lastDashRow)]).build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextStartsWith('AKTIF').setBackground('#fef9c3').setFontColor('#854d0e')
      .setRanges([dash.getRange('H8:H' + lastDashRow)]).build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('BELUM MULA').setBackground('#f1f5f9').setFontColor('#64748b')
      .setRanges([dash.getRange('H8:H' + lastDashRow)]).build()
  ];
  dash.setConditionalFormatRules(dRules);

  [42, 150, 260, 82, 110, 115, 110, 125, 130].forEach(function (w, i) {
    dash.setColumnWidth(i + 1, w);
  });
  dash.setFrozenRows(7);
}

/* ============================================================================
 * UTILITI DALAMAN
 * ============================================================================ */

function reorderTabs_(ss) {
  var order = ['DASHBOARD', 'TAKWIM'].concat(KOKU_UNITS.map(function (u) { return u.tab; })).concat(['RINGKASAN_SESI']);
  var pos = 1;
  order.forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (sh) {
      ss.setActiveSheet(sh);
      ss.moveActiveSheet(pos++);
    }
  });
}

function ensureDimensions_(sheet, minRows, minCols) {
  var maxR = sheet.getMaxRows();
  var maxC = sheet.getMaxColumns();
  if (maxR < minRows) sheet.insertRowsAfter(maxR, minRows - maxR);
  if (maxC < minCols) sheet.insertColumnsAfter(maxC, minCols - maxC);
}

function extractSpreadsheetId_(raw) {
  var str = String(raw || '').trim();
  if (!str) return '';
  var m = str.match(/\/spreadsheets\/(?:u\/\d+\/)?d\/([a-zA-Z0-9-_]+)/);
  if (m && m[1]) return m[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(str)) return str;
  return '';
}

function colToLetter_(col) {
  var temp = '';
  var letter = '';
  while (col > 0) {
    temp = (col - 1) % 26;
    letter = String.fromCharCode(temp + 65) + letter;
    col = (col - temp - 1) / 26;
  }
  return letter;
}

function slug_(str) {
  return String(str || '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
}
