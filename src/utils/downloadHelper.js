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
    .normalize('NFKD')
    .replace(/[\u0300-\u036F]/g, '') // buang tanda diakritik
    .replace(/[\u200B-\u200D\uFE0E\uFE0F\uFEFF]/g, '') // zero-width & variation selectors
    .replace(/[\uD800-\uDFFF]/g, '') // buang surrogate pairs (emoji)
    .replace(/[^\x20-\x7E]/g, '_') // kekalkan aksara ASCII selamat untuk semua OS/pelayar
    .replace(/[<>:"/\\|?*\x00-\x1F]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[_.-]+|[_.-]+$/g, '');
  return cleaned || fallback;
}

const POPUP_BASE_CSS =
  'body{font-family:system-ui,-apple-system,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;background:#f7f8fa;color:#0f172a;margin:0;padding:20px}' +
  '.box{background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:26px 28px;max-width:440px;width:100%;text-align:center;box-shadow:0 8px 28px rgba(15,23,42,.08)}' +
  '.bar{height:4px;background:linear-gradient(90deg,#a91d26 50%,#d4a017 50%);border-radius:99px;margin-bottom:18px}' +
  '.fname{font-size:12.5px;color:#475569;word-break:break-all;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px;margin:10px 0 16px}' +
  '.actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}' +
  '.btn{display:inline-block;padding:10px 18px;border-radius:10px;background:#a91d26;color:#fff;text-decoration:none;font-weight:600;font-size:13px}' +
  '.btn-sec{display:inline-block;padding:10px 16px;border-radius:10px;background:#fff;color:#1e293b;border:1px solid #cbd5e1;text-decoration:none;font-weight:600;font-size:13px}' +
  '.hint{font-size:11.5px;color:#64748b;margin-top:14px}';

function renderPopupShell(popup, titleText, buildBoxContent) {
  const doc = popup.document;
  doc.documentElement.lang = 'ms';
  doc.title = titleText;

  if (doc.head) {
    doc.head.textContent = '';
    const metaCharset = doc.createElement('meta');
    metaCharset.setAttribute('charset', 'utf-8');
    const metaViewport = doc.createElement('meta');
    metaViewport.name = 'viewport';
    metaViewport.content = 'width=device-width,initial-scale=1';
    const style = doc.createElement('style');
    style.textContent = POPUP_BASE_CSS;
    doc.head.append(metaCharset, metaViewport, style);
  }

  if (doc.body) {
    doc.body.textContent = '';
    const box = doc.createElement('div');
    box.className = 'box';
    const bar = doc.createElement('div');
    bar.className = 'bar';
    box.appendChild(bar);
    buildBoxContent(doc, box);
    doc.body.appendChild(box);
  }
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
      renderPopupShell(popup, 'Menjana Fail Koku360...', (doc, box) => {
        const heading = doc.createElement('h2');
        heading.style.cssText = 'margin:0 0 6px;font-size:16px';
        heading.textContent = 'Sedang Menjana Dokumen...';
        const desc = doc.createElement('p');
        desc.style.cssText = 'margin:0;font-size:12.5px;color:#64748b';
        desc.textContent = 'Sila tunggu sebentar, fail akan dimuat turun secara automatik.';
        box.append(heading, desc);
      });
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
        let downloadLink = null;
        let viewLink = null;
        let viewingInTab = false;
        let revoked = false;
        let revokeTimerId = null;

        const revokePopupUrl = (force = false) => {
          if (revoked) return;
          if (!force && viewingInTab) return;
          revoked = true;
          if (revokeTimerId !== null) {
            clearTimeout(revokeTimerId);
            revokeTimerId = null;
          }
          try {
            popup.URL.revokeObjectURL(popupUrl);
          } catch {}
        };

        renderPopupShell(popup, filename, (doc, box) => {
          const heading = doc.createElement('h2');
          heading.style.cssText = 'margin:0;font-size:17px';
          heading.textContent = 'Fail Koku360 Sedia Dimuat Turun';

          const fnameDiv = doc.createElement('div');
          fnameDiv.className = 'fname';
          fnameDiv.textContent = filename;

          const actions = doc.createElement('div');
          actions.className = 'actions';

          downloadLink = doc.createElement('a');
          downloadLink.id = 'dl';
          downloadLink.className = 'btn';
          downloadLink.href = popupUrl;
          downloadLink.setAttribute('download', filename);
          downloadLink.textContent = 'Muat Turun Fail';
          actions.appendChild(downloadLink);

          if (isPdf) {
            viewLink = doc.createElement('a');
            viewLink.className = 'btn-sec';
            viewLink.href = popupUrl;
            viewLink.rel = 'noopener';
            viewLink.textContent = 'Papar PDF di Tab Ini';
            viewLink.addEventListener('click', () => {
              viewingInTab = true;
            });
            actions.appendChild(viewLink);
          }

          const hint = doc.createElement('p');
          hint.className = 'hint';
          hint.textContent =
            'Muat turun bermula secara automatik. Anda boleh menutup tab ini selepas selesai.';

          box.append(heading, fnameDiv, actions, hint);
        });

        downloadLink?.click();
        try {
          popup.addEventListener('beforeunload', () => revokePopupUrl(false));
          popup.addEventListener('pagehide', () => revokePopupUrl(false));
        } catch {}
        revokeTimerId = setTimeout(() => revokePopupUrl(true), 600000);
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
