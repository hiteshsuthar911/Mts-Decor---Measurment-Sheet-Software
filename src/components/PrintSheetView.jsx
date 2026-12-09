import React, { useState, useEffect, useMemo } from 'react';
import {
  calculateLineItemTotal,
  calculateLineItemAmount,
  calculateAreaTotals,
  calculateProjectGrandTotals,
  calculateSheetPageTotals,
  groupAreasIntoPages,
  formatNumber,
  formatCurrency,
  roundNumber,
  formatDateDisplay
} from '../utils/calculations';
import { numberToIndianWords } from '../utils/numberToWords';
import { generatePdfBase64FromPages } from '../utils/pdfExport';
import { savePdfFile } from '../utils/storage';
import { generateVerificationQRCode } from '../utils/qrCode';
import { getMtsCompanyProfile } from '../utils/companyProfile';
import { buildStructuredExportFileName, printWithFileTitle } from '../utils/exportFileName';
import { exportToExcel, exportToCsv } from '../utils/exportUtils';

// ── Signature Block Component ─────────────────────────────────────────────────
function SignatureBlock({ signatories, clientApproval, companySignatureUrl }) {
  return (
    <div className="mt-4 pt-2 border-top signature-block-print">
      <div className="d-flex flex-wrap justify-content-between align-items-end" style={{ gap: '1.5rem' }}>
        {/* If client approval is stamped */}
        {clientApproval?.approved && (
          <div className="p-2 border border-2 border-success rounded text-center bg-success-subtle shadow-sm" style={{ minWidth: '190px', maxWidth: '240px' }}>
            <div className="text-success fw-bold text-uppercase d-flex align-items-center justify-content-center gap-1" style={{ fontSize: '9.5px' }}>
              <i className="bi bi-patch-check-fill text-success"></i> DIGITALLY VERIFIED & APPROVED
            </div>
            {clientApproval.signatureDataUrl && (
              <div className="my-1">
                <img src={clientApproval.signatureDataUrl} alt="Signature" style={{ height: '36px', maxWidth: '100%', objectFit: 'contain' }} />
              </div>
            )}
            <div className="fw-bold text-dark" style={{ fontSize: '11px' }}>{clientApproval.signerName}</div>
            <div className="text-secondary extra-small" style={{ fontSize: '9px' }}>
              {clientApproval.designation} {clientApproval.company ? `• ${clientApproval.company}` : ''}
            </div>
            <div className="text-muted extra-small" style={{ fontSize: '8.5px' }}>
              Approved: {new Date(clientApproval.signedAt || clientApproval.approvalDate).toLocaleDateString()}
            </div>
          </div>
        )}

        <div className="d-flex flex-wrap justify-content-around align-items-end flex-grow-1" style={{ gap: '2rem' }}>
          {signatories && signatories.map((sig, i) => {
            const showContractorSig = i === 1 && companySignatureUrl;
            return (
              <div key={i} className="text-center" style={{ minWidth: '160px', flex: '1 1 140px', maxWidth: '240px' }}>
                <div className="d-flex align-items-end justify-content-center" style={{ height: '36px', borderBottom: '1.5px solid #222', marginBottom: '6px' }}>
                  {showContractorSig && (
                    <img src={companySignatureUrl} alt="Contractor Signatory" style={{ maxHeight: '34px', maxWidth: '140px', objectFit: 'contain' }} />
                  )}
                </div>
                <div className="fw-bold text-uppercase sig-label" style={{ fontSize: '11px' }}>{sig.label}</div>
                {sig.sub && <div className="text-muted sig-sub" style={{ fontSize: '9px' }}>{sig.sub}</div>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function PrintSheetView({
  projectData,
  projectId,
  billingMode,
  currencySymbol = '₹',
  isClientPortal = false,
  onOpenSignModal,
  onClose,
  initialViewMode = 'full',
  onUpdateTaxPercent
}) {
  const company = getMtsCompanyProfile();
  const header = projectData?.header || {};
  const contractorTitle = header.contractorName || company.name || 'MTS DECOR';
  const areas = Array.isArray(projectData?.areas) ? projectData.areas : [];
  const areasWithPhotos = useMemo(
    () => areas.filter(a => Array.isArray(a.photos) && a.photos.length > 0),
    [areas]
  );
  const [includePhotoAppendix, setIncludePhotoAppendix] = useState(true);
  
  // Custom GST / Tax Rate for Print — defaults to project setting or 0%
  const projectSavedTax = projectData?.settings?.taxPercent !== undefined ? parseFloat(projectData.settings.taxPercent) : 0;
  const [taxRate, setTaxRate] = useState(projectSavedTax);
  const [taxOption, setTaxOption] = useState(() => {
    if (projectSavedTax === 0) return '0';
    if ([5, 12, 18, 28].includes(projectSavedTax)) return String(projectSavedTax);
    return 'custom';
  });
  const [customTaxVal, setCustomTaxVal] = useState(projectSavedTax > 0 ? String(projectSavedTax) : '');

  const handleTaxOptionChange = (newOpt) => {
    setTaxOption(newOpt);
    let newRate = 0;
    if (newOpt === 'custom') {
      newRate = parseFloat(customTaxVal) || 0;
    } else {
      newRate = parseFloat(newOpt) || 0;
    }
    setTaxRate(newRate);
    if (onUpdateTaxPercent) onUpdateTaxPercent(newRate);
  };

  const handleCustomTaxChange = (valStr) => {
    setCustomTaxVal(valStr);
    const parsed = parseFloat(valStr) || 0;
    setTaxRate(parsed);
    if (onUpdateTaxPercent) onUpdateTaxPercent(parsed);
  };

  const grandTotals = useMemo(() => {
    return calculateProjectGrandTotals(areas, billingMode, taxRate);
  }, [areas, billingMode, taxRate]);

  const raBilling = projectData?.raBilling || projectData?.data?.raBilling || {};

  // View Mode: 'summary' | 'full' | 'category'
  const [viewMode, setViewMode] = useState(initialViewMode);
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [summaryType, setSummaryType] = useState('category'); // 'category' | 'sheets'

  // Print item ordering mode: 'sequential' (as entered 1-14 Add -> 15-20 Less -> 21-26 Add) vs 'grouped'
  const [orderMode, setOrderMode] = useState('sequential');

  const pages = groupAreasIntoPages(areas);
  const displayedPages = viewMode === 'category'
    ? (selectedCategory === 'ALL' ? pages : pages.filter(p => p.category === selectedCategory))
    : pages;

  const [signatories, setSignatories] = useState([
    { label: header.preparedBy || 'Site Engineer', sub: 'Measured & Recorded' },
    { label: header.checkedBy || 'Contractor / Project Manager', sub: 'Checked & Certified' },
    { label: header.clientName || 'Client / Architect', sub: 'Approved & Accepted' },
  ]);
  const [showSigEditor, setShowSigEditor] = useState(false);
  const [showAbstract, setShowAbstract] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState('');

  useEffect(() => {
    generateVerificationQRCode(projectData, 1, projectId).then(url => {
      if (url) setQrCodeUrl(url);
    });
  }, [projectData, projectId]);

  const [savingPdf, setSavingPdf] = useState(false);
  const [savePdfProgress, setSavePdfProgress] = useState('');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');

  const getStructuredFileName = (extension = 'pdf') => {
    const documentType = viewMode === 'summary'
      ? (summaryType === 'sheets' ? 'Summary_Sheet_Pages' : 'Summary_Abstract')
      : viewMode === 'category'
        ? 'Measurement_Sheet'
        : showAbstract
          ? 'Full_Book_And_Abstract'
          : (raBilling?.enabled ? 'RA_Bill_Book' : 'Full_Measurement_Book');

    return buildStructuredExportFileName({
      projectName: header.projectName || 'Measurement_Sheet',
      documentType,
      category: viewMode === 'category' ? selectedCategory : '',
      subType: billingMode ? 'With_Rates' : 'Measurements_Only',
      sheetOrBillNo: raBilling?.enabled ? (raBilling.raBillNumber || header.sheetNo) : header.sheetNo,
      date: header.date,
      extension
    });
  };

  const handlePrint = () => {
    printWithFileTitle(getStructuredFileName('pdf'));
  };

  const handleExportExcelFromPrint = async () => {
    try {
      const result = await exportToExcel(
        { ...projectData, settings: { ...projectData?.settings, taxPercent: taxRate } },
        billingMode,
        { mode: viewMode === 'summary' ? 'summary' : 'full' }
      );
      setSaveSuccessMsg(`EXCEL EXPORTED: ${result.fileName}`);
      setTimeout(() => setSaveSuccessMsg(''), 5000);
    } catch (err) {
      alert('Failed to export Excel: ' + (err.message || 'Unknown error'));
    }
  };

  const handleExportCsvFromPrint = () => {
    try {
      const csvFile = exportToCsv(
        { ...projectData, settings: { ...projectData?.settings, taxPercent: taxRate } },
        billingMode,
        { mode: viewMode === 'summary' ? 'summary' : 'full' }
      );
      setSaveSuccessMsg(`CSV EXPORTED: ${csvFile}`);
      setTimeout(() => setSaveSuccessMsg(''), 5000);
    } catch (err) {
      alert('Failed to export CSV: ' + (err.message || 'Unknown error'));
    }
  };

  const handleDirectDownloadPdf = async () => {
    try {
      setSavingPdf(true);
      setSavePdfProgress('Rendering PDF pages...');
      setSaveSuccessMsg('');

      const pageEls = document.querySelectorAll('.contractor-sheet-page');
      if (!pageEls || pageEls.length === 0) {
        throw new Error('No sheet pages found to export');
      }

      const fileName = getStructuredFileName('pdf');

      const result = await generatePdfBase64FromPages(Array.from(pageEls), (cur, total) => {
        setSavePdfProgress(`Rendering page ${cur} of ${total}...`);
      });

      const link = document.createElement('a');
      link.href = result.dataUri;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setSaveSuccessMsg(`PDF DOWNLOADED: ${fileName} (${(result.fileSize / 1024).toFixed(1)} KB)`);
      setTimeout(() => setSaveSuccessMsg(''), 6000);
    } catch (err) {
      console.error('Download PDF error:', err);
      alert('Failed to generate PDF: ' + (err.message || 'Unknown error'));
    } finally {
      setSavingPdf(false);
      setSavePdfProgress('');
    }
  };

  const handleSavePdfToDashboard = async () => {
    try {
      setSavingPdf(true);
      setSavePdfProgress('Preparing pages...');
      setSaveSuccessMsg('');

      const pageEls = document.querySelectorAll('.contractor-sheet-page');
      if (!pageEls || pageEls.length === 0) {
        throw new Error('No sheet pages found to export');
      }

      const fileName = getStructuredFileName('pdf');

      const result = await generatePdfBase64FromPages(Array.from(pageEls), (cur, total) => {
        setSavePdfProgress(`Rendering page ${cur} of ${total}...`);
      });

      setSavePdfProgress('Saving PDF to dashboard...');

      await savePdfFile({
        projectId: projectId || null,
        projectName: header.projectName || 'MEASUREMENT SHEET',
        fileName,
        fileBase64: result.base64,
        pageCount: result.pageCount,
        fileSize: result.fileSize,
        billingMode: Boolean(billingMode),
        metadata: {
          clientName: header.clientName || '',
          location: header.location || '',
          date: header.date || '',
          pageCount: result.pageCount,
        }
      });

      setSaveSuccessMsg(`PDF successfully saved to dashboard! (${(result.fileSize / 1024).toFixed(1)} KB)`);
      setTimeout(() => setSaveSuccessMsg(''), 6000);
    } catch (err) {
      console.error('Failed to save PDF to dashboard:', err);
      alert('FAILED TO SAVE PDF: ' + (err.message || 'Unknown error'));
    } finally {
      setSavingPdf(false);
      setSavePdfProgress('');
    }
  };

  const formatDateDisplay = (dateStr) => {
    if (!dateStr) return '';
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0].slice(-2)}`;
    } catch { /* ignore */ }
    return dateStr;
  };

  const isApproved = Boolean(projectData?.clientApproval?.approved);

  const renderSummarySheet = () => {
    const categoryRollup = grandTotals?.categoryRollup || [];
    const totalNetQty = grandTotals?.totalNetQty || 0;
    const totalNetAmount = grandTotals?.totalNetAmount || 0;
    const totalGrossAmount = grandTotals?.totalGrossAmount || totalNetAmount;
    const taxPercent = taxRate;
    const taxAmount = grandTotals?.taxAmount || 0;
    const grandTotalPayable = grandTotals?.grandTotalPayable || totalNetAmount;

    const raEnabled = Boolean(raBilling?.enabled);
    const raNumber = raBilling?.raBillNumber || 'FINAL PROJECT ABSTRACT';
    const retentionPercent = parseFloat(raBilling?.retentionPercent) || 0;
    const retentionAmount = Math.round(((totalNetAmount * retentionPercent) / 100) * 100) / 100;
    const advanceRecovery = parseFloat(raBilling?.mobilizationAdvanceRecovery) || 0;
    const tdsPercent = parseFloat(raBilling?.tdsPercent) || 0;
    const tdsAmount = Math.round(((totalNetAmount * tdsPercent) / 100) * 100) / 100;
    const otherDeductions = parseFloat(raBilling?.otherDeductions) || 0;
    const previousPaid = parseFloat(raBilling?.previousPaidAmount || raBilling?.previousCertifiedAmount) || 0;
    const netDeductions = retentionAmount + advanceRecovery + tdsAmount + otherDeductions;
    const currentNetPayable = Math.max(0, grandTotalPayable - netDeductions - previousPaid);

    return (
      <div className="contractor-sheet-page bg-white p-2 p-sm-3 p-md-4 mx-auto shadow-sm mb-4 mb-md-5">
        {/* Screen badge */}
        <div className="d-print-none d-flex flex-wrap justify-content-between align-items-center mb-2 pb-2 border-bottom gap-2">
          <div className="d-flex align-items-center gap-2">
            <span className="badge bg-dark px-3 py-1 text-uppercase fw-bold">
              <i className="bi bi-file-earmark-check me-1"></i> EXECUTIVE ABSTRACT OF MEASUREMENT
            </span>
            <span className="badge bg-success text-white text-uppercase fw-bold">
              {summaryType === 'category' ? `${categoryRollup.length} WORK CATEGORIES` : `${pages.length} SHEET PAGES`}
            </span>
            {raEnabled && (
              <span className="badge bg-primary text-white text-uppercase fw-bold">
                {raNumber}
              </span>
            )}
          </div>
          <div className="d-flex align-items-center gap-1 bg-light border p-1 rounded">
            <span className="text-secondary extra-small fw-bold px-1 text-uppercase">Summary View:</span>
            <button
              type="button"
              className={`btn btn-xs fw-bold ${summaryType === 'category' ? 'btn-primary shadow-xs' : 'btn-outline-secondary border-0'}`}
              onClick={() => setSummaryType('category')}
              title="Consolidated roll-up by work category"
            >
              Category Roll-Up ({categoryRollup.length})
            </button>
            <button
              type="button"
              className={`btn btn-xs fw-bold ${summaryType === 'sheets' ? 'btn-primary shadow-xs' : 'btn-outline-secondary border-0'}`}
              onClick={() => setSummaryType('sheets')}
              title="Sheet-by-sheet detailed abstract"
            >
              Sheet Pages ({pages.length})
            </button>
          </div>
        </div>

        {/* Company Header with Site Verification QR Code */}
        <div className="d-flex justify-content-between align-items-center mb-2 company-header-block">
          <div style={{ width: '56px' }}></div>
          <div className="text-center flex-grow-1">
            <h3 className="fw-bold text-uppercase mb-0" style={{ letterSpacing: '2px', fontSize: '1.05rem' }}>
              {header.contractorName || 'MTS DECOR'}
            </h3>
            {header.clientName && (
              <div className="text-muted client-subtitle" style={{ fontSize: '11px' }}>
                Client: {header.clientName}
              </div>
            )}
          </div>
          <div className="text-center" style={{ width: '56px' }}>
            {qrCodeUrl ? (
              <div>
                <img
                  src={qrCodeUrl}
                  alt="Verified Copy QR"
                  style={{ width: '46px', height: '46px', border: '1px solid #d1d5db', borderRadius: '3px', padding: '2px', background: '#fff' }}
                />
                <div className="text-muted extra-small text-uppercase fw-semibold" style={{ fontSize: '6.5px', lineHeight: 1.1, marginTop: '1px' }}>
                  SCAN VERIFY
                </div>
              </div>
            ) : (
              <div style={{ width: '46px', height: '46px' }}></div>
            )}
          </div>
        </div>

        {/* Measurement Table */}
        <div className="table-responsive">
          <table className="table table-bordered border-dark sheet-grid-table align-middle mb-0" style={{ fontSize: '11px' }}>
            <thead className="text-center text-uppercase fw-bold">
              <tr className="bg-light-subtle align-middle project-header-row" style={{ borderBottom: '2px solid #000' }}>
                <th colSpan={billingMode ? 4 : 3} className="text-start py-1 px-2 align-middle">
                  <div className="mb-0.5 project-name">
                    <span className="fw-bolder" style={{ fontSize: '12px', letterSpacing: '0.5px' }}>
                      {header.projectName || 'MTS DECOR PROJECT'}
                    </span>
                  </div>
                  <div className="d-flex align-items-center gap-2 text-uppercase fw-bold meta-item" style={{ fontSize: '9.5px', color: '#111827' }}>
                    <span><strong>SCOPE:</strong> ALL FLOORS &amp; UNITS</span>
                    <span className="text-muted">|</span>
                    <span><strong>AREAS:</strong> {areas.length}</span>
                    {header.siteAddress && (
                      <>
                        <span className="text-muted">|</span>
                        <span><strong>SITE:</strong> {header.siteAddress}</span>
                      </>
                    )}
                  </div>
                </th>
                <th colSpan={billingMode ? 2 : 1} className="text-center py-1 px-2 align-middle">
                  <div className="fw-bolder text-uppercase" style={{ fontSize: '11.5px' }}>
                    ABSTRACT OF MEASUREMENT
                  </div>
                  <div className="extra-small text-muted fw-normal">
                    {raEnabled ? raNumber : 'BILLING SUMMARY & ROLL-UP'}
                  </div>
                </th>
                <th colSpan={1} className="text-center fw-bold py-1 align-middle">
                  <div style={{ fontSize: '10.5px' }}>DATE: {formatDateDisplay(header.date) || '—'}</div>
                </th>
              </tr>
              <tr className="bg-light-subtle text-center">
                <th style={{ width: '5%' }}>SR.</th>
                <th style={{ width: billingMode ? '34%' : '48%' }}>
                  {summaryType === 'category' ? 'WORK CATEGORY / WORK DESCRIPTION' : 'WORK CATEGORY & TITLE'}
                </th>
                <th style={{ width: billingMode ? '16%' : '25%' }}>
                  {summaryType === 'category' ? 'LOCATIONS / COVERAGE' : 'FLOOR / FLAT'}
                </th>
                <th style={{ width: '8%' }}>UNIT</th>
                <th style={{ width: '13%' }} className="text-end">NET MEASURED QTY</th>
                {billingMode && <th style={{ width: '11%' }} className="text-end">RATE ({currencySymbol})</th>}
                {billingMode && <th style={{ width: '13%' }} className="text-end">AMOUNT ({currencySymbol})</th>}
              </tr>
            </thead>
            <tbody>
              {summaryType === 'category' ? (
                categoryRollup.map((row, idx) => {
                  const effRate = row.totalQty > 0 ? (row.totalAmount / row.totalQty) : 0;
                  return (
                    <tr key={idx}>
                      <td className="text-center fw-bold">{idx + 1}</td>
                      <td className="px-2 fw-bold text-uppercase">{row.parentCategory}</td>
                      <td className="px-2 extra-small text-muted">
                        {row.flatsList ? `${row.flatsList} (${row.itemsCount} items)` : `${row.itemsCount} items`}
                      </td>
                      <td className="text-center fw-semibold">{row.unit}</td>
                      <td className="text-end fw-bold font-monospace">{formatNumber(row.totalQty)}</td>
                      {billingMode && (
                        <td className="text-end font-monospace">
                          {effRate > 0 ? formatNumber(effRate, 2) : '—'}
                        </td>
                      )}
                      {billingMode && (
                        <td className="text-end fw-bold font-monospace text-dark">
                          {formatCurrency(row.totalAmount, currencySymbol)}
                        </td>
                      )}
                    </tr>
                  );
                })
              ) : (
                pages.map((p, idx) => {
                  const pTotals = calculateSheetPageTotals(p);
                  return (
                    <tr key={p.pageNumber || idx}>
                      <td className="text-center fw-bold">{p.pageNumber || idx + 1}</td>
                      <td className="px-2 fw-bold text-uppercase">{p.category}</td>
                      <td className="px-2 extra-small text-muted">
                        {p.floor ? `FL: ${p.floor}` : ''} {p.flat ? `FLAT: ${p.flat}` : ''}
                      </td>
                      <td className="text-center fw-semibold">{pTotals.dominantUnit}</td>
                      <td className="text-end fw-bold font-monospace">{formatNumber(pTotals.netQty)}</td>
                      {billingMode && (
                        <td className="text-end font-monospace">
                          {pTotals.netQty > 0 && pTotals.netAmount > 0 ? formatNumber(pTotals.netAmount / pTotals.netQty, 2) : '—'}
                        </td>
                      )}
                      {billingMode && (
                        <td className="text-end fw-bold font-monospace text-dark">
                          {formatCurrency(pTotals.netAmount, currencySymbol)}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}

              {/* Total Net Measurements Row */}
              <tr className="bg-light-subtle fw-bold" style={{ borderTop: '2px solid #000', fontSize: '11.5px' }}>
                <td colSpan={3} className="text-end text-uppercase pe-2">TOTAL MEASURED WORKS:</td>
                <td className="text-center fw-bold">{grandTotals.isMultiUnit ? 'VARIOUS' : (categoryRollup[0]?.unit || '—')}</td>
                <td className="text-end font-monospace text-dark fw-bold">
                  {grandTotals.isMultiUnit ? (
                    <div className="d-flex flex-column align-items-end" style={{ fontSize: '10px', lineHeight: 1.25 }}>
                      {Object.entries(grandTotals.unitRollup || {}).map(([u, val]) => (
                        <div key={u}>
                          <span className="text-muted extra-small me-1">{u}:</span>
                          <span className="fw-bold">{formatNumber(val.net)}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    formatNumber(totalNetQty)
                  )}
                </td>
                {billingMode && <td></td>}
                {billingMode && (
                  <td className="text-end font-monospace text-dark fw-bold fs-6">
                    {formatCurrency(totalNetAmount, currencySymbol)}
                  </td>
                )}
              </tr>

              {/* Progressive RA Billing & Financial Deductions */}
              {billingMode && (
                <>
                  {retentionPercent > 0 && (
                    <tr className="text-danger extra-small">
                      <td colSpan={6} className="text-end pe-2">
                        Less: Retention Money ({retentionPercent}%):
                      </td>
                      <td className="text-end font-monospace text-danger">
                        -{formatCurrency(retentionAmount, currencySymbol)}
                      </td>
                    </tr>
                  )}
                  {advanceRecovery > 0 && (
                    <tr className="text-danger extra-small">
                      <td colSpan={6} className="text-end pe-2">
                        Less: Mobilization Advance Recovery:
                      </td>
                      <td className="text-end font-monospace text-danger">
                        -{formatCurrency(advanceRecovery, currencySymbol)}
                      </td>
                    </tr>
                  )}
                  {tdsPercent > 0 && (
                    <tr className="text-danger extra-small">
                      <td colSpan={6} className="text-end pe-2">
                        Less: TDS Deductions ({tdsPercent}%):
                      </td>
                      <td className="text-end font-monospace text-danger">
                        -{formatCurrency(tdsAmount, currencySymbol)}
                      </td>
                    </tr>
                  )}
                  {otherDeductions > 0 && (
                    <tr className="text-danger extra-small">
                      <td colSpan={6} className="text-end pe-2">
                        Less: Other Deductions / Debits:
                      </td>
                      <td className="text-end font-monospace text-danger">
                        -{formatCurrency(otherDeductions, currencySymbol)}
                      </td>
                    </tr>
                  )}
                  {taxAmount > 0 && taxPercent > 0 && (
                    <tr className="extra-small">
                      <td colSpan={6} className="text-end pe-2">
                        Add: GST / Taxes ({taxPercent}%):
                      </td>
                      <td className="text-end font-monospace text-dark">
                        +{formatCurrency(taxAmount, currencySymbol)}
                      </td>
                    </tr>
                  )}
                  {previousPaid > 0 && (
                    <tr className="text-secondary extra-small">
                      <td colSpan={6} className="text-end pe-2">
                        Less: Amount Certified &amp; Paid in Previous Bills:
                      </td>
                      <td className="text-end font-monospace text-secondary">
                        -{formatCurrency(previousPaid, currencySymbol)}
                      </td>
                    </tr>
                  )}
                  <tr className="bg-light fw-bolder" style={{ borderTop: '2px solid #000', borderBottom: '3px double #000', fontSize: '12px' }}>
                    <td colSpan={billingMode ? 6 : 4} className="text-end pe-2 text-uppercase text-dark">
                      NET CERTIFIED PAYABLE THIS BILL / CERTIFICATE:
                    </td>
                    <td className="text-end font-monospace text-dark fw-bolder fs-6">
                      {formatCurrency(currentNetPayable, currencySymbol)}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={7} className="px-2 py-1 bg-light-subtle extra-small text-dark">
                      <strong>AMOUNT IN WORDS:</strong> {numberToIndianWords(currentNetPayable)}
                    </td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>

        {/* Abstract Sheet Footer */}
        <div className="mt-2 pt-1 border-top d-flex justify-content-between align-items-center" style={{ fontSize: '9px', color: '#888' }}>
          <span className="text-uppercase">{header.contractorName || 'MTS DECOR'}</span>
          <span className="text-uppercase">EXECUTIVE SUMMARY &amp; ABSTRACT OF MEASUREMENT — 1 PAGE</span>
          <span>DATE: {formatDateDisplay(header.date) || ''}</span>
        </div>

        {/* Signature Block */}
        <SignatureBlock
          signatories={signatories}
          clientApproval={projectData?.clientApproval}
        />
      </div>
    );
  };

  return (
    <div className="print-view-wrapper py-2 py-sm-3 py-md-4 px-1 px-sm-2 px-md-4">

      {/* PRINT ACTION BAR — Modern Single-Row Command Bar */}
      <div className="no-print mts-print-toolbar mb-3 bg-white border rounded-3 shadow-sm" style={{ padding: '10px 14px' }}>
        {/* Row 1: View mode + page count + approved badge + export actions */}
        <div className="d-flex flex-wrap align-items-center gap-2 mb-2">

          {/* Back to Editor */}
          {onClose && (
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1 fw-semibold flex-shrink-0"
              onClick={onClose}
              style={{ height: '32px', borderRadius: '6px', fontSize: '12px' }}
            >
              <i className="bi bi-arrow-left"></i>
              <span className="d-none d-sm-inline">Back to Editor</span>
            </button>
          )}

          <div className="vr d-none d-sm-block" style={{ height: '24px', opacity: 0.25 }}></div>

          {/* VIEW MODE: Summary / Full Book / Filter */}
          <div className="d-flex align-items-center gap-1 bg-light border rounded-2 p-1" style={{ height: '34px' }}>
            <button
              type="button"
              className={`btn btn-xs fw-bold px-2 ${viewMode === 'summary' ? 'btn-warning text-dark shadow-xs' : 'btn-outline-secondary border-0 text-muted'}`}
              onClick={() => setViewMode('summary')}
              title="1-page executive summary"
              style={{ borderRadius: '5px', fontSize: '11px', height: '26px' }}
            >
              <i className="bi bi-pie-chart-fill me-1"></i>Summary
            </button>
            <button
              type="button"
              className={`btn btn-xs fw-bold px-2 ${viewMode === 'full' ? 'btn-primary shadow-xs' : 'btn-outline-secondary border-0 text-muted'}`}
              onClick={() => setViewMode('full')}
              title="Full measurement book"
              style={{ borderRadius: '5px', fontSize: '11px', height: '26px' }}
            >
              <i className="bi bi-files me-1"></i>Full Book
            </button>
            <button
              type="button"
              className={`btn btn-xs fw-bold px-2 ${viewMode === 'category' ? 'btn-primary shadow-xs' : 'btn-outline-secondary border-0 text-muted'}`}
              onClick={() => setViewMode('category')}
              title="Filter by category"
              style={{ borderRadius: '5px', fontSize: '11px', height: '26px' }}
            >
              <i className="bi bi-funnel-fill me-1"></i>Category
            </button>
          </div>

          {/* Category dropdown when filter mode */}
          {viewMode === 'category' && (
            <select
              className="form-select form-select-sm fw-bold border-primary"
              style={{ width: 'auto', maxWidth: '200px', height: '32px', fontSize: '12px', borderRadius: '6px' }}
              value={selectedCategory}
              onChange={e => setSelectedCategory(e.target.value)}
            >
              <option value="ALL">All ({pages.length} Pages)</option>
              {Array.from(new Set(pages.map(p => p.category))).map(cat => (
                <option key={cat} value={cat}>
                  {cat} ({pages.filter(p => p.category === cat).length}pg)
                </option>
              ))}
            </select>
          )}

          {/* Page count badge */}
          {viewMode === 'summary' ? (
            <span className="badge bg-success-subtle text-success border border-success-subtle fw-bold" style={{ fontSize: '11px' }}>
              <i className="bi bi-check2-circle me-1"></i>Abstract · 1 Page
            </span>
          ) : (
            <span className="badge bg-primary-subtle text-primary border border-primary-subtle fw-bold" style={{ fontSize: '11px' }}>
              <i className="bi bi-files me-1"></i>{displayedPages.length} Sheet{displayedPages.length !== 1 ? 's' : ''}
            </span>
          )}

          {isApproved && (
            <span className="badge bg-success fw-bold d-inline-flex align-items-center gap-1" style={{ fontSize: '11px' }}>
              <i className="bi bi-check-all"></i>Approved
            </span>
          )}

          {/* Spacer */}
          <div className="ms-auto d-flex align-items-center gap-2 flex-wrap">
            {/* Export Excel */}
            <button
              type="button"
              className="btn btn-sm btn-outline-success fw-bold d-inline-flex align-items-center gap-1 px-2"
              onClick={handleExportExcelFromPrint}
              style={{ height: '32px', borderRadius: '6px', fontSize: '12px' }}
              title="Download structured Excel (.xlsx)"
            >
              <i className="bi bi-file-earmark-excel-fill"></i><span className="d-none d-sm-inline">Excel</span>
            </button>

            {/* Export CSV */}
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary fw-bold d-inline-flex align-items-center gap-1 px-2"
              onClick={handleExportCsvFromPrint}
              style={{ height: '32px', borderRadius: '6px', fontSize: '12px' }}
              title="Download structured CSV (.csv)"
            >
              <i className="bi bi-filetype-csv"></i><span className="d-none d-sm-inline">CSV</span>
            </button>

            {/* Download PDF */}
            <button
              type="button"
              className="btn btn-sm btn-danger fw-bold d-flex align-items-center gap-1 px-3 shadow-xs"
              onClick={handleDirectDownloadPdf}
              disabled={savingPdf}
              style={{ height: '32px', borderRadius: '6px', fontSize: '12px' }}
              title="Download PDF to device"
            >
              {savingPdf ? (
                <><span className="spinner-border spinner-border-sm" role="status"></span><span>Saving...</span></>
              ) : (
                <><i className="bi bi-file-earmark-pdf-fill"></i><span>Download PDF</span></>
              )}
            </button>

            {/* Save in App */}
            {!isClientPortal && (
              <button
                type="button"
                className="btn btn-sm btn-outline-danger fw-bold d-none d-md-inline-flex align-items-center gap-1 px-2"
                onClick={handleSavePdfToDashboard}
                disabled={savingPdf}
                style={{ height: '32px', borderRadius: '6px', fontSize: '12px' }}
                title="Save to dashboard"
              >
                <i className="bi bi-folder-check"></i><span>Save in App</span>
              </button>
            )}

            {/* Client Sign */}
            {isClientPortal && !isApproved && onOpenSignModal && (
              <button
                type="button"
                className="btn btn-sm btn-success fw-bold d-flex align-items-center gap-1 px-3"
                onClick={onOpenSignModal}
                style={{ height: '32px', borderRadius: '6px', fontSize: '12px' }}
              >
                <i className="bi bi-pen-fill"></i><span>Sign &amp; Approve</span>
              </button>
            )}

            {/* Print */}
            <button
              type="button"
              className="btn btn-sm btn-primary fw-bold d-flex align-items-center gap-1 px-3 shadow-xs"
              onClick={handlePrint}
              style={{ height: '32px', borderRadius: '6px', fontSize: '12px' }}
              title="Print or Save as PDF via browser"
            >
              <i className="bi bi-printer-fill"></i><span>Print / Save as PDF</span>
            </button>
          </div>
        </div>

        {/* Row 2: Sub-controls — Row order, Abstract, Signatures */}
        <div className="d-flex flex-wrap align-items-center gap-2 pt-2 border-top">
          <span className="text-muted fw-semibold text-uppercase" style={{ fontSize: '10.5px', letterSpacing: '0.4px' }}>
            {viewMode === 'summary' ? 'Summary View:' : 'Row Order:'}
          </span>

          {viewMode === 'summary' ? (
            <div className="d-flex align-items-center gap-1 bg-light border rounded-2 p-1">
              <button
                type="button"
                className={`btn btn-xs fw-bold px-2 ${summaryType === 'category' ? 'btn-primary shadow-xs' : 'btn-outline-secondary border-0'}`}
                onClick={() => setSummaryType('category')}
                style={{ borderRadius: '4px', fontSize: '11px', height: '24px' }}
              >Category Roll-Up</button>
              <button
                type="button"
                className={`btn btn-xs fw-bold px-2 ${summaryType === 'sheets' ? 'btn-primary shadow-xs' : 'btn-outline-secondary border-0'}`}
                onClick={() => setSummaryType('sheets')}
                style={{ borderRadius: '4px', fontSize: '11px', height: '24px' }}
              >Sheet Pages</button>
            </div>
          ) : (
            <div className="d-flex align-items-center gap-1 bg-light border rounded-2 p-1">
              <button
                type="button"
                className={`btn btn-xs fw-bold px-2 ${orderMode === 'sequential' ? 'btn-primary shadow-xs' : 'btn-outline-secondary border-0'}`}
                onClick={() => setOrderMode('sequential')}
                style={{ borderRadius: '4px', fontSize: '11px', height: '24px' }}
                title="Items in order entered"
              >
                <i className="bi bi-list-ol me-1"></i>Sequential
              </button>
              <button
                type="button"
                className={`btn btn-xs fw-bold px-2 ${orderMode === 'grouped' ? 'btn-primary shadow-xs' : 'btn-outline-secondary border-0'}`}
                onClick={() => setOrderMode('grouped')}
                style={{ borderRadius: '4px', fontSize: '11px', height: '24px' }}
                title="Additions first, deductions below"
              >
                <i className="bi bi-layers me-1"></i>Grouped
              </button>
            </div>
          )}

          {viewMode === 'full' && (
            <button
              type="button"
              className={`btn btn-xs fw-bold px-2 ${showAbstract ? 'btn-primary shadow-xs' : 'btn-outline-secondary'}`}
              onClick={() => setShowAbstract(v => !v)}
              style={{ borderRadius: '4px', fontSize: '11px', height: '24px' }}
              title="Add summary abstract at end of full book"
            >
              <i className={`bi ${showAbstract ? 'bi-check-circle-fill' : 'bi-circle'} me-1`}></i>
              Abstract at End {showAbstract ? 'ON' : 'OFF'}
            </button>
          )}

          {!isClientPortal && (
            <button
              type="button"
              className={`btn btn-xs fw-bold px-2 ${showSigEditor ? 'btn-dark' : 'btn-outline-secondary'}`}
              onClick={() => setShowSigEditor(v => !v)}
              style={{ borderRadius: '4px', fontSize: '11px', height: '24px' }}
              title="Customize signatory labels"
            >
              <i className="bi bi-pen me-1"></i>Signatures
            </button>
          )}

          {areasWithPhotos.length > 0 && (
            <button
              type="button"
              className={`btn btn-xs fw-bold px-2 ${includePhotoAppendix ? 'btn-primary shadow-xs' : 'btn-outline-secondary'}`}
              onClick={() => setIncludePhotoAppendix(v => !v)}
              style={{ borderRadius: '4px', fontSize: '11px', height: '24px' }}
              title="Include compressed site photo proofs at the end of the printed PDF"
            >
              <i className="bi bi-camera-fill me-1"></i>
              Photos ({areasWithPhotos.reduce((acc, a) => acc + (a.photos?.length || 0), 0)})
            </button>
          )}

          {/* GST / Tax Rate Selector for Print */}
          {billingMode && (
            <div className="d-flex align-items-center gap-1.5 bg-light border rounded px-2 py-0.5 ms-auto shadow-xs" title="Adjust or remove GST for print & bill">
              <i className="bi bi-percent text-primary fw-bold" style={{ fontSize: '11px' }}></i>
              <span className="text-muted fw-bold text-uppercase" style={{ fontSize: '10.5px', letterSpacing: '0.3px' }}>
                GST:
              </span>
              <select
                className="form-select form-select-sm fw-bold border-0 bg-transparent py-0 ps-1 pe-4"
                style={{ fontSize: '11px', height: '24px', width: 'auto', cursor: 'pointer' }}
                value={taxOption}
                onChange={(e) => handleTaxOptionChange(e.target.value)}
              >
                <option value="0">0% (Nil / No GST)</option>
                <option value="5">5% (Composite / Civil)</option>
                <option value="12">12% (Standard Works)</option>
                <option value="18">18% (Standard GST)</option>
                <option value="28">28% (Luxury)</option>
                <option value="custom">Custom %</option>
              </select>
              {taxOption === 'custom' && (
                <div className="input-group input-group-sm ms-1" style={{ width: '70px', height: '24px' }}>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    className="form-control form-control-sm py-0 px-1 font-monospace text-end fw-bold"
                    style={{ fontSize: '11px', height: '24px' }}
                    value={customTaxVal}
                    placeholder="0"
                    onChange={(e) => handleCustomTaxChange(e.target.value)}
                  />
                  <span className="input-group-text py-0 px-1 extra-small fw-bold">%</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* SAVE PDF SUCCESS NOTIFICATION */}
      {saveSuccessMsg && (
        <div className="no-print alert alert-success d-flex align-items-center justify-content-between py-2 px-3 mb-3 shadow-sm border-0">
          <div className="d-flex align-items-center gap-2">
            <i className="bi bi-check-circle-fill fs-5 text-success"></i>
            <span className="fw-bold extra-small text-uppercase">{saveSuccessMsg}</span>
          </div>
          <button type="button" className="btn-close btn-sm" onClick={() => setSaveSuccessMsg('')}></button>
        </div>
      )}

      {/* SIGNATURE EDITOR */}
      {showSigEditor && (
        <div className="no-print mb-3 bg-white border rounded p-3 shadow-sm">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="fw-bold mb-0 text-uppercase">
              <i className="bi bi-pen-fill me-2 text-primary"></i>Customize Signature Block (Last Page Only)
            </h6>
            <div className="d-flex gap-2">
              <button type="button" className="btn btn-sm btn-outline-primary"
                onClick={() => setSignatories(prev => [...prev, { label: 'New Signatory', sub: 'Signature' }])}>
                <i className="bi bi-plus me-1"></i> Add
              </button>
              <button type="button" className="btn btn-sm btn-dark" onClick={() => setShowSigEditor(false)}>Done</button>
            </div>
          </div>
          <div className="row g-2">
            {signatories.map((sig, i) => (
              <div key={i} className="col-12 col-sm-6 col-md-4">
                <div className="border rounded p-2 d-flex flex-column gap-1 position-relative">
                  <input className="form-control form-control-sm fw-bold text-uppercase" value={sig.label} placeholder="Name / Role"
                    onChange={e => setSignatories(prev => prev.map((s, idx) => idx === i ? { ...s, label: e.target.value } : s))} />
                  <input className="form-control form-control-sm text-muted" value={sig.sub} placeholder="Sub-label"
                    onChange={e => setSignatories(prev => prev.map((s, idx) => idx === i ? { ...s, sub: e.target.value } : s))} />
                  {signatories.length > 1 && (
                    <button type="button" className="btn btn-sm btn-outline-danger py-0 px-1 position-absolute top-0 end-0 m-1"
                      onClick={() => setSignatories(prev => prev.filter((_, idx) => idx !== i))}>
                      <i className="bi bi-x"></i>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          <p className="text-muted extra-small mt-2 mb-0">
            <i className="bi bi-info-circle me-1"></i>
            Signature block prints only once — on the final page.
          </p>
        </div>
      )}

      {/* SUMMARY SHEET RENDERER */}
      {viewMode === 'summary' && renderSummarySheet()}

      {/* DETAILED MEASUREMENT SHEET PAGES */}
      {viewMode !== 'summary' && displayedPages.map((page, pageIdx) => {
        const pageTotals = calculateSheetPageTotals(page);
        const isSinglePage = displayedPages.length === 1;

        return (
          <div key={page.pageNumber} className="contractor-sheet-page bg-white p-2 p-sm-3 p-md-4 mx-auto shadow-sm mb-4 mb-md-5">
            {/* Screen badge */}
            <div className="d-print-none d-flex flex-wrap justify-content-between align-items-center mb-2 pb-2 border-bottom gap-2">
              <span className="badge bg-dark px-3 py-1 text-uppercase fw-bold">
                <i className="bi bi-file-earmark-text me-1"></i> SHEET PAGE {page.pageNumber} OF {displayedPages.length}
              </span>
              <span className="badge bg-primary-subtle text-primary border border-primary-subtle px-2 py-1 text-uppercase fw-bold">
                WORK: {page.category}
              </span>
            </div>
            <div className="d-print-none d-md-none text-muted extra-small py-1 px-2 mb-2 text-center bg-light border rounded">
              <i className="bi bi-arrow-left-right me-1 text-primary"></i> SWIPE TABLE TO VIEW ALL COLUMNS
            </div>

            {/* Company Header with Site Verification QR Code */}
            <div className="d-flex justify-content-between align-items-center mb-2 company-header-block">
              <div style={{ width: '56px' }}></div>
              <div className="text-center flex-grow-1">
                <h3 className="fw-bold text-uppercase mb-0" style={{ letterSpacing: '2px', fontSize: '1.05rem' }}>
                  {header.contractorName || 'MTS DECOR'}
                </h3>
                {header.clientName && <div className="text-muted client-subtitle" style={{ fontSize: '11px' }}>Client: {header.clientName}</div>}
              </div>
              <div className="text-center" style={{ width: '56px' }}>
                {qrCodeUrl ? (
                  <div>
                    <img
                      src={qrCodeUrl}
                      alt="Verified Copy QR"
                      style={{ width: '46px', height: '46px', border: '1px solid #d1d5db', borderRadius: '3px', padding: '2px', background: '#fff' }}
                    />
                    <div className="text-muted extra-small text-uppercase fw-semibold" style={{ fontSize: '6.5px', lineHeight: 1.1, marginTop: '1px' }}>
                      SCAN VERIFY
                    </div>
                  </div>
                ) : (
                  <div style={{ width: '46px', height: '46px' }}></div>
                )}
              </div>
            </div>

            {/* Measurement Table */}
            <div className="table-responsive">
              <table className="table table-bordered border-dark sheet-grid-table align-middle mb-0" style={{ fontSize: '11px' }}>
                <thead className="text-center text-uppercase fw-bold">
                  <tr className="bg-light-subtle align-middle project-header-row" style={{ borderBottom: '2px solid #000' }}>
                    <th colSpan={4} className="text-start py-1 px-2 align-middle" style={{ width: '54%' }}>
                      <div className="mb-0.5 project-name">
                        <span className="fw-bolder" style={{ fontSize: '12px', letterSpacing: '0.5px' }}>
                          {header.projectName || 'MTS DECOR PROJECT'}
                        </span>
                      </div>
                      <div className="d-flex align-items-center gap-2 text-uppercase fw-bold meta-item" style={{ fontSize: '9.5px', color: '#111827' }}>
                        <span>
                          <strong>FLOOR:</strong> {(page.floor || header.floorNo || header.floor) ? String(page.floor || header.floorNo || header.floor).toUpperCase() : '—'}
                        </span>
                        <span className="text-muted">|</span>
                        <span>
                          <strong>FLAT:</strong> {(page.flat || header.flatNo || header.flat) ? String(page.flat || header.flatNo || header.flat).toUpperCase() : '—'}
                        </span>
                        {header.sheetNo && (
                          <>
                            <span className="text-muted">|</span>
                            <span><strong>SHEET:</strong> {header.sheetNo}</span>
                          </>
                        )}
                      </div>
                    </th>
                    <th colSpan={3} className="text-center py-1 px-2 align-middle" style={{ width: '24%' }}>
                      <div className="fw-bolder text-uppercase" style={{ fontSize: '11.5px' }}>{page.category.toUpperCase()}</div>
                      {page.isContinuationPage && (
                        <div className="text-danger extra-small fw-bold mt-0.5">(CONTINUED — PART {page.partIndex} OF {page.totalParts})</div>
                      )}
                    </th>
                    <th colSpan={billingMode ? 4 : 2} className="text-center fw-bold py-1 align-middle" style={{ width: '22%' }}>
                      <div style={{ fontSize: '10.5px' }}>DATE: {formatDateDisplay(header.date) || '—'}</div>
                    </th>
                  </tr>
                  <tr className="bg-light-subtle text-center">
                    <th style={{ width: '5%' }}>SR.</th>
                    <th style={{ width: '25%' }}>DESCRIPTION</th>
                    <th style={{ width: '24%' }}>REMARK</th>
                    <th style={{ width: '6%' }}>UNIT</th>
                    <th style={{ width: '6%' }}>QTY</th>
                    <th style={{ width: '8%' }}>LENGTH</th>
                    <th style={{ width: '8%' }}>HEIGHT</th>
                    <th style={{ width: '9%' }}>TOTAL</th>
                    {billingMode && <><th style={{ width: '8%' }}>RATE</th><th style={{ width: '9%' }}>AMOUNT</th></>}
                    <th style={{ width: '9%' }}>GRAND TOTAL</th>
                  </tr>
                </thead>
                <tbody>
                  {page.areas.map((area, areaIdx) => {
                    const areaTotals = calculateAreaTotals(area);
                    const pageFloor = page.floor || header.floorNo || header.floor || '';
                    const pageFlat = page.flat || header.flatNo || header.flat || '';
                    const areaFloor = area.floor || pageFloor;
                    const areaFlat = area.flat || pageFlat;
                    const rawCat = (area.parentCategory === 'Other' && area.customParentCategory)
                      ? area.customParentCategory
                      : (area.parentCategory || page.category || '');
                    const roomVal = (area.room === 'Other' && area.customRoom)
                      ? area.customRoom
                      : (area.room || area.descriptionHeader || area.location || rawCat);
                    const mainLocation = (roomVal ? String(roomVal).trim() : (rawCat || 'GENERAL WORK')).toUpperCase();
                    const startIndex = area.startIndex || 0;

                    // Build consecutive segments if in sequential mode
                    const segments = [];
                    (area.items || []).forEach((item, itemIdx) => {
                      const isLess = item.isLess === true;
                      const type = isLess ? 'LESS' : 'ADD';
                      if (!segments.length || segments[segments.length - 1].type !== type) {
                        segments.push({ type, items: [item], startIdx: itemIdx });
                      } else {
                        segments[segments.length - 1].items.push(item);
                      }
                    });

                    let runningNetQty = 0;
                    let runningNetAmount = 0;

                    // Render for Sequential Mode (1-14 Add -> 15-20 Less -> 21-26 Add)
                    if (orderMode === 'sequential') {
                      return (
                        <React.Fragment key={area.id}>
                          {/* Top Continuation Banner if area started on earlier page */}
                          {area.isContinued && (
                            <tr className="table-primary fw-bold extra-small">
                              <td colSpan={billingMode ? 11 : 9} className="py-1 px-2 text-primary">
                                <i className="bi bi-arrow-return-right me-1"></i>
                                CONTINUED FROM PREVIOUS PAGE (PART {area.partIndex} OF {area.totalParts}) — {mainLocation}
                              </td>
                            </tr>
                          )}

                          {(!area.items || area.items.length === 0) && (
                            <tr>
                              <td className="text-center fw-bold">{areaIdx + 1}</td>
                              <td className="fw-bold text-uppercase px-1">{mainLocation}</td>
                              <td colSpan={billingMode ? 9 : 7} className="text-center text-muted py-1">—</td>
                            </tr>
                          )}

                          {segments.map((segment, segIdx) => {
                            let segQty = 0;
                            let segAmt = 0;
                            segment.items.forEach(it => {
                              const lt = calculateLineItemTotal(it);
                              const la = calculateLineItemAmount(it, lt);
                              segQty += lt;
                              segAmt += la;
                            });
                            segQty = roundNumber(segQty, 2);
                            segAmt = roundNumber(segAmt, 2);

                            if (segment.type === 'ADD') {
                              runningNetQty = roundNumber(runningNetQty + segQty, 2);
                              runningNetAmount = roundNumber(runningNetAmount + segAmt, 2);
                            } else {
                              runningNetQty = roundNumber(runningNetQty - segQty, 2);
                              runningNetAmount = roundNumber(runningNetAmount - segAmt, 2);
                            }

                            const isLess = segment.type === 'LESS';

                            return (
                              <React.Fragment key={`seg-${segIdx}`}>
                                {segment.items.map((item, itemIdx) => {
                                  const lineTotal = calculateLineItemTotal(item);
                                  const isFirst = itemIdx === 0;
                                  const isLast = itemIdx === segment.items.length - 1;
                                  const itemNumber = startIndex + segment.startIdx + itemIdx + 1;

                                  return (
                                    <tr key={item.id}>
                                      {/* SR Index */}
                                      <td className="text-center fw-bold align-middle">{itemNumber}</td>

                                      {/* LOCATION Column — Seamless without rowSpan so print engine breaks pages naturally */}
                                      <td
                                        className={`fw-bold text-uppercase px-2 text-dark ${isFirst ? 'align-top' : 'align-middle'}`}
                                        style={{
                                          fontSize: '10.5px',
                                          verticalAlign: isFirst ? 'top' : 'middle',
                                          borderTop: isFirst ? undefined : 'hidden',
                                          borderBottom: isLast ? undefined : 'hidden',
                                        }}
                                      >
                                        {isFirst ? (
                                          isLess ? (
                                            <div className="fw-bold text-dark">LESS</div>
                                          ) : (
                                            <div className="fw-bold text-dark">{mainLocation}</div>
                                          )
                                        ) : null}
                                      </td>

                                      {/* REMARK */}
                                      <td className={`px-1 text-uppercase ${isLess ? 'text-muted' : ''}`} style={{ fontSize: '10px' }}>
                                        {item.remark || (isLess ? 'Deduction' : '-')}
                                      </td>
                                      {/* UNIT */}
                                      <td className="text-center" style={{ fontSize: '10px' }}>{item.unit || 'SFT'}</td>
                                      {/* QTY */}
                                      <td className="text-center">{item.quantity || 1}</td>
                                      {/* LENGTH */}
                                      <td className="text-end">{item.length ? formatNumber(item.length) : '-'}</td>
                                      {/* HEIGHT */}
                                      <td className="text-end">{['RFT', 'RMT'].includes(item.unit) ? '-' : (item.height ? formatNumber(item.height) : '-')}</td>
                                      {/* TOTAL */}
                                      <td className="text-end fw-semibold">
                                        {isLess ? `-${formatNumber(lineTotal)}` : formatNumber(lineTotal)}
                                      </td>
                                      {/* BILLING RATE & AMOUNT */}
                                      {billingMode && (
                                        <>
                                          <td className="text-end" style={{ fontSize: '10px' }}>{item.rate ? formatNumber(item.rate) : '-'}</td>
                                          <td className="text-end" style={{ fontSize: '10px' }}>
                                            {isLess ? `-${formatNumber(lineTotal * (parseFloat(item.rate) || 0))}` : formatNumber(lineTotal * (parseFloat(item.rate) || 0))}
                                          </td>
                                        </>
                                      )}
                                      <td className="text-end"></td>
                                    </tr>
                                  );
                                })}

                                {/* Subtotal for this segment */}
                                {isLess ? (
                                  <>
                                    <tr className="fw-bold">
                                      <td></td>
                                      <td colSpan={6} className="text-end pe-2 text-uppercase text-dark" style={{ fontSize: '10px' }}>
                                        TOTAL LESS (DEDUCTIONS):
                                      </td>
                                      <td className="text-end border-top border-bottom border-dark text-dark">-{formatNumber(segQty)}</td>
                                      {billingMode && <><td></td><td className="text-end text-dark">-{formatNumber(segAmt)}</td></>}
                                      <td></td>
                                    </tr>
                                    <tr className="fw-bold bg-light-subtle">
                                      <td></td>
                                      <td colSpan={6} className="text-end pe-2 text-uppercase" style={{ fontSize: '10px' }}>
                                        SUBTOTAL AFTER LESS:
                                      </td>
                                      <td className="text-end border-top border-bottom border-dark">{formatNumber(runningNetQty)}</td>
                                      {billingMode && <><td></td><td className="text-end fw-bold">{formatNumber(runningNetAmount)}</td></>}
                                      <td className="text-end fw-bold">{formatNumber(runningNetQty)}</td>
                                    </tr>
                                  </>
                                ) : (
                                  <tr className="fw-bold">
                                    <td></td>
                                    <td colSpan={6} className="text-end pe-2 text-uppercase" style={{ fontSize: '10px' }}>
                                      {segIdx === 0 ? 'SUBTOTAL (ADDITIONS)' : 'SUBTOTAL (ADDITIONAL WORK)'}:
                                    </td>
                                    <td className="text-end border-top border-bottom border-dark">{formatNumber(segQty)}</td>
                                    {billingMode && <><td></td><td className="text-end border-top border-bottom border-dark">{formatNumber(segAmt)}</td></>}
                                    <td></td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })}

                          {/* Continuation indicator at bottom of page if area flows to next page */}
                          {(!area.isContinuationEnd && area.partIndex < area.totalParts) && (
                            <tr className="table-light extra-small fw-bold">
                              <td colSpan={billingMode ? 11 : 9} className="py-1 px-2 text-end text-secondary">
                                <i className="bi bi-arrow-right-circle me-1"></i>
                                CARRIED OVER TO PAGE #{page.pageNumber + 1} (CONTINUED)...
                              </td>
                            </tr>
                          )}

                          {/* Final Net Summary for Area (shown when area completes) */}
                          {(!area.totalParts || area.isContinuationEnd) && segments.length > 1 && (
                            <tr className="fw-bold bg-light-subtle border-top border-2 border-dark">
                              <td></td>
                              <td colSpan={6} className="text-end pe-2 text-uppercase fw-bolder" style={{ fontSize: '11px' }}>
                                NET AREA TOTAL — {mainLocation}{areaTotals.multiplier > 1 ? ` (1-FLR: ${formatNumber(areaTotals.baseNetQty)} × ${areaTotals.multiplier} FLRS)` : ''}:
                              </td>
                              <td className="text-end fw-bolder fs-6 text-dark">{formatNumber(areaTotals.netQty)}</td>
                              {billingMode && <><td></td><td className="text-end fw-bolder fs-6 text-dark">{formatCurrency(areaTotals.netAmount, currencySymbol)}</td></>}
                              <td className="text-end fw-bolder fs-6 text-dark">{formatNumber(areaTotals.netQty)}</td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    }

                    // Render for Grouped Mode (Consolidated additions first, deductions second)
                    const additions = (area.items || []).filter(i => !i.isLess);
                    const deductions = (area.items || []).filter(i => i.isLess);

                    return (
                      <React.Fragment key={area.id}>
                        {area.isContinued && (
                          <tr className="table-primary fw-bold extra-small">
                            <td colSpan={billingMode ? 10 : 8} className="py-1 px-2 text-primary">
                              <i className="bi bi-arrow-return-right me-1"></i>
                              CONTINUED FROM PREVIOUS PAGE — {mainLocation}
                            </td>
                          </tr>
                        )}
                        {additions.map((item, itemIdx) => {
                          const lineTotal = calculateLineItemTotal(item);
                          const isFirst = itemIdx === 0;
                          const isLast = itemIdx === additions.length - 1;
                          return (
                            <tr key={item.id}>
                              <td className="text-center fw-bold align-middle">{itemIdx + 1}</td>
                              <td
                                className={`fw-bold text-uppercase px-2 text-dark ${isFirst ? 'align-top' : 'align-middle'}`}
                                style={{
                                  fontSize: '10.5px',
                                  verticalAlign: isFirst ? 'top' : 'middle',
                                  borderTop: isFirst ? undefined : 'hidden',
                                  borderBottom: isLast ? undefined : 'hidden',
                                }}
                              >
                                {isFirst ? (
                                  <div className="fw-bold text-dark">{mainLocation}</div>
                                ) : null}
                              </td>
                              <td className="px-1 text-uppercase" style={{ fontSize: '10px' }}>{item.remark || '-'}</td>
                              <td className="text-center" style={{ fontSize: '10px' }}>{item.unit || 'SFT'}</td>
                              <td className="text-center">{item.quantity || 1}</td>
                              <td className="text-end">{item.length ? formatNumber(item.length) : '-'}</td>
                              <td className="text-end">{['RFT', 'RMT'].includes(item.unit) ? '-' : (item.height ? formatNumber(item.height) : '-')}</td>
                              <td className="text-end fw-semibold">{formatNumber(lineTotal)}</td>
                              {billingMode && <>
                                <td className="text-end" style={{ fontSize: '10px' }}>{item.rate ? formatNumber(item.rate) : '-'}</td>
                                <td className="text-end" style={{ fontSize: '10px' }}>{formatNumber(lineTotal * (parseFloat(item.rate) || 0))}</td>
                              </>}
                              <td className="text-end"></td>
                            </tr>
                          );
                        })}
                        {additions.length > 0 && (
                          <tr className="fw-bold">
                            <td colSpan={6} className="text-end pe-2 text-uppercase" style={{ fontSize: '10px' }}>TOTAL ADDITIONS</td>
                            <td className="text-end border-top border-bottom border-dark">{formatNumber(areaTotals.grossQty)}</td>
                            {billingMode && <><td></td><td className="text-end border-top border-bottom border-dark">{formatNumber(areaTotals.grossAmount)}</td></>}
                            <td></td>
                          </tr>
                        )}
                        {deductions.length > 0 && (
                          <>
                            {deductions.map((dItem, dIdx) => {
                              const lineTotal = calculateLineItemTotal(dItem);
                              const isFirstD = dIdx === 0;
                              const isLastD = dIdx === deductions.length - 1;
                              return (
                                <tr key={dItem.id}>
                                  <td className="text-center fw-bold align-middle">{additions.length + dIdx + 1}</td>
                                  <td
                                    className={`fw-bold text-uppercase px-2 text-dark ${isFirstD ? 'align-top' : 'align-middle'}`}
                                    style={{
                                      fontSize: '11px',
                                      verticalAlign: isFirstD ? 'top' : 'middle',
                                      borderTop: isFirstD ? undefined : 'hidden',
                                      borderBottom: isLastD ? undefined : 'hidden',
                                    }}
                                  >
                                    {isFirstD ? 'LESS' : null}
                                  </td>
                                  <td className="px-1 text-uppercase text-muted" style={{ fontSize: '10px' }}>{dItem.remark || 'Deduction'}</td>
                                  <td className="text-center" style={{ fontSize: '10px' }}>{dItem.unit || 'SFT'}</td>
                                  <td className="text-center">{dItem.quantity || 1}</td>
                                  <td className="text-end">{dItem.length ? formatNumber(dItem.length) : '-'}</td>
                                  <td className="text-end">{['RFT', 'RMT'].includes(dItem.unit) ? '-' : (dItem.height ? formatNumber(dItem.height) : '-')}</td>
                                  <td className="text-end">-{formatNumber(lineTotal)}</td>
                                  {billingMode && <>
                                    <td className="text-end" style={{ fontSize: '10px' }}>{dItem.rate ? formatNumber(dItem.rate) : '-'}</td>
                                    <td className="text-end" style={{ fontSize: '10px' }}>-{formatNumber(lineTotal * (parseFloat(dItem.rate) || 0))}</td>
                                  </>}
                                  <td></td>
                                </tr>
                              );
                            })}
                            <tr className="fw-bold">
                              <td></td>
                              <td colSpan={6} className="text-end pe-2 text-uppercase text-dark" style={{ fontSize: '10px' }}>TOTAL LESS</td>
                              <td className="text-end border-top border-bottom border-dark text-dark">-{formatNumber(areaTotals.lessQty)}</td>
                              {billingMode && <><td></td><td className="text-end text-dark">-{formatNumber(areaTotals.lessAmount)}</td></>}
                              <td></td>
                            </tr>
                            <tr className="fw-bold bg-light-subtle">
                              <td></td>
                              <td colSpan={6} className="text-end pe-2 text-uppercase" style={{ fontSize: '10px' }}>TOTAL AFTER LESS</td>
                              <td className="text-end border-top border-bottom border-dark">{formatNumber(areaTotals.netQty)}</td>
                              {billingMode && <><td></td><td className="text-end fw-bold">{formatNumber(areaTotals.netAmount)}</td></>}
                              <td className="text-end fw-bold">{formatNumber(areaTotals.netQty)}</td>
                            </tr>
                          </>
                        )}
                        {deductions.length === 0 && additions.length > 0 && (
                          <tr className="fw-bold bg-light-subtle">
                            <td></td>
                            <td colSpan={6} className="text-end pe-2 text-uppercase" style={{ fontSize: '10px' }}>NET TOTAL</td>
                            <td className="text-end">{formatNumber(areaTotals.netQty)}</td>
                            {billingMode && <><td></td><td className="text-end">{formatNumber(areaTotals.netAmount)}</td></>}
                            <td className="text-end fw-bold">{formatNumber(areaTotals.netQty)}</td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}

                  {/* Page Total */}
                  <tr className="fw-bolder bg-light" style={{ fontSize: '12px' }}>
                    <td colSpan={7} className="text-end pe-2 text-uppercase">
                      PAGE #{page.pageNumber} TOTAL — {page.category.toUpperCase()}:
                    </td>
                    <td className="text-end">{formatNumber(pageTotals.netQty)}</td>
                    {billingMode && <><td></td><td className="text-end">{formatCurrency(pageTotals.netAmount, currencySymbol)}</td></>}
                    <td className="text-end fw-bold text-dark">{formatNumber(pageTotals.netQty)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Simple page footer */}
            <div className="mt-1 pt-1 border-top d-flex justify-content-between align-items-center page-footer-block" style={{ fontSize: '9px', color: '#888' }}>
              <span className="text-uppercase">{header.contractorName || 'MTS DECOR'}</span>
              <span className="text-uppercase">
                Page {page.pageNumber} of {pages.length} — {page.category}
                {(page.floor || header.floorNo || header.floor) ? ` — Floor: ${page.floor || header.floorNo || header.floor}` : ''}
                {(page.flat || header.flatNo || header.flat) ? ` — Flat: ${page.flat || header.flatNo || header.flat}` : ''}
              </span>
              <span>{formatDateDisplay(header.date) || ''}</span>
            </div>

            {/* Signature on the final sheet page */}
            {(isSinglePage || (!showAbstract && pageIdx === displayedPages.length - 1)) && (
              <SignatureBlock
                signatories={signatories}
                clientApproval={projectData?.clientApproval}
                companySignatureUrl={company.signatureDataUrl}
              />
            )}
          </div>
        );
      })}

      {/* ABSTRACT / SUMMARY PAGE (Rendered at end of full book if toggled ON) */}
      {viewMode === 'full' && showAbstract && renderSummarySheet()}

      {/* SITE PHOTO PROOF APPENDIX (Rendered when areas have attached site photos) */}
      {includePhotoAppendix && areasWithPhotos.length > 0 && (
        <div className="contractor-sheet-page bg-white p-3 p-md-4 mx-auto shadow-sm mb-5">
          <div className="d-flex justify-content-between align-items-center pb-2 mb-3 border-bottom border-2 border-dark">
            <div>
              <h5 className="fw-bolder text-uppercase mb-0">{contractorTitle}</h5>
              <div className="text-muted extra-small text-uppercase">
                Site Photographic Proof Appendix &bull; {header.projectName || 'Measurement Book'}
              </div>
            </div>
            <span className="badge bg-dark text-white text-uppercase">
              {areasWithPhotos.reduce((acc, a) => acc + (a.photos?.length || 0), 0)} Verified Photos
            </span>
          </div>

          <div className="row g-3">
            {areasWithPhotos.flatMap((area) =>
              (area.photos || []).map((photo) => (
                <div key={photo.id} className="col-6 col-md-4">
                  <div className="border rounded p-2 h-100 bg-light-subtle">
                    <img
                      src={photo.dataUrl}
                      alt={photo.caption || 'Site Proof'}
                      style={{ width: '100%', height: '165px', objectFit: 'cover', borderRadius: '4px', border: '1px solid #ddd' }}
                    />
                    <div className="fw-bold text-dark extra-small text-uppercase mt-2">
                      {photo.caption || area.room || area.parentCategory}
                    </div>
                    <div className="text-muted" style={{ fontSize: '9.5px' }}>
                      {area.parentCategory || 'General'}
                      {area.floor ? ` • FL: ${area.floor}` : ''}
                      {area.flat ? ` • FLAT: ${area.flat}` : ''}
                    </div>
                    {photo.capturedAt && (
                      <div className="text-secondary" style={{ fontSize: '9px' }}>
                        Captured: {new Date(photo.capturedAt).toLocaleString('en-IN')}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
