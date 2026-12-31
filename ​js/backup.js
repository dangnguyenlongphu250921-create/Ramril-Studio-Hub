/* ============================================================
   RAMRIL HUB — JSON BACKUP EXPORT & IMPORT
   ============================================================ */

import { APP_CONFIG } from './config.js';
import { isValidHttpUrl } from './utils.js';

export function buildBackupPayload(shortcuts, iconMap) {
  const icons = {};
  iconMap.forEach((dataUrl, id) => {
    icons[id] = dataUrl;
  });

  return {
    app: 'RAMRIL HUB',
    schemaVersion: APP_CONFIG.backupSchemaVersion,
    exportedAt: new Date().toISOString(),
    shortcuts,
    icons,
  };
}

export function downloadBackupFile(payload) {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ramril-hub-backup-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function parseAndValidateBackup(rawText) {
  let data;
  try {
    data = JSON.parse(rawText);
  } catch {
    throw new Error('Invalid JSON file. Could not parse backup.');
  }

  if (!data || !Array.isArray(data.shortcuts)) {
    throw new Error('Invalid backup structure: missing "shortcuts" array.');
  }

  const validSections = new Set(Object.values(APP_CONFIG.sections));
  const sanitizedShortcuts = [];

  for (const item of data.shortcuts) {
    if (!item || typeof item.id !== 'string' || typeof item.name !== 'string') {
      throw new Error('Backup contains a malformed shortcut record.');
    }
    if (!isValidHttpUrl(item.url)) {
      throw new Error(`Invalid URL for shortcut "${item.name}".`);
    }
    sanitizedShortcuts.push({
      id: item.id,
      name: item.name.trim(),
      url: item.url.trim(),
      section: validSections.has(item.section) ? item.section : APP_CONFIG.sections.OTHER,
      iconPath: typeof item.iconPath === 'string' ? item.iconPath : APP_CONFIG.defaultIconPath,
      createdAt: Number(item.createdAt) || Date.now(),
      updatedAt: Number(item.updatedAt) || Date.now(),
    });
  }

  const icons = data.icons && typeof data.icons === 'object' ? data.icons : {};
  return { shortcuts: sanitizedShortcuts, icons };
}
