// Small enhancements. The page works fully without this file.

// Smooth wheel scrolling and anchor links. Touch stays native, and Lenis turns smoothing off for reduced motion.
if (window.Lenis) new Lenis({ autoRaf: true, anchors: true });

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
