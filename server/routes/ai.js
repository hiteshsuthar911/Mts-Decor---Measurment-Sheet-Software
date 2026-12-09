const router = require('express').Router();
const auth = require('../middleware/authMiddleware');
const Company = require('../models/Company');

async function resolveGeminiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();
  const company = await Company.findOne({ slug: 'mts-decor' }).select('geminiApiKey');
  return company?.geminiApiKey ? company.geminiApiKey.trim() : '';
}

/**
 * Deterministic fallback parser for spoken site measurements when Gemini API key is absent/offline.
 * Handles examples like:
 *   "living room wall tile 14.5 by 10 minus window 5 by 4"
 *   "2 door opening 3 x 7 less"
 */
function parseVoiceLocally(transcript = '') {
  const clean = String(transcript).trim();
  if (!clean) return { items: [] };

  // Split by deduction / addition clause markers while retaining the marker
  const clauses = clean
    .split(/(?=\b(?:minus|less|deduct|cutout|cut|opening|plus|and|add)\b)/i)
    .map((c) => c.trim())
    .filter(Boolean);

  const items = [];
  for (const clause of clauses) {
    const isLess = /\b(minus|less|deduct|cutout|opening)\b/i.test(clause);
    // Detect unit hints
    let unit = 'SFT';
    if (/\b(rft|running|skirting|sill|patti)\b/i.test(clause)) unit = 'RFT';
    else if (/\b(nos|number|hole|point|piece)\b/i.test(clause)) unit = 'NOS';

    // Match patterns like "2 nos 14.5 by 10" or "14.5 x 10" or "length 14.5"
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
      if (unit === 'NOS') {
        quantity = singleNum[1];
      } else {
        length = singleNum[1];
      }
    }

    // Build clean remark text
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

  return { source: 'local-parser', items };
}

async function callGemini(apiKey, parts, preferredModels = ['gemini-3.5-flash-lite', 'gemini-flash-latest']) {
  let lastError = null;
  for (const model of preferredModels) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.1,
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      lastError = new Error(`Gemini API (${model}) returned ${res.status}: ${errText.slice(0, 200)}`);
      continue;
    }

    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    return { model, data: JSON.parse(text) };
  }
  throw lastError || new Error('All Gemini models failed.');
}

// POST /api/ai/parse-voice — Parse site measurement dictation into structured rows
router.post('/parse-voice', auth, async (req, res) => {
  try {
    const { transcript, defaultUnit = 'SFT' } = req.body || {};
    if (!transcript || !String(transcript).trim()) {
      return res.status(400).json({ message: 'Voice transcript is required.' });
    }

    const apiKey = await resolveGeminiKey();
    if (!apiKey) {
      const local = parseVoiceLocally(transcript);
      return res.json(local);
    }

    const prompt = `You are a civil & interior quantity surveyor assistant for MTS Decor in India.
Convert the following site engineer voice dictation (English / Hinglish / Gujarati terms) into structured measurement line items.
Default unit if unspecified: ${defaultUnit}.
IMPORTANT FIELD RULES:
- "quantity": the repeat count / number of items (e.g. "1" by default, "2" if they say "two doors" or "2 windows"). NEVER put length * height inside "quantity".
- "length": the length dimension in feet/meters as a decimal string.
- "height": the height/width dimension in feet/meters as a decimal string (MUST be "" for "RFT" or "NOS").
- "unit": "SFT" (area: quantity x length x height), "RFT" (running length: quantity x length), or "NOS" (count: quantity only, length="", height="").
- "isLess": true for deductions ("minus", "less", "deduct", "door", "window", "cutout", "opening"), false for additions.
Return strictly JSON with shape:
{
  "items": [
    {
      "isLess": boolean,
      "remark": string,
      "quantity": string,
      "length": string,
      "height": string,
      "unit": "SFT" | "RFT" | "NOS"
    }
  ]
}
Dictation: "${String(transcript).trim()}"`;

    try {
      const { model, data: aiResult } = await callGemini(apiKey, [{ text: prompt }], ['gemini-3.5-flash-lite', 'gemini-3.5-flash']);
      if (Array.isArray(aiResult?.items) && aiResult.items.length > 0) {
        return res.json({ source: model, items: aiResult.items });
      }
    } catch (aiErr) {
      console.warn('Gemini voice fallback to local parser:', aiErr.message);
    }

    const local = parseVoiceLocally(transcript);
    res.json(local);
  } catch (err) {
    console.error('AI PARSE VOICE ERROR:', err);
    res.status(500).json({ message: 'Failed to parse voice measurement.' });
  }
});

// POST /api/ai/extract-drawing — Extract rooms & dimensions from architectural PDF/image via Gemini Vision
router.post('/extract-drawing', auth, async (req, res) => {
  try {
    const { fileBase64, mimeType, fileName } = req.body || {};
    if (!fileBase64 || !mimeType) {
      return res.status(400).json({ message: 'Drawing file data and mimeType are required.' });
    }

    const apiKey = await resolveGeminiKey();
    if (!apiKey) {
      return res.status(400).json({
        needsApiKey: true,
        message: 'Google Gemini API key is not configured yet. Add your free key in Admin Panel → MTS Decor Profile to enable AI Blueprint/PDF Extraction.',
      });
    }

    const cleanBase64 = String(fileBase64).includes(',') ? String(fileBase64).split(',')[1] : String(fileBase64);

    const prompt = `You are an expert civil Quantity Surveyor analyzing an architectural floor plan or elevation drawing (${fileName || 'drawing'}).
Extract all visible rooms, walls, floors, or measurement zones and their dimensions (converted to feet as decimal numbers where possible, e.g. 12'-6" => "12.50") plus any obvious door/window opening deductions.
IMPORTANT: "quantity" is ONLY the count/repeat multiplier (e.g. "1" for a single room/wall, "2" for two identical windows) — NEVER put the multiplied area in "quantity". For "RFT" items keep "height": "".
Return strictly JSON with shape:
{
  "areas": [
    {
      "room": string,
      "floor": string,
      "flat": string,
      "parentCategory": string,
      "items": [
        {
          "isLess": boolean,
          "remark": string,
          "quantity": string,
          "length": string,
          "height": string,
          "unit": "SFT" | "RFT" | "NOS"
        }
      ]
    }
  ]
}`;

    const { model, data: aiResult } = await callGemini(
      apiKey,
      [
        { text: prompt },
        { inlineData: { mimeType, data: cleanBase64 } },
      ],
      ['gemini-3.5-flash', 'gemini-3.5-flash-lite']
    );

    const areas = Array.isArray(aiResult?.areas) ? aiResult.areas : [];
    res.json({ source: model, areas });
  } catch (err) {
    console.error('AI EXTRACT DRAWING ERROR:', err);
    res.status(500).json({ message: err.message || 'Failed to analyze architectural drawing.' });
  }
});

/**
 * Deterministic civil QS rule engine to catch exact numeric/math/deduction anomalies.
 */
function runDeterministicAudit(areas = [], billingMode = false) {
  const issues = [];
  const wallRegex = /\b(wall|dado|plaster|paint|putty|elevation|partition|cladding)\b/i;

  areas.forEach((area, aIdx) => {
    const items = Array.isArray(area.items) ? area.items : [];
    if (items.length === 0) return;

    const category = area.parentCategory === 'Other'
      ? (area.customParentCategory || 'General Work')
      : (area.parentCategory || 'General Work');
    const loc = `${area.room || 'Area #' + (aIdx + 1)}${area.floor ? ` (${area.floor}${area.flat ? ' / ' + area.flat : ''})` : ''}`;

    const unitsUsed = new Set();
    let grossQty = 0;
    let lessQty = 0;
    let hasLessRow = false;
    const seenKeys = new Map();

    items.forEach((item, rIdx) => {
      const unit = String(item.unit || 'SFT').toUpperCase();
      unitsUsed.add(unit);

      const qty = parseFloat(item.quantity) || 0;
      const len = parseFloat(item.length) || 0;
      const ht = parseFloat(item.height) || 0;
      const rate = parseFloat(item.rate) || 0;

      const rowTot = unit === 'NOS'
        ? qty
        : (unit === 'RFT' || unit === 'RMT'
          ? (qty || 1) * len
          : (qty || 1) * len * ht);

      if (item.isLess) {
        hasLessRow = true;
        lessQty += rowTot;
      } else {
        grossQty += rowTot;
      }

      // 1. Decimal typo detector (e.g. 145 ft instead of 14.5 ft, or 105 ft height)
      if (len > 65 && unit !== 'NOS') {
        issues.push({
          severity: 'HIGH',
          category: 'Decimal Typo Check',
          areaIndex: aIdx,
          areaId: area.id,
          location: loc,
          title: `Row #${rIdx + 1}: Length "${len}" looks unusually large`,
          detail: `"${item.remark || category}" has length ${len} (${unit}). Check if a decimal point was missed (e.g. ${(len / 10).toFixed(1)} instead of ${len}).`,
          suggestion: `Verify site tape reading for Row #${rIdx + 1}.`,
        });
      }
      if (ht > 20 && !['RFT', 'RMT', 'NOS'].includes(unit)) {
        issues.push({
          severity: 'HIGH',
          category: 'Decimal Typo Check',
          areaIndex: aIdx,
          areaId: area.id,
          location: loc,
          title: `Row #${rIdx + 1}: Height "${ht}" looks unusually tall`,
          detail: `"${item.remark || category}" has height ${ht}. Standard interior wall heights are 7–14 ft; check for missing decimal (e.g. ${(ht / 10).toFixed(1)}).`,
          suggestion: `Confirm height dimension on Row #${rIdx + 1}.`,
        });
      }

      // 2. Missing rate in Billing Mode
      if (billingMode && rowTot > 0 && rate <= 0) {
        issues.push({
          severity: 'MEDIUM',
          category: 'Missing Billing Rate',
          areaIndex: aIdx,
          areaId: area.id,
          location: loc,
          title: `Row #${rIdx + 1}: ₹0 / Blank Rate in Billing Mode`,
          detail: `"${item.remark || category}" has ${rowTot.toFixed(2)} ${unit} measured with no unit rate.`,
          suggestion: 'Assign a rate in the row or apply Rate Master before sending bill.',
        });
      }

      // 3. Duplicate row detection
      const dupKey = `${item.isLess ? 'L' : 'A'}|${String(item.remark || '').trim().toLowerCase()}|${unit}|${qty}|${len}|${ht}`;
      if (len > 0 || (unit === 'NOS' && qty > 0)) {
        if (seenKeys.has(dupKey)) {
          issues.push({
            severity: 'MEDIUM',
            category: 'Possible Duplicate Row',
            areaIndex: aIdx,
            areaId: area.id,
            location: loc,
            title: `Row #${rIdx + 1} matches Row #${seenKeys.get(dupKey) + 1}`,
            detail: `Identical "${item.remark || category}" dimensions (${qty} × ${len}${ht ? ' × ' + ht : ''} ${unit}) appear twice in the same area.`,
            suggestion: 'Confirm this is a separate wall/cut and not an accidental double entry.',
          });
        } else {
          seenKeys.set(dupKey, rIdx);
        }
      }
    });

    // 4. Mixed units in the same area
    if (unitsUsed.size > 1) {
      issues.push({
        severity: 'HIGH',
        category: 'Mixed Units Warning',
        areaIndex: aIdx,
        areaId: area.id,
        location: loc,
        title: `Mixed units (${Array.from(unitsUsed).join(', ')}) inside one Area`,
        detail: `${category} in ${loc} mixes incompatible units. Totals across SFT, RFT, and NOS should be separated into dedicated areas.`,
        suggestion: 'Split RFT/NOS items into their own category area for clean abstract roll-ups.',
      });
    }

    // 5. Missing door/window deduction on wall/dado/plaster areas
    if ((wallRegex.test(category) || wallRegex.test(area.room || '')) && grossQty >= 60 && !hasLessRow) {
      issues.push({
        severity: 'MEDIUM',
        category: 'Missing Deduction Check',
        areaIndex: aIdx,
        areaId: area.id,
        location: loc,
        title: `Wall area (${grossQty.toFixed(1)} SFT) has 0 LESS deductions`,
        detail: `${category} in ${loc} measures ${grossQty.toFixed(1)} SFT with no door, window, or switchboard opening deductions. Clients/PMCs frequently reject wall bills without opening deductions.`,
        suggestion: 'Verify whether doors/windows exist here and add −LESS rows if applicable.',
      });
    }

    // 6. Negative net quantity
    if (lessQty > grossQty) {
      issues.push({
        severity: 'HIGH',
        category: 'Negative Net Total',
        areaIndex: aIdx,
        areaId: area.id,
        location: loc,
        title: `Deductions (${lessQty.toFixed(1)}) exceed Additions (${grossQty.toFixed(1)})`,
        detail: `${loc} results in a negative net measurement (${(grossQty - lessQty).toFixed(2)}).`,
        suggestion: 'Check +ADD vs −LESS flags in this area.',
      });
    }
  });

  return issues;
}

// POST /api/ai/audit-sheet — One-Click AI + Civil Rule Measurement Audit before billing
router.post('/audit-sheet', auth, async (req, res) => {
  try {
    const { projectName = 'Measurement Sheet', billingMode = false, areas = [] } = req.body || {};
    if (!Array.isArray(areas) || areas.length === 0) {
      return res.status(400).json({ message: 'No measurement areas available to audit.' });
    }

    const ruleIssues = runDeterministicAudit(areas, Boolean(billingMode));
    let aiIssues = [];
    let aiModelUsed = 'civil-rules-only';

    // Compact summary sent to Gemini to inspect subtle QS / rate / civil context outliers
    const compactAreas = areas.slice(0, 60).map((a, idx) => ({
      areaIndex: idx,
      areaId: a.id,
      room: a.room || '',
      floor: a.floor || '',
      flat: a.flat || '',
      category: a.parentCategory === 'Other' ? (a.customParentCategory || 'Other') : (a.parentCategory || ''),
      items: (a.items || []).slice(0, 25).map((it, rIdx) => ({
        row: rIdx + 1,
        type: it.isLess ? 'LESS' : 'ADD',
        remark: it.remark || '',
        unit: it.unit || 'SFT',
        qty: it.quantity || '1',
        len: it.length || '',
        ht: it.height || '',
        rate: billingMode ? (it.rate || '0') : undefined,
      })),
    }));

    const apiKey = await resolveGeminiKey();
    if (apiKey) {
      const prompt = `You are a strict Indian civil & interior Quantity Surveyor auditing a contractor measurement sheet ("${projectName}", billingMode=${Boolean(billingMode)}) before sending it to a Client/PMC.
Review the areas below and report ONLY genuine, high-signal anomalies that were NOT already obvious typos:
1. Unusual unit rate outliers vs normal Indian turnkey civil/interior market rates (only if billingMode is true and rate > 0, e.g. tiling @ ₹5/SFT or ₹4500/SFT).
2. Mismatched unit vs work category (e.g. Kitchen Platform or Stone Sill measured in NOS instead of RFT, or Flooring measured in RFT).
3. Suspicious rounded dimensions or category-to-room mismatches.
Keep it concise (max 5 findings). If everything looks solid, return {"issues": []}.
Return strictly JSON:
{
  "issues": [
    {
      "severity": "HIGH" | "MEDIUM" | "LOW",
      "category": string,
      "areaIndex": number,
      "title": string,
      "detail": string,
      "suggestion": string
    }
  ]
}
Areas: ${JSON.stringify(compactAreas)}`;

      try {
        const { model, data: aiResult } = await callGemini(
          apiKey,
          [{ text: prompt }],
          ['gemini-3.5-flash-lite', 'gemini-3.5-flash']
        );
        aiModelUsed = model;
        if (Array.isArray(aiResult?.issues)) {
          aiIssues = aiResult.issues.map((iss) => {
            const idx = Math.max(0, Math.min(areas.length - 1, Number(iss.areaIndex) || 0));
            const targetArea = areas[idx] || {};
            return {
              severity: ['HIGH', 'MEDIUM', 'LOW'].includes(iss.severity) ? iss.severity : 'LOW',
              category: iss.category || 'AI QS Insight',
              areaIndex: idx,
              areaId: targetArea.id,
              location: `${targetArea.room || 'Area #' + (idx + 1)}${targetArea.floor ? ` (${targetArea.floor})` : ''}`,
              title: String(iss.title || 'AI Observation'),
              detail: String(iss.detail || ''),
              suggestion: String(iss.suggestion || ''),
              fromAi: true,
            };
          });
        }
      } catch (aiErr) {
        console.warn('Gemini audit step skipped, using deterministic audit:', aiErr.message);
      }
    }

    const combined = [...ruleIssues, ...aiIssues];
    const highCount = combined.filter((i) => i.severity === 'HIGH').length;
    const medCount = combined.filter((i) => i.severity === 'MEDIUM').length;
    const score = Math.max(0, 100 - highCount * 15 - medCount * 6 - (combined.length - highCount - medCount) * 2);

    res.json({
      source: aiModelUsed,
      score,
      totalAreasAudited: areas.length,
      summary: {
        high: highCount,
        medium: medCount,
        low: combined.length - highCount - medCount,
      },
      issues: combined,
    });
  } catch (err) {
    console.error('AI AUDIT SHEET ERROR:', err);
    res.status(500).json({ message: 'Failed to audit measurement sheet.' });
  }
});

module.exports = router;
