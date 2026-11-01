import React, { useState } from 'react';
import { 
  getActiveLicense, 
  activateLicense, 
  deactivateLicense, 
  getDeviceId, 
  getDevicePlatform,
  MASTER_OFFLINE_KEYS
} from '../utils/license';

export default function LicenseGateModal({ isOpen, onActivated, onClose, allowClose = false }) {
  const [licenseKey, setLicenseKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  const currentLicense = getActiveLicense();
  const deviceId = getDeviceId();
  const platform = getDevicePlatform();

  if (!isOpen) return null;

  const handleActivate = async (e) => {
    e?.preventDefault();
    if (!licenseKey.trim()) {
      setError('Please enter a valid license key.');
      return;
    }
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const result = await activateLicense(licenseKey.trim());
      setSuccess(result.message || 'Device Successfully Licensed!');
      setTimeout(() => {
        if (onActivated) onActivated(result.license);
      }, 700);
    } catch (err) {
      setError(err.message || 'License key validation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickPaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setLicenseKey(text.trim().toUpperCase());
    } catch {
      // Ignore if clipboard access denied
    }
  };

  const handleUseMasterFounderKey = () => {
    setLicenseKey('MTS-PRO-2026-HITESH-LIFETIME');
  };

  const handleDeactivate = () => {
    if (window.confirm('Are you sure you want to remove the license from this device?')) {
      deactivateLicense();
      setSuccess('');
      setError('License removed from this device.');
      setTimeout(() => window.location.reload(), 600);
    }
  };

  return (
    <div 
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
      style={{
        backgroundColor: 'rgba(15, 23, 42, 0.88)',
        backdropFilter: 'blur(10px)',
        zIndex: 9999,
        padding: '16px'
      }}
    >
      <div 
        className="bg-white rounded-4 shadow-2xl border border-secondary border-opacity-25 w-100 overflow-hidden"
        style={{ maxWidth: '520px', animation: 'fadeInScale 0.25s ease' }}
      >
        {/* Top Header */}
        <div className="bg-dark text-white p-4 text-center position-relative">
          {allowClose && onClose && (
            <button 
              type="button" 
              className="btn-close btn-close-white position-absolute top-0 end-0 m-3" 
              onClick={onClose}
              aria-label="Close"
            />
          )}

          <div className="d-inline-flex p-2.5 rounded-3 bg-white bg-opacity-10 border border-white border-opacity-15 mb-3 shadow-sm">
            <img 
              src="/mtsdecor.png" 
              alt="MTS Decor" 
              style={{ height: '38px', objectFit: 'contain' }}
              onError={(e) => { e.target.onerror = null; e.target.src = '/logo.png'; }}
            />
          </div>

          <h4 className="fw-bolder mb-1 text-uppercase tracking-wider" style={{ letterSpacing: '1px' }}>
            {currentLicense ? 'Device License Details' : 'Software License Activation'}
          </h4>
          <p className="text-secondary extra-small mb-0 text-uppercase fw-semibold" style={{ fontSize: '11px', letterSpacing: '0.5px' }}>
            MTS Decor Civil &amp; Interior Management Suite
          </p>
        </div>

        {/* Content Body */}
        <div className="p-4">
          {/* If already licensed */}
          {currentLicense ? (
            <div className="text-center">
              <div className="alert alert-success border-success-subtle d-flex align-items-center gap-2.5 text-start py-2.5 px-3 mb-3">
                <i className="bi bi-shield-fill-check fs-3 text-success"></i>
                <div className="extra-small">
                  <div className="fw-bold text-success text-uppercase">THIS DEVICE IS ACTIVATED &amp; LICENSED</div>
                  <div className="text-muted">License Key: <strong>{currentLicense.key}</strong></div>
                  <div className="text-muted">Tier: <span className="badge bg-primary text-uppercase">{currentLicense.tier || 'PRO'}</span></div>
                  {currentLicense.contractorName && <div className="text-muted">Licensed To: {currentLicense.contractorName}</div>}
                </div>
              </div>

              <div className="p-3 bg-light rounded-3 border mb-3 text-start extra-small text-muted">
                <div className="d-flex justify-content-between mb-1">
                  <span>Device Fingerprint:</span>
                  <span className="font-monospace fw-bold text-dark">{deviceId}</span>
                </div>
                <div className="d-flex justify-content-between">
                  <span>Hardware / Platform:</span>
                  <span className="fw-semibold text-dark">{platform}</span>
                </div>
              </div>

              <div className="d-flex gap-2">
                <button 
                  type="button" 
                  className="btn btn-outline-danger btn-sm extra-small fw-bold text-uppercase w-50"
                  onClick={handleDeactivate}
                >
                  <i className="bi bi-trash3 me-1"></i> Deactivate Key
                </button>
                <button 
                  type="button" 
                  className="btn btn-dark btn-sm extra-small fw-bold text-uppercase w-50"
                  onClick={() => onActivated ? onActivated(currentLicense) : onClose && onClose()}
                >
                  Continue to App →
                </button>
              </div>
            </div>
          ) : (
            /* License Key Input Form */
            <form onSubmit={handleActivate}>
              {error && (
                <div className="alert alert-danger py-2 px-3 extra-small mb-3 d-flex align-items-center gap-2">
                  <i className="bi bi-exclamation-triangle-fill"></i>
                  <span>{error}</span>
                </div>
              )}

              {success && (
                <div className="alert alert-success py-2 px-3 extra-small mb-3 d-flex align-items-center gap-2">
                  <i className="bi bi-check-circle-fill"></i>
                  <span>{success}</span>
                </div>
              )}

              <div className="mb-3">
                <label className="form-label extra-small fw-bold text-dark text-uppercase d-flex justify-content-between align-items-center">
                  <span>ENTER SOFTWARE LICENSE KEY:</span>
                  <button 
                    type="button" 
                    className="btn btn-link btn-sm p-0 extra-small text-decoration-none fw-bold"
                    onClick={handleQuickPaste}
                  >
                    <i className="bi bi-clipboard me-1"></i> Paste
                  </button>
                </label>
                <input
                  type="text"
                  className="form-control form-control-lg fw-bold font-monospace text-uppercase text-center border-2 border-primary"
                  placeholder="E.G. MTS-PRO-2026-HITESH-LIFETIME"
                  value={licenseKey}
                  onChange={(e) => setLicenseKey(e.target.value.toUpperCase())}
                  style={{ letterSpacing: '1px', fontSize: '15px' }}
                  autoFocus
                  required
                />
                <div className="form-text extra-small mt-1 text-muted">
                  Format: <code>MTS-XXXX-XXXX-XXXX</code> or Master Lifetime Key
                </div>
              </div>

              {/* Hardware Device info badge */}
              <div className="p-2.5 bg-light rounded-3 border mb-3 extra-small text-secondary">
                <div className="d-flex justify-content-between align-items-center">
                  <span className="fw-semibold">DEVICE ID:</span>
                  <span className="font-monospace fw-bold text-dark">{deviceId}</span>
                </div>
                <div className="d-flex justify-content-between align-items-center mt-1">
                  <span className="fw-semibold">HARDWARE:</span>
                  <span className="fw-bold text-dark">{platform}</span>
                </div>
              </div>

              {/* Notice */}
              <div className="alert alert-info py-2 px-3 extra-small mb-3 text-start bg-info-subtle border-0">
                <i className="bi bi-info-circle-fill text-info me-1.5"></i>
                <strong>One-Time Activation:</strong> Once activated on this device, you only need to enter your <strong>Password</strong> whenever you log in or log out.
              </div>

              {/* Founder Master Key shortcut */}
              <div className="mb-3 text-center">
                <button
                  type="button"
                  className="btn btn-link btn-sm extra-small text-muted text-decoration-none"
                  onClick={handleUseMasterFounderKey}
                  title="Click to insert Founder Master Lifetime Key"
                >
                  <i className="bi bi-star-fill text-warning me-1"></i>
                  Hitesh Suthar (Owner)? Click to insert Founder Key
                </button>
              </div>

              {/* Activate Button */}
              <button
                type="submit"
                className="btn btn-primary w-100 py-2.5 fw-bold text-uppercase shadow-sm d-flex align-items-center justify-content-center gap-2"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <span className="spinner-border spinner-border-sm" role="status"></span>
                    <span>VERIFYING LICENSE...</span>
                  </>
                ) : (
                  <>
                    <i className="bi bi-shield-lock-fill"></i>
                    <span>ACTIVATE &amp; UNLOCK THIS DEVICE</span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

