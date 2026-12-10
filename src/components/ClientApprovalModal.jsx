import React, { useState, useRef, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  ShieldCheck,
  X,
  Link2,
  PenTool,
  Copy,
  Check,
  MessageCircle,
  Mail,
  ExternalLink,
  KeyRound,
  Eraser,
  BadgeCheck,
  AlertCircle,
  Smartphone,
  RotateCcw
} from 'lucide-react';
import { getPublicOrigin } from '../utils/api';

export default function ClientApprovalModal({
  show,
  onClose,
  approvalData,
  projectId = 'default',
  projectData,
  onSaveApproval,
  onRevokeApproval,
  onUpdatePin
}) {
  const [activeTab, setActiveTab] = useState('link'); // 'link' | 'sign'
  const [signerName, setSignerName] = useState('');
  const [company, setCompany] = useState('');
  const [designation, setDesignation] = useState('Client Representative');
  const [approvalDate, setApprovalDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);
  const [formError, setFormError] = useState('');

  // Link & Passcode states
  const [enablePin, setEnablePin] = useState(false);
  const [pinCode, setPinCode] = useState('');
  const [pinSavedMsg, setPinSavedMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');

  const canvasRef = useRef(null);

  const defaultPin = String(projectId).slice(-4).toUpperCase();

  useEffect(() => {
    if (show) {
      const existingPin = projectData?.signPortalPin || '';
      setPinCode(existingPin || defaultPin);
      setEnablePin(true);
      setPinSavedMsg('');
      setFormError('');

      if (approvalData?.approved) {
        setSignerName(approvalData.signerName || '');
        setCompany(approvalData.company || '');
        setDesignation(approvalData.designation || 'Client Representative');
        setApprovalDate(approvalData.signedAt ? approvalData.signedAt.split('T')[0] : new Date().toISOString().split('T')[0]);
        setNotes(approvalData.notes || '');
        setHasSignature(!!approvalData.signatureDataUrl);
      } else {
        setSignerName('');
        setCompany('');
        setDesignation('Client Representative');
        setApprovalDate(new Date().toISOString().split('T')[0]);
        setNotes('');
        setHasSignature(false);
      }
    }
  }, [show, approvalData, projectData, projectId, defaultPin]);

  const origin = getPublicOrigin();
  const portalUrl = `${origin}/sign/${projectId}`;
  const effectivePin = (enablePin && pinCode.trim()) || defaultPin;
  const protectedUrl = `${portalUrl}?pin=${encodeURIComponent(effectivePin)}`;

  // Generate QR code for mobile scanning
  useEffect(() => {
    if (show && portalUrl) {
      QRCode.toDataURL(protectedUrl, {
        width: 170,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' }
      }).then(url => setQrDataUrl(url)).catch(() => {});
    }
  }, [show, portalUrl, protectedUrl]);

  // Set up canvas when modal opens on sign tab
  useEffect(() => {
    if (show && activeTab === 'sign' && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (approvalData?.signatureDataUrl) {
        const img = new Image();
        img.onload = () => {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0);
        };
        img.src = approvalData.signatureDataUrl;
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
  }, [show, activeTab, approvalData]);

  useEffect(() => {
    if (!show) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [show, onClose]);

  if (!show) return null;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(protectedUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  const handleSavePinSettings = () => {
    const finalPin = ((enablePin && pinCode.trim()) || defaultPin).toUpperCase();
    setPinCode(finalPin);
    if (onUpdatePin) {
      onUpdatePin(finalPin);
    }
    setPinSavedMsg(`Access PIN "${finalPin}" saved to cloud`);
    setTimeout(() => setPinSavedMsg(''), 3000);
  };

  const projectName = projectData?.header?.projectName || 'Measurement Sheet';
  const whatsappText = encodeURIComponent(
    `Hello, please find the measurement sheet for "${projectName}" ready for your digital review and sign-off:\n${protectedUrl}\n\nSecurity Access PIN: ${effectivePin}\n(Passcode required to open)`
  );

  // Drawing handlers
  const getCoordinates = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) * (canvas.width / rect.width),
      y: (clientY - rect.top) * (canvas.height / rect.height)
    };
  };

  const startDrawing = (e) => {
    const { x, y } = getCoordinates(e);
    const ctx = canvasRef.current.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
    setHasSignature(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    e.preventDefault();
    const { x, y } = getCoordinates(e);
    const ctx = canvasRef.current.getContext('2d');
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    if (!canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    setHasSignature(false);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!signerName.trim()) {
      setFormError('Please enter the client or authorized approver name.');
      return;
    }
    setFormError('');

    let signatureDataUrl = null;
    if (canvasRef.current && hasSignature) {
      signatureDataUrl = canvasRef.current.toDataURL('image/png');
    }

    onSaveApproval({
      approved: true,
      signerName: signerName.trim(),
      company: company.trim(),
      designation: designation.trim(),
      signedAt: new Date().toISOString(),
      approvalDate,
      notes: notes.trim(),
      signatureDataUrl
    });
    onClose();
  };

  return (
    <div className="mts-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Client Approval and Digital Sign-Off">
      <div
        className="mts-modal-surface"
        style={{
          maxWidth: '960px',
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
              <ShieldCheck size={20} />
            </div>
            <div className="min-w-0">
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <h5 className="fw-bold mb-0" style={{ fontSize: '16px', letterSpacing: '-0.01em' }}>
                  Client Approval &amp; Digital Sign-Off
                </h5>
                {approvalData?.approved ? (
                  <span
                    className="badge rounded-pill fw-bold d-inline-flex align-items-center gap-1"
                    style={{
                      fontSize: '10.5px',
                      background: 'rgba(16, 185, 129, 0.16)',
                      color: '#047857',
                      border: '1px solid rgba(16, 185, 129, 0.35)'
                    }}
                  >
                    <BadgeCheck size={11} /> Approved &amp; Sealed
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
                    Awaiting Sign-Off
                  </span>
                )}
              </div>
              <p className="mb-0 extra-small" style={{ color: 'var(--mts-text-muted)' }}>
                Instant mobile client review link, access PIN protection &amp; engineering stamp
              </p>
            </div>
          </div>

          <button type="button" className="mts-modal-close" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {/* Segmented Tabs Sub-bar */}
        <div
          className="px-3 px-md-4 py-2.5 d-flex align-items-center justify-content-between gap-2 flex-wrap"
          style={{
            background: 'var(--mts-surface)',
            borderBottom: '1px solid var(--mts-border)'
          }}
        >
          <div className="mts-seg-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'link'}
              className={`mts-seg-tab ${activeTab === 'link' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('link')}
            >
              <Link2 size={14} />
              <span>1. Digital Sign-Off Link</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'sign'}
              className={`mts-seg-tab ${activeTab === 'sign' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('sign')}
            >
              <PenTool size={14} />
              <span>2. Direct On-Screen Sign-Off</span>
            </button>
          </div>

          <span className="extra-small fw-semibold d-none d-md-inline" style={{ color: 'var(--mts-text-muted)' }}>
            PIN: <code className="fw-bold">{effectivePin}</code>
          </span>
        </div>

        {/* Body */}
        <div className="mts-modal-body flex-grow-1 overflow-y-auto">
          {/* Verified Approval Status Strip */}
          {approvalData?.approved && (
            <div
              className="mts-panel-card p-3 mb-3 d-flex flex-wrap align-items-center justify-content-between gap-3"
              style={{
                borderLeft: '4px solid #10b981',
                background: 'rgba(16, 185, 129, 0.08)'
              }}
            >
              <div className="d-flex align-items-center gap-3 min-w-0">
                <div
                  className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                  style={{ width: '40px', height: '40px', background: 'rgba(16, 185, 129, 0.16)', color: '#059669' }}
                >
                  <BadgeCheck size={20} />
                </div>
                <div className="min-w-0">
                  <div className="fw-bold small" style={{ color: '#047857' }}>
                    Officially Approved &amp; Digitally Sealed
                  </div>
                  <div className="extra-small" style={{ color: 'var(--mts-text-muted)' }}>
                    Signed by <strong style={{ color: 'var(--mts-text)' }}>{approvalData.signerName}</strong> ({approvalData.designation || 'Client'}) on{' '}
                    {new Date(approvalData.signedAt || approvalData.approvalDate).toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="d-flex align-items-center gap-2">
                {approvalData.signatureDataUrl && (
                  <div className="bg-white rounded border px-2 py-1">
                    <img
                      src={approvalData.signatureDataUrl}
                      alt="Client signature"
                      style={{ height: '28px', maxWidth: '90px', objectFit: 'contain', display: 'block' }}
                    />
                  </div>
                )}
                <button
                  type="button"
                  className="btn btn-sm btn-outline-danger fw-semibold d-inline-flex align-items-center gap-1"
                  style={{ borderRadius: '8px', fontSize: '12px' }}
                  onClick={() => {
                    if (confirm('Revoke this digital approval stamp?')) {
                      onRevokeApproval();
                    }
                  }}
                >
                  <RotateCcw size={12} />
                  <span>Revoke</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 1: DIGITAL SIGN-OFF LINK */}
          {activeTab === 'link' && (
            <div className="row g-3 g-md-4 align-items-start">
              <div className="col-12 col-lg-7 d-flex flex-column gap-3">
                <div className="mts-panel-card p-3 p-md-4">
                  <div className="d-flex align-items-center gap-2 mb-1">
                    <Smartphone size={16} className="text-primary" />
                    <h6 className="fw-bold mb-0">Share with Client / Architect</h6>
                  </div>
                  <p className="extra-small mb-3" style={{ color: 'var(--mts-text-muted)' }}>
                    Send this protected link to your client or architect to review measured quantities and apply their verified digital signature on phone or tablet.
                  </p>

                  <label className="form-label extra-small fw-bold text-uppercase mb-1" style={{ color: 'var(--mts-text-muted)' }}>
                    Protected Sign-Off Link
                  </label>
                  <div className="input-group input-group-sm mb-3">
                    <input
                      type="text"
                      readOnly
                      className="form-control font-monospace mts-modal-input"
                      value={protectedUrl}
                    />
                    <button
                      type="button"
                      className={`btn ${copied ? 'btn-success' : 'btn-primary'} fw-bold px-3 d-inline-flex align-items-center gap-1.5`}
                      onClick={handleCopyLink}
                    >
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                      <span>{copied ? 'Copied' : 'Copy Link'}</span>
                    </button>
                  </div>

                  <div className="d-flex flex-wrap gap-2">
                    <a
                      href={`https://wa.me/?text=${whatsappText}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-sm btn-success fw-bold px-3 d-inline-flex align-items-center gap-1.5"
                      style={{ borderRadius: '9px' }}
                    >
                      <MessageCircle size={14} />
                      <span>Share on WhatsApp</span>
                    </a>
                    <a
                      href={`mailto:?subject=${encodeURIComponent(`Measurement Sheet for ${projectName}`)}&body=${whatsappText}`}
                      className="btn btn-sm btn-outline-secondary fw-semibold px-3 d-inline-flex align-items-center gap-1.5"
                      style={{ borderRadius: '9px' }}
                    >
                      <Mail size={14} />
                      <span>Email Link</span>
                    </a>
                    <a
                      href={protectedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-sm btn-outline-primary fw-semibold px-3 d-inline-flex align-items-center gap-1.5"
                      style={{ borderRadius: '9px' }}
                    >
                      <ExternalLink size={13} />
                      <span>Open Preview</span>
                    </a>
                  </div>
                </div>

                {/* PIN Protection Card */}
                <div className="mts-panel-card p-3 p-md-4" style={{ borderLeft: '4px solid #3b82f6' }}>
                  <div className="d-flex align-items-center justify-content-between gap-2 mb-2 flex-wrap">
                    <div className="form-check form-switch mb-0 d-flex align-items-center gap-2">
                      <input
                        className="form-check-input cursor-pointer m-0"
                        type="checkbox"
                        role="switch"
                        id="enablePinSwitch"
                        checked={enablePin}
                        onChange={(e) => setEnablePin(e.target.checked)}
                      />
                      <label className="form-check-label fw-bold small cursor-pointer d-flex align-items-center gap-1.5" htmlFor="enablePinSwitch">
                        <KeyRound size={15} className="text-warning" />
                        <span>Require Access PIN to Open Link</span>
                      </label>
                    </div>
                  </div>
                  <p className="extra-small mb-2.5" style={{ color: 'var(--mts-text-muted)' }}>
                    Clients must enter this PIN (or open via your embedded QR/link) before viewing or signing the measurement sheet.
                  </p>

                  {enablePin && (
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <input
                        type="text"
                        className="form-control form-control-sm fw-bold font-monospace text-center mts-modal-input"
                        style={{ width: '150px', letterSpacing: '2px', fontSize: '14px', textTransform: 'uppercase' }}
                        placeholder="e.g. 1234"
                        value={pinCode}
                        onChange={(e) => {
                          setPinCode(e.target.value.toUpperCase());
                          setPinSavedMsg('');
                        }}
                        maxLength={12}
                      />
                      <button
                        type="button"
                        className="btn btn-sm btn-primary fw-bold px-3"
                        style={{ borderRadius: '8px' }}
                        onClick={handleSavePinSettings}
                      >
                        Save PIN to Cloud
                      </button>
                      {pinSavedMsg && (
                        <span className="extra-small fw-semibold text-success d-inline-flex align-items-center gap-1">
                          <Check size={13} /> {pinSavedMsg}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: QR Code Card */}
              <div className="col-12 col-lg-5 text-center">
                <div className="mts-qr-frame w-100">
                  <div className="extra-small fw-bold text-uppercase mb-2" style={{ color: 'var(--mts-text-muted)', letterSpacing: '0.06em' }}>
                    Client Sign-Off QR
                  </div>
                  <div className="p-2.5 bg-white rounded-3 border mb-3">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt="Scan to Sign QR"
                        style={{ width: '165px', height: '165px', display: 'block' }}
                      />
                    ) : (
                      <div style={{ width: '165px', height: '165px' }} className="d-flex align-items-center justify-content-center">
                        <span className="spinner-border spinner-border-sm text-primary"></span>
                      </div>
                    )}
                  </div>
                  <div className="fw-bold small mb-1">Scan with Mobile to Sign</div>
                  <div className="extra-small mb-2" style={{ color: 'var(--mts-text-muted)' }}>
                    Instant approval on site &bull; No login required
                  </div>
                  <div
                    className="badge rounded-pill font-monospace fw-bold px-3 py-1.5"
                    style={{
                      background: 'var(--mts-surface-muted)',
                      color: 'var(--mts-text)',
                      border: '1px solid var(--mts-border)',
                      fontSize: '11.5px'
                    }}
                  >
                    ACCESS PIN: {effectivePin}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: DIRECT ON-SCREEN SIGN-OFF */}
          {activeTab === 'sign' && (
            <form id="directSignOffForm" onSubmit={handleSave}>
              <div className="mts-panel-card p-3 p-md-4">
                {formError && (
                  <div className="alert alert-danger py-2 px-3 small mb-3 d-flex align-items-center gap-2">
                    <AlertCircle size={15} className="flex-shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="row g-3">
                  <div className="col-12 col-md-7">
                    <label className="form-label extra-small fw-bold text-uppercase mb-1" style={{ color: 'var(--mts-text-muted)' }}>
                      Approver / Signer Name <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      className="form-control form-control-sm mts-modal-input"
                      placeholder="e.g. Mr. Rajesh Sharma / Ar. Sneha Patel"
                      value={signerName}
                      onChange={(e) => {
                        setSignerName(e.target.value);
                        if (formError) setFormError('');
                      }}
                      required
                    />
                  </div>

                  <div className="col-12 col-md-5">
                    <label className="form-label extra-small fw-bold text-uppercase mb-1" style={{ color: 'var(--mts-text-muted)' }}>
                      Approval Date
                    </label>
                    <input
                      type="date"
                      className="form-control form-control-sm mts-modal-input"
                      value={approvalDate}
                      onChange={(e) => setApprovalDate(e.target.value)}
                    />
                  </div>

                  <div className="col-12 col-md-6">
                    <label className="form-label extra-small fw-bold text-uppercase mb-1" style={{ color: 'var(--mts-text-muted)' }}>
                      Designation
                    </label>
                    <input
                      type="text"
                      className="form-control form-control-sm mts-modal-input"
                      placeholder="e.g. Client / Project Manager / PMC / Architect"
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                    />
                  </div>

                  <div className="col-12 col-md-6">
                    <label className="form-label extra-small fw-bold text-uppercase mb-1" style={{ color: 'var(--mts-text-muted)' }}>
                      Company / Firm Name
                    </label>
                    <input
                      type="text"
                      className="form-control form-control-sm mts-modal-input"
                      placeholder="e.g. Skyline Developers Ltd."
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                    />
                  </div>

                  {/* Signature Canvas Card */}
                  <div className="col-12">
                    <div className="d-flex justify-content-between align-items-center mb-1.5">
                      <label className="form-label extra-small fw-bold text-uppercase mb-0 d-flex align-items-center gap-2" style={{ color: 'var(--mts-text-muted)' }}>
                        <span>Digital Signature Pad</span>
                        {hasSignature && (
                          <span className="badge bg-success-subtle text-success rounded-pill" style={{ fontSize: '10px' }}>
                            Signature Captured
                          </span>
                        )}
                      </label>
                      <button
                        type="button"
                        className="btn btn-xs extra-small btn-outline-danger d-inline-flex align-items-center gap-1 px-2 py-0.5"
                        style={{ borderRadius: '6px' }}
                        onClick={clearCanvas}
                      >
                        <Eraser size={11} /> Clear Pad
                      </button>
                    </div>
                    <div
                      className="border rounded-3 bg-white p-1.5 position-relative"
                      style={{ touchAction: 'none' }}
                    >
                      <canvas
                        ref={canvasRef}
                        width={600}
                        height={150}
                        className="w-100"
                        style={{ cursor: 'crosshair', display: 'block', height: '140px', backgroundColor: '#fcfcfd', borderRadius: '8px' }}
                        onMouseDown={startDrawing}
                        onMouseMove={draw}
                        onMouseUp={stopDrawing}
                        onMouseLeave={stopDrawing}
                        onTouchStart={startDrawing}
                        onTouchMove={draw}
                        onTouchEnd={stopDrawing}
                      />
                      {!hasSignature && (
                        <div
                          className="position-absolute top-50 start-50 translate-middle text-muted extra-small pointer-events-none"
                          style={{ opacity: 0.55, pointerEvents: 'none' }}
                        >
                          Sign here with mouse, stylus, or finger
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="col-12">
                    <label className="form-label extra-small fw-bold text-uppercase mb-1" style={{ color: 'var(--mts-text-muted)' }}>
                      Remarks / Conditions
                    </label>
                    <textarea
                      rows={2}
                      className="form-control form-control-sm mts-modal-input"
                      placeholder="e.g. Verified on site. Deductions checked against architectural drawings."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        <div className="mts-modal-footer d-flex flex-wrap justify-content-between align-items-center gap-2">
          <span className="extra-small d-none d-sm-inline" style={{ color: 'var(--mts-text-muted)' }}>
            {activeTab === 'link' ? 'Share link or scan QR on client device' : 'Signature embeds directly on printed PDFs'}
          </span>

          <div className="d-flex align-items-center gap-2 ms-auto">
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
              Close
            </button>

            {activeTab === 'sign' && (
              <button
                type="submit"
                form="directSignOffForm"
                className="btn btn-success btn-sm fw-bold px-4 d-inline-flex align-items-center gap-1.5 shadow-sm"
                style={{ borderRadius: '9px' }}
              >
                <BadgeCheck size={15} />
                <span>{approvalData?.approved ? 'Update Sign-Off' : 'Approve & Seal Sheet'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
