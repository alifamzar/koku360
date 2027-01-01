import { JAWATAN_AJK_TEMPLATE } from '../../data/sksjData';

export function safeParseArray(raw) {
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function createOprDraftId() {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return `LAP_${rand}`;
}

export function buildAjkRowsFromRecord(parsed = []) {
  const byKey = {};
  const byJawatan = {};
  parsed.forEach((item) => {
    if (!item) return;
    if (item.key) byKey[item.key] = item;
    if (item.jawatan) byJawatan[String(item.jawatan).trim().toLowerCase()] = item;
  });

  return JAWATAN_AJK_TEMPLATE.map((tpl) => {
    const match = byKey[tpl.key] || byJawatan[tpl.jawatan.toLowerCase()];
    if (!match) {
      return {
        key: tpl.key,
        tahun: tpl.tahun,
        jawatan: tpl.jawatan,
        idMurid: '',
        nama: '',
        kelas: '',
      };
    }
    const isDash = match.idMurid === '-' || String(match.nama || '').trim() === '-';
    return {
      key: tpl.key,
      tahun: tpl.tahun,
      jawatan: tpl.jawatan,
      idMurid: isDash ? '-' : match.idMurid || '',
      nama: isDash ? '-' : match.nama || '',
      kelas: isDash ? '-' : match.kelas || '',
    };
  });
}
