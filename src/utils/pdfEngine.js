import { prepareIframeDownloadPopup } from './downloadHelper';

/**
 * Pembalut muatan dinamik (lazy) untuk enjin PDF (jsPDF + jspdf-autotable).
 * Mengurangkan saiz muatan awal portal secara drastik sambil membuka tetingkap
 * muat turun Google Sites iframe secara SEGERAK sebelum import() agar tidak disekat pelayar.
 */
async function runLazyPdf(fnName, existingPopup, skipPopup, invoke) {
  const popup = skipPopup ? null : (existingPopup || prepareIframeDownloadPopup());
  try {
    const mod = await import('./pdfEngineImpl');
    return await invoke(mod[fnName], popup);
  } catch (err) {
    if (!skipPopup && !existingPopup) {
      try {
        popup?.close();
      } catch {}
    }
    throw err;
  }
}

export function exportRphSinglePdf(rph, tetapan = {}, options = {}, existingPopup = null) {
  return runLazyPdf('exportRphSinglePdf', existingPopup, false, (fn, popup) =>
    fn(rph, tetapan, options, popup)
  );
}

export function exportRphCompilationPdf(unitName, rphList, tetapan = {}, options = {}, existingPopup = null) {
  return runLazyPdf('exportRphCompilationPdf', existingPopup, false, (fn, popup) =>
    fn(unitName, rphList, tetapan, options, popup)
  );
}

export function exportRphAllUnitsPdf(unitsList, allRphs = [], tetapan = {}, options = {}, existingPopup = null) {
  return runLazyPdf('exportRphAllUnitsPdf', existingPopup, false, (fn, popup) =>
    fn(unitsList, allRphs, tetapan, options, popup)
  );
}

export function exportAttendanceUnitPdf(
  unitName,
  sessions,
  matrixRows,
  tetapan = {},
  existingPopup = null,
  options = {}
) {
  return runLazyPdf('exportAttendanceUnitPdf', existingPopup, false, (fn, popup) =>
    fn(unitName, sessions, matrixRows, tetapan, popup, options)
  );
}

export function exportAttendanceFullYearPdf(
  unitsList,
  allSessions,
  allMatrixRows,
  tetapan = {},
  existingPopup = null,
  options = {}
) {
  return runLazyPdf('exportAttendanceFullYearPdf', existingPopup, false, (fn, popup) =>
    fn(unitsList, allSessions, allMatrixRows, tetapan, popup, options)
  );
}

export function exportLaporanAktivitiPdf(laporan, tetapan = {}, options = {}, existingPopup = null) {
  return runLazyPdf('exportLaporanAktivitiPdf', existingPopup, Boolean(options?.returnBase64), (fn, popup) =>
    fn(laporan, tetapan, options, popup)
  );
}

export function exportLaporanAktivitiAllPdf(
  laporanList = [],
  tetapan = {},
  options = {},
  existingPopup = null
) {
  const isLegacyPopupArg = options && typeof options === 'object' && 'closed' in options;
  const resolvedOptions = isLegacyPopupArg ? {} : (options || {});
  const resolvedPopup = isLegacyPopupArg ? options : existingPopup;
  return runLazyPdf('exportLaporanAktivitiAllPdf', resolvedPopup, false, (fn, popup) =>
    fn(laporanList, tetapan, resolvedOptions, popup)
  );
}

export function exportSwotPdf(swot, tetapan = {}, existingPopup = null) {
  return runLazyPdf('exportSwotPdf', existingPopup, false, (fn, popup) =>
    fn(swot, tetapan, popup)
  );
}

export function exportSwotAllUnitsPdf(swotList = [], tetapan = {}, scopeLabel = 'Semua_Unit', existingPopup = null) {
  return runLazyPdf('exportSwotAllUnitsPdf', existingPopup, false, (fn, popup) =>
    fn(swotList, tetapan, scopeLabel, popup)
  );
}

export function exportPertandinganPdf(rec, tetapan = {}, existingPopup = null) {
  return runLazyPdf('exportPertandinganPdf', existingPopup, false, (fn, popup) =>
    fn(rec, tetapan, popup)
  );
}

export function exportPertandinganAllPdf(pertandinganList = [], tetapan = {}, existingPopup = null) {
  return runLazyPdf('exportPertandinganAllPdf', existingPopup, false, (fn, popup) =>
    fn(pertandinganList, tetapan, popup)
  );
}

export function exportPenyertaanSinglePdf(rec, tetapan = {}, existingPopup = null) {
  return runLazyPdf('exportPenyertaanSinglePdf', existingPopup, false, (fn, popup) =>
    fn(rec, tetapan, popup)
  );
}

export function exportPenyertaanPdf(records = [], tetapan = {}, existingPopup = null) {
  return runLazyPdf('exportPenyertaanPdf', existingPopup, false, (fn, popup) =>
    fn(records, tetapan, popup)
  );
}

export function exportAjkPdf(ajkRec, tetapan = {}, existingPopup = null) {
  return runLazyPdf('exportAjkPdf', existingPopup, false, (fn, popup) =>
    fn(ajkRec, tetapan, popup)
  );
}

export function exportAjkAllUnitsPdf(unitsList, ajkList = [], tetapan = {}, existingPopup = null) {
  return runLazyPdf('exportAjkAllUnitsPdf', existingPopup, false, (fn, popup) =>
    fn(unitsList, ajkList, tetapan, popup)
  );
}

export function exportCartaOrganisasiPdf(ajkRec, tetapan = {}, selectedYear = 'semua', existingPopup = null) {
  return runLazyPdf('exportCartaOrganisasiPdf', existingPopup, false, (fn, popup) =>
    fn(ajkRec, tetapan, selectedYear, popup)
  );
}

export function exportCartaOrganisasiAllUnitsPdf(unitsList, ajkList = [], tetapan = {}, existingPopup = null) {
  return runLazyPdf('exportCartaOrganisasiAllUnitsPdf', existingPopup, false, (fn, popup) =>
    fn(unitsList, ajkList, tetapan, popup)
  );
}

export function exportStudentListPdf(title, subtitle, students, tetapan = {}, mode = 'unit', existingPopup = null) {
  return runLazyPdf('exportStudentListPdf', existingPopup, false, (fn, popup) =>
    fn(title, subtitle, students, tetapan, mode, popup)
  );
}

export function exportStudentListAllUnitsPdf(unitsList, students = [], tetapan = {}, options = {}, existingPopup = null) {
  return runLazyPdf('exportStudentListAllUnitsPdf', existingPopup, false, (fn, popup) =>
    fn(unitsList, students, tetapan, options, popup)
  );
}

export function exportESijilBatch(recipients, meta = {}, tetapan = {}, existingPopup = null) {
  return runLazyPdf('exportESijilBatch', existingPopup, false, (fn, popup) =>
    fn(recipients, meta, tetapan, popup)
  );
}
