/* ============================================================
   RAMRIL HUB — IRREGULAR DIGITAL GLITCH SCHEDULER
   ============================================================ */

const prefersReduced = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function triggerGlitchBurst(targetEl) {
  if (!targetEl || prefersReduced()) return;
  targetEl.classList.remove('is-glitching');
  // Force reflow so rapid triggers replay cleanly
  void targetEl.offsetWidth;
  targetEl.classList.add('is-glitching');
  setTimeout(() => targetEl.classList.remove('is-glitching'), 260);
}

export function spawnHeaderFragment(headerEl) {
  if (!headerEl || prefersReduced()) return;
  const frag = document.createElement('span');
  frag.className = 'glitch-fragment';
  frag.style.top = `${12 + Math.random() * 76}%`;
  frag.style.left = `${Math.random() * 45}%`;
  frag.style.width = `${18 + Math.random() * 42}%`;
  frag.style.opacity = '0.85';
  headerEl.appendChild(frag);
  setTimeout(() => frag.remove(), 180 + Math.random() * 140);
}

export function triggerTouchFlash(el) {
  if (!el || prefersReduced()) return;
  el.classList.remove('is-touch-flash');
  void el.offsetWidth;
  el.classList.add('is-touch-flash');
  setTimeout(() => el.classList.remove('is-touch-flash'), 190);
}

export function startAmbientGlitchLoop(headerEl, titleEl) {
  if (!headerEl || !titleEl || prefersReduced()) return;

  const scheduleNext = () => {
    // Irregular intervals between 4.5s and 10.5s
    const delay = 4500 + Math.random() * 6000;
    setTimeout(() => {
      if (!document.hidden) {
        triggerGlitchBurst(titleEl);
        spawnHeaderFragment(headerEl);
        if (Math.random() > 0.55) {
          setTimeout(() => spawnHeaderFragment(headerEl), 90);
        }
      }
      scheduleNext();
    }, delay);
  };

  scheduleNext();
}
