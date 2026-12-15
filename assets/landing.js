// Audience landing pages (/for/<id>/): the "Dayside Station for …" switcher and the
// feature carousel. Without this script every feature panel but the first stays hidden,
// and the tabs still switch nothing, so the panels are shown in full instead (see below).
(() => {
  // Switcher in the hero.
  const b = document.querySelector('.lp-switch .lp-brand'), m = document.getElementById('lp-switch-menu');
  if (b && m) {
    const set = o => { b.setAttribute('aria-expanded', String(o)); m.hidden = !o; };
    b.addEventListener('click', e => { e.stopPropagation(); set(m.hidden); });
    document.addEventListener('click', e => { if (!m.contains(e.target)) set(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !m.hidden) { set(false); b.focus(); } });
  }

  // Feature carousel: rotates while on screen; hover or focus pauses it, a click stops it for good.
  const box = document.querySelector('.lp-tabs');
  if (!box) return;
  const tabs = [...box.querySelectorAll('.lp-tab')], rot = box.querySelector('.lp-rot'), dur = +box.dataset.interval || 7000;
  box.style.setProperty('--dur', dur + 'ms');
  let i = 0, timer = null, left = dur, started = 0, hover = false, seen = false, userPaused = false;
  let stopped = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const select = (n, focus) => {
    i = (n + tabs.length) % tabs.length;
    tabs.forEach((t, k) => {
      const on = k === i;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      const p = t.querySelector('.lp-tab-prog'); p.style.animation = 'none'; void p.offsetHeight; p.style.animation = '';
    });
    if (focus) tabs[i].focus();
  };
  const running = () => !stopped && !userPaused && !hover && seen && !document.hidden;
  const tick = () => {
    clearTimeout(timer); timer = null;
    if (!running()) { box.classList.add('paused'); return; }
    box.classList.remove('paused'); started = Date.now();
    timer = setTimeout(() => { left = dur; select(i + 1); tick(); }, left);
  };
  const pause = () => {
    if (timer) { clearTimeout(timer); timer = null; left = Math.max(0, left - (Date.now() - started)); }
    box.classList.add('paused');
  };
  const update = () => running() ? tick() : pause();
  const stop = () => { stopped = true; pause(); box.classList.remove('rotating', 'paused'); };
  if (!stopped) box.classList.add('rotating');
  tabs.forEach((t, k) => t.addEventListener('click', () => { stop(); select(k); }));
  box.querySelector('.lp-tablist').addEventListener('keydown', e => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (step) { e.preventDefault(); stop(); select(i + step, true); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); stop(); select(e.key === 'Home' ? 0 : tabs.length - 1, true); }
  });
  box.addEventListener('pointerenter', () => { hover = true; update(); });
  box.addEventListener('pointerleave', () => { hover = false; update(); });
  box.addEventListener('focusin', () => { hover = true; update(); });
  box.addEventListener('focusout', () => { hover = false; update(); });
  rot.addEventListener('click', e => {
    e.stopPropagation(); userPaused = !userPaused;
    rot.setAttribute('aria-pressed', String(userPaused));
    rot.querySelector('span').textContent = userPaused ? 'Play' : 'Pause';
    update();
  });
  new IntersectionObserver(([en]) => { seen = en.isIntersecting; update(); }, { threshold: .4 }).observe(box);
  document.addEventListener('visibilitychange', update);
})();
