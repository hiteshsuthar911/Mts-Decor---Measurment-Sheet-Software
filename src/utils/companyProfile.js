import { api } from './api';
import { getSession, updateSession } from './auth';

const PROFILE_STORAGE_KEY = 'MS_PRO_COMPANY_PROFILE_V1';

const DEFAULT_PROFILE = {
  name: 'MTS DECOR',
  slug: 'mts-decor',
  logo: '/mtsdecor.png',
  tagline: 'Civil & Interior Turnkey Contracting Specialist',
  address: '',
  phone: '',
  email: '',
  gstin: '',
  panNumber: '',
  sacCode: '9954',
  bankName: '',
  accountNo: '',
  ifscCode: '',
  branch: '',
  signatureDataUrl: '',
  ownerName: 'HITESH SUTHAR',
  hasGeminiKey: false,
};

/**
 * Synchronously read cached MTS Decor profile (falls back to session.company -> defaults).
 */
export function getMtsCompanyProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
    }
  } catch { /* ignore */ }
  const session = getSession();
  if (session?.company) {
    return { ...DEFAULT_PROFILE, ...session.company };
  }
  return { ...DEFAULT_PROFILE };
}

export function setCachedCompanyProfile(profile) {
  if (!profile) return;
  const merged = { ...DEFAULT_PROFILE, ...profile };
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(merged));
  } catch { /* ignore */ }
  updateSession({ company: merged });
  return merged;
}

export async function fetchMtsCompanyProfile() {
  const data = await api.get('/companies/mts-decor/profile');
  return setCachedCompanyProfile(data);
}

export async function saveMtsCompanyProfile(payload) {
  const res = await api.put('/companies/mts-decor/profile', payload);
  if (res?.profile) {
    return setCachedCompanyProfile(res.profile);
  }
  return getMtsCompanyProfile();
}
