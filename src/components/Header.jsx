import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import ThemeToggle from './ThemeToggle';

function Header({
  headerData = {},
  onChangeHeader,
  settings = {},
  onToggleBillingMode,
  onResetSheet,
  onExportExcel,
  onExportCsv,
  onOpenPrintView,
  onAddNewArea,
  onOpenQuickMeasure,
  onSave,
  isSaving,
  lastSavedAt,
  isPrintView,
  readOnly,
  activeSection = 'measurements',
  onChangeSection = () => {},
  areasCount = 0,
  grandTotals = {},
  showMetadataForm = true,
  session = {},
  isOwn = true,
  ownerName = '',
  onLogout = () => {},
  onUndo = () => {},
  onRedo = () => {},
  canUndo = false,
  canRedo = false,
  onDuplicateProject = () => {},
  onOpenRateMaster,
  onOpenEngineerReview,
  pendingEngineerQueriesCount = 0,
  onOpenClientApproval,
  clientApproval,
  onOpenMailModal,
  onOpenWhatsAppModal,
  onOpenCommandPalette = () => {},
}) {
  const [showDetails, setShowDetails] = useState(true);
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);

  const handleChange = (field, value) => {
    onChangeHeader({ ...headerData, [field]: value });
  };

  const formatSavedTime = (date) => {
    if (!date) return null;
    return new Date(date).toLocaleTimeString('en-IN', {
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
  };

  return (
    <header className="ms-header no-print" style={{ paddingTop: "max(0px, env(safe-area-inset-top, 0px))" }}>

        {/* ══════════════════════════════════════════════════
          ROW 1 — SINGLE UNIFIED TOOLBAR
      ══════════════════════════════════════════════════ */}
      <div className="ms-toolbar">

        {/* LEFT: Brand → Divider → Project + Save Pill */}
        <div className="ms-tl">
          {/* Logo / Brand */}
          <Link to="/projects" className="ms-brand" title="Back to Projects">
            <img
              src="/mtsdecor.png"
              alt="MTS"
              className="ms-brand-logo"
              onError={(e) => { e.target.style.display = 'none'; }}
            />
            <span className="ms-brand-pill">MS PRO</span>
          </Link>

          <div className="ms-vsep" />

          {/* Project name + owner context */}
          <div className="ms-proj-info">
            <span className="ms-proj-name">
              {headerData.projectName || 'MEASUREMENT SHEET'}
            </span>
            {(headerData.projectName || '').includes('(COPY)') && (
              <span className="badge bg-warning text-dark extra-small fw-bold ms-1" style={{ fontSize: '10px' }} title="You are viewing a duplicate copy of this project">
                <i className="bi bi-copy me-1" />COPY
              </span>
            )}
            {!isOwn && (
              <span className="ms-owner-chip d-none d-sm-inline-flex">
                <i className="bi bi-eye-fill" />
                {ownerName?.toUpperCase()}
              </span>
            )}
            {isOwn && (
              <span className="ms-mine-chip d-none d-sm-inline-flex">
                <i className="bi bi-folder-fill" /> MINE
              </span>
            )}
          </div>

          {/* Save status pill (compact / hidden on small mobile) */}
          {(lastSavedAt || isSaving) && (
            <div className={`ms-save-pill d-none d-md-inline-flex ${isSaving ? 'ms-save-pill--saving' : ''}`}>
              {isSaving ? (
                <><span className="ms-spin" /> Saving…</>
              ) : (
                <><i className="bi bi-cloud-check-fill" /> {formatSavedTime(lastSavedAt)}</>
              )}
            </div>
          )}
        </div>

        {/* CENTER: Space between left and right in Header */}
        <div className="ms-tc-spacer flex-grow-1" />

        {/* RIGHT: Action buttons */}
        <div className="ms-tr">

          {/* Group 1: Core Action Pills (Labeled for clarity) */}
          {!readOnly && (
            <button
              className="ms-btn ms-btn-save shadow-sm"
              onClick={onSave}
              disabled={isSaving}
              title="Save to Cloud (Ctrl+S / Cmd+S)"
            >
              {isSaving ? <span className="ms-spin ms-spin-sm" /> : <i className="bi bi-cloud-arrow-up-fill" />}
              <span>SAVE</span>
            </button>
          )}

          {!readOnly && onOpenQuickMeasure && (
            <button
              type="button"
              className="ms-btn shadow-sm fw-bold d-inline-flex align-items-center gap-1"
              onClick={onOpenQuickMeasure}
              title="Open Field Mode / Quick Tape Measurement"
              style={{
                background: 'linear-gradient(135deg, #f5d77f 0%, #d4af37 100%)',
                color: '#000000',
                border: 'none',
                padding: '6px 10px',
                fontSize: '11.5px',
                borderRadius: '8px',
                fontWeight: 700,
              }}
            >
              <i className="bi bi-phone-fill" style={{ fontSize: '12px' }} />
              <span>FIELD</span>
            </button>
          )}

          {!readOnly && (
            <button
              className="ms-btn ms-btn-add shadow-sm d-none d-sm-inline-flex"
              onClick={() => {
                if (activeSection !== 'measurements') onChangeSection('measurements');
                onAddNewArea();
              }}
              title={activeSection === 'measurements' ? 'Add new area' : 'Go to Measurements & Add Area'}
            >
              <i className="bi bi-plus-lg" />
              <span className="d-none d-md-inline">ADD AREA</span>
            </button>
          )}

          <div className="ms-vsep d-none d-md-block" />

          {/* Group 2: Compact Icon-Only Strip (History, Exports & Quick Jump) */}
          <div className="ms-icon-strip d-none d-sm-inline-flex align-items-center">
            {!readOnly && (
              <div className="d-none d-xl-inline-flex align-items-center">
                <button
                  type="button"
                  className="ms-icon-btn"
                  onClick={onUndo}
                  disabled={!canUndo}
                  title="Undo (Ctrl+Z / Cmd+Z)"
                  aria-label="Undo"
                >
                  <i className="bi bi-arrow-counterclockwise" />
                </button>
                <button
                  type="button"
                  className="ms-icon-btn"
                  onClick={onRedo}
                  disabled={!canRedo}
                  title="Redo (Ctrl+Y / Cmd+Y)"
                  aria-label="Redo"
                >
                  <i className="bi bi-arrow-clockwise" />
                </button>
                <span className="ms-strip-sep" />
              </div>
            )}

            <button
              type="button"
              className={`ms-icon-btn d-none d-md-inline-flex ${isPrintView ? 'is-active' : ''}`}
              onClick={onOpenPrintView}
              title={isPrintView ? 'Back to Edit Sheet' : 'Print Official Sheet / Download PDF'}
              aria-label={isPrintView ? 'Back to Edit Sheet' : 'Print Sheet'}
            >
              <i className={`bi ${isPrintView ? 'bi-pencil-square text-primary' : 'bi-printer-fill'}`} />
            </button>

            <button
              type="button"
              className="ms-icon-btn d-none d-md-inline-flex"
              onClick={onExportExcel}
              title="Export to Microsoft Excel (.xlsx)"
              aria-label="Export Excel"
            >
              <i className="bi bi-file-earmark-excel-fill" style={{ color: '#107c41' }} />
            </button>

            {onOpenWhatsAppModal && (
              <button
                type="button"
                className="ms-icon-btn d-none d-md-inline-flex"
                onClick={onOpenWhatsAppModal}
                title="Share Bill & Measurement Sheet on WhatsApp"
                aria-label="WhatsApp Dispatch"
              >
                <i className="bi bi-whatsapp" style={{ color: '#25d366' }} />
              </button>
            )}

            {onOpenMailModal && (
              <button
                type="button"
                className="ms-icon-btn d-none d-lg-inline-flex"
                onClick={onOpenMailModal}
                title="Email Bill & Measurement Sheet to Client"
                aria-label="Email Bill"
              >
                <i className="bi bi-envelope-paper-fill text-primary" />
              </button>
            )}

            <span className="ms-strip-sep d-none d-md-inline-block" />

            <button
              type="button"
              className="ms-icon-btn"
              onClick={onOpenCommandPalette}
              title="Quick Jump & Actions (⌘K / Ctrl+K)"
              aria-label="Quick Command Palette"
            >
              <i className="bi bi-search text-primary" />
            </button>
          </div>

          <div className="ms-vsep d-none d-sm-block" />

          {/* Group 3: Workspace Controls & Settings */}
          <button
            type="button"
            className={`ms-btn ${showSettingsPanel ? 'btn-dark text-white' : 'ms-btn-ghost'} position-relative fw-bold shadow-sm`}
            onClick={() => setShowSettingsPanel(!showSettingsPanel)}
            title="Open all sheet settings, tools & exports"
          >
            <i className="bi bi-sliders text-success" />
            <span className="d-none d-sm-inline">TOOLS</span>
            {pendingEngineerQueriesCount > 0 && (
              <span
                className="position-absolute badge rounded-pill bg-danger"
                style={{ top: '-4px', right: '-4px', fontSize: '9px', padding: '2px 5px' }}
              >
                {pendingEngineerQueriesCount}
              </span>
            )}
            <i className={`bi bi-chevron-${showSettingsPanel ? 'up' : 'down'} ms-1 d-none d-sm-inline`} style={{ fontSize: '10px' }} />
          </button>

          {/* ── DESKTOP SHORTCUTS (Visible on Wide Monitors >= 1200px) ── */}
          <div className="d-none d-xl-flex align-items-center gap-1.5">
            <label className="ms-toggle" title="Toggle RA Bill / Rate mode">
              <input
                type="checkbox"
                checked={settings.billingMode}
                disabled={readOnly}
                onChange={(e) => onToggleBillingMode(e.target.checked)}
              />
              <span className="ms-track"><span className="ms-thumb" /></span>
              <span className="ms-tlbl">
                <i className="bi bi-cash-stack" />
                <span> RA BILL</span>
              </span>
            </label>

            <div className="ms-vsep" />
            <ThemeToggle compact />

            <div className="ms-icon-strip">
              <Link to="/profile" className="ms-icon-btn" title="Profile & Company Settings" aria-label="Profile">
                <i className="bi bi-person-circle" />
              </Link>
              <Link to="/projects" className="ms-icon-btn" title="My Projects" aria-label="My Projects">
                <i className="bi bi-grid-3x3-gap-fill" />
              </Link>
            </div>

            {/* Logout */}
            <button className="ms-btn ms-btn-logout" onClick={onLogout} title="Logout">
              <i className="bi bi-box-arrow-right" />
            </button>
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════
          ROW 2 — SHEET UTILITY BAR (Mobile & Tablet < 992px)
      ══════════════════════════════════════════════════ */}
      <div className="ms-subbar d-flex d-lg-none">
        {/* Quick actions (Add Area on mobile, Undo/Redo, Save timestamp, RA Bill) */}
        <div className="ms-subbar-right w-100 d-flex align-items-center justify-content-between">
          {/* Mobile Add Area shortcut */}
          {!readOnly && (
            <button
              type="button"
              className="ms-btn ms-btn-add shadow-sm d-inline-flex d-sm-none"
              onClick={() => {
                if (activeSection !== 'measurements') onChangeSection('measurements');
                onAddNewArea();
              }}
              title="Add new area"
              style={{ padding: '3px 8px', fontSize: '10px' }}
            >
              <i className="bi bi-plus-lg" />
              <span>AREA</span>
            </button>
          )}

          {/* Undo / Redo for Mobile & Tablet */}
          {!readOnly && (
            <div className="d-flex align-items-center gap-1">
              <button
                type="button"
                className="ms-btn ms-btn-ghost"
                onClick={onUndo}
                disabled={!canUndo}
                title="Undo (Ctrl+Z / Cmd+Z)"
                style={{
                  opacity: canUndo ? 1 : 0.4,
                  cursor: canUndo ? 'pointer' : 'not-allowed',
                  padding: '3px 7px',
                }}
              >
                <i className="bi bi-arrow-counterclockwise" style={{ fontSize: '12px' }} />
              </button>
              <button
                type="button"
                className="ms-btn ms-btn-ghost"
                onClick={onRedo}
                disabled={!canRedo}
                title="Redo (Ctrl+Y / Cmd+Y)"
                style={{
                  opacity: canRedo ? 1 : 0.4,
                  cursor: canRedo ? 'pointer' : 'not-allowed',
                  padding: '3px 7px',
                }}
              >
                <i className="bi bi-arrow-clockwise" style={{ fontSize: '12px' }} />
              </button>
            </div>
          )}

          {/* Save status pill on Mobile (< 768px) where it's hidden from row 1 */}
          {(lastSavedAt || isSaving) && (
            <div className={`ms-save-pill d-inline-flex d-md-none ${isSaving ? 'ms-save-pill--saving' : ''}`} style={{ padding: '2px 6px', fontSize: '9px' }}>
              {isSaving ? (
                <><span className="ms-spin" /> Saving…</>
              ) : (
                <><i className="bi bi-cloud-check-fill" /> {formatSavedTime(lastSavedAt)}</>
              )}
            </div>
          )}

          {/* RA Bill Toggle & Theme on Tablet (768px - 1199px) */}
          <div className="d-none d-md-flex align-items-center gap-1">
            <label className="ms-toggle" title="Toggle RA Bill / Rate mode" style={{ padding: '2px 6px' }}>
              <input
                type="checkbox"
                checked={settings.billingMode}
                disabled={readOnly}
                onChange={(e) => onToggleBillingMode(e.target.checked)}
              />
              <span className="ms-track"><span className="ms-thumb" /></span>
              <span className="ms-tlbl" style={{ fontSize: '10px' }}>
                <i className="bi bi-cash-stack" />
                <span> RA BILL</span>
              </span>
            </label>
            <ThemeToggle compact />
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════
          EXCEL QUICK TOOLS & SETTINGS PANEL (Responsive Grid)
      ══════════════════════════════════════════════════ */}
      {showSettingsPanel && (
        <div className="ms-tools-panel p-3 border-bottom shadow-sm">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3 pb-2 border-bottom">
            <div className="d-flex align-items-center gap-2">
              <span className="badge bg-success text-white px-2 py-1 fw-bold">WORKSPACE TOOLS</span>
              <span className="fw-bold extra-small text-uppercase" style={{ color: 'var(--mts-text)' }}>
                Categorized Sheet Controls &amp; Dispatch
              </span>
            </div>
            <div className="d-flex align-items-center gap-2">
              <button
                type="button"
                className="btn btn-sm btn-outline-primary py-1 px-2.5 extra-small fw-bold d-flex align-items-center gap-1"
                onClick={() => { setShowSettingsPanel(false); onOpenCommandPalette(); }}
              >
                <i className="bi bi-search" />
                <span>Quick Jump</span>
                <span className="ms-kbd-hint ms-1">⌘K</span>
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary py-1 px-2.5 extra-small fw-bold d-flex align-items-center gap-1"
                onClick={() => setShowSettingsPanel(false)}
              >
                <i className="bi bi-x-lg" />
                <span>Close</span>
              </button>
            </div>
          </div>

          <div className="row g-3 align-items-stretch">
            {/* Group 1: Export & Client Dispatch */}
            <div className="col-12 col-lg-4">
              <div className="mts-tool-group h-100">
                <div className="mts-tool-group-title">
                  <i className="bi bi-send-fill text-primary me-1" />
                  Export &amp; Client Dispatch
                </div>
                <div className="row g-2">
                  <div className="col-6">
                    <button
                      type="button"
                      className="mts-tool-tile"
                      onClick={() => { onExportExcel(); setShowSettingsPanel(false); }}
                    >
                      <i className="bi bi-file-earmark-excel-fill text-success fs-5" />
                      <div>
                        <div className="mts-tool-title">Export Excel</div>
                        <div className="mts-tool-sub">.xlsx Workbook</div>
                      </div>
                    </button>
                  </div>

                  {onExportCsv && (
                    <div className="col-6">
                      <button
                        type="button"
                        className="mts-tool-tile"
                        onClick={() => { onExportCsv(); setShowSettingsPanel(false); }}
                      >
                        <i className="bi bi-filetype-csv text-primary fs-5" />
                        <div>
                          <div className="mts-tool-title">Export CSV</div>
                          <div className="mts-tool-sub">Raw Data Sheet</div>
                        </div>
                      </button>
                    </div>
                  )}

                  <div className="col-6">
                    <button
                      type="button"
                      className="mts-tool-tile"
                      onClick={() => { onOpenPrintView(); setShowSettingsPanel(false); }}
                    >
                      <i className={`bi ${isPrintView ? 'bi-pencil-square text-primary' : 'bi-printer-fill text-info'} fs-5`} />
                      <div>
                        <div className="mts-tool-title">{isPrintView ? 'Edit Sheet' : 'Print / PDF'}</div>
                        <div className="mts-tool-sub">Official Bill View</div>
                      </div>
                    </button>
                  </div>

                  {onOpenMailModal && (
                    <div className="col-6">
                      <button
                        type="button"
                        className="mts-tool-tile"
                        onClick={() => { onOpenMailModal(); setShowSettingsPanel(false); }}
                      >
                        <i className="bi bi-envelope-paper-fill text-primary fs-5" />
                        <div>
                          <div className="mts-tool-title">Email Bill</div>
                          <div className="mts-tool-sub">Send PDF Pack</div>
                        </div>
                      </button>
                    </div>
                  )}

                  {onOpenWhatsAppModal && (
                    <div className="col-12">
                      <button
                        type="button"
                        className="mts-tool-tile"
                        onClick={() => { onOpenWhatsAppModal(); setShowSettingsPanel(false); }}
                      >
                        <i className="bi bi-whatsapp text-success fs-5" />
                        <div>
                          <div className="mts-tool-title">WhatsApp Dispatch</div>
                          <div className="mts-tool-sub">Instant Bill &amp; Summary Message</div>
                        </div>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Group 2: Review, Rates & Field */}
            <div className="col-12 col-lg-4">
              <div className="mts-tool-group h-100">
                <div className="mts-tool-group-title">
                  <i className="bi bi-clipboard2-check-fill text-warning me-1" />
                  Review, Rates &amp; Field
                </div>
                <div className="row g-2">
                  <div className="col-12">
                    <div className="mts-tool-tile justify-content-between" style={{ cursor: 'default' }}>
                      <div className="d-flex align-items-center gap-2">
                        <i className="bi bi-cash-stack text-warning fs-5" />
                        <div>
                          <div className="mts-tool-title">RA Bill / Rates Mode</div>
                          <div className="mts-tool-sub">
                            {settings.billingMode ? 'Active — Rates & GST Enabled' : 'Measurements Only'}
                          </div>
                        </div>
                      </div>
                      <div className="form-check form-switch m-0">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          checked={settings.billingMode}
                          disabled={readOnly}
                          onChange={(e) => onToggleBillingMode(e.target.checked)}
                          style={{ cursor: 'pointer', width: '38px', height: '20px' }}
                        />
                      </div>
                    </div>
                  </div>

                  {onOpenEngineerReview && (
                    <div className="col-6">
                      <button
                        type="button"
                        className={`mts-tool-tile position-relative ${pendingEngineerQueriesCount > 0 ? 'border-warning' : ''}`}
                        onClick={() => { onOpenEngineerReview(); setShowSettingsPanel(false); }}
                      >
                        <i className="bi bi-person-badge-fill text-warning fs-5" />
                        <div>
                          <div className="mts-tool-title">Site Engineer</div>
                          <div className="mts-tool-sub">
                            {pendingEngineerQueriesCount > 0 ? `${pendingEngineerQueriesCount} Pending` : 'Review & Portal'}
                          </div>
                        </div>
                        {pendingEngineerQueriesCount > 0 && (
                          <span className="position-absolute top-0 end-0 badge rounded-pill bg-danger m-1" style={{ fontSize: '9px' }}>
                            {pendingEngineerQueriesCount}
                          </span>
                        )}
                      </button>
                    </div>
                  )}

                  {onOpenClientApproval && (
                    <div className="col-6">
                      <button
                        type="button"
                        className={`mts-tool-tile ${clientApproval?.approved ? 'border-success' : ''}`}
                        onClick={() => { onOpenClientApproval(); setShowSettingsPanel(false); }}
                      >
                        <i className={`bi ${clientApproval?.approved ? 'bi-patch-check-fill text-success' : 'bi-shield-check text-muted'} fs-5`} />
                        <div>
                          <div className="mts-tool-title">Client Approval</div>
                          <div className="mts-tool-sub">
                            {clientApproval?.approved ? clientApproval.signerName : 'Sign-Off Seal'}
                          </div>
                        </div>
                      </button>
                    </div>
                  )}

                  {onOpenRateMaster && (
                    <div className="col-6">
                      <button
                        type="button"
                        className="mts-tool-tile"
                        onClick={() => { onOpenRateMaster(); setShowSettingsPanel(false); }}
                      >
                        <i className="bi bi-cash-coin text-warning fs-5" />
                        <div>
                          <div className="mts-tool-title">Rate Master</div>
                          <div className="mts-tool-sub">Standard Rates</div>
                        </div>
                      </button>
                    </div>
                  )}

                  {!readOnly && (
                    <div className="col-6">
                      <button
                        type="button"
                        className="mts-tool-tile"
                        onClick={() => { onOpenQuickMeasure(); setShowSettingsPanel(false); }}
                      >
                        <i className="bi bi-phone-fill text-info fs-5" />
                        <div>
                          <div className="mts-tool-title">Field Mode</div>
                          <div className="mts-tool-sub">Quick Tape Entry</div>
                        </div>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Group 3: Workbook & Workspace */}
            <div className="col-12 col-lg-4">
              <div className="mts-tool-group h-100 d-flex flex-column justify-content-between">
                <div>
                  <div className="mts-tool-group-title">
                    <i className="bi bi-grid-1x2-fill text-success me-1" />
                    Workbook &amp; Workspace
                  </div>
                  <div className="row g-2">
                    <div className="col-12">
                      <div className="mts-tool-tile justify-content-between" style={{ cursor: 'default' }}>
                        <div className="d-flex align-items-center gap-2">
                          <i className="bi bi-brightness-high-fill text-info fs-5" />
                          <div>
                            <div className="mts-tool-title">App Theme</div>
                            <div className="mts-tool-sub">Light / Dark Mode</div>
                          </div>
                        </div>
                        <ThemeToggle />
                      </div>
                    </div>

                    <div className="col-6">
                      <button
                        type="button"
                        className="mts-tool-tile"
                        onClick={() => { onDuplicateProject(); setShowSettingsPanel(false); }}
                      >
                        <i className="bi bi-files text-primary fs-5" />
                        <div>
                          <div className="mts-tool-title">Duplicate File</div>
                          <div className="mts-tool-sub">Save Copy</div>
                        </div>
                      </button>
                    </div>

                    <div className="col-6">
                      <Link
                        to="/projects"
                        className="mts-tool-tile text-decoration-none"
                        onClick={() => setShowSettingsPanel(false)}
                      >
                        <i className="bi bi-grid-3x3-gap-fill text-primary fs-5" />
                        <div>
                          <div className="mts-tool-title">My Projects</div>
                          <div className="mts-tool-sub">All Sheets</div>
                        </div>
                      </Link>
                    </div>
                  </div>
                </div>

                {/* Separated Destructive / Session Footer */}
                <div className="d-flex gap-2 pt-2 mt-2 border-top">
                  {!readOnly && (
                    <button
                      type="button"
                      className="btn btn-outline-danger btn-sm flex-grow-1 extra-small fw-bold d-flex align-items-center justify-content-center gap-1"
                      onClick={() => { onResetSheet(); setShowSettingsPanel(false); }}
                    >
                      <i className="bi bi-trash3-fill" />
                      <span>Clear Sheet Rows</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm extra-small fw-bold px-3 d-flex align-items-center gap-1"
                    onClick={onLogout}
                    title="Logout"
                  >
                    <i className="bi bi-box-arrow-right" />
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════
          ROW 3 — METADATA FORM (Page 1 / View All only)
      ══════════════════════════════════════════════════ */}
      {showMetadataForm && showDetails && (
        <div className="ms-meta-panel">
          <div className="row g-2 g-md-3 align-items-end">

            <div className="col-6 col-md-3 col-lg-2">
              <label className="ms-flabel"><i className="bi bi-building me-1" />Contractor</label>
              <input className="ms-finput" type="text" placeholder="e.g. MTS DECOR"
                value={headerData.contractorName || ''}
                onChange={(e) => handleChange('contractorName', e.target.value)}
                readOnly={readOnly}
              />
            </div>

            <div className="col-6 col-md-3 col-lg-3">
              <label className="ms-flabel"><i className="bi bi-geo-alt-fill me-1" style={{color:'#f87171'}} />Project Name</label>
              <input className="ms-finput ms-finput-bold" type="text" placeholder="e.g. PARK CREST TOWER A"
                value={headerData.projectName || ''}
                onChange={(e) => handleChange('projectName', e.target.value)}
                readOnly={readOnly}
              />
            </div>

            <div className="col-6 col-md-2 col-lg-2">
              <label className="ms-flabel"><i className="bi bi-hash me-1" />Sheet / RA No.</label>
              <input className="ms-finput" type="text" placeholder="MS/01/2025"
                value={headerData.sheetNo || ''}
                onChange={(e) => handleChange('sheetNo', e.target.value)}
                readOnly={readOnly}
              />
            </div>

            <div className="col-6 col-md-2 col-lg-2">
              <label className="ms-flabel"><i className="bi bi-layers-fill me-1" style={{color:'#38bdf8'}} />Floor No.</label>
              <input className="ms-finput" type="text" placeholder="e.g. 1st Floor"
                value={headerData.floorNo || headerData.floor || ''}
                onChange={(e) => {
                  handleChange('floorNo', e.target.value);
                  handleChange('floor', e.target.value);
                }}
                readOnly={readOnly}
              />
            </div>

            <div className="col-6 col-md-2 col-lg-2">
              <label className="ms-flabel"><i className="bi bi-door-closed-fill me-1" style={{color:'#a78bfa'}} />Flat / Unit No.</label>
              <input className="ms-finput" type="text" placeholder="e.g. Flat 101"
                value={headerData.flatNo || headerData.flat || ''}
                onChange={(e) => {
                  handleChange('flatNo', e.target.value);
                  handleChange('flat', e.target.value);
                }}
                readOnly={readOnly}
              />
            </div>

            <div className="col-6 col-md-2 col-lg-2">
              <label className="ms-flabel"><i className="bi bi-calendar3 me-1" />Date</label>
              <input className="ms-finput" type="date"
                value={headerData.date || ''}
                onChange={(e) => handleChange('date', e.target.value)}
                readOnly={readOnly}
              />
            </div>

            <div className="col-6 col-md-3 col-lg-2">
              <label className="ms-flabel"><i className="bi bi-person-check me-1" />Client / Employer</label>
              <input className="ms-finput" type="text" placeholder="Client / PMC"
                value={headerData.clientName || ''}
                onChange={(e) => handleChange('clientName', e.target.value)}
                readOnly={readOnly}
              />
            </div>

            <div className="col-6 col-md-3 col-lg-2">
              <label className="ms-flabel"><i className="bi bi-shield-check me-1" style={{color:'#4ade80'}} />Checked & Approved By</label>
              <input className="ms-finput" type="text" placeholder="e.g. BALAN SIR"
                value={headerData.checkedBy || ''}
                onChange={(e) => handleChange('checkedBy', e.target.value)}
                readOnly={readOnly}
              />
            </div>

            {settings.billingMode && (
              <div className="col-12 col-md-4 col-lg-3">
                <label className="ms-flabel"><i className="bi bi-percent me-1" style={{color:'#fbbf24'}} />GST / Tax %</label>
                <div className="d-flex align-items-center gap-2">
                  <input className="ms-finput" type="number" min="0" max="100"
                    style={{ maxWidth: '80px' }}
                    value={settings.taxPercent || 0}
                    onChange={(e) => onToggleBillingMode(true, parseFloat(e.target.value) || 0)}
                  />
                  <span className="ms-addon">%</span>
                  <span className="ms-hint">applied to net</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export default React.memo(Header);
