import writeXlsxFile from 'write-excel-file/universal-single-thread';
import { SCHOOL_INFO, formatTarikhDMY, getUnitMeta } from '../data/sksjData';
import { prepareIframeDownloadPopup, triggerBlobDownload } from './downloadHelper';

function sanitizeSheetName(title, fallback = 'Data') {
  let clean = String(title || '')
    .replace(/[\\/?*[\]:]+/g, ' ')
    .replace(/^'+|'+$/g, '')
    .trim();
  if (clean.length > 31) {
    const t3Prefix = /^T3\s+/i.test(clean);
    const baseName = t3Prefix ? clean.replace(/^T3\s+/i, '').trim() : clean;
    const meta = getUnitMeta(title) || getUnitMeta(baseName);
    if (meta?.singkatan) {
      const candidate = t3Prefix ? `T3 ${meta.singkatan}` : meta.singkatan;
      clean = candidate.replace(/[\\/?*[\]:]+/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 31);
    } else {
      clean = clean.slice(0, 31).replace(/'+$/g, '').trim();
    }
  }
  if (!clean || clean.toLowerCase() === 'history') return fallback;
  return clean;
}

/**
 * Elakkan suntikan formula Excel (CSV/Spreadsheet Formula Injection) apabila teks
 * bermula dengan =, +, @, tab/CR atau formula negatif (-1+1), tanpa merosakkan tanda "-" biasa.
 */
function sanitizeExcelText(value) {
  const str = String(value ?? '');
  const trimmed = str.trim();
  if (trimmed === '-' || trimmed === '—' || trimmed === '–') return str;
  if (/^[=+@\t\r\n]/.test(str) || /^[=+\-@]/.test(trimmed)) {
    return `'${str}`;
  }
  return str;
}

function buildStyledSheetSpec(sheetName, rows) {
  const safeName = sanitizeSheetName(sheetName, 'Data');
  if (!rows || rows.length === 0) {
    return {
      sheet: safeName,
      data: [[{ value: 'Tiada rekod', type: String, fontWeight: 'bold' }]],
      columns: [{ width: 20 }],
    };
  }

  const keys = Object.keys(rows[0]);
  const headerRow = keys.map((k) => ({
    value: k,
    type: String,
    fontWeight: 'bold',
    backgroundColor: '#ECEEF2',
    textColor: '#0F172A',
  }));

  const dataRows = rows.map((row) =>
    keys.map((k) => {
      const val = row[k];
      if (typeof val === 'number' && Number.isFinite(val)) {
        return { value: val, type: Number };
      }
      return { value: sanitizeExcelText(val), type: String };
    })
  );

  const columns = keys.map((k) => {
    let maxLen = String(k).length;
    for (let i = 0; i < rows.length; i++) {
      const val = rows[i][k];
      if (val !== null && val !== undefined) {
        const len = String(val).length;
        if (len > maxLen) maxLen = len;
      }
    }
    return { width: Math.min(48, Math.max(8, maxLen + 3)) };
  });

  return {
    sheet: safeName,
    data: [headerRow, ...dataRows],
    columns,
  };
}

async function saveWorkbookSheets(sheets, filename, existingPopup = null) {
  const popup = existingPopup || prepareIframeDownloadPopup();
  try {
    const blob =
      sheets.length === 1
        ? await writeXlsxFile(sheets[0].data, {
            sheet: sheets[0].sheet,
            columns: sheets[0].columns,
          }).toBlob()
        : await writeXlsxFile(sheets).toBlob();

    return await triggerBlobDownload(blob, filename, {
      extension: '.xlsx',
      existingPopup: popup,
    });
  } catch (err) {
    if (!existingPopup) {
      try {
        popup?.close();
      } catch {}
    }
    throw err;
  }
}

export async function exportStudentsExcel(filename, students, existingPopup = null) {
  const rows = students.map((m, idx) => ({
    Bil: idx + 1,
    ID_Murid: m.ID_Murid || '',
    Nama: m.Nama || '',
    Kelas: m.Kelas || '',
    Tahun: m.Tahun || '',
    Jantina: m.Jantina || '',
    Unit_Beruniform: m.Unit_Beruniform || '',
    Kelab_Persatuan: m.Kelab_Persatuan || '',
    Sukan_Permainan: m.Sukan_Permainan || '',
  }));
  const sheet = buildStyledSheetSpec('Senarai_Murid', rows);
  return saveWorkbookSheets([sheet], filename, existingPopup);
}

export async function exportAttendanceExcel(
  filename,
  matrixRows,
  sheetTitle = 'Kehadiran',
  existingPopup = null
) {
  const rows = matrixRows.map((r, idx) => {
    const obj = {
      Bil: idx + 1,
      Nama: r.Nama || '',
      Kelas: r.Kelas || '',
      Unit: r.Unit || '',
    };
    let hadirFromCols = 0;
    let sesiFromCols = 0;
    let hasCols = false;
    for (let p = 1; p <= 15; p++) {
      const key = `P${p}`;
      if (Object.prototype.hasOwnProperty.call(r, key)) hasCols = true;
      const val = r[key] || '';
      obj[key] = val;
      const norm = String(val).trim().toUpperCase();
      if (norm) sesiFromCols++;
      if (norm === 'H' || norm === 'W') hadirFromCols++;
    }
    const hadir = hasCols ? hadirFromCols : Math.max(0, Number(r.Jumlah_Hadir ?? 0));
    const jumlahSesi = hasCols ? sesiFromCols : Math.max(0, Number(r.Jumlah_Sesi ?? 0));
    obj.Jumlah_Hadir = hadir;
    obj.Jumlah_Sesi = jumlahSesi;
    return obj;
  });
  const sheet = buildStyledSheetSpec(sheetTitle || 'Kehadiran', rows);
  return saveWorkbookSheets([sheet], filename, existingPopup);
}

export async function exportAttendanceFullYearExcel(
  filename,
  unitsList,
  allMatrixRows,
  allSessions,
  minPerjumpaan = SCHOOL_INFO.minPerjumpaan,
  existingPopup = null
) {
  const minP = Math.max(1, Number(minPerjumpaan) || SCHOOL_INFO.minPerjumpaan || 12);

  // Helaian 1: Rumusan Kelengkapan Semua Unit (Jumlah Kehadiran Sahaja — Tiada %)
  const summaryRows = unitsList.map((u, idx) => {
    const unitSessions = allSessions.filter((s) => s.Unit === u.nama);
    const unitMatrix = allMatrixRows.filter((r) => r.Unit === u.nama);
    const totalHadir = unitSessions.reduce((acc, s) => acc + Number(s.Hadir_Murid || 0), 0);
    return {
      Bil: idx + 1,
      Kategori: u.kategori,
      Unit: u.nama,
      Bil_Ahli: unitMatrix.length,
      Sesi_Dilaksana: unitSessions.length,
      Jumlah_Hadir_Murid: totalHadir,
      [`Status_Min_${minP}`]:
        unitSessions.length >= minP ? 'LENGKAP' : `KURANG (${unitSessions.length}/${minP})`,
    };
  });

  // Helaian 2: Semua Rekod Matriks Murid (Jumlah Sahaja — Tiada %)
  const detailRows = allMatrixRows.map((r, idx) => {
    const obj = {
      Bil: idx + 1,
      Kategori: r.Kategori || '',
      Unit: r.Unit || '',
      Nama: r.Nama || '',
      Kelas: r.Kelas || '',
    };
    let hadirFromCols = 0;
    let sesiFromCols = 0;
    let hasCols = false;
    for (let p = 1; p <= 15; p++) {
      const key = `P${p}`;
      if (Object.prototype.hasOwnProperty.call(r, key)) hasCols = true;
      const val = r[key] || '';
      obj[key] = val;
      const norm = String(val).trim().toUpperCase();
      if (norm) sesiFromCols++;
      if (norm === 'H' || norm === 'W') hadirFromCols++;
    }
    const hadir = hasCols ? hadirFromCols : Math.max(0, Number(r.Jumlah_Hadir ?? 0));
    const jumlahSesi = hasCols ? sesiFromCols : Math.max(0, Number(r.Jumlah_Sesi ?? 0));
    obj.Jumlah_Hadir = hadir;
    obj.Jumlah_Sesi = jumlahSesi;
    return obj;
  });

  const sheets = [
    buildStyledSheetSpec('Rumusan_Tahunan', summaryRows),
    buildStyledSheetSpec('Matriks_Semua_Unit', detailRows),
  ];
  return saveWorkbookSheets(sheets, filename, existingPopup);
}

export async function exportPenyertaanExcel(filename, records, existingPopup = null) {
  const flatRows = [];
  let bil = 1;
  records.forEach((rec) => {
    let murid = [];
    try {
      const parsed = JSON.parse(rec.Senarai_Murid_JSON || '[]');
      murid = Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch {}
    const tarikh = formatTarikhDMY(rec.Tarikh) || rec.Tarikh || '';
    if (murid.length === 0) {
      flatRows.push({
        Bil: bil++,
        Tarikh: tarikh,
        Program: rec.Nama_Program || '',
        Anjuran: rec.Anjuran || '',
        Peringkat: rec.Peringkat || '',
        Jenis: rec.Jenis || 'Individu',
        Unit: rec.Unit || '',
        Pencapaian: rec.Pencapaian || '',
        Nama_Murid: '-',
        Kelas: '-',
        Guru_Pengiring: rec.Guru_Pengiring || '',
        Catatan: rec.Catatan || '',
      });
    } else {
      murid.forEach((m) => {
        flatRows.push({
          Bil: bil++,
          Tarikh: tarikh,
          Program: rec.Nama_Program || '',
          Anjuran: rec.Anjuran || '',
          Peringkat: rec.Peringkat || '',
          Jenis: rec.Jenis || (murid.length > 1 ? 'Kumpulan' : 'Individu'),
          Unit: m.unit || rec.Unit || '',
          Pencapaian: rec.Pencapaian || '',
          Nama_Murid: m.nama || '',
          Kelas: m.kelas || '',
          Guru_Pengiring: rec.Guru_Pengiring || '',
          Catatan: rec.Catatan || '',
        });
      });
    }
  });
  const sheet = buildStyledSheetSpec('Penyertaan_Keseluruhan', flatRows);
  return saveWorkbookSheets([sheet], filename, existingPopup);
}
