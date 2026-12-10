import React, { useEffect, Suspense, lazy } from 'react';
import { BrowserRouter, HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import AppLoader from './components/AppLoader';
import MobileAppNav from './components/MobileAppNav';
import { getSession, logout } from './utils/auth';
import { setCachedCompanyProfile } from './utils/companyProfile';
import { api } from './utils/api';

const DownloadPage = lazy(() => import('./pages/DownloadPage'));
const AdminPanel = lazy(() => import('./pages/AdminPanel'));
const ProjectsPage = lazy(() => import('./pages/ProjectsPage'));
const MeasurementSheet = lazy(() => import('./pages/MeasurementSheet'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const UnderConstructionPage = lazy(() => import('./pages/UnderConstructionPage'));
const ClientSignPortal = lazy(() => import('./pages/ClientSignPortal'));
const SiteEngineerPortal = lazy(() => import('./pages/SiteEngineerPortal'));
const PublicPdfViewer = lazy(() => import('./pages/PublicPdfViewer'));
const MailDispatchPage = lazy(() => import('./pages/MailDispatchPage'));

const isFileProtocol = typeof window !== 'undefined' && (
  window.location.protocol === 'file:' || 
  window.isElectron || 
  Boolean(window.electronAPI)
);
const Router = isFileProtocol ? HashRouter : BrowserRouter;

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);

  return null;
}

function AuthRoute({ children }) {
  const session = getSession();
  if (!session || !session.token) {
    logout();
    return <Navigate to="/login" replace />;
  }
  return children;
}

function RoleRoute({ children, allowedRole }) {
  const session = getSession();
  if (!session || !session.token) {
    logout();
    return <Navigate to="/login" replace />;
  }
  if (session.role !== allowedRole) {
    // Redirect to the correct home for their role
    return <Navigate to={session.role === 'ADMIN' ? '/admin' : '/projects'} replace />;
  }
  return children;
}

function DefaultRedirect() {
  if (typeof window !== 'undefined') {
    const hash = window.location.hash || '';
    if (hash.includes('verify')) {
      const match = hash.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      if (match && match[1]) {
        return <Navigate to={`/pdf/${match[1]}`} replace />;
      }
    }
    const search = window.location.search || '';
    if (search.includes('id=')) {
      const match = search.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      if (match && match[1]) {
        return <Navigate to={`/pdf/${match[1]}`} replace />;
      }
    }
  }

  const session = getSession();
  if (!session || !session.token) {
    logout();
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={session.role === 'ADMIN' ? '/admin' : '/projects'} replace />;
}

export default function App() {
  useEffect(() => {
    const session = getSession();
    if (session?.token) {
      api.get('/auth/verify-token').then((res) => {
        if (res?.user?.company) {
          setCachedCompanyProfile(res.user.company);
        }
      }).catch(() => {
        logout();
        if (typeof window !== 'undefined') {
          const rawHash = window.location.hash || '';
          const hashPath = rawHash.startsWith('#') ? rawHash.slice(1) : rawHash;
          const path = hashPath || window.location.pathname || '';
          const isPublic = path.startsWith('/sign') || path.startsWith('/engineer') || path.startsWith('/review') || path.startsWith('/site-review') || path.startsWith('/pdf') || path.startsWith('/view') || path.startsWith('/verify') || path.startsWith('/login') || path.startsWith('/download') || path.startsWith('/apps');
          if (!isPublic) {
            if (window.location.protocol === 'file:' || window.isElectron || window.electronAPI) {
              window.location.hash = '#/login';
            } else {
              window.location.replace('/login');
            }
          }
        }
      });
    }
  }, []);
  return (
    <Router>
      <ScrollToTop />
      <Suspense fallback={<AppLoader />}>
        <Routes>
        {/* ── 1. PUBLIC PORTAL & VERIFIED PDF VIEWER ROUTES ── */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/pdf/:projectId" element={<PublicPdfViewer />} />
        <Route path="/view/:projectId" element={<PublicPdfViewer />} />
        <Route path="/verify/:projectId" element={<PublicPdfViewer />} />
        <Route path="/verify" element={<PublicPdfViewer />} />
        <Route path="/sign/:projectId" element={<ClientSignPortal />} />
        <Route path="/review/:projectId" element={<ClientSignPortal />} />
        <Route path="/engineer/:projectId" element={<SiteEngineerPortal />} />
        <Route path="/site-review/:projectId" element={<SiteEngineerPortal />} />
        <Route path="/construction" element={<UnderConstructionPage />} />
        <Route path="/maintenance" element={<UnderConstructionPage />} />
        <Route path="/download" element={<DownloadPage />} />
        <Route path="/apps" element={<DownloadPage />} />

        {/* ── 2. SOFTWARE OPERATIONAL ADMIN PORTAL ── */}
        <Route
          path="/admin"
          element={
            <RoleRoute allowedRole="ADMIN">
              <AdminPanel />
            </RoleRoute>
          }
        />

        {/* Project picker — Accessible to all logged-in users & admins */}
        <Route
          path="/projects"
          element={
            <AuthRoute>
              <ProjectsPage />
            </AuthRoute>
          }
        />

        {/* Measurement sheet (by project ID) — Accessible to all logged-in users & admins */}
        <Route path="/sheet" element={<Navigate to="/projects" replace />} />
        <Route path="/sheets" element={<Navigate to="/projects" replace />} />
        <Route
          path="/sheet/:projectId"
          element={
            <AuthRoute>
              <MeasurementSheet />
            </AuthRoute>
          }
        />

        {/* Profile page for all authenticated users */}
        <Route
          path="/profile"
          element={
            <AuthRoute>
              <ProfilePage />
            </AuthRoute>
          }
        />

        {/* Email & Bill Dispatch Studio */}
        <Route
          path="/mail"
          element={
            <AuthRoute>
              <MailDispatchPage />
            </AuthRoute>
          }
        />
        <Route
          path="/dispatch"
          element={
            <AuthRoute>
              <MailDispatchPage />
            </AuthRoute>
          }
        />

        {/* Default: redirect based on role */}
        <Route path="*" element={<DefaultRedirect />} />
      </Routes>
      <MobileAppNav />
      </Suspense>
    </Router>
  );
}
