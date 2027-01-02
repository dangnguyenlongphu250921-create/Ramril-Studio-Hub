(() => {
  'use strict';

  const DB_NAME = 'RamrilHubDB';
  const DB_VERSION = 1;
  const STORE_SHORTCUTS = 'shortcuts';
  const STORE_ICONS = 'icons';

  const SEED_SHORTCUTS = [
    { id: 'seed-1', name: 'GitHub', url: 'https://github.com', section: 'studio', iconId: null, updatedAt: Date.now() - 2000 },
    { id: 'seed-2', name: 'YouTube', url: 'https://youtube.com', section: 'other', iconId: null, updatedAt: Date.now() - 1000 }
  ];

  const state = {
    shortcuts: [],
    iconMap: new Map(),
    searchQuery: '',
    editingId: null,
    activeMenuId: null,
    confirmCallback: null
  };

  const el = {};
  let dbPromise;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_SHORTCUTS)) db.createObjectStore(STORE_SHORTCUTS, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(STORE_ICONS)) db.createObjectStore(STORE_ICONS, { keyPath: 'id' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return dbPromise;
  }

  async function dbRequest(storeName, mode, operation) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const request = operation(tx.objectStore(storeName));
      if (request) {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      } else {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      }
    });
  }

  const getAllShortcuts = () => dbRequest(STORE_SHORTCUTS, 'readonly', store => store.getAll());
  const saveShortcut = item => dbRequest(STORE_SHORTCUTS, 'readwrite', store => store.put(item));
  const deleteShortcut = id => dbRequest(STORE_SHORTCUTS, 'readwrite', store => store.delete(id));
  const saveIcon = (id, dataUrl) => dbRequest(STORE_ICONS, 'readwrite', store => store.put({ id, dataUrl }));
  const getAllIcons = () => dbRequest(STORE_ICONS, 'readonly', store => store.getAll());

  async function getIconMap() {
    const rows = await getAllIcons();
    return new Map((rows || []).map(row => [row.id, row.dataUrl]));
  }

  async function replaceAllData(shortcuts, icons) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_SHORTCUTS, STORE_ICONS], 'readwrite');
      const shortcutsStore = tx.objectStore(STORE_SHORTCUTS);
      const iconsStore = tx.objectStore(STORE_ICONS);
      shortcutsStore.clear();
      iconsStore.clear();
      (shortcuts || []).forEach(item => shortcutsStore.put(item));
      (icons || []).forEach(icon => iconsStore.put(icon));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Backup restore failed.'));
    });
  }

  async function seedIfEmpty() {
    const existing = await getAllShortcuts();
    if (!existing || existing.length === 0) {
      for (const item of SEED_SHORTCUTS) await saveShortcut(item);
    }
  }

  const genId = () => 'node-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);

  function normalizeUrl(raw) {
    const value = String(raw || '').trim();
    if (!value) return '';
    return /^https?:\/\//i.test(value) ? value : 'https://' + value;
  }

  function isValidUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
      return false;
    }
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function fileToResizedDataUrl(file, maxSize = 128) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Cannot read image file.'));
      reader.onload = () => {
        const image = new Image();
        image.onerror = () => reject(new Error('Invalid image file.'));
        image.onload = () => {
          const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(image.width * scale));
          canvas.height = Math.max(1, Math.round(image.height * scale));
          const context = canvas.getContext('2d');
          if (!context) return reject(new Error('Image processing is unavailable.'));
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/png'));
        };
        image.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function showToast(message) {
    if (!el.toast) return;
    el.toast.textContent = message;
    el.toast.classList.add('is-visible');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => el.toast.classList.remove('is-visible'), 2200);
  }

  function renderCards(grid, items) {
    if (!grid) return;
    if (!items.length) {
      grid.innerHTML = '<div class="empty-state">NO NODES</div>';
      return;
    }
    grid.innerHTML = items.map(item => {
      const iconUrl = item.iconId ? state.iconMap.get(item.iconId) : '';
      const iconContent = iconUrl
        ? `<img src="${escapeHtml(iconUrl)}" alt="" />`
        : `<span>${escapeHtml((item.name || '?').slice(0, 2).toUpperCase())}</span>`;
      return `
        <div class="node-card" data-id="${escapeHtml(item.id)}">
          <a class="node-card__link" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">
            <div class="node-card__icon">${iconContent}</div>
            <div class="node-card__meta">
              <div class="node-card__name">${escapeHtml(item.name)}</div>
              <div class="node-card__url">${escapeHtml(item.url)}</div>
            </div>
          </a>
          <button type="button" class="node-card__menu-btn" data-menu-id="${escapeHtml(item.id)}" aria-label="Menu">⋮</button>
        </div>`;
    }).join('');
  }

  function renderAll() {
    const query = state.searchQuery.trim().toLowerCase();
    const filtered = query
      ? state.shortcuts.filter(item => (item.name || '').toLowerCase().includes(query) || (item.url || '').toLowerCase().includes(query))
      : state.shortcuts;
    const studio = filtered.filter(item => (item.section || 'studio') === 'studio');
    const other = filtered.filter(item => item.section === 'other');
    if (el.studioCount) el.studioCount.textContent = String(studio.length).padStart(2, '0') + ' NODES';
    if (el.otherCount) el.otherCount.textContent = String(other.length).padStart(2, '0') + ' NODES';
    renderCards(el.studioGrid, studio);
    renderCards(el.otherGrid, other);
  }

  async function refreshFromDB() {
    state.shortcuts = await getAllShortcuts() || [];
    state.iconMap = await getIconMap();
    renderAll();
  }

  function openShortcutModal(item = null) {
    state.editingId = item ? item.id : null;
    el.modalTitle.textContent = item ? 'EDIT SHORTCUT' : 'ADD SHORTCUT';
    el.fieldName.value = item?.name || '';
    el.fieldUrl.value = item?.url || '';
    el.fieldSection.value = item?.section === 'other' ? 'other' : 'studio';
    el.fieldIcon.value = '';
    el.formError.textContent = '';
    const iconUrl = item?.iconId ? state.iconMap.get(item.iconId) : '';
    el.iconPreview.src = iconUrl || './\u200bassets/icons/default.svg';
    el.iconPreview.dataset.dataUrl = iconUrl || '';
    el.shortcutModal.classList.add('is-open');
    setTimeout(() => el.fieldName.focus(), 40);
  }

  function closeShortcutModal() {
    el.shortcutModal.classList.remove('is-open');
    state.editingId = null;
  }

  function openConfirmModal(title, message, callback) {
    el.confirmTitle.textContent = title;
    el.confirmMessage.textContent = message;
    state.confirmCallback = callback;
    el.confirmModal.classList.add('is-open');
  }

  function closeConfirmModal() {
    el.confirmModal.classList.remove('is-open');
    state.confirmCallback = null;
  }

  function openContextMenu(id, x, y) {
    state.activeMenuId = id;
    el.contextMenu.style.left = Math.min(innerWidth - 180, Math.max(8, x)) + 'px';
    el.contextMenu.style.top = Math.min(innerHeight - 190, Math.max(8, y)) + 'px';
    el.contextMenu.classList.add('is-open');
  }

  function closeContextMenu() {
    el.contextMenu.classList.remove('is-open');
    state.activeMenuId = null;
  }

  function cacheElements() {
    [
      'searchInput', 'searchClear', 'studioGrid', 'otherGrid', 'studioCount', 'otherCount',
      'btnAddShortcut', 'btnExportBackup', 'btnImportBackup', 'importFileInput',
      'shortcutModal', 'modalTitle', 'shortcutForm', 'fieldName', 'fieldUrl', 'fieldSection',
      'fieldIcon', 'iconPreview', 'formError', 'btnCloseModal', 'btnCancelModal',
      'contextMenu', 'quickIconInput', 'confirmModal', 'confirmTitle', 'confirmMessage',
      'btnConfirmCancel', 'btnConfirmOk', 'toast'
    ].forEach(id => { el[id] = document.getElementById(id); });
  }

  function bindEvents() {
    el.btnAddShortcut.addEventListener('click', () => openShortcutModal());
    el.searchInput.addEventListener('input', event => {
      state.searchQuery = event.target.value || '';
      renderAll();
    });
    el.searchClear.addEventListener('click', () => {
      el.searchInput.value = '';
      state.searchQuery = '';
      renderAll();
    });

    el.btnCloseModal.addEventListener('click', closeShortcutModal);
    el.btnCancelModal.addEventListener('click', closeShortcutModal);
    el.shortcutModal.addEventListener('click', event => {
      if (event.target === el.shortcutModal) closeShortcutModal();
    });

    el.fieldIcon.addEventListener('change', async event => {
      const file = event.target.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await fileToResizedDataUrl(file);
        el.iconPreview.src = dataUrl;
        el.iconPreview.dataset.dataUrl = dataUrl;
      } catch (error) {
        el.formError.textContent = error.message;
      }
    });

    el.shortcutForm.addEventListener('submit', async event => {
      event.preventDefault();
      const name = el.fieldName.value.trim();
      const url = normalizeUrl(el.fieldUrl.value);
      const section = el.fieldSection.value === 'other' ? 'other' : 'studio';
      if (!name) return void (el.formError.textContent = 'Name is required.');
      if (!isValidUrl(url)) return void (el.formError.textContent = 'Enter a valid http/https URL.');

      const existing = state.editingId ? state.shortcuts.find(item => item.id === state.editingId) : null;
      const id = existing?.id || genId();
      let iconId = existing?.iconId || null;
      const previewDataUrl = el.iconPreview.dataset.dataUrl;
      if (previewDataUrl) {
        iconId = 'icon-' + id;
        await saveIcon(iconId, previewDataUrl);
      }
      await saveShortcut({ id, name, url, section, iconId, updatedAt: Date.now() });
      closeShortcutModal();
      await refreshFromDB();
      showToast(existing ? 'SHORTCUT UPDATED' : 'SHORTCUT ADDED');
    });

    const handleGridMenu = event => {
      const button = event.target.closest('[data-menu-id]');
      if (!button) return;
      event.preventDefault();
      event.stopPropagation();
      const rect = button.getBoundingClientRect();
      openContextMenu(button.dataset.menuId, rect.left, rect.bottom + 4);
    };
    el.studioGrid.addEventListener('click', handleGridMenu);
    el.otherGrid.addEventListener('click', handleGridMenu);

    el.contextMenu.addEventListener('click', async event => {
      const button = event.target.closest('[data-action]');
      if (!button || !state.activeMenuId) return;
      const action = button.dataset.action;
      const item = state.shortcuts.find(entry => entry.id === state.activeMenuId);
      closeContextMenu();
      if (!item) return;

      if (action === 'edit' || action === 'edit-url') {
        openShortcutModal(item);
        if (action === 'edit-url') setTimeout(() => el.fieldUrl.focus(), 40);
      } else if (action === 'change-icon') {
        el.quickIconInput.dataset.targetId = item.id;
        el.quickIconInput.value = '';
        el.quickIconInput.click();
      } else if (action === 'move') {
        await saveShortcut({ ...item, section: item.section === 'studio' ? 'other' : 'studio', updatedAt: Date.now() });
        await refreshFromDB();
        showToast('SECTION UPDATED');
      } else if (action === 'delete') {
        openConfirmModal('DELETE SHORTCUT', `Remove "${item.name}"?`, async () => {
          await deleteShortcut(item.id);
          await refreshFromDB();
          showToast('SHORTCUT DELETED');
        });
      }
    });

    el.quickIconInput.addEventListener('change', async event => {
      const file = event.target.files?.[0];
      const targetId = el.quickIconInput.dataset.targetId;
      el.quickIconInput.value = '';
      if (!file || !targetId) return;
      try {
        const dataUrl = await fileToResizedDataUrl(file);
        const iconId = 'icon-' + targetId;
        await saveIcon(iconId, dataUrl);

        // Critical fix: update the shortcut's iconId as well as saving the image.
        const shortcut = state.shortcuts.find(item => item.id === targetId);
        if (!shortcut) throw new Error('Shortcut no longer exists.');
        await saveShortcut({ ...shortcut, iconId, updatedAt: Date.now() });

        await refreshFromDB();
        showToast('ICON UPDATED');
      } catch (error) {
        showToast(error.message || 'ICON UPDATE FAILED');
      }
    });

    document.addEventListener('click', event => {
      if (!event.target.closest('#contextMenu') && !event.target.closest('[data-menu-id]')) closeContextMenu();
    });

    el.btnConfirmCancel.addEventListener('click', closeConfirmModal);
    el.confirmModal.addEventListener('click', event => {
      if (event.target === el.confirmModal) closeConfirmModal();
    });
    el.btnConfirmOk.addEventListener('click', async () => {
      const callback = state.confirmCallback;
      closeConfirmModal();
      if (callback) await callback();
    });

    el.btnExportBackup.addEventListener('click', () => {
      const payload = {
        app: 'RAMRIL HUB',
        version: 1,
        exportedAt: new Date().toISOString(),
        shortcuts: state.shortcuts,
        icons: Array.from(state.iconMap, ([id, dataUrl]) => ({ id, dataUrl }))
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = 'ramril-hub-backup.json';
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      showToast('BACKUP EXPORTED');
    });

    el.btnImportBackup.addEventListener('click', () => el.importFileInput.click());
    el.importFileInput.addEventListener('change', async event => {
      const file = event.target.files?.[0];
      el.importFileInput.value = '';
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (!Array.isArray(parsed.shortcuts) || !Array.isArray(parsed.icons)) throw new Error('Invalid backup format.');
        openConfirmModal('RESTORE BACKUP', `Replace shortcuts with ${parsed.shortcuts.length} entries from "${file.name}"?`, async () => {
          await replaceAllData(parsed.shortcuts, parsed.icons);
          await refreshFromDB();
          showToast('BACKUP RESTORED');
        });
      } catch {
        showToast('INVALID BACKUP FILE');
      }
    });
  }

  async function init() {
    cacheElements();
    bindEvents();
    await seedIfEmpty();
    await refreshFromDB();
  }

  function start() {
    init().catch(error => {
      console.error('[RAMRIL HUB] Initialization failed:', error);
      showToast('HUB FAILED TO LOAD');
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
