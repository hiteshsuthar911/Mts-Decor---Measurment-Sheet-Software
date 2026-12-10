import React, { useState, useMemo, useEffect } from 'react';
import { WORK_CATEGORIES, CATEGORIZED_WORK_TYPES, COMMON_ROOM_AREAS, UNIT_OPTIONS, CATEGORIZED_REMARKS, detectUnitForCategory } from '../data/categories';
import LineItemRow from './LineItemRow';
import MobileLineItemCard from './MobileLineItemCard';
import InBetweenPasteRow from './InBetweenPasteRow';
import { calculateAreaTotals, formatNumber, formatCurrency } from '../utils/calculations';
import { createEmptyItem } from '../data/sampleData';
import { compressSitePhoto } from '../utils/imageCompress';
import MultiFloorReplicateModal, { parseFloorNumber, formatFloorName } from './MultiFloorReplicateModal';

// Module-level caches to avoid hundreds of synchronous localStorage reads on mount/re-renders
let cachedCustomCategories = null;
function getCachedCustomCategories() {
  if (cachedCustomCategories !== null) return cachedCustomCategories;
  try {
    const saved = localStorage.getItem('mts_custom_work_categories');
    cachedCustomCategories = saved ? JSON.parse(saved) : [];
  } catch {
    cachedCustomCategories = [];
  }
  return cachedCustomCategories;
}

let cachedCustomRooms = null;
function getCachedCustomRooms() {
  if (cachedCustomRooms !== null) return cachedCustomRooms;
  try {
    const saved = localStorage.getItem('mts_custom_rooms');
    cachedCustomRooms = saved ? JSON.parse(saved) : [];
  } catch {
    cachedCustomRooms = [];
  }
  return cachedCustomRooms;
}

function saveCachedCustomRooms(rooms) {
  cachedCustomRooms = rooms;
  try {
    localStorage.setItem('mts_custom_rooms', JSON.stringify(rooms));
  } catch {}
}

function AreaBlock({
  area = {},
  index = 0,
  totalAreas = 1,
  sheetPageNumber,
  billingMode,
  currencySymbol = '₹',
  onChangeArea,
  onDeleteArea,
  onDuplicateArea,
  onMoveArea,
  readOnly,
  clipboardItems = [],
  onCopyItems,
  onClearClipboard,
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showReplicateModal, setShowReplicateModal] = useState(false);
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const [selectedItemIds, setSelectedItemIds] = useState([]);
  const [highlightedItemIds, setHighlightedItemIds] = useState([]);
  const [mobileLayout, setMobileLayout] = useState(() => {
    try {
      return localStorage.getItem('mts_mobile_layout_mode') || 'cards';
    } catch {
      return 'cards';
    }
  });

  const toggleMobileLayout = (mode) => {
    setMobileLayout(mode);
    try {
      localStorage.setItem('mts_mobile_layout_mode', mode);
    } catch {}
  };
  const [customCategories, setCustomCategories] = useState(getCachedCustomCategories);
  const [inlineCustomMode, setInlineCustomMode] = useState(null); // 'room' | 'category' | null
  const [inlineCustomDraft, setInlineCustomDraft] = useState('');

  const allCategories = useMemo(() => {
    const list = [...WORK_CATEGORIES];
    customCategories.forEach((cat) => {
      if (!list.includes(cat)) list.push(cat);
    });
    return list;
  }, [customCategories]);

  const handleCategorySelect = (categoryName) => {
    if (!categoryName) return;
    const detectedUnit = detectUnitForCategory(categoryName);
    
    // Auto-detect unit and update items in this area
    const updatedItems = (area.items || []).map(item => ({
      ...item,
      unit: detectedUnit
    }));

    onChangeArea(area.id, {
      ...area,
      parentCategory: categoryName,
      items: updatedItems.length > 0 ? updatedItems : [createEmptyItem(detectedUnit)]
    });
  };

  const handleAddCustomCategory = (categoryName) => {
    if (!categoryName || !categoryName.trim()) return;
    const trimmed = categoryName.trim();
    if (!allCategories.includes(trimmed)) {
      const updated = [...customCategories, trimmed];
      cachedCustomCategories = updated;
      setCustomCategories(updated);
      try {
        localStorage.setItem('mts_custom_work_categories', JSON.stringify(updated));
      } catch {}
    }
    handleCategorySelect(trimmed);
  };

  const handlePromptAddCategory = () => {
    setInlineCustomDraft('');
    setInlineCustomMode('category');
  };

  const [customRooms, setCustomRooms] = useState(getCachedCustomRooms);

  const allRooms = useMemo(() => {
    const list = [...COMMON_ROOM_AREAS];
    customRooms.forEach((r) => {
      if (!list.includes(r)) {
        const otherIdx = list.indexOf('Other');
        if (otherIdx !== -1) {
          list.splice(otherIdx, 0, r);
        } else {
          list.push(r);
        }
      }
    });
    return list;
  }, [customRooms]);

  const handlePromptAddRoom = () => {
    setInlineCustomDraft('');
    setInlineCustomMode('room');
  };

  const handleApplyInlineCustom = (e) => {
    e?.preventDefault();
    const trimmed = inlineCustomDraft.trim();
    if (!trimmed) {
      setInlineCustomMode(null);
      return;
    }
    if (inlineCustomMode === 'category') {
      handleAddCustomCategory(trimmed);
    } else if (inlineCustomMode === 'room') {
      if (!allRooms.includes(trimmed)) {
        const updated = [...customRooms, trimmed];
        saveCachedCustomRooms(updated);
        setCustomRooms(updated);
      }
      handleFieldChange('room', trimmed);
    }
    setInlineCustomMode(null);
    setInlineCustomDraft('');
  };

  const totals = calculateAreaTotals(area);

  const handleAttachPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || readOnly) return;
    const existingPhotos = Array.isArray(area.photos) ? area.photos : [];
    if (existingPhotos.length >= 3) {
      alert('Maximum 3 site proof photos allowed per area.');
      return;
    }
    try {
      setCompressingPhoto(true);
      const { dataUrl, approxKB } = await compressSitePhoto(file);
      const photoObj = {
        id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        dataUrl,
        caption: area.room || area.parentCategory || 'Site Proof',
        capturedAt: new Date().toISOString(),
        sizeKB: approxKB,
      };
      onChangeArea(area.id, { ...area, photos: [...existingPhotos, photoObj] });
    } catch (err) {
      alert(err.message || 'Failed to compress site photo.');
    } finally {
      setCompressingPhoto(false);
    }
  };

  const handleUpdatePhotoCaption = (photoId, caption) => {
    const updated = (area.photos || []).map(p => (p.id === photoId ? { ...p, caption } : p));
    onChangeArea(area.id, { ...area, photos: updated });
  };

  const handleDeletePhoto = (photoId) => {
    const updated = (area.photos || []).filter(p => p.id !== photoId);
    onChangeArea(area.id, { ...area, photos: updated });
  };

  const handleFieldChange = (field, value) => {
    const updated = { ...area, [field]: value };
    onChangeArea(area.id, updated);
  };

  // Next floor auto-detection for 1-click duplication
  const nextFloorInfo = useMemo(() => {
    const items = area.items || [];
    const floorMarkers = [];
    items.forEach((it, idx) => {
      const fNum = parseFloorNumber(it.remark);
      if (fNum !== null) floorMarkers.push({ floorNum: fNum, index: idx, remark: it.remark });
    });

    if (floorMarkers.length === 0) return null;

    const highestFloor = Math.max(...floorMarkers.map((m) => m.floorNum));
    const nextFloorNum = highestFloor + 1;
    if (nextFloorNum > 18) return null;

    let template = [];
    if (floorMarkers.length >= 2) {
      const lastMarker = floorMarkers[floorMarkers.length - 1];
      template = items.slice(lastMarker.index);
    } else {
      template = items.slice(floorMarkers[0].index);
    }

    if (template.length === 0) return null;

    return {
      highestFloor,
      nextFloorNum,
      nextFloorName: formatFloorName(nextFloorNum),
      template
    };
  }, [area.items]);

  const handleQuickAddNextFloor = () => {
    if (!nextFloorInfo || !nextFloorInfo.template.length) return;
    const newItems = nextFloorInfo.template.map((orig, idx) => ({
      ...orig,
      id: `item-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      remark: idx === 0 ? nextFloorInfo.nextFloorName : (parseFloorNumber(orig.remark) ? '' : (orig.remark || ''))
    }));
    onChangeArea(area.id, {
      ...area,
      items: [...(area.items || []), ...newItems]
    });
  };

  const handleApplyReplication = (newGeneratedItems, replaceExisting = false) => {
    onChangeArea(area.id, {
      ...area,
      items: replaceExisting ? newGeneratedItems : [...(area.items || []), ...newGeneratedItems]
    });
  };

  // Line item handlers
  const handleAddItem = (isLess = false) => {
    const detectedUnit = detectUnitForCategory(area.parentCategory);
    const defaultUnit = area.items?.length > 0 ? (area.items[area.items.length - 1].unit || detectedUnit) : detectedUnit;
    const newItem = createEmptyItem(defaultUnit);
    newItem.isLess = isLess;
    if (isLess) newItem.remark = 'Deduction / Opening';
    onChangeArea(area.id, {
      ...area,
      items: [...(area.items || []), newItem]
    });
  };

  const handleChangeItem = (itemId, updatedItem) => {
    const updatedItems = (area.items || []).map(i => i.id === itemId ? updatedItem : i);
    onChangeArea(area.id, { ...area, items: updatedItems });
  };

  const handleDuplicateItem = (itemId) => {
    const targetIdx = (area.items || []).findIndex(i => i.id === itemId);
    if (targetIdx === -1) return;
    const targetItem = area.items[targetIdx];
    const cloned = {
      ...targetItem,
      id: `item-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      remark: `${targetItem.remark} (Copy)`
    };
    const newItems = [...area.items];
    newItems.splice(targetIdx + 1, 0, cloned);
    onChangeArea(area.id, { ...area, items: newItems });
  };

  const handleDeleteItem = (itemId) => {
    if ((area.items || []).length <= 1) {
      if (!confirm('This is the last line item in this area. Remove it?')) return;
    }
    const updatedItems = (area.items || []).filter(i => i.id !== itemId);
    setSelectedItemIds(prev => prev.filter(id => id !== itemId));
    onChangeArea(area.id, { ...area, items: updatedItems });
  };

  const handleMoveItem = (itemId, direction) => {
    const items = area.items || [];
    const idx = items.findIndex(i => i.id === itemId);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= items.length) return;
    const newItems = [...items];
    const [moved] = newItems.splice(idx, 1);
    newItems.splice(targetIdx, 0, moved);
    onChangeArea(area.id, { ...area, items: newItems });
  };

  // Bulk Selection Handlers
  const handleToggleSelectItem = (itemId) => {
    setSelectedItemIds(prev =>
      prev.includes(itemId) ? prev.filter(id => id !== itemId) : [...prev, itemId]
    );
  };

  const allSelected = (area.items || []).length > 0 && selectedItemIds.length === (area.items || []).length;

  const handleToggleSelectAll = () => {
    if (allSelected) {
      setSelectedItemIds([]);
    } else {
      setSelectedItemIds((area.items || []).map(i => i.id));
    }
  };

  const handleBulkSetUnit = (unit) => {
    if (!selectedItemIds.length) return;
    const updatedItems = (area.items || []).map(i =>
      selectedItemIds.includes(i.id) ? { ...i, unit } : i
    );
    onChangeArea(area.id, { ...area, items: updatedItems });
  };

  const handleBulkSetRemark = (remark) => {
    if (!selectedItemIds.length) return;
    const updatedItems = (area.items || []).map(i =>
      selectedItemIds.includes(i.id) ? { ...i, remark } : i
    );
    onChangeArea(area.id, { ...area, items: updatedItems });
  };

  const handleBulkSetRate = (rate) => {
    if (!selectedItemIds.length) return;
    const updatedItems = (area.items || []).map(i =>
      selectedItemIds.includes(i.id) ? { ...i, rate } : i
    );
    onChangeArea(area.id, { ...area, items: updatedItems });
  };

  const handleBulkDelete = () => {
    if (!selectedItemIds.length) return;
    if (!confirm(`Delete ${selectedItemIds.length} selected line item(s)?`)) return;
    const updatedItems = (area.items || []).filter(i => !selectedItemIds.includes(i.id));
    setSelectedItemIds([]);
    onChangeArea(area.id, { ...area, items: updatedItems });
  };

  const handleCopySingleItem = (item) => {
    if (onCopyItems) {
      onCopyItems([item], area.room || `Area #${index + 1}`);
    }
  };

  const handleBulkCopy = () => {
    if (!selectedItemIds.length) return;
    const itemsToCopy = (area.items || []).filter(i => selectedItemIds.includes(i.id));
    if (onCopyItems) {
      onCopyItems(itemsToCopy, area.room || `Area #${index + 1}`);
      setSelectedItemIds([]);
    }
  };

  const handlePasteAt = (insertIndex) => {
    if (!clipboardItems || !clipboardItems.length) return;
    const clonedItems = clipboardItems.map(orig => ({
      ...orig,
      id: `item-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`
    }));
    const newItems = [...(area.items || [])];
    newItems.splice(insertIndex, 0, ...clonedItems);
    onChangeArea(area.id, { ...area, items: newItems });
    const newIds = clonedItems.map(c => c.id);
    setHighlightedItemIds(newIds);
    setTimeout(() => {
      setHighlightedItemIds([]);
    }, 2000);
  };

  const handleInsertBlankRowAt = (insertIndex) => {
    const defaultUnit = area.items?.length > 0 ? area.items[0].unit : 'SFT';
    const newItem = createEmptyItem(defaultUnit);
    const newItems = [...(area.items || [])];
    newItems.splice(insertIndex, 0, newItem);
    onChangeArea(area.id, { ...area, items: newItems });
    setHighlightedItemIds([newItem.id]);
    setTimeout(() => {
      setHighlightedItemIds([]);
    }, 2000);
  };

  // Keyboard shortcut: Ctrl+C / Cmd+C copies selected items to clipboard (only active when items are selected)
  useEffect(() => {
    if (!selectedItemIds || selectedItemIds.length === 0) return;

    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        const activeTag = document.activeElement?.tagName;
        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
          const selection = window.getSelection()?.toString();
          if (selection) return;
        }
        e.preventDefault();
        handleBulkCopy();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedItemIds, area.items, area.room]);

  // Area title for display
  const areaTitle = [area.floor, area.flat, area.room]
    .filter(Boolean)
    .join(' · ') || 'Untitled Area';
  const categoryLabel = area.parentCategory === 'Other'
    ? (area.customParentCategory || 'Other')
    : (area.parentCategory || 'General Work');

  const colSpan = billingMode ? 11 : 9;

  return (
    <div id={`area-block-${area.id}`} className="ent-area-block">

      {/* ─── Compact Enterprise Area Header Bar ─────────── */}
      {/* ─── Enterprise Area Header Bar ─────────── */}
      <div className="ent-area-header">
        {/* Top Header Row (Badges on left, Actions on right in mobile; flattened on desktop) */}
        <div className="ent-area-top-row">
          <div className="d-flex align-items-center gap-1.5 flex-shrink-0">
            <span className="ent-area-id-badge">
              <i className="bi bi-grid-3x3 me-1" />
              AREA #{index + 1}
            </span>

            {sheetPageNumber && (
              <span className="ent-area-page-tag d-none d-sm-inline-flex">
                Sheet {sheetPageNumber}
              </span>
            )}
          </div>

          {/* Right: Actions */}
          <div className="ent-area-actions">
            {/* Page break toggle - clean, subtle button */}
            <button
              type="button"
              className={`ent-hdr-btn ${area.startNewPage ? 'ent-hdr-btn--active' : ''}`}
              disabled={readOnly}
              onClick={() => handleFieldChange('startNewPage', !area.startNewPage)}
              title={area.startNewPage ? 'Starts on new sheet page' : 'Click to start this area on a new page'}
            >
              <i className="bi bi-file-earmark-break" />
              <span className="d-none d-xl-inline">{area.startNewPage ? 'Break Active' : 'Break'}</span>
            </button>

            <button
              type="button"
              className="ent-hdr-btn"
              disabled={index === 0 || readOnly}
              onClick={() => onMoveArea(area.id, -1)}
              title="Move Area Up"
            >
              <i className="bi bi-arrow-up" />
            </button>
            <button
              type="button"
              className="ent-hdr-btn"
              disabled={index === totalAreas - 1 || readOnly}
              onClick={() => onMoveArea(area.id, 1)}
              title="Move Area Down"
            >
              <i className="bi bi-arrow-down" />
            </button>
            <button
              type="button"
              className="ent-hdr-btn ent-hdr-btn--clone"
              disabled={readOnly}
              onClick={() => onDuplicateArea(area.id)}
              title="Clone Area"
            >
              <i className="bi bi-copy" />
              <span className="d-none d-sm-inline">Clone</span>
            </button>
            <button
              type="button"
              className="ent-hdr-btn ent-hdr-btn--danger"
              disabled={readOnly}
              onClick={() => onDeleteArea(area.id)}
              title="Delete Area"
            >
              <i className="bi bi-trash3" />
            </button>
            <button
              type="button"
              className="ent-hdr-btn ent-hdr-btn--collapse"
              onClick={() => setIsCollapsed(!isCollapsed)}
              title={isCollapsed ? 'Expand Area Table' : 'Collapse Area Table'}
            >
              <i className={`bi ${isCollapsed ? 'bi-chevron-down' : 'bi-chevron-up'}`} />
            </button>
          </div>
        </div>

        {/* Area Controls (Room, Category, Floor, Unit) */}
        <div className="ent-area-controls">
          {/* Description / Room Dropdown */}
          <div className="ent-meta-item ent-meta-item--room">
            <select
              className="ent-meta-select ent-meta-select-room"
              value={area.room || ''}
              disabled={readOnly}
              onChange={(e) => {
                if (e.target.value === '__ADD_NEW__') {
                  handlePromptAddRoom();
                } else {
                  handleFieldChange('room', e.target.value);
                }
              }}
              title="Select Room / Area Description"
            >
              <option value="" disabled>Select Room / Description...</option>
              {area.room && !allRooms.includes(area.room) && (
                <option value={area.room}>{area.room} (Custom)</option>
              )}
              {allRooms.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
              <option value="__ADD_NEW__">+ Custom Room...</option>
            </select>
          </div>

          {/* Work Category Dropdown */}
          <div className="ent-meta-item ent-meta-item--cat">
            <select
              className="ent-meta-select ent-meta-select-cat"
              value={allCategories.find(c => c.toLowerCase() === (area.parentCategory || '').toLowerCase()) || area.parentCategory || 'Floor Tiles'}
              disabled={readOnly}
              onChange={(e) => {
                if (e.target.value === '__ADD_NEW__') {
                  handlePromptAddCategory();
                } else {
                  handleCategorySelect(e.target.value);
                }
              }}
              title="Select Work Category (unit auto-detects RFT, NOS, SFT)"
            >
              <option value="" disabled>Category...</option>
              {area.parentCategory && !allCategories.some(c => c.toLowerCase() === area.parentCategory.toLowerCase()) && (
                <option value={area.parentCategory}>{area.parentCategory} (Custom)</option>
              )}
              {Object.entries(CATEGORIZED_WORK_TYPES).map(([groupTitle, catList]) => (
                <optgroup key={groupTitle} label={groupTitle}>
                  {catList.map((catKey) => (
                    <option key={catKey} value={catKey}>{catKey}</option>
                  ))}
                </optgroup>
              ))}
              {customCategories.length > 0 && (
                <optgroup label="Custom Categories">
                  {customCategories.map((catKey) => (
                    <option key={catKey} value={catKey}>{catKey}</option>
                  ))}
                </optgroup>
              )}
              <option value="__ADD_NEW__">+ Custom Category...</option>
            </select>
          </div>

          {/* Floor Input */}
          <div className="ent-meta-chip">
            <span className="ent-meta-lbl">FLR:</span>
            <input
              type="text"
              className="ent-meta-input"
              style={{ width: '48px' }}
              placeholder="8th"
              value={area.floor || ''}
              disabled={readOnly}
              onChange={(e) => handleFieldChange('floor', e.target.value)}
              title="Floor Number (e.g. 8th, Ground)"
            />
          </div>

          {/* Flat Input */}
          <div className="ent-meta-chip">
            <span className="ent-meta-lbl">UNIT:</span>
            <input
              type="text"
              className="ent-meta-input"
              style={{ width: '52px' }}
              placeholder="801"
              value={area.flat || ''}
              disabled={readOnly}
              onChange={(e) => handleFieldChange('flat', e.target.value)}
              title="Flat / Unit Number (e.g. 801, A-102)"
            />
          </div>
        </div>
      </div>

      {/* Inline Add Custom Room / Category Prompt Row (replaces browser alert/prompt) */}
      {!isCollapsed && inlineCustomMode && (
        <form
          onSubmit={handleApplyInlineCustom}
          className="px-3 py-2 border-bottom d-flex flex-wrap gap-2 align-items-center"
          style={{ backgroundColor: 'var(--mts-accent-soft)', borderColor: 'var(--mts-accent-border)' }}
        >
          <span className="fw-bold" style={{ fontSize: '11px', color: 'var(--mts-accent)' }}>
            {inlineCustomMode === 'room' ? 'New Custom Room / Area:' : 'New Custom Work Category:'}
          </span>
          <input
            type="text"
            autoFocus
            className="form-control form-control-sm"
            style={{ fontSize: '12px', maxWidth: '280px' }}
            placeholder={inlineCustomMode === 'room' ? 'e.g. Master Bathroom Niche, Foyer' : 'e.g. Italian Marble Dado, Acoustic Panel'}
            value={inlineCustomDraft}
            onChange={(e) => setInlineCustomDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setInlineCustomMode(null);
                setInlineCustomDraft('');
              }
            }}
          />
          <button type="submit" className="btn btn-primary btn-xs px-2 py-1 fw-bold">
            Apply
          </button>
          <button
            type="button"
            className="btn btn-light border btn-xs px-2 py-1"
            onClick={() => { setInlineCustomMode(null); setInlineCustomDraft(''); }}
          >
            Cancel
          </button>
        </form>
      )}

      {/* Custom Name Prompt Row if 'Other' selected */}
      {!isCollapsed && (area.room === 'Other' || area.parentCategory === 'Other') && (
        <div className="px-3 py-1.5 bg-light border-bottom d-flex gap-2 align-items-center">
          {area.room === 'Other' && (
            <input
              type="text"
              className="form-control form-control-sm"
              style={{ fontSize: '11px', maxWidth: '240px' }}
              placeholder="Enter Custom Room / Area Name"
              value={area.customRoom || ''}
              onChange={(e) => handleFieldChange('customRoom', e.target.value)}
            />
          )}
          {area.parentCategory === 'Other' && (
            <input
              type="text"
              className="form-control form-control-sm"
              style={{ fontSize: '11px', maxWidth: '240px' }}
              placeholder="Enter Custom Work Category"
              value={area.customParentCategory || ''}
              onChange={(e) => handleFieldChange('customParentCategory', e.target.value)}
            />
          )}
        </div>
      )}

      {/* ─── Area Body (Table Grid & Subtotals) ─────────── */}
      {!isCollapsed && (
        <>

          {/* ─── Bulk Selection Toolbar ───────────────── */}
          {selectedItemIds.length > 0 && (
            <div className="ent-bulk-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className="ent-bulk-badge">
                  <i className="bi bi-check2-square" />
                  {selectedItemIds.length} item{selectedItemIds.length > 1 ? 's' : ''} selected
                </span>
              </div>
              <div className="ent-bulk-controls">
                {/* Batch Set Unit */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ fontSize: '10px', fontWeight: 700, color: '#374151', textTransform: 'uppercase' }}>Unit:</span>
                  <select
                    className="ent-field-select"
                    style={{ width: '100px', fontSize: '11px', padding: '3px 6px' }}
                    onChange={(e) => {
                      if (e.target.value) {
                        handleBulkSetUnit(e.target.value);
                        e.target.value = '';
                      }
                    }}
                    defaultValue=""
                  >
                    <option value="" disabled>Apply...</option>
                    {UNIT_OPTIONS.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.value}</option>
                    ))}
                  </select>
                </div>

                {/* Batch Set Remark */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ fontSize: '10px', fontWeight: 700, color: '#374151', textTransform: 'uppercase' }}>Remark:</span>
                  <select
                    className="ent-field-select"
                    style={{ width: '140px', fontSize: '11px', padding: '3px 6px' }}
                    onChange={(e) => {
                      if (e.target.value) {
                        handleBulkSetRemark(e.target.value);
                        e.target.value = '';
                      }
                    }}
                    defaultValue=""
                  >
                    <option value="" disabled>Apply...</option>
                    {Object.entries(CATEGORIZED_REMARKS).map(([grp, list]) => (
                      <optgroup key={grp} label={grp}>
                        {list.map(r => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                {/* Batch Set Rate */}
                {billingMode && (
                  <button
                    type="button"
                    className="ent-add-btn ent-add-btn--primary"
                    onClick={() => {
                      const r = window.prompt(`Rate (${currencySymbol}) for ${selectedItemIds.length} items:`);
                      if (r !== null && !isNaN(parseFloat(r))) handleBulkSetRate(parseFloat(r));
                    }}
                  >
                    <i className="bi bi-tag" /> Set Rate
                  </button>
                )}

                {/* Bulk Copy */}
                <button
                  type="button"
                  className="ent-add-btn ent-add-btn--primary"
                  onClick={handleBulkCopy}
                  title="Copy selected rows to clipboard to paste anywhere in-between"
                >
                  <i className="bi bi-clipboard-plus" /> Copy ({selectedItemIds.length})
                </button>

                {/* Bulk Delete */}
                <button
                  type="button"
                  className="ent-add-btn ent-add-btn--danger"
                  onClick={handleBulkDelete}
                >
                  <i className="bi bi-trash3" /> Delete ({selectedItemIds.length})
                </button>

                <button
                  type="button"
                  className="ent-add-btn ent-add-btn--primary"
                  onClick={() => setSelectedItemIds([])}
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {/* ─── Mobile View Switcher Bar (Mobile Only) ─── */}
          <div className="d-flex d-md-none align-items-center justify-content-between px-2.5 py-2 bg-light border-bottom">
            <div className="d-flex align-items-center gap-1.5">
              <span className="badge bg-secondary-subtle text-dark border extra-small fw-bold">
                {area.items?.length || 0} ITEMS
              </span>
              <span className="extra-small text-muted fw-bold">
                NET: <span className="text-primary">{formatNumber(totals.netArea)}</span> {area.items?.[0]?.unit || 'SFT'}
              </span>
            </div>

            <div className="btn-group btn-group-sm bg-white p-0.5 rounded-pill border shadow-2xs">
              <button
                type="button"
                className={`btn btn-xs rounded-pill px-2.5 py-1 fw-bold ${
                  mobileLayout === 'cards' ? 'btn-primary text-white' : 'btn-light text-dark'
                }`}
                onClick={() => toggleMobileLayout('cards')}
                style={{ fontSize: '11px' }}
                title="Mobile Touch Card View (No horizontal scrolling)"
              >
                <i className="bi bi-card-text me-1" />
                Cards
              </button>
              <button
                type="button"
                className={`btn btn-xs rounded-pill px-2.5 py-1 fw-bold ${
                  mobileLayout === 'table' ? 'btn-primary text-white' : 'btn-light text-dark'
                }`}
                onClick={() => toggleMobileLayout('table')}
                style={{ fontSize: '11px' }}
                title="Spreadsheet Table View"
              >
                <i className="bi bi-table me-1" />
                Table
              </button>
            </div>
          </div>

          {/* ─── Mobile Cards View (Rendered on mobile when cards mode active) ─── */}
          {mobileLayout === 'cards' && (
            <div className="d-md-none p-2 bg-light">
              {(area.items || []).map((item, itemIdx) => (
                <React.Fragment key={item.id}>
                  <MobileLineItemCard
                    item={item}
                    index={itemIdx}
                    totalItems={area.items?.length || 0}
                    billingMode={billingMode}
                    currencySymbol={currencySymbol}
                    onChangeItem={handleChangeItem}
                    onDuplicateItem={handleDuplicateItem}
                    onCopyItem={handleCopySingleItem}
                    onDeleteItem={handleDeleteItem}
                    onMoveItemUp={() => handleMoveItem(item.id, 'up')}
                    onMoveItemDown={() => handleMoveItem(item.id, 'down')}
                  />
                  {clipboardItems?.length > 0 && (
                    <div className="text-center my-1.5">
                      <button
                        type="button"
                        className="btn btn-xs btn-outline-primary rounded-pill px-2.5 py-0.5 fw-bold extra-small shadow-2xs"
                        onClick={() => handlePasteAt(itemIdx + 1)}
                      >
                        <i className="bi bi-clipboard-check me-1" /> Paste {clipboardItems.length} here
                      </button>
                    </div>
                  )}
                </React.Fragment>
              ))}

              {(!area.items || area.items.length === 0) && (
                <div className="text-center py-4 px-3 bg-white border rounded-3 my-2 shadow-xs">
                  <i className="bi bi-rulers fs-2 text-muted mb-2 d-block" />
                  <div className="fw-bold small text-dark mb-1">No measurement rows in this room</div>
                  <div className="extra-small text-muted mb-3">Add items below or use the field keypad</div>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary fw-bold px-3 py-1.5 rounded-pill shadow-xs"
                    onClick={() => handleAddItem(false)}
                  >
                    <i className="bi bi-plus-lg me-1" /> Add First Row
                  </button>
                </div>
              )}

              {/* Mobile Quick Add Buttons */}
              <div className="d-flex gap-2 my-2.5">
                <button
                  type="button"
                  className="btn btn-primary btn-sm flex-grow-1 fw-bold py-2 rounded-3 shadow-xs d-flex align-items-center justify-content-center gap-1.5"
                  onClick={() => handleAddItem(false)}
                >
                  <i className="bi bi-plus-circle-fill" />
                  <span>ADD ROW (+ ADD)</span>
                </button>
                <button
                  type="button"
                  className="btn btn-outline-danger btn-sm fw-bold py-2 px-3 rounded-3 d-flex align-items-center gap-1"
                  onClick={() => handleAddItem(true)}
                  title="Add Deduction Row (Door, Window, Cutout)"
                >
                  <i className="bi bi-dash-circle-fill" />
                  <span>DEDUCT (− LESS)</span>
                </button>
              </div>
            </div>
          )}

          {/* ─── Mobile Swipe Hint (When table is active on mobile) ─── */}
          <div className={`ent-swipe-hint ${mobileLayout === 'cards' ? 'd-none d-md-flex' : ''}`}>
            <span><i className="bi bi-arrow-left-right" style={{ color: '#2563eb' }} /> Swipe horizontally to view all columns</span>
            <span style={{ background: '#e2e8f0', borderRadius: '3px', padding: '2px 7px', fontSize: '10px', fontWeight: 700 }}>
              {area.items?.length || 0} rows
            </span>
          </div>

          {/* ─── Data Grid Table (Always on desktop; on mobile when table layout chosen) ─── */}
          <div className={`table-responsive ${mobileLayout === 'cards' ? 'd-none d-md-block' : ''}`} style={{ overflowX: 'auto' }}>
            <table className={`xls-grid-table ${billingMode ? 'billing-active' : ''}`}>
              <thead className="xls-grid-thead">
                <tr>
                  <th className="th-center th-rn">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                      <input
                        type="checkbox"
                        className="xls-checkbox"
                        checked={allSelected}
                        onChange={handleToggleSelectAll}
                        title="Select / Deselect All"
                      />
                      <span>SR.</span>
                    </div>
                  </th>
                  <th className="th-center" style={{ width: '80px' }}>TYPE</th>
                  <th>REMARK / DESCRIPTION</th>
                  <th style={{ width: '105px' }}>UNIT</th>
                  <th className="th-center" style={{ width: '90px' }}>QTY</th>
                  <th className="th-right" style={{ width: '100px' }}>LENGTH</th>
                  <th className="th-right" style={{ width: '100px' }}>HT / WIDTH</th>
                  <th className="th-right" style={{ width: '130px', borderLeft: '2px solid #bfdbfe' }}>TOTAL</th>
                  {billingMode && (
                    <>
                      <th className="th-right" style={{ width: '105px' }}>RATE</th>
                      <th className="th-right" style={{ width: '130px', borderLeft: '2px solid #fde68a' }}>AMOUNT</th>
                    </>
                  )}
                  <th className="th-center" style={{ width: '124px', borderLeft: '2px solid #c8d3de' }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {/* Top in-between dropzone (index 0) */}
                {area.items?.length > 0 && (
                  <InBetweenPasteRow
                    insertIndex={0}
                    colSpan={colSpan}
                    clipboardCount={clipboardItems?.length || 0}
                    onPaste={handlePasteAt}
                    onInsertBlank={handleInsertBlankRowAt}
                    disabled={readOnly}
                  />
                )}

                {(area.items || []).map((item, itemIdx) => (
                  <React.Fragment key={item.id}>
                    <LineItemRow
                      item={item}
                      index={itemIdx}
                      totalItems={area.items?.length || 0}
                      billingMode={billingMode}
                      currencySymbol={currencySymbol}
                      isSelected={selectedItemIds.includes(item.id)}
                      isJustPasted={highlightedItemIds.includes(item.id)}
                      canPaste={!readOnly && (clipboardItems?.length > 0)}
                      onPasteBelow={() => handlePasteAt(itemIdx + 1)}
                      onToggleSelect={handleToggleSelectItem}
                      onChangeItem={handleChangeItem}
                      onDuplicateItem={handleDuplicateItem}
                      onCopyItem={handleCopySingleItem}
                      onDeleteItem={handleDeleteItem}
                      onMoveItemUp={() => handleMoveItem(item.id, 'up')}
                      onMoveItemDown={() => handleMoveItem(item.id, 'down')}
                    />

                    {/* In-Between Dropzone Row (insert at itemIdx + 1) */}
                    <InBetweenPasteRow
                      insertIndex={itemIdx + 1}
                      colSpan={colSpan}
                      clipboardCount={clipboardItems?.length || 0}
                      onPaste={handlePasteAt}
                      onInsertBlank={handleInsertBlankRowAt}
                      disabled={readOnly}
                    />
                  </React.Fragment>
                ))}

                {(!area.items || area.items.length === 0) && (
                  <tr className="ent-empty-row">
                    <td colSpan={colSpan}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                        <i className="bi bi-table" style={{ fontSize: '20px', color: '#d1d5db' }} />
                        <span>No measurement rows yet.</span>
                        <div className="d-flex align-items-center gap-2">
                          <button
                            type="button"
                            className="ent-add-btn ent-add-btn--primary"
                            onClick={() => handleAddItem(false)}
                          >
                            <i className="bi bi-plus-lg" /> Add First Row
                          </button>
                          {clipboardItems?.length > 0 && (
                            <button
                              type="button"
                              className="ent-add-btn ent-add-btn--primary fw-bold"
                              onClick={() => handlePasteAt(0)}
                              title="Paste clipboard items here"
                            >
                              <i className="bi bi-clipboard-check me-1" /> Paste {clipboardItems.length} Here
                            </button>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* ─── Area Footer ────────────────────────────── */}
          <div className="ent-area-footer">
            {/* Add Item Buttons */}
            <div className="ent-footer-actions">
              <button
                type="button"
                className="ent-add-btn ent-add-btn--primary"
                onClick={() => handleAddItem(false)}
              >
                <i className="bi bi-plus-lg" />
                <span>Add Row</span>
              </button>

              <button
                type="button"
                className="ent-add-btn ent-add-btn--danger"
                onClick={() => handleAddItem(true)}
                title="Add deduction row (door opening, column cutout, etc.)"
              >
                <i className="bi bi-dash-lg" />
                <span>Add Deduction</span>
              </button>

              {clipboardItems?.length > 0 && (
                <button
                  type="button"
                  className="ent-add-btn ent-add-btn--primary fw-bold"
                  onClick={() => handlePasteAt(area.items?.length || 0)}
                  title={`Paste ${clipboardItems.length} copied item(s) at bottom of this area`}
                >
                  <i className="bi bi-clipboard-check" />
                  <span>Paste {clipboardItems.length} at Bottom</span>
                </button>
              )}

              <span className="ent-vdivider" />

              <button
                type="button"
                className="ent-add-btn ent-add-btn--ghost"
                onClick={() => setShowReplicateModal(true)}
                title="Replicate measurements to multiple floors"
              >
                <i className="bi bi-layers" />
                <span>Replicate Floors</span>
              </button>

              {nextFloorInfo && (
                <button
                  type="button"
                  className="ent-add-btn ent-add-btn--ghost text-success"
                  onClick={handleQuickAddNextFloor}
                  title={`1-Click: Add ${nextFloorInfo.nextFloorName} (${nextFloorInfo.template.length} rows)`}
                >
                  <i className="bi bi-lightning-charge-fill" />
                  <span>+ {nextFloorInfo.nextFloorName}</span>
                </button>
              )}

              {!readOnly && (area.photos?.length || 0) < 3 && (
                <label
                  className="ent-add-btn ent-add-btn--ghost mb-0"
                  style={{ cursor: 'pointer' }}
                  title="Attach compressed site photo proof (max 3 per area)"
                >
                  <i className="bi bi-camera-fill text-primary" />
                  <span>{compressingPhoto ? 'Compressing...' : `Photo (${area.photos?.length || 0}/3)`}</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="d-none"
                    onChange={handleAttachPhoto}
                    disabled={compressingPhoto}
                  />
                </label>
              )}
            </div>

            {/* Subtotals */}
            <div className="ent-subtotals">
              <div className="ent-subtotal-pill">
                <span className="ent-subtotal-label">GROSS</span>
                <span className="ent-subtotal-val">{formatNumber(totals.grossQty)}</span>
              </div>

              {totals.lessQty > 0 && (
                <div className="ent-subtotal-pill ent-subtotal-pill--less">
                  <span className="ent-subtotal-label">LESS</span>
                  <span className="ent-subtotal-val">−{formatNumber(totals.lessQty)}</span>
                </div>
              )}

              <div className="ent-subtotal-pill ent-subtotal-pill--total">
                <span className="ent-subtotal-label">NET TOTAL</span>
                <span className="ent-subtotal-val">{formatNumber(totals.netQty)}</span>
              </div>

              {billingMode && (
                <div className="ent-subtotal-pill ent-subtotal-pill--amount">
                  <span className="ent-subtotal-label">NET AMOUNT</span>
                  <span className="ent-subtotal-val">{formatCurrency(totals.netAmount, currencySymbol)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Site Photo Proof Strip */}
          {Array.isArray(area.photos) && area.photos.length > 0 && (
            <div className="mts-photo-strip px-3 py-2 border-top d-flex flex-wrap align-items-center gap-2">
              <span className="extra-small fw-bold text-uppercase me-1" style={{ color: 'var(--mts-text-muted)' }}>
                <i className="bi bi-camera-fill text-primary me-1" />Site Photos:
              </span>
              {area.photos.map((photo) => (
                <div key={photo.id} className="mts-photo-chip d-flex align-items-center gap-2 border rounded p-1" style={{ maxWidth: '240px' }}>
                  <img
                    src={photo.dataUrl}
                    alt={photo.caption || 'Site Photo'}
                    onClick={() => setPreviewPhoto(photo)}
                    style={{ width: '44px', height: '44px', objectFit: 'cover', borderRadius: '6px', cursor: 'pointer' }}
                    title="Click to enlarge"
                  />
                  <div className="flex-grow-1" style={{ minWidth: 0 }}>
                    <input
                      type="text"
                      className="form-control form-control-sm py-0 px-1 extra-small border-0 bg-transparent"
                      style={{ color: 'var(--mts-text)' }}
                      value={photo.caption || ''}
                      disabled={readOnly}
                      placeholder="Photo caption..."
                      onChange={(e) => handleUpdatePhotoCaption(photo.id, e.target.value)}
                    />
                    <div style={{ fontSize: '9.5px', color: 'var(--mts-text-muted)' }}>
                      {photo.capturedAt ? new Date(photo.capturedAt).toLocaleDateString('en-IN') : ''}
                      {photo.sizeKB ? ` • ${photo.sizeKB} KB` : ''}
                    </div>
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      className="btn btn-xs btn-link text-danger p-0 px-1"
                      onClick={() => handleDeletePhoto(photo.id)}
                      title="Remove site photo"
                    >
                      <i className="bi bi-x-lg" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Photo Preview Lightbox */}
      {previewPhoto && (
        <div
          className="mts-modal-backdrop"
          style={{ zIndex: 9999 }}
          onClick={() => setPreviewPhoto(null)}
        >
          <div className="mts-modal-surface p-2" style={{ width: 'auto', maxWidth: '90vw', maxHeight: '90vh' }} onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-center px-2 pb-2">
              <span className="fw-bold small text-uppercase">{previewPhoto.caption || 'Site Photo Proof'}</span>
              <button type="button" className="mts-modal-close" onClick={() => setPreviewPhoto(null)} aria-label="Close photo preview">
                <i className="bi bi-x-lg" style={{ fontSize: '12px' }} />
              </button>
            </div>
            <img src={previewPhoto.dataUrl} alt={previewPhoto.caption || 'Site Photo'} className="rounded-2" style={{ maxWidth: '85vw', maxHeight: '78vh', objectFit: 'contain' }} />
          </div>
        </div>
      )}

      {/* Multi-Floor Replicate Modal */}
      <MultiFloorReplicateModal
        show={showReplicateModal}
        onClose={() => setShowReplicateModal(false)}
        area={area}
        onApplyReplication={handleApplyReplication}
      />
    </div>
  );
}

function areAreaBlockPropsEqual(prev, next) {
  return (
    prev.area === next.area &&
    prev.index === next.index &&
    prev.totalAreas === next.totalAreas &&
    prev.sheetPageNumber === next.sheetPageNumber &&
    prev.billingMode === next.billingMode &&
    prev.currencySymbol === next.currencySymbol &&
    prev.readOnly === next.readOnly &&
    prev.clipboardItems?.length === next.clipboardItems?.length
  );
}

export default React.memo(AreaBlock, areAreaBlockPropsEqual);
