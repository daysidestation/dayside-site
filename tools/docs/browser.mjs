import { matches } from './search.mjs';

const one = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const drawer = one('#drawer');
const finder = one('#finder');
const input = one('#finder input');
const filter = one('#finder select');
const results = one('#results');
const search = one('#search');
const menu = one('#menu');
drawer.append(one('nav').cloneNode(true));
menu.hidden = search.hidden = false;
menu.onclick = () => drawer.showModal();
for (const close of all('[data-close]')) close.onclick = () => close.closest('dialog').close();
for (const [dialog,trigger] of [[drawer,menu],[finder,search]]) dialog.onclose = () => trigger.focus();
document.addEventListener('keydown',event => {
  if (event.key === 'Escape' && finder.open) {
    event.preventDefault();
    finder.close();
    return;
  }
  if (event.key === '/' && !one('dialog[open]') && !event.target.matches('input,select,textarea')
    && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    search.focus();
    search.click();
  }
});
let index;
function refresh() {
  if (!index) return;
  const items = matches(index,input.value,filter.value);
  results.replaceChildren();
  for (const item of items) {
    const row = document.createElement('a');
    row.href = item.href;
    row.className = 'row';
    row.textContent = item.title;
    const detail = document.createElement('span');
    detail.textContent = item.type + ' · ' + item.id;
    row.append(detail);
    results.append(row);
  }
  if (!items.length) results.textContent = 'No results. Try a shorter search or clear the filter.';
}
input.oninput = filter.onchange = refresh;
search.onclick = async () => {
  finder.showModal();
  input.focus();
  if (!index) {
    try {
      index = await (await fetch('/docs/search.json')).json();
      for (const type of new Set(index.map(item=>item.type))) filter.add(new Option(type));
    } catch {
      results.textContent = 'Search is unavailable. Browse the documentation menu.';
    }
  }
  refresh();
};

function choose(select,panels) {
  if (!panels.length) return;
  const update = () => panels.forEach((panel,i) => panel.hidden = i !== (select?.selectedIndex ?? 0));
  if (select) {
    select.hidden = false;
    select.onchange = update;
  }
  update();
}
choose(one('[aria-label="Example"]'),all('[data-request]'));
for (const group of all('[data-request]')) {
  choose(group.querySelector('select'),[...group.querySelectorAll('[data-client]')]);
}
const tabs = all('[data-tabs] button');
const panels = all('[data-result]');
if (tabs.length) {
  const bar = one('[data-tabs]');
  bar.setAttribute('role','tablist');
  bar.setAttribute('aria-label','Response examples');
  bar.hidden = false;
  function activate(active) {
    tabs.forEach((tab,i) => {
      tab.tabIndex = i === active ? 0 : -1;
      tab.setAttribute('aria-selected',String(i === active));
      panels[i].hidden = i !== active;
    });
  }
  tabs.forEach((tab,i) => {
    const panel = panels[i];
    tab.id = 'tab-'+i;
    panel.id = 'response-'+i;
    tab.setAttribute('role','tab');
    tab.setAttribute('aria-controls',panel.id);
    panel.setAttribute('role','tabpanel');
    panel.setAttribute('aria-labelledby',tab.id);
    panel.tabIndex = 0;
    tab.onclick = () => activate(i);
    tab.onkeydown = event => {
      const next = { ArrowRight:(i+1)%tabs.length, ArrowLeft:(i+tabs.length-1)%tabs.length,
        Home:0,End:tabs.length-1 }[event.key];
      if (typeof next !== 'number') return;
      event.preventDefault();
      activate(next);
      tabs[next].focus();
    };
  });
  activate(0);
}
for (const button of all('[data-copy]')) {
  button.hidden = false;
  button.onclick = async () => {
    const target = one(button.dataset.copy === 'request'
      ? '[data-request]:not([hidden]) [data-client]:not([hidden]) code'
      : '[data-result]:not([hidden]) code');
    try {
      await navigator.clipboard.writeText(target.textContent);
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Select text to copy';
    }
    setTimeout(() => { button.textContent = 'Copy'; },1800);
  };
}
const explorer = one('[data-explorer]');
if (explorer) {
  explorer.hidden = false;
  const origin = explorer.querySelector('input');
  const link = explorer.querySelector('a');
  const id = one('[data-playground]').dataset.operation;
  origin.oninput = () => {
    link.removeAttribute('href');
    link.hidden = true;
    origin.setCustomValidity('Enter an HTTP or HTTPS origin without credentials, path or query.');
    const value = origin.value.trim();
    if (!/^https?:\/\/[^/?#@\\\s]+\/?$/i.test(value) || !URL.canParse(value)) return;
    const base = new URL(value);
    origin.setCustomValidity('');
    link.href = base.origin+'/admin/developer/api-explorer?operation='+encodeURIComponent(id);
    link.hidden = false;
  };
}
document.documentElement.classList.add('enhanced');
