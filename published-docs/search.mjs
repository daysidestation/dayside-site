export function searchIndex(entries, payload) {
  const inputs = new Map(payload.search.map(item => [item.id, Object.values(item).join(' ')]));
  return entries.map(({ id, title, type, href, summary }) => {
    const gate = payload.iam.byOperation[id];
    const keywords = [id, title, summary, inputs.get(id), ...gate?.entryGates ?? [], ...gate?.actions ?? []];
    return { title, type, href, id, text: keywords.join(' ').toLowerCase() };
  });
}

export function matches(index, query, filter) {
  const words = query.trim().toLowerCase().split(/\s+/);
  return index.filter(item => (!filter || item.type === filter) && words.every(word => item.text.includes(word)));
}
