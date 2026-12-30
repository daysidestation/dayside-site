// Local only. No persistence, URL state, network lookup or automatic navigation.
export function bindExplorer(explorer, id) {
  explorer.hidden = false;
  const origin = explorer.querySelector('input');
  const link = explorer.querySelector('a');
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
