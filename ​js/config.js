/* ============================================================
   RAMRIL HUB — CONFIGURATION & DEFAULT SEED DATA
   ============================================================ */

export const APP_CONFIG = {
  dbName: 'ramril_hub_db',
  dbVersion: 1,
  storeShortcuts: 'shortcuts',
  storeIcons: 'icons',
  prefsKey: 'ramril_hub_prefs_v2',
  backupSchemaVersion: 2,
  sections: {
    STUDIO: 'studio',
    OTHER: 'other',
  },
  defaultIconPath: './assets/icons/default.svg',
};

export const SEED_SHORTCUTS = [
  {
    id: 'seed-ramril-music',
    name: 'RAMRIL MUSIC',
    url: 'https://music.youtube.com',
    section: 'studio',
    iconPath: './assets/icons/music.svg',
    createdAt: 1700000001000,
    updatedAt: 1700000001000,
  },
  {
    id: 'seed-ramril-english',
    name: 'RAMRIL ENGLISH',
    url: 'https://translate.google.com',
    section: 'studio',
    iconPath: './assets/icons/english.svg',
    createdAt: 1700000002000,
    updatedAt: 1700000002000,
  },
  {
    id: 'seed-ramril-weather',
    name: 'RAMRIL WEATHER',
    url: 'https://www.windy.com',
    section: 'studio',
    iconPath: './assets/icons/weather.svg',
    createdAt: 1700000003000,
    updatedAt: 1700000003000,
  },
];
