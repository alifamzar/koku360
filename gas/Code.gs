/**
 * ============================================================================
 * KOKU360 · UNIT KOKURIKULUM SK SUBANG JAYA — GOOGLE APPS SCRIPT BACKEND
 * ============================================================================
 * Senibina: 1 Fail Google Spreadsheet Induk (10 Tab) + Drive Auto-Arkib
 * Kestabilan: LockService (anti race-condition), CacheService (bacaan pantas),
 *             Batch Read/Write (stabil untuk 20+ guru serentak).
 *
 * CARA PASANG (3 LANGKAH):
 * 1. Cipta 1 fail Google Sheets baharu (cth: "KOKU360_SKSJ_2027").
 * 2. Buka Extensions > Apps Script, tampal keseluruhan kod ini ke Code.gs.
 * 3. Pilih fungsi "setupDatabase" di bar atas & klik RUN (sekali sahaja).
 * 4. Klik Deploy > New deployment > Web app:
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 5. Salin Web App URL (/exec) dan masukkan ke dalam Tetapan Koku360
 *    (atau fail src/config/appConfig.js sebelum push ke GitHub Pages).
 * ============================================================================
 */

var CACHE_TTL = 180; // 3 minit cache untuk bacaan ringan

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
  ]
};

/**
 * FUNGSI SEKALI KLIK: Cipta kesemua 10 tab Google Sheets lengkap dengan header & tetapan SKSJ.
 */
function setupDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Sila jalankan skrip ini dari dalam fail Google Sheets (Extensions > Apps Script).');
  }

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
  return 'Berjaya! Kesemua 10 tab Koku360 SKSJ telah sedia digunakan.';
}

/**
 * GET Endpoint — Membaca keseluruhan data portal dengan sokongan CacheService.
 */
function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'bootstrap';

    if (action === 'ping') {
      return jsonResponse_({ ok: true, service: 'Koku360 SKSJ API', time: new Date().toISOString() });
    }

    if (action === 'bootstrap') {
      var noCache = e && e.parameter && e.parameter.fresh === '1';
      if (!noCache) {
        var cached = getChunkedCache_('koku360_bootstrap');
        if (cached) {
          return jsonResponse_({ ok: true, cached: true, data: cached });
        }
      }
      var data = loadBootstrapData_();
      setChunkedCache_('koku360_bootstrap', data, CACHE_TTL);
      return jsonResponse_({ ok: true, cached: false, data: data });
    }

    return jsonResponse_({ ok: false, error: 'Tindakan GET tidak dikenali: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}

/**
 * POST Endpoint — Semua operasi tulis/edit/padam dilindungi LockService (anti race-condition).
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  var hasLock = lock.tryLock(20000);
  if (!hasLock) {
    return jsonResponse_({
      ok: false,
      error: 'Pelayan sibuk seketika (ramai guru menyimpan serentak). Sila klik Simpan semula.'
    });
  }

  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var payload = JSON.parse(raw);
    var action = payload.action;
    var result = null;

    switch (action) {
      case 'saveAttendance':
        result = handleSaveAttendance_(payload.data);
        break;
      case 'deleteAttendance':
        result = handleDeleteAttendance_(payload.id);
        break;
      case 'saveRph':
        result = handleSaveRph_(payload.data);
        break;
      case 'deleteRph':
        result = handleSoftDelete_('RPH', 'RPH_ID', payload.id);
        break;
      case 'saveLaporanAktiviti':
        result = handleSaveLaporanAktiviti_(payload.data);
        break;
      case 'toggleSemakLaporan':
        result = handleToggleSemakLaporan_(payload.id, payload.statusPk);
        break;
      case 'deleteLaporanAktiviti':
        result = handleSoftDelete_('Laporan_Aktiviti', 'ID', payload.id);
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
        result = handleSoftDelete_('Murid', 'ID_Murid', payload.id);
        break;
      case 'importMuridBulk':
        result = handleImportMuridBulk_(payload.rows || []);
        break;
      case 'saveTetapan':
        result = handleSaveTetapan_(payload.data);
        break;
      default:
        return jsonResponse_({ ok: false, error: 'Tindakan POST tidak dikenali: ' + action });
    }

    SpreadsheetApp.flush();
    clearAllCaches_();
    return jsonResponse_({ ok: true, result: result, timestamp: new Date().toISOString() });
  } catch (err) {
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
    if (r.Kunci) tetapan[r.Kunci] = r.Nilai;
  });

  var murid = readObjects_(ss.getSheetByName('Murid')).filter(isActive_);
  var kehadiranSesi = readObjects_(ss.getSheetByName('Kehadiran_Sesi')).filter(isActive_);
  var kehadiranMurid = readObjects_(ss.getSheetByName('Kehadiran_Murid'));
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

function ensureTabsExist_(ss) {
  if (!ss.getSheetByName('Tetapan') || !ss.getSheetByName('RPH')) {
    setupDatabase();
  }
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

function handleSaveAttendance_(data) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sesiSheet = ss.getSheetByName('Kehadiran_Sesi');
  var muridSheet = ss.getSheetByName('Kehadiran_Murid');
  var minPerjumpaan = getMinPerjumpaan_(ss);

  var perjumpaan = Number(data.perjumpaan);
  if (perjumpaan < 1 || perjumpaan > 15) {
    throw new Error('Nombor perjumpaan mesti antara 1 hingga 15.');
  }

  var sesiId = data.sesiId || (slug_(data.unit) + '_P' + perjumpaan);
  var now = new Date().toISOString();
  var records = data.records || []; // [{ idMurid, nama, kelas, status: 'H'|'TH' }]

  var hadirCount = 0;
  records.forEach(function (r) {
    if (r.status === 'H' || r.status === 'W') hadirCount++;
  });
  var totalMurid = records.length;
  var peratus = totalMurid > 0 ? Math.round((hadirCount / totalMurid) * 1000) / 10 : 0;

  var sesiRow = {
    Sesi_ID: sesiId,
    Unit: data.unit,
    Kategori: data.kategori,
    Perjumpaan: perjumpaan,
    Tarikh: data.tarikh || '',
    Hari: data.hari || '',
    Masa: data.masa || '',
    Tempat: data.tempat || '',
    Guru_Hadir: data.guruHadir || '',
    Jumlah_Guru: data.jumlahGuru || '',
    Hadir_Murid: hadirCount,
    Jumlah_Murid: totalMurid,
    Peratus: peratus,
    Catatan: data.catatan || '',
    Kemaskini: now,
    Status: 'ACTIVE'
  };
  upsertRow_(sesiSheet, 'Kehadiran_Sesi', 'Sesi_ID', sesiRow);

  // Kemaskini matriks Kehadiran_Murid secara batch (sangat pantas!)
  var headers = SCHEMA.Kehadiran_Murid;
  var pColIndex = headers.indexOf('P' + perjumpaan);
  var allValues = muridSheet.getDataRange().getValues();
  var existingMap = {};
  for (var i = 1; i < allValues.length; i++) {
    existingMap[String(allValues[i][0])] = i; // index dalam allValues
  }

  var newRows = [];
  records.forEach(function (rec) {
    var keyId = String(rec.idMurid) + '__' + slug_(data.unit);
    var idx = existingMap[keyId];
    var rowArr;
    if (idx !== undefined) {
      rowArr = allValues[idx];
      rowArr[2] = rec.nama || rowArr[2];
      rowArr[3] = rec.kelas || rowArr[3];
      rowArr[pColIndex] = rec.status || '';
    } else {
      rowArr = new Array(headers.length).fill('');
      rowArr[0] = keyId;
      rowArr[1] = rec.idMurid;
      rowArr[2] = rec.nama;
      rowArr[3] = rec.kelas;
      rowArr[4] = data.kategori;
      rowArr[5] = data.unit;
      rowArr[pColIndex] = rec.status || '';
      newRows.push(rowArr);
    }
    // Kira semula Jumlah_Hadir, Jumlah_Sesi, Peratus bagi murid ini
    var jHadir = 0;
    var jSesi = 0;
    for (var p = 6; p <= 20; p++) {
      var val = String(rowArr[p] || '').trim().toUpperCase();
      if (val) {
        jSesi++;
        if (val === 'H' || val === 'W') jHadir++;
      }
    }
    rowArr[21] = jHadir;
    rowArr[22] = jSesi;
    rowArr[23] = calcKehadiranPeratus_(jHadir, minPerjumpaan);
  });

  if (allValues.length > 1) {
    muridSheet.getRange(2, 1, allValues.length - 1, headers.length).setValues(allValues.slice(1));
  }
  if (newRows.length > 0) {
    muridSheet.getRange(muridSheet.getLastRow() + 1, 1, newRows.length, headers.length).setValues(newRows);
  }

  return { sesiId: sesiId, hadir: hadirCount, jumlah: totalMurid, peratus: peratus };
}

function handleSaveRph_(data) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('RPH');
  var perjumpaan = Number(data.perjumpaan);
  if (perjumpaan < 1 || perjumpaan > 15) {
    throw new Error('Perjumpaan RPH mesti antara 1 hingga 15.');
  }

  var rphId = data.rphId || (slug_(data.unit) + '_P' + perjumpaan);
  var rowObj = {
    RPH_ID: rphId,
    Unit: data.unit,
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

function handleSaveLaporanAktiviti_(data) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Laporan_Aktiviti');
  var id = data.id || ('LAP_' + Date.now());
  var savedImages = [];

  // Muat naik 2-4 gambar termampat ke folder Drive Arkib PK Koku (jika gambar baharu dihantar sebagai base64)
  var rawImages = data.gambarList || [];
  var folder = null;
  if (rawImages.length > 0 || data.pdfBase64) {
    folder = getOrCreateArchiveFolder_(ss, 'Laporan_Aktiviti');
  }

  rawImages.forEach(function (imgItem, idx) {
    if (typeof imgItem === 'string' && imgItem.indexOf('data:image/') === 0) {
      var url = saveDataUrlToDrive_(folder, imgItem, id + '_img' + (idx + 1) + '.jpg');
      savedImages.push(url);
    } else if (imgItem) {
      savedImages.push(imgItem);
    }
  });

  var pdfUrl = data.pdfUrl || '';
  if (data.pdfBase64 && folder) {
    var cleanName = ('Laporan_' + (data.namaProgram || id)).replace(/[^\w\s-]/g, '').slice(0, 60) + '.pdf';
    pdfUrl = saveDataUrlToDrive_(folder, data.pdfBase64, cleanName);
  }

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
    Status_PK: data.statusPk || 'Menunggu Semakan',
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

  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][idIdx]) === String(id)) {
      sheet.getRange(i + 1, stIdx + 1).setValue(statusPk || 'Disemak PK Koku');
      sheet.getRange(i + 1, updIdx + 1).setValue(new Date().toISOString());
      return { id: id, statusPk: statusPk };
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
  return { idMurid: id };
}

function handleImportMuridBulk_(rows) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Murid');
  var toAppend = [];
  var base = Date.now().toString().slice(-5);

  rows.forEach(function (r, idx) {
    if (!r.nama) return;
    toAppend.push([
      r.idMurid || ('M' + base + '_' + (idx + 1)),
      String(r.nama).trim().toUpperCase(),
      String(r.kelas || '').trim(),
      String(r.tahun || '').trim(),
      String(r.jantina || '').trim().toUpperCase(),
      r.unitBeruniform || '',
      r.kelabPersatuan || '',
      r.sukanPermainan || '',
      'ACTIVE'
    ]);
  });

  if (toAppend.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, toAppend.length, SCHEMA.Murid.length).setValues(toAppend);
  }
  return { imported: toAppend.length };
}

function handleSaveTetapan_(kvMap) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Tetapan');
  Object.keys(kvMap || {}).forEach(function (key) {
    upsertRow_(sheet, 'Tetapan', 'Kunci', {
      Kunci: key,
      Nilai: typeof kvMap[key] === 'object' ? JSON.stringify(kvMap[key]) : String(kvMap[key]),
      Catatan: 'Dikemaskini melalui Koku360'
    });
  });
  return { updated: true };
}

/**
 * PADAM SESI KEHADIRAN + KOSONGKAN KOLUM P{n} DALAM MATRIKS KEHADIRAN_MURID
 */
function handleDeleteAttendance_(sesiId) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sesiSheet = ss.getSheetByName('Kehadiran_Sesi');
  var muridSheet = ss.getSheetByName('Kehadiran_Murid');
  var sesiHeaders = SCHEMA.Kehadiran_Sesi;
  var sesiRows = sesiSheet.getDataRange().getValues();
  var idIdx = sesiHeaders.indexOf('Sesi_ID');
  var unitIdx = sesiHeaders.indexOf('Unit');
  var pIdx = sesiHeaders.indexOf('Perjumpaan');
  var stIdx = sesiHeaders.indexOf('Status');
  var updIdx = sesiHeaders.indexOf('Kemaskini');

  var targetUnit = '';
  var targetP = 0;

  for (var i = 1; i < sesiRows.length; i++) {
    if (String(sesiRows[i][idIdx]) === String(sesiId)) {
      targetUnit = String(sesiRows[i][unitIdx] || '');
      targetP = Number(sesiRows[i][pIdx] || 0);
      sesiSheet.getRange(i + 1, stIdx + 1).setValue('DELETED');
      sesiSheet.getRange(i + 1, updIdx + 1).setValue(new Date().toISOString());
      break;
    }
  }

  if (targetUnit && targetP >= 1 && targetP <= 15 && muridSheet.getLastRow() > 1) {
    var minPerjumpaan = getMinPerjumpaan_(ss);
    var mHeaders = SCHEMA.Kehadiran_Murid;
    var colIdx = mHeaders.indexOf('P' + targetP);
    var mValues = muridSheet.getDataRange().getValues();
    var changed = false;
    for (var r = 1; r < mValues.length; r++) {
      if (String(mValues[r][5]) === targetUnit) {
        mValues[r][colIdx] = '';
        var jHadir = 0;
        var jSesi = 0;
        for (var p = 6; p <= 20; p++) {
          var v = String(mValues[r][p] || '').trim().toUpperCase();
          if (v) {
            jSesi++;
            if (v === 'H' || v === 'W') jHadir++;
          }
        }
        mValues[r][21] = jHadir;
        mValues[r][22] = jSesi;
        mValues[r][23] = calcKehadiranPeratus_(jHadir, minPerjumpaan);
        changed = true;
      }
    }
    if (changed) {
      muridSheet.getRange(2, 1, mValues.length - 1, mHeaders.length).setValues(mValues.slice(1));
    }
  }

  return { deleted: true, id: sesiId };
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
        obj[headers[j]] = Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
      } else {
        obj[headers[j]] = v;
      }
    }
    list.push(obj);
  }
  return list;
}

function upsertRow_(sheet, schemaKey, keyField, rowObj) {
  var headers = SCHEMA[schemaKey];
  var keyIdx = headers.indexOf(keyField);
  var newRow = headers.map(function (h) {
    return rowObj[h] !== undefined ? rowObj[h] : '';
  });

  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    var keys = sheet.getRange(2, keyIdx + 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < keys.length; i++) {
      if (String(keys[i][0]) === String(rowObj[keyField])) {
        sheet.getRange(i + 2, 1, 1, headers.length).setValues([newRow]);
        return;
      }
    }
  }
  sheet.getRange(lastRow + 1, 1, 1, headers.length).setValues([newRow]);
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

function saveDataUrlToDrive_(folder, dataUrl, fileName) {
  var parts = dataUrl.split(',');
  var meta = parts[0] || '';
  var mimeMatch = meta.match(/data:([^;]+);base64/);
  var mimeType = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  var bytes = Utilities.base64Decode(parts[1]);
  var blob = Utilities.newBlob(bytes, mimeType, fileName);
  var file = folder.createFile(blob);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {
    // Jika polisi domain MOE hadkan sharing awam, kekalkan capaian domain MOE sahaja
  }
  return file.getUrl();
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
    if (count > 8) return; // Elak lebihi had cache jika data terlalu besar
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

function clearAllCaches_() {
  try {
    var cache = CacheService.getScriptCache();
    var keys = ['koku360_bootstrap_meta'];
    for (var i = 0; i < 8; i++) keys.push('koku360_bootstrap_' + i);
    cache.removeAll(keys);
  } catch (e) {}
}
