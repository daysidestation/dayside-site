// "Find a setup like yours": one panel open at a time across both rows.
// Without this script every panel stays visible and every card reads as expanded (see tools/setups/render.mjs).
(() => {
  const root = document.getElementById('setups');
  if (!root) return;
  const panelOf = card => document.getElementById(card.getAttribute('aria-controls'));
  const cards = [...root.querySelectorAll('.setup-card')].filter(panelOf);
  const isSetupHash = h => cards.some(c => '#' + c.getAttribute('aria-controls') === h);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const show = (open, { scroll = false, updateHash = false } = {}) => {
    for (const c of cards) {
      c.setAttribute('aria-expanded', String(c === open));
      panelOf(c).hidden = c !== open;
    }
    // Clicks keep the address shareable without adding history entries or jumping the page.
    if (updateHash) {
      if (open) history.replaceState(null, '', '#' + open.getAttribute('aria-controls'));
      else if (isSetupHash(location.hash)) history.replaceState(null, '', location.pathname + location.search);
    }
    if (open && scroll) open.closest('.setup-row').scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  };

  // Take over: panels become hidden regions, cards collapsed. No history change here, so an unrelated hash (#how) survives.
  for (const c of cards) {
    const panel = panelOf(c);
    panel.setAttribute('role', 'region');
    panel.hidden = true;
    c.setAttribute('aria-expanded', 'false');
    c.addEventListener('click', () => {
      // Closing a panel above the clicked card would pull it upward; keep the card where the pointer is.
      const before = c.getBoundingClientRect().top;
      show(c.getAttribute('aria-expanded') === 'true' ? null : c, { updateHash: true });
      const shift = c.getBoundingClientRect().top - before;
      if (shift) window.scrollBy({ top: shift, behavior: 'instant' });
    });
  }
  root.classList.add('setups-live');

  const fromHash = () => {
    const c = cards.find(c => '#' + c.getAttribute('aria-controls') === location.hash);
    if (c) show(c, { scroll: true });
  };
  fromHash();
  // The browser's own fragment scroll lands on the now-visible panel after load, below the row's cards; re-align to the row.
  // Skipped once the visitor scrolls, so a slow load never pulls them back.
  if (isSetupHash(location.hash) && document.readyState !== 'complete') {
    let moved = false;
    for (const t of ['wheel', 'touchstart', 'keydown']) addEventListener(t, () => { moved = true; }, { once: true, passive: true });
    addEventListener('load', () => requestAnimationFrame(() => {
      if (moved) return;
      const c = cards.find(c => '#' + c.getAttribute('aria-controls') === location.hash);
      if (c) c.closest('.setup-row').scrollIntoView({ block: 'start', behavior: 'instant' });
    }), { once: true });
  }
  addEventListener('hashchange', fromHash);
  // A link to the #for- hash already in the address fires no hashchange; open and scroll anyway.
  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[href^="#for-"]');
    if (a && a.hash === location.hash && isSetupHash(a.hash)) { e.preventDefault(); fromHash(); }
  });
})();
