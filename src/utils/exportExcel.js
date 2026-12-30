import { prepareIframeDownloadPopup } from './downloadHelper';

/**
 * Pembalut muatan dinamik (lazy) untuk pengeksport Excel supaya pustaka Excel
 * hanya dimuat turun apabila pengguna benar-benar menekan butang Export Excel.
 * Popup iframe dibuka SECARA SEGERAK sebelum import() supaya tidak disekat Chrome/Safari.
 */
async function runLazyExcel(fnName, existingPopup, invoke) {
  const popup = existingPopup || prepareIframeDownloadPopup();
  try {
    const mod = await import('./exportExcelImpl');
    return await invoke(mod[fnName], popup);
  } catch (err) {
    if (!existingPopup) {
      try {
        popup?.close();
      } catch {}
    }
    throw err;
  }
}

export function exportStudentsExcel(filename, students, existingPopup = null) {
  return runLazyExcel('exportStudentsExcel', existingPopup, (fn, popup) =>
    fn(filename, students, popup)
  );
}

export function exportAttendanceExcel(
  filename,
  matrixRows,
  sheetTitle = 'Kehadiran',
  existingPopup = null
) {
  return runLazyExcel('exportAttendanceExcel', existingPopup, (fn, popup) =>
    fn(filename, matrixRows, sheetTitle, popup)
  );
}

export function exportAttendanceFullYearExcel(
  filename,
  unitsList,
  allMatrixRows,
  allSessions,
  minPerjumpaan,
  existingPopup = null
) {
  return runLazyExcel('exportAttendanceFullYearExcel', existingPopup, (fn, popup) =>
    fn(filename, unitsList, allMatrixRows, allSessions, minPerjumpaan, popup)
  );
}

export function exportPenyertaanExcel(filename, records, existingPopup = null) {
  return runLazyExcel('exportPenyertaanExcel', existingPopup, (fn, popup) =>
    fn(filename, records, popup)
  );
}
