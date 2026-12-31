/* ============================================================
   RAMRIL HUB — INDEXEDDB & LOCALSTORAGE LAYER
   ============================================================ */

import { APP_CONFIG, SEED_SHORTCUTS } from './config.js';

let dbPromise = null;

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(APP_CONFIG.dbName, APP_CONFIG.dbVersion);

    req.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(APP_CONFIG.storeShortcuts)) {
        db.createObjectStore(APP_CONFIG.storeShortcuts, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(APP_CONFIG.storeIcons)) {
        db.createObjectStore(APP_CONFIG.storeIcons, { keyPath: 'id' });
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

export async function getAllShortcuts() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(APP_CONFIG.storeShortcuts, 'readonly');
    const store = tx.objectStore(APP_CONFIG.storeShortcuts);
    const req = store.getAll();
    req.onsuccess = () => {
      const items = req.result || [];
      items.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      resolve(items);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function saveShortcut(shortcut) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(APP_CONFIG.storeShortcuts, 'readwrite');
    tx.objectStore(APP_CONFIG.storeShortcuts).put(shortcut);
    tx.oncomplete = () => resolve(shortcut);
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteShortcut(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      [APP_CONFIG.storeShortcuts, APP_CONFIG.storeIcons],
      'readwrite'
    );
    tx.objectStore(APP_CONFIG.storeShortcuts).delete(id);
    tx.objectStore(APP_CONFIG.storeIcons).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveIcon(id, dataUrl) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(APP_CONFIG.storeIcons, 'readwrite');
    tx.objectStore(APP_CONFIG.storeIcons).put({ id, dataUrl });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getIconMap() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(APP_CONFIG.storeIcons, 'readonly');
    const req = tx.objectStore(APP_CONFIG.storeIcons).getAll();
    req.onsuccess = () => {
      const map = new Map();
      (req.result || []).forEach((entry) => map.set(entry.id, entry.dataUrl));
      resolve(map);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function replaceAllData(shortcuts, icons = {}) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      [APP_CONFIG.storeShortcuts, APP_CONFIG.storeIcons],
      'readwrite'
    );
    const sStore = tx.objectStore(APP_CONFIG.storeShortcuts);
    const iStore = tx.objectStore(APP_CONFIG.storeIcons);
    sStore.clear();
    iStore.clear();

    shortcuts.forEach((s) => sStore.put(s));
    Object.entries(icons).forEach(([id, dataUrl]) => {
      if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) {
        iStore.put({ id, dataUrl });
      }
    });

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function seedIfEmpty() {
  const prefs = loadPrefs();
  const existing = await getAllShortcuts();
  if (existing.length === 0 && !prefs.initialized) {
    for (const item of SEED_SHORTCUTS) {
      await saveShortcut(item);
    }
    savePrefs({ ...prefs, initialized: true });
    return SEED_SHORTCUTS;
  }
  return existing;
}

export function loadPrefs() {
  try {
    const raw = localStorage.getItem(APP_CONFIG.prefsKey);
    return raw ? JSON.parse(raw) : { initialized: false, lastSearch: '' };
  } catch {
    return { initialized: false, lastSearch: '' };
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(APP_CONFIG.prefsKey, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}
