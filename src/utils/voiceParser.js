import { api } from './api';

/**
 * Instant client-side / offline parser for site measurement dictation.
 * Matches server/routes/ai.js fallback logic so mobile basements work offline.
 */
export function parseVoiceMeasurementLocally(transcript = '', defaultUnit = 'SFT') {
  const clean = String(transcript).trim();
  if (!clean) return [];

  const clauses = clean
    .split(/(?=\b(?:minus|less|deduct|cutout|cut|opening|plus|and|add)\b)/i)
    .map((c) => c.trim())
    .filter(Boolean);

  const items = [];
  for (const clause of clauses) {
    const isLess = /\b(minus|less|deduct|cutout|opening)\b/i.test(clause);
    let unit = defaultUnit || 'SFT';
    if (/\b(rft|running|skirting|sill|patti)\b/i.test(clause)) unit = 'RFT';
    else if (/\b(nos|number|hole|point|piece)\b/i.test(clause)) unit = 'NOS';

    const qtyByDim = clause.match(/(\d+(?:\.\d+)?)\s*(?:nos?|x|×)?\s*(\d+(?:\.\d+)?)\s*(?:by|x|×|\*)\s*(\d+(?:\.\d+)?)/i);
    const twoDim = clause.match(/(\d+(?:\.\d+)?)\s*(?:by|x|×|\*)\s*(\d+(?:\.\d+)?)/i);
    const singleNum = clause.match(/(\d+(?:\.\d+)?)/);

    let quantity = '1';
    let length = '';
    let height = '';

    if (qtyByDim && /\bnos?\b/i.test(clause.slice(0, qtyByDim.index + 12))) {
      quantity = qtyByDim[1];
      length = qtyByDim[2];
      height = unit === 'RFT' ? '' : qtyByDim[3];
    } else if (twoDim) {
      length = twoDim[1];
      height = unit === 'RFT' ? '' : twoDim[2];
    } else if (singleNum) {
      if (unit === 'NOS') quantity = singleNum[1];
      else length = singleNum[1];
    }

    const remark = clause
      .replace(/\b(minus|less|deduct|plus|and|add)\b/gi, '')
      .replace(/(\d+(?:\.\d+)?)\s*(?:by|x|×|\*)\s*(\d+(?:\.\d+)?)/gi, '')
      .replace(/\s+/g, ' ')
      .trim() || (isLess ? 'Opening Deduction' : 'Measured Work');

    if (length || height || (unit === 'NOS' && quantity)) {
      items.push({
        isLess,
        remark: remark.charAt(0).toUpperCase() + remark.slice(1),
        quantity,
        length,
        height,
        unit,
      });
    }
  }
  return items;
}

export async function parseVoiceWithAI(transcript, defaultUnit = 'SFT') {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { source: 'offline-parser', items: parseVoiceMeasurementLocally(transcript, defaultUnit) };
  }
  try {
    const res = await api.post('/ai/parse-voice', { transcript, defaultUnit });
    if (Array.isArray(res?.items) && res.items.length > 0) {
      return res;
    }
  } catch { /* fall through to local parser */ }
  return { source: 'local-parser', items: parseVoiceMeasurementLocally(transcript, defaultUnit) };
}
