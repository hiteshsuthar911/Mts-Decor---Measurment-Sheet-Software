import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { getSession } from '../utils/auth';

const SHOW_ON_PREFIXES = ['/projects', '/mail', '/dispatch', '/profile', '/admin', '/download', '/apps'];

export default function MobileAppNav() {
  const location = useLocation();
  const session = getSession();
  const path = location.pathname || '/';

  if (!session || !session.token) return null;
  if (!SHOW_ON_PREFIXES.some((prefix) => path.startsWith(prefix))) return null;

  const isAdmin = session.role === 'ADMIN';
  const items = [
    { to: '/projects', icon: 'bi-grid-3x3-gap-fill', label: 'Projects', match: (p) => p.startsWith('/projects') },
    { to: '/mail', icon: 'bi-envelope-paper-fill', label: 'Dispatch', match: (p) => p.startsWith('/mail') || p.startsWith('/dispatch') },
    { to: '/download', icon: 'bi-phone-fill', label: 'Apps', match: (p) => p.startsWith('/download') || p.startsWith('/apps') },
    { to: '/profile', icon: 'bi-person-circle', label: 'Profile', match: (p) => p.startsWith('/profile') },
    ...(isAdmin
      ? [{ to: '/admin', icon: 'bi-shield-check', label: 'Admin', match: (p) => p.startsWith('/admin') }]
      : []),
  ];

  return (
    <nav className="mts-mobile-dock d-lg-none no-print" aria-label="Mobile app navigation">
      {items.map((item) => {
        const active = item.match(path);
        return (
          <Link
            key={item.to}
            to={item.to}
            className={`mts-dock-item ${active ? 'is-active' : ''}`}
          >
            <i className={`bi ${item.icon}`} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
