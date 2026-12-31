/**
 * Pemampat Gambar Sisi Klien (Client-Side Image Compressor)
 * Mengecilkan gambar telefon (3-8 MB) kepada JPEG tajam ~130-180 KB secara automatik
 * supaya Laporan Aktiviti (2-4 gambar) muat naik pantas & PDF ringan.
 */
export function compressImageFile(file, maxDimension = 1200, quality = 0.78) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('Fail gambar tidak ditemui.'));
      return;
    }
    const nameLower = String(file.name || '').toLowerCase();
    const mimeLower = String(file.type || '').toLowerCase();
    if (nameLower.endsWith('.heic') || nameLower.endsWith('.heif') || mimeLower.includes('heic') || mimeLower.includes('heif')) {
      reject(new Error('Format HEIC/HEIF daripada iPhone tidak disokong pelayar ini. Sila pilih JPEG atau PNG (atau tukar tetapan kamera kepada Most Compatible).'));
      return;
    }
    if (file.size && file.size > 25 * 1024 * 1024) {
      reject(new Error('Saiz gambar melebihi had 25 MB. Sila pilih gambar yang lebih kecil.'));
      return;
    }
    if (mimeLower && !mimeLower.startsWith('image/')) {
      reject(new Error('Fail dipilih bukan imej yang sah (hanya JPEG, PNG atau WebP dibenarkan).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca fail gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak disokong. Sila guna format JPEG atau PNG.'));
      img.onload = () => {
        let { width, height } = img;
        if (!width || !height) {
          reject(new Error('Dimensi gambar tidak sah (0 piksel). Sila pilih fail JPEG/PNG yang sah.'));
          return;
        }
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Pelayar tidak dapat memproses kanvas imej buat sementara. Sila cuba lagi.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        // Lepaskan memori kanvas segera (penting untuk telefon Android RAM rendah)
        canvas.width = 0;
        canvas.height = 0;
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Mengecilkan imej PNG tandatangan secara lutsinar (preserve alpha) supaya tajam
 * pada E-Sijil A4 tetapi ringan (<25 KB / selamat bawah had 50,000 aksara sel Sheets).
 */
export function readTransparentPng(file, maxWidth = 420, maxHeight = 180) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca imej tandatangan.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format imej PNG tidak sah.'));
      img.onload = () => {
        const origW = img.width;
        const origH = img.height;
        if (!origW || !origH) {
          reject(new Error('Dimensi imej PNG tidak sah (0 piksel).'));
          return;
        }
        const baseScale = Math.min(1, maxWidth / origW, maxHeight / origH);
        let curW = Math.max(1, Math.round(origW * baseScale));
        let curH = Math.max(1, Math.round(origH * baseScale));

        const renderPng = (w, h) => {
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, w);
          canvas.height = Math.max(1, h);
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Pelayar tidak dapat memproses kanvas PNG buat sementara.');
          }
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          return canvas.toDataURL('image/png');
        };

        try {
          let dataUrl = renderPng(curW, curH);
          let attempts = 0;
          while (dataUrl.length > 46000 && attempts < 5 && curW > 40 && curH > 20) {
            curW = Math.max(40, Math.round(curW * 0.72));
            curH = Math.max(20, Math.round(curH * 0.72));
            dataUrl = renderPng(curW, curH);
            attempts++;
          }
          if (dataUrl.length > 48500) {
            reject(
              new Error(
                'Fail PNG tandatangan terlalu kompleks/besar untuk disimpan ke Google Sheets. Sila potong (crop) ruang kosong di sekeliling tandatangan dan muat naik semula.'
              )
            );
            return;
          }
          resolve(dataUrl);
        } catch (err) {
          reject(err);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
