const router = require('express').Router();
const crypto = require('crypto');
const License = require('../models/License');
const auth = require('../middleware/authMiddleware');
const logger = require('../utils/logger');

// Admin only middleware
const requireAdmin = (req, res, next) => {
  if (req.user?.role !== 'ADMIN') {
    return res.status(403).json({ success: false, message: 'FORBIDDEN: ADMIN ACCESS REQUIRED' });
  }
  next();
};

// Built-in Master Licenses (Always valid even offline or before initial DB population)
const MASTER_LICENSES = {
  'MTS-PRO-2026-HITESH-LIFETIME': {
    key: 'MTS-PRO-2026-HITESH-LIFETIME',
    contractorName: 'Hitesh Jagdish Suthar (Founder)',
    companyName: 'MTS Decor',
    tier: 'LIFETIME',
    maxDevices: 999,
    expiresAt: null,
    active: true,
  },
  'MTS-H7S9-PRO1-2026-FNDR': {
    key: 'MTS-H7S9-PRO1-2026-FNDR',
    contractorName: 'Hitesh Jagdish Suthar',
    companyName: 'MTS Decor',
    tier: 'LIFETIME',
    maxDevices: 999,
    expiresAt: null,
    active: true,
  },
  'MTS-DEMO-2026-EVAL-FREE': {
    key: 'MTS-DEMO-2026-EVAL-FREE',
    contractorName: 'Evaluation Client',
    companyName: 'MTS Demo User',
    tier: 'STARTER',
    maxDevices: 1,
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
    active: true,
  }
};

/**
 * Helper to generate license keys in standard format
 * e.g. MTS-A7K2-9XP4-8W1Q
 */
function generateKeyString() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // No ambiguous characters like 0, O, 1, I
  const p1 = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  const p2 = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  const p3 = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `MTS-${p1}-${p2}-${p3}`;
}

// ── 1. PUBLIC ACTIVATION ENDPOINT ──────────────────────────
// POST /api/license/activate
router.post('/activate', async (req, res) => {
  try {
    const { key, deviceId, deviceName, platform } = req.body;
    if (!key || !deviceId) {
      return res.status(400).json({ success: false, message: 'License key and Device ID are required.' });
    }

    const cleanKey = String(key).trim().toUpperCase();

    // Check Built-in Master Licenses
    if (MASTER_LICENSES[cleanKey]) {
      const master = MASTER_LICENSES[cleanKey];
      return res.json({
        success: true,
        message: 'Master License Key Activated Successfully.',
        license: {
          key: master.key,
          contractorName: master.contractorName,
          companyName: master.companyName,
          tier: master.tier,
          maxDevices: master.maxDevices,
          expiresAt: master.expiresAt,
          activatedAt: new Date().toISOString(),
          isMaster: true,
        }
      });
    }

    // Lookup in MongoDB
    let license = await License.findOne({ key: cleanKey });
    if (!license) {
      return res.status(404).json({ success: false, message: 'Invalid License Key. Please check the code and try again.' });
    }

    if (!license.active) {
      return res.status(403).json({ success: false, message: 'This License Key has been deactivated or revoked by the administrator.' });
    }

    if (license.expiresAt && new Date(license.expiresAt) < new Date()) {
      return res.status(403).json({ success: false, message: 'This License Key has expired. Please renew with MTS Decor.' });
    }

    // Check device list
    const existingDevice = license.activatedDevices.find(d => d.deviceId === deviceId);
    if (existingDevice) {
      existingDevice.lastSeenAt = new Date();
      if (deviceName) existingDevice.deviceName = deviceName;
      if (platform) existingDevice.platform = platform;
    } else {
      if (license.activatedDevices.length >= license.maxDevices) {
        return res.status(403).json({ 
          success: false, 
          message: `Device limit reached (${license.activatedDevices.length}/${license.maxDevices} devices). Contact admin to add more devices or revoke an old device.` 
        });
      }
      license.activatedDevices.push({
        deviceId,
        deviceName: deviceName || 'Desktop Device',
        platform: platform || 'Desktop / Web',
        activatedAt: new Date(),
        lastSeenAt: new Date(),
        ip: req.ip || req.headers['x-forwarded-for'] || ''
      });
    }

    await license.save();

    return res.json({
      success: true,
      message: 'License Key successfully validated and tied to this device.',
      license: {
        key: license.key,
        contractorName: license.contractorName,
        companyName: license.companyName,
        tier: license.tier,
        maxDevices: license.maxDevices,
        activatedCount: license.activatedDevices.length,
        expiresAt: license.expiresAt,
        activatedAt: new Date().toISOString(),
        isMaster: false,
      }
    });
  } catch (err) {
    logger.error('Error during license activation', { error: err.message });
    return res.status(500).json({ success: false, message: 'Server error validating license key.' });
  }
});

// ── 2. VERIFY LICENSE ENDPOINT ─────────────────────────────
// POST /api/license/verify
router.post('/verify', async (req, res) => {
  try {
    const { key, deviceId } = req.body;
    if (!key) {
      return res.status(400).json({ success: false, message: 'License key required.' });
    }
    const cleanKey = String(key).trim().toUpperCase();

    if (MASTER_LICENSES[cleanKey]) {
      return res.json({ success: true, active: true, tier: MASTER_LICENSES[cleanKey].tier });
    }

    const license = await License.findOne({ key: cleanKey });
    if (!license || !license.active) {
      return res.json({ success: false, active: false, message: 'License is invalid or deactivated.' });
    }

    if (license.expiresAt && new Date(license.expiresAt) < new Date()) {
      return res.json({ success: false, active: false, message: 'License has expired.' });
    }

    if (deviceId) {
      const dev = license.activatedDevices.find(d => d.deviceId === deviceId);
      if (dev) {
        dev.lastSeenAt = new Date();
        license.save().catch(() => {});
      }
    }

    return res.json({
      success: true,
      active: true,
      tier: license.tier,
      expiresAt: license.expiresAt,
      contractorName: license.contractorName
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error checking license status.' });
  }
});

// ── 3. ADMIN: LIST ALL LICENSES ────────────────────────────
// GET /api/license/list
router.get('/list', auth, requireAdmin, async (req, res) => {
  try {
    const dbLicenses = await License.find().sort({ createdAt: -1 });

    // Include master licenses in list representation for admin overview
    const masters = Object.values(MASTER_LICENSES).map(m => ({
      _id: `master-${m.key}`,
      key: m.key,
      contractorName: m.contractorName,
      companyName: m.companyName,
      tier: m.tier,
      maxDevices: m.maxDevices,
      activatedDevices: [],
      activatedCount: 1,
      expiresAt: m.expiresAt,
      active: m.active,
      isBuiltIn: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    }));

    res.json({
      success: true,
      licenses: [...masters, ...dbLicenses]
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to retrieve licenses.' });
  }
});

// ── 4. ADMIN: GENERATE NEW LICENSE ─────────────────────────
// POST /api/license/generate
router.post('/generate', auth, requireAdmin, async (req, res) => {
  try {
    const { 
      contractorName, 
      companyName, 
      tier = 'PRO', 
      maxDevices = 3, 
      durationMonths = 12, 
      customKey,
      notes = '' 
    } = req.body;

    if (!contractorName || !contractorName.trim()) {
      return res.status(400).json({ success: false, message: 'Contractor Name is required.' });
    }

    let finalKey = customKey ? String(customKey).trim().toUpperCase() : generateKeyString();

    // Check duplicate
    const existing = await License.findOne({ key: finalKey });
    if (existing || MASTER_LICENSES[finalKey]) {
      return res.status(400).json({ success: false, message: `License key ${finalKey} already exists. Please choose a different key.` });
    }

    let expiresAt = null;
    if (durationMonths && durationMonths > 0 && durationMonths !== 999) {
      const now = new Date();
      now.setMonth(now.getMonth() + parseInt(durationMonths, 10));
      expiresAt = now;
    }

    const newLicense = await License.create({
      key: finalKey,
      contractorName: contractorName.trim(),
      companyName: companyName ? companyName.trim() : 'MTS Decor',
      tier: tier.toUpperCase(),
      maxDevices: parseInt(maxDevices, 10) || 1,
      expiresAt,
      notes,
      active: true,
      createdBy: req.user.username || 'admin'
    });

    res.json({
      success: true,
      message: 'New License Key Generated Successfully!',
      license: newLicense
    });
  } catch (err) {
    logger.error('Error generating license key', { error: err.message });
    res.status(500).json({ success: false, message: 'Failed to generate license key.' });
  }
});

// ── 5. ADMIN: TOGGLE / REVOKE LICENSE ──────────────────────
// POST /api/license/toggle-status
router.post('/toggle-status', auth, requireAdmin, async (req, res) => {
  try {
    const { id, active } = req.body;
    if (String(id).startsWith('master-')) {
      return res.status(400).json({ success: false, message: 'Cannot modify built-in Master Founder keys.' });
    }

    const license = await License.findById(id);
    if (!license) {
      return res.status(404).json({ success: false, message: 'License not found.' });
    }

    license.active = typeof active === 'boolean' ? active : !license.active;
    await license.save();

    res.json({
      success: true,
      message: `License is now ${license.active ? 'ACTIVE' : 'REVOKED / DEACTIVATED'}.`,
      license
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to update license status.' });
  }
});

// ── 6. ADMIN: DELETE LICENSE ───────────────────────────────
// DELETE /api/license/:id
router.delete('/:id', auth, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    if (String(id).startsWith('master-')) {
      return res.status(400).json({ success: false, message: 'Cannot delete built-in Master Founder keys.' });
    }

    await License.findByIdAndDelete(id);
    res.json({ success: true, message: 'License deleted permanently.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to delete license.' });
  }
});

module.exports = router;

