const router = require('express').Router();
const mongoose = require('mongoose');
const auth = require('../middleware/authMiddleware');
const Project = require('../models/Project');
const { triggerAutoBackup } = require('../utils/googleDrive');

// Helper to build company/user filter
function buildCompanyFilter(user, query = {}) {
  let filter = {};
  if (user.role === 'ADMIN') {
    if (query.companySlug) {
      filter.companySlug = query.companySlug;
    } else if (query.companyId) {
      filter.companyId = query.companyId;
    }
  } else {
    const slug = user.companySlug || 'mts-decor';
    filter = {
      $or: [
        { companySlug: slug },
        { companyId: user.companyId },
        ...(slug === 'mts-decor' ? [{ companySlug: { $exists: false } }, { companySlug: null }] : []),
      ]
    };
  }
  return filter;
}

// Helper to verify if user can access a project
function canUserAccessProject(user, project) {
  if (user.role === 'ADMIN') return true;
  const userSlug = user.companySlug || 'mts-decor';
  const projSlug = project.companySlug || 'mts-decor';
  if (projSlug === userSlug) return true;
  if (user.companyId && project.companyId && String(user.companyId) === String(project.companyId)) return true;
  return false;
}

// Helper to compute total amount from project data
function calculateTotalAmountFromData(data) {
  if (!data) return 0;
  if (data.grandTotals?.grandTotalPayable) return Number(data.grandTotals.grandTotalPayable);
  if (data.grandTotals?.totalNetAmount) return Number(data.grandTotals.totalNetAmount);
  const areas = Array.isArray(data.areas) ? data.areas : [];
  let sum = 0;
  for (const a of areas) {
    for (const item of (a.items || [])) {
      const q = parseFloat(item.quantity) || 0;
      const l = parseFloat(item.length) || 0;
      const h = parseFloat(item.height) || 0;
      const r = parseFloat(item.rate) || 0;
      const unit = String(item.unit || 'SFT').toUpperCase();
      let total = 0;
      if (['SFT', 'SQM'].includes(unit)) total = q * l * (h > 0 ? h : 1);
      else if (['RFT', 'RMT'].includes(unit)) total = q * l;
      else if (['NOS', 'PCS', 'NO'].includes(unit)) total = q;
      else total = q * l * (h > 0 ? h : 1);
      sum += (total * r);
    }
  }
  return Math.round(sum * 100) / 100;
}

// GET /api/projects — all active projects (excluding soft-deleted)
router.get('/', auth, async (req, res) => {
  try {
    const baseFilter = buildCompanyFilter(req.user, req.query);
    const filter = {
      ...baseFilter,
      isDeleted: { $ne: true },
    };

    const projects = await Project.find(filter)
      .select('-data') // Don't send full data in list (performance)
      .sort({ updatedAt: -1 });
    res.json(projects);
  } catch (err) {
    res.status(500).json({ message: 'SERVER ERROR' });
  }
});

// GET /api/projects/deleted — all soft-deleted projects
router.get('/deleted', auth, async (req, res) => {
  try {
    const baseFilter = buildCompanyFilter(req.user, req.query);
    const filter = {
      ...baseFilter,
      isDeleted: true,
    };

    const projects = await Project.find(filter)
      .select('-data')
      .sort({ deletedAt: -1, updatedAt: -1 });
    res.json(projects);
  } catch (err) {
    res.status(500).json({ message: 'SERVER ERROR' });
  }
});

// DELETE /api/projects/deleted/empty — permanently purge all deleted projects
router.delete('/deleted/empty', auth, async (req, res) => {
  try {
    let filter = { isDeleted: true };
    if (req.user.role !== 'ADMIN') {
      filter.ownerUsername = req.user.username;
    }
    const result = await Project.deleteMany(filter);
    res.json({ message: 'TRASH EMPTIED', deletedCount: result.deletedCount });
    triggerAutoBackup();
  } catch (err) {
    res.status(500).json({ message: 'SERVER ERROR' });
  }
});

// GET /api/projects/:id — single project with full data
router.get('/:id', auth, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'PROJECT NOT FOUND' });
    if (!canUserAccessProject(req.user, project)) {
      return res.status(403).json({ message: 'FORBIDDEN: CANNOT ACCESS PROJECT FROM ANOTHER COMPANY' });
    }
    res.json(project);
  } catch (err) {
    res.status(500).json({ message: 'SERVER ERROR' });
  }
});

// POST /api/projects — create new project
router.post('/', auth, async (req, res) => {
  try {
    const { data, folderId, folderName } = req.body;
    const areas = Array.isArray(data?.areas) ? data.areas : [];
    const totalItems = areas.reduce((sum, a) => sum + (Array.isArray(a.items) ? a.items.length : 0), 0);
    const totalAmount = calculateTotalAmountFromData(data);
    const assignedFolderId = folderId || data?.folderId || null;
    const assignedFolderName = folderName || data?.folderName || '';

    const project = await Project.create({
      name: data?.header?.projectName || 'NEW PROJECT',
      ownerUsername: req.user.username,
      ownerName: req.user.name,
      companyId: req.user.companyId || null,
      companySlug: req.user.companySlug || 'mts-decor',
      folderId: assignedFolderId,
      folderName: assignedFolderName,
      lastEditedBy: req.user.name,
      lastEditedAt: new Date(),
      clientName: data?.header?.clientName || '',
      location: data?.header?.location || data?.header?.siteAddress || '',
      areasCount: areas.length,
      totalItemsCount: totalItems,
      totalAmount,
      data: data || {},
      isDeleted: false,
    });
    res.status(201).json(project);
    triggerAutoBackup();
  } catch (err) {
    console.error('CREATE PROJECT ERROR:', err);
    res.status(500).json({ message: 'SERVER ERROR' });
  }
});

// PUT /api/projects/:id — update project data
router.put('/:id', auth, async (req, res) => {
  try {
    const existing = await Project.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'PROJECT NOT FOUND' });
    if (!canUserAccessProject(req.user, existing)) {
      return res.status(403).json({ message: 'FORBIDDEN: CANNOT ACCESS PROJECT FROM ANOTHER COMPANY' });
    }

    const { data, folderId, folderName } = req.body;
    const oldData = existing.data || {};
    const newData = data ? { ...data } : {};

    // Preserve engineerQueries: do not let an autosave that lacks queries erase DB queries
    if (!newData.engineerQueries && oldData.engineerQueries) {
      newData.engineerQueries = oldData.engineerQueries;
    } else if (Array.isArray(oldData.engineerQueries) && Array.isArray(newData.engineerQueries)) {
      // Merge queries if server has ones client hasn't fetched yet
      const clientQueryIds = new Set(newData.engineerQueries.map(q => q.id));
      const missingFromServer = oldData.engineerQueries.filter(q => !clientQueryIds.has(q.id));
      if (missingFromServer.length > 0) {
        newData.engineerQueries = [...newData.engineerQueries, ...missingFromServer];
      }
    }

    // Handle clientApproval: allow intentional revocation (null) or explicit preservation if omitted
    if (newData.clientApproval === null || req.body?.revokeApproval) {
      newData.clientApproval = null;
    } else if (newData.clientApproval === undefined && oldData.clientApproval) {
      newData.clientApproval = oldData.clientApproval;
    }

    // Preserve portal PINs unless explicitly changed or cleared (null)
    if (newData.signPortalPin === undefined && oldData.signPortalPin) {
      newData.signPortalPin = oldData.signPortalPin;
    }
    if (newData.engineerPortalPin === undefined && oldData.engineerPortalPin) {
      newData.engineerPortalPin = oldData.engineerPortalPin;
    }

    const areas = Array.isArray(newData?.areas) ? newData.areas : [];
    const totalItems = areas.reduce((sum, a) => sum + (Array.isArray(a.items) ? a.items.length : 0), 0);

    existing.name = newData?.header?.projectName || existing.name || 'UNTITLED PROJECT';
    existing.clientName = newData?.header?.clientName || existing.clientName || '';
    existing.location = newData?.header?.location || newData?.header?.siteAddress || existing.location || '';
    existing.areasCount = areas.length || existing.areasCount || 0;
    existing.totalItemsCount = totalItems || existing.totalItemsCount || 0;
    existing.totalAmount = calculateTotalAmountFromData(newData) || existing.totalAmount || 0;

    if (folderId !== undefined) {
      existing.folderId = folderId || null;
      existing.folderName = folderName || '';
    } else if (newData.folderId !== undefined) {
      existing.folderId = newData.folderId || null;
      existing.folderName = newData.folderName || '';
    }

    existing.lastEditedBy = req.user.name;
    existing.lastEditedAt = new Date();
    existing.data = newData;
    existing.markModified('data');
    await existing.save();

    res.json(existing);
    triggerAutoBackup();
  } catch (err) {
    res.status(500).json({ message: 'SERVER ERROR' });
  }
});

// POST /api/projects/:id/revoke-approval — Directly revoke client approval stamp
router.post('/:id/revoke-approval', auth, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'PROJECT NOT FOUND' });
    if (!canUserAccessProject(req.user, project)) {
      return res.status(403).json({ message: 'FORBIDDEN: CANNOT ACCESS PROJECT FROM ANOTHER COMPANY' });
    }

    const currentData = project.data || {};
    project.data = {
      ...currentData,
      clientApproval: null
    };
    project.markModified('data');
    project.lastEditedBy = req.user.name;
    project.lastEditedAt = new Date();
    await project.save();

    res.json({
      success: true,
      message: 'CLIENT APPROVAL REVOKED',
      project
    });
    triggerAutoBackup();
  } catch (err) {
    console.error('Revoke approval error:', err);
    res.status(500).json({ message: 'SERVER ERROR' });
  }
});

// POST /api/projects/:id/duplicate — duplicate an existing project
router.post('/:id/duplicate', auth, async (req, res) => {
  try {
    const original = await Project.findById(req.params.id);
    if (!original) return res.status(404).json({ message: 'PROJECT NOT FOUND' });
    if (!canUserAccessProject(req.user, original)) {
      return res.status(403).json({ message: 'FORBIDDEN: CANNOT ACCESS PROJECT FROM ANOTHER COMPANY' });
    }

    // Deep clone original data
    const clonedData = original.data ? JSON.parse(JSON.stringify(original.data)) : {};

    // Suffix name with (COPY)
    const origName = (original.name || clonedData?.header?.projectName || 'UNTITLED PROJECT').trim();
    const newName = `${origName} (COPY)`;

    if (clonedData.header) {
      clonedData.header.projectName = newName;
    }

    const areas = Array.isArray(clonedData?.areas) ? clonedData.areas : [];
    const totalItems = areas.reduce((sum, a) => sum + (Array.isArray(a.items) ? a.items.length : 0), 0);

    const duplicate = await Project.create({
      name: newName,
      ownerUsername: req.user.username,
      ownerName: req.user.name,
      companyId: req.user.companyId || original.companyId || null,
      companySlug: req.user.companySlug || original.companySlug || 'mts-decor',
      folderId: original.folderId || null,
      folderName: original.folderName || '',
      totalAmount: original.totalAmount || 0,
      lastEditedBy: req.user.name,
      lastEditedAt: new Date(),
      clientName: clonedData?.header?.clientName || original.clientName || '',
      location: clonedData?.header?.location || clonedData?.header?.siteAddress || original.location || '',
      areasCount: areas.length || original.areasCount || 0,
      totalItemsCount: totalItems || original.totalItemsCount || 0,
      data: clonedData,
      isDeleted: false,
    });

    res.status(201).json(duplicate);
    triggerAutoBackup();
  } catch (err) {
    console.error('DUPLICATE PROJECT ERROR:', err);
    res.status(500).json({ message: 'SERVER ERROR' });
  }
});

// PATCH / PUT /api/projects/:id/folder — move project to folder or remove from folder
const handleMoveProjectFolder = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'PROJECT NOT FOUND' });
    if (!canUserAccessProject(req.user, project)) {
      return res.status(403).json({ message: 'FORBIDDEN: CANNOT ACCESS PROJECT FROM ANOTHER COMPANY' });
    }
    const { folderId, folderName } = req.body;
    project.folderId = folderId || null;
    project.folderName = folderName || '';
    if (project.data) {
      project.data.folderId = folderId || null;
      project.data.folderName = folderName || '';
      project.markModified('data');
    }
    await project.save();
    res.json({ success: true, project });
  } catch (err) {
    console.error('MOVE PROJECT FOLDER ERROR:', err);
    res.status(500).json({ message: 'SERVER ERROR' });
  }
};
router.patch('/:id/folder', auth, handleMoveProjectFolder);
router.put('/:id/folder', auth, handleMoveProjectFolder);

// POST /api/projects/batch/folder — batch move multiple projects to a folder or root
router.post('/batch/folder', auth, async (req, res) => {
  try {
    const { projectIds, folderId, folderName } = req.body;
    if (!Array.isArray(projectIds) || !projectIds.length) {
      return res.status(400).json({ message: 'projectIds array required' });
    }
    const cleanFolderId = folderId || null;
    const cleanFolderName = folderName || '';

    const companyFilter = buildCompanyFilter(req.user);
    await Project.updateMany(
      { _id: { $in: projectIds }, ...companyFilter },
      {
        $set: {
          folderId: cleanFolderId,
          folderName: cleanFolderName,
          'data.folderId': cleanFolderId,
          'data.folderName': cleanFolderName,
          updatedAt: new Date()
        }
      }
    );
    res.json({ success: true, count: projectIds.length });
  } catch (err) {
    console.error('BATCH MOVE FOLDER ERROR:', err);
    res.status(500).json({ message: 'SERVER ERROR', error: err.message });
  }
});

// POST /api/projects/:id/restore — restore soft-deleted project
router.post('/:id/restore', auth, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'PROJECT NOT FOUND' });
    if (!canUserAccessProject(req.user, project)) {
      return res.status(403).json({ message: 'FORBIDDEN: CANNOT ACCESS PROJECT FROM ANOTHER COMPANY' });
    }
    const isCompanyAdmin = req.user.role === 'ADMIN' || req.user.username === 'admin' || req.user.username === 'jagdish' || req.user.username === 'hitesh';
    if (!isCompanyAdmin && project.ownerUsername !== req.user.username)
      return res.status(403).json({ message: 'FORBIDDEN: ONLY OWNER OR ADMIN CAN RESTORE' });

    project.isDeleted = false;
    project.deletedAt = null;
    project.deletedBy = null;
    await project.save();

    res.json({ message: 'PROJECT RESTORED', project });
    triggerAutoBackup();
  } catch (err) {
    res.status(500).json({ message: 'SERVER ERROR' });
  }
});

// DELETE /api/projects/:id/permanent — permanently delete project
router.delete('/:id/permanent', auth, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'PROJECT NOT FOUND' });
    if (!canUserAccessProject(req.user, project)) {
      return res.status(403).json({ message: 'FORBIDDEN: CANNOT ACCESS PROJECT FROM ANOTHER COMPANY' });
    }
    const isCompanyAdmin = req.user.role === 'ADMIN' || req.user.username === 'admin' || req.user.username === 'jagdish' || req.user.username === 'hitesh';
    if (!isCompanyAdmin && project.ownerUsername !== req.user.username)
      return res.status(403).json({ message: 'FORBIDDEN: ONLY OWNER OR ADMIN CAN DELETE' });

    await project.deleteOne();
    res.json({ message: 'PROJECT PERMANENTLY DELETED' });
    triggerAutoBackup();
  } catch (err) {
    res.status(500).json({ message: 'SERVER ERROR' });
  }
});

// DELETE /api/projects/:id — soft delete (move to trash)
router.delete('/:id', auth, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'PROJECT NOT FOUND' });
    if (!canUserAccessProject(req.user, project)) {
      return res.status(403).json({ message: 'FORBIDDEN: CANNOT ACCESS PROJECT FROM ANOTHER COMPANY' });
    }
    const isCompanyAdmin = req.user.role === 'ADMIN' || req.user.username === 'admin' || req.user.username === 'jagdish' || req.user.username === 'hitesh';
    if (!isCompanyAdmin && project.ownerUsername !== req.user.username)
      return res.status(403).json({ message: 'FORBIDDEN: ONLY OWNER OR ADMIN CAN DELETE' });

    project.isDeleted = true;
    project.deletedAt = new Date();
    project.deletedBy = req.user.name;
    await project.save();
    res.json({ message: 'PROJECT MOVED TO RECENTLY DELETED' });
    triggerAutoBackup();
  } catch (err) {
    res.status(500).json({ message: 'SERVER ERROR' });
  }
});

// Helper: Determine deterministic or custom security PIN for portal access (Client Sign-Off)
function getProjectAccessPin(project) {
  const data = project.data || {};
  if (data.signPortalPin && String(data.signPortalPin).trim()) {
    return String(data.signPortalPin).trim();
  }
  // Deterministic 4-character fallback PIN based on Project ID
  return String(project._id).slice(-4).toUpperCase();
}

// Helper: Determine engineer-specific access PIN / passcode (strictly distinct from client signPortalPin)
function getEngineerAccessPin(project) {
  const data = project.data || {};
  // 1. Explicitly configured engineer password/PIN on this project
  if (data.engineerPortalPin && String(data.engineerPortalPin).trim()) {
    return String(data.engineerPortalPin).trim();
  }
  if (data.engineerPin && String(data.engineerPin).trim()) {
    return String(data.engineerPin).trim();
  }
  // 2. Deterministic distinct fallback PIN for engineer (e.g. prefix 'E' + last 3 characters of ID)
  // Ensures engineer PIN is always different from client sign-off PIN (which uses raw last 4 characters)
  const rawId = String(project._id || '');
  if (rawId.length >= 4) {
    const last4 = rawId.slice(-4).toUpperCase();
    return `E${last4.slice(0, 3)}`;
  }
  return 'ENG1';
}

// GET /api/projects/public-pdf/:id — Public read-only verification / PDF view when scanning printed QR code
router.get('/public-pdf/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'MEASUREMENT SHEET NOT FOUND OR INVALID LINK' });
    }
    const project = await Project.findById(req.params.id);
    if (!project || project.isDeleted) {
      return res.status(404).json({ message: 'MEASUREMENT SHEET NOT FOUND OR HAS BEEN DELETED' });
    }

    const data = project.data || {};
    res.json({
      id: project._id,
      projectName: project.name || data.header?.projectName || 'Measurement Sheet',
      companySlug: project.companySlug,
      header: data.header || {},
      areas: data.areas || [],
      settings: data.settings || {},
      clientApproval: data.clientApproval || null,
      engineerQueries: data.engineerQueries || [],
      updatedAt: project.updatedAt
    });
  } catch (err) {
    console.error('Public PDF fetch error:', err);
    res.status(500).json({ message: 'SERVER ERROR' });
  }
});

// GET /api/projects/sign-portal/:id
router.get('/sign-portal/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'MEASUREMENT SHEET NOT FOUND OR INVALID LINK' });
    }
    const project = await Project.findById(req.params.id);
    if (!project || project.isDeleted) {
      return res.status(404).json({ message: 'MEASUREMENT SHEET NOT FOUND OR HAS BEEN DELETED' });
    }

    const data = project.data || {};
    const requiredPin = getProjectAccessPin(project);
    const providedPin = String(req.query.pin || req.headers['x-portal-pin'] || req.headers['x-sign-pin'] || '').trim();

    // Mandatory PIN verification: Without matching PIN, return zero measurement data
    if (!providedPin || providedPin.toUpperCase() !== requiredPin.toUpperCase()) {
      return res.json({
        requiresPin: true,
        projectName: project.name || data.header?.projectName || 'Measurement Sheet',
        contractorName: data.header?.contractorName || 'MTS DECOR',
        date: data.header?.date || '',
        companySlug: project.companySlug
      });
    }

    res.json({
      requiresPin: false,
      id: project._id,
      projectName: project.name || data.header?.projectName || 'Measurement Sheet',
      companySlug: project.companySlug,
      header: data.header || {},
      areas: data.areas || [],
      settings: data.settings || {},
      clientApproval: data.clientApproval || null
    });
  } catch (err) {
    console.error('Sign portal fetch error:', err);
    res.status(500).json({ message: 'SERVER ERROR' });
  }
});

// POST /api/projects/sign-portal/:id/submit
router.post('/sign-portal/:id/submit', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'INVALID PROJECT IDENTIFIER' });
    }
    const project = await Project.findById(req.params.id);
    if (!project || project.isDeleted) {
      return res.status(404).json({ message: 'PROJECT NOT FOUND' });
    }

    const data = project.data || {};
    const requiredPin = getProjectAccessPin(project);
    const providedPin = String(req.body.pin || req.headers['x-portal-pin'] || req.headers['x-sign-pin'] || '').trim();

    if (!providedPin || providedPin.toUpperCase() !== requiredPin.toUpperCase()) {
      return res.status(401).json({ message: 'INVALID OR MISSING PASSCODE / PIN' });
    }

    const { signerName, company, designation, approvalDate, notes, signatureDataUrl } = req.body;
    if (!signerName || !signerName.trim()) {
      return res.status(400).json({ message: 'SIGNER NAME IS REQUIRED' });
    }

    const approvalObj = {
      approved: true,
      signerName: signerName.trim(),
      company: (company || '').trim(),
      designation: (designation || 'Client Representative').trim(),
      approvalDate: approvalDate || new Date().toISOString().split('T')[0],
      signedAt: new Date().toISOString(),
      notes: (notes || '').trim(),
      signatureDataUrl: signatureDataUrl || null,
      source: 'PORTAL'
    };

    project.data = {
      ...data,
      clientApproval: approvalObj
    };
    project.markModified('data');
    await project.save();

    res.json({
      success: true,
      message: 'CLIENT APPROVAL RECORDED SUCCESSFULLY',
      clientApproval: approvalObj
    });
    triggerAutoBackup();
  } catch (err) {
    console.error('Sign portal submit error:', err);
    res.status(500).json({ message: 'SERVER ERROR' });
  }
});

// GET /api/projects/engineer-portal/:id — Site Engineer review data (PIN Protected)
router.get('/engineer-portal/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'MEASUREMENT SHEET NOT FOUND OR INVALID LINK' });
    }
    const project = await Project.findById(req.params.id);
    if (!project || project.isDeleted) {
      return res.status(404).json({ message: 'MEASUREMENT SHEET NOT FOUND OR HAS BEEN DELETED' });
    }

    const data = project.data || {};
    const requiredPin = getEngineerAccessPin(project);
    const providedPin = String(req.query.pin || req.headers['x-portal-pin'] || req.headers['x-sign-pin'] || '').trim();

    // Mandatory PIN verification: Without matching PIN, return zero measurement data
    if (!providedPin || providedPin.toUpperCase() !== requiredPin.toUpperCase()) {
      return res.json({
        requiresPin: true,
        projectName: project.name || data.header?.projectName || 'Measurement Sheet',
        contractorName: data.header?.contractorName || 'MTS DECOR',
        date: data.header?.date || '',
        companySlug: project.companySlug
      });
    }

    res.json({
      requiresPin: false,
      id: project._id,
      projectName: project.name || data.header?.projectName || 'Measurement Sheet',
      companySlug: project.companySlug,
      header: data.header || {},
      areas: data.areas || [],
      settings: data.settings || {},
      clientApproval: data.clientApproval || null,
      engineerQueries: data.engineerQueries || []
    });
  } catch (err) {
    console.error('Engineer portal fetch error:', err);
    res.status(500).json({ message: 'SERVER ERROR' });
  }
});

// POST /api/projects/engineer-portal/:id/query — Submit proposed site measurement changes
router.post('/engineer-portal/:id/query', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'MEASUREMENT SHEET NOT FOUND' });
    }
    const project = await Project.findById(req.params.id);
    if (!project || project.isDeleted) {
      return res.status(404).json({ message: 'PROJECT NOT FOUND' });
    }

    const data = project.data || {};
    const requiredPin = getEngineerAccessPin(project);
    const providedPin = String(req.body.pin || req.headers['x-portal-pin'] || req.headers['x-sign-pin'] || '').trim();

    if (!providedPin || providedPin.toUpperCase() !== requiredPin.toUpperCase()) {
      return res.status(401).json({ message: 'INVALID OR MISSING PASSCODE / PIN' });
    }

    const { engineerName, engineerRole, phone, overallNote, changes } = req.body;
    if (!engineerName || !engineerName.trim()) {
      return res.status(400).json({ message: 'ENGINEER NAME IS REQUIRED' });
    }
    if (!Array.isArray(changes) || changes.length === 0) {
      return res.status(400).json({ message: 'AT LEAST 1 PROPOSED CHANGE OR QUERY IS REQUIRED' });
    }

    const queryObj = {
      id: `query-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      engineerName: engineerName.trim(),
      engineerRole: (engineerRole || 'Site Engineer').trim(),
      phone: (phone || '').trim(),
      overallNote: (overallNote || '').trim(),
      submittedAt: new Date().toISOString(),
      status: 'PENDING',
      changes: changes.map(c => ({
        areaId: c.areaId,
        areaLabel: c.areaLabel || '',
        itemId: c.itemId,
        itemRemark: c.itemRemark || '',
        original: c.original || {},
        proposed: c.proposed || {},
        reason: c.reason || '',
        photoDataUrl: typeof c.photoDataUrl === 'string' && c.photoDataUrl.startsWith('data:image/') ? c.photoDataUrl : '',
        status: 'PENDING'
      }))
    };

    const existingQueries = Array.isArray(data.engineerQueries) ? data.engineerQueries : [];

    project.data = {
      ...data,
      engineerQueries: [queryObj, ...existingQueries]
    };
    project.markModified('data');
    project.lastEditedAt = new Date();
    project.lastEditedBy = `${engineerName} (Site Engineer Query)`;
    await project.save();

    res.json({
      success: true,
      message: 'SITE QUERY SUBMITTED TO MEASUREMENT PORTAL',
      query: queryObj
    });
    triggerAutoBackup();
  } catch (err) {
    console.error('Engineer query submit error:', err);
    res.status(500).json({ message: 'SERVER ERROR' });
  }
});

// GET /api/projects/stats/all — admin only
router.get('/stats/all', auth, async (req, res) => {
  try {
    if (req.user.role !== 'ADMIN')
      return res.status(403).json({ message: 'ADMIN ONLY' });
    const stats = await Project.aggregate([
      { $match: { isDeleted: { $ne: true } } },
      { $group: { _id: '$ownerUsername', count: { $sum: 1 }, projects: { $push: { name: '$name', id: '$_id', lastEditedAt: '$lastEditedAt' } } } }
    ]);
    res.json(stats);
  } catch (err) {
    res.status(500).json({ message: 'SERVER ERROR' });
  }
});

module.exports = router;
