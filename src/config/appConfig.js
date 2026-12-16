/**
 * Konfigurasi Sambungan Koku360 SKSJ
 *
 * Selepas deploy gas/Code.gs sebagai Web App di Google Apps Script:
 * - Masukkan Web App URL (/exec) di bawah dan push ke GitHub Pages, ATAU
 * - Masukkan terus melalui halaman "Tetapan" di dalam aplikasi web.
 *
 * Jika dibiarkan kosong (''), aplikasi berjalan automatik dalam Mod Demo (localStorage)
 * supaya guru boleh mencuba semua fungsi, PDF & E-Sijil serta-merta.
 */
export const DEFAULT_GAS_URL =
  'https://script.google.com/macros/s/AKfycbzPiTx0IyKqQI8BMLXOMALd_2j8OMot6K_cGrls4v3XqOOc5U-5V1B-16ButeqcHI7uuw/exec';
export const PORTAL_PASSCODE = '8212';
export const ADMIN_PASSCODE = 'admin8212';

const STORAGE_GAS_URL_KEY = 'koku360_gas_url_v1';
const STORAGE_MY_UNITS_KEY = 'koku360_my_units_v1';
const STORAGE_GB_SIGN_KEY = 'koku360_gb_signature_v1';
const SESSION_UNLOCK_KEY = 'koku360_access_unlocked_v1';
const SESSION_ADMIN_UNLOCK_KEY = 'koku360_admin_unlocked_v1';
const SESSION_PORTAL_PASS_KEY = 'koku360_portal_pass_v1';
const SESSION_ADMIN_PASS_KEY = 'koku360_admin_pass_v1';

// Sandaran memori sekiranya pelayar (cth: Safari iOS dalam iframe Google Sites) menyekat localStorage/sessionStorage
const memoryLocal = new Map();
const memorySession = new Map();

function safeSessionGet(key) {
  try {
    const val = sessionStorage.getItem(key);
    if (val !== null) return val;
  } catch {}
  return memorySession.has(key) ? memorySession.get(key) : null;
}

function safeSessionSet(key, val) {
  memorySession.set(key, String(val));
  try {
    sessionStorage.setItem(key, String(val));
  } catch {}
}

function safeSessionRemove(key) {
  memorySession.delete(key);
  try {
    sessionStorage.removeItem(key);
  } catch {}
}

function safeLocalGet(key) {
  try {
    const val = localStorage.getItem(key);
    if (val !== null) return val;
  } catch {}
  return memoryLocal.has(key) ? memoryLocal.get(key) : null;
}

function safeLocalSet(key, val) {
  memoryLocal.set(key, String(val));
  try {
    localStorage.setItem(key, String(val));
    return true;
  } catch {
    return false;
  }
}

function safeLocalRemove(key) {
  memoryLocal.delete(key);
  try {
    localStorage.removeItem(key);
  } catch {}
}

export function isPortalUnlocked() {
  return safeSessionGet(SESSION_UNLOCK_KEY) === '1';
}

export function setPortalUnlocked(unlocked, passcode = '') {
  if (unlocked) {
    safeSessionSet(SESSION_UNLOCK_KEY, '1');
    safeSessionSet(SESSION_PORTAL_PASS_KEY, String(passcode || PORTAL_PASSCODE));
  } else {
    safeSessionRemove(SESSION_UNLOCK_KEY);
    safeSessionRemove(SESSION_ADMIN_UNLOCK_KEY);
    safeSessionRemove(SESSION_PORTAL_PASS_KEY);
    safeSessionRemove(SESSION_ADMIN_PASS_KEY);
  }
}

export function getSessionPortalPasscode() {
  return safeSessionGet(SESSION_PORTAL_PASS_KEY) || (isPortalUnlocked() ? PORTAL_PASSCODE : '');
}

export function isAdminUnlocked() {
  return safeSessionGet(SESSION_ADMIN_UNLOCK_KEY) === '1';
}

export function setAdminUnlocked(unlocked, adminPasscode = '') {
  if (unlocked) {
    safeSessionSet(SESSION_ADMIN_UNLOCK_KEY, '1');
    if (adminPasscode) safeSessionSet(SESSION_ADMIN_PASS_KEY, String(adminPasscode));
  } else {
    safeSessionRemove(SESSION_ADMIN_UNLOCK_KEY);
    safeSessionRemove(SESSION_ADMIN_PASS_KEY);
  }
}

export function getSessionAdminPasscode() {
  return safeSessionGet(SESSION_ADMIN_PASS_KEY) || '';
}

export function getGasUrl() {
  const saved = safeLocalGet(STORAGE_GAS_URL_KEY);
  if (saved !== null && saved.trim() !== '') return saved.trim();
  return DEFAULT_GAS_URL.trim();
}

export function setGasUrl(url) {
  const clean = String(url || '').trim();
  if (!clean) safeLocalRemove(STORAGE_GAS_URL_KEY);
  else safeLocalSet(STORAGE_GAS_URL_KEY, clean);
}

export function getMyUnits() {
  try {
    const raw = safeLocalGet(STORAGE_MY_UNITS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function setMyUnits(unitNames) {
  try {
    safeLocalSet(STORAGE_MY_UNITS_KEY, JSON.stringify(unitNames || []));
  } catch {}
}

export function getGbSignatureDataUrl() {
  return safeLocalGet(STORAGE_GB_SIGN_KEY) || '';
}

export function setGbSignatureDataUrl(dataUrl) {
  if (!dataUrl) safeLocalRemove(STORAGE_GB_SIGN_KEY);
  else safeLocalSet(STORAGE_GB_SIGN_KEY, dataUrl);
}
