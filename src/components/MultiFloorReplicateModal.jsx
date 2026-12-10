import React, { useState, useMemo, useEffect } from 'react';
import { calculateLineItemTotal, formatNumber } from '../utils/calculations';
import { UNIT_OPTIONS } from '../data/categories';

function getOrdinalSuffix(num) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = num % 100;
  return s[(v - 20) % 10] || s[v] || s[0];
}

export function formatFloorName(num, style = 'ordinal') {
  if (num === 0) return 'Ground Floor';
  if (num < 0) return `Basement ${Math.abs(num)}`;
  if (style === 'floor_prefix') return `Floor ${num}`;
  return `${num}${getOrdinalSuffix(num)} Floor`;
}

export function parseFloorNumber(remark) {
  if (!remark || typeof remark !== 'string') return null;
  const trimmed = remark.trim();
  if (/^ground\s*floor/i.test(trimmed)) return 0;
  const matchOrdinal = trimmed.match(/^(\d+)(?:st|nd|rd|th)?\s*floor/i);
  if (matchOrdinal) return parseInt(matchOrdinal[1], 10);
  const matchPrefix = trimmed.match(/^floor\s*(\d+)/i);
  if (matchPrefix) return parseInt(matchPrefix[1], 10);
  return null;
}

const ROOM_PRESETS = [
  { id: 'blank', label: 'Blank Rows', sub: '1 Header + empty rows', icon: 'bi-layout-three-columns', items: [] },
  { id: 'toilet_package', label: 'Toilet / Dado', sub: '5 wet-area remarks', icon: 'bi-droplet-half', items: ['Toilet 1 Dado', 'Toilet 1 Floor', 'Toilet 2 Dado', 'Toilet 2 Floor', 'Kitchen Dado'] },
  { id: '1bhk', label: '1 BHK Unit', sub: '5 standard rooms', icon: 'bi-house-door', items: ['Living Room', 'Kitchen', 'Master Bedroom', 'Common Bath', 'Balcony'] },
  { id: '2bhk', label: '2 BHK Unit', sub: '8 residential rooms', icon: 'bi-houses', items: ['Living Room', 'Dining', 'Kitchen', 'Master Bed', 'Bed 2', 'Toilet 1', 'Toilet 2', 'Balcony'] },
  { id: '3bhk', label: '3 BHK Unit', sub: '10 spacious rooms', icon: 'bi-buildings', items: ['Living Room', 'Dining', 'Kitchen', 'Master Bed', 'Bed 2', 'Bed 3', 'Toilet 1', 'Toilet 2', 'Toilet 3', 'Balcony'] },
  { id: 'custom', label: 'Custom List', sub: 'Type comma list', icon: 'bi-sliders2-vertical', items: ['Toilet 1', 'Toilet 2', 'Toilet 3', 'Toilet 4', 'Toilet 5'] },
];

export default function MultiFloorReplicateModal({
  show,
  onClose,
  area,
  onApplyReplication,
}) {
  if (!show) return null;
  return (
    <MultiFloorReplicateModalContent
      onClose={onClose}
      area={area}
      onApplyReplication={onApplyReplication}
    />
  );
}

function MultiFloorReplicateModalContent({
  onClose,
  area,
  onApplyReplication,
}) {
  const items = area?.items || [];
  const defaultUnit = items.length > 0 ? (items[0].unit || 'RFT') : 'RFT';

  // Detect existing floor groups cleanly
  const floorGroups = useMemo(() => {
    const markers = [];
    items.forEach((it, idx) => {
      const fNum = parseFloorNumber(it.remark);
      if (fNum !== null) {
        markers.push({ floorNum: fNum, index: idx, remark: it.remark });
      }
    });

    const groups = [];
    for (let i = 0; i < markers.length; i++) {
      const startIdx = markers[i].index;
      const endIdx = i + 1 < markers.length ? markers[i + 1].index : items.length;
      const grpItems = items.slice(startIdx, endIdx);
      const net = grpItems.reduce((sum, it) => sum + calculateLineItemTotal(it), 0);
      groups.push({
        floorNum: markers[i].floorNum,
        label: formatFloorName(markers[i].floorNum),
        startIdx,
        endIdx,
        count: endIdx - startIdx,
        netQty: net,
        items: grpItems,
      });
    }

    const existingFloorSet = new Set(markers.map(m => m.floorNum));
    const detectedSize = groups.length > 0 ? groups[0].count : (items.length > 0 ? Math.min(items.length, 6) : 6);
    const highest = markers.length > 0 ? Math.max(...markers.map(m => m.floorNum)) : 1;

    return {
      markers,
      groups,
      existingFloorSet,
      detectedSize: detectedSize || 6,
      highestFloor: highest,
    };
  }, [items]);

  // Mode: 'duplicate' (clone existing rows) vs 'template' (build floor skeleton)
  const [activeTab, setActiveTab] = useState(() => (items.length <= 1 ? 'template' : 'duplicate'));

  // Shared Floor Picker State
  const [maxFloorDisplay, setMaxFloorDisplay] = useState(18);
  const [includeGround, setIncludeGround] = useState(false);
  const [skip13th, setSkip13th] = useState(true);
  const [floorLabelStyle, setFloorLabelStyle] = useState('ordinal'); // 'ordinal' -> "2nd Floor" | 'floor_prefix' -> "Floor 2"

  // Shared Action Options
  const [replaceExisting, setReplaceExisting] = useState(() => items.length <= 1);

  // Tab 1 (Duplicate) State
  const [itemsPerFloor, setItemsPerFloor] = useState(floorGroups.detectedSize || 6);
  const [sourceGroupIndex, setSourceGroupIndex] = useState(0);
  const [copyDimensions, setCopyDimensions] = useState(true);
  const [includeDeductions, setIncludeDeductions] = useState(true);
  const [copyRates, setCopyRates] = useState(true);
  const [prependFloorHeaderIfMissing, setPrependFloorHeaderIfMissing] = useState(true);
  const [uncheckedSourceIndices, setUncheckedSourceIndices] = useState(() => new Set());

  const nextFloorStart = floorGroups.highestFloor >= 1 ? floorGroups.highestFloor + 1 : 2;
  const [dupStartFloor, setDupStartFloor] = useState(nextFloorStart);
  const [dupEndFloor, setDupEndFloor] = useState(Math.max(nextFloorStart, Math.min(18, nextFloorStart + 5)));
  const [dupSelectedFloors, setDupSelectedFloors] = useState(() => {
    const s = new Set();
    const start = nextFloorStart;
    const end = Math.max(nextFloorStart, Math.min(18, nextFloorStart + 5));
    for (let f = start; f <= end; f++) s.add(f);
    return s;
  });

  // Tab 2 (Template) State
  const [selectedPreset, setSelectedPreset] = useState('blank');
  const [customRoomsInput, setCustomRoomsInput] = useState('Toilet 1, Toilet 2, Toilet 3, Toilet 4, Toilet 5');
  const [includeDedicatedHeaderRow, setIncludeDedicatedHeaderRow] = useState(true);
  const [genRowsPerFloor, setGenRowsPerFloor] = useState(6);
  const [genUnit, setGenUnit] = useState(defaultUnit);
  const [genDefaultQty, setGenDefaultQty] = useState('');
  const [genDefaultRate, setGenDefaultRate] = useState('');

  const [genStartFloor, setGenStartFloor] = useState(1);
  const [genEndFloor, setGenEndFloor] = useState(7);
  const [genSelectedFloors, setGenSelectedFloors] = useState(() => {
    const s = new Set();
    for (let f = 1; f <= 7; f++) s.add(f);
    return s;
  });

  // Escape key closes modal cleanly
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  // Synchronize row count when preset updates
  useEffect(() => {
    if (selectedPreset === 'blank') return;
    if (selectedPreset === 'custom') {
      const list = customRoomsInput.split(',').map(s => s.trim()).filter(Boolean);
      setGenRowsPerFloor((includeDedicatedHeaderRow ? 1 : 0) + Math.max(1, list.length));
    } else {
      const p = ROOM_PRESETS.find(x => x.id === selectedPreset);
      if (p) setGenRowsPerFloor((includeDedicatedHeaderRow ? 1 : 0) + p.items.length);
    }
  }, [selectedPreset, customRoomsInput, includeDedicatedHeaderRow]);

  // Reset unchecked indices if source group / slice changes
  useEffect(() => {
    setUncheckedSourceIndices(new Set());
  }, [sourceGroupIndex, itemsPerFloor]);

  // Active floor state pointers based on active tab
  const selectedFloors = activeTab === 'duplicate' ? dupSelectedFloors : genSelectedFloors;
  const setSelectedFloors = activeTab === 'duplicate' ? setDupSelectedFloors : setGenSelectedFloors;
  const rangeStart = activeTab === 'duplicate' ? dupStartFloor : genStartFloor;
  const rangeEnd = activeTab === 'duplicate' ? dupEndFloor : genEndFloor;
  const setRangeStart = activeTab === 'duplicate' ? setDupStartFloor : setGenStartFloor;
  const setRangeEnd = activeTab === 'duplicate' ? setDupEndFloor : setGenEndFloor;

  const handleRangeChange = (start, end) => {
    const minVal = includeGround ? 0 : 1;
    const s = Math.max(minVal, Math.min(30, parseInt(start, 10) || minVal));
    const e = Math.max(s, Math.min(30, parseInt(end, 10) || s));
    if (e > maxFloorDisplay) setMaxFloorDisplay(30);
    setRangeStart(s);
    setRangeEnd(e);
    const set = new Set();
    for (let f = s; f <= e; f++) {
      if (skip13th && f === 13) continue;
      set.add(f);
    }
    setSelectedFloors(set);
  };

  const applyFloorFilter = (type) => {
    const start = Math.min(rangeStart, rangeEnd);
    const end = Math.max(rangeStart, rangeEnd);
    const set = new Set();
    for (let f = start; f <= end; f++) {
      if (skip13th && f === 13) continue;
      if (type === 'all') set.add(f);
      else if (type === 'odd' && f > 0 && f % 2 !== 0) set.add(f);
      else if (type === 'even' && f > 0 && f % 2 === 0) set.add(f);
      else if (type === 'missing' && !floorGroups.existingFloorSet.has(f)) set.add(f);
    }
    setSelectedFloors(set);
  };

  const toggleFloor = (fNum) => {
    const next = new Set(selectedFloors);
    if (next.has(fNum)) next.delete(fNum);
    else next.add(fNum);
    setSelectedFloors(next);
  };

  // Source items for Duplicate mode
  const rawSourceItems = useMemo(() => {
    if (floorGroups.groups.length > 0) {
      const grp = floorGroups.groups[sourceGroupIndex] || floorGroups.groups[0];
      return grp.items;
    }
    return items.slice(0, Math.min(items.length, itemsPerFloor));
  }, [floorGroups.groups, sourceGroupIndex, items, itemsPerFloor]);

  const activeSourceItems = useMemo(() => {
    return rawSourceItems.filter((orig, idx) => {
      if (uncheckedSourceIndices.has(idx)) return false;
      if (!includeDeductions && orig.isLess) return false;
      return true;
    });
  }, [rawSourceItems, uncheckedSourceIndices, includeDeductions]);

  const toggleSourceIndex = (idx) => {
    const next = new Set(uncheckedSourceIndices);
    if (next.has(idx)) next.delete(idx);
    else next.add(idx);
    setUncheckedSourceIndices(next);
  };

  // Build exact preview items for whichever mode is active
  const previewResult = useMemo(() => {
    const targetFloors = Array.from(selectedFloors).sort((a, b) => a - b);
    const generated = [];

    if (activeTab === 'duplicate') {
      if (activeSourceItems.length === 0 || targetFloors.length === 0) {
        return { targetFloors, items: [], perFloorNet: 0, totalNet: 0 };
      }

      targetFloors.forEach((fNum) => {
        const fName = formatFloorName(fNum, floorLabelStyle);
        const firstRowIsHeader = parseFloorNumber(activeSourceItems[0]?.remark) !== null;

        if (!firstRowIsHeader && prependFloorHeaderIfMissing) {
          generated.push({
            remark: fName,
            quantity: '',
            length: '',
            height: '',
            unit: activeSourceItems[0]?.unit || defaultUnit,
            rate: '',
            isLess: false,
          });
        }

        activeSourceItems.forEach((orig, idx) => {
          const origWasFloorHeader = parseFloorNumber(orig.remark) !== null;
          generated.push({
            remark: idx === 0 && origWasFloorHeader
              ? fName
              : (origWasFloorHeader ? fName : (orig.remark || '')),
            quantity: copyDimensions ? (orig.quantity !== undefined ? orig.quantity : '') : '',
            length: copyDimensions ? (orig.length !== undefined ? orig.length : '') : '',
            height: copyDimensions ? (orig.height !== undefined ? orig.height : '') : '',
            unit: orig.unit || defaultUnit,
            rate: copyRates ? (orig.rate !== undefined ? orig.rate : '') : '',
            isLess: !!orig.isLess,
          });
        });
      });
    } else {
      if (targetFloors.length === 0) {
        return { targetFloors, items: [], perFloorNet: 0, totalNet: 0 };
      }

      let roomList = [];
      if (selectedPreset === 'custom') {
        roomList = customRoomsInput.split(',').map(s => s.trim()).filter(Boolean);
        if (roomList.length === 0) roomList = ['Toilet 1', 'Toilet 2', 'Toilet 3', 'Toilet 4', 'Toilet 5'];
      } else if (selectedPreset !== 'blank') {
        const p = ROOM_PRESETS.find(x => x.id === selectedPreset);
        roomList = p ? p.items : [];
      }

      targetFloors.forEach((fNum) => {
        const fName = formatFloorName(fNum, floorLabelStyle);
        if (roomList.length > 0) {
          if (includeDedicatedHeaderRow) {
            generated.push({
              remark: fName,
              quantity: genDefaultQty !== '' ? genDefaultQty : '',
              length: '',
              height: '',
              unit: genUnit,
              rate: genDefaultRate !== '' ? genDefaultRate : '',
              isLess: false,
            });
            roomList.forEach((rm) => {
              generated.push({
                remark: rm,
                quantity: genDefaultQty !== '' ? genDefaultQty : '',
                length: '',
                height: '',
                unit: genUnit,
                rate: genDefaultRate !== '' ? genDefaultRate : '',
                isLess: false,
              });
            });
          } else {
            roomList.forEach((rm) => {
              generated.push({
                remark: `${fName} - ${rm}`,
                quantity: genDefaultQty !== '' ? genDefaultQty : '',
                length: '',
                height: '',
                unit: genUnit,
                rate: genDefaultRate !== '' ? genDefaultRate : '',
                isLess: false,
              });
            });
          }
        } else {
          const countPerFloor = Math.max(1, parseInt(genRowsPerFloor, 10) || 6);
          for (let r = 0; r < countPerFloor; r++) {
            generated.push({
              remark: r === 0 ? fName : '',
              quantity: genDefaultQty !== '' ? genDefaultQty : '',
              length: '',
              height: '',
              unit: genUnit,
              rate: genDefaultRate !== '' ? genDefaultRate : '',
              isLess: false,
            });
          }
        }
      });
    }

    const totalNet = generated.reduce((sum, it) => sum + calculateLineItemTotal(it), 0);
    const perFloorNet = targetFloors.length > 0 ? totalNet / targetFloors.length : 0;

    return {
      targetFloors,
      items: generated,
      perFloorNet,
      totalNet,
    };
  }, [
    activeTab,
    selectedFloors,
    activeSourceItems,
    floorLabelStyle,
    copyDimensions,
    copyRates,
    prependFloorHeaderIfMissing,
    defaultUnit,
    selectedPreset,
    customRoomsInput,
    includeDedicatedHeaderRow,
    genDefaultQty,
    genDefaultRate,
    genUnit,
    genRowsPerFloor,
  ]);

  const conflictingFloors = useMemo(() => {
    if (replaceExisting) return [];
    return previewResult.targetFloors.filter(f => floorGroups.existingFloorSet.has(f));
  }, [previewResult.targetFloors, floorGroups.existingFloorSet, replaceExisting]);

  const handleApply = () => {
    if (previewResult.items.length === 0) return;

    const cleanItems = previewResult.items.map((item) => ({
      ...item,
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    }));

    onApplyReplication(cleanItems, replaceExisting);
    onClose();
  };

  const floorNumbersList = useMemo(() => {
    const list = [];
    if (includeGround) list.push(0);
    for (let f = 1; f <= maxFloorDisplay; f++) list.push(f);
    return list;
  }, [includeGround, maxFloorDisplay]);

  const visiblePreviewItems = previewResult.items.slice(0, 60);

  return (
    <div
      className="modal show d-block"
      tabIndex="-1"
      style={{ backgroundColor: 'rgba(10, 15, 28, 0.68)', backdropFilter: 'blur(4px)', zIndex: 1060 }}
    >
      <div className="modal-dialog modal-dialog-centered modal-xl">
        <div className="modal-content mf-modal-shell shadow-lg border-0 rounded-4 overflow-hidden">
          {/* Executive Header + Segmented Mode Switcher */}
          <div className="mf-modal-header px-4 py-3 text-white">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
              <div className="d-flex align-items-center gap-3">
                <div
                  className="d-flex align-items-center justify-content-center rounded-3 bg-primary bg-gradient text-white shadow-sm"
                  style={{ width: '42px', height: '42px' }}
                >
                  <i className="bi bi-layers-fill fs-5" />
                </div>
                <div>
                  <div className="d-flex align-items-center gap-2 flex-wrap">
                    <h5 className="modal-title fw-bold mb-0">Multi-Floor Fast Replicator</h5>
                    {area?.parentCategory && (
                      <span className="badge bg-white bg-opacity-15 text-white border border-white border-opacity-25 extra-small">
                        {area.parentCategory}{area.room ? ` • ${area.room}` : ''}
                      </span>
                    )}
                  </div>
                  <p className="extra-small text-white-50 mb-0">
                    Clone verified measurements or generate full-building floor skeletons with live net preview
                  </p>
                </div>
              </div>

              <div className="d-flex align-items-center gap-2">
                <div className="mf-seg-tabs">
                  <button
                    type="button"
                    className={`mf-seg-btn ${activeTab === 'duplicate' ? 'is-active' : ''}`}
                    onClick={() => setActiveTab('duplicate')}
                  >
                    <i className="bi bi-copy me-1" />
                    Duplicate Rows
                  </button>
                  <button
                    type="button"
                    className={`mf-seg-btn ${activeTab === 'template' ? 'is-active' : ''}`}
                    onClick={() => setActiveTab('template')}
                  >
                    <i className="bi bi-grid-3x3-gap-fill me-1" />
                    Build Structure
                  </button>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white ms-2"
                  onClick={onClose}
                  aria-label="Close"
                />
              </div>
            </div>
          </div>

          {/* Two-Pane Body */}
          <div className="modal-body p-3 p-lg-4">
            <div className="row g-3 g-lg-4 align-items-stretch">
              {/* LEFT PANE: Configuration & Floor Selector */}
              <div className="col-12 col-lg-7 d-flex flex-column gap-3">
                {/* ─── MODE 1: DUPLICATE EXISTING ROWS ─── */}
                {activeTab === 'duplicate' && (
                  <>
                    <div className="mf-card">
                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                        <div className="d-flex align-items-center gap-2">
                          <span className="mf-section-title mb-0">
                            <i className="bi bi-list-check text-primary me-1" />
                            1. Source Floor &amp; Row Filter
                          </span>
                          <span className="badge bg-success-subtle text-success-emphasis border border-success-subtle extra-small">
                            {activeSourceItems.length} of {rawSourceItems.length} selected
                          </span>
                        </div>

                        {floorGroups.groups.length > 0 ? (
                          <select
                            className="form-select form-select-sm fw-bold w-auto"
                            value={sourceGroupIndex}
                            onChange={(e) => setSourceGroupIndex(parseInt(e.target.value, 10))}
                          >
                            {floorGroups.groups.map((grp, gIdx) => (
                              <option key={gIdx} value={gIdx}>
                                {grp.label} ({grp.count} rows • {formatNumber(grp.netQty)} {defaultUnit})
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div className="d-flex align-items-center gap-2">
                            <span className="extra-small text-muted fw-semibold">Copy first</span>
                            <input
                              type="number"
                              min="1"
                              max={Math.max(1, items.length)}
                              className="form-control form-control-sm fw-bold text-center"
                              style={{ width: '64px' }}
                              value={itemsPerFloor}
                              onChange={(e) => setItemsPerFloor(Math.max(1, parseInt(e.target.value, 10) || 1))}
                            />
                            <span className="extra-small text-muted fw-semibold">rows</span>
                          </div>
                        )}
                      </div>

                      {/* Source checklist */}
                      {rawSourceItems.length > 0 ? (
                        <>
                          <div className="mf-source-list border rounded-3 overflow-auto" style={{ maxHeight: '190px' }}>
                            <table className="table table-sm align-middle mb-0 extra-small">
                              <thead>
                                <tr>
                                  <th style={{ width: '32px' }} className="text-center">
                                    <input
                                      type="checkbox"
                                      className="form-check-input"
                                      checked={uncheckedSourceIndices.size === 0}
                                      onChange={(e) => {
                                        if (e.target.checked) setUncheckedSourceIndices(new Set());
                                        else setUncheckedSourceIndices(new Set(rawSourceItems.map((_, i) => i)));
                                      }}
                                      title="Toggle all source rows"
                                    />
                                  </th>
                                  <th>Remark / Description</th>
                                  <th className="text-center">Qty</th>
                                  <th className="text-center">L × H</th>
                                  <th className="text-end">Net</th>
                                </tr>
                              </thead>
                              <tbody>
                                {rawSourceItems.map((it, idx) => {
                                  const isDed = !!it.isLess;
                                  const disabledByDedFilter = !includeDeductions && isDed;
                                  const isChecked = !uncheckedSourceIndices.has(idx) && !disabledByDedFilter;
                                  const rowNet = calculateLineItemTotal(it);
                                  return (
                                    <tr
                                      key={it.id || idx}
                                      className={!isChecked ? 'opacity-50' : ''}
                                      style={{ cursor: disabledByDedFilter ? 'not-allowed' : 'pointer' }}
                                      onClick={() => !disabledByDedFilter && toggleSourceIndex(idx)}
                                    >
                                      <td className="text-center" onClick={(e) => e.stopPropagation()}>
                                        <input
                                          type="checkbox"
                                          className="form-check-input"
                                          checked={isChecked}
                                          disabled={disabledByDedFilter}
                                          onChange={() => toggleSourceIndex(idx)}
                                        />
                                      </td>
                                      <td>
                                        <div className="d-flex align-items-center gap-1 flex-wrap">
                                          <span
                                            className={`badge py-0 px-1 extra-small ${
                                              isDed
                                                ? 'bg-danger-subtle text-danger'
                                                : 'bg-success-subtle text-success'
                                            }`}
                                            style={{ fontSize: '9px' }}
                                          >
                                            {isDed ? 'LESS' : 'ADD'}
                                          </span>
                                          <span className="fw-semibold">
                                            {idx === 0 && parseFloorNumber(it.remark) !== null ? (
                                              <span className="text-primary">{it.remark} (Header)</span>
                                            ) : (
                                              it.remark || <em className="text-muted">Row #{idx + 1}</em>
                                            )}
                                          </span>
                                        </div>
                                      </td>
                                      <td className="text-center font-monospace">{it.quantity || '—'}</td>
                                      <td className="text-center font-monospace">
                                        {it.length || '—'}{it.height ? ` × ${it.height}` : ''}
                                      </td>
                                      <td className="text-end fw-bold font-monospace">
                                        {formatNumber(rowNet)} {it.unit || defaultUnit}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>

                          {/* Smart Copy Option Pills */}
                          <div className="d-flex flex-wrap gap-2 mt-2 pt-2 border-top align-items-center">
                            <button
                              type="button"
                              className={`mf-toggle-pill ${copyDimensions ? 'is-on' : ''}`}
                              onClick={() => setCopyDimensions(!copyDimensions)}
                              title="Copy Length, Height & Qty numbers (turn off for empty skeleton remarks)"
                            >
                              <i className={`bi ${copyDimensions ? 'bi-check-circle-fill' : 'bi-circle'}`} />
                              <span>Copy Dimensions</span>
                            </button>

                            <button
                              type="button"
                              className={`mf-toggle-pill ${includeDeductions ? 'is-on' : ''}`}
                              onClick={() => setIncludeDeductions(!includeDeductions)}
                            >
                              <i className={`bi ${includeDeductions ? 'bi-check-circle-fill' : 'bi-circle'}`} />
                              <span>Keep Deductions (-LESS)</span>
                            </button>

                            <button
                              type="button"
                              className={`mf-toggle-pill ${copyRates ? 'is-on' : ''}`}
                              onClick={() => setCopyRates(!copyRates)}
                            >
                              <i className={`bi ${copyRates ? 'bi-check-circle-fill' : 'bi-circle'}`} />
                              <span>Copy Rates</span>
                            </button>

                            {parseFloorNumber(activeSourceItems[0]?.remark) === null && (
                              <button
                                type="button"
                                className={`mf-toggle-pill ${prependFloorHeaderIfMissing ? 'is-on' : ''}`}
                                onClick={() => setPrependFloorHeaderIfMissing(!prependFloorHeaderIfMissing)}
                                title="Insert a floor label row above room items so first room remark is preserved"
                              >
                                <i className={`bi ${prependFloorHeaderIfMissing ? 'bi-check-circle-fill' : 'bi-circle'}`} />
                                <span>Add Floor Header</span>
                              </button>
                            )}
                          </div>
                        </>
                      ) : (
                        <div className="p-3 rounded border text-center extra-small text-muted">
                          No rows found in this area yet. Switch to <strong>Build Structure</strong> to generate your initial floors.
                        </div>
                      )}
                    </div>
                  </>
                )}

                {/* ─── MODE 2: BUILD FLOOR STRUCTURE FROM PRESETS ─── */}
                {activeTab === 'template' && (
                  <div className="mf-card">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <span className="mf-section-title mb-0">
                        <i className="bi bi-grid-1x2-fill text-primary me-1" />
                        1. Floor Row Template
                      </span>
                      <span className="badge bg-primary-subtle text-primary-emphasis border border-primary-subtle extra-small">
                        {selectedPreset !== 'blank'
                          ? (selectedPreset === 'custom'
                              ? (customRoomsInput.split(',').map(s => s.trim()).filter(Boolean).length || 5) + (includeDedicatedHeaderRow ? 1 : 0)
                              : (ROOM_PRESETS.find(x => x.id === selectedPreset)?.items?.length || 5) + (includeDedicatedHeaderRow ? 1 : 0))
                          : Math.max(1, genRowsPerFloor)} rows / floor
                      </span>
                    </div>

                    {/* Visual Preset Cards */}
                    <div className="row g-2 mb-3">
                      {ROOM_PRESETS.map((p) => {
                        const active = selectedPreset === p.id;
                        return (
                          <div key={p.id} className="col-6 col-sm-4">
                            <button
                              type="button"
                              className={`mf-preset-card ${active ? 'is-selected' : ''}`}
                              onClick={() => setSelectedPreset(p.id)}
                            >
                              <i className={`bi ${p.icon} fs-5 ${active ? 'text-primary' : 'text-secondary'}`} />
                              <div className="text-start">
                                <div className="fw-bold extra-small">{p.label}</div>
                                <div className="text-muted" style={{ fontSize: '10px' }}>{p.sub}</div>
                              </div>
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {/* Preset Details / Unit / Default Qty & Rate */}
                    <div className="row g-2 mb-2">
                      <div className="col-4">
                        <label className="form-label extra-small text-muted fw-semibold mb-1">Unit</label>
                        <select
                          className="form-select form-select-sm fw-bold"
                          value={genUnit}
                          onChange={(e) => setGenUnit(e.target.value)}
                        >
                          {UNIT_OPTIONS.map((u) => (
                            <option key={u.value} value={u.value}>{u.label}</option>
                          ))}
                        </select>
                      </div>
                      <div className="col-4">
                        <label className="form-label extra-small text-muted fw-semibold mb-1">Default Qty</label>
                        <input
                          type="number"
                          step="any"
                          placeholder="Optional (e.g. 1)"
                          className="form-control form-control-sm"
                          value={genDefaultQty}
                          onChange={(e) => setGenDefaultQty(e.target.value)}
                        />
                      </div>
                      <div className="col-4">
                        <label className="form-label extra-small text-muted fw-semibold mb-1">Default Rate (₹)</label>
                        <input
                          type="number"
                          step="any"
                          placeholder="Optional"
                          className="form-control form-control-sm"
                          value={genDefaultRate}
                          onChange={(e) => setGenDefaultRate(e.target.value)}
                        />
                      </div>
                    </div>

                    {selectedPreset === 'custom' && (
                      <div className="mb-2">
                        <label className="form-label extra-small text-muted fw-semibold mb-1">
                          Custom Room / Remark Names (comma separated)
                        </label>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          value={customRoomsInput}
                          onChange={(e) => setCustomRoomsInput(e.target.value)}
                          placeholder="e.g. Toilet 1, Toilet 2, Kitchen, Utility"
                        />
                      </div>
                    )}

                    {selectedPreset === 'blank' && (
                      <div className="d-flex align-items-center gap-2 mb-2">
                        <label className="extra-small text-muted fw-semibold mb-0">Rows per floor:</label>
                        <input
                          type="number"
                          min="1"
                          max="25"
                          className="form-control form-control-sm fw-bold text-center"
                          style={{ width: '74px' }}
                          value={genRowsPerFloor}
                          onChange={(e) => setGenRowsPerFloor(Math.max(1, parseInt(e.target.value, 10) || 1))}
                        />
                        <span className="extra-small text-muted">
                          (1 Floor Header + {Math.max(0, genRowsPerFloor - 1)} empty rows)
                        </span>
                      </div>
                    )}

                    {selectedPreset !== 'blank' && (
                      <div className="form-check mt-1">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          id="mfHeaderToggle"
                          checked={includeDedicatedHeaderRow}
                          onChange={(e) => setIncludeDedicatedHeaderRow(e.target.checked)}
                        />
                        <label className="form-check-label extra-small fw-semibold" htmlFor="mfHeaderToggle">
                          Dedicated floor header row (e.g. <code>1st Floor</code> above room list)
                        </label>
                      </div>
                    )}
                  </div>
                )}

                {/* ─── SHARED BUILDING FLOOR TARGET MATRIX ─── */}
                <div className="mf-card">
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                    <span className="mf-section-title mb-0">
                      <i className="bi bi-building-fill-add text-primary me-1" />
                      2. Select Target Floors
                    </span>

                    <div className="d-flex flex-wrap gap-1 align-items-center">
                      {floorGroups.existingFloorSet.size > 0 && (
                        <button
                          type="button"
                          className="btn btn-outline-primary btn-xs extra-small px-2 py-0.5 fw-bold"
                          onClick={() => handleRangeChange(floorGroups.highestFloor + 1, Math.min(30, floorGroups.highestFloor + 5))}
                          title="Auto-select next 5 missing floors"
                        >
                          + Next Missing
                        </button>
                      )}
                      <button type="button" className="btn btn-outline-secondary btn-xs extra-small px-2 py-0.5" onClick={() => handleRangeChange(2, 7)}>2nd–7th</button>
                      <button type="button" className="btn btn-outline-secondary btn-xs extra-small px-2 py-0.5" onClick={() => handleRangeChange(1, 12)}>1st–12th</button>
                      <button type="button" className="btn btn-outline-secondary btn-xs extra-small px-2 py-0.5" onClick={() => applyFloorFilter('all')}>All</button>
                      <button type="button" className="btn btn-outline-secondary btn-xs extra-small px-2 py-0.5" onClick={() => applyFloorFilter('odd')}>Odd</button>
                      <button type="button" className="btn btn-outline-secondary btn-xs extra-small px-2 py-0.5" onClick={() => applyFloorFilter('even')}>Even</button>
                      {floorGroups.existingFloorSet.size > 0 && (
                        <button
                          type="button"
                          className="btn btn-outline-warning btn-xs extra-small px-2 py-0.5 fw-semibold"
                          onClick={() => applyFloorFilter('missing')}
                          title="Exclude floors already present in this area"
                        >
                          Skip Existing
                        </button>
                      )}
                      <button type="button" className="btn btn-outline-danger btn-xs extra-small px-2 py-0.5" onClick={() => setSelectedFloors(new Set())}>Clear</button>
                    </div>
                  </div>

                  {/* Range & Naming Style */}
                  <div className="row g-2 mb-2 align-items-end">
                    <div className="col-4 col-sm-3">
                      <label className="extra-small text-muted fw-semibold d-block mb-1">From Floor</label>
                      <input
                        type="number"
                        min={includeGround ? 0 : 1}
                        max="30"
                        className="form-control form-control-sm fw-bold"
                        value={rangeStart}
                        onChange={(e) => handleRangeChange(e.target.value, rangeEnd)}
                      />
                    </div>
                    <div className="col-4 col-sm-3">
                      <label className="extra-small text-muted fw-semibold d-block mb-1">To Floor</label>
                      <input
                        type="number"
                        min={rangeStart}
                        max="30"
                        className="form-control form-control-sm fw-bold"
                        value={rangeEnd}
                        onChange={(e) => handleRangeChange(rangeStart, e.target.value)}
                      />
                    </div>
                    <div className="col-4 col-sm-3">
                      <label className="extra-small text-muted fw-semibold d-block mb-1">Label Format</label>
                      <select
                        className="form-select form-select-sm fw-semibold"
                        value={floorLabelStyle}
                        onChange={(e) => setFloorLabelStyle(e.target.value)}
                      >
                        <option value="ordinal">2nd Floor</option>
                        <option value="floor_prefix">Floor 2</option>
                      </select>
                    </div>
                    <div className="col-12 col-sm-3">
                      <label className="extra-small text-muted fw-semibold d-block mb-1">Insert Mode</label>
                      <select
                        className={`form-select form-select-sm fw-bold ${replaceExisting ? 'border-danger text-danger' : ''}`}
                        value={replaceExisting ? 'replace' : 'append'}
                        onChange={(e) => setReplaceExisting(e.target.value === 'replace')}
                      >
                        <option value="append">Append Below</option>
                        <option value="replace">Replace All Rows</option>
                      </select>
                    </div>
                  </div>

                  {/* Interactive Visual Floor Chip Grid */}
                  <div className="d-flex flex-wrap gap-1.5 p-2 border rounded-3 mb-2" style={{ background: 'var(--mts-surface)' }}>
                    {floorNumbersList.map((fNum) => {
                      const isSelected = selectedFloors.has(fNum);
                      const isExisting = floorGroups.existingFloorSet.has(fNum);
                      const chipLabel = fNum === 0 ? 'Ground' : `${fNum}${getOrdinalSuffix(fNum)}`;
                      return (
                        <button
                          key={fNum}
                          type="button"
                          onClick={() => toggleFloor(fNum)}
                          title={isExisting ? `${formatFloorName(fNum)} already exists in this area` : formatFloorName(fNum)}
                          className={`mf-chip ${isSelected ? 'mf-chip--active' : ''} ${isExisting ? 'mf-chip--existing' : ''}`}
                        >
                          <span>{chipLabel}</span>
                          {isExisting && <span className="mf-chip-dot" />}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-xs extra-small px-2 py-1"
                      onClick={() => setMaxFloorDisplay(prev => (prev >= 30 ? 18 : 30))}
                    >
                      {maxFloorDisplay >= 30 ? '1–18 only' : '+ Floors 19–30'}
                    </button>
                  </div>

                  {/* Helpers & Legend */}
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 extra-small text-muted">
                    <div className="d-flex flex-wrap gap-3 align-items-center">
                      <label className="form-check form-check-inline mb-0 d-flex align-items-center gap-1" style={{ cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          className="form-check-input mt-0"
                          checked={includeGround}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setIncludeGround(checked);
                            if (!checked && selectedFloors.has(0)) {
                              const next = new Set(selectedFloors);
                              next.delete(0);
                              setSelectedFloors(next);
                            }
                          }}
                        />
                        <span>Include Ground</span>
                      </label>
                      <label className="form-check form-check-inline mb-0 d-flex align-items-center gap-1" style={{ cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          className="form-check-input mt-0"
                          checked={skip13th}
                          onChange={(e) => {
                            const val = e.target.checked;
                            setSkip13th(val);
                            if (val && selectedFloors.has(13)) {
                              const next = new Set(selectedFloors);
                              next.delete(13);
                              setSelectedFloors(next);
                            }
                          }}
                        />
                        <span>Skip 13th Floor</span>
                      </label>
                    </div>
                    {floorGroups.existingFloorSet.size > 0 && (
                      <span className="d-inline-flex align-items-center gap-1">
                        <span className="mf-chip-dot position-static" style={{ display: 'inline-block' }} />
                        <span>Already in area</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* RIGHT PANE: Live Preview & Impact Summary */}
              <div className="col-12 col-lg-5 d-flex flex-column">
                <div className="mf-preview-pane h-100 d-flex flex-column">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="mf-section-title mb-0">
                      <i className="bi bi-eye-fill text-primary me-1" />
                      Live Output Preview
                    </span>
                    <span className="badge bg-primary text-white extra-small fw-bold">
                      {previewResult.targetFloors.length} Floors • {previewResult.items.length} Rows
                    </span>
                  </div>

                  {/* Impact KPI Tiles */}
                  <div className="row g-2 mb-2">
                    <div className="col-6">
                      <div className="p-2 rounded-3 border" style={{ background: 'var(--mts-surface)' }}>
                        <div className="text-muted" style={{ fontSize: '10px', fontWeight: 700 }}>PER FLOOR NET</div>
                        <div className="fw-bold font-monospace text-primary">
                          {formatNumber(previewResult.perFloorNet)} <span className="extra-small fw-normal">{defaultUnit}</span>
                        </div>
                      </div>
                    </div>
                    <div className="col-6">
                      <div className="p-2 rounded-3 border" style={{ background: 'var(--mts-surface)' }}>
                        <div className="text-muted" style={{ fontSize: '10px', fontWeight: 700 }}>TOTAL ADDED QTY</div>
                        <div className="fw-bold font-monospace text-success">
                          +{formatNumber(previewResult.totalNet)} <span className="extra-small fw-normal">{defaultUnit}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Duplicate Warning Banner */}
                  {conflictingFloors.length > 0 && (
                    <div className="alert alert-warning py-1.5 px-2.5 mb-2 extra-small d-flex align-items-center justify-content-between gap-2">
                      <span>
                        <i className="bi bi-exclamation-triangle-fill me-1" />
                        {conflictingFloors.map(f => formatFloorName(f, floorLabelStyle)).slice(0, 3).join(', ')}
                        {conflictingFloors.length > 3 ? ` +${conflictingFloors.length - 3} more` : ''} already exist!
                      </span>
                      <button
                        type="button"
                        className="btn btn-xs btn-warning py-0 px-2 fw-bold extra-small text-dark"
                        onClick={() => applyFloorFilter('missing')}
                      >
                        Exclude
                      </button>
                    </div>
                  )}

                  {/* Replace Mode Warning */}
                  {replaceExisting && (
                    <div className="alert alert-danger py-1.5 px-2.5 mb-2 extra-small">
                      <i className="bi bi-arrow-repeat me-1" />
                      <strong>Replace Mode:</strong> Existing {items.length} row{items.length === 1 ? '' : 's'} in this area will be replaced.
                    </div>
                  )}

                  {/* Scrollable Preview Rows Table */}
                  <div
                    className="border rounded-3 overflow-auto flex-grow-1"
                    style={{ maxHeight: '360px', minHeight: '210px', background: 'var(--mts-surface)' }}
                  >
                    {visiblePreviewItems.length > 0 ? (
                      <table className="table table-sm align-middle mb-0 extra-small mf-preview-table">
                        <thead className="sticky-top">
                          <tr>
                            <th style={{ width: '28px' }}>#</th>
                            <th>Remark / Floor Label</th>
                            <th className="text-center">Dims</th>
                            <th className="text-end">Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visiblePreviewItems.map((row, idx) => {
                            const isFloorHdr = parseFloorNumber(row.remark) !== null;
                            const net = calculateLineItemTotal(row);
                            return (
                              <tr key={idx} className={isFloorHdr ? 'mf-preview-floor-row' : ''}>
                                <td className="text-muted font-monospace">{idx + 1}</td>
                                <td>
                                  <div className="d-flex align-items-center gap-1">
                                    {row.isLess && (
                                      <span className="badge bg-danger-subtle text-danger py-0 px-1" style={{ fontSize: '9px' }}>
                                        LESS
                                      </span>
                                    )}
                                    <span className={isFloorHdr ? 'fw-bold text-primary' : ''}>
                                      {row.remark || <em className="text-muted">(Blank Row)</em>}
                                    </span>
                                  </div>
                                </td>
                                <td className="text-center font-monospace text-muted">
                                  {row.quantity || row.length || row.height
                                    ? `${row.quantity || 1} × ${row.length || '—'}${row.height ? ` × ${row.height}` : ''}`
                                    : 'Blank'}
                                </td>
                                <td className="text-end font-monospace fw-bold">
                                  {net !== 0 ? formatNumber(net) : '—'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    ) : (
                      <div className="h-100 d-flex flex-column align-items-center justify-content-center p-4 text-center text-muted">
                        <i className="bi bi-layers fs-2 mb-2 opacity-50" />
                        <div className="fw-semibold small">No Target Rows Selected</div>
                        <div className="extra-small">Select target floors or source measurements on the left to preview output.</div>
                      </div>
                    )}
                  </div>

                  {previewResult.items.length > visiblePreviewItems.length && (
                    <div className="text-center text-muted extra-small mt-1">
                      Showing first {visiblePreviewItems.length} of {previewResult.items.length} total rows
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Action Footer */}
          <div className="modal-footer mf-modal-footer py-3 px-4 border-top justify-content-between flex-wrap gap-2">
            <div className="extra-small text-muted d-flex align-items-center gap-2">
              <i className={`bi ${replaceExisting ? 'bi-exclamation-circle text-danger' : 'bi-plus-circle text-primary'}`} />
              <span>
                {replaceExisting
                  ? `Will replace existing area rows with ${previewResult.items.length} new rows`
                  : `Will append ${previewResult.items.length} rows below current sheet`}
              </span>
            </div>

            <div className="d-flex align-items-center gap-2">
              <button type="button" className="btn btn-sm btn-outline-secondary fw-bold px-3" onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                className={`btn btn-sm fw-bold px-4 shadow-sm d-flex align-items-center gap-2 ${
                  activeTab === 'duplicate' ? 'btn-success' : 'btn-primary'
                }`}
                disabled={previewResult.items.length === 0}
                onClick={handleApply}
              >
                <i className={`bi ${activeTab === 'duplicate' ? 'bi-copy' : 'bi-magic'}`} />
                <span>
                  {activeTab === 'duplicate'
                    ? `Replicate to ${previewResult.targetFloors.length} Floor${previewResult.targetFloors.length === 1 ? '' : 's'} (${previewResult.items.length} Rows)`
                    : `Generate ${previewResult.items.length} Rows (${previewResult.targetFloors.length} Floors)`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
