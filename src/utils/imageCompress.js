/**
 * Pemampat Gambar Sisi Klien (Client-Side Image Compressor)
 * Mengecilkan gambar telefon (3-8 MB) kepada JPEG tajam ~130-180 KB secara automatik
 * supaya Laporan Aktiviti (2-4 gambar) muat naik pantas & PDF ringan.
 */
export function compressImageFile(file, maxDimension = 1200, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca fail gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak disokong.'));
      img.onload = () => {
        let { width, height } = img;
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
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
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
        let { width, height } = img;
        const scale = Math.min(1, maxWidth / width, maxHeight / height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/png');
        if (dataUrl.length > 46000) {
          // Kecilkan sekali lagi jika masih terlalu besar untuk 1 sel Google Sheets
          const c2 = document.createElement('canvas');
          c2.width = Math.max(1, Math.round(width * 0.65));
          c2.height = Math.max(1, Math.round(height * 0.65));
          const ctx2 = c2.getContext('2d');
          ctx2.clearRect(0, 0, c2.width, c2.height);
          ctx2.drawImage(img, 0, 0, c2.width, c2.height);
          resolve(c2.toDataURL('image/png'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
