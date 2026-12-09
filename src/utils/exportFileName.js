/**
 * Centralized structured filename & browser download/print helpers
 * Ensures every PDF, Excel (.xlsx), CSV, and JSON download follows:
 *   <ProjectName>_<DocType>[_<SubType>][_<RefNo>]_<YYYY-MM-DD>.<ext>
 */

export function sanitizeFileSegment(value, fallback = '') {
  const raw = String(value || '').trim();
  if (!raw) return fallback;
  const cleaned = raw
    .replace(/[<>:"/\\|?*]+/g, ' ')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[_.-]+|[_.-]+$/g, '');
  return cleaned || fallback;
}

export function formatExportDate(dateInput) {
  if (dateInput) {
    const str = String(dateInput).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      return str;
    }
    const parsed = new Date(str);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().split('T')[0];
    }
  }
  return new Date().toISOString().split('T')[0];
}

/**
 * Builds a clean, structured filename across all exports.
 *
 * @param {object} opts
 * @param {string} [opts.projectName] - Project or company label
 * @param {string} [opts.documentType] - e.g. 'Measurement_Sheet', 'Bill', 'Summary_Abstract', 'GST_Tax_Invoice', 'Rate_List', 'Full_Book'
 * @param {string} [opts.subType] - Optional qualifier like 'With_Rates', 'Measurements_Only', 'Civil_Labour', 'Master_Schedule', 'Category_Floor_Tiles'
 * @param {string} [opts.sheetOrBillNo] - Optional Sheet No, RA Bill No, or Invoice No
 * @param {string} [opts.category] - Optional category filter name
 * @param {boolean} [opts.billingMode] - Automatically appends 'With_Rates' if true and subType omitted
 * @param {string|Date} [opts.date] - Document or current date
 * @param {string} [opts.extension] - File extension without dot (pdf, xlsx, csv, json)
 * @returns {string}
 */
export function buildStructuredExportFileName({
  projectName = 'MTS_Decor_Project',
  documentType = 'Measurement_Sheet',
  subType = '',
  sheetOrBillNo = '',
  category = '',
  billingMode = false,
  date = '',
  extension = 'pdf'
} = {}) {
  const parts = [];

  const cleanProj = sanitizeFileSegment(projectName, 'MTS_Decor_Project');
  parts.push(cleanProj.slice(0, 48));

  const cleanDoc = sanitizeFileSegment(documentType, 'Document');
  if (cleanDoc) parts.push(cleanDoc);

  if (category && String(category).toUpperCase() !== 'ALL') {
    parts.push(`Category_${sanitizeFileSegment(category, 'Filtered').slice(0, 28)}`);
  }

  const resolvedSubType = subType || (billingMode ? 'With_Rates' : '');
  if (resolvedSubType) {
    parts.push(sanitizeFileSegment(resolvedSubType));
  }

  if (sheetOrBillNo) {
    const refClean = sanitizeFileSegment(sheetOrBillNo);
    if (refClean && refClean.toLowerCase() !== 'mts') {
      parts.push(refClean.slice(0, 24));
    }
  }

  parts.push(formatExportDate(date));

  const ext = String(extension || 'pdf').replace(/^\./, '').toLowerCase();
  return `${parts.filter(Boolean).join('_')}.${ext}`;
}

export function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Downloads a 2D array of rows as UTF-8 CSV (with BOM so ₹ and Excel columns open cleanly).
 */
export function downloadCsvRows(rows, fileName = 'Export.csv') {
  const safeName = fileName.toLowerCase().endsWith('.csv') ? fileName : `${fileName}.csv`;
  const csvContent = rows
    .map(row => (Array.isArray(row) ? row.map(escapeCsvCell).join(',') : escapeCsvCell(row)))
    .join('\r\n');

  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return safeName;
}

/**
 * Temporarily sets document.title to a structured filename when invoking window.print(),
 * so browser "Save as PDF" proposes the exact structured filename.
 */
export function printWithFileTitle(fileName) {
  if (typeof window === 'undefined') return;
  const previousTitle = document.title;
  const titleWithoutExt = String(fileName || 'MTS_Decor_Document').replace(/\.(pdf|xlsx|csv|json)$/i, '');
  document.title = titleWithoutExt;

  let restored = false;
  const restore = () => {
    if (restored) return;
    restored = true;
    document.title = previousTitle;
    window.removeEventListener('afterprint', restore);
  };

  window.addEventListener('afterprint', restore);
  window.print();
  setTimeout(restore, 2500);
}
