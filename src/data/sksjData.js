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
  { id: 'Unit Beruniform', label: 'Unit Beruniform', short: 'UB', color: 'blue' },
  { id: 'Kelab & Persatuan', label: 'Kelab & Persatuan', short: 'KP', color: 'emerald' },
  { id: 'Sukan & Permainan', label: 'Sukan & Permainan', short: 'SP', color: 'amber' },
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

/**
 * Data Contoh (Mod Demo) — membolehkan guru menguji semua modul, PDF & E-Sijil Pukal
 * terus tanpa perlu menunggu sambungan Google Apps Script.
 */
export function buildDemoSeedData() {
  const sampleClasses = [
    { kelas: '6 Cemerlang', tahun: '6' },
    { kelas: '6 Bestari', tahun: '6' },
    { kelas: '5 Cemerlang', tahun: '5' },
    { kelas: '5 Bestari', tahun: '5' },
    { kelas: '4 Cemerlang', tahun: '4' },
    { kelas: '4 Gemilang', tahun: '4' },
  ];

  const kpUnits = UNITS.filter((u) => u.kategori === 'Kelab & Persatuan').map((u) => u.nama);
  const spUnits = UNITS.filter((u) => u.kategori === 'Sukan & Permainan').map((u) => u.nama);

  const sampleNames = [
    ['MUHAMMAD AMIRUL HAKIM BIN AHMAD', 'L'],
    ['NURUL QISTINA BALQIS HUMAIRA BINTI MOHAMAD HAFIZUDDIN SHAH', 'P'],
    ['AIMAN HAKIMI BIN RAZAK', 'L'],
    ['NUR BATRISYIA BINTI KAMAL', 'P'],
    ['KAVEENRAJ A/L SURESH', 'L'],
    ['LIM WEI JIE', 'L'],
    ['AISYAH SOFEA BINTI AZMAN', 'P'],
    ['PRIYA DARSHINI A/P KUMAR', 'P'],
    ['MUHAMMAD RAYYAN BIN FAIZAL', 'L'],
    ['HAZIQ ZAFRAN BIN MOHD NOOR', 'L'],
    ['NUR DAMIA QAISARA BINTI ROSLAN', 'P'],
    ['ADAM HARITH BIN SHAHRUL', 'L'],
    ['DANISH IRFAN BIN ZULKIFLI', 'L'],
    ['SITI HAJAR BINTI HASSAN', 'P'],
    ['CHONG YI XUAN', 'P'],
    ['THARSHAN A/L SUBRAMANIAM', 'L'],
    ['IMAN ZULAIKHA BINTI ZAINAL', 'P'],
    ['FARIS DANIAL BIN HAKIM', 'L'],
    ['NURUL AINA SYAFIQAH BINTI ISMAIL', 'P'],
    ['TAN JIA HAO', 'L'],
    ['ARIF MUHAIMIN BIN OSMAN', 'L'],
    ['PUTERI ALYA MAISARAH BINTI HAMID', 'P'],
    ['DEVIKA NAIR A/P RAJENDRAN', 'P'],
    ['MUHAMMAD SYAFIQ BIN NORAZMAN', 'L'],
    ['AMIRA NATASHA BINTI YUSOF', 'P'],
    ['WONG ZHI YING', 'P'],
    ['HARITH ISKANDAR BIN JOHARI', 'L'],
    ['NUR FARISHA HANIS BINTI SALLEH', 'P'],
    ['AQIL ZAKWAN BIN MAZLAN', 'L'],
    ['SHARANYA A/P GANESAN', 'P'],
    ['MUHAMMAD DANIAL HAKIM BIN AZIZ', 'L'],
    ['NUR SYAZWANI BINTI RAHMAN', 'P'],
    ['NG JUN WEI', 'L'],
    ['HANNAH MARISSA BINTI SAIFUL', 'P'],
    ['RISHIKESH A/L MOHAN', 'L'],
    ['NUR ALISHA SAFIYYA BINTI KHAIRUL', 'P'],
  ];

  const maleOtherUb = ['Pengakap', 'Tunas Kadet Remaja Sekolah'];
  const femaleOtherUb = [
    'Pengakap',
    'Tunas Kadet Remaja Sekolah',
    'Pergerakan Puteri Islam Malaysia',
    'Pandu Puteri Tunas',
  ];

  const murid = sampleNames.map(([nama, jantina], idx) => {
    const cls = sampleClasses[idx % sampleClasses.length];
    // Pastikan tepat 30 murid berada dalam BSMM untuk uji demo kumpulan besar E-Sijil (selaras 30/30)
    const ub =
      idx < 30
        ? 'Bulan Sabit Merah Malaysia'
        : jantina === 'P'
          ? femaleOtherUb[(idx - 30) % femaleOtherUb.length]
          : maleOtherUb[(idx - 30) % maleOtherUb.length];
    return {
      ID_Murid: `M2027${String(idx + 1).padStart(3, '0')}`,
      Nama: nama,
      Kelas: cls.kelas,
      Tahun: cls.tahun,
      Jantina: jantina,
      Unit_Beruniform: ub,
      Kelab_Persatuan: kpUnits[idx % kpUnits.length],
      Sukan_Permainan: spUnits[idx % spUnits.length],
      Status: 'ACTIVE',
    };
  });

  const bsmmStudents = murid.filter((m) => m.Unit_Beruniform === 'Bulan Sabit Merah Malaysia');
  const kehadiranMurid = bsmmStudents.map((m, idx) => {
    const p1 = idx % 10 === 0 ? 'TH' : 'H';
    const p2 = 'H';
    const p3 = 'H';
    const hadir = [p1, p2, p3].filter((x) => x === 'H').length;
    return {
      Key_ID: `${m.ID_Murid}__BULAN_SABIT_MERAH_MALAYSIA`,
      ID_Murid: m.ID_Murid,
      Nama: m.Nama,
      Kelas: m.Kelas,
      Kategori: 'Unit Beruniform',
      Unit: 'Bulan Sabit Merah Malaysia',
      P1: p1,
      P2: p2,
      P3: p3,
      P4: '', P5: '', P6: '', P7: '', P8: '', P9: '', P10: '', P11: '', P12: '', P13: '', P14: '', P15: '',
      Jumlah_Hadir: hadir,
      Jumlah_Sesi: 3,
      Peratus: calcKehadiranPeratus(hadir, SCHOOL_INFO.minPerjumpaan),
    };
  });

  const kehadiranSesi = [
    {
      Sesi_ID: 'BULAN_SABIT_MERAH_MALAYSIA_P1',
      Unit: 'Bulan Sabit Merah Malaysia',
      Kategori: 'Unit Beruniform',
      Perjumpaan: 1,
      Tarikh: '2027-01-12',
      Hari: 'Selasa',
      Masa: '12.30 p.m. - 3.00 p.m.',
      Tempat: 'Makmal Komputer 2',
      Guru_Hadir: 'Kocelea A/P Rajasekahnan, Cikgu Hafiz, Ustaz Alif, Cikgu Norma, Cikgu Faiz',
      Jumlah_Guru: '5/5',
      Hadir_Murid: 27,
      Jumlah_Murid: 30,
      Peratus: 90,
      Catatan: 'Mesyuarat Agung & Pelantikan AJK 2027',
      Kemaskini: '2027-01-12T07:30:00.000Z',
      Status: 'ACTIVE',
    },
    {
      Sesi_ID: 'BULAN_SABIT_MERAH_MALAYSIA_P2',
      Unit: 'Bulan Sabit Merah Malaysia',
      Kategori: 'Unit Beruniform',
      Perjumpaan: 2,
      Tarikh: '2027-01-26',
      Hari: 'Selasa',
      Masa: '12.30 p.m. - 3.00 p.m.',
      Tempat: 'Dewan PIBG',
      Guru_Hadir: 'Kocelea A/P Rajasekahnan, Cikgu Hafiz, Ustaz Alif, Cikgu Norma, Cikgu Faiz',
      Jumlah_Guru: '5/5',
      Hadir_Murid: 30,
      Jumlah_Murid: 30,
      Peratus: 100,
      Catatan: 'Latihan Asas Anduh & Balutan',
      Kemaskini: '2027-01-26T07:30:00.000Z',
      Status: 'ACTIVE',
    },
    {
      Sesi_ID: 'BULAN_SABIT_MERAH_MALAYSIA_P3',
      Unit: 'Bulan Sabit Merah Malaysia',
      Kategori: 'Unit Beruniform',
      Perjumpaan: 3,
      Tarikh: '2027-02-09',
      Hari: 'Selasa',
      Masa: '12.30 p.m. - 3.00 p.m.',
      Tempat: 'Padang Sekolah',
      Guru_Hadir: 'Kocelea A/P Rajasekahnan, Cikgu Hafiz, Ustaz Alif, Cikgu Norma',
      Jumlah_Guru: '4/5',
      Hadir_Murid: 30,
      Jumlah_Murid: 30,
      Peratus: 100,
      Catatan: 'Latihan Kawad Kaki Asas',
      Kemaskini: '2027-02-09T07:30:00.000Z',
      Status: 'ACTIVE',
    },
  ];

  const rph = [
    {
      RPH_ID: 'BULAN_SABIT_MERAH_MALAYSIA_P1',
      Unit: 'Bulan Sabit Merah Malaysia',
      Kategori: 'Unit Beruniform',
      Perjumpaan: 1,
      Tarikh: '2027-01-12',
      Hari: 'Selasa',
      Masa: '12.30 p.m. - 3.00 p.m.',
      Tempat: 'Makmal Komputer 2',
      Kehadiran_Ahli: '27/30',
      Kehadiran_Guru: '5/5',
      Tajuk: 'MESYUARAT AGUNG DAN PELANTIKAN AJK',
      Objektif: 'Untuk mewujudkan AJK Tertinggi Bulan Sabit Merah Malaysia Tahun 2027 serta membentangkan takwim aktiviti tahunan.',
      Aktiviti: '1. Pendaftaran kehadiran ahli dan taklimat keselamatan oleh Guru Penasihat.\n2. Pencalonan dan undian pelantikan Pengerusi, Naib Pengerusi, Setiausaha, Bendahari dan AJK Tahun 4-6.\n3. Pembentangan perancangan aktiviti 12-15 perjumpaan bagi Sesi 2027.',
      PIKEBM: 'DILAKSANAKAN',
      Refleksi: 'Mesyuarat agung berjalan lancar dan semua ahli memberi kerjasama baik sepanjang proses pemilihan AJK. Murid yang tidak hadir akan dimaklumkan jadual latihan minggu hadapan.',
      Disediakan_Oleh: 'KOCELEA A/P RAJASEKAHNAN',
      Disahkan_Oleh: SCHOOL_INFO.pkKoku,
      Kemaskini: '2027-01-12T08:00:00.000Z',
      Status: 'ACTIVE',
    },
    {
      RPH_ID: 'BULAN_SABIT_MERAH_MALAYSIA_P2',
      Unit: 'Bulan Sabit Merah Malaysia',
      Kategori: 'Unit Beruniform',
      Perjumpaan: 2,
      Tarikh: '2027-01-26',
      Hari: 'Selasa',
      Masa: '12.30 p.m. - 3.00 p.m.',
      Tempat: 'Dewan PIBG',
      Kehadiran_Ahli: '30/30',
      Kehadiran_Guru: '5/5',
      Tajuk: 'ASAS PERTOLONGAN CEMAS: IKATAN ANDUH & BALUTAN',
      Objektif: 'Murid dapat menunjuk cara ikatan buku sila dan balutan anduh besar dengan betul secara berpasangan.',
      Aktiviti: '1. Penerangan prinsip asas pertolongan cemas oleh guru penasihat.\n2. Demonstrasi ikatan buku sila dan balutan anduh lengan.\n3. Latihan amali berkumpulan dan penilaian rakan sebaya.',
      PIKEBM: 'DILAKSANAKAN',
      Refleksi: '28 daripada 30 murid menguasai teknik balutan anduh besar dengan kemas. 2 murid Tahun 4 diberi bimbingan tambahan oleh AJK Tahun 6.',
      Disediakan_Oleh: 'KOCELEA A/P RAJASEKAHNAN',
      Disahkan_Oleh: SCHOOL_INFO.pkKoku,
      Kemaskini: '2027-01-26T08:00:00.000Z',
      Status: 'ACTIVE',
    },
  ];

  const swot = [
    {
      ID: 'KELAB_STEM_FASA_1_PERJUMPAAN_1_4',
      Unit: 'Kelab STEM',
      Kategori: 'Kelab & Persatuan',
      Fasa: 'Fasa 1 (Perjumpaan 1 - 4)',
      Tarikh: '2027-03-09',
      Kekuatan: 'Kehadiran ahli melebihi 92% dan murid sangat berminat dengan aktiviti eksperimen serta pengaturcaraan asas.',
      Kelemahan: 'Bilangan kit robotik terhad bagi kumpulan besar murid Tahun 4.',
      Peluang: 'Sokongan PIBG dan jemputan karnival inovasi STEM peringkat Daerah Petaling Perdana.',
      Ancaman: 'Pertindihan jadual latihan dengan kelas tambahan waktu petang.',
      Penambahbaikan: 'Melaksanakan sistem penggiliran stesen eksperimen dan memohon 4 unit kit tambahan bagi Fasa 2.',
      Disediakan_Oleh: 'CIKGU FAIZ ROSLI',
      Kemaskini: '2027-03-09T09:00:00.000Z',
      Status: 'ACTIVE',
    },
  ];

  const bsmmByYear = {
    6: bsmmStudents.filter((m) => String(m.Tahun) === '6'),
    5: bsmmStudents.filter((m) => String(m.Tahun) === '5'),
    4: bsmmStudents.filter((m) => String(m.Tahun) === '4'),
  };
  const yearCursor = { 6: 0, 5: 0, 4: 0 };
  const sampleAjkList = JAWATAN_AJK_TEMPLATE.map((tpl) => {
    const pool = bsmmByYear[tpl.tahun] || [];
    const stu = pool[yearCursor[tpl.tahun]++];
    return {
      key: tpl.key,
      tahun: tpl.tahun,
      jawatan: tpl.jawatan,
      idMurid: stu?.ID_Murid || '-',
      nama: stu?.Nama || '-',
      kelas: stu?.Kelas || '-',
    };
  });

  const ajk = [
    {
      ID: 'BULAN_SABIT_MERAH_MALAYSIA_AJK_2027',
      Unit: 'Bulan Sabit Merah Malaysia',
      Kategori: 'Unit Beruniform',
      Sesi: '2027',
      Senarai_AJK_JSON: JSON.stringify(sampleAjkList),
      Disediakan_Oleh: 'KOCELEA A/P RAJASEKAHNAN',
      Kemaskini: '2027-01-13T08:00:00.000Z',
      Status: 'ACTIVE',
    },
  ];

  const pertandingan = [
    {
      ID: 'TANDING_DEMO_KAWAD_2027',
      Nama_Pertandingan: 'Pertandingan Kawad Kaki Unit Beruniform Peringkat Sekolah',
      Tarikh: '2027-10-14',
      Anjuran: 'Unit Kokurikulum SK Subang Jaya',
      Kategori_Unit: 'Unit Beruniform',
      Unit: 'Bulan Sabit Merah Malaysia',
      Ringkasan: 'Pertandingan kawad kaki tahunan melibatkan semua 5 unit beruniform SK Subang Jaya. Pasukan BSMM (30 orang ahli) meraih Tempat Pertama kategori kumpulan.',
      Pemenang_JSON: JSON.stringify([
        {
          kedudukan: 'Tempat Pertama',
          labelKumpulan: 'Kategori Kumpulan (Pasukan BSMM)',
          murid: bsmmStudents.slice(0, 30).map((m) => ({
            idMurid: m.ID_Murid,
            nama: m.Nama,
            kelas: m.Kelas,
            unit: m.Unit_Beruniform,
          })),
        },
      ]),
      Jumlah_Pemenang: 30,
      Siri_Awalan: 'SKSJ/KOKU/2027',
      Disediakan_Oleh: 'USTAZ MUHAMMAD ALIF AMZAR',
      Kemaskini: '2027-10-14T09:00:00.000Z',
      Status: 'ACTIVE',
    },
  ];

  const penyertaan = [
    {
      ID: 'CAPAI_DEMO_1',
      Tarikh: '2027-08-18',
      Nama_Program: 'Kejohanan Catur MSSD Petaling Perdana',
      Peringkat: 'Zon / Daerah',
      Kategori_Unit: 'Sukan & Permainan',
      Unit: 'Catur',
      Anjuran: 'PPD Petaling Perdana',
      Pencapaian: 'Tempat Ketiga',
      Jenis: 'Individu',
      Senarai_Murid_JSON: JSON.stringify([
        { idMurid: murid[5].ID_Murid, nama: murid[5].Nama, kelas: murid[5].Kelas, unit: 'Catur' },
      ]),
      Bil_Murid: 1,
      Guru_Pengiring: 'CIKGU AZMI',
      Catatan: 'Layak ke pemilihan peringkat negeri',
      Sumber: 'Manual',
      Kemaskini: '2027-08-19T08:00:00.000Z',
      Status: 'ACTIVE',
    },
  ];

  return {
    tetapan: {
      nama_sekolah: SCHOOL_INFO.nama,
      alamat_sekolah: SCHOOL_INFO.alamat,
      motto_sekolah: SCHOOL_INFO.motto,
      sesi: SCHOOL_INFO.sesi,
      guru_besar: SCHOOL_INFO.guruBesar,
      pk_koku: SCHOOL_INFO.pkKoku,
      min_perjumpaan: String(SCHOOL_INFO.minPerjumpaan),
      max_perjumpaan: String(SCHOOL_INFO.maxPerjumpaan),
      makluman_json: JSON.stringify([
        'Kemaskini Kehadiran Murid & Guru pada setiap hari perjumpaan kokurikulum (sasaran min 12, maks 15 perjumpaan).',
        'Lengkapkan RPH & Laporan Mingguan (termasuk Elemen PIKEBM, Objektif & Refleksi) sebaik tamat perjumpaan.',
        'Pastikan Analisis SWOT dilengkapkan selepas setiap 4 perjumpaan (Fasa 1: P1–4, Fasa 2: P5–8, Fasa 3: P9–12).',
        'Isi Laporan Aktiviti Kokurikulum (2–4 gambar) serta Data Penyertaan & Pencapaian bagi setiap program atau pertandingan.',
      ]),
    },
    murid,
    kehadiranSesi,
    kehadiranMurid,
    rph,
    laporanAktiviti: [],
    penyertaan,
    swot,
    pertandingan,
    ajk,
  };
}

export const TAHUN3_MAX_STUDENTS = 50;

/**
 * Data Contoh (Mod Demo) khusus Koku Tahun 3 — terasing sepenuhnya daripada Tahap 2.
 */
export function buildDemoTahun3SeedData() {
  const sampleClasses = ['3 Cemerlang', '3 Bestari', '3 Gemilang', '3 Dinamik'];
  const kpUnits = UNITS.filter((u) => u.kategori === 'Kelab & Persatuan').map((u) => u.nama);
  const spUnits = UNITS.filter((u) => u.kategori === 'Sukan & Permainan').map((u) => u.nama);
  const maleUb = ['Bulan Sabit Merah Malaysia', 'Pengakap', 'Tunas Kadet Remaja Sekolah'];
  const femaleUb = [
    'Bulan Sabit Merah Malaysia',
    'Pengakap',
    'Tunas Kadet Remaja Sekolah',
    'Pergerakan Puteri Islam Malaysia',
    'Pandu Puteri Tunas',
  ];

  const sampleNames = [
    ['MUHAMMAD IMAN DANISH BIN HAFIZ', 'L'],
    ['NUR AINA SAFIYYA BINTI AZIZUL', 'P'],
    ['ADAM RAYYAN BIN KHAIRUL ANWAR', 'L'],
    ['SITI NUR ZARA BINTI FAUZI', 'P'],
    ['AARAV SHARMA A/L PRAKASH', 'L'],
    ['CHLOE TAN MEI LING', 'P'],
    ['MUHAMMAD AMMAR HARITH BIN ROSDI', 'L'],
    ['NURUL HANNAH BINTI SAIFUL', 'P'],
    ['LUCAS LIM WEI MING', 'L'],
    ['ANANYA NAIR A/P VIJAY', 'P'],
    ['FARHAN HAKIMI BIN ZAMRI', 'L'],
    ['PUTERI QALEESYA BINTI SHAHRIZAL', 'P'],
    ['MUHAMMAD UMAR RAYQAL BIN FADZLI', 'L'],
    ['NUR DAMIA BATRISYIA BINTI NASIR', 'P'],
    ['RYAN WONG JIA JUN', 'L'],
    ['DHIVYA SRI A/P MURUGAN', 'P'],
    ['MUHAMMAD AQIL ZIKRI BIN KAMARUL', 'L'],
    ['AISYAH HUMAIRA BINTI ZULKARNAIN', 'P'],
    ['DANIEL HAKIM BIN NORHISYAM', 'L'],
    ['NUR ALYA MARISSA BINTI HASSAN', 'P'],
  ];

  const murid = sampleNames.map(([nama, jantina], idx) => {
    const ub =
      idx < 10
        ? 'Bulan Sabit Merah Malaysia'
        : jantina === 'P'
          ? femaleUb[idx % femaleUb.length]
          : maleUb[idx % maleUb.length];
    return {
      ID_Murid: `M3_2027${String(idx + 1).padStart(3, '0')}`,
      Nama: nama,
      Kelas: sampleClasses[idx % sampleClasses.length],
      Tahun: '3',
      Jantina: jantina,
      Unit_Beruniform: ub,
      Kelab_Persatuan: kpUnits[idx % kpUnits.length],
      Sukan_Permainan: spUnits[idx % spUnits.length],
      Status: 'ACTIVE',
    };
  });

  const bsmmStudents = murid.filter((m) => m.Unit_Beruniform === 'Bulan Sabit Merah Malaysia');
  const kehadiranMurid = bsmmStudents.map((m, idx) => {
    const p1 = idx % 7 === 0 ? 'TH' : 'H';
    const p2 = 'H';
    const hadir = [p1, p2].filter((x) => x === 'H').length;
    return {
      Key_ID: `${m.ID_Murid}__T3_BULAN_SABIT_MERAH_MALAYSIA`,
      ID_Murid: m.ID_Murid,
      Nama: m.Nama,
      Kelas: m.Kelas,
      Kategori: 'Unit Beruniform',
      Unit: 'Bulan Sabit Merah Malaysia',
      P1: p1,
      P2: p2,
      P3: '', P4: '', P5: '', P6: '', P7: '', P8: '', P9: '', P10: '', P11: '', P12: '', P13: '', P14: '', P15: '',
      Jumlah_Hadir: hadir,
      Jumlah_Sesi: 2,
      Peratus: calcKehadiranPeratus(hadir, SCHOOL_INFO.minPerjumpaan),
    };
  });

  const p1Hadir = kehadiranMurid.filter((r) => r.P1 === 'H').length;
  const kehadiranSesi = [
    {
      Sesi_ID: 'T3_BULAN_SABIT_MERAH_MALAYSIA_P1',
      Unit: 'Bulan Sabit Merah Malaysia',
      Kategori: 'Unit Beruniform',
      Perjumpaan: 1,
      Tarikh: '2027-01-12',
      Hari: 'Selasa',
      Masa: '11.30 a.m. - 12.30 p.m.',
      Tempat: 'Kelas 3 Cemerlang',
      Guru_Hadir: 'Cikgu Nabilah, Cikgu Syafiq',
      Jumlah_Guru: '2/2',
      Hadir_Murid: p1Hadir,
      Jumlah_Murid: bsmmStudents.length,
      Peratus: bsmmStudents.length ? Math.round((p1Hadir / bsmmStudents.length) * 1000) / 10 : 0,
      Catatan: 'Pengenalan Unit Kokurikulum Tahun 3',
      Kemaskini: '2027-01-12T07:30:00.000Z',
      Status: 'ACTIVE',
    },
    {
      Sesi_ID: 'T3_BULAN_SABIT_MERAH_MALAYSIA_P2',
      Unit: 'Bulan Sabit Merah Malaysia',
      Kategori: 'Unit Beruniform',
      Perjumpaan: 2,
      Tarikh: '2027-01-26',
      Hari: 'Selasa',
      Masa: '11.30 a.m. - 12.30 p.m.',
      Tempat: 'Kelas 3 Cemerlang',
      Guru_Hadir: 'Cikgu Nabilah, Cikgu Syafiq',
      Jumlah_Guru: '2/2',
      Hadir_Murid: bsmmStudents.length,
      Jumlah_Murid: bsmmStudents.length,
      Peratus: 100,
      Catatan: 'Asas Kebersihan & Keselamatan Diri',
      Kemaskini: '2027-01-26T07:30:00.000Z',
      Status: 'ACTIVE',
    },
  ];

  const rph = [
    {
      RPH_ID: 'T3_BULAN_SABIT_MERAH_MALAYSIA_P1',
      Unit: 'Bulan Sabit Merah Malaysia',
      Kategori: 'Unit Beruniform',
      Perjumpaan: 1,
      Tarikh: '2027-01-12',
      Hari: 'Selasa',
      Masa: '11.30 a.m. - 12.30 p.m.',
      Tempat: 'Kelas 3 Cemerlang',
      Kehadiran_Ahli: `${p1Hadir}/${bsmmStudents.length}`,
      Kehadiran_Guru: '2/2',
      Tajuk: 'PENGENALAN UNIT BERUNIFORM BSMM TAHUN 3',
      Objektif: 'Murid Tahun 3 dapat mengenal logo, pakaian seragam dan peraturan asas perjumpaan kokurikulum.',
      Aktiviti: '1. Pendaftaran kehadiran murid Tahun 3.\n2. Penerangan ringkas tentang sejarah dan simbol BSMM.\n3. Aktiviti mewarna lencana BSMM dan rumusan guru.',
      PIKEBM: 'DILAKSANAKAN',
      Refleksi: 'Murid Tahun 3 sangat teruja dan memberi kerjasama yang baik sepanjang aktiviti pengenalan.',
      Disediakan_Oleh: 'CIKGU NABILAH BINTI HAMZAH',
      Disahkan_Oleh: SCHOOL_INFO.pkKoku,
      Kemaskini: '2027-01-12T08:00:00.000Z',
      Status: 'ACTIVE',
    },
  ];

  return {
    murid,
    kehadiranSesi,
    kehadiranMurid,
    kehadiranMeta: {
      source: 'demo',
      connected: false,
      sheetId: '',
      sheetUrl: '',
      unitLinks: {},
      error: '',
    },
    takwim: { 'Unit Beruniform': [], 'Kelab & Persatuan': [], 'Sukan & Permainan': [] },
    rph,
  };
}
