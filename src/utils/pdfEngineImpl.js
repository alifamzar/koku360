/**
 * Enjin Penjana PDF Rasmi (Gaya B1: Rasmi KPM Klasik) & E-Sijil ArtCraft (E1: Diraja Songket)
 * 100% sisi klien (client-side) — 0% beban pada pelayan Google Apps Script!
 */
import { jsPDF as RawJsPDF } from 'jspdf';
import { autoTable as rawAutoTable } from 'jspdf-autotable';
import {
  SCHOOL_INFO,
  buildAjkMapByKey,
  formatTarikhDMY,
  formatTarikhBM,
  getUnitMeta,
  isAjkAppointed,
  isStudentInUnit,
} from '../data/sksjData';
import { getGbSignatureDataUrl } from '../config/appConfig';
import { resolveDriveImages } from '../services/api';
import { prepareIframeDownloadPopup, sanitizeFilename, triggerBlobDownload } from './downloadHelper';

let cachedLogoAsset = null;
let cachedE1BgData = null;

/**
 * Tapis/tukar aksara bukan-WinAnsi (termasuk emoji WhatsApp seperti 🎉✅🏆📌 dan simbol Unicode
 * yang tidak disokong fon Type1 terbina dalam jsPDF) supaya teks tidak pernah menjadi mojibake
 * atau merosakkan kiraan lebar/balutan baris dalam PDF rasmi.
 */
function sanitizePdfText(value) {
  if (value === null || value === undefined) return '';
  let str = String(value);
  if (!str) return '';

  // Normalisasi simbol berguna kepada padanan selamat WinAnsi
  str = str
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\t/g, '  ')
    .replace(/[→➔➜➝➞]/g, '->')
    .replace(/[←]/g, '<-')
    .replace(/[↔]/g, '<->')
    .replace(/[✓✔☑✅]/g, '[OK]')
    .replace(/[✗✘☒❌]/g, '[X]')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/≠/g, '!=')
    .replace(/≈/g, '~')
    .replace(/[▪▫‣◦●○◆◇■□]/g, '-')
    .replace(/[\u200B-\u200D\uFE0E\uFE0F\uFEFF]/g, '') // zero-width & variation selectors
    .replace(/[\uD800-\uDFFF]/g, ''); // buang surrogate pairs (emoji astral plane)

  // Kekalkan hanya aksara WinAnsi (ASCII boleh cetak, Latin-1, tanda petik/sengkang biasa & baris baharu)
  str = str.replace(/[^\x20-\x7E\xA0-\xFF\n\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026\u20AC\u2122]/g, '');

  // Rapikan ruang berganda & ruang sebelum tanda baca selepas emoji dibuang tanpa membuang pemisah baris (\n)
  return str
    .split('\n')
    .map((line) => line.replace(/ {2,}/g, ' ').replace(/ ([.,;!?])/g, '$1').trim())
    .join('\n');
}

function sanitizeTableCell(cell) {
  if (typeof cell === 'string') return sanitizePdfText(cell);
  if (cell && typeof cell === 'object' && !Array.isArray(cell)) {
    if (typeof cell.content === 'string') {
      return { ...cell, content: sanitizePdfText(cell.content) };
    }
    if (Array.isArray(cell.content)) {
      return { ...cell, content: cell.content.map((c) => (typeof c === 'string' ? sanitizePdfText(c) : c)) };
    }
  }
  return cell;
}

function sanitizeTableRows(rows) {
  if (!Array.isArray(rows)) return rows;
  return rows.map((row) => (Array.isArray(row) ? row.map(sanitizeTableCell) : sanitizeTableCell(row)));
}

function autoTable(doc, options = {}) {
  const safeOpts = { ...options };
  if (safeOpts.head) safeOpts.head = sanitizeTableRows(safeOpts.head);
  if (safeOpts.body) safeOpts.body = sanitizeTableRows(safeOpts.body);
  if (safeOpts.foot) safeOpts.foot = sanitizeTableRows(safeOpts.foot);
  return rawAutoTable(doc, safeOpts);
}

function jsPDF(options) {
  const doc = new RawJsPDF(options);
  const origText = doc.text.bind(doc);
  const origGetTextWidth = doc.getTextWidth.bind(doc);
  const origSplit = doc.splitTextToSize.bind(doc);
  doc.text = (text, x, y, optionsArg, transform) => {
    const clean = Array.isArray(text)
      ? text.map((t) => sanitizePdfText(t))
      : typeof text === 'string'
      ? sanitizePdfText(text)
      : text;
    return origText(clean, x, y, optionsArg, transform);
  };
  doc.getTextWidth = (text) => origGetTextWidth(typeof text === 'string' ? sanitizePdfText(text) : text);
  doc.splitTextToSize = (text, maxlen, optionsArg) =>
    origSplit(typeof text === 'string' ? sanitizePdfText(text) : text, maxlen, optionsArg);
  return doc;
}

/**
 * Pastikan imej berada dalam format JPEG/PNG yang disokong penuh oleh jsPDF
 * (tukar WebP/GIF/dll secara automatik melalui kanvas supaya tidak menjadi kotak putih kosong).
 */
async function normalizeImageForJsPdf(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return null;
  if (dataUrl.startsWith('data:image/png')) return { dataUrl, format: 'PNG' };
  if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) {
    return { dataUrl, format: 'JPEG' };
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = Math.max(1, img.naturalWidth || img.width || 800);
        const h = Math.max(1, img.naturalHeight || img.height || 600);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const converted = canvas.toDataURL('image/jpeg', 0.85);
        canvas.width = 0;
        canvas.height = 0;
        resolve({ dataUrl: converted, format: 'JPEG' });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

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
          resolve({ dataUrl: rawDataUrl.startsWith('data:image/') ? rawDataUrl : '', format: 'PNG' });
        }
      };
      img.onerror = () => resolve({ dataUrl: '', format: 'PNG' });
      img.src = rawDataUrl;
    });
    if (optimized?.dataUrl) {
      cachedLogoAsset = optimized;
    }
    return optimized || { dataUrl: '', format: 'PNG' };
  } catch {
    return { dataUrl: '', format: 'PNG' };
  }
}

function safeParseJsonArray(raw) {
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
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
    // Nisbah lencana SKSJ (~0.84 lebar:tinggi) — guna alias supaya dikongsi 1 XObject sahaja dalam PDF
    try {
      doc.addImage(logo.dataUrl, logo.format, 14, 10, 17, 20.5, 'sksj_logo', 'FAST');
    } catch {}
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
  const baseLabel = sanitizePdfText(footerLabel || 'Portal Kokurikulum Koku360 · SK Subang Jaya');
  for (let i = 1; i <= count; i++) {
    doc.setPage(i);
    const w = doc.internal.pageSize.getWidth();
    const h = doc.internal.pageSize.getHeight();
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(90, 90, 90);
    const pageText = `Muka surat ${i} / ${count}`;
    const maxLeftW = Math.max(40, w - 28 - doc.getTextWidth(pageText) - 8);
    let leftText = baseLabel;
    if (doc.getTextWidth(leftText) > maxLeftW) {
      while (leftText.length > 8 && doc.getTextWidth(`${leftText}...`) > maxLeftW) {
        leftText = leftText.slice(0, -1).trimEnd();
      }
      leftText = `${leftText}...`;
    }
    doc.text(leftText, 14, h - 8);
    doc.text(pageText, w - 14, h - 8, { align: 'right' });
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

function drawFittedLeftText(doc, text, x, y, startFontSize, minFontSize, maxWidth) {
  const str = String(text || '');
  let fs = startFontSize;
  doc.setFontSize(fs);
  while (doc.getTextWidth(str) > maxWidth && fs > minFontSize) {
    fs -= 0.3;
    doc.setFontSize(fs);
  }
  doc.text(str, x, y);
}

function drawSignatureRow(doc, startY, leftTitle, leftName, leftRole, rightTitle, rightName, rightRole) {
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  let y = startY;
  if (y + 32 > pageH - 12) {
    doc.addPage();
    y = 22;
  }

  const rightX = pageW / 2 + 8;
  const lineW = Math.min(82, Math.max(68, Math.floor((pageW - 28 - 16) / 2)));
  const leftMaxW = rightX - 18;
  const rightMaxW = pageW - 14 - rightX;

  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(leftTitle, 14, y);
  doc.text(rightTitle, rightX, y);

  const lineY = y + 16;
  doc.setDrawColor(40, 40, 40);
  doc.setLineWidth(0.35);
  doc.line(14, lineY, 14 + lineW, lineY);
  doc.line(rightX, lineY, rightX + lineW, lineY);

  doc.setFont('helvetica', 'bold');
  drawFittedLeftText(
    doc,
    String(leftName || '...............................................').toUpperCase(),
    14,
    lineY + 4.8,
    8.8,
    6.8,
    leftMaxW
  );
  drawFittedLeftText(
    doc,
    String(rightName || '...............................................').toUpperCase(),
    rightX,
    lineY + 4.8,
    8.8,
    6.8,
    rightMaxW
  );

  doc.setFont('helvetica', 'normal');
  if (leftRole) drawFittedLeftText(doc, leftRole, 14, lineY + 9.2, 8, 6.4, leftMaxW);
  if (rightRole) drawFittedLeftText(doc, rightRole, rightX, lineY + 9.2, 8, 6.4, rightMaxW);
}

/* ============================================================================
 * 1. RPH & LAPORAN AKTIVITI MINGGUAN (11 MEDAN TEPAT RASMI SKSJ — TANPA GAMBAR)
 * ============================================================================ */

async function renderRphOnCurrentPage(doc, rph, tetapan, options = {}) {
  const cohortTag = options.cohortLabel ? ` · ${String(options.cohortLabel).toUpperCase()}` : '';
  const startY = await drawFormalHeader(
    doc,
    'RANCANGAN PENGAJARAN HARIAN & LAPORAN AKTIVITI MINGGUAN',
    `${rph.Unit || ''}${cohortTag} · SESI ${tetapan.sesi || SCHOOL_INFO.sesi}`,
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

export async function exportRphSinglePdf(rph, tetapan = {}, options = {}, existingPopup = null) {
  const popup = existingPopup || prepareIframeDownloadPopup();
  try {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    await renderRphOnCurrentPage(doc, rph, tetapan, options);
    const cohortSuffix = options.cohortLabel ? ` · ${options.cohortLabel}` : '';
    addPageFooters(doc, `RPH & Laporan Mingguan${cohortSuffix} · ${rph.Unit} (P${rph.Perjumpaan})`);
    const cleanUnit = sanitizeFilename(rph.Unit || 'Unit');
    const prefix = options.filePrefix ? `${sanitizeFilename(options.filePrefix)}_` : '';
    await savePdfDoc(doc, `RPH_${prefix}${cleanUnit}_P${rph.Perjumpaan}_${tetapan.sesi || '2027'}.pdf`, popup);
  } catch (err) {
    if (!existingPopup) { try { popup?.close(); } catch {} }
    throw err;
  }
}

export async function exportRphCompilationPdf(unitName, rphList, tetapan = {}, options = {}, existingPopup = null) {
  const popup = existingPopup || prepareIframeDownloadPopup();
  try {
    const sorted = [...rphList].sort((a, b) => Number(a.Perjumpaan) - Number(b.Perjumpaan));
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const pageW = doc.internal.pageSize.getWidth();
    const logo = await getLogoAsset();
    const cohortUpper = options.cohortLabel ? String(options.cohortLabel).toUpperCase() : '';

    // Muka Depan Kompilasi Rasmi
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.9);
    doc.rect(12, 12, pageW - 24, 273);
    doc.setLineWidth(0.3);
    doc.rect(14.5, 14.5, pageW - 29, 268);

    if (logo?.dataUrl) {
      try {
        doc.addImage(logo.dataUrl, logo.format, pageW / 2 - 16, 26, 32, 38.5, 'sksj_logo', 'FAST');
      } catch {}
    }

    const coverMaxW = pageW - 38;
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    drawFittedCenteredText(
      doc,
      (tetapan.nama_sekolah || SCHOOL_INFO.nama).toUpperCase(),
      pageW / 2,
      74,
      14,
      10,
      coverMaxW
    );
    doc.setFont('helvetica', 'normal');
    drawFittedCenteredText(
      doc,
      (tetapan.alamat_sekolah || SCHOOL_INFO.alamat).toUpperCase(),
      pageW / 2,
      80,
      9.5,
      7.5,
      coverMaxW
    );

    doc.setLineWidth(0.5);
    doc.line(35, 86, pageW - 35, 86);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('KOMPILASI RANCANGAN PENGAJARAN HARIAN', pageW / 2, 98, { align: 'center' });
    doc.text('& LAPORAN AKTIVITI MINGGUAN', pageW / 2, 106, { align: 'center' });

    drawFittedCenteredText(
      doc,
      `UNIT: ${String(unitName).toUpperCase()}${cohortUpper ? ` (${cohortUpper})` : ''}`,
      pageW / 2,
      118,
      13,
      9.2,
      coverMaxW
    );
    drawFittedCenteredText(
      doc,
      `SESI PERSEKOLAHAN ${tetapan.sesi || SCHOOL_INFO.sesi}  ·  JUMLAH PERJUMPAAN: ${sorted.length}`,
      pageW / 2,
      126,
      10.5,
      8.5,
      coverMaxW
    );

    // Jadual Isi Kandungan (dengan bingkai muka depan dipastikan hadir jika melimpah ke halaman 2)
    autoTable(doc, {
      ...formalTableDefaults(),
      startY: 134,
      margin: { top: 20, left: 20, right: 20, bottom: 20 },
      styles: { ...formalTableDefaults().styles, fontSize: 7.9, cellPadding: 1.55 },
      columnStyles: {
        0: { cellWidth: 24, halign: 'center' },
        1: { cellWidth: 26, halign: 'center' },
        2: { cellWidth: 'auto', halign: 'left' },
      },
      didDrawPage: (hookData) => {
        if (hookData.pageNumber > 1) {
          doc.setDrawColor(0, 0, 0);
          doc.setLineWidth(0.9);
          doc.rect(12, 12, pageW - 24, 273);
          doc.setLineWidth(0.3);
          doc.rect(14.5, 14.5, pageW - 29, 268);
        }
      },
      head: [['Perjumpaan', 'Tarikh', 'Tajuk Aktiviti']],
      body: sorted.map((r) => [`P${r.Perjumpaan}`, formatTarikhDMY(r.Tarikh) || '-', r.Tajuk || '-']),
    });

    // Setiap RPH pada muka surat berasingan
    for (const rph of sorted) {
      doc.addPage();
      await renderRphOnCurrentPage(doc, rph, tetapan, options);
    }

    const cohortSuffix = options.cohortLabel ? ` (${options.cohortLabel})` : '';
    addPageFooters(doc, `Kompilasi RPH Sesi ${tetapan.sesi || '2027'}${cohortSuffix} · ${unitName}`);
    const cleanUnit = sanitizeFilename(unitName);
    const prefix = options.filePrefix ? `${sanitizeFilename(options.filePrefix)}_` : '';
    await savePdfDoc(doc, `Kompilasi_RPH_${prefix}${cleanUnit}_Sesi_${tetapan.sesi || '2027'}.pdf`, popup);
  } catch (err) {
    if (!existingPopup) { try { popup?.close(); } catch {} }
    throw err;
  }
}

export async function exportRphAllUnitsPdf(unitsList, allRphs = [], tetapan = {}, options = {}, existingPopup = null) {
  const popup = existingPopup || prepareIframeDownloadPopup();
  try {
    const sesi = tetapan.sesi || SCHOOL_INFO.sesi;
    const minP = Math.max(1, Number(tetapan?.min_perjumpaan || SCHOOL_INFO.minPerjumpaan || 12));
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const cohortUpper = options.cohortLabel ? String(options.cohortLabel).toUpperCase() : '';

    const startY = await drawFormalHeader(
      doc,
      cohortUpper
        ? `KOMPILASI PENUH RPH & LAPORAN MINGGUAN (${cohortUpper})`
        : 'KOMPILASI PENUH RPH & LAPORAN MINGGUAN SEMUA UNIT',
      `SEMUA UNIT KOKURIKULUM · SESI PERSEKOLAHAN ${sesi} · JUMLAH RPH: ${allRphs.length}`,
      tetapan
    );

    const summaryBody = unitsList.map((u, idx) => {
      const uRphs = allRphs
        .filter((r) => r.Unit === u.nama)
        .sort((a, b) => Number(a.Perjumpaan) - Number(b.Perjumpaan));
      return [
        idx + 1,
        u.kategori,
        u.nama,
        `${uRphs.length} / ${minP}`,
        uRphs.length >= minP ? 'LENGKAP' : uRphs.length > 0 ? 'SEPARA' : 'TIADA',
      ];
    });

    autoTable(doc, {
      ...formalTableDefaults(),
      startY,
      margin: { left: 14, right: 14 },
      styles: { ...formalTableDefaults().styles, fontSize: 8.1, cellPadding: 2.0 },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 38 },
        2: { cellWidth: 'auto' },
        3: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
        4: { cellWidth: 24, halign: 'center', fontStyle: 'bold' },
      },
      head: [['Bil', 'Kategori', 'Unit Kokurikulum', 'Bil. RPH', `Status Min ${minP}`]],
      body: summaryBody,
    });

    for (const u of unitsList) {
      const uRphs = allRphs
        .filter((r) => r.Unit === u.nama)
        .sort((a, b) => Number(a.Perjumpaan) - Number(b.Perjumpaan));
      for (const rph of uRphs) {
        doc.addPage('a4', 'portrait');
        await renderRphOnCurrentPage(doc, rph, tetapan, options);
      }
    }

    const cohortSuffix = options.cohortLabel ? ` (${options.cohortLabel})` : '';
    const prefix = options.filePrefix ? `${sanitizeFilename(options.filePrefix)}_` : '';
    addPageFooters(doc, `Kompilasi Penuh RPH Semua Unit${cohortSuffix} · SK Subang Jaya (Sesi ${sesi})`);
    await savePdfDoc(doc, `Kompilasi_RPH_${prefix}Semua_Unit_SKSJ_${sesi}.pdf`, popup);
  } catch (err) {
    if (!existingPopup) { try { popup?.close(); } catch {} }
    throw err;
  }
}

/* ============================================================================
 * 2. REKOD KEHADIRAN (EKSPORT UNIT & EKSPORT PENUH HUJUNG TAHUN)
 * ============================================================================ */

async function renderAttendanceUnitPages(doc, unitName, sessions, matrixRows, tetapan, isFirstUnit = true, options = {}) {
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
  const cohortUpper = options.cohortLabel ? String(options.cohortLabel).toUpperCase() : '';

  const startY = await drawFormalHeader(
    doc,
    cohortUpper
      ? `REKOD KEHADIRAN ${cohortUpper} (MURID & GURU)`
      : 'REKOD KEHADIRAN KOKURIKULUM MURID & GURU',
    `UNIT: ${unitName}${cohortUpper ? ` · ${cohortUpper}` : ''} · SESI ${tetapan.sesi || SCHOOL_INFO.sesi} · PERJUMPAAN DILAKSANAKAN: ${sortedSessions.length}`,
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

  const pageH = doc.internal.pageSize.getHeight();
  let y = (doc.lastAutoTable?.finalY || 140) + 5;
  if (y > pageH - 14) {
    doc.addPage();
    y = 16;
  }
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

export async function exportAttendanceUnitPdf(
  unitName,
  sessions,
  matrixRows,
  tetapan = {},
  existingPopup = null,
  options = {}
) {
  const popup = existingPopup || prepareIframeDownloadPopup();
  try {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
    await renderAttendanceUnitPages(doc, unitName, sessions, matrixRows, tetapan, true, options);
    const cohortSuffix = options.cohortLabel ? ` (${options.cohortLabel})` : '';
    addPageFooters(doc, `Rekod Kehadiran Sesi ${tetapan.sesi || '2027'}${cohortSuffix} · ${unitName}`);
    const clean = sanitizeFilename(unitName);
    const prefix = options.filePrefix ? `${sanitizeFilename(options.filePrefix)}_` : '';
    await savePdfDoc(doc, `Kehadiran_${prefix}${clean}_${tetapan.sesi || '2027'}.pdf`, popup);
  } catch (err) {
    if (!existingPopup) { try { popup?.close(); } catch {} }
    throw err;
  }
}

export async function exportAttendanceFullYearPdf(
  unitsList,
  allSessions,
  allMatrixRows,
  tetapan = {},
  existingPopup = null,
  options = {}
) {
  const popup = existingPopup || prepareIframeDownloadPopup();
  try {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
    const minP = Math.max(1, Number(tetapan?.min_perjumpaan || SCHOOL_INFO.minPerjumpaan || 12));
    const cohortUpper = options.cohortLabel ? String(options.cohortLabel).toUpperCase() : '';

    // Muka Surat 1: Rumusan Kehadiran Penuh Hujung Tahun Semua 16 Unit
    const startY = await drawFormalHeader(
      doc,
      cohortUpper
        ? `RUMUSAN PENUH KEHADIRAN ${cohortUpper} HUJUNG TAHUN`
        : 'RUMUSAN PENUH KEHADIRAN KOKURIKULUM HUJUNG TAHUN',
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
      await renderAttendanceUnitPages(doc, u.nama, uSessions, uMatrix, tetapan, false, options);
    }

    const cohortSuffix = options.cohortLabel ? ` (${options.cohortLabel})` : '';
    const prefix = options.filePrefix ? `${sanitizeFilename(options.filePrefix)}_` : '';
    addPageFooters(doc, `Rekod Kehadiran Penuh Tahunan${cohortSuffix} · SK Subang Jaya (${tetapan.sesi || '2027'})`);
    await savePdfDoc(doc, `Kehadiran_Penuh_Koku_${prefix}SKSJ_${tetapan.sesi || '2027'}.pdf`, popup);
  } catch (err) {
    if (!existingPopup) { try { popup?.close(); } catch {} }
    throw err;
  }
}

/* ============================================================================
 * 3. LAPORAN AKTIVITI KOKURIKULUM (2-4 GAMBAR BERPROPORSI TEPAT + BASE64 ARKIB PK)
 * ============================================================================ */

async function renderLaporanAktivitiOnCurrentPage(doc, laporan, tetapan = {}, options = {}) {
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
    styles: {
      ...formalTableDefaults().styles,
      fontSize: 8.4,
      cellPadding: 2.0,
    },
    columnStyles: { 0: { cellWidth: 50, fontStyle: 'bold', fillColor: [244, 246, 249] } },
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

  // Grid Gambar (2 hingga 4 keping gambar — muat 1 muka surat OPR lengkap dengan tandatangan jika ruang mencukupi!)
  const images = Array.isArray(laporan.gambarList)
    ? laporan.gambarList
    : safeParseJsonArray(laporan.Gambar_JSON);
  const expectedCount = images.filter(Boolean).slice(0, 4).length;
  const resolvedImages = await resolveDriveImages(images);
  const rawEmbeddable = resolvedImages
    .filter((src) => typeof src === 'string' && src.startsWith('data:image/'))
    .slice(0, 4);

  const normalizedList = (await Promise.all(rawEmbeddable.map((src) => normalizeImageForJsPdf(src)))).filter(Boolean);
  let failedImageCount = Math.max(0, expectedCount - normalizedList.length);
  const pageH = doc.internal.pageSize.getHeight();
  const safeBottom = pageH - 14; // ruang footer di bawah
  const sigBlockH = 29; // ruang tandatangan DISEDIAKAN / DISAHKAN

  let curY = (doc.lastAutoTable?.finalY || 135) + 4.5;
  if (normalizedList.length > 0) {
    const cols = 2;
    const gap = 3.5;
    const boxW = (182 - gap) / cols;
    const totalRows = Math.ceil(normalizedList.length / cols);
    const defaultBoxH = normalizedList.length <= 2 ? 54 : 44;

    // Kira ketinggian kotak foto dinamik supaya 2-4 foto + blok tandatangan kekal 1 halaman (OPR sebenar!)
    const availForPhotosAndSig = safeBottom - curY - sigBlockH - 7;
    const maxBoxHForOnePage = Math.floor((availForPhotosAndSig - 5 - (totalRows - 1) * gap) / totalRows);
    let boxH = defaultBoxH;

    if (maxBoxHForOnePage >= 28) {
      boxH = Math.min(defaultBoxH, maxBoxHForOnePage);
    } else {
      // Hanya jika teks terlalu panjang hingga ruang foto <28mm, alihkan keseluruhan blok gambar + tandatangan ke halaman baharu bersama-sama
      const neededPhotoBlockH = 5 + totalRows * boxH + (totalRows - 1) * gap;
      if (curY + neededPhotoBlockH + sigBlockH + 4 > safeBottom) {
        doc.addPage();
        curY = 18;
      }
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(0, 0, 0);
    doc.text(`LAPORAN BERGAMBAR (${normalizedList.length} KEPING):`, 14, curY);
    curY += 2.8;

    const dimsList = await Promise.all(normalizedList.map((item) => getImageDimensions(item.dataUrl)));
    const aliasBase = options.aliasPrefix || `opr_${sanitizeFilename(laporan.ID || 'item').slice(0, 16)}`;

    normalizedList.forEach((imgObj, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = 14 + col * (boxW + gap);
      const y = curY + row * (boxH + gap);

      // Bingkai kemas berlatar putih
      doc.setFillColor(250, 250, 252);
      doc.setDrawColor(60, 60, 60);
      doc.setLineWidth(0.3);
      doc.rect(x, y, boxW, boxH, 'FD');

      const pad = 1.2;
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
        doc.addImage(imgObj.dataUrl, imgObj.format, offsetX, offsetY, drawW, drawH, `${aliasBase}_${idx}`, 'FAST');
      } catch {
        failedImageCount++;
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(7.5);
        doc.setTextColor(120, 120, 120);
        doc.text('Imej tidak dapat dimuatkan', x + boxW / 2, y + boxH / 2 + 1, { align: 'center' });
        doc.setTextColor(0, 0, 0);
      }
    });

    curY += totalRows * boxH + (totalRows - 1) * gap + 5;
  }

  if (expectedCount > 0 && failedImageCount > 0 && typeof options.onWarning === 'function') {
    options.onWarning(
      `${failedImageCount} daripada ${expectedCount} gambar Drive gagal dimuat turun buat sementara. PDF dijana dengan gambar yang tersedia sahaja.`,
      { missing: failedImageCount, expected: expectedCount }
    );
  }

  drawSignatureRow(
    doc,
    curY + 2,
    'DISEDIAKAN OLEH:',
    laporan.Disediakan_Oleh || 'GURU PENYELARAS',
    `Unit ${laporan.Unit || 'Kokurikulum'}, SK Subang Jaya`,
    'DISAHKAN OLEH:',
    tetapan.pk_koku || SCHOOL_INFO.pkKoku,
    'Penolong Kanan Kokurikulum, Sekolah Kebangsaan Subang Jaya'
  );
}

export async function exportLaporanAktivitiPdf(laporan, tetapan = {}, options = {}, existingPopup = null) {
  const popup = options.returnBase64 ? null : (existingPopup || prepareIframeDownloadPopup());
  try {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    await renderLaporanAktivitiOnCurrentPage(doc, laporan, tetapan, options);
    addPageFooters(doc, `Laporan Aktiviti Kokurikulum · ${laporan.Nama_Program || 'SKSJ'}`);

    if (options.returnBase64) {
      return doc
        .output('datauristring')
        .replace(/^data:application\/pdf;[^,]*base64,/, 'data:application/pdf;base64,');
    }
    const clean = sanitizeFilename(laporan.Nama_Program || 'Laporan_Aktiviti').slice(0, 45);
    await savePdfDoc(doc, `Laporan_Aktiviti_${clean}.pdf`, popup);
    return null;
  } catch (err) {
    if (!existingPopup) { try { popup?.close(); } catch {} }
    throw err;
  }
}

export async function exportLaporanAktivitiAllPdf(
  laporanList = [],
  tetapan = {},
  options = {},
  existingPopup = null
) {
  const isLegacyPopupArg = options && typeof options === 'object' && 'closed' in options;
  const resolvedOptions = isLegacyPopupArg ? {} : (options || {});
  const resolvedPopup = isLegacyPopupArg ? options : existingPopup;
  const popup = resolvedPopup || prepareIframeDownloadPopup();
  try {
    const sesi = tetapan.sesi || SCHOOL_INFO.sesi;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const startY = await drawFormalHeader(
      doc,
      'KOMPILASI LAPORAN AKTIVITI KOKURIKULUM (OPR)',
      `KESELURUHAN UNIT · SESI ${sesi} · JUMLAH LAPORAN: ${laporanList.length}`,
      tetapan
    );

    autoTable(doc, {
      ...formalTableDefaults(),
      startY,
      margin: { left: 14, right: 14 },
      styles: { ...formalTableDefaults().styles, fontSize: 8.0, cellPadding: 2.0 },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 23, halign: 'center' },
        2: { cellWidth: 'auto' },
        3: { cellWidth: 38 },
        4: { cellWidth: 26, halign: 'center' },
      },
      head: [['Bil', 'Tarikh', 'Nama Program / Aktiviti', 'Unit', 'Peringkat']],
      body:
        laporanList.length > 0
          ? laporanList.map((r, i) => [
              i + 1,
              formatTarikhDMY(r.Tarikh) || '-',
              r.Nama_Program || '-',
              r.Unit || '-',
              r.Peringkat || '-',
            ])
          : [['-', '-', 'Tiada laporan aktiviti direkodkan', '-', '-']],
    });

    let totalMissingImages = 0;
    let affectedReports = 0;
    for (let idx = 0; idx < laporanList.length; idx++) {
      const rec = laporanList[idx];
      doc.addPage('a4', 'portrait');
      await renderLaporanAktivitiOnCurrentPage(doc, rec, tetapan, {
        aliasPrefix: `opr_all_${idx}`,
        onWarning: (_msg, info) => {
          affectedReports++;
          totalMissingImages += Number(info?.missing || 1);
        },
      });
    }

    if (totalMissingImages > 0 && typeof resolvedOptions.onWarning === 'function') {
      resolvedOptions.onWarning(
        `${totalMissingImages} gambar Drive dalam ${affectedReports} laporan OPR gagal dimuat turun buat sementara. PDF kompilasi dijana dengan gambar yang tersedia sahaja.`
      );
    }

    addPageFooters(doc, `Kompilasi Laporan Aktiviti (OPR) · SK Subang Jaya (Sesi ${sesi})`);
    await savePdfDoc(doc, `Kompilasi_OPR_Semua_Unit_SKSJ_${sesi}.pdf`, popup);
  } catch (err) {
    if (!resolvedPopup) { try { popup?.close(); } catch {} }
    throw err;
  }
}

/* ============================================================================
 * 4. LAPORAN ANALISIS SWOT UNIT KOKURIKULUM (FORMAT LAPORAN RASMI BERSTRUKTUR)
 * ============================================================================ */

async function renderSwotOnCurrentPage(doc, swot, tetapan = {}) {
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
}

export async function exportSwotPdf(swot, tetapan = {}, existingPopup = null) {
  const popup = existingPopup || prepareIframeDownloadPopup();
  try {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const unitName = swot.Unit || 'Unit Kokurikulum';
    await renderSwotOnCurrentPage(doc, swot, tetapan);
    addPageFooters(doc, `Laporan Analisis SWOT · ${unitName} (${swot.Fasa || '-'})`);
    const clean = sanitizeFilename(swot.Unit || 'Unit');
    const cleanFasa = sanitizeFilename(swot.Fasa || '');
    await savePdfDoc(doc, `SWOT_${clean}_${cleanFasa}.pdf`, popup);
  } catch (err) {
    if (!existingPopup) { try { popup?.close(); } catch {} }
    throw err;
  }
}

export async function exportSwotAllUnitsPdf(swotList = [], tetapan = {}, scopeLabel = 'Semua_Unit', existingPopup = null) {
  const popup = existingPopup || prepareIframeDownloadPopup();
  try {
    const sesi = tetapan.sesi || SCHOOL_INFO.sesi;
    const sorted = [...swotList].sort((a, b) =>
      `${a.Unit || ''} ${a.Fasa || ''}`.localeCompare(`${b.Unit || ''} ${b.Fasa || ''}`)
    );
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const isAll = scopeLabel === 'Semua_Unit';

    const startY = await drawFormalHeader(
      doc,
      'KOMPILASI ANALISIS SWOT UNIT KOKURIKULUM',
      `${isAll ? 'SEMUA UNIT' : String(scopeLabel).toUpperCase()} · SESI ${sesi} · JUMLAH REKOD: ${sorted.length}`,
      tetapan
    );

    autoTable(doc, {
      ...formalTableDefaults(),
      startY,
      margin: { left: 14, right: 14 },
      styles: { ...formalTableDefaults().styles, fontSize: 8.1, cellPadding: 2.0 },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 50 },
        2: { cellWidth: 48 },
        3: { cellWidth: 24, halign: 'center' },
        4: { cellWidth: 'auto' },
      },
      head: [['Bil', 'Unit Kokurikulum', 'Fasa', 'Tarikh', 'Disediakan Oleh']],
      body:
        sorted.length > 0
          ? sorted.map((r, i) => [
              i + 1,
              r.Unit || '-',
              r.Fasa || '-',
              formatTarikhDMY(r.Tarikh) || '-',
              r.Disediakan_Oleh || '-',
            ])
          : [['-', 'Tiada rekod Analisis SWOT', '-', '-', '-']],
    });

    for (const swot of sorted) {
      doc.addPage('a4', 'portrait');
      await renderSwotOnCurrentPage(doc, swot, tetapan);
    }

    const cleanScope = sanitizeFilename(scopeLabel);
    addPageFooters(doc, `Kompilasi Analisis SWOT (${isAll ? 'Semua Unit' : scopeLabel}) · Sesi ${sesi}`);
    await savePdfDoc(doc, `Kompilasi_SWOT_${cleanScope}_${sesi}.pdf`, popup);
  } catch (err) {
    if (!existingPopup) { try { popup?.close(); } catch {} }
    throw err;
  }
}

/* ============================================================================
 * 5. LAPORAN PERTANDINGAN PERINGKAT SEKOLAH (SOKONG KUMPULAN 30+ MURID)
 * ============================================================================ */

async function renderPertandinganOnCurrentPage(doc, rec, tetapan = {}) {
  const startY = await drawFormalHeader(
    doc,
    'LAPORAN PERTANDINGAN KOKURIKULUM PERINGKAT SEKOLAH',
    `${rec.Nama_Pertandingan || ''} · ${formatTarikhBM(rec.Tarikh) || ''}`,
    tetapan
  );

  const pemenang = safeParseJsonArray(rec.Pemenang_JSON).filter(Boolean);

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
}

export async function exportPertandinganPdf(rec, tetapan = {}, existingPopup = null) {
  const popup = existingPopup || prepareIframeDownloadPopup();
  try {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    await renderPertandinganOnCurrentPage(doc, rec, tetapan);
    addPageFooters(doc, `Laporan Pertandingan Sekolah · ${rec.Nama_Pertandingan || ''}`);
    const clean = sanitizeFilename(rec.Nama_Pertandingan || 'Pertandingan').slice(0, 45);
    await savePdfDoc(doc, `Laporan_Pertandingan_${clean}.pdf`, popup);
  } catch (err) {
    if (!existingPopup) { try { popup?.close(); } catch {} }
    throw err;
  }
}

export async function exportPertandinganAllPdf(pertandinganList = [], tetapan = {}, existingPopup = null) {
  const popup = existingPopup || prepareIframeDownloadPopup();
  try {
    const sesi = tetapan.sesi || SCHOOL_INFO.sesi;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const startY = await drawFormalHeader(
      doc,
      'KOMPILASI LAPORAN PERTANDINGAN PERINGKAT SEKOLAH',
      `KESELURUHAN UNIT · SESI ${sesi} · JUMLAH PERTANDINGAN: ${pertandinganList.length}`,
      tetapan
    );

    autoTable(doc, {
      ...formalTableDefaults(),
      startY,
      margin: { left: 14, right: 14 },
      styles: { ...formalTableDefaults().styles, fontSize: 8.1, cellPadding: 2.0 },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 23, halign: 'center' },
        2: { cellWidth: 'auto' },
        3: { cellWidth: 38 },
        4: { cellWidth: 22, halign: 'center' },
      },
      head: [['Bil', 'Tarikh', 'Nama Pertandingan', 'Unit / Anjuran', 'Pemenang']],
      body:
        pertandinganList.length > 0
          ? pertandinganList.map((r, i) => [
              i + 1,
              formatTarikhDMY(r.Tarikh) || '-',
              r.Nama_Pertandingan || '-',
              r.Unit || r.Anjuran || '-',
              r.Jumlah_Pemenang || 0,
            ])
          : [['-', '-', 'Tiada rekod pertandingan direkodkan', '-', '-']],
    });

    for (const rec of pertandinganList) {
      doc.addPage('a4', 'portrait');
      await renderPertandinganOnCurrentPage(doc, rec, tetapan);
    }

    addPageFooters(doc, `Kompilasi Pertandingan Sekolah · SK Subang Jaya (Sesi ${sesi})`);
    await savePdfDoc(doc, `Kompilasi_Pertandingan_SKSJ_${sesi}.pdf`, popup);
  } catch (err) {
    if (!existingPopup) { try { popup?.close(); } catch {} }
    throw err;
  }
}

/* ============================================================================
 * 5B. REKOD DATA PENYERTAAN & PENCAPAIAN MURID (KESELURUHAN & INDIVIDU)
 * ============================================================================ */

export async function exportPenyertaanSinglePdf(rec, tetapan = {}, existingPopup = null) {
  const popup = existingPopup || prepareIframeDownloadPopup();
  try {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const sesi = tetapan.sesi || SCHOOL_INFO.sesi;
    const unitName = rec.Unit || 'Unit Kokurikulum';
    const tarikhDisp = formatTarikhBM(rec.Tarikh) || formatTarikhDMY(rec.Tarikh) || '-';

    const muridList = Array.isArray(rec.senaraiMurid)
      ? rec.senaraiMurid
      : safeParseJsonArray(rec.Senarai_Murid_JSON);

    const jenisLabel = rec.Jenis || (muridList.length > 1 ? 'Kumpulan' : 'Individu');
    const bilMurid = muridList.length || Number(rec.Bil_Murid || 0);
    const subtitle = [
      unitName,
      rec.Peringkat ? `PERINGKAT ${String(rec.Peringkat).toUpperCase()}` : '',
      `SESI ${sesi}`,
    ]
      .filter(Boolean)
      .join(' · ');

    const startY = await drawFormalHeader(
      doc,
      'LAPORAN PENYERTAAN & PENCAPAIAN MURID',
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

    const secAY = drawSectionHeading('A. MAKLUMAT PROGRAM & PENCAPAIAN', startY + 2);
    autoTable(doc, {
      ...formalTableDefaults(),
      startY: secAY,
      margin: { left: 14, right: 14 },
      columnStyles: {
        0: { cellWidth: 56, fontStyle: 'bold', fillColor: [244, 246, 249] },
        1: { cellWidth: 'auto' },
      },
      body: [
        ['NAMA PROGRAM / PERTANDINGAN', rec.Nama_Program || '-'],
        ['TARIKH', tarikhDisp],
        ['PERINGKAT', rec.Peringkat || '-'],
        ['PENCAPAIAN', rec.Pencapaian || '-'],
        ['UNIT KOKURIKULUM', unitName],
        ['ANJURAN', rec.Anjuran || '-'],
        ['JENIS & PENGLIBATAN', `${jenisLabel} (${bilMurid} orang murid)`],
        ['GURU PENGIRING / JURULATIH', rec.Guru_Pengiring || '-'],
        ['CATATAN', rec.Catatan || '-'],
      ],
    });

    const secBY = drawSectionHeading(
      `B. SENARAI MURID TERLIBAT (${muridList.length} ORANG)`,
      (doc.lastAutoTable?.finalY || 115) + 7
    );

    const studentRows = muridList.map((m, i) => [
      i + 1,
      m.nama || '-',
      m.kelas || '-',
      m.unit || unitName || '-',
    ]);

    autoTable(doc, {
      ...formalTableDefaults(),
      startY: secBY,
      margin: { left: 14, right: 14 },
      styles: { ...formalTableDefaults().styles, fontSize: 8.2, cellPadding: 2.0 },
      columnStyles: {
        0: { cellWidth: 11, halign: 'center' },
        1: { cellWidth: 'auto' },
        2: { cellWidth: 28 },
        3: { cellWidth: 46 },
      },
      head: [['Bil', 'Nama Murid', 'Kelas', 'Unit']],
      body: studentRows.length > 0 ? studentRows : [['-', 'Tiada rekod murid terlibat', '-', '-']],
    });

    drawSignatureRow(
      doc,
      (doc.lastAutoTable?.finalY || 180) + 12,
      'DISEDIAKAN OLEH:',
      rec.Guru_Pengiring || 'GURU PENGIRING',
      'Guru Pengiring / Jurulatih, SK Subang Jaya',
      'DISAHKAN OLEH:',
      tetapan.pk_koku || SCHOOL_INFO.pkKoku,
      'Penolong Kanan Kokurikulum, Sekolah Kebangsaan Subang Jaya'
    );

    addPageFooters(doc, `Laporan Penyertaan & Pencapaian · ${rec.Nama_Program || 'SKSJ'} (Sesi ${sesi})`);
    const clean = sanitizeFilename(rec.Nama_Program || 'Penyertaan').slice(0, 45);
    await savePdfDoc(doc, `Penyertaan_${clean}_${sesi}.pdf`, popup);
  } catch (err) {
    if (!existingPopup) { try { popup?.close(); } catch {} }
    throw err;
  }
}

export async function exportPenyertaanPdf(records = [], tetapan = {}, existingPopup = null) {
  const popup = existingPopup || prepareIframeDownloadPopup();
  try {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
    const sesi = tetapan.sesi || SCHOOL_INFO.sesi;

    let totalMurid = 0;
    const body = records.map((r, idx) => {
      const muridList = safeParseJsonArray(r.Senarai_Murid_JSON);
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
      'REKOD DATA PENYERTAAN & PENCAPAIAN MURID (KESELURUHAN)',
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

    addPageFooters(doc, `Rekod Penyertaan & Pencapaian Keseluruhan · SK Subang Jaya (Sesi ${sesi})`);
    await savePdfDoc(doc, `Data_Penyertaan_Keseluruhan_SKSJ_${sesi}.pdf`, popup);
  } catch (err) {
    if (!existingPopup) { try { popup?.close(); } catch {} }
    throw err;
  }
}

/* ============================================================================
 * 6. SENARAI AJK MURID & SENARAI NAMA MURID (BY CLASS / BY UNIT)
 * ============================================================================ */

async function renderAjkOnCurrentPage(doc, ajkRec, tetapan = {}) {
  const startY = await drawFormalHeader(
    doc,
    'SENARAI AHLI JAWATANKUASA (AJK) MURID',
    `UNIT: ${ajkRec.Unit || ''} · SESI PERSEKOLAHAN ${ajkRec.Sesi || tetapan.sesi || '2027'}`,
    tetapan
  );

  const rows = safeParseJsonArray(ajkRec.Senarai_AJK_JSON).filter(Boolean);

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
    body:
      rows.length > 0
        ? rows.map((r, i) => [
            i + 1,
            r.jawatan || '-',
            r.nama || '-',
            r.nama === '-' ? '-' : r.kelas || '-',
          ])
        : [['-', '-', 'Tiada rekod AJK direkodkan', '-']],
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
}

export async function exportAjkPdf(ajkRec, tetapan = {}, existingPopup = null) {
  const popup = existingPopup || prepareIframeDownloadPopup();
  try {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    await renderAjkOnCurrentPage(doc, ajkRec, tetapan);
    addPageFooters(doc, `AJK Murid Sesi ${ajkRec.Sesi || '2027'} · ${ajkRec.Unit || ''}`);
    const clean = sanitizeFilename(ajkRec.Unit || 'Unit');
    await savePdfDoc(doc, `AJK_Murid_${clean}_${ajkRec.Sesi || '2027'}.pdf`, popup);
  } catch (err) {
    if (!existingPopup) { try { popup?.close(); } catch {} }
    throw err;
  }
}

function buildAjkMapForSesi(ajkList = [], sesi = '') {
  const targetSesi = String(sesi || '').trim();
  const filtered = targetSesi
    ? ajkList.filter((r) => !String(r.Sesi || '').trim() || String(r.Sesi).trim() === targetSesi)
    : ajkList;
  const source = filtered.length > 0 ? filtered : ajkList;
  return new Map(source.map((r) => [r.Unit, r]));
}

export async function exportAjkAllUnitsPdf(unitsList, ajkList = [], tetapan = {}, existingPopup = null) {
  const popup = existingPopup || prepareIframeDownloadPopup();
  try {
    const sesi = tetapan.sesi || SCHOOL_INFO.sesi;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const ajkByUnit = buildAjkMapForSesi(ajkList, sesi);
    const filledCount = unitsList.filter((u) => ajkByUnit.has(u.nama)).length;

    const startY = await drawFormalHeader(
      doc,
      'KOMPILASI SENARAI AJK MURID SEMUA UNIT',
      `SEMUA UNIT KOKURIKULUM · SESI PERSEKOLAHAN ${sesi} · ${filledCount} / ${unitsList.length} UNIT`,
      tetapan
    );

    const summaryBody = unitsList.map((u, idx) => {
      const rec = ajkByUnit.get(u.nama);
      let count = 0;
      if (rec) {
        const parsed = safeParseJsonArray(rec.Senarai_AJK_JSON);
        count = parsed.filter(isAjkAppointed).length;
      }
      return [
        idx + 1,
        u.kategori,
        u.nama,
        rec ? `${count} murid` : '-',
        rec?.Disediakan_Oleh || '-',
        rec ? 'DIISI' : 'BELUM',
      ];
    });

    autoTable(doc, {
      ...formalTableDefaults(),
      startY,
      margin: { left: 14, right: 14 },
      styles: { ...formalTableDefaults().styles, fontSize: 8.0, cellPadding: 2.0 },
      columnStyles: {
        0: { cellWidth: 9, halign: 'center' },
        1: { cellWidth: 34 },
        2: { cellWidth: 'auto' },
        3: { cellWidth: 20, halign: 'center' },
        4: { cellWidth: 42 },
        5: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
      },
      head: [['Bil', 'Kategori', 'Unit Kokurikulum', 'Dilantik', 'Guru Penasihat', 'Status']],
      body: summaryBody,
    });

    for (const u of unitsList) {
      const rec = ajkByUnit.get(u.nama);
      if (!rec) continue;
      doc.addPage('a4', 'portrait');
      await renderAjkOnCurrentPage(doc, rec, tetapan);
    }

    addPageFooters(doc, `Kompilasi AJK Murid Semua Unit · SK Subang Jaya (Sesi ${sesi})`);
    await savePdfDoc(doc, `Kompilasi_AJK_Semua_Unit_SKSJ_${sesi}.pdf`, popup);
  } catch (err) {
    if (!existingPopup) { try { popup?.close(); } catch {} }
    throw err;
  }
}

/* ============================================================================
 * 6B. CARTA ORGANISASI JAWATANKUASA MURID (PDF VEKTOR BERHIERARKI)
 * ============================================================================ */

function drawOrgNodeBox(doc, x, y, w, h, role, entry, variant = 'default') {
  const filled = isAjkAppointed(entry);
  const cx = x + w / 2;

  const palette = {
    chair: {
      fill: [253, 242, 243],
      border: [169, 29, 38],
      badgeBg: [169, 29, 38],
      badgeTxt: [255, 255, 255],
      nameTxt: [15, 23, 42],
      subTxt: [100, 116, 139],
    },
    vice: {
      fill: [15, 23, 42],
      border: [15, 23, 42],
      badgeBg: [242, 193, 78],
      badgeTxt: [15, 23, 42],
      nameTxt: [255, 255, 255],
      subTxt: [203, 213, 225],
    },
    officer: {
      fill: [254, 252, 245],
      border: [212, 160, 23],
      badgeBg: [254, 243, 199],
      badgeTxt: [146, 101, 10],
      nameTxt: [15, 23, 42],
      subTxt: [100, 116, 139],
    },
    subofficer: {
      fill: [255, 255, 255],
      border: [203, 213, 225],
      badgeBg: [241, 245, 249],
      badgeTxt: [51, 65, 85],
      nameTxt: [15, 23, 42],
      subTxt: [100, 116, 139],
    },
    member: {
      fill: [255, 255, 255],
      border: [199, 210, 254],
      badgeBg: [238, 242, 255],
      badgeTxt: [67, 56, 202],
      nameTxt: [15, 23, 42],
      subTxt: [100, 116, 139],
    },
  };

  const p = filled
    ? palette[variant] || palette.subofficer
    : {
        fill: [248, 250, 252],
        border: [203, 213, 225],
        badgeBg: [226, 232, 240],
        badgeTxt: [71, 85, 105],
        nameTxt: [148, 163, 184],
        subTxt: [148, 163, 184],
      };

  // Card box
  doc.setFillColor(...p.fill);
  doc.setDrawColor(...p.border);
  doc.setLineWidth(filled && (variant === 'chair' || variant === 'vice') ? 0.55 : 0.35);
  if (!filled) {
    doc.setLineDashPattern([1.6, 1.4], 0);
  }
  doc.roundedRect(x, y, w, h, 2.4, 2.4, 'FD');
  if (!filled) {
    doc.setLineDashPattern([], 0);
  }

  // Role pill badge
  const roleLabel = String(role || '').toUpperCase();
  doc.setFont('helvetica', 'bold');
  let badgeFs = 6.7;
  doc.setFontSize(badgeFs);
  const maxPillW = w - 6;
  while (doc.getTextWidth(roleLabel) + 7 > maxPillW && badgeFs > 5.5) {
    badgeFs -= 0.25;
    doc.setFontSize(badgeFs);
  }
  const pillW = Math.min(maxPillW, doc.getTextWidth(roleLabel) + 7);
  const pillH = 4.6;
  const pillX = cx - pillW / 2;
  const pillY = y + 2.3;

  doc.setFillColor(...p.badgeBg);
  doc.roundedRect(pillX, pillY, pillW, pillH, 2.2, 2.2, 'F');
  doc.setTextColor(...p.badgeTxt);
  doc.text(roleLabel, cx, pillY + 3.25, { align: 'center' });

  // Student name (auto-fit up to 2 lines)
  const displayName = filled ? String(entry.nama || '').trim().toUpperCase() : '—';
  const maxNameW = w - 6.5;
  doc.setFont('helvetica', filled ? 'bold' : 'normal');
  doc.setTextColor(...p.nameTxt);

  let nameFs = 8.4;
  doc.setFontSize(nameFs);
  let lines = doc.splitTextToSize(displayName, maxNameW);
  while (lines.length > 2 && nameFs > 6.2) {
    nameFs -= 0.3;
    doc.setFontSize(nameFs);
    lines = doc.splitTextToSize(displayName, maxNameW);
  }
  if (lines.length === 2 && nameFs > 7.4) {
    nameFs = 7.4;
    doc.setFontSize(nameFs);
    lines = doc.splitTextToSize(displayName, maxNameW);
  }
  if (lines.length > 2) {
    lines = [lines[0], `${lines[1].slice(0, -1)}…`];
  }

  if (lines.length === 1) {
    doc.text(lines[0], cx, y + 13.4, { align: 'center' });
  } else {
    doc.text(lines[0], cx, y + 11.4, { align: 'center' });
    doc.text(lines[1], cx, y + 14.8, { align: 'center' });
  }

  // Class / subtitle line
  const subLine = filled ? entry.kelas || '-' : 'Tiada lantikan';
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.3);
  doc.setTextColor(...p.subTxt);
  doc.text(subLine, cx, y + h - 3.0, { align: 'center' });
}

async function renderCartaOrganisasiPages(doc, ajkRec, tetapan = {}, selectedYear = 'semua', startOnNewPage = false) {
  const sesi = ajkRec.Sesi || tetapan.sesi || SCHOOL_INFO.sesi;
  const unitName = ajkRec.Unit || 'Unit Kokurikulum';
  const kategori = ajkRec.Kategori || getUnitMeta(unitName)?.kategori || 'Kokurikulum';

  const list = Array.isArray(ajkRec.rows)
    ? ajkRec.rows
    : safeParseJsonArray(ajkRec.Senarai_AJK_JSON);

  const byKey = buildAjkMapByKey(list);

  const yearsToRender = selectedYear === 'semua' ? ['6', '5', '4'] : [String(selectedYear)];

  for (let idx = 0; idx < yearsToRender.length; idx++) {
    const yr = yearsToRender[idx];
    if (startOnNewPage || idx > 0) doc.addPage('a4', 'portrait');

    const pengerusi = byKey[`PENGERUSI${yr}`];
    const naibPengerusi = byKey[`NAIBPENGERUSI${yr}`];
    const setiausaha = byKey[`SETIAUSAHA${yr}`];
    const naibSetiausaha = byKey[`NAIBSETIAUSAHA${yr}`];
    const bendahari = byKey[`BENDAHARI${yr}`];
    const naibBendahari = byKey[`NAIBBENDAHARI${yr}`];
    const ajk1 = byKey[`AJK1${yr}`];
    const ajk2 = byKey[`AJK2${yr}`];

    const activeCount = [
      pengerusi,
      naibPengerusi,
      setiausaha,
      naibSetiausaha,
      bendahari,
      naibBendahari,
      ajk1,
      ajk2,
    ].filter(isAjkAppointed).length;

    const startY = await drawFormalHeader(
      doc,
      'CARTA ORGANISASI JAWATANKUASA MURID',
      `UNIT: ${unitName} · JAWATANKUASA TAHUN ${yr} · SESI ${sesi}`,
      tetapan
    );

    // Meta strip
    const metaY = startY + 1.5;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.roundedRect(14, metaY, 182, 9.5, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(51, 65, 85);
    const guruText = ajkRec.Disediakan_Oleh ? `   |   Guru Penasihat: ${ajkRec.Disediakan_Oleh}` : '';
    drawFittedLeftText(doc, `Kategori: ${kategori}${guruText}`, 18, metaY + 6.0, 8.0, 6.4, 134);

    doc.setFontSize(8.0);
    doc.setTextColor(169, 29, 38);
    doc.text(`Dilantik: ${activeCount} / 8 Jawatan`, 192, metaY + 6.0, { align: 'right' });

    // Org chart container card
    const boxTop = metaY + 13;
    const boxH = 183;
    doc.setFillColor(250, 251, 253);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.roundedRect(14, boxTop, 182, boxH, 3, 3, 'FD');

    // Container header strip
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(14.2, boxTop + 0.2, 181.6, 9.3, 2.8, 2.8, 'F');
    doc.rect(14.2, boxTop + 6, 181.6, 3.5, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(14, boxTop + 9.5, 196, boxTop + 9.5);
    // Re-stroke outer container border cleanly on top
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.roundedRect(14, boxTop, 182, boxH, 3, 3, 'S');

    // Accent dot + Year label
    doc.setFillColor(169, 29, 38);
    doc.circle(20, boxTop + 4.8, 1.3, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(15, 23, 42);
    doc.text(`Jawatankuasa Tahun ${yr}`, 23.5, boxTop + 6.0);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(100, 116, 139);
    doc.text(`${activeCount} / 8 dilantik`, 192, boxTop + 5.9, { align: 'right' });

    // Org chart geometry
    const cx = 105;
    const topW = 96;
    const topX = cx - topW / 2;
    const colW = 82;
    const leftX = 18.5;
    const rightX = 109.5;
    const cxL = leftX + colW / 2;
    const cxR = rightX + colW / 2;
    const cardH = 23;

    const y1 = boxTop + 14.5; // Pengerusi
    const y2 = y1 + cardH + 8; // Naib Pengerusi
    const yT1 = y2 + cardH + 7; // Horizontal T-bar for Level 3
    const y3a = yT1 + 6; // Setiausaha | Bendahari
    const y3b = y3a + cardH + 7; // Naib Setiausaha | Naib Bendahari
    const yT2 = y3b + cardH + 10; // Horizontal T-bar for Level 4
    const y4 = yT2 + 6; // AJK 1 | AJK 2

    // Connector lines (crisp hierarchy trunk & branches)
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.5);
    doc.line(cx, y1 + cardH, cx, y2);
    doc.line(cx, y2 + cardH, cx, yT1);
    doc.line(cxL, yT1, cxR, yT1);
    doc.line(cxL, yT1, cxL, y3a);
    doc.line(cxR, yT1, cxR, y3a);
    doc.line(cxL, y3a + cardH, cxL, y3b);
    doc.line(cxR, y3a + cardH, cxR, y3b);
    doc.line(cx, yT1, cx, yT2);
    doc.line(cxL, yT2, cxR, yT2);
    doc.line(cxL, yT2, cxL, y4);
    doc.line(cxR, yT2, cxR, y4);

    // Draw Org Nodes
    drawOrgNodeBox(doc, topX, y1, topW, cardH, `Pengerusi Tahun ${yr}`, pengerusi, 'chair');
    drawOrgNodeBox(doc, topX, y2, topW, cardH, `Naib Pengerusi Tahun ${yr}`, naibPengerusi, 'vice');
    drawOrgNodeBox(doc, leftX, y3a, colW, cardH, `Setiausaha Tahun ${yr}`, setiausaha, 'officer');
    drawOrgNodeBox(doc, leftX, y3b, colW, cardH, `Naib Setiausaha Tahun ${yr}`, naibSetiausaha, 'subofficer');
    drawOrgNodeBox(doc, rightX, y3a, colW, cardH, `Bendahari Tahun ${yr}`, bendahari, 'officer');
    drawOrgNodeBox(doc, rightX, y3b, colW, cardH, `Naib Bendahari Tahun ${yr}`, naibBendahari, 'subofficer');
    drawOrgNodeBox(doc, leftX, y4, colW, cardH, `Ahli Jawatankuasa Tahun ${yr} (1)`, ajk1, 'member');
    drawOrgNodeBox(doc, rightX, y4, colW, cardH, `Ahli Jawatankuasa Tahun ${yr} (2)`, ajk2, 'member');

    // Signatures at bottom of page
    drawSignatureRow(
      doc,
      boxTop + boxH + 10,
      'DISEDIAKAN OLEH:',
      ajkRec.Disediakan_Oleh || 'GURU PENASIHAT',
      `Guru Penasihat ${unitName}, SK Subang Jaya`,
      'DISAHKAN OLEH:',
      tetapan.pk_koku || SCHOOL_INFO.pkKoku,
      'Penolong Kanan Kokurikulum, Sekolah Kebangsaan Subang Jaya'
    );
  }
}

export async function exportCartaOrganisasiPdf(ajkRec, tetapan = {}, selectedYear = 'semua', existingPopup = null) {
  const popup = existingPopup || prepareIframeDownloadPopup();
  try {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const sesi = ajkRec.Sesi || tetapan.sesi || SCHOOL_INFO.sesi;
    const unitName = ajkRec.Unit || 'Unit Kokurikulum';
    await renderCartaOrganisasiPages(doc, ajkRec, tetapan, selectedYear, false);
    addPageFooters(doc, `Carta Organisasi AJK Murid Sesi ${sesi} · ${unitName}`);
    const clean = sanitizeFilename(unitName);
    const suffix = selectedYear === 'semua' ? '' : `_Tahun${selectedYear}`;
    await savePdfDoc(doc, `Carta_Organisasi_${clean}${suffix}_${sesi}.pdf`, popup);
  } catch (err) {
    if (!existingPopup) { try { popup?.close(); } catch {} }
    throw err;
  }
}

export async function exportCartaOrganisasiAllUnitsPdf(unitsList, ajkList = [], tetapan = {}, existingPopup = null) {
  const popup = existingPopup || prepareIframeDownloadPopup();
  try {
    const sesi = tetapan.sesi || SCHOOL_INFO.sesi;
    const ajkByUnit = buildAjkMapForSesi(ajkList, sesi);
    const ordered = unitsList.map((u) => ajkByUnit.get(u.nama)).filter(Boolean);
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });

    if (ordered.length === 0) {
      await drawFormalHeader(
        doc,
        'KOMPILASI CARTA ORGANISASI AJK MURID',
        `SEMUA UNIT · SESI ${sesi} · TIADA REKOD`,
        tetapan
      );
    } else {
      for (let i = 0; i < ordered.length; i++) {
        await renderCartaOrganisasiPages(doc, ordered[i], tetapan, 'semua', i > 0);
      }
    }

    addPageFooters(doc, `Kompilasi Carta Organisasi Semua Unit · SK Subang Jaya (Sesi ${sesi})`);
    await savePdfDoc(doc, `Kompilasi_Carta_Organisasi_Semua_Unit_SKSJ_${sesi}.pdf`, popup);
  } catch (err) {
    if (!existingPopup) { try { popup?.close(); } catch {} }
    throw err;
  }
}

export async function exportStudentListPdf(title, subtitle, students, tetapan = {}, mode = 'unit', existingPopup = null) {
  const popup = existingPopup || prepareIframeDownloadPopup();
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
    if (!existingPopup) { try { popup?.close(); } catch {} }
    throw err;
  }
}

export async function exportStudentListAllUnitsPdf(unitsList, students = [], tetapan = {}, options = {}, existingPopup = null) {
  const popup = existingPopup || prepareIframeDownloadPopup();
  try {
    const sesi = tetapan.sesi || SCHOOL_INFO.sesi;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const cohortUpper = options.cohortLabel ? String(options.cohortLabel).toUpperCase() : '';

    const startY = await drawFormalHeader(
      doc,
      cohortUpper
        ? `SENARAI AHLI ${cohortUpper} MENGIKUT SEMUA UNIT`
        : 'SENARAI AHLI KOKURIKULUM MENGIKUT SEMUA UNIT',
      `SEMUA ${unitsList.length} UNIT · SESI PERSEKOLAHAN ${sesi} · JUMLAH MURID AKTIF: ${students.length}`,
      tetapan
    );

    const summaryBody = unitsList.map((u, idx) => {
      const members = students.filter((m) => isStudentInUnit(m, u.nama));
      const lelaki = members.filter((m) => m.Jantina === 'L').length;
      const perempuan = members.filter((m) => m.Jantina === 'P').length;
      return [idx + 1, u.kategori, u.nama, lelaki, perempuan, members.length];
    });

    autoTable(doc, {
      ...formalTableDefaults(),
      startY,
      margin: { left: 14, right: 14 },
      styles: { ...formalTableDefaults().styles, fontSize: 8.1, cellPadding: 2.0 },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 38 },
        2: { cellWidth: 'auto' },
        3: { cellWidth: 16, halign: 'center' },
        4: { cellWidth: 16, halign: 'center' },
        5: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
      },
      head: [['Bil', 'Kategori', 'Unit Kokurikulum', 'L', 'P', 'Jumlah']],
      body: summaryBody,
    });

    for (const u of unitsList) {
      const members = students
        .filter((m) => isStudentInUnit(m, u.nama))
        .sort((a, b) => `${a.Kelas || ''} ${a.Nama || ''}`.localeCompare(`${b.Kelas || ''} ${b.Nama || ''}`));

      doc.addPage('a4', 'portrait');
      const uStartY = await drawFormalHeader(
        doc,
        cohortUpper
          ? `SENARAI NAMA AHLI UNIT (${cohortUpper})`
          : 'SENARAI NAMA AHLI UNIT KOKURIKULUM',
        `${u.nama} (${u.kategori}) · SESI ${sesi} · ${members.length} MURID`,
        tetapan
      );

      autoTable(doc, {
        ...formalTableDefaults(),
        startY: uStartY,
        margin: { left: 12, right: 12 },
        styles: { ...formalTableDefaults().styles, fontSize: 7.8, cellPadding: 1.55 },
        columnStyles: {
          0: { cellWidth: 10, halign: 'center' },
          2: { cellWidth: 26 },
          3: { cellWidth: 9, halign: 'center' },
          4: { cellWidth: 40 },
        },
        head: [['Bil', 'Nama Murid', 'Kelas', 'J', 'Catatan / Tandatangan']],
        body:
          members.length > 0
            ? members.map((m, i) => [i + 1, m.Nama || '', m.Kelas || '', m.Jantina || '', ''])
            : [['-', 'Tiada ahli didaftarkan', '-', '-', '-']],
      });

      drawSignatureRow(
        doc,
        (doc.lastAutoTable?.finalY || 160) + 8,
        'DISEDIAKAN OLEH:',
        `GURU PENASIHAT ${String(u.nama).toUpperCase()}`,
        `Unit ${u.nama}, SK Subang Jaya`,
        'DISAHKAN OLEH:',
        tetapan.pk_koku || SCHOOL_INFO.pkKoku,
        'Penolong Kanan Kokurikulum, Sekolah Kebangsaan Subang Jaya'
      );
    }

    const cohortSuffix = options.cohortLabel ? ` (${options.cohortLabel})` : '';
    const prefix = options.filePrefix ? `${sanitizeFilename(options.filePrefix)}_` : '';
    addPageFooters(doc, `Senarai Ahli Semua ${unitsList.length} Unit${cohortSuffix} · SK Subang Jaya (Sesi ${sesi})`);
    await savePdfDoc(doc, `Senarai_Ahli_${prefix}Semua_Unit_SKSJ_${sesi}.pdf`, popup);
  } catch (err) {
    if (!existingPopup) { try { popup?.close(); } catch {} }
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
  const str = sanitizePdfText(text);
  if (!charSpace) {
    doc.text(str, cx, y, { align: 'center' });
    return;
  }
  let effectiveCharSpace = charSpace;
  const calcWidth = (cs = effectiveCharSpace) =>
    doc.getTextWidth(str) + Math.max(0, str.length - 1) * cs;
  if (maxWidth > 0) {
    let curSize = doc.getFontSize();
    while (calcWidth() > maxWidth && curSize > 6.8) {
      curSize -= 0.3;
      doc.setFontSize(curSize);
    }
    if (calcWidth() > maxWidth && str.length > 1) {
      const baseW = doc.getTextWidth(str);
      effectiveCharSpace = Math.max(0, (maxWidth - baseW) / (str.length - 1));
    }
  }
  const totalWidth = calcWidth(effectiveCharSpace);
  doc.text(str, cx - totalWidth / 2, y, { charSpace: effectiveCharSpace });
}

function drawOneE1CertificatePage(doc, bgDataUrl, item, tetapan, gbSignUrl, gbSignDims = null) {
  // Exact A4 Landscape (297mm x 210mm) — coordinates mapped 1:1 from ArtCraft SVG (1754 x 1240)
  const PW = 297;
  const PH = 210;
  const CX = PW / 2;

  // Guna alias 'esijil_e1_bg' supaya 30+ helaian sijil berkongsi 1 XObject latar tunggal dalam PDF!
  doc.addImage(bgDataUrl, 'JPEG', 0, 0, PW, PH, 'esijil_e1_bg', 'FAST');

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

  // 3. Nama Murid (AUTO-FIT + balut 2 baris jika sangat panjang >80 aksara agar tidak melimpah bingkai emas!)
  const studentName = sanitizePdfText(String(item.nama || '').trim().toUpperCase());
  doc.setFont('times', 'bold');
  doc.setTextColor(11, 34, 70);
  let nameFontSize = 21;
  doc.setFontSize(nameFontSize);
  const maxNameWidth = 220; // mm safe horizontal space inside gold frame
  while (doc.getTextWidth(studentName) > maxNameWidth && nameFontSize > 11.5) {
    nameFontSize -= 0.5;
    doc.setFontSize(nameFontSize);
  }
  if (doc.getTextWidth(studentName) > maxNameWidth) {
    const nameLines = doc.splitTextToSize(studentName, maxNameWidth).slice(0, 2);
    doc.text(nameLines, CX, 91.5, { align: 'center', lineHeightFactor: 1.15 });
  } else {
    doc.text(studentName, CX, 95.0, { align: 'center' });
  }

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

  // 6. Riben Pil Pencapaian Biru Navy + Bingkai Emas (ukur lebar sebenar teks jsPDF!)
  const achievementText = sanitizePdfText(String(item.pencapaian || 'TEMPAT PERTAMA').toUpperCase());
  doc.setFont('helvetica', 'bold');
  let pillFont = 11.4;
  doc.setFontSize(pillFont);
  const measuredPillW = doc.getTextWidth(achievementText) + 22;
  const pillW = Math.min(204, Math.max(106, measuredPillW));
  const pillH = 10.6;
  const pillX = CX - pillW / 2;
  const pillY = 118.0;

  doc.setFillColor(12, 37, 78);
  doc.setDrawColor(216, 165, 56);
  doc.setLineWidth(0.65);
  doc.roundedRect(pillX, pillY, pillW, pillH, 5.2, 5.2, 'FD');

  while (doc.getTextWidth(achievementText) > pillW - 10 && pillFont > 7.2) {
    pillFont -= 0.4;
    doc.setFontSize(pillFont);
  }
  doc.setTextColor(255, 243, 189);
  doc.text(achievementText, CX, pillY + 6.9, { align: 'center' });

  // 7. Nama Program / Pertandingan (auto-fit + balut 2 baris jika terlalu panjang)
  const eventTitle = sanitizePdfText(String(item.program || '').toUpperCase());
  doc.setFont('times', 'bold');
  let evFont = 13;
  doc.setFontSize(evFont);
  while (doc.getTextWidth(eventTitle) > 224 && evFont > 9.5) {
    evFont -= 0.4;
    doc.setFontSize(evFont);
  }
  doc.setTextColor(11, 34, 70);
  if (doc.getTextWidth(eventTitle) > 224) {
    const evLines = doc.splitTextToSize(eventTitle, 224).slice(0, 2);
    doc.text(evLines, CX, 137.4, { align: 'center', lineHeightFactor: 1.12 });
  } else {
    doc.text(eventTitle, CX, 139.6, { align: 'center' });
  }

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
      const boxW = 44;
      const boxH = 17;
      let drawW = boxW;
      let drawH = boxH;
      if (gbSignDims && gbSignDims.width > 0 && gbSignDims.height > 0) {
        const aspect = gbSignDims.width / gbSignDims.height;
        if (aspect > boxW / boxH) {
          drawW = boxW;
          drawH = boxW / aspect;
        } else {
          drawH = boxH;
          drawW = boxH * aspect;
        }
      }
      const sigFormat = gbSignUrl.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(gbSignUrl, sigFormat, sigX - drawW / 2, 155 + (boxH - drawH) / 2, drawW, drawH, 'gb_sign', 'FAST');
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
export async function exportESijilBatch(recipients, meta = {}, tetapan = {}, existingPopup = null) {
  if (!recipients || recipients.length === 0) {
    throw new Error('Tiada senarai penerima sijil untuk dijana.');
  }

  const popup = existingPopup || prepareIframeDownloadPopup();
  try {
    const bgDataUrl = await getE1BgDataUrl();
    const gbSignUrl = Object.prototype.hasOwnProperty.call(tetapan || {}, 'gb_signature_dataurl')
      ? String(tetapan.gb_signature_dataurl || '').trim()
      : getGbSignatureDataUrl();
    const gbSignDims = gbSignUrl ? await getImageDimensions(gbSignUrl) : null;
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
      drawOneE1CertificatePage(doc, bgDataUrl, item, tetapan, gbSignUrl, gbSignDims);
    });
    await savePdfDoc(doc, `ESijil_${safeBase}_${enriched.length}murid.pdf`, popup);
  } catch (err) {
    if (!existingPopup) { try { popup?.close(); } catch {} }
    throw err;
  }
}
