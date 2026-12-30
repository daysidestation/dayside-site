// Observe the same Port as the demo. Never render request inputs, exceptions,
// raw policy objects or adapter metadata, even if a producer adds them later.
export function mountInspector(root, port, resources = new Map()) {
  root.innerHTML = '<strong>Session events</strong><ol reversed style="padding-left:1.5em;overflow-wrap:anywhere"></ol>';
  const list = root.querySelector('ol');
  const detach = port.subscribe(({id, requestId, generation, decision, outcome, effects}) => {
    const item = document.createElement('li');
    const event = effects.map(({type}) => type).join(', ') || 'No effects';
    item.textContent = [
      generation + '.' + requestId, id, resources.get(id), outcome.status, decision.effect, decision.reason,
      decision.actions.join(' → '), event
    ].filter(value => value != null).join(' · ');
    list.prepend(item);
    if (list.childElementCount > 12) list.lastChild.remove();
  });
  return () => { detach(); root.replaceChildren(); };
}
