(() => {
  const DB_NAME = 'RamrilHubDB';
  const DB_VERSION = 1;
  const STORE_SHORTCUTS = 'shortcuts';
  const STORE_ICONS = 'icons';

  const SEED_SHORTCUTS = [
    {
      id: 'seed-1',
      name: 'GitHub',
      url: 'https://github.com',
      section: 'studio',
      iconId: null,
      updatedAt: Date.now() - 2000,
    },
    {
      id: 'seed-2',
      name: 'YouTube',
      url: 'https://youtube.com',
      section: 'other',
      iconId: null,
      updatedAt: Date.now() - 1000,
    },
  ];

  const state = {
    shortcuts: [],
    iconMap: new Map(),
    searchQuery: '',
    editingId: null,
    activeMenuId: null,
    confirmCallback: null,
  };

  const el = {};
  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_SHORTCUTS)) {
          db.createObjectStore(STORE_SHORTCUTS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_ICONS)) {
          db.createObjectStore(STORE_ICONS, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function getAllShortcuts() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_SHORTCUTS, 'readonly');
      const req = tx.objectStore(STORE_SHORTCUTS).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveShortcut(item) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_SHORTCUTS, 'readwrite');
      tx.objectStore(STORE_SHORTCUTS).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function deleteShortcut(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_SHORTCUTS, 'readwrite');
      tx.objectStore(STORE_SHORTCUTS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function saveIcon(id, dataUrl) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_ICONS, 'readwrite');
      tx.objectStore(STORE_ICONS).put({ id, dataUrl });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getIconMap() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_ICONS, 'readonly');
      const req = tx.objectStore(STORE_ICONS).getAll();
      req.onsuccess = () => {
        const map = new Map();
        for (const row of req.result || []) map.set(row.id, row.dataUrl);
        resolve(map);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async function replaceAllData(shortcuts, icons) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_SHORTCUTS, STORE_ICONS], 'readwrite');
      const sStore = tx.objectStore(STORE_SHORTCUTS);
      const iStore = tx.objectStore(STORE_ICONS);
      sStore.clear();
      iStore.clear();
      for (const item of shortcuts) sStore.put(item);
      for (const icon of icons) iStore.put(icon);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function seedIfEmpty() {
    const existing = await getAllShortcuts();
    if (existing.length > 0) return;
    for (const item of SEED_SHORTCUTS) await saveShortcut(item);
  }

  function genId() {
    return 'node-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function normalizeUrl(raw) {
    const trimmed = (raw || '').trim();
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return 'https://' + trimmed;
  }

  function isValidUrl(url) {
    try {
      const u = new URL(url);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  }

  function fileToResizedDataUrl(file, maxSize = 128) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Cannot read image file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file.'));
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/png', 0.9));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function showToast(msg) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.classList.add('is-visible');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.toast.classList.remove('is-visible'), 2200);
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderCards(grid, items) {
    if (!grid) return;
    if (!items.length) {
      grid.innerHTML = '<div class="empty-state">NO NODES</div>';
      return;
    }
    grid.innerHTML = items
      .map((item) => {
        const iconUrl = item.iconId ? state.iconMap.get(item.iconId) : '';
        const letter = escapeHtml((item.name || '?').slice(0, 2).toUpperCase());
        const iconHtml = iconUrl
          ? `<img src="${escapeHtml(iconUrl)}" alt="" />`
          : `<span>${letter}</span>`;
        return `
          <div class="node-card" data-id="${escapeHtml(item.id)}">
            <a class="node-card__link" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">
              <div class="node-card__icon">${iconHtml}</div>
              <div class="node-card__meta">
                <div class="node-card__name">${escapeHtml(item.name)}</div>
                <div class="node-card__url">${escapeHtml(item.url)}</div>
              </div>
            </a>
            <button type="button" class="node-card__menu-btn" data-menu-id="${escapeHtml(item.id)}" aria-label="Menu">⋮</button>
          </div>
        `;
      })
      .join('');
  }

  function renderAll() {
    const q = state.searchQuery.trim().toLowerCase();
    const filtered = q
      ? state.shortcuts.filter(
          (s) => s.name.toLowerCase().includes(q) || s.url.toLowerCase().includes(q)
        )
      : state.shortcuts;

    const studio = filtered.filter((s) => (s.section || 'studio') === 'studio');
    const other = filtered.filter((s) => s.section === 'other');

    if (el.studioCount) el.studioCount.textContent = pad2(studio.length);
    if (el.otherCount) el.otherCount.textContent = pad2(other.length);

    renderCards(el.studioGrid, studio);
    renderCards(el.otherGrid, other);
  }

  function openShortcutModal(item = null) {
    if (!el.shortcutModal) return;
    state.editingId = item ? item.id : null;
    if (el.modalTitle) el.modalTitle.textContent = item ? 'EDIT SHORTCUT' : 'ADD SHORTCUT';
    if (el.fieldName) el.fieldName.value = item ? item.name : '';
    if (el.fieldUrl) el.fieldUrl.value = item ? item.url : '';
    if (el.fieldSection) el.fieldSection.value = item ? item.section : 'studio';
    if (el.fieldIcon) el.fieldIcon.value = '';
    if (el.formError) el.formError.textContent = '';

    const iconUrl = item && item.iconId ? state.iconMap.get(item.iconId) : '';
    if (el.iconPreview) {
      el.iconPreview.innerHTML = iconUrl ? `<img src="${escapeHtml(iconUrl)}" alt="" />` : '';
      el.iconPreview.dataset.dataUrl = iconUrl || '';
    }
    el.shortcutModal.classList.add('is-open');
    setTimeout(() => el.fieldName && el.fieldName.focus(), 40);
  }

  function closeShortcutModal() {
    if (el.shortcutModal) el.shortcutModal.classList.remove('is-open');
    state.editingId = null;
  }

  function openConfirmModal(title, message, onOk) {
    if (!el.confirmModal) return;
    if (el.confirmTitle) el.confirmTitle.textContent = title;
    if (el.confirmMessage) el.confirmMessage.textContent = message;
    state.confirmCallback = onOk;
    el.confirmModal.classList.add('is-open');
  }

  function closeConfirmModal() {
    if (el.confirmModal) el.confirmModal.classList.remove('is-open');
    state.confirmCallback = null;
  }

  function openContextMenu(id, x, y) {
    if (!el.contextMenu) return;
    state.activeMenuId = id;
    el.contextMenu.style.left = Math.min(window.innerWidth - 180, Math.max(8, x)) + 'px';
    el.contextMenu.style.top = Math.min(window.innerHeight - 180, Math.max(8, y)) + 'px';
    el.contextMenu.classList.add('is-open');
  }

  function closeContextMenu() {
    if (el.contextMenu) el.contextMenu.classList.remove('is-open');
    state.activeMenuId = null;
  }

  async function refreshFromDB() {
    state.shortcuts = await getAllShortcuts();
    state.iconMap = await getIconMap();
    renderAll();
  }

  function cacheElements() {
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

  function bindEvents() {
    el.btnAdd?.addEventListener('click', () => openShortcutModal(null));

    el.searchInput?.addEventListener('input', (e) => {
      state.searchQuery = e.target.value || '';
      renderAll();
    });

    el.searchClear?.addEventListener('click', () => {
      if (el.searchInput) el.searchInput.value = '';
      state.searchQuery = '';
      renderAll();
    });

    el.btnCloseModal?.addEventListener('click', closeShortcutModal);
    el.btnCancelModal?.addEventListener('click', closeShortcutModal);
    el.shortcutModal?.addEventListener('click', (e) => {
      if (e.target === el.shortcutModal) closeShortcutModal();
    });

    el.fieldIcon?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await fileToResizedDataUrl(file);
        if (el.iconPreview) {
          el.iconPreview.innerHTML = `<img src="${escapeHtml(dataUrl)}" alt="" />`;
          el.iconPreview.dataset.dataUrl = dataUrl;
        }
      } catch (err) {
        if (el.formError) el.formError.textContent = err.message;
      }
    });

    el.shortcutForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = (el.fieldName?.value || '').trim();
      const url = normalizeUrl(el.fieldUrl?.value || '');
      const section = el.fieldSection?.value === 'other' ? 'other' : 'studio';

      if (!name) {
        if (el.formError) el.formError.textContent = 'Name is required.';
        return;
      }
      if (!isValidUrl(url)) {
        if (el.formError) el.formError.textContent = 'Enter a valid http/https URL.';
        return;
      }

      const existing = state.editingId
        ? state.shortcuts.find((s) => s.id === state.editingId)
        : null;
      const id = existing ? existing.id : genId();

      let iconId = existing ? existing.iconId : null;
      const previewDataUrl = el.iconPreview?.dataset.dataUrl;
      if (previewDataUrl) {
        iconId = 'icon-' + id;
        await saveIcon(iconId, previewDataUrl);
      }

      await saveShortcut({
        id,
        name,
        url,
        section,
        iconId,
        updatedAt: Date.now(),
      });

      closeShortcutModal();
      await refreshFromDB();
      showToast(existing ? 'SHORTCUT UPDATED' : 'SHORTCUT ADDED');
    });

    const onGridMenuClick = (e) => {
      const btn = e.target.closest('[data-menu-id]');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      const rect = btn.getBoundingClientRect();
      openContextMenu(btn.dataset.menuId, rect.left, rect.bottom + 4);
    };
    el.studioGrid?.addEventListener('click', onGridMenuClick);
    el.otherGrid?.addEventListener('click', onGridMenuClick);

    el.contextMenu?.addEventListener('click', async (e) => {
      const actionBtn = e.target.closest('[data-action]');
      if (!actionBtn || !state.activeMenuId) return;
      const action = actionBtn.dataset.action;
      const item = state.shortcuts.find((s) => s.id === state.activeMenuId);
      closeContextMenu();
      if (!item) return;

      if (action === 'edit' || action === 'edit-url') {
        openShortcutModal(item);
        if (action === 'edit-url') setTimeout(() => el.fieldUrl?.focus(), 40);
      } else if (action === 'change-icon') {
        if (el.quickIconInput) {
          el.quickIconInput.dataset.targetId = 'icon-' + item.id;
          el.quickIconInput.click();
        }
      } else if (action === 'move') {
        const nextSection = item.section === 'studio' ? 'other' : 'studio';
        await saveShortcut({ ...item, section: nextSection, updatedAt: Date.now() });
        await refreshFromDB();
        showToast('MOVED TO ' + nextSection.toUpperCase());
      } else if (action === 'delete') {
        openConfirmModal(
          'DELETE SHORTCUT',
          `Remove "${item.name}"?`,
          async () => {
            await deleteShortcut(item.id);
            await refreshFromDB();
            showToast('SHORTCUT DELETED');
          }
        );
      }
    });

    el.quickIconInput?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      const targetId = el.quickIconInput.dataset.targetId;
      el.quickIconInput.value = '';
      if (!file || !targetId) return;
      try {
        const dataUrl = await fileToResizedDataUrl(file);
        await saveIcon(targetId, dataUrl);
        await refreshFromDB();
        showToast('ICON UPDATED');
      } catch (err) {
        showToast(err.message);
      }
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('#contextMenu') && !e.target.closest('[data-menu-id]')) {
        closeContextMenu();
      }
    });

    el.btnConfirmCancel?.addEventListener('click', closeConfirmModal);
    el.confirmModal?.addEventListener('click', (e) => {
      if (e.target === el.confirmModal) closeConfirmModal();
    });
    el.btnConfirmOk?.addEventListener('click', async () => {
      const cb = state.confirmCallback;
      closeConfirmModal();
      if (cb) await cb();
    });

    el.btnExport?.addEventListener('click', () => {
      const payload = {
        app: 'RAMRIL HUB',
        version: 1,
        exportedAt: new Date().toISOString(),
        shortcuts: state.shortcuts,
        icons: Array.from(state.iconMap.entries()).map(([id, dataUrl]) => ({ id, dataUrl })),
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ramril-hub-backup.json';
      a.click();
      URL.revokeObjectURL(url);
      showToast('BACKUP EXPORTED');
    });

    el.btnImport?.addEventListener('click', () => el.importFileInput?.click());
    el.importFileInput?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      el.importFileInput.value = '';
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        const shortcuts = Array.isArray(parsed.shortcuts) ? parsed.shortcuts : [];
        const icons = Array.isArray(parsed.icons) ? parsed.icons : [];
        openConfirmModal(
          'RESTORE BACKUP',
          `Replace shortcuts with ${shortcuts.length} entries from "${file.name}"?`,
          async () => {
            await replaceAllData(shortcuts, icons);
            await refreshFromDB();
            showToast('BACKUP RESTORED');
          }
        );
      } catch (err) {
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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
