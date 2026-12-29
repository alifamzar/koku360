/**
 * Enjin Penjana PDF Rasmi (Gaya B1: Rasmi KPM Klasik) & E-Sijil ArtCraft (E1: Diraja Songket)
 * 100% sisi klien (client-side) — 0% beban pada pelayan Google Apps Script!
 */
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  SCHOOL_INFO,
  formatTarikhDMY,
  formatTarikhBM,
  getUnitMeta,
} from '../data/sksjData';
import { getGbSignatureDataUrl } from '../config/appConfig';
import { resolveDriveImages } from '../services/api';
import { prepareIframeDownloadPopup, sanitizeFilename, triggerBlobDownload } from './downloadHelper';

let cachedLogoAsset = null;
let cachedE1BgData = null;

async function loadAssetAsDataUrl(relativePath) {
  const res = await fetch(relativePath);
  if (!res.ok) throw new Error(`Gagal memuatkan aset: ${relativePath}`);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function getImageDimensions(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || img.width || 1, height: img.naturalHeight || img.height || 1 });
    img.onerror = () => resolve({ width: 4, height: 3 });
    img.src = dataUrl;
  });
}

/**
 * Muatkan logo sekolah dan mampatkan ke JPEG resolusi cetak (300+ DPI untuk saiz 17×20.5mm)
 * di atas latar putih supaya setiap fail PDF kekal ringan (~30-60 KB berbanding ~950 KB).
 */
async function getLogoAsset() {
  if (cachedLogoAsset !== null) return cachedLogoAsset;
  try {
    const rawDataUrl = await loadAssetAsDataUrl('./assets/logo_sksj.png');
    const optimized = await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const targetH = 340;
          const ratio = (img.naturalWidth || 1) / (img.naturalHeight || 1);
          const targetW = Math.max(1, Math.round(targetH * ratio));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);
          resolve({ dataUrl: canvas.toDataURL('image/jpeg', 0.92), format: 'JPEG' });
        } catch {
          resolve({ dataUrl: rawDataUrl, format: 'PNG' });
        }
      };
      img.onerror = () => resolve({ dataUrl: rawDataUrl, format: 'PNG' });
      img.src = rawDataUrl;
    });
    cachedLogoAsset = optimized;
  } catch {
    cachedLogoAsset = { dataUrl: '', format: 'PNG' };
  }
  return cachedLogoAsset;
}

async function getE1BgDataUrl() {
  if (!cachedE1BgData) {
    cachedE1BgData = await loadAssetAsDataUrl('./assets/esijil_e1_bg.jpg');
  }
  return cachedE1BgData;
}

async function savePdfDoc(doc, rawFilename, existingPopup = null) {
  const blob = doc.output('blob');
  await triggerBlobDownload(blob, rawFilename, { extension: '.pdf', existingPopup });
}

function drawFittedCenteredText(doc, text, cx, y, startFontSize, minFontSize, maxWidth) {
  const str = String(text || '');
  let fs = startFontSize;
  doc.setFontSize(fs);
  while (doc.getTextWidth(str) > maxWidth && fs > minFontSize) {
    fs -= 0.35;
    doc.setFontSize(fs);
  }
  doc.text(str, cx, y, { align: 'center' });
}

/**
 * Kepala Surat Rasmi KPM Klasik (Gaya B1 — Hitam-Putih Berjadual Penuh + Lencana Rasmi SKSJ)
 */
async function drawFormalHeader(doc, title, subtitle, tetapan = {}) {
  const pageW = doc.internal.pageSize.getWidth();
  const logo = await getLogoAsset();
  const namaSekolah = (tetapan.nama_sekolah || SCHOOL_INFO.nama).toUpperCase();
  const alamat = tetapan.alamat_sekolah || SCHOOL_INFO.alamat;

  if (logo?.dataUrl) {
    // Nisbah lencana SKSJ (~0.84 lebar:tinggi)
    doc.addImage(logo.dataUrl, logo.format, 14, 10, 17, 20.5);
  }

  // Ruang teks selamat di kanan lencana (lencana tamat di x=31mm, margin kanan 14mm)
  const textCenterX = pageW / 2 + 6;
  const maxHeaderTextW = pageW - 72;

  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  drawFittedCenteredText(doc, namaSekolah, textCenterX, 15, 11.5, 9.2, maxHeaderTextW);

  doc.setFont('helvetica', 'normal');
  drawFittedCenteredText(doc, alamat.toUpperCase(), textCenterX, 19.5, 8.2, 6.8, maxHeaderTextW);

  doc.setFont('helvetica', 'bold');
  drawFittedCenteredText(doc, String(title || '').toUpperCase(), textCenterX, 25.5, 11, 8.2, maxHeaderTextW);

  if (subtitle) {
    doc.setFont('helvetica', 'bold');
    drawFittedCenteredText(doc, String(subtitle).toUpperCase(), textCenterX, 30.2, 9.0, 6.8, maxHeaderTextW);
  }

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.7);
  doc.line(14, 33, pageW - 14, 33);
  doc.setLineWidth(0.25);
  doc.line(14, 34.2, pageW - 14, 34.2);

  return 38;
}

function addPageFooters(doc, footerLabel) {
  const count = doc.internal.getNumberOfPages();
  for (let i = 1; i <= count; i++) {
    doc.setPage(i);
    const w = doc.internal.pageSize.getWidth();
    const h = doc.internal.pageSize.getHeight();
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(90, 90, 90);
    doc.text(footerLabel || 'Portal Kokurikulum Koku360 · SK Subang Jaya', 14, h - 8);
    doc.text(`Muka surat ${i} / ${count}`, w - 14, h - 8, { align: 'right' });
  }
}

function formalTableDefaults() {
  return {
    theme: 'grid',
    rowPageBreak: 'avoid',
    styles: {
      font: 'helvetica',
      fontSize: 8.8,
      textColor: [0, 0, 0],
      lineColor: [30, 30, 30],
      lineWidth: 0.25,
      cellPadding: 2.6,
      valign: 'top',
    },
    headStyles: {
      fillColor: [236, 238, 242],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      lineColor: [20, 20, 20],
      lineWidth: 0.3,
    },
  };
}

function drawSignatureRow(doc, startY, leftTitle, leftName, leftRole, rightTitle, rightName, rightRole) {
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  let y = startY;
  if (y + 32 > pageH - 12) {
    doc.addPage();
    y = 22;
  }

  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(leftTitle, 14, y);
  doc.text(rightTitle, pageW / 2 + 8, y);

  const lineY = y + 16;
  doc.setDrawColor(40, 40, 40);
  doc.setLineWidth(0.35);
  doc.line(14, lineY, 92, lineY);
  doc.line(pageW / 2 + 8, lineY, pageW - 14, lineY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.text(String(leftName || '...............................................').toUpperCase(), 14, lineY + 4.8);
  doc.text(String(rightName || '...............................................').toUpperCase(), pageW / 2 + 8, lineY + 4.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  if (leftRole) doc.text(leftRole, 14, lineY + 9.2);
  if (rightRole) doc.text(rightRole, pageW / 2 + 8, lineY + 9.2);
}

/* ============================================================================
 * 1. RPH & LAPORAN AKTIVITI MINGGUAN (11 MEDAN TEPAT RASMI SKSJ — TANPA GAMBAR)
 * ============================================================================ */

async function renderRphOnCurrentPage(doc, rph, tetapan) {
  const startY = await drawFormalHeader(
    doc,
    'RANCANGAN PENGAJARAN HARIAN & LAPORAN AKTIVITI MINGGUAN',
    `${rph.Unit || ''} · SESI ${tetapan.sesi || SCHOOL_INFO.sesi}`,
    tetapan
  );

  const tarikhDisp = rph.Tarikh
    ? `${formatTarikhDMY(rph.Tarikh)}${rph.Hari ? ` (${rph.Hari})` : ''}`
    : '-';

  const bodyRows = [
    ['1. PERJUMPAAN', `Perjumpaan ${rph.Perjumpaan || '-'}`],
    ['2. TARIKH & HARI', tarikhDisp],
    ['3. MASA', rph.Masa || '-'],
    ['4. TEMPAT', rph.Tempat || '-'],
    ['5. KEHADIRAN AHLI', rph.Kehadiran_Ahli || '-'],
    ['6. KEHADIRAN GURU', rph.Kehadiran_Guru || '-'],
    ['7. TAJUK', rph.Tajuk || '-'],
    ['8. OBJEKTIF AKTIVITI KOKURIKULUM', rph.Objektif || '-'],
    ['9. AKTIVITI KOKURIKULUM YANG DIJALANKAN', rph.Aktiviti || '-'],
    ['10. PENERAPAN ELEMEN PIKEBM', rph.PIKEBM || 'DILAKSANAKAN'],
    ['11. REFLEKSI & LAPORAN AKTIVITI MINGGUAN', rph.Refleksi || '-'],
  ];

  autoTable(doc, {
    ...formalTableDefaults(),
    startY,
    margin: { left: 14, right: 14 },
    columnStyles: {
      0: { cellWidth: 68, fontStyle: 'bold', fillColor: [244, 246, 249] },
      1: { cellWidth: 'auto' },
    },
    body: bodyRows,
  });

  const finalY = (doc.lastAutoTable?.finalY || 200) + 12;
  drawSignatureRow(
    doc,
    finalY,
    'DISEDIAKAN OLEH:',
    rph.Disediakan_Oleh || 'GURU PENASIHAT UNIT',
    `Guru Penasihat ${rph.Unit || ''}, SK Subang Jaya`,
    'DISAHKAN OLEH:',
    rph.Disahkan_Oleh || tetapan.pk_koku || SCHOOL_INFO.pkKoku,
    'Penolong Kanan Kokurikulum, Sekolah Kebangsaan Subang Jaya'
  );
}

export async function exportRphSinglePdf(rph, tetapan = {}) {
  const popup = prepareIframeDownloadPopup();
  try {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    await renderRphOnCurrentPage(doc, rph, tetapan);
    addPageFooters(doc, `RPH & Laporan Mingguan · ${rph.Unit} (P${rph.Perjumpaan})`);
    const cleanUnit = sanitizeFilename(rph.Unit || 'Unit');
    await savePdfDoc(doc, `RPH_${cleanUnit}_P${rph.Perjumpaan}_${tetapan.sesi || '2027'}.pdf`, popup);
  } catch (err) {
    try { popup?.close(); } catch {}
    throw err;
  }
}

export async function exportRphCompilationPdf(unitName, rphList, tetapan = {}) {
  const popup = prepareIframeDownloadPopup();
  try {
    const sorted = [...rphList].sort((a, b) => Number(a.Perjumpaan) - Number(b.Perjumpaan));
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const pageW = doc.internal.pageSize.getWidth();
    const logo = await getLogoAsset();

    // Muka Depan Kompilasi Rasmi
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.9);
    doc.rect(12, 12, pageW - 24, 273);
    doc.setLineWidth(0.3);
    doc.rect(14.5, 14.5, pageW - 29, 268);

    if (logo?.dataUrl) {
      doc.addImage(logo.dataUrl, logo.format, pageW / 2 - 16, 26, 32, 38.5);
    }

    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text((tetapan.nama_sekolah || SCHOOL_INFO.nama).toUpperCase(), pageW / 2, 74, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text((tetapan.alamat_sekolah || SCHOOL_INFO.alamat).toUpperCase(), pageW / 2, 80, { align: 'center' });

    doc.setLineWidth(0.5);
    doc.line(35, 86, pageW - 35, 86);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('KOMPILASI RANCANGAN PENGAJARAN HARIAN', pageW / 2, 98, { align: 'center' });
    doc.text('& LAPORAN AKTIVITI MINGGUAN', pageW / 2, 106, { align: 'center' });

    doc.setFontSize(13);
    doc.text(`UNIT: ${String(unitName).toUpperCase()}`, pageW / 2, 118, { align: 'center' });
    doc.setFontSize(10.5);
    doc.text(
      `SESI PERSEKOLAHAN ${tetapan.sesi || SCHOOL_INFO.sesi}  ·  JUMLAH PERJUMPAAN: ${sorted.length}`,
      pageW / 2,
      126,
      { align: 'center' }
    );

    // Jadual Isi Kandungan
    autoTable(doc, {
      ...formalTableDefaults(),
      startY: 136,
      margin: { left: 20, right: 20, bottom: 20 },
      styles: { ...formalTableDefaults().styles, fontSize: 8.2, cellPadding: 1.9 },
      columnStyles: {
        0: { cellWidth: 26, halign: 'center' },
        1: { cellWidth: 28, halign: 'center' },
        2: { cellWidth: 'auto', halign: 'left' },
      },
      head: [['Perjumpaan', 'Tarikh', 'Tajuk Aktiviti']],
      body: sorted.map((r) => [`P${r.Perjumpaan}`, formatTarikhDMY(r.Tarikh) || '-', r.Tajuk || '-']),
    });

    // Setiap RPH pada muka surat berasingan
    for (const rph of sorted) {
      doc.addPage();
      await renderRphOnCurrentPage(doc, rph, tetapan);
    }

    addPageFooters(doc, `Kompilasi RPH Sesi ${tetapan.sesi || '2027'} · ${unitName}`);
    const cleanUnit = sanitizeFilename(unitName);
    await savePdfDoc(doc, `Kompilasi_RPH_${cleanUnit}_Sesi_${tetapan.sesi || '2027'}.pdf`, popup);
  } catch (err) {
    try { popup?.close(); } catch {}
    throw err;
  }
}

/* ============================================================================
 * 2. REKOD KEHADIRAN (EKSPORT UNIT & EKSPORT PENUH HUJUNG TAHUN)
 * ============================================================================ */

async function renderAttendanceUnitPages(doc, unitName, sessions, matrixRows, tetapan, isFirstUnit = true) {
  if (!isFirstUnit) doc.addPage('a4', 'landscape');
  const sortedSessions = [...sessions].sort((a, b) => Number(a.Perjumpaan) - Number(b.Perjumpaan));
  const minP = Math.max(1, Number(tetapan?.min_perjumpaan || SCHOOL_INFO.minPerjumpaan || 12));
  const maxPFromMatrix = matrixRows.reduce((highest, r) => {
    let cur = highest;
    for (let p = minP + 1; p <= 15; p++) {
      if (String(r[`P${p}`] || '').trim()) cur = Math.max(cur, p);
    }
    return cur;
  }, minP);
  const maxP = Math.min(15, Math.max(minP, maxPFromMatrix, ...sortedSessions.map((s) => Number(s.Perjumpaan || 0))));
  const cols = Array.from({ length: maxP }, (_, i) => `P${i + 1}`);

  const startY = await drawFormalHeader(
    doc,
    'REKOD KEHADIRAN KOKURIKULUM MURID & GURU',
    `UNIT: ${unitName} · SESI ${tetapan.sesi || SCHOOL_INFO.sesi} · PERJUMPAAN SELESAI: ${sortedSessions.length} (MIN ${minP})`,
    tetapan
  );

  const head = [['Bil', 'Nama Murid', 'Kelas', ...cols, 'Jum Hadir']];
  const executedCount = sortedSessions.length;
  const body = matrixRows.map((r, idx) => {
    const hasSessionCols = cols.some((p) => Object.prototype.hasOwnProperty.call(r, p));
    const hadir = hasSessionCols
      ? cols.reduce((acc, p) => {
          const v = String(r[p] || '').trim().toUpperCase();
          return acc + (v === 'H' || v === 'W' ? 1 : 0);
        }, 0)
      : Math.max(0, Number(r.Jumlah_Hadir ?? 0));
    const sesiTotal = executedCount > 0 ? executedCount : Math.max(0, Number(r.Jumlah_Sesi ?? 0));

    return [
      idx + 1,
      r.Nama || '',
      r.Kelas || '',
      ...cols.map((p) => {
        const v = String(r[p] || '').trim().toUpperCase();
        return v === 'H' || v === 'W' ? '/' : v || '-';
      }),
      sesiTotal > 0 ? `${hadir}/${sesiTotal}` : String(hadir),
    ];
  });

  const jumColIdx = 3 + cols.length;

  autoTable(doc, {
    ...formalTableDefaults(),
    startY,
    margin: { left: 10, right: 10 },
    styles: {
      ...formalTableDefaults().styles,
      fontSize: maxP > 12 ? 7.2 : 7.8,
      cellPadding: 1.6,
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 8 },
      1: { halign: 'left', cellWidth: 72 },
      2: { halign: 'left', cellWidth: 26 },
      [jumColIdx]: { cellWidth: 18, fontStyle: 'bold' },
    },
    head,
    body,
  });

  let y = (doc.lastAutoTable?.finalY || 140) + 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(40, 40, 40);
  doc.text(
    `Petunjuk:  / = Hadir   |   TH = Tidak Hadir   |   Jumlah Hadir dikira daripada sesi yang dilaksanakan (sasaran min ${minP} perjumpaan).`,
    10,
    y
  );

  // Jadual Ringkasan Sesi & Kehadiran Guru (Fokus Jumlah Sahaja — Tiada %)
  if (sortedSessions.length > 0) {
    autoTable(doc, {
      ...formalTableDefaults(),
      startY: y + 4,
      margin: { left: 10, right: 10 },
      styles: { ...formalTableDefaults().styles, fontSize: 7.4, cellPadding: 1.6 },
      head: [['Perjumpaan', 'Tarikh', 'Tempat', 'Kehadiran Murid', 'Kehadiran Guru', 'Senarai Guru Hadir']],
      body: sortedSessions.map((s) => [
        `P${s.Perjumpaan}`,
        formatTarikhDMY(s.Tarikh) || '-',
        s.Tempat || '-',
        `${s.Hadir_Murid}/${s.Jumlah_Murid}`,
        s.Jumlah_Guru || '-',
        s.Guru_Hadir || '-',
      ]),
    });
  }

  drawSignatureRow(
    doc,
    (doc.lastAutoTable?.finalY || y + 10) + 10,
    'DISEDIAKAN OLEH:',
    `GURU PENASIHAT ${String(unitName || '').toUpperCase()}`,
    `Unit ${unitName || ''}, SK Subang Jaya`,
    'DISAHKAN OLEH:',
    tetapan.pk_koku || SCHOOL_INFO.pkKoku,
    'Penolong Kanan Kokurikulum, Sekolah Kebangsaan Subang Jaya'
  );
}

export async function exportAttendanceUnitPdf(unitName, sessions, matrixRows, tetapan = {}) {
  const popup = prepareIframeDownloadPopup();
  try {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
    await renderAttendanceUnitPages(doc, unitName, sessions, matrixRows, tetapan, true);
    addPageFooters(doc, `Rekod Kehadiran Sesi ${tetapan.sesi || '2027'} · ${unitName}`);
    const clean = sanitizeFilename(unitName);
    await savePdfDoc(doc, `Kehadiran_${clean}_${tetapan.sesi || '2027'}.pdf`, popup);
  } catch (err) {
    try { popup?.close(); } catch {}
    throw err;
  }
}

export async function exportAttendanceFullYearPdf(
  unitsList,
  allSessions,
  allMatrixRows,
  tetapan = {},
  existingPopup = null
) {
  const popup = existingPopup || prepareIframeDownloadPopup();
  try {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
    const minP = Math.max(1, Number(tetapan?.min_perjumpaan || SCHOOL_INFO.minPerjumpaan || 12));

    // Muka Surat 1: Rumusan Kehadiran Penuh Hujung Tahun Semua 16 Unit
    const startY = await drawFormalHeader(
      doc,
      'RUMUSAN PENUH KEHADIRAN KOKURIKULUM HUJUNG TAHUN',
      `SEMUA UNIT KOKURIKULUM · SESI PERSEKOLAHAN ${tetapan.sesi || SCHOOL_INFO.sesi}`,
      tetapan
    );

    const summaryBody = unitsList.map((u, idx) => {
      const uSessions = allSessions.filter((s) => s.Unit === u.nama);
      const uMatrix = allMatrixRows.filter((r) => r.Unit === u.nama);
      const totalHadir = uSessions.reduce((a, b) => a + Number(b.Hadir_Murid || 0), 0);
      return [
        idx + 1,
        u.kategori,
        u.nama,
        uMatrix.length,
        `${uSessions.length} / ${minP}`,
        totalHadir.toLocaleString('ms-MY'),
        uSessions.length >= minP ? 'LENGKAP' : 'BELUM LENGKAP',
      ];
    });

    autoTable(doc, {
      ...formalTableDefaults(),
      startY,
      margin: { left: 14, right: 14 },
      head: [['Bil', 'Kategori', 'Nama Unit', 'Bil. Ahli', 'Sesi Dilaksana', 'Jumlah Hadir', `Status Min ${minP}`]],
      body: summaryBody,
    });

    // Lampiran Setiap Unit Yang Ada Rekod
    for (const u of unitsList) {
      const uSessions = allSessions.filter((s) => s.Unit === u.nama);
      const uMatrix = allMatrixRows.filter((r) => r.Unit === u.nama);
      if (uSessions.length === 0 && uMatrix.length === 0) continue;
      await renderAttendanceUnitPages(doc, u.nama, uSessions, uMatrix, tetapan, false);
    }

    addPageFooters(doc, `Rekod Kehadiran Penuh Tahunan · SK Subang Jaya (${tetapan.sesi || '2027'})`);
    await savePdfDoc(doc, `Kehadiran_Penuh_Koku_SKSJ_${tetapan.sesi || '2027'}.pdf`, popup);
  } catch (err) {
    try { popup?.close(); } catch {}
    throw err;
  }
}

/* ============================================================================
 * 3. LAPORAN AKTIVITI KOKURIKULUM (2-4 GAMBAR BERPROPORSI TEPAT + BASE64 ARKIB PK)
 * ============================================================================ */

export async function exportLaporanAktivitiPdf(laporan, tetapan = {}, options = {}) {
  const popup = options.returnBase64 ? null : prepareIframeDownloadPopup();
  try {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const startY = await drawFormalHeader(
    doc,
    'LAPORAN AKTIVITI KOKURIKULUM',
    `${laporan.Unit || 'UNIT KOKURIKULUM'} · PERINGKAT ${(laporan.Peringkat || 'SEKOLAH').toUpperCase()}`,
    tetapan
  );

  autoTable(doc, {
    ...formalTableDefaults(),
    startY,
    margin: { left: 14, right: 14 },
    columnStyles: { 0: { cellWidth: 54, fontStyle: 'bold', fillColor: [244, 246, 249] } },
    body: [
      ['NAMA PROGRAM / AKTIVITI', laporan.Nama_Program || '-'],
      ['UNIT / ANJURAN', `${laporan.Unit || '-'}  |  Anjuran: ${laporan.Anjuran || '-'}`],
      ['TARIKH & MASA', `${formatTarikhBM(laporan.Tarikh) || '-'}  |  ${laporan.Masa || '-'}`],
      ['TEMPAT', laporan.Tempat || '-'],
      [
        'PERINGKAT & PENGLIBATAN',
        `${laporan.Peringkat || '-'}  |  Murid: ${laporan.Bil_Murid || '-'}  |  Guru: ${laporan.Bil_Guru || '-'}`,
      ],
      ['OBJEKTIF PROGRAM', laporan.Objektif || '-'],
      ['RINGKASAN PELAKSANAAN', laporan.Ringkasan || '-'],
      ['IMPAK & PENAMBAHBAIKAN', laporan.Impak || '-'],
    ],
  });

  // Grid Gambar (2 hingga 4 keping gambar — kekalkan nisbah aspek asal tanpa kemek!)
  let images = [];
  if (Array.isArray(laporan.gambarList)) {
    images = laporan.gambarList;
  } else {
    try {
      images = JSON.parse(laporan.Gambar_JSON || '[]');
    } catch {}
  }
  const resolvedImages = await resolveDriveImages(images);
  const embeddable = resolvedImages
    .filter((src) => typeof src === 'string' && src.startsWith('data:image/'))
    .slice(0, 4);

  let curY = (doc.lastAutoTable?.finalY || 140) + 6;
  if (embeddable.length > 0) {
    const cols = 2;
    const gap = 4;
    const boxW = (182 - gap) / cols;
    const boxH = embeddable.length <= 2 ? 58 : 48;
    const totalRows = Math.ceil(embeddable.length / cols);
    const neededPhotoBlockH = 6 + totalRows * (boxH + gap);

    if (curY + neededPhotoBlockH > 276) {
      doc.addPage();
      curY = 18;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(0, 0, 0);
    doc.text(`LAPORAN BERGAMBAR (${embeddable.length} KEPING):`, 14, curY);
    curY += 3;

    const dimsList = await Promise.all(embeddable.map((src) => getImageDimensions(src)));

    embeddable.forEach((dataUrl, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = 14 + col * (boxW + gap);
      const y = curY + row * (boxH + gap);

      // Bingkai kemas berlatar putih
      doc.setFillColor(250, 250, 252);
      doc.setDrawColor(60, 60, 60);
      doc.setLineWidth(0.3);
      doc.rect(x, y, boxW, boxH, 'FD');

      const pad = 1.4;
      const innerW = boxW - pad * 2;
      const innerH = boxH - pad * 2;
      const { width: natW, height: natH } = dimsList[idx];
      const imgAspect = natW / Math.max(1, natH);
      const boxAspect = innerW / innerH;

      let drawW = innerW;
      let drawH = innerH;
      if (imgAspect > boxAspect) {
        drawW = innerW;
        drawH = innerW / imgAspect;
      } else {
        drawH = innerH;
        drawW = innerH * imgAspect;
      }
      const offsetX = x + pad + (innerW - drawW) / 2;
      const offsetY = y + pad + (innerH - drawH) / 2;

      try {
        const format = dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
        doc.addImage(dataUrl, format, offsetX, offsetY, drawW, drawH);
      } catch {}
    });

    curY += totalRows * (boxH + gap) + 6;
  }

  drawSignatureRow(
    doc,
    curY + 4,
    'DISEDIAKAN OLEH:',
    laporan.Disediakan_Oleh || 'GURU PENYELARAS',
    `Unit ${laporan.Unit || 'Kokurikulum'}, SK Subang Jaya`,
    'DISAHKAN OLEH:',
    tetapan.pk_koku || SCHOOL_INFO.pkKoku,
    'Penolong Kanan Kokurikulum, Sekolah Kebangsaan Subang Jaya'
  );

  addPageFooters(doc, `Laporan Aktiviti Kokurikulum · ${laporan.Nama_Program || 'SKSJ'}`);

    if (options.returnBase64) {
      return doc.output('datauristring');
    }
    const clean = sanitizeFilename(laporan.Nama_Program || 'Laporan_Aktiviti').slice(0, 45);
    await savePdfDoc(doc, `Laporan_Aktiviti_${clean}.pdf`, popup);
    return null;
  } catch (err) {
    try { popup?.close(); } catch {}
    throw err;
  }
}

/* ============================================================================
 * 4. LAPORAN ANALISIS SWOT UNIT KOKURIKULUM (FORMAT LAPORAN RASMI BERSTRUKTUR)
 * ============================================================================ */

export async function exportSwotPdf(swot, tetapan = {}) {
  const popup = prepareIframeDownloadPopup();
  try {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const sesi = tetapan.sesi || SCHOOL_INFO.sesi;
  const unitName = swot.Unit || 'Unit Kokurikulum';
  const kategori = swot.Kategori || getUnitMeta(swot.Unit)?.kategori || '-';
  const tarikhDisp = formatTarikhBM(swot.Tarikh) || formatTarikhDMY(swot.Tarikh) || '-';
  const cleanText = (val) => {
    const txt = String(val || '').trim();
    return txt || '-';
  };

  const subtitle = [swot.Unit, swot.Fasa, `SESI ${sesi}`].filter(Boolean).join(' · ');
  const startY = await drawFormalHeader(
    doc,
    'LAPORAN ANALISIS SWOT UNIT KOKURIKULUM',
    subtitle,
    tetapan
  );

  const drawSectionHeading = (label, yPos) => {
    const pageH = doc.internal.pageSize.getHeight();
    let y = yPos;
    if (y + 28 > pageH - 16) {
      doc.addPage();
      y = 18;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(0, 0, 0);
    doc.text(label, 14, y);
    return y + 2.4;
  };

  // A. Maklumat Unit & Laporan
  const secAY = drawSectionHeading('A. MAKLUMAT UNIT & LAPORAN', startY + 2);
  autoTable(doc, {
    ...formalTableDefaults(),
    startY: secAY,
    margin: { left: 14, right: 14 },
    styles: {
      ...formalTableDefaults().styles,
      fontSize: 8.3,
      cellPadding: 2.3,
    },
    columnStyles: {
      0: { cellWidth: 38, fontStyle: 'bold', fontSize: 8.1, fillColor: [244, 246, 249] },
      1: { cellWidth: 53 },
      2: { cellWidth: 38, fontStyle: 'bold', fontSize: 8.1, fillColor: [244, 246, 249] },
      3: { cellWidth: 53 },
    },
    body: [
      ['UNIT KOKURIKULUM', unitName, 'KATEGORI UNIT', kategori],
      ['FASA PENILAIAN', swot.Fasa || '-', 'TARIKH LAPORAN', tarikhDisp],
      ['SESI PERSEKOLAHAN', String(sesi), 'DISEDIAKAN OLEH', swot.Disediakan_Oleh || '-'],
    ],
  });

  // B. Dapatan Analisis SWOT
  const secBY = drawSectionHeading('B. DAPATAN ANALISIS SWOT', (doc.lastAutoTable?.finalY || 70) + 7);

  const groupRowStyle = {
    fillColor: [246, 247, 250],
    textColor: [30, 35, 45],
    fontStyle: 'bold',
    fontSize: 7.9,
    halign: 'left',
    valign: 'middle',
    cellPadding: { top: 2.0, bottom: 2.0, left: 2.8, right: 2.8 },
  };

  autoTable(doc, {
    ...formalTableDefaults(),
    startY: secBY,
    margin: { left: 14, right: 14 },
    styles: {
      ...formalTableDefaults().styles,
      fontSize: 8.7,
      cellPadding: { top: 3.0, bottom: 3.0, left: 2.8, right: 2.8 },
    },
    headStyles: {
      ...formalTableDefaults().headStyles,
      fontSize: 8.3,
      cellPadding: 2.4,
    },
    columnStyles: {
      0: {
        cellWidth: 13,
        halign: 'center',
        valign: 'middle',
        fontStyle: 'bold',
        fontSize: 10,
        fillColor: [236, 238, 242],
      },
      1: {
        cellWidth: 43,
        fontStyle: 'bold',
        valign: 'top',
        fillColor: [244, 246, 249],
        fontSize: 8.4,
      },
      2: {
        cellWidth: 126,
        valign: 'top',
      },
    },
    head: [[{ content: 'KOD', styles: { halign: 'center' } }, 'ELEMEN SWOT', 'DAPATAN / HURAIAN ANALISIS']],
    body: [
      [{ content: 'FAKTOR DALAMAN (INTERNAL)', colSpan: 3, styles: groupRowStyle }],
      ['S', 'KEKUATAN\n(Strengths)', cleanText(swot.Kekuatan)],
      ['W', 'KELEMAHAN\n(Weaknesses)', cleanText(swot.Kelemahan)],
      [{ content: 'FAKTOR LUARAN (EXTERNAL)', colSpan: 3, styles: groupRowStyle }],
      ['O', 'PELUANG\n(Opportunities)', cleanText(swot.Peluang)],
      ['T', 'ANCAMAN\n(Threats)', cleanText(swot.Ancaman)],
    ],
  });

  // C. Rumusan & Cadangan Penambahbaikan
  const secCY = drawSectionHeading(
    'C. RUMUSAN & CADANGAN PENAMBAHBAIKAN',
    (doc.lastAutoTable?.finalY || 165) + 7
  );

  autoTable(doc, {
    ...formalTableDefaults(),
    startY: secCY,
    margin: { left: 14, right: 14 },
    styles: {
      ...formalTableDefaults().styles,
      fontSize: 8.7,
      cellPadding: { top: 3.2, bottom: 3.2, left: 2.8, right: 2.8 },
    },
    columnStyles: {
      0: {
        cellWidth: 56,
        fontStyle: 'bold',
        valign: 'top',
        fillColor: [244, 246, 249],
        fontSize: 8.4,
      },
      1: {
        cellWidth: 126,
        valign: 'top',
      },
    },
    body: [['CADANGAN PENAMBAHBAIKAN\n& PELAN TINDAKAN', cleanText(swot.Penambahbaikan)]],
  });

  drawSignatureRow(
    doc,
    (doc.lastAutoTable?.finalY || 215) + 12,
    'DISEDIAKAN OLEH:',
    swot.Disediakan_Oleh || 'GURU PENASIHAT',
    `Guru Penasihat ${unitName}, SK Subang Jaya`,
    'DISAHKAN OLEH:',
    tetapan.pk_koku || SCHOOL_INFO.pkKoku,
    'Penolong Kanan Kokurikulum, Sekolah Kebangsaan Subang Jaya'
  );

    addPageFooters(doc, `Laporan Analisis SWOT · ${unitName} (${swot.Fasa || '-'})`);
    const clean = sanitizeFilename(swot.Unit || 'Unit');
    const cleanFasa = sanitizeFilename(swot.Fasa || '');
    await savePdfDoc(doc, `SWOT_${clean}_${cleanFasa}.pdf`, popup);
  } catch (err) {
    try { popup?.close(); } catch {}
    throw err;
  }
}

/* ============================================================================
 * 5. LAPORAN PERTANDINGAN PERINGKAT SEKOLAH (SOKONG KUMPULAN 30+ MURID)
 * ============================================================================ */

export async function exportPertandinganPdf(rec, tetapan = {}) {
  const popup = prepareIframeDownloadPopup();
  try {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const startY = await drawFormalHeader(
    doc,
    'LAPORAN PERTANDINGAN KOKURIKULUM PERINGKAT SEKOLAH',
    `${rec.Nama_Pertandingan || ''} · ${formatTarikhBM(rec.Tarikh) || ''}`,
    tetapan
  );

  let pemenang = [];
  try {
    pemenang = JSON.parse(rec.Pemenang_JSON || '[]');
  } catch {}

  autoTable(doc, {
    ...formalTableDefaults(),
    startY,
    margin: { left: 14, right: 14 },
    columnStyles: { 0: { cellWidth: 52, fontStyle: 'bold', fillColor: [244, 246, 249] } },
    body: [
      ['NAMA PERTANDINGAN', rec.Nama_Pertandingan || '-'],
      ['TARIKH', formatTarikhBM(rec.Tarikh) || '-'],
      ['ANJURAN / UNIT', `${rec.Anjuran || '-'} (${rec.Unit || rec.Kategori_Unit || 'Semua Unit'})`],
      ['JUMLAH PENERIMA SIJIL', `${rec.Jumlah_Pemenang || 0} orang murid`],
      ['RINGKASAN PELAKSANAAN', rec.Ringkasan || '-'],
    ],
  });

  // Jadual Penuh Semua Pemenang (tempat 1-5, menyokong 30+ murid setiap kumpulan!)
  const winnerRows = [];
  let bil = 1;
  pemenang.forEach((grp) => {
    (grp.murid || []).forEach((m) => {
      winnerRows.push([
        bil++,
        grp.kedudukan || '-',
        m.nama || '-',
        m.kelas || '-',
        m.unit || rec.Unit || '-',
      ]);
    });
  });

  autoTable(doc, {
    ...formalTableDefaults(),
    startY: (doc.lastAutoTable?.finalY || 105) + 6,
    margin: { left: 14, right: 14 },
    styles: { ...formalTableDefaults().styles, fontSize: 8.0, cellPadding: 1.9 },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 28 },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 25 },
      4: { cellWidth: 38 },
    },
    head: [['Bil', 'Kedudukan', 'Nama Murid', 'Kelas', 'Unit']],
    body: winnerRows.length > 0 ? winnerRows : [['-', '-', 'Tiada rekod pemenang', '-', '-']],
  });

  drawSignatureRow(
    doc,
    (doc.lastAutoTable?.finalY || 180) + 12,
    'DISEDIAKAN OLEH:',
    rec.Disediakan_Oleh || 'PENYELARAS PERTANDINGAN',
    'Unit Kokurikulum, SK Subang Jaya',
    'DISAHKAN OLEH:',
    tetapan.pk_koku || SCHOOL_INFO.pkKoku,
    'Penolong Kanan Kokurikulum, Sekolah Kebangsaan Subang Jaya'
  );

    addPageFooters(doc, `Laporan Pertandingan Sekolah · ${rec.Nama_Pertandingan || ''}`);
    const clean = sanitizeFilename(rec.Nama_Pertandingan || 'Pertandingan').slice(0, 45);
    await savePdfDoc(doc, `Laporan_Pertandingan_${clean}.pdf`, popup);
  } catch (err) {
    try { popup?.close(); } catch {}
    throw err;
  }
}

/* ============================================================================
 * 5B. REKOD DATA PENYERTAAN & PENCAPAIAN MURID (PAJSK — LUAR SEKOLAH)
 * ============================================================================ */

export async function exportPenyertaanPdf(records = [], tetapan = {}) {
  const popup = prepareIframeDownloadPopup();
  try {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
  const sesi = tetapan.sesi || SCHOOL_INFO.sesi;

  let totalMurid = 0;
  const body = records.map((r, idx) => {
    let muridList = [];
    try {
      muridList = JSON.parse(r.Senarai_Murid_JSON || '[]');
    } catch {}
    totalMurid += muridList.length || Number(r.Bil_Murid || 0);

    const muridText =
      muridList.length > 1
        ? muridList.map((m, i) => `${i + 1}. ${m.nama || '-'}${m.kelas ? ` (${m.kelas})` : ''}`).join('\n')
        : muridList.length === 1
          ? `${muridList[0].nama || '-'}${muridList[0].kelas ? ` (${muridList[0].kelas})` : ''}`
          : '-';

    const programText = `${r.Nama_Program || '-'}${r.Anjuran ? `\nAnjuran: ${r.Anjuran}` : ''}${
      r.Catatan ? `\nCatatan: ${r.Catatan}` : ''
    }`;

    return [
      idx + 1,
      formatTarikhDMY(r.Tarikh) || '-',
      programText,
      r.Peringkat || '-',
      r.Unit || '-',
      r.Pencapaian || '-',
      muridText,
      r.Guru_Pengiring || '-',
    ];
  });

  const startY = await drawFormalHeader(
    doc,
    'REKOD DATA PENYERTAAN & PENCAPAIAN MURID (PAJSK)',
    `PERINGKAT LUAR SEKOLAH · SESI ${sesi} · JUMLAH PROGRAM: ${records.length} · PENGLIBATAN MURID: ${totalMurid}`,
    tetapan
  );

  autoTable(doc, {
    ...formalTableDefaults(),
    startY,
    margin: { left: 10, right: 10 },
    styles: {
      ...formalTableDefaults().styles,
      fontSize: 7.8,
      cellPadding: 2.0,
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 22, halign: 'center' },
      2: { cellWidth: 54 },
      3: { cellWidth: 24, halign: 'center' },
      4: { cellWidth: 28 },
      5: { cellWidth: 28 },
      6: { cellWidth: 71 },
      7: { cellWidth: 40 },
    },
    head: [
      [
        'Bil',
        'Tarikh',
        'Nama Program / Anjuran',
        'Peringkat',
        'Unit',
        'Pencapaian',
        'Senarai Murid (Kelas)',
        'Guru Pengiring / Jurulatih',
      ],
    ],
    body:
      body.length > 0
        ? body
        : [['-', '-', 'Tiada rekod penyertaan & pencapaian direkodkan', '-', '-', '-', '-', '-']],
  });

  drawSignatureRow(
    doc,
    (doc.lastAutoTable?.finalY || 150) + 12,
    'DISEDIAKAN OLEH:',
    'SETIAUSAHA / PENYELARAS KOKURIKULUM',
    'Unit Kokurikulum, SK Subang Jaya',
    'DISAHKAN OLEH:',
    tetapan.pk_koku || SCHOOL_INFO.pkKoku,
    'Penolong Kanan Kokurikulum, Sekolah Kebangsaan Subang Jaya'
  );

    addPageFooters(doc, `Rekod Penyertaan & Pencapaian PAJSK · SK Subang Jaya (Sesi ${sesi})`);
    await savePdfDoc(doc, `Data_Penyertaan_PAJSK_SKSJ_${sesi}.pdf`, popup);
  } catch (err) {
    try { popup?.close(); } catch {}
    throw err;
  }
}

/* ============================================================================
 * 6. SENARAI AJK MURID & SENARAI NAMA MURID (BY CLASS / BY UNIT)
 * ============================================================================ */

export async function exportAjkPdf(ajkRec, tetapan = {}) {
  const popup = prepareIframeDownloadPopup();
  try {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const startY = await drawFormalHeader(
    doc,
    'SENARAI AHLI JAWATANKUASA (AJK) MURID',
    `UNIT: ${ajkRec.Unit || ''} · SESI PERSEKOLAHAN ${ajkRec.Sesi || tetapan.sesi || '2027'}`,
    tetapan
  );

  let rows = [];
  try {
    rows = JSON.parse(ajkRec.Senarai_AJK_JSON || '[]');
  } catch {}

  autoTable(doc, {
    ...formalTableDefaults(),
    startY,
    margin: { left: 14, right: 14 },
    styles: {
      ...formalTableDefaults().styles,
      fontSize: 8.1,
      cellPadding: 1.75,
    },
    head: [['Bil', 'Jawatan', 'Nama Murid', 'Kelas']],
    body: rows.map((r, i) => [
      i + 1,
      r.jawatan || '-',
      r.nama || '-',
      r.nama === '-' ? '-' : r.kelas || '-',
    ]),
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 58, fontStyle: 'bold' },
      3: { cellWidth: 28 },
    },
  });

  drawSignatureRow(
    doc,
    (doc.lastAutoTable?.finalY || 160) + 10,
    'DISEDIAKAN OLEH:',
    ajkRec.Disediakan_Oleh || 'GURU PENASIHAT',
    `Guru Penasihat ${ajkRec.Unit || ''}, SK Subang Jaya`,
    'DISAHKAN OLEH:',
    tetapan.pk_koku || SCHOOL_INFO.pkKoku,
    'Penolong Kanan Kokurikulum, Sekolah Kebangsaan Subang Jaya'
  );

    addPageFooters(doc, `AJK Murid Sesi ${ajkRec.Sesi || '2027'} · ${ajkRec.Unit || ''}`);
    const clean = sanitizeFilename(ajkRec.Unit || 'Unit');
    await savePdfDoc(doc, `AJK_Murid_${clean}_${ajkRec.Sesi || '2027'}.pdf`, popup);
  } catch (err) {
    try { popup?.close(); } catch {}
    throw err;
  }
}

export async function exportStudentListPdf(title, subtitle, students, tetapan = {}, mode = 'unit') {
  const popup = prepareIframeDownloadPopup();
  try {
    const isAllOrClass = mode === 'kelas';
  const doc = new jsPDF({
    orientation: isAllOrClass ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });
  const startY = await drawFormalHeader(doc, title, subtitle, tetapan);

  const head = isAllOrClass
    ? [['Bil', 'Nama Murid', 'Kelas', 'J', 'Unit Beruniform', 'Kelab & Persatuan', 'Sukan & Permainan']]
    : [['Bil', 'Nama Murid', 'Kelas', 'J', 'Catatan / Tandatangan']];

  const body = isAllOrClass
    ? students.map((m, i) => [
        i + 1,
        m.Nama || '',
        m.Kelas || '-',
        m.Jantina || '',
        m.Unit_Beruniform || '-',
        m.Kelab_Persatuan || '-',
        m.Sukan_Permainan || '-',
      ])
    : students.map((m, i) => [i + 1, m.Nama || '', m.Kelas || '', m.Jantina || '', '']);

  autoTable(doc, {
    ...formalTableDefaults(),
    startY,
    margin: { left: 12, right: 12 },
    styles: {
      ...formalTableDefaults().styles,
      fontSize: isAllOrClass ? 8.0 : 7.8,
      cellPadding: isAllOrClass ? 1.85 : 1.55,
    },
    columnStyles: isAllOrClass
      ? {
          0: { cellWidth: 10, halign: 'center' },
          1: { cellWidth: 72 },
          2: { cellWidth: 25 },
          3: { cellWidth: 9, halign: 'center' },
          4: { cellWidth: 55 },
          5: { cellWidth: 54 },
          6: { cellWidth: 48 },
        }
      : {
          0: { cellWidth: 10, halign: 'center' },
          2: { cellWidth: 26 },
          3: { cellWidth: 9, halign: 'center' },
          4: { cellWidth: 40 },
        },
    head,
    body,
  });

  drawSignatureRow(
    doc,
    (doc.lastAutoTable?.finalY || 160) + (isAllOrClass ? 10 : 8),
    'DISEDIAKAN OLEH:',
    'GURU PENASIHAT / PENYELARAS',
    'Unit Kokurikulum, SK Subang Jaya',
    'DISAHKAN OLEH:',
    tetapan.pk_koku || SCHOOL_INFO.pkKoku,
    'Penolong Kanan Kokurikulum, Sekolah Kebangsaan Subang Jaya'
  );

    addPageFooters(doc, `${title} · Jumlah: ${students.length} murid`);
    const clean = sanitizeFilename(subtitle || 'Senarai_Murid').slice(0, 45);
    await savePdfDoc(doc, `Senarai_Murid_${clean}.pdf`, popup);
  } catch (err) {
    try { popup?.close(); } catch {}
    throw err;
  }
}

/* ============================================================================
 * 7. PENJANA E-SIJIL PUKAL ARTCRAFT (E1: DIRAJA SONGKET — 1 PDF GABUNGAN)
 *    Menjana 1 hingga 30+ helai E-Sijil dalam 1 fail PDF gabungan untuk cetak pantas!
 * ============================================================================ */

/**
 * Helper tepat untuk teks berjarak huruf (charSpace) yang 100% dead-center dalam jsPDF
 * (mengatasi pepijat asal jsPDF apabila menggabungkan align:'center' + charSpace).
 */
function drawCenteredTrackedText(doc, text, cx, y, charSpace = 0, maxWidth = 0) {
  const str = String(text || '');
  if (!charSpace) {
    doc.text(str, cx, y, { align: 'center' });
    return;
  }
  const calcWidth = () => doc.getTextWidth(str) + Math.max(0, str.length - 1) * charSpace;
  if (maxWidth > 0) {
    let curSize = doc.getFontSize();
    while (calcWidth() > maxWidth && curSize > 6.8) {
      curSize -= 0.3;
      doc.setFontSize(curSize);
    }
  }
  const totalWidth = calcWidth();
  doc.text(str, cx - totalWidth / 2, y, { charSpace });
}

function drawOneE1CertificatePage(doc, bgDataUrl, item, tetapan, gbSignUrl) {
  // Exact A4 Landscape (297mm x 210mm) — coordinates mapped 1:1 from ArtCraft SVG (1754 x 1240)
  const PW = 297;
  const PH = 210;
  const CX = PW / 2;

  doc.addImage(bgDataUrl, 'JPEG', 0, 0, PW, PH);

  // 1. Tajuk Sijil (SIJIL PENCAPAIAN / SIJIL PENGHARGAAN / SIJIL PENYERTAAN)
  const certTitle = String(item.tajukSijil || 'SIJIL PENCAPAIAN').toUpperCase();
  doc.setFont('times', 'bold');
  doc.setFontSize(28);
  doc.setTextColor(11, 34, 70);
  drawCenteredTrackedText(doc, certTitle, CX, 66.2, 1.5, 220);

  // 2. Pembuka ayat
  doc.setFont('times', 'italic');
  doc.setFontSize(12);
  doc.setTextColor(71, 85, 105);
  doc.text('Dengan ini diperakui bahawa', CX, 84.5, { align: 'center' });

  // 3. Nama Murid (AUTO-FIT saiz fon untuk nama panjang 60+ aksara!)
  const studentName = String(item.nama || '').trim().toUpperCase();
  doc.setFont('times', 'bold');
  doc.setTextColor(11, 34, 70);
  let nameFontSize = 21;
  doc.setFontSize(nameFontSize);
  const maxNameWidth = 220; // mm safe horizontal space inside gold frame
  while (doc.getTextWidth(studentName) > maxNameWidth && nameFontSize > 11.5) {
    nameFontSize -= 0.5;
    doc.setFontSize(nameFontSize);
  }
  doc.text(studentName, CX, 95.0, { align: 'center' });

  // Garis emas halus & berlian di bawah nama
  doc.setDrawColor(200, 142, 34);
  doc.setLineWidth(0.45);
  doc.line(CX - 66, 98.2, CX + 66, 98.2);
  doc.setFillColor(200, 142, 34);
  doc.circle(CX, 98.2, 0.9, 'F');

  // 4. Kelas & Unit (auto-fit supaya tidak melimpah bingkai emas)
  const metaLine = [item.kelas, item.unit].filter(Boolean).join('   ·   ').toUpperCase();
  if (metaLine) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.6);
    doc.setTextColor(71, 85, 105);
    drawCenteredTrackedText(doc, metaLine, CX, 104.2, 0.4, 220);
  }

  // 5. Ayat pengiktirafan
  doc.setFont('times', 'italic');
  doc.setFontSize(11.2);
  doc.setTextColor(71, 85, 105);
  doc.text(item.ayatPengiktirafan || 'telah mencapai kejayaan cemerlang dengan meraih', CX, 114.2, {
    align: 'center',
  });

  // 6. Riben Pil Pencapaian Biru Navy + Bingkai Emas
  const achievementText = String(item.pencapaian || 'TEMPAT PERTAMA').toUpperCase();
  const pillW = Math.min(182, Math.max(110, achievementText.length * 3.05 + 24));
  const pillH = 10.6;
  const pillX = CX - pillW / 2;
  const pillY = 118.0;

  doc.setFillColor(12, 37, 78);
  doc.setDrawColor(216, 165, 56);
  doc.setLineWidth(0.65);
  doc.roundedRect(pillX, pillY, pillW, pillH, 5.2, 5.2, 'FD');

  doc.setFont('helvetica', 'bold');
  let pillFont = 11.4;
  doc.setFontSize(pillFont);
  while (doc.getTextWidth(achievementText) > pillW - 10 && pillFont > 8) {
    pillFont -= 0.4;
    doc.setFontSize(pillFont);
  }
  doc.setTextColor(255, 243, 189);
  doc.text(achievementText, CX, pillY + 6.9, { align: 'center' });

  // 7. Nama Program / Pertandingan
  const eventTitle = String(item.program || '').toUpperCase();
  doc.setFont('times', 'bold');
  let evFont = 13;
  doc.setFontSize(evFont);
  while (doc.getTextWidth(eventTitle) > 224 && evFont > 9.5) {
    evFont -= 0.4;
    doc.setFontSize(evFont);
  }
  doc.setTextColor(11, 34, 70);
  doc.text(eventTitle, CX, 139.6, { align: 'center' });

  const eventSub = String(
    item.subProgram || `ANJURAN UNIT KOKURIKULUM SK SUBANG JAYA · TAHUN ${tetapan.sesi || '2027'}`
  ).toUpperCase();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.0);
  doc.setTextColor(140, 98, 20);
  drawCenteredTrackedText(doc, eventSub, CX, 146.2, 0.45, 224);

  // 8. Tarikh & No. Siri (Kiri Bawah)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(51, 65, 85);
  doc.text(`Tarikh: ${item.tarikhText || '-'}`, 25, 175.5);
  doc.setFontSize(8.0);
  doc.setTextColor(100, 116, 139);
  doc.text(`No. Siri: ${item.noSiri || '-'}`, 25, 180.5);

  // 9. Tandatangan & Nama Guru Besar Rasmi (Kanan Bawah — KHAS UNTUK E-SIJIL SAHAJA!)
  const sigX = 231.6;
  if (gbSignUrl) {
    try {
      doc.addImage(gbSignUrl, 'PNG', sigX - 22, 155, 44, 17);
    } catch {}
  }

  const gbName = (tetapan.guru_besar || SCHOOL_INFO.guruBesar).toUpperCase();
  doc.setFont('times', 'bold');
  let gbFont = 9.4;
  doc.setFontSize(gbFont);
  while (doc.getTextWidth(`(${gbName})`) > 78 && gbFont > 7.5) {
    gbFont -= 0.3;
    doc.setFontSize(gbFont);
  }
  doc.setTextColor(11, 34, 70);
  doc.text(`(${gbName})`, sigX, 179.2, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.1);
  doc.setTextColor(51, 65, 85);
  doc.text('Guru Besar', sigX, 183.6, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(100, 116, 139);
  doc.text('Sekolah Kebangsaan Subang Jaya', sigX, 187.5, { align: 'center' });
}

/**
 * Menjana E-Sijil secara Pukal dalam 1 PDF Gabungan menggunakan ArtCraft E1 Diraja Songket.
 */
export async function exportESijilBatch(recipients, meta = {}, tetapan = {}) {
  if (!recipients || recipients.length === 0) {
    throw new Error('Tiada senarai penerima sijil untuk dijana.');
  }

  const popup = prepareIframeDownloadPopup();
  try {
    const bgDataUrl = await getE1BgDataUrl();
    const gbSignUrl = Object.prototype.hasOwnProperty.call(tetapan || {}, 'gb_signature_dataurl')
      ? String(tetapan.gb_signature_dataurl || '').trim()
      : getGbSignatureDataUrl();
    const siriPrefix = meta.siriAwalan || `SKSJ/KOKU/${tetapan.sesi || '2027'}`;
    const tarikhText = formatTarikhBM(meta.tarikh) || meta.tarikh || '-';

    const enriched = recipients.map((r, idx) => ({
      tajukSijil: r.tajukSijil || meta.tajukSijil || 'SIJIL PENCAPAIAN',
      nama: r.nama,
      kelas: r.kelas || '',
      unit: r.unit || meta.unit || '',
      ayatPengiktirafan: r.ayatPengiktirafan || meta.ayatPengiktirafan,
      pencapaian: r.pencapaian || meta.pencapaian || 'TEMPAT PERTAMA',
      program: r.program || meta.program || '',
      subProgram: r.subProgram || meta.subProgram,
      tarikhText,
      noSiri: `${siriPrefix}/${String(idx + 1).padStart(3, '0')}`,
    }));

    const safeBase = sanitizeFilename(meta.program || 'ESijil_SKSJ').slice(0, 42);

    // Mod Gabungan 1 PDF (pantas & ringan untuk cetak 30+ helai sekaligus)
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
    enriched.forEach((item, idx) => {
      if (idx > 0) doc.addPage('a4', 'landscape');
      drawOneE1CertificatePage(doc, bgDataUrl, item, tetapan, gbSignUrl);
    });
    await savePdfDoc(doc, `ESijil_${safeBase}_${enriched.length}murid.pdf`, popup);
  } catch (err) {
    try { popup?.close(); } catch {}
    throw err;
  }
}
