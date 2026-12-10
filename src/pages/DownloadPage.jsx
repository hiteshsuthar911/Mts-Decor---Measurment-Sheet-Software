import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import ThemeToggle from '../components/ThemeToggle';
import { getPublicAssetUrl } from '../utils/assetPath';
import { BASE_URL } from '../utils/api';

const LIVE_WEB_URL = 'https://mts-decor-measurment-sheet-software.onrender.com';

export default function DownloadPage() {
  const [copiedLink, setCopiedLink] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installDone, setInstallDone] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [binaryStatus, setBinaryStatus] = useState({ windows: { available: false }, mac: { available: false } });
  const [platformFilter, setPlatformFilter] = useState('all'); // 'all' | 'mobile' | 'desktop'

  const brandLogo = getPublicAssetUrl('mtsdecor.png');
  const fallbackLogo = getPublicAssetUrl('logo.png');

  const launchUrl =
    typeof window !== 'undefined' && window.location.protocol.startsWith('http')
      ? window.location.origin
      : LIVE_WEB_URL;

  const isIos =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !window.MSStream;

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onInstalled = () => {
      setInstallDone(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    QRCode.toDataURL(launchUrl, {
      width: 320,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [launchUrl]);

  useEffect(() => {
    const statusUrl = BASE_URL.startsWith('http')
      ? `${BASE_URL}/download/status`
      : '/api/download/status';
    fetch(statusUrl)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setBinaryStatus(data);
      })
      .catch(() => {});
  }, []);

  const handleInstallPwa = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') setInstallDone(true);
    setDeferredPrompt(null);
  };

  const handleCopyLink = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(launchUrl);
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2400);
  };

  const winUrl = BASE_URL.startsWith('http') ? `${BASE_URL}/download/windows` : '/api/download/windows';
  const macUrl = BASE_URL.startsWith('http') ? `${BASE_URL}/download/mac` : '/api/download/mac';

  const showMobile = platformFilter === 'all' || platformFilter === 'mobile';
  const showDesktop = platformFilter === 'all' || platformFilter === 'desktop';

  return (
    <div
      className="min-vh-100 d-flex flex-column pb-5 pb-lg-0"
      style={{ background: 'var(--mts-surface-muted, #f8fafc)', color: 'var(--mts-text, #0f172a)' }}
    >
      {/* Top Navbar */}
      <nav className="navbar bg-dark navbar-dark py-2.5 px-3 px-md-5 border-bottom border-secondary border-opacity-25 sticky-top">
        <div className="container-fluid d-flex justify-content-between align-items-center" style={{ maxWidth: '1240px' }}>
          <Link to="/" className="navbar-brand d-flex align-items-center gap-2 text-decoration-none">
            <img
              src={brandLogo}
              alt="MTS Decor"
              style={{ height: '30px', maxWidth: '130px', objectFit: 'contain' }}
              onError={(e) => { e.target.onerror = null; e.target.src = fallbackLogo; }}
            />
            <span className="badge bg-primary text-uppercase px-2 py-1 extra-small fw-bold">MS PRO APPS</span>
          </Link>

          <div className="d-flex align-items-center gap-2">
            <ThemeToggle compact />
            <Link
              to="/login"
              className="btn btn-primary btn-sm px-3 py-1.5 fw-bold extra-small text-uppercase d-flex align-items-center gap-1"
              style={{ borderRadius: '8px' }}
            >
              <i className="bi bi-box-arrow-in-right" />
              <span>Open App</span>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section
        className="py-5 px-3 text-white position-relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #0b1120 0%, #152238 55%, #1e3a8a 100%)' }}
      >
        <div className="container" style={{ maxWidth: '1120px' }}>
          <div className="row align-items-center g-4">
            <div className="col-12 col-lg-7 text-center text-lg-start">
              <div className="d-inline-flex align-items-center gap-2 px-3 py-1 mb-3 rounded-pill border border-info border-opacity-25" style={{ background: 'rgba(59, 130, 246, 0.14)' }}>
                <span className="badge bg-info text-dark rounded-pill extra-small fw-bold">CROSS-PLATFORM</span>
                <span className="small fw-semibold text-white-50">iPhone • iPad • Android • Mac • Windows</span>
              </div>

              <h1 className="display-5 fw-bolder text-white mb-3" style={{ letterSpacing: '-0.03em' }}>
                MTS Decor Field &amp; Office Suite
              </h1>
              <p className="text-white-50 mb-4" style={{ maxWidth: '580px' }}>
                Install MS PRO natively on your smartphone or tablet for offline tape measurements on site, or run the full desktop software with keyboard shortcuts and cloud sync.
              </p>

              <div className="d-flex flex-wrap justify-content-center justify-content-lg-start gap-2.5">
                {deferredPrompt ? (
                  <button
                    type="button"
                    onClick={handleInstallPwa}
                    className="btn btn-success fw-bold px-4 py-2.5 rounded-3 d-inline-flex align-items-center gap-2 shadow"
                  >
                    <i className="bi bi-download fs-5" />
                    <span>Install Mobile / Desktop App</span>
                  </button>
                ) : (
                  <Link
                    to="/projects"
                    className="btn btn-primary fw-bold px-4 py-2.5 rounded-3 d-inline-flex align-items-center gap-2 shadow"
                  >
                    <i className="bi bi-grid-3x3-gap-fill" />
                    <span>Launch Web App</span>
                  </Link>
                )}

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="btn btn-outline-light fw-semibold px-3 py-2.5 rounded-3 d-inline-flex align-items-center gap-2"
                >
                  <i className={`bi ${copiedLink ? 'bi-check2-circle text-success' : 'bi-link-45deg'}`} />
                  <span>{copiedLink ? 'App URL Copied!' : 'Copy App Link'}</span>
                </button>
              </div>

              {installDone && (
                <div className="mt-3 badge bg-success-subtle text-success-emphasis px-3 py-2">
                  <i className="bi bi-check-circle-fill me-1" />
                  MS PRO has been added to your device!
                </div>
              )}
            </div>

            {/* Scannable Live QR Card */}
            <div className="col-12 col-lg-5 text-center">
              <div
                className="d-inline-block p-4 rounded-4 shadow-lg border border-white border-opacity-10"
                style={{ background: 'rgba(255, 255, 255, 0.06)', backdropFilter: 'blur(12px)' }}
              >
                <div className="p-2.5 bg-white rounded-3 shadow-sm mb-2.5 d-inline-block">
                  {qrDataUrl ? (
                    <img src={qrDataUrl} alt="Scan to open MTS Decor App" style={{ width: '156px', height: '156px', display: 'block' }} />
                  ) : (
                    <div style={{ width: '156px', height: '156px' }} className="d-flex align-items-center justify-content-center text-dark small">
                      Generating QR...
                    </div>
                  )}
                </div>
                <div className="fw-bold small text-white text-uppercase">Scan to Open on Phone / Tablet</div>
                <div className="extra-small text-white-50 font-monospace text-truncate mt-0.5" style={{ maxWidth: '240px' }}>
                  {launchUrl}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Switcher & Download Bento Grid */}
      <section className="py-5 px-3 flex-grow-1">
        <div className="container" style={{ maxWidth: '1120px' }}>
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
            <div>
              <h3 className="fw-bold mb-0">Download &amp; Install Platforms</h3>
              <p className="text-muted small mb-0">Every platform syncs live with the same MongoDB Atlas workspace &amp; assets.</p>
            </div>

            <div className="btn-group btn-group-sm shadow-2xs">
              {[
                { id: 'all', label: 'All Platforms' },
                { id: 'mobile', label: 'Mobile & Tablet' },
                { id: 'desktop', label: 'Desktop (Mac / Win)' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`btn fw-bold px-3 ${platformFilter === t.id ? 'btn-primary' : 'btn-outline-secondary'}`}
                  onClick={() => setPlatformFilter(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="row g-3 g-md-4">
            {/* Mobile Card 1: Android / Chrome PWA */}
            {showMobile && (
              <div className="col-12 col-md-6 col-lg-3">
                <div className="card h-100 border rounded-4 p-4 d-flex flex-column justify-content-between shadow-sm" style={{ background: 'var(--mts-surface)' }}>
                  <div>
                    <div className="d-inline-flex p-3 rounded-3 mb-3 bg-success-subtle text-success">
                      <i className="bi bi-android2 fs-3" />
                    </div>
                    <h5 className="fw-bold mb-1">Android App</h5>
                    <p className="extra-small text-muted text-uppercase fw-bold mb-2">Phones &amp; Site Tablets</p>
                    <p className="small text-muted mb-3">
                      Installs full-screen via Chrome PWA with bottom app dock, offline IndexedDB queue &amp; Field Keypad.
                    </p>
                  </div>
                  <div>
                    {deferredPrompt ? (
                      <button
                        type="button"
                        onClick={handleInstallPwa}
                        className="btn btn-success btn-sm w-100 fw-bold py-2 rounded-3"
                      >
                        <i className="bi bi-download me-1" /> Install Android App
                      </button>
                    ) : (
                      <div className="p-2.5 rounded-3 border small" style={{ background: 'var(--mts-surface-muted)' }}>
                        <div className="fw-bold extra-small mb-1">Chrome Install Steps:</div>
                        <div className="extra-small text-muted">Menu (⋮) ➔ <strong>Add to Home screen / Install app</strong></div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Mobile Card 2: iPhone & iPad */}
            {showMobile && (
              <div className="col-12 col-md-6 col-lg-3">
                <div className="card h-100 border rounded-4 p-4 d-flex flex-column justify-content-between shadow-sm" style={{ background: 'var(--mts-surface)' }}>
                  <div>
                    <div className="d-inline-flex p-3 rounded-3 mb-3 bg-primary-subtle text-primary">
                      <i className="bi bi-phone-fill fs-3" />
                    </div>
                    <h5 className="fw-bold mb-1">iPhone &amp; iPad</h5>
                    <p className="extra-small text-muted text-uppercase fw-bold mb-2">iOS &amp; iPadOS App</p>
                    <p className="small text-muted mb-3">
                      Standalone notch-safe UI with tactile tape keypad, iPad landscape split-cockpit &amp; swipe sheets.
                    </p>
                  </div>
                  <div className="p-2.5 rounded-3 border small" style={{ background: 'var(--mts-surface-muted)' }}>
                    <div className="fw-bold extra-small mb-1">
                      {isIos ? 'Tap Below in Safari:' : 'Safari Install Steps:'}
                    </div>
                    <div className="extra-small text-muted">
                      Tap <strong>Share (⎋)</strong> ➔ <strong>Add to Home Screen</strong>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Desktop Card 3: macOS */}
            {showDesktop && (
              <div className="col-12 col-md-6 col-lg-3">
                <div className="card h-100 border rounded-4 p-4 d-flex flex-column justify-content-between shadow-sm" style={{ background: 'var(--mts-surface)' }}>
                  <div>
                    <div className="d-inline-flex p-3 rounded-3 mb-3 bg-secondary-subtle text-body">
                      <i className="bi bi-apple fs-3" />
                    </div>
                    <h5 className="fw-bold mb-1">macOS Desktop</h5>
                    <p className="extra-small text-muted text-uppercase fw-bold mb-2">Apple Silicon &amp; Intel</p>
                    <p className="small text-muted mb-3">
                      Includes full WebM loaders, Dark/Light mode, `⌘K` Quick Jump, Excel/PDF exports &amp; offline support.
                    </p>
                  </div>
                  <div>
                    {binaryStatus.mac?.available ? (
                      <a
                        href={macUrl}
                        className="btn btn-dark btn-sm w-100 fw-bold py-2 rounded-3 d-flex align-items-center justify-content-center gap-2"
                      >
                        <i className="bi bi-download" />
                        <span>Download .DMG ({binaryStatus.mac.sizeMB} MB)</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={handleInstallPwa}
                        disabled={!deferredPrompt}
                        className="btn btn-outline-primary btn-sm w-100 fw-bold py-2 rounded-3"
                      >
                        {deferredPrompt ? 'Install Mac Web App' : 'Run npm run electron:build:mac'}
                      </button>
                    )}
                    <div className="extra-small text-muted text-center mt-2">
                      macOS 12+ • Universal Binary
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Desktop Card 4: Windows PC */}
            {showDesktop && (
              <div className="col-12 col-md-6 col-lg-3">
                <div className="card h-100 border rounded-4 p-4 d-flex flex-column justify-content-between shadow-sm" style={{ background: 'var(--mts-surface)' }}>
                  <div>
                    <div className="d-inline-flex p-3 rounded-3 mb-3 bg-info-subtle text-info-emphasis">
                      <i className="bi bi-microsoft fs-3" />
                    </div>
                    <h5 className="fw-bold mb-1">Windows PC</h5>
                    <p className="extra-small text-muted text-uppercase fw-bold mb-2">Windows 10 &amp; 11 (64-bit)</p>
                    <p className="small text-muted mb-3">
                      Full contractor billing suite with high-res PDF printing, RA Bill GST invoices &amp; cloud auto-sync.
                    </p>
                  </div>
                  <div>
                    {binaryStatus.windows?.available ? (
                      <a
                        href={winUrl}
                        className="btn btn-primary btn-sm w-100 fw-bold py-2 rounded-3 d-flex align-items-center justify-content-center gap-2"
                      >
                        <i className="bi bi-download" />
                        <span>Download Installer ({binaryStatus.windows.sizeMB} MB)</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={handleInstallPwa}
                        disabled={!deferredPrompt}
                        className="btn btn-outline-primary btn-sm w-100 fw-bold py-2 rounded-3"
                      >
                        {deferredPrompt ? 'Install Windows App' : 'Run npm run electron:build:win'}
                      </button>
                    )}
                    <div className="extra-small text-muted text-center mt-2">
                      Windows 10 / 11 • Offline Ready
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-top py-3 text-center extra-small text-muted text-uppercase" style={{ background: 'var(--mts-surface)' }}>
        &copy; {new Date().getFullYear()} MTS DECOR &bull; MS PRO MEASUREMENT &amp; BILLING SUITE
      </footer>
    </div>
  );
}
