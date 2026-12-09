import React, { useState, useEffect } from 'react';
import { api } from '../utils/api';

export default function AiAuditModal({
  show,
  onClose,
  projectName,
  billingMode = false,
  areas = [],
  onJumpToArea,
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState(null);

  const runAudit = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/ai/audit-sheet', {
        projectName: projectName || 'Measurement Sheet',
        billingMode: Boolean(billingMode),
        areas,
      });
      setReport(res);
    } catch (err) {
      setError(err.message || 'Failed to run AI audit.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (show) {
      runAudit();
    } else {
      setReport(null);
      setError('');
    }
  }, [show]);

  if (!show) return null;

  const badgeClass = (sev) => {
    if (sev === 'HIGH') return 'bg-danger text-white';
    if (sev === 'MEDIUM') return 'bg-warning text-dark';
    return 'bg-info-subtle text-dark border';
  };

  const scoreColor = (score) => {
    if (score >= 90) return 'text-success';
    if (score >= 70) return 'text-warning';
    return 'text-danger';
  };

  return (
    <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(15, 23, 42, 0.72)', zIndex: 1085 }}>
      <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div className="modal-content shadow-lg border-0 rounded-3 overflow-hidden">
          <div className="modal-header bg-dark text-white py-2.5 px-4">
            <div>
              <h6 className="modal-title fw-bold mb-0 d-flex align-items-center gap-2">
                <i className="bi bi-shield-check text-warning"></i>
                AI Measurement &amp; Billing Auditor
              </h6>
              <small className="text-secondary">
                Checks decimal typos, missing door/window deductions, rate outliers &amp; duplicate rows before client dispatch
              </small>
            </div>
            <button type="button" className="btn-close btn-close-white" onClick={onClose} />
          </div>

          <div className="modal-body p-4 bg-light">
            {loading && (
              <div className="text-center py-5">
                <div className="spinner-border text-primary mb-3" role="status" />
                <div className="fw-bold text-dark">Auditing {areas.length} measurement area(s) with Gemini AI...</div>
                <div className="extra-small text-muted mt-1">Scanning dimensions, deductions, rates, and unit consistency</div>
              </div>
            )}

            {error && !loading && (
              <div className="alert alert-danger small">
                <i className="bi bi-exclamation-triangle-fill me-2" />
                {error}
              </div>
            )}

            {report && !loading && (
              <>
                {/* Summary Score Strip */}
                <div className="card border-0 shadow-xs mb-3">
                  <div className="card-body d-flex flex-wrap align-items-center justify-content-between gap-3 py-3 px-4">
                    <div className="d-flex align-items-center gap-3">
                      <div className={`fw-bolder font-monospace ${scoreColor(report.score)}`} style={{ fontSize: '2.1rem', lineHeight: 1 }}>
                        {report.score}%
                      </div>
                      <div>
                        <div className="fw-bold text-dark text-uppercase small">Sheet Audit Confidence</div>
                        <div className="extra-small text-muted">
                          Audited {report.totalAreasAudited} area(s) &bull; Engine:{' '}
                          <span className="fw-semibold text-primary">{report.source}</span>
                        </div>
                      </div>
                    </div>

                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <span className="badge bg-danger px-2.5 py-1.5">High: {report.summary?.high || 0}</span>
                      <span className="badge bg-warning text-dark px-2.5 py-1.5">Medium: {report.summary?.medium || 0}</span>
                      <span className="badge bg-info-subtle text-dark border px-2.5 py-1.5">Low: {report.summary?.low || 0}</span>
                    </div>
                  </div>
                </div>

                {/* All Clean State */}
                {(!report.issues || report.issues.length === 0) ? (
                  <div className="card border-success border-opacity-50 bg-success-subtle text-center py-4 px-3">
                    <i className="bi bi-patch-check-fill text-success fs-1 d-block mb-2" />
                    <h6 className="fw-bold text-success mb-1">Zero Anomalies Detected!</h6>
                    <p className="text-dark small mb-0">
                      All measurements, unit silos, deductions, and rates look consistent and ready for PDF/Client dispatch.
                    </p>
                  </div>
                ) : (
                  <div className="d-flex flex-column gap-2.5">
                    {report.issues.map((issue, idx) => (
                      <div key={idx} className="card border shadow-2xs">
                        <div className="card-body p-3">
                          <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-1">
                            <div className="d-flex align-items-center gap-2 flex-wrap">
                              <span className={`badge ${badgeClass(issue.severity)} extra-small fw-bold`}>
                                {issue.severity}
                              </span>
                              <span className="badge bg-light text-dark border extra-small fw-semibold">
                                {issue.category}
                              </span>
                              {issue.fromAi && (
                                <span className="badge bg-primary-subtle text-primary extra-small">
                                  <i className="bi bi-stars me-1" />Gemini AI
                                </span>
                              )}
                              <span className="extra-small fw-bold text-muted text-uppercase">
                                {issue.location}
                              </span>
                            </div>

                            {onJumpToArea && issue.areaId && (
                              <button
                                type="button"
                                className="btn btn-xs btn-outline-primary fw-bold px-2"
                                onClick={() => {
                                  onJumpToArea(issue.areaId);
                                  onClose();
                                }}
                              >
                                Jump to Area →
                              </button>
                            )}
                          </div>

                          <div className="fw-bold text-dark small mt-1">{issue.title}</div>
                          <div className="text-secondary extra-small mt-0.5">{issue.detail}</div>
                          {issue.suggestion && (
                            <div className="extra-small text-primary fw-semibold mt-1">
                              <i className="bi bi-lightbulb-fill text-warning me-1" />
                              Fix: {issue.suggestion}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="modal-footer bg-white py-2">
            <button type="button" className="btn btn-sm btn-outline-primary fw-bold" onClick={runAudit} disabled={loading}>
              <i className="bi bi-arrow-clockwise me-1" /> Re-Run Audit
            </button>
            <button type="button" className="btn btn-sm btn-dark fw-bold px-3" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
