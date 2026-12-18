import { esc } from '../setups/render.mjs';

const links = {
  fitness: ['temptation', 'Can a favorite show help you stick with a workout?'],
  families: ['rituals', 'How does a routine become a tradition?'],
  homeschoolers: ['motivation', 'What helps a child take ownership of a goal?'],
  automation: ['domestication', 'How do devices become part of household culture?'],
  selfhosters: ['freedom', 'What does owning the tools let us do?'],
  lifeloggers: ['christensen', 'Where do our priorities show up?'],
  music: ['attention', 'How does a screen shape attention?'],
  housemates: ['control', 'Who controls a shared home?'],
  solo: ['thoreau', 'What would you leave out of your day?'],
  media: ['finch', 'How do family connections become visible?'],
  learners: ['swidler', 'What helps practice fit into everyday life?'],
};

export function relatedReading(id) {
  const link = links[id];
  return link ? `<aside class="related-reading"><p class="eyebrow">Research &amp; ideas</p>
    <a href="/philosophy/research/#${link[0]}">${esc(link[1])} →</a></aside>` : '';
}

function entry(w) {
  const image = w.portrait
    ? `<img class="scholar" src="/assets/${w.portrait}" alt="${esc(w.author)}" width="104" height="104" loading="lazy">`
    : `<i data-icon="${w.icon}" data-size="44"></i>`;
  return `<article id="${w.id}">
    <div class="work-art">${image}${w.page ? `<a href="/assets/research/${w.page}"><img src="/assets/research/${w.page}" alt="View the title page of ${esc(w.title)}" loading="lazy"></a>` : ''}</div>
    <div><p class="work-kind">${esc(w.kind)}</p>
      <h3><a href="${esc(w.source)}">${esc(w.title)} ↗</a></h3>
      <p class="byline"><b>${esc(w.author)}</b><br>${esc(w.publication)}</p>
      <p>${esc(w.idea)}</p>
      <div class="application"><b>In Dayside Station</b><p>${esc(w.design)}</p>
        <a href="/for/${w.guide}/">Explore the setup →</a></div>
    </div>
  </article>`;
}

export function renderResearch(topics) {
  const number = i => String(i + 1).padStart(2, '0');
  return `<header class="research-intro">
    <div><a class="eyebrow" href="/philosophy/">← Why it matters</a>
    <h1>Research &amp; Ideas</h1>
    <p>What makes a routine stick? Who sets the rules for a shared screen? These readings help us ask better questions about the homes we build.</p></div>
    <img src="/assets/research/walden.png" alt="The cabin in the first edition of Walden" width="220">
  </header>
  <div class="library">
    <nav aria-label="Reading topics">${topics.map((t,i) => `<a href="#topic-${i+1}"><span>${number(i)}</span> ${esc(t.topic)}</a>`).join('')}</nav>
    <div><p class="scope-note">The studies, essays and books below explore ideas behind the design. None evaluated Dayside Station. Each application is our own interpretation. Some publishers limit access to the full text.</p>
    ${topics.map((t,i) => `<section id="topic-${i+1}">
      <p class="eyebrow">${number(i)} · ${esc(t.topic)}</p>
      <h2>${esc(t.question)}</h2>${t.works.map(entry).join('')}
    </section>`).join('')}
    <p><a href="/licenses#research">Image credits and licenses</a> · <a href="/philosophy/">Return to the essay</a></p></div>
  </div>`;
}
