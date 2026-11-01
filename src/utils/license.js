import { api } from './api';

const LICENSE_KEY_STORAGE = 'MTS_DECOR_LICENSE_V1';
const DEVICE_ID_STORAGE = 'MTS_DEVICE_FINGERPRINT_V1';

// Offline fallback Master Keys for the founder / emergencies
export const MASTER_OFFLINE_KEYS = {
  'MTS-PRO-2026-HITESH-LIFETIME': {
    key: 'MTS-PRO-2026-HITESH-LIFETIME',
    contractorName: 'Hitesh Jagdish Suthar (Founder)',
    companyName: 'MTS Decor',
    tier: 'LIFETIME',
    maxDevices: 999,
    expiresAt: null,
    isMaster: true,
  },
  'MTS-H7S9-PRO1-2026-FNDR': {
    key: 'MTS-H7S9-PRO1-2026-FNDR',
    contractorName: 'Hitesh Jagdish Suthar',
    companyName: 'MTS Decor',
    tier: 'LIFETIME',
    maxDevices: 999,
    expiresAt: null,
    isMaster: true,
  },
  'MTS-DEMO-2026-EVAL-FREE': {
    key: 'MTS-DEMO-2026-EVAL-FREE',
    contractorName: 'Evaluation Client',
    companyName: 'MTS Demo User',
    tier: 'STARTER',
    maxDevices: 1,
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    isMaster: false,
  }
};

/**
 * Get or generate persistent unique device ID
 */
export function getDeviceId() {
  if (typeof window === 'undefined') return 'SERVER-DEVICE';
  try {
    let id = localStorage.getItem(DEVICE_ID_STORAGE);
    if (!id) {
      const rand = Math.random().toString(36).substring(2, 9).toUpperCase();
      const time = Date.now().toString(36).toUpperCase();
      id = `DEV-${rand}-${time}`;
      localStorage.setItem(DEVICE_ID_STORAGE, id);
    }
    return id;
  } catch {
    return 'DEV-FALLBACK-01';
  }
}

/**
 * Detect client platform / operating system
 */
export function getDevicePlatform() {
  if (typeof navigator === 'undefined') return 'Desktop';
  const ua = navigator.userAgent || '';
  if (/iPad|Tablet/i.test(ua)) return 'Tablet / iPad';
  if (/Android/i.test(ua)) return 'Android Device';
  if (/iPhone|iPod/i.test(ua)) return 'Mobile Device';
  if (/Windows/i.test(ua)) return 'Windows PC';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'macOS Workstation';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Desktop Web';
}

/**
 * Retrieve the currently stored active license on this device
 */
export function getActiveLicense() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LICENSE_KEY_STORAGE);
    if (!raw) return null;
    const license = JSON.parse(raw);
    return license && license.key ? license : null;
  } catch {
    return null;
  }
}

/**
 * Check if this device is licensed
 */
export function isLicenseActivated() {
  const license = getActiveLicense();
  if (!license) return false;
  // If license has expired
  if (license.expiresAt && new Date(license.expiresAt) < new Date()) {
    return false;
  }
  return true;
}

/**
 * Activate a license key on this device
 */
export async function activateLicense(key) {
  if (!key) throw new Error('Please enter a license key.');
  const cleanKey = String(key).trim().toUpperCase();
  const deviceId = getDeviceId();
  const platform = getDevicePlatform();

  // Try Server Activation first
  try {
    const response = await api.post('/license/activate', {
      key: cleanKey,
      deviceId,
      deviceName: `${platform} (${deviceId.slice(-6)})`,
      platform,
    });

    if (response && response.success && response.license) {
      const licenseData = {
        ...response.license,
        deviceId,
        platform,
        savedAt: new Date().toISOString()
      };
      localStorage.setItem(LICENSE_KEY_STORAGE, JSON.stringify(licenseData));
      return { success: true, license: licenseData, message: response.message };
    }
  } catch (err) {
    // If backend is unreachable or offline, check built-in Master Offline Keys
    if (MASTER_OFFLINE_KEYS[cleanKey]) {
      const master = MASTER_OFFLINE_KEYS[cleanKey];
      const licenseData = {
        key: master.key,
        contractorName: master.contractorName,
        companyName: master.companyName,
        tier: master.tier,
        maxDevices: master.maxDevices,
        expiresAt: master.expiresAt,
        activatedAt: new Date().toISOString(),
        deviceId,
        platform,
        isMaster: true,
        offlineValidated: true,
      };
      localStorage.setItem(LICENSE_KEY_STORAGE, JSON.stringify(licenseData));
      return { 
        success: true, 
        license: licenseData, 
        message: 'Master Founder License Activated (Offline Verified)!' 
      };
    }

    const errorMsg = err?.response?.data?.message || err.message || 'Failed to activate license key.';
    throw new Error(errorMsg);
  }

  // Fallback offline master check if server returned non-success
  if (MASTER_OFFLINE_KEYS[cleanKey]) {
    const master = MASTER_OFFLINE_KEYS[cleanKey];
    const licenseData = {
      key: master.key,
      contractorName: master.contractorName,
      companyName: master.companyName,
      tier: master.tier,
      maxDevices: master.maxDevices,
      expiresAt: master.expiresAt,
      activatedAt: new Date().toISOString(),
      deviceId,
      platform,
      isMaster: true,
    };
    localStorage.setItem(LICENSE_KEY_STORAGE, JSON.stringify(licenseData));
    return { success: true, license: licenseData, message: 'Master License Activated!' };
  }

  throw new Error('Invalid or unverified license key.');
}

/**
 * Remove license from this device
 */
export function deactivateLicense() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(LICENSE_KEY_STORAGE);
  }
}

