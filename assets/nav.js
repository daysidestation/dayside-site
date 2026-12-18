(() => {
  const head = document.querySelector('header.nav');
  if (!head) return;
  const toggle = head.querySelector('.nav-toggle');
  const buttons = [...head.querySelectorAll('.who-btn')];
  function show(active) {
    for (const button of buttons) {
      const open = active === button;
      button.setAttribute('aria-expanded', String(open));
      document.getElementById(button.getAttribute('aria-controls')).hidden = !open;
    }
  }
  function fold(open) {
    show(null);
    head.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
  }
  toggle.addEventListener('click', () => fold(!head.classList.contains('open')));
  for (const button of buttons) {
    button.addEventListener('click', () => show(button.getAttribute('aria-expanded') === 'true' ? null : button));
  }
  document.addEventListener('click', e => {
    if (!head.contains(e.target) || e.target.closest('a')) fold(false);
  });
  head.addEventListener('focusout', e => {
    if (e.relatedTarget && !head.contains(e.relatedTarget)) fold(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const active = buttons.find(b => b.getAttribute('aria-expanded') === 'true');
    if (active) { show(null); active.focus(); }
    else if (head.classList.contains('open')) { fold(false); toggle.focus(); }
  });
})();
