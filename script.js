// Small enhancements. The page works fully without this file.

// Cursor trail across the whole page: decoration only, for mouse users on wide screens without reduced motion.
// The layer is fixed to the viewport, so viewport coordinates need no layout reads and it stays put while scrolling.
const trail = document.querySelector('.trail');
if (trail && matchMedia('(pointer: fine) and (min-width: 1024px) and (prefers-reduced-motion: no-preference)').matches) {
  const blobs = [...trail.children].map((el, i) => ({ el, x: 0, y: 0, ease: [0.14, 0.07][i] }));
  let target = null, frame = 0;
  const tick = () => {
    let moving = false;
    for (const b of blobs) {
      b.x += (target.x - b.x) * b.ease;
      b.y += (target.y - b.y) * b.ease;
      if (Math.abs(target.x - b.x) + Math.abs(target.y - b.y) > 0.5) moving = true;
      b.el.style.transform = `translate3d(${b.x - b.el.offsetWidth / 2}px, ${b.y - b.el.offsetHeight / 2}px, 0)`;
    }
    frame = moving ? requestAnimationFrame(tick) : 0; // stop the loop once the glows settle
  };
  document.addEventListener('pointermove', (e) => {
    const first = !target;
    target = { x: e.clientX, y: e.clientY };
    if (first) blobs.forEach((b) => { b.x = target.x; b.y = target.y; }); // start under the cursor, not the corner
    trail.classList.add('is-active');
    if (!frame) frame = requestAnimationFrame(tick);
  });
  // relatedTarget is null when the pointer leaves the window
  document.addEventListener('pointerout', (e) => { if (!e.relatedTarget) trail.classList.remove('is-active'); });
}

// Copy email button.
const timers = new WeakMap();
async function copy(button, target) {
  const tip = button.nextElementSibling;
  let ok = true;
  try { await navigator.clipboard.writeText(target.innerText.trim()); } catch { ok = false; }
  clearTimeout(timers.get(button));
  button.toggleAttribute('data-copied', ok);
  tip.textContent = '';
  requestAnimationFrame(() => (tip.textContent = ok ? 'Copied' : 'Copy failed'));
  timers.set(button, setTimeout(() => { button.removeAttribute('data-copied'); tip.textContent = ''; }, 2000));
}

// Buttons use invoker commands (command / commandfor). Older browsers get a click fallback.
if ('CommandEvent' in window) {
  document.addEventListener('command', (e) => { if (e.command === '--copy') copy(e.source, e.target); }, true);
} else {
  document.addEventListener('click', (e) => {
    const button = e.target.closest('button[commandfor]');
    const target = button && document.getElementById(button.getAttribute('commandfor'));
    if (!target) return;
    const command = button.getAttribute('command');
    if (command === 'show-modal') target.showModal();
    else if (command === '--copy') copy(button, target);
  });
}

// Click outside a case study closes it, where the browser lacks dialog closedby (Safari).
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, d) => { const r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
    dialog.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e, dialog)) dialog.close(); });
  }
}

// Nav highlights the section in view. CSS does it natively where supported;
// either way, aria-current tells screen readers.
const navLinks = [...document.querySelectorAll('.nav__links a')];
// aria-current="" would read as false, so set "true" explicitly
const mark = (a, on) => (on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
if (CSS.supports('scroll-target-group: auto')) {
  const sync = () => {
    const current = document.querySelector('.nav__links a:target-current');
    navLinks.forEach((a) => mark(a, a === current));
  };
  sync();
  document.addEventListener('scrollend', sync);
} else {
  const sections = navLinks.map((a) => document.querySelector(a.hash)).filter(Boolean);
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      navLinks.forEach((a) => {
        const active = a.hash === '#' + entry.target.id;
        a.classList.toggle('target-current', active);
        mark(a, active);
      });
    }
  }, { rootMargin: '-50% 0px -50% 0px' });
  sections.forEach((s) => io.observe(s));
}
