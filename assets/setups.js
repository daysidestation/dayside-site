// "Find a setup like yours": one panel open at a time across both rows.
// Without this script every panel stays visible and every card reads as expanded (see tools/setups/render.mjs).
(() => {
  const root = document.getElementById('setups');
  if (!root) return;
  const cards = [...root.querySelectorAll('.setup-card')];
  const panelOf = card => document.getElementById(card.getAttribute('aria-controls'));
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
    if (open && scroll) open.closest('.setup-row').scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  };

  // Take over: panels become hidden regions, cards collapsed. No history change here, so an unrelated hash (#how) survives.
  for (const c of cards) {
    const panel = panelOf(c);
    panel.setAttribute('role', 'region');
    panel.hidden = true;
    c.setAttribute('aria-expanded', 'false');
    c.addEventListener('click', () => show(c.getAttribute('aria-expanded') === 'true' ? null : c, { updateHash: true }));
  }
  root.classList.add('setups-live');

  const fromHash = () => {
    const c = cards.find(c => '#' + c.getAttribute('aria-controls') === location.hash);
    if (c) show(c, { scroll: true });
  };
  fromHash();
  addEventListener('hashchange', fromHash);
})();
