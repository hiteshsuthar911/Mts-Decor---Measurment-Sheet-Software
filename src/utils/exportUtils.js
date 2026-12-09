import { calculateLineItemTotal, calculateLineItemAmount, calculateAreaTotals, calculateProjectGrandTotals } from './calculations';
import { buildStructuredExportFileName, downloadCsvRows } from './exportFileName';

/**
 * Builds structured tabular rows for detailed measurement sheet & category summary roll-up.
 */
function buildExportTables(projectData, billingMode = false) {
  const header = projectData?.header || {};
  const areas = Array.isArray(projectData?.areas) ? projectData.areas : [];
  const taxPercent = parseFloat(projectData?.settings?.taxPercent) || 0;
  const raBilling = projectData?.raBilling || projectData?.data?.raBilling || {};
  const grandTotals = calculateProjectGrandTotals(areas, billingMode, taxPercent);

  const sheetRows = [];
  sheetRows.push([header.contractorName || 'MTS DECOR — CONTRACTOR MEASUREMENT SHEET']);
  sheetRows.push([
    `Project: ${header.projectName || 'Measurement Sheet'}`,
    `Description: ${header.workDescription || header.description || areas[0]?.parentCategory || 'General Works'}`,
    `Date: ${header.date || new Date().toISOString().split('T')[0]}`,
    `Sheet / RA No: ${raBilling?.enabled ? (raBilling.raBillNumber || header.sheetNo || 'RA-01') : (header.sheetNo || 'Sheet-01')}`
  ]);
  sheetRows.push([
    `Client: ${header.clientName || '-'}`,
    `Checked & Approved By: ${header.checkedBy || '-'}`,
    `Mode: ${billingMode ? 'With Rates & Billing' : 'Measurements Only'}`
  ]);
  sheetRows.push([]);

  const tableHeaders = ['SR.', 'DESCRIPTION', 'REMARK', 'UNIT', 'QTY.', 'LENGTH', 'HEIGHT', 'TOTAL'];
  if (billingMode) {
    tableHeaders.push('RATE', 'AMOUNT');
  }
  sheetRows.push(tableHeaders);

  let globalSr = 1;

  areas.forEach((area, areaIdx) => {
    const areaTotals = calculateAreaTotals(area);
    const categoryTitle = area.parentCategory === 'Other'
      ? (area.customParentCategory ? String(area.customParentCategory) : 'Other Work')
      : (area.parentCategory != null && area.parentCategory !== '' ? String(area.parentCategory) : 'General Work');
    const headerTitle = area.descriptionHeader || categoryTitle;
    const roomTitle = area.room ? area.room.toUpperCase() : 'AREA';

    const locParts = [area.floor, area.flat].filter(Boolean).join(' - ');
    const locationBanner = `${locParts ? `[${locParts}] ` : ''}${roomTitle} : ${headerTitle}`;
    sheetRows.push([`${areaIdx + 1}`, locationBanner, '', '', '', '', '', '']);

    const additionItems = (area.items || []).filter(i => !i.isLess);
    const lessItems = (area.items || []).filter(i => i.isLess);

    additionItems.forEach((item) => {
      const lineTotal = calculateLineItemTotal(item);
      const lineAmount = calculateLineItemAmount(item, lineTotal);
      const row = [
        globalSr++,
        roomTitle,
        item.remark || '',
        item.unit || 'SFT',
        item.quantity || 0,
        item.length || 0,
        ['RFT', 'RMT', 'NOS', 'LS'].includes(item.unit) ? '-' : (item.height || 0),
        lineTotal
      ];
      if (billingMode) {
        row.push(item.rate || 0, lineAmount);
      }
      sheetRows.push(row);
    });

    const subtotalRow = ['', 'SUBTOTAL (ADDITIONS)', '', '', '', '', '', areaTotals.grossQty];
    if (billingMode) {
      subtotalRow.push('', areaTotals.grossAmount);
    }
    sheetRows.push(subtotalRow);

    if (lessItems.length > 0) {
      sheetRows.push(['', 'LESS (DEDUCTIONS)', '', '', '', '', '', '']);
      lessItems.forEach((item) => {
        const lineTotal = calculateLineItemTotal(item);
        const lineAmount = calculateLineItemAmount(item, lineTotal);
        const row = [
          globalSr++,
          'LESS',
          item.remark || '',
          item.unit || 'SFT',
          item.quantity || 0,
          item.length || 0,
          ['RFT', 'RMT', 'NOS', 'LS'].includes(item.unit) ? '-' : (item.height || 0),
          lineTotal
        ];
        if (billingMode) {
          row.push(item.rate || 0, lineAmount);
        }
        sheetRows.push(row);
      });

      const lessTotalRow = ['', 'TOTAL LESS', '', '', '', '', '', areaTotals.lessQty];
      if (billingMode) {
        lessTotalRow.push('', areaTotals.lessAmount);
      }
      sheetRows.push(lessTotalRow);

      const afterLessRow = ['', 'NET AFTER LESS', '', '', '', '', '', areaTotals.netQty];
      if (billingMode) {
        afterLessRow.push('', areaTotals.netAmount);
      }
      sheetRows.push(afterLessRow);
    }

    sheetRows.push([]);
  });

  const grandTotalRow = ['', 'GRAND TOTAL (NET)', '', '', '', '', '', grandTotals.totalNetQty];
  if (billingMode) {
    grandTotalRow.push('', grandTotals.totalNetAmount);
  }
  sheetRows.push(grandTotalRow);

  if (billingMode && taxPercent > 0) {
    sheetRows.push(['', `GST / Tax (${taxPercent}%)`, '', '', '', '', '', '', '', grandTotals.taxAmount]);
    sheetRows.push(['', 'FINAL PAYABLE AMOUNT', '', '', '', '', '', '', '', grandTotals.grandTotalPayable]);
  }

  // Summary Roll-Up table
  const summaryRows = [];
  summaryRows.push([`${header.projectName || 'Project'} — Executive Work Category Summary`]);
  summaryRows.push([
    `Client: ${header.clientName || '-'}`,
    `Date: ${header.date || new Date().toISOString().split('T')[0]}`,
    `Mode: ${billingMode ? 'With Rates & Billing' : 'Measurements Only'}`
  ]);
  summaryRows.push([]);

  const summaryHeader = ['SR.', 'Category / Work Detail', 'Unit', 'Locations / Flats Covered', 'Total Net Qty', 'Line Items'];
  if (billingMode) {
    summaryHeader.push('Rate', 'Total Net Amount');
  }
  summaryRows.push(summaryHeader);

  grandTotals.categoryRollup.forEach((item, idx) => {
    const sRow = [
      idx + 1,
      item.parentCategory,
      item.unit,
      item.flatsList || '-',
      item.totalQty,
      item.itemsCount
    ];
    if (billingMode) {
      sRow.push(item.rate || 0, item.totalAmount || 0);
    }
    summaryRows.push(sRow);
  });

  summaryRows.push([]);
  const sumTotalRow = ['', 'TOTAL MEASURED WORKS (NET)', '', '', grandTotals.totalNetQty, grandTotals.totalLineItems || ''];
  if (billingMode) {
    sumTotalRow.push('', grandTotals.totalNetAmount);
  }
  summaryRows.push(sumTotalRow);

  if (billingMode && taxPercent > 0) {
    summaryRows.push(['', `Add: GST (${taxPercent}%)`, '', '', '', '', '', grandTotals.taxAmount]);
    summaryRows.push(['', 'GRAND TOTAL PAYABLE', '', '', '', '', '', grandTotals.grandTotalPayable]);
  }

  // RA Billing tab rows when RA Billing is configured
  const raRows = [];
  if (billingMode && raBilling?.enabled) {
    const netWorkValue = grandTotals.totalNetAmount || 0;
    const retentionPercent = parseFloat(raBilling.retentionPercent) || 0;
    const retentionAmount = Math.round(((netWorkValue * retentionPercent) / 100) * 100) / 100;
    const advanceRecovery = parseFloat(raBilling.mobilizationAdvanceRecovery) || 0;
    const tdsPercent = parseFloat(raBilling.tdsPercent) || 0;
    const tdsAmount = Math.round(((netWorkValue * tdsPercent) / 100) * 100) / 100;
    const otherDeductions = parseFloat(raBilling.otherDeductions) || 0;
    const previousPaid = parseFloat(raBilling.previousPaidAmount || raBilling.previousCertifiedAmount) || 0;
    const totalDeductions = retentionAmount + advanceRecovery + tdsAmount + otherDeductions;
    const netDueThisBill = Math.max(0, (grandTotals.grandTotalPayable || netWorkValue) - totalDeductions - previousPaid);

    raRows.push([`${header.projectName || 'Project'} — Running Account (RA) Bill Certificate`]);
    raRows.push(['Bill Reference', raBilling.raBillNumber || 'RA Bill 01']);
    raRows.push(['Issue Date', header.date || new Date().toISOString().split('T')[0]]);
    raRows.push([]);
    raRows.push(['Description', 'Value']);
    raRows.push(['Net Certified Work Value', netWorkValue]);
    if (taxPercent > 0) {
      raRows.push([`GST (${taxPercent}%)`, grandTotals.taxAmount]);
      raRows.push(['Gross Certified Including GST', grandTotals.grandTotalPayable]);
    }
    raRows.push([`Less: Retention Money (${retentionPercent}%)`, -retentionAmount]);
    raRows.push([`Less: TDS (${tdsPercent}%)`, -tdsAmount]);
    raRows.push(['Less: Mobilization Advance Recovery', -advanceRecovery]);
    raRows.push(['Less: Other Deductions', -otherDeductions]);
    raRows.push(['Less: Previously Certified / Paid', -previousPaid]);
    raRows.push(['NET PAYABLE THIS BILL', netDueThisBill]);
  }

  return { header, areas, raBilling, grandTotals, sheetRows, summaryRows, raRows };
}

export async function exportToExcel(projectData, billingMode = false, options = {}) {
  const XLSX = await import('xlsx');
  const { header, raBilling, grandTotals, sheetRows, summaryRows, raRows } = buildExportTables(projectData, billingMode);
  const mode = options?.mode || 'full'; // 'full' | 'summary'

  const wb = XLSX.utils.book_new();

  if (mode !== 'summary') {
    const ws = XLSX.utils.aoa_to_sheet(sheetRows);
    ws['!cols'] = [
      { wch: 6 },
      { wch: 38 },
      { wch: 28 },
      { wch: 8 },
      { wch: 8 },
      { wch: 10 },
      { wch: 10 },
      { wch: 14 },
      { wch: 12 },
      { wch: 16 },
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'Measurement Sheet');
  }

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [
    { wch: 6 },
    { wch: 28 },
    { wch: 10 },
    { wch: 24 },
    { wch: 16 },
    { wch: 12 },
    { wch: 12 },
    { wch: 18 }
  ];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary Roll-Up');

  if (raRows.length > 0) {
    const wsRa = XLSX.utils.aoa_to_sheet(raRows);
    wsRa['!cols'] = [{ wch: 38 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, wsRa, 'RA Bill Certificate');
  }

  const documentType = mode === 'summary'
    ? 'Summary_Abstract'
    : (raBilling?.enabled ? 'RA_Bill_Sheet' : 'Measurement_Sheet');

  const fileName = buildStructuredExportFileName({
    projectName: header.projectName || 'Measurement_Sheet',
    documentType,
    subType: billingMode ? 'With_Rates' : 'Measurements_Only',
    sheetOrBillNo: raBilling?.enabled ? (raBilling.raBillNumber || header.sheetNo) : header.sheetNo,
    date: header.date,
    extension: 'xlsx'
  });

  if (options?.download !== false) {
    XLSX.writeFile(wb, fileName);
  }

  const base64 = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
  const sheetsData = wb.SheetNames.map(name => {
    const sheet = wb.Sheets[name];
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    return { sheetName: name, rows };
  });

  return {
    wb,
    fileName,
    base64,
    sheetsData,
    fileSize: Math.round((base64.length * 3) / 4),
    metadata: {
      projectName: header.projectName || 'UNTITLED PROJECT',
      sheetNo: header.sheetNo || 'MTS',
      date: header.date || new Date().toISOString().split('T')[0],
      clientName: header.clientName || '',
      totalNetQty: grandTotals.totalNetQty,
      totalNetAmount: grandTotals.totalNetAmount,
      grandTotalPayable: grandTotals.grandTotalPayable,
      billingMode: Boolean(billingMode)
    }
  };
}

/**
 * Exports measurement sheet or category summary directly as UTF-8 CSV (.csv)
 */
export function exportToCsv(projectData, billingMode = false, options = {}) {
  const { header, raBilling, sheetRows, summaryRows } = buildExportTables(projectData, billingMode);
  const mode = options?.mode || 'full'; // 'full' | 'summary'

  const documentType = mode === 'summary'
    ? 'Summary_Abstract'
    : (raBilling?.enabled ? 'RA_Bill_Sheet' : 'Measurement_Sheet');

  const fileName = buildStructuredExportFileName({
    projectName: header.projectName || 'Measurement_Sheet',
    documentType,
    subType: billingMode ? 'With_Rates' : 'Measurements_Only',
    sheetOrBillNo: raBilling?.enabled ? (raBilling.raBillNumber || header.sheetNo) : header.sheetNo,
    date: header.date,
    extension: 'csv'
  });

  const rows = mode === 'summary' ? summaryRows : sheetRows;
  downloadCsvRows(rows, fileName);
  return fileName;
}
