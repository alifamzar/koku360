# Koku360 · Portal Pengurusan Kokurikulum SK Subang Jaya (SKSJ)

Portal web bersepadu yang dibina khas untuk memudahkan pengurusan harian Unit Kokurikulum **Sekolah Kebangsaan Subang Jaya (Sesi 2027)**, dihoskan secara percuma di **GitHub Pages** dan di-*embed* penuh ke dalam **Google Sites**, dengan **Google Sheets Induk (12 Tab: 10 Tahap 2 + 2 Tahun 3)** dan **Google Sheets Kehadiran Asing Tahap 2 & Tahun 3 (Mod Hybrid)** melalui **Google Apps Script**.

---

## Ciri-Ciri Utama

- **Dashboard & Status Unit:** Ringkasan KPI masa nyata (jumlah murid berdaftar, 16 unit aktif Tahap 2, purata kehadiran berpemberat, 3 Unit Proaktif teratas, rekod Pertandingan/PAJSK) serta jadual kemajuan telus merentas 5 Unit Beruniform, 6 Kelab & Persatuan dan 5 Sukan & Permainan.
- **Kehadiran Tahap 2 (Mod Hybrid — Google Sheets + Paparan View-Only + Takwim):**
  - Guru menanda kehadiran (checkbox P1–P15 + pemicu 1-klik **HADIR SEMUA**) terus di Google Sheets Kehadiran (`gas/KehadiranSheet.gs`) dengan kunci ketat sel.
  - Portal web memaparkan 16 butang pantas unit, paparan **Rekod Kehadiran** (ikut sesi & matriks P1–P15, paginasi 50/halaman), kehadiran guru penasihat, tab **Takwim Perjumpaan**, serta **Export PDF Rasmi B1 & Excel Unit**.
- **RPH & Laporan Mingguan (11 Medan Rasmi SKSJ — Tanpa Gambar):** Termasuk **Item 10: Penerapan Elemen PIKEBM**, tarik automatik kehadiran murid & guru, tarikh zon masa Malaysia (UTC+8), validasi medan wajib, edit/padam rekod lama, PDF tunggal & **Kompilasi Penuh P1–P15 sekaligus (1 PDF)**.
- **Kokurikulum Tahun 3 (Modul Berasingan · 15 Unit Tanpa Kelab Kerjaya):**
  - Menggunakan tab induk berasingan (`Murid_T3` & `RPH_T3`) dan buku kerja Google Sheets Kehadiran Tahun 3 (`gas/KehadiranTahun3Sheet.gs`, maks 50 murid/unit, 15 unit: 5 UB, 5 KP tanpa Kelab Kerjaya, 5 SP).
  - Tarikh takwim disegerak automatik daripada Tahap 2, dilengkapi paparan Kehadiran View-Only, borang RPH Tahun 3 (praset masa `11.30 a.m. - 12.30 p.m.`), serta eksport PDF/Excel khas Tahun 3.
- **Fail Digital (Google Drive):** Kesemua folder Google Drive SKSJ (16 unit + Pengurusan Sukan Sekolah) dengan **Penukar Tahun (`Sesi 2027` | `Arkib 2026` | `Arkib 2025` | `Arkib 2024`)** serta pautan terus ke **Senarai Semak Fail** (Google Doc).
- **Borang & E-Sijil (5 Modul Bersepadu):**
  1. **Pertandingan Sekolah & Penjana E-Sijil Pukal (ArtCraft E1 Diraja Songket):** Sokong pemenang Tempat 1–5 (individu & kumpulan besar 30+ murid), sampel 1 helai PDF, jana **1 PDF gabungan pukal** (perkongsian imej XObject pantas), serta PDF Laporan Pertandingan.
  2. **Laporan Aktiviti Kokurikulum (OPR):** 2–4 gambar (dimampat automatik di pelayar), simpan ke Google Sheets + Google Drive, tarik semula gambar Drive automatik untuk pratonton & eksport PDF rasmi B1.
  3. **Data Penyertaan & Pencapaian Murid (PAJSK):** Khusus untuk peringkat luar sekolah (Zon/Daerah hingga Antarabangsa), eksport PDF individu, PDF Keseluruhan & Excel Keseluruhan.
  4. **Analisis SWOT:** Fasa 1 (P1–4), Fasa 2 (P5–8), Fasa 3 (P9–12) dengan auto-muat rekod sedia ada & PDF laporan rasmi berstruktur.
  5. **AJK Murid & Carta Organisasi:** Templat rasmi 24 jawatan (Tahun 6, Tahun 5 & Tahun 4), paparan visual **Carta Organisasi** (Semua Tahun / Tahun 6 / 5 / 4), eksport **PDF Senarai AJK** & **PDF Carta Organisasi Vektor**.
- **Senarai Nama Murid (1 Sumber Induk):** Semak, cari, tapis mengikut **Kelas/Tahun** atau **Unit**, paginasi 50/halaman, serta eksport PDF & Excel.
- **Tetapan Sistem (Akses Admin Terasing):**
  1. **Pengurusan Murid (Tahap 2 & Tahun 3):** Tambah, kemaskini & padam murid (auto-segerak secara *batch* ke Google Sheets Kehadiran masing-masing).
  2. **Pusat Eksport:** Eksport penuh Tahap 2 (16 unit) & Tahun 3 (15 unit) serta eksport berasingan bagi setiap unit.
  3. **Konfigurasi Portal:** URL GAS Web App, pautan Google Sheets Kehadiran Tahap 2 & Tahun 3, maklumat sekolah & penandatangan rasmi (PK Kokurikulum & Guru Besar), tandatangan digital PNG Guru Besar (disegerak ke semua peranti) dan tukar kata laluan Admin (hash SHA-256 + salt di pelayan).

---

## Panduan Pemasangan Ringkas

### Langkah 1: Sediakan Google Sheets Induk (`gas/Code.gs`)
1. Cipta 1 fail **Google Sheets** baharu (cth: `KOKU360_SKSJ_2027`).
2. Buka **Extensions → Apps Script**, tampal keseluruhan kod daripada [`gas/Code.gs`](./gas/Code.gs) dan simpan.
3. Pilih fungsi **`setupDatabase`** dan klik **Run** (membina 12 tab automatik termasuk `Murid_T3` & `RPH_T3`).
4. Klik **Deploy → New deployment → Web app** (*Execute as: Me*, *Who has access: Anyone*) dan salin **Web App URL** (`/exec`).
   > **Nota kemas kini:** Untuk kemas kini kod `Code.gs` pada masa hadapan tanpa menukar URL, gunakan **Deploy → Manage deployments → Edit (ikon pensel) → Version: `New version` → Deploy**.

### Langkah 2: Sediakan Google Sheets Kehadiran Tahap 2 (`gas/KehadiranSheet.gs`) & Tahun 3 (`gas/KehadiranTahun3Sheet.gs`)
1. Cipta fail Google Sheets baharu bagi **Tahap 2** (`KOKU360_KEHADIRAN_SKSJ_2027`) dan **Tahun 3** (`KOKU360_KEHADIRAN_T3_SKSJ_2027`) dengan akaun Google yang sama.
2. Tampal [`gas/KehadiranSheet.gs`](./gas/KehadiranSheet.gs) (Tahap 2 — 16 unit) dan [`gas/KehadiranTahun3Sheet.gs`](./gas/KehadiranTahun3Sheet.gs) (Tahun 3 — 15 unit tanpa Kelab Kerjaya), pastikan `MASTER_SHEET_ID` sepadan dengan Sheets Induk, lalu simpan.
3. Jalankan fungsi bina buku kerja (`setupKehadiranWorkbook` / `setupKehadiranTahun3Workbook`) → segerak murid (`syncMuridFromMaster` / `syncMuridTahun3FromMaster`) → `applySheetProtections`.
4. Pautkan URL kedua-dua fail Sheets Kehadiran tersebut pada tab **Tetapan → Konfigurasi Portal** dalam Koku360.

### Langkah 3: Terbitkan ke GitHub Pages & Embed di Google Sites
1. Kemaskini `DEFAULT_GAS_URL` dalam [`src/config/appConfig.js`](./src/config/appConfig.js) jika perlu, lalu *push* ke cabang `main`.
2. Aliran kerja [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) akan membina dan menerbitkan laman web ke GitHub Pages secara automatik.
3. *Embed* URL GitHub Pages secara **Full page embed** dalam Google Sites sekolah.

---

## Pembangunan Tempatan (*Local Development*)

```bash
npm install
npm run dev
npm run build
```
