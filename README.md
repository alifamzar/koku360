# Koku360 · Portal Pengurusan Kokurikulum SK Subang Jaya (SKSJ)

Portal web bersepadu yang dibina dari awal (*from scratch*) untuk memudahkan urusan harian guru penasihat Unit Kokurikulum **Sekolah Kebangsaan Subang Jaya**, dihoskan secara percuma di **GitHub Pages** dan di-*embed* penuh ke dalam **Google Sites** (`sites.google.com/view/unitkokurikulumsksj`), dengan **1 Fail Google Sheets Induk (10 Tab)** melalui **Google Apps Script**.

---

## Ciri-Ciri Utama

- **Hab "Unit Saya" & Carian Pantas:** Guru pin unit yang diampu sekali sahaja untuk akses 1-klik ke Kehadiran, RPH, Fail Digital 2026 & Senarai Murid.
- **Kehadiran (Perjumpaan 1–15, sasaran min 12):** Butang *Murid Hadir Semua* / *Tidak Hadir Semua* / *Wakil Sekolah (PAJSK)*, kehadiran guru, edit/padam rekod lama, serta **Export PDF Rasmi B1 & Excel** mengikut Unit atau Penuh Hujung Tahun.
- **RPH & Laporan Mingguan (11 Medan Rasmi SKSJ — Tanpa Gambar):** Termasuk **Item 10: Penerapan Elemen PIKEBM**, tarik automatik kehadiran murid & guru, validasi medan wajib (cegah objektif/refleksi kosong), edit/padam rekod lama, PDF tunggal & **Kompilasi Penuh P1–P15 sekaligus (1 PDF)**.
- **Fail Digital (Google Drive):** Kesemua 50 folder Google Drive SKSJ (16 unit + Sukan Sekolah + Rujukan Fail) dengan **Penukar Tahun (`2026` | `2025` | `2024`)** dan **Senarai Semak Kandungan Fail**.
- **Borang Digital Bersepadu (Tanpa Autocrat):**
  1. **Laporan Aktiviti Kokurikulum:** 2–4 gambar (dimampat automatik di pelayar), simpan ke Sheets + Drive, PDF rasmi B1 & status semakan PK Kokurikulum.
  2. **Pertandingan Peringkat Sekolah & Penjana E-Sijil Pukal (ArtCraft E1 Diraja Songket):** Sokong pemenang individu & kumpulan besar (30+ murid setiap kedudukan), auto-selaras ke Data PAJSK, dan jana **1 PDF gabungan pukal** dalam ~2 saat!
  3. **Data Penyertaan & Pencapaian Murid:** Pilih murid dari pangkalan data induk + Export Excel PAJSK.
  4. **Analisis SWOT:** Fasa 1 (P1–4), Fasa 2 (P5–8), Fasa 3 (P9–12) + PDF 4-Kuadran rasmi.
  5. **AJK Murid:** Pilih ahli unit sendiri + Export PDF AJK & E-Sijil Penghargaan AJK (ArtCraft E1).
- **Senarai Nama Murid (1 Sumber Induk):** Semak, tapis & eksport PDF/Excel mengikut **Kelas/Tahun** atau **Unit**, serta import pukal (*copy-paste* dari Excel/Sheets).
- **Status Unit:** Papan kemajuan telus terbuka untuk semua guru memantau kelengkapan 16 unit + pautan terus ke **E-PAJSK 2026**.

---

## Panduan Pemasangan Lengkap (3 Langkah)

### Langkah 1: Sediakan Pangkalan Data Google Sheets & Apps Script (3 Minit)
1. Cipta 1 fail **Google Sheets** baharu (cth: `KOKU360_SKSJ_2026`).
2. Buka menu **Extensions → Apps Script**.
3. Padam kod asal dalam `Code.gs`, kemudian salin dan tampal keseluruhan kod daripada fail [`gas/Code.gs`](./gas/Code.gs).
4. Simpan (`Ctrl + S`), pilih fungsi **`setupDatabase`** pada menu pilihan di atas, kemudian klik **Run** (berikan kebenaran Google sekali sahaja).
   - Skrip akan mencipta kesemua **10 tab** (`Tetapan`, `Murid`, `Kehadiran_Sesi`, `Kehadiran_Murid`, `RPH`, `Laporan_Aktiviti`, `Penyertaan_Pencapaian`, `SWOT`, `Pertandingan_Sekolah`, `AJK_Murid`) secara automatik!
5. Klik **Deploy → New deployment → Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
   - Klik **Deploy** dan salin **Web App URL** (berakhir dengan `/exec`).

### Langkah 2: Aktifkan GitHub Pages
1. Masukkan Web App URL tadi ke dalam `src/config/appConfig.js` pada pemboleh ubah `DEFAULT_GAS_URL` (atau boleh juga tampal terus dalam halaman **Tetapan** aplikasi).
2. *Push* projek ini ke repositori GitHub anda (cabang `main`).
3. Dalam GitHub repo, buka **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. Aliran kerja `.github/workflows/deploy.yml` akan membina dan menerbitkan laman web anda secara automatik ke `https://<username>.github.io/<repo>/`.

### Langkah 3: Port / Embed Penuh di Google Sites
1. Buka editor Google Sites (`sites.google.com/view/unitkokurikulumsksj`).
2. Cipta halaman utama baharu (atau kosongkan halaman `UTAMA`) dan pilih **Pages → + → Full page embed**.
3. Tampal URL GitHub Pages anda (`https://<username>.github.io/<repo>/`).
4. Sembunyikan halaman-halaman legasi lama (`UTAMA_OLD`, `PAJSK` 2025, `TAKWIM` 2025, `TRACKER`, duplikasi `AJK MURID 2026`) daripada navigasi & carian Google Sites, kemudian klik **Publish**!

---

## Pembangunan Tempatan (*Local Development*)

```bash
npm install
npm run dev
npm run build
```
