import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  UNIT_OPTIONS,
  WORK_CATEGORIES,
  COMMON_ROOM_AREAS,
  CATEGORIZED_REMARKS,
  detectUnitForCategory,
} from '../data/categories';
import { createEmptyItem, createEmptyArea } from '../data/sampleData';
import {
  calculateLineItemTotal,
  calculateLineItemAmount,
  calculateAreaTotals,
  formatNumber,
  formatCurrency,
  isLengthUnit,
  isCountUnit,
} from '../utils/calculations';
import { parseVoiceWithAI } from '../utils/voiceParser';

const ARCHITECTURAL_CUTOUTS = [
  { label: 'Std Door (3×7)', remark: 'Standard Door Opening', length: '3.00', height: '7.00', area: '21.00 SFT' },
  { label: 'Main Door (3.5×7)', remark: 'Main Door Opening', length: '3.50', height: '7.00', area: '24.50 SFT' },
  { label: 'Toilet Door (2.5×7)', remark: 'Toilet Door Opening', length: '2.50', height: '7.00', area: '17.50 SFT' },
  { label: 'Window 4×4', remark: 'Window Opening 4×4', length: '4.00', height: '4.00', area: '16.00 SFT' },
  { label: 'Window 5×4', remark: 'Wide Window Opening 5×4', length: '5.00', height: '4.00', area: '20.00 SFT' },
  { label: 'Ventilator (2×2)', remark: 'Ventilator Opening', length: '2.00', height: '2.00', area: '4.00 SFT' },
  { label: 'Switchboard', remark: 'Switchboard Cutout', length: '0.75', height: '0.75', area: '0.56 SFT' },
  { label: 'Nahani Trap', remark: 'Nahani Trap Floor Cut', length: '1.00', height: '1.00', area: '1.00 SFT' },
  { label: 'Column (1.5×1.5)', remark: 'Column Offset Deduction', length: '1.50', height: '1.50', area: '2.25 SFT' },
];

export default function QuickMeasureModal({
  show,
  onClose,
  projectData,
  onUpdateProjectData,
  projectName,
  onOpenPrintView,
}) {
  if (!show || !projectData) return null;
  return (
    <QuickMeasureContent
      onClose={onClose}
      projectData={projectData}
      onUpdateProjectData={onUpdateProjectData}
      projectName={projectName}
      onOpenPrintView={onOpenPrintView}
    />
  );
}

function QuickMeasureContent({
  onClose,
  projectData,
  onUpdateProjectData,
  projectName,
  onOpenPrintView,
}) {
  const areas = projectData?.areas || [];
  const billingMode = Boolean(projectData?.settings?.billingMode);
  const currencySymbol = projectData?.settings?.currencySymbol || '₹';

  const [selectedAreaId, setSelectedAreaId] = useState(areas[0]?.id || '');

  // Mobile 4-tab nav: 'measure' | 'items' | 'rooms' | 'tools'
  // On desktop lg+, left is Measure keypad, right pane switches 'items' | 'rooms' | 'tools'
  const [mobileTab, setMobileTab] = useState('measure');
  const [desktopRightTab, setDesktopRightTab] = useState('items');

  // Active item form fields
  const [editingItemId, setEditingItemId] = useState(null);
  const [isLess, setIsLess] = useState(false);
  const [remark, setRemark] = useState('');
  const [unit, setUnit] = useState(() => {
    const first = areas[0];
    if (first?.items?.length) return first.items[first.items.length - 1].unit || 'SFT';
    return detectUnitForCategory(first?.parentCategory);
  });
  const [length, setLength] = useState('');
  const [height, setHeight] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [rate, setRate] = useState('');
  const [activeField, setActiveField] = useState('length'); // 'length' | 'height' | 'quantity' | 'rate'

  // Drawers & modals
  const [showRemarkModal, setShowRemarkModal] = useState(false);
  const [remarkSearchQuery, setRemarkSearchQuery] = useState('');
  const [showSectionBreakModal, setShowSectionBreakModal] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [currentSection, setCurrentSection] = useState('');

  // Room search / creation
  const [roomSearchQuery, setRoomSearchQuery] = useState('');
  const [showNewAreaForm, setShowNewAreaForm] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [newCategoryName, setNewCategoryName] = useState(WORK_CATEGORIES[0] || 'Floor Tiles');
  const [newAreaFloor, setNewAreaFloor] = useState('');
  const [newAreaFlat, setNewAreaFlat] = useState('');

  // Voice & audio feedback
  const [lastAddedFeedback, setLastAddedFeedback] = useState(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceText, setVoiceText] = useState('');
  const [voiceParsedItems, setVoiceParsedItems] = useState([]);
  const [voiceParsing, setVoiceParsing] = useState(false);
  const [showVoiceBar, setShowVoiceBar] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const playClickSound = useCallback((freq = 900, duration = 0.035) => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.07, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {}
  }, [soundEnabled]);

  useEffect(() => {
    if (!selectedAreaId && areas.length > 0) {
      setSelectedAreaId(areas[0].id);
    }
  }, [areas, selectedAreaId]);

  const currentAreaIndex = Math.max(0, areas.findIndex(a => a.id === selectedAreaId));
  const activeArea = areas[currentAreaIndex] || areas[0] || {};
  const currentAreaItems = activeArea.items || [];
  const activeAreaTotals = calculateAreaTotals(activeArea);
  const areaMultiplier = parseFloat(activeArea.multiplier) > 1 ? parseFloat(activeArea.multiplier) : 1;

  // Sync Unit + Remark suggestion cleanly when switching areas
  useEffect(() => {
    setEditingItemId(null);
    if (!activeArea?.id) return;
    if (activeArea.items && activeArea.items.length > 0) {
      const lastItem = [...activeArea.items].reverse().find(i => !i.isSectionHeader);
      if (lastItem?.unit) setUnit(lastItem.unit);
      else setUnit(detectUnitForCategory(activeArea.parentCategory));
      if (lastItem?.rate) setRate(String(lastItem.rate));
      else setRate('');
    } else {
      setUnit(detectUnitForCategory(activeArea.parentCategory));
      setRate('');
    }
  }, [selectedAreaId]);

  // Unique recent remarks used inside this area/project for 1-tap autocomplete chips
  const quickRemarkChips = useMemo(() => {
    const areaUsed = currentAreaItems
      .map(i => (i.remark || '').trim())
      .filter(r => r && !r.startsWith('══'));
    const defaults = ['Living Room', 'Master Bedroom 1', 'Common Bedroom', 'Kitchen', 'Toilet 1', '1st Floor', 'Main Floor'];
    const merged = [];
    for (const r of [...areaUsed, ...defaults]) {
      if (r && !merged.includes(r)) merged.push(r);
      if (merged.length >= 8) break;
    }
    return merged;
  }, [currentAreaItems]);

  const isSingleDimUnit = isLengthUnit(unit) || isCountUnit(unit);
  const hideLengthForCount = isCountUnit(unit);

  const previewItem = {
    unit,
    quantity: quantity || '0',
    length: hideLengthForCount ? '' : (length || '0'),
    height: isSingleDimUnit ? '' : (height || '0'),
    rate: rate || '0',
    isLess,
  };
  const liveTotal = calculateLineItemTotal(previewItem);
  const liveAmount = billingMode ? calculateLineItemAmount(previewItem, liveTotal) : 0;

  const applyKeypadInput = useCallback((currentVal, setter, key) => {
    const str = String(currentVal ?? '');
    if (key === 'BACKSPACE') {
      setter(str.slice(0, -1));
    } else if (key === 'CLEAR') {
      setter('');
    } else if (key === '.') {
      if (!str.includes('.')) setter((str || '0') + '.');
    } else if (key === '+0.5' || key === '+0.25' || key === '+0.75') {
      const delta = parseFloat(key.slice(1));
      const num = parseFloat(str) || 0;
      setter((num + delta).toFixed(2).replace(/\.00$/, ''));
    } else {
      setter(str + key);
    }
  }, []);

  const handleKeypadPress = useCallback((val) => {
    playClickSound(val === 'BACKSPACE' || val === 'CLEAR' ? 600 : 950);
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate(18); } catch {}
    }
    if (activeField === 'length') applyKeypadInput(length, setLength, val);
    else if (activeField === 'height') applyKeypadInput(height, setHeight, val);
    else if (activeField === 'quantity') applyKeypadInput(quantity, setQuantity, val);
    else if (activeField === 'rate') applyKeypadInput(rate, setRate, val);
  }, [activeField, length, height, quantity, rate, applyKeypadInput, playClickSound]);

  const handleApplyInches = (inchValue) => {
    playClickSound(1100);
    const targetField = (!isSingleDimUnit && activeField === 'height') ? 'height' : 'length';
    const currentVal = String(targetField === 'height' ? height : length);
    const setter = targetField === 'height' ? setHeight : setLength;
    const dec = (inchValue / 12).toFixed(2).replace(/\.00$/, '');
    if (currentVal && !currentVal.includes('.')) {
      const wholeFt = parseInt(currentVal, 10) || 0;
      setter((wholeFt + inchValue / 12).toFixed(2).replace(/\.00$/, ''));
    } else {
      setter(dec);
    }
  };

  const resetFormAfterSave = () => {
    setEditingItemId(null);
    setLength('');
    setHeight('');
    setQuantity('1');
    setActiveField(hideLengthForCount ? 'quantity' : 'length');
  };

  const handleSaveAndNext = useCallback(() => {
    if (!hideLengthForCount && !length && !height && !editingItemId) {
      setActiveField('length');
      return;
    }

    playClickSound(1300, 0.08);
    const cleanRemark = remark.trim() || (isLess ? 'Deduction / Cut' : 'Work Item');
    const cleanHeight = isSingleDimUnit ? '' : (height || '');
    const cleanLength = hideLengthForCount ? '' : (length || '');

    if (editingItemId) {
      const updatedAreas = areas.map((a) => {
        if (a.id !== activeArea?.id) return a;
        return {
          ...a,
          items: (a.items || []).map((it) =>
            it.id === editingItemId
              ? {
                  ...it,
                  remark: cleanRemark,
                  unit,
                  quantity: quantity || '1',
                  length: cleanLength,
                  height: cleanHeight,
                  rate: rate !== '' ? rate : it.rate,
                  isLess,
                }
              : it
          ),
        };
      });
      onUpdateProjectData(prev => ({ ...prev, areas: updatedAreas }));
      setLastAddedFeedback({
        mode: 'updated',
        desc: cleanRemark,
        total: formatNumber(liveTotal),
        unit,
      });
    } else {
      const newItem = createEmptyItem(unit);
      newItem.remark = cleanRemark;
      newItem.unit = unit;
      newItem.quantity = quantity || '1';
      newItem.length = cleanLength;
      newItem.height = cleanHeight;
      newItem.rate = rate !== '' ? rate : '';
      newItem.isLess = isLess;
      if (currentSection) newItem.section = currentSection;

      const updatedAreas = areas.map((a) =>
        a.id === activeArea?.id ? { ...a, items: [...(a.items || []), newItem] } : a
      );
      onUpdateProjectData(prev => ({ ...prev, areas: updatedAreas }));
      setLastAddedFeedback({
        mode: 'saved',
        desc: cleanRemark,
        total: formatNumber(liveTotal),
        unit,
      });
    }

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate([35, 25, 35]); } catch {}
    }

    setTimeout(() => setLastAddedFeedback(null), 2600);
    resetFormAfterSave();
  }, [
    hideLengthForCount,
    length,
    height,
    editingItemId,
    remark,
    isLess,
    isSingleDimUnit,
    unit,
    quantity,
    rate,
    currentSection,
    areas,
    activeArea,
    onUpdateProjectData,
    liveTotal,
    playClickSound,
  ]);

  const handleNextField = useCallback(() => {
    playClickSound(1050);
    if (activeField === 'length') {
      if (!isSingleDimUnit) setActiveField('height');
      else setActiveField('quantity');
    } else if (activeField === 'height') {
      setActiveField('quantity');
    } else if (activeField === 'quantity') {
      if (billingMode) setActiveField('rate');
      else handleSaveAndNext();
    } else {
      handleSaveAndNext();
    }
  }, [activeField, isSingleDimUnit, billingMode, handleSaveAndNext, playClickSound]);

  // Keyboard shortcuts on desktop/tablet when not focused inside an input/select
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        if (e.key === 'Escape') e.target.blur();
        return;
      }

      if (e.key === 'Escape') {
        if (showRemarkModal) setShowRemarkModal(false);
        else if (showSectionBreakModal) setShowSectionBreakModal(false);
        else if (editingItemId) resetFormAfterSave();
        else onClose();
        return;
      }

      if (/^[0-9.]$/.test(e.key)) {
        e.preventDefault();
        handleKeypadPress(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleKeypadPress('BACKSPACE');
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (e.shiftKey) handleSaveAndNext();
        else handleNextField();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        handleNextField();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKeypadPress, handleNextField, handleSaveAndNext, editingItemId, showRemarkModal, showSectionBreakModal, onClose]);

  const handleLoadItemForEdit = (item) => {
    if (!item || item.isSectionHeader) return;
    playClickSound(950);
    setEditingItemId(item.id);
    setRemark(item.remark || '');
    setUnit(item.unit || unit);
    setQuantity(item.quantity !== undefined ? String(item.quantity) : '1');
    setLength(item.length !== undefined ? String(item.length) : '');
    setHeight(item.height !== undefined ? String(item.height) : '');
    setRate(item.rate !== undefined ? String(item.rate) : '');
    setIsLess(Boolean(item.isLess));
    setActiveField(isCountUnit(item.unit || unit) ? 'quantity' : 'length');
    setMobileTab('measure');
  };

  const handleDuplicateRow = (item) => {
    playClickSound(1100);
    const cloned = {
      ...item,
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      remark: item.remark ? `${item.remark} (Copy)` : 'Copy',
    };
    const updatedAreas = areas.map((a) =>
      a.id === activeArea?.id ? { ...a, items: [...(a.items || []), cloned] } : a
    );
    onUpdateProjectData(prev => ({ ...prev, areas: updatedAreas }));
  };

  const handleUndoLastItem = () => {
    if (!activeArea?.items || activeArea.items.length === 0) return;
    playClickSound(500);
    const items = [...activeArea.items];
    const removed = items.pop();
    const updatedAreas = areas.map(a => (a.id === activeArea.id ? { ...a, items } : a));
    onUpdateProjectData(prev => ({ ...prev, areas: updatedAreas }));

    if (removed) {
      setRemark(removed.remark || '');
      setLength(removed.length || '');
      setHeight(removed.height || '');
      setQuantity(removed.quantity || '1');
      setRate(removed.rate || '');
      setIsLess(Boolean(removed.isLess));
      setEditingItemId(null);
      setActiveField('length');
    }
  };

  const handleDeleteItem = (itemId) => {
    playClickSound(450);
    if (editingItemId === itemId) resetFormAfterSave();
    const updatedAreas = areas.map(a =>
      a.id === activeArea?.id
        ? { ...a, items: (a.items || []).filter(item => item.id !== itemId) }
        : a
    );
    onUpdateProjectData(prev => ({ ...prev, areas: updatedAreas }));
  };

  const handleUpdateActiveAreaField = (field, val) => {
    const updatedAreas = areas.map(a => (a.id === activeArea?.id ? { ...a, [field]: val } : a));
    onUpdateProjectData(prev => ({ ...prev, areas: updatedAreas }));
  };

  const handleCreateNewArea = () => {
    if (!newRoomName.trim()) return;
    const detectedUnit = detectUnitForCategory(newCategoryName);
    const newArea = createEmptyArea(detectedUnit);
    newArea.room = newRoomName.trim();
    newArea.parentCategory = newCategoryName || WORK_CATEGORIES[0] || 'Floor Tiles';
    newArea.floor = newAreaFloor.trim() || activeArea?.floor || '';
    newArea.flat = newAreaFlat.trim() || activeArea?.flat || '';
    const nextAreas = [...areas, newArea];
    onUpdateProjectData(prev => ({ ...prev, areas: nextAreas }));
    setSelectedAreaId(newArea.id);
    setNewRoomName('');
    setNewAreaFloor('');
    setNewAreaFlat('');
    setShowNewAreaForm(false);
    setMobileTab('measure');
    setDesktopRightTab('items');
  };

  const handleApplyCutoutPreset = (cutout) => {
    playClickSound(1200);
    setEditingItemId(null);
    setIsLess(true);
    setRemark(cutout.remark);
    setLength(cutout.length);
    setHeight(cutout.height);
    setQuantity('1');
    if (isSingleDimUnit) setUnit('SFT');
    setActiveField('length');
    setMobileTab('measure');
  };

  const handleParseVoiceCommand = async (textToParse) => {
    const clean = String(textToParse ?? voiceText).trim();
    if (!clean) return;
    setVoiceParsing(true);
    try {
      const res = await parseVoiceWithAI(clean, unit);
      const parsed = Array.isArray(res?.items) ? res.items : [];
      setVoiceParsedItems(parsed);
      if (parsed.length === 1) {
        const it = parsed[0];
        setIsLess(Boolean(it.isLess));
        if (it.remark) setRemark(it.remark);
        if (it.unit) setUnit(it.unit);
        if (it.quantity) setQuantity(String(it.quantity));
        if (it.length !== undefined) setLength(String(it.length));
        if (it.height !== undefined) setHeight(String(it.height));
      }
    } finally {
      setVoiceParsing(false);
    }
  };

  const handleInsertParsedVoiceItems = () => {
    if (!voiceParsedItems.length || !activeArea?.id) return;
    const newRows = voiceParsedItems.map((it) => {
      const u = it.unit || unit || 'SFT';
      const row = createEmptyItem(u);
      row.isLess = Boolean(it.isLess);
      row.remark = it.remark || (row.isLess ? 'Deduction / Cut' : 'Measured Work');
      row.quantity = String(it.quantity || '1');
      row.length = isCountUnit(u) ? '' : String(it.length || '');
      row.height = (isLengthUnit(u) || isCountUnit(u)) ? '' : String(it.height || '');
      if (currentSection) row.section = currentSection;
      return row;
    });
    const updatedAreas = areas.map(a =>
      a.id === activeArea.id ? { ...a, items: [...(a.items || []), ...newRows] } : a
    );
    onUpdateProjectData(prev => ({ ...prev, areas: updatedAreas }));
    playClickSound(1300, 0.08);
    setVoiceParsedItems([]);
    setVoiceText('');
    setShowVoiceBar(false);
  };

  const handleToggleVoice = () => {
    setShowVoiceBar(true);
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    if (isListening) {
      setIsListening(false);
      return;
    }
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-IN';
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = () => setIsListening(false);
      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          setVoiceText(transcript);
          handleParseVoiceCommand(transcript);
        }
      };
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const filteredAreas = useMemo(() => {
    if (!roomSearchQuery.trim()) return areas;
    const q = roomSearchQuery.toLowerCase();
    return areas.filter((a, idx) => {
      const name = (a.room || '').toLowerCase();
      const cat = (a.parentCategory || '').toLowerCase();
      const flr = (a.floor || '').toLowerCase();
      const flt = (a.flat || '').toLowerCase();
      return name.includes(q) || cat.includes(q) || flr.includes(q) || flt.includes(q) || `#${idx + 1}`.includes(q);
    });
  }, [areas, roomSearchQuery]);

  // Shared UI Panels (used inside Mobile Tabs OR Desktop Right Split Pane)
  const renderItemsLedger = () => (
    <div className="d-flex flex-column h-100 overflow-hidden qm-card">
      {/* Totals Summary Bar */}
      <div className="p-3 border-bottom d-flex flex-wrap align-items-center justify-content-between gap-2 qm-bar">
        <div>
          <span className="qm-hud-label d-block">
            Area #{currentAreaIndex + 1} Net Total {areaMultiplier > 1 ? `(×${areaMultiplier} Floors)` : ''}
          </span>
          <div className="d-flex align-items-baseline gap-2">
            <span className="fs-4 fw-bolder font-monospace text-primary">
              {formatNumber(activeAreaTotals.netQty)} <span className="fs-6 text-muted fw-normal">{unit}</span>
            </span>
            {billingMode && activeAreaTotals.netAmount > 0 && (
              <span className="badge bg-success-subtle text-success-emphasis border border-success-subtle font-monospace">
                {formatCurrency(activeAreaTotals.netAmount, currencySymbol)}
              </span>
            )}
          </div>
        </div>
        <div className="d-flex gap-3 text-end">
          <div>
            <span className="extra-small text-success text-uppercase d-block fw-bold" style={{ fontSize: '9.5px' }}>Gross Add</span>
            <span className="font-monospace small fw-bold text-success">+{formatNumber(activeAreaTotals.grossQty)}</span>
          </div>
          {activeAreaTotals.lessQty > 0 && (
            <div>
              <span className="extra-small text-danger text-uppercase d-block fw-bold" style={{ fontSize: '9.5px' }}>Deduct</span>
              <span className="font-monospace small fw-bold text-danger">−{formatNumber(activeAreaTotals.lessQty)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Interactive Rows Table (Tap any row to edit in keypad!) */}
      <div className="flex-grow-1 overflow-auto p-2">
        <table className="table table-sm table-hover align-middle mb-0" style={{ fontSize: '12px' }}>
          <thead className="text-uppercase extra-small sticky-top qm-bar">
            <tr>
              <th style={{ width: '32px' }} className="text-center">#</th>
              <th style={{ width: '52px' }} className="text-center">Type</th>
              <th>Remark / Description</th>
              <th className="text-center" style={{ width: '42px' }}>Qty</th>
              <th className="text-end" style={{ width: '56px' }}>L</th>
              <th className="text-end" style={{ width: '56px' }}>H/W</th>
              <th className="text-end" style={{ width: '72px' }}>Total</th>
              <th style={{ width: '64px' }} className="text-end">Action</th>
            </tr>
          </thead>
          <tbody>
            {currentAreaItems.map((item, idx) => {
              const rowTotal = calculateLineItemTotal(item);
              const isEditing = editingItemId === item.id;
              return (
                <tr
                  key={item.id}
                  className={`qm-row-item ${isEditing ? 'is-editing' : ''} ${item.isLess ? 'table-danger-subtle' : ''}`}
                  onClick={() => handleLoadItemForEdit(item)}
                  title="Tap row to edit in Keypad"
                >
                  <td className="text-center text-muted small">{idx + 1}</td>
                  <td className="text-center">
                    <span className={`badge ${item.isLess ? 'bg-danger' : 'bg-success'} text-white extra-small`} style={{ fontSize: '9.5px' }}>
                      {item.isLess ? 'LESS' : 'ADD'}
                    </span>
                  </td>
                  <td>
                    <div className="fw-semibold text-truncate" style={{ maxWidth: '170px' }}>
                      {item.remark || (item.isLess ? 'Deduction' : 'Work Item')}
                    </div>
                    {billingMode && parseFloat(item.rate) > 0 && (
                      <div className="text-muted font-monospace" style={{ fontSize: '10px' }}>
                        @{currencySymbol}{item.rate}/{item.unit} = {formatCurrency(calculateLineItemAmount(item, rowTotal), currencySymbol)}
                      </div>
                    )}
                  </td>
                  <td className="text-center font-monospace">{item.quantity || 1}</td>
                  <td className="text-end font-monospace">{item.length || '—'}</td>
                  <td className="text-end font-monospace">{item.height || '—'}</td>
                  <td className={`text-end font-monospace fw-bold ${item.isLess ? 'text-danger' : 'text-success'}`}>
                    {item.isLess ? '−' : '+'}{formatNumber(Math.abs(rowTotal))}
                  </td>
                  <td className="text-end text-nowrap" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="btn btn-link text-primary p-1"
                      onClick={() => handleDuplicateRow(item)}
                      title="Duplicate row"
                    >
                      <i className="bi bi-files" style={{ fontSize: '12px' }} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-link text-danger p-1"
                      onClick={() => handleDeleteItem(item.id)}
                      title="Delete item"
                    >
                      <i className="bi bi-trash" style={{ fontSize: '12px' }} />
                    </button>
                  </td>
                </tr>
              );
            })}

            {currentAreaItems.length === 0 && (
              <tr>
                <td colSpan={8} className="text-center py-5 text-muted">
                  <div className="fs-1 mb-2 opacity-50">📐</div>
                  <h6 className="fw-bold text-uppercase mb-1">No measurements in this area yet</h6>
                  <p className="extra-small mb-0">Enter dimensions on the keypad and press Save &amp; Next.</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderRoomsManager = () => (
    <div className="d-flex flex-column h-100 overflow-hidden qm-card">
      <div className="p-2.5 border-bottom d-flex gap-2 qm-bar">
        <div className="position-relative flex-grow-1">
          <i className="bi bi-search position-absolute top-50 start-0 translate-middle-y ms-2.5 text-muted" />
          <input
            type="text"
            className="form-control form-control-sm ps-5 rounded-pill"
            placeholder="Search rooms, floor, flat or work type..."
            value={roomSearchQuery}
            onChange={(e) => setRoomSearchQuery(e.target.value)}
          />
        </div>
        <button
          type="button"
          className="btn btn-sm btn-primary rounded-pill px-3 fw-bold extra-small text-nowrap"
          onClick={() => setShowNewAreaForm(!showNewAreaForm)}
        >
          {showNewAreaForm ? '✕ Close' : '+ New Area'}
        </button>
      </div>

      {showNewAreaForm && (
        <div className="p-3 border-bottom qm-bar">
          <div className="row g-2 mb-2">
            <div className="col-6">
              <label className="qm-hud-label mb-1 d-block">Work Category (Auto-Unit)</label>
              <select
                className="form-select form-select-sm fw-semibold"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
              >
                {WORK_CATEGORIES.map((cat, idx) => (
                  <option key={idx} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div className="col-6">
              <label className="qm-hud-label mb-1 d-block">Room / Description</label>
              <input
                type="text"
                className="form-control form-control-sm fw-semibold"
                placeholder="e.g. 201 / Master Bedroom"
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                list="qmRoomOptionsList"
              />
              <datalist id="qmRoomOptionsList">
                {COMMON_ROOM_AREAS.map((r, i) => <option key={i} value={r} />)}
              </datalist>
            </div>
            <div className="col-6">
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Floor No. (e.g. 2)"
                value={newAreaFloor}
                onChange={(e) => setNewAreaFloor(e.target.value)}
              />
            </div>
            <div className="col-6">
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Flat No. (e.g. 201)"
                value={newAreaFlat}
                onChange={(e) => setNewAreaFlat(e.target.value)}
              />
            </div>
          </div>

          <div className="d-flex gap-2">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary flex-fill rounded-pill fw-semibold"
              onClick={() => setShowNewAreaForm(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary flex-fill rounded-pill fw-bold"
              onClick={handleCreateNewArea}
              disabled={!newRoomName.trim()}
            >
              + Create &amp; Measure ({detectUnitForCategory(newCategoryName)})
            </button>
          </div>
        </div>
      )}

      <div className="flex-grow-1 overflow-auto p-2.5">
        <div className="d-flex flex-column gap-1.5">
          {filteredAreas.map((a, idx) => {
            const isCurrent = a.id === activeArea?.id;
            const count = (a.items || []).length;
            const totals = calculateAreaTotals(a);
            const areaUnit = a.items?.[0]?.unit || detectUnitForCategory(a.parentCategory);
            return (
              <button
                key={a.id}
                type="button"
                className={`btn text-start p-2.5 rounded-3 border d-flex align-items-center justify-content-between qm-bar ${
                  isCurrent ? 'border-primary border-2' : ''
                }`}
                onClick={() => {
                  setSelectedAreaId(a.id);
                  setMobileTab('measure');
                  setDesktopRightTab('items');
                }}
              >
                <div className="min-w-0 flex-grow-1">
                  <div className="d-flex align-items-center gap-1.5 flex-wrap">
                    <span className={`badge rounded-pill extra-small fw-bold ${isCurrent ? 'bg-primary text-white' : 'bg-secondary bg-opacity-15 text-secondary'}`}>
                      #{idx + 1}
                    </span>
                    <span className={`fw-bold text-truncate ${isCurrent ? 'text-primary' : ''}`} style={{ fontSize: '13.5px' }}>
                      {a.room || a.descriptionHeader || 'Area'}
                    </span>
                    {isCurrent && <span className="badge bg-primary text-white extra-small px-1.5 py-0.5">ACTIVE</span>}
                    {parseFloat(a.multiplier) > 1 && (
                      <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle extra-small">
                        ×{a.multiplier}
                      </span>
                    )}
                  </div>
                  <div className="text-muted extra-small mt-1 d-flex flex-wrap gap-2" style={{ fontSize: '11px' }}>
                    <span>{a.parentCategory || 'General'}</span>
                    {a.floor && <span>• Flr: {a.floor}</span>}
                    {a.flat && <span>• Flat: {a.flat}</span>}
                    <span>• {count} rows</span>
                  </div>
                </div>
                <div className="text-end ps-2 flex-shrink-0">
                  <div className="fw-bold font-monospace text-primary" style={{ fontSize: '14px' }}>
                    {formatNumber(totals.netQty)}
                  </div>
                  <div className="extra-small text-muted">{areaUnit}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderToolsDrawer = () => (
    <div className="h-100 overflow-auto d-flex flex-column gap-3">
      {/* 1. Architectural Cutouts */}
      <div className="qm-card p-3">
        <div className="fw-bold mb-1 d-flex align-items-center gap-1.5">
          <i className="bi bi-door-open-fill text-warning" />
          <span>1-Tap Cutout Presets (Auto −LESS)</span>
        </div>
        <p className="extra-small text-muted mb-2">
          Tap any standard cutout to populate the keypad in deduction mode:
        </p>
        <div className="d-flex flex-wrap gap-1.5">
          {ARCHITECTURAL_CUTOUTS.map((cut, idx) => (
            <button
              key={idx}
              type="button"
              className="qm-chip"
              onClick={() => handleApplyCutoutPreset(cut)}
            >
              <span className="fw-bold text-danger me-1">−{cut.area}</span>
              <span>{cut.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 2. Area Sheet Identifiers & Multiplier (Synced with AreaBlock!) */}
      <div className="qm-card p-3">
        <div className="fw-bold mb-2 d-flex align-items-center gap-1.5">
          <i className="bi bi-building text-primary" />
          <span>Active Area Properties (Syncs with Sheet)</span>
        </div>
        <div className="row g-2">
          <div className="col-4">
            <label className="qm-hud-label mb-1 d-block">Floor No.</label>
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="e.g. 2"
              value={activeArea.floor || ''}
              onChange={(e) => handleUpdateActiveAreaField('floor', e.target.value)}
            />
          </div>
          <div className="col-4">
            <label className="qm-hud-label mb-1 d-block">Flat / Unit</label>
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="e.g. 201"
              value={activeArea.flat || ''}
              onChange={(e) => handleUpdateActiveAreaField('flat', e.target.value)}
            />
          </div>
          <div className="col-4">
            <label className="qm-hud-label mb-1 d-block">Multiplier (×)</label>
            <input
              type="number"
              min="1"
              step="1"
              className="form-control form-control-sm fw-bold"
              value={activeArea.multiplier || 1}
              onChange={(e) => handleUpdateActiveAreaField('multiplier', Math.max(1, parseInt(e.target.value, 10) || 1))}
            />
          </div>
        </div>
      </div>

      {/* 3. Section Break */}
      <div className="qm-card p-3">
        <div className="d-flex align-items-center justify-content-between mb-1">
          <span className="fw-bold d-flex align-items-center gap-1.5">
            <i className="bi bi-layout-split text-primary" />
            <span>Section Break Marker</span>
          </span>
          {currentSection && <span className="badge bg-warning text-dark extra-small">Active: {currentSection}</span>}
        </div>
        <button
          type="button"
          className="btn btn-sm btn-outline-primary fw-bold w-100 mt-1 rounded-pill"
          onClick={() => setShowSectionBreakModal(true)}
        >
          <i className="bi bi-layout-split me-1" />
          {currentSection ? `Switch Section (${currentSection})` : '+ Insert Section Break Header'}
        </button>
      </div>

      {/* 4. Audio Click Feedback */}
      <div className="qm-card p-3 d-flex align-items-center justify-content-between">
        <div>
          <div className="fw-bold small">Site Audio Click Feedback</div>
          <div className="extra-small text-muted">Audible beep on keypress &amp; save</div>
        </div>
        <div className="form-check form-switch m-0">
          <input
            className="form-check-input"
            type="checkbox"
            checked={soundEnabled}
            onChange={(e) => setSoundEnabled(e.target.checked)}
            style={{ width: '40px', height: '20px', cursor: 'pointer' }}
          />
        </div>
      </div>
    </div>
  );

  // Recent 2 rows snippet for Mobile Keypad context
  const recentTwoItems = currentAreaItems.filter(i => !i.isSectionHeader).slice(-2);

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex flex-column qm-shell"
      style={{ zIndex: 10500, overflow: 'hidden', paddingTop: 'max(0px, env(safe-area-inset-top, 0px))' }}
    >
      {/* ── 1. HEADER BAR ── */}
      <header className="px-3 py-2 border-bottom flex-shrink-0 qm-bar">
        <div className="d-flex align-items-center justify-content-between gap-2">
          <button
            type="button"
            className="btn btn-sm d-flex align-items-center gap-1 px-2.5 py-1 fw-bold rounded-pill border qm-bar"
            style={{ fontSize: '11.5px', color: 'var(--mts-text)' }}
            onClick={onClose}
            title="Return to Measurement Sheet"
          >
            <i className="bi bi-chevron-left" />
            <span>SHEET</span>
          </button>

          {/* Active Area Switcher Pill */}
          <div className="d-flex align-items-center gap-1 min-w-0">
            <button
              type="button"
              className="btn btn-xs p-1 text-muted border-0"
              onClick={() => currentAreaIndex > 0 && setSelectedAreaId(areas[currentAreaIndex - 1].id)}
              disabled={currentAreaIndex <= 0}
              title="Previous Area"
            >
              <i className="bi bi-chevron-left" />
            </button>

            <button
              type="button"
              className="btn btn-xs px-2 py-0.5 border-0 bg-transparent text-center min-w-0"
              onClick={() => { setMobileTab('rooms'); setDesktopRightTab('rooms'); }}
              title="Tap to switch or add area"
            >
              <div className="fw-bolder text-truncate" style={{ maxWidth: '210px', fontSize: '13.5px', color: 'var(--mts-text)' }}>
                #{currentAreaIndex + 1} {activeArea.room || activeArea.parentCategory || 'Area'}
              </div>
              <div className="extra-small text-muted font-monospace" style={{ fontSize: '10px' }}>
                {activeArea.parentCategory || 'General'}
                {activeArea.floor ? ` • Flr ${activeArea.floor}` : ''}
                {areaMultiplier > 1 ? ` • ×${areaMultiplier}` : ''}
                {` • ${formatNumber(activeAreaTotals.netQty)} ${unit}`}
              </div>
            </button>

            <button
              type="button"
              className="btn btn-xs p-1 text-muted border-0"
              onClick={() => currentAreaIndex < areas.length - 1 && setSelectedAreaId(areas[currentAreaIndex + 1].id)}
              disabled={currentAreaIndex >= areas.length - 1}
              title="Next Area"
            >
              <i className="bi bi-chevron-right" />
            </button>
          </div>

          <div className="d-flex align-items-center gap-1.5">
            {projectName && (
              <span className="badge bg-primary-subtle text-primary-emphasis border border-primary-subtle d-none d-md-inline-block extra-small">
                {projectName}
              </span>
            )}
            {onOpenPrintView && (
              <button
                type="button"
                className="btn btn-xs border rounded-pill px-2 py-1 d-flex align-items-center gap-1 qm-bar"
                onClick={onOpenPrintView}
                title="Print View / PDF"
                style={{ fontSize: '11px', color: 'var(--mts-text)' }}
              >
                <i className="bi bi-printer-fill" />
                <span className="d-none d-sm-inline">Print</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ── 2. MOBILE NAVIGATION BAR (< lg) ── */}
      <nav className="d-flex d-lg-none align-items-center justify-content-around p-1.5 border-bottom flex-shrink-0 qm-bar">
        {[
          { id: 'measure', icon: 'bi-calculator', label: 'Measure' },
          { id: 'items', icon: 'bi-list-check', label: `Rows (${currentAreaItems.length})` },
          { id: 'rooms', icon: 'bi-door-open', label: `Areas (${areas.length})` },
          { id: 'tools', icon: 'bi-sliders', label: 'Tools' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`btn flex-fill py-1.5 px-2 rounded-2 fw-bold d-flex align-items-center justify-content-center gap-1 ${
              mobileTab === tab.id ? 'btn-primary text-white shadow-xs' : 'text-secondary bg-transparent border-0'
            }`}
            style={{ fontSize: '12px', minHeight: '36px' }}
            onClick={() => { playClickSound(950); setMobileTab(tab.id); }}
          >
            <i className={`bi ${tab.icon}`} />
            <span>{tab.label}</span>
          </button>
        ))}
      </nav>

      {/* ── 3. MAIN WORKSPACE (MOBILE TABBED / DESKTOP SPLIT COCKPIT) ── */}
      <div className="flex-grow-1 overflow-hidden p-lg-3">
        <div className="row g-lg-3 h-100 m-0">
          {/* LEFT / PRIMARY KEYPAD COCKPIT */}
          <div className={`col-12 col-lg-5 col-xl-4 h-100 p-0 d-flex flex-column ${mobileTab !== 'measure' ? 'd-none d-lg-flex' : ''}`}>
            <div className="d-flex flex-column h-100 overflow-hidden qm-card rounded-0 rounded-lg-4">
              {/* Top Mode, Remark, Inline Unit & Voice Controls */}
              <div className="p-2.5 border-bottom flex-shrink-0 d-flex flex-column gap-2 qm-bar">
                <div className="d-flex align-items-center justify-content-between gap-1.5">
                  {/* +ADD / −LESS Pill */}
                  <div className="d-flex p-0.5 rounded-pill border" style={{ background: 'var(--mts-surface-muted)' }}>
                    <button
                      type="button"
                      className="btn btn-xs rounded-pill px-2.5 py-1 fw-bold extra-small"
                      style={{
                        background: !isLess ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)' : 'transparent',
                        color: !isLess ? '#ffffff' : 'var(--mts-text-muted)',
                        border: 'none',
                      }}
                      onClick={() => setIsLess(false)}
                    >
                      + ADD
                    </button>
                    <button
                      type="button"
                      className="btn btn-xs rounded-pill px-2.5 py-1 fw-bold extra-small"
                      style={{
                        background: isLess ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)' : 'transparent',
                        color: isLess ? '#ffffff' : 'var(--mts-text-muted)',
                        border: 'none',
                      }}
                      onClick={() => setIsLess(true)}
                    >
                      − LESS
                    </button>
                  </div>

                  {/* Remark Selector Button */}
                  <button
                    type="button"
                    className="btn btn-sm d-flex align-items-center justify-content-between flex-grow-1 px-2.5 py-1 rounded-3 border text-start qm-bar"
                    style={{ minWidth: 0, color: 'var(--mts-text)' }}
                    onClick={() => setShowRemarkModal(true)}
                    title="Select or type item remark"
                  >
                    <span className="d-flex align-items-center gap-1 text-truncate">
                      <i className="bi bi-tag-fill text-primary" style={{ fontSize: '11px' }} />
                      <span className="fw-bold text-truncate" style={{ fontSize: '12px' }}>
                        {remark || 'Select Remark...'}
                      </span>
                    </span>
                    <i className="bi bi-chevron-down text-muted ms-1" style={{ fontSize: '10px' }} />
                  </button>

                  {/* Inline Unit Switcher (Synced directly with Measurement Sheet) */}
                  <select
                    className="form-select form-select-sm fw-bold w-auto px-2 py-1"
                    style={{ fontSize: '11.5px' }}
                    value={unit}
                    onChange={(e) => {
                      const nextU = e.target.value;
                      setUnit(nextU);
                      if (isCountUnit(nextU)) setActiveField('quantity');
                      else if (activeField === 'height' && isLengthUnit(nextU)) setActiveField('length');
                    }}
                    title="Measurement Unit"
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u.value} value={u.value}>{u.value}</option>
                    ))}
                  </select>

                  {/* Voice Mic */}
                  <button
                    type="button"
                    className={`btn btn-xs p-1.5 rounded-circle border d-flex align-items-center justify-content-center ${
                      isListening ? 'btn-danger text-white' : showVoiceBar ? 'btn-primary text-white' : 'qm-bar'
                    }`}
                    style={{ width: '30px', height: '30px', flexShrink: 0 }}
                    onClick={handleToggleVoice}
                    title="Voice / Smart Parse Measurement"
                  >
                    <i className={`bi ${isListening ? 'bi-mic-fill' : 'bi-mic text-danger'}`} style={{ fontSize: '13px' }} />
                  </button>
                </div>

                {/* Voice Smart Input Bar */}
                {showVoiceBar && (
                  <div className="p-2 rounded-3 border" style={{ background: 'var(--mts-surface-muted)' }}>
                    <div className="d-flex align-items-center gap-1.5">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder='e.g. "Living room wall 14.5 by 10 minus window 5 by 4"'
                        value={voiceText}
                        onChange={(e) => setVoiceText(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') handleParseVoiceCommand(voiceText); }}
                      />
                      <button
                        type="button"
                        className="btn btn-primary btn-xs fw-bold px-2.5"
                        onClick={() => handleParseVoiceCommand(voiceText)}
                        disabled={voiceParsing || !voiceText.trim()}
                      >
                        {voiceParsing ? '...' : 'Parse'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-xs px-1.5"
                        onClick={() => { setShowVoiceBar(false); setVoiceParsedItems([]); }}
                      >
                        <i className="bi bi-x-lg" />
                      </button>
                    </div>
                    {voiceParsedItems.length > 0 && (
                      <div className="mt-1.5 d-flex flex-wrap align-items-center justify-content-between gap-1">
                        <div className="d-flex flex-wrap gap-1">
                          {voiceParsedItems.map((it, idx) => (
                            <span key={idx} className={`badge ${it.isLess ? 'bg-danger-subtle text-danger' : 'bg-success-subtle text-success'} border extra-small`}>
                              {it.isLess ? '−' : '+'}{it.remark}: {it.length}{it.height ? `×${it.height}` : ''} {it.unit}
                            </span>
                          ))}
                        </div>
                        <button type="button" className="btn btn-success btn-xs fw-bold px-2" onClick={handleInsertParsedVoiceItems}>
                          + Insert {voiceParsedItems.length} Row(s)
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Dynamic 1-Tap Project/Room Remark Chips */}
                <div className="d-flex align-items-center gap-1 overflow-x-auto pb-0.5" style={{ scrollbarWidth: 'none' }}>
                  {quickRemarkChips.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      className={`qm-chip ${remark === chip ? 'is-active' : ''}`}
                      onClick={() => { playClickSound(1000); setRemark(chip); }}
                    >
                      {chip}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="qm-chip qm-chip--frac"
                    onClick={() => setShowRemarkModal(true)}
                  >
                    + Custom
                  </button>
                </div>
              </div>

              {/* Editing Mode Banner OR Mobile Recent-2 Mini Tape */}
              {editingItemId ? (
                <div className="px-3 py-1.5 bg-primary-subtle text-primary-emphasis border-bottom d-flex align-items-center justify-content-between extra-small fw-bold">
                  <span>
                    <i className="bi bi-pencil-square me-1" />
                    Editing Row: {remark || 'Item'}
                  </span>
                  <button type="button" className="btn btn-xs btn-outline-primary py-0 px-2 extra-small fw-bold" onClick={resetFormAfterSave}>
                    Cancel Edit
                  </button>
                </div>
              ) : (
                <div className="px-3 py-1 border-bottom d-flex d-lg-none align-items-center justify-content-between extra-small qm-bar">
                  <div className="d-flex align-items-center gap-2 overflow-x-auto text-nowrap" style={{ scrollbarWidth: 'none' }}>
                    {recentTwoItems.length > 0 ? recentTwoItems.map((it) => (
                      <span
                        key={it.id}
                        className="badge bg-body-tertiary text-body border font-monospace"
                        style={{ fontSize: '10px', cursor: 'pointer' }}
                        onClick={() => handleLoadItemForEdit(it)}
                        title="Tap to edit"
                      >
                        {it.remark || 'Item'}: {it.isLess ? '−' : ''}{formatNumber(calculateLineItemTotal(it))}
                      </span>
                    )) : (
                      <span className="text-muted">Ready for entry ({unit})</span>
                    )}
                  </div>
                  {lastAddedFeedback && (
                    <span className="fw-bold text-success ms-2 text-nowrap">
                      ✓ {lastAddedFeedback.total}
                    </span>
                  )}
                </div>
              )}

              {/* HERO DIMENSION HUD */}
              <div className="p-2.5 flex-grow-1 d-flex flex-column justify-content-center">
                <div className="row g-2 text-center align-items-stretch">
                  {!hideLengthForCount && (
                    <div className={isSingleDimUnit && !billingMode ? 'col-6' : billingMode && isSingleDimUnit ? 'col-4' : billingMode ? 'col-3' : 'col-4'}>
                      <div
                        className={`qm-hud-tile h-100 d-flex flex-column justify-content-center ${activeField === 'length' ? 'is-active' : ''}`}
                        onClick={() => setActiveField('length')}
                      >
                        <div className="qm-hud-label">LENGTH ({unit === 'SQM' || unit === 'RMT' ? 'M' : 'FT'})</div>
                        <div className="qm-hud-value mt-0.5 text-truncate">
                          {length || <span className="opacity-25">0.00</span>}
                        </div>
                      </div>
                    </div>
                  )}

                  {!isSingleDimUnit && (
                    <div className={billingMode ? 'col-3' : 'col-4'}>
                      <div
                        className={`qm-hud-tile h-100 d-flex flex-column justify-content-center ${activeField === 'height' ? 'is-active' : ''}`}
                        onClick={() => setActiveField('height')}
                      >
                        <div className="qm-hud-label">HT / WIDTH</div>
                        <div className="qm-hud-value mt-0.5 text-truncate">
                          {height || <span className="opacity-25">0.00</span>}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className={hideLengthForCount && !billingMode ? 'col-12' : hideLengthForCount && billingMode ? 'col-6' : isSingleDimUnit && !billingMode ? 'col-6' : isSingleDimUnit && billingMode ? 'col-4' : billingMode ? 'col-3' : 'col-4'}>
                    <div
                      className={`qm-hud-tile h-100 d-flex flex-column justify-content-center ${activeField === 'quantity' ? 'is-active' : ''}`}
                      onClick={() => setActiveField('quantity')}
                    >
                      <div className="qm-hud-label">QTY (NOS)</div>
                      <div className="qm-hud-value mt-0.5 text-truncate">{quantity || '1'}</div>
                    </div>
                  </div>

                  {billingMode && (
                    <div className={hideLengthForCount ? 'col-6' : isSingleDimUnit ? 'col-4' : 'col-3'}>
                      <div
                        className={`qm-hud-tile h-100 d-flex flex-column justify-content-center ${activeField === 'rate' ? 'is-active' : ''}`}
                        onClick={() => setActiveField('rate')}
                      >
                        <div className="qm-hud-label">RATE ({currencySymbol})</div>
                        <div className="qm-hud-value mt-0.5 text-truncate" style={{ fontSize: '20px' }}>
                          {rate || <span className="opacity-25">0</span>}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Live Formula Bar */}
                <div className="d-flex justify-content-between align-items-center mt-2 pt-2 border-top px-1">
                  <div className="extra-small text-muted font-monospace">
                    {quantity || 1}
                    {!hideLengthForCount ? ` × ${length || 0}` : ''}
                    {!isSingleDimUnit ? ` × ${height || 0}` : ''}
                  </div>
                  <div className="d-flex align-items-baseline gap-1.5">
                    {billingMode && liveAmount !== 0 && (
                      <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle font-monospace me-1">
                        {formatCurrency(liveAmount, currencySymbol)}
                      </span>
                    )}
                    <span className={`extra-small fw-bold ${isLess ? 'text-danger' : 'text-primary'}`}>
                      {isLess ? 'DEDUCT:' : 'TOTAL:'}
                    </span>
                    <span className={`fs-5 fw-bolder font-monospace ${isLess ? 'text-danger' : 'text-success'}`}>
                      {isLess ? '−' : ''}{liveTotal.toFixed(2)}
                    </span>
                    <span className="extra-small text-muted">{unit}</span>
                  </div>
                </div>
              </div>

              {/* BOTTOM KEYPAD & INCH CONVERTER */}
              <div className="border-top px-2.5 pt-2 flex-shrink-0 qm-bar" style={{ paddingBottom: 'max(14px, env(safe-area-inset-bottom, 14px))' }}>
                {!hideLengthForCount && (
                  <div className="d-flex gap-1 overflow-x-auto mb-2 pb-0.5" style={{ scrollbarWidth: 'none' }}>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((inch) => (
                      <button
                        key={inch}
                        type="button"
                        className="qm-chip"
                        onClick={() => handleApplyInches(inch)}
                        title={`Add ${inch}" decimal feet`}
                      >
                        {inch}&quot;
                      </button>
                    ))}
                    <button type="button" className="qm-chip qm-chip--frac" onClick={() => handleKeypadPress('+0.25')}>+¼&quot;</button>
                    <button type="button" className="qm-chip qm-chip--frac" onClick={() => handleKeypadPress('+0.5')}>+½&quot;</button>
                    <button type="button" className="qm-chip qm-chip--frac" onClick={() => handleKeypadPress('+0.75')}>+¾&quot;</button>
                  </div>
                )}

                <div className="row g-1.5 mb-2">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'BACKSPACE'].map((k) => (
                    <div className="col-4" key={k}>
                      <button
                        type="button"
                        className={`btn w-100 d-flex align-items-center justify-content-center qm-key-btn ${k === 'BACKSPACE' ? 'qm-key-btn--backspace' : ''}`}
                        onClick={() => handleKeypadPress(k)}
                      >
                        {k === 'BACKSPACE' ? <i className="bi bi-backspace-fill fs-5" /> : k}
                      </button>
                    </div>
                  ))}
                </div>

                <div className="d-flex align-items-center gap-1.5">
                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm fw-bold px-2.5 d-flex align-items-center gap-1"
                    style={{ height: '46px', borderRadius: '12px' }}
                    onClick={handleUndoLastItem}
                    disabled={currentAreaItems.length === 0}
                    title="Undo last saved item"
                  >
                    <i className="bi bi-arrow-counterclockwise" />
                    <span className="extra-small">UNDO</span>
                  </button>

                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm fw-bold px-2.5"
                    style={{ height: '46px', borderRadius: '12px' }}
                    onClick={() => handleKeypadPress('CLEAR')}
                    title="Clear active field"
                  >
                    CLR
                  </button>

                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm fw-bold px-2.5"
                    style={{ height: '46px', borderRadius: '12px' }}
                    onClick={handleNextField}
                    title="Jump to next input (Enter / Tab)"
                  >
                    NEXT &rarr;
                  </button>

                  <button
                    type="button"
                    className={`btn flex-grow-1 fw-bolder text-uppercase d-flex align-items-center justify-content-center gap-1.5 shadow-sm ${
                      editingItemId ? 'btn-primary' : 'btn-success'
                    }`}
                    style={{ height: '46px', borderRadius: '12px', fontSize: '14px' }}
                    onClick={handleSaveAndNext}
                  >
                    <i className={`bi ${editingItemId ? 'bi-check-lg' : 'bi-check2-circle'} fs-5`} />
                    <span>{editingItemId ? 'UPDATE ROW' : 'SAVE & NEXT'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT PANE: DESKTOP LIVE VIEW OR MOBILE ACTIVE TAB */}
          <div className={`col-12 col-lg-7 col-xl-8 h-100 p-0 d-flex flex-column ${mobileTab === 'measure' ? 'd-none d-lg-flex' : ''}`}>
            {/* Desktop Split-View Sub-Switcher */}
            <div className="d-none d-lg-flex align-items-center justify-content-between mb-2">
              <div className="btn-group btn-group-sm shadow-2xs">
                <button
                  type="button"
                  className={`btn fw-bold px-3 ${desktopRightTab === 'items' ? 'btn-primary' : 'btn-outline-secondary'}`}
                  onClick={() => setDesktopRightTab('items')}
                >
                  <i className="bi bi-list-check me-1" />
                  Sheet Rows ({currentAreaItems.length})
                </button>
                <button
                  type="button"
                  className={`btn fw-bold px-3 ${desktopRightTab === 'rooms' ? 'btn-primary' : 'btn-outline-secondary'}`}
                  onClick={() => setDesktopRightTab('rooms')}
                >
                  <i className="bi bi-door-open me-1" />
                  All Areas ({areas.length})
                </button>
                <button
                  type="button"
                  className={`btn fw-bold px-3 ${desktopRightTab === 'tools' ? 'btn-primary' : 'btn-outline-secondary'}`}
                  onClick={() => setDesktopRightTab('tools')}
                >
                  <i className="bi bi-sliders me-1" />
                  Cutouts &amp; Area Tools
                </button>
              </div>
              <span className="extra-small text-muted">
                Tip: Tap any row to edit • Keys <code>0-9</code>, <code>Enter</code>, <code>Esc</code> supported
              </span>
            </div>

            <div className="flex-grow-1 overflow-hidden">
              {/* Mobile view follows mobileTab; Desktop follows desktopRightTab */}
              <div className="h-100 d-lg-none">
                {mobileTab === 'items' && renderItemsLedger()}
                {mobileTab === 'rooms' && renderRoomsManager()}
                {mobileTab === 'tools' && renderToolsDrawer()}
              </div>
              <div className="h-100 d-none d-lg-block">
                {desktopRightTab === 'items' && renderItemsLedger()}
                {desktopRightTab === 'rooms' && renderRoomsManager()}
                {desktopRightTab === 'tools' && renderToolsDrawer()}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── DESCRIPTION / CUSTOM REMARK DRAWER ── */}
      {showRemarkModal && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex flex-column justify-content-end p-0"
          style={{ zIndex: 12000, background: 'rgba(10, 15, 28, 0.65)', backdropFilter: 'blur(5px)' }}
          onClick={() => setShowRemarkModal(false)}
        >
          <div
            className="w-100 shadow-lg d-flex flex-column qm-card mx-auto"
            style={{ maxWidth: '720px', maxHeight: '78vh', borderRadius: '20px 20px 0 0', overflow: 'hidden' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-3 border-bottom d-flex align-items-center justify-content-between qm-bar">
              <div>
                <h6 className="fw-bolder mb-0 d-flex align-items-center gap-1.5">
                  <i className="bi bi-tag-fill text-primary" />
                  <span>Select or Type Remark / Description</span>
                </h6>
                <p className="extra-small text-muted mb-0">Synced with Measurement Sheet options</p>
              </div>
              <button type="button" className="btn-close" onClick={() => setShowRemarkModal(false)} />
            </div>

            <div className="p-2.5 border-bottom qm-bar d-flex gap-2">
              <div className="position-relative flex-grow-1">
                <i className="bi bi-search position-absolute top-50 start-0 translate-middle-y ms-2.5 text-muted" />
                <input
                  type="text"
                  className="form-control form-control-sm ps-5 rounded-pill"
                  placeholder="Filter presets OR type custom remark..."
                  value={remarkSearchQuery}
                  onChange={(e) => setRemarkSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && remarkSearchQuery.trim()) {
                      setRemark(remarkSearchQuery.trim());
                      setShowRemarkModal(false);
                      setRemarkSearchQuery('');
                    }
                  }}
                  autoFocus
                />
              </div>
              {remarkSearchQuery.trim() && (
                <button
                  type="button"
                  className="btn btn-sm btn-primary rounded-pill px-3 fw-bold text-nowrap"
                  onClick={() => {
                    setRemark(remarkSearchQuery.trim());
                    setShowRemarkModal(false);
                    setRemarkSearchQuery('');
                  }}
                >
                  Use &ldquo;{remarkSearchQuery.trim()}&rdquo;
                </button>
              )}
            </div>

            <div className="flex-grow-1 overflow-auto p-3 d-flex flex-column gap-3">
              {Object.entries(CATEGORIZED_REMARKS).map(([category, list]) => {
                const filtered = list.filter(it =>
                  it !== 'Other' && (!remarkSearchQuery.trim() || it.toLowerCase().includes(remarkSearchQuery.toLowerCase()))
                );
                if (filtered.length === 0) return null;
                return (
                  <div key={category}>
                    <div className="qm-hud-label mb-1.5">{category}</div>
                    <div className="d-flex flex-wrap gap-1.5">
                      {filtered.map((it) => (
                        <button
                          key={it}
                          type="button"
                          className={`qm-chip ${remark === it ? 'is-active' : ''}`}
                          onClick={() => {
                            playClickSound(1050);
                            setRemark(it);
                            setShowRemarkModal(false);
                            setRemarkSearchQuery('');
                          }}
                        >
                          {it}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}

              <div>
                <div className="qm-hud-label mb-1.5 text-danger">Openings &amp; Standard Deductions (−LESS)</div>
                <div className="d-flex flex-wrap gap-1.5">
                  {ARCHITECTURAL_CUTOUTS.map((cut) => (
                    <button
                      key={cut.label}
                      type="button"
                      className="qm-chip"
                      onClick={() => {
                        handleApplyCutoutPreset(cut);
                        setShowRemarkModal(false);
                        setRemarkSearchQuery('');
                      }}
                    >
                      <span className="text-danger fw-bold me-1">−</span>{cut.remark} ({cut.area})
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── SECTION BREAK MODAL ── */}
      {showSectionBreakModal && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
          style={{ zIndex: 12500, background: 'rgba(10, 15, 28, 0.65)', backdropFilter: 'blur(5px)' }}
          onClick={() => setShowSectionBreakModal(false)}
        >
          <div className="p-4 qm-card shadow-lg" style={{ maxWidth: '420px', width: '100%' }} onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <div className="fw-bold d-flex align-items-center gap-2">
                <i className="bi bi-layout-split text-warning fs-5" />
                <span>INSERT SECTION BREAK</span>
              </div>
              <button type="button" className="btn-close" onClick={() => setShowSectionBreakModal(false)} />
            </div>
            <p className="extra-small text-muted mb-3">
              Add a named divider row inside this area (e.g. French Window, Main Door, Lobby).
            </p>
            <input
              type="text"
              className="form-control form-control-sm mb-2.5"
              placeholder="e.g. French Window (Balcony)"
              value={newSectionTitle}
              onChange={(e) => setNewSectionTitle(e.target.value)}
              autoFocus
            />
            <div className="d-flex flex-wrap gap-1.5 mb-3">
              {['Window 1 (French)', 'Main Door', 'Wardrobe Wall', 'Balcony Deck'].map((s) => (
                <button key={s} type="button" className="qm-chip" onClick={() => setNewSectionTitle(s)}>
                  {s}
                </button>
              ))}
            </div>
            <div className="d-flex gap-2">
              <button type="button" className="btn btn-sm btn-outline-secondary flex-fill rounded-pill" onClick={() => setShowSectionBreakModal(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-sm btn-warning flex-fill rounded-pill fw-bold text-dark"
                onClick={() => {
                  if (!newSectionTitle.trim()) return;
                  const title = newSectionTitle.trim();
                  setCurrentSection(title);
                  const breakItem = createEmptyItem(unit);
                  breakItem.remark = `══ SECTION: ${title.toUpperCase()} ══`;
                  breakItem.quantity = '0';
                  breakItem.length = '0';
                  breakItem.height = '0';
                  breakItem.section = title;
                  breakItem.isSectionHeader = true;
                  const updatedAreas = areas.map(a =>
                    a.id === activeArea?.id ? { ...a, items: [...(a.items || []), breakItem] } : a
                  );
                  onUpdateProjectData(prev => ({ ...prev, areas: updatedAreas }));
                  setNewSectionTitle('');
                  setShowSectionBreakModal(false);
                }}
              >
                Insert Section
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
