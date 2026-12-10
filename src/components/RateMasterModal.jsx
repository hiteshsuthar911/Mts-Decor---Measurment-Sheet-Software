import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  IndianRupee,
  X,
  Search,
  Upload,
  FileSpreadsheet,
  FileText,
  Download,
  RotateCcw,
  Plus,
  Trash2,
  Zap,
  CheckCircle2,
  AlertCircle,
  Layers
} from 'lucide-react';
import { getRateMaster, saveRateMaster, DEFAULT_RATES, importRatesFromJSON } from '../utils/rateMaster';
import { buildStructuredExportFileName, downloadCsvRows } from '../utils/exportFileName';

const TRADE_TABS = [
  { id: 'ALL', label: 'All Items' },
  { id: 'Wall Tiles & Slabs', label: 'Wall Tiles' },
  { id: 'Flooring, Koba & Italian Marble', label: 'Flooring & Koba' },
  { id: 'Sills & Skirting', label: 'Sills & Skirting' },
  { id: 'Door Frames & Fittings', label: 'Door Frames' },
  { id: 'Edges & Chamfers', label: 'Edges & Chamfers' },
  { id: 'Kitchen Platforms & Counters', label: 'Kitchen & Counters' },
  { id: 'Staircase (Treads & Risers)', label: 'Staircase' },
  { id: 'Cutting, Openings & Holes', label: 'Cutting & Holes' },
  { id: 'Civil, Plaster & Masonry', label: 'Civil & Masonry' },
  { id: 'Finishing & Joint Treatments', label: 'Finishing & Joints' },
  { id: 'Custom', label: 'Custom / Other' },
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
  const [saveStatus, setSaveStatus] = useState(null); // { type: 'success' | 'error', text: string }
  const [showAddForm, setShowAddForm] = useState(true);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (show) {
      setRates(getRateMaster());
      setSaveStatus(null);
    }
  }, [show]);

  useEffect(() => {
    if (!show) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [show, onClose]);

  const showNotice = (text, type = 'success', ms = 3000) => {
    setSaveStatus({ text, type });
    setTimeout(() => setSaveStatus(null), ms);
  };

  const tradeCounts = useMemo(() => {
    const counts = { ALL: Object.keys(rates).length };
    TRADE_TABS.forEach(t => {
      if (t.id !== 'ALL') counts[t.id] = 0;
    });
    Object.values(rates).forEach(item => {
      const tr = item?.trade;
      if (tr === 'Custom' || tr === 'Custom / Other' || tr === 'Other') {
        counts.Custom = (counts.Custom || 0) + 1;
      } else if (tr && counts[tr] !== undefined) {
        counts[tr] += 1;
      }
    });
    return counts;
  }, [rates]);

  const filteredCategories = useMemo(() => {
    const s = search.trim().toLowerCase();
    return Object.keys(rates).filter(cat => {
      const item = rates[cat] || {};
      const matchesSearch =
        !s ||
        cat.toLowerCase().includes(s) ||
        (item.unit && item.unit.toLowerCase().includes(s)) ||
        (item.trade && item.trade.toLowerCase().includes(s)) ||
        (item.description && item.description.toLowerCase().includes(s));

      if (!matchesSearch) return false;

      if (activeTab === 'ALL') return true;
      if (activeTab === 'Custom') {
        return item.trade === 'Custom' || item.trade === 'Custom / Other' || item.trade === 'Other';
      }
      return item.trade === activeTab;
    });
  }, [rates, search, activeTab]);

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
          showNotice(`Imported ${Object.keys(imported).length} rates from ${file.name}`, 'success', 4000);
        } else {
          showNotice('Could not find valid rates in the selected JSON file.', 'error', 4000);
        }
      } catch {
        showNotice('Invalid JSON file format.', 'error', 4000);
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
    showNotice('Auto-saved to rate library', 'success', 2200);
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
    showNotice(`Added rate item "${catName}"`, 'success', 2600);
  };

  const handleDeleteRate = (catName) => {
    if (!confirm(`Delete rate item for "${catName}" from library?`)) return;
    const updated = { ...rates };
    delete updated[catName];
    setRates(updated);
    saveRateMaster(updated);
    showNotice(`Removed "${catName}"`, 'success', 2200);
  };

  const handleResetDefaults = () => {
    if (!confirm('Reset all rates to standard contractor default rates? Any custom items will be replaced.')) return;
    setRates(DEFAULT_RATES);
    saveRateMaster(DEFAULT_RATES);
    showNotice('Restored default contractor rates', 'success', 2600);
  };

  const handleApply = () => {
    if (onApplyRates) {
      onApplyRates(rates, overwriteExisting);
    }
    onClose();
  };

  return (
    <div className="mts-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Contractor Rate Master Library">
      <div
        className="mts-modal-surface"
        style={{
          maxWidth: '1120px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mts-modal-header d-flex align-items-center justify-content-between gap-3 flex-wrap">
          <div className="d-flex align-items-center gap-3 min-w-0">
            <div
              className="mts-modal-icon-badge"
              style={{
                background: 'rgba(16, 185, 129, 0.14)',
                color: '#059669',
                border: '1px solid rgba(16, 185, 129, 0.28)'
              }}
            >
              <IndianRupee size={20} />
            </div>
            <div className="min-w-0">
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <h5 className="fw-bold mb-0" style={{ fontSize: '16px', letterSpacing: '-0.01em' }}>
                  Contractor Rate Master &amp; Items Library
                </h5>
                <span
                  className="badge rounded-pill fw-semibold"
                  style={{
                    fontSize: '10.5px',
                    background: 'var(--mts-surface-muted)',
                    color: 'var(--mts-text-muted)',
                    border: '1px solid var(--mts-border)'
                  }}
                >
                  {Object.keys(rates).length} Scheduled Items
                </span>
              </div>
              <p className="mb-0 extra-small d-none d-sm-block" style={{ color: 'var(--mts-text-muted)' }}>
                Standardized civil &amp; interior rate schedule for instant billing and RA bill calculation
              </p>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2">
            {saveStatus && (
              <span
                className={`badge rounded-pill px-2.5 py-1.5 d-none d-md-inline-flex align-items-center gap-1 fw-semibold ${
                  saveStatus.type === 'error' ? 'bg-danger-subtle text-danger' : 'bg-success-subtle text-success'
                }`}
                style={{ fontSize: '11px' }}
              >
                {saveStatus.type === 'error' ? <AlertCircle size={12} /> : <CheckCircle2 size={12} />}
                <span>{saveStatus.text}</span>
              </span>
            )}
            <button type="button" className="mts-modal-close" onClick={onClose} aria-label="Close">
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Trade Filter Ribbon */}
        <div
          className="px-3 px-md-4 py-2.5"
          style={{
            background: 'var(--mts-surface)',
            borderBottom: '1px solid var(--mts-border)'
          }}
        >
          <div
            className="d-flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none', WebkitOverflowScrolling: 'touch' }}
          >
            {TRADE_TABS.map(tab => {
              const count = tradeCounts[tab.id] || 0;
              return (
                <button
                  key={tab.id}
                  type="button"
                  className={`mts-pill-filter ${activeTab === tab.id ? 'is-active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  <span>{tab.label}</span>
                  <span style={{ opacity: 0.7, fontSize: '10.5px' }}>({count})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="mts-modal-body flex-grow-1 overflow-y-auto">
          {saveStatus && (
            <div
              className={`alert ${saveStatus.type === 'error' ? 'alert-danger' : 'alert-success'} py-2 px-3 small mb-3 d-flex d-md-none align-items-center gap-2`}
            >
              {saveStatus.type === 'error' ? <AlertCircle size={14} /> : <CheckCircle2 size={14} />}
              <span>{saveStatus.text}</span>
            </div>
          )}

          {/* Search + Import/Export Bar */}
          <div className="d-flex flex-column flex-lg-row align-items-stretch align-items-lg-center justify-content-between gap-2.5 mb-3">
            <div className="position-relative flex-grow-1" style={{ maxWidth: '460px' }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--mts-text-muted)'
                }}
              />
              <input
                type="text"
                className="form-control form-control-sm mts-modal-input ps-5 pe-5"
                style={{ borderRadius: '10px', height: '36px' }}
                placeholder="Search category, unit, trade, or specification..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  className="btn btn-link p-0 position-absolute"
                  style={{ right: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--mts-text-muted)' }}
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="d-flex flex-wrap align-items-center justify-content-between justify-content-lg-end gap-1.5">
              <input
                type="file"
                ref={fileInputRef}
                accept=".json"
                style={{ display: 'none' }}
                onChange={handleFileUpload}
              />

              <button
                type="button"
                className="btn btn-sm btn-outline-success d-inline-flex align-items-center gap-1 extra-small px-2.5 py-1.5 fw-semibold"
                style={{ borderRadius: '8px' }}
                onClick={() => fileInputRef.current?.click()}
                title="Import rate list JSON file"
              >
                <Upload size={13} />
                <span>Import</span>
              </button>

              <button
                type="button"
                className="btn btn-sm btn-outline-success d-inline-flex align-items-center gap-1 extra-small px-2.5 py-1.5 fw-semibold"
                style={{ borderRadius: '8px' }}
                onClick={handleExportRateExcel}
                title="Download Excel (.xlsx)"
              >
                <FileSpreadsheet size={13} />
                <span>Excel</span>
              </button>

              <button
                type="button"
                className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1 extra-small px-2.5 py-1.5 fw-semibold"
                style={{ borderRadius: '8px' }}
                onClick={handleExportRateCsv}
                title="Download CSV (.csv)"
              >
                <FileText size={13} />
                <span>CSV</span>
              </button>

              <button
                type="button"
                className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1 extra-small px-2.5 py-1.5 fw-semibold"
                style={{ borderRadius: '8px' }}
                onClick={handleExportJSON}
                title="Export JSON backup"
              >
                <Download size={13} />
                <span>JSON</span>
              </button>

              <button
                type="button"
                className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1 extra-small px-2.5 py-1.5 fw-semibold"
                style={{ borderRadius: '8px' }}
                onClick={handleResetDefaults}
                title="Restore standard default rates"
              >
                <RotateCcw size={13} />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Rates Items Schedule Card */}
          <div className="mts-panel-card mb-3">
            <div
              className="d-flex align-items-center justify-content-between px-3 py-2.5 extra-small text-uppercase fw-bold"
              style={{
                background: 'var(--mts-surface-muted)',
                borderBottom: '1px solid var(--mts-border)',
                color: 'var(--mts-text-muted)',
                letterSpacing: '0.05em'
              }}
            >
              <span>Work Category &amp; Specifications ({filteredCategories.length})</span>
              <span className="text-end" style={{ width: '175px' }}>Schedule Rate ({currencySymbol})</span>
            </div>

            <div style={{ maxHeight: '360px', overflowY: 'auto' }}>
              {filteredCategories.length === 0 ? (
                <div className="text-center py-5 small" style={{ color: 'var(--mts-text-muted)' }}>
                  <Search size={26} className="mb-2 opacity-50" />
                  <div>No work items matched &ldquo;{search}&rdquo;</div>
                </div>
              ) : (
                filteredCategories.map(cat => {
                  const item = rates[cat] || {};
                  const unit = item.unit || 'SFT';
                  return (
                    <div key={cat} className="mts-rate-row">
                      <div className="flex-grow-1 min-w-0">
                        <div className="d-flex align-items-center gap-1.5 flex-wrap">
                          <span className="fw-bold small" style={{ color: 'var(--mts-text)' }}>{cat}</span>
                          <span
                            className="badge rounded-pill extra-small fw-bold"
                            style={{
                              background: 'var(--mts-surface-muted)',
                              color: 'var(--mts-text-muted)',
                              border: '1px solid var(--mts-border)'
                            }}
                          >
                            {unit}
                          </span>
                          {item.trade && (
                            <span
                              className="badge rounded-pill d-none d-lg-inline-block extra-small fw-medium"
                              style={{
                                background: 'rgba(59, 130, 246, 0.1)',
                                color: '#2563eb'
                              }}
                            >
                              {item.trade}
                            </span>
                          )}
                        </div>
                        {item.description && (
                          <div className="extra-small text-truncate mt-0.5" style={{ maxWidth: '480px', color: 'var(--mts-text-muted)' }}>
                            {item.description}
                          </div>
                        )}
                      </div>

                      <div className="d-flex align-items-center gap-2 flex-shrink-0">
                        <div className="mts-rate-pill">
                          <span className="fw-bold extra-small me-1" style={{ color: 'var(--mts-text-muted)', userSelect: 'none' }}>
                            {currencySymbol}
                          </span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0.00"
                            value={item.rate === 0 || item.rate ? item.rate : ''}
                            onChange={(e) => handleRateChange(cat, e.target.value)}
                          />
                          <span className="extra-small ms-1 text-nowrap fw-semibold" style={{ color: 'var(--mts-text-muted)', userSelect: 'none' }}>
                            /{unit}
                          </span>
                        </div>

                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger p-0 d-flex align-items-center justify-content-center"
                          style={{ width: '32px', height: '32px', borderRadius: '8px' }}
                          onClick={() => handleDeleteRate(cat)}
                          title="Delete item"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Add Custom Rate Form */}
          <div className="mts-panel-card p-3">
            <div
              className="d-flex justify-content-between align-items-center"
              style={{ cursor: 'pointer' }}
              onClick={() => setShowAddForm(v => !v)}
            >
              <div className="d-flex align-items-center gap-2">
                <Layers size={15} className="text-primary" />
                <span className="fw-bold extra-small text-uppercase">Add Custom Work Item to Master Library</span>
                <span className="badge rounded-pill bg-warning-subtle text-warning-emphasis extra-small">Global Library</span>
              </div>
              <span className="extra-small fw-semibold text-primary">
                {showAddForm ? 'Hide' : 'Expand'}
              </span>
            </div>

            {showAddForm && (
              <form onSubmit={handleAddCustomRate} className="mt-2.5 pt-2.5" style={{ borderTop: '1px solid var(--mts-border)' }}>
                <div className="row g-2 align-items-center">
                  <div className="col-12 col-md-4">
                    <input
                      type="text"
                      className="form-control form-control-sm mts-modal-input"
                      placeholder="Category Name (e.g. Marble Polishing)"
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-6 col-md-3">
                    <select
                      className="form-select form-select-sm mts-modal-input"
                      value={newTrade}
                      onChange={(e) => setNewTrade(e.target.value)}
                    >
                      <option value="Wall Tiles & Slabs">Wall Tiles</option>
                      <option value="Flooring, Koba & Italian Marble">Flooring &amp; Koba</option>
                      <option value="Sills & Skirting">Sills &amp; Skirting</option>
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
                      className="form-select form-select-sm mts-modal-input"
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
                      <span
                        className="input-group-text fw-bold"
                        style={{
                          background: 'var(--mts-surface-muted)',
                          color: 'var(--mts-text-muted)',
                          borderColor: 'var(--mts-border)'
                        }}
                      >
                        {currencySymbol}
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className="form-control form-control-sm mts-modal-input"
                        placeholder="Rate"
                        value={newRate}
                        onChange={(e) => setNewRate(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="col-5 col-md-1">
                    <button
                      type="submit"
                      className="btn btn-sm btn-primary w-100 fw-bold d-inline-flex align-items-center justify-content-center gap-1"
                      style={{ borderRadius: '8px' }}
                    >
                      <Plus size={14} />
                      <span>Add</span>
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="mts-modal-footer d-flex flex-column flex-md-row align-items-stretch align-items-md-center justify-content-between gap-2.5">
          <label
            htmlFor="overwriteRatesCheck"
            className="form-check mb-0 d-flex align-items-center gap-2 cursor-pointer"
          >
            <input
              className="form-check-input cursor-pointer m-0"
              type="checkbox"
              id="overwriteRatesCheck"
              checked={overwriteExisting}
              onChange={(e) => setOverwriteExisting(e.target.checked)}
            />
            <span className="extra-small fw-semibold" style={{ color: 'var(--mts-text-muted)' }}>
              Overwrite existing rates on sheet (otherwise only blank rates are filled)
            </span>
          </label>

          <div className="d-flex align-items-center gap-2 justify-content-end">
            <button
              type="button"
              className="btn btn-sm fw-semibold px-3"
              style={{
                background: 'var(--mts-surface-muted)',
                color: 'var(--mts-text)',
                border: '1px solid var(--mts-border)',
                borderRadius: '9px'
              }}
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-success btn-sm fw-bold px-4 py-2 d-inline-flex align-items-center justify-content-center gap-1.5 shadow-sm"
              style={{ borderRadius: '9px' }}
              onClick={handleApply}
            >
              <Zap size={14} />
              <span>Apply Rates to Current Sheet</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
