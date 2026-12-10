import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { getSession, logout, ADMIN_USERS } from '../utils/auth';
import { BASE_URL } from '../utils/api';
import { getPublicAssetUrl } from '../utils/assetPath';
import { 
  getAllProjects, 
  deleteProject, 
  getProjectStats,
  getFounderSlides,
  createFounderSlide,
  updateFounderSlide,
  deleteFounderSlide,
  getAllUsers,
  createUser,
  updateUserPassword,
  deleteUser,
  getBackupStatus,
  triggerDriveBackup,
  getAllExcelFiles,
  deleteExcelFile,
  downloadExcelFromBase64
} from '../utils/storage';
import ExcelViewerModal from '../components/ExcelViewerModal';
import CivilLabourRatesManager from '../components/CivilLabourRatesManager';
import MtsCompanyProfilePanel from '../components/MtsCompanyProfilePanel';
import ThemeToggle from '../components/ThemeToggle';

export default function AdminPanel() {
  const navigate = useNavigate();
  const session = getSession();
  const [activeSection, setActiveSection] = useState('dashboard');
  const [projects, setProjects] = useState([]);
  const [excelFiles, setExcelFiles] = useState([]);
  const [selectedExcelId, setSelectedExcelId] = useState(null);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  // Dynamic Users State
  const [usersList, setUsersList] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    name: '',
    username: '',
    password: '',
    role: 'USER',
  });
  const [resetModal, setResetModal] = useState({
    open: false,
    userId: null,
    username: '',
    password: ''
  });
  const [updatingPassword, setUpdatingPassword] = useState(false);

  // Founder Slides State
  const [founderSlides, setFounderSlides] = useState([]);
  const [loadingSlides, setLoadingSlides] = useState(false);
  const [editingSlideId, setEditingSlideId] = useState(null);
  const [savingSlide, setSavingSlide] = useState(false);
  const [slideForm, setSlideForm] = useState({
    name: '',
    role: '',
    company: 'MTS Decor & Interiors',
    quote: '',
    imageUrl: '',
    order: 0
  });

  // Backup state
  const [backupStatus, setBackupStatus] = useState(null);
  const [loadingBackup, setLoadingBackup] = useState(false);
  const [backupRunning, setBackupRunning] = useState(false);
  const [downloadingBackup, setDownloadingBackup] = useState(false);

  // Spark Admin Layout UI State
  const [sidebarMinimized, setSidebarMinimized] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [adminSearch, setAdminSearch] = useState('');
  const [openMenu, setOpenMenu] = useState(null); // 'quick' | 'notif' | 'profile' | null

  const loadData = async () => {
    try {
      setLoading(true);
      const [projList, statsData, excelList] = await Promise.all([
        getAllProjects().catch(() => []),
        getProjectStats().catch(() => []),
        getAllExcelFiles().catch(() => []),
      ]);
      setProjects(projList || []);
      setExcelFiles(excelList || []);
      const statsMap = {};
      if (Array.isArray(statsData)) {
        statsData.forEach(item => {
          statsMap[item._id] = item;
        });
      }
      setStats(statsMap);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const loadFounderSlides = async () => {
    try {
      setLoadingSlides(true);
      const data = await getFounderSlides();
      setFounderSlides(Array.isArray(data) ? data : []);
    } catch {
      // ignore
    } finally {
      setLoadingSlides(false);
    }
  };

  const loadUsers = async () => {
    try {
      setLoadingUsers(true);
      const data = await getAllUsers();
      setUsersList(Array.isArray(data) ? data : []);
    } catch {
      // ignore
    } finally {
      setLoadingUsers(false);
    }
  };

  const loadBackupStatus = async () => {
    try {
      setLoadingBackup(true);
      const data = await getBackupStatus();
      setBackupStatus(data);
    } catch {
      // ignore
    } finally {
      setLoadingBackup(false);
    }
  };

  const handleTriggerBackup = async () => {
    try {
      setBackupRunning(true);
      const res = await triggerDriveBackup();
      if (res && res.success) {
        showToast('GOOGLE DRIVE BACKUP COMPLETED!');
      } else {
        alert(res?.message || 'Google Drive backup failed. Check your credentials.');
      }
      await loadBackupStatus();
    } catch (err) {
      alert('Backup error: ' + err.message);
    } finally {
      setBackupRunning(false);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      setDownloadingBackup(true);
      const token = session?.token;
      const res = await fetch(`${BASE_URL}/backup/download`, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });
      if (!res.ok) throw new Error('Failed to generate snapshot');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `MTS_Decor_Database_Backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast('DATABASE BACKUP DOWNLOADED SUCCESSFULLY');
    } catch (err) {
      alert('Download error: ' + err.message);
    } finally {
      setDownloadingBackup(false);
    }
  };

  useEffect(() => {
    if (!session || session.role !== 'ADMIN') { navigate('/login'); return; }
    loadData();
    loadUsers();
    loadFounderSlides();
    loadBackupStatus();
  }, []);

  if (!session || session.role !== 'ADMIN') return null;

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const navItems = [
    { key: 'dashboard',       group: 'MENU',       label: 'Dashboard',           icon: 'bi-grid-fill',              sub: 'Monitor studio operations, KPIs & cloud sync.' },
    { key: 'projects',        group: 'MENU',       label: 'All Projects',        icon: 'bi-folder2-open',           sub: 'Manage measurement sheets across all users.' },
    { key: 'excel',           group: 'MENU',       label: 'Excel Archives',      icon: 'bi-file-earmark-excel-fill',sub: 'Inspect and download saved workbooks.' },
    { key: 'company-profile', group: 'OPERATIONS', label: 'Company & GST',       icon: 'bi-building-fill-gear',     badge: 'GST',   sub: 'Configure firm profile, bank details & signatory.' },
    { key: 'labour-rates',    group: 'OPERATIONS', label: 'Civil Labour Rates',  icon: 'bi-hammer',                 badge: '68',    sub: 'Standard civil contractor rate master.' },
    { key: 'users',           group: 'OPERATIONS', label: 'Users & Access',      icon: 'bi-people-fill',            sub: 'Create user credentials & reset passwords.' },
    { key: 'slides',          group: 'OPERATIONS', label: 'Founder Slides',      icon: 'bi-images',                 sub: 'Curate dynamic login spotlight carousel.' },
    { key: 'backup',          group: 'SYSTEM',     label: 'Drive Backups',       icon: 'bi-google',                 sub: 'Automated Google Drive & JSON snapshots.' },
    { key: 'credentials',     group: 'SYSTEM',     label: 'Credentials',         icon: 'bi-key-fill',               sub: 'Encrypted user role & credential registry.' },
    { key: 'about',           group: 'SYSTEM',     label: 'System Info',         icon: 'bi-info-circle-fill',       sub: 'Environment diagnostics & version health.' },
  ];

  const handleSelectSection = (key) => {
    setActiveSection(key);
    setMobileSidebarOpen(false);
    setOpenMenu(null);
    if (key === 'slides') loadFounderSlides();
    else if (key === 'users') loadUsers();
    else if (key === 'backup') loadBackupStatus();
    else loadData();
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const totalPortfolioValue = projects.reduce((sum, p) => sum + (p.totalAmount || 0), 0);
  const billedCount = projects.filter(p => (p.totalAmount || 0) > 0).length;
  const adminUsersCount = usersList.filter(u => u.role === 'ADMIN').length;
  const searchUpper = adminSearch.trim().toUpperCase();
  const filteredProjectsList = searchUpper
    ? projects.filter(p => `${p.name || ''} ${p.ownerName || ''} ${p.lastEditedBy || ''}`.toUpperCase().includes(searchUpper))
    : projects;
  const filteredExcelList = searchUpper
    ? excelFiles.filter(f => `${f.fileName || ''} ${f.projectName || ''}`.toUpperCase().includes(searchUpper))
    : excelFiles;
  const filteredUsersList = searchUpper
    ? usersList.filter(u => `${u.name || ''} ${u.username || ''}`.toUpperCase().includes(searchUpper))
    : usersList;

  const activeNavMeta = navItems.find(n => n.key === activeSection) || navItems[0];

  // ── USER MANAGEMENT HANDLERS ──
  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (!newUserForm.name.trim() || !newUserForm.username.trim() || !newUserForm.password.trim()) {
      alert('ALL FIELDS ARE REQUIRED');
      return;
    }
    try {
      setCreatingUser(true);
      await createUser({
        name: newUserForm.name.trim().toUpperCase(),
        username: newUserForm.username.trim().toLowerCase(),
        password: newUserForm.password.trim(),
        role: newUserForm.role || 'USER',
      });
      showToast('USER CREATED SUCCESSFULLY');
      setNewUserForm({ name: '', username: '', password: '', role: 'USER' });
      await loadUsers();
    } catch (err) {
      alert('FAILED TO CREATE USER: ' + (err.message || 'SERVER ERROR'));
    } finally {
      setCreatingUser(false);
    }
  };

  const handleOpenResetModal = (user) => {
    setResetModal({
      open: true,
      userId: user._id,
      username: user.username,
      password: ''
    });
  };

  const handleSaveResetPassword = async (e) => {
    e.preventDefault();
    if (!resetModal.password || resetModal.password.trim().length < 4) {
      alert('PASSWORD MUST BE AT LEAST 4 CHARACTERS');
      return;
    }
    try {
      setUpdatingPassword(true);
      await updateUserPassword(resetModal.userId, resetModal.password.trim());
      showToast(`PASSWORD UPDATED FOR ${resetModal.username.toUpperCase()}`);
      setResetModal({ open: false, userId: null, username: '', password: '' });
      await loadUsers();
    } catch (err) {
      alert('FAILED TO UPDATE PASSWORD: ' + err.message);
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleDeleteUser = async (user) => {
    if (user.username === session.username) {
      alert('CANNOT DELETE CURRENT LOGGED-IN ADMIN');
      return;
    }
    if (!confirm(`DELETE USER "${user.username.toUpperCase()}" AND REVOKE ALL ACCESS?`)) return;
    try {
      await deleteUser(user._id);
      showToast('USER DELETED');
      await loadUsers();
    } catch (err) {
      alert('FAILED TO DELETE: ' + err.message);
    }
  };

  // ── FOUNDER SLIDES HANDLERS ──
  const handleImageFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_DIM = 1440;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_DIM) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          }
        } else {
          if (height > MAX_DIM) {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        // Compress to high-quality JPEG (~200KB)
        const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setSlideForm(prev => ({ ...prev, imageUrl: compressedDataUrl }));
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleEditSlide = (slide) => {
    setEditingSlideId(slide._id);
    setSlideForm({
      name: slide.name || '',
      role: slide.role || '',
      company: slide.company || 'MTS Decor & Interiors',
      quote: slide.quote || '',
      imageUrl: slide.imageUrl || '',
      order: slide.order ?? 0
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingSlideId(null);
    setSlideForm({
      name: '',
      role: '',
      company: 'MTS Decor & Interiors',
      quote: '',
      imageUrl: '',
      order: 0
    });
  };

  const handleSaveSlide = async (e) => {
    e.preventDefault();
    if (!slideForm.name.trim() || !slideForm.quote.trim()) {
      alert('FOUNDER NAME AND QUOTE / THOUGHT ARE REQUIRED');
      return;
    }
    if (!slideForm.imageUrl) {
      alert('PLEASE UPLOAD A PHOTO OR PROVIDE AN IMAGE URL');
      return;
    }

    try {
      setSavingSlide(true);
      if (editingSlideId) {
        await updateFounderSlide(editingSlideId, slideForm);
        showToast('FOUNDER SLIDE UPDATED');
      } else {
        await createFounderSlide(slideForm);
        showToast('NEW FOUNDER SLIDE ADDED');
      }
      handleCancelEdit();
      await loadFounderSlides();
    } catch (err) {
      alert('FAILED TO SAVE SLIDE: ' + err.message);
    } finally {
      setSavingSlide(false);
    }
  };

  const handleDeleteSlide = async (id, name) => {
    if (!confirm(`DELETE FOUNDER SLIDE FOR "${name?.toUpperCase()}"?`)) return;
    try {
      await deleteFounderSlide(id);
      showToast('FOUNDER SLIDE DELETED');
      await loadFounderSlides();
    } catch (err) {
      alert('FAILED TO DELETE SLIDE: ' + err.message);
    }
  };

  return (
    <div
      className={`spk-admin-shell ${sidebarMinimized ? 'is-minimized' : ''}`}
      onClick={() => openMenu && setOpenMenu(null)}
    >
      {/* Toast Alert */}
      {toast && (
        <div className="position-fixed bottom-0 end-0 p-3" style={{ zIndex: 9999 }}>
          <div className="toast show bg-dark text-white border-0 shadow px-3 py-2 rounded-3">
            <div className="d-flex align-items-center gap-2">
              <i className="bi bi-check-circle-fill text-success fs-5"></i>
              <span className="small fw-bold text-uppercase">{toast}</span>
            </div>
          </div>
        </div>
      )}

      {/* Password Reset Modal */}
      {resetModal.open && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.6)', zIndex: 9998 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg rounded-4 overflow-hidden">
              <div className="modal-header bg-dark text-white">
                <h5 className="modal-title fw-bold extra-small text-uppercase">
                  <i className="bi bi-key-fill text-warning me-2"></i>
                  SET NEW PASSWORD FOR {resetModal.username.toUpperCase()}
                </h5>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setResetModal({ open: false, userId: null, username: '', password: '' })}
                ></button>
              </div>
              <form onSubmit={handleSaveResetPassword}>
                <div className="modal-body p-4">
                  <label className="form-label extra-small fw-bold text-uppercase text-secondary mb-1">
                    NEW PASSWORD (MIN 4 CHARS)
                  </label>
                  <input
                    type="password"
                    className="form-control"
                    placeholder="ENTER NEW PASSWORD"
                    value={resetModal.password}
                    onChange={(e) => setResetModal({ ...resetModal, password: e.target.value })}
                    required
                    autoFocus
                  />
                  <div className="extra-small text-muted mt-2">
                    Password will be hashed and updated in MongoDB Atlas Cloud.
                  </div>
                </div>
                <div className="modal-footer bg-body-tertiary">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm fw-bold text-uppercase"
                    onClick={() => setResetModal({ open: false, userId: null, username: '', password: '' })}
                  >
                    CANCEL
                  </button>
                  <button
                    type="submit"
                    className="btn btn-warning btn-sm fw-bold text-uppercase"
                    disabled={updatingPassword}
                  >
                    {updatingPassword ? 'SAVING...' : 'UPDATE PASSWORD'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Sidebar Backdrop */}
      {mobileSidebarOpen && (
        <div
          className="spk-sidebar-backdrop d-xl-none"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* ── SPARK SIDEBAR NAVIGATION ── */}
      <aside className={`spk-sidebar ${mobileSidebarOpen ? 'is-open' : ''}`}>
        <Link to="/projects" className="spk-sidebar-brand">
          <img
            src={getPublicAssetUrl('mtsdecor.png')}
            alt="MTS"
            style={{ height: '28px', width: '28px', objectFit: 'contain', flexShrink: 0 }}
            onError={(e) => { e.target.onerror = null; e.target.src = getPublicAssetUrl('logo.png'); }}
          />
          <span>MS PRO Admin</span>
        </Link>

        <div className="flex-grow-1 overflow-y-auto no-scrollbar">
          {['MENU', 'OPERATIONS', 'SYSTEM'].map((groupName) => (
            <div key={groupName}>
              <div className="spk-menu-title">{groupName}</div>
              {navItems
                .filter((item) => item.group === groupName)
                .map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={`spk-menu-link ${activeSection === item.key ? 'is-active' : ''}`}
                    onClick={() => handleSelectSection(item.key)}
                    title={item.label}
                  >
                    <i className={`bi ${item.icon}`} />
                    <span>{item.label}</span>
                    {item.badge && <span className="spk-menu-badge">{item.badge}</span>}
                  </button>
                ))}
            </div>
          ))}
        </div>

        {/* Sidebar Profile Card */}
        <Link to="/profile" className="spk-sidebar-profile">
          <div
            className="d-flex align-items-center justify-content-center fw-bold flex-shrink-0"
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              background: '#072f1f',
              color: '#b4f105',
              border: '1px solid rgba(180,241,5,0.28)',
            }}
          >
            {(session.name || 'A').charAt(0).toUpperCase()}
          </div>
          <div className="spk-sidebar-profile-info min-w-0">
            <div className="fw-bold text-white text-truncate" style={{ fontSize: '0.84rem' }}>
              {session.name}
            </div>
            <div className="text-white-50 text-truncate" style={{ fontSize: '0.7rem' }}>
              @{session.username} • ADMIN
            </div>
          </div>
        </Link>
      </aside>

      {/* ── MAIN WORKSPACE WRAPPER ── */}
      <div className="spk-main-wrapper pb-5 pb-lg-3">
        {/* Sticky Frosted Navbar */}
        <header className="spk-navbar">
          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              className="spk-icon-btn d-none d-xl-inline-flex"
              onClick={() => setSidebarMinimized(!sidebarMinimized)}
              title={sidebarMinimized ? 'Expand Sidebar' : 'Minimize Sidebar'}
            >
              <i className={`bi ${sidebarMinimized ? 'bi-chevron-bar-right' : 'bi-chevron-bar-left'}`} />
            </button>

            <button
              type="button"
              className="spk-icon-btn d-inline-flex d-xl-none"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open Navigation"
            >
              <i className="bi bi-list fs-5" />
            </button>

            {/* Quick Actions Dropdown */}
            <div className="position-relative" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="spk-quick-btn"
                onClick={() => setOpenMenu(openMenu === 'quick' ? null : 'quick')}
              >
                <i className="bi bi-plus-lg" />
                <span>Create</span>
              </button>
              {openMenu === 'quick' && (
                <div className="spk-dropdown-panel is-left">
                  <Link to="/projects" className="spk-dropdown-item">
                    <i className="bi bi-folder-plus text-primary" /> Open Projects Workspace
                  </Link>
                  <button type="button" className="spk-dropdown-item" onClick={() => handleSelectSection('users')}>
                    <i className="bi bi-person-plus text-success" /> Add System User
                  </button>
                  <button type="button" className="spk-dropdown-item" onClick={() => handleSelectSection('company-profile')}>
                    <i className="bi bi-building-fill-gear text-warning" /> GST &amp; Company Profile
                  </button>
                  <button
                    type="button"
                    className="spk-dropdown-item"
                    onClick={() => { setOpenMenu(null); handleTriggerBackup(); }}
                  >
                    <i className="bi bi-cloud-arrow-up text-info" /> Trigger Drive Backup
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Search Bar */}
          <div className="spk-search-wrap d-none d-md-block">
            <input
              type="text"
              className="spk-search-input"
              placeholder="Search projects, users or excel files..."
              value={adminSearch}
              onChange={(e) => setAdminSearch(e.target.value)}
            />
            <i className="bi bi-search spk-search-icon" />
          </div>

          {/* Right Action Controls */}
          <div className="d-flex align-items-center gap-2">
            <ThemeToggle compact />

            <button
              type="button"
              className="spk-icon-btn d-none d-sm-inline-flex"
              onClick={handleToggleFullscreen}
              title="Toggle Fullscreen"
            >
              <i className="bi bi-arrows-fullscreen" />
            </button>

            {/* Notifications Bell */}
            <div className="position-relative" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="spk-icon-btn"
                onClick={() => setOpenMenu(openMenu === 'notif' ? null : 'notif')}
                title="System Notifications"
              >
                <i className="bi bi-bell" />
                <span
                  className="position-absolute rounded-circle bg-success"
                  style={{ width: '9px', height: '9px', top: '6px', right: '7px' }}
                />
              </button>
              {openMenu === 'notif' && (
                <div className="spk-dropdown-panel" style={{ minWidth: '280px' }}>
                  <div className="px-2 py-1 border-bottom extra-small fw-bold text-uppercase text-muted">
                    System Health Summary
                  </div>
                  <button type="button" className="spk-dropdown-item mt-1" onClick={() => handleSelectSection('projects')}>
                    <i className="bi bi-folder2-open text-primary" />
                    <span>{projects.length} Active Cloud Projects</span>
                  </button>
                  <button type="button" className="spk-dropdown-item" onClick={() => handleSelectSection('excel')}>
                    <i className="bi bi-file-earmark-excel text-success" />
                    <span>{excelFiles.length} Saved Excel Archives</span>
                  </button>
                  <button type="button" className="spk-dropdown-item" onClick={() => handleSelectSection('backup')}>
                    <i className="bi bi-google text-warning" />
                    <span>{backupStatus?.configured ? 'Drive Backup Connected' : 'Check Drive Config'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Admin Profile Dropdown */}
            <div className="position-relative" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="spk-icon-btn px-2.5 w-auto gap-2"
                onClick={() => setOpenMenu(openMenu === 'profile' ? null : 'profile')}
              >
                <span className="fw-bold small d-none d-md-inline">{session.name}</span>
                <i className="bi bi-chevron-down" style={{ fontSize: '11px' }} />
              </button>
              {openMenu === 'profile' && (
                <div className="spk-dropdown-panel">
                  <Link to="/projects" className="spk-dropdown-item">
                    <i className="bi bi-grid-3x3-gap text-primary" /> Projects Workspace
                  </Link>
                  <Link to="/profile" className="spk-dropdown-item">
                    <i className="bi bi-person-circle text-info" /> My Profile
                  </Link>
                  <Link to="/download" className="spk-dropdown-item">
                    <i className="bi bi-phone text-success" /> Download Apps
                  </Link>
                  <div className="border-top my-1" />
                  <button
                    type="button"
                    className="spk-dropdown-item text-danger"
                    onClick={() => { logout(); navigate('/login'); }}
                  >
                    <i className="bi bi-box-arrow-right" /> Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Fluid Content */}
        <main className="container-fluid px-3 px-md-4 py-4 flex-grow-1" style={{ maxWidth: '1480px' }}>
          {/* Page Header Banner */}
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
            <div>
              <h3 className="fw-bolder mb-1">{activeNavMeta.label}</h3>
              <p className="text-muted small mb-0">{activeNavMeta.sub}</p>
            </div>
            <div className="d-flex align-items-center gap-2">
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary rounded-pill px-3 fw-bold extra-small"
                onClick={() => handleSelectSection(activeSection)}
              >
                <i className="bi bi-arrow-clockwise me-1" /> REFRESH DATA
              </button>
              <Link
                to="/projects"
                className="btn btn-sm btn-primary rounded-pill px-3 fw-bold extra-small"
              >
                <i className="bi bi-folder2-open me-1" /> WORKSPACE
              </Link>
            </div>
          </div>

          {/* ── 1. SPARK DASHBOARD OVERVIEW ── */}
          {activeSection === 'dashboard' && (
            <div className="row g-4">
              {/* Top Row: Spark Alert Banner + 3 KPI Sparkline Cards */}
              <div className="col-12">
                <div className="row g-3 g-md-4">
                  {/* Highlight Banner Card */}
                  <div className="col-12 col-md-6 col-xl-3">
                    <div className="spk-alert-card h-100">
                      <div style={{ position: 'relative', zIndex: 2 }}>
                        <span
                          className="badge rounded-pill mb-3 px-2.5 py-1"
                          style={{ background: 'rgba(255,255,255,0.12)', color: '#ffffff', fontSize: '11px' }}
                        >
                          <span className="d-inline-block rounded-circle bg-success me-1.5" style={{ width: '6px', height: '6px' }} />
                          Live Portfolio
                        </span>
                        <div className="text-white-50 extra-small mb-1">Total Billed Value</div>
                        <div className="spk-stat-value text-white mb-2">
                          ₹{totalPortfolioValue >= 100000
                            ? `${(totalPortfolioValue / 100000).toFixed(2)} L`
                            : Number(totalPortfolioValue).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="spk-alert-link"
                        style={{ position: 'relative', zIndex: 2 }}
                        onClick={() => handleSelectSection('projects')}
                      >
                        <span>Manage {projects.length} Projects</span>
                        <i className="bi bi-arrow-right" />
                      </button>

                      <svg className="spk-star-bg" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <g transform="translate(50,50)">
                          <rect x="-6" y="-45" width="12" height="90" rx="6" fill="#B4F105" />
                          <rect x="-6" y="-45" width="12" height="90" rx="6" fill="#B4F105" transform="rotate(60)" />
                          <rect x="-6" y="-45" width="12" height="90" rx="6" fill="#B4F105" transform="rotate(120)" />
                        </g>
                      </svg>
                    </div>
                  </div>

                  {/* KPI Card 2: Projects */}
                  <div className="col-6 col-md-6 col-xl-3">
                    <div
                      className="spk-card h-100 d-flex flex-column justify-content-between"
                      style={{ cursor: 'pointer' }}
                      onClick={() => handleSelectSection('projects')}
                    >
                      <div>
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <span className="extra-small fw-bold text-muted text-uppercase">Active Projects</span>
                          <i className="bi bi-folder2-open text-primary fs-5" />
                        </div>
                        <div className="spk-stat-value">{projects.length}</div>
                        <div className="extra-small text-success fw-semibold mt-1">
                          <i className="bi bi-arrow-up-right me-1" />
                          {billedCount} RA Billed Sheets
                        </div>
                      </div>
                      <svg viewBox="0 0 140 32" className="w-100 mt-2" style={{ height: '30px' }}>
                        <path
                          d="M2,26 Q24,18 42,22 T82,12 T118,16 T138,6"
                          fill="none"
                          stroke="#22c55e"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                      </svg>
                    </div>
                  </div>

                  {/* KPI Card 3: Users */}
                  <div className="col-6 col-md-6 col-xl-3">
                    <div
                      className="spk-card h-100 d-flex flex-column justify-content-between"
                      style={{ cursor: 'pointer' }}
                      onClick={() => handleSelectSection('users')}
                    >
                      <div>
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <span className="extra-small fw-bold text-muted text-uppercase">System Users</span>
                          <i className="bi bi-people-fill text-info fs-5" />
                        </div>
                        <div className="spk-stat-value">{usersList.length}</div>
                        <div className="extra-small text-muted fw-semibold mt-1">
                          {adminUsersCount} Admins • {Math.max(0, usersList.length - adminUsersCount)} Field Users
                        </div>
                      </div>
                      <svg viewBox="0 0 140 32" className="w-100 mt-2" style={{ height: '30px' }}>
                        <path
                          d="M2,22 Q28,24 54,16 T104,14 T138,8"
                          fill="none"
                          stroke="#3b82f6"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                      </svg>
                    </div>
                  </div>

                  {/* KPI Card 4: Archives & Rates */}
                  <div className="col-12 col-md-6 col-xl-3">
                    <div
                      className="spk-card h-100 d-flex flex-column justify-content-between"
                      style={{ cursor: 'pointer' }}
                      onClick={() => handleSelectSection('excel')}
                    >
                      <div>
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <span className="extra-small fw-bold text-muted text-uppercase">Excel Archives</span>
                          <i className="bi bi-file-earmark-excel-fill text-success fs-5" />
                        </div>
                        <div className="spk-stat-value">{excelFiles.length}</div>
                        <div className="extra-small text-warning fw-semibold mt-1">
                          68 Standard Civil Labour Rates
                        </div>
                      </div>
                      <svg viewBox="0 0 140 32" className="w-100 mt-2" style={{ height: '30px' }}>
                        <path
                          d="M2,24 Q35,12 65,18 T115,10 T138,12"
                          fill="none"
                          stroke="#f59e0b"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>

              {/* Left Main Area */}
              <div className="col-xl-8 col-lg-7 d-flex flex-column gap-4">
                {/* Recent Projects List Card (Spark Custom List Style) */}
                <div className="spk-card">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <div>
                      <h5 className="fw-bold mb-0">
                        {searchUpper ? `Matching Projects (${filteredProjectsList.length})` : 'Recent Project Activity'}
                      </h5>
                      <span className="extra-small text-muted">Latest measurement updates &amp; valuations</span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary rounded-pill px-3 extra-small fw-bold"
                      onClick={() => handleSelectSection('projects')}
                    >
                      View All &rarr;
                    </button>
                  </div>

                  <div className="d-flex flex-column gap-1">
                    {filteredProjectsList.slice(0, 6).map((p, i) => (
                      <div key={p._id || p.id || i} className="spk-list-item">
                        <div className="d-flex align-items-center gap-3 min-w-0">
                          <div
                            className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                            style={{ width: '40px', height: '40px', background: 'rgba(7,47,31,0.1)', color: '#10b981' }}
                          >
                            <i className="bi bi-file-earmark-spreadsheet-fill" />
                          </div>
                          <div className="min-w-0">
                            <div className="fw-bold small text-truncate">{p.name || 'UNTITLED'}</div>
                            <div className="extra-small text-muted">
                              Owner: <strong>{p.ownerName}</strong> • {p.lastEditedBy || 'Created'} •{' '}
                              {new Date(p.lastEditedAt || p.createdAt).toLocaleDateString('en-IN')}
                            </div>
                          </div>
                        </div>
                        <div className="text-end flex-shrink-0">
                          <div className="fw-bold small text-success font-monospace">
                            {p.totalAmount > 0 ? `₹${Number(p.totalAmount).toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : 'Measure'}
                          </div>
                          <button
                            type="button"
                            className="btn btn-link p-0 extra-small fw-bold text-decoration-none"
                            onClick={() => navigate(`/sheet/${p._id || p.id}`)}
                          >
                            Open Sheet &rarr;
                          </button>
                        </div>
                      </div>
                    ))}
                    {filteredProjectsList.length === 0 && (
                      <div className="text-center py-4 text-muted small">No projects found matching filter.</div>
                    )}
                  </div>
                </div>

                {/* System Progress Breakdown Card */}
                <div className="spk-card">
                  <h5 className="fw-bold mb-3">System &amp; Operations Overview</h5>
                  <div className="row g-3">
                    <div className="col-12 col-sm-6">
                      <div className="d-flex justify-content-between extra-small fw-bold mb-1">
                        <span>Billed RA Sheets</span>
                        <span className="text-muted">{billedCount} / {projects.length}</span>
                      </div>
                      <div className="spk-progress">
                        <div
                          className="spk-progress-bar"
                          style={{ width: `${projects.length > 0 ? Math.round((billedCount / projects.length) * 100) : 0}%` }}
                        />
                      </div>
                    </div>
                    <div className="col-12 col-sm-6">
                      <div className="d-flex justify-content-between extra-small fw-bold mb-1">
                        <span>Field Users Access</span>
                        <span className="text-muted">{Math.max(0, usersList.length - adminUsersCount)} / {usersList.length}</span>
                      </div>
                      <div className="spk-progress">
                        <div
                          className="spk-progress-bar bg-primary"
                          style={{ width: `${usersList.length > 0 ? Math.round(((usersList.length - adminUsersCount) / usersList.length) * 100) : 0}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Overview Rail */}
              <div className="col-xl-4 col-lg-5 d-flex flex-column gap-4">
                {/* Active Admin Session & Drive Health */}
                <div className="spk-card">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h5 className="fw-bold mb-0">Admin Session &amp; Backups</h5>
                    <span className={`badge ${backupStatus?.configured ? 'bg-success' : 'bg-secondary'}`}>
                      {backupStatus?.configured ? 'Drive Connected' : 'Local Only'}
                    </span>
                  </div>
                  <div className="p-3 rounded-3 mb-3" style={{ background: 'var(--spk-surface-muted)' }}>
                    <div className="extra-small text-muted text-uppercase fw-bold">Signed In As</div>
                    <div className="fw-bold">{session.name} <span className="badge bg-danger ms-1 extra-small">{session.role}</span></div>
                    <div className="extra-small text-muted mt-1">
                      Since: {new Date(session.loginTime).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="d-grid gap-2">
                    <button
                      type="button"
                      className="btn btn-dark btn-sm rounded-pill py-2 fw-bold"
                      disabled={backupRunning}
                      onClick={handleTriggerBackup}
                    >
                      <i className="bi bi-cloud-arrow-up-fill me-1 text-warning" />
                      {backupRunning ? 'Backing Up to Drive...' : 'Backup to Google Drive Now'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm rounded-pill py-2 fw-bold"
                      onClick={() => handleSelectSection('backup')}
                    >
                      Backup &amp; Snapshot Settings
                    </button>
                  </div>
                </div>

                {/* Spark Promo Card */}
                <div className="spk-promo-card">
                  <svg className="spk-star-bg" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <g transform="translate(50,50)">
                      <rect x="-6" y="-45" width="12" height="90" rx="6" fill="#B4F105" />
                      <rect x="-6" y="-45" width="12" height="90" rx="6" fill="#B4F105" transform="rotate(60)" />
                      <rect x="-6" y="-45" width="12" height="90" rx="6" fill="#B4F105" transform="rotate(120)" />
                    </g>
                  </svg>
                  <div style={{ position: 'relative', zIndex: 2, maxWidth: '82%' }}>
                    <h5 className="fw-bolder mb-2">Manage Contractor Sheets &amp; RA Bills</h5>
                    <p className="small opacity-75 mb-3">
                      Jump directly to project folders, Field Keypad mode, or GST invoice exports.
                    </p>
                    <Link to="/projects" className="btn btn-dark btn-sm rounded-pill px-4 py-2 fw-bold w-100">
                      Open Project Workspace &rarr;
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}

        {/* ── MTS DECOR MASTER PROFILE ── */}
        {activeSection === 'company-profile' && (
          <MtsCompanyProfilePanel showToast={showToast} />
        )}

        {/* ── 2. ALL PROJECTS ── */}
        {activeSection === 'projects' && (
          <div className="card border-0 shadow-sm">
            <div className="card-header bg-white border-bottom fw-bolder text-uppercase small d-flex justify-content-between align-items-center">
              <span><i className="bi bi-folder2-open me-2 text-primary"></i> ALL PROJECTS ({projects.length})</span>
              <button className="btn btn-sm btn-outline-secondary extra-small fw-bold" onClick={loadData}>
                <i className="bi bi-arrow-clockwise me-1"></i> REFRESH
              </button>
            </div>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0 small">
                <thead className="table-light">
                  <tr className="text-uppercase extra-small fw-bold">
                    <th>#</th>
                    <th>PROJECT NAME</th>
                    <th>OWNER</th>
                    <th>CREATED</th>
                    <th>LAST EDITED BY</th>
                    <th>LAST EDITED</th>
                    <th className="text-end">ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProjectsList.map((p, i) => (
                    <tr key={p._id || p.id || i}>
                      <td className="text-muted">{i + 1}</td>
                      <td className="fw-bold text-uppercase">{p.name || 'UNTITLED'}</td>
                      <td>
                        <span className={`badge text-uppercase ${p.ownerUsername === 'jagdish' ? 'bg-info text-dark' : 'bg-warning text-dark'}`}>
                          {p.ownerName}
                        </span>
                      </td>
                      <td className="text-muted">{new Date(p.createdAt).toLocaleDateString('en-IN')}</td>
                      <td className="text-uppercase fw-semibold">{p.lastEditedBy || '—'}</td>
                      <td className="text-muted">{p.lastEditedAt ? new Date(p.lastEditedAt).toLocaleDateString('en-IN') : '—'}</td>
                      <td className="text-end">
                        <button
                          className="btn btn-sm btn-outline-danger"
                          title="Delete Project"
                          onClick={async () => {
                            if (!confirm('DELETE THIS PROJECT AND ALL MEASUREMENT DATA?')) return;
                            try {
                              await deleteProject(p._id || p.id);
                              await loadData();
                              showToast('PROJECT DELETED');
                            } catch (err) {
                              alert('FAILED TO DELETE: ' + err.message);
                            }
                          }}
                        >
                          <i className="bi bi-trash3-fill"></i>
                        </button>
                      </td>
                    </tr>
                  ))}
                  {projects.length === 0 && (
                    <tr><td colSpan={7} className="text-center text-muted text-uppercase py-4">NO PROJECTS FOUND</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── 2B. SAVED EXCEL SPREADSHEETS ── */}
        {activeSection === 'excel' && (
          <div className="card border-0 shadow-sm">
            <div className="card-header bg-white border-bottom d-flex align-items-center justify-content-between py-3">
              <span className="fw-bolder text-uppercase small text-success">
                <i className="bi bi-file-earmark-excel-fill me-2"></i>
                ALL SAVED EXCEL WORKBOOKS ({filteredExcelList.length})
              </span>
              <button
                className="btn btn-sm btn-outline-secondary extra-small fw-bold text-uppercase"
                onClick={loadData}
              >
                <i className="bi bi-arrow-clockwise me-1"></i> REFRESH
              </button>
            </div>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0 extra-small">
                <thead className="table-light text-uppercase">
                  <tr>
                    <th style={{ width: '40px' }}>#</th>
                    <th>WORKBOOK FILE</th>
                    <th>PROJECT</th>
                    <th>SAVED BY</th>
                    <th>DATE &amp; TIME</th>
                    <th>SIZE</th>
                    <th className="text-end" style={{ width: '220px' }}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredExcelList.map((file, i) => (
                    <tr key={file._id}>
                      <td className="text-muted fw-bold">{i + 1}</td>
                      <td>
                        <div className="fw-bolder text-uppercase text-dark d-flex align-items-center gap-2">
                          <i className="bi bi-file-earmark-excel-fill text-success fs-6"></i>
                          <span>{file.fileName}</span>
                        </div>
                      </td>
                      <td>
                        <span className="badge bg-light text-dark border text-uppercase">
                          {file.projectName || 'MEASUREMENT SHEET'}
                        </span>
                      </td>
                      <td>
                        <span className="badge bg-dark text-white text-uppercase">
                          {file.ownerName || file.ownerUsername}
                        </span>
                      </td>
                      <td className="text-muted">
                        {new Date(file.createdAt).toLocaleString('en-IN', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </td>
                      <td className="fw-semibold text-muted">
                        {file.fileSize ? `${(file.fileSize / 1024).toFixed(1)} KB` : '-'}
                      </td>
                      <td className="text-end">
                        <div className="d-flex align-items-center justify-content-end gap-1">
                          <button
                            className="btn btn-success btn-sm extra-small fw-bold text-uppercase d-flex align-items-center gap-1"
                            onClick={() => setSelectedExcelId(file._id)}
                            title="Open in-browser Excel Spreadsheet Viewer"
                          >
                            <i className="bi bi-eye-fill"></i>
                            <span>VIEW</span>
                          </button>
                          <button
                            className="btn btn-outline-success btn-sm extra-small fw-bold"
                            onClick={() => {
                              if (file.fileBase64) {
                                downloadExcelFromBase64(file.fileName, file.fileBase64);
                              } else {
                                window.open(`${BASE_URL}/excel-files/${file._id}/download`, '_blank');
                              }
                            }}
                            title="Download .xlsx file"
                          >
                            <i className="bi bi-download"></i>
                          </button>
                          <button
                            className="btn btn-outline-danger btn-sm extra-small"
                            onClick={async () => {
                              if (!confirm(`DELETE "${file.fileName}"?`)) return;
                              try {
                                await deleteExcelFile(file._id);
                                setExcelFiles(prev => prev.filter(f => f._id !== file._id));
                                showToast('EXCEL FILE DELETED');
                              } catch (err) {
                                alert('DELETE FAILED: ' + err.message);
                              }
                            }}
                            title="Delete File"
                          >
                            <i className="bi bi-trash3-fill"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {excelFiles.length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center text-muted text-uppercase py-5">
                        <i className="bi bi-file-earmark-excel fs-2 d-block mb-2 text-muted"></i>
                        NO EXCEL FILES SAVED IN CLOUD YET
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── 3. USER MANAGEMENT (CREATE USERS & PASSWORDS) ── */}
        {activeSection === 'users' && (
          <div>
            {/* Create New User Card */}
            <div className="card border-0 shadow-sm mb-4">
              <div className="card-header bg-white border-bottom fw-bolder text-uppercase small d-flex align-items-center gap-2">
                <i className="bi bi-person-plus-fill text-primary"></i>
                CREATE NEW USER &amp; SET PASSWORD
              </div>
              <div className="card-body">
                <form onSubmit={handleCreateUser}>
                  <div className="row g-3">
                    <div className="col-12 col-md-4">
                      <label className="form-label extra-small fw-bold text-uppercase text-secondary mb-1">
                        FULL NAME *
                      </label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="e.g. Ramesh Patel"
                        value={newUserForm.name}
                        onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-12 col-md-3">
                      <label className="form-label extra-small fw-bold text-uppercase text-secondary mb-1">
                        USERNAME (LOGIN ID) *
                      </label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="e.g. ramesh"
                        value={newUserForm.username}
                        onChange={(e) => setNewUserForm({ ...newUserForm, username: e.target.value.toLowerCase().replace(/\s+/g, '') })}
                        required
                      />
                    </div>
                    <div className="col-12 col-md-3">
                      <label className="form-label extra-small fw-bold text-uppercase text-secondary mb-1">
                        PASSWORD *
                      </label>
                      <input
                        type="password"
                        className="form-control form-control-sm"
                        placeholder="SET PASSWORD"
                        value={newUserForm.password}
                        onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-12 col-md-2">
                      <label className="form-label extra-small fw-bold text-uppercase text-secondary mb-1">
                        ROLE
                      </label>
                      <select
                        className="form-select form-select-sm"
                        value={newUserForm.role}
                        onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value })}
                      >
                        <option value="USER">USER (FIELD)</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </div>
                  </div>
                  <div className="mt-3 text-end">
                    <button
                      type="submit"
                      className="btn btn-sm btn-primary fw-bold text-uppercase px-4"
                      disabled={creatingUser}
                    >
                      {creatingUser ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                          CREATING...
                        </>
                      ) : (
                        <>
                          <i className="bi bi-person-check-fill me-1"></i> CREATE USER
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>

            {/* Users List Table */}
            <div className="card border-0 shadow-sm">
              <div className="card-header bg-white border-bottom fw-bolder text-uppercase small d-flex justify-content-between align-items-center">
                <span>
                  <i className="bi bi-people-fill text-primary me-2"></i>
                  ACTIVE SYSTEM USERS ({usersList.length})
                </span>
                <button className="btn btn-sm btn-outline-secondary extra-small fw-bold" onClick={loadUsers}>
                  <i className="bi bi-arrow-clockwise me-1"></i> REFRESH
                </button>
              </div>
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0 small">
                  <thead className="table-light">
                    <tr className="text-uppercase extra-small fw-bold">
                      <th>#</th>
                      <th>NAME</th>
                      <th>USERNAME</th>
                      <th>ROLE</th>
                      <th>CREATED</th>
                      <th className="text-end">MANAGE PASSWORD &amp; ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsersList.map((u, i) => (
                      <tr key={u._id || i}>
                        <td className="text-muted">{i + 1}</td>
                        <td className="fw-bold text-uppercase">{u.name}</td>
                        <td className="fw-bold font-monospace text-primary">{u.username}</td>
                        <td>
                          <span className={`badge text-uppercase ${u.role === 'ADMIN' ? 'bg-danger' : 'bg-primary'}`}>
                            {u.role}
                          </span>
                        </td>
                        <td className="text-muted">{u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN') : 'DEFAULT'}</td>
                        <td className="text-end">
                          <div className="btn-group btn-group-sm">
                            <button
                              type="button"
                              className="btn btn-outline-warning text-dark fw-bold extra-small text-uppercase"
                              onClick={() => handleOpenResetModal(u)}
                              title="Reset Password"
                            >
                              <i className="bi bi-key-fill me-1"></i> RESET PASSWORD
                            </button>
                            {u.username !== session.username && (
                              <button
                                type="button"
                                className="btn btn-outline-danger extra-small"
                                onClick={() => handleDeleteUser(u)}
                                title="Delete User"
                              >
                                <i className="bi bi-trash3-fill"></i>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {usersList.length === 0 && (
                      <tr><td colSpan={6} className="text-center text-muted text-uppercase py-4">LOADING USERS...</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ── 4. FOUNDER SLIDES & THOUGHTS ── */}
        {activeSection === 'slides' && (
          <div>
            {/* Top Info Banner */}
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4 bg-white p-3 rounded shadow-sm border">
              <div>
                <h6 className="fw-bolder text-uppercase mb-1">
                  <i className="bi bi-images text-primary me-2"></i>FOUNDER SLIDESHOW &amp; THOUGHTS
                </h6>
                <div className="text-muted extra-small text-uppercase">
                  PHOTOS AND THOUGHTS CONFIGURED HERE WILL ROTATE SMOOTHLY ON THE LOGIN PAGE ACROSS ALL DEVICES
                </div>
              </div>
              <div className="d-flex align-items-center gap-2">
                <Link
                  to="/login"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm btn-outline-primary fw-bold text-uppercase extra-small d-flex align-items-center gap-1"
                >
                  <i className="bi bi-box-arrow-up-right"></i> PREVIEW LOGIN PAGE
                </Link>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary fw-bold text-uppercase extra-small"
                  onClick={loadFounderSlides}
                  disabled={loadingSlides}
                >
                  <i className={`bi bi-arrow-clockwise me-1 ${loadingSlides ? 'spin' : ''}`}></i> REFRESH
                </button>
              </div>
            </div>

            {/* Slide Creation / Edit Form */}
            <div className="card border-0 shadow-sm mb-4">
              <div className="card-header bg-white border-bottom fw-bolder text-uppercase small d-flex justify-content-between align-items-center">
                <span>
                  <i className={`bi ${editingSlideId ? 'bi-pencil-square text-warning' : 'bi-plus-circle-fill text-primary'} me-2`}></i>
                  {editingSlideId ? 'EDIT FOUNDER SLIDE' : 'ADD NEW FOUNDER SLIDE'}
                </span>
                {editingSlideId && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary extra-small fw-bold text-uppercase"
                    onClick={handleCancelEdit}
                  >
                    CANCEL EDIT
                  </button>
                )}
              </div>
              <div className="card-body">
                <form onSubmit={handleSaveSlide}>
                  <div className="row g-3">
                    {/* Founder Name */}
                    <div className="col-12 col-md-6">
                      <label className="form-label extra-small fw-bold text-uppercase text-secondary mb-1">
                        FOUNDER NAME *
                      </label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="e.g. Jagdish Suthar"
                        value={slideForm.name}
                        onChange={(e) => setSlideForm({ ...slideForm, name: e.target.value })}
                        required
                      />
                    </div>

                    {/* Role / Designation */}
                    <div className="col-12 col-md-6">
                      <label className="form-label extra-small fw-bold text-uppercase text-secondary mb-1">
                        ROLE / DESIGNATION *
                      </label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="e.g. Founder & Managing Director"
                        value={slideForm.role}
                        onChange={(e) => setSlideForm({ ...slideForm, role: e.target.value })}
                        required
                      />
                    </div>

                    {/* Company */}
                    <div className="col-12 col-md-6">
                      <label className="form-label extra-small fw-bold text-uppercase text-secondary mb-1">
                        COMPANY NAME
                      </label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="e.g. MTS Decor & Interiors"
                        value={slideForm.company}
                        onChange={(e) => setSlideForm({ ...slideForm, company: e.target.value })}
                      />
                    </div>

                    {/* Order / Priority */}
                    <div className="col-12 col-md-6">
                      <label className="form-label extra-small fw-bold text-uppercase text-secondary mb-1">
                        DISPLAY ORDER (LOWER APPEARS FIRST)
                      </label>
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        placeholder="0"
                        value={slideForm.order}
                        onChange={(e) => setSlideForm({ ...slideForm, order: parseInt(e.target.value, 10) || 0 })}
                      />
                    </div>

                    {/* Founder Quote / Thought */}
                    <div className="col-12">
                      <label className="form-label extra-small fw-bold text-uppercase text-secondary mb-1">
                        FOUNDER THOUGHT / QUOTE *
                      </label>
                      <textarea
                        className="form-control form-control-sm"
                        rows="3"
                        placeholder="e.g. “Precision in civil and interior measurements is the foundation of flawless execution...”"
                        value={slideForm.quote}
                        onChange={(e) => setSlideForm({ ...slideForm, quote: e.target.value })}
                        required
                      ></textarea>
                    </div>

                    {/* Founder Photo Upload or URL */}
                    <div className="col-12 col-md-8">
                      <label className="form-label extra-small fw-bold text-uppercase text-secondary mb-1">
                        FOUNDER PHOTO (UPLOAD IMAGE OR ENTER IMAGE URL) *
                      </label>
                      <div className="input-group input-group-sm mb-2">
                        <input
                          type="file"
                          className="form-control"
                          accept="image/*"
                          onChange={handleImageFileChange}
                        />
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        <span className="text-muted extra-small text-uppercase">OR URL:</span>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="https://... or /photo.jpg"
                          value={slideForm.imageUrl}
                          onChange={(e) => setSlideForm({ ...slideForm, imageUrl: e.target.value })}
                        />
                      </div>
                    </div>

                    {/* Image Preview */}
                    <div className="col-12 col-md-4">
                      <label className="form-label extra-small fw-bold text-uppercase text-secondary mb-1">
                        PHOTO PREVIEW
                      </label>
                      <div
                        className="rounded-3 border overflow-hidden position-relative d-flex align-items-center justify-content-center bg-dark"
                        style={{ height: '110px', background: '#18181b' }}
                      >
                        {slideForm.imageUrl ? (
                          <img
                            src={slideForm.imageUrl}
                            alt="Preview"
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : (
                          <div className="text-center text-muted extra-small text-uppercase p-2">
                            <i className="bi bi-image fs-3 d-block mb-1"></i>
                            NO PHOTO SELECTED
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="d-flex justify-content-end gap-2 mt-4 pt-3 border-top">
                    {editingSlideId && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary fw-bold text-uppercase extra-small px-3"
                        onClick={handleCancelEdit}
                      >
                        CANCEL
                      </button>
                    )}
                    <button
                      type="submit"
                      className="btn btn-sm btn-primary fw-bold text-uppercase extra-small px-4"
                      disabled={savingSlide}
                    >
                      {savingSlide ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                          SAVING...
                        </>
                      ) : (
                        <>
                          <i className="bi bi-cloud-arrow-up-fill me-1"></i>
                          {editingSlideId ? 'UPDATE SLIDE' : 'SAVE FOUNDER SLIDE'}
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>

            {/* Active Slides List */}
            <div className="card border-0 shadow-sm">
              <div className="card-header bg-white border-bottom fw-bolder text-uppercase small d-flex justify-content-between align-items-center">
                <span>
                  <i className="bi bi-collection-play-fill text-primary me-2"></i>
                  ACTIVE FOUNDER SLIDES ({founderSlides.length})
                </span>
                <span className="badge bg-light text-secondary border extra-small">
                  ROTATES EVERY 6 SECONDS ON LOGIN
                </span>
              </div>
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0 small">
                  <thead className="table-light">
                    <tr className="text-uppercase extra-small fw-bold">
                      <th style={{ width: '60px' }}>ORDER</th>
                      <th style={{ width: '80px' }}>PHOTO</th>
                      <th>FOUNDER INFO</th>
                      <th>THOUGHT / QUOTE</th>
                      <th style={{ width: '110px' }} className="text-end">ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {founderSlides.map((slide, idx) => (
                      <tr key={slide._id || idx}>
                        <td>
                          <span className="badge bg-secondary text-uppercase">{slide.order ?? idx}</span>
                        </td>
                        <td>
                          <img
                            src={slide.imageUrl || '/login_hero.jpg'}
                            alt={slide.name}
                            className="rounded-3 shadow-sm"
                            style={{ width: '56px', height: '56px', objectFit: 'cover' }}
                            onError={(e) => { e.target.onerror = null; e.target.src = '/login_hero.jpg'; }}
                          />
                        </td>
                        <td>
                          <div className="fw-bold text-uppercase text-dark">{slide.name}</div>
                          <div className="extra-small text-primary fw-semibold">{slide.role}</div>
                          <div className="extra-small text-muted">{slide.company || 'MTS DECOR'}</div>
                        </td>
                        <td>
                          <div className="text-secondary small fst-italic" style={{ maxWidth: '480px' }}>
                            "{slide.quote}"
                          </div>
                        </td>
                        <td className="text-end">
                          <div className="btn-group btn-group-sm">
                            <button
                              type="button"
                              className="btn btn-outline-secondary"
                              onClick={() => handleEditSlide(slide)}
                              title="Edit slide"
                            >
                              <i className="bi bi-pencil-fill"></i>
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-danger"
                              onClick={() => handleDeleteSlide(slide._id, slide.name)}
                              title="Delete slide"
                            >
                              <i className="bi bi-trash3-fill"></i>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {founderSlides.length === 0 && (
                      <tr>
                        <td colSpan={5} className="text-center text-muted text-uppercase py-5">
                          <i className="bi bi-images fs-2 d-block mb-2 text-secondary opacity-50"></i>
                          NO FOUNDER SLIDES ADDED YET. ADD ONE ABOVE TO SHOW ON THE LOGIN PAGE!
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ── 5. GOOGLE DRIVE BACKUP ── */}
        {activeSection === 'backup' && (
          <div className="d-flex flex-column gap-4">
            {/* Status overview cards */}
            <div className="row g-3">
              <div className="col-12 col-md-4">
                <div className="card border-0 shadow-sm h-100 p-3">
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <span className="text-secondary extra-small fw-bold text-uppercase">Google Drive Status</span>
                    <span className={`badge ${backupStatus?.driveConfigured ? 'bg-success' : 'bg-warning text-dark'} text-uppercase`}>
                      {backupStatus?.driveConfigured ? 'CONNECTED' : 'SETUP REQUIRED'}
                    </span>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <i className={`bi ${backupStatus?.driveConfigured ? 'bi-check-circle-fill text-success' : 'bi-exclamation-triangle-fill text-warning'} fs-4`}></i>
                    <div>
                      <div className="fw-bold text-dark small text-uppercase">
                        {backupStatus?.driveConfigured ? 'Cloud Sync Active' : 'Credentials Missing'}
                      </div>
                      <div className="extra-small text-muted">
                        {backupStatus?.driveConfigured 
                          ? 'Automatic upload to your Google Drive folder' 
                          : 'Set service account key & folder ID in Render'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-12 col-md-4">
                <div className="card border-0 shadow-sm h-100 p-3">
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <span className="text-secondary extra-small fw-bold text-uppercase">Auto-Backup Trigger</span>
                    <span className="badge bg-primary text-uppercase">REAL-TIME + 12H</span>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <i className="bi bi-arrow-repeat text-primary fs-4"></i>
                    <div>
                      <div className="fw-bold text-dark small text-uppercase">Every Project Save</div>
                      <div className="extra-small text-muted">
                        Automatically snapshots database on every edit / save (debounced 25s)
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-12 col-md-4">
                <div className="card border-0 shadow-sm h-100 p-3">
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <span className="text-secondary extra-small fw-bold text-uppercase">Last Backup Record</span>
                    <span className={`badge ${backupStatus?.lastBackupStatus === 'SUCCESS' ? 'bg-success' : backupStatus?.lastBackupStatus === 'ERROR' ? 'bg-danger' : 'bg-secondary'} text-uppercase`}>
                      {backupStatus?.lastBackupStatus || 'PENDING'}
                    </span>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <i className="bi bi-clock-history text-secondary fs-4"></i>
                    <div>
                      <div className="fw-bold text-dark small">
                        {backupStatus?.lastBackupTime 
                          ? new Date(backupStatus.lastBackupTime).toLocaleString() 
                          : 'No upload recorded yet'}
                      </div>
                      <div className="extra-small text-muted font-monospace text-truncate" style={{ maxWidth: '220px' }}>
                        {backupStatus?.lastBackupFile || 'MTS_Decor_Backup_*.json'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Error banner if any */}
            {backupStatus?.lastError && (
              <div className="alert alert-danger border-0 d-flex align-items-center gap-2 small mb-0 py-2">
                <i className="bi bi-exclamation-octagon-fill fs-5"></i>
                <div>
                  <strong>Last Sync Warning:</strong> {backupStatus.lastError}
                </div>
              </div>
            )}

            {/* Action buttons panel */}
            <div className="card border-0 shadow-sm">
              <div className="card-header bg-white border-bottom fw-bolder text-uppercase small d-flex justify-content-between align-items-center">
                <span>
                  <i className="bi bi-cloud-arrow-up-fill text-primary me-2"></i>
                  BACKUP &amp; EXPORT CONTROLS
                </span>
                {loadingBackup && (
                  <span className="spinner-border spinner-border-sm text-primary" role="status"></span>
                )}
              </div>
              <div className="card-body p-4">
                <p className="text-muted small mb-4">
                  All your client measurement sheets, projects, items, line calculations, users, and founder slides are serialized into standard JSON format with millisecond timestamps.
                </p>

                <div className="d-flex flex-wrap gap-3">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm fw-bold text-uppercase px-4 py-2 d-flex align-items-center gap-2"
                    onClick={handleTriggerBackup}
                    disabled={backupRunning || !backupStatus?.driveConfigured}
                  >
                    {backupRunning ? (
                      <>
                        <span className="spinner-border spinner-border-sm" role="status"></span>
                        UPLOADING TO DRIVE...
                      </>
                    ) : (
                      <>
                        <i className="bi bi-google"></i>
                        BACKUP TO GOOGLE DRIVE NOW
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    className="btn btn-outline-dark btn-sm fw-bold text-uppercase px-4 py-2 d-flex align-items-center gap-2"
                    onClick={handleDownloadBackup}
                    disabled={downloadingBackup}
                  >
                    {downloadingBackup ? (
                      <>
                        <span className="spinner-border spinner-border-sm" role="status"></span>
                        GENERATING SNAPSHOT...
                      </>
                    ) : (
                      <>
                        <i className="bi bi-download"></i>
                        DOWNLOAD DATABASE SNAPSHOT (.JSON)
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm fw-bold text-uppercase px-3 py-2 ms-auto"
                    onClick={loadBackupStatus}
                    disabled={loadingBackup}
                  >
                    <i className="bi bi-arrow-clockwise me-1"></i> REFRESH STATUS
                  </button>
                </div>
              </div>
            </div>

            {/* Google Drive Setup Guide */}
            <div className="card border-0 shadow-sm">
              <div className="card-header bg-white border-bottom fw-bolder text-uppercase small">
                <i className="bi bi-question-circle-fill text-info me-2"></i>
                HOW TO CONNECT YOUR GOOGLE DRIVE (STEP-BY-STEP)
              </div>
              <div className="card-body p-4">
                <div className="row g-4">
                  <div className="col-12 col-md-6">
                    <div className="d-flex gap-3">
                      <div className="badge bg-primary rounded-circle p-2 d-flex align-items-center justify-content-center" style={{ width: '32px', height: '32px', minWidth: '32px' }}>
                        1
                      </div>
                      <div>
                        <h6 className="fw-bold mb-1 text-uppercase small">Create a Backup Folder on Google Drive</h6>
                        <p className="text-muted extra-small mb-1">
                          Open Google Drive, create a folder named <code>MTS Decor Backups</code>. Open the folder and copy the ID from the address bar (e.g. <code>drive.google.com/drive/folders/<strong>1ABCxyz...</strong></code>).
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="col-12 col-md-6">
                    <div className="d-flex gap-3">
                      <div className="badge bg-primary rounded-circle p-2 d-flex align-items-center justify-content-center" style={{ width: '32px', height: '32px', minWidth: '32px' }}>
                        2
                      </div>
                      <div>
                        <h6 className="fw-bold mb-1 text-uppercase small">Create Free Google Cloud Service Account</h6>
                        <p className="text-muted extra-small mb-1">
                          Go to <strong>Google Cloud Console</strong> &rarr; <strong>APIs &amp; Services</strong> &rarr; Enable <strong>Google Drive API</strong>. In <strong>Credentials</strong>, click <em>Create Credentials</em> &rarr; <em>Service Account</em>.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="col-12 col-md-6">
                    <div className="d-flex gap-3">
                      <div className="badge bg-primary rounded-circle p-2 d-flex align-items-center justify-content-center" style={{ width: '32px', height: '32px', minWidth: '32px' }}>
                        3
                      </div>
                      <div>
                        <h6 className="fw-bold mb-1 text-uppercase small">Download Key &amp; Share Folder</h6>
                        <p className="text-muted extra-small mb-1">
                          Under your Service Account, go to <strong>Keys</strong> &rarr; <em>Add Key</em> &rarr; <em>Create new JSON key</em>. Then in Google Drive, click <strong>Share</strong> on your backup folder and paste the service account email (with <strong>Editor</strong> permission).
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="col-12 col-md-6">
                    <div className="d-flex gap-3">
                      <div className="badge bg-primary rounded-circle p-2 d-flex align-items-center justify-content-center" style={{ width: '32px', height: '32px', minWidth: '32px' }}>
                        4
                      </div>
                      <div>
                        <h6 className="fw-bold mb-1 text-uppercase small">Add Environment Variables on Render</h6>
                        <p className="text-muted extra-small mb-1">
                          In your Render dashboard for the web service, add two Environment Variables:
                        </p>
                        <div className="bg-light p-2 rounded extra-small font-monospace text-dark">
                          <strong>GOOGLE_DRIVE_FOLDER_ID</strong> = your folder ID<br />
                          <strong>GOOGLE_SERVICE_ACCOUNT_KEY</strong> = paste the full JSON contents of the key file
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── 6. LOGIN CREDENTIALS ── */}
        {activeSection === 'credentials' && (
          <div className="card border-0 shadow-sm">
            <div className="card-header bg-white border-bottom fw-bolder text-uppercase small">
              <i className="bi bi-key-fill me-2 text-primary"></i> SYSTEM CREDENTIALS OVERVIEW
            </div>
            <div className="card-body">
              <div className="alert alert-warning border-0 text-uppercase fw-semibold small">
                <i className="bi bi-exclamation-triangle-fill me-2"></i>
                PASSWORDS CAN BE CREATED OR RESET DIRECTLY IN THE "USER MANAGEMENT" TAB.
              </div>
              <div className="table-responsive">
                <table className="table table-bordered align-middle small">
                  <thead className="table-dark text-uppercase">
                    <tr><th>#</th><th>NAME</th><th>USERNAME</th><th>ROLE</th><th>STATUS</th></tr>
                  </thead>
                  <tbody>
                    {filteredUsersList.map((u, i) => (
                      <tr key={u._id || i}>
                        <td className="text-muted">{i + 1}</td>
                        <td className="fw-bold text-uppercase">{u.name}</td>
                        <td className="fw-bold font-monospace text-primary">{u.username}</td>
                        <td>
                          <span className={`badge text-uppercase ${u.role === 'ADMIN' ? 'bg-danger' : 'bg-primary'}`}>
                            {u.role}
                          </span>
                        </td>
                        <td><span className="badge bg-success text-uppercase">ACTIVE &amp; ENCRYPTED</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="text-muted extra-small text-uppercase mt-2">
                <i className="bi bi-info-circle me-1"></i> PASSWORDS ARE SECURELY BCRYPT HASHED IN MONGODB CLOUD ATLAS
              </div>
            </div>
          </div>
        )}

        {/* ── 6. SYSTEM INFO ── */}
        {activeSection === 'about' && (
          <div className="card border-0 shadow-sm">
            <div className="card-header bg-white border-bottom fw-bolder text-uppercase small">
              <i className="bi bi-info-circle-fill me-2 text-primary"></i> SYSTEM INFORMATION
            </div>
            <div className="card-body">
              <div className="table-responsive">
                <table className="table table-sm table-borderless small">
                  <tbody>
                    {[
                      ['APPLICATION',   'MTS DECOR — MS PRO CONTRACTOR MEASUREMENT SYSTEM'],
                      ['VERSION',       'v2.2.0 — MULTI-USER + 2FA SECURITY RELEASE'],
                      ['DATABASE',      'MONGODB ATLAS CLOUD (CLUSTER0.7HZQMCN.MONGODB.NET)'],
                      ['AUTO-SAVE',     'ENABLED (SAVES EVERY 1 SECOND AUTOMATICALLY TO CLOUD)'],
                      ['AUTHENTICATION','TWO-STEP 6-DIGIT SECURITY VERIFICATION'],
                      ['EXPORT',        'EXCEL (.XLSX) MULTI-SHEET + BROWSER PDF PRINT'],
                    ].map(([k, v], i) => (
                      <tr key={i}>
                        <td className="fw-bold text-uppercase text-secondary extra-small" style={{ width: '220px' }}>{k}</td>
                        <td className="fw-semibold small text-uppercase">{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ── 7. CIVIL LABOUR RATES ── */}
        {activeSection === 'labour-rates' && (
          <CivilLabourRatesManager companySlug={session?.companySlug || 'mts-decor'} />
        )}

      </main>
      </div>

      {/* In-Browser Excel Viewer Modal */}
      {selectedExcelId && (
        <ExcelViewerModal
          fileId={selectedExcelId}
          onClose={() => setSelectedExcelId(null)}
        />
      )}
    </div>
  );
}
