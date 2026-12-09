import React, { useState, useEffect, useRef } from 'react';
import { 
  Mail, 
  Send, 
  Paperclip, 
  X, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  Sparkles, 
  Plus, 
  Trash2,
  FileCheck2,
  Bold,
  Italic,
  List,
  Eye,
  Download,
  FileText,
  Building,
  User,
  Check,
  ExternalLink,
  Share2
} from 'lucide-react';
import { EMAIL_TEMPLATES, replacePlaceholders } from '../utils/mailTemplates';
import { mailApi } from '../utils/mailApi';
import { getAllPdfFiles, downloadPdfFromBase64, getPdfFile } from '../utils/storage';
import { shareViaWhatsApp } from '../utils/whatsappShare';

export default function MailDispatchModal({
  show,
  onClose,
  projectId,
  projectName = '',
  clientName = '',
  clientEmail = '',
  billAmount = '',
  onSuccess
}) {
  const [senderEmail, setSenderEmail] = useState('');
  const [senderName, setSenderName] = useState('MTS Decor Billing Team');
  const [toInput, setToInput] = useState('');
  const [toList, setToList] = useState([]);
  const [ccInput, setCcInput] = useState('');
  const [ccList, setCcList] = useState([]);
  const [showCc, setShowCc] = useState(false);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [activeTemplate, setActiveTemplate] = useState('ra_bill');
  const [editorMode, setEditorMode] = useState('compose'); // 'compose' | 'preview'
  const [availablePdfs, setAvailablePdfs] = useState([]);
  const [selectedPdfIds, setSelectedPdfIds] = useState([]);
  const [includeLiveSheet, setIncludeLiveSheet] = useState(true);
  const [customAttachments, setCustomAttachments] = useState([]);
  const [sending, setSending] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const [focusedField, setFocusedField] = useState(null);

  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);

  // Initialize data when modal opens
  useEffect(() => {
    if (show) {
      setStatusMessage(null);
      setEditorMode('compose');

      // 1. Fetch Mail Config
      mailApi.getConfig().then(cfg => {
        if (cfg) {
          setSenderEmail(cfg.senderEmail || '');
          setSenderName(cfg.senderName || 'MTS Decor Billing Team');
        }
      }).catch(() => {});

      // 2. Setup Client Email
      if (clientEmail && clientEmail.trim()) {
        const clean = clientEmail.trim();
        setToList([clean]);
      } else {
        setToList([]);
      }
      setCcList([]);
      setShowCc(false);

      // 3. Fetch Stored Project PDFs
      getAllPdfFiles().then(pdfs => {
        if (pdfs && pdfs.length) {
          setAvailablePdfs(pdfs);
          const matching = pdfs.filter(p => p.projectId === projectId || (projectName && p.projectName === projectName));
          if (matching.length) {
            setSelectedPdfIds(matching.map(m => m._id));
          } else {
            setSelectedPdfIds([]);
          }
        }
      }).catch(() => {});

      // 4. Apply default template
      const defaultTpl = EMAIL_TEMPLATES.find(t => t.id === 'ra_bill');
      if (defaultTpl) {
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        const portalLink = projectId ? `${origin}/sign/${projectId}` : `${origin}/sign`;
        
        setSubject(replacePlaceholders(defaultTpl.subject, {
          projectName: projectName || 'Project',
          clientName: clientName || 'Client',
          billAmount: billAmount ? Number(billAmount).toLocaleString('en-IN') : '0.00',
        }));

        setBody(replacePlaceholders(defaultTpl.body, {
          projectName: projectName || 'Project',
          clientName: clientName || 'Valued Client',
          billAmount: billAmount ? Number(billAmount).toLocaleString('en-IN') : '0.00',
          portalLink: portalLink,
        }));
      }
    }
  }, [show, projectId, projectName, clientName, clientEmail, billAmount]);

  if (!show) return null;

  const handleAddEmail = (type, val) => {
    const trimmed = val.trim().replace(/^[,\s]+|[,\s]+$/g, '');
    if (!trimmed) return;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      setStatusMessage({ type: 'error', text: `"${trimmed}" is not a valid email address.` });
      return;
    }

    if (type === 'to') {
      if (!toList.includes(trimmed)) setToList([...toList, trimmed]);
      setToInput('');
    } else {
      if (!ccList.includes(trimmed)) setCcList([...ccList, trimmed]);
      setCcInput('');
    }
    setStatusMessage(null);
  };

  const removeEmail = (type, idx) => {
    if (type === 'to') setToList(toList.filter((_, i) => i !== idx));
    else setCcList(ccList.filter((_, i) => i !== idx));
  };

  const handleApplyTemplate = (tplId) => {
    setActiveTemplate(tplId);
    const tpl = EMAIL_TEMPLATES.find(t => t.id === tplId);
    if (!tpl) return;

    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const portalLink = projectId ? `${origin}/sign/${projectId}` : `${origin}/sign`;

    setSubject(replacePlaceholders(tpl.subject, {
      projectName: projectName || 'Project',
      clientName: clientName || 'Client',
      billAmount: billAmount ? Number(billAmount).toLocaleString('en-IN') : '0.00',
    }));

    setBody(replacePlaceholders(tpl.body, {
      projectName: projectName || 'Project',
      clientName: clientName || 'Valued Client',
      billAmount: billAmount ? Number(billAmount).toLocaleString('en-IN') : '0.00',
      portalLink: portalLink,
    }));
  };

  const handleInsertTag = (tagKey) => {
    const token = `{{${tagKey}}}`;
    const textarea = textareaRef.current;
    if (!textarea) {
      setBody(prev => prev + ' ' + token);
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const next = body.substring(0, start) + token + body.substring(end);
    setBody(next);
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + token.length, start + token.length);
    }, 50);
  };

  const applyFormat = (prefix, suffix = '') => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = body.substring(start, end) || 'text';
    const formatted = `${prefix}${selectedText}${suffix}`;
    const newBody = body.substring(0, start) + formatted + body.substring(end);
    setBody(newBody);
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, start + prefix.length + selectedText.length);
    }, 50);
  };

  const togglePdf = (pdfId) => {
    setSelectedPdfIds(prev => 
      prev.includes(pdfId) ? prev.filter(id => id !== pdfId) : [...prev, pdfId]
    );
  };

  const handleDownloadPdf = async (pdf) => {
    try {
      if (pdf.base64Data) {
        downloadPdfFromBase64(pdf.fileName, pdf.base64Data);
      } else if (pdf._id) {
        const fullPdf = await getPdfFile(pdf._id);
        if (fullPdf && fullPdf.base64Data) {
          downloadPdfFromBase64(fullPdf.fileName || pdf.fileName, fullPdf.base64Data);
        }
      }
    } catch {
      // silent
    }
  };

  const handleUploadCustom = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    files.forEach(f => {
      if (f.size > 15 * 1024 * 1024) {
        setStatusMessage({ type: 'error', text: `"${f.name}" exceeds 15MB size limit.` });
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setCustomAttachments(prev => [
          ...prev,
          {
            fileName: f.name,
            fileSize: f.size,
            fileType: f.type || 'application/pdf',
            fileBase64: reader.result,
          }
        ]);
      };
      reader.readAsDataURL(f);
    });
    e.target.value = '';
  };

  const handleSend = async (isTest = false) => {
    setStatusMessage(null);
    if (!isTest && toList.length === 0) {
      setStatusMessage({ type: 'error', text: 'Please specify at least one recipient email address.' });
      return;
    }
    if (!subject.trim()) {
      setStatusMessage({ type: 'error', text: 'Email subject cannot be empty.' });
      return;
    }

    const recipients = isTest ? [senderEmail || 'billing@mtsdecor.com'] : toList;
    if (isTest && !senderEmail) {
      setStatusMessage({ type: 'error', text: 'Sender email not configured. Please verify your email settings.' });
      return;
    }

    setSending(true);
    try {
      const payload = {
        to: recipients,
        cc: isTest ? [] : ccList,
        subject: isTest ? `[TEST COPY] ${subject}` : subject,
        bodyText: body,
        projectId: projectId || null,
        projectName: projectName || '',
        clientName: clientName || '',
        attachedPdfIds: selectedPdfIds,
        customAttachments: customAttachments,
        sentBy: 'MTS Decor Billing',
      };

      const res = await mailApi.sendEmail(payload);
      setStatusMessage({
        type: 'success',
        text: isTest 
          ? `Test email sent to ${senderEmail}!` 
          : `Email successfully dispatched to ${toList.join(', ')}!`
      });

      if (!isTest) {
        setTimeout(() => {
          if (onSuccess) onSuccess();
          onClose();
        }, 1600);
      }
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err.message || 'Failed to dispatch email. Please verify SMTP/Resend settings.'
      });
    } finally {
      setSending(false);
    }
  };

  const relevantPdfs = availablePdfs.filter(p => {
    if (!projectId) return true;
    return p.projectId === projectId || (projectName && p.projectName === projectName);
  });

  const totalAttachmentsCount = (includeLiveSheet ? 1 : 0) + selectedPdfIds.length + customAttachments.length;

  const previewText = replacePlaceholders(body, {
    projectName: projectName || 'Project',
    clientName: clientName || 'Valued Client',
    billAmount: billAmount ? Number(billAmount).toLocaleString('en-IN') : '0.00',
    portalLink: projectId ? `${window.location.origin}/sign/${projectId}` : `${window.location.origin}/sign`,
    date: new Date().toLocaleDateString('en-IN')
  });

  return (
    <div
      className="mts-modal-backdrop"
      onClick={onClose}
    >
      <div
        className="mts-modal-surface"
        style={{
          maxWidth: '980px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column'
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* ── Sleek Executive Header ── */}
        <div className="mts-modal-header d-flex align-items-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-3 min-w-0">
            <div
              className="d-flex align-items-center justify-content-center rounded-3 text-white shadow-sm flex-shrink-0"
              style={{ width: '42px', height: '42px', background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)' }}
            >
              <Mail size={20} />
            </div>
            <div className="min-w-0">
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <h5 className="m-0 fw-bold" style={{ fontSize: '15.5px', letterSpacing: '-0.2px' }}>
                  Email Bill &amp; Measurement Sheet
                </h5>
                <span
                  className="badge rounded-pill fw-semibold px-2 py-1"
                  style={{
                    fontSize: '10.5px',
                    backgroundColor: 'var(--mts-accent-soft)',
                    color: 'var(--mts-accent)',
                    border: '1px solid var(--mts-accent-border)'
                  }}
                >
                  MTS Official Dispatch
                </span>
              </div>
              <div className="d-flex align-items-center flex-wrap gap-2 mt-1" style={{ fontSize: '12px', color: 'var(--mts-text-muted)' }}>
                {projectName && (
                  <span>
                    Project: <strong style={{ color: 'var(--mts-text)' }}>{projectName}</strong>
                  </span>
                )}
                {clientName && (
                  <span>• Client: <strong style={{ color: 'var(--mts-text)' }}>{clientName}</strong></span>
                )}
                {billAmount && (
                  <span
                    className="badge rounded-pill fw-bold px-2 py-1"
                    style={{
                      fontSize: '11px',
                      backgroundColor: 'var(--mts-emerald-soft)',
                      color: 'var(--mts-emerald)',
                      border: '1px solid var(--mts-emerald-border)'
                    }}
                  >
                    ₹{Number(billAmount).toLocaleString('en-IN')}
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="mts-modal-close flex-shrink-0"
            onClick={onClose}
            aria-label="Close email dispatch modal"
          >
            <X size={16} />
          </button>
        </div>

        {/* ── Status Notification Alert ── */}
        {statusMessage && (
          <div
            className="mx-4 mt-3 px-3 py-2 rounded-3 d-flex align-items-center gap-2 border"
            style={{
              backgroundColor: statusMessage.type === 'success' ? 'var(--mts-emerald-soft)' : 'rgba(239, 68, 68, 0.1)',
              borderColor: statusMessage.type === 'success' ? 'var(--mts-emerald-border)' : 'rgba(239, 68, 68, 0.35)',
              color: statusMessage.type === 'success' ? 'var(--mts-emerald)' : '#dc2626',
              fontSize: '12.5px'
            }}
          >
            {statusMessage.type === 'success' ? <CheckCircle2 size={16} className="flex-shrink-0" /> : <AlertCircle size={16} className="flex-shrink-0" />}
            <span className="fw-semibold">{statusMessage.text}</span>
          </div>
        )}

        {/* ── Modal Form Body ── */}
        <div className="mts-modal-body overflow-auto flex-grow-1">
          <div className="row g-3">

            {/* ══════════════════════════════════════════════════════
                LEFT COLUMN: Modern Email Composer
            ══════════════════════════════════════════════════════ */}
            <div className="col-12 col-lg-7 d-flex flex-column gap-3">

              {/* Recipient & Subject Card */}
              <div className={`mts-composer-box ${focusedField === 'to' || focusedField === 'cc' || focusedField === 'subject' ? 'is-focused' : ''}`}>
                {/* 'To' Row */}
                <div className="mts-composer-row">
                  <span className="mts-composer-label">To</span>

                  <div className="d-flex flex-wrap align-items-center gap-2 flex-grow-1" style={{ minHeight: '30px' }}>
                    {toList.map((email, i) => (
                      <span key={i} className="mts-email-chip">
                        <User size={11} />
                        <span>{email}</span>
                        <button
                          type="button"
                          className="btn btn-link p-0 border-0 d-inline-flex align-items-center"
                          style={{ color: 'inherit', lineHeight: 1 }}
                          onClick={() => removeEmail('to', i)}
                          aria-label={`Remove ${email}`}
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}

                    <input
                      type="email"
                      className="mts-composer-input"
                      placeholder={toList.length === 0 ? 'Enter client email (e.g. client@company.com)...' : 'Add another email...'}
                      value={toInput}
                      onFocus={() => setFocusedField('to')}
                      onBlur={() => {
                        setFocusedField(null);
                        handleAddEmail('to', toInput);
                      }}
                      onChange={e => setToInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' || e.key === ',') {
                          e.preventDefault();
                          handleAddEmail('to', toInput);
                        }
                      }}
                    />
                  </div>

                  {!showCc && (
                    <button
                      type="button"
                      className="btn btn-link p-0 text-decoration-none fw-bold pt-1 flex-shrink-0"
                      style={{ fontSize: '12px', color: 'var(--mts-accent)' }}
                      onClick={() => setShowCc(true)}
                    >
                      + Cc
                    </button>
                  )}
                </div>

                {/* 'Cc' Row */}
                {showCc && (
                  <div className="mts-composer-row is-cc">
                    <span className="mts-composer-label">Cc</span>
                    <div className="d-flex flex-wrap align-items-center gap-2 flex-grow-1" style={{ minHeight: '28px' }}>
                      {ccList.map((email, i) => (
                        <span key={i} className="mts-email-chip mts-email-chip--cc">
                          <span>{email}</span>
                          <button
                            type="button"
                            className="btn btn-link p-0 border-0 d-inline-flex align-items-center"
                            style={{ color: 'var(--mts-text-muted)', lineHeight: 1 }}
                            onClick={() => removeEmail('cc', i)}
                          >
                            <X size={11} />
                          </button>
                        </span>
                      ))}
                      <input
                        type="email"
                        className="mts-composer-input"
                        placeholder="Add CC email (accountant, director, PMC)..."
                        value={ccInput}
                        onFocus={() => setFocusedField('cc')}
                        onBlur={() => {
                          setFocusedField(null);
                          handleAddEmail('cc', ccInput);
                        }}
                        onChange={e => setCcInput(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter' || e.key === ',') {
                            e.preventDefault();
                            handleAddEmail('cc', ccInput);
                          }
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn btn-link p-0 text-decoration-none pt-1 flex-shrink-0"
                      style={{ fontSize: '11.5px', color: 'var(--mts-text-muted)' }}
                      onClick={() => setShowCc(false)}
                    >
                      Hide
                    </button>
                  </div>
                )}

                {/* Subject Row */}
                <div className="mts-composer-row">
                  <span className="mts-composer-label">Sub</span>
                  <input
                    type="text"
                    className="mts-composer-input fw-semibold"
                    placeholder="Enter email subject..."
                    value={subject}
                    onFocus={() => setFocusedField('subject')}
                    onBlur={() => setFocusedField(null)}
                    onChange={e => setSubject(e.target.value)}
                  />
                </div>
              </div>

              {/* Quick Suggestion Pill for Client Email (if known) */}
              {clientEmail && !toList.includes(clientEmail.trim()) && (
                <div className="d-flex align-items-center gap-2">
                  <span style={{ fontSize: '11.5px', color: 'var(--mts-text-muted)', fontWeight: 600 }}>Quick Add:</span>
                  <button
                    type="button"
                    className="mts-tpl-pill is-active"
                    onClick={() => setToList([...toList, clientEmail.trim()])}
                  >
                    <Plus size={12} />
                    <span>{clientEmail}</span>
                  </button>
                </div>
              )}

              {/* ── Template & Mode Switcher Bar ── */}
              <div className="mts-tpl-bar d-flex flex-column gap-2">
                <div className="d-flex align-items-center justify-content-between gap-2 flex-wrap">
                  <span className="d-inline-flex align-items-center gap-1 fw-bold" style={{ fontSize: '11.5px', color: 'var(--mts-text-muted)' }}>
                    <Sparkles size={13} style={{ color: '#f59e0b' }} />
                    <span>Email Template</span>
                  </span>

                  <div className="mts-seg-switch">
                    <button
                      type="button"
                      className={`mts-seg-btn ${editorMode === 'compose' ? 'is-active' : ''}`}
                      onClick={() => setEditorMode('compose')}
                    >
                      Compose
                    </button>
                    <button
                      type="button"
                      className={`mts-seg-btn ${editorMode === 'preview' ? 'is-active' : ''}`}
                      onClick={() => setEditorMode('preview')}
                    >
                      <Eye size={12} />
                      <span>Preview</span>
                    </button>
                  </div>
                </div>

                <div className="mts-tpl-grid">
                  {EMAIL_TEMPLATES.map(tpl => {
                    const isActive = activeTemplate === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        className={`mts-tpl-pill ${isActive ? 'is-active' : ''}`}
                        onClick={() => handleApplyTemplate(tpl.id)}
                      >
                        <span
                          className="rounded-circle flex-shrink-0"
                          style={{ width: '7px', height: '7px', backgroundColor: tpl.badgeColor || '#3b82f6' }}
                        />
                        <span>{tpl.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ── Message Body Editor or Live Letterhead Preview ── */}
              {editorMode === 'compose' ? (
                <div className="mts-editor-card">
                  <div className="mts-editor-toolbar">
                    <div className="d-flex align-items-center gap-1">
                      <button
                        type="button"
                        className="mts-editor-btn"
                        onClick={() => applyFormat('**', '**')}
                        title="Bold"
                      >
                        <Bold size={13} />
                      </button>
                      <button
                        type="button"
                        className="mts-editor-btn"
                        onClick={() => applyFormat('*', '*')}
                        title="Italic"
                      >
                        <Italic size={13} />
                      </button>
                      <button
                        type="button"
                        className="mts-editor-btn"
                        onClick={() => applyFormat('\n• ')}
                        title="Bullet List"
                      >
                        <List size={13} />
                      </button>
                    </div>

                    <div className="d-flex align-items-center flex-wrap gap-1">
                      <span style={{ fontSize: '11px', color: 'var(--mts-text-muted)', marginRight: '4px' }}>Insert:</span>
                      <button type="button" className="mts-editor-btn rounded-pill px-2" onClick={() => handleInsertTag('clientName')}>
                        + Client
                      </button>
                      <button type="button" className="mts-editor-btn rounded-pill px-2" onClick={() => handleInsertTag('billAmount')}>
                        + Amount
                      </button>
                      <button type="button" className="mts-editor-btn rounded-pill px-2" onClick={() => handleInsertTag('portalLink')}>
                        + Portal Link
                      </button>
                    </div>
                  </div>

                  <textarea
                    ref={textareaRef}
                    rows={8}
                    className="mts-editor-textarea"
                    placeholder="Write your message to the client..."
                    value={body}
                    onChange={e => setBody(e.target.value)}
                  />
                </div>
              ) : (
                /* Executive Letterhead Preview */
                <div className="mts-editor-card" style={{ minHeight: '260px' }}>
                  <div
                    className="px-3 py-2 border-bottom"
                    style={{ backgroundColor: 'var(--mts-surface-muted)', borderColor: 'var(--mts-border-subtle)', fontSize: '12px', color: 'var(--mts-text-muted)' }}
                  >
                    <div><strong style={{ color: 'var(--mts-text)' }}>From:</strong> {senderName} &lt;{senderEmail || 'billing@mtsdecor.com'}&gt;</div>
                    <div><strong style={{ color: 'var(--mts-text)' }}>To:</strong> {toList.join(', ') || 'client@company.com'}</div>
                    {ccList.length > 0 && <div><strong style={{ color: 'var(--mts-text)' }}>Cc:</strong> {ccList.join(', ')}</div>}
                    <div><strong style={{ color: 'var(--mts-text)' }}>Subject:</strong> {subject}</div>
                  </div>

                  <div
                    className="p-3 overflow-auto"
                    style={{ maxHeight: '260px', fontSize: '13.5px', lineHeight: '1.65', color: 'var(--mts-text)', whiteSpace: 'pre-wrap' }}
                  >
                    <div
                      className="mb-3 p-2 px-3 rounded-3 text-white d-flex align-items-center justify-content-between"
                      style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)' }}
                    >
                      <div>
                        <div className="fw-bold" style={{ fontSize: '13px', letterSpacing: '0.4px' }}>MTS DECOR</div>
                        <div style={{ fontSize: '10px', color: '#bfdbfe' }}>Official Measurement &amp; RA Billing Dispatch</div>
                      </div>
                      {billAmount && (
                        <span className="badge bg-light text-dark fw-bold" style={{ fontSize: '11px' }}>
                          ₹{Number(billAmount).toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>
                    {previewText}
                  </div>
                </div>
              )}

            </div>

            {/* ══════════════════════════════════════════════════════
                RIGHT COLUMN: Professional PDF & Document Attachments
            ══════════════════════════════════════════════════════ */}
            <div className="col-12 col-lg-5">
              <div className="mts-attach-panel">
                <div className="d-flex align-items-center justify-content-between gap-2 mb-1">
                  <span className="fw-bold d-inline-flex align-items-center gap-2" style={{ fontSize: '13.5px' }}>
                    <Paperclip size={15} style={{ color: 'var(--mts-accent)' }} />
                    <span>Attached Documents</span>
                  </span>
                  <span
                    className="badge rounded-pill fw-semibold px-2 py-1"
                    style={{
                      backgroundColor: 'var(--mts-accent-soft)',
                      color: 'var(--mts-accent)',
                      border: '1px solid var(--mts-accent-border)',
                      fontSize: '11px'
                    }}
                  >
                    {totalAttachmentsCount} {totalAttachmentsCount === 1 ? 'File' : 'Files'}
                  </span>
                </div>

                <p className="mb-3" style={{ fontSize: '12px', color: 'var(--mts-text-muted)', lineHeight: 1.4 }}>
                  Selected files below will be attached directly to this email.
                </p>

                {/* Live Sheet PDF Auto-Attachment */}
                <div
                  className={`mts-attach-item mb-3 ${includeLiveSheet ? 'is-selected' : ''}`}
                  onClick={() => setIncludeLiveSheet(!includeLiveSheet)}
                >
                  <div className="d-flex align-items-center gap-2 min-w-0 flex-grow-1">
                    <input
                      type="checkbox"
                      className="form-check-input mt-0 flex-shrink-0"
                      checked={includeLiveSheet}
                      onChange={() => {}}
                    />
                    <div
                      className="d-flex align-items-center justify-content-center rounded-2 flex-shrink-0"
                      style={{ width: '32px', height: '32px', backgroundColor: 'rgba(220, 38, 38, 0.12)', color: '#dc2626' }}
                    >
                      <FileText size={16} />
                    </div>
                    <div className="min-w-0 flex-grow-1">
                      <div className="fw-bold text-truncate" style={{ fontSize: '12.5px', color: 'var(--mts-text)' }}>
                        {projectName || 'Current Sheet'} — BOQ &amp; Abstract
                      </div>
                      <div className="text-truncate" style={{ fontSize: '11px', color: 'var(--mts-text-muted)' }}>
                        Live Measurement Abstract PDF
                      </div>
                    </div>
                  </div>
                  <span
                    className="badge rounded-pill px-2 py-1 flex-shrink-0 fw-semibold"
                    style={{
                      fontSize: '10px',
                      backgroundColor: includeLiveSheet ? 'var(--mts-emerald-soft)' : 'var(--mts-surface)',
                      color: includeLiveSheet ? 'var(--mts-emerald)' : 'var(--mts-text-muted)',
                      border: `1px solid ${includeLiveSheet ? 'var(--mts-emerald-border)' : 'var(--mts-border)'}`
                    }}
                  >
                    {includeLiveSheet ? 'Auto-Ready' : 'Skipped'}
                  </span>
                </div>

                {/* Stored Project PDFs List */}
                <div className="flex-grow-1 overflow-auto pe-1 mb-3" style={{ maxHeight: '190px' }}>
                  {relevantPdfs.length > 0 && (
                    <div className="mb-2">
                      <div className="fw-bold text-uppercase mb-2" style={{ fontSize: '10.5px', letterSpacing: '0.04em', color: 'var(--mts-text-muted)' }}>
                        Saved Bill Snapshots ({relevantPdfs.length})
                      </div>
                      {relevantPdfs.map(pdf => {
                        const isChecked = selectedPdfIds.includes(pdf._id);
                        return (
                          <div
                            key={pdf._id}
                            className={`mts-attach-item mb-2 ${isChecked ? 'is-selected' : ''}`}
                            onClick={() => togglePdf(pdf._id)}
                          >
                            <div className="d-flex align-items-center gap-2 min-w-0 flex-grow-1">
                              <input
                                type="checkbox"
                                className="form-check-input mt-0 flex-shrink-0"
                                checked={isChecked}
                                onChange={() => {}}
                              />
                              <div
                                className="d-flex align-items-center justify-content-center rounded-2 flex-shrink-0"
                                style={{ width: '26px', height: '26px', backgroundColor: 'rgba(220, 38, 38, 0.1)', color: '#dc2626' }}
                              >
                                <FileText size={13} />
                              </div>
                              <div className="min-w-0 flex-grow-1">
                                <div className="fw-bold text-truncate" style={{ fontSize: '12px', color: 'var(--mts-text)' }}>
                                  {pdf.fileName}
                                </div>
                                <div style={{ fontSize: '10.5px', color: 'var(--mts-text-muted)' }}>
                                  {pdf.fileSize ? `${(pdf.fileSize / 1024).toFixed(0)} KB` : 'PDF Document'}
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              className="mts-editor-btn flex-shrink-0"
                              title="Download PDF"
                              onClick={e => {
                                e.stopPropagation();
                                handleDownloadPdf(pdf);
                              }}
                            >
                              <Download size={12} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Custom Uploads List */}
                  {customAttachments.length > 0 && (
                    <div className="mb-2">
                      <div className="fw-bold text-uppercase mb-2" style={{ fontSize: '10.5px', letterSpacing: '0.04em', color: 'var(--mts-text-muted)' }}>
                        Custom Uploads ({customAttachments.length})
                      </div>
                      {customAttachments.map((att, i) => (
                        <div
                          key={i}
                          className="mts-attach-item mb-2"
                          style={{ cursor: 'default' }}
                        >
                          <span className="text-truncate fw-semibold" style={{ fontSize: '12px', color: 'var(--mts-text)' }}>
                            {att.fileName}
                          </span>
                          <button
                            type="button"
                            className="btn btn-link p-0 text-danger flex-shrink-0"
                            onClick={() => setCustomAttachments(prev => prev.filter((_, idx) => idx !== i))}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {relevantPdfs.length === 0 && customAttachments.length === 0 && (
                    <div
                      className="text-center p-3 rounded-3"
                      style={{
                        backgroundColor: 'var(--mts-surface-muted)',
                        border: '1px dashed var(--mts-border)',
                        color: 'var(--mts-text-muted)'
                      }}
                    >
                      <FileCheck2 size={20} className="mb-1 d-block mx-auto opacity-75" />
                      <span style={{ fontSize: '11.5px', lineHeight: 1.4 }}>
                        No archived PDFs yet. You can still send the live sheet above or attach extra drawings below.
                      </span>
                    </div>
                  )}
                </div>

                {/* Upload Additional Files Button */}
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.png,.jpg,.jpeg,.xlsx"
                  style={{ display: 'none' }}
                  onChange={handleUploadCustom}
                />
                <button
                  type="button"
                  className="mts-attach-dropzone mt-auto"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Plus size={15} />
                  <span>Attach Extra File (PDF, Images, Excel)</span>
                </button>
              </div>
            </div>

          </div>
        </div>

        {/* ── Modal Footer ── */}
        <div className="mts-modal-footer d-flex flex-wrap align-items-center justify-content-between gap-2">
          {/* Left: Test Verification Dispatch */}
          <button
            type="button"
            className="btn btn-sm btn-light border fw-semibold d-inline-flex align-items-center gap-2 px-3 py-2"
            style={{ fontSize: '12.5px' }}
            onClick={() => handleSend(true)}
            disabled={sending}
            title="Send a verification test copy to your own email"
          >
            <RefreshCw size={14} className={sending ? 'spin' : ''} />
            <span>Send Test Copy to Self</span>
          </button>

          {/* Right: Actions */}
          <div className="d-flex flex-wrap align-items-center gap-2">
            <button
              type="button"
              className="btn btn-sm text-white px-3 py-2 fw-bold d-inline-flex align-items-center gap-2 shadow-sm"
              style={{ backgroundColor: '#16a34a', borderColor: '#16a34a', fontSize: '12.5px' }}
              title="Send clean formatted bill summary directly on WhatsApp"
              onClick={() => {
                shareViaWhatsApp({
                  projectName,
                  clientName,
                  billNumber: activeTemplate === 'ra_bill' ? 'RA Bill' : 'Measurement Abstract',
                  formattedAmount: billAmount ? `₹${Number(billAmount).toLocaleString('en-IN')}` : '',
                  publicPdfUrl: projectId ? `${window.location.origin}/pdf/${projectId}` : ''
                });
              }}
            >
              <i className="bi bi-whatsapp" />
              <span>Share on WhatsApp</span>
            </button>

            <button
              type="button"
              className="btn btn-sm btn-light border px-3 py-2 fw-semibold"
              style={{ fontSize: '12.5px' }}
              onClick={onClose}
              disabled={sending}
            >
              Cancel
            </button>

            <button
              type="button"
              className="btn btn-sm btn-primary px-3 py-2 fw-bold d-inline-flex align-items-center gap-2 shadow-sm"
              style={{
                background: 'linear-gradient(135deg, #1e40af 0%, #2563eb 100%)',
                border: 'none',
                fontSize: '12.5px'
              }}
              onClick={() => handleSend(false)}
              disabled={sending || toList.length === 0}
              title={toList.length === 0 ? 'Add at least one recipient email to send' : 'Send official email to client'}
            >
              <Send size={14} className={sending ? 'spin' : ''} />
              <span>
                {sending
                  ? 'Dispatching Email...'
                  : toList.length > 0
                    ? `Send Email (${toList.length}${totalAttachmentsCount > 0 ? ` • ${totalAttachmentsCount} File${totalAttachmentsCount === 1 ? '' : 's'}` : ''})`
                    : 'Send Email'}
              </span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
