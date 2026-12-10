import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Search, X, CornerDownLeft, Layers, Zap, FileText } from 'lucide-react';

export default function CommandPaletteModal({
  show,
  onClose,
  pagesList = [],
  actions = [],
  onSelectPage,
}) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (show) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [show]);

  const allItems = useMemo(() => {
    const pageItems = (pagesList || []).map((pg) => ({
      id: `page-${pg.pageNumber}`,
      group: 'Sheet Pages',
      title: `Page #${pg.pageNumber}: ${pg.category}`,
      subtitle: `${pg.areas?.length || 0} area(s)`,
      icon: 'bi-file-earmark-spreadsheet',
      onSelect: () => {
        if (onSelectPage) onSelectPage(pg.pageNumber);
        onClose();
      },
    }));

    const actionItems = (actions || []).filter(Boolean).map((act) => ({
      ...act,
      group: act.group || 'Quick Actions',
      onSelect: () => {
        act.run?.();
        onClose();
      },
    }));

    return [...actionItems, ...pageItems];
  }, [pagesList, actions, onSelectPage, onClose]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        (item.subtitle && item.subtitle.toLowerCase().includes(q)) ||
        (item.group && item.group.toLowerCase().includes(q))
    );
  }, [allItems, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!show) return null;

  const safeIndex = Math.min(selectedIndex, Math.max(0, filteredItems.length - 1));

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (filteredItems.length ? (prev + 1) % filteredItems.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        filteredItems.length ? (prev - 1 + filteredItems.length) % filteredItems.length : 0
      );
    } else if (e.key === 'Enter' && filteredItems[safeIndex]) {
      e.preventDefault();
      filteredItems[safeIndex].onSelect();
    }
  };

  return (
    <div
      className="mts-modal-backdrop"
      style={{ alignItems: 'flex-start', paddingTop: '10vh' }}
      onClick={onClose}
    >
      <div
        className="mts-modal-surface"
        style={{ maxWidth: '580px', maxHeight: '72vh', display: 'flex', flexDirection: 'column' }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Bar */}
        <div
          className="d-flex align-items-center gap-2 px-3 py-2 border-bottom"
          style={{ borderColor: 'var(--mts-border)', backgroundColor: 'var(--mts-surface)' }}
        >
          <Search size={17} style={{ color: 'var(--mts-accent)' }} className="flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            className="mts-composer-input fw-semibold"
            style={{ fontSize: '14px', padding: '6px 4px' }}
            placeholder="Search tools, sheet pages, exports, or actions..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <kbd
            className="d-none d-sm-inline-block px-2 py-0.5 rounded border"
            style={{ fontSize: '10.5px', color: 'var(--mts-text-muted)', borderColor: 'var(--mts-border)' }}
          >
            ESC
          </kbd>
          <button type="button" className="mts-modal-close" style={{ width: '28px', height: '28px' }} onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        {/* Results List */}
        <div className="overflow-auto p-2 flex-grow-1" style={{ backgroundColor: 'var(--mts-surface-muted)' }}>
          {filteredItems.length === 0 ? (
            <div className="text-center py-4" style={{ color: 'var(--mts-text-muted)', fontSize: '12.5px' }}>
              No matching commands or sheet pages for &ldquo;{query}&rdquo;
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = idx === safeIndex;
              const GroupIcon = item.group === 'Sheet Pages' ? FileText : item.group === 'Navigation' ? Layers : Zap;
              return (
                <button
                  key={item.id}
                  type="button"
                  className="w-100 border-0 text-start rounded-3 px-3 py-2 mb-1 d-flex align-items-center justify-content-between gap-2"
                  style={{
                    backgroundColor: isSelected ? 'var(--mts-accent-soft)' : 'transparent',
                    color: isSelected ? 'var(--mts-accent)' : 'var(--mts-text)',
                    border: isSelected ? '1px solid var(--mts-accent-border)' : '1px solid transparent',
                    cursor: 'pointer',
                    transition: 'background-color 0.1s ease',
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={item.onSelect}
                >
                  <div className="d-flex align-items-center gap-2 min-w-0">
                    {item.icon ? (
                      <i className={`bi ${item.icon}`} style={{ fontSize: '14px', opacity: 0.85 }} />
                    ) : (
                      <GroupIcon size={14} />
                    )}
                    <div className="min-w-0">
                      <div className="fw-bold text-truncate" style={{ fontSize: '12.5px' }}>
                        {item.title}
                      </div>
                      {item.subtitle && (
                        <div className="text-truncate" style={{ fontSize: '11px', color: 'var(--mts-text-muted)' }}>
                          {item.subtitle}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="d-flex align-items-center gap-2 flex-shrink-0">
                    <span
                      className="badge rounded-pill px-2 py-0.5"
                      style={{
                        fontSize: '10px',
                        backgroundColor: 'var(--mts-surface)',
                        color: 'var(--mts-text-muted)',
                        border: '1px solid var(--mts-border)',
                      }}
                    >
                      {item.group}
                    </span>
                    {isSelected && <CornerDownLeft size={13} />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Hint */}
        <div
          className="px-3 py-2 border-top d-flex align-items-center justify-content-between"
          style={{ borderColor: 'var(--mts-border)', fontSize: '11px', color: 'var(--mts-text-muted)', backgroundColor: 'var(--mts-surface)' }}
        >
          <span>Use ↑↓ to navigate, Enter to run</span>
          <span>Shortcut: ⌘K / Ctrl+K</span>
        </div>
      </div>
    </div>
  );
}
