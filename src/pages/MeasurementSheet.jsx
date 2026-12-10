import { BASE_URL } from '../utils/api';
import React, { useState, useEffect, useRef, useMemo, useCallback, Suspense, lazy } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import Header from '../components/Header';
import QuickStatsBar from '../components/QuickStatsBar';
import AreaBlock from '../components/AreaBlock';
import VerifyModal from '../components/VerifyModal';

const SummaryDashboard = lazy(() => import('../components/SummaryDashboard'));
const PrintSheetView = lazy(() => import('../components/PrintSheetView'));
const QuickMeasureModal = lazy(() => import('../components/QuickMeasureModal'));
const RateMasterModal = lazy(() => import('../components/RateMasterModal'));
const ClientApprovalModal = lazy(() => import('../components/ClientApprovalModal'));
const SiteEngineerReviewModal = lazy(() => import('../components/SiteEngineerReviewModal'));
const SummaryPrintModal = lazy(() => import('../components/SummaryPrintModal'));
const GstInvoiceModal = lazy(() => import('../components/GstInvoiceModal'));
const MailDispatchModal = lazy(() => import('../components/MailDispatchModal'));
const WhatsAppShareModal = lazy(() => import('../components/WhatsAppShareModal'));
const SheetImporterModal = lazy(() => import('../components/SheetImporterModal'));
const AiAuditModal = lazy(() => import('../components/AiAuditModal'));
import { applyRatesToProject, updateCategoryRateInProject } from '../utils/rateMaster';
import { saveRevision } from '../utils/revisionHistory';
import { getSession, logout } from '../utils/auth';
import { calculateProjectGrandTotals, groupAreasIntoPages, calculateSheetPageTotals } from '../utils/calculations';
import { exportToExcel, exportToCsv } from '../utils/exportUtils';
import { createEmptyArea } from '../data/sampleData';
import { getProject, saveProject, revokeClientApproval, duplicateProject, saveExcelFile } from '../utils/storage';
import {
  cacheProjectOffline,
  getCachedProjectOffline,
  enqueueOfflineSave,
  getPendingOfflineSave,
  clearPendingOfflineSave,
  flushOfflineSyncQueue
} from '../utils/offlineSync';
import AppLoader from '../components/AppLoader';
import CommandPaletteModal from '../components/CommandPaletteModal';

export default function MeasurementSheet() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const session = getSession();
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    if (projectId) {
      localStorage.setItem('mts_last_project_id', projectId);
    }
  }, [projectId]);

  const [project, setProject]           = useState(null);
  const [projectData, setProjectData]   = useState(null);
  const [editUnlocked, setEditUnlocked] = useState(false);
  const [showVerify, setShowVerify]     = useState(false);
  const [isPrintView, setIsPrintView]   = useState(false);
  const [printInitialMode, setPrintInitialMode] = useState('full');
  const [showQuickMeasure, setShowQuickMeasure] = useState(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search);
      return p.get('field') === '1' || p.get('field') === 'true';
    }
    return false;
  });
  const [showRateMaster, setShowRateMaster] = useState(false);
  const [showSummaryPrint, setShowSummaryPrint] = useState(false);
  const [showGstInvoice, setShowGstInvoice]     = useState(false);
  const [showClientApproval, setShowClientApproval] = useState(false);
  const [showEngineerReview, setShowEngineerReview] = useState(false);
  const [showMailModal, setShowMailModal]           = useState(false);
  const [showWhatsAppModal, setShowWhatsAppModal]   = useState(false);
  const [showImporterModal, setShowImporterModal]   = useState(false);
  const [showAiAudit, setShowAiAudit]               = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [notFound, setNotFound]         = useState(false);
  const [fetchError, setFetchError]     = useState('');
  const [pageLoading, setPageLoading]   = useState(true);
  const [isSaving, setIsSaving]         = useState(false);
  const [lastSavedAt, setLastSavedAt]   = useState(null);
  const [isOnline, setIsOnline]         = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [hasPendingSync, setHasPendingSync] = useState(false);
  const [syncingOffline, setSyncingOffline] = useState(false);
  const [activeSheetPage, setActiveSheetPage] = useState('ALL');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [sheetDropdownOpen, setSheetDropdownOpen] = useState(false);
  const [sheetSearchQuery, setSheetSearchQuery] = useState('');
  const [clipboardItems, setClipboardItems] = useState([]);
  const fullscreenRef = useRef(null);
  const sheetDropdownRef = useRef(null);

  const pagesList = useMemo(() => groupAreasIntoPages(projectData?.areas || []), [projectData?.areas]);
  const isSinglePageView = activeSheetPage !== 'ALL';
  const currentPage = isSinglePageView
    ? (pagesList.find(p => p.pageNumber === Number(activeSheetPage)) || pagesList[0])
    : null;
  const pageIdx = currentPage
    ? pagesList.findIndex(p => p.pageNumber === currentPage.pageNumber)
    : -1;

  const enterFocusFullscreen = (pageNumber) => {
    setActiveSheetPage(pageNumber);
    setIsFullscreen(true);
    // Try native browser fullscreen on the overlay element
    setTimeout(() => {
      if (fullscreenRef.current && fullscreenRef.current.requestFullscreen) {
        fullscreenRef.current.requestFullscreen().catch(() => {});
      }
    }, 50);
  };

  const exitFocusFullscreen = () => {
    setIsFullscreen(false);
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  };

  // Sync Escape key / native fullscreen exit
  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  // 3-Page Section Switcher: 'info' (Page 1) | 'measurements' (Page 2) | 'summary' (Page 3) | 'all'
  const tabParam = searchParams.get('tab');
  const [activeSection, setActiveSectionState] = useState(tabParam || 'measurements');

  const setActiveSection = (section) => {
    setActiveSectionState(section);
    try {
      setSearchParams(prev => {
        const next = new URLSearchParams(prev);
        next.set('tab', section);
        return next;
      }, { replace: true });
    } catch {}
  };

  useEffect(() => {
    if (tabParam && tabParam !== activeSection) {
      setActiveSectionState(tabParam);
    }
  }, [tabParam]);

  const showToast = (msg) => { setToastMessage(msg); setTimeout(() => setToastMessage(''), 3000); };

  const isDirtyRef = useRef(false);
  const latestDataRef = useRef(null);

  // Undo & Redo History Stacks
  const undoStackRef = useRef([]);
  const redoStackRef = useRef([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const lastSnapshotTimeRef = useRef(0);

  async function fetchProject() {
    try {
      setPageLoading(true);
      setNotFound(false);
      setFetchError('');
      const proj = await getProject(projectId);
      if (!proj) {
        setNotFound(true);
        return;
      }
      setProject(proj);
      const rawData = proj?.data || {};
      const safeData = {
        ...rawData,
        header: rawData.header || {},
        settings: {
          billingMode: false,
          currencySymbol: '₹',
          taxPercent: 0,
          ...(rawData.settings || {})
        },
        areas: Array.isArray(rawData.areas) && rawData.areas.length > 0
          ? rawData.areas
          : [createEmptyArea()],
        engineerQueries: Array.isArray(rawData.engineerQueries) ? rawData.engineerQueries : [],
        clientApproval: rawData.clientApproval || null,
        boqTargets: rawData.boqTargets || {},
      };
      // Cache clean snapshot to IndexedDB for basement offline usage
      cacheProjectOffline(projectId, proj, safeData);

      // ── Local Storage Safety Net: Check for newer local backup ──
      let finalData = safeData;
      try {
        const rawBackup = localStorage.getItem(`mts_local_backup_${projectId}`);
        if (rawBackup) {
          const backup = JSON.parse(rawBackup);
          const serverItemsCount = (safeData.areas || []).reduce((sum, a) => sum + (a.items?.length || 0), 0);
          const backupItemsCount = backup.itemCount || (backup.data?.areas || []).reduce((sum, a) => sum + (a.items?.length || 0), 0);
          const serverTime = proj?.updatedAt ? new Date(proj.updatedAt).getTime() : 0;

          // If local backup has MORE items or was saved more recently by >2s
          if (backup.data && (backupItemsCount > serverItemsCount || (backup.savedAt && backup.savedAt > serverTime + 3000))) {
            console.log(`[Auto-Recovery] Found local backup with ${backupItemsCount} items vs server ${serverItemsCount} items.`);
            // Merge queries so local backup never drops server queries
            const serverQueries = safeData.engineerQueries || [];
            const backupQueries = Array.isArray(backup.data.engineerQueries) ? backup.data.engineerQueries : [];
            const queryMap = new Map();
            [...serverQueries, ...backupQueries].forEach(q => {
              if (q && q.id) queryMap.set(q.id, q);
            });

            // If server has no approval (e.g. revoked), do NOT resurrect old approval from local cache
            const verifiedApproval = safeData.clientApproval || null;
            if (!verifiedApproval && backup.data?.clientApproval) {
              backup.data.clientApproval = null;
              try {
                localStorage.setItem(`mts_local_backup_${projectId}`, JSON.stringify(backup));
              } catch {}
            }

            finalData = {
              ...backup.data,
              engineerQueries: Array.from(queryMap.values()),
              clientApproval: verifiedApproval
            };
            isDirtyRef.current = true; // schedule immediate sync to cloud
            setTimeout(() => {
              showToast(`RESTORED ${backupItemsCount} ITEMS FROM LOCAL BACKUP`);
            }, 500);
          }
        }
      } catch (err) {
        console.warn('Backup recovery check failed', err);
      }

      // If server does not have client approval, ensure local backup is also cleansed of stale approval
      if (!safeData.clientApproval) {
        try {
          const raw = localStorage.getItem(`mts_local_backup_${projectId}`);
          if (raw) {
            const b = JSON.parse(raw);
            if (b?.data?.clientApproval) {
              b.data.clientApproval = null;
              localStorage.setItem(`mts_local_backup_${projectId}`, JSON.stringify(b));
            }
          }
        } catch {}
      }

      // Check IndexedDB pending offline queue too
      const idbPending = await getPendingOfflineSave(projectId);
      if (idbPending?.data && (!finalData?.areas || (idbPending.queuedAt || 0) > (proj?.updatedAt ? new Date(proj.updatedAt).getTime() : 0))) {
        finalData = { ...finalData, ...idbPending.data };
        setHasPendingSync(true);
        isDirtyRef.current = true;
      }

      setProjectData(finalData);
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      if (proj?.updatedAt) setLastSavedAt(new Date(proj.updatedAt));
      if (proj?.ownerUsername === session?.username || session?.role === 'ADMIN') setEditUnlocked(true);
    } catch (err) {
      console.error('Failed to load project:', err);
      const msg = err?.message || '';
      if (msg.includes('NOT FOUND')) {
        setNotFound(true);
      } else if (msg.includes('UNAUTHORIZED') || msg.includes('TOKEN')) {
        logout();
        navigate('/login');
      } else {
        // Offline / Network error fallback: try loading cached project from IndexedDB
        const cached = await getCachedProjectOffline(projectId);
        const pending = await getPendingOfflineSave(projectId);
        const offlineData = pending?.data || cached?.data;
        if (offlineData) {
          setProject(cached?.projectDoc || { _id: projectId, name: offlineData?.header?.projectName || 'OFFLINE SHEET', ownerUsername: session?.username });
          setProjectData(offlineData);
          setEditUnlocked(true);
          if (pending) setHasPendingSync(true);
          showToast('OFFLINE MODE: LOADED FROM DEVICE CACHE');
        } else {
          setFetchError(msg || 'Failed to connect to server');
        }
      }
    } finally {
      setPageLoading(false);
      setTimeout(() => {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      }, 50);
    }
  }

  // Guard: must be logged in & scroll to top
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    if (!session) { navigate('/login'); return; }
    fetchProject();
  }, [projectId]);

  const isOwn = project?.ownerUsername === session?.username;
  const readOnly = !editUnlocked;

  // ── Debounced local storage backup (prevents UI freeze on keystrokes) ──
  useEffect(() => {
    if (!projectId || !projectData || !projectData.areas) return;
    const timer = setTimeout(() => {
      try {
        const payload = {
          projectId,
          savedAt: Date.now(),
          itemCount: (projectData.areas || []).reduce((sum, a) => sum + (a.items?.length || 0), 0),
          data: projectData
        };
        localStorage.setItem(`mts_local_backup_${projectId}`, JSON.stringify(payload));
      } catch (e) {
        console.warn('Local draft storage error', e);
      }
    }, 2000);
    return () => clearTimeout(timer);
  }, [projectId, projectData]);

  // ── Background Polling via authenticated project fetch (Syncs Engineer Queries & Client Sign without tripping portal PIN limiter) ──
  const fetchEngineerQueries = async () => {
    if (!projectId || !session?.token) return;
    try {
      const proj = await getProject(projectId);
      const remoteData = proj?.data;
      if (!remoteData) return;
      const remoteQueries = Array.isArray(remoteData.engineerQueries) ? remoteData.engineerQueries : [];
      const remoteApproval = remoteData.clientApproval || null;
      setProjectData(prev => {
        if (!prev) return prev;
        const queriesChanged = JSON.stringify(prev.engineerQueries || []) !== JSON.stringify(remoteQueries);
        const approvalChanged = JSON.stringify(prev.clientApproval || null) !== JSON.stringify(remoteApproval);
        if (queriesChanged || approvalChanged) {
          const updated = {
            ...prev,
            ...(queriesChanged ? { engineerQueries: remoteQueries } : {}),
            ...(approvalChanged ? { clientApproval: remoteApproval } : {}),
          };
          latestDataRef.current = updated;
          return updated;
        }
        return prev;
      });
    } catch (err) {
      console.warn('Failed to background-refresh portal status', err);
    }
  };

  useEffect(() => {
    if (!projectId) return;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchEngineerQueries();
    }, 15000);
    return () => clearInterval(timer);
  }, [projectId]);

  // ── Cross-tab synchronization via BroadcastChannel ──
  useEffect(() => {
    if (!projectId) return;
    let channel;
    try {
      channel = new BroadcastChannel(`mts_sheet_sync_${projectId}`);
      channel.onmessage = (event) => {
        if (event.data?.type === 'ENGINEER_QUERY_SUBMITTED' && event.data?.query) {
          const newQ = event.data.query;
          setProjectData(prev => {
            if (!prev) return prev;
            const existing = Array.isArray(prev.engineerQueries) ? prev.engineerQueries : [];
            const filtered = existing.filter(q => q.id !== newQ.id);
            const updated = {
              ...prev,
              engineerQueries: [newQ, ...filtered]
            };
            latestDataRef.current = updated;
            return updated;
          });
          showToast(`NEW SITE QUERY FROM ${newQ.engineerName || 'SITE ENGINEER'}`);
        } else if (event.data?.type === 'CLOUD_SAVED' && event.data?.data) {
          setProjectData(prev => {
            if (!prev) return prev;
            const incomingCount = (event.data.data.areas || []).reduce((sum, a) => sum + (a.items?.length || 0), 0);
            const currentCount = (prev.areas || []).reduce((sum, a) => sum + (a.items?.length || 0), 0);
            if (incomingCount >= currentCount && !isDirtyRef.current) {
              latestDataRef.current = event.data.data;
              return event.data.data;
            }
            return prev;
          });
        } else if (event.data?.type === 'APPROVAL_REVOKED') {
          setProjectData(prev => prev ? ({ ...prev, clientApproval: null }) : prev);
          if (latestDataRef.current) latestDataRef.current.clientApproval = null;
          showToast('APPROVAL STAMP REVOKED');
        }
      };
    } catch {}

    return () => {
      if (channel) channel.close();
    };
  }, [projectId]);

  // ── Online / Offline & IndexedDB Auto-Sync Listener ──
  const handleSyncOfflineNow = useCallback(async () => {
    if (syncingOffline) return;
    try {
      setSyncingOffline(true);
      const { synced, remaining } = await flushOfflineSyncQueue(saveProject);
      if (synced > 0) {
        setHasPendingSync(remaining > 0);
        setLastSavedAt(new Date());
        isDirtyRef.current = false;
        showToast(`SYNCED ${synced} OFFLINE UPDATE(S) TO CLOUD`);
      }
    } catch { /* ignore */ } finally {
      setSyncingOffline(false);
    }
  }, [syncingOffline]);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      handleSyncOfflineNow();
    };
    const onOffline = () => {
      setIsOnline(false);
      showToast('OFFLINE BASEMENT MODE ACTIVE — SAVES QUEUED LOCALLY');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [handleSyncOfflineNow]);

  // Auto-save every 2.5 seconds if changes were detected
  useEffect(() => {
    if (readOnly || !projectId) return;

    const interval = setInterval(async () => {
      if (isDirtyRef.current && latestDataRef.current && !isSaving) {
        isDirtyRef.current = false;
        setIsSaving(true);
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          await enqueueOfflineSave(projectId, latestDataRef.current);
          setHasPendingSync(true);
          setIsSaving(false);
          return;
        }
        try {
          await saveProject(projectId, latestDataRef.current);
          await clearPendingOfflineSave(projectId);
          await cacheProjectOffline(projectId, null, latestDataRef.current);
          setHasPendingSync(false);
          setLastSavedAt(new Date());

          // Broadcast to other open tabs of this project
          try {
            const ch = new BroadcastChannel(`mts_sheet_sync_${projectId}`);
            ch.postMessage({ type: 'CLOUD_SAVED', data: latestDataRef.current });
            ch.close();
          } catch {}
        } catch {
          // Queue offline in IndexedDB and re-mark dirty
          await enqueueOfflineSave(projectId, latestDataRef.current);
          setHasPendingSync(true);
          isDirtyRef.current = true;
        } finally {
          setIsSaving(false);
        }
      }
    }, 2500);

    // Save on beforeunload synchronously to localStorage + IndexedDB + keepalive fetch
    const handleBeforeUnload = () => {
      if (isDirtyRef.current && latestDataRef.current) {
        enqueueOfflineSave(projectId, latestDataRef.current);
        try {
          localStorage.setItem(`mts_local_backup_${projectId}`, JSON.stringify({
            projectId,
            savedAt: Date.now(),
            itemCount: (latestDataRef.current.areas || []).reduce((sum, a) => sum + (a.items?.length || 0), 0),
            data: latestDataRef.current
          }));
        } catch {}

        // 2. Keepalive fetch (browser guarantees completion even after page unloads)
        try {
          const token = getSession()?.token || null;
          fetch(`${BASE_URL}/projects/${projectId}`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {})
            },
            body: JSON.stringify({ data: latestDataRef.current }),
            keepalive: true
          }).catch(() => {});
        } catch {}
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      clearInterval(interval);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [projectId, readOnly]);

  // Manual save trigger
  const handleManualSave = async () => {
    if (readOnly) return;
    setIsSaving(true);
    isDirtyRef.current = false;
    const toSave = latestDataRef.current || projectData;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await enqueueOfflineSave(projectId, toSave);
      setHasPendingSync(true);
      setIsSaving(false);
      showToast('SAVED OFFLINE TO DEVICE QUEUE');
      return;
    }
    try {
      await saveProject(projectId, toSave);
      await clearPendingOfflineSave(projectId);
      await cacheProjectOffline(projectId, null, toSave);
      setHasPendingSync(false);
      setLastSavedAt(new Date());
      showToast('PROJECT SAVED TO CLOUD');
    } catch (err) {
      await enqueueOfflineSave(projectId, toSave);
      setHasPendingSync(true);
      isDirtyRef.current = true;
      showToast('SAVED OFFLINE (WILL AUTO-SYNC): ' + (err.message || 'NETWORK OFFLINE'));
    } finally {
      setIsSaving(false);
    }
  };

  const grandTotals = useMemo(() => {
    return calculateProjectGrandTotals(
      projectData?.areas || [],
      projectData?.settings?.billingMode,
      projectData?.settings?.taxPercent
    );
  }, [projectData?.areas, projectData?.settings?.billingMode, projectData?.settings?.taxPercent]);

  const setAndSave = (updater, options = {}) => {
    setProjectData(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;

      // Push snapshot to undo stack if not skipped
      if (!options.skipUndo && prev) {
        const now = Date.now();
        // Record undo snapshot for discrete actions or once every 1500ms of typing
        if (options.immediate || now - lastSnapshotTimeRef.current > 1500) {
          try {
            undoStackRef.current.push(JSON.parse(JSON.stringify(prev)));
            if (undoStackRef.current.length > 20) undoStackRef.current.shift();
            redoStackRef.current = []; // Clear redo stack on new action
            lastSnapshotTimeRef.current = now;
            queueMicrotask(() => {
              setCanUndo(true);
              setCanRedo(false);
            });
          } catch { /* ignore snapshot error */ }
        }
      }

      latestDataRef.current = next;
      isDirtyRef.current = true;
      return next;
    });
  };

  const handleUndo = () => {
    if (undoStackRef.current.length === 0) return;
    const previousState = undoStackRef.current.pop();

    if (latestDataRef.current || projectData) {
      redoStackRef.current.push(JSON.parse(JSON.stringify(latestDataRef.current || projectData)));
      if (redoStackRef.current.length > 40) redoStackRef.current.shift();
    }

    latestDataRef.current = previousState;
    isDirtyRef.current = true;
    lastSnapshotTimeRef.current = 0;
    setProjectData(previousState);

    setCanUndo(undoStackRef.current.length > 0);
    setCanRedo(true);
    showToast('ACTION UNDONE (UNDO)');
  };

  const handleRedo = () => {
    if (redoStackRef.current.length === 0) return;
    const nextState = redoStackRef.current.pop();

    if (latestDataRef.current || projectData) {
      undoStackRef.current.push(JSON.parse(JSON.stringify(latestDataRef.current || projectData)));
      if (undoStackRef.current.length > 40) undoStackRef.current.shift();
    }

    latestDataRef.current = nextState;
    isDirtyRef.current = true;
    lastSnapshotTimeRef.current = 0;
    setProjectData(nextState);

    setCanUndo(true);
    setCanRedo(redoStackRef.current.length > 0);
    showToast('ACTION RESTORED (REDO)');
  };

  // Keyboard Shortcuts: Ctrl+Z / Cmd+Z (Undo), Ctrl+Y / Cmd+Shift+Z / Cmd+Y (Redo), Cmd+K / Ctrl+K (Command Palette)
  useEffect(() => {
    const handleKeyDown = (e) => {
      const modKey = e.ctrlKey || e.metaKey;
      if (!modKey) return;

      const key = e.key.toLowerCase();
      if (key === 'k') {
        e.preventDefault();
        setShowCommandPalette((prev) => !prev);
        return;
      }

      if (readOnly) return;
      if (key === 'z') {
        if (e.shiftKey) {
          // Redo: Ctrl+Shift+Z or Cmd+Shift+Z
          e.preventDefault();
          handleRedo();
        } else {
          // Undo: Ctrl+Z or Cmd+Z
          e.preventDefault();
          handleUndo();
        }
      } else if (key === 'y') {
        // Redo: Ctrl+Y or Cmd+Y
        e.preventDefault();
        handleRedo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [readOnly]);

  const handleUpdateHeader = (newHeader) =>
    setAndSave(prev => ({ ...prev, header: newHeader }));

  const handleToggleBillingMode = (enable, taxPercent) => {
    setAndSave(prev => ({
      ...prev,
      settings: { ...prev.settings, billingMode: enable, taxPercent: taxPercent !== undefined ? taxPercent : (prev.settings?.taxPercent !== undefined ? prev.settings.taxPercent : 0) }
    }));
    showToast(enable ? 'RA BILL MODE ENABLED' : 'MEASUREMENT SHEET MODE ACTIVE');
  };

  const handleAddNewArea = (targetCategory = null, forceNewPage = false) => {
    // Guard: reject event objects or non-string values accidentally passed as targetCategory
    let category = (targetCategory && typeof targetCategory === 'string') ? targetCategory : null;
    let floor = '';
    let flat = '';
    if (projectData.areas?.length > 0) {
      const last = projectData.areas[projectData.areas.length - 1];
      floor = last.floor || '';
      flat = last.flat || '';
      if (!category) {
        category = (typeof last.parentCategory === 'string' && last.parentCategory) ? last.parentCategory : 'Floor Tiles';
      }
    } else if (!category) {
      category = 'Floor Tiles';
    }

    const newArea = createEmptyArea(category);
    newArea.floor = floor;
    newArea.flat = flat;
    if (forceNewPage) {
      newArea.startNewPage = true;
    }
    setAndSave(prev => ({ ...prev, areas: [...(prev.areas || []), newArea] }));
    showToast(forceNewPage ? 'NEW SHEET PAGE CREATED' : 'NEW AREA ADDED');
  };

  const handleAddNewSheetPage = () => {
    handleAddNewArea(null, true);
  };

  const handleAddAreaToPage = (page) => {
    const newArea = createEmptyArea(page?.category || 'Floor Tiles');
    newArea.floor = page.floor || '';
    newArea.flat = page.flat || '';
    newArea.room = '';

    const pageAreaIds = (page.areas || []).map(a => a.id);
    let insertIndex = -1;
    (projectData.areas || []).forEach((a, idx) => {
      if (pageAreaIds.includes(a.id)) {
        insertIndex = idx;
      }
    });

    setAndSave(prev => {
      const currentAreas = [...(prev.areas || [])];
      if (insertIndex >= 0 && insertIndex < currentAreas.length - 1) {
        currentAreas.splice(insertIndex + 1, 0, newArea);
      } else {
        currentAreas.push(newArea);
      }
      return { ...prev, areas: currentAreas };
    });
    showToast(`AREA ADDED TO SHEET PAGE #${page.pageNumber}`);
  };

  const handleUpdateArea = useCallback((areaId, updatedArea) => {
    setAndSave(prev => ({
      ...prev,
      areas: (prev.areas || []).map(a => a.id === areaId ? updatedArea : a)
    }));
  }, []);

  const handleDeleteArea = useCallback((areaId) => {
    setProjectData(current => {
      if ((current?.areas || []).length <= 1) {
        alert('AT LEAST ONE AREA BLOCK IS REQUIRED.');
        return current;
      }
      if (!confirm('DELETE THIS AREA AND ALL ITS MEASUREMENTS?')) return current;
      const nextAreas = (current.areas || []).filter(a => a.id !== areaId);
      const next = { ...current, areas: nextAreas };
      latestDataRef.current = next;
      isDirtyRef.current = true;
      return next;
    });
    showToast('AREA DELETED');
  }, []);

  const handleDuplicateArea = useCallback((areaId) => {
    setProjectData(current => {
      const idx = (current?.areas || []).findIndex(a => a.id === areaId);
      if (idx === -1) return current;
      const orig = current.areas[idx];
      const clone = {
        ...JSON.parse(JSON.stringify(orig)),
        id: `area-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        room: `${orig.room || 'AREA'} (COPY)`,
        items: orig.items.map(item => ({ ...item, id: `item-${Date.now()}-${Math.random().toString(36).substr(2, 5)}` }))
      };
      const newAreas = [...current.areas];
      newAreas.splice(idx + 1, 0, clone);
      const next = { ...current, areas: newAreas };
      latestDataRef.current = next;
      isDirtyRef.current = true;
      return next;
    });
    showToast('AREA DUPLICATED');
  }, []);

  const handleMoveArea = useCallback((areaId, direction) => {
    setProjectData(current => {
      const idx = (current?.areas || []).findIndex(a => a.id === areaId);
      if (idx === -1) return current;
      const targetIdx = idx + direction;
      if (targetIdx < 0 || targetIdx >= current.areas.length) return current;
      const newAreas = [...current.areas];
      [newAreas[idx], newAreas[targetIdx]] = [newAreas[targetIdx], newAreas[idx]];
      const next = { ...current, areas: newAreas };
      latestDataRef.current = next;
      isDirtyRef.current = true;
      return next;
    });
  }, []);

  const handleCopyItems = useCallback((items, sourceLabel = '') => {
    if (!items || !items.length) return;
    setClipboardItems(items);
    showToast(`📋 COPIED ${items.length} ITEM${items.length > 1 ? 'S' : ''}${sourceLabel ? ` (${sourceLabel.toUpperCase()})` : ''}! HOVER BETWEEN ROWS TO PASTE.`);
  }, []);

  const handleClearClipboard = useCallback(() => {
    setClipboardItems([]);
    showToast('CLIPBOARD CLEARED');
  }, []);

  const handleDeleteWholePage = (pageNumber) => {
    const pagesList = groupAreasIntoPages(projectData?.areas || []);
    const page = pagesList.find(p => p.pageNumber === pageNumber);
    if (!page) return;
    const pageAreaIds = (page.areas || []).map(a => a.id);
    const remainingAreas = (projectData.areas || []).filter(a => !pageAreaIds.includes(a.id));
    if (remainingAreas.length === 0) {
      alert('CANNOT DELETE THE ONLY SHEET PAGE. AT LEAST ONE AREA BLOCK IS REQUIRED.');
      return;
    }
    if (!confirm(`DELETE SHEET PAGE #${pageNumber} (${page.category}) AND ALL ${pageAreaIds.length} AREA(S) ON IT?`)) return;
    setAndSave(prev => ({ ...prev, areas: prev.areas.filter(a => !pageAreaIds.includes(a.id)) }));
    setActiveSheetPage('ALL');
    showToast(`SHEET PAGE #${pageNumber} DELETED`);
  };

  const handleResetSheet = () => {
    if (!confirm('CLEAR ALL MEASUREMENTS IN THIS PROJECT?')) return;
    setProjectData(prev => ({ ...prev, areas: [createEmptyArea()] }));
    showToast('SHEET CLEARED');
  };

  const handleApplyRates = (rateMaster, overwriteExisting) => {
    if (!projectData) return;
    const updated = applyRatesToProject(projectData, rateMaster, overwriteExisting);
    const finalProject = {
      ...updated,
      settings: { ...updated.settings, billingMode: true }
    };
    setAndSave(finalProject);
    showToast('STANDARD RATES APPLIED & BILLING MODE ACTIVATED');
  };

  const handleUpdateCategoryRate = (categoryName, newRate, unit) => {
    if (!projectData) return;
    const updated = updateCategoryRateInProject(projectData, categoryName, newRate, unit);
    const finalProject = {
      ...updated,
      settings: { ...updated.settings, billingMode: true }
    };
    setAndSave(finalProject);
    const symbol = projectData.settings?.currencySymbol || '₹';
    showToast(`RATE FOR "${categoryName.toUpperCase()}" UPDATED TO ${symbol}${newRate}`);
  };

  const handleUpdateRaBilling = (raBillingData) => {
    if (!projectData) return;
    const updated = {
      ...projectData,
      raBilling: raBillingData
    };
    setAndSave(updated);
    showToast('RA BILLING PARAMETERS SAVED TO PROJECT');
  };

  const handleUpdateBoqTarget = (boqKey, targetQty) => {
    if (!projectData) return;
    setAndSave(prev => ({
      ...prev,
      boqTargets: {
        ...(prev.boqTargets || {}),
        [boqKey]: targetQty
      }
    }));
    showToast('QUOTED BOQ TARGET UPDATED');
  };

  const handleImportAreas = (importedAreas, sourceLabel) => {
    if (!Array.isArray(importedAreas) || importedAreas.length === 0) return;
    setAndSave(prev => ({
      ...prev,
      areas: [...(prev.areas || []), ...importedAreas]
    }));
    setActiveSection('measurements');
    showToast(`IMPORTED ${importedAreas.length} AREA(S) FROM ${sourceLabel?.toUpperCase() || 'FILE'}`);
  };

  const handleJumpToArea = (areaId) => {
    setActiveSection('measurements');
    setActiveSheetPage('ALL');
    setTimeout(() => {
      const el = document.getElementById(`area-block-${areaId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 120);
  };

  const handleSaveClientApproval = async (approvalData) => {
    if (!projectData) return;
    const updated = {
      ...projectData,
      clientApproval: approvalData
    };
    setProjectData(updated);
    latestDataRef.current = updated;
    isDirtyRef.current = false;
    saveRevision(projectId || 'default', updated, `Client Sign-Off: ${approvalData.signerName}`, approvalData.signerName);
    showToast(`DIGITAL APPROVAL SAVED FOR ${approvalData.signerName.toUpperCase()}`);
    try {
      setIsSaving(true);
      await saveProject(projectId, updated);
      setLastSavedAt(new Date());
    } catch (err) {
      console.warn('Immediate save failed, queueing for autosave:', err);
      isDirtyRef.current = true;
    } finally {
      setIsSaving(false);
    }
  };

  const handleRevokeClientApproval = async () => {
    if (!projectData) return;
    const updated = {
      ...projectData,
      clientApproval: null
    };

    // 1. Immediately update local state and refs
    setProjectData(updated);
    latestDataRef.current = updated;
    isDirtyRef.current = false;

    // 2. Clear from local storage backup immediately so recovery or unload won't revive it
    try {
      const backupKey = `mts_local_backup_${projectId}`;
      const raw = localStorage.getItem(backupKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.data) {
          parsed.data.clientApproval = null;
          localStorage.setItem(backupKey, JSON.stringify(parsed));
        }
      }
    } catch (e) {
      console.warn('Failed to clear clientApproval in local backup', e);
    }

    // 3. Immediately persist revocation to server
    setIsSaving(true);
    try {
      await revokeClientApproval(projectId);
      setLastSavedAt(new Date());
    } catch (err) {
      console.warn('Dedicated revoke endpoint failed, falling back to saveProject:', err);
      try {
        await saveProject(projectId, updated, { revokeApproval: true });
        setLastSavedAt(new Date());
      } catch (saveErr) {
        console.error('Failed to revoke client approval on server:', saveErr);
      }
    } finally {
      setIsSaving(false);
    }

    // 4. Save revision history and show confirmation
    saveRevision(projectId || 'default', updated, 'Client Approval Revoked', session?.name || 'User');
    showToast('CLIENT APPROVAL REVOKED');

    // 5. Broadcast to other tabs
    try {
      const ch = new BroadcastChannel(`mts_sheet_sync_${projectId}`);
      ch.postMessage({ type: 'APPROVAL_REVOKED', projectId });
      ch.close();
    } catch {}
  };

  const handleUpdateSignPortalPin = (pin) => {
    if (!projectData) return;
    const updated = {
      ...projectData,
      signPortalPin: pin || null
    };
    setAndSave(updated);
    if (projectId && !readOnly) {
      saveProject(projectId, updated).then(() => {
        setLastSavedAt(new Date());
        isDirtyRef.current = false;
      }).catch(() => {});
    }
    showToast(pin ? 'SIGN-OFF PORTAL PIN SAVED TO CLOUD' : 'PIN PROTECTION RESET TO DEFAULT');
  };

  const handleUpdateEngineerPin = (pin) => {
    if (!projectData) return;
    const updated = {
      ...projectData,
      engineerPortalPin: pin || null
    };
    setAndSave(updated);
    if (projectId && !readOnly) {
      saveProject(projectId, updated).then(() => {
        setLastSavedAt(new Date());
        isDirtyRef.current = false;
      }).catch(() => {});
    }
    showToast(pin ? 'SITE ENGINEER PASSCODE SAVED TO CLOUD' : 'ENGINEER PASSCODE RESET TO DEFAULT');
  };

  const handleCommitEngineerQuery = (queryId) => {
    if (!projectData) return;
    const queries = projectData.engineerQueries || [];
    const targetQuery = queries.find(q => q.id === queryId);
    if (!targetQuery) return;

    // Deep copy areas
    const updatedAreas = JSON.parse(JSON.stringify(projectData.areas || []));

    (targetQuery.changes || []).forEach(change => {
      const area = updatedAreas.find(a => a.id === change.areaId);
      if (!area) return;
      const item = (area.items || []).find(it => it.id === change.itemId);
      if (!item) return;

      if (change.proposed.length !== undefined && change.proposed.length !== '') item.length = change.proposed.length;
      if (change.proposed.height !== undefined && change.proposed.height !== '') item.height = change.proposed.height;
      if (change.proposed.quantity !== undefined && change.proposed.quantity !== '') item.quantity = change.proposed.quantity;
      if (change.proposed.isLess !== undefined) item.isLess = change.proposed.isLess;
      if (change.proposed.remark) item.remark = change.proposed.remark;
      change.status = 'COMMITTED';
    });

    const committedQuery = { ...targetQuery, status: 'COMMITTED' };

    const updated = {
      ...projectData,
      areas: updatedAreas,
      engineerQueries: queries.map(q => q.id === queryId ? committedQuery : q)
    };

    setAndSave(updated);
    if (projectId && !readOnly) {
      saveProject(projectId, updated).then(() => {
        setLastSavedAt(new Date());
        isDirtyRef.current = false;
      }).catch(() => {});
    }
    showToast('SITE ENGINEER CORRECTIONS COMMITTED TO MEASUREMENT SHEET');
  };

  const handleRejectEngineerQuery = (queryId) => {
    if (!projectData) return;
    const queries = projectData.engineerQueries || [];
    const updated = {
      ...projectData,
      engineerQueries: queries.map(q => q.id === queryId ? { ...q, status: 'REJECTED' } : q)
    };
    setAndSave(updated);
    if (projectId && !readOnly) {
      saveProject(projectId, updated).then(() => {
        setLastSavedAt(new Date());
        isDirtyRef.current = false;
      }).catch(() => {});
    }
    showToast('SITE QUERY REJECTED');
  };

  const handleDuplicateProject = async () => {
    const pId = project?._id || projectId;
    if (!pId) return;

    const currentName = project?.name || projectData?.header?.projectName || 'Project';
    const confirmMsg = `Duplicate this entire project?\n\nThis will create a new separate project file "${currentName} (COPY)" and open it.\n\nYour current project will remain saved and intact.\n\nClick OK to duplicate, or Cancel to stay in this file.`;
    if (!window.confirm(confirmMsg)) return;

    try {
      showToast('SAVING CURRENT FILE & DUPLICATING...');
      // 1. Save pending changes to cloud first
      const toSave = latestDataRef.current || projectData;
      if (toSave) {
        await saveProject(pId, toSave);
      }
      // 2. Duplicate on backend
      const duplicated = await duplicateProject(pId);
      showToast('PROJECT DUPLICATED SUCCESSFULLY');
      if (duplicated && duplicated._id) {
        navigate(`/sheet/${duplicated._id}`);
      }
    } catch (err) {
      alert('DUPLICATE FAILED: ' + err.message);
    }
  };

  const handleExportExcel = async () => {
    try {
      showToast('EXPORTING EXCEL (.XLSX)...');
      const exportResult = await exportToExcel(projectData, projectData.settings?.billingMode);

      // Auto-save generated workbook to user dashboard in database
      if (exportResult && exportResult.base64) {
        try {
          await saveExcelFile({
            projectId: projectData._id || projectId,
            projectName: projectData.header?.projectName || 'MEASUREMENT SHEET',
            fileName: exportResult.fileName,
            fileBase64: exportResult.base64,
            sheetsData: exportResult.sheetsData,
            fileSize: exportResult.fileSize,
            billingMode: Boolean(projectData.settings?.billingMode),
            metadata: exportResult.metadata,
          });
          showToast('EXCEL EXPORTED & SAVED TO DASHBOARD!');
        } catch (saveErr) {
          console.warn('Auto-save excel to cloud failed:', saveErr);
          showToast('EXPORTED TO EXCEL (.XLSX)');
        }
      } else {
        showToast('EXPORTED TO EXCEL (.XLSX)');
      }
    } catch (err) {
      console.error('Export excel error:', err);
      alert('EXPORT FAILED: ' + err.message);
    }
  };

  const handleExportCsv = () => {
    try {
      const csvName = exportToCsv(projectData, projectData.settings?.billingMode);
      showToast(`CSV EXPORTED: ${csvName}`);
    } catch (err) {
      console.error('Export csv error:', err);
      alert('CSV EXPORT FAILED: ' + err.message);
    }
  };

  // ── Render States ───────────────────────────────────────────
  if (!session) return null;

  if (pageLoading) return (
    <div className="d-flex flex-column align-items-center justify-content-center min-vh-100 bg-light">
      <AppLoader text="LOADING PROJECT..." subtext="FETCHING DATA FROM CLOUD" />
    </div>
  );

  if (notFound) return (
    <div className="d-flex flex-column align-items-center justify-content-center min-vh-100 bg-light text-center p-4">
      <div className="display-1 mb-3">🔍</div>
      <h4 className="fw-bolder text-uppercase">PROJECT NOT FOUND</h4>
      <p className="text-muted text-uppercase small">THIS PROJECT MAY HAVE BEEN DELETED.</p>
      <Link to="/projects" className="btn btn-dark fw-bold text-uppercase px-4 mt-2">
        <i className="bi bi-arrow-left me-2"></i> BACK TO PROJECTS
      </Link>
    </div>
  );

  if (fetchError) return (
    <div className="d-flex flex-column align-items-center justify-content-center min-vh-100 bg-light text-center p-4">
      <div className="display-1 mb-3 text-warning">⚠️</div>
      <h4 className="fw-bolder text-uppercase">COULD NOT LOAD PROJECT</h4>
      <p className="text-muted text-uppercase small mb-4">{fetchError}</p>
      <div className="d-flex gap-2">
        <button className="btn btn-primary fw-bold text-uppercase px-4" onClick={fetchProject}>
          <i className="bi bi-arrow-clockwise me-2"></i> RETRY
        </button>
        <Link to="/projects" className="btn btn-outline-dark fw-bold text-uppercase px-4">
          <i className="bi bi-arrow-left me-2"></i> BACK TO PROJECTS
        </Link>
      </div>
    </div>
  );

  if (!projectData) return (
    <div className="d-flex align-items-center justify-content-center min-vh-100 bg-light">
      <AppLoader text="INITIALIZING PROJECT..." />
    </div>
  );

  return (
    <div className="app-container min-vh-100 d-flex flex-column bg-light" style={{ paddingBottom: 'calc(65px + env(safe-area-inset-bottom, 0px))' }}>
      {/* Identity Verify Modal */}
      <VerifyModal
        show={showVerify}
        currentUser={session}
        ownerName={project?.ownerName}
        onVerified={() => { setShowVerify(false); setEditUnlocked(true); showToast('EDIT MODE UNLOCKED'); }}
        onCancel={() => setShowVerify(false)}
      />

      {/* Toast */}
      {toastMessage && (
        <div className="position-fixed bottom-0 end-0 p-3" style={{ zIndex: 9999 }}>
          <div className="toast show text-white bg-dark border-0 shadow-lg px-3 py-2 rounded">
            <div className="d-flex align-items-center gap-2">
              <i className="bi bi-check-circle-fill text-success fs-5"></i>
              <div className="toast-body p-0 small fw-bold text-uppercase">{toastMessage}</div>
            </div>
          </div>
        </div>
      )}

      {/* Top nav bar merged into Header component */}

      {/* OFFLINE / PENDING SYNC BANNER */}
      {(!isOnline || hasPendingSync) && (
        <div className={`py-1.5 px-4 d-flex align-items-center justify-content-between no-print ${!isOnline ? 'bg-dark text-warning' : 'bg-info-subtle text-dark border-bottom'}`} style={{ fontSize: '12px' }}>
          <div className="fw-bold text-uppercase d-flex align-items-center gap-2">
            <i className={`bi ${!isOnline ? 'bi-wifi-off text-warning' : 'bi-cloud-arrow-up-fill text-primary'}`} />
            {!isOnline
              ? 'OFFLINE BASEMENT MODE — MEASUREMENTS ARE SAVED LOCALLY IN DEVICE INDEXEDDB'
              : 'PENDING OFFLINE CHANGES READY TO SYNC TO CLOUD'}
          </div>
          {isOnline && hasPendingSync && (
            <button
              type="button"
              className="btn btn-primary btn-xs fw-bold text-uppercase px-3"
              onClick={handleSyncOfflineNow}
              disabled={syncingOffline}
            >
              {syncingOffline ? 'SYNCING...' : 'SYNC NOW'}
            </button>
          )}
        </div>
      )}

      {/* READ-ONLY BANNER */}
      {readOnly && !isOwn && (
        <div className="bg-warning text-dark py-2 px-4 d-flex align-items-center justify-content-between no-print">
          <div className="fw-bold text-uppercase small">
            <i className="bi bi-eye-fill me-2"></i>
            READ-ONLY MODE — YOU ARE VIEWING <strong>{project?.ownerName?.toUpperCase()}'S</strong> PROJECT.
            UNLOCK TO MAKE CHANGES.
          </div>
          <button
            className="btn btn-dark btn-sm fw-bold text-uppercase"
            onClick={() => setShowVerify(true)}
          >
            <i className="bi bi-unlock-fill me-2"></i>UNLOCK TO EDIT
          </button>
        </div>
      )}

      {/* EDIT UNLOCKED BANNER (other user's project) */}
      {editUnlocked && !isOwn && (
        <div className="bg-success text-white py-1 px-4 d-flex align-items-center justify-content-between no-print" style={{ fontSize: '12px' }}>
          <div className="fw-bold text-uppercase">
            <i className="bi bi-unlock-fill me-2"></i>
            EDIT MODE ACTIVE — EDITING <strong>{project?.ownerName?.toUpperCase()}'S</strong> PROJECT AS <strong>{session.name}</strong>.
          </div>
        </div>
      )}

      {/* Main Header Component */}
      <Header
        headerData={projectData.header}
        onChangeHeader={readOnly ? () => {} : handleUpdateHeader}
        settings={projectData.settings}
        onToggleBillingMode={readOnly ? () => {} : handleToggleBillingMode}
        onResetSheet={readOnly ? () => {} : handleResetSheet}
        onExportExcel={handleExportExcel}
        onExportCsv={handleExportCsv}
        onOpenPrintView={() => {
          if (!isPrintView) {
            setPrintInitialMode(activeSection === 'summary' ? 'summary' : 'full');
          }
          setIsPrintView(!isPrintView);
        }}
        onAddNewArea={readOnly ? () => {} : () => {
          handleAddNewArea();
          setActiveSection('measurements');
        }}
        onOpenQuickMeasure={readOnly ? () => {} : () => setShowQuickMeasure(true)}
        onSave={handleManualSave}
        onUndo={readOnly ? () => {} : handleUndo}
        onRedo={readOnly ? () => {} : handleRedo}
        canUndo={canUndo}
        canRedo={canRedo}
        onDuplicateProject={handleDuplicateProject}
        onOpenRateMaster={() => setShowRateMaster(true)}
        onOpenEngineerReview={() => {
          fetchEngineerQueries();
          setShowEngineerReview(true);
        }}
        pendingEngineerQueriesCount={(projectData?.engineerQueries || []).filter(q => q.status === 'PENDING').length}
        onOpenClientApproval={() => setShowClientApproval(true)}
        clientApproval={projectData?.clientApproval}
        onOpenMailModal={() => setShowMailModal(true)}
        onOpenWhatsAppModal={() => setShowWhatsAppModal(true)}
        onOpenCommandPalette={() => setShowCommandPalette(true)}
        isSaving={isSaving}
        lastSavedAt={lastSavedAt}
        isPrintView={isPrintView}
        readOnly={readOnly}
        activeSection={activeSection}
        onChangeSection={setActiveSection}
        areasCount={projectData?.areas?.length || 0}
        grandTotals={grandTotals}
        showMetadataForm={activeSection === 'info' || activeSection === 'all'}
        session={session}
        isOwn={isOwn}
        ownerName={project?.ownerName}
        onLogout={() => { logout(); navigate('/login'); }}
      />
      {isPrintView ? (
        <Suspense fallback={<AppLoader />}>
          <PrintSheetView
            projectData={projectData}
            projectId={projectId}
            billingMode={projectData.settings?.billingMode}
            currencySymbol={projectData.settings?.currencySymbol}
            onClose={() => setIsPrintView(false)}
            initialViewMode={printInitialMode}
            onUpdateTaxPercent={(newTax) => {
              setAndSave(prev => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  taxPercent: newTax
                }
              }));
            }}
          />
        </Suspense>
      ) : (
        <main className="container-fluid flex-grow-1 px-2 px-md-3 pt-2">

          {/* ══════════════════════════════════════════════════════════ */}
          {/* UNIFIED WORKBOOK COMMAND BAR                               */}
          {/* Seamlessly integrates Section Switcher & Sheet Navigator   */}
          {/* ══════════════════════════════════════════════════════════ */}
          {(() => {
            const isMeasurementsMode = activeSection === 'measurements' || activeSection === 'all';
            const hasMultipleSheets = pagesList.length > 1;

            const currentPageIdx = activeSheetPage === 'ALL'
              ? -1
              : pagesList.findIndex(p => p.pageNumber === Number(activeSheetPage));
            const currentPg = currentPageIdx >= 0 ? pagesList[currentPageIdx] : null;
            const posLabel = activeSheetPage === 'ALL'
              ? 'All Sheets'
              : currentPg ? `P${currentPg.pageNumber}: ${currentPg.category}` : 'Select Sheet';
            const posCounter = activeSheetPage === 'ALL'
              ? `ALL · ${pagesList.length}`
              : `${currentPageIdx + 1} / ${pagesList.length}`;

            const goPrev = () => {
              if (activeSheetPage === 'ALL') { setActiveSheetPage(pagesList[pagesList.length - 1].pageNumber); return; }
              if (currentPageIdx <= 0) { setActiveSheetPage('ALL'); return; }
              setActiveSheetPage(pagesList[currentPageIdx - 1].pageNumber);
            };
            const goNext = () => {
              if (activeSheetPage === 'ALL') { setActiveSheetPage(pagesList[0].pageNumber); return; }
              if (currentPageIdx >= pagesList.length - 1) { setActiveSheetPage('ALL'); return; }
              setActiveSheetPage(pagesList[currentPageIdx + 1].pageNumber);
            };

            const filteredPages = sheetSearchQuery
              ? pagesList.filter(pg => `P${pg.pageNumber} ${pg.category}`.toLowerCase().includes(sheetSearchQuery.toLowerCase()))
              : pagesList;

            return (
              <div
                className="unified-workbook-bar border rounded-3 mb-3 p-2 px-3"
                ref={sheetDropdownRef}
                style={{ position: 'relative' }}
              >
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                  {/* Left Cluster: Section Tabs & Sheet Navigator */}
                  <div className="d-flex flex-wrap align-items-center gap-2 flex-grow-1 flex-md-grow-0">
                    {/* 1. Core Section Switcher Tabs */}
                    <div className="ms-nav-segmented" style={{ touchAction: 'manipulation' }}>
                      <button
                        type="button"
                        className={`ms-nav-seg-btn ${activeSection === 'info' ? 'active' : ''}`}
                        onClick={() => setActiveSection('info')}
                        title="Project Details & Specifications (Page 1)"
                      >
                        <i className="bi bi-card-heading" />
                        <span>1. Info</span>
                      </button>
                      <button
                        type="button"
                        className={`ms-nav-seg-btn ${activeSection === 'measurements' ? 'active' : ''}`}
                        onClick={() => setActiveSection('measurements')}
                        title="Measurement Book & Areas (Page 2)"
                      >
                        <i className="bi bi-grid-3x3" />
                        <span>2. Measurements</span>
                        {(projectData?.areas?.length > 0 || grandTotals?.totalLineItems > 0) && (
                          <span className="ms-nav-seg-count ms-1">
                            {grandTotals?.totalLineItems || projectData?.areas?.length || 0}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        className={`ms-nav-seg-btn ${activeSection === 'summary' ? 'active' : ''}`}
                        onClick={() => setActiveSection('summary')}
                        title="Financial Abstract & Grand Totals (Page 3)"
                      >
                        <i className="bi bi-pie-chart-fill text-warning" />
                        <span>3. Summary</span>
                      </button>
                    </div>

                    {/* 2. Sheet Navigator (Inline when in Measurements mode) */}
                    {isMeasurementsMode && hasMultipleSheets && (
                      <div className="d-flex align-items-center gap-1 ms-sm-1">
                        <div className="vr d-none d-sm-block opacity-25 me-1" style={{ height: '22px' }} />

                        {/* Prev Sheet Arrow */}
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary p-0 d-flex align-items-center justify-content-center"
                          style={{ width: '32px', height: '32px', borderRadius: '7px' }}
                          onClick={goPrev}
                          title="Previous Sheet"
                        >
                          <i className="bi bi-chevron-left" style={{ fontSize: '11px' }} />
                        </button>

                        {/* Current Sheet Dropdown Trigger & Anchored Dropdown Menu */}
                        <div className="position-relative" ref={sheetDropdownRef}>
                          <button
                            type="button"
                            className={`btn btn-sm ${sheetDropdownOpen ? 'btn-primary text-white shadow-xs' : 'btn-light border'} d-flex align-items-center gap-2 px-2.5`}
                            style={{ height: '32px', borderRadius: '7px', minWidth: '150px', maxWidth: '280px' }}
                            onClick={() => { setSheetDropdownOpen(o => !o); setSheetSearchQuery(''); }}
                            title={posLabel}
                          >
                            <i className={`bi ${activeSheetPage === 'ALL' ? 'bi-collection-fill' : 'bi-file-earmark-text-fill'} ${sheetDropdownOpen ? 'text-white' : 'text-primary'}`} style={{ fontSize: '12px' }} />
                            <span className="fw-bold extra-small text-truncate text-start flex-grow-1">
                              {posLabel}
                            </span>
                            <span className={`badge ${sheetDropdownOpen ? 'bg-white text-primary' : 'bg-secondary-subtle text-secondary'} extra-small fw-semibold`} style={{ fontSize: '9.5px' }}>
                              {posCounter}
                            </span>
                            <i className={`bi ${sheetDropdownOpen ? 'bi-chevron-up' : 'bi-chevron-down'} extra-small ${sheetDropdownOpen ? 'text-white' : 'text-muted'}`} />
                          </button>

                          {/* Dropdown Panel Anchored Directly to the Trigger */}
                          {sheetDropdownOpen && (
                            <div
                              className="mts-sheet-dropdown shadow-lg border rounded-3 overflow-hidden position-absolute"
                              style={{
                                top: 'calc(100% + 6px)',
                                left: 0,
                                width: '360px',
                                maxWidth: 'calc(100vw - 32px)',
                                zIndex: 1060
                              }}
                              onClick={e => e.stopPropagation()}
                            >
                              {/* 1. Clean Header */}
                              <div className="mts-sheet-dropdown-hdr p-2.5 px-3 border-bottom d-flex align-items-center justify-content-between">
                                <div className="flex-grow-1 min-w-0 pe-2">
                                  <div className="extra-small fw-bold text-uppercase d-flex align-items-center gap-1" style={{ fontSize: '9.5px', color: 'var(--mts-text-muted)' }}>
                                    <i className="bi bi-file-earmark-spreadsheet text-primary"></i>
                                    <span>Workbook Sheets</span>
                                  </div>
                                  <div className="fw-bold small text-truncate mt-1" style={{ fontSize: '12.5px', color: 'var(--mts-text)' }}>
                                    {posLabel}
                                  </div>
                                </div>
                                <span className="badge bg-primary text-white extra-small fw-bold px-2 py-1">
                                  {posCounter}
                                </span>
                              </div>

                              {/* 2. Search Box if > 4 pages */}
                              {pagesList.length > 4 && (
                                <div className="p-2 border-bottom bg-white">
                                  <div className="input-group input-group-sm">
                                    <span className="input-group-text bg-light border-end-0 text-muted px-2">
                                      <i className="bi bi-search" style={{ fontSize: '11px' }}></i>
                                    </span>
                                    <input
                                      autoFocus
                                      type="text"
                                      className="form-control border-start-0 py-1"
                                      placeholder="Filter sheets by category..."
                                      value={sheetSearchQuery}
                                      onChange={e => setSheetSearchQuery(e.target.value)}
                                      onKeyDown={e => {
                                        if (e.key === 'Escape') { setSheetDropdownOpen(false); setSheetSearchQuery(''); }
                                      }}
                                      style={{ fontSize: '12px' }}
                                    />
                                    {sheetSearchQuery && (
                                      <button
                                        type="button"
                                        className="btn btn-outline-secondary border-start-0 bg-light px-2"
                                        onClick={() => setSheetSearchQuery('')}
                                      >
                                        <i className="bi bi-x-lg" style={{ fontSize: '10px' }}></i>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              )}

                              {/* 3. Sheet Options List */}
                              <div style={{ maxHeight: '250px', overflowY: 'auto' }}>
                                {/* 'All Sheets' View Mode */}
                                {!sheetSearchQuery && (
                                  <>
                                    <button
                                      type="button"
                                      className={`d-flex align-items-center gap-2.5 p-2 px-3 w-100 border-0 text-start transition-all ${
                                        activeSheetPage === 'ALL'
                                          ? 'bg-primary-subtle text-primary fw-bold'
                                          : 'bg-white text-dark'
                                      }`}
                                      style={{
                                        borderLeft: activeSheetPage === 'ALL' ? '3px solid #1e40af' : '3px solid transparent',
                                        cursor: 'pointer'
                                      }}
                                      onClick={() => { setActiveSheetPage('ALL'); setSheetDropdownOpen(false); setSheetSearchQuery(''); }}
                                    >
                                      <div
                                        className="d-flex align-items-center justify-content-center rounded-2 bg-primary text-white flex-shrink-0"
                                        style={{ width: '28px', height: '28px' }}
                                      >
                                        <i className="bi bi-collection-fill" style={{ fontSize: '12px' }}></i>
                                      </div>
                                      <div className="flex-grow-1 min-w-0">
                                        <div className="small fw-bold">All Sheets</div>
                                        <div className="extra-small text-muted">View all {pagesList.length} pages in one sheet</div>
                                      </div>
                                      <span className="badge bg-secondary-subtle text-secondary extra-small fw-semibold">
                                        {pagesList.length} sheets
                                      </span>
                                      {activeSheetPage === 'ALL' && (
                                        <i className="bi bi-check-lg text-primary fw-bold ms-1" style={{ fontSize: '14px' }}></i>
                                      )}
                                    </button>
                                    <div className="border-bottom my-1"></div>
                                  </>
                                )}

                                {/* Empty state */}
                                {filteredPages.length === 0 && (
                                  <div className="text-center py-4 text-muted extra-small">
                                    <i className="bi bi-search d-block mb-1 fs-5 text-secondary"></i>
                                    No sheets matching &quot;{sheetSearchQuery}&quot;
                                  </div>
                                )}

                                {/* Individual Pages */}
                                {filteredPages.map((pg) => {
                                  const isActive = activeSheetPage === pg.pageNumber;
                                  return (
                                    <button
                                      key={pg.pageNumber}
                                      type="button"
                                      className={`d-flex align-items-center gap-2.5 p-2 px-3 w-100 border-0 text-start transition-all ${
                                        isActive
                                          ? 'bg-primary-subtle text-primary fw-bold'
                                          : 'bg-white text-dark'
                                      }`}
                                      style={{
                                        borderLeft: isActive ? '3px solid #1e40af' : '3px solid transparent',
                                        cursor: 'pointer'
                                      }}
                                      onClick={() => { setActiveSheetPage(pg.pageNumber); setSheetDropdownOpen(false); setSheetSearchQuery(''); }}
                                    >
                                      <div
                                        className={`d-flex align-items-center justify-content-center rounded-2 flex-shrink-0 ${
                                          isActive ? 'bg-primary text-white fw-bold' : 'bg-light text-secondary border fw-bold'
                                        }`}
                                        style={{ width: '28px', height: '28px', fontSize: '11px' }}
                                      >
                                        P{pg.pageNumber}
                                      </div>
                                      <div className="flex-grow-1 min-w-0">
                                        <div className="small fw-semibold text-truncate">{pg.category}</div>
                                        <div className="extra-small text-muted">
                                          Sheet {pg.pageNumber} &bull; {pg.areas.length} area{pg.areas.length !== 1 ? 's' : ''}
                                        </div>
                                      </div>
                                      <span className="badge bg-secondary-subtle text-secondary extra-small">
                                        {pg.areas.length}
                                      </span>
                                      {isActive && (
                                        <i className="bi bi-check-lg text-primary fw-bold ms-1" style={{ fontSize: '14px' }}></i>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>

                              {/* 4. Clean Footer */}
                              <div className="p-2 px-3 border-top bg-light d-flex align-items-center justify-content-between">
                                <span className="extra-small text-muted fw-semibold">
                                  <i className="bi bi-layers me-1 text-secondary"></i>
                                  {pagesList.length} Sheets &bull; {projectData?.areas?.length || 0} Areas
                                </span>
                                {!readOnly && (
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-primary extra-small py-1 px-2.5 d-flex align-items-center gap-1 shadow-xs"
                                    onClick={() => { handleAddNewSheetPage(); setSheetDropdownOpen(false); }}
                                  >
                                    <i className="bi bi-plus-lg"></i>
                                    <span>New Sheet</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Next Sheet Arrow */}
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary p-0 d-flex align-items-center justify-content-center"
                          style={{ width: '32px', height: '32px', borderRadius: '7px' }}
                          onClick={goNext}
                          title="Next Sheet"
                        >
                          <i className="bi bi-chevron-right" style={{ fontSize: '11px' }} />
                        </button>

                        {/* + New Sheet */}
                        {!readOnly && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary d-flex align-items-center gap-1 px-2 fw-semibold"
                            style={{ height: '32px', borderRadius: '7px', fontSize: '11.5px' }}
                            onClick={handleAddNewSheetPage}
                            title="Add a new sheet page"
                          >
                            <i className="bi bi-plus-lg" />
                            <span className="d-none d-lg-inline">New Sheet</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Right Cluster: AI Audit, Import Button & Overview Scope Badges */}
                  <div className="d-flex align-items-center gap-2 ms-auto flex-wrap">
                    <button
                      type="button"
                      className="mts-sheet-pill-btn mts-sheet-pill-btn--ai"
                      onClick={() => setShowAiAudit(true)}
                      title="Run Gemini AI Measurement Audit (typos, missing deductions, rate outliers)"
                    >
                      <i className="bi bi-shield-check" />
                      <span>AI Audit</span>
                    </button>
                    {!readOnly && (
                      <button
                        type="button"
                        className="mts-sheet-pill-btn mts-sheet-pill-btn--import"
                        onClick={() => setShowImporterModal(true)}
                        title="Import Excel Sheet (.xlsx) or Extract Dimensions from Architectural Plan via Gemini AI"
                      >
                        <i className="bi bi-file-earmark-arrow-up" />
                        <span>Import Excel / AI Plan</span>
                      </button>
                    )}
                    <span className="mts-sheet-meta-pill">
                      <i className="bi bi-layers text-primary" />
                      <span>{projectData?.areas?.length || 0} Areas</span>
                      <span style={{ opacity: 0.45 }}>&bull;</span>
                      <span>{grandTotals?.totalLineItems || 0} Items</span>
                    </span>
                    {grandTotals?.grandTotalNet > 0 && (
                      <span className="mts-sheet-meta-pill mts-sheet-meta-pill--success">
                        {projectData?.settings?.currencySymbol || '₹'} {grandTotals?.grandTotalNet?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    )}
                  </div>
                </div>

                {/* Click-outside backdrop */}
                {sheetDropdownOpen && (
                  <div
                    style={{ position: 'fixed', inset: 0, zIndex: 1040 }}
                    onClick={() => { setSheetDropdownOpen(false); setSheetSearchQuery(''); }}
                  />
                )}
              </div>
            );
          })()}

          {/* ══════════════════════════════════════════════════════════ */}
          {/* SECTION / PAGE 1: PROJECT DETAILS & QUICK STATS OVERVIEW */}
          {/* ══════════════════════════════════════════════════════════ */}
          {(activeSection === 'info' || activeSection === 'all') && (
            <div className="section-page-info mb-4">
              <QuickStatsBar
                grandTotals={grandTotals}
                billingMode={projectData.settings?.billingMode}
                currencySymbol={projectData.settings?.currencySymbol}
              />


            </div>
          )}

          {/* ══════════════════════════════════════════════════════════ */}
          {/* SECTION / PAGE 2: LOCATION & WORK MEASUREMENT GROUPS     */}
          {/* ══════════════════════════════════════════════════════════ */}
          {(activeSection === 'measurements' || activeSection === 'all') && (
            <div className="areas-container mb-4">






              {/* Section Header when in 'View All' mode */}
              {activeSection === 'all' && (
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3 pb-2 border-bottom">
                  <h5 className="fw-bolder mb-0 d-flex align-items-center gap-2 text-uppercase" style={{ color: 'var(--mts-text)' }}>
                    <i className="bi bi-grid-3x3-gap-fill text-primary"></i>
                    SECTION 2: LOCATION &amp; WORK MEASUREMENTS ({projectData?.areas?.length || 0})
                  </h5>
                  {!readOnly && (
                    <button
                      type="button"
                      className="btn btn-sm btn-primary d-flex align-items-center gap-1 shadow-sm fw-bold text-uppercase px-3"
                      onClick={() => handleAddNewArea()}
                    >
                      <i className="bi bi-plus-lg"></i>
                      <span>ADD AREA</span>
                    </button>
                  )}
                </div>
              )}


                    {/* Mode 1: Single Focused Sheet Page View */}
                    {isSinglePageView && currentPage && (() => {
                      const pageTotals = calculateSheetPageTotals(currentPage);
                      return (
                        <div
                          ref={isFullscreen ? fullscreenRef : null}
                          className={isFullscreen
                            ? 'fullscreen-focus-overlay'
                            : 'single-sheet-page-view mb-4'}
                        >
                          {/* Fullscreen Header Bar */}
                          {isFullscreen && (
                            <div className="fullscreen-focus-header d-flex align-items-center justify-content-between px-4 py-2 bg-dark text-white" style={{ position: 'sticky', top: 0, zIndex: 10 }}>
                              <div className="d-flex align-items-center gap-2">
                                <i className="bi bi-fullscreen text-warning fs-5"></i>
                                <span className="fw-bolder text-uppercase text-white fs-6">
                                  FULLSCREEN — SHEET PAGE #{currentPage.pageNumber}: {currentPage.category}
                                </span>
                                <span className="badge bg-primary-subtle text-primary border border-primary-subtle extra-small ms-2">
                                  {currentPage.areas.length} Area(s)
                                </span>
                              </div>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-light fw-bold text-uppercase d-flex align-items-center gap-1 px-3"
                                onClick={exitFocusFullscreen}
                                title="Exit fullscreen mode (Esc)"
                              >
                                <i className="bi bi-fullscreen-exit"></i> Exit Fullscreen
                              </button>
                            </div>
                          )}
                          <div className={isFullscreen ? 'fullscreen-focus-content p-3 p-md-4' : ''}>

                          {/* Clean Focused Page Header Bar */}
                          {pagesList.length > 1 && (
                            <div className="mts-page-banner mb-3">
                              <div className="d-flex align-items-center gap-2 flex-wrap">
                                <span className="mts-page-badge">
                                  PAGE #{currentPage.pageNumber} OF {pagesList.length}
                                </span>
                                <span className="mts-page-title">
                                  {currentPage.category}
                                </span>
                                <span className="mts-page-count">
                                  {currentPage.areas.length} Area{currentPage.areas.length !== 1 ? 's' : ''}
                                </span>
                              </div>
                              <div className="d-flex align-items-center gap-2 flex-wrap">
                                <span className="sheet-page-total-pill">
                                  <span>PAGE TOTAL: <strong>{pageTotals.netQty}</strong> {pageTotals.dominantUnit}</span>
                                </span>
                                {!readOnly && (
                                  <button
                                    type="button"
                                    className="mts-sheet-pill-btn mts-sheet-pill-btn--primary"
                                    onClick={() => handleAddAreaToPage(currentPage)}
                                    title="Add another area to this sheet page"
                                  >
                                    <i className="bi bi-plus-lg" />
                                    <span>Area</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Render only areas on this sheet page */}
                          {currentPage.areas.map((area) => {
                            const originalIndex = (projectData?.areas || []).findIndex(a => a.id === area.id);
                            return (
                              <AreaBlock
                                key={area.id}
                                area={area}
                                index={originalIndex >= 0 ? originalIndex : 0}
                                sheetPageNumber={currentPage.pageNumber}
                                totalAreas={projectData?.areas?.length || 1}
                                billingMode={projectData?.settings?.billingMode}
                                currencySymbol={projectData?.settings?.currencySymbol}
                                onChangeArea={readOnly ? () => {} : handleUpdateArea}
                                onDeleteArea={readOnly ? () => {} : handleDeleteArea}
                                onDeleteWholePage={readOnly ? () => {} : handleDeleteWholePage}
                                onDuplicateArea={readOnly ? () => {} : handleDuplicateArea}
                                onMoveArea={readOnly ? () => {} : handleMoveArea}
                                readOnly={readOnly}
                                clipboardItems={clipboardItems}
                                onCopyItems={handleCopyItems}
                                onClearClipboard={handleClearClipboard}
                              />
                            );
                          })}

                          {/* Page Bottom Navigation */}
                          <div className="d-flex justify-content-between align-items-center my-3 p-3 xls-page-nav border rounded shadow-sm">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary fw-bold text-uppercase"
                              disabled={pageIdx <= 0}
                              onClick={() => {
                                if (pageIdx > 0) setActiveSheetPage(pagesList[pageIdx - 1].pageNumber);
                              }}
                            >
                              &larr; Previous Page (#{pagesList[pageIdx - 1]?.pageNumber})
                            </button>

                            <div className="text-center">
                              <span className="badge bg-dark text-white px-3 py-2 text-uppercase fw-bold">
                                Page {currentPage.pageNumber} of {pagesList.length}
                              </span>
                              <div className="text-muted extra-small mt-1">
                                {currentPage.areas.length} Area(s) on this page
                              </div>
                            </div>

                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary fw-bold text-uppercase"
                              disabled={pageIdx >= pagesList.length - 1}
                              onClick={() => {
                                if (pageIdx < pagesList.length - 1) setActiveSheetPage(pagesList[pageIdx + 1].pageNumber);
                              }}
                            >
                              Next Page (#{pagesList[pageIdx + 1]?.pageNumber}) &rarr;
                            </button>
                          </div>
                          {/* Bottom Exit Fullscreen Bar */}
                          {isFullscreen && (
                            <div className="d-flex justify-content-center py-3 bg-dark border-top border-secondary">
                              <button
                                type="button"
                                className="btn btn-outline-light fw-bold text-uppercase d-flex align-items-center gap-2 px-4"
                                onClick={exitFocusFullscreen}
                              >
                                <i className="bi bi-fullscreen-exit"></i> Exit Fullscreen Mode
                              </button>
                            </div>
                          )}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Mode 2: View All Pages Sequentially */}
                    {!isSinglePageView && (
                      <div className="all-sheet-pages-view mb-4">
                        {pagesList.map((pg) => {
                          const pageTotals = calculateSheetPageTotals(pg);
                          return (
                            <div key={pg.pageNumber} className="sheet-page-section-block mb-4">
                              {/* Executive Page Divider */}
                              {pagesList.length > 1 && (
                                <div className="mts-page-banner mb-3">
                                  <div className="d-flex align-items-center gap-2 flex-wrap">
                                    <span className="mts-page-badge">
                                      PAGE #{pg.pageNumber}
                                    </span>
                                    <span className="mts-page-title">
                                      {pg.category}
                                    </span>
                                    <span className="mts-page-count">
                                      {pg.areas.length} Area{pg.areas.length !== 1 ? 's' : ''}
                                    </span>
                                  </div>
                                  <div className="d-flex align-items-center gap-2 flex-wrap">
                                    <span className="sheet-page-total-pill">
                                      <span>PAGE TOTAL: <strong>{pageTotals.netQty}</strong> {pageTotals.dominantUnit}</span>
                                    </span>
                                    {!readOnly && (
                                      <button
                                        type="button"
                                        className="mts-sheet-pill-btn mts-sheet-pill-btn--primary"
                                        onClick={() => handleAddAreaToPage(pg)}
                                        title="Add area to this page"
                                      >
                                        <i className="bi bi-plus-lg" />
                                        <span>Area</span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              )}

                              {/* Areas in this Page */}
                              <div className="sheet-page-body">
                                {(pg.areas || []).map((area) => {
                                  const originalIndex = (projectData?.areas || []).findIndex(a => a.id === area.id);
                                  return (
                                    <AreaBlock
                                      key={area.id}
                                      area={area}
                                      index={originalIndex >= 0 ? originalIndex : 0}
                                      sheetPageNumber={pg.pageNumber}
                                      totalAreas={projectData?.areas?.length || 1}
                                      billingMode={projectData?.settings?.billingMode}
                                      currencySymbol={projectData?.settings?.currencySymbol}
                                      onChangeArea={readOnly ? () => {} : handleUpdateArea}
                                      onDeleteArea={readOnly ? () => {} : handleDeleteArea}
                                      onDuplicateArea={readOnly ? () => {} : handleDuplicateArea}
                                      onMoveArea={readOnly ? () => {} : handleMoveArea}
                                      readOnly={readOnly}
                                      clipboardItems={clipboardItems}
                                      onCopyItems={handleCopyItems}
                                      onClearClipboard={handleClearClipboard}
                                    />
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

               {/* Clean Enterprise Bottom Status Bar */}
              {activeSection === 'measurements' && (
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3 pt-2 border-top text-muted small">
                  <div className="d-flex align-items-center gap-2">
                    {!readOnly && (
                      <>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary px-3 py-1.5 fw-bold extra-small text-uppercase shadow-2xs d-inline-flex align-items-center gap-1.5"
                          onClick={() => handleAddNewArea()}
                          style={{ borderRadius: '6px' }}
                        >
                          <i className="bi bi-plus-lg" />
                          <span>Add Area</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary px-2.5 py-1.5 fw-bold extra-small text-uppercase d-inline-flex align-items-center gap-1.5"
                          onClick={handleAddNewSheetPage}
                          style={{ borderRadius: '6px' }}
                        >
                          <i className="bi bi-file-earmark-plus" />
                          <span>+ New Sheet Page</span>
                        </button>
                      </>
                    )}
                    <span className="ms-2 extra-small text-secondary fw-semibold">
                      {projectData?.areas?.length || 0} Areas &bull; {grandTotals?.totalLineItems || 0} Line Items
                    </span>
                  </div>

                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary px-3 py-1.5 fw-bold extra-small text-uppercase d-inline-flex align-items-center gap-1.5"
                    onClick={() => setActiveSection('summary')}
                    style={{ borderRadius: '6px' }}
                  >
                    <span>View Summary Abstract (Page 3)</span>
                    <i className="bi bi-arrow-right" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════ */}
          {/* SECTION / PAGE 3: EXECUTIVE SUMMARY DASHBOARD & ROLL-UP  */}
          {/* ══════════════════════════════════════════════════════════ */}
          {(activeSection === 'summary' || activeSection === 'all') && (
            <div className="summary-section-container mb-4">
              <Suspense fallback={<AppLoader />}>
                <SummaryDashboard
                  grandTotals={grandTotals}
                  billingMode={projectData.settings?.billingMode}
                  currencySymbol={projectData.settings?.currencySymbol}
                  projectData={projectData}
                  onUpdateCategoryRate={handleUpdateCategoryRate}
                  onOpenRateMaster={() => setShowRateMaster(true)}
                  onOpenSummaryPrint={() => {
                    setPrintInitialMode('summary');
                    setIsPrintView(true);
                  }}
                  onOpenGstInvoice={() => setShowGstInvoice(true)}
                  onUpdateRaBilling={handleUpdateRaBilling}
                  onUpdateBoqTarget={readOnly ? null : handleUpdateBoqTarget}
                  onOpenAiAudit={() => setShowAiAudit(true)}
                />
              </Suspense>
            </div>
          )}
        </main>
      )}

      {/* Mobile Sticky Bottom Bar */}
      {/* Mobile Sticky Bottom Bar */}
      {!isPrintView && (
        <div className="mobile-sticky-bar d-flex align-items-center justify-content-between gap-2 shadow">
          {/* Quick Page Jump on Mobile */}
          <div className="btn-group btn-group-sm" role="group">
            <button
              type="button"
              className={`btn btn-sm ${activeSection === 'info' ? 'btn-primary' : 'btn-dark'} px-2 py-1 extra-small fw-bold`}
              onClick={() => setActiveSection('info')}
              title="Page 1: Project Details"
            >
              1:INFO
            </button>
            <button
              type="button"
              className={`btn btn-sm ${activeSection === 'measurements' ? 'btn-primary' : 'btn-dark'} px-2 py-1 extra-small fw-bold`}
              onClick={() => setActiveSection('measurements')}
              title="Page 2: Measurements"
            >
              2:SHEET
            </button>
            <button
              type="button"
              className={`btn btn-sm ${activeSection === 'summary' ? 'btn-primary' : 'btn-dark'} px-2 py-1 extra-small fw-bold`}
              onClick={() => setActiveSection('summary')}
              title="Page 3: Summary"
            >
              3:SUMM
            </button>
          </div>

          {!readOnly && (
            <div className="d-flex gap-1">
              <button
                type="button"
                className="btn btn-sm btn-warning text-dark fw-bold text-uppercase px-2 py-1 extra-small"
                onClick={() => setShowQuickMeasure(true)}
              >
                <i className="bi bi-phone-fill me-1"></i>FIELD
              </button>
              <button
                type="button"
                className="btn btn-sm btn-primary fw-bold text-uppercase px-2 py-1 extra-small"
                onClick={() => {
                  handleAddNewArea();
                  setActiveSection('measurements');
                }}
              >
                <i className="bi bi-plus-circle-fill me-1"></i>AREA
              </button>
              <button
                type="button"
                className="btn btn-sm btn-success fw-bold text-uppercase px-2 py-1 extra-small"
                onClick={handleManualSave}
                disabled={isSaving}
              >
                {isSaving ? (
                  <span className="spinner-border spinner-border-sm" role="status"></span>
                ) : (
                  <><i className="bi bi-cloud-arrow-up-fill me-1"></i>SAVE</>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Lazy-Loaded Modals (mounted only when opened) */}
      <Suspense fallback={null}>
        {showQuickMeasure && (
          <QuickMeasureModal
            show={showQuickMeasure}
            onClose={() => setShowQuickMeasure(false)}
            projectData={projectData}
            onUpdateProjectData={setAndSave}
            projectName={projectData?.header?.projectName || project?.name}
            onOpenPrintView={() => { setShowQuickMeasure(false); setIsPrintView(true); }}
          />
        )}

        {showRateMaster && (
          <RateMasterModal
            show={showRateMaster}
            onClose={() => setShowRateMaster(false)}
            currencySymbol={projectData?.settings?.currencySymbol || '₹'}
            onApplyRates={handleApplyRates}
          />
        )}

        {showClientApproval && (
          <ClientApprovalModal
            show={showClientApproval}
            onClose={() => setShowClientApproval(false)}
            approvalData={projectData?.clientApproval}
            projectId={projectId || 'default'}
            projectData={projectData}
            onSaveApproval={handleSaveClientApproval}
            onRevokeApproval={handleRevokeClientApproval}
            onUpdatePin={handleUpdateSignPortalPin}
          />
        )}

        {showEngineerReview && (
          <SiteEngineerReviewModal
            show={showEngineerReview}
            onClose={() => setShowEngineerReview(false)}
            projectId={projectId || 'default'}
            projectData={projectData}
            onCommitQuery={handleCommitEngineerQuery}
            onRejectQuery={handleRejectEngineerQuery}
            onRefresh={fetchEngineerQueries}
            onUpdateEngineerPin={handleUpdateEngineerPin}
          />
        )}

        {showSummaryPrint && (
          <SummaryPrintModal
            show={showSummaryPrint}
            onClose={() => setShowSummaryPrint(false)}
            projectData={projectData}
            grandTotals={grandTotals}
            billingMode={projectData?.settings?.billingMode}
            currencySymbol={projectData?.settings?.currencySymbol || '₹'}
            raBilling={projectData?.raBilling || projectData?.data?.raBilling}
          />
        )}

        {showGstInvoice && (
          <GstInvoiceModal
            show={showGstInvoice}
            onClose={() => setShowGstInvoice(false)}
            projectData={projectData}
            grandTotals={grandTotals}
            currencySymbol={projectData?.settings?.currencySymbol || '₹'}
          />
        )}

        {showMailModal && (
          <MailDispatchModal
            show={showMailModal}
            onClose={() => setShowMailModal(false)}
            projectId={projectId}
            projectName={projectData?.header?.projectName || project?.name}
            clientName={projectData?.header?.clientName || projectData?.clientApproval?.signerName || project?.clientName}
            clientEmail={projectData?.header?.clientEmail || projectData?.clientApproval?.clientEmail || project?.clientEmail}
            billAmount={grandTotals?.grandTotal || grandTotals?.raBillTotal || ''}
            onSuccess={() => showToast('BILL DISPATCHED VIA EMAIL!')}
          />
        )}

        {showWhatsAppModal && (
          <WhatsAppShareModal
            show={showWhatsAppModal}
            onClose={() => setShowWhatsAppModal(false)}
            projectId={projectId}
            projectName={projectData?.header?.projectName || project?.name}
            folderName={projectData?.header?.folderName || project?.folderName || ''}
            clientName={projectData?.header?.clientName || projectData?.clientApproval?.signerName || project?.clientName}
            location={projectData?.header?.location || projectData?.header?.siteAddress || project?.location}
            billNumber={projectData?.raBilling?.raBillNumber || 'Final Abstract'}
            totalAmount={grandTotals?.grandTotalPayable || grandTotals?.totalNetAmount || 0}
            clientPhone={projectData?.header?.clientPhone || ''}
          />
        )}

        {showImporterModal && (
          <SheetImporterModal
            show={showImporterModal}
            onClose={() => setShowImporterModal(false)}
            onImportAreas={handleImportAreas}
          />
        )}

        {showAiAudit && (
          <AiAuditModal
            show={showAiAudit}
            onClose={() => setShowAiAudit(false)}
            projectName={projectData?.header?.projectName || project?.name}
            billingMode={Boolean(projectData?.settings?.billingMode)}
            areas={projectData?.areas || []}
            onJumpToArea={handleJumpToArea}
          />
        )}
      </Suspense>

      <CommandPaletteModal
        show={showCommandPalette}
        onClose={() => setShowCommandPalette(false)}
        pagesList={pagesList}
        onSelectPage={(pgNum) => {
          setActiveSection('measurements');
          setActiveSheetPage(pgNum);
        }}
        actions={[
          { id: 'act-save', group: 'Quick Actions', title: 'Save Project to Cloud', subtitle: 'Sync all measurements immediately', icon: 'bi-cloud-check-fill', run: handleManualSave },
          { id: 'act-all-sheets', group: 'Navigation', title: 'View All Sheet Pages', subtitle: 'Show every category sequentially', icon: 'bi-collection-fill', run: () => { setActiveSection('measurements'); setActiveSheetPage('ALL'); } },
          { id: 'act-info', group: 'Navigation', title: '1. Project Info & Metadata', subtitle: 'Contractor, project, sheet & client details', icon: 'bi-card-heading', run: () => setActiveSection('info') },
          { id: 'act-summary', group: 'Navigation', title: '3. Summary & RA Bill Abstract', subtitle: 'Category roll-up, unit rates & taxes', icon: 'bi-pie-chart-fill', run: () => setActiveSection('summary') },
          !readOnly && { id: 'act-add-area', group: 'Quick Actions', title: 'Add New Area Block', subtitle: 'Insert a new room / measurement section', icon: 'bi-plus-square-fill', run: () => { handleAddNewArea(); setActiveSection('measurements'); } },
          { id: 'act-print', group: 'Export & Dispatch', title: 'Open Print / PDF View', subtitle: 'Full book, category filter, or abstract', icon: 'bi-printer-fill', run: () => { setPrintInitialMode(activeSection === 'summary' ? 'summary' : 'full'); setIsPrintView(true); } },
          { id: 'act-excel', group: 'Export & Dispatch', title: 'Export Structured Excel (.xlsx)', subtitle: 'Measurement Sheet + Summary Roll-Up', icon: 'bi-file-earmark-excel-fill', run: handleExportExcel },
          { id: 'act-csv', group: 'Export & Dispatch', title: 'Export Structured CSV (.csv)', subtitle: 'Clean spreadsheet-compatible CSV', icon: 'bi-filetype-csv', run: handleExportCsv },
          { id: 'act-mail', group: 'Export & Dispatch', title: 'Dispatch Email to Client', subtitle: 'Send PDF bill & letterhead email', icon: 'bi-envelope-paper-fill', run: () => setShowMailModal(true) },
          { id: 'act-wa', group: 'Export & Dispatch', title: 'Send via WhatsApp', subtitle: 'Formatted summary & portal link', icon: 'bi-whatsapp', run: () => setShowWhatsAppModal(true) },
          { id: 'act-audit', group: 'Review & Tools', title: 'Run Gemini AI Audit', subtitle: 'Detect decimal typos & missing deductions', icon: 'bi-shield-check', run: () => setShowAiAudit(true) },
          { id: 'act-ratemaster', group: 'Review & Tools', title: 'Open Contractor Rate Master', subtitle: 'Manage standard work rates', icon: 'bi-cash-coin', run: () => setShowRateMaster(true) },
          { id: 'act-eng', group: 'Review & Tools', title: 'Site Engineer Review & Queries', subtitle: 'Inspect field engineer corrections', icon: 'bi-person-badge-fill', run: () => { fetchEngineerQueries(); setShowEngineerReview(true); } },
          { id: 'act-approval', group: 'Review & Tools', title: 'Client Digital Sign-Off', subtitle: 'Manage client signature & verification link', icon: 'bi-patch-check-fill', run: () => setShowClientApproval(true) },
          !readOnly && { id: 'act-field', group: 'Review & Tools', title: 'Open Field Keypad Mode', subtitle: 'Large tape-friendly mobile entry', icon: 'bi-phone-fill', run: () => setShowQuickMeasure(true) },
        ]}
      />

      {/* ── MOBILE FLOATING ACTION DOCK (Visible on Mobile Screens) ── */}
      {!isPrintView && (
        <div className="ms-mobile-dock d-flex d-md-none no-print">
          {/* Quick Field Mode Keypad Button */}
          <button
            type="button"
            className="btn btn-sm d-flex align-items-center gap-1.5 fw-bold shadow-sm rounded-pill text-dark px-3 py-2"
            style={{
              background: 'linear-gradient(135deg, #f5d77f 0%, #d4af37 100%)',
              border: 'none',
              fontSize: '12px'
            }}
            onClick={() => setShowQuickMeasure(true)}
            title="Open Mobile Field Keypad with large numbers & fraction tape"
          >
            <i className="bi bi-phone-fill fs-6" />
            <span>FIELD KEYPAD</span>
          </button>

          {/* Quick Add Area / Room Button */}
          {!readOnly && (
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1 fw-bold rounded-pill px-2.5 py-2"
              style={{ fontSize: '12px' }}
              onClick={handleAddNewArea}
              title="Add New Room / Location"
            >
              <i className="bi bi-plus-lg" />
              <span>+ Room</span>
            </button>
          )}

          {/* Cloud Save Button */}
          {!readOnly && (
            <button
              type="button"
              className="btn btn-sm btn-success d-flex align-items-center gap-1 fw-bold rounded-pill shadow-xs px-3 py-2"
              style={{ fontSize: '12px' }}
              onClick={handleManualSave}
              disabled={isSaving}
              title="Save changes to MongoDB Atlas Cloud"
            >
              {isSaving ? (
                <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
              ) : (
                <i className="bi bi-cloud-arrow-up-fill" />
              )}
              <span>SAVE</span>
            </button>
          )}
        </div>
      )}

      {/* Floating Clipboard Notification Pill */}
      {clipboardItems.length > 0 && !readOnly && (
        <div className="ms-clipboard-floating-pill">
          <div className="d-flex align-items-center gap-2">
            <span className="badge bg-primary rounded-pill px-2.5 py-1 fw-bold">
              <i className="bi bi-clipboard-check me-1" />
              {clipboardItems.length} Copied
            </span>
            <span className="extra-small fw-bold text-dark text-truncate d-none d-sm-inline" style={{ maxWidth: '280px' }}>
              {clipboardItems.map(i => i.remark || 'Row').slice(0, 3).join(', ')}
              {clipboardItems.length > 3 ? ` +${clipboardItems.length - 3} more` : ''}
            </span>
            <span className="text-muted extra-small d-none d-md-inline">
              • Hover between any rows to paste
            </span>
          </div>
          <button
            type="button"
            className="btn btn-xs btn-outline-danger py-0.5 px-2 rounded-pill fw-bold extra-small"
            onClick={handleClearClipboard}
            title="Clear clipboard"
          >
            <i className="bi bi-x-lg me-1" /> Clear
          </button>
        </div>
      )}

      <footer className="bg-white border-top py-2 text-center text-muted extra-small mt-auto no-print text-uppercase">
        &copy; {new Date().getFullYear()} MS PRO — CONTRACTOR MEASUREMENT &amp; RA BILL SYSTEM &bull; <Link to="/download" className="text-decoration-none text-muted fw-bold">GET MOBILE &amp; DESKTOP APPS</Link>
      </footer>
    </div>
  );
}
