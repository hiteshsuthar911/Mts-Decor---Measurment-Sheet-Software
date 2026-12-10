import React from 'react';
import { Link, useParams } from 'react-router-dom';
import ThemeToggle from '../components/ThemeToggle';
import { getPublicAssetUrl } from '../utils/assetPath';

export default function UnderConstructionPage() {
  const { companySlug } = useParams();
  const maintenanceSrc = getPublicAssetUrl('maintenance.webm');
  const brandLogo = getPublicAssetUrl('mtsdecor.png');
  const fallbackLogo = getPublicAssetUrl('logo.png');

  return (
    <div
      className="min-vh-100 d-flex flex-column justify-content-between"
      style={{
        backgroundColor: 'var(--mts-surface-muted, #f8fafc)',
        color: 'var(--mts-text, #0f172a)',
        fontFamily: 'var(--ms-font-family)',
      }}
    >
      {/* Top Navbar */}
      <header className="border-bottom py-3 px-4 shadow-sm" style={{ backgroundColor: 'var(--mts-surface, #ffffff)' }}>
        <div className="container-fluid d-flex justify-content-between align-items-center gap-2">
          <div className="d-flex align-items-center gap-2">
            <img
              src={brandLogo}
              alt="MTS Decor"
              style={{ height: '32px', maxWidth: '140px', objectFit: 'contain' }}
              onError={(e) => { e.target.onerror = null; e.target.src = fallbackLogo; }}
            />
            <span className="fw-bolder fs-5 text-uppercase tracking-wider">MS PRO</span>
          </div>
          <div className="d-flex align-items-center gap-2">
            <ThemeToggle compact />
            <Link
              to="/login"
              className="btn btn-primary btn-sm extra-small fw-bold text-uppercase px-3"
              style={{ borderRadius: '8px' }}
            >
              <i className="bi bi-box-arrow-in-right me-1"></i> MTS LOGIN
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container my-auto py-5 text-center">
        <div className="row justify-content-center">
          <div className="col-12 col-md-8 col-lg-6">
            <div
              className="card border shadow-sm p-4 p-md-5"
              style={{ borderRadius: '18px', backgroundColor: 'var(--mts-surface, #ffffff)' }}
            >
              {/* Maintenance 3D WebM Visual */}
              <video
                src={maintenanceSrc}
                autoPlay
                loop
                muted
                playsInline
                preload="auto"
                aria-hidden="true"
                className="mx-auto mb-3 d-block"
                style={{
                  width: '210px',
                  maxWidth: '72vw',
                  height: 'auto',
                  objectFit: 'contain',
                  pointerEvents: 'none',
                  background: 'transparent',
                }}
              />

              {/* Status Badge */}
              <div className="mb-3">
                <span
                  className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle px-3 py-2 text-uppercase fw-bold"
                  style={{ fontSize: '12px', letterSpacing: '0.8px' }}
                >
                  <i className="bi bi-tools me-1"></i> SCHEDULED MAINTENANCE &amp; UPGRADE
                </span>
              </div>

              <h2 className="fw-bolder text-uppercase mb-2" style={{ letterSpacing: '0.5px', color: 'var(--mts-text)' }}>
                SYSTEM MAINTENANCE IN PROGRESS
              </h2>

              {companySlug && (
                <div className="mb-3">
                  <span className="badge bg-body-tertiary text-body border font-monospace px-3 py-1">
                    PORTAL: /c/{companySlug}
                  </span>
                </div>
              )}

              <p className="text-muted small mb-4" style={{ lineHeight: 1.65 }}>
                This section is currently undergoing scheduled maintenance and system upgrades.
                Core measurement sheets, contractor calculations, and cloud databases remain safely backed up.
              </p>

              <div className="d-flex flex-wrap justify-content-center gap-3">
                <Link
                  to="/login"
                  className="btn btn-primary fw-bold text-uppercase px-4 py-2"
                  style={{ borderRadius: '8px' }}
                >
                  <i className="bi bi-person-fill me-1"></i> GO TO LOGIN
                </Link>
                <Link
                  to="/download"
                  className="btn btn-outline-secondary fw-bold text-uppercase px-4 py-2"
                  style={{ borderRadius: '8px' }}
                >
                  <i className="bi bi-phone me-1"></i> DOWNLOAD APPS
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer
        className="py-3 text-center text-muted extra-small text-uppercase border-top"
        style={{ backgroundColor: 'var(--mts-surface, #ffffff)' }}
      >
        &copy; {new Date().getFullYear()} MTS DECOR &bull; CIVIL &amp; INTERIOR CONTRACTOR SYSTEM
      </footer>
    </div>
  );
}
