import { mountInspector } from './inspector.mjs';

export function canRun(support, expected, actual) {
  return ['native','simulated'].includes(support) && typeof expected === 'string'
    && expected.trim().length > 0 && expected === actual;
}

// Only send fields and synthetic values present in a reviewed request. The
// worker also validates the full operation schema at both ends of its port.
function approved(body, examples) {
  return body && typeof body === 'object' && !Array.isArray(body) && examples.some(sample =>
    Object.keys(body).length === Object.keys(sample).length &&
    Object.keys(sample).every(key => Object.hasOwn(body,key) && body[key] === sample[key]));
}

// A borrowed port belongs to the host. Reset cancels its pending calls and
// removes its observers. Remount the inspector for the new generation.
export function mountPlayground(root, port, id) {
  const { support, workerVersion, revision, requests } = root.dataset;
  if (!port || !canRun(support,workerVersion,revision)) return () => {};
  const samples = JSON.parse(requests).filter(s => canRun(s.support,workerVersion,revision));
  const initial = samples.findIndex(s => s.id === id);
  if (initial < 0) return () => {};
  root.innerHTML = `
    <strong>Virtual station · Synthetic data only</strong>
    <p>Use the sample values below. Never enter credentials or real household data.</p>
    <label>Request example <select data-sample></select></label>
    <p><label>Role <select data-role><option>limited</option><option>authorized</option><option>guest</option></select></label></p>
    <label>Request body (JSON)
      <textarea rows="7" autocomplete="off" spellcheck="false" style="width:100%;box-sizing:border-box;padding:10px;color-scheme:dark"></textarea>
    </label>
    <p><button type="button" data-run>Run</button> <button type="button" data-replay disabled>Replay</button>
    <button type="button" data-reset>Reset</button></p>
    <div role="status">Run a request to inspect the response.</div>
    <pre tabindex="0" aria-label="Response body" hidden></pre>
    <div data-inspector></div>`;
  const one = selector => root.querySelector(selector);
  const picker = one('[data-sample]'), role = one('[data-role]'), editor = one('textarea');
  const run = one('[data-run]'), replay = one('[data-replay]'), reset = one('[data-reset]');
  const status = one('[role=status]'), response = one('pre');
  const resources = new Map(samples.map(s => [s.id,s.resource]));
  const inspect = () => mountInspector(one('[data-inspector]'),port,resources);
  let detach = inspect(), generation = 0;
  const history = new Map();
  const pretty = value => JSON.stringify(value,null,2);
  for (const sample of samples) picker.add(new Option(sample.title+' · '+sample.name));
  function select(index) {
    picker.selectedIndex = index;
    editor.value = pretty(samples[index].value);
    replay.disabled = !history.has(index);
    response.hidden = true;
    status.textContent = 'Run a request to inspect the response.';
  }
  select(initial);
  picker.onchange = () => select(picker.selectedIndex);
  function busy(value) {
    run.disabled = role.disabled = picker.disabled = editor.readOnly = value;
    replay.disabled = value || !history.has(picker.selectedIndex);
  }
  async function submit(repeat) {
    const current = generation;
    const sample = samples[picker.selectedIndex];
    response.hidden = true;
    let body;
    try { body = repeat ? history.get(picker.selectedIndex) : JSON.parse(editor.value); } catch { /* show recovery below */ }
    if (!approved(body,samples.filter(s => s.id === sample.id).map(s => s.value))) {
      status.textContent = 'Use valid JSON with the synthetic values from a request example.';
      editor.focus();
      return;
    }
    if (repeat) editor.value = pretty(body);
    history.set(picker.selectedIndex,body);
    busy(true);
    status.textContent = 'Running…';
    try {
      const {outcome} = await port.invoke({id:sample.id,input:{role:role.value,body}});
      if (current !== generation) return;
      const hint = {401:'Choose a signed-in role.',403:'Check permissions or choose authorized.',
        409:'The revision changed. Reset to restore the sample.'};
      status.textContent = [outcome.status,hint[outcome.status]].filter(Boolean).join(' · ');
      response.textContent = pretty(outcome.body);
      response.hidden = false;
    } catch {
      if (current !== generation) return;
      // Transport failure can clear subscriptions. Only Reset reattaches the inspector.
      status.textContent = 'Request unavailable. Reset the session and try again.';
      if (document.activeElement === document.body) reset.focus();
      return;
    }
    busy(false);
    if (document.activeElement === document.body) (repeat ? replay : run).focus();
  }
  run.onclick = () => submit(false);
  replay.onclick = () => submit(true);
  reset.onclick = () => {
    generation++;
    detach();
    port.reset();
    detach = inspect();
    history.clear();
    select(initial);
    role.selectedIndex = 0;
    busy(false);
    response.textContent = '';
    status.textContent = 'Session reset.';
    picker.focus();
  };
  picker.focus();
  return () => {
    generation++;
    detach();
    run.onclick = replay.onclick = reset.onclick = picker.onchange = null;
    root.replaceChildren();
  };
}
