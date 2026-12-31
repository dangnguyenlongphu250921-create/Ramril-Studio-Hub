/* ============================================================
   RAMRIL HUB — UI RENDERER
   ============================================================ */

import { APP_CONFIG } from './config.js';
import { escapeHtml, getHostname } from './utils.js';

export function renderShortcuts({ shortcuts, iconMap, query, studioGrid, otherGrid, studioCount, otherCount, onMenuClick, onCardTap }) {
  const q = (query || '').trim().toLowerCase();

  const filtered = q
    ? shortcuts.filter((s) => s.name.toLowerCase().includes(q))
    : shortcuts;

  const studioItems = filtered.filter((s) => s.section === APP_CONFIG.sections.STUDIO);
  const otherItems = filtered.filter((s) => s.section !== APP_CONFIG.sections.STUDIO);

  studioCount.textContent = `${String(studioItems.length).padStart(2, '0')} NODE${studioItems.length === 1 ? '' : 'S'}`;
  otherCount.textContent = `${String(otherItems.length).padStart(2, '0')} NODE${otherItems.length === 1 ? '' : 'S'}`;

  fillGrid(studioGrid, studioItems, iconMap, q, 'NO STUDIO SIGNALS MATCH', onMenuClick, onCardTap);
  fillGrid(otherGrid, otherItems, iconMap, q, q ? 'NO EXTERNAL SIGNALS MATCH' : 'NO EXTERNAL SHORTCUTS SAVED', onMenuClick, onCardTap);
}

function fillGrid(container, items, iconMap, query, emptyLabel, onMenuClick, onCardTap) {
  container.innerHTML = '';

  if (items.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = `<div>// ${escapeHtml(emptyLabel)}</div>${query ? '<div style="margin-top:4px;opacity:0.65;">TRY ANOTHER SIGNAL QUERY</div>' : ''}`;
    container.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  items.forEach((item) => {
    const card = document.createElement('article');
    card.className = 'shortcut-card';
    card.dataset.id = item.id;

    const iconSrc = iconMap.get(item.id) || item.iconPath || APP_CONFIG.defaultIconPath;
    const host = getHostname(item.url);

    card.innerHTML = `
      <span class="card-trail" aria-hidden="true"></span>
      <a class="shortcut-card__link" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${escapeHtml(item.name)}">
        <div class="shortcut-card__icon-wrap">
          <img class="shortcut-card__icon" src="${escapeHtml(iconSrc)}" alt="" loading="lazy" />
        </div>
        <div class="shortcut-card__info">
          <div class="shortcut-card__name">${escapeHtml(item.name)}</div>
          <div class="shortcut-card__host">${escapeHtml(host)}</div>
        </div>
      </a>
      <button type="button" class="shortcut-card__menu-btn" aria-label="Options for ${escapeHtml(item.name)}" data-menu-id="${escapeHtml(item.id)}">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="12" cy="5" r="2"/>
          <circle cx="12" cy="12" r="2"/>
          <circle cx="12" cy="19" r="2"/>
        </svg>
      </button>
    `;

    const link = card.querySelector('.shortcut-card__link');
    link.addEventListener('click', () => onCardTap(card));

    const menuBtn = card.querySelector('.shortcut-card__menu-btn');
    menuBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onMenuClick(item, menuBtn);
    });

    fragment.appendChild(card);
  });

  container.appendChild(fragment);
}

let toastTimer = null;
export function showToast(toastEl, message) {
  toastEl.textContent = message;
  toastEl.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('is-visible');
  }, 2400);
}
