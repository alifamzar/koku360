/**
 * ============================================================================
 * KOKU360 · SK SUBANG JAYA — SKRIP AUTO-JANA GOOGLE SHEETS KEHADIRAN (2027)
 * ============================================================================
 * Ciri-ciri Utama:
 *   1. 1 Buku Kerja Bersepadu: DASHBOARD, TAKWIM (3 Kategori), 16 Tab Unit,
 *      dan RINGKASAN_SESI (dibaca pantas oleh Web Koku360).
 *   2. Fokus bersih pada JUMLAH KEHADIRAN (tiada % PAJSK, tiada Tempat/Masa —
 *      Tempat & Masa diisi terus oleh guru dalam borang web RPH).
 *   3. Checkbox Pemicu "HADIR SEMUA" (Baris 3) melalui onEdit(e) — berfungsi
 *      di TELEFON BIMBIT (Google Sheets App) & KOMPUTER! (Pemicu "TH SEMUA"
 *      dibuang untuk mengelakkan guru tersalah kosongkan rekod kehadiran.)
 *   4. Kunci Ketat Sel (applySheetProtections): Guru (Editor) HANYA boleh
 *      tick kotak kehadiran murid/guru (E3:S3, E7:S136, E140:S151) dan isi
 *      nama guru penasihat (C140:D151). Header, nama murid & formula dikunci!
 *   5. Segerak Murid selamat ikut ID_Murid (juga auto-segerak daripada Admin
 *      Tetapan Web melalui gas/Code.gs).
 *
 * CARA JALANKAN:
 * 1. Buka Extensions > Apps Script pada Google Sheets Kehadiran anda.
 * 2. Tampal keseluruhan kod ini dan simpan (Ctrl+S).
 * 3. Jalankan "setupKehadiranWorkbook" (rekod tanda kehadiran sedia ada KEKAL).
 * 4. Jalankan "syncMuridFromMaster" (jika belum ada murid).
 * 5. Jalankan "applySheetProtections" untuk mengunci sel secara ketat!
 * ============================================================================
 */

// ID Google Sheets Induk Koku360 SKSJ (mengandungi tab "Murid")
var MASTER_SHEET_ID = '14byQ8pzfW4hd9UxSLnY0RcREgJHhhT9XkdK75Kubro4';
var SESI_AKTIF = '2027';
var MIN_PERJUMPAAN = 12;

// Susunan baris tetap (20 kolum: A..T — tiada kolum % PAJSK, tiada Tempat/Masa)
var ROW_BANNER = 1;
var ROW_KPI = 2;
var ROW_TRIGGER_ALL_H = 3;
var ROW_HIDDEN_GAP = 4; // Baris 4 dikosongkan & disembunyikan (kekalkan baris 5..152 serasi gas/Code.gs)
var ROW_HDR_TOP = 5;
var ROW_HDR_DATE = 6;
var ROW_STUDENT_START = 7;
var MAX_STUDENTS = 130;
var ROW_STUDENT_END = ROW_STUDENT_START + MAX_STUDENTS - 1; // 136
var ROW_STUDENT_SUM = 137;
var ROW_TEACHER_HDR = 139;
var ROW_TEACHER_START = 140;
var MAX_TEACHERS = 12;
var ROW_TEACHER_END = ROW_TEACHER_START + MAX_TEACHERS - 1; // 151
var ROW_TEACHER_SUM = 152;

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

  // 6 Kelab & Persatuan (Royal Blue)
  { tab: 'BM', nama: 'Persatuan Bahasa Melayu', kategori: 'Kelab & Persatuan', field: 'Kelab_Persatuan', color: '#1d4ed8', soft: '#eff6ff', takwimDateCol: 'F', takwimNoteCol: 'G' },
  { tab: 'BI', nama: 'Persatuan Bahasa Inggeris', kategori: 'Kelab & Persatuan', field: 'Kelab_Persatuan', color: '#1d4ed8', soft: '#eff6ff', takwimDateCol: 'F', takwimNoteCol: 'G' },
  { tab: 'PAI', nama: 'Persatuan Agama Islam', kategori: 'Kelab & Persatuan', field: 'Kelab_Persatuan', color: '#1d4ed8', soft: '#eff6ff', takwimDateCol: 'F', takwimNoteCol: 'G' },
  { tab: 'STEM', nama: 'Kelab STEM', kategori: 'Kelab & Persatuan', field: 'Kelab_Persatuan', color: '#1d4ed8', soft: '#eff6ff', takwimDateCol: 'F', takwimNoteCol: 'G' },
  { tab: 'KPJ', nama: 'Kelab Pencegahan Jenayah', kategori: 'Kelab & Persatuan', field: 'Kelab_Persatuan', color: '#1d4ed8', soft: '#eff6ff', takwimDateCol: 'F', takwimNoteCol: 'G' },
  { tab: 'KERJAYA', nama: 'Kelab Kerjaya', kategori: 'Kelab & Persatuan', field: 'Kelab_Persatuan', color: '#1d4ed8', soft: '#eff6ff', takwimDateCol: 'F', takwimNoteCol: 'G' },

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
    .createMenu('Koku360 Kehadiran')
    .addItem('1. Segerak Senarai Murid dari Sheets Induk', 'syncMuridFromMaster')
    .addItem('2. Bina / Format Semula Semua Tab (16 Unit + Takwim)', 'setupKehadiranWorkbook')
    .addItem('3. Kemas Kini Pautan & Ringkasan API', 'buildRingkasanAndDashboard_')
    .addSeparator()
    .addItem('4. Kosongkan 1 Sesi Unit Semasa (Reset P1–P15)', 'resetSessionColumnPrompt')
    .addItem('5. Kunci Ketat Sel (Guru Hanya Boleh Tick & Isi Nama Guru)', 'applySheetProtections')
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
 * Menu keselamatan PC: kosongkan satu lajur sesi P1..P15 dengan pengesahan berganda
 * (berguna jika sesi akan datang tertanda HADIR SEMUA secara tidak sengaja).
 */
function resetSessionColumnPrompt() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getActiveSheet();
  var ui = SpreadsheetApp.getUi();
  if (!UNIT_TAB_SET[sheet.getName()]) {
    ui.alert('Sila buka salah satu tab Unit Kokurikulum dahulu sebelum menjalankan fungsi ini.');
    return;
  }
  var resp = ui.prompt(
    'Kosongkan Sesi Kehadiran (' + sheet.getName() + ')',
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
    'Adakah anda pasti hendak mengosongkan SEMUA tanda kehadiran murid bagi ' + sheet.getName() + ' (Perjumpaan ' + pNum + ')?',
    ui.ButtonSet.YES_NO
  );
  if (confirm !== ui.Button.YES) return;

  var col = COL_P_START + pNum - 1;
  sheet.getRange(ROW_STUDENT_START, col, MAX_STUDENTS, 1).setValue(false);
  sheet.getRange(ROW_TRIGGER_ALL_H, col).setValue(false);
  SpreadsheetApp.flush();
  ss.toast('Tanda kehadiran murid ' + sheet.getName() + ' (P' + pNum + ') telah dikosongkan.', 'Koku360 Kehadiran', 6);
}

/**
 * ============================================================================
 * SIMPLE TRIGGER: CHECKBOX PEMICU HADIR SEMUA & KAWALAN MISCLICK (TELEFON & PC!)
 * ============================================================================
 * 1. Dilindungi DocumentLock supaya double-tap / 2 guru serentak tidak bertindih.
 * 2. Menyekat misclick pada baris kosong (kolum Nama C kosong) dengan reset automatik.
 * 3. Melindungi sesi yang sudah mempunyai rekod kehadiran daripada tertimpa oleh klik
 *    tersasar pada HADIR SEMUA (E3:S3).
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

  // Jika tampalan/seretan berbilang sel menyentuh Baris 3 (HADIR SEMUA), pulihkan Baris 3 ke FALSE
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

  // A. Kawalan Misclick Baris Kosong (Murid E7:S136 atau Guru E140:S151 tanpa nama di Kolum C)
  var isStudentCell = row >= ROW_STUDENT_START && row <= ROW_STUDENT_END;
  var isTeacherCell = row >= ROW_TEACHER_START && row <= ROW_TEACHER_END;
  if (isStudentCell || isTeacherCell) {
    if (e.value !== 'TRUE' && e.range.getValue() !== true) return;
    var rowName = String(sheet.getRange(row, 3).getValue() || '').trim();
    if (!rowName) {
      e.range.setValue(false);
      try {
        e.source.toast('Baris kosong tanpa nama tidak boleh ditanda hadir.', 'Koku360 Kehadiran', 4);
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
      e.source.toast('Sila tunggu sebentar — guru lain sedang mengemas kini kehadiran.', 'Koku360 Kehadiran', 4);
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

    // Lindungi sesi yang SUDAH ada rekod tanda (elak klik tersasar menimpa rekod murid TH!)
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
          'P' + pNum + ': ' + countAffected + ' murid ditanda HADIR. Sila buang tanda bagi murid tidak hadir (TH).',
          'Koku360 Kehadiran',
          5
        );
      } catch (okErr) {}
    }

    // Nyahtanda semula kotak pemicu supaya sedia untuk klik seterusnya
    e.range.setValue(false);
  } finally {
    lock.releaseLock();
  }
}

/**
 * ============================================================================
 * FUNGSI UTAMA SEKALI KLIK: BINA BUKU KERJA KEHADIRAN KOKU360 (19 TAB)
 * ============================================================================
 */
function setupKehadiranWorkbook() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Sila jalankan skrip ini dari dalam fail Google Sheets.');
  try { ss.setSpreadsheetTimeZone('Asia/Kuala_Lumpur'); } catch (tzErr) {}
  try { ss.setSpreadsheetLocale('en_GB'); } catch (locErr) {}
  loadMasterConfig_();

  // 1. Bina tab TAKWIM
  buildTakwimSheet_(ss);

  // 2. Bina kesemua 16 tab Unit Kokurikulum
  KOKU_UNITS.forEach(function (unit) {
    buildUnitSheet_(ss, unit);
  });

  // 3. Bina tab DASHBOARD & RINGKASAN_SESI
  buildRingkasanAndDashboard_();

  // 4. Padam tab lalai "Sheet1" jika masih kosong
  var defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && defaultSheet.getLastRow() === 0 && ss.getSheets().length > 1) {
    ss.deleteSheet(defaultSheet);
  }

  // Susun kedudukan tab: DASHBOARD, TAKWIM, 16 unit, RINGKASAN_SESI
  reorderTabs_(ss);

  // Pasang kunci ketat sel secara automatik
  applySheetProtections();

  ss.setActiveSheet(ss.getSheetByName('DASHBOARD'));
  SpreadsheetApp.flush();

  try {
    ss.toast(
      'Siap! 19 tab telah dibina & dikunci ketat (guru hanya boleh tick kehadiran & isi nama guru penasihat).',
      'Koku360 Kehadiran',
      8
    );
  } catch (err) {}
}

/**
 * ============================================================================
 * SEGERAK SENARAI MURID DARI GOOGLE SHEETS INDUK (SELAMAT IKUT ID_MURID!)
 * ============================================================================
 */
function syncMuridFromMaster() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!MASTER_SHEET_ID) {
    throw new Error('Sila isi pemboleh ubah MASTER_SHEET_ID di bahagian atas skrip.');
  }

  var masterSs = SpreadsheetApp.openById(MASTER_SHEET_ID);
  var muridSheet = masterSs.getSheetByName('Murid');
  if (!muridSheet || muridSheet.getLastRow() <= 1) {
    throw new Error('Tab "Murid" tidak ditemui atau kosong dalam Google Sheets Induk.');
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

    // 1. Bersihkan murid yang telah dipadam / berpindah unit daripada Master (in-place tanpa anjak baris!)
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
    ss.toast(
      'Segerak murid selesai! Ditambah: ' + totalAdded + ' · Dikemaskini: ' + totalUpdated + ' · Dikeluarkan: ' + totalRemoved + ' merentas 16 unit.',
      'Koku360 Kehadiran',
      8
    );
  } catch (err) {}
  return { added: totalAdded, updated: totalUpdated, removed: totalRemoved, masterCount: activeStudents.length };
}

/**
 * ============================================================================
 * KUNCI KETAT SEL (STRICT SHEET PROTECTION + UNPROTECTED RANGES)
 * ============================================================================
 * Guru (Editor) HANYA dibenarkan menyunting:
 *   - E3:S3       (Checkbox pemicu HADIR SEMUA sahaja)
 *   - E7:S136     (Checkbox kehadiran murid P1–P15)
 *   - C140:D151   (Nama & Peranan Guru Penasihat)
 *   - E140:S151   (Checkbox kehadiran guru penasihat P1–P15)
 * Semua header, nama/ID/kelas murid, formula jumlah, DASHBOARD, TAKWIM &
 * RINGKASAN_SESI dikunci ketat (hanya Pemilik/Admin boleh ubah)!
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

  // 1. Kunci penuh tab pentadbiran (DASHBOARD, TAKWIM, RINGKASAN_SESI)
  ['DASHBOARD', 'TAKWIM', 'RINGKASAN_SESI'].forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh) return;
    sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(function (p) { p.remove(); });
    sh.getProtections(SpreadsheetApp.ProtectionType.RANGE).forEach(function (p) { p.remove(); });
    var prot = sh.protect().setDescription('Dikunci untuk Pentadbir Koku360 sahaja.');
    lockStrictlyToOwner_(prot);
  });

  // 2. Kunci setiap tab unit — buka HANYA julat checkbox kehadiran & nama guru penasihat
  KOKU_UNITS.forEach(function (unit) {
    var sh = ss.getSheetByName(unit.tab);
    if (!sh) return;
    sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(function (p) { p.remove(); });
    sh.getProtections(SpreadsheetApp.ProtectionType.RANGE).forEach(function (p) { p.remove(); });

    var prot = sh.protect().setDescription('Guru hanya dibenarkan tick kehadiran & isi nama guru penasihat.');
    prot.setUnprotectedRanges([
      sh.getRange(ROW_TRIGGER_ALL_H, COL_P_START, 1, 15),            // E3:S3 (Pemicu Hadir Semua sahaja)
      sh.getRange(ROW_STUDENT_START, COL_P_START, MAX_STUDENTS, 15), // E7:S136 (Checkbox Murid)
      sh.getRange(ROW_TEACHER_START, 3, MAX_TEACHERS, 17)            // C140:S151 (Nama Guru + Peranan + Checkbox Guru)
    ]);
    lockStrictlyToOwner_(prot);
  });

  try {
    ss.toast(
      failedRemovals > 0
        ? 'Amaran: Sebahagian kunci editor tidak dapat dibuang (' + failedRemovals + '). Sila jalankan fungsi ini menggunakan akaun Pemilik (Owner) fail Google Sheets.'
        : 'Kunci ketat berjaya dipasang! Guru hanya boleh tick kotak kehadiran & isi nama guru penasihat.',
      'Koku360 Kehadiran',
      failedRemovals > 0 ? 10 : 6
    );
  } catch (err) {}
}

/* ============================================================================
 * PEMBINA TAB TAKWIM (TARIKH PERJUMPAAN 3 KATEGORI)
 * ============================================================================ */

function buildTakwimSheet_(ss) {
  var sheet = ss.getSheetByName('TAKWIM') || ss.insertSheet('TAKWIM');
  // Semak ketiga-tiga blok tarikh (UB B4:B18, KP F4:F18, SP J4:J18) supaya tarikh UB/KP tidak terpadam jika kolum SP kosong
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
    .setValue('TAKWIM PERJUMPAAN KOKURIKULUM · SK SUBANG JAYA · SESI ' + SESI_AKTIF)
    .setBackground('#141c2b').setFontColor('#ffffff').setFontWeight('bold').setFontSize(13)
    .setVerticalAlignment('middle').setHorizontalAlignment('left');
  sheet.setRowHeight(1, 38);

  sheet.getRange('A2:K2').merge()
    .setValue('Isi atau kemas kini tarikh di sini — semua 16 tab unit & halaman Kehadiran Web Koku360 akan dikemas kini secara automatik.')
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
 * PEMBINA SETIAP TAB UNIT (16 UNIT SERAGAM · 20 KOLUM A..T · TIADA % PAJSK)
 * ============================================================================ */

function buildUnitSheet_(ss, unit) {
  var sheet = ss.getSheetByName(unit.tab) || ss.insertSheet(unit.tab);
  sheet.setTabColor(unit.color);
  ensureDimensions_(sheet, ROW_TEACHER_SUM + 6, COL_TOTAL);

  // Simpan nama murid & tanda kehadiran sedia ada (elak hilang data apabila format semula!)
  var existingStudents = sheet.getRange(ROW_STUDENT_START, 2, MAX_STUDENTS, 18).getValues();
  var hasExistingData = existingStudents.some(function (row) {
    return String(row[1] || '').trim() !== '';
  });

  // Baca guru sedia ada daripada kedudukan baharu (Baris 140) atau lama (Baris 141)
  var prevTeacherStart = ROW_TEACHER_START;
  if (String(sheet.getRange(140, 3).getValue() || '').toUpperCase().indexOf('KEHADIRAN GURU') >= 0) {
    prevTeacherStart = 141;
  }
  var existingTeachers = sheet.getRange(prevTeacherStart, 3, MAX_TEACHERS, 17).getValues().map(function (row) {
    var nm = String(row[0] || '').trim().toUpperCase();
    // Buang baris tajuk hantu jika terbaca secara tidak sengaja semasa naik taraf layout
    if (nm.indexOf('KEHADIRAN GURU') >= 0 || nm === 'JUMLAH GURU HADIR') {
      return ['', '', false, false, false, false, false, false, false, false, false, false, false, false, false, false, false];
    }
    return row;
  });

  // Nyahbeku & bersihkan semua baris lama (termasuk kolum U & baris 155-156 jika naik taraf dari versi lama)
  sheet.setFrozenRows(0);
  sheet.setFrozenColumns(0);
  var clearRows = sheet.getMaxRows();
  var clearCols = sheet.getMaxColumns();
  sheet.showRows(ROW_HIDDEN_GAP);
  sheet.getRange(1, 1, clearRows, clearCols).breakApart().clearFormat().clearDataValidations();
  sheet.clearConditionalFormatRules();

  // Kosongkan kolum U (21) dan baris selepas ROW_TEACHER_SUM jika wujud saki-baki versi lama
  if (sheet.getMaxColumns() > COL_TOTAL) {
    sheet.getRange(1, COL_TOTAL + 1, clearRows, sheet.getMaxColumns() - COL_TOTAL).clearContent();
  }
  if (clearRows > ROW_TEACHER_SUM) {
    sheet.getRange(ROW_TEACHER_SUM + 1, 1, clearRows - ROW_TEACHER_SUM, COL_TOTAL).clearContent();
  }

  // --- ROW 1: BANNER TAJUK SKSJ (dipisahkan tepat pada sempadan beku D|E) ---
  sheet.getRange('A1:D1').merge()
    .setValue(unit.nama.toUpperCase())
    .setBackground('#141c2b').setFontColor('#ffffff').setFontWeight('bold').setFontSize(12)
    .setVerticalAlignment('middle').setHorizontalAlignment('left');
  sheet.getRange('E1:Q1').merge()
    .setValue('REKOD KEHADIRAN KOKURIKULUM · SK SUBANG JAYA · SESI ' + SESI_AKTIF)
    .setBackground('#141c2b').setFontColor('#e2e8f0').setFontWeight('bold').setFontSize(10.5)
    .setVerticalAlignment('middle').setHorizontalAlignment('left');
  sheet.getRange('R1:T1').merge()
    .setValue(unit.kategori.toUpperCase())
    .setBackground(unit.color).setFontColor('#ffffff').setFontWeight('bold').setFontSize(9)
    .setVerticalAlignment('middle').setHorizontalAlignment('center');
  sheet.setRowHeight(1, 36);

  // --- ROW 2: BAR KPI RINGKAS UNIT (JUMLAH SAHAJA — TIADA %, patuh sempadan beku D|E) ---
  sheet.getRange('A2:T2').setBackground('#f8fafc').setVerticalAlignment('middle').setFontSize(9.5);
  sheet.getRange('A2:B2').merge().setValue('JUMLAH AHLI:').setFontWeight('bold').setFontColor('#475569').setHorizontalAlignment('right');
  sheet.getRange('C2').setFormula('=COUNTA(C7:C136) & " orang"').setFontWeight('bold').setFontColor('#0f172a').setHorizontalAlignment('left');
  sheet.getRange('D2').setFormula('=COUNTIF(E137:S137,">0") & "/' + MIN_PERJUMPAAN + ' sesi"').setFontWeight('bold').setFontColor(unit.color).setHorizontalAlignment('center');
  sheet.getRange('E2:G2').merge().setValue('SESI DILAKSANA:').setFontWeight('bold').setFontColor('#475569').setHorizontalAlignment('right');
  sheet.getRange('H2:J2').merge().setFormula('=COUNTIF(E137:S137,">0") & " / ' + MIN_PERJUMPAAN + ' sesi"').setFontWeight('bold').setFontColor(unit.color).setHorizontalAlignment('left');
  sheet.getRange('K2:M2').merge().setValue('JUMLAH KEHADIRAN:').setFontWeight('bold').setFontColor('#475569').setHorizontalAlignment('right');
  sheet.getRange('N2:O2').merge().setFormula('=SUM(E137:S137)').setFontWeight('bold').setFontColor('#047857').setHorizontalAlignment('left');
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

  // --- ROW 4: DIKOSONGKAN & DISEMBUNYIKAN (pemicu TH SEMUA dibuang demi keselamatan data; baris 5..152 kekal serasi Code.gs) ---
  sheet.getRange(ROW_HIDDEN_GAP, 1, 1, COL_TOTAL).clearContent();
  sheet.setRowHeight(ROW_HIDDEN_GAP, 4);

  // --- ROW 5 & 6: HEADER JADUAL UTAMA (20 KOLUM: A..T) ---
  sheet.getRange('A5:A6').merge().setValue('BIL');
  sheet.getRange('B5:B6').merge().setValue('ID MURID');
  sheet.getRange('C5:C6').merge().setValue('NAMA MURID');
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

  // --- ROW 7..136: 130 BARIS MURID ---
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

  // --- ROW 137: JUMLAH MURID HADIR PER SESI (COUNTIFS abaikan baris tanpa nama di kolum C!) ---
  sheet.getRange('A137:D137').merge().setValue('JUMLAH MURID HADIR').setHorizontalAlignment('right').setFontWeight('bold');
  var colSumF = [];
  for (var p2 = 0; p2 < 15; p2++) {
    var colLetter = colToLetter_(COL_P_START + p2);
    colSumF.push('=COUNTIFS($C$' + ROW_STUDENT_START + ':$C$' + ROW_STUDENT_END + ',"<>",' + colLetter + ROW_STUDENT_START + ':' + colLetter + ROW_STUDENT_END + ',TRUE)');
  }
  sheet.getRange(ROW_STUDENT_SUM, COL_P_START, 1, 15).setFormulas([colSumF]).setHorizontalAlignment('center');
  sheet.getRange(ROW_STUDENT_SUM, COL_TOTAL).setFormula('=SUM(E137:S137)').setHorizontalAlignment('center');
  sheet.getRange('A137:T137').setBackground('#e2e8f0').setFontColor('#0f172a').setFontWeight('bold').setFontSize(9.5)
    .setBorder(true, true, true, true, true, true, '#94a3b8', SpreadsheetApp.BorderStyle.SOLID);
  sheet.setRowHeight(ROW_STUDENT_SUM, 26);
  // Bersihkan Baris 138 (sisa baris lama "PERATUS KEHADIRAN SESI (%)" supaya betul-betul kosong)
  sheet.getRange(138, 1, 1, COL_TOTAL).clearContent();
  sheet.setRowHeight(138, 12);

  // --- ROW 139..152: BAHAGIAN KEHADIRAN GURU PENASIHAT (Guru boleh isi nama di C140:D151!) ---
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
    // Pastikan teks tajuk lama pada C140:D151 dibersihkan sepenuhnya supaya tiada baris hantu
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

  // --- CONDITIONAL FORMATTING (HIJAU MURID HADIR, BIRU GURU HADIR, MALAP BARIS KOSONG) ---
  var rules = [
    SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied('=AND($C7<>"",E7=TRUE)')
      .setBackground('#dcfce7').setFontColor('#166534')
      .setRanges([checkRange])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied('=$C7=""')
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

  // Lebar kolum & pembekuan (6 baris atas + 4 kolum kiri A..D)
  sheet.setColumnWidth(1, 38);  // BIL
  sheet.setColumnWidth(2, 76);  // ID MURID
  sheet.setColumnWidth(3, 270); // NAMA MURID
  sheet.setColumnWidth(4, 88);  // KELAS
  for (var pc = COL_P_START; pc <= COL_P_END; pc++) sheet.setColumnWidth(pc, 62);
  sheet.setColumnWidth(COL_TOTAL, 68); // JUMLAH HADIR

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

  // --- 1. TAB RINGKASAN_SESI (16 unit x 15 perjumpaan = 240 baris formula live) ---
  var ringSheet = ss.getSheetByName('RINGKASAN_SESI') || ss.insertSheet('RINGKASAN_SESI');
  ringSheet.setTabColor('#64748b');
  ringSheet.clear();

  var rHeaders = [
    'Sesi_ID', 'Unit', 'Tab', 'Gid', 'Kategori', 'Perjumpaan', 'Tarikh',
    'Catatan_Takwim', 'Hadir_Murid', 'Jumlah_Murid', 'Peratus',
    'Hadir_Guru', 'Jumlah_Guru_Daftar'
  ];
  ensureDimensions_(ringSheet, 245, rHeaders.length);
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
      var sesiId = slug_(u.nama) + '_P' + p;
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

  // --- 2. TAB DASHBOARD (RUMUSAN VISUAL 16 UNIT — JUMLAH KEHADIRAN SAHAJA) ---
  var dash = ss.getSheetByName('DASHBOARD') || ss.insertSheet('DASHBOARD');
  dash.setTabColor('#d4a017');
  dash.clear();
  ensureDimensions_(dash, 26, 9);

  dash.getRange('A1:I1').merge()
    .setValue('DASHBOARD KEHADIRAN KOKURIKULUM · SK SUBANG JAYA · SESI ' + SESI_AKTIF)
    .setBackground('#141c2b').setFontColor('#ffffff').setFontWeight('bold').setFontSize(13)
    .setVerticalAlignment('middle');
  dash.setRowHeight(1, 40);

  dash.getRange('A2:I2').merge()
    .setValue('Rekod ini disegerakkan secara langsung dengan Portal Web Koku360 SKSJ. Klik pautan unit di bawah untuk terus menanda kehadiran.')
    .setBackground('#fdf2f3').setFontColor('#8e161e').setFontSize(9.5).setVerticalAlignment('middle');
  dash.setRowHeight(2, 24);

  var kpis = [
    { cols: 'A4:B4', valCols: 'A5:B5', label: 'UNIT AKTIF', formula: '=COUNTA(C8:C23)', fmt: '0' },
    { cols: 'C4:D4', valCols: 'C5:D5', label: 'JUMLAH SESI DILAKSANA', formula: '=SUM(F8:F23)', fmt: '0' },
    { cols: 'E4:F4', valCols: 'E5:F5', label: 'UNIT CAPAI MIN ' + MIN_PERJUMPAAN + ' SESI', formula: '=COUNTIF(F8:F23,">=' + MIN_PERJUMPAAN + '") & " / 16"', fmt: '@' },
    { cols: 'G4:I4', valCols: 'G5:I5', label: 'JUMLAH REKOD HADIR MURID', formula: '=SUM(G8:G23)', fmt: '#,##0' }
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

  var dHeaders = ['BIL', 'KATEGORI', 'NAMA UNIT', 'BIL. AHLI', 'GURU PENASIHAT', 'SESI DILAKSANA', 'JUMLAH HADIR', 'STATUS (MIN ' + MIN_PERJUMPAAN + ')', 'BUKA TAB UNIT'];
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
      '=COUNTA(' + tabRef + '!C7:C136)',
      '=COUNTA(' + tabRef + '!C' + ROW_TEACHER_START + ':C' + ROW_TEACHER_END + ')',
      '=COUNTIF(' + tabRef + '!E137:S137,">0")',
      '=SUM(' + tabRef + '!E137:S137)',
      '=IF(F' + r + '>=' + MIN_PERJUMPAAN + ',"LENGKAP",IF(F' + r + '>0,"AKTIF (" & F' + r + ' & "/' + MIN_PERJUMPAAN + ')","BELUM MULA"))',
      '=HYPERLINK("' + baseUrl + '#gid=' + gid + '","Buka ' + u.tab + ' ↗")'
    ]);
  });

  dash.getRange(8, 1, dRows.length, 9).setValues(dRows)
    .setFontFamily('Inter').setFontSize(9.5).setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, '#e2e8f0', SpreadsheetApp.BorderStyle.SOLID);
  dash.getRange('A8:A23').setHorizontalAlignment('center');
  dash.getRange('D8:H23').setHorizontalAlignment('center');
  dash.getRange('G8:G23').setNumberFormat('#,##0').setFontWeight('bold');
  dash.getRange('I8:I23').setHorizontalAlignment('center').setFontWeight('bold').setFontColor('#a91d26');

  for (var dr = 8; dr <= 23; dr++) dash.setRowHeight(dr, 25);

  var dRules = [
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('LENGKAP').setBackground('#dcfce7').setFontColor('#166534')
      .setRanges([dash.getRange('H8:H23')]).build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextStartsWith('AKTIF').setBackground('#fef9c3').setFontColor('#854d0e')
      .setRanges([dash.getRange('H8:H23')]).build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('BELUM MULA').setBackground('#f1f5f9').setFontColor('#64748b')
      .setRanges([dash.getRange('H8:H23')]).build()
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
