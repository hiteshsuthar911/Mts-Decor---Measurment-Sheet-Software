const THEME_STORAGE_KEY = 'mts_theme';
export const THEME_CHANGE_EVENT = 'mts-theme-change';

export function getSavedTheme() {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function setAppTheme(nextTheme, { persist = true } = {}) {
  const normalized = nextTheme === 'dark' ? 'dark' : 'light';
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', normalized);
    document.documentElement.setAttribute('data-bs-theme', normalized);
  }
  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage errors
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: normalized }));
  }
  return normalized;
}
