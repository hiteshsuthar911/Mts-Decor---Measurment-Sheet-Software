/**
 * Resolves static assets placed in `public/` across Web, nested SPA routes,
 * Capacitor native shells, and Electron `file://` desktop bundles.
 */
export function getPublicAssetUrl(assetPath) {
  const clean = String(assetPath || '').replace(/^\/+/, '');
  const isFile =
    typeof window !== 'undefined' &&
    window.location.protocol === 'file:';
  return isFile ? `./${clean}` : `/${clean}`;
}
