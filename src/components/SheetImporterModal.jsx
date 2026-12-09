import React, { useState } from 'react';
import { api } from '../utils/api';
import { createEmptyArea, createEmptyItem } from '../data/sampleData';
import { calculateLineItemTotal, formatNumber } from '../utils/calculations';

function mapExtractedAreasToProjectAreas(rawAreas = []) {
  return rawAreas.map((ra, idx) => {
    const area = createEmptyArea();
    area.id = `area-imp-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
    area.room = ra.room || `Area ${idx + 1}`;
    area.floor = ra.floor || '';
    area.flat = ra.flat || '';
    area.parentCategory = ra.parentCategory || 'Floor Tiles';
    area.items = (Array.isArray(ra.items) ? ra.items : []).map((it, iIdx) => {
      const unit = ['SFT', 'RFT', 'NOS', 'SQM', 'RMT'].includes(String(it.unit || '').toUpperCase())
        ? String(it.unit).toUpperCase()
        : 'SFT';
      const item = createEmptyItem(unit);
      item.id = `item-imp-${Date.now()}-${idx}-${iIdx}-${Math.random().toString(36).slice(2, 6)}`;
      item.isLess = Boolean(it.isLess);
      item.remark = String(it.remark || (item.isLess ? 'Opening Deduction' : 'Measured Work'));
      item.quantity = String(it.quantity ?? '1');
      item.length = String(it.length ?? '');
      item.height = unit === 'RFT' || unit === 'NOS' ? '' : String(it.height ?? '');
      item.rate = String(it.rate ?? '');
      return item;
    });
    if (area.items.length === 0) {
      area.items = [createEmptyItem('SFT')];
    }
    return area;
  });
}

export default function SheetImporterModal({ show, onClose, onImportAreas }) {
  const [activeTab, setActiveTab] = useState('excel'); // 'excel' | 'drawing'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [previewAreas, setPreviewAreas] = useState([]);
  const [sourceLabel, setSourceLabel] = useState('');

  if (!show) return null;

  const handleExcelUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setLoading(true);
    try {
      const XLSX = await import('xlsx');
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const parsedAreas = [];

      wb.SheetNames.forEach((sheetName) => {
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '' });
        if (!rows || rows.length === 0) return;

        // Find header row index if present
        let headerIdx = rows.findIndex((r) =>
          Array.isArray(r) &&
          r.some((c) => /desc|remark|particular/i.test(String(c))) &&
          r.some((c) => /len|qty|height|total|unit/i.test(String(c)))
        );
        const startRow = headerIdx >= 0 ? headerIdx + 1 : 0;
        const hdr = headerIdx >= 0 ? rows[headerIdx].map((c) => String(c).trim().toLowerCase()) : [];

        const findCol = (regex, fallback) => {
          const idx = hdr.findIndex((h) => regex.test(h));
          return idx >= 0 ? idx : fallback;
        };

        const colDesc = findCol(/desc|room|particular/, 1);
        const colRemark = findCol(/remark|note|sub/, 2);
        const colUnit = findCol(/unit/, 3);
        const colQty = findCol(/qty|nos|repeat/, 4);
        const colLen = findCol(/len|width/, 5);
        const colHt = findCol(/height|ht|breadth/, 6);
        const colRate = findCol(/rate/, 8);

        let currentArea = {
          room: sheetName,
          floor: '',
          flat: '',
          parentCategory: sheetName,
          items: [],
        };

        for (let i = startRow; i < rows.length; i++) {
          const row = rows[i];
          if (!Array.isArray(row) || row.every((c) => c === '' || c === null || c === undefined)) continue;
          const descStr = String(row[colDesc] ?? '').trim();
          const remarkStr = String(row[colRemark] ?? '').trim();
          const rowText = `${descStr} ${remarkStr}`.trim();

          // Skip summary footer rows
          if (/^(total|grand total|total less|total after less|net total)$/i.test(descStr)) continue;

          const qtyVal = parseFloat(row[colQty]);
          const lenVal = parseFloat(row[colLen]);
          const htVal = parseFloat(row[colHt]);
          const rateVal = parseFloat(row[colRate]);

          // Detect area banner row if no numeric dimensions exist
          if (isNaN(lenVal) && isNaN(qtyVal) && rowText.length > 2) {
            if (currentArea.items.length > 0) {
              parsedAreas.push(currentArea);
            }
            currentArea = {
              room: rowText.slice(0, 60),
              floor: '',
              flat: '',
              parentCategory: sheetName,
              items: [],
            };
            continue;
          }

          if (!isNaN(lenVal) || !isNaN(qtyVal)) {
            const rawUnit = String(row[colUnit] || 'SFT').trim().toUpperCase();
            const unit = ['SFT', 'RFT', 'NOS', 'SQM', 'RMT'].includes(rawUnit) ? rawUnit : 'SFT';
            const isLess = /\b(less|deduct|minus|opening)\b/i.test(rowText);
            currentArea.items.push({
              isLess,
              remark: remarkStr || descStr || (isLess ? 'Opening Deduction' : 'Measured Work'),
              unit,
              quantity: !isNaN(qtyVal) ? String(qtyVal) : '1',
              length: !isNaN(lenVal) ? String(lenVal) : '',
              height: !isNaN(htVal) ? String(htVal) : '',
              rate: !isNaN(rateVal) ? String(rateVal) : '',
            });
          }
        }

        if (currentArea.items.length > 0) {
          parsedAreas.push(currentArea);
        }
      });

      const mapped = mapExtractedAreasToProjectAreas(parsedAreas);
      if (mapped.length === 0) {
        setError('No measurement rows with dimensions were detected in this Excel file.');
      } else {
        setPreviewAreas(mapped);
        setSourceLabel(`Excel Import (${file.name})`);
      }
    } catch (err) {
      setError(err.message || 'Failed to read Excel file.');
    } finally {
      setLoading(false);
    }
  };

  const handleDrawingUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setLoading(true);
    try {
      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Failed to read drawing file.'));
        reader.readAsDataURL(file);
      });

      const res = await api.post('/ai/extract-drawing', {
        fileBase64: base64,
        mimeType: file.type || 'application/pdf',
        fileName: file.name,
      });

      const mapped = mapExtractedAreasToProjectAreas(res?.areas || []);
      if (mapped.length === 0) {
        setError('Gemini analyzed the drawing but could not find structured room dimensions.');
      } else {
        setPreviewAreas(mapped);
        setSourceLabel(`Gemini Vision (${file.name})`);
      }
    } catch (err) {
      setError(err.message || 'Drawing analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmImport = () => {
    if (previewAreas.length === 0) return;
    onImportAreas(previewAreas, sourceLabel);
    setPreviewAreas([]);
    onClose();
  };

  return (
    <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(15, 23, 42, 0.72)', zIndex: 1080 }}>
      <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div className="modal-content shadow-lg border-0 rounded-3 overflow-hidden">
          <div className="modal-header bg-dark text-white py-2.5 px-4">
            <div>
              <h6 className="modal-title fw-bold mb-0">
                <i className="bi bi-file-earmark-arrow-up-fill text-warning me-2"></i>
                Smart Measurement Importer (Excel &amp; AI Blueprint)
              </h6>
              <small className="text-secondary">
                Import legacy Excel sheets or extract dimensions from CAD PDFs / Floor Plans via Google Gemini
              </small>
            </div>
            <button type="button" className="btn-close btn-close-white" onClick={onClose} />
          </div>

          <div className="modal-body p-4">
            <div className="btn-group w-100 mb-3">
              <button
                type="button"
                className={`btn btn-sm fw-bold ${activeTab === 'excel' ? 'btn-primary' : 'btn-outline-secondary'}`}
                onClick={() => { setActiveTab('excel'); setError(''); }}
              >
                <i className="bi bi-file-earmark-excel-fill me-1.5" />
                Excel Sheet Import (.xlsx / .csv)
              </button>
              <button
                type="button"
                className={`btn btn-sm fw-bold ${activeTab === 'drawing' ? 'btn-primary' : 'btn-outline-secondary'}`}
                onClick={() => { setActiveTab('drawing'); setError(''); }}
              >
                <i className="bi bi-stars me-1.5 text-warning" />
                AI Blueprint / PDF Extractor (Gemini)
              </button>
            </div>

            {error && (
              <div className="alert alert-danger py-2 px-3 small mb-3">
                <i className="bi bi-exclamation-triangle-fill me-2" />
                {error}
              </div>
            )}

            {activeTab === 'excel' ? (
              <div className="p-4 border border-2 border-dashed rounded-3 text-center bg-light">
                <i className="bi bi-file-earmark-spreadsheet fs-1 text-success d-block mb-2" />
                <h6 className="fw-bold mb-1">Upload Contractor Excel Measurement Sheet</h6>
                <p className="text-muted extra-small mb-3">
                  Automatically reads columns (Description, Remark, Unit, Qty, Length, Height, Rate) and marks LESS deductions.
                </p>
                <label className="btn btn-success btn-sm fw-bold px-4" style={{ cursor: 'pointer' }}>
                  {loading ? 'Parsing Workbook...' : 'Select .XLSX / .XLS / .CSV File'}
                  <input type="file" accept=".xlsx,.xls,.csv" className="d-none" onChange={handleExcelUpload} disabled={loading} />
                </label>
              </div>
            ) : (
              <div className="p-4 border border-2 border-dashed rounded-3 text-center bg-light">
                <i className="bi bi-cpu-fill fs-1 text-primary d-block mb-2" />
                <h6 className="fw-bold mb-1">Upload Floor Plan Image or PDF Blueprint</h6>
                <p className="text-muted extra-small mb-3">
                  Uses Google Gemini Vision to detect rooms, wall dimensions, and door/window cutouts directly into editable areas.
                </p>
                <label className="btn btn-primary btn-sm fw-bold px-4" style={{ cursor: 'pointer' }}>
                  {loading ? 'Analyzing Blueprint with Gemini AI...' : 'Select Blueprint (PDF / PNG / JPG)'}
                  <input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" className="d-none" onChange={handleDrawingUpload} disabled={loading} />
                </label>
              </div>
            )}

            {previewAreas.length > 0 && (
              <div className="mt-4">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="fw-bold small text-uppercase text-success">
                    <i className="bi bi-check-circle-fill me-1" />
                    Preview: {previewAreas.length} Area(s) Extracted from {sourceLabel}
                  </span>
                </div>
                <div className="border rounded overflow-auto" style={{ maxHeight: '240px' }}>
                  {previewAreas.map((area, idx) => (
                    <div key={area.id || idx} className="p-2 border-bottom bg-white">
                      <div className="fw-bold extra-small text-uppercase text-primary">
                        #{idx + 1} {area.room} ({area.parentCategory}) — {area.items.length} row(s)
                      </div>
                      <ul className="mb-0 ps-3 extra-small text-muted">
                        {area.items.slice(0, 5).map((it, i) => (
                          <li key={i}>
                            <strong className={it.isLess ? 'text-danger' : 'text-success'}>
                              {it.isLess ? '−LESS' : '+ADD'}
                            </strong>{' '}
                            {it.remark}: {it.quantity} × {it.length || 0}
                            {it.height ? ` × ${it.height}` : ''} ={' '}
                            <strong>{formatNumber(calculateLineItemTotal(it))} {it.unit}</strong>
                          </li>
                        ))}
                        {area.items.length > 5 && <li>...and {area.items.length - 5} more rows</li>}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="modal-footer bg-light py-2">
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary fw-bold px-3"
              disabled={previewAreas.length === 0}
              onClick={handleConfirmImport}
            >
              <i className="bi bi-plus-circle-fill me-1" />
              Append {previewAreas.length} Area(s) to Sheet
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
