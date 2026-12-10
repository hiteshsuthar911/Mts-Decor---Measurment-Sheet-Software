import React, { useState, useEffect, useMemo } from 'react';
import QRCode from 'qrcode';
import {
  HardHat,
  X,
  Inbox,
  Share2,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  Copy,
  Check,
  KeyRound,
  Shuffle,
  ExternalLink,
  MessageCircle,
  Search,
  ArrowRight,
  Camera,
  ShieldCheck,
  QrCode
} from 'lucide-react';
import { getPublicOrigin } from '../utils/api';

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SE';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function SiteEngineerReviewModal({
  show,
  onClose,
  projectId = 'default',
  projectData,
  onCommitQuery,
  onRejectQuery,
  onRefresh,
  onUpdateEngineerPin
}) {
  const [activeTab, setActiveTab] = useState('queries'); // 'queries' | 'share'
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'PENDING' | 'COMMITTED' | 'REJECTED'
  const [querySearch, setQuerySearch] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedPin, setCopiedPin] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pinSaved, setPinSaved] = useState(false);

  const rawId = String(projectId || '');
  const defaultEngineerPin = rawId.length >= 4 ? `E${rawId.slice(-4, -1).toUpperCase()}` : 'ENG1';
  const [engineerPin, setEngineerPin] = useState('');

  const queries = Array.isArray(projectData?.engineerQueries) ? projectData.engineerQueries : [];
  const pendingCount = queries.filter(q => q.status === 'PENDING').length;
  const committedCount = queries.filter(q => q.status === 'COMMITTED').length;
  const rejectedCount = queries.filter(q => q.status === 'REJECTED').length;

  const origin = getPublicOrigin();
  const portalUrl = `${origin}/engineer/${projectId}`;

  useEffect(() => {
    if (show) {
      const activePin = projectData?.engineerPortalPin || projectData?.engineerPin || defaultEngineerPin;
      setEngineerPin(activePin);
    }
  }, [show, projectData?.engineerPortalPin, projectData?.engineerPin, defaultEngineerPin]);

  useEffect(() => {
    if (show && onRefresh) {
      onRefresh();
    }
  }, [show]);

  useEffect(() => {
    if (show && portalUrl) {
      QRCode.toDataURL(portalUrl, {
        width: 170,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' }
      }).then(url => setQrDataUrl(url)).catch(() => {});
    }
  }, [show, portalUrl]);

  useEffect(() => {
    if (!show) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [show, onClose]);

  const filteredQueries = useMemo(() => {
    const qLower = querySearch.trim().toLowerCase();
    return queries.filter(q => {
      if (statusFilter !== 'ALL' && q.status !== statusFilter) return false;
      if (!qLower) return true;
      const inHeader =
        (q.engineerName || '').toLowerCase().includes(qLower) ||
        (q.engineerRole || '').toLowerCase().includes(qLower) ||
        (q.overallNote || '').toLowerCase().includes(qLower);
      const inChanges = (q.changes || []).some(
        c =>
          (c.areaLabel || '').toLowerCase().includes(qLower) ||
          (c.itemRemark || '').toLowerCase().includes(qLower) ||
          (c.reason || '').toLowerCase().includes(qLower)
      );
      return inHeader || inChanges;
    });
  }, [queries, statusFilter, querySearch]);

  if (!show) return null;

  const handleManualRefresh = async () => {
    if (!onRefresh) return;
    setIsRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setTimeout(() => setIsRefreshing(false), 600);
    }
  };

  const handleSavePin = () => {
    if (!onUpdateEngineerPin) return;
    const cleanPin = engineerPin.trim();
    onUpdateEngineerPin(cleanPin || null);
    setPinSaved(true);
    setTimeout(() => setPinSaved(false), 2200);
  };

  const handleGenerateRandomPin = () => {
    const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    let rnd = 'E';
    for (let i = 0; i < 3; i++) {
      rnd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setEngineerPin(rnd);
    if (onUpdateEngineerPin) {
      onUpdateEngineerPin(rnd);
      setPinSaved(true);
      setTimeout(() => setPinSaved(false), 2200);
    }
  };

  const handleCopyPinOnly = () => {
    navigator.clipboard.writeText(engineerPin).then(() => {
      setCopiedPin(true);
      setTimeout(() => setCopiedPin(false), 2000);
    });
  };

  const handleCopyAll = () => {
    const projName = projectData?.header?.projectName || projectData?.name || 'Measurement Sheet';
    const text = `Site Engineer Review Portal: ${portalUrl}\nSite Engineer Passcode: ${engineerPin}\n(Project: ${projName})`;
    navigator.clipboard.writeText(text).then(() => {
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2500);
    });
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(portalUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  const handleWhatsAppShare = () => {
    const projName = projectData?.header?.projectName || projectData?.name || 'Measurement Sheet';
    const text = `Hello Engineer, please review the measurement sheet for "${projName}" on site and submit any queries/corrections here:\n${portalUrl}\n\n🔐 Site Engineer Passcode: ${engineerPin}\n(Case-insensitive passcode for engineer site access)`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const clientPinDisplay = projectData?.signPortalPin || String(projectId).slice(-4).toUpperCase();

  return (
    <div className="mts-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Site Engineer Review and Queries">
      <div
        className="mts-modal-surface"
        style={{
          maxWidth: '1080px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Executive Header */}
        <div className="mts-modal-header d-flex align-items-center justify-content-between gap-3 flex-wrap">
          <div className="d-flex align-items-center gap-3 min-w-0">
            <div
              className="mts-modal-icon-badge"
              style={{
                background: 'rgba(245, 158, 11, 0.14)',
                color: '#d97706',
                border: '1px solid rgba(245, 158, 11, 0.28)'
              }}
            >
              <HardHat size={20} />
            </div>
            <div className="min-w-0">
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <h5 className="fw-bold mb-0" style={{ fontSize: '16px', letterSpacing: '-0.01em' }}>
                  Site Engineer Review &amp; Queries
                </h5>
                {pendingCount > 0 ? (
                  <span
                    className="badge rounded-pill fw-bold"
                    style={{
                      fontSize: '10.5px',
                      background: 'rgba(245, 158, 11, 0.16)',
                      color: '#b45309',
                      border: '1px solid rgba(245, 158, 11, 0.35)'
                    }}
                  >
                    {pendingCount} Pending Review
                  </span>
                ) : (
                  <span
                    className="badge rounded-pill fw-semibold"
                    style={{
                      fontSize: '10.5px',
                      background: 'var(--mts-surface-muted)',
                      color: 'var(--mts-text-muted)',
                      border: '1px solid var(--mts-border)'
                    }}
                  >
                    {queries.length} Logged
                  </span>
                )}
              </div>
              <p className="mb-0 extra-small" style={{ color: 'var(--mts-text-muted)' }}>
                Inspect site corrections sent from the field and commit updates straight into your sheet
              </p>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2">
            {onRefresh && (
              <button
                type="button"
                className="btn btn-sm d-inline-flex align-items-center gap-1.5 fw-semibold px-3"
                style={{
                  background: 'var(--mts-surface-muted)',
                  color: 'var(--mts-text)',
                  border: '1px solid var(--mts-border)',
                  borderRadius: '10px',
                  fontSize: '12px'
                }}
                onClick={handleManualRefresh}
                disabled={isRefreshing}
                title="Check for newly submitted site queries"
              >
                <RefreshCw size={13} className={isRefreshing ? 'spin' : ''} />
                <span>{isRefreshing ? 'Syncing...' : 'Refresh'}</span>
              </button>
            )}
            <button type="button" className="mts-modal-close" onClick={onClose} aria-label="Close">
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Sub-bar: Segmented Tabs + Status Filters */}
        <div
          className="px-3 px-md-4 py-2.5 d-flex flex-wrap align-items-center justify-content-between gap-2"
          style={{
            background: 'var(--mts-surface)',
            borderBottom: '1px solid var(--mts-border)'
          }}
        >
          <div className="mts-seg-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'queries'}
              className={`mts-seg-tab ${activeTab === 'queries' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('queries')}
            >
              <Inbox size={14} />
              <span>Site Queries Inbox</span>
              {pendingCount > 0 && (
                <span className="badge rounded-pill bg-danger text-white" style={{ fontSize: '10px', padding: '2px 6px' }}>
                  {pendingCount}
                </span>
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'share'}
              className={`mts-seg-tab ${activeTab === 'share' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('share')}
            >
              <Share2 size={14} />
              <span>Share Portal &amp; PIN</span>
            </button>
          </div>

          {activeTab === 'queries' && queries.length > 0 && (
            <div className="d-flex flex-wrap align-items-center gap-1.5">
              <button
                type="button"
                className={`mts-pill-filter ${statusFilter === 'ALL' ? 'is-active' : ''}`}
                onClick={() => setStatusFilter('ALL')}
              >
                All ({queries.length})
              </button>
              <button
                type="button"
                className={`mts-pill-filter ${statusFilter === 'PENDING' ? 'is-active' : ''}`}
                onClick={() => setStatusFilter('PENDING')}
              >
                <Clock size={11} />
                Pending ({pendingCount})
              </button>
              <button
                type="button"
                className={`mts-pill-filter ${statusFilter === 'COMMITTED' ? 'is-active' : ''}`}
                onClick={() => setStatusFilter('COMMITTED')}
              >
                <CheckCircle2 size={11} />
                Committed ({committedCount})
              </button>
              {rejectedCount > 0 && (
                <button
                  type="button"
                  className={`mts-pill-filter ${statusFilter === 'REJECTED' ? 'is-active' : ''}`}
                  onClick={() => setStatusFilter('REJECTED')}
                >
                  <XCircle size={11} />
                  Rejected ({rejectedCount})
                </button>
              )}
            </div>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="mts-modal-body flex-grow-1 overflow-y-auto">
          {activeTab === 'queries' && (
            <div>
              {queries.length > 0 && (
                <div className="mb-3 position-relative" style={{ maxWidth: '360px' }}>
                  <Search
                    size={14}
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
                    className="form-control form-control-sm mts-modal-input ps-5"
                    style={{ borderRadius: '10px', height: '34px' }}
                    placeholder="Filter by engineer, area, item, or remark..."
                    value={querySearch}
                    onChange={(e) => setQuerySearch(e.target.value)}
                  />
                </div>
              )}

              {queries.length === 0 ? (
                <div className="mts-panel-card p-4 p-md-5 text-center my-2">
                  <div
                    className="d-inline-flex align-items-center justify-content-center rounded-circle mb-3"
                    style={{
                      width: '68px',
                      height: '68px',
                      background: 'var(--mts-surface-muted)',
                      border: '1px solid var(--mts-border)',
                      color: 'var(--mts-text-muted)'
                    }}
                  >
                    <Inbox size={28} />
                  </div>
                  <h6 className="fw-bold mb-1" style={{ fontSize: '15px' }}>No Site Queries Received Yet</h6>
                  <p className="extra-small mx-auto mb-3" style={{ maxWidth: '420px', color: 'var(--mts-text-muted)' }}>
                    Share the dedicated Engineer Portal link &amp; PIN with your site supervisor. Field corrections, dimension notes, and site photos appear right here for one-click approval.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm fw-semibold px-3 py-2 d-inline-flex align-items-center gap-2"
                    style={{ borderRadius: '10px' }}
                    onClick={() => setActiveTab('share')}
                  >
                    <Share2 size={14} />
                    <span>Get Engineer Portal Link</span>
                  </button>
                </div>
              ) : filteredQueries.length === 0 ? (
                <div className="mts-panel-card p-4 text-center small" style={{ color: 'var(--mts-text-muted)' }}>
                  No site queries match your current filter.
                </div>
              ) : (
                <div className="d-flex flex-column gap-3">
                  {filteredQueries.map((query, qIdx) => {
                    const isPending = query.status === 'PENDING';
                    const isCommitted = query.status === 'COMMITTED';
                    const accentColor = isPending ? '#f59e0b' : isCommitted ? '#10b981' : '#ef4444';

                    return (
                      <div
                        key={query.id || qIdx}
                        className="mts-panel-card"
                        style={{ borderLeft: `4px solid ${accentColor}` }}
                      >
                        {/* Query Header */}
                        <div
                          className="p-3 d-flex flex-wrap justify-content-between align-items-center gap-2"
                          style={{
                            borderBottom: '1px solid var(--mts-border)',
                            background: isPending
                              ? 'rgba(245, 158, 11, 0.06)'
                              : isCommitted
                                ? 'rgba(16, 185, 129, 0.06)'
                                : 'rgba(239, 68, 68, 0.05)'
                          }}
                        >
                          <div className="d-flex align-items-center gap-2.5 min-w-0">
                            <div
                              className="d-flex align-items-center justify-content-center rounded-circle fw-bold flex-shrink-0"
                              style={{
                                width: '36px',
                                height: '36px',
                                fontSize: '12px',
                                background: isPending ? 'rgba(245, 158, 11, 0.16)' : isCommitted ? 'rgba(16, 185, 129, 0.16)' : 'rgba(239, 68, 68, 0.14)',
                                color: accentColor
                              }}
                            >
                              {getInitials(query.engineerName)}
                            </div>
                            <div className="min-w-0">
                              <div className="d-flex align-items-center gap-2 flex-wrap">
                                <span className="fw-bold" style={{ fontSize: '13.5px' }}>{query.engineerName}</span>
                                <span
                                  className="badge rounded-pill extra-small fw-semibold"
                                  style={{
                                    background: 'var(--mts-surface-muted)',
                                    color: 'var(--mts-text-muted)',
                                    border: '1px solid var(--mts-border)'
                                  }}
                                >
                                  {query.engineerRole || 'Site Engineer'}
                                </span>
                                {query.phone && (
                                  <span className="extra-small font-monospace" style={{ color: 'var(--mts-text-muted)' }}>
                                    {query.phone}
                                  </span>
                                )}
                              </div>
                              <div className="extra-small" style={{ color: 'var(--mts-text-muted)' }}>
                                Query #{qIdx + 1} &bull; {new Date(query.submittedAt).toLocaleString()} &bull; {(query.changes || []).length} item{(query.changes || []).length === 1 ? '' : 's'}
                              </div>
                            </div>
                          </div>

                          <div className="d-flex align-items-center gap-2 flex-wrap">
                            {isPending && (
                              <span
                                className="badge rounded-pill fw-bold d-inline-flex align-items-center gap-1 px-2.5 py-1.5"
                                style={{
                                  fontSize: '11px',
                                  background: 'rgba(245, 158, 11, 0.16)',
                                  color: '#b45309'
                                }}
                              >
                                <Clock size={12} /> Pending Review
                              </span>
                            )}
                            {isCommitted && (
                              <span
                                className="badge rounded-pill fw-bold d-inline-flex align-items-center gap-1 px-2.5 py-1.5"
                                style={{
                                  fontSize: '11px',
                                  background: 'rgba(16, 185, 129, 0.16)',
                                  color: '#047857'
                                }}
                              >
                                <CheckCircle2 size={12} /> Committed to Sheet
                              </span>
                            )}
                            {!isPending && !isCommitted && (
                              <span
                                className="badge rounded-pill fw-bold d-inline-flex align-items-center gap-1 px-2.5 py-1.5"
                                style={{
                                  fontSize: '11px',
                                  background: 'rgba(239, 68, 68, 0.14)',
                                  color: '#b91c1c'
                                }}
                              >
                                <XCircle size={12} /> Rejected
                              </span>
                            )}

                            {isPending && onCommitQuery && (
                              <button
                                type="button"
                                className="btn btn-success btn-sm fw-bold px-3 d-inline-flex align-items-center gap-1.5 shadow-sm"
                                style={{ borderRadius: '9px', fontSize: '12px' }}
                                onClick={() => onCommitQuery(query.id)}
                              >
                                <CheckCircle2 size={14} />
                                <span>Accept &amp; Commit</span>
                              </button>
                            )}
                            {isPending && onRejectQuery && (
                              <button
                                type="button"
                                className="btn btn-outline-danger btn-sm fw-semibold px-2.5"
                                style={{ borderRadius: '9px', fontSize: '12px' }}
                                onClick={() => onRejectQuery(query.id)}
                              >
                                Reject
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Overall Remark Banner */}
                        {query.overallNote && (
                          <div
                            className="px-3 py-2 extra-small d-flex align-items-start gap-2"
                            style={{
                              background: 'var(--mts-surface-muted)',
                              borderBottom: '1px solid var(--mts-border)'
                            }}
                          >
                            <span className="fw-bold text-primary text-nowrap">Site Note:</span>
                            <span style={{ color: 'var(--mts-text)' }}>{query.overallNote}</span>
                          </div>
                        )}

                        {/* Proposed Changes Table */}
                        <div className="table-responsive">
                          <table className="table align-middle mb-0 extra-small" style={{ color: 'var(--mts-text)' }}>
                            <thead
                              className="text-uppercase"
                              style={{
                                fontSize: '10.5px',
                                background: 'var(--mts-surface-muted)',
                                color: 'var(--mts-text-muted)',
                                borderBottom: '1px solid var(--mts-border)'
                              }}
                            >
                              <tr>
                                <th className="py-2 px-3" style={{ minWidth: '170px' }}>Area &amp; Item</th>
                                <th className="py-2 px-3" style={{ minWidth: '165px' }}>Original Sheet Value</th>
                                <th className="py-2 px-3" style={{ minWidth: '185px' }}>Proposed Site Value</th>
                                <th className="py-2 px-3" style={{ minWidth: '160px' }}>Reason &amp; Photo</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(query.changes || []).map((change, cIdx) => (
                                <tr
                                  key={cIdx}
                                  style={{
                                    borderBottom: '1px solid var(--mts-border)',
                                    background: change.status === 'COMMITTED' ? 'rgba(16, 185, 129, 0.05)' : 'transparent'
                                  }}
                                >
                                  <td className="px-3 py-2.5">
                                    <div className="fw-bold">{change.areaLabel || 'Area'}</div>
                                    <div style={{ color: 'var(--mts-text-muted)' }}>
                                      {change.itemRemark || 'Line Item'}
                                    </div>
                                  </td>
                                  <td className="px-3 py-2.5">
                                    <div className="font-monospace" style={{ color: 'var(--mts-text-muted)' }}>
                                      Qty: <strong>{change.original?.quantity || '—'}</strong> &bull; L:{' '}
                                      <strong>{change.original?.length || '—'}</strong> &bull; H:{' '}
                                      <strong>{change.original?.height || '—'}</strong>
                                      {change.original?.isLess && (
                                        <span className="badge bg-danger ms-1" style={{ fontSize: '9px' }}>LESS</span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="px-3 py-2.5">
                                    <div
                                      className="d-inline-flex flex-column px-2.5 py-1.5 rounded-2"
                                      style={{
                                        background: 'rgba(59, 130, 246, 0.1)',
                                        border: '1px solid rgba(59, 130, 246, 0.22)'
                                      }}
                                    >
                                      <div className="font-monospace fw-bold text-primary d-flex align-items-center gap-1 flex-wrap">
                                        <ArrowRight size={11} />
                                        <span>
                                          Qty: {change.proposed?.quantity || '—'} &bull; L: {change.proposed?.length || '—'} &bull; H: {change.proposed?.height || '—'}
                                        </span>
                                        {change.proposed?.isLess && (
                                          <span className="badge bg-danger ms-1" style={{ fontSize: '9px' }}>LESS</span>
                                        )}
                                      </div>
                                      {change.proposed?.remark && change.proposed.remark !== change.itemRemark && (
                                        <div className="extra-small mt-0.5" style={{ color: 'var(--mts-text)' }}>
                                          &ldquo;{change.proposed.remark}&rdquo;
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                  <td className="px-3 py-2.5">
                                    <div className="fst-italic" style={{ color: 'var(--mts-text-muted)' }}>
                                      {change.reason || '—'}
                                    </div>
                                    {change.photoDataUrl && (
                                      <a
                                        href={change.photoDataUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="d-inline-flex align-items-center gap-1.5 mt-1.5 text-decoration-none"
                                        title="Open site photo evidence"
                                      >
                                        <img
                                          src={change.photoDataUrl}
                                          alt="Engineer site evidence"
                                          className="rounded border"
                                          style={{ height: '42px', width: '64px', objectFit: 'cover' }}
                                        />
                                        <span className="badge bg-primary-subtle text-primary d-inline-flex align-items-center gap-1 extra-small">
                                          <Camera size={10} /> View
                                        </span>
                                      </a>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'share' && (
            <div className="row g-3 g-md-4 align-items-start">
              {/* Left Column: Link & Security PIN */}
              <div className="col-12 col-lg-7 d-flex flex-column gap-3">
                <div className="mts-panel-card p-3 p-md-4">
                  <div className="d-flex align-items-center gap-2 mb-1">
                    <QrCode size={16} className="text-primary" />
                    <h6 className="fw-bold mb-0">Instant On-Site Review Link</h6>
                  </div>
                  <p className="extra-small mb-3" style={{ color: 'var(--mts-text-muted)' }}>
                    Send this link to your site engineer or supervisor. They can inspect all areas on mobile, measure updates, attach site photos, and send queries directly to your inbox.
                  </p>

                  <label className="form-label extra-small fw-bold text-uppercase mb-1" style={{ color: 'var(--mts-text-muted)' }}>
                    Site Engineer Portal URL
                  </label>
                  <div className="input-group input-group-sm mb-3">
                    <input
                      type="text"
                      readOnly
                      className="form-control font-monospace mts-modal-input"
                      value={portalUrl}
                    />
                    <button
                      type="button"
                      className={`btn ${copied ? 'btn-success' : 'btn-primary'} fw-bold px-3 d-inline-flex align-items-center gap-1.5`}
                      onClick={handleCopyLink}
                    >
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>

                  <div className="d-flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn btn-success btn-sm fw-bold px-3 d-inline-flex align-items-center gap-1.5"
                      style={{ borderRadius: '9px' }}
                      onClick={handleWhatsAppShare}
                    >
                      <MessageCircle size={14} />
                      <span>Share on WhatsApp (with PIN)</span>
                    </button>

                    <button
                      type="button"
                      className={`btn btn-sm ${copiedAll ? 'btn-dark' : 'btn-outline-secondary'} fw-semibold px-3 d-inline-flex align-items-center gap-1.5`}
                      style={{ borderRadius: '9px' }}
                      onClick={handleCopyAll}
                    >
                      {copiedAll ? <Check size={14} className="text-success" /> : <Copy size={14} />}
                      <span>{copiedAll ? 'Copied Invite' : 'Copy Link + PIN'}</span>
                    </button>

                    <a
                      href={`${portalUrl}?pin=${encodeURIComponent(engineerPin)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-sm btn-outline-primary fw-semibold px-3 d-inline-flex align-items-center gap-1.5"
                      style={{ borderRadius: '9px' }}
                    >
                      <ExternalLink size={13} />
                      <span>Preview Portal</span>
                    </a>
                  </div>
                </div>

                {/* Security PIN Card */}
                <div className="mts-panel-card p-3 p-md-4" style={{ borderLeft: '4px solid #f59e0b' }}>
                  <div className="d-flex align-items-center justify-content-between gap-2 mb-2 flex-wrap">
                    <div className="d-flex align-items-center gap-2">
                      <KeyRound size={16} className="text-warning" />
                      <span className="fw-bold small text-uppercase">Site Engineer Passcode</span>
                    </div>
                    <span
                      className="badge rounded-pill extra-small fw-semibold"
                      style={{
                        background: 'rgba(245, 158, 11, 0.14)',
                        color: '#b45309'
                      }}
                    >
                      Isolated from Client Sign PIN
                    </span>
                  </div>

                  <div className="d-flex align-items-center gap-2 flex-wrap mb-2.5">
                    <div className="input-group input-group-sm" style={{ width: '195px' }}>
                      <span
                        className="input-group-text font-monospace fw-bold"
                        style={{
                          background: 'var(--mts-surface-muted)',
                          color: 'var(--mts-text-muted)',
                          borderColor: 'var(--mts-border)'
                        }}
                      >
                        PIN
                      </span>
                      <input
                        type="text"
                        className="form-control font-monospace fw-bold text-primary mts-modal-input"
                        style={{ letterSpacing: '2px', fontSize: '14px', textTransform: 'uppercase' }}
                        value={engineerPin}
                        onChange={(e) => {
                          setEngineerPin(e.target.value.toUpperCase());
                          setPinSaved(false);
                        }}
                        placeholder="E6AD"
                        maxLength={15}
                      />
                    </div>

                    <button
                      type="button"
                      className={`btn btn-sm ${pinSaved ? 'btn-success' : 'btn-primary'} fw-bold px-3 d-inline-flex align-items-center gap-1`}
                      style={{ borderRadius: '8px' }}
                      onClick={handleSavePin}
                    >
                      {pinSaved ? <><Check size={13} /> Saved to Cloud</> : 'Save PIN'}
                    </button>

                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      style={{ borderRadius: '8px' }}
                      onClick={handleGenerateRandomPin}
                      title="Generate random engineer passcode"
                    >
                      <Shuffle size={14} />
                    </button>

                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      style={{ borderRadius: '8px' }}
                      onClick={handleCopyPinOnly}
                      title="Copy passcode only"
                    >
                      {copiedPin ? <Check size={14} className="text-success" /> : <Copy size={14} />}
                    </button>
                  </div>

                  <div className="extra-small d-flex align-items-center gap-1.5" style={{ color: 'var(--mts-text-muted)' }}>
                    <ShieldCheck size={13} className="text-primary flex-shrink-0" />
                    <span>
                      Engineer access uses <strong>{engineerPin}</strong>. Client sign-off remains separately protected by <code>{clientPinDisplay}</code>.
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Column: QR Pass Card */}
              <div className="col-12 col-lg-5 text-center">
                <div className="mts-qr-frame w-100">
                  <div className="extra-small fw-bold text-uppercase mb-2" style={{ color: 'var(--mts-text-muted)', letterSpacing: '0.06em' }}>
                    Field Access QR Pass
                  </div>
                  <div className="p-2.5 bg-white rounded-3 border mb-3">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt="Site Engineer QR Code"
                        style={{ width: '165px', height: '165px', display: 'block' }}
                      />
                    ) : (
                      <div style={{ width: '165px', height: '165px' }} className="d-flex align-items-center justify-content-center text-muted small">
                        Generating QR...
                      </div>
                    )}
                  </div>
                  <div className="fw-bold small mb-1">Scan with Mobile Camera on Site</div>
                  <div
                    className="badge rounded-pill font-monospace fw-bold px-3 py-1.5 mt-1"
                    style={{
                      background: 'var(--mts-surface-muted)',
                      color: 'var(--mts-text)',
                      border: '1px solid var(--mts-border)',
                      fontSize: '11.5px'
                    }}
                  >
                    PASSCODE: {engineerPin}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mts-modal-footer d-flex justify-content-between align-items-center gap-2">
          <span className="extra-small d-none d-sm-inline" style={{ color: 'var(--mts-text-muted)' }}>
            Synced with Cloud Project Portal &bull; Esc to close
          </span>
          <button
            type="button"
            className="btn btn-sm fw-semibold px-4 ms-auto"
            style={{
              background: 'var(--mts-surface-muted)',
              color: 'var(--mts-text)',
              border: '1px solid var(--mts-border)',
              borderRadius: '9px'
            }}
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
