import {
  getGasUrl,
  getSessionAdminPasscode,
  getSessionPortalPasscode,
} from '../config/appConfig';
import { calcKehadiranPeratus, createClientRecordId } from '../data/sksjData';

const DEMO_DB_KEY = 'koku360_demo_db_v2';
const DEMO_T3_DB_KEY = 'koku360_demo_t3_db_v2';
const DEFAULT_READ_TIMEOUT_MS = 25000;
let memoryDemoDb = null;
let memoryDemoT3Db = null;
let demoSeedModulePromise = null;

function getDemoSeedModule() {
  if (!demoSeedModulePromise) {
    demoSeedModulePromise = import('../data/demoSeedData');
  }
  return demoSeedModulePromise;
}

function slug(str) {
  return String(str || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = DEFAULT_READ_TIMEOUT_MS) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      ...options,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      throw new Error(`Pelayan memulangkan ralat HTTP ${res.status}.`);
    }

    const rawText = await res.text();
    try {
      return JSON.parse(rawText);
    } catch {
      throw new Error('Maklum balas pelayan Google Apps Script tidak sah. Sila semak pautan Web App.');
    }
  } catch (err) {
    clearTimeout(timeoutId);
    if (err?.name === 'AbortError') {
      throw new Error('Sambungan ke Google Apps Script melebihi had masa. Sila cuba semula.');
    }
    throw err;
  }
}

async function postReadAction(gasUrl, body, timeoutMs = DEFAULT_READ_TIMEOUT_MS) {
  return fetchJsonWithTimeout(
    gasUrl,
    {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        ...body,
        portalPasscode: body.portalPasscode || getSessionPortalPasscode(),
        adminPasscode: body.adminPasscode || getSessionAdminPasscode(),
      }),
    },
    timeoutMs
  );
}

function isLegacyUnknownPostAction(json) {
  return Boolean(json && json.ok === false && String(json.error || '').includes('Tindakan POST tidak dikenali'));
}

async function loadDemoDb() {
  try {
    const raw = localStorage.getItem(DEMO_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.tetapan && Array.isArray(parsed.murid)) {
        memoryDemoDb = parsed;
        return parsed;
      }
    }
  } catch {}
  if (memoryDemoDb && memoryDemoDb.tetapan && Array.isArray(memoryDemoDb.murid)) {
    return memoryDemoDb;
  }
  const { buildDemoSeedData } = await getDemoSeedModule();
  const seed = buildDemoSeedData();
  saveDemoDb(seed);
  return seed;
}

function saveDemoDb(db) {
  memoryDemoDb = db;
  try {
    localStorage.setItem(DEMO_DB_KEY, JSON.stringify(db));
  } catch (e) {
    console.warn('localStorage demo quota/access warning (menggunakan memori sementara):', e);
  }
}

async function loadDemoT3Db() {
  try {
    const raw = localStorage.getItem(DEMO_T3_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.murid) && Array.isArray(parsed.rph)) {
        memoryDemoT3Db = parsed;
        return parsed;
      }
    }
  } catch {}
  if (memoryDemoT3Db && Array.isArray(memoryDemoT3Db.murid)) {
    return memoryDemoT3Db;
  }
  const { buildDemoTahun3SeedData } = await getDemoSeedModule();
  const seed = buildDemoTahun3SeedData();
  saveDemoT3Db(seed);
  return seed;
}

function saveDemoT3Db(db) {
  memoryDemoT3Db = db;
  try {
    localStorage.setItem(DEMO_T3_DB_KEY, JSON.stringify(db));
  } catch (e) {
    console.warn('localStorage demo T3 quota/access warning (menggunakan memori sementara):', e);
  }
}

export async function resetDemoDb() {
  const { buildDemoSeedData, buildDemoTahun3SeedData } = await getDemoSeedModule();
  const seed = buildDemoSeedData();
  saveDemoDb(seed);
  const t3Seed = buildDemoTahun3SeedData();
  saveDemoT3Db(t3Seed);
  return seed;
}

export function isLiveMode() {
  return Boolean(getGasUrl());
}

export async function testGasConnection(url) {
  const target = String(url || '').trim();
  if (!target) throw new Error('Sila masukkan URL Google Apps Script Web App (/exec).');
  const sep = target.includes('?') ? '&' : '?';
  const json = await fetchJsonWithTimeout(`${target}${sep}action=ping`, { method: 'GET' }, 15000);
  if (!json.ok) throw new Error(json.error || 'Sambungan gagal.');
  return json;
}

/**
 * Pengesahan kata laluan Guru di pihak pelayan GAS (tiada kata laluan tetap dalam bundle JS).
 */
export async function verifyPortalPasscode(passcode) {
  const clean = String(passcode || '').trim();
  if (!clean) return { ok: true, valid: false };
  const gasUrl = getGasUrl();
  if (!gasUrl) {
    return { ok: true, valid: clean.length >= 4, demo: true };
  }

  const json = await fetchJsonWithTimeout(
    gasUrl,
    {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'verifyPortalPasscode',
        passcode: clean,
        portalPasscode: clean,
      }),
    },
    18000
  );

  if (json && json.ok === true && typeof json.valid === 'boolean') {
    return json;
  }
  if (json && json.valid === false && json.error) {
    return json;
  }
  // Keserasian peralihan jika gas/Code.gs versi baharu belum di-deploy semula:
  // Pada Code.gs lama, portalPasscode disemak SEBELUM switch; jika kod tepat, barulah ia memulangkan 'Tindakan POST tidak dikenali'.
  if (isLegacyUnknownPostAction(json)) {
    return { ok: true, valid: true, legacyFallback: true };
  }
  if (String(json?.error || '').toLowerCase().includes('akses ditolak')) {
    return { ok: true, valid: false };
  }
  throw new Error(json?.error || 'Gagal mengesahkan kata laluan portal.');
}

export async function fetchBootstrap(fresh = false) {
  const gasUrl = getGasUrl();
  if (!gasUrl) {
    return { mode: 'demo', data: await loadDemoDb() };
  }
  let json = await postReadAction(gasUrl, { action: 'bootstrap', fresh: Boolean(fresh) });
  if (isLegacyUnknownPostAction(json)) {
    const sep = gasUrl.includes('?') ? '&' : '?';
    json = await fetchJsonWithTimeout(
      `${gasUrl}${sep}action=bootstrap${fresh ? '&fresh=1' : ''}`,
      { method: 'GET' }
    );
  }
  if (!json.ok) {
    throw new Error(json.error || 'Gagal memuat turun data daripada Google Sheets.');
  }
  return { mode: 'live', cached: Boolean(json.cached), data: json.data };
}

/**
 * Muat turun matriks kehadiran 1 unit sahaja secara on-demand (Mod Hybrid View-Only).
 * Jika pelayan GAS lama belum dikemas kini, jatuh balik secara automatik kepada data bootstrap.
 */
export async function fetchUnitAttendance(unitName, fresh = false, fallbackDb = null) {
  const gasUrl = getGasUrl();
  const buildLocalFallback = (dbObj, sourceLabel = 'demo') => {
    const sessions = (dbObj?.kehadiranSesi || []).filter((s) => s.Unit === unitName);
    const matrix = (dbObj?.kehadiranMurid || []).filter((m) => m.Unit === unitName);
    return {
      source: sourceLabel,
      unit: unitName,
      sheetUrl: dbObj?.kehadiranMeta?.unitLinks?.[unitName]?.url || dbObj?.kehadiranMeta?.sheetUrl || '',
      sessions,
      matrix,
      teachers: [],
      dates: [],
    };
  };

  if (!gasUrl) {
    return buildLocalFallback(fallbackDb || (await loadDemoDb()), 'demo');
  }

  let json = await postReadAction(gasUrl, {
    action: 'unitAttendance',
    unit: unitName,
    fresh: Boolean(fresh),
  });
  if (isLegacyUnknownPostAction(json)) {
    const sep = gasUrl.includes('?') ? '&' : '?';
    json = await fetchJsonWithTimeout(
      `${gasUrl}${sep}action=unitAttendance&unit=${encodeURIComponent(unitName)}${fresh ? '&fresh=1' : ''}`,
      { method: 'GET' }
    );
  }
  if (!json.ok) {
    if (String(json.error || '').includes('tidak dikenali')) {
      return buildLocalFallback(fallbackDb || {}, 'legacy_gas');
    }
    throw new Error(json.error || 'Gagal memuat turun rekod kehadiran unit.');
  }
  return json.data;
}

export async function testKehadiranSheetConnection(sheetUrlOrId) {
  const target = String(sheetUrlOrId || '').trim();
  if (!target) throw new Error('Sila masukkan pautan atau ID Google Sheets Kehadiran.');
  const gasUrl = getGasUrl();
  if (!gasUrl) {
    throw new Error('Sambungkan Google Apps Script Web App terlebih dahulu sebelum menguji Sheets Kehadiran.');
  }
  let json = await postReadAction(gasUrl, { action: 'testKehadiranSheet', url: target });
  if (isLegacyUnknownPostAction(json)) {
    const sep = gasUrl.includes('?') ? '&' : '?';
    json = await fetchJsonWithTimeout(
      `${gasUrl}${sep}action=testKehadiranSheet&url=${encodeURIComponent(target)}`,
      { method: 'GET' }
    );
  }
  if (!json.ok) {
    throw new Error(json.error || 'Gagal menguji pautan Google Sheets Kehadiran.');
  }
  return json.info;
}

/**
 * Muat turun data Koku Tahun 3 secara on-demand (Murid_T3, RPH_T3 & ringkasan Kehadiran Tahun 3).
 */
export async function fetchTahun3Bootstrap(fresh = false) {
  const gasUrl = getGasUrl();
  if (!gasUrl) {
    return { mode: 'demo', data: await loadDemoT3Db() };
  }
  let json = await postReadAction(gasUrl, { action: 'tahun3Bootstrap', fresh: Boolean(fresh) });
  if (isLegacyUnknownPostAction(json)) {
    const sep = gasUrl.includes('?') ? '&' : '?';
    json = await fetchJsonWithTimeout(
      `${gasUrl}${sep}action=tahun3Bootstrap${fresh ? '&fresh=1' : ''}`,
      { method: 'GET' }
    );
  }
  if (!json.ok) {
    if (String(json.error || '').includes('tidak dikenali')) {
      return {
        mode: 'live',
        cached: false,
        data: {
          murid: [],
          kehadiranSesi: [],
          kehadiranMurid: [],
          kehadiranMeta: {
            source: 'legacy_gas',
            connected: false,
            sheetId: '',
            sheetUrl: '',
            unitLinks: {},
            error: 'Pelayan Google Apps Script (gas/Code.gs) perlu dikemas kini & di-deploy semula untuk mengaktifkan modul Koku Tahun 3.',
          },
          takwim: { 'Unit Beruniform': [], 'Kelab & Persatuan': [], 'Sukan & Permainan': [] },
          rph: [],
          gasUpgradeRequired: true,
        },
      };
    }
    throw new Error(json.error || 'Gagal memuat turun data Koku Tahun 3.');
  }
  return { mode: 'live', cached: Boolean(json.cached), data: json.data };
}

/**
 * Muat turun matriks kehadiran 1 unit Koku Tahun 3 secara on-demand (maks 50 murid/unit).
 */
export async function fetchTahun3UnitAttendance(unitName, fresh = false, fallbackT3Db = null) {
  const gasUrl = getGasUrl();
  const buildLocalFallback = (t3Obj, sourceLabel = 'demo') => {
    const sessions = (t3Obj?.kehadiranSesi || []).filter((s) => s.Unit === unitName);
    const matrix = (t3Obj?.kehadiranMurid || []).filter((m) => m.Unit === unitName);
    return {
      source: sourceLabel,
      unit: unitName,
      sheetUrl: t3Obj?.kehadiranMeta?.unitLinks?.[unitName]?.url || t3Obj?.kehadiranMeta?.sheetUrl || '',
      sessions,
      matrix,
      teachers: [],
      dates: [],
    };
  };

  if (!gasUrl) {
    return buildLocalFallback(fallbackT3Db || (await loadDemoT3Db()), 'demo');
  }

  let json = await postReadAction(gasUrl, {
    action: 'tahun3UnitAttendance',
    unit: unitName,
    fresh: Boolean(fresh),
  });
  if (isLegacyUnknownPostAction(json)) {
    const sep = gasUrl.includes('?') ? '&' : '?';
    json = await fetchJsonWithTimeout(
      `${gasUrl}${sep}action=tahun3UnitAttendance&unit=${encodeURIComponent(unitName)}${fresh ? '&fresh=1' : ''}`,
      { method: 'GET' }
    );
  }
  if (!json.ok) {
    if (String(json.error || '').includes('tidak dikenali')) {
      return buildLocalFallback(fallbackT3Db || {}, 'legacy_gas');
    }
    throw new Error(json.error || 'Gagal memuat turun rekod kehadiran Koku Tahun 3.');
  }
  return json.data;
}

export async function testTahun3SheetConnection(sheetUrlOrId) {
  const target = String(sheetUrlOrId || '').trim();
  if (!target) throw new Error('Sila masukkan pautan atau ID Google Sheets Kehadiran Tahun 3.');
  const gasUrl = getGasUrl();
  if (!gasUrl) {
    throw new Error('Sambungkan Google Apps Script Web App terlebih dahulu sebelum menguji Sheets Tahun 3.');
  }
  let json = await postReadAction(gasUrl, { action: 'testTahun3Sheet', url: target });
  if (isLegacyUnknownPostAction(json)) {
    const sep = gasUrl.includes('?') ? '&' : '?';
    json = await fetchJsonWithTimeout(
      `${gasUrl}${sep}action=testTahun3Sheet&url=${encodeURIComponent(target)}`,
      { method: 'GET' }
    );
  }
  if (!json.ok) {
    throw new Error(json.error || 'Gagal menguji pautan Google Sheets Kehadiran Tahun 3.');
  }
  return json.info;
}

/**
 * Tukar URL fail Google Drive kepada pautan imej pratonton (`thumbnail`) untuk paparan <img> di pelayar.
 */
export function getDriveImagePreviewUrl(url) {
  const raw = String(url || '').trim();
  if (!raw || raw.startsWith('data:image/')) return raw;
  const m1 = raw.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  const m2 = raw.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  const id = m1 ? m1[1] : m2 ? m2[1] : '';
  return id ? `https://drive.google.com/thumbnail?id=${id}&sz=w800` : raw;
}

/**
 * Muat turun semula foto OPR daripada Google Drive sebagai data:image/... base64 melalui GAS
 * supaya PDF Laporan Aktiviti yang dieksport semula daripada rekod tersimpan sentiasa lengkap bergambar.
 * Mengekalkan indeks 1-ke-1 dengan input `urls` (slot gagal = '') dan hanya menghantar URL Drive jauh ke GAS
 * (imej base64 tempatan tidak dihantar berulang kali ke pelayan!).
 */
export async function resolveDriveImages(urls = []) {
  const list = Array.isArray(urls) ? urls.filter(Boolean).slice(0, 4) : [];
  if (list.length === 0) return [];
  const remoteEntries = [];
  list.forEach((src, idx) => {
    if (typeof src === 'string' && !src.startsWith('data:image/')) {
      remoteEntries.push({ idx, url: src });
    }
  });
  if (remoteEntries.length === 0) return list;

  const output = list.map((src) =>
    typeof src === 'string' && src.startsWith('data:image/') ? src : ''
  );

  const gasUrl = getGasUrl();
  if (!gasUrl) {
    return output;
  }

  try {
    const json = await postReadAction(
      gasUrl,
      { action: 'resolveDriveImages', urls: remoteEntries.map((e) => e.url) },
      28000
    );
    if (json && json.ok === true && Array.isArray(json.images)) {
      remoteEntries.forEach((entry, rIdx) => {
        const val = json.images[rIdx];
        if (typeof val === 'string' && val.startsWith('data:image/')) {
          output[entry.idx] = val;
        }
      });
    }
  } catch {
    // Kekalkan slot local data:image/ dan biar slot jauh kosong supaya pemanggil dapat kesan gambar hilang
  }
  return output;
}

/**
 * Pengesahan kata laluan Admin di pihak pelayan (tidak lagi dedah admin_passcode dalam bootstrap/bundle).
 */
export async function verifyAdminPasscode(passcode) {
  const clean = String(passcode || '').trim();
  if (!clean) return { ok: true, valid: false };
  const gasUrl = getGasUrl();
  if (!gasUrl) {
    const demoDb = await loadDemoDb();
    const expected = String(demoDb.tetapan?.admin_passcode || '').trim();
    return { ok: true, valid: expected ? clean === expected : clean.length >= 4, demo: true };
  }

  const json = await fetchJsonWithTimeout(
    gasUrl,
    {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'verifyAdminPasscode', passcode: clean }),
    },
    18000
  );
  if (json && json.ok === true && typeof json.valid === 'boolean') {
    return json;
  }
  if (json && json.valid === false && json.error) {
    return json;
  }
  throw new Error(json?.error || 'Gagal mengesahkan kata laluan Admin.');
}

/**
 * Pastikan rekod baharu mempunyai ID unik dari pihak klien sebelum dihantar supaya
 * cubaan semula automatik (retry) tidak mencipta rekod berganda jika berlaku timeout rangkaian.
 */
function attachIdempotentRecordId(action, payload) {
  if (!payload || typeof payload !== 'object' || !payload.data) return payload;
  const data = { ...payload.data };
  if (action === 'saveLaporanAktiviti' && !data.id) {
    data.id = createClientRecordId('LAP');
  } else if (action === 'savePenyertaan' && !data.id) {
    data.id = createClientRecordId('CAPAI');
  } else if (action === 'savePertandingan' && !data.id) {
    data.id = createClientRecordId('TANDING');
  } else if (action === 'saveMurid' && !data.idMurid) {
    data.idMurid = createClientRecordId('M');
  } else if (action === 'saveMuridTahun3' && !data.idMurid) {
    data.idMurid = createClientRecordId('M3');
  }
  return { ...payload, data };
}

/**
 * Menghantar mutasi POST ke Google Apps Script (text/plain untuk elak CORS preflight)
 * atau melaksanakan operasi penuh pada Demo DB apabila belum disambung ke GAS.
 */
export async function postAction(action, payload = {}) {
  const safePayload = attachIdempotentRecordId(action, payload);
  const gasUrl = getGasUrl();
  if (!gasUrl) {
    return runDemoMutation(action, safePayload);
  }

  const authBody = {
    action,
    ...safePayload,
    portalPasscode: safePayload.portalPasscode || getSessionPortalPasscode(),
    adminPasscode: safePayload.adminPasscode || getSessionAdminPasscode(),
  };

  // Auto-retry sehingga 2 kali dengan backoff + jitter jika pelayan GAS sibuk (LockService)
  const requestTimeoutMs = action === 'saveLaporanAktiviti' ? 55000 : 35000;
  let lastError = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), requestTimeoutMs);
    try {
      const res = await fetch(gasUrl, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(authBody),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        throw new Error(`Pelayan memulangkan ralat HTTP ${res.status}.`);
      }

      const rawText = await res.text();
      let json = null;
      try {
        json = JSON.parse(rawText);
      } catch {
        throw new Error('Maklum balas pelayan Google Apps Script tidak sah. Sila semak pautan Web App.');
      }

      if (!json || json.ok !== true) {
        const msg = (json && json.error) || 'Operasi simpan gagal disahkan oleh pelayan.';
        if (attempt < 2 && String(msg).toLowerCase().includes('sibuk')) {
          const waitMs = 1000 * (attempt + 1) + Math.floor(Math.random() * 800);
          await new Promise((r) => setTimeout(r, waitMs));
          continue;
        }
        const err = new Error(msg);
        err.noRetry = true;
        throw err;
      }

      return json;
    } catch (err) {
      clearTimeout(timeoutId);
      if (err?.name === 'AbortError') {
        lastError = new Error('Sambungan ke Google Apps Script melebihi had masa. Sila cuba semula.');
      } else {
        lastError = err;
      }
      if (err?.noRetry) throw lastError;
      if (attempt < 2) {
        const waitMs = 800 * (attempt + 1) + Math.floor(Math.random() * 600);
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }
  }
  throw lastError || new Error('Ralat rangkaian ke Google Apps Script.');
}

function upsertByKey(list, keyField, rowObj) {
  const idx = list.findIndex((item) => String(item[keyField]) === String(rowObj[keyField]));
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...rowObj };
  } else {
    list.push(rowObj);
  }
}

function removeByKey(list, keyField, idVal) {
  const idx = list.findIndex((item) => String(item[keyField]) === String(idVal));
  if (idx >= 0) list.splice(idx, 1);
}

async function runDemoMutation(action, payload) {
  const db = await loadDemoDb();
  const now = new Date().toISOString();
  const data = payload.data || {};
  let result = {};

  switch (action) {
    case 'saveAttendance': {
      const p = Number(data.perjumpaan);
      const sesiId = data.sesiId || `${slug(data.unit)}_P${p}`;
      const records = data.records || [];
      const hadirCount = records.filter((r) => r.status === 'H' || r.status === 'W').length;
      const total = records.length;
      const peratus = total > 0 ? Math.round((hadirCount / total) * 1000) / 10 : 0;

      upsertByKey(db.kehadiranSesi, 'Sesi_ID', {
        Sesi_ID: sesiId,
        Unit: data.unit,
        Kategori: data.kategori,
        Perjumpaan: p,
        Tarikh: data.tarikh || '',
        Hari: data.hari || '',
        Masa: data.masa || '',
        Tempat: data.tempat || '',
        Guru_Hadir: data.guruHadir || '',
        Jumlah_Guru: data.jumlahGuru || '',
        Hadir_Murid: hadirCount,
        Jumlah_Murid: total,
        Peratus: peratus,
        Catatan: data.catatan || '',
        Kemaskini: now,
        Status: 'ACTIVE',
      });

      const minP = Math.max(1, Number(db.tetapan?.min_perjumpaan || 12));
      records.forEach((rec) => {
        const keyId = `${rec.idMurid}__${slug(data.unit)}`;
        let existing = db.kehadiranMurid.find((r) => r.Key_ID === keyId);
        if (!existing) {
          existing = {
            Key_ID: keyId,
            ID_Murid: rec.idMurid,
            Nama: rec.nama,
            Kelas: rec.kelas,
            Kategori: data.kategori,
            Unit: data.unit,
            P1: '', P2: '', P3: '', P4: '', P5: '', P6: '', P7: '', P8: '', P9: '', P10: '',
            P11: '', P12: '', P13: '', P14: '', P15: '',
            Jumlah_Hadir: 0,
            Jumlah_Sesi: 0,
            Peratus: 0,
          };
          db.kehadiranMurid.push(existing);
        }
        existing.Nama = rec.nama || existing.Nama;
        existing.Kelas = rec.kelas || existing.Kelas;
        existing[`P${p}`] = rec.status || '';
        let jHadir = 0;
        let jSesi = 0;
        for (let k = 1; k <= 15; k++) {
          const v = String(existing[`P${k}`] || '').toUpperCase();
          if (v) {
            jSesi++;
            if (v === 'H' || v === 'W') jHadir++;
          }
        }
        existing.Jumlah_Hadir = jHadir;
        existing.Jumlah_Sesi = jSesi;
        existing.Peratus = calcKehadiranPeratus(jHadir, minP);
      });
      result = { sesiId, hadir: hadirCount, jumlah: total, peratus };
      break;
    }

    case 'deleteAttendance': {
      const targetSesi = db.kehadiranSesi.find((s) => String(s.Sesi_ID) === String(payload.id));
      removeByKey(db.kehadiranSesi, 'Sesi_ID', payload.id);
      if (targetSesi) {
        const minP = Math.max(1, Number(db.tetapan?.min_perjumpaan || 12));
        const pKey = `P${Number(targetSesi.Perjumpaan)}`;
        db.kehadiranMurid.forEach((row) => {
          if (row.Unit === targetSesi.Unit) {
            row[pKey] = '';
            let jHadir = 0;
            let jSesi = 0;
            for (let k = 1; k <= 15; k++) {
              const v = String(row[`P${k}`] || '').toUpperCase();
              if (v) {
                jSesi++;
                if (v === 'H' || v === 'W') jHadir++;
              }
            }
            row.Jumlah_Hadir = jHadir;
            row.Jumlah_Sesi = jSesi;
            row.Peratus = calcKehadiranPeratus(jHadir, minP);
          }
        });
      }
      result = { deleted: true };
      break;
    }

    case 'saveRph': {
      const p = Number(data.perjumpaan);
      const rphId = data.rphId || `${slug(data.unit)}_P${p}`;
      upsertByKey(db.rph, 'RPH_ID', {
        RPH_ID: rphId,
        Unit: data.unit,
        Kategori: data.kategori || '',
        Perjumpaan: p,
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
        Disahkan_Oleh: data.disahkanOleh || db.tetapan.pk_koku,
        Kemaskini: now,
        Status: 'ACTIVE',
      });
      result = { rphId };
      break;
    }

    case 'deleteRph':
      removeByKey(db.rph, 'RPH_ID', payload.id);
      result = { deleted: true };
      break;

    case 'saveRphTahun3': {
      const t3Db = await loadDemoT3Db();
      const p = Number(data.perjumpaan);
      const rphId = data.rphId || `T3_${slug(data.unit)}_P${p}`;
      upsertByKey(t3Db.rph, 'RPH_ID', {
        RPH_ID: rphId,
        Unit: data.unit,
        Kategori: data.kategori || '',
        Perjumpaan: p,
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
        Disahkan_Oleh: data.disahkanOleh || db.tetapan.pk_koku,
        Kemaskini: now,
        Status: 'ACTIVE',
      });
      saveDemoT3Db(t3Db);
      return { ok: true, result: { rphId }, timestamp: now, tahun3Data: t3Db };
    }

    case 'deleteRphTahun3': {
      const t3Db = await loadDemoT3Db();
      removeByKey(t3Db.rph, 'RPH_ID', payload.id);
      saveDemoT3Db(t3Db);
      return { ok: true, result: { deleted: true }, timestamp: now, tahun3Data: t3Db };
    }

    case 'saveMuridTahun3': {
      const t3Db = await loadDemoT3Db();
      if (String(data.kelabPersatuan || '').trim().toLowerCase() === 'kelab kerjaya') {
        throw new Error('Kelab Kerjaya tidak ditawarkan bagi murid Kokurikulum Tahun 3.');
      }
      const idMurid = data.idMurid || `M3_${Date.now().toString().slice(-6)}`;
      upsertByKey(t3Db.murid, 'ID_Murid', {
        ID_Murid: idMurid,
        Nama: String(data.nama || '').trim().toUpperCase(),
        Kelas: String(data.kelas || '').trim(),
        Tahun: String(data.tahun || '3').trim() || '3',
        Jantina: String(data.jantina || '').trim().toUpperCase(),
        Unit_Beruniform: data.unitBeruniform || '',
        Kelab_Persatuan: data.kelabPersatuan || '',
        Sukan_Permainan: data.sukanPermainan || '',
        Status: 'ACTIVE',
      });
      saveDemoT3Db(t3Db);
      return { ok: true, result: { idMurid }, timestamp: now, tahun3Data: t3Db };
    }

    case 'deleteMuridTahun3': {
      const t3Db = await loadDemoT3Db();
      removeByKey(t3Db.murid, 'ID_Murid', payload.id);
      saveDemoT3Db(t3Db);
      return { ok: true, result: { deleted: true }, timestamp: now, tahun3Data: t3Db };
    }

    case 'importMuridTahun3Bulk': {
      const t3Db = await loadDemoT3Db();
      const rows = payload.rows || [];
      const base = Date.now().toString().slice(-5);
      rows.forEach((r, idx) => {
        if (!r.nama) return;
        const cleanKp =
          String(r.kelabPersatuan || '').trim().toLowerCase() === 'kelab kerjaya'
            ? ''
            : r.kelabPersatuan || '';
        t3Db.murid.push({
          ID_Murid: r.idMurid || `M3_${base}_${idx + 1}`,
          Nama: String(r.nama).trim().toUpperCase(),
          Kelas: String(r.kelas || '').trim(),
          Tahun: String(r.tahun || '3').trim() || '3',
          Jantina: String(r.jantina || '').trim().toUpperCase(),
          Unit_Beruniform: r.unitBeruniform || '',
          Kelab_Persatuan: cleanKp,
          Sukan_Permainan: r.sukanPermainan || '',
          Status: 'ACTIVE',
        });
      });
      saveDemoT3Db(t3Db);
      return { ok: true, result: { imported: rows.length }, timestamp: now, tahun3Data: t3Db };
    }

    case 'saveLaporanAktiviti': {
      const id = data.id || `LAP_${Date.now()}`;
      upsertByKey(db.laporanAktiviti, 'ID', {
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
        Gambar_JSON: JSON.stringify(data.gambarList || []),
        PDF_URL: data.pdfUrl || '',
        Disediakan_Oleh: data.disediakanOleh || '',
        Status_PK: data.statusPk || 'Menunggu Semakan',
        Kemaskini: now,
        Status: 'ACTIVE',
      });
      result = { id };
      break;
    }

    case 'toggleSemakLaporan': {
      const target = db.laporanAktiviti.find((l) => l.ID === payload.id);
      if (target) {
        target.Status_PK = payload.statusPk || 'Disemak PK Koku';
        target.Kemaskini = now;
      }
      result = { id: payload.id };
      break;
    }

    case 'deleteLaporanAktiviti':
      removeByKey(db.laporanAktiviti, 'ID', payload.id);
      result = { deleted: true };
      break;

    case 'savePenyertaan': {
      const id = data.id || `CAPAI_${Date.now()}`;
      const list = data.senaraiMurid || [];
      upsertByKey(db.penyertaan, 'ID', {
        ID: id,
        Tarikh: data.tarikh || '',
        Nama_Program: data.namaProgram || '',
        Peringkat: data.peringkat || 'Zon / Daerah',
        Kategori_Unit: data.kategoriUnit || '',
        Unit: data.unit || '',
        Anjuran: data.anjuran || '',
        Pencapaian: data.pencapaian || 'Penyertaan',
        Jenis: data.jenis || (list.length > 1 ? 'Kumpulan' : 'Individu'),
        Senarai_Murid_JSON: JSON.stringify(list),
        Bil_Murid: list.length,
        Guru_Pengiring: data.guruPengiring || '',
        Catatan: data.catatan || '',
        Sumber: data.sumber || 'Manual',
        Kemaskini: now,
        Status: 'ACTIVE',
      });
      result = { id };
      break;
    }

    case 'deletePenyertaan':
      removeByKey(db.penyertaan, 'ID', payload.id);
      result = { deleted: true };
      break;

    case 'saveSwot': {
      const id = data.id || `${slug(data.unit)}_${slug(data.fasa)}`;
      upsertByKey(db.swot, 'ID', {
        ID: id,
        Unit: data.unit || '',
        Kategori: data.kategori || '',
        Fasa: data.fasa || '',
        Tarikh: data.tarikh || '',
        Kekuatan: data.kekuatan || '',
        Kelemahan: data.kelemahan || '',
        Peluang: data.peluang || '',
        Ancaman: data.ancaman || '',
        Penambahbaikan: data.penambahbaikan || '',
        Disediakan_Oleh: data.disediakanOleh || '',
        Kemaskini: now,
        Status: 'ACTIVE',
      });
      result = { id };
      break;
    }

    case 'deleteSwot':
      removeByKey(db.swot, 'ID', payload.id);
      result = { deleted: true };
      break;

    case 'savePertandingan': {
      const id = data.id || `TANDING_${Date.now()}`;
      const pemenang = data.pemenang || [];
      const totalPemenang = pemenang.reduce((sum, g) => sum + (g.murid || []).length, 0);
      upsertByKey(db.pertandingan, 'ID', {
        ID: id,
        Nama_Pertandingan: data.namaPertandingan || '',
        Tarikh: data.tarikh || '',
        Anjuran: data.anjuran || 'Unit Kokurikulum SK Subang Jaya',
        Kategori_Unit: data.kategoriUnit || '',
        Unit: data.unit || '',
        Ringkasan: data.ringkasan || '',
        Pemenang_JSON: JSON.stringify(pemenang),
        Jumlah_Pemenang: totalPemenang,
        Siri_Awalan: data.siriAwalan || 'SKSJ/KOKU/2027',
        Disediakan_Oleh: data.disediakanOleh || '',
        Kemaskini: now,
        Status: 'ACTIVE',
      });
      result = { id, jumlahPemenang: totalPemenang };
      break;
    }

    case 'deletePertandingan':
      removeByKey(db.pertandingan, 'ID', payload.id);
      result = { deleted: true };
      break;

    case 'saveAjk': {
      const sesi = data.sesi || db.tetapan.sesi || '2027';
      const id = data.id || `${slug(data.unit)}_AJK_${sesi}`;
      upsertByKey(db.ajk, 'ID', {
        ID: id,
        Unit: data.unit || '',
        Kategori: data.kategori || '',
        Sesi: sesi,
        Senarai_AJK_JSON: JSON.stringify(data.senaraiAjk || []),
        Disediakan_Oleh: data.disediakanOleh || '',
        Kemaskini: now,
        Status: 'ACTIVE',
      });
      result = { id };
      break;
    }

    case 'deleteAjk':
      removeByKey(db.ajk, 'ID', payload.id);
      result = { deleted: true };
      break;

    case 'saveMurid': {
      const idMurid = data.idMurid || `M${Date.now().toString().slice(-6)}`;
      upsertByKey(db.murid, 'ID_Murid', {
        ID_Murid: idMurid,
        Nama: String(data.nama || '').trim().toUpperCase(),
        Kelas: String(data.kelas || '').trim(),
        Tahun: String(data.tahun || '').trim(),
        Jantina: String(data.jantina || '').trim().toUpperCase(),
        Unit_Beruniform: data.unitBeruniform || '',
        Kelab_Persatuan: data.kelabPersatuan || '',
        Sukan_Permainan: data.sukanPermainan || '',
        Status: 'ACTIVE',
      });
      result = { idMurid };
      break;
    }

    case 'deleteMurid':
      removeByKey(db.murid, 'ID_Murid', payload.id);
      result = { deleted: true };
      break;

    case 'importMuridBulk': {
      const rows = payload.rows || [];
      const base = Date.now().toString().slice(-5);
      rows.forEach((r, idx) => {
        if (!r.nama) return;
        db.murid.push({
          ID_Murid: r.idMurid || `M${base}_${idx + 1}`,
          Nama: String(r.nama).trim().toUpperCase(),
          Kelas: String(r.kelas || '').trim(),
          Tahun: String(r.tahun || '').trim(),
          Jantina: String(r.jantina || '').trim().toUpperCase(),
          Unit_Beruniform: r.unitBeruniform || '',
          Kelab_Persatuan: r.kelabPersatuan || '',
          Sukan_Permainan: r.sukanPermainan || '',
          Status: 'ACTIVE',
        });
      });
      result = { imported: rows.length };
      break;
    }

    case 'saveTetapan': {
      Object.keys(data || {}).forEach((k) => {
        db.tetapan[k] = typeof data[k] === 'object' ? JSON.stringify(data[k]) : String(data[k]);
      });
      result = { updated: true };
      break;
    }

    case 'changeAdminPasscode': {
      const expected = String(db.tetapan?.admin_passcode || '').trim();
      if (expected && String(payload.currentPasscode || '').trim() !== expected) {
        throw new Error('Kata laluan Admin semasa tidak tepat.');
      }
      db.tetapan.admin_passcode = String(payload.newPasscode || '').trim();
      result = { updated: true };
      break;
    }

    case 'changePortalPasscode': {
      const nextPin = String(payload.newPasscode || '').trim();
      if (nextPin.length < 4) {
        throw new Error('Kata laluan guru baharu mestilah sekurang-kurangnya 4 aksara.');
      }
      if (db.tetapan?.admin_passcode && nextPin === String(db.tetapan.admin_passcode).trim()) {
        throw new Error('Kata laluan guru mestilah berbeza daripada kata laluan Admin.');
      }
      db.tetapan.portal_passcode = nextPin;
      result = { updated: true };
      break;
    }

    default:
      throw new Error(`Tindakan demo tidak dikenali: ${action}`);
  }

  saveDemoDb(db);
  return { ok: true, result, timestamp: now, data: db };
}
