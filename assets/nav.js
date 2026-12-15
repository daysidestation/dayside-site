// Small-screen menu: the nav links fold behind a button.
(() => {
  const head = document.querySelector('header.nav');
  const btn = head && head.querySelector('.nav-toggle');
  if (!btn) return;
  const set = open => { head.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', () => set(!head.classList.contains('open')));
  head.querySelectorAll('nav a').forEach(a => a.addEventListener('click', () => set(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
  document.addEventListener('click', e => { if (!head.contains(e.target)) set(false); });
})();

// "Who it's for" in the top rail: a dropdown on wide screens, a section of the folded menu on small ones.
(() => {
  const b = document.querySelector('.who-btn'), m = document.getElementById('who-menu');
  if (!b || !m) return;
  const set = o => { b.setAttribute('aria-expanded', String(o)); m.hidden = !o; };
  b.addEventListener('click', e => { e.stopPropagation(); set(m.hidden); });
  document.addEventListener('click', e => { if (!m.contains(e.target)) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !m.hidden) { set(false); b.focus(); } });
})();
