// Native IndexedDB cache & offline sync queue for basement/zero-network site work

const DB_NAME = 'mts_pro_offline_db';
const DB_VERSION = 1;
const STORE_CACHE = 'projectCache';
const STORE_QUEUE = 'syncQueue';

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB unavailable'));
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_CACHE)) {
        db.createObjectStore(STORE_CACHE, { keyPath: 'projectId' });
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: 'projectId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

async function idbPut(storeName, value) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

async function idbGet(storeName, key) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function idbDelete(storeName, key) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

async function idbGetAll(storeName) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function cacheProjectOffline(projectId, projectDoc, data) {
  if (!projectId) return;
  try {
    await idbPut(STORE_CACHE, {
      projectId,
      projectDoc: projectDoc || null,
      data,
      savedAt: Date.now(),
    });
  } catch { /* ignore quota or private-mode errors */ }
}

export async function getCachedProjectOffline(projectId) {
  if (!projectId) return null;
  try {
    return await idbGet(STORE_CACHE, projectId);
  } catch {
    return null;
  }
}

export async function enqueueOfflineSave(projectId, data) {
  if (!projectId || !data) return;
  try {
    await idbPut(STORE_QUEUE, {
      projectId,
      data,
      queuedAt: Date.now(),
    });
    await cacheProjectOffline(projectId, null, data);
  } catch { /* ignore */ }
}

export async function getPendingOfflineSave(projectId) {
  if (!projectId) return null;
  try {
    return await idbGet(STORE_QUEUE, projectId);
  } catch {
    return null;
  }
}

export async function clearPendingOfflineSave(projectId) {
  if (!projectId) return;
  try {
    await idbDelete(STORE_QUEUE, projectId);
  } catch { /* ignore */ }
}

export async function getAllPendingOfflineSaves() {
  try {
    return await idbGetAll(STORE_QUEUE);
  } catch {
    return [];
  }
}

/**
 * Attempt to flush all queued offline project saves to MongoDB Atlas.
 * Returns count of successfully synced items.
 */
export async function flushOfflineSyncQueue(saveFn) {
  const queued = await getAllPendingOfflineSaves();
  let synced = 0;
  for (const entry of queued) {
    try {
      await saveFn(entry.projectId, entry.data);
      await clearPendingOfflineSave(entry.projectId);
      synced += 1;
    } catch {
      // Stop early if network is still offline
      break;
    }
  }
  return { synced, remaining: Math.max(0, queued.length - synced) };
}
