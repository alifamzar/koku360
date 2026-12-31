/**
 * Utiliti muat turun fail yang serasi dengan pelayar biasa, peranti mudah alih
 * serta Google Sites Full Page Embed (sandboxed cross-origin iframe tanpa allow-downloads).
 */

export function isEmbeddedInIframe() {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function isWhatsAppOrInAppBrowser() {
  try {
    const ua = navigator.userAgent || '';
    return /\b(WhatsApp|FBAN|FBAV|Instagram|Line|MicroMessenger)\b/i.test(ua);
  } catch {
    return false;
  }
}

export function sanitizeFilename(name, fallback = 'dokumen_koku360') {
  const cleaned = String(name || '')
    .replace(/[<>:"/\\|?*\x00-\x1F·•–—]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  return cleaned || fallback;
}

/**
 * Buka tab muat turun secara segerak (synchronous) sebaik pengguna klik butang
 * supaya penyekat popup Chrome & Safari iOS tidak menyekat tab baharu selepas operasi async PDF.
 */
export function prepareIframeDownloadPopup() {
  if (!isEmbeddedInIframe()) return null;
  try {
    const popup = window.open('', '_blank');
    if (popup && !popup.closed) {
      popup.document.open();
      popup.document.write(
        '<!doctype html><html lang="ms"><head><meta charset="utf-8"/>' +
          '<meta name="viewport" content="width=device-width,initial-scale=1"/>' +
          '<title>Menjana Fail Koku360...</title>' +
          '<style>body{font-family:system-ui,-apple-system,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;background:#f7f8fa;color:#0f172a;margin:0;padding:20px}' +
          '.box{background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:26px 28px;max-width:420px;width:100%;text-align:center;box-shadow:0 8px 28px rgba(15,23,42,.08)}' +
          '.bar{height:4px;background:linear-gradient(90deg,#a91d26 50%,#d4a017 50%);border-radius:99px;margin-bottom:18px}</style></head>' +
          '<body><div class="box"><div class="bar"></div><h2 style="margin:0 0 6px;font-size:16px">Sedang Menjana Dokumen...</h2>' +
          '<p style="margin:0;font-size:12.5px;color:#64748b">Sila tunggu sebentar, fail akan dimuat turun secara automatik.</p></div></body></html>'
      );
      popup.document.close();
      return popup;
    }
  } catch {}
  return null;
}

/**
 * Mencetuskan muat turun fail daripada ArrayBuffer / Uint8Array / Blob.
 * Apabila berjalan di dalam Google Sites iframe (di mana sandbox boleh menyekat `allow-downloads`),
 * Blob dicipta terus di dalam konteks tab baharu (yang bebas daripada sandbox melalui
 * `allow-popups-to-escape-sandbox`) lalu dicetuskan muat turun automatik dengan nama fail sebenar!
 */
let lastDownloadFilename = '';
let lastDownloadTs = 0;
const DUPLICATE_DOWNLOAD_COOLDOWN_MS = 1200;

export async function triggerBlobDownload(blob, rawFilename, options = {}) {
  const { extension = '', existingPopup = null } = options;
  let filename = sanitizeFilename(rawFilename);
  if (extension && !filename.toLowerCase().endsWith(extension.toLowerCase())) {
    filename += extension;
  }

  // Sekat muat turun fail berganda akibat double-click pantas (<1.2s) bagi fail PDF/Excel ringan
  const now = Date.now();
  if (filename === lastDownloadFilename && now - lastDownloadTs < DUPLICATE_DOWNLOAD_COOLDOWN_MS) {
    if (existingPopup && !existingPopup.closed) {
      try {
        existingPopup.close();
      } catch {}
    }
    return filename;
  }
  lastDownloadFilename = filename;
  lastDownloadTs = now;

  const inIframe = isEmbeddedInIframe();

  if (inIframe) {
    let popup = existingPopup && !existingPopup.closed ? existingPopup : null;
    if (!popup) {
      try {
        popup = window.open('', '_blank');
      } catch {
        popup = null;
      }
    }

    if (popup && !popup.closed) {
      try {
        const buffer = await blob.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        // Cipta Blob & ObjectURL di dalam realm tab baharu (un-sandboxed) supaya Chrome/Safari
        // membenarkan muat turun automatik walaupun iframe induk tiada `allow-downloads`!
        const popupBlob = new popup.Blob([bytes], { type: blob.type || 'application/octet-stream' });
        const popupUrl = popup.URL.createObjectURL(popupBlob);
        const isPdf = blob.type === 'application/pdf';
        const safeTitle = filename.replace(/[<>&"']/g, '');
        const viewBtn = isPdf
          ? `<a class="btn-sec" href="${popupUrl}" rel="noopener">Papar PDF di Tab Ini</a>`
          : '';

        popup.document.open();
        popup.document.write(
          `<!doctype html><html lang="ms"><head><meta charset="utf-8"/>` +
            `<meta name="viewport" content="width=device-width,initial-scale=1"/>` +
            `<title>${safeTitle}</title>` +
            `<style>body{font-family:system-ui,-apple-system,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;background:#f7f8fa;color:#0f172a;margin:0;padding:20px}` +
            `.box{background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:26px 28px;max-width:440px;width:100%;text-align:center;box-shadow:0 8px 28px rgba(15,23,42,.08)}` +
            `.bar{height:4px;background:linear-gradient(90deg,#a91d26 50%,#d4a017 50%);border-radius:99px;margin-bottom:18px}` +
            `.fname{font-size:12.5px;color:#475569;word-break:break-all;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px;margin:10px 0 16px}` +
            `.actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}` +
            `.btn{display:inline-block;padding:10px 18px;border-radius:10px;background:#a91d26;color:#fff;text-decoration:none;font-weight:600;font-size:13px}` +
            `.btn-sec{display:inline-block;padding:10px 16px;border-radius:10px;background:#fff;color:#1e293b;border:1px solid #cbd5e1;text-decoration:none;font-weight:600;font-size:13px}` +
            `.hint{font-size:11.5px;color:#64748b;margin-top:14px}</style></head>` +
            `<body><div class="box"><div class="bar"></div>` +
            `<h2 style="margin:0;font-size:17px">Fail Koku360 Sedia Dimuat Turun</h2>` +
            `<div class="fname">${safeTitle}</div>` +
            `<div class="actions"><a id="dl" class="btn" href="${popupUrl}" download="${safeTitle}">Muat Turun Fail</a>${viewBtn}</div>` +
            `<p class="hint">Muat turun bermula secara automatik. Anda boleh menutup tab ini selepas selesai.</p></div>` +
            `<script>var a=document.getElementById('dl');if(a)a.click();</script></body></html>`
        );
        popup.document.close();
        try {
          popup.addEventListener('beforeunload', () => {
            try {
              popup.URL.revokeObjectURL(popupUrl);
            } catch {}
          });
        } catch {}
        setTimeout(() => {
          try {
            popup.URL.revokeObjectURL(popupUrl);
          } catch {}
        }, 600000);
        return filename;
      } catch {
        try {
          popup.close();
        } catch {}
      }
    }
  }

  // Pelayar standard (tab penuh) atau fallback jika popup disekat
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  if (inIframe) {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 15000);
  return filename;
}
