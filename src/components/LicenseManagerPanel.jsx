import React, { useState, useEffect } from 'react';
import { api } from '../utils/api';

export default function LicenseManagerPanel({ showToast }) {
  const [licenses, setLicenses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [copiedKey, setCopiedKey] = useState(null);

  const [form, setForm] = useState({
    contractorName: '',
    companyName: 'MTS Decor',
    tier: 'PRO',
    maxDevices: 3,
    durationMonths: 12,
    customKey: '',
    notes: ''
  });
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState('');

  const loadLicenses = async () => {
    setLoading(true);
    try {
      const res = await api.get('/license/list');
      if (res && res.licenses) {
        setLicenses(res.licenses);
      }
    } catch (err) {
      if (showToast) showToast('FAILED TO LOAD LICENSES');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLicenses();
  }, []);

  const handleCopy = (keyText) => {
    navigator.clipboard.writeText(keyText);
    setCopiedKey(keyText);
    if (showToast) showToast(`COPIED LICENSE KEY: ${keyText}`);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleCopyInstructions = (lic) => {
    const text = `🔑 *MTS DECOR SOFTWARE LICENSE KEY*\n\n` +
      `*Client / Contractor:* ${lic.contractorName}\n` +
      `*License Key:* \`${lic.key}\`\n` +
      `*Plan:* ${lic.tier} (${lic.maxDevices} Device${lic.maxDevices > 1 ? 's' : ''})\n` +
      `*Validity:* ${lic.expiresAt ? new Date(lic.expiresAt).toLocaleDateString() : 'Lifetime'}\n\n` +
      `*How to activate:*\n` +
      `1. Open MTS Decor software on your Windows PC or Tablet\n` +
      `2. Paste the License Key above when prompted\n` +
      `3. Once activated, enter your password to log in. You will never need the license key on this PC again!`;
    navigator.clipboard.writeText(text);
    if (showToast) showToast('COPIED WHATSAPP INSTRUCTIONS!');
  };

  const handleGenerate = async (e) => {
    e?.preventDefault();
    if (!form.contractorName.trim()) {
      setGenerateError('Please enter Contractor or Client Name.');
      return;
    }
    setGenerateError('');
    setGenerating(true);

    try {
      const res = await api.post('/license/generate', form);
      if (res && res.success) {
        if (showToast) showToast('NEW LICENSE KEY GENERATED!');
        setShowGenerateModal(false);
        setForm({
          contractorName: '',
          companyName: 'MTS Decor',
          tier: 'PRO',
          maxDevices: 3,
          durationMonths: 12,
          customKey: '',
          notes: ''
        });
        loadLicenses();
      }
    } catch (err) {
      setGenerateError(err.message || 'Failed to generate license key.');
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleStatus = async (id, currentActive) => {
    try {
      await api.post('/license/toggle-status', { id, active: !currentActive });
      if (showToast) showToast('LICENSE STATUS UPDATED');
      loadLicenses();
    } catch (err) {
      if (showToast) showToast('FAILED TO UPDATE STATUS');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to permanently delete this license key?')) return;
    try {
      await api.delete(`/license/${id}`);
      if (showToast) showToast('LICENSE DELETED');
      loadLicenses();
    } catch (err) {
      if (showToast) showToast('FAILED TO DELETE LICENSE');
    }
  };

  const filtered = licenses.filter(l => {
    const q = search.toLowerCase();
    return (
      (l.key && l.key.toLowerCase().includes(q)) ||
      (l.contractorName && l.contractorName.toLowerCase().includes(q)) ||
      (l.companyName && l.companyName.toLowerCase().includes(q)) ||
      (l.tier && l.tier.toLowerCase().includes(q))
    );
  });

  return (
    <div className="license-manager-wrapper">
      {/* KPI Stats Row */}
      <div className="row g-3 mb-4">
        <div className="col-6 col-md-3">
          <div className="card border-0 shadow-sm p-3 bg-white rounded-3 border-start border-4 border-primary">
            <div className="text-muted extra-small text-uppercase fw-bold">TOTAL LICENSES</div>
            <div className="fs-3 fw-bolder text-dark mt-1">{licenses.length}</div>
            <div className="text-secondary extra-small">Lifetime &amp; Commercial</div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="card border-0 shadow-sm p-3 bg-white rounded-3 border-start border-4 border-success">
            <div className="text-muted extra-small text-uppercase fw-bold">ACTIVE LICENSES</div>
            <div className="fs-3 fw-bolder text-success mt-1">{licenses.filter(l => l.active).length}</div>
            <div className="text-secondary extra-small">Operational keys</div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="card border-0 shadow-sm p-3 bg-white rounded-3 border-start border-4 border-info">
            <div className="text-muted extra-small text-uppercase fw-bold">CONNECTED DEVICES</div>
            <div className="fs-3 fw-bolder text-info mt-1">
              {licenses.reduce((acc, l) => acc + (l.activatedDevices?.length || l.activatedCount || 0), 0)}
            </div>
            <div className="text-secondary extra-small">Windows PCs, Macs &amp; Tablets</div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="card border-0 shadow-sm p-3 bg-white rounded-3 border-start border-4 border-warning">
            <div className="text-muted extra-small text-uppercase fw-bold">MASTER FOUNDER KEY</div>
            <div className="fs-5 fw-bolder text-warning text-truncate mt-1">ACTIVE LIFETIME</div>
            <div className="text-secondary extra-small">Hitesh Jagdish Suthar</div>
          </div>
        </div>
      </div>

      {/* Main License Card */}
      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white border-bottom py-3 px-3 px-md-4 d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div>
            <h6 className="fw-bolder text-uppercase mb-0 d-flex align-items-center gap-2">
              <i className="bi bi-shield-lock-fill text-primary fs-5"></i>
              MTS DECOR &bull; SOFTWARE LICENSE KEYS &amp; DEVICE PORTAL
            </h6>
            <div className="text-muted extra-small mt-0.5">
              Generate keys, control device allocations, and manage activations across PCs &amp; tablets.
            </div>
          </div>

          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1 extra-small fw-bold text-uppercase"
              onClick={loadLicenses}
              disabled={loading}
            >
              <i className={`bi bi-arrow-clockwise ${loading ? 'spin' : ''}`}></i>
              REFRESH
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary d-flex align-items-center gap-1.5 extra-small fw-bold text-uppercase px-3 shadow-xs"
              onClick={() => setShowGenerateModal(true)}
            >
              <i className="bi bi-plus-lg"></i>
              GENERATE NEW LICENSE
            </button>
          </div>
        </div>

        <div className="card-body p-3 p-md-4">
          {/* Search bar */}
          <div className="row g-2 mb-3">
            <div className="col-12 col-md-6 col-lg-4">
              <div className="input-group input-group-sm">
                <span className="input-group-text bg-light border-end-0">
                  <i className="bi bi-search text-muted"></i>
                </span>
                <input
                  type="text"
                  className="form-control form-control-sm border-start-0"
                  placeholder="SEARCH BY KEY, CONTRACTOR, COMPANY..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button className="btn btn-outline-secondary" type="button" onClick={() => setSearch('')}>
                    &times;
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Licenses Table */}
          <div className="table-responsive">
            <table className="table table-hover table-bordered align-middle extra-small mb-0">
              <thead className="table-dark text-uppercase">
                <tr>
                  <th style={{ width: '4%' }}>#</th>
                  <th style={{ width: '28%' }}>LICENSE KEY</th>
                  <th style={{ width: '20%' }}>CONTRACTOR / COMPANY</th>
                  <th style={{ width: '10%' }} className="text-center">TIER</th>
                  <th style={{ width: '12%' }} className="text-center">DEVICES</th>
                  <th style={{ width: '12%' }}>EXPIRATION</th>
                  <th style={{ width: '7%' }} className="text-center">STATUS</th>
                  <th style={{ width: '7%' }} className="text-center">ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center text-muted py-4">
                      {loading ? 'LOADING LICENSES...' : 'NO LICENSE KEYS FOUND.'}
                    </td>
                  </tr>
                ) : (
                  filtered.map((lic, idx) => {
                    const devCount = lic.activatedDevices?.length || lic.activatedCount || 0;
                    const isMaster = lic.isBuiltIn || String(lic._id).startsWith('master-');

                    return (
                      <tr key={lic._id || idx} className={!lic.active ? 'opacity-75 table-light' : ''}>
                        <td className="text-center text-muted">{idx + 1}</td>
                        <td>
                          <div className="d-flex align-items-center gap-1.5">
                            <span className="font-monospace fw-bold text-dark fs-7 bg-light px-2 py-1 rounded border">
                              {lic.key}
                            </span>
                            <button
                              type="button"
                              className="btn btn-xs btn-outline-primary py-0 px-1.5"
                              onClick={() => handleCopy(lic.key)}
                              title="Copy License Key"
                            >
                              <i className={`bi ${copiedKey === lic.key ? 'bi-check-lg text-success' : 'bi-clipboard'}`}></i>
                            </button>
                            <button
                              type="button"
                              className="btn btn-xs btn-outline-success py-0 px-1.5"
                              onClick={() => handleCopyInstructions(lic)}
                              title="Copy WhatsApp Message with activation instructions"
                            >
                              <i className="bi bi-whatsapp"></i>
                            </button>
                          </div>
                        </td>
                        <td>
                          <div className="fw-bold text-dark text-uppercase">{lic.contractorName}</div>
                          <div className="text-muted extra-small">{lic.companyName || 'MTS Decor'}</div>
                        </td>
                        <td className="text-center">
                          <span className={`badge text-uppercase ${
                            lic.tier === 'LIFETIME' ? 'bg-warning text-dark' :
                            lic.tier === 'ENTERPRISE' ? 'bg-danger' :
                            lic.tier === 'TEAM' ? 'bg-info' : 'bg-primary'
                          }`}>
                            {lic.tier || 'PRO'}
                          </span>
                        </td>
                        <td className="text-center">
                          <div className="fw-bold">{devCount} / {lic.maxDevices}</div>
                          <div className="progress mt-1" style={{ height: '4px' }}>
                            <div
                              className={`progress-bar ${devCount >= lic.maxDevices ? 'bg-danger' : 'bg-success'}`}
                              style={{ width: `${Math.min(100, (devCount / (lic.maxDevices || 1)) * 100)}%` }}
                            ></div>
                          </div>
                        </td>
                        <td>
                          {lic.expiresAt ? (
                            <div>
                              <div className="fw-semibold">{new Date(lic.expiresAt).toLocaleDateString()}</div>
                              <div className="text-muted extra-small">
                                {new Date(lic.expiresAt) < new Date() ? (
                                  <span className="text-danger fw-bold">EXPIRED</span>
                                ) : (
                                  `${Math.ceil((new Date(lic.expiresAt) - new Date()) / (1000 * 60 * 60 * 24))} days left`
                                )}
                              </div>
                            </div>
                          ) : (
                            <span className="badge bg-success-subtle text-success border border-success-subtle">
                              LIFETIME &bull; NEVER EXPIRES
                            </span>
                          )}
                        </td>
                        <td className="text-center">
                          {lic.active ? (
                            <span className="badge bg-success">ACTIVE</span>
                          ) : (
                            <span className="badge bg-danger">REVOKED</span>
                          )}
                        </td>
                        <td className="text-center">
                          {!isMaster ? (
                            <div className="d-flex align-items-center justify-content-center gap-1">
                              <button
                                type="button"
                                className={`btn btn-xs ${lic.active ? 'btn-outline-warning' : 'btn-outline-success'} py-0 px-1`}
                                onClick={() => handleToggleStatus(lic._id, lic.active)}
                                title={lic.active ? 'Revoke / Deactivate Key' : 'Reactivate Key'}
                              >
                                <i className={`bi ${lic.active ? 'bi-slash-circle' : 'bi-check-circle'}`}></i>
                              </button>
                              <button
                                type="button"
                                className="btn btn-xs btn-outline-danger py-0 px-1"
                                onClick={() => handleDelete(lic._id)}
                                title="Delete Permanently"
                              >
                                <i className="bi bi-trash"></i>
                              </button>
                            </div>
                          ) : (
                            <span className="text-muted extra-small">LOCKED</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* GENERATE LICENSE MODAL */}
      {showGenerateModal && (
        <div 
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.65)', backdropFilter: 'blur(4px)', zIndex: 9999, padding: '16px' }}
        >
          <div className="bg-white rounded-3 shadow-lg border w-100 overflow-hidden" style={{ maxWidth: '480px' }}>
            <div className="bg-dark text-white p-3 d-flex justify-content-between align-items-center">
              <h6 className="fw-bolder mb-0 text-uppercase d-flex align-items-center gap-2">
                <i className="bi bi-key-fill text-warning"></i>
                GENERATE NEW MTS DECOR LICENSE
              </h6>
              <button type="button" className="btn-close btn-close-white" onClick={() => setShowGenerateModal(false)}></button>
            </div>

            <form onSubmit={handleGenerate} className="p-3 p-md-4">
              {generateError && (
                <div className="alert alert-danger py-2 px-3 extra-small mb-3">
                  {generateError}
                </div>
              )}

              <div className="mb-2.5">
                <label className="form-label extra-small fw-bold text-uppercase">Contractor / Client Name *</label>
                <input
                  type="text"
                  className="form-control form-control-sm text-uppercase"
                  placeholder="E.G. JAGDISH SUTHAR"
                  value={form.contractorName}
                  onChange={e => setForm({ ...form, contractorName: e.target.value.toUpperCase() })}
                  required
                  autoFocus
                />
              </div>

              <div className="mb-2.5">
                <label className="form-label extra-small fw-bold text-uppercase">Company Name</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="MTS Decor"
                  value={form.companyName}
                  onChange={e => setForm({ ...form, companyName: e.target.value })}
                />
              </div>

              <div className="row g-2 mb-2.5">
                <div className="col-6">
                  <label className="form-label extra-small fw-bold text-uppercase">License Tier</label>
                  <select
                    className="form-select form-select-sm fw-bold"
                    value={form.tier}
                    onChange={e => {
                      const t = e.target.value;
                      let devs = 3;
                      if (t === 'STARTER') devs = 1;
                      else if (t === 'PRO') devs = 3;
                      else if (t === 'TEAM') devs = 10;
                      else if (t === 'ENTERPRISE') devs = 50;
                      else if (t === 'LIFETIME') devs = 999;
                      setForm({ ...form, tier: t, maxDevices: devs });
                    }}
                  >
                    <option value="STARTER">Starter (1 PC)</option>
                    <option value="PRO">Pro (3 PCs)</option>
                    <option value="TEAM">Team (10 PCs)</option>
                    <option value="ENTERPRISE">Enterprise (50 PCs)</option>
                    <option value="LIFETIME">Lifetime (Unlimited)</option>
                  </select>
                </div>
                <div className="col-6">
                  <label className="form-label extra-small fw-bold text-uppercase">Max Devices</label>
                  <input
                    type="number"
                    min="1"
                    max="999"
                    className="form-control form-control-sm"
                    value={form.maxDevices}
                    onChange={e => setForm({ ...form, maxDevices: parseInt(e.target.value, 10) || 1 })}
                  />
                </div>
              </div>

              <div className="mb-2.5">
                <label className="form-label extra-small fw-bold text-uppercase">Validity Duration</label>
                <select
                  className="form-select form-select-sm"
                  value={form.durationMonths}
                  onChange={e => setForm({ ...form, durationMonths: parseInt(e.target.value, 10) })}
                >
                  <option value="1">1 Month (Trial)</option>
                  <option value="3">3 Months</option>
                  <option value="6">6 Months</option>
                  <option value="12">1 Year (Standard)</option>
                  <option value="36">3 Years</option>
                  <option value="999">Lifetime (No Expiry)</option>
                </select>
              </div>

              <div className="mb-3">
                <label className="form-label extra-small fw-bold text-uppercase">Custom Key (Optional)</label>
                <input
                  type="text"
                  className="form-control form-control-sm font-monospace text-uppercase"
                  placeholder="LEAVE EMPTY TO AUTO-GENERATE (MTS-XXXX-XXXX-XXXX)"
                  value={form.customKey}
                  onChange={e => setForm({ ...form, customKey: e.target.value.toUpperCase() })}
                />
              </div>

              <div className="d-flex justify-content-end gap-2 pt-2 border-top">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary extra-small fw-bold text-uppercase"
                  onClick={() => setShowGenerateModal(false)}
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  className="btn btn-sm btn-primary extra-small fw-bold text-uppercase px-3"
                  disabled={generating}
                >
                  {generating ? 'GENERATING...' : 'GENERATE & SAVE KEY'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

