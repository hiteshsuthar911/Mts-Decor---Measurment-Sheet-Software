import React, { useState, useEffect, useMemo } from 'react';
import { X, Copy, Check, Link2, CheckCheck, Send, MessageSquareText } from 'lucide-react';
import { buildWhatsAppBillMessage, shareViaWhatsApp, formatCurrencyINR } from '../utils/whatsappShare';
import { getPublicOrigin } from '../utils/api';

const QUICK_NOTE_PRESETS = [
  { id: 'verify', label: 'Verify & Approve', text: 'Kindly verify and approve the measurements so we can proceed with billing.' },
  { id: 'ra_bill', label: 'RA Bill Review', text: 'RA Bill is attached/linked for your review and certification.' },
  { id: 'followup', label: 'Payment Follow-up', text: 'Gentle reminder to process payment clearance at your convenience.' },
  { id: 'confirm_qty', label: 'Confirm Quantities', text: 'Please confirm the executed quantities and deductions listed.' },
];

/**
 * Renders WhatsApp formatting (*bold*, _italic_) cleanly for live chat-bubble preview.
 */
function renderWhatsAppFormattedLine(line, lineIdx) {
  const parts = String(line).split(/(\*[^*]+\*|_[^_]+_)/g);
  return (
    <React.Fragment key={lineIdx}>
      {parts.map((part, idx) => {
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
          return <strong key={idx}>{part.slice(1, -1)}</strong>;
        }
        if (part.startsWith('_') && part.endsWith('_') && part.length > 2) {
          return <em key={idx} style={{ opacity: 0.88 }}>{part.slice(1, -1)}</em>;
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
      {'\n'}
    </React.Fragment>
  );
}

export default function WhatsAppShareModal({
  show,
  isOpen,
  onClose,
  projectId,
  projectName = '',
  folderName = '',
  clientName = '',
  location = '',
  billNumber = '',
  totalAmount = 0,
  formattedAmount = '',
  clientPhone = '',
  verificationPin = '',
  senderName = 'MTS Decor Billing Team'
}) {
  const visible = Boolean(show ?? isOpen);
  const [phone, setPhone] = useState(clientPhone || '');
  const [customNote, setCustomNote] = useState('');
  const [includePdfLink, setIncludePdfLink] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (visible) {
      setPhone(clientPhone || '');
      setCopied(false);
    }
  }, [visible, clientPhone]);

  const publicPdfUrl = projectId
    ? `${getPublicOrigin()}/pdf/${projectId}`
    : '';

  const amountDisplay = formattedAmount || formatCurrencyINR(totalAmount);

  const messageText = useMemo(() => {
    return buildWhatsAppBillMessage({
      projectName: projectName || 'Measurement Sheet',
      folderName,
      clientName,
      location,
      billNumber,
      totalAmount,
      formattedAmount,
      publicPdfUrl: includePdfLink ? publicPdfUrl : '',
      verificationPin,
      senderName,
      customNote: customNote.trim()
    });
  }, [
    projectName,
    folderName,
    clientName,
    location,
    billNumber,
    totalAmount,
    formattedAmount,
    includePdfLink,
    publicPdfUrl,
    verificationPin,
    senderName,
    customNote
  ]);

  const previewTime = useMemo(() => {
    return new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  }, []);

  if (!visible) return null;

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API fallback ignored if denied
    }
  };

  const handleSend = () => {
    shareViaWhatsApp({
      phone: phone.trim(),
      message: messageText
    });
  };

  return (
    <div className="mts-modal-backdrop" onClick={onClose}>
      <div
        className="mts-modal-surface"
        style={{ maxWidth: '580px', maxHeight: '92vh', display: 'flex', flexDirection: 'column' }}
        onClick={e => e.stopPropagation()}
      >
        {/* ── Executive Dark-Emerald WhatsApp Header ── */}
        <div className="mts-wa-header d-flex align-items-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-3 min-w-0">
            <div
              className="d-flex align-items-center justify-content-center rounded-3 flex-shrink-0 shadow-sm"
              style={{ width: '42px', height: '42px', backgroundColor: '#25d366', color: '#062c1b' }}
            >
              <i className="bi bi-whatsapp fs-5" />
            </div>
            <div className="min-w-0">
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <h5 className="m-0 fw-bold text-white" style={{ fontSize: '15.5px', letterSpacing: '-0.2px' }}>
                  WhatsApp Bill Dispatch
                </h5>
                {Number(totalAmount) > 0 && (
                  <span
                    className="badge rounded-pill fw-bold px-2 py-1"
                    style={{
                      fontSize: '11px',
                      backgroundColor: 'rgba(37, 211, 102, 0.2)',
                      color: '#86efac',
                      border: '1px solid rgba(37, 211, 102, 0.4)'
                    }}
                  >
                    {amountDisplay}
                  </span>
                )}
              </div>
              <div className="text-truncate mt-1" style={{ fontSize: '12px', color: 'rgba(255,255,255,0.78)' }}>
                {projectName || 'Measurement Sheet'}
                {clientName ? ` • ${clientName}` : ''}
              </div>
            </div>
          </div>

          <button
            type="button"
            className="mts-modal-close flex-shrink-0"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.12)',
              borderColor: 'rgba(255, 255, 255, 0.2)',
              color: '#ffffff'
            }}
            onClick={onClose}
            aria-label="Close WhatsApp modal"
          >
            <X size={16} />
          </button>
        </div>

        {/* ── Modal Body ── */}
        <div className="mts-modal-body overflow-auto flex-grow-1 d-flex flex-column gap-3">
          {/* Recipient WhatsApp Phone */}
          <div>
            <div className="d-flex align-items-center justify-content-between mb-1">
              <label className="fw-bold" style={{ fontSize: '12px', color: 'var(--mts-text)' }}>
                Client WhatsApp Number
              </label>
              <span style={{ fontSize: '11px', color: 'var(--mts-text-muted)' }}>
                Optional — leave blank to pick contact
              </span>
            </div>
            <div className="mts-wa-field-card d-flex align-items-stretch">
              <span className="mts-wa-prefix flex-shrink-0">
                <span>🇮🇳</span>
                <span>+91</span>
              </span>
              <input
                type="tel"
                className="mts-wa-input"
                placeholder="e.g. 98200 12345"
                value={phone}
                onChange={e => setPhone(e.target.value)}
              />
            </div>
          </div>

          {/* Custom Note & Quick Presets */}
          <div>
            <div className="d-flex align-items-center justify-content-between mb-1">
              <label className="fw-bold d-inline-flex align-items-center gap-1" style={{ fontSize: '12px', color: 'var(--mts-text)' }}>
                <MessageSquareText size={13} style={{ color: 'var(--mts-emerald)' }} />
                <span>Custom Note</span>
              </label>
              {customNote && (
                <button
                  type="button"
                  className="btn btn-link p-0 text-decoration-none"
                  style={{ fontSize: '11px', color: 'var(--mts-text-muted)' }}
                  onClick={() => setCustomNote('')}
                >
                  Clear
                </button>
              )}
            </div>

            <div className="mts-wa-field-card mb-2">
              <input
                type="text"
                className="mts-wa-input"
                placeholder="e.g. Please verify and approve so we can proceed with billing..."
                value={customNote}
                onChange={e => setCustomNote(e.target.value)}
              />
            </div>

            <div className="d-flex flex-wrap gap-1">
              {QUICK_NOTE_PRESETS.map(preset => {
                const isActive = customNote === preset.text;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`mts-wa-preset ${isActive ? 'is-active' : ''}`}
                    onClick={() => setCustomNote(isActive ? '' : preset.text)}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Public PDF Verification Link Option */}
          {publicPdfUrl && (
            <label
              className="mts-attach-item"
              style={{ padding: '8px 12px' }}
            >
              <div className="d-flex align-items-center gap-2 min-w-0">
                <input
                  type="checkbox"
                  className="form-check-input mt-0 flex-shrink-0"
                  checked={includePdfLink}
                  onChange={e => setIncludePdfLink(e.target.checked)}
                />
                <Link2 size={15} className="flex-shrink-0" style={{ color: 'var(--mts-emerald)' }} />
                <div className="min-w-0">
                  <div className="fw-bold text-truncate" style={{ fontSize: '12px', color: 'var(--mts-text)' }}>
                    Include Official PDF Portal Link
                  </div>
                  <div className="text-truncate" style={{ fontSize: '10.5px', color: 'var(--mts-text-muted)' }}>
                    {publicPdfUrl}
                  </div>
                </div>
              </div>
            </label>
          )}

          {/* Live WhatsApp Chat Bubble Preview */}
          <div>
            <div className="d-flex align-items-center justify-content-between mb-1">
              <span className="fw-bold" style={{ fontSize: '12px', color: 'var(--mts-text)' }}>
                WhatsApp Message Preview
              </span>
              <button
                type="button"
                className="mts-editor-btn rounded-pill px-2"
                onClick={handleCopyText}
              >
                {copied ? <Check size={12} style={{ color: 'var(--mts-emerald)' }} /> : <Copy size={12} />}
                <span>{copied ? 'Copied' : 'Copy Text'}</span>
              </button>
            </div>

            <div className="mts-wa-chat-canvas">
              <div className="mts-wa-bubble" style={{ whiteSpace: 'pre-wrap' }}>
                {messageText.split('\n').map((line, i) => renderWhatsAppFormattedLine(line, i))}
                <div className="mts-wa-bubble-meta">
                  <span>{previewTime}</span>
                  <CheckCheck size={13} style={{ color: '#38bdf8' }} />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Footer Actions ── */}
        <div className="mts-modal-footer d-flex align-items-center justify-content-between gap-2 flex-wrap">
          <span style={{ fontSize: '11.5px', color: 'var(--mts-text-muted)' }}>
            Opens WhatsApp Web or mobile app
          </span>
          <div className="d-flex align-items-center gap-2 ms-auto">
            <button
              type="button"
              className="btn btn-sm btn-light border px-3 py-2 fw-semibold"
              style={{ fontSize: '12.5px' }}
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-sm text-white px-3 py-2 fw-bold d-inline-flex align-items-center gap-2 shadow-sm"
              style={{
                background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                border: 'none',
                fontSize: '12.5px'
              }}
              onClick={handleSend}
            >
              <Send size={14} />
              <span>Send via WhatsApp</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
