/* ============================================================
   RAMRIL HUB — MAIN APPLICATION CONTROLLER
   ============================================================ */

import { APP_CONFIG } from './config.js';
import {
  seedIfEmpty,
  getAllShortcuts,
  saveShortcut,
  deleteShortcut,
  saveIcon,
  getIconMap,
  replaceAllData,
} from './db.js';
import {
  generateId,
  normalizeUrl,
  isValidHttpUrl,
  fileToResizedDataUrl,
} from './utils.js';
import {
  startAmbientGlitchLoop,
  triggerGlitchBurst,
  triggerTouchFlash,
} from './glitch.js';
import {
  buildBackupPayload,
  downloadBackupFile,
  parseAndValidateBackup,
} from './backup.js';
import { renderShortcuts, showToast } from './ui.js';

const state = {
  shortcuts: [],
  iconMap: new Map(),
  searchQuery: '',
  editingId: null,
  activeMenuId: null,
  pendingIconDataUrl: null,
  confirmCallback: null,
};

const el = {};

function cacheElements() {
  el.header = document.getElementById('heroHeader');
  el.heroTitle = document.getElementById('heroTitle');
  el.searchInput = document.getElementById('searchInput');
  el.searchClear = document.getElementById('searchClear');
  el.studioGrid = document.getElementById('studioGrid');
  el.otherGrid = document.getElementById('otherGrid');
  el.studioCount = document.getElementById('studioCount');
  el.otherCount = document.getElementById('otherCount');

  el.btnAdd = document.getElementById('btnAddShortcut');
  el.btnExport = document.getElementById('btnExportBackup');
  el.btnImport = document.getElementById('btnImportBackup');
  el.importFileInput = document.getElementById('importFileInput');

  el.shortcutModal = document.getElementById('shortcutModal');
  el.modalTitle = document.getElementById('modalTitle');
  el.shortcutForm = document.getElementById('shortcutForm');
  el.fieldName = document.getElementById('fieldName');
  el.fieldUrl = document.getElementById('fieldUrl');
  el.fieldSection = document.getElementById('fieldSection');
  el.fieldIcon = document.getElementById('fieldIcon');
  el.iconPreview = document.getElementById('iconPreview');
  el.formError = document.getElementById('formError');
  el.btnCloseModal = document.getElementById('btnCloseModal');
  el.btnCancelModal = document.getElementById('btnCancelModal');

  el.contextMenu = document.getElementById('contextMenu');
  el.quickIconInput = document.getElementById('quickIconInput');

  el.confirmModal = document.getElementById('confirmModal');
  el.confirmTitle = document.getElementById('confirmTitle');
  el.confirmMessage = document.getElementById('confirmMessage');
  el.btnConfirmCancel = document.getElementById('btnConfirmCancel');
  el.btnConfirmOk = document.getElementById('btnConfirmOk');

  el.toast = document.getElementById('toast');
}

function render() {
  renderShortcuts({
    shortcuts: state.shortcuts,
    iconMap: state.iconMap,
    query: state.searchQuery,
    studioGrid: el.studioGrid,
    otherGrid: el.otherGrid,
    studioCount: el.studioCount,
    otherCount: el.otherCount,
    onMenuClick: openContextMenu,
    onCardTap: (card) => triggerTouchFlash(card),
  });
}

async function refreshFromDB() {
  state.shortcuts = await getAllShortcuts();
  state.iconMap = await getIconMap();
  render();
}

function openShortcutModal(shortcut = null) {
  state.editingId = shortcut ? shortcut.id : null;
  state.pendingIconDataUrl = null;
  el.formError.textContent = '';
  el.fieldIcon.value = '';

  if (shortcut) {
    el.modalTitle.textContent = 'EDIT SHORTCUT';
    el.fieldName.value = shortcut.name;
    el.fieldUrl.value = shortcut.url;
    el.fieldSection.value = shortcut.section;
    el.iconPreview.src =
      state.iconMap.get(shortcut.id) ||
      shortcut.iconPath ||
      APP_CONFIG.defaultIconPath;
  } else {
    el.modalTitle.textContent = 'ADD SHORTCUT';
    el.fieldName.value = '';
    el.fieldUrl.value = '';
    el.fieldSection.value = APP_CONFIG.sections.STUDIO;
    el.iconPreview.src = APP_CONFIG.defaultIconPath;
  }

  el.shortcutModal.classList.add('is-open');
  el.fieldName.focus();
}

function closeShortcutModal() {
  el.shortcutModal.classList.remove('is-open');
  state.editingId = null;
  state.pendingIconDataUrl = null;
}

function openConfirmModal(title, message, onConfirm) {
  el.confirmTitle.textContent = title;
  el.confirmMessage.textContent = message;
  state.confirmCallback = onConfirm;
  el.confirmModal.classList.add('is-open');
}

function closeConfirmModal() {
  el.confirmModal.classList.remove('is-open');
  state.confirmCallback = null;
}

function openContextMenu(item, anchorBtn) {
  state.activeMenuId = item.id;
  const moveLabel =
    item.section === APP_CONFIG.sections.STUDIO
      ? 'MOVE TO OTHER'
      : 'MOVE TO STUDIO';
  el.contextMenu.querySelector('[data-action="move"]').textContent = moveLabel;

  el.contextMenu.classList.add('is-open');
  const rect = anchorBtn.getBoundingClientRect();
  const menuW = el.contextMenu.offsetWidth || 200;
  const menuH = el.contextMenu.offsetHeight || 210;

  let left = rect.right - menuW;
  let top = rect.bottom + 6;
  if (left < 10) left = 10;
  if (top + menuH > window.innerHeight - 10) top = rect.top - menuH - 6;

  el.contextMenu.style.left = `${left}px`;
  el.contextMenu.style.top = `${top}px`;
}

function closeContextMenu() {
  el.contextMenu.classList.remove('is-open');
  state.activeMenuId = null;
}

function bindEvents() {
  // Search
  el.searchInput.addEventListener('input', () => {
    state.searchQuery = el.searchInput.value;
    el.searchClear.classList.toggle('is-visible', state.searchQuery.length > 0);
    render();
  });

  el.searchInput.addEventListener('focus', () => {
    triggerGlitchBurst(el.heroTitle);
  });

  el.searchClear.addEventListener('click', () => {
    el.searchInput.value = '';
    state.searchQuery = '';
    el.searchClear.classList.remove('is-visible');
    el.searchInput.focus();
    render();
  });

  // Add shortcut
  el.btnAdd.addEventListener('click', () => openShortcutModal(null));
  el.btnCloseModal.addEventListener('click', closeShortcutModal);
  el.btnCancelModal.addEventListener('click', closeShortcutModal);
  el.shortcutModal.addEventListener('click', (e) => {
    if (e.target === el.shortcutModal) closeShortcutModal();
  });

  // Icon file upload in modal
  el.fieldIcon.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToResizedDataUrl(file);
      state.pendingIconDataUrl = dataUrl;
      el.iconPreview.src = dataUrl;
      el.formError.textContent = '';
    } catch (err) {
      el.formError.textContent = err.message;
    }
  });

  // Save shortcut form
  el.shortcutForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = el.fieldName.value.trim();
    const url = normalizeUrl(el.fieldUrl.value);
    const section = el.fieldSection.value;

    if (!name) {
      el.formError.textContent = 'Shortcut name is required.';
      return;
    }
    if (!isValidHttpUrl(url)) {
      el.formError.textContent = 'Enter a valid http(s) URL.';
      return;
    }

    const existing = state.editingId
      ? state.shortcuts.find((s) => s.id === state.editingId)
      : null;

    const record = {
      id: existing ? existing.id : generateId(),
      name,
      url,
      section,
      iconPath: existing ? existing.iconPath : APP_CONFIG.defaultIconPath,
      createdAt: existing ? existing.createdAt : Date.now(),
      updatedAt: Date.now(),
    };

    await saveShortcut(record);
    if (state.pendingIconDataUrl) {
      await saveIcon(record.id, state.pendingIconDataUrl);
    }

    closeShortcutModal();
    await refreshFromDB();
    triggerGlitchBurst(el.heroTitle);
    showToast(el.toast, existing ? 'SHORTCUT UPDATED' : 'SHORTCUT ADDED');
  });

  // Context menu actions
  el.contextMenu.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn || !state.activeMenuId) return;
    const action = btn.dataset.action;
    const item = state.shortcuts.find((s) => s.id === state.activeMenuId);
    closeContextMenu();
    if (!item) return;

    if (action === 'icon') {
      el.quickIconInput.dataset.targetId = item.id;
      el.quickIconInput.click();
    } else if (action === 'rename' || action === 'edit-url') {
      openShortcutModal(item);
      if (action === 'edit-url') {
        setTimeout(() => el.fieldUrl.focus(), 40);
      }
    } else if (action === 'move') {
      const nextSection =
        item.section === APP_CONFIG.sections.STUDIO
          ? APP_CONFIG.sections.OTHER
          : APP_CONFIG.sections.STUDIO;
      await saveShortcut({ ...item, section: nextSection, updatedAt: Date.now() });
      await refreshFromDB();
      showToast(el.toast, `MOVED TO ${nextSection.toUpperCase()}`);
    } else if (action === 'delete') {
      openConfirmModal(
        'DELETE SHORTCUT',
        `Remove "${item.name}" from RAMRIL HUB? This cannot be undone.`,
        async () => {
          await deleteShortcut(item.id);
          await refreshFromDB();
          showToast(el.toast, 'SHORTCUT DELETED');
        }
      );
    }
  });

  el.quickIconInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    const targetId = el.quickIconInput.dataset.targetId;
    el.quickIconInput.value = '';
    if (!file || !targetId) return;
    try {
      const dataUrl = await fileToResizedDataUrl(file);
      await saveIcon(targetId, dataUrl);
      await refreshFromDB();
      showToast(el.toast, 'ICON UPDATED');
    } catch (err) {
      showToast(el.toast, err.message);
    }
  });

  // Dismiss context menu
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#contextMenu') && !e.target.closest('[data-menu-id]')) {
      closeContextMenu();
    }
  });
  window.addEventListener('scroll', closeContextMenu, { passive: true });
  window.addEventListener('resize', closeContextMenu);

  // Confirm modal
  el.btnConfirmCancel.addEventListener('click', closeConfirmModal);
  el.confirmModal.addEventListener('click', (e) => {
    if (e.target === el.confirmModal) closeConfirmModal();
  });
  el.btnConfirmOk.addEventListener('click', async () => {
    const cb = state.confirmCallback;
    closeConfirmModal();
    if (cb) await cb();
  });

  // Export backup
  el.btnExport.addEventListener('click', () => {
    const payload = buildBackupPayload(state.shortcuts, state.iconMap);
    downloadBackupFile(payload);
    showToast(el.toast, 'BACKUP EXPORTED');
  });

  // Import backup
  el.btnImport.addEventListener('click', () => el.importFileInput.click());
  el.importFileInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    el.importFileInput.value = '';
    if (!file) return;

    try {
      const raw = await file.text();
      const parsed = parseAndValidateBackup(raw);
      openConfirmModal(
        'RESTORE BACKUP',
        `Replace all current shortcuts with ${parsed.shortcuts.length} entries from "${file.name}"?`,
        async () => {
          await replaceAllData(parsed.shortcuts, parsed.icons);
          await refreshFromDB();
          triggerGlitchBurst(el.heroTitle);
          showToast(el.toast, 'BACKUP RESTORED');
        }
      );
    } catch (err) {
      showToast(el.toast, err.message);
    }
  });
}

async function init() {
  cacheElements();
  bindEvents();
  await seedIfEmpty();
  await refreshFromDB();
  startAmbientGlitchLoop(el.header, el.heroTitle);
}

document.addEventListener('DOMContentLoaded', init);
