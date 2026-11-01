import React from 'react';

/**
 * InBetweenPasteRow: Clean, unobtrusive left-anchored insert & paste guideline.
 * 
 * Key Practical Improvements:
 * 1. Zero accidental clicks: pointer-events are disabled across the line; only the visible button is clickable.
 * 2. Left-side anchored: Lives on the left margin (Sr No. column) like Excel/Notion, so it never blocks measurement inputs.
 * 3. Clear intentional buttons:
 *    - Clipboard active: [ 📋 Paste X ] button at left.
 *    - Clipboard empty: Small [ + ] circle button on hover at left.
 */
export default function InBetweenPasteRow({
  insertIndex = 0,
  colSpan = 9,
  clipboardCount = 0,
  onPaste,
  onInsertBlank,
  disabled = false,
}) {
  if (disabled) return null;

  return (
    <tr className={`xls-inbetween-row ${clipboardCount > 0 ? 'has-clipboard' : ''}`}>
      <td colSpan={colSpan}>
        <div className="xls-inbetween-wrap">
          {/* Subtle horizontal guideline (visual only - pointer-events: none) */}
          <div className="xls-inbetween-line" />

          {/* Left-anchored interactive button */}
          <div className="xls-inbetween-left-anchor">
            {clipboardCount > 0 ? (
              <button
                type="button"
                className="xls-inbetween-pill xls-inbetween-pill--paste"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onPaste) onPaste(insertIndex);
                }}
                title={`Click to paste ${clipboardCount} item${clipboardCount > 1 ? 's' : ''} here (below row ${insertIndex})`}
              >
                <i className="bi bi-clipboard-check-fill" />
                <span>Paste {clipboardCount}</span>
              </button>
            ) : (
              <button
                type="button"
                className="xls-inbetween-pill xls-inbetween-pill--add-circle"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onInsertBlank) onInsertBlank(insertIndex);
                }}
                title="Insert a new measurement row here"
              >
                <i className="bi bi-plus" />
              </button>
            )}
          </div>
        </div>
      </td>
    </tr>
  );
}
