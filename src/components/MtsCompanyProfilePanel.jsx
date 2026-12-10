import React, { useEffect, useState } from 'react';
import { fetchMtsCompanyProfile, saveMtsCompanyProfile, getMtsCompanyProfile } from '../utils/companyProfile';

export default function MtsCompanyProfilePanel({ showToast }) {
  const [form, setForm] = useState(() => getMtsCompanyProfile());
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchMtsCompanyProfile()
      .then((profile) => {
        if (profile) setForm(profile);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSignatureUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 480;
        const scale = img.width > maxW ? maxW / img.width : 1;
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        handleChange('signatureDataUrl', canvas.toDataURL('image/png', 0.85));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload = {
        name: form.name,
        tagline: form.tagline,
        ownerName: form.ownerName,
        phone: form.phone,
        email: form.email,
        address: form.address,
        gstin: form.gstin,
        panNumber: form.panNumber,
        sacCode: form.sacCode,
        bankName: form.bankName,
        accountNo: form.accountNo,
        ifscCode: form.ifscCode,
        branch: form.branch,
        signatureDataUrl: form.signatureDataUrl,
        ...(geminiApiKey.trim() ? { geminiApiKey: geminiApiKey.trim() } : {}),
      };
      const updated = await saveMtsCompanyProfile(payload);
      setForm(updated);
      setGeminiApiKey('');
      if (showToast) showToast('MTS DECOR COMPANY PROFILE SAVED TO CLOUD');
    } catch (err) {
      alert('Failed to save company profile: ' + (err.message || 'Server error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card border shadow-sm" style={{ background: 'var(--mts-surface)' }}>
      <div className="card-header border-bottom py-3 d-flex justify-content-between align-items-center" style={{ background: 'var(--mts-surface)' }}>
        <div>
          <h6 className="fw-bolder text-uppercase mb-0">
            <i className="bi bi-building-fill-gear text-primary me-2"></i>
            MTS Decor Master Company Profile
          </h6>
          <small className="text-muted">
            Automatically populates all GST Tax Invoices, Measurement Abstracts, Printouts &amp; Authorized Signatory Seals.
          </small>
        </div>
        {loading && <span className="badge bg-secondary-subtle text-secondary">Syncing...</span>}
      </div>

      <form onSubmit={handleSave} className="card-body p-4">
        <div className="row g-3">
          <div className="col-12 col-md-4">
            <label className="form-label extra-small fw-bold text-uppercase">Company / Firm Name</label>
            <input
              type="text"
              className="form-control form-control-sm fw-bold"
              value={form.name || ''}
              onChange={(e) => handleChange('name', e.target.value)}
              required
            />
          </div>
          <div className="col-12 col-md-4">
            <label className="form-label extra-small fw-bold text-uppercase">Tagline / Specialization</label>
            <input
              type="text"
              className="form-control form-control-sm"
              value={form.tagline || ''}
              onChange={(e) => handleChange('tagline', e.target.value)}
            />
          </div>
          <div className="col-12 col-md-4">
            <label className="form-label extra-small fw-bold text-uppercase">Proprietor / Owner Name</label>
            <input
              type="text"
              className="form-control form-control-sm"
              value={form.ownerName || ''}
              onChange={(e) => handleChange('ownerName', e.target.value)}
            />
          </div>

          <div className="col-12 col-md-4">
            <label className="form-label extra-small fw-bold text-uppercase">Official Phone</label>
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="+91 98..."
              value={form.phone || ''}
              onChange={(e) => handleChange('phone', e.target.value)}
            />
          </div>
          <div className="col-12 col-md-4">
            <label className="form-label extra-small fw-bold text-uppercase">Official Email</label>
            <input
              type="email"
              className="form-control form-control-sm"
              placeholder="accounts@mtsdecor.com"
              value={form.email || ''}
              onChange={(e) => handleChange('email', e.target.value)}
            />
          </div>
          <div className="col-12 col-md-4">
            <label className="form-label extra-small fw-bold text-uppercase">Registered Office Address</label>
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="Full Mumbai / Gujarat office address"
              value={form.address || ''}
              onChange={(e) => handleChange('address', e.target.value)}
            />
          </div>

          <div className="col-12 pt-2 border-top">
            <h6 className="extra-small fw-bolder text-uppercase text-primary mb-0">Tax &amp; Billing Statutory Details</h6>
          </div>

          <div className="col-12 col-md-4">
            <label className="form-label extra-small fw-bold text-uppercase">GSTIN / UIN</label>
            <input
              type="text"
              className="form-control form-control-sm font-monospace text-uppercase"
              placeholder="27XXXXX0000X1Z5"
              value={form.gstin || ''}
              onChange={(e) => handleChange('gstin', e.target.value.toUpperCase())}
            />
          </div>
          <div className="col-12 col-md-4">
            <label className="form-label extra-small fw-bold text-uppercase">PAN Number</label>
            <input
              type="text"
              className="form-control form-control-sm font-monospace text-uppercase"
              placeholder="ABCDE1234F"
              value={form.panNumber || ''}
              onChange={(e) => handleChange('panNumber', e.target.value.toUpperCase())}
            />
          </div>
          <div className="col-12 col-md-4">
            <label className="form-label extra-small fw-bold text-uppercase">Default SAC Code</label>
            <input
              type="text"
              className="form-control form-control-sm font-monospace"
              value={form.sacCode || '9954'}
              onChange={(e) => handleChange('sacCode', e.target.value)}
            />
          </div>

          <div className="col-12 pt-2 border-top">
            <h6 className="extra-small fw-bolder text-uppercase text-primary mb-0">Bank Details (For GST Tax Invoices)</h6>
          </div>

          <div className="col-12 col-md-3">
            <label className="form-label extra-small fw-bold text-uppercase">Bank Name</label>
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="HDFC / ICICI / SBI"
              value={form.bankName || ''}
              onChange={(e) => handleChange('bankName', e.target.value)}
            />
          </div>
          <div className="col-12 col-md-3">
            <label className="form-label extra-small fw-bold text-uppercase">Account Number</label>
            <input
              type="text"
              className="form-control form-control-sm font-monospace"
              value={form.accountNo || ''}
              onChange={(e) => handleChange('accountNo', e.target.value)}
            />
          </div>
          <div className="col-12 col-md-3">
            <label className="form-label extra-small fw-bold text-uppercase">IFSC Code</label>
            <input
              type="text"
              className="form-control form-control-sm font-monospace text-uppercase"
              value={form.ifscCode || ''}
              onChange={(e) => handleChange('ifscCode', e.target.value.toUpperCase())}
            />
          </div>
          <div className="col-12 col-md-3">
            <label className="form-label extra-small fw-bold text-uppercase">Branch</label>
            <input
              type="text"
              className="form-control form-control-sm"
              value={form.branch || ''}
              onChange={(e) => handleChange('branch', e.target.value)}
            />
          </div>

          <div className="col-12 pt-2 border-top">
            <h6 className="extra-small fw-bolder text-uppercase text-primary mb-0">Authorized Signatory Stamp &amp; Gemini AI</h6>
          </div>

          <div className="col-12 col-md-6">
            <label className="form-label extra-small fw-bold text-uppercase">Authorized Signature / Stamp Image</label>
            <div className="d-flex align-items-center gap-3">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="form-control form-control-sm"
                onChange={handleSignatureUpload}
              />
              {form.signatureDataUrl && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-danger text-nowrap"
                  onClick={() => handleChange('signatureDataUrl', '')}
                >
                  Clear
                </button>
              )}
            </div>
            {form.signatureDataUrl && (
              <div className="mt-2 p-2 border rounded bg-body-tertiary d-inline-block">
                <img src={form.signatureDataUrl} alt="Authorized Signature" style={{ maxHeight: '56px', objectFit: 'contain' }} />
              </div>
            )}
          </div>

          <div className="col-12 col-md-6">
            <label className="form-label extra-small fw-bold text-uppercase d-flex justify-content-between">
              <span>Google Gemini API Key (Optional AI Upgrade)</span>
              <span className={`badge ${form.hasGeminiKey ? 'bg-success' : 'bg-secondary'}`}>
                {form.hasGeminiKey ? 'CONFIGURED' : 'LOCAL PARSER ONLY'}
              </span>
            </label>
            <input
              type="password"
              className="form-control form-control-sm font-monospace"
              placeholder={form.hasGeminiKey ? '•••••••••••••••• (leave blank to keep existing)' : 'Paste AIza... key from aistudio.google.com'}
              value={geminiApiKey}
              onChange={(e) => setGeminiApiKey(e.target.value)}
              autoComplete="off"
            />
            <div className="form-text extra-small">
              Used server-side for Architectural Blueprint PDF/Image Extraction &amp; Voice AI. Voice entry also works offline via smart parser without a key.
            </div>
          </div>
        </div>

        <div className="mt-4 pt-3 border-top d-flex justify-content-end">
          <button type="submit" className="btn btn-primary fw-bold px-4" disabled={saving}>
            {saving ? 'SAVING PROFILE...' : 'SAVE MTS DECOR MASTER PROFILE'}
          </button>
        </div>
      </form>
    </div>
  );
}
