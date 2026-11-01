// Rate Master Library for Contractor & RA Billing
// Standard rates mapped 1:1 to all Work Categories in CATEGORIZED_WORK_TYPES

export const DEFAULT_RATES = {
  // ── Wall Tiles & Slabs ──
  'Design Wall Tiles': { rate: 100.00, unit: 'SFT', trade: 'Wall Tiles & Slabs', description: 'Wall Tiles & Slabs - Design Wall Tiles' },
  'Subway Wall Tiles': { rate: 100.00, unit: 'SFT', trade: 'Wall Tiles & Slabs', description: 'Wall Tiles & Slabs - Subway Wall Tiles' },
  '600 X 1200 Wall Tiles': { rate: 60.00, unit: 'SFT', trade: 'Wall Tiles & Slabs', description: 'Wall Tiles & Slabs - 600 X 1200 Wall Tiles' },
  '800 X 1600 Wall Tiles': { rate: 60.00, unit: 'SFT', trade: 'Wall Tiles & Slabs', description: 'Wall Tiles & Slabs - 800 X 1600 Wall Tiles' },
  '1200 X 1800 Wall Tiles': { rate: 130.00, unit: 'SFT', trade: 'Wall Tiles & Slabs', description: 'Wall Tiles & Slabs - 1200 X 1800 Wall Tiles' },
  '1200 X 9400 Wall Tiles': { rate: 150.00, unit: 'SFT', trade: 'Wall Tiles & Slabs', description: 'Wall Tiles & Slabs - 1200 X 9400 Wall Tiles' },
  'Plain Sada Tiles': { rate: 40.00, unit: 'SFT', trade: 'Wall Tiles & Slabs', description: 'Wall Tiles & Slabs - Plain Sada Tiles' },
  'Wall Tiles': { rate: 55.00, unit: 'RFT', trade: 'Wall Tiles & Slabs', description: 'Wall Tiles & Slabs - Wall Tiles' },
  'Dado Italian Marble': { rate: 160.00, unit: 'SFT', trade: 'Wall Tiles & Slabs', description: 'Wall Tiles & Slabs - Dado Italian Marble' },

  // ── Flooring, Koba & Italian Marble ──
  'Floor Tiles': { rate: 0.00, unit: 'SFT', trade: 'Flooring, Koba & Italian Marble', description: 'Flooring, Koba & Italian Marble - Floor Tiles' },
  'Floor Tile with Koba 600x1200': { rate: 86.00, unit: 'SFT', trade: 'Flooring, Koba & Italian Marble', description: 'Flooring, Koba & Italian Marble - Floor Tile with Koba 600x1200' },
  'Floor Tile with Koba 800x1600': { rate: 97.00, unit: 'SFT', trade: 'Flooring, Koba & Italian Marble', description: 'Flooring, Koba & Italian Marble - Floor Tile with Koba 800x1600' },
  'Floor Tile with Koba 1200x1800': { rate: 97.00, unit: 'SFT', trade: 'Flooring, Koba & Italian Marble', description: 'Flooring, Koba & Italian Marble - Floor Tile with Koba 1200x1800' },
  'Floor Tile with Koba 1200x9400': { rate: 120.00, unit: 'SFT', trade: 'Flooring, Koba & Italian Marble', description: 'Flooring, Koba & Italian Marble - Floor Tile with Koba 1200x9400' },
  'Design Floor Tiles': { rate: 120.00, unit: 'SFT', trade: 'Flooring, Koba & Italian Marble', description: 'Flooring, Koba & Italian Marble - Design Floor Tiles' },
  'Design Floor Tiles with Koba': { rate: 150.00, unit: 'SFT', trade: 'Flooring, Koba & Italian Marble', description: 'Flooring, Koba & Italian Marble - Design Floor Tiles with Koba' },
  'Floor Italian Marble': { rate: 110.00, unit: 'SFT', trade: 'Flooring, Koba & Italian Marble', description: 'Flooring, Koba & Italian Marble - Floor Italian Marble' },
  'Flooring Italian Marble with Koba': { rate: 140.00, unit: 'SFT', trade: 'Flooring, Koba & Italian Marble', description: 'Flooring, Koba & Italian Marble - Flooring Italian Marble with Koba' },
  'Kota Stone Filling': { rate: 80.00, unit: 'SFT', trade: 'Flooring, Koba & Italian Marble', description: 'Flooring, Koba & Italian Marble - Kota Stone Filling' },
  'Koba': { rate: 30.00, unit: 'SFT', trade: 'Flooring, Koba & Italian Marble', description: 'Flooring, Koba & Italian Marble - Koba' },
  'Patta Tiles': { rate: 70.00, unit: 'SFT', trade: 'Flooring, Koba & Italian Marble', description: 'Flooring, Koba & Italian Marble - Patta Tiles' },
  'Patta Tile with Koba (4mm space)': { rate: 100.00, unit: 'SFT', trade: 'Flooring, Koba & Italian Marble', description: 'Flooring, Koba & Italian Marble - Patta Tile with Koba (4mm space)' },
  'Patta Tile with (4mm space)': { rate: 70.00, unit: 'SFT', trade: 'Flooring, Koba & Italian Marble', description: 'Flooring, Koba & Italian Marble - Patta Tile with (4mm space)' },

  // ── Sills & Skirting ──
  'Spotted Marble Sill': { rate: 55.00, unit: 'RFT', trade: 'Sills & Skirting', description: 'Sills & Skirting - Spotted Marble Sill' },
  'Stone Sill': { rate: 82.00, unit: 'RFT', trade: 'Sills & Skirting', description: 'Sills & Skirting - Stone Sill' },
  'Single Shempered Edge Stone Sill': { rate: 115.00, unit: 'RFT', trade: 'Sills & Skirting', description: 'Sills & Skirting - Single Shempered Edge Stone Sill' },
  'Double Shempered Edge Stone Sill': { rate: 160.00, unit: 'RFT', trade: 'Sills & Skirting', description: 'Sills & Skirting - Double Shempered Edge Stone Sill' },
  'Skirting': { rate: 110.00, unit: 'RFT', trade: 'Sills & Skirting', description: 'Sills & Skirting - Skirting' },
  'Tiles Skirting': { rate: 45.00, unit: 'RFT', trade: 'Sills & Skirting', description: 'Sills & Skirting - Tiles Skirting' },
  'Shempered Edge Skirting': { rate: 115.00, unit: 'RFT', trade: 'Sills & Skirting', description: 'Sills & Skirting - Shempered Edge Skirting' },
  'Italian Marble / Stone Shempered Edge Skirting': { rate: 115.00, unit: 'RFT', trade: 'Sills & Skirting', description: 'Sills & Skirting - Italian Marble / Stone Shempered Edge Skirting' },

  // ── Door Frames & Fittings ──
  'Main Door Frame Install': { rate: 3000.00, unit: 'NOS', trade: 'Door Frames & Fittings', description: 'Door Frames & Fittings - Main Door Frame Install' },
  'Bedroom Door Frame Install': { rate: 2500.00, unit: 'NOS', trade: 'Door Frames & Fittings', description: 'Door Frames & Fittings - Bedroom Door Frame Install' },
  'Door Frame Removing': { rate: 1200.00, unit: 'NOS', trade: 'Door Frames & Fittings', description: 'Door Frames & Fittings - Door Frame Removing' },
  'Kadappa Fitting': { rate: 120.00, unit: 'SFT', trade: 'Door Frames & Fittings', description: 'Door Frames & Fittings - Kadappa Fitting' },
  'MS Angle Removing': { rate: 200.00, unit: 'NOS', trade: 'Door Frames & Fittings', description: 'Door Frames & Fittings - MS Angle Removing' },

  // ── Edges & Chamfers ──
  'Kani Edge Tiles': { rate: 50.00, unit: 'RFT', trade: 'Edges & Chamfers', description: 'Edges & Chamfers - Kani Edge Tiles' },
  'Kani Edge Stone': { rate: 50.00, unit: 'RFT', trade: 'Edges & Chamfers', description: 'Edges & Chamfers - Kani Edge Stone' },
  'Sharp Edge Tiles': { rate: 50.00, unit: 'RFT', trade: 'Edges & Chamfers', description: 'Edges & Chamfers - Sharp Edge Tiles' },
  'Sharp Edge Stone': { rate: 55.00, unit: 'RFT', trade: 'Edges & Chamfers', description: 'Edges & Chamfers - Sharp Edge Stone' },
  'Shempered Edge': { rate: 50.00, unit: 'RFT', trade: 'Edges & Chamfers', description: 'Edges & Chamfers - Shempered Edge' },

  // ── Kitchen Platforms & Counters ──
  'Platform': { rate: 1350.00, unit: 'RFT', trade: 'Kitchen Platforms & Counters', description: 'Kitchen Platforms & Counters - Platform' },
  'Kitchen Platform Remove': { rate: 250.00, unit: 'RFT', trade: 'Kitchen Platforms & Counters', description: 'Kitchen Platforms & Counters - Kitchen Platform Remove' },
  'Basin Counter': { rate: 1050.00, unit: 'RFT', trade: 'Kitchen Platforms & Counters', description: 'Kitchen Platforms & Counters - Basin Counter' },
  'Basin Counter Remove': { rate: 180.00, unit: 'RFT', trade: 'Kitchen Platforms & Counters', description: 'Kitchen Platforms & Counters - Basin Counter Remove' },

  // ── Staircase (Treads & Risers) ──
  'Tread': { rate: 75.00, unit: 'RFT', trade: 'Staircase (Treads & Risers)', description: 'Staircase (Treads & Risers) - Tread' },
  'Riser': { rate: 70.00, unit: 'RFT', trade: 'Staircase (Treads & Risers)', description: 'Staircase (Treads & Risers) - Riser' },
  'Landing Tiles': { rate: 97.00, unit: 'SFT', trade: 'Staircase (Treads & Risers)', description: 'Staircase (Treads & Risers) - Landing Tiles' },

  // ── Cutting, Openings & Holes ──
  'Nahani Trap': { rate: 160.00, unit: 'NOS', trade: 'Cutting, Openings & Holes', description: 'Cutting, Openings & Holes - Nahani Trap' },
  'Electric Board Cutting': { rate: 50.00, unit: 'NOS', trade: 'Cutting, Openings & Holes', description: 'Cutting, Openings & Holes - Electric Board Cutting' },
  'Wash Basin Gala Cut': { rate: 600.00, unit: 'NOS', trade: 'Cutting, Openings & Holes', description: 'Cutting, Openings & Holes - Wash Basin Gala Cut' },
  'Core Cut': { rate: 250.00, unit: 'NOS', trade: 'Cutting, Openings & Holes', description: 'Cutting, Openings & Holes - Core Cut' },
  'Plumbing Point Hole': { rate: 50.00, unit: 'NOS', trade: 'Cutting, Openings & Holes', description: 'Cutting, Openings & Holes - Plumbing Point Hole' },
  'Niche Create': { rate: 6000.00, unit: 'NOS', trade: 'Cutting, Openings & Holes', description: 'Cutting, Openings & Holes - Niche Create' },

  // ── Civil, Plaster & Masonry ──
  'Plaster': { rate: 65.00, unit: 'SFT', trade: 'Civil, Plaster & Masonry', description: 'Civil, Plaster & Masonry - Plaster' },
  'Plaster Remove': { rate: 30.00, unit: 'SFT', trade: 'Civil, Plaster & Masonry', description: 'Civil, Plaster & Masonry - Plaster Remove' },
  'Plaster Removing': { rate: 30.00, unit: 'SFT', trade: 'Civil, Plaster & Masonry', description: 'Civil, Plaster & Masonry - Plaster Removing' },
  'Tiles Remove': { rate: 30.00, unit: 'SFT', trade: 'Civil, Plaster & Masonry', description: 'Civil, Plaster & Masonry - Tiles Remove' },
  'Tiles Removing': { rate: 30.00, unit: 'SFT', trade: 'Civil, Plaster & Masonry', description: 'Civil, Plaster & Masonry - Tiles Removing' },
  'Block Work': { rate: 70.00, unit: 'SFT', trade: 'Civil, Plaster & Masonry', description: 'Civil, Plaster & Masonry - Block Work' },
  'Block Work Remove': { rate: 40.00, unit: 'SFT', trade: 'Civil, Plaster & Masonry', description: 'Civil, Plaster & Masonry - Block Work Remove' },
  'Brick Bat': { rate: 250.00, unit: 'SFT', trade: 'Civil, Plaster & Masonry', description: 'Civil, Plaster & Masonry - Brick Bat' },
  'Brick Bat Remove': { rate: 170.00, unit: 'SFT', trade: 'Civil, Plaster & Masonry', description: 'Civil, Plaster & Masonry - Brick Bat Remove' },
  'Brick Bat Removing': { rate: 170.00, unit: 'SFT', trade: 'Civil, Plaster & Masonry', description: 'Civil, Plaster & Masonry - Brick Bat Removing' },
  'Brick Work Remove': { rate: 170.00, unit: 'SFT', trade: 'Civil, Plaster & Masonry', description: 'Civil, Plaster & Masonry - Brick Work Remove' },
  'Wall Removing': { rate: 55.00, unit: 'SFT', trade: 'Civil, Plaster & Masonry', description: 'Civil, Plaster & Masonry - Wall Removing' },
  'Koba Removing': { rate: 20.00, unit: 'SFT', trade: 'Civil, Plaster & Masonry', description: 'Civil, Plaster & Masonry - Koba Removing' },

  // ── Finishing & Joint Treatments ──
  'Epoxy Filling': { rate: 15.00, unit: 'SFT', trade: 'Finishing & Joint Treatments', description: 'Finishing & Joint Treatments - Epoxy Filling' },
  'Acid Wash': { rate: 10.00, unit: 'SFT', trade: 'Finishing & Joint Treatments', description: 'Finishing & Joint Treatments - Acid Wash' },

  // ── Custom / Other ──
  'Other': { rate: 0.00, unit: 'L.S.', trade: 'Custom / Other', description: 'Custom / Other - Other' }
};

// Storage key version 2 (cleans up any old obsolete items from v1)
const STORAGE_KEY = 'mts_contractor_rate_master_v2';

export function getRateMaster() {
  try {
    // If old v1 storage exists, remove it so obsolete items don't contaminate the list
    if (typeof window !== 'undefined' && window.localStorage) {
      if (localStorage.getItem('mts_contractor_rate_master')) {
        localStorage.removeItem('mts_contractor_rate_master');
      }
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        // Clean merge: only keep official categories from DEFAULT_RATES + format to 2 decimal places
        const cleaned = {};
        Object.keys(DEFAULT_RATES).forEach(cat => {
          cleaned[cat] = {
            ...DEFAULT_RATES[cat],
            ...(parsed[cat] ? {
              rate: Number(parseFloat(parsed[cat].rate || 0).toFixed(2)),
              unit: parsed[cat].unit || DEFAULT_RATES[cat].unit,
              description: parsed[cat].description || DEFAULT_RATES[cat].description
            } : {})
          };
        });
        return cleaned;
      }
    }
  } catch (err) {
    console.error('Error loading rate master:', err);
  }
  return { ...DEFAULT_RATES };
}

export function saveRateMaster(rates) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      // Ensure all rates stored strictly have at most 2 decimal places
      const sanitized = {};
      Object.entries(rates).forEach(([cat, val]) => {
        sanitized[cat] = {
          ...val,
          rate: Number(parseFloat(val.rate || 0).toFixed(2))
        };
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    }
  } catch (err) {
    console.error('Error saving rate master:', err);
  }
}

/**
 * Parses a standard rate list JSON exported from rate-list-form.html
 * or similar structure and normalizes into a rate dictionary.
 */
export function importRatesFromJSON(jsonData) {
  if (!jsonData) return null;
  const ratesObj = {};

  if (Array.isArray(jsonData.rates)) {
    jsonData.rates.forEach(item => {
      const cat = item.category || item.name;
      if (cat) {
        ratesObj[cat] = {
          rate: Number(parseFloat(item.rate || 0).toFixed(2)),
          unit: item.unit || 'SFT',
          trade: item.group || 'Custom',
          description: item.notes || `${item.group || 'Civil'} - ${cat}`
        };
      }
    });
  } else if (typeof jsonData.rates === 'object') {
    Object.entries(jsonData.rates).forEach(([cat, val]) => {
      ratesObj[cat] = {
        rate: Number(parseFloat(val.rate || 0).toFixed(2)),
        unit: val.unit || 'SFT',
        trade: val.group || val.trade || 'Custom',
        description: val.notes || val.description || cat
      };
    });
  } else if (typeof jsonData === 'object') {
    Object.entries(jsonData).forEach(([cat, val]) => {
      if (typeof val === 'object' && val !== null) {
        ratesObj[cat] = {
          rate: Number(parseFloat(val.rate || 0).toFixed(2)),
          unit: val.unit || 'SFT',
          trade: val.trade || val.group || 'Custom',
          description: val.description || val.notes || cat
        };
      }
    });
  }

  return ratesObj;
}

export function getRateForCategory(categoryName, customRates = null) {
  if (!categoryName) return null;
  const rates = customRates || getRateMaster();
  if (rates[categoryName] !== undefined && rates[categoryName].rate !== undefined) {
    return Number(parseFloat(rates[categoryName].rate).toFixed(2));
  }
  
  // Fuzzy match fallback
  const catLower = categoryName.toLowerCase().trim();
  for (const [name, entry] of Object.entries(rates)) {
    const nameLower = name.toLowerCase().trim();
    if (nameLower === catLower || catLower.includes(nameLower) || nameLower.includes(catLower)) {
      return Number(parseFloat(entry.rate).toFixed(2));
    }
  }
  return null;
}

export function applyRatesToProject(project, rateMaster, overwriteExisting = false) {
  if (!project || !project.areas) return project;
  
  const rates = rateMaster || getRateMaster();
  const updatedAreas = project.areas.map(area => {
    const category = (area.parentCategory === 'Other' && area.customParentCategory) 
      ? area.customParentCategory 
      : (area.parentCategory || 'Floor Tiles');
      
    const standardRate = getRateForCategory(category, rates);
    
    if (standardRate === null) return area;

    const updatedItems = (area.items || []).map(item => {
      if (overwriteExisting || item.rate === undefined || item.rate === null || item.rate === '' || item.rate === 0) {
        return { ...item, rate: standardRate };
      }
      return item;
    });

    return { ...area, items: updatedItems };
  });

  return { ...project, areas: updatedAreas };
}

/**
 * Updates all line items belonging to a specific category across all areas in the project
 * Used when contractor edits rate directly in the Summary / Abstract Table
 */
export function updateCategoryRateInProject(project, targetCategory, newRate, targetUnit = null) {
  if (!project || !project.areas) return project;
  const numRate = Number(parseFloat(newRate || 0).toFixed(2));

  const cleanTarget = String(targetCategory || '').trim().toLowerCase();

  const updatedAreas = project.areas.map(area => {
    const areaCat = (area.parentCategory === 'Other' && area.customParentCategory)
      ? String(area.customParentCategory).trim().toLowerCase()
      : String(area.parentCategory || '').trim().toLowerCase();

    // Check if this area matches the category
    const isMatch = areaCat === cleanTarget || cleanTarget.includes(areaCat) || areaCat.includes(cleanTarget);
    if (!isMatch) return area;

    const updatedItems = (area.items || []).map(item => {
      // If targetUnit is specified, match unit as well
      if (targetUnit && item.unit && item.unit !== targetUnit) {
        return item;
      }
      return {
        ...item,
        rate: numRate
      };
    });

    return { ...area, items: updatedItems };
  });

  return { ...project, areas: updatedAreas };
}
