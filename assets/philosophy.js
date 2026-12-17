// Keep the full essay readable with scripting disabled.
const tiers = [...document.querySelectorAll('.pyramid [data-tier]')];
const chapters = tiers.map(link => document.getElementById(link.dataset.tier));
function markChapter() {
  const line = window.innerHeight * 0.45;
  const active = chapters.findLastIndex(section => section.getBoundingClientRect().top <= line);
  tiers.forEach((link, i) => {
    if (i === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
    link.classList.toggle('ahead', active >= 0 && i > active);
  });
}
window.addEventListener('scroll', markChapter, { passive: true });
window.addEventListener('resize', markChapter);
markChapter();
