import * as XLSX from 'xlsx';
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

function buildAutoSizedSheet(rows) {
  const ws = XLSX.utils.json_to_sheet(rows);
  if (rows.length > 0) {
    const keys = Object.keys(rows[0]);
    ws['!cols'] = keys.map((k) => {
      let maxLen = String(k).length;
      for (let i = 0; i < rows.length; i++) {
        const val = rows[i][k];
        if (val !== null && val !== undefined) {
          const len = String(val).length;
          if (len > maxLen) maxLen = len;
        }
      }
      return { wch: Math.min(48, Math.max(6, maxLen + 3)) };
    });
  }
  return ws;
}

function saveWorkbook(wb, filename, existingPopup = null) {
  const popup = existingPopup || prepareIframeDownloadPopup();
  try {
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([buf], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    return triggerBlobDownload(blob, filename, { extension: '.xlsx', existingPopup: popup });
  } catch (err) {
    if (!existingPopup) {
      try {
        popup?.close();
      } catch {}
    }
    throw err;
  }
}

export function exportStudentsExcel(filename, students) {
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
  const ws = buildAutoSizedSheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Senarai_Murid');
  return saveWorkbook(wb, filename);
}

export function exportAttendanceExcel(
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
  const ws = buildAutoSizedSheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName(sheetTitle, 'Kehadiran'));
  return saveWorkbook(wb, filename, existingPopup);
}

export function exportAttendanceFullYearExcel(
  filename,
  unitsList,
  allMatrixRows,
  allSessions,
  minPerjumpaan = SCHOOL_INFO.minPerjumpaan,
  existingPopup = null
) {
  const minP = Math.max(1, Number(minPerjumpaan) || SCHOOL_INFO.minPerjumpaan || 12);
  const wb = XLSX.utils.book_new();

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
      [`Status_Min_${minP}`]: unitSessions.length >= minP ? 'LENGKAP' : `KURANG (${unitSessions.length}/${minP})`,
    };
  });
  XLSX.utils.book_append_sheet(wb, buildAutoSizedSheet(summaryRows), 'Rumusan_Tahunan');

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
  XLSX.utils.book_append_sheet(wb, buildAutoSizedSheet(detailRows), 'Matriks_Semua_Unit');

  return saveWorkbook(wb, filename, existingPopup);
}

export function exportPenyertaanExcel(filename, records) {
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
  const ws = buildAutoSizedSheet(flatRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Penyertaan_Keseluruhan');
  return saveWorkbook(wb, filename);
}
