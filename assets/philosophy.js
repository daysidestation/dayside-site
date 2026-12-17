// Keep the whole diagram and all four chapter links available without scripting.
const figure = document.querySelector('.pyramid');
const tiers = [...figure.querySelectorAll('[data-tier]')];
const steps = [...figure.querySelectorAll('.chapter-steps a')];
const sections = tiers.map(link => document.getElementById(link.dataset.tier));
let previous;
function markChapter() {
  const narrow = matchMedia('(max-width: 820px)').matches;
  const line = innerHeight * (narrow ? 0.62 : 0.48);
  const index = innerHeight <= 490 ? -1 : sections.findLastIndex(s => s.getBoundingClientRect().top <= line);
  if (previous === index) return;
  previous = index;
  figure.dataset.stage = tiers[index]?.dataset.tier ?? 'intro';
  tiers.forEach((link, i) => {
    for (const target of [link, steps[i]]) {
      if (i === index) target.setAttribute('aria-current', 'location');
      else target.removeAttribute('aria-current');
    }
    link.classList.toggle('ahead', index >= 0 && i > index);
  });
}
window.addEventListener('scroll', markChapter, { passive: true });
window.addEventListener('resize', markChapter);
window.addEventListener('pageshow', markChapter);
document.fonts.ready.then(markChapter);
markChapter();
