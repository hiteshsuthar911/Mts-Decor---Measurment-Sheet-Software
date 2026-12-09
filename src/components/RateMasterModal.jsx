import React, { useState, useEffect, useRef } from 'react';
import { getRateMaster, saveRateMaster, DEFAULT_RATES, importRatesFromJSON } from '../utils/rateMaster';
import { buildStructuredExportFileName, downloadCsvRows } from '../utils/exportFileName';

const TRADE_TABS = [
  { id: 'ALL', label: 'All Items', icon: 'bi-grid-fill' },
  { id: 'Wall Tiles & Slabs', label: 'Wall Tiles', icon: 'bi-border-all' },
  { id: 'Flooring, Koba & Italian Marble', label: 'Flooring & Koba', icon: 'bi-aspect-ratio-fill' },
  { id: 'Sills & Skirting', label: 'Sills & Skirting', icon: 'bi-border-bottom' },
  { id: 'Door Frames & Fittings', label: 'Door Frames', icon: 'bi-door-open-fill' },
  { id: 'Edges & Chamfers', label: 'Edges & Chamfers', icon: 'bi-slash-lg' },
  { id: 'Kitchen Platforms & Counters', label: 'Kitchen & Counters', icon: 'bi-water' },
  { id: 'Staircase (Treads & Risers)', label: 'Staircase', icon: 'bi-stairs' },
  { id: 'Cutting, Openings & Holes', label: 'Cutting & Holes', icon: 'bi-bullseye' },
  { id: 'Civil, Plaster & Masonry', label: 'Civil & Masonry', icon: 'bi-bricks' },
  { id: 'Finishing & Joint Treatments', label: 'Finishing & Joints', icon: 'bi-magic' },
  { id: 'Custom', label: 'Custom / Other', icon: 'bi-stars' },
];

export default function RateMasterModal({
  show,
  onClose,
  currencySymbol = '₹',
  onApplyRates
}) {
  const [rates, setRates] = useState({});
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('ALL');
  const [newCategory, setNewCategory] = useState('');
  const [newRate, setNewRate] = useState('');
  const [newUnit, setNewUnit] = useState('SFT');
  const [newTrade, setNewTrade] = useState('Custom');
  const [newDescription, setNewDescription] = useState('');
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (show) {
      setRates(getRateMaster());
      setSaveStatus('');
    }
  }, [show]);

  if (!show) return null;

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        const imported = importRatesFromJSON(parsed);
        if (imported && Object.keys(imported).length > 0) {
          const merged = { ...rates, ...imported };
          setRates(merged);
          saveRateMaster(merged);
          setSaveStatus(`✅ Successfully imported ${Object.keys(imported).length} rates from ${file.name}!`);
          setTimeout(() => setSaveStatus(''), 4000);
        } else {
          alert('Could not find valid rates in the JSON file.');
        }
      } catch (err) {
        alert('Invalid JSON file format.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportJSON = () => {
    const exportData = {
      contractor: 'MTS Decor',
      version: 'Standard Master Rates',
      date: new Date().toISOString().split('T')[0],
      rates: Object.entries(rates).map(([cat, val]) => ({
        group: val.trade || 'Custom',
        category: cat,
        rate: val.rate,
        unit: val.unit,
        notes: val.description || ''
      }))
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildStructuredExportFileName({
      projectName: 'MTS_Decor',
      documentType: 'Rate_List',
      subType: 'Master_Schedule',
      extension: 'json'
    });
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportRateExcel = async () => {
    const XLSX = await import('xlsx');
    const rows = Object.entries(rates).map(([cat, val], idx) => ({
      'SR.': idx + 1,
      'WORK CATEGORY': cat,
      'TRADE': val.trade || 'Custom',
      'UNIT': val.unit || 'SFT',
      'RATE (INR)': val.rate || 0,
      'NOTES': val.description || ''
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Rate Master');
    const fileName = buildStructuredExportFileName({
      projectName: 'MTS_Decor',
      documentType: 'Rate_List',
      subType: 'Master_Schedule',
      extension: 'xlsx'
    });
    XLSX.writeFile(wb, fileName);
  };

  const handleExportRateCsv = () => {
    const rows = [
      ['SR.', 'WORK CATEGORY', 'TRADE', 'UNIT', 'RATE (INR)', 'NOTES'],
      ...Object.entries(rates).map(([cat, val], idx) => [
        idx + 1,
        cat,
        val.trade || 'Custom',
        val.unit || 'SFT',
        val.rate || 0,
        val.description || ''
      ])
    ];
    const fileName = buildStructuredExportFileName({
      projectName: 'MTS_Decor',
      documentType: 'Rate_List',
      subType: 'Master_Schedule',
      extension: 'csv'
    });
    downloadCsvRows(rows, fileName);
  };

  const handleRateChange = (category, val) => {
    let cleanVal = val;
    if (typeof val === 'string' && val.includes('.')) {
      const [intP, decP] = val.split('.');
      cleanVal = `${intP}.${decP.slice(0, 2)}`;
    }
    const num = cleanVal === '' ? '' : (isNaN(parseFloat(cleanVal)) ? 0 : Number(parseFloat(cleanVal).toFixed(2)));
    const updated = {
      ...rates,
      [category]: {
        ...(rates[category] || { unit: 'SFT', trade: 'Custom' }),
        rate: num
      }
    };
    setRates(updated);
    saveRateMaster(updated);
    setSaveStatus('Auto-saved to local rate library');
    setTimeout(() => setSaveStatus(''), 2500);
  };

  const handleAddCustomRate = (e) => {
    e.preventDefault();
    if (!newCategory.trim() || !newRate) return;
    const catName = newCategory.trim();
    const updated = {
      ...rates,
      [catName]: {
        rate: parseFloat(newRate) || 0,
        unit: newUnit,
        trade: newTrade || 'Custom',
        description: newDescription.trim() || 'Custom contractor rate specification'
      }
    };
    setRates(updated);
    saveRateMaster(updated);
    setNewCategory('');
    setNewRate('');
    setNewDescription('');
    setSaveStatus(`Added rate for "${catName}"`);
    setTimeout(() => setSaveStatus(''), 2500);
  };

  const handleDeleteRate = (catName) => {
    if (!confirm(`Delete rate item for "${catName}" from library?`)) return;
    const updated = { ...rates };
    delete updated[catName];
    setRates(updated);
    saveRateMaster(updated);
  };

  const handleResetDefaults = () => {
    if (!confirm('Reset all rates to standard contractor default rates? Any custom items will be replaced.')) return;
    setRates(DEFAULT_RATES);
    saveRateMaster(DEFAULT_RATES);
    setSaveStatus('Reset to standard defaults');
    setTimeout(() => setSaveStatus(''), 2500);
  };

  const handleApply = () => {
    if (onApplyRates) {
      onApplyRates(rates, overwriteExisting);
    }
    onClose();
  };

  const filteredCategories = Object.keys(rates).filter(cat => {
    const item = rates[cat] || {};
    const matchesSearch = cat.toLowerCase().includes(search.toLowerCase()) ||
      (item.unit && item.unit.toLowerCase().includes(search.toLowerCase())) ||
      (item.trade && item.trade.toLowerCase().includes(search.toLowerCase())) ||
      (item.description && item.description.toLowerCase().includes(search.toLowerCase()));

    if (!matchesSearch) return false;

    if (activeTab === 'ALL') return true;
    if (activeTab === 'Custom') {
      return item.trade === 'Custom' || item.trade === 'Custom / Other' || item.trade === 'Other';
    }
    return item.trade === activeTab;
  });

  return (
    <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
      <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable mx-auto px-2 px-md-3" style={{ maxWidth: '1100px' }}>
        <div className="modal-content shadow-lg border-0 rounded-3 overflow-hidden">
          {/* Header */}
          <div className="modal-header bg-dark text-white py-2.5 px-3 px-md-4">
            <div className="d-flex align-items-center gap-2">
              <i className="bi bi-cash-coin fs-5 fs-md-4 text-warning"></i>
              <div>
                <h5 className="modal-title fw-bold mb-0 fs-6 fs-md-5">Contractor Rate Master &amp; Items Library</h5>
                <small className="text-secondary d-none d-sm-block extra-small">Standardized civil &amp; interior labor/material rate schedule for instant billing &amp; RA bills</small>
              </div>
            </div>
            <button type="button" className="btn-close btn-close-white" onClick={onClose}></button>
          </div>

          {/* Trade Filter Tabs (Horizontal Smooth Scroll on Mobile) */}
          <div className="bg-light border-bottom px-2 px-md-4 py-2">
            <div
              className="d-flex flex-nowrap gap-1.5 overflow-x-auto text-nowrap pb-1"
              style={{
                scrollbarWidth: 'none',
                msOverflowStyle: 'none',
                WebkitOverflowScrolling: 'touch'
              }}
            >
              {TRADE_TABS.map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  className={`btn btn-sm ${activeTab === tab.id ? 'btn-primary fw-bold shadow-xs' : 'btn-outline-secondary bg-white'} py-1 px-2.5 extra-small rounded-pill flex-shrink-0 text-nowrap`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  <i className={`bi ${tab.icon} me-1`}></i>
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Body */}
          <div className="modal-body p-2 p-md-3">
            {saveStatus && (
              <div className="alert alert-success alert-dismissible py-2 px-3 small fade show mb-2.5" role="alert">
                <i className="bi bi-check-circle-fill me-1"></i> {saveStatus}
              </div>
            )}

            {/* Quick Search & Responsive Actions Bar */}
            <div className="d-flex flex-column flex-md-row align-items-stretch align-items-md-center justify-content-between gap-2 mb-3">
              <div className="input-group" style={{ maxWidth: '100%' }}>
                <span className="input-group-text bg-white border-end-0">
                  <i className="bi bi-search text-muted"></i>
                </span>
                <input
                  type="text"
                  className="form-control border-start-0 small"
                  placeholder="Search category, item or trade..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button
                    className="btn btn-outline-secondary border-start-0 bg-white"
                    type="button"
                    onClick={() => setSearch('')}
                  >
                    <i className="bi bi-x-lg"></i>
                  </button>
                )}
              </div>

              <div className="d-flex flex-wrap align-items-center justify-content-between justify-content-md-end gap-1.5">
                <span className="badge bg-secondary-subtle text-secondary fw-semibold extra-small">
                  {filteredCategories.length} items
                </span>

                {/* Hidden File Input for Importing JSON */}
                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".json"
                  style={{ display: 'none' }}
                  onChange={handleFileUpload}
                />

                <div className="d-inline-flex gap-1">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-success d-flex align-items-center gap-1 extra-small px-2 py-1"
                    onClick={() => fileInputRef.current?.click()}
                    title="Import rate list JSON file exported from form"
                  >
                    <i className="bi bi-file-earmark-arrow-down-fill"></i>
                    <span>Import</span>
                  </button>

                  <button
                    type="button"
                    className="btn btn-sm btn-outline-success d-flex align-items-center gap-1 extra-small px-2 py-1"
                    onClick={handleExportRateExcel}
                    title="Download Rate Master as structured Excel (.xlsx)"
                  >
                    <i className="bi bi-file-earmark-excel-fill"></i>
                    <span>Excel</span>
                  </button>

                  <button
                    type="button"
                    className="btn btn-sm btn-outline-info d-flex align-items-center gap-1 extra-small px-2 py-1"
                    onClick={handleExportRateCsv}
                    title="Download Rate Master as CSV (.csv)"
                  >
                    <i className="bi bi-filetype-csv"></i>
                    <span>CSV</span>
                  </button>

                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary d-flex align-items-center gap-1 extra-small px-2 py-1"
                    onClick={handleExportJSON}
                    title="Export rate list as JSON backup"
                  >
                    <i className="bi bi-download"></i>
                    <span>JSON</span>
                  </button>

                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger d-flex align-items-center gap-1 extra-small px-2 py-1"
                    onClick={handleResetDefaults}
                    title="Restore default standard contractor rates"
                  >
                    <i className="bi bi-arrow-counterclockwise"></i>
                    <span>Reset</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Rates Items Container (100% Mobile Responsive Flex List) */}
            <div className="border rounded-3 overflow-hidden mb-3 bg-white shadow-xs">
              {/* Header Bar */}
              <div className="d-flex align-items-center justify-content-between px-3 py-2 bg-dark text-white extra-small text-uppercase fw-bold letter-spacing-1">
                <span>Work Category &amp; Specifications</span>
                <span className="text-end" style={{ width: '175px' }}>Rate ({currencySymbol})</span>
              </div>

              {/* Scrollable Items List */}
              <div style={{ maxHeight: '380px', overflowY: 'auto' }}>
                {filteredCategories.length === 0 ? (
                  <div className="text-center py-5 text-muted small">
                    <i className="bi bi-search fs-3 text-secondary d-block mb-2"></i>
                    No items found matching &quot;{search}&quot;
                  </div>
                ) : (
                  filteredCategories.map(cat => {
                    const item = rates[cat] || {};
                    const unit = item.unit || 'SFT';
                    return (
                      <div
                        key={cat}
                        className="d-flex align-items-center justify-content-between p-2.5 px-3 border-bottom bg-white gap-2"
                        style={{ minHeight: '52px' }}
                      >
                        {/* Category Name & Badges */}
                        <div className="flex-grow-1 min-w-0 pe-1">
                          <div className="d-flex align-items-center gap-1.5 flex-wrap">
                            <span className="fw-bold text-dark small">{cat}</span>
                            <span className="badge bg-light text-secondary border px-1.5 py-0.5 rounded extra-small fw-bold">
                              {unit}
                            </span>
                            {item.trade && (
                              <span className="badge bg-primary-subtle text-primary border-0 d-none d-lg-inline-block px-1.5 py-0.5 rounded extra-small">
                                {item.trade}
                              </span>
                            )}
                          </div>
                          {item.description && (
                            <small className="text-muted extra-small d-block text-truncate mt-0.5" style={{ maxWidth: '320px' }}>
                              {item.description}
                            </small>
                          )}
                        </div>

                        {/* Rate Input & Actions */}
                        <div className="d-flex align-items-center gap-1.5 flex-shrink-0">
                          {/* Dedicated Rate Input Pill: Immune to squishing */}
                          <div
                            className="d-flex align-items-center border rounded-2 bg-light px-2 py-1 shadow-xs"
                            style={{ width: '135px' }}
                          >
                            <span className="fw-bold text-secondary extra-small me-1 select-none">{currencySymbol}</span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              className="form-control form-control-sm p-0 border-0 bg-transparent text-end fw-bold font-monospace shadow-none flex-grow-1"
                              placeholder="0.00"
                              value={item.rate === 0 || item.rate ? item.rate : ''}
                              onChange={(e) => handleRateChange(cat, e.target.value)}
                              style={{ fontSize: '13.5px', minWidth: '45px' }}
                            />
                            <span className="extra-small text-muted ms-1 text-nowrap fw-semibold select-none">
                              /{unit}
                            </span>
                          </div>

                          {/* Delete Button */}
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm p-0 rounded-2 d-flex align-items-center justify-content-center flex-shrink-0"
                            style={{ width: '30px', height: '30px' }}
                            onClick={() => handleDeleteRate(cat)}
                            title="Remove item"
                          >
                            <i className="bi bi-trash" style={{ fontSize: '12px' }}></i>
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Add Custom Rate Form */}
            <div className="card bg-light border p-2.5 p-md-3 mb-3 rounded-3 shadow-xs">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h6 className="fw-bold mb-0 extra-small text-uppercase text-dark d-flex align-items-center gap-1">
                  <i className="bi bi-plus-circle-fill text-primary"></i> Add Custom Work Item
                </h6>
                <span className="badge bg-warning text-dark extra-small">All Projects</span>
              </div>
              <form onSubmit={handleAddCustomRate}>
                <div className="row g-2 align-items-center mb-1">
                  <div className="col-12 col-md-5">
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Category Name (e.g. Marble Polishing)"
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-6 col-md-2">
                    <select
                      className="form-select form-select-sm"
                      value={newTrade}
                      onChange={(e) => setNewTrade(e.target.value)}
                    >
                      <option value="Wall Tiles & Slabs">Wall Tiles</option>
                      <option value="Flooring, Koba & Italian Marble">Flooring</option>
                      <option value="Sills & Skirting">Sills & Skirting</option>
                      <option value="Door Frames & Fittings">Door Frames</option>
                      <option value="Edges & Chamfers">Edges</option>
                      <option value="Kitchen Platforms & Counters">Kitchen</option>
                      <option value="Staircase (Treads & Risers)">Staircase</option>
                      <option value="Civil, Plaster & Masonry">Civil</option>
                      <option value="Custom">Custom</option>
                    </select>
                  </div>
                  <div className="col-6 col-md-2">
                    <select
                      className="form-select form-select-sm"
                      value={newUnit}
                      onChange={(e) => setNewUnit(e.target.value)}
                    >
                      <option value="SFT">SFT</option>
                      <option value="RFT">RFT</option>
                      <option value="NOS">NOS</option>
                      <option value="L.S.">L.S.</option>
                      <option value="SQM">SQM</option>
                      <option value="RMT">RMT</option>
                    </select>
                  </div>
                  <div className="col-7 col-md-2">
                    <div className="input-group input-group-sm">
                      <span className="input-group-text bg-white fw-bold">{currencySymbol}</span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className="form-control form-control-sm"
                        placeholder="Rate"
                        value={newRate}
                        onChange={(e) => setNewRate(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="col-5 col-md-1">
                    <button type="submit" className="btn btn-sm btn-primary w-100 fw-semibold d-flex align-items-center justify-content-center gap-1">
                      <i className="bi bi-plus-lg"></i>
                      <span>Add</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>

            {/* Apply To Project Options */}
            <div className="border-top pt-2.5">
              <div className="form-check">
                <input
                  className="form-check-input cursor-pointer"
                  type="checkbox"
                  id="overwriteRatesCheck"
                  checked={overwriteExisting}
                  onChange={(e) => setOverwriteExisting(e.target.checked)}
                />
                <label className="form-check-label extra-small fw-semibold text-secondary cursor-pointer" htmlFor="overwriteRatesCheck">
                  Overwrite existing rates on sheet (if unchecked, only empty rates will be filled)
                </label>
              </div>
            </div>
          </div>

          {/* Footer (Responsive Mobile-Friendly Buttons) */}
          <div className="modal-footer bg-light py-2 px-3 px-md-4 d-flex flex-column flex-sm-row justify-content-between gap-2">
            <button type="button" className="btn btn-outline-secondary btn-sm order-2 order-sm-1 w-100 w-sm-auto" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-success btn-sm fw-bold d-flex align-items-center justify-content-center gap-1 shadow-sm px-4 py-2 order-1 order-sm-2 w-100 w-sm-auto"
              onClick={handleApply}
            >
              <i className="bi bi-lightning-charge-fill"></i>
              <span>Apply Rates to Current Sheet</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
