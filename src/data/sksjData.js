/**
 * Data Induk Rasmi Unit Kokurikulum SK Subang Jaya (SKSJ)
 * Mengandungi kesemua 16 unit aktif Sesi 2027 + arkib 2024–2026 + Sukan Sekolah
 * + Pautan PAJSK + data contoh untuk Mod Demo segera.
 */

export const SCHOOL_INFO = {
  nama: 'SEKOLAH KEBANGSAAN SUBANG JAYA',
  singkatan: 'SK SUBANG JAYA',
  kod: 'SKSJ',
  alamat: 'Jalan SS 14/5, 47500 Subang Jaya, Selangor',
  motto: 'ILMU SULUH HIDUP',
  sesi: '2027',
  guruBesar: 'PUAN FARIDATUL AZNA BINTI DAMAN HURI',
  pkKoku: 'ENCIK UMAR DANI BIN AHMAD',
  minPerjumpaan: 12,
  maxPerjumpaan: 15,
  senaraiSemakFailUrl:
    'https://docs.google.com/document/d/1Bh4PngxcWuMsqSGGCyGi5H8fC0il_M9OERIeZXwOFUs/edit?usp=sharing',
};

export const CATEGORIES = [
  { id: 'Unit Beruniform', label: 'Unit Beruniform', short: 'UB' },
  { id: 'Kelab & Persatuan', label: 'Kelab & Persatuan', short: 'KP' },
  { id: 'Sukan & Permainan', label: 'Sukan & Permainan', short: 'SP' },
];

export const UNITS = [
  // 5 Unit Beruniform
  {
    id: 'BSMM',
    nama: 'Bulan Sabit Merah Malaysia',
    singkatan: 'BSMM',
    kategori: 'Unit Beruniform',
    drive: {
      2027: 'https://drive.google.com/drive/folders/1iuwAGEWwFYb3uNv860d0U2DURur9PEZm',
      2026: 'https://drive.google.com/drive/folders/10Zp96q9JYC1tyX9z8-pdP02Vk8XIHDrx',
      2025: 'https://drive.google.com/drive/folders/1VQJkzKl9CptPbZzwYiad7vcmDaPkBTAE',
      2024: 'https://drive.google.com/drive/folders/1mo4JujVR4w00xy1OuDzKukZnyUkX6x9A',
    },
  },
  {
    id: 'PENGAKAP',
    nama: 'Pengakap',
    singkatan: 'Pengakap',
    kategori: 'Unit Beruniform',
    drive: {
      2027: 'https://drive.google.com/drive/folders/1gEsCWlciGMx67gFaBrucN9Tnr4MMl-U8',
      2026: 'https://drive.google.com/drive/folders/1RD1e7UP4X6iOTaKpl6QvbukNUKbwjtkT',
      2025: 'https://drive.google.com/drive/folders/1sy1YDWtFHqJ-t6KiaUZZ2xcreXXS1UVk',
      2024: 'https://drive.google.com/drive/folders/1eBkZbfX_upoX3nqBmM7vbP1yvNmFquas',
    },
  },
  {
    id: 'TKRS',
    nama: 'Tunas Kadet Remaja Sekolah',
    singkatan: 'TKRS',
    kategori: 'Unit Beruniform',
    drive: {
      2027: 'https://drive.google.com/drive/folders/13lF-Q_3KkjTuk7s9PV5DOlBlrTAWtwUy',
      2026: 'https://drive.google.com/drive/folders/17JV_hl5w_3oHAoGhr8hL9njgBMaIIJv0',
      2025: 'https://drive.google.com/drive/folders/1y2mpjEYlRsl2wjjkqrvSp3J_1OqmUG01',
      2024: 'https://drive.google.com/drive/folders/1iILMp-zKka7-Wonv1DX4uQQZRP2eE9et',
    },
  },
  {
    id: 'PPIM',
    nama: 'Pergerakan Puteri Islam Malaysia',
    singkatan: 'PPIM',
    kategori: 'Unit Beruniform',
    drive: {
      2027: 'https://drive.google.com/drive/folders/1ijf2nloabLVygmcdbaapgi5y-YWBLKdH',
      2026: 'https://drive.google.com/drive/folders/1BhCUVT2wxzstqK883YeG3FwUMLOOFqbi',
      2025: 'https://drive.google.com/drive/folders/1-p6OIBOx2Ceqs0yUf1D5byspbVeADiAe',
      2024: 'https://drive.google.com/drive/folders/1Z9_zgtCbMDJkCL1kasZSrF_ZS6gIoF60',
    },
  },
  {
    id: 'PPT',
    nama: 'Pandu Puteri Tunas',
    singkatan: 'PPT',
    kategori: 'Unit Beruniform',
    drive: {
      2027: 'https://drive.google.com/drive/folders/1cNIvZK-1zVCsg6lrg3FWjHYp-EIyZYIX',
      2026: 'https://drive.google.com/drive/folders/1sfJESdGWZXzC0YUuZpe1ZImik9sdYH9_',
      2025: 'https://drive.google.com/drive/folders/1ZheM3SGtvjJCwHJj6dTM0GzqAdi-RXSg',
      2024: 'https://drive.google.com/drive/folders/14x7iwRpzkkoBkM73dpRVFNwtRTo2m7xj',
    },
  },

  // 6 Kelab & Persatuan
  {
    id: 'BM',
    nama: 'Persatuan Bahasa Melayu',
    singkatan: 'Bahasa Melayu',
    kategori: 'Kelab & Persatuan',
    drive: {
      2027: 'https://drive.google.com/drive/folders/1CAXKdyUqsUQTY87Q2S9FiRiRhMEPXib9',
      2026: 'https://drive.google.com/drive/folders/1S0SJUJjuojbu-2zJTTBkAfRenzeGcezK',
      2025: 'https://drive.google.com/drive/folders/1Pbbj3GT89M_C1WSfDsy5osvwAPmDljTz',
      2024: 'https://drive.google.com/drive/folders/1og6OCTsLcJcoenHHgWoTs0-oY-5-uNWo',
    },
  },
  {
    id: 'BI',
    nama: 'Persatuan Bahasa Inggeris',
    singkatan: 'Bahasa Inggeris',
    kategori: 'Kelab & Persatuan',
    drive: {
      2027: 'https://drive.google.com/drive/folders/1_VE8Ugz3jhaQYStNp56BXU4zBB_mMmjT',
      2026: 'https://drive.google.com/drive/folders/1-2v_vz4_Z5aucbUfi5UWBAb8LZGHUu2j',
      2025: 'https://drive.google.com/drive/folders/1R2B_3qM6hFkRS4gex5BpqpT-bcOtqAdV',
      2024: 'https://drive.google.com/drive/folders/1VV7e3ahZK4bLUKu6xyDM0H2hL11yrbCX',
    },
  },
  {
    id: 'PAI',
    nama: 'Persatuan Agama Islam',
    singkatan: 'Agama Islam',
    kategori: 'Kelab & Persatuan',
    drive: {
      2027: 'https://drive.google.com/drive/folders/1TcpL_KHsns9nfgkQGjiQaNThCYCHGXPi',
      2026: 'https://drive.google.com/drive/folders/1-pLDvZXGvo1xivKDdDfVKuMA6gqkCEkM',
      2025: 'https://drive.google.com/drive/folders/1YfAjFCAbIDhkmFvvqGchQ6K9J09y7fx3',
      2024: 'https://drive.google.com/drive/folders/1eMRvtSSwSSqj216SX0MwG_y4klSM3_KE',
    },
  },
  {
    id: 'STEM',
    nama: 'Kelab STEM',
    singkatan: 'Kelab STEM',
    kategori: 'Kelab & Persatuan',
    drive: {
      2027: 'https://drive.google.com/drive/folders/18QgnTqiLf-qvzqyjMXs72vg-l5g3QrYp',
      2026: 'https://drive.google.com/drive/folders/1SbaXltiyI0DZdweqbYyPn8BvdPhrnBOt',
      2025: 'https://drive.google.com/drive/folders/1rYjPXln8WFDUeGtEeScnv_EFrtWgG-rX',
      2024: 'https://drive.google.com/drive/folders/12IA-YNJdyOtyI1aIKcLt0L9nKrcaNLSt',
    },
  },
  {
    id: 'KPJ',
    nama: 'Kelab Pencegahan Jenayah',
    singkatan: 'KPJ',
    kategori: 'Kelab & Persatuan',
    drive: {
      2027: 'https://drive.google.com/drive/folders/1aXWSAtGmXppWw7f5rYmEQHBvfhawTuzz',
      2026: 'https://drive.google.com/drive/folders/1VgXCz8QEXtsP90lnl25c1LOZsgvh6aSy',
      2025: 'https://drive.google.com/drive/folders/16D_294O4FrvvpyNMv29yaygSZiVvzeHQ',
      2024: 'https://drive.google.com/drive/folders/1azFI6wRgUELB2_XueazpY1A3dkM2XhNs',
    },
  },
  {
    id: 'KERJAYA',
    nama: 'Kelab Kerjaya',
    singkatan: 'Kelab Kerjaya',
    kategori: 'Kelab & Persatuan',
    drive: {
      2027: 'https://drive.google.com/drive/folders/1X8T2snV62aAImZnJHhA90ZzdbzzuDudZ',
      2026: 'https://drive.google.com/drive/folders/1BZrSC2fC8fXDehm4Z8ZvRUibGMwpJiOO',
      2025: null,
      2024: null,
    },
  },

  // 5 Sukan & Permainan
  {
    id: 'OLAHRAGA',
    nama: 'Olahraga',
    singkatan: 'Olahraga',
    kategori: 'Sukan & Permainan',
    drive: {
      2027: 'https://drive.google.com/drive/folders/1ipx1gVXEZnnPbD7ODYtpfRrX5U2JwQbJ',
      2026: 'https://drive.google.com/drive/folders/13F6-gQk-WghcWyF-M1btWVBRUrVETOWQ',
      2025: 'https://drive.google.com/drive/folders/1BpP9XheR9-neiv327FQLS5OUYxiqSpLE',
      2024: 'https://drive.google.com/drive/folders/1q1qHZU4QmwoVd0Nlyt6blFkDr6tyksOg',
    },
  },
  {
    id: 'BOLASEPAK',
    nama: 'Bola Sepak',
    singkatan: 'Bola Sepak',
    kategori: 'Sukan & Permainan',
    drive: {
      2027: 'https://drive.google.com/drive/folders/15Xty_WZbj8wsD3eLTNkXVR6FzDgQgEtT',
      2026: 'https://drive.google.com/drive/folders/1hmNtclJ6UihlcgfMmFhderKZdGaSA7xH',
      2025: 'https://drive.google.com/drive/folders/1fd1p72hlkhURvwFKnFMZnZD64BD9T7p-',
      2024: 'https://drive.google.com/drive/folders/18wHd9kf3DGMs5NjFwTdmlCE8I_70B9Tx',
    },
  },
  {
    id: 'BOLAJARING',
    nama: 'Bola Jaring',
    singkatan: 'Bola Jaring',
    kategori: 'Sukan & Permainan',
    drive: {
      2027: 'https://drive.google.com/drive/folders/1ig3byFrv7uTuvRQZz75qlT9WkJPUI0KY',
      2026: 'https://drive.google.com/drive/folders/1lXN7uJBPaijnpa8IP7J-q8RyJfFGInEa',
      2025: 'https://drive.google.com/drive/folders/1UGDt2GdK90_Yj7_IC0Fho35k-jfYltu5',
      2024: 'https://drive.google.com/drive/folders/1k5YyI872Rghc-itPsfAHF-HiJesI46ge',
    },
  },
  {
    id: 'BADMINTON',
    nama: 'Badminton',
    singkatan: 'Badminton',
    kategori: 'Sukan & Permainan',
    drive: {
      2027: 'https://drive.google.com/drive/folders/18ZnsklhNsRRV2vQIzKLQdm7hKKOVDWou',
      2026: 'https://drive.google.com/drive/folders/1jLrhcHDTmp8fYq6xaxNDYJzo1vn7lhTc',
      2025: 'https://drive.google.com/drive/folders/1xExhJ3TZkMo4C8Bw0RR51vGc6nUI1MT6',
      2024: 'https://drive.google.com/drive/folders/1pLxpWfOCZ0_1eD_RhPFjpuquqCpgaonJ',
    },
  },
  {
    id: 'CATUR',
    nama: 'Catur',
    singkatan: 'Catur',
    kategori: 'Sukan & Permainan',
    drive: {
      2027: 'https://drive.google.com/drive/folders/14UUVDsw-FPLZLzqnnw5nCs_lsbTbWc6B',
      2026: 'https://drive.google.com/drive/folders/1URq-5JeDXqI75khIDwyEDntC75WQkI4Z',
      2025: 'https://drive.google.com/drive/folders/1T-FdHBGchx3tn0S_IwHl58X8S-meo-Ve',
      2024: 'https://drive.google.com/drive/folders/1MN5byFhbyhP4fggEPBub2oDGlYBETeJt',
    },
  },
];

export const UNITS_TAHUN3 = UNITS.filter((u) => u.id !== 'KERJAYA');

export const SUKAN_SEKOLAH_DRIVE = {
  2027: 'https://drive.google.com/drive/folders/1lKHeltaXbYXb1SmvWvXCopqLufBALHbI',
  2026: 'https://drive.google.com/drive/folders/1h3CqFGXy8-Tz9hMylUjynKcjHyQndspr',
  2025: 'https://drive.google.com/drive/folders/1vF5WjLj38rpOE_ol7z895opkZbI0ODnS',
  2024: 'https://drive.google.com/drive/folders/1YQ4Y8iF3siH0pNWvVaLnAm0bL7aEVmBA',
};

export const JAWATAN_AJK_TEMPLATE = [
  // Tahun 6
  { key: 'PENGERUSI6', tahun: '6', jawatan: 'Pengerusi Tahun 6' },
  { key: 'NAIBPENGERUSI6', tahun: '6', jawatan: 'Naib Pengerusi Tahun 6' },
  { key: 'SETIAUSAHA6', tahun: '6', jawatan: 'Setiausaha Tahun 6' },
  { key: 'NAIBSETIAUSAHA6', tahun: '6', jawatan: 'Naib Setiausaha Tahun 6' },
  { key: 'BENDAHARI6', tahun: '6', jawatan: 'Bendahari Tahun 6' },
  { key: 'NAIBBENDAHARI6', tahun: '6', jawatan: 'Naib Bendahari Tahun 6' },
  { key: 'AJK16', tahun: '6', jawatan: 'Ahli Jawatankuasa Tahun 6 (1)' },
  { key: 'AJK26', tahun: '6', jawatan: 'Ahli Jawatankuasa Tahun 6 (2)' },
  // Tahun 5
  { key: 'PENGERUSI5', tahun: '5', jawatan: 'Pengerusi Tahun 5' },
  { key: 'NAIBPENGERUSI5', tahun: '5', jawatan: 'Naib Pengerusi Tahun 5' },
  { key: 'SETIAUSAHA5', tahun: '5', jawatan: 'Setiausaha Tahun 5' },
  { key: 'NAIBSETIAUSAHA5', tahun: '5', jawatan: 'Naib Setiausaha Tahun 5' },
  { key: 'BENDAHARI5', tahun: '5', jawatan: 'Bendahari Tahun 5' },
  { key: 'NAIBBENDAHARI5', tahun: '5', jawatan: 'Naib Bendahari Tahun 5' },
  { key: 'AJK15', tahun: '5', jawatan: 'Ahli Jawatankuasa Tahun 5 (1)' },
  { key: 'AJK25', tahun: '5', jawatan: 'Ahli Jawatankuasa Tahun 5 (2)' },
  // Tahun 4
  { key: 'PENGERUSI4', tahun: '4', jawatan: 'Pengerusi Tahun 4' },
  { key: 'NAIBPENGERUSI4', tahun: '4', jawatan: 'Naib Pengerusi Tahun 4' },
  { key: 'SETIAUSAHA4', tahun: '4', jawatan: 'Setiausaha Tahun 4' },
  { key: 'NAIBSETIAUSAHA4', tahun: '4', jawatan: 'Naib Setiausaha Tahun 4' },
  { key: 'BENDAHARI4', tahun: '4', jawatan: 'Bendahari Tahun 4' },
  { key: 'NAIBBENDAHARI4', tahun: '4', jawatan: 'Naib Bendahari Tahun 4' },
  { key: 'AJK14', tahun: '4', jawatan: 'Ahli Jawatankuasa Tahun 4 (1)' },
  { key: 'AJK24', tahun: '4', jawatan: 'Ahli Jawatankuasa Tahun 4 (2)' },
];

export const FASA_SWOT = [
  'Fasa 1 (Perjumpaan 1 - 4)',
  'Fasa 2 (Perjumpaan 5 - 8)',
  'Fasa 3 (Perjumpaan 9 - 12)',
];

export const PERINGKAT_LIST = [
  'Sekolah',
  'Zon / Daerah',
  'Negeri',
  'Kebangsaan',
  'Antarabangsa',
];

export const PERINGKAT_PAJSK_LIST = [
  'Zon / Daerah',
  'Negeri',
  'Kebangsaan',
  'Antarabangsa',
];

export const KEDUDUKAN_PERTANDINGAN = [
  'Tempat Pertama',
  'Tempat Kedua',
  'Tempat Ketiga',
  'Tempat Keempat',
  'Tempat Kelima',
];

export const MASA_PRESETS = [
  '12.30 p.m. - 3.00 p.m.',
  '7.30 a.m. - 12.30 p.m.',
  '8.00 a.m. - 12.00 p.m.',
  '1.30 p.m. - 3.30 p.m.',
  '2.00 p.m. - 4.00 p.m.',
];

export const MASA_PRESETS_TAHUN3 = [
  '11.30 a.m. - 12.30 p.m.',
  '12.30 p.m. - 1.30 p.m.',
  '1.30 p.m. - 2.30 p.m.',
  '7.30 a.m. - 8.30 a.m.',
  '8.00 a.m. - 9.00 a.m.',
];

const HARI_BM = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];

/**
 * Tarikh hari ini dalam format YYYY-MM-DD mengikut zon masa Malaysia (Asia/Kuala_Lumpur)
 * bagi mengelakkan pepijat tarikh semalam antara jam 12:00 a.m. - 7:59 a.m. (UTC vs UTC+8).
 */
export function getTodayLocalIso() {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kuala_Lumpur',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {}
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Jana ID rekod unik di pihak klien supaya cubaan semula rangkaian (retry) bersifat idempotent
 * dan tidak mencipta rekod berganda di Google Sheets / Google Drive.
 */
export function createClientRecordId(prefix = 'REC') {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}`;
    }
  } catch {}
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}_${Date.now()}_${rand}`;
}

export function getHariFromDate(isoDate) {
  if (!isoDate) return '';
  const d = new Date(isoDate + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return '';
  return HARI_BM[d.getDay()];
}

export function formatTarikhDMY(isoDate) {
  if (!isoDate) return '';
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

export function formatTarikhBM(isoDate) {
  if (!isoDate) return '';
  const months = [
    'Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun',
    'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember',
  ];
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return isoDate;
  const mIdx = Number(parts[1]) - 1;
  return `${Number(parts[2])} ${months[mIdx] || parts[1]} ${parts[0]}`;
}

export function getUnitMeta(unitName) {
  return UNITS.find((u) => u.nama === unitName || u.id === unitName || u.singkatan === unitName);
}

/**
 * Semak sama ada seorang murid menganggotai unit kokurikulum tertentu
 * (merentas Unit Beruniform, Kelab & Persatuan, atau Sukan & Permainan).
 */
export function isStudentInUnit(student, unitName) {
  if (!student || !unitName) return false;
  return (
    student.Unit_Beruniform === unitName ||
    student.Kelab_Persatuan === unitName ||
    student.Sukan_Permainan === unitName
  );
}

/**
 * Semak sama ada satu entri jawatan AJK benar-benar mempunyai lantikan murid (bukan kosong atau "-").
 */
export function isAjkAppointed(entry) {
  if (!entry) return false;
  const nama = String(entry.nama || '').trim();
  return Boolean(nama && nama !== '-' && entry.idMurid !== '-');
}

/**
 * Petakan senarai AJK kepada objek kunci templat rasmi (`PENGERUSI6`, `AJK14`, dsb.).
 */
export function buildAjkMapByKey(entries = []) {
  const mapByKey = {};
  const mapByJawatan = {};
  (Array.isArray(entries) ? entries : []).forEach((item) => {
    if (!item) return;
    if (item.key) mapByKey[item.key] = item;
    if (item.jawatan) mapByJawatan[String(item.jawatan).trim().toLowerCase()] = item;
  });

  const resolved = {};
  JAWATAN_AJK_TEMPLATE.forEach((tpl) => {
    const match = mapByKey[tpl.key] || mapByJawatan[tpl.jawatan.toLowerCase()];
    resolved[tpl.key] = match || {
      key: tpl.key,
      tahun: tpl.tahun,
      jawatan: tpl.jawatan,
      idMurid: '-',
      nama: '-',
      kelas: '-',
    };
  });
  return resolved;
}

/**
 * Kira peratus kehadiran murid berdasarkan sasaran minimum perjumpaan (lalai 12).
 * Hadir >= minPerjumpaan (cth: 12, 13, 14, 15) dikira 100%.
 * Hadir < minPerjumpaan (cth: 11/12 = 91.7%, 3/12 = 25%) dikira mengikut nisbah / minPerjumpaan.
 */
export function calcKehadiranPeratus(jumlahHadir, minPerjumpaan = SCHOOL_INFO.minPerjumpaan) {
  const target = Math.max(1, Number(minPerjumpaan) || SCHOOL_INFO.minPerjumpaan || 12);
  const hadir = Math.max(0, Number(jumlahHadir) || 0);
  if (hadir >= target) return 100;
  return Math.round((hadir / target) * 1000) / 10;
}

export const TAHUN3_MAX_STUDENTS = 50;
