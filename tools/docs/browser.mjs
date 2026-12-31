import { bindExplorer } from './handoff.mjs';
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
  // Title matches first, and only as many rows as anyone will read.
  const words = input.value.trim().toLowerCase();
  const items = matches(index,input.value,filter.value)
    .toSorted((a,b) => b.title.toLowerCase().includes(words) - a.title.toLowerCase().includes(words)).slice(0,60);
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
      index = await (await fetch(new URL('./search.json',import.meta.url))).json();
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
const example = one('[aria-label="Example"]');
choose(example,all('[data-request]'));
for (const group of all('[data-request]')) {
  choose(group.querySelector('select'),[...group.querySelectorAll('[data-client]')]);
}
const tabs = all('[data-tabs] button');
const panels = all('[data-result]');
let showResult = () => {};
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
    panel.id ||= 'response-'+i;
    tab.setAttribute('role','tab');
    tab.setAttribute('aria-controls',panel.id);
    panel.setAttribute('role','tabpanel');
    panel.setAttribute('aria-labelledby',tab.id);
    panel.tabIndex = 0;
    tab.onclick = () => { activate(i); history.replaceState(null,'','#'+panel.id); };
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
  showResult = panel => activate(panels.indexOf(panel));
}
// A link to a closed response or an unselected example opens it first.
function follow() {
  const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (!target) return;
  if (target.matches('[data-result]')) showResult(target);
  if (target.matches('[data-request]') && example) {
    example.selectedIndex = all('[data-request]').indexOf(target);
    example.onchange();
  }
  for (let box = target.closest('details'); box; box = box.parentElement.closest('details')) box.open = true;
  target.scrollIntoView();
}
window.addEventListener('hashchange',follow);
follow();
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
if (explorer) bindExplorer(explorer,one('[data-playground]').dataset.operation);
document.documentElement.classList.add('enhanced');

// Fetch once, check against the page's release pins and execute those very
// bytes. No redirect, foreign origin, second fetch or application credentials.
async function checkedModule(name,pins,signal) {
  const reply = await fetch(new URL('./'+name,import.meta.url),{
    credentials:'omit',mode:'same-origin',redirect:'error',signal
  });
  if (!reply.ok) throw Error('Missing module');
  const bytes = await reply.arrayBuffer();
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  if (Array.from(hash,b => b.toString(16).padStart(2,'0')).join('') !== pins[name]) throw Error('Wrong module');
  return new Blob([bytes],{type:'text/javascript'});
}

const open = one('[data-open]');
if (open && typeof Worker === 'function' && crypto.subtle) {
  const root = one('[data-playground]');
  const {revision,workerVersion,operation,support} = root.dataset;
  root.querySelector('[data-fallback]').hidden = true;
  const original = root.innerHTML;
  open.hidden = false;
  open.onclick = async () => {
    open.disabled = true;
    const controller = new AbortController();
    const urls = [];
    let worker,port,detach;
    function close() {
      if (controller.signal.aborted) return;
      controller.abort();
      window.removeEventListener('pagehide',close);
      detach?.();
      port?.close();
      worker?.terminate();
      urls.forEach(url => URL.revokeObjectURL(url));
      root.innerHTML = original;
      root.querySelector('[data-open]').replaceWith(open);
      open.disabled = false;
    }
    function unavailable() {
      if (controller.signal.aborted) return;
      close();
      open.textContent = 'Playground unavailable · Retry';
      open.focus();
    }
    window.addEventListener('pagehide',close);
    try {
      const {canRun,mountPlayground} = await import('./playground.mjs');
      if (!canRun(support,workerVersion,revision)) return unavailable();
      const pins = JSON.parse(root.dataset.pins);
      const blobs = await Promise.all(['docs-port.mjs','docs-worker.mjs'].map(name =>
        checkedModule(name,pins,controller.signal)));
      if (controller.signal.aborted) return;
      for (const blob of blobs) urls.push(URL.createObjectURL(blob));
      const {docsRevision,openDocsPort} = await import(urls[0]);
      if (controller.signal.aborted) return;
      if (docsRevision !== revision) return unavailable();
      worker = new Worker(urls[1],{type:'module'});
      worker.onerror = unavailable;
      port = openDocsPort(worker,revision);
      detach = mountPlayground(root,port,operation);
      const exit = document.createElement('button');
      exit.textContent = 'Close playground';
      exit.onclick = () => { close(); open.focus(); };
      root.append(exit);
    } catch { unavailable(); }
  };
}
