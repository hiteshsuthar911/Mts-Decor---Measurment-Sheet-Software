import { BASE_URL } from '../utils/api';
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Folder,
  FolderPlus,
  FolderOpen,
  FileSpreadsheet,
  FileText,
  Plus,
  Search,
  ArrowRight,
  Clock,
  Building2,
  MapPin,
  IndianRupee,
  Share2,
  Copy,
  Trash2,
  Eye,
  Download,
  UploadCloud,
  CheckCircle2,
  SlidersHorizontal,
  Grid,
  List,
  Smartphone,
  ShieldCheck,
  X,
  Mail,
  User,
  LogOut,
  Layers,
  ArrowLeft,
  FolderMinus,
  CheckSquare
} from 'lucide-react';
import { getSession, logout } from '../utils/auth';
import {
  getAllProjects,
  createProject,
  duplicateProject,
  deleteProject,
  getDeletedProjects,
  restoreProject,
  deleteProjectPermanently,
  emptyTrash,
  getAllExcelFiles,
  deleteExcelFile,
  saveExcelFile,
  downloadExcelFromBase64,
  getAllPdfFiles,
  deletePdfFile,
  downloadPdfFromBase64,
  getAllFolders,
  createFolder,
  updateFolder,
  deleteFolder,
  moveProjectFolder,
  batchMoveProjectsFolder,
  moveExcelFolder,
  movePdfFolder,
} from '../utils/storage';
import { BLANK_PROJECT } from '../data/sampleData';
import AppStoreBadges from '../components/AppStoreBadges';
import ExcelViewerModal from '../components/ExcelViewerModal';
import PdfViewerModal from '../components/PdfViewerModal';
import FolderModal from '../components/FolderModal';
import MoveToFolderModal from '../components/MoveToFolderModal';
import WhatsAppShareModal from '../components/WhatsAppShareModal';
import { shareViaWhatsApp } from '../utils/whatsappShare';
import ThemeToggle from '../components/ThemeToggle';
import AppLoader from '../components/AppLoader';
import { getPublicAssetUrl } from '../utils/assetPath';

export default function ProjectsPage() {
  const navigate = useNavigate();
  const session = getSession();
  const fileInputRef = useRef(null);

  // Active Tab: 'all', 'my', 'team', 'excel', or 'pdf'
  const [activeTab, setActiveTab] = useState('all');

  // Projects State
  const [projects, setProjects] = useState([]);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Recently Deleted State
  const [deletedProjects, setDeletedProjects] = useState([]);
  const [showDeletedModal, setShowDeletedModal] = useState(false);
  const [loadingDeleted, setLoadingDeleted] = useState(false);

  // Excel Files State
  const [excelFiles, setExcelFiles] = useState([]);
  const [loadingExcel, setLoadingExcel] = useState(false);
  const [selectedExcelId, setSelectedExcelId] = useState(null);
  const [viewerInitialFile, setViewerInitialFile] = useState(null);
  const [uploadingExcel, setUploadingExcel] = useState(false);

  // PDF Files State
  const [pdfFiles, setPdfFiles] = useState([]);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [selectedPdfId, setSelectedPdfId] = useState(null);
  const [pdfViewerInitialFile, setPdfViewerInitialFile] = useState(null);

  // Folder & Hierarchy State
  const [folders, setFolders] = useState([]);
  const [loadingFolders, setLoadingFolders] = useState(false);
  const [currentFolder, setCurrentFolder] = useState(null);
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [editingFolder, setEditingFolder] = useState(null);
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [moveTargetItem, setMoveTargetItem] = useState(null);

  // WhatsApp Share Modal State
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [whatsAppTarget, setWhatsAppTarget] = useState(null);

  // Multi-Select & Batch Action States
  const [selectedProjectIds, setSelectedProjectIds] = useState([]);
  const [showBatchMoveModal, setShowBatchMoveModal] = useState(false);
  const [showAllInRoot, setShowAllInRoot] = useState(false);

  // Clear selections when folder or active tab changes
  useEffect(() => {
    setSelectedProjectIds([]);
  }, [currentFolder, activeTab]);

  // Modern View & Sort Controls
  const [viewMode, setViewMode] = useState(() => {
    return localStorage.getItem('ms_dashboard_view_mode') || 'grid';
  });
  const [sortBy, setSortBy] = useState('updated'); // 'updated' | 'name' | 'amount' | 'areas'

  const handleToggleViewMode = (mode) => {
    setViewMode(mode);
    localStorage.setItem('ms_dashboard_view_mode', mode);
  };

  useEffect(() => {
    if (!session) { navigate('/login'); return; }
    fetchProjects();
    fetchFolders();
    fetchExcelFiles();
    fetchPdfFiles();
    fetchDeletedProjects();
  }, []);

  const fetchFolders = async () => {
    try {
      setLoadingFolders(true);
      const data = await getAllFolders();
      setFolders(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn('Failed to load folders:', err);
    } finally {
      setLoadingFolders(false);
    }
  };

  const fetchProjects = async () => {
    try {
      setLoading(true);
      const data = await getAllProjects();
      setProjects(Array.isArray(data) ? data : []);
    } catch (err) {
      setError('FAILED TO LOAD PROJECTS. PLEASE CHECK NETWORK CONNECTION.');
    } finally {
      setLoading(false);
    }
  };

  const fetchExcelFiles = async () => {
    try {
      setLoadingExcel(true);
      const data = await getAllExcelFiles();
      setExcelFiles(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn('Failed to load excel files:', err);
    } finally {
      setLoadingExcel(false);
    }
  };

  const fetchPdfFiles = async () => {
    try {
      setLoadingPdf(true);
      const data = await getAllPdfFiles();
      setPdfFiles(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn('Failed to load pdf files:', err);
    } finally {
      setLoadingPdf(false);
    }
  };

  const fetchDeletedProjects = async () => {
    try {
      setLoadingDeleted(true);
      const data = await getDeletedProjects();
      setDeletedProjects(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn('Failed to load deleted projects:', err);
    } finally {
      setLoadingDeleted(false);
    }
  };

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3500); };

  const handleNewProject = async () => {
    try {
      const proj = await createProject(JSON.parse(JSON.stringify(BLANK_PROJECT)));
      showToast('NEW PROJECT CREATED');
      navigate(`/sheet/${proj._id}`);
    } catch (err) {
      alert('FAILED TO CREATE PROJECT: ' + err.message);
    }
  };

  const handleNewProjectInFolder = async () => {
    if (!currentFolder) return handleNewProject();
    try {
      const blank = JSON.parse(JSON.stringify(BLANK_PROJECT));
      blank.header = blank.header || {};
      const fName = currentFolder.name || 'Site';
      const existingInFolder = projects.filter(p => 
        (p.folderId && String(p.folderId) === String(currentFolder._id || currentFolder.id)) ||
        (p.folderName && p.folderName === currentFolder.name)
      );
      const nextIndex = existingInFolder.length + 1;
      blank.header.projectName = `${fName} A${nextIndex}`;
      if (currentFolder.clientName) blank.header.clientName = currentFolder.clientName;
      if (currentFolder.location) blank.header.location = currentFolder.location;

      const fId = currentFolder._id || currentFolder.id;
      const proj = await createProject(blank);
      if (proj && proj._id) {
        await moveProjectFolder(proj._id, fId, currentFolder.name);
      }
      showToast(`NEW SHEET CREATED IN ${fName.toUpperCase()}`);
      navigate(`/sheet/${proj._id}`);
    } catch (err) {
      alert('FAILED TO CREATE PROJECT: ' + err.message);
    }
  };

  const handleSaveFolder = async (folderData) => {
    if (editingFolder) {
      const fId = editingFolder._id || editingFolder.id;
      const updated = await updateFolder(fId, folderData);
      setFolders(prev => prev.map(f => (f._id || f.id) === fId ? { ...f, ...updated } : f));
      if (currentFolder && (currentFolder._id || currentFolder.id) === fId) {
        setCurrentFolder(prev => ({ ...prev, ...updated }));
      }
      // Also update projects in local state if name changed
      if (folderData.name && folderData.name !== editingFolder.name) {
        setProjects(prev => prev.map(p => (p.folderId && String(p.folderId) === String(fId)) ? { ...p, folderName: folderData.name } : p));
      }
      showToast('FOLDER UPDATED');
    } else {
      const created = await createFolder(folderData);
      setFolders(prev => [created, ...prev]);
      showToast('NEW FOLDER CREATED');
    }
  };

  const handleDeleteFolder = async (folderId, folderName) => {
    if (!confirm(`DELETE FOLDER "${folderName}"? All measurement sheets inside will safely be moved to root/unassigned.`)) return;
    try {
      await deleteFolder(folderId);
      setFolders(prev => prev.filter(f => (f._id || f.id) !== folderId));
      if (currentFolder && (currentFolder._id || currentFolder.id) === folderId) {
        setCurrentFolder(null);
      }
      // Refresh projects to reflect unassigned status
      setProjects(prev => prev.map(p => (p.folderId && String(p.folderId) === String(folderId)) ? { ...p, folderId: null, folderName: '' } : p));
      showToast('FOLDER DELETED & ITEMS SAFELY UNASSIGNED');
    } catch (err) {
      alert('DELETE FAILED: ' + err.message);
    }
  };

  const handleMoveItem = async (targetFolderId, targetFolderName) => {
    if (!moveTargetItem) return;
    const { type, id } = moveTargetItem;
    try {
      if (type === 'project') {
        await moveProjectFolder(id, targetFolderId, targetFolderName);
        setProjects(prev => prev.map(p => (p._id || p.id) === id ? { ...p, folderId: targetFolderId, folderName: targetFolderName } : p));
        fetchFolders();
        showToast(targetFolderId ? `MOVED TO ${targetFolderName}` : 'MOVED TO ROOT');
      } else if (type === 'excel') {
        await moveExcelFolder(id, targetFolderId, targetFolderName);
        setExcelFiles(prev => prev.map(f => (f._id || f.id) === id ? { ...f, folderId: targetFolderId, folderName: targetFolderName } : f));
        fetchFolders();
        showToast(targetFolderId ? `MOVED TO ${targetFolderName}` : 'MOVED TO ROOT');
      } else if (type === 'pdf') {
        await movePdfFolder(id, targetFolderId, targetFolderName);
        setPdfFiles(prev => prev.map(f => (f._id || f.id) === id ? { ...f, folderId: targetFolderId, folderName: targetFolderName } : f));
        fetchFolders();
        showToast(targetFolderId ? `MOVED TO ${targetFolderName}` : 'MOVED TO ROOT');
      }
    } catch (err) {
      alert('MOVE FAILED: ' + (err.message || 'Error'));
    }
  };

  // ── Multi-Select & Batch Operation Handlers ──
  const toggleSelectProject = (id) => {
    setSelectedProjectIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedProjectIds.length === projectsToDisplay.length) {
      setSelectedProjectIds([]);
    } else {
      setSelectedProjectIds(projectsToDisplay.map(p => p._id || p.id));
    }
  };

  const handleRemoveSingleProjectFromFolder = async (projId) => {
    try {
      await moveProjectFolder(projId, null, '');
      setProjects(prev => prev.map(p => (p._id || p.id) === projId ? { ...p, folderId: null, folderName: '' } : p));
      fetchFolders();
      showToast('MOVED OUT TO ROOT (NO FOLDER)');
    } catch (err) {
      alert('FAILED TO REMOVE FROM FOLDER: ' + (err.message || 'Error'));
    }
  };

  const handleBatchMoveProjects = async (targetFolderId, targetFolderName) => {
    if (!selectedProjectIds.length) return;
    try {
      await batchMoveProjectsFolder(selectedProjectIds, targetFolderId, targetFolderName);
      setProjects(prev => prev.map(p => {
        if (selectedProjectIds.includes(p._id || p.id)) {
          return { ...p, folderId: targetFolderId, folderName: targetFolderName };
        }
        return p;
      }));
      fetchFolders();
      const count = selectedProjectIds.length;
      setSelectedProjectIds([]);
      setShowBatchMoveModal(false);
      showToast(targetFolderId ? `MOVED ${count} SHEETS TO ${targetFolderName}` : `MOVED ${count} SHEETS OUT TO ROOT`);
    } catch (err) {
      alert('BATCH MOVE FAILED: ' + (err.message || 'Error'));
    }
  };

  const handleBatchDeleteSelected = async () => {
    if (!selectedProjectIds.length) return;
    if (!confirm(`MOVE ${selectedProjectIds.length} SELECTED SHEETS TO TRASH?`)) return;
    try {
      for (const id of selectedProjectIds) {
        await deleteProject(id);
      }
      setProjects(prev => prev.filter(p => !selectedProjectIds.includes(p._id || p.id)));
      const count = selectedProjectIds.length;
      setSelectedProjectIds([]);
      showToast(`${count} SHEETS MOVED TO TRASH`);
    } catch (err) {
      alert('DELETE FAILED: ' + (err.message || 'Error'));
    }
  };

  const handleDeleteProject = async (id, ownerUsername) => {
    const isCompanyAdmin = session?.role === 'ADMIN' || session?.username === 'admin' || session?.username === 'jagdish' || session?.username === 'hitesh';
    if (!isCompanyAdmin && ownerUsername !== session.username) {
      alert('YOU CAN ONLY DELETE YOUR OWN PROJECTS.');
      return;
    }
    if (!confirm('MOVE THIS PROJECT TO RECENTLY DELETED? (YOU CAN RESTORE IT ANYTIME)')) return;
    try {
      await deleteProject(id);
      const deletedProj = projects.find(p => (p._id || p.id) === id);
      setProjects(prev => prev.filter(p => (p._id || p.id) !== id));
      if (deletedProj) {
        setDeletedProjects(prev => [{ ...deletedProj, isDeleted: true, deletedAt: new Date().toISOString() }, ...prev]);
      } else {
        fetchDeletedProjects();
      }
      showToast('PROJECT MOVED TO RECENTLY DELETED');
    } catch (err) {
      alert('DELETE FAILED: ' + err.message);
    }
  };

  const handleRestoreProject = async (id) => {
    try {
      const res = await restoreProject(id);
      const restored = res.project || deletedProjects.find(p => (p._id || p.id) === id);
      setDeletedProjects(prev => prev.filter(p => (p._id || p.id) !== id));
      if (restored) {
        setProjects(prev => [restored, ...prev]);
      } else {
        fetchProjects();
      }
      showToast('PROJECT RESTORED SUCCESSFULLY');
    } catch (err) {
      alert('RESTORE FAILED: ' + err.message);
    }
  };

  const handleDuplicateProject = async (id) => {
    try {
      showToast('DUPLICATING PROJECT...');
      const duplicated = await duplicateProject(id);
      if (duplicated) {
        setProjects(prev => [duplicated, ...prev]);
        showToast('PROJECT DUPLICATED SUCCESSFULLY');
      }
    } catch (err) {
      alert('DUPLICATE FAILED: ' + err.message);
    }
  };

  const handleDeletePermanent = async (id) => {
    if (!confirm('PERMANENTLY DELETE THIS PROJECT? THIS CANNOT BE UNDONE!')) return;
    try {
      await deleteProjectPermanently(id);
      setDeletedProjects(prev => prev.filter(p => (p._id || p.id) !== id));
      showToast('PROJECT PERMANENTLY DELETED');
    } catch (err) {
      alert('DELETE FAILED: ' + err.message);
    }
  };

  const handleEmptyTrash = async () => {
    if (!confirm('PURGE ALL RECENTLY DELETED PROJECTS? THIS CANNOT BE UNDONE!')) return;
    try {
      await emptyTrash();
      setDeletedProjects([]);
      showToast('TRASH EMPTIED SUCCESSFULLY');
    } catch (err) {
      alert('EMPTY TRASH FAILED: ' + err.message);
    }
  };

  const handleDeleteExcel = async (id, ownerUsername) => {
    const isCompanyAdmin = session?.role === 'ADMIN' || session?.username === 'admin' || session?.username === 'jagdish' || session?.username === 'hitesh';
    if (!isCompanyAdmin && ownerUsername !== session.username) {
      alert('YOU CAN ONLY DELETE YOUR OWN EXCEL FILES.');
      return;
    }
    if (!confirm('DELETE THIS SAVED EXCEL WORKBOOK?')) return;
    try {
      await deleteExcelFile(id);
      setExcelFiles(prev => prev.filter(f => f._id !== id));
      showToast('EXCEL FILE DELETED');
    } catch (err) {
      alert('DELETE FAILED: ' + err.message);
    }
  };

  const handleDownloadExcelCard = async (excelDoc) => {
    try {
      if (excelDoc.fileBase64) {
        downloadExcelFromBase64(excelDoc.fileName, excelDoc.fileBase64);
        showToast('DOWNLOADING ' + excelDoc.fileName);
      } else {
        showToast('FETCHING SPREADSHEET...');
        const res = await fetch(`${BASE_URL}/excel-files/${excelDoc._id}/download`, {
          headers: {
            Authorization: `Bearer ${JSON.parse(localStorage.getItem('MS_PRO_AUTH_V1') || '{}').token || ''}`
          }
        });
        if (!res.ok) throw new Error('DOWNLOAD FAILED');
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = excelDoc.fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast('DOWNLOAD COMPLETE');
      }
    } catch (err) {
      console.error('Download error:', err);
      alert('DOWNLOAD FAILED: ' + err.message);
    }
  };

  const handleUploadExcelFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingExcel(true);
      showToast('PARSING EXCEL FILE...');

      const XLSX = await import('xlsx');
      const arrayBuffer = await file.arrayBuffer();
      const wb = XLSX.read(arrayBuffer, { type: 'array' });
      const base64 = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });

      const sheetsData = wb.SheetNames.map(name => ({
        sheetName: name,
        rows: XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' })
      }));

      const payload = {
        projectName: file.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' '),
        fileName: file.name,
        fileBase64: base64,
        sheetsData,
        fileSize: file.size,
        billingMode: false,
        metadata: {
          uploaded: true,
          originalName: file.name,
          sheetCount: wb.SheetNames.length,
        }
      };

      const saved = await saveExcelFile(payload);
      setExcelFiles(prev => [saved, ...prev]);
      showToast('EXCEL FILE SAVED TO DASHBOARD!');
    } catch (err) {
      console.error('Upload excel error:', err);
      alert('FAILED TO UPLOAD EXCEL FILE: ' + err.message);
    } finally {
      setUploadingExcel(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeletePdf = async (id, ownerUsername) => {
    const isCompanyAdmin = session?.role === 'ADMIN' || session?.username === 'admin' || session?.username === 'jagdish' || session?.username === 'hitesh';
    if (!isCompanyAdmin && ownerUsername !== session.username) {
      alert('YOU CAN ONLY DELETE YOUR OWN PDF FILES.');
      return;
    }
    if (!confirm('DELETE THIS SAVED PDF DOCUMENT?')) return;
    try {
      await deletePdfFile(id);
      setPdfFiles(prev => prev.filter(f => f._id !== id));
      showToast('PDF DOCUMENT DELETED');
    } catch (err) {
      alert('DELETE FAILED: ' + err.message);
    }
  };

  const handleDownloadPdfCard = async (pdfDoc) => {
    try {
      if (pdfDoc.fileBase64) {
        downloadPdfFromBase64(pdfDoc.fileName, pdfDoc.fileBase64);
        showToast('DOWNLOADING ' + pdfDoc.fileName);
      } else {
        showToast('FETCHING PDF DOCUMENT...');
        const res = await fetch(`${BASE_URL}/pdf-files/${pdfDoc._id}/download`, {
          headers: {
            Authorization: `Bearer ${JSON.parse(localStorage.getItem('MS_PRO_AUTH_V1') || '{}').token || ''}`
          }
        });
        if (!res.ok) throw new Error('DOWNLOAD FAILED');
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = pdfDoc.fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast('DOWNLOAD COMPLETE');
      }
    } catch (err) {
      console.error('Download PDF error:', err);
      alert('DOWNLOAD FAILED: ' + err.message);
    }
  };

  const formatTimeAgo = (dateStr) => {
    if (!dateStr) return 'Recently';
    const now = new Date();
    const date = new Date(dateStr);
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 2) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
  };

  // Filtered lists
  const safeProjects = Array.isArray(projects) ? projects : [];
  const myProjectsAll = safeProjects.filter(p => p.ownerUsername === session?.username);
  const teamProjectsAll = safeProjects.filter(p => p.ownerUsername !== session?.username);

  const filteredProjects = safeProjects.filter(p => {
    if (!search) return true;
    const q = search.toUpperCase();
    return (
      (p.name || '').toUpperCase().includes(q) ||
      (p.clientName || '').toUpperCase().includes(q) ||
      (p.location || '').toUpperCase().includes(q) ||
      (p.ownerName || '').toUpperCase().includes(q)
    );
  });
  const myProjectsFiltered = filteredProjects.filter(p => p.ownerUsername === session?.username);
  const teamProjectsFiltered = filteredProjects.filter(p => p.ownerUsername !== session?.username);

  const displayedProjects = activeTab === 'my'
    ? myProjectsFiltered
    : activeTab === 'team'
    ? teamProjectsFiltered
    : filteredProjects;

  const safeFolders = Array.isArray(folders) ? folders : [];
  const filteredFolders = safeFolders.filter(f =>
    !search ||
    (f.name || '').toUpperCase().includes(search.toUpperCase()) ||
    (f.clientName || '').toUpperCase().includes(search.toUpperCase()) ||
    (f.location || '').toUpperCase().includes(search.toUpperCase())
  );

  const safeExcelFiles = Array.isArray(excelFiles) ? excelFiles : [];
  const filteredExcelFiles = safeExcelFiles.filter(f =>
    !search ||
    (f.fileName || '').toUpperCase().includes(search.toUpperCase()) ||
    (f.projectName || '').toUpperCase().includes(search.toUpperCase()) ||
    (f.ownerName || '').toUpperCase().includes(search.toUpperCase())
  );

  const safePdfFiles = Array.isArray(pdfFiles) ? pdfFiles : [];
  const filteredPdfFiles = safePdfFiles.filter(f =>
    !search ||
    (f.fileName || '').toUpperCase().includes(search.toUpperCase()) ||
    (f.projectName || '').toUpperCase().includes(search.toUpperCase()) ||
    (f.ownerName || '').toUpperCase().includes(search.toUpperCase())
  );

  const projectsToDisplay = currentFolder
    ? displayedProjects.filter(p =>
        (p.folderId && String(p.folderId) === String(currentFolder._id || currentFolder.id)) ||
        (p.folderName && p.folderName === currentFolder.name)
      )
    : (search || showAllInRoot)
    ? displayedProjects
    : displayedProjects.filter(p => !p.folderId && !p.folderName);

  const excelsToDisplay = currentFolder
    ? filteredExcelFiles.filter(f =>
        (f.folderId && String(f.folderId) === String(currentFolder._id || currentFolder.id)) ||
        (f.folderName && f.folderName === currentFolder.name)
      )
    : (search || showAllInRoot)
    ? filteredExcelFiles
    : filteredExcelFiles.filter(f => !f.folderId && !f.folderName);

  const pdfsToDisplay = currentFolder
    ? filteredPdfFiles.filter(f =>
        (f.folderId && String(f.folderId) === String(currentFolder._id || currentFolder.id)) ||
        (f.folderName && f.folderName === currentFolder.name)
      )
    : (search || showAllInRoot)
    ? filteredPdfFiles
    : filteredPdfFiles.filter(f => !f.folderId && !f.folderName);

  const currentFolderTotalAmount = currentFolder
    ? projectsToDisplay.reduce((s, p) => s + (p.totalAmount || 0), 0)
    : 0;

  const totalPortfolioValue = safeProjects.reduce((sum, p) => sum + (p.totalAmount || 0), 0);
  const totalAreasCount = safeProjects.reduce((sum, p) => sum + (p.areasCount || (Array.isArray(p.data?.areas) ? p.data.areas.length : 0)), 0);
  const billedProjectsCount = safeProjects.filter(p => (p.totalAmount || 0) > 0).length;
  const avgBilledValue = billedProjectsCount > 0 ? totalPortfolioValue / billedProjectsCount : 0;
  const maxFolderAmount = Math.max(1, ...safeFolders.map(f => f.totalAmount || 0));
  const folderSheetsTotal = safeFolders.reduce((sum, f) => sum + (f.projectsCount || 0), 0);
  const totalArchivesCount = safeExcelFiles.length + safePdfFiles.length;

  const formatCompactRupees = (val) => {
    const num = Number(val) || 0;
    if (num >= 10000000) return `₹${(num / 10000000).toFixed(2)} Cr`;
    if (num >= 100000) return `₹${(num / 100000).toFixed(2)} L`;
    return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
  };

  const sortedProjects = [...projectsToDisplay].sort((a, b) => {
    if (sortBy === 'name') {
      return (a.name || '').localeCompare(b.name || '');
    }
    if (sortBy === 'amount') {
      return (b.totalAmount || 0) - (a.totalAmount || 0);
    }
    if (sortBy === 'areas') {
      return (b.areasCount || 0) - (a.areasCount || 0);
    }
    // Default: 'updated'
    const dateA = new Date(a.updatedAt || a.lastEditedAt || a.createdAt || 0);
    const dateB = new Date(b.updatedAt || b.lastEditedAt || b.createdAt || 0);
    return dateB - dateA;
  });

  const formatFileSize = (bytes) => {
    if (!bytes || bytes === 0) return '0 KB';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const ProjectCard = ({ proj, isOwn }) => {
    const id = proj._id || proj.id;
    const clientName = proj.clientName || proj.data?.header?.clientName || '';
    const location = proj.location || proj.data?.header?.location || proj.data?.header?.siteAddress || '';
    const areasCount = proj.areasCount || (Array.isArray(proj.data?.areas) ? proj.data.areas.length : 0);
    const updatedTime = proj.updatedAt || proj.lastEditedAt || proj.createdAt;
    const isSelected = selectedProjectIds.includes(id);

    return (
      <div
        className={`workspace-project-card workspace-bento-card p-3.5 p-sm-4 d-flex flex-column justify-content-between position-relative ${isSelected ? 'is-selected' : ''}`}
      >
        <div>
          {/* Top Header Row: Multi-select Checkbox + Ownership Pill + Actions */}
          <div className="d-flex align-items-center justify-content-between mb-3 gap-2">
            <div className="d-flex align-items-center gap-1.5 flex-wrap min-w-0">
              <input
                type="checkbox"
                className="form-check-input mt-0"
                style={{ width: '16px', height: '16px', cursor: 'pointer', borderRadius: '4px' }}
                checked={isSelected}
                onChange={(e) => {
                  e.stopPropagation();
                  toggleSelectProject(id);
                }}
                onClick={(e) => e.stopPropagation()}
                title={isSelected ? 'Deselect sheet' : 'Select sheet'}
              />

              <span className={`workspace-badge-pill ${isOwn ? 'workspace-badge-pill--own' : 'workspace-badge-pill--team'}`}>
                {isOwn ? <User size={11} className="text-primary" /> : <Building2 size={11} className="text-warning-emphasis" />}
                <span>{isOwn ? 'My Project' : (proj.ownerName || 'Team')}</span>
              </span>

              {proj.folderName && !currentFolder && (
                <span
                  className="workspace-folder-jump-pill"
                  onClick={(e) => {
                    e.stopPropagation();
                    const targetFolder = folders.find(f => (f._id || f.id) === proj.folderId || f.name === proj.folderName);
                    if (targetFolder) setCurrentFolder(targetFolder);
                  }}
                  title={`Folder: ${proj.folderName} (Click to open)`}
                >
                  <Folder size={10.5} className="text-primary" />
                  <span className="text-truncate" style={{ maxWidth: '105px' }}>{proj.folderName}</span>
                </span>
              )}
            </div>

            <div className="d-flex align-items-center gap-0.5 flex-shrink-0">
              {currentFolder && (
                <button
                  type="button"
                  className="workspace-card-icon-btn text-warning-emphasis"
                  title="Remove from this folder (Move out to Root)"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemoveSingleProjectFromFolder(id);
                  }}
                >
                  <FolderMinus size={13.5} />
                </button>
              )}

              <button
                type="button"
                className="workspace-card-icon-btn text-success"
                title="Share via WhatsApp"
                onClick={(e) => {
                  e.stopPropagation();
                  setWhatsAppTarget({
                    projectName: proj.name || 'Measurement Sheet',
                    folderName: proj.folderName || '',
                    clientName,
                    location,
                    totalAmount: proj.totalAmount || 0,
                    projectId: id,
                    clientPhone: proj.data?.header?.clientPhone || ''
                  });
                  setShowWhatsAppModal(true);
                }}
              >
                <Share2 size={13} />
              </button>

              <button
                type="button"
                className="workspace-card-icon-btn"
                title="Move to Folder / Site"
                onClick={(e) => {
                  e.stopPropagation();
                  setMoveTargetItem({
                    type: 'project',
                    id,
                    name: proj.name,
                    currentFolderId: proj.folderId
                  });
                  setShowMoveModal(true);
                }}
              >
                <FolderPlus size={13.5} />
              </button>

              <button
                type="button"
                className="workspace-card-icon-btn"
                title="Duplicate Project (Make a Copy)"
                onClick={(e) => { e.stopPropagation(); handleDuplicateProject(id); }}
              >
                <Copy size={13} />
              </button>

              {isOwn && (
                <button
                  type="button"
                  className="workspace-card-icon-btn text-danger"
                  title="Move to Trash"
                  onClick={(e) => { e.stopPropagation(); handleDeleteProject(id, proj.ownerUsername); }}
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Project Title with Integrated Document Avatar */}
          <div className="d-flex align-items-start gap-3 mb-3">
            <div className="workspace-doc-avatar flex-shrink-0">
              <FileSpreadsheet size={20} />
            </div>
            <div className="flex-grow-1 min-w-0" style={{ minWidth: 0 }}>
              <h6
                className="fw-bold mb-0.5 text-truncate workspace-card-title"
                title={proj.name}
                onClick={() => navigate(`/sheet/${id}`)}
              >
                {proj.name || 'Untitled Project'}
              </h6>
              <div className="text-muted d-flex align-items-center gap-1.5 flex-wrap" style={{ fontSize: '11.5px' }}>
                <span className="d-inline-flex align-items-center gap-1">
                  <Clock size={11} />
                  Updated {formatTimeAgo(updatedTime)}
                </span>
              </div>
            </div>
          </div>

          {/* Client & Site Details Box */}
          <div className="workspace-meta-box mb-3">
            <div className="d-flex align-items-center gap-1.5 text-truncate" title={clientName ? `Client: ${clientName}` : 'No client specified'}>
              <Building2 size={13} className="text-primary flex-shrink-0" />
              <span className="fw-semibold text-truncate">
                {clientName || 'General / Unassigned'}
              </span>
            </div>
            {location && (
              <div className="d-flex align-items-center gap-1.5 text-truncate mt-1 text-muted" title={`Location: ${location}`}>
                <MapPin size={12} className="flex-shrink-0" />
                <span className="text-truncate" style={{ fontSize: '11.5px' }}>{location}</span>
              </div>
            )}
          </div>
        </div>

        <div>
          {/* 2-Cell Bento Metrics Strip */}
          <div className="workspace-bento-stats mb-3">
            <div className="workspace-bento-stat">
              <span className="workspace-bento-stat-label">Scope</span>
              <span className="workspace-bento-stat-val d-flex align-items-center gap-1">
                <Layers size={12} className="text-primary" />
                {areasCount} {areasCount === 1 ? 'Area' : 'Areas'}
              </span>
            </div>
            <div className="workspace-bento-stat">
              <span className="workspace-bento-stat-label">Billed Value</span>
              {proj.totalAmount > 0 ? (
                <span className="workspace-bento-stat-val text-success">
                  ₹{Number(proj.totalAmount).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                </span>
              ) : (
                <span className="workspace-bento-stat-val text-muted fw-medium" style={{ fontSize: '12px' }}>
                  Measurement
                </span>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="d-flex gap-2">
            <button
              type="button"
              className="btn btn-primary flex-grow-1 fw-semibold d-flex align-items-center justify-content-center gap-2 workspace-open-cta"
              onClick={() => navigate(`/sheet/${id}`)}
            >
              <span>Open Sheet</span>
              <ArrowRight size={14} className="project-card-arrow" />
            </button>
            <button
              type="button"
              className="btn fw-bold d-flex align-items-center justify-content-center gap-1 text-dark px-2.5 workspace-field-cta"
              onClick={() => navigate(`/sheet/${id}?field=1`)}
              title="Open directly in Mobile Field Mode"
            >
              <Smartphone size={13} />
              <span>FIELD</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  const ProjectTableView = ({ projectsList }) => {
    return (
      <>
        {/* Desktop / Tablet View: Full Dense Table */}
        <div className="workspace-table-container table-responsive mb-4 d-none d-md-block">
          <table className="workspace-table mb-0">
            <thead>
              <tr>
                <th style={{ width: '40px' }} className="text-center">
                  <input
                    type="checkbox"
                    className="form-check-input mt-0"
                    style={{ width: '16px', height: '16px', cursor: 'pointer', borderRadius: '4px' }}
                    checked={projectsList.length > 0 && selectedProjectIds.length === projectsList.length}
                    onChange={toggleSelectAll}
                    title={selectedProjectIds.length === projectsList.length ? 'Deselect All' : 'Select All'}
                  />
                </th>
                <th style={{ minWidth: '240px' }}>Project / Sheet Name</th>
                <th style={{ minWidth: '180px' }}>Client &amp; Site</th>
                <th style={{ minWidth: '130px' }}>Folder / Site</th>
                <th style={{ minWidth: '100px' }}>Scope</th>
                <th style={{ minWidth: '130px' }} className="text-end">Billed Value</th>
                <th style={{ minWidth: '190px' }} className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {projectsList.map(proj => {
                const id = proj._id || proj.id;
                const isOwn = proj.ownerUsername === session?.username;
                const isSelected = selectedProjectIds.includes(id);
                const clientName = proj.clientName || proj.data?.header?.clientName || '';
                const location = proj.location || proj.data?.header?.location || proj.data?.header?.siteAddress || '';
                const areasCount = proj.areasCount || (Array.isArray(proj.data?.areas) ? proj.data.areas.length : 0);
                const updatedTime = proj.updatedAt || proj.lastEditedAt || proj.createdAt;

                return (
                  <tr 
                    key={id} 
                    style={{ 
                      cursor: 'pointer',
                      backgroundColor: isSelected ? '#f8faff' : undefined 
                    }} 
                    onClick={() => navigate(`/sheet/${id}`)}
                  >
                    <td className="text-center" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        className="form-check-input mt-0"
                        style={{ width: '16px', height: '16px', cursor: 'pointer', borderRadius: '4px' }}
                        checked={isSelected}
                        onChange={() => toggleSelectProject(id)}
                      />
                    </td>
                    <td>
                      <div className="d-flex align-items-center gap-2.5">
                        <div
                          className="d-flex align-items-center justify-content-center rounded-2 flex-shrink-0"
                          style={{
                            width: '34px',
                            height: '34px',
                            backgroundColor: '#eff6ff',
                            color: '#2563eb',
                            border: '1px solid #dbeafe'
                          }}
                        >
                          <FileSpreadsheet size={18} />
                        </div>
                        <div className="min-w-0" style={{ minWidth: 0 }}>
                          <div className="fw-bold text-dark text-truncate" style={{ fontSize: '13.5px' }}>
                            {proj.name || 'Untitled Project'}
                          </div>
                          <div className="text-muted extra-small d-flex align-items-center gap-1.5 mt-0.5">
                            <span className={`badge ${isOwn ? 'bg-primary-subtle text-primary' : 'bg-warning-subtle text-warning-emphasis'}`} style={{ fontSize: '10px', padding: '1px 5px' }}>
                              {isOwn ? 'My Sheet' : (proj.ownerName || 'Team')}
                            </span>
                            <span>&bull;</span>
                            <span className="d-flex align-items-center gap-1">
                              <Clock size={11} className="text-muted" /> {formatTimeAgo(updatedTime)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div className="text-truncate">
                        <div className="text-dark fw-semibold small text-truncate d-flex align-items-center gap-1.5">
                          <Building2 size={13} className="text-secondary flex-shrink-0" />
                          <span>{clientName || 'General / Unassigned'}</span>
                        </div>
                        {location && (
                          <div className="text-muted extra-small text-truncate d-flex align-items-center gap-1.5 mt-0.5">
                            <MapPin size={11} className="text-muted flex-shrink-0" />
                            <span>{location}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    <td>
                      {proj.folderName ? (
                        <span
                          className="badge bg-light text-primary border rounded-pill px-2.5 py-1 d-inline-flex align-items-center gap-1 extra-small"
                          onClick={(e) => {
                            e.stopPropagation();
                            const targetFolder = folders.find(f => (f._id || f.id) === proj.folderId || f.name === proj.folderName);
                            if (targetFolder) setCurrentFolder(targetFolder);
                          }}
                          title={`Folder: ${proj.folderName} (Click to open)`}
                        >
                          <Folder size={12} className="text-primary" />
                          <span>{proj.folderName}</span>
                        </span>
                      ) : (
                        <span className="text-muted extra-small">&mdash;</span>
                      )}
                    </td>

                    <td>
                      <span className="badge bg-light text-secondary border px-2 py-1 extra-small d-inline-flex align-items-center gap-1">
                        <Layers size={11} />
                        {areasCount} {areasCount === 1 ? 'Area' : 'Areas'}
                      </span>
                    </td>

                    <td className="text-end">
                      {proj.totalAmount > 0 ? (
                        <span className="workspace-amount-pill">
                          ₹{Number(proj.totalAmount).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                        </span>
                      ) : (
                        <span className="text-muted extra-small">&mdash;</span>
                      )}
                    </td>

                    <td className="text-end" onClick={(e) => e.stopPropagation()}>
                      <div className="d-flex align-items-center justify-content-end gap-1">
                        {currentFolder && (
                          <button
                            type="button"
                            className="workspace-card-icon-btn text-warning-emphasis"
                            title="Remove from this folder (Move to Root)"
                            onClick={() => handleRemoveSingleProjectFromFolder(id)}
                          >
                            <FolderMinus size={13} />
                          </button>
                        )}

                        <button
                          type="button"
                          className="workspace-card-icon-btn text-success"
                          title="Share on WhatsApp"
                          onClick={() => {
                            setWhatsAppTarget({
                              projectName: proj.name || 'Measurement Sheet',
                              folderName: proj.folderName || '',
                              clientName,
                              location,
                              totalAmount: proj.totalAmount || 0,
                              projectId: id,
                              clientPhone: proj.data?.header?.clientPhone || ''
                            });
                            setShowWhatsAppModal(true);
                          }}
                        >
                          <Share2 size={13} />
                        </button>

                        <button
                          type="button"
                          className="workspace-card-icon-btn text-dark"
                          title="Open in Field Mode"
                          onClick={() => navigate(`/sheet/${id}?field=1`)}
                        >
                          <Smartphone size={13} />
                        </button>

                        <button
                          type="button"
                          className="workspace-card-icon-btn text-secondary"
                          title="Move to Folder"
                          onClick={() => {
                            setMoveTargetItem({
                              type: 'project',
                              id,
                              name: proj.name,
                              currentFolderId: proj.folderId
                            });
                            setShowMoveModal(true);
                          }}
                        >
                          <FolderPlus size={14} />
                        </button>

                        <button
                          type="button"
                          className="workspace-card-icon-btn"
                          title="Duplicate"
                          onClick={() => handleDuplicateProject(id)}
                        >
                          <Copy size={13} />
                        </button>

                        {isOwn && (
                          <button
                            type="button"
                            className="workspace-card-icon-btn text-danger"
                            title="Move to Trash"
                            onClick={() => handleDeleteProject(id, proj.ownerUsername)}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}

                        <button
                          type="button"
                          className="btn btn-primary btn-sm px-2.5 py-1 fw-bold ms-1 d-inline-flex align-items-center gap-1 shadow-2xs"
                          style={{ fontSize: '12px', borderRadius: '7px' }}
                          onClick={() => navigate(`/sheet/${id}`)}
                        >
                          <span>Open</span>
                          <ArrowRight size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile View (<768px): Touch-Friendly Responsive Card List */}
        <div className="d-md-none d-flex flex-column gap-2.5 mb-4">
          {projectsList.map(proj => {
            const id = proj._id || proj.id;
            const isOwn = proj.ownerUsername === session?.username;
            const isSelected = selectedProjectIds.includes(id);
            const clientName = proj.clientName || proj.data?.header?.clientName || '';
            const location = proj.location || proj.data?.header?.location || proj.data?.header?.siteAddress || '';
            const areasCount = proj.areasCount || (Array.isArray(proj.data?.areas) ? proj.data.areas.length : 0);
            const updatedTime = proj.updatedAt || proj.lastEditedAt || proj.createdAt;

            return (
              <div
                key={`mob-${id}`}
                className="bg-white border rounded-3 p-3 shadow-2xs position-relative"
                style={{
                  borderColor: isSelected ? '#3b82f6' : '#e2e8f0',
                  backgroundColor: isSelected ? '#f8faff' : '#ffffff',
                  borderLeft: isSelected ? '4px solid #2563eb' : '1px solid #e2e8f0',
                  transition: 'all 0.15s ease'
                }}
              >
                {/* Header row: Checkbox, Name, Billed Value */}
                <div className="d-flex align-items-start justify-content-between gap-2 mb-2">
                  <div className="d-flex align-items-start gap-2.5 min-w-0" style={{ minWidth: 0 }}>
                    <input
                      type="checkbox"
                      className="form-check-input mt-1 flex-shrink-0"
                      style={{ width: '18px', height: '18px', cursor: 'pointer', borderRadius: '4px' }}
                      checked={isSelected}
                      onChange={() => toggleSelectProject(id)}
                    />
                    <div className="min-w-0" style={{ minWidth: 0 }} onClick={() => navigate(`/sheet/${id}`)}>
                      <div className="fw-bold text-dark text-truncate" style={{ fontSize: '14.5px', cursor: 'pointer' }}>
                        {proj.name || 'Untitled Project'}
                      </div>
                      <div className="text-muted extra-small d-flex flex-wrap align-items-center gap-1.5 mt-0.5">
                        <span className={`badge ${isOwn ? 'bg-primary-subtle text-primary' : 'bg-warning-subtle text-warning-emphasis'}`} style={{ fontSize: '10px', padding: '1px 5px' }}>
                          {isOwn ? 'My Sheet' : (proj.ownerName || 'Team')}
                        </span>
                        <span>&bull;</span>
                        <span className="d-flex align-items-center gap-1">
                          <Clock size={11} className="text-muted" /> {formatTimeAgo(updatedTime)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {proj.totalAmount > 0 && (
                    <span className="workspace-amount-pill flex-shrink-0" style={{ fontSize: '12px', padding: '3px 8px' }}>
                      ₹{Number(proj.totalAmount).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                    </span>
                  )}
                </div>

                {/* Subtitle row: Client & Site details */}
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 text-muted extra-small py-1.5 px-2 bg-light rounded-2 mb-2">
                  <div className="d-flex align-items-center gap-1.5 text-truncate" style={{ maxWidth: '65%' }}>
                    <Building2 size={12} className="text-secondary flex-shrink-0" />
                    <span className="text-truncate fw-semibold text-secondary">{clientName || 'General / Unassigned'}</span>
                  </div>
                  <div className="d-flex align-items-center gap-1 flex-shrink-0">
                    <Layers size={11} className="text-primary" />
                    <span>{areasCount} {areasCount === 1 ? 'Area' : 'Areas'}</span>
                  </div>
                </div>

                {/* Bottom row: Folder badge + Quick Actions */}
                <div className="d-flex align-items-center justify-content-between pt-1 border-top gap-2" style={{ borderColor: '#f1f5f9' }}>
                  <div className="d-flex align-items-center gap-1 min-w-0">
                    {proj.folderName ? (
                      <span
                        className="badge bg-primary-subtle text-primary border border-primary-subtle rounded-pill px-2 py-0.5 d-inline-flex align-items-center gap-1 extra-small text-truncate"
                        style={{ maxWidth: '140px' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          const targetFolder = folders.find(f => (f._id || f.id) === proj.folderId || f.name === proj.folderName);
                          if (targetFolder) setCurrentFolder(targetFolder);
                        }}
                      >
                        <Folder size={11} className="text-primary flex-shrink-0" />
                        <span className="text-truncate">{proj.folderName}</span>
                      </span>
                    ) : (
                      <span className="text-muted extra-small" style={{ fontSize: '11px' }}>Standalone</span>
                    )}
                  </div>

                  <div className="d-flex align-items-center gap-1 flex-shrink-0">
                    {currentFolder && (
                      <button
                        type="button"
                        className="workspace-card-icon-btn text-warning-emphasis"
                        style={{ width: '28px', height: '28px' }}
                        title="Remove from folder"
                        onClick={() => handleRemoveSingleProjectFromFolder(id)}
                      >
                        <FolderMinus size={13} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="workspace-card-icon-btn text-success"
                      style={{ width: '28px', height: '28px' }}
                      title="Share on WhatsApp"
                      onClick={() => {
                        setWhatsAppTarget({
                          projectName: proj.name || 'Measurement Sheet',
                          folderName: proj.folderName || '',
                          clientName,
                          location,
                          totalAmount: proj.totalAmount || 0,
                          projectId: id,
                          clientPhone: proj.data?.header?.clientPhone || ''
                        });
                        setShowWhatsAppModal(true);
                      }}
                    >
                      <Share2 size={13} />
                    </button>
                    <button
                      type="button"
                      className="workspace-card-icon-btn text-dark"
                      style={{ width: '28px', height: '28px' }}
                      title="Field Mode"
                      onClick={() => navigate(`/sheet/${id}?field=1`)}
                    >
                      <Smartphone size={13} />
                    </button>
                    <button
                      type="button"
                      className="workspace-card-icon-btn text-secondary"
                      style={{ width: '28px', height: '28px' }}
                      title="Move"
                      onClick={() => {
                        setMoveTargetItem({
                          type: 'project',
                          id,
                          name: proj.name,
                          currentFolderId: proj.folderId
                        });
                        setShowMoveModal(true);
                      }}
                    >
                      <FolderPlus size={13} />
                    </button>
                    {isOwn && (
                      <button
                        type="button"
                        className="workspace-card-icon-btn text-danger"
                        style={{ width: '28px', height: '28px' }}
                        title="Delete"
                        onClick={() => handleDeleteProject(id, proj.ownerUsername)}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-primary btn-sm px-2 py-1 fw-bold ms-0.5 d-inline-flex align-items-center gap-1"
                      style={{ fontSize: '11.5px', borderRadius: '7px' }}
                      onClick={() => navigate(`/sheet/${id}`)}
                    >
                      <span>Open</span>
                      <ArrowRight size={11} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </>
    );
  };

  const FolderCard = ({ folder }) => {
    const fId = folder._id || folder.id;
    const isOwn = folder.ownerUsername === session?.username;
    const accentColor = folder.color || '#2563eb';
    const valueSharePct = (folder.totalAmount || 0) > 0
      ? Math.max(8, Math.round(((folder.totalAmount || 0) / maxFolderAmount) * 100))
      : 0;

    return (
      <div
        className="workspace-folder-card p-3.5 p-sm-4 d-flex flex-column justify-content-between"
        style={{ '--folder-accent': accentColor }}
        onClick={() => setCurrentFolder(folder)}
      >
        <div>
          <div className="d-flex align-items-start justify-content-between gap-2 mb-3">
            <div className="d-flex align-items-center gap-3 min-w-0">
              <div
                className="d-flex align-items-center justify-content-center flex-shrink-0 rounded-3 workspace-folder-avatar"
                style={{
                  backgroundColor: `${accentColor}16`,
                  color: accentColor,
                  border: `1px solid ${accentColor}30`,
                }}
              >
                <Folder size={20} />
              </div>
              <div className="min-w-0">
                <h6 className="fw-bold mb-0.5 text-truncate workspace-card-title">
                  {folder.name}
                </h6>
                <div className="text-muted text-truncate d-flex align-items-center gap-1" style={{ fontSize: '12px' }}>
                  <Building2 size={11.5} />
                  <span>{folder.clientName ? folder.clientName : 'Site Folder'}</span>
                </div>
              </div>
            </div>

            <div className="d-flex align-items-center gap-0.5 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="workspace-card-icon-btn"
                title="Edit Folder Details"
                onClick={() => {
                  setEditingFolder(folder);
                  setShowFolderModal(true);
                }}
              >
                <SlidersHorizontal size={13} />
              </button>

              {(isOwn || session?.role === 'ADMIN') && (
                <button
                  type="button"
                  className="workspace-card-icon-btn text-danger"
                  title="Delete Folder (Unlinks sheets safely)"
                  onClick={() => handleDeleteFolder(fId, folder.name)}
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          </div>

          {(folder.location || folder.description) && (
            <div className="workspace-meta-box py-1.5 px-2.5 mb-3 d-flex align-items-center gap-1.5 text-truncate">
              <MapPin size={12} className="text-muted flex-shrink-0" />
              <span className="text-truncate" style={{ fontSize: '11.5px' }}>{folder.location || folder.description}</span>
            </div>
          )}
        </div>

        <div>
          {/* Folder Portfolio Share Bar */}
          {valueSharePct > 0 && (
            <div className="mb-2.5">
              <div className="workspace-progress-track">
                <div
                  className="workspace-progress-fill"
                  style={{ width: `${valueSharePct}%`, backgroundColor: accentColor }}
                />
              </div>
            </div>
          )}

          <div className="d-flex align-items-center justify-content-between gap-2 pt-2.5 border-top" style={{ borderColor: 'var(--mts-border-subtle, rgba(148,163,184,0.2))' }}>
            <div className="d-flex align-items-center gap-1.5 flex-wrap">
              <span className="workspace-card-chip badge border fw-semibold d-inline-flex align-items-center gap-1">
                <Layers size={11} style={{ color: accentColor }} />
                {folder.projectsCount || 0} {(folder.projectsCount === 1) ? 'Sheet' : 'Sheets'}
              </span>

              {folder.totalAmount > 0 && (
                <span className="workspace-amount-pill">
                  ₹{Number(folder.totalAmount).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                </span>
              )}
            </div>

            <span className="folder-open-pill d-inline-flex align-items-center gap-1">
              <span>Open</span>
              <ArrowRight size={12} />
            </span>
          </div>
        </div>
      </div>
    );
  };

  const ExcelCard = ({ file }) => {
    const isOwn = file.ownerUsername === session?.username;
    return (
      <div className="workspace-project-card p-4 d-flex flex-column justify-content-between">
        <div>
          {/* Top Header Row */}
          <div className="d-flex align-items-center justify-content-between mb-3">
            <div className="d-flex align-items-center gap-1.5 flex-wrap">
              <span className="workspace-badge-pill workspace-badge-pill--excel">
                <FileSpreadsheet size={13} className="text-success" />
                <span>Excel Workbook</span>
              </span>
              {file.folderName && !currentFolder && (
                <span className="badge bg-light text-primary border rounded-pill px-2 py-0.5 extra-small d-inline-flex align-items-center gap-1">
                  <Folder size={11} className="text-primary" />{file.folderName}
                </span>
              )}
            </div>

            <div className="d-flex align-items-center gap-1.5">
              <button
                type="button"
                className="workspace-card-icon-btn text-secondary"
                title="Move to Folder"
                onClick={(e) => {
                  e.stopPropagation();
                  setMoveTargetItem({
                    type: 'excel',
                    id: file._id,
                    name: file.fileName,
                    currentFolderId: file.folderId
                  });
                  setShowMoveModal(true);
                }}
              >
                <FolderPlus size={14} />
              </button>

              <button
                type="button"
                className="workspace-card-icon-btn"
                title="Download .xlsx file"
                onClick={(e) => { e.stopPropagation(); handleDownloadExcelCard(file); }}
              >
                <Download size={14} />
              </button>

              {(isOwn || session.role === 'ADMIN') && (
                <button
                  type="button"
                  className="workspace-card-icon-btn text-danger"
                  title="Delete Excel file"
                  onClick={(e) => { e.stopPropagation(); handleDeleteExcel(file._id, file.ownerUsername); }}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>

          {/* File Title with Icon */}
          <div className="d-flex align-items-start gap-3 mb-3">
            <div
              className="d-flex align-items-center justify-content-center flex-shrink-0"
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)',
                border: '1px solid #bbf7d0',
                color: '#16a34a',
                fontSize: '18px',
                boxShadow: '0 1px 2px rgba(22, 163, 74, 0.08)',
              }}
            >
              <FileSpreadsheet size={20} />
            </div>
            <div className="flex-grow-1 min-w-0" style={{ minWidth: 0 }}>
              <h6
                className="fw-bold text-dark mb-1 text-truncate"
                title={file.fileName}
                style={{ fontSize: '16px', letterSpacing: '-0.25px', cursor: 'pointer', lineHeight: '1.3' }}
                onClick={() => setSelectedExcelId(file._id)}
              >
                {file.fileName}
              </h6>
              <div className="text-muted text-truncate" style={{ fontSize: '12px' }}>
                Excel Spreadsheet &bull; Imported
              </div>
            </div>
          </div>

          {/* Project Association Box */}
          <div
            className="p-2.5 rounded-3 mb-3"
            style={{
              backgroundColor: '#f8fafc',
              border: '1px solid #f1f5f9',
              fontSize: '12px',
            }}
          >
            <div className="d-flex align-items-center gap-2 text-truncate" title={`Project: ${file.projectName || 'Measurement Sheet'}`}>
              <Folder size={13} className="text-success flex-shrink-0" />
              <span className="text-muted">Project:</span>
              <span className="text-dark fw-semibold text-truncate">{file.projectName || 'Measurement Sheet'}</span>
            </div>
          </div>
        </div>

        <div>
          {/* Metadata Row */}
          <div className="d-flex align-items-center justify-content-between pt-2.5 pb-2 border-top" style={{ borderColor: '#f1f5f9' }}>
            <div className="d-flex align-items-center gap-1.5">
              <span className="badge border fw-semibold extra-small" style={{ backgroundColor: '#ffffff', color: '#475569', borderColor: '#e2e8f0', borderRadius: '6px', fontSize: '11px', padding: '4px 9px' }}>
                {formatFileSize(file.fileSize)}
              </span>
              <span className="badge border extra-small" style={{ backgroundColor: '#f8fafc', color: '#475569', borderColor: '#e2e8f0', borderRadius: '6px', fontSize: '11px', padding: '4px 8px' }}>
                {file.ownerName || 'User'}
              </span>
            </div>

            <span className="text-muted extra-small d-flex align-items-center gap-1.5" style={{ fontSize: '11.5px' }}>
              <Clock size={11} className="text-muted" />
              <span>Updated {formatTimeAgo(file.createdAt)}</span>
            </span>
          </div>

          <button
            type="button"
            className="btn btn-success w-100 fw-semibold d-flex align-items-center justify-content-center gap-2 mt-2 shadow-2xs"
            style={{
              borderRadius: '9px',
              fontSize: '13.5px',
              padding: '9px 16px',
              background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
              border: 'none',
              boxShadow: '0 2px 4px rgba(22, 163, 74, 0.15)',
            }}
            onClick={() => setSelectedExcelId(file._id)}
          >
            <Eye size={14} />
            <span>View Sheet</span>
          </button>
        </div>
      </div>
    );
  };

  const PdfCard = ({ file }) => {
    const isOwn = file.ownerUsername === session?.username;
    return (
      <div className="workspace-project-card p-4 d-flex flex-column justify-content-between">
        <div>
          {/* Top Header Row */}
          <div className="d-flex align-items-center justify-content-between mb-3">
            <div className="d-flex align-items-center gap-1.5 flex-wrap">
              <span className="workspace-badge-pill workspace-badge-pill--pdf">
                <FileText size={13} className="text-danger" />
                <span>PDF Document</span>
              </span>
              {file.folderName && !currentFolder && (
                <span className="badge bg-light text-primary border rounded-pill px-2 py-0.5 extra-small d-inline-flex align-items-center gap-1">
                  <Folder size={11} className="text-primary" />{file.folderName}
                </span>
              )}
            </div>

            <div className="d-flex align-items-center gap-1.5">
              <button
                type="button"
                className="workspace-card-icon-btn text-secondary"
                title="Move to Folder"
                onClick={(e) => {
                  e.stopPropagation();
                  setMoveTargetItem({
                    type: 'pdf',
                    id: file._id,
                    name: file.fileName,
                    currentFolderId: file.folderId
                  });
                  setShowMoveModal(true);
                }}
              >
                <FolderPlus size={14} />
              </button>

              <button
                type="button"
                className="workspace-card-icon-btn"
                title="Download .pdf document"
                onClick={(e) => { e.stopPropagation(); handleDownloadPdfCard(file); }}
              >
                <Download size={14} />
              </button>

              {(isOwn || session.role === 'ADMIN') && (
                <button
                  type="button"
                  className="workspace-card-icon-btn text-danger"
                  title="Delete PDF document"
                  onClick={(e) => { e.stopPropagation(); handleDeletePdf(file._id, file.ownerUsername); }}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>

          {/* File Title with Icon */}
          <div className="d-flex align-items-start gap-3 mb-3">
            <div
              className="d-flex align-items-center justify-content-center flex-shrink-0"
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)',
                border: '1px solid #fecaca',
                color: '#dc2626',
                fontSize: '18px',
                boxShadow: '0 1px 2px rgba(220, 38, 38, 0.08)',
              }}
            >
              <FileText size={20} />
            </div>
            <div className="flex-grow-1 min-w-0" style={{ minWidth: 0 }}>
              <h6
                className="fw-bold text-dark mb-1 text-truncate"
                title={file.fileName}
                style={{ fontSize: '16px', letterSpacing: '-0.25px', cursor: 'pointer', lineHeight: '1.3' }}
                onClick={() => setSelectedPdfId(file._id)}
              >
                {file.fileName}
              </h6>
              <div className="text-muted text-truncate" style={{ fontSize: '12px' }}>
                PDF Document &bull; Exported
              </div>
            </div>
          </div>

          {/* Project Association Box */}
          <div
            className="p-2.5 rounded-3 mb-3"
            style={{
              backgroundColor: '#f8fafc',
              border: '1px solid #f1f5f9',
              fontSize: '12px',
            }}
          >
            <div className="d-flex align-items-center gap-2 text-truncate" title={`Project: ${file.projectName || 'Measurement Sheet'}`}>
              <Folder size={13} className="text-danger flex-shrink-0" />
              <span className="text-muted">Project:</span>
              <span className="text-dark fw-semibold text-truncate">{file.projectName || 'Measurement Sheet'}</span>
            </div>
          </div>
        </div>

        <div>
          {/* Metadata Row */}
          <div className="d-flex align-items-center justify-content-between pt-2.5 pb-2 border-top" style={{ borderColor: '#f1f5f9' }}>
            <div className="d-flex align-items-center gap-1.5">
              <span className="badge border fw-semibold extra-small" style={{ backgroundColor: '#ffffff', color: '#475569', borderColor: '#e2e8f0', borderRadius: '6px', fontSize: '11px', padding: '4px 9px' }}>
                {formatFileSize(file.fileSize)}
              </span>
              {file.pageCount && (
                <span className="badge border extra-small" style={{ backgroundColor: '#f8fafc', color: '#475569', borderColor: '#e2e8f0', borderRadius: '6px', fontSize: '11px', padding: '4px 8px' }}>
                  {file.pageCount} Pages
                </span>
              )}
            </div>

            <span className="text-muted extra-small d-flex align-items-center gap-1.5" style={{ fontSize: '11.5px' }}>
              <Clock size={11} className="text-muted" />
              <span>Updated {formatTimeAgo(file.createdAt)}</span>
            </span>
          </div>

          <button
            type="button"
            className="btn btn-danger w-100 fw-semibold d-flex align-items-center justify-content-center gap-2 mt-2 shadow-2xs"
            style={{
              borderRadius: '9px',
              fontSize: '13.5px',
              padding: '9px 16px',
              background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
              border: 'none',
              boxShadow: '0 2px 4px rgba(220, 38, 38, 0.15)',
            }}
            onClick={() => setSelectedPdfId(file._id)}
          >
            <Eye size={14} />
            <span>View PDF</span>
          </button>
        </div>
      </div>
    );
  };

  if (!session) return null;

  return (
    <div className="workspace-page-wrapper min-vh-100 d-flex flex-column">
      {/* Toast Notification */}
      {toast && (
        <div className="position-fixed bottom-0 end-0 p-3" style={{ zIndex: 99999 }}>
          <div className="toast show bg-white text-dark border shadow-lg px-3 py-2 rounded-3" style={{ borderColor: '#e2e8f0' }}>
            <div className="d-flex align-items-center gap-2">
              <CheckCircle2 size={16} className="text-success" />
              <span className="small fw-bold text-uppercase">{toast}</span>
            </div>
          </div>
        </div>
      )}

      {/* Hidden File Input for Excel Upload */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleUploadExcelFile}
        accept=".xlsx, .xls"
        style={{ display: 'none' }}
      />

      {/* ── 1. MODERN SAAS TOP NAVBAR ── */}
      <nav
        className="navbar workspace-navbar border-bottom px-3 px-sm-4 py-2.5 sticky-top"
        style={{ boxShadow: '0 1px 4px rgba(0,0,0,0.03)', zIndex: 1020 }}
      >
        <div className="w-100 d-flex align-items-center justify-content-between" style={{ maxWidth: '1440px', margin: '0 auto' }}>
          <div className="d-flex align-items-center" style={{ gap: '10px' }}>
            <div className="d-flex align-items-center" style={{ gap: '8px' }}>
              <img
                src={getPublicAssetUrl('mtsdecor.png')}
                alt="MTS Decor"
                style={{ height: '28px', maxWidth: '110px', objectFit: 'contain' }}
                onError={(e) => { e.target.onerror = null; e.target.src = getPublicAssetUrl('logo.png'); }}
              />
              <span
                className="fw-bold text-dark mb-0"
                style={{ fontSize: '17px', fontWeight: 800, letterSpacing: '-0.2px', whiteSpace: 'nowrap' }}
              >
                MS PRO
              </span>
            </div>
            <div className="d-none d-md-block" style={{ width: '1px', height: '16px', backgroundColor: '#e2e8f0', margin: '0 4px' }} />
            <span
              className="d-none d-md-inline-flex align-items-center workspace-brand-pill"
              style={{
                padding: '3px 10px',
                borderRadius: '9999px',
                fontSize: '11px',
                fontWeight: 600,
                letterSpacing: '0.2px',
                lineHeight: 1.4,
                whiteSpace: 'nowrap',
                border: '1px solid #e2e8f0',
                gap: '6px',
              }}
            >
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#10b981', display: 'inline-block' }} />
              MTS Decor Suite
            </span>
          </div>

          <div className="d-flex align-items-center gap-1.5 gap-sm-2">
            <button
              type="button"
              onClick={() => navigate('/mail')}
              className="btn btn-sm btn-light border d-none d-md-inline-flex align-items-center gap-1.5 fw-semibold text-dark"
              style={{ borderRadius: '8px', fontSize: '12px', height: '32px' }}
              title="Open Email & Bill Dispatch Studio"
            >
              <Mail size={13} className="text-primary" />
              <span>Dispatch</span>
            </button>

            {session?.role === 'ADMIN' && (
              <Link
                to="/admin"
                className="btn btn-sm btn-light border d-none d-lg-inline-flex align-items-center gap-1.5 fw-semibold text-dark"
                style={{ borderRadius: '8px', fontSize: '12px', height: '32px' }}
                title="Admin Settings & MTS Decor Profile"
              >
                <ShieldCheck size={13} className="text-success" />
                <span>Admin</span>
              </Link>
            )}

            <div className="workspace-theme-scale d-none d-sm-inline-flex">
              <ThemeToggle />
            </div>

            {/* User Profile Pill */}
            <Link
              to="/profile"
              className="btn btn-sm workspace-user-pill border d-flex align-items-center gap-2 px-2.5"
              style={{ height: '32px' }}
              title="Account Profile & Settings"
            >
              <div
                style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  backgroundColor: '#eff6ff',
                  color: '#2563eb',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '11px',
                  fontWeight: 700
                }}
              >
                {(session.name || 'U').charAt(0).toUpperCase()}
              </div>
              <span className="text-dark fw-semibold d-none d-sm-inline" style={{ fontSize: '12.5px' }}>
                {session.name}
              </span>
            </Link>

            {/* Single Primary Action: + New Project */}
            <button
              type="button"
              className="btn btn-primary btn-sm fw-bold px-2 px-sm-3 py-1.5 shadow-sm d-flex align-items-center gap-1.5 text-nowrap"
              style={{ borderRadius: '8px', fontSize: '12.5px' }}
              onClick={currentFolder ? handleNewProjectInFolder : handleNewProject}
            >
              <Plus size={15} />
              <span className="d-none d-sm-inline">{currentFolder ? `New Sheet in ${currentFolder.name}` : 'New Project'}</span>
              <span className="d-inline d-sm-none">{currentFolder ? '+ Sheet' : '+ Project'}</span>
            </button>

            {/* Logout Button */}
            <button
              type="button"
              className="btn btn-outline-danger btn-sm px-2 py-1.5"
              style={{ borderRadius: '8px' }}
              title="Log out of system"
              onClick={() => { logout(); navigate('/login'); }}
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </nav>

      {/* ── 2. WORKSPACE HEADER & HERO SECTION ── */}
      <div className="workspace-hero-banner border-bottom px-3 px-sm-4 py-3">
        <div style={{ maxWidth: '1440px', margin: '0 auto' }}>
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div>
              <div className="d-flex align-items-center gap-2 mb-1 flex-wrap">
                <h5 className="fw-bold text-dark mb-0" style={{ letterSpacing: '-0.3px' }}>
                  Project Workspace
                </h5>
                <span className="badge bg-primary-subtle text-primary border border-primary-subtle rounded-pill px-2.5 py-0.5 d-inline-flex align-items-center gap-1" style={{ fontSize: '11px' }}>
                  <ShieldCheck size={11} className="text-primary" />
                  Cloud Sync Active
                </span>
                <span className="badge bg-secondary-subtle text-body border rounded-pill px-2.5 py-0.5 d-none d-sm-inline-flex align-items-center gap-1" style={{ fontSize: '11px' }}>
                  <Layers size={11} className="text-primary" />
                  {totalAreasCount} Areas Tracked
                </span>
              </div>
              <div className="text-muted small">
                Welcome back, <strong>{session.name}</strong> &bull; Manage measurement sheets, BOQ estimates, and export archives.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── 3. MAIN WORKSPACE CONTENT ── */}
      <main className="container-fluid py-4 px-3 px-sm-4 flex-grow-1" style={{ maxWidth: '1440px', margin: '0 auto', minHeight: 'calc(100vh - 240px)' }}>

        {/* BENTO KPI DASHBOARD CARDS */}
        <div className="row g-3 mb-4">
          <div className="col-6 col-md-3">
            <div
              className={`workspace-metric-card workspace-metric-card--blue d-flex flex-column justify-content-between ${activeTab === 'all' || activeTab === 'my' || activeTab === 'team' ? 'is-active-kpi' : ''}`}
              style={{ cursor: 'pointer' }}
              onClick={() => setActiveTab('all')}
            >
              <div className="d-flex align-items-start justify-content-between gap-2">
                <div>
                  <div className="workspace-kpi-label">Total Projects</div>
                  <div className="workspace-kpi-value text-dark mt-1">{safeProjects.length}</div>
                </div>
                <div className="workspace-metric-icon workspace-metric-icon--blue">
                  <FileSpreadsheet size={18} />
                </div>
              </div>
              <div className="mt-3">
                <div className="workspace-progress-track mb-1.5">
                  <div
                    className="workspace-progress-fill"
                    style={{
                      width: `${safeProjects.length > 0 ? Math.round((myProjectsAll.length / safeProjects.length) * 100) : 0}%`,
                      background: 'linear-gradient(90deg, #2563eb, #60a5fa)',
                    }}
                  />
                </div>
                <div className="d-flex justify-content-between text-muted" style={{ fontSize: '11px' }}>
                  <span>{myProjectsAll.length} My Sheets</span>
                  <span>{teamProjectsAll.length} Shared</span>
                </div>
              </div>
            </div>
          </div>

          <div className="col-6 col-md-3">
            <div
              className="workspace-metric-card workspace-metric-card--emerald d-flex flex-column justify-content-between"
              style={{ cursor: 'pointer' }}
              onClick={() => { setActiveTab('all'); setSortBy('amount'); }}
              title="Click to sort projects by Billed Value"
            >
              <div className="d-flex align-items-start justify-content-between gap-2">
                <div>
                  <div className="workspace-kpi-label">Billed Value</div>
                  <div className="workspace-kpi-value text-success mt-1">
                    {formatCompactRupees(totalPortfolioValue)}
                  </div>
                </div>
                <div className="workspace-metric-icon workspace-metric-icon--emerald">
                  <IndianRupee size={18} />
                </div>
              </div>
              <div className="mt-3">
                <div className="workspace-progress-track mb-1.5">
                  <div
                    className="workspace-progress-fill"
                    style={{
                      width: `${safeProjects.length > 0 ? Math.max(12, Math.round((billedProjectsCount / safeProjects.length) * 100)) : 0}%`,
                      background: 'linear-gradient(90deg, #059669, #34d399)',
                    }}
                  />
                </div>
                <div className="d-flex justify-content-between text-muted" style={{ fontSize: '11px' }}>
                  <span>{billedProjectsCount} Billed Sheets</span>
                  <span>Avg {formatCompactRupees(avgBilledValue)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="col-6 col-md-3">
            <div
              className="workspace-metric-card workspace-metric-card--indigo d-flex flex-column justify-content-between"
              style={{ cursor: 'pointer' }}
              onClick={() => { setCurrentFolder(null); setActiveTab('all'); }}
            >
              <div className="d-flex align-items-start justify-content-between gap-2">
                <div>
                  <div className="workspace-kpi-label">Sites &amp; Folders</div>
                  <div className="workspace-kpi-value text-primary mt-1">{safeFolders.length}</div>
                </div>
                <div className="workspace-metric-icon workspace-metric-icon--indigo">
                  <FolderOpen size={18} />
                </div>
              </div>
              <div className="mt-3">
                <div className="workspace-progress-track mb-1.5">
                  <div
                    className="workspace-progress-fill"
                    style={{
                      width: `${safeProjects.length > 0 ? Math.min(100, Math.round((folderSheetsTotal / safeProjects.length) * 100)) : 0}%`,
                      background: 'linear-gradient(90deg, #4f46e5, #818cf8)',
                    }}
                  />
                </div>
                <div className="d-flex justify-content-between text-muted" style={{ fontSize: '11px' }}>
                  <span>{folderSheetsTotal} Grouped Sheets</span>
                  <span>{totalAreasCount} Areas</span>
                </div>
              </div>
            </div>
          </div>

          <div className="col-6 col-md-3">
            <div
              className={`workspace-metric-card workspace-metric-card--amber d-flex flex-column justify-content-between ${activeTab === 'excel' || activeTab === 'pdf' ? 'is-active-kpi' : ''}`}
              style={{ cursor: 'pointer' }}
              onClick={() => setActiveTab('excel')}
            >
              <div className="d-flex align-items-start justify-content-between gap-2">
                <div>
                  <div className="workspace-kpi-label">Cloud Archives</div>
                  <div className="workspace-kpi-value text-dark mt-1">{totalArchivesCount}</div>
                </div>
                <div className="workspace-metric-icon workspace-metric-icon--amber">
                  <UploadCloud size={18} />
                </div>
              </div>
              <div className="mt-3">
                <div className="workspace-progress-track mb-1.5">
                  <div
                    className="workspace-progress-fill"
                    style={{
                      width: `${totalArchivesCount > 0 ? Math.round((safeExcelFiles.length / totalArchivesCount) * 100) : 0}%`,
                      background: 'linear-gradient(90deg, #d97706, #fbbf24)',
                    }}
                  />
                </div>
                <div className="d-flex justify-content-between text-muted" style={{ fontSize: '11px' }}>
                  <span>{safeExcelFiles.length} Excel Files</span>
                  <span>{safePdfFiles.length} PDF Docs</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* VIEW FILTER, SEARCH & CONTROLS TOOLBAR */}
        <div className="workspace-filter-bar border rounded-3 p-2 mb-4 d-flex flex-wrap align-items-center justify-content-between gap-2">
          {/* Segmented Filter Pills */}
          <div className="workspace-filter-tabs d-flex align-items-center gap-1 p-1 rounded-2">
            <button
              type="button"
              className={`workspace-tab-btn ${activeTab === 'all' ? 'active' : ''}`}
              onClick={() => setActiveTab('all')}
            >
              <Grid size={13.5} />
              <span>All Projects</span>
              <span className="badge rounded-pill workspace-tab-badge border px-1.5 py-0" style={{ fontSize: '10px' }}>
                {safeProjects.length}
              </span>
            </button>

            <button
              type="button"
              className={`workspace-tab-btn ${activeTab === 'my' ? 'active' : ''}`}
              onClick={() => setActiveTab('my')}
            >
              <User size={13.5} />
              <span>My Sheets</span>
              <span className="badge rounded-pill workspace-tab-badge border px-1.5 py-0" style={{ fontSize: '10px' }}>
                {myProjectsAll.length}
              </span>
            </button>

            <button
              type="button"
              className={`workspace-tab-btn ${activeTab === 'team' ? 'active' : ''}`}
              onClick={() => setActiveTab('team')}
            >
              <Building2 size={13.5} />
              <span>Team Shared</span>
              <span className="badge rounded-pill workspace-tab-badge border px-1.5 py-0" style={{ fontSize: '10px' }}>
                {teamProjectsAll.length}
              </span>
            </button>

            <button
              type="button"
              className={`workspace-tab-btn ${activeTab === 'excel' ? 'active' : ''}`}
              onClick={() => setActiveTab('excel')}
            >
              <FileSpreadsheet size={13.5} className="text-success" />
              <span>Excel</span>
              <span className="badge rounded-pill workspace-tab-badge border px-1.5 py-0" style={{ fontSize: '10px' }}>
                {safeExcelFiles.length}
              </span>
            </button>

            <button
              type="button"
              className={`workspace-tab-btn ${activeTab === 'pdf' ? 'active' : ''}`}
              onClick={() => setActiveTab('pdf')}
            >
              <FileText size={13.5} className="text-danger" />
              <span>PDFs</span>
              <span className="badge rounded-pill workspace-tab-badge border px-1.5 py-0" style={{ fontSize: '10px' }}>
                {safePdfFiles.length}
              </span>
            </button>
          </div>

          {/* Right Side: Search, View Switcher, Sort and Secondary Actions */}
          <div className="d-flex align-items-center gap-2 flex-wrap flex-shrink-0 ms-auto" style={{ minWidth: 0 }}>
            {/* Search Input */}
            <div className="input-group input-group-sm workspace-search-group" style={{ width: 'clamp(170px, 18vw, 250px)' }}>
              <span className="input-group-text border-end-0 text-muted">
                <Search size={13} />
              </span>
              <input
                type="text"
                className="form-control border-start-0 ps-0"
                placeholder="Search projects, client, site..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button className="btn btn-outline-secondary border-start-0" onClick={() => setSearch('')}>
                  <X size={12} />
                </button>
              )}
            </div>

            {/* View Mode Toggle (Grid Cards vs Dense Table) */}
            {(activeTab === 'all' || activeTab === 'my' || activeTab === 'team') && (
              <div className="workspace-view-toggle d-flex align-items-center">
                <button
                  type="button"
                  className={`workspace-view-btn ${viewMode === 'grid' ? 'active' : ''}`}
                  onClick={() => handleToggleViewMode('grid')}
                  title="Grid Cards View"
                >
                  <Grid size={13.5} />
                  <span className="d-none d-lg-inline">Cards</span>
                </button>
                <button
                  type="button"
                  className={`workspace-view-btn ${viewMode === 'table' ? 'active' : ''}`}
                  onClick={() => handleToggleViewMode('table')}
                  title="Dense Table View"
                >
                  <List size={14} />
                  <span className="d-none d-lg-inline">Table</span>
                </button>
              </div>
            )}

            {/* Sort Dropdown */}
            {(activeTab === 'all' || activeTab === 'my' || activeTab === 'team') && (
              <div className="d-flex align-items-center gap-1">
                <select
                  className="workspace-sort-select form-select form-select-sm"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  title="Sort measurement sheets"
                >
                  <option value="updated">Latest Modified</option>
                  <option value="name">Name (A-Z)</option>
                  <option value="amount">Billed Value (High-Low)</option>
                  <option value="areas">Area Scope (Max-Min)</option>
                </select>
              </div>
            )}

            {/* Quick upload excel button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingExcel}
              className="btn btn-sm btn-outline-success fw-bold d-flex align-items-center gap-1"
              style={{ borderRadius: '8px', fontSize: '12px', whiteSpace: 'nowrap', flexShrink: 0 }}
              title="Upload external .xlsx spreadsheet"
            >
              <UploadCloud size={13} />
              <span className="d-none d-sm-inline">Import Excel</span>
            </button>

            {/* Recently Deleted Button */}
            <button
              type="button"
              onClick={() => { setShowDeletedModal(true); fetchDeletedProjects(); }}
              className={`btn btn-sm fw-semibold d-flex align-items-center gap-1 workspace-trash-btn ${deletedProjects.length > 0 ? 'has-items' : ''}`}
              style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
              title="View and Restore Deleted Projects"
            >
              <Trash2 size={13} className={deletedProjects.length > 0 ? 'text-danger' : ''} />
              <span className="d-none d-sm-inline">Trash</span>
              {deletedProjects.length > 0 && (
                <span className="badge bg-danger text-white rounded-pill" style={{ fontSize: '10px', padding: '2px 5px' }}>
                  {deletedProjects.length}
                </span>
              )}
            </button>
          </div>
        </div>


        {/* ── PROJECTS VIEW (FOR 'all', 'my', 'team' TABS) ── */}

        {(activeTab === 'all' || activeTab === 'my' || activeTab === 'team' || activeTab === 'projects') && (
          <>
            {/* ── FOLDER HERO BANNER (When inside a Folder like "Uttam") ── */}
            {currentFolder && (
              <div className="bg-white border rounded-3 p-3 p-md-4 mb-4 shadow-sm" style={{ borderLeft: `5px solid ${currentFolder.color || '#2563eb'}` }}>
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
                  <div>
                    {/* Breadcrumb */}
                    <nav aria-label="breadcrumb" className="mb-2">
                      <ol className="breadcrumb mb-0 extra-small">
                        <li className="breadcrumb-item">
                          <button
                            type="button"
                            className="btn btn-link p-0 text-decoration-none extra-small fw-bold text-primary d-inline-flex align-items-center gap-1"
                            onClick={() => setCurrentFolder(null)}
                          >
                            <ArrowLeft size={12} /> All Projects &amp; Sites
                          </button>
                        </li>
                        <li className="breadcrumb-item active text-dark fw-bold" aria-current="page">
                          {currentFolder.name}
                        </li>
                      </ol>
                    </nav>

                    <div className="d-flex align-items-center gap-2">
                      <h4 className="fw-bold text-dark mb-0 d-flex align-items-center gap-2">
                        <FolderOpen size={22} style={{ color: currentFolder.color || '#2563eb' }} />
                        <span>{currentFolder.name}</span>
                      </h4>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary p-1 rounded-circle"
                        style={{ width: '26px', height: '26px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                        title="Edit Folder Details"
                        onClick={() => { setEditingFolder(currentFolder); setShowFolderModal(true); }}
                      >
                        <SlidersHorizontal size={11} />
                      </button>
                    </div>

                    <div className="text-muted small mt-1 d-flex flex-wrap align-items-center gap-3">
                      {currentFolder.clientName && (
                        <span className="d-inline-flex align-items-center gap-1">
                          <Building2 size={12} className="text-primary" />
                          <span>Client: <strong>{currentFolder.clientName}</strong></span>
                        </span>
                      )}
                      {currentFolder.location && (
                        <span className="d-inline-flex align-items-center gap-1">
                          <MapPin size={12} className="text-danger" />
                          <span>Location: <strong>{currentFolder.location}</strong></span>
                        </span>
                      )}
                      {currentFolder.description && (
                        <span className="text-secondary">{currentFolder.description}</span>
                      )}
                    </div>
                  </div>

                  {/* Folder stats & Action buttons */}
                  <div className="d-flex flex-wrap align-items-center gap-2 w-100 w-md-auto mt-2 mt-md-0">
                    <div className="d-flex align-items-center gap-2 flex-grow-1 flex-md-grow-0 w-100 w-sm-auto">
                      <div className="bg-light border rounded-3 px-3 py-1.5 text-center flex-fill">
                        <div className="text-muted extra-small fw-bold">TOTAL SHEETS</div>
                        <div className="fw-bold text-dark fs-6">{projectsToDisplay.length}</div>
                      </div>

                      <div className="bg-light border rounded-3 px-3 py-1.5 text-center flex-fill">
                        <div className="text-muted extra-small fw-bold">TOTAL BILLED VALUE</div>
                        <div className="fw-bold text-success fs-6">
                          ₹{currentFolderTotalAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                        </div>
                      </div>
                    </div>

                    <div className="d-flex align-items-center gap-2 w-100 w-md-auto mt-1 mt-md-0">
                      <button
                        type="button"
                        className="btn btn-success fw-bold px-3 py-2 shadow-xs d-flex align-items-center justify-content-center gap-2 flex-fill flex-md-grow-0"
                        style={{ borderRadius: '8px', fontSize: '13px' }}
                        title="Share full folder bill summary on WhatsApp"
                        onClick={() => {
                          setWhatsAppTarget({
                            projectName: `${currentFolder.name} (Consolidated Portfolio)`,
                            folderName: currentFolder.name,
                            clientName: currentFolder.clientName,
                            location: currentFolder.location,
                            totalAmount: currentFolderTotalAmount,
                            billNumber: `${projectsToDisplay.length} Sheets / Bills`,
                          });
                          setShowWhatsAppModal(true);
                        }}
                      >
                        <Share2 size={14} />
                        <span>WhatsApp Summary</span>
                      </button>

                      <button
                        type="button"
                        className="btn btn-primary fw-bold px-3 py-2 shadow-xs d-flex align-items-center justify-content-center gap-2 flex-fill flex-md-grow-0 text-nowrap"
                        style={{ borderRadius: '8px', fontSize: '13px' }}
                        onClick={handleNewProjectInFolder}
                      >
                        <Plus size={15} />
                        <span className="d-none d-sm-inline">+ New Sheet in {currentFolder.name}</span>
                        <span className="d-inline d-sm-none">+ New Sheet</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── ROOT VIEW: FOLDERS GRID (When on main dashboard) ── */}
            {!currentFolder && !search && (activeTab === 'all' || activeTab === 'my') && (
              <div className="mb-4">
                <div className="d-flex align-items-center justify-content-between mb-3">
                  <div className="d-flex align-items-center gap-2">
                    <h6 className="fw-bold text-dark mb-0 d-flex align-items-center gap-1.5" style={{ fontSize: '15px' }}>
                      <FolderOpen size={16} className="text-primary" />
                      <span>Project Sites &amp; Folders</span>
                    </h6>
                    <span className="badge bg-primary-subtle text-primary rounded-pill px-2 py-0.5" style={{ fontSize: '11px' }}>
                      {folders.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary fw-bold d-flex align-items-center gap-1.5"
                    style={{ borderRadius: '7px', fontSize: '12px' }}
                    onClick={() => { setEditingFolder(null); setShowFolderModal(true); }}
                  >
                    <FolderPlus size={13} />
                    <span>+ New Folder</span>
                  </button>
                </div>

                {folders.length > 0 ? (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
                      gap: '1.25rem',
                      marginBottom: '2rem'
                    }}
                  >
                    {filteredFolders.map(f => (
                      <FolderCard key={f._id || f.id} folder={f} />
                    ))}
                  </div>
                ) : (
                  <div className="p-3 mb-4 rounded-3 border bg-light d-flex flex-wrap align-items-center justify-content-between gap-3 shadow-2xs">
                    <div className="d-flex align-items-center gap-3">
                      <div className="d-flex align-items-center justify-content-center rounded-3 bg-white border text-primary" style={{ width: '40px', height: '40px' }}>
                        <FolderOpen size={20} />
                      </div>
                      <div>
                        <div className="fw-bold text-dark small">Organize Projects with Folders</div>
                        <div className="text-muted extra-small">
                          Group bills under a site or client (e.g. folder <strong>"Uttam"</strong> with sheets <strong>"Uttam A1"</strong>, <strong>"Uttam A2"</strong>).
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary fw-bold px-3 py-1.5 shadow-2xs d-inline-flex align-items-center gap-1"
                      onClick={() => { setEditingFolder(null); setShowFolderModal(true); }}
                    >
                      <FolderPlus size={13} />
                      <span>Create First Folder</span>
                    </button>
                  </div>
                )}

                {/* Subheading for All Sheets / Projects */}
                <div className="d-flex align-items-center justify-content-between mb-3 pt-2 border-top">
                  <div className="d-flex align-items-center gap-2">
                    <h6 className="fw-bold text-dark mb-0 d-flex align-items-center gap-1.5" style={{ fontSize: '15px' }}>
                      <FileSpreadsheet size={16} className="text-secondary" />
                      <span>{showAllInRoot ? 'All Measurement Sheets' : 'Standalone Measurement Sheets'}</span>
                    </h6>
                    <span className="badge bg-secondary-subtle text-secondary rounded-pill px-2 py-0.5" style={{ fontSize: '11px' }}>
                      {projectsToDisplay.length}
                    </span>
                  </div>

                  <div className="d-flex align-items-center gap-2">
                    {/* Multi-Select Select All Action */}
                    {projectsToDisplay.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-sm btn-link text-decoration-none text-muted p-0 extra-small fw-semibold"
                        onClick={toggleSelectAll}
                      >
                        {selectedProjectIds.length === projectsToDisplay.length && projectsToDisplay.length > 0 ? 'Deselect All' : `Select All (${projectsToDisplay.length})`}
                      </button>
                    )}

                    {folders.length > 0 && !search && (
                      <button
                        type="button"
                        className="btn btn-xs btn-outline-secondary rounded-pill px-2 py-0.5 extra-small"
                        onClick={() => setShowAllInRoot(!showAllInRoot)}
                      >
                        {showAllInRoot ? 'Show Standalone Only' : `Show All Sheets (${safeProjects.length})`}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Folder View: Subheading for Sheets inside this Folder */}
            {currentFolder && (
              <div className="d-flex align-items-center justify-content-between mb-3">
                <div className="d-flex align-items-center gap-2">
                  <h6 className="fw-bold text-dark mb-0 d-flex align-items-center gap-1.5" style={{ fontSize: '15px' }}>
                    <FileSpreadsheet size={16} className="text-primary" />
                    <span>Sheets inside {currentFolder.name}</span>
                  </h6>
                  <span className="badge bg-primary-subtle text-primary rounded-pill px-2 py-0.5" style={{ fontSize: '11px' }}>
                    {projectsToDisplay.length}
                  </span>
                </div>
                {projectsToDisplay.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-sm btn-link text-decoration-none text-muted p-0 extra-small fw-semibold"
                    onClick={toggleSelectAll}
                  >
                    {selectedProjectIds.length === projectsToDisplay.length && projectsToDisplay.length > 0 ? 'Deselect All' : `Select All (${projectsToDisplay.length})`}
                  </button>
                )}
              </div>
            )}

            {loading && (
              <div className="text-center py-5">
                <AppLoader text="LOADING PROJECTS FROM CLOUD..." />
              </div>
            )}

            {error && !loading && (
              <div className="alert alert-danger border-0 text-uppercase fw-semibold shadow-sm">
                <i className="bi bi-exclamation-triangle-fill me-2"></i>{error}
                <button className="btn btn-sm btn-outline-danger ms-3 fw-bold" onClick={fetchProjects}>RETRY</button>
              </div>
            )}

            {!loading && !error && projectsToDisplay.length === 0 && (
              <div className="text-center py-5 my-4 workspace-empty-card border rounded-3 shadow-sm p-4">
                <div className="display-4 mb-3 text-muted opacity-75">
                  <FolderPlus size={44} className="text-primary" />
                </div>
                <h6 className="fw-bold text-dark mb-1">
                  {currentFolder 
                    ? `No sheets in folder "${currentFolder.name}" yet`
                    : search 
                    ? 'No projects match your search' 
                    : 'No projects found in this view'}
                </h6>
                <p className="text-muted small mb-3">
                  {currentFolder
                    ? `Create your first sheet (e.g. ${currentFolder.name} A1) to start tracking measurements.`
                    : search 
                    ? 'Try clearing the search query or checking another tab.' 
                    : 'Create a new project to start taking measurements.'}
                </p>
                {search ? (
                  <button className="btn btn-sm btn-outline-secondary" onClick={() => setSearch('')}>
                    Clear Search
                  </button>
                ) : (
                  <button 
                    className="btn btn-sm btn-primary fw-bold px-3 py-2 shadow-sm d-inline-flex align-items-center gap-1" 
                    onClick={currentFolder ? handleNewProjectInFolder : handleNewProject}
                  >
                    <Plus size={14} />
                    <span>{currentFolder ? `Create Sheet in ${currentFolder.name}` : 'Create First Project'}</span>
                  </button>
                )}
              </div>
            )}

            {!loading && !error && projectsToDisplay.length > 0 && (
              viewMode === 'table' ? (
                <ProjectTableView projectsList={sortedProjects} />
              ) : (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
                    gap: '1.25rem',
                  }}
                >
                  {sortedProjects.map(proj => (
                    <ProjectCard key={proj._id || proj.id} proj={proj} isOwn={proj.ownerUsername === session?.username} />
                  ))}
                </div>
              )
            )}
          </>
        )}

        {/* ── TAB 2: SAVED EXCEL WORKBOOKS VIEW ── */}
        {activeTab === 'excel' && (
          <>
            {loadingExcel && (
              <div className="text-center py-5">
                <AppLoader text="LOADING SAVED EXCEL WORKBOOKS..." />
              </div>
            )}

            {!loadingExcel && safeExcelFiles.length === 0 && (
              <div className="text-center py-5 my-5 workspace-empty-card border rounded-3 shadow-sm p-4">
                <div className="display-1 mb-3 text-success">📊</div>
                <h5 className="fw-bolder text-uppercase text-dark">NO EXCEL FILES SAVED YET</h5>
                <p className="text-muted text-uppercase small mx-auto" style={{ maxWidth: '520px' }}>
                  When you click <strong>EXCEL</strong> export inside any project sheet, the workbook will be automatically saved here in your dashboard. You can also upload any external <strong>.xlsx</strong> file directly.
                </p>
                <div className="d-flex justify-content-center gap-2 mt-3">
                  <button
                    className="btn btn-outline-success fw-bold text-uppercase px-3 shadow-sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <i className="bi bi-upload me-1"></i> UPLOAD EXCEL FILE
                  </button>
                  <button
                    className="btn btn-primary fw-bold text-uppercase px-3 shadow-sm"
                    onClick={() => setActiveTab('all')}
                  >
                    <i className="bi bi-folder2-open me-1"></i> Go to Projects
                  </button>
                </div>
              </div>
            )}

            {!loadingExcel && filteredExcelFiles.length > 0 && (
              <div>
                <div className="d-flex align-items-center justify-content-between mb-3">
                  <h6 className="fw-bolder text-uppercase text-dark mb-0">
                    <span className="badge bg-white text-success border border-success-subtle px-3 py-2 shadow-2xs">
                      SAVED SPREADSHEETS ({filteredExcelFiles.length})
                    </span>
                  </h6>
                  <button
                    className="btn btn-sm btn-outline-secondary extra-small fw-bold text-uppercase bg-white"
                    onClick={fetchExcelFiles}
                  >
                    <i className="bi bi-arrow-clockwise me-1"></i> REFRESH
                  </button>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
                    gap: '1.25rem',
                  }}
                >
                  {excelsToDisplay.map(file => (
                    <ExcelCard key={file._id} file={file} />
                  ))}

                  {/* Upload Dashed Card */}
                  <div
                    className="card h-100 d-flex flex-column align-items-center justify-content-center text-center p-4 workspace-upload-dashed-card"
                    style={{
                      borderRadius: '16px',
                      cursor: 'pointer',
                      minHeight: '220px',
                      border: '2px dashed #86efac',
                      transition: 'all 0.2s ease',
                    }}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <div
                      style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '12px',
                        backgroundColor: 'rgba(22, 163, 74, 0.15)',
                        color: '#16a34a',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: '10px',
                        fontSize: '1.25rem',
                      }}
                    >
                      <i className="bi bi-cloud-arrow-up"></i>
                    </div>
                    <div className="fw-bold text-success text-uppercase small">UPLOAD NEW .XLSX</div>
                    <div className="text-muted extra-small text-uppercase mt-1">Add spreadsheet to cloud</div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* ── TAB 3: SAVED PDF DOCUMENTS VIEW ── */}
        {activeTab === 'pdf' && (
          <>
            {loadingPdf && (
              <div className="text-center py-5">
                <AppLoader text="LOADING SAVED PDF DOCUMENTS..." />
              </div>
            )}

            {!loadingPdf && safePdfFiles.length === 0 && (
              <div className="text-center py-5 my-5 workspace-empty-card border rounded-3 shadow-sm p-4">
                <div className="display-1 mb-3 text-danger">📄</div>
                <h5 className="fw-bolder text-uppercase text-dark">NO PDF DOCUMENTS SAVED YET</h5>
                <p className="text-muted text-uppercase small mx-auto" style={{ maxWidth: '520px' }}>
                  When you open any project sheet, click <strong>PRINT / BROWSER PDF</strong>, and choose <strong>SAVE PDF TO DASHBOARD</strong>, the rendered multi-page PDF will be permanently saved here in your dashboard for quick viewing, printing, and downloading.
                </p>
                <div className="d-flex justify-content-center gap-2 mt-3">
                  <button
                    className="btn btn-primary fw-bold text-uppercase px-3 shadow-sm"
                    onClick={() => setActiveTab('all')}
                  >
                    <i className="bi bi-folder2-open me-1"></i> Go to Projects
                  </button>
                </div>
              </div>
            )}

            {!loadingPdf && filteredPdfFiles.length > 0 && (
              <div>
                <div className="d-flex align-items-center justify-content-between mb-3">
                  <h6 className="fw-bolder text-uppercase text-dark mb-0">
                    <span className="badge bg-white text-danger border border-danger-subtle px-3 py-2 shadow-2xs">
                      SAVED PDF DOCUMENTS ({filteredPdfFiles.length})
                    </span>
                  </h6>
                  <button
                    className="btn btn-sm btn-outline-secondary extra-small fw-bold text-uppercase bg-white"
                    onClick={fetchPdfFiles}
                  >
                    <i className="bi bi-arrow-clockwise me-1"></i> REFRESH
                  </button>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
                    gap: '1.25rem',
                  }}
                >
                  {pdfsToDisplay.map(file => (
                    <PdfCard key={file._id} file={file} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* ── RECENTLY DELETED (TRASH) MODAL ── */}
      {showDeletedModal && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
          style={{
            backgroundColor: 'rgba(8, 10, 20, 0.75)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            zIndex: 9999,
            animation: 'rdpFadeIn 0.22s ease',
          }}
          onClick={() => setShowDeletedModal(false)}
        >
          <style>{`
            @keyframes rdpFadeIn {
              from { opacity: 0; }
              to   { opacity: 1; }
            }
            @keyframes rdpSlideUp {
              from { opacity: 0; transform: translateY(24px) scale(0.97); }
              to   { opacity: 1; transform: translateY(0) scale(1); }
            }
            @keyframes rdpTrashWiggle {
              0%, 100% { transform: rotate(0deg); }
              20%       { transform: rotate(-10deg); }
              40%       { transform: rotate(10deg); }
              60%       { transform: rotate(-6deg); }
              80%       { transform: rotate(6deg); }
            }
            .rdp-modal-card {
              width: 100%;
              max-width: 740px;
              max-height: 88vh;
              display: flex;
              flex-direction: column;
              background: #ffffff;
              border-radius: 20px;
              overflow: hidden;
              box-shadow:
                0 32px 80px rgba(0,0,0,0.28),
                0 8px 24px rgba(0,0,0,0.14),
                0 0 0 1px rgba(255,255,255,0.08);
              animation: rdpSlideUp 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;
            }
            .rdp-header {
              background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #1a0a2e 100%);
              padding: 22px 28px 18px;
              position: relative;
              overflow: hidden;
              flex-shrink: 0;
            }
            .rdp-header::before {
              content: '';
              position: absolute;
              width: 220px; height: 220px;
              border-radius: 50%;
              background: radial-gradient(circle, rgba(239,68,68,0.12) 0%, transparent 70%);
              top: -60px; right: -40px;
              pointer-events: none;
            }
            .rdp-header::after {
              content: '';
              position: absolute;
              width: 140px; height: 140px;
              border-radius: 50%;
              background: radial-gradient(circle, rgba(127,86,217,0.10) 0%, transparent 70%);
              bottom: -40px; left: 40px;
              pointer-events: none;
            }
            .rdp-trash-icon {
              width: 48px; height: 48px;
              border-radius: 14px;
              background: linear-gradient(135deg, rgba(239,68,68,0.2) 0%, rgba(185,28,28,0.25) 100%);
              border: 1px solid rgba(239,68,68,0.3);
              display: flex; align-items: center; justify-content: center;
              font-size: 22px;
              color: #fca5a5;
              animation: rdpTrashWiggle 1.5s ease 0.3s 1;
              flex-shrink: 0;
            }
            .rdp-title {
              font-size: 1.1rem;
              font-weight: 800;
              color: #ffffff;
              letter-spacing: 0.5px;
              margin: 0;
              line-height: 1.2;
            }
            .rdp-subtitle {
              font-size: 0.75rem;
              color: rgba(255,255,255,0.5);
              text-transform: uppercase;
              letter-spacing: 0.8px;
              margin-top: 3px;
            }
            .rdp-count-badge {
              background: rgba(239,68,68,0.18);
              border: 1px solid rgba(239,68,68,0.35);
              color: #fca5a5;
              border-radius: 20px;
              padding: 3px 12px;
              font-size: 0.72rem;
              font-weight: 700;
              letter-spacing: 0.5px;
              text-transform: uppercase;
            }
            .rdp-close-btn {
              width: 36px; height: 36px;
              border-radius: 10px;
              border: 1px solid rgba(255,255,255,0.15);
              background: rgba(255,255,255,0.08);
              color: rgba(255,255,255,0.7);
              display: flex; align-items: center; justify-content: center;
              cursor: pointer;
              transition: all 0.18s ease;
              font-size: 0.95rem;
              flex-shrink: 0;
            }
            .rdp-close-btn:hover {
              background: rgba(255,255,255,0.16);
              border-color: rgba(255,255,255,0.3);
              color: #ffffff;
              transform: scale(1.05);
            }
            .rdp-empty-trash-btn {
              height: 34px;
              padding: 0 14px;
              border-radius: 9px;
              border: 1px solid rgba(239,68,68,0.4);
              background: rgba(239,68,68,0.12);
              color: #fca5a5;
              font-size: 0.72rem;
              font-weight: 700;
              letter-spacing: 0.5px;
              text-transform: uppercase;
              cursor: pointer;
              display: flex; align-items: center; gap: 6px;
              transition: all 0.18s ease;
              flex-shrink: 0;
            }
            .rdp-empty-trash-btn:hover {
              background: rgba(239,68,68,0.22);
              border-color: rgba(239,68,68,0.6);
              transform: translateY(-1px);
            }
            .rdp-body {
              flex: 1;
              overflow-y: auto;
              padding: 24px 28px;
              background: #f8f7ff;
            }
            .rdp-info-banner {
              background: linear-gradient(135deg, #eff6ff 0%, #f0f9ff 100%);
              border: 1px solid #bfdbfe;
              border-radius: 10px;
              padding: 10px 14px;
              font-size: 0.8rem;
              color: #1d4ed8;
              display: flex;
              align-items: center;
              gap: 8px;
              margin-bottom: 20px;
            }
            .rdp-empty-state {
              text-align: center;
              padding: 52px 24px;
              background: white;
              border-radius: 16px;
              border: 1.5px dashed #e0d9ff;
            }
            .rdp-empty-icon {
              width: 80px; height: 80px;
              margin: 0 auto 16px;
              border-radius: 50%;
              background: linear-gradient(135deg, #f3f0ff 0%, #ede9fe 100%);
              display: flex; align-items: center; justify-content: center;
              font-size: 2rem;
              border: 2px solid #e9d5ff;
            }
            .rdp-empty-title {
              font-size: 1rem;
              font-weight: 800;
              color: #1a1a2e;
              text-transform: uppercase;
              letter-spacing: 0.5px;
              margin-bottom: 6px;
            }
            .rdp-empty-sub {
              font-size: 0.78rem;
              color: #7a7a9a;
              text-transform: uppercase;
              letter-spacing: 0.3px;
            }
            .rdp-project-card {
              background: white;
              border: 1.5px solid #ede9fe;
              border-radius: 14px;
              padding: 16px 18px;
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 16px;
              margin-bottom: 10px;
              transition: all 0.2s ease;
              box-shadow: 0 2px 8px rgba(127,86,217,0.05);
            }
            .rdp-project-card:hover {
              border-color: #c4b5fd;
              box-shadow: 0 6px 20px rgba(127,86,217,0.10);
              transform: translateY(-1px);
            }
            .rdp-project-icon {
              width: 40px; height: 40px;
              border-radius: 10px;
              background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%);
              border: 1px solid #fecaca;
              display: flex; align-items: center; justify-content: center;
              color: #ef4444;
              font-size: 1rem;
              flex-shrink: 0;
            }
            .rdp-project-name {
              font-size: 0.92rem;
              font-weight: 800;
              color: #0d0620;
              text-transform: uppercase;
              letter-spacing: 0.3px;
              margin-bottom: 5px;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            }
            .rdp-meta-chip {
              display: inline-flex;
              align-items: center;
              gap: 4px;
              font-size: 0.7rem;
              font-weight: 600;
              letter-spacing: 0.4px;
              text-transform: uppercase;
              padding: 2px 8px;
              border-radius: 6px;
            }
            .rdp-meta-chip.owner {
              background: #f0f9ff;
              color: #0369a1;
              border: 1px solid #bae6fd;
            }
            .rdp-meta-chip.deleted {
              background: #fff1f2;
              color: #be123c;
              border: 1px solid #fecdd3;
            }
            .rdp-restore-btn {
              height: 36px;
              padding: 0 16px;
              border-radius: 9px;
              border: none;
              background: linear-gradient(135deg, #16a34a 0%, #15803d 100%);
              color: white;
              font-size: 0.72rem;
              font-weight: 700;
              letter-spacing: 0.5px;
              text-transform: uppercase;
              cursor: pointer;
              display: flex; align-items: center; gap: 6px;
              transition: all 0.18s ease;
              box-shadow: 0 2px 8px rgba(22,163,74,0.3);
              flex-shrink: 0;
              white-space: nowrap;
            }
            .rdp-restore-btn:hover {
              background: linear-gradient(135deg, #15803d 0%, #166534 100%);
              transform: translateY(-1px);
              box-shadow: 0 4px 14px rgba(22,163,74,0.4);
            }
            .rdp-delete-btn {
              height: 36px;
              padding: 0 14px;
              border-radius: 9px;
              border: 1.5px solid #fca5a5;
              background: #fff1f2;
              color: #dc2626;
              font-size: 0.72rem;
              font-weight: 700;
              letter-spacing: 0.5px;
              text-transform: uppercase;
              cursor: pointer;
              display: flex; align-items: center; gap: 6px;
              transition: all 0.18s ease;
              flex-shrink: 0;
              white-space: nowrap;
            }
            .rdp-delete-btn:hover {
              background: #fee2e2;
              border-color: #f87171;
              transform: translateY(-1px);
              box-shadow: 0 3px 10px rgba(220,38,38,0.15);
            }
            .rdp-footer {
              background: white;
              border-top: 1px solid #ede9fe;
              padding: 14px 28px;
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 12px;
              flex-shrink: 0;
            }
            .rdp-footer-tip {
              font-size: 0.73rem;
              color: #7a7a9a;
              text-transform: uppercase;
              letter-spacing: 0.4px;
              display: flex;
              align-items: center;
              gap: 6px;
            }
            .rdp-close-footer-btn {
              height: 36px;
              padding: 0 20px;
              border-radius: 9px;
              border: 1.5px solid #ddd6fe;
              background: linear-gradient(135deg, #7f56d9 0%, #6941c6 100%);
              color: white;
              font-size: 0.75rem;
              font-weight: 700;
              letter-spacing: 0.5px;
              text-transform: uppercase;
              cursor: pointer;
              transition: all 0.18s ease;
              box-shadow: 0 2px 8px rgba(105,65,198,0.25);
              flex-shrink: 0;
            }
            .rdp-close-footer-btn:hover {
              background: linear-gradient(135deg, #6941c6 0%, #5a35b8 100%);
              transform: translateY(-1px);
              box-shadow: 0 4px 14px rgba(105,65,198,0.35);
            }
            .rdp-loading {
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              padding: 48px 0;
              gap: 12px;
            }
            .rdp-spinner {
              width: 36px; height: 36px;
              border: 3px solid rgba(239,68,68,0.15);
              border-top-color: #ef4444;
              border-radius: 50%;
              animation: spin 0.75s linear infinite;
            }
            @keyframes spin { to { transform: rotate(360deg); } }
          `}</style>

          {/* Modal Card */}
          <div className="rdp-modal-card" onClick={(e) => e.stopPropagation()}>

            {/* ── HEADER ── */}
            <div className="rdp-header">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative', zIndex: 1 }}>
                {/* Left: Icon + Title */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div className="rdp-trash-icon">
                    <i className="bi bi-trash3-fill"></i>
                  </div>
                  <div>
                    <div className="rdp-title">Recently Deleted Projects</div>
                    <div className="rdp-subtitle">Recycle Bin — safely stored until restored or purged</div>
                  </div>
                </div>

                {/* Right: Count badge + buttons */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span className="rdp-count-badge">
                    {deletedProjects.length} {deletedProjects.length !== 1 ? 'Projects' : 'Project'}
                  </span>
                  {deletedProjects.length > 0 && (
                    <button className="rdp-empty-trash-btn" onClick={handleEmptyTrash} title="Permanently remove all deleted projects">
                      <i className="bi bi-trash3"></i>
                      <span className="d-none d-sm-inline">Empty Trash</span>
                    </button>
                  )}
                  <button className="rdp-close-btn" onClick={() => setShowDeletedModal(false)} title="Close">
                    <i className="bi bi-x-lg"></i>
                  </button>
                </div>
              </div>
            </div>

            {/* ── BODY ── */}
            <div className="rdp-body">

              {/* Info banner */}
              <div className="rdp-info-banner">
                <i className="bi bi-shield-check" style={{ fontSize: '1rem', flexShrink: 0 }}></i>
                <span>Deleted projects are safely stored here. Restore anytime or permanently remove them.</span>
              </div>

              {/* Loading state */}
              {loadingDeleted && (
                <div className="rdp-loading">
                  <div className="rdp-spinner"></div>
                  <span style={{ fontSize: '0.78rem', color: '#7a7a9a', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Loading deleted projects...
                  </span>
                </div>
              )}

              {/* Empty state */}
              {!loadingDeleted && deletedProjects.length === 0 && (
                <div className="rdp-empty-state">
                  <div className="rdp-empty-icon">🗑️</div>
                  <div className="rdp-empty-title">Recycle Bin is Empty</div>
                  <div className="rdp-empty-sub">No deleted projects found. Deleted projects will appear here.</div>
                </div>
              )}

              {/* Project list */}
              {!loadingDeleted && deletedProjects.length > 0 && (
                <div>
                  {deletedProjects.map((proj) => {
                    const id = proj._id || proj.id;
                    return (
                      <div key={id} className="rdp-project-card">
                        {/* Left: icon */}
                        <div className="rdp-project-icon">
                          <i className="bi bi-folder-x"></i>
                        </div>

                        {/* Center: info */}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="rdp-project-name" title={proj.name}>
                            {proj.name || 'UNTITLED PROJECT'}
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}>
                            <span className="rdp-meta-chip owner">
                              <i className="bi bi-person-fill"></i>
                              {proj.ownerName || proj.ownerUsername || 'Unknown'}
                            </span>
                            <span className="rdp-meta-chip deleted">
                              <i className="bi bi-clock-history"></i>
                              {proj.deletedAt
                                ? new Date(proj.deletedAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })
                                : 'Recently deleted'}
                            </span>
                          </div>
                        </div>

                        {/* Right: action buttons */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                          <button
                            className="rdp-restore-btn"
                            onClick={() => handleRestoreProject(id)}
                            title="Restore this project"
                          >
                            <i className="bi bi-arrow-counterclockwise"></i>
                            <span>Restore</span>
                          </button>
                          <button
                            className="rdp-delete-btn"
                            onClick={() => handleDeletePermanent(id)}
                            title="Delete permanently (irreversible)"
                          >
                            <i className="bi bi-x-circle-fill"></i>
                            <span className="d-none d-md-inline">Delete Forever</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ── FOOTER ── */}
            <div className="rdp-footer">
              <div className="rdp-footer-tip">
                <i className="bi bi-lightning-charge-fill" style={{ color: '#7f56d9' }}></i>
                Restored projects return immediately to your active workspace.
              </div>
              <button className="rdp-close-footer-btn" onClick={() => setShowDeletedModal(false)}>
                Close
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ── IN-BROWSER EXCEL VIEWER MODAL ── */}
      {(selectedExcelId || viewerInitialFile) && (
        <ExcelViewerModal
          fileId={selectedExcelId}
          initialFile={viewerInitialFile}
          onClose={() => {
            setSelectedExcelId(null);
            setViewerInitialFile(null);
          }}
        />
      )}

      {/* ── IN-BROWSER PDF VIEWER MODAL ── */}
      {(selectedPdfId || pdfViewerInitialFile) && (
        <PdfViewerModal
          fileId={selectedPdfId}
          initialFile={pdfViewerInitialFile}
          onClose={() => {
            setSelectedPdfId(null);
            setPdfViewerInitialFile(null);
          }}
        />
      )}

      {/* ── FOLDER CREATE / EDIT MODAL ── */}
      <FolderModal
        show={showFolderModal}
        folder={editingFolder}
        onClose={() => {
          setShowFolderModal(false);
          setEditingFolder(null);
        }}
        onSave={handleSaveFolder}
      />

      {/* ── MOVE TO FOLDER MODAL ── */}
      <MoveToFolderModal
        show={showMoveModal}
        itemTitle={moveTargetItem?.name || 'Item'}
        currentFolderId={moveTargetItem?.currentFolderId || null}
        folders={folders}
        onClose={() => {
          setShowMoveModal(false);
          setMoveTargetItem(null);
        }}
        onMove={handleMoveItem}
        onCreateNewFolder={() => {
          setEditingFolder(null);
          setShowFolderModal(true);
        }}
      />

      {/* ── WHATSAPP SHARE MODAL ── */}
      <WhatsAppShareModal
        show={showWhatsAppModal}
        onClose={() => {
          setShowWhatsAppModal(false);
          setWhatsAppTarget(null);
        }}
        projectName={whatsAppTarget?.projectName}
        folderName={whatsAppTarget?.folderName}
        clientName={whatsAppTarget?.clientName}
        location={whatsAppTarget?.location}
        billNumber={whatsAppTarget?.billNumber}
        totalAmount={whatsAppTarget?.totalAmount}
        projectId={whatsAppTarget?.projectId}
        clientPhone={whatsAppTarget?.clientPhone}
      />

      {/* ── BATCH MOVE TO FOLDER MODAL ── */}
      <MoveToFolderModal
        show={showBatchMoveModal}
        itemTitle={`${selectedProjectIds.length} Selected Measurement Sheets`}
        currentFolderId={currentFolder?._id || currentFolder?.id || null}
        folders={folders}
        onClose={() => setShowBatchMoveModal(false)}
        onMove={handleBatchMoveProjects}
        onCreateNewFolder={() => {
          setShowBatchMoveModal(false);
          setEditingFolder(null);
          setShowFolderModal(true);
        }}
      />

      {/* ── FLOATING MULTI-SELECT ACTION BAR ── */}
      {selectedProjectIds.length > 0 && (
        <div 
          className="position-fixed bottom-0 start-50 translate-middle-x mb-3 mb-sm-4 px-2.5 px-sm-3 py-1.5 py-sm-2 rounded-pill shadow-lg d-flex align-items-center gap-1.5 gap-sm-2.5 bg-dark text-white border"
          style={{ 
            zIndex: 1070, 
            borderColor: 'rgba(255, 255, 255, 0.25)',
            backdropFilter: 'blur(10px)',
            boxShadow: '0 12px 36px rgba(0, 0, 0, 0.45)',
            animation: 'fadeInUp 0.2s ease-out',
            maxWidth: '94vw',
            width: 'max-content'
          }}
        >
          <div className="d-flex align-items-center gap-1.5 ps-1 ps-sm-2">
            <span className="badge bg-primary rounded-pill px-2 py-0.5 fw-bold" style={{ fontSize: '11px' }}>
              {selectedProjectIds.length}
            </span>
            <span className="fw-semibold small d-none d-sm-inline" style={{ fontSize: '12px' }}>Selected</span>
          </div>

          <div className="vr bg-secondary opacity-50 my-1" style={{ height: '18px' }}></div>

          {/* Move to Folder Button */}
          <button
            type="button"
            className="btn btn-sm btn-primary fw-bold d-flex align-items-center gap-1 px-2 px-sm-3 py-1 shadow-2xs rounded-pill text-nowrap"
            style={{ fontSize: '12px' }}
            onClick={() => setShowBatchMoveModal(true)}
            title="Move all selected sheets into a folder"
          >
            <FolderPlus size={13} />
            <span className="d-none d-sm-inline">Move to Folder</span>
            <span className="d-inline d-sm-none">Move</span>
          </button>

          {/* Remove from Folder (if currently inside a folder) */}
          {currentFolder && (
            <button
              type="button"
              className="btn btn-sm btn-outline-warning fw-semibold d-flex align-items-center gap-1 px-2 px-sm-2.5 py-1 rounded-pill text-nowrap"
              style={{ fontSize: '12px' }}
              onClick={() => handleBatchMoveProjects(null, '')}
              title="Move selected sheets out of this folder to Root"
            >
              <FolderMinus size={13} />
              <span className="d-none d-sm-inline">Remove from Folder</span>
              <span className="d-inline d-sm-none">Remove</span>
            </button>
          )}

          {/* Batch Delete */}
          <button
            type="button"
            className="btn btn-sm btn-outline-danger fw-semibold d-flex align-items-center gap-1 px-2 px-sm-2.5 py-1 rounded-pill text-nowrap"
            style={{ fontSize: '12px' }}
            onClick={handleBatchDeleteSelected}
            title="Move selected sheets to Trash"
          >
            <Trash2 size={13} />
            <span className="d-none d-sm-inline">Delete</span>
          </button>

          {/* Clear selection */}
          <button
            type="button"
            className="btn btn-sm btn-link text-white-50 p-1 ms-0.5 d-flex align-items-center justify-content-center rounded-circle hover-text-white"
            onClick={() => setSelectedProjectIds([])}
            title="Deselect All"
          >
            <X size={15} />
          </button>
        </div>
      )}



      {/* ── CLEAN SAAS FOOTER ── */}
      <footer className="workspace-footer border-top py-3 mt-auto" style={{ backgroundColor: '#ffffff' }}>
        <div className="container-fluid d-flex flex-column flex-sm-row align-items-center justify-content-between gap-2" style={{ maxWidth: '1440px' }}>
          <div className="d-flex align-items-center gap-2 text-muted extra-small">
            <span className="fw-bold text-dark text-uppercase">MTS Decor &bull; MS Pro</span>
            <span>&bull;</span>
            <span>Civil &amp; Interior Contractor Measurement Suite</span>
          </div>
          <div className="d-flex align-items-center gap-3 text-muted extra-small">
            <span className="d-inline-flex align-items-center gap-1.5 text-success fw-medium">
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#10b981', display: 'inline-block' }} />
              MongoDB Atlas Active
            </span>
            <span>&bull;</span>
            <span>&copy; {new Date().getFullYear()} MS PRO. All rights reserved.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
