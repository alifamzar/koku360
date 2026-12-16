/**
 * ============================================================================
 * KOKU360 · SK SUBANG JAYA — SKRIP AUTO-JANA GOOGLE SHEETS KEHADIRAN (2027)
 * ============================================================================
 * Direka berdasarkan format Google Sheets Kehadiran asal SKSJ (Checkbox P1–P15,
 * Tab Tarikh Perjumpaan / Takwim, Kehadiran Guru Penasihat) dan dinaik taraf:
 *   1. 1 Buku Kerja Bersepadu untuk kesemua 16 Unit Kokurikulum + TAKWIM + DASHBOARD
 *      + RINGKASAN_SESI (dibaca automatik & pantas oleh Web Koku360).
 *   2. Checkbox Pemicu "HADIR SEMUA" (Baris 3) & "TH SEMUA" (Baris 4) yang
 *      berfungsi pada TELEFON BIMBIT (Google Sheets App) & KOMPUTER melalui onEdit(e)!
 *   3. Segerak Senarai Murid selamat ikut ID_Murid dari Google Sheets Induk Koku360
 *      tanpa menganjak atau merosakkan rekod kehadiran sedia ada.
 *
 * CARA PASANG (3 LANGKAH):
 * 1. Cipta 1 fail Google Sheets baharu (cth: "KOKU360_KEHADIRAN_SKSJ_2027").
 * 2. Buka Extensions > Apps Script, padam kod asal dan tampal keseluruhan kod ini.
 * 3. Simpan (Ctrl+S), pilih fungsi "setupKehadiranWorkbook" di bar atas & klik RUN.
 *    - Setelah siap (~25-40 saat), jalankan "syncMuridFromMaster" (atau melalui
 *      menu atas "Koku360 Kehadiran > Segerak Murid dari Sheets Induk").
 * 4. Kongsikan fail ini dengan guru (Editor) & salin URL/ID fail ini ke halaman
 *    Tetapan Admin Web Koku360 ("Pautan Google Sheets Kehadiran").
 * ============================================================================
 */

// ID Google Sheets Induk Koku360 SKSJ (mengandungi tab "Murid")
var MASTER_SHEET_ID = '16H-e5lbRPMyhBYVxBGzzMSwKB8ykewF3mYAiKpODakA';
var SESI_AKTIF = '2027';
var MIN_PERJUMPAAN = 12;

// Susunan baris tetap (JANGAN UBAH supaya formula, onEdit & Web Koku360 sentiasa selaras)
var ROW_BANNER = 1;
var ROW_KPI = 2;
var ROW_TRIGGER_ALL_H = 3;
var ROW_TRIGGER_ALL_TH = 4;
var ROW_HDR_TOP = 5;
var ROW_HDR_DATE = 6;
var ROW_STUDENT_START = 7;
var MAX_STUDENTS = 130;
var ROW_STUDENT_END = ROW_STUDENT_START + MAX_STUDENTS - 1; // 136
var ROW_STUDENT_SUM = 137;
var ROW_STUDENT_PCT = 138;
var ROW_TEACHER_HDR = 140;
var ROW_TEACHER_START = 141;
var MAX_TEACHERS = 12;
var ROW_TEACHER_END = ROW_TEACHER_START + MAX_TEACHERS - 1; // 152
var ROW_TEACHER_SUM = 153;
var ROW_META_TEMPAT = 155;
var ROW_META_MASA = 156;

var COL_P_START = 5; // Kolum E (P1)
var COL_P_END = 19;  // Kolum S (P15)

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
    .addItem('4. Kunci Julat Formula & Header (Amaran)', 'applySheetProtections')
    .addToUi();
}

/**
 * ============================================================================
 * SIMPLE TRIGGER: CHECKBOX PEMICU HADIR SEMUA / TH SEMUA (TELEFON & LAPTOP!)
 * ============================================================================
 * Berfungsi terus dalam aplikasi Google Sheets Android/iOS & pelayar PC
 * TANPA perlu guru menekan sebarang kebenaran (Authorize)!
 */
function onEdit(e) {
  if (!e || !e.range) return;
  var sheet = e.range.getSheet();
  var unitMeta = UNIT_TAB_SET[sheet.getName()];
  if (!unitMeta) return;

  var row = e.range.getRow();
  var col = e.range.getColumn();

  // Hanya bertindak balas pada Baris 3 (HADIR SEMUA) atau Baris 4 (TH SEMUA) di kolum E..S (P1..P15)
  if ((row !== ROW_TRIGGER_ALL_H && row !== ROW_TRIGGER_ALL_TH) || col < COL_P_START || col > COL_P_END) {
    return;
  }

  // Pastikan hanya mencetus apabila kotak ditanda TRUE
  if (e.value !== 'TRUE' && e.range.getValue() !== true) return;

  var targetVal = (row === ROW_TRIGGER_ALL_H);
  var names = sheet.getRange(ROW_STUDENT_START, 3, MAX_STUDENTS, 1).getValues();
  var currentFlags = sheet.getRange(ROW_STUDENT_START, col, MAX_STUDENTS, 1).getValues();
  var updated = [];
  var countAffected = 0;

  for (var i = 0; i < MAX_STUDENTS; i++) {
    var hasName = String(names[i][0] || '').trim() !== '';
    if (hasName) {
      updated.push([targetVal]);
      countAffected++;
    } else {
      updated.push([false]);
    }
  }

  if (countAffected > 0) {
    sheet.getRange(ROW_STUDENT_START, col, MAX_STUDENTS, 1).setValues(updated);
  } else {
    // Jika belum ada murid, elak ubah data tidak perlu
    sheet.getRange(ROW_STUDENT_START, col, MAX_STUDENTS, 1).setValues(currentFlags);
  }

  // Nyahtanda semula kotak pemicu supaya sedia untuk klik seterusnya
  e.range.setValue(false);
}

/**
 * ============================================================================
 * FUNGSI UTAMA SEKALI KLIK: BINA BUKU KERJA KEHADIRAN KOKU360 (19 TAB)
 * ============================================================================
 */
function setupKehadiranWorkbook() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Sila jalankan skrip ini dari dalam fail Google Sheets.');

  // 1. Bina tab TAKWIM
  buildTakwimSheet_(ss);

  // 2. Bina kesemua 16 tab Unit Kokurikulum
  KOKU_UNITS.forEach(function (unit) {
    buildUnitSheet_(ss, unit);
  });

  // 3. Bina tab DASHBOARD & RINGKASAN_SESI (rujukan formula langsung + GID setiap tab)
  buildRingkasanAndDashboard_();

  // 4. Padam tab lalai "Sheet1" jika masih kosong
  var defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && defaultSheet.getLastRow() === 0 && ss.getSheets().length > 1) {
    ss.deleteSheet(defaultSheet);
  }

  // Susun kedudukan tab: DASHBOARD, TAKWIM, 16 unit, RINGKASAN_SESI
  reorderTabs_(ss);

  // Fokus ke tab DASHBOARD
  ss.setActiveSheet(ss.getSheetByName('DASHBOARD'));
  SpreadsheetApp.flush();

  try {
    ss.toast(
      'Siap! 16 tab unit, TAKWIM, DASHBOARD & RINGKASAN_SESI telah dibina. Seterusnya jalankan "Segerak Murid dari Sheets Induk".',
      'Koku360 Kehadiran',
      8
    );
  } catch (err) {}
}

/**
 * ============================================================================
 * SEGERAK SENARAI MURID DARI GOOGLE SHEETS INDUK (SELAMAT IKUT ID_MURID!)
 * ============================================================================
 * Murid sedia ada dikemas kini Nama & Kelas di baris asalnya (rekod checkbox
 * P1-P15 TIDAK terjejas). Murid baharu ditambah pada baris kosong seterusnya.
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

    // Baca ID, Nama, Kelas sedia ada (kolum B..D, baris 7..136)
    var existingRange = sheet.getRange(ROW_STUDENT_START, 2, MAX_STUDENTS, 3);
    var existing = existingRange.getValues();
    var idRowMap = {};
    var nameRowMap = {};
    var lastOccupiedIdx = -1;

    for (var r = 0; r < MAX_STUDENTS; r++) {
      var exId = String(existing[r][0] || '').trim();
      var exName = String(existing[r][1] || '').trim().toUpperCase();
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
        existing[foundIdx][0] = stu.id || existing[foundIdx][0];
        existing[foundIdx][1] = stu.nama;
        existing[foundIdx][2] = stu.kelas;
        totalUpdated++;
      } else {
        // Cari slot kosong pertama selepas lastOccupiedIdx (atau slot kosong pertama)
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
          existing[targetSlot][0] = stu.id;
          existing[targetSlot][1] = stu.nama;
          existing[targetSlot][2] = stu.kelas;
          lastOccupiedIdx = Math.max(lastOccupiedIdx, targetSlot);
          totalAdded++;
        }
      }
    });

    existingRange.setValues(existing);
  });

  SpreadsheetApp.flush();
  try {
    ss.toast(
      'Segerak murid selesai! Ditambah: ' + totalAdded + ' slot · Dikemaskini: ' + totalUpdated + ' slot merentas 16 unit.',
      'Koku360 Kehadiran',
      8
    );
  } catch (err) {}
  return { added: totalAdded, updated: totalUpdated, masterCount: activeStudents.length };
}

/**
 * Kunci julat header & formula (Warning Only agar admin tetap mudah edit tetapi guru diberi amaran)
 */
function applySheetProtections() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var protectedSheets = ['DASHBOARD', 'RINGKASAN_SESI'];
  protectedSheets.forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh) return;
    sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(function (p) { p.remove(); });
    var prot = sh.protect().setDescription('Dijana automatik oleh Koku360 — jangan ubah formula.');
    prot.setWarningOnly(true);
  });

  KOKU_UNITS.forEach(function (unit) {
    var sh = ss.getSheetByName(unit.tab);
    if (!sh) return;
    sh.getProtections(SpreadsheetApp.ProtectionType.RANGE).forEach(function (p) { p.remove(); });
    var ranges = [
      'A1:U2',
      'A3:D4',
      'A5:U6',
      'A' + ROW_STUDENT_START + ':D' + ROW_STUDENT_END,
      'T' + ROW_STUDENT_START + ':U' + ROW_STUDENT_END,
      'A' + ROW_STUDENT_SUM + ':U' + ROW_STUDENT_PCT,
      'A' + ROW_TEACHER_HDR + ':U' + ROW_TEACHER_HDR,
      'T' + ROW_TEACHER_START + ':U' + ROW_TEACHER_END,
      'A' + ROW_TEACHER_SUM + ':U' + ROW_TEACHER_SUM
    ];
    ranges.forEach(function (a1) {
      var p = sh.getRange(a1).protect().setDescription('Header / Formula Koku360');
      p.setWarningOnly(true);
    });
  });

  try {
    ss.toast('Perlindungan amaran berjaya dipasang pada header, nama murid & formula semua tab.', 'Koku360 Kehadiran', 6);
  } catch (err) {}
}

/* ============================================================================
 * PEMBINA TAB TAKWIM (TARIKH PERJUMPAAN 3 KATEGORI)
 * ============================================================================ */

function buildTakwimSheet_(ss) {
  var sheet = ss.getSheetByName('TAKWIM') || ss.insertSheet('TAKWIM');
  var hasExistingDates = sheet.getLastRow() >= 4 && String(sheet.getRange('B4').getValue() || '').trim() !== '';

  sheet.setTabColor('#141c2b');
  ensureDimensions_(sheet, 22, 11);

  if (!hasExistingDates) {
    sheet.clear();
  }

  // Banner Tajuk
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

  // Header 3 Kategori (UB: A-C, KP: E-G, SP: I-K)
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

  // Gaya & Format tarikh dd/mm/yyyy
  blocks.forEach(function (b) {
    var body = sheet.getRange(4, b.startCol, 15, 3);
    body.setFontFamily('Inter').setFontSize(9.5).setVerticalAlignment('middle')
      .setBorder(true, true, true, true, true, true, '#cbd5e1', SpreadsheetApp.BorderStyle.SOLID);
    sheet.getRange(4, b.startCol, 15, 1).setHorizontalAlignment('center').setFontWeight('bold').setBackground('#f8fafc');
    sheet.getRange(4, b.startCol + 1, 15, 1).setHorizontalAlignment('center').setNumberFormat('dd/mm/yyyy');
    sheet.getRange(4, b.startCol + 2, 15, 1).setHorizontalAlignment('left').setWrap(true);
    // Highlight sasaran 12 perjumpaan vs tambahan 13-15
    sheet.getRange(16, b.startCol, 3, 3).setBackground('#f8fafc').setFontColor('#64748b');
  });

  // Lebar kolum kemas
  [44, 130, 230, 18, 44, 130, 230, 18, 44, 130, 230].forEach(function (w, i) {
    sheet.setColumnWidth(i + 1, w);
  });
  for (var r = 4; r <= 18; r++) sheet.setRowHeight(r, 24);
  sheet.setFrozenRows(3);
}

/* ============================================================================
 * PEMBINA SETIAP TAB UNIT (16 UNIT SERAGAM + CHECKBOX PEMICU)
 * ============================================================================ */

function buildUnitSheet_(ss, unit) {
  var sheet = ss.getSheetByName(unit.tab) || ss.insertSheet(unit.tab);
  sheet.setTabColor(unit.color);
  ensureDimensions_(sheet, ROW_META_MASA + 3, 21);

  // Simpan nama murid & guru sedia ada jika jalankan format semula (elak hilang data!)
  var existingStudents = sheet.getRange(ROW_STUDENT_START, 2, MAX_STUDENTS, 18).getValues();
  var hasExistingData = existingStudents.some(function (row) {
    return String(row[1] || '').trim() !== '';
  });
  var existingTeachers = sheet.getRange(ROW_TEACHER_START, 3, MAX_TEACHERS, 17).getValues();
  var existingMeta = sheet.getRange(ROW_META_TEMPAT, COL_P_START, 2, 15).getValues();

  // Nyahbeku dahulu & bersihkan format/merge lama tanpa hilangkan data sebenar
  sheet.setFrozenRows(0);
  sheet.setFrozenColumns(0);
  sheet.getRange(1, 1, ROW_META_MASA + 2, 21).breakApart().clearFormat().clearDataValidations();
  sheet.clearConditionalFormatRules();

  // --- ROW 1: BANNER TAJUK SKSJ (dipisahkan tepat pada sempadan beku D|E) ---
  sheet.getRange('A1:D1').merge()
    .setValue(unit.nama.toUpperCase())
    .setBackground('#141c2b').setFontColor('#ffffff').setFontWeight('bold').setFontSize(12)
    .setVerticalAlignment('middle').setHorizontalAlignment('left');
  sheet.getRange('E1:S1').merge()
    .setValue('REKOD KEHADIRAN KOKURIKULUM · SK SUBANG JAYA · SESI ' + SESI_AKTIF)
    .setBackground('#141c2b').setFontColor('#e2e8f0').setFontWeight('bold').setFontSize(10.5)
    .setVerticalAlignment('middle').setHorizontalAlignment('left');
  sheet.getRange('T1:U1').merge()
    .setValue(unit.kategori.toUpperCase())
    .setBackground(unit.color).setFontColor('#ffffff').setFontWeight('bold').setFontSize(9)
    .setVerticalAlignment('middle').setHorizontalAlignment('center');
  sheet.setRowHeight(1, 36);

  // --- ROW 2: BAR KPI RINGKAS UNIT (FORMULA LIVE — patuh sempadan beku D|E) ---
  sheet.getRange('A2:U2').setBackground('#f8fafc').setVerticalAlignment('middle').setFontSize(9.5);
  sheet.getRange('A2:B2').merge().setValue('JUMLAH AHLI:').setFontWeight('bold').setFontColor('#475569').setHorizontalAlignment('right');
  sheet.getRange('C2').setFormula('=COUNTA(C7:C136) & " orang"').setFontWeight('bold').setFontColor('#0f172a').setHorizontalAlignment('left');
  sheet.getRange('D2').setFormula('=COUNTIF(E137:S137,">0") & "/' + MIN_PERJUMPAAN + ' sesi"').setFontWeight('bold').setFontColor(unit.color).setHorizontalAlignment('center');
  sheet.getRange('E2:G2').merge().setValue('SESI DILAKSANA:').setFontWeight('bold').setFontColor('#475569').setHorizontalAlignment('right');
  sheet.getRange('H2:I2').merge().setFormula('=COUNTIF(E137:S137,">0") & " / ' + MIN_PERJUMPAAN + '"').setFontWeight('bold').setFontColor(unit.color).setHorizontalAlignment('left');
  sheet.getRange('J2:L2').merge().setValue('PURATA KEHADIRAN:').setFontWeight('bold').setFontColor('#475569').setHorizontalAlignment('right');
  sheet.getRange('M2:N2').merge().setFormula('=IFERROR(AVERAGEIF(E138:S138,">0"),0)').setNumberFormat('0.0%').setFontWeight('bold').setFontColor('#047857').setHorizontalAlignment('left');
  sheet.getRange('O2:R2').merge().setValue('GURU PENASIHAT:').setFontWeight('bold').setFontColor('#475569').setHorizontalAlignment('right');
  sheet.getRange('S2:U2').merge().setFormula('=COUNTA(C141:C152) & " orang"').setFontWeight('bold').setFontColor('#0f172a').setHorizontalAlignment('left');
  sheet.setRowHeight(2, 26);

  // --- ROW 3 & 4: CHECKBOX PEMICU 1-KLIK (HADIR SEMUA & TH SEMUA) ---
  sheet.getRange('A3:D3').merge()
    .setValue('HADIR SEMUA (Tanda kotak di bawah P1–P15 →)')
    .setBackground('#ecfdf5').setFontColor('#065f46').setFontWeight('bold').setFontSize(9)
    .setHorizontalAlignment('right').setVerticalAlignment('middle');
  sheet.getRange('E3:S3').insertCheckboxes().setValue(false).setBackground('#ecfdf5').setHorizontalAlignment('center');
  sheet.getRange('T3:U3').merge().setValue('Mesra Telefon').setBackground('#ecfdf5').setFontColor('#047857').setFontSize(8.5).setFontStyle('italic').setHorizontalAlignment('center').setVerticalAlignment('middle');
  sheet.setRowHeight(3, 24);

  sheet.getRange('A4:D4').merge()
    .setValue('KOSONGKAN / TH SEMUA (Tanda kotak →)')
    .setBackground('#fef2f2').setFontColor('#991b1b').setFontWeight('bold').setFontSize(9)
    .setHorizontalAlignment('right').setVerticalAlignment('middle');
  sheet.getRange('E4:S4').insertCheckboxes().setValue(false).setBackground('#fef2f2').setHorizontalAlignment('center');
  sheet.getRange('T4:U4').merge().setValue('1-Klik Pemicu').setBackground('#fef2f2').setFontColor('#b91c1c').setFontSize(8.5).setFontStyle('italic').setHorizontalAlignment('center').setVerticalAlignment('middle');
  sheet.setRowHeight(4, 24);

  // --- ROW 5 & 6: HEADER JADUAL UTAMA ---
  sheet.getRange('A5:A6').merge().setValue('BIL');
  sheet.getRange('B5:B6').merge().setValue('ID MURID');
  sheet.getRange('C5:C6').merge().setValue('NAMA MURID');
  sheet.getRange('D5:D6').merge().setValue('KELAS');
  sheet.getRange('T5:T6').merge().setValue('HADIR');
  sheet.getRange('U5:U6').merge().setValue('% PAJSK');

  var pLabels = [];
  var pDateFormulas = [];
  for (var p = 1; p <= 15; p++) {
    pLabels.push('P' + p);
    pDateFormulas.push("='TAKWIM'!" + unit.takwimDateCol + (p + 3));
  }
  sheet.getRange(ROW_HDR_TOP, COL_P_START, 1, 15).setValues([pLabels]);
  sheet.getRange(ROW_HDR_DATE, COL_P_START, 1, 15).setFormulas([pDateFormulas]).setNumberFormat('dd/mm/yy');

  sheet.getRange('A5:U6')
    .setBackground(unit.color).setFontColor('#ffffff').setFontWeight('bold').setFontSize(9)
    .setHorizontalAlignment('center').setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, '#ffffff', SpreadsheetApp.BorderStyle.SOLID);
  sheet.getRange('E6:S6').setBackground('#1e293b').setFontColor('#f8fafc').setFontSize(8).setFontWeight('normal');
  sheet.setRowHeight(5, 22);
  sheet.setRowHeight(6, 22);

  // --- ROW 7..136: 130 BARIS MURID ---
  var bilFormulas = [];
  var sumFormulas = [];
  var pctFormulas = [];
  var defaultChecks = [];
  for (var i = 0; i < MAX_STUDENTS; i++) {
    var rNum = ROW_STUDENT_START + i;
    bilFormulas.push(['=IF(C' + rNum + '="","",ROW()-6)']);
    sumFormulas.push(['=IF(C' + rNum + '="","",COUNTIF(E' + rNum + ':S' + rNum + ',TRUE))']);
    pctFormulas.push(['=IF(C' + rNum + '="","",MIN(1,T' + rNum + '/' + MIN_PERJUMPAAN + '))']);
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
    checkRange.setValues(defaultChecks);
  }

  sheet.getRange(ROW_STUDENT_START, 20, MAX_STUDENTS, 1).setFormulas(sumFormulas).setHorizontalAlignment('center').setFontWeight('bold').setFontColor('#0f172a');
  sheet.getRange(ROW_STUDENT_START, 21, MAX_STUDENTS, 1).setFormulas(pctFormulas).setHorizontalAlignment('center').setNumberFormat('0.0%').setFontWeight('bold');

  // Gaya badan jadual murid + belang lembut
  var studentBody = sheet.getRange(ROW_STUDENT_START, 1, MAX_STUDENTS, 21);
  studentBody.setFontFamily('Inter').setFontSize(9.5).setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, '#e2e8f0', SpreadsheetApp.BorderStyle.SOLID);

  var zebraBgs = [];
  for (var z = 0; z < MAX_STUDENTS; z++) {
    var rowBg = (z % 2 === 1) ? '#f8fafc' : '#ffffff';
    var arr = [];
    for (var c = 0; c < 21; c++) arr.push(rowBg);
    zebraBgs.push(arr);
  }
  studentBody.setBackgrounds(zebraBgs);

  // --- ROW 137 & 138: RUMUSAN HADIR MURID PER SESI ---
  sheet.getRange('A137:D137').merge().setValue('JUMLAH MURID HADIR').setHorizontalAlignment('right').setFontWeight('bold');
  sheet.getRange('A138:D138').merge().setValue('PERATUS KEHADIRAN SESI (%)').setHorizontalAlignment('right').setFontWeight('bold');

  var colSumF = [];
  var colPctF = [];
  for (var p2 = 0; p2 < 15; p2++) {
    var colLetter = colToLetter_(COL_P_START + p2);
    colSumF.push('=COUNTIF(' + colLetter + ROW_STUDENT_START + ':' + colLetter + ROW_STUDENT_END + ',TRUE)');
    colPctF.push('=IF(' + colLetter + ROW_STUDENT_SUM + '=0,"",IFERROR(' + colLetter + ROW_STUDENT_SUM + '/COUNTA($C$' + ROW_STUDENT_START + ':$C$' + ROW_STUDENT_END + '),0))');
  }
  sheet.getRange(ROW_STUDENT_SUM, COL_P_START, 1, 15).setFormulas([colSumF]).setHorizontalAlignment('center');
  sheet.getRange(ROW_STUDENT_PCT, COL_P_START, 1, 15).setFormulas([colPctF]).setHorizontalAlignment('center').setNumberFormat('0.0%');
  sheet.getRange('T137:U137').merge().setFormula('=SUM(E137:S137)').setHorizontalAlignment('center');
  sheet.getRange('T138:U138').merge().setFormula('=IFERROR(AVERAGEIF(E138:S138,">0"),0)').setHorizontalAlignment('center').setNumberFormat('0.0%');

  sheet.getRange('A137:U137').setBackground('#e2e8f0').setFontColor('#0f172a').setFontWeight('bold').setFontSize(9.5)
    .setBorder(true, true, true, true, true, true, '#94a3b8', SpreadsheetApp.BorderStyle.SOLID);
  sheet.getRange('A138:U138').setBackground(unit.soft).setFontColor(unit.color).setFontWeight('bold').setFontSize(9)
    .setBorder(true, true, true, true, true, true, '#cbd5e1', SpreadsheetApp.BorderStyle.SOLID);
  sheet.setRowHeight(ROW_STUDENT_SUM, 26);
  sheet.setRowHeight(ROW_STUDENT_PCT, 24);
  sheet.setRowHeight(139, 12);

  // --- ROW 140..153: BAHAGIAN KEHADIRAN GURU PENASIHAT ---
  sheet.getRange('A140').setValue('BIL');
  sheet.getRange('B140').setValue('KOD');
  sheet.getRange('C140').setValue('KEHADIRAN GURU PENASIHAT');
  sheet.getRange('D140').setValue('PERANAN');
  sheet.getRange('T140:U140').merge().setValue('JUMLAH');
  var tDateF = [];
  for (var p3 = 0; p3 < 15; p3++) {
    tDateF.push('=' + colToLetter_(COL_P_START + p3) + ROW_HDR_DATE);
  }
  sheet.getRange(ROW_TEACHER_HDR, COL_P_START, 1, 15).setFormulas([tDateF]).setNumberFormat('dd/mm/yy');
  sheet.getRange('A140:U140').setBackground('#141c2b').setFontColor('#ffffff').setFontWeight('bold').setFontSize(9)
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
    sheet.getRange(ROW_TEACHER_START, 3, MAX_TEACHERS, 17).setValues(existingTeachers);
  } else {
    tCheckRange.setValues(tChecks);
  }

  for (var ts = 0; ts < MAX_TEACHERS; ts++) {
    sheet.getRange(ROW_TEACHER_START + ts, 20, 1, 2).merge().setFormula(tSums[ts][0]).setHorizontalAlignment('center').setFontWeight('bold');
  }

  sheet.getRange(ROW_TEACHER_START, 1, MAX_TEACHERS, 21)
    .setFontFamily('Inter').setFontSize(9.5).setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, '#e2e8f0', SpreadsheetApp.BorderStyle.SOLID);

  sheet.getRange('A153:D153').merge().setValue('JUMLAH GURU HADIR').setHorizontalAlignment('right').setFontWeight('bold');
  var tColSums = [];
  for (var p4 = 0; p4 < 15; p4++) {
    var cl = colToLetter_(COL_P_START + p4);
    tColSums.push('=COUNTIF(' + cl + ROW_TEACHER_START + ':' + cl + ROW_TEACHER_END + ',TRUE)');
  }
  sheet.getRange(ROW_TEACHER_SUM, COL_P_START, 1, 15).setFormulas([tColSums]).setHorizontalAlignment('center');
  sheet.getRange('T153:U153').merge().setFormula('=COUNTA(C141:C152) & " berdaftar"').setHorizontalAlignment('center');
  sheet.getRange('A153:U153').setBackground('#e2e8f0').setFontColor('#0f172a').setFontWeight('bold').setFontSize(9)
    .setBorder(true, true, true, true, true, true, '#94a3b8', SpreadsheetApp.BorderStyle.SOLID);
  sheet.setRowHeight(ROW_TEACHER_SUM, 25);

  // --- ROW 155..156: METADATA OPSYENAL SESI (TEMPAT & MASA untuk Auto-Tarik RPH) ---
  sheet.setRowHeight(154, 10);
  sheet.getRange('A155:D155').merge().setValue('TEMPAT PERJUMPAAN (Opsyenal — Auto-tarik RPH)').setHorizontalAlignment('right').setFontWeight('bold').setFontSize(8.5).setBackground('#f8fafc').setFontColor('#475569');
  sheet.getRange('A156:D156').merge().setValue('MASA PERJUMPAAN (Opsyenal)').setHorizontalAlignment('right').setFontWeight('bold').setFontSize(8.5).setBackground('#f8fafc').setFontColor('#475569');
  sheet.getRange(ROW_META_TEMPAT, COL_P_START, 2, 15).setValues(existingMeta)
    .setFontSize(8.5).setHorizontalAlignment('center').setWrap(true)
    .setBorder(true, true, true, true, true, true, '#cbd5e1', SpreadsheetApp.BorderStyle.SOLID);
  sheet.setRowHeight(ROW_META_TEMPAT, 26);
  sheet.setRowHeight(ROW_META_MASA, 24);

  // --- CONDITIONAL FORMATTING (HIJAU BILA HADIR, WARNA PERATUS PAJSK) ---
  var rules = [
    SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied('=E7=TRUE')
      .setBackground('#dcfce7').setFontColor('#166534')
      .setRanges([checkRange])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied('=E141=TRUE')
      .setBackground('#dbeafe').setFontColor('#1e40af')
      .setRanges([tCheckRange])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenNumberGreaterThanOrEqualTo(0.8)
      .setBackground('#dcfce7').setFontColor('#166534')
      .setRanges([sheet.getRange(ROW_STUDENT_START, 21, MAX_STUDENTS, 1)])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenNumberBetween(0.001, 0.499)
      .setBackground('#fee2e2').setFontColor('#991b1b')
      .setRanges([sheet.getRange(ROW_STUDENT_START, 21, MAX_STUDENTS, 1)])
      .build()
  ];
  sheet.setConditionalFormatRules(rules);

  // Lebar kolum & pembekuan (Freeze 6 baris atas + 4 kolum kiri supaya nama sentiasa nampak di telefon!)
  sheet.setColumnWidth(1, 38);  // BIL
  sheet.setColumnWidth(2, 76);  // ID MURID
  sheet.setColumnWidth(3, 270); // NAMA MURID
  sheet.setColumnWidth(4, 88);  // KELAS
  for (var pc = COL_P_START; pc <= COL_P_END; pc++) sheet.setColumnWidth(pc, 62);
  sheet.setColumnWidth(20, 56); // HADIR
  sheet.setColumnWidth(21, 66); // % PAJSK

  sheet.setFrozenRows(ROW_HDR_DATE);
  sheet.setFrozenColumns(4);
}

/* ============================================================================
 * PEMBINA TAB DASHBOARD & TAB RINGKASAN_SESI (API PANTAS UNTUK WEB KOKU360)
 * ============================================================================ */

function buildRingkasanAndDashboard_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var baseUrl = ss.getUrl();

  // --- 1. TAB RINGKASAN_SESI (16 unit x 15 perjumpaan = 240 baris formula live) ---
  var ringSheet = ss.getSheetByName('RINGKASAN_SESI') || ss.insertSheet('RINGKASAN_SESI');
  ringSheet.setTabColor('#64748b');
  ringSheet.clear();

  var rHeaders = [
    'Sesi_ID', 'Unit', 'Tab', 'Gid', 'Kategori', 'Perjumpaan', 'Tarikh',
    'Catatan_Takwim', 'Hadir_Murid', 'Jumlah_Murid', 'Peratus',
    'Hadir_Guru', 'Jumlah_Guru_Daftar', 'Tempat', 'Masa'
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
        '=COUNTA(' + tabRef + '!$C$' + ROW_TEACHER_START + ':$C$' + ROW_TEACHER_END + ')',
        '=' + tabRef + '!' + colL + ROW_META_TEMPAT,
        '=' + tabRef + '!' + colL + ROW_META_MASA
      ]);
    }
  });
  ringSheet.getRange(2, 1, rRows.length, rHeaders.length).setValues(rRows);
  ringSheet.getRange(2, 7, rRows.length, 1).setNumberFormat('yyyy-mm-dd');

  // --- 2. TAB DASHBOARD (RUMUSAN VISUAL 16 UNIT) ---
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
    .setValue('Rekod ini disegerakkan secara langsung dengan Portal Web Koku360 SKSJ. Klik pautan unit di bawah untuk terus mengisi kehadiran.')
    .setBackground('#fdf2f3').setFontColor('#8e161e').setFontSize(9.5).setVerticalAlignment('middle');
  dash.setRowHeight(2, 24);

  // Kad KPI Baris 4-5
  var kpis = [
    { cols: 'A4:B4', valCols: 'A5:B5', label: 'UNIT AKTIF', formula: '=COUNTA(C8:C23)', fmt: '0' },
    { cols: 'C4:D4', valCols: 'C5:D5', label: 'JUMLAH SESI DILAKSANA', formula: '=SUM(F8:F23)', fmt: '0' },
    { cols: 'E4:F4', valCols: 'E5:F5', label: 'UNIT CAPAI MIN ' + MIN_PERJUMPAAN + ' SESI', formula: '=COUNTIF(F8:F23,">=' + MIN_PERJUMPAAN + '") & " / 16"', fmt: '@' },
    { cols: 'G4:I4', valCols: 'G5:I5', label: 'PURATA KEHADIRAN KESELURUHAN', formula: '=IFERROR(AVERAGEIF(G8:G23,">0"),0)', fmt: '0.0%' }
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

  var dHeaders = ['BIL', 'KATEGORI', 'NAMA UNIT', 'BIL. AHLI', 'GURU PENASIHAT', 'SESI DILAKSANA', 'PURATA HADIR', 'STATUS (MIN ' + MIN_PERJUMPAAN + ')', 'BUKA TAB UNIT'];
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
      '=COUNTA(' + tabRef + '!C141:C152)',
      '=COUNTIF(' + tabRef + '!E137:S137,">0")',
      '=IFERROR(AVERAGEIF(' + tabRef + '!E138:S138,">0"),0)',
      '=IF(F' + r + '>=' + MIN_PERJUMPAAN + ',"LENGKAP",IF(F' + r + '>0,"AKTIF (" & F' + r + ' & "/' + MIN_PERJUMPAAN + ')","BELUM MULA"))',
      '=HYPERLINK("' + baseUrl + '#gid=' + gid + '","Buka ' + u.tab + ' ↗")'
    ]);
  });

  dash.getRange(8, 1, dRows.length, 9).setValues(dRows)
    .setFontFamily('Inter').setFontSize(9.5).setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, '#e2e8f0', SpreadsheetApp.BorderStyle.SOLID);
  dash.getRange('A8:A23').setHorizontalAlignment('center');
  dash.getRange('D8:H23').setHorizontalAlignment('center');
  dash.getRange('G8:G23').setNumberFormat('0.0%').setFontWeight('bold');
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
