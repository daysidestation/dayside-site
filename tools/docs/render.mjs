import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { canRun } from './playground.mjs';
import MarkdownIt from 'markdown-it';
import hljs from 'highlight.js';
import { searchIndex } from './search.mjs';

const md = new MarkdownIt({ html: false });
const esc = value => md.utils.escapeHtml(String(value));
const list = (items, render) => items.map(render).join('');
const channels = { http: 'HTTP', ws: 'WebSocket', cli: 'CLI', job: 'Jobs' };
const code = text => `<code>${esc(text)}</code>`;
const link = (path, label) => `<a href="${esc(path)}">${esc(label)}</a>`;
const pretty = value => JSON.stringify(value, null, 2);
const block = (value, language = 'json') => `<pre><code>${hljs.highlight(value,{language}).value}</code></pre>`;
const section = (title, html) => html ? heading(title) + html : '';
const heading = text => `<h2 id="${slug(text)}"><a class="anchor" href="#${slug(text)}">${esc(text)}</a></h2>`;
const slug = title => title.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
function segment(id) {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._~-]*$/.test(id)) throw new Error('Unsafe documentation identifier');
  return id;
}

function guideBody(body, resolve) {
  const tokens = md.parse(body,{});
  for (const [i,token] of tokens.entries()) {
    if (token.type === 'heading_open') token.attrSet('id',slug(tokens[i+1].content));
    for (const child of token.children ?? []) {
      if (child.type === 'image') throw new Error('Unapproved guide asset');
      if (child.type === 'link_open') {
        const [id,fragment] = child.attrGet('href').split('#');
        child.attrSet('href',(id ? resolve(id).href : '') + (fragment ? '#' + segment(fragment) : ''));
      }
    }
  }
  return md.renderer.render(tokens,md.options,{});
}

function facts(pairs) {
  return list(pairs.filter(([,value]) => value), ([name,value]) =>
    `<div class="fact"><span>${esc(name)}</span><div>${value}</div></div>`);
}

function policy(node, roles) {
  return facts([
    ['Caller',esc(node.caller.join(', '))], ['Proof',esc(node.proof.join(', '))],
    ['Scope',esc(node.scope)], ['Target',esc(node.target)], ['Authority',node.authority && esc(node.authority)],
    ['Effects',esc(node.effects.join(', '))], ['Relationship',node.relationship && esc(node.relationship)],
    ['Checks',esc(node.checks.join(', '))], ['Surfaces',esc(node.surfaces.join(', '))],
    ['Role defaults',roles(node.roleDefaults)], ['Inherited by',roles(node.inheritedBy ?? [])]
  ]) + '<p>Defaults can differ from effective access. Check the current household in Admin.</p>';
}

function httpContract(http) {
  const schema = s => s ? `<details><summary>Schema</summary>${block(pretty(s))}</details>` : '';
  return section('Parameters', list(http.parameters ?? [], p =>
    `<p id="${slug('parameter-'+p.in+'-'+p.name)}"><a class="anchor" href="#${slug('parameter-'+p.in+'-'+p.name)}">${code(p.name)}</a> · ${esc(p.in)} · ${p.required ? 'required' : 'optional'} ${esc(p.description ?? '')}</p>${schema(p.schema)}`))
    + section('Request body', list(Object.entries(http.requestBody?.content ?? {}), ([type,{schema:s}]) =>
      `<small>${esc(type)} · ${http.requestBody.required ? 'required' : 'optional'}</small>`
      + list(Object.entries(s?.properties ?? {}), ([key,field]) =>
        `<div class="field" id="${slug('body-'+key)}"><a class="anchor" href="#${slug('body-'+key)}">${code(key)}</a> <small>${esc(field.type ?? typeof field.const)} · ${s.required?.includes(key) ? 'required' : 'optional'}</small>
        ${field.const !== undefined ? ' · Set to ' + code(JSON.stringify(field.const)) : ''}
        ${field.description ? '<p>'+esc(field.description)+'</p>' : ''}</div>`) + schema(s)))
    + section('Responses', list(Object.entries(http.responses), ([status,response]) =>
      `<details class="field" id="status-${slug(status)}"><summary>${code(status)} &nbsp;${esc(response.description)}</summary><a class="anchor permalink" href="#status-${slug(status)}">Link to this response</a>${
        list(Object.entries(response.content ?? {}), ([type,media]) => esc(type) + schema(media.schema))
      }</details>`));
}

function dispatchContract(op, payload) {
  const cli = payload.cli.find(item => item.id === op.id);
  const job = payload.jobs.find(item => item.id === op.id);
  const message = op.documentation.message;
  return heading('Contract') + facts(Object.entries(op.dispatch).map(([key,v]) => [key,esc(v)]))
    + (cli ? heading('Usage') + block(cli.usage,'bash')
      + section('Arguments',facts(cli.arguments.map(a => [a.name,esc(a.type) + (a.required ? ' · required' : ' · optional')])))
      + section('Exit codes',facts(cli.exits.map(e => [e.code,esc(e.meaning)]))) : '')
    + (job ? heading('Schedule') + facts([['Trigger',esc(job.trigger)],['Authority',esc(job.context.authority)]]) : '')
    + (message ? heading('Message schema') + block(pretty(message.schema))
      + (message.examples ? heading('Messages') + block(pretty(message.examples)) : '') : '');
}

// Keep examples on the selected row. Never infer a payload from another
// variant's OpenAPI oneOf or interpolate example strings into shell syntax.
function clients(op, sample) {
  const body = JSON.stringify(sample.value);
  const [method,path] = op.operation.split(' ');
  const result = { JSON: block(pretty(sample.value)) };
  if (sample.mediaType !== 'application/json' || !/^[A-Z]+$/.test(method)
    || !/^\/(?!\/)[a-zA-Z0-9_.~/-]+$/.test(path)) return result;
  const session = op.http?.security?.some(requirement => Object.hasOwn(requirement,'session'));
  if (op.access !== 'public' && !session) return result;
  const quoted = body.replaceAll("'", "'\\''");
  result.cURL = block(`curl -X ${method} "$STATION${path}" \\
${session ? '  -H "Authorization: Bearer $TOKEN" ' + '\\\n' : ''}  -H 'Content-Type: application/json' \\
  --data '${quoted}'`,'bash');
  result.JavaScript = block(`const response = await fetch("${path}", {
  method: "${method}",
  headers: {
    "Content-Type": "application/json",
${session ? '    Authorization: "Bearer " + token\n' : ''}  },
  body: ${JSON.stringify(body)}
});
console.log(await response.text());`,'javascript');
  result.Python = block(`import os, requests
response = requests.request(
    "${method}", os.environ["STATION"] + "${path}",
    headers={
        "Content-Type": "application/json",
${session ? '        "Authorization": "Bearer " + os.environ["TOKEN"]\n' : ''}    },
    data=${JSON.stringify(body)}.encode("utf-8"),
    timeout=10,
)
print(response.text)`,'python');
  return result;
}

function samples(op, examples, manifest, runtime) {
  const requests = examples.filter(e => e.location === 'request');
  const responses = examples.filter(e => e.location !== 'request');
  const select = (name, options) => `<select aria-label="${name}" hidden>${list(options,x => `<option>${esc(x)}</option>`)}</select>`;
  const copy = key => `<button hidden data-copy="${key}" aria-label="Copy ${key}">Copy</button>`;
  const versions = requests.map(sample => clients(op,sample));
  const request = requests.length ? `<div class="bar"><strong>Request</strong>${requests.length > 1 ? select('Example',requests.map(e=>e.name)) : ''}${copy('request')}</div>
    ${list(requests, (sample,i) => {
      return `<div data-request id="${slug('request-'+sample.name)}"><div class="language"><span class="example-name">${esc(sample.name)}</span><span class="media">${esc(sample.mediaType)}</span>${select('Language',Object.keys(versions[i]))}</div>
      ${list(Object.entries(versions[i]),([name,html]) => `<div data-client><b>${esc(name)}</b>${html}</div>`)}</div>`;
    })}` : '';
  const results = responses.length ? `<div class="bar"><strong>Response</strong>${copy('response')}</div>
    <div data-tabs hidden>${list(responses,e=>`<button>${esc(e.location)}${e.name === 'sample' ? '' : ' · '+esc(e.name)}</button>`)}</div>
    ${list(responses,e=>`<div data-result id="${slug('example-'+e.location+'-'+e.name)}"><b>${esc(e.location)} · ${esc(e.name)}</b>${
      e.mediaType === 'application/json' ? block(pretty(e.value)) : block(String(e.value),'plaintext')}</div>`)}` : '';
  const enabled = runtime?.requests.some(sample => sample.id === op.id);
  const controls = enabled ? `data-revision="${esc(runtime.revision)}" data-pins="${esc(JSON.stringify(runtime.pins))}"
    data-requests="${esc(JSON.stringify(runtime.requests))}"` : '';
  return `<aside id="examples"><div class="samples">${request}${results}
    <div class="note" data-playground ${controls} data-operation="${esc(op.id)}" data-support="${esc(op.sandbox.support)}" data-worker-version="${esc(manifest.workerVersion ?? '')}">
    <strong>${esc(op.sandbox.support)} · Synthetic data</strong><br>${enabled
      ? '<span data-fallback>Execution needs a compatible browser and worker.</span><button type="button" hidden data-open>Open playground</button>'
      : esc(op.sandbox.reason ?? '')+' Execution is unavailable in this preview.'}</div></div>
    ${request ? '<p class="hint">Run examples only on a disposable station. Set STATION locally. JavaScript uses the station origin.</p>' : ''}
    ${request && op.http?.security?.some(rule => Object.hasOwn(rule,'session')) ? '<p class="hint">Use a local TOKEN environment variable or a local token variable in JavaScript.</p>' : ''}
    <details data-explorer hidden><summary>Open local Explorer</summary>
    <p>Enter your station origin only. Sign in and confirm any request on your station.</p>
    <label>Station origin <input type="url" autocomplete="off" placeholder="https://station.local"></label>
    <a hidden target="_blank" rel="noreferrer noopener">Continue to Explorer</a></details></aside>`;
}

// Only the trusted receiver may supply a verified worker descriptor. The
// worker directory itself is untrusted. Stage the exact bytes checked here.
async function stageWorker(files, manifest, payload, worker) {
  const { descriptor, directory } = worker ?? {};
  if (!directory || !descriptor || descriptor.sourceSha !== manifest.sourceSha) return;
  const { revision } = descriptor;
  const requests = [];
  for (const {id, sandbox, documentation} of payload.operations) {
    if (!canRun(sandbox.support,manifest.workerVersion,revision)) continue;
    for (const sample of payload.examples) {
      if (sample.id !== id || sample.location !== 'request' || sample.mediaType !== 'application/json') continue;
      requests.push({id,support:sandbox.support,title:documentation.title,name:sample.name,
        value:sample.value,resource:payload.iam.byOperation[id]?.resource});
    }
  }
  // Shipping even an unused adapter can reveal an excluded sibling. Require
  // the trusted inventory for the entire worker to match this projection.
  const allowed = new Set(requests.map(sample => sample.id));
  if (!allowed.size || !Array.isArray(worker.operations) || worker.operations.length !== allowed.size
    || !worker.operations.every(id => allowed.delete(id))) return;
  const pins = {};
  const staged = new Map();
  for (const name of ['docs-port.mjs','docs-worker.mjs']) {
    const hash = descriptor.files?.[name];
    if (typeof hash !== 'string' || !/^[a-f0-9]{64}$/.test(hash)) return;
    const bytes = await readFile(join(directory,name)).catch(() => null);
    if (!bytes || createHash('sha256').update(bytes).digest('hex') !== hash) return;
    pins[name] = hash;
    staged.set('docs/'+name,bytes);
  }
  for (const [name,bytes] of staged) files.set(name,bytes);
  return {revision,requests,pins};
}

// The caller supplies the verified payload and its manifest together.
// Never infer a revision from the site checkout or the local clock.
export async function renderDocs({ manifest, ...payload }, outDir, worker) {
  const { operations, iam, guides, extensions, changes } = payload;
  if (operations.some(op => op.publication.visibility !== 'published') ||
      guides.some(guide => guide.publication !== 'published')) throw new Error('Refusing non-public documentation');
  const files = new Map();
  const runtime = await stageWorker(files,manifest,payload,worker);
  const entries = [];
  const lookup = new Map();
  const add = (type,id,title,path,content,summary='') => {
    const item = { type,id,title,href:'/docs/'+(path ? path+'/' : ''),content,summary };
    entries.push(item);
    return item;
  };
  function resolve(id) {
    if (!lookup.has(id)) throw new Error('Unresolved documentation reference: '+id);
    return lookup.get(id);
  }
  const ref = id => link(resolve(id).href,resolve(id).title);
  const links = ids => list(ids,id => `<p>${ref(id)}</p>`);
  const rows = items => list(items,item => `<a class="row" href="${item.href}"><b>${esc(item.title)}</b><span>${esc(item.summary || item.id)}</span></a>`);
  const index = type => () => rows(entries.filter(item => item.type === type));
  const permissions = (kind,ids) => ids.map(id => link('/docs/iam/'+kind+'/'+segment(id)+'/',id)).join(', ');
  const roles = ids => permissions('roles',ids);
  const actions = ids => permissions('actions',ids);
  const changesFor = items => list(items,c => `<p>${ref(c.id)} · ${esc(c.kinds.join(', '))} ${c.migration ? ' · '+ref(c.migration) : ''}</p>`);
  const groups = Map.groupBy(operations,o => o.channel+'/'+segment(o.operationId));
  for (const op of operations) {
    const { id,channel,documentation:d } = op;
    const item = add(channels[channel],id,d.title,channel+'/'+segment(id),() => {
      const auth = iam.byOperation[id];
      const [verb,...path] = op.operation.split(' ');
      const related = new Set([d.guide,...guides.filter(g => g.operations.includes(id)).map(g => g.id)].filter(Boolean));
      const gate = auth ? `<div class="access"><strong>${esc(auth.caller.join(', '))} · ${esc(auth.proof.join(', '))} · ${esc(auth.scope)}</strong>
        ${facts([['Resource',permissions('resources',[auth.resource])],['Entry',actions(auth.entryGates)],...auth.actions.map((key,i) =>
          [i ? 'Also needs' : 'Permission',actions([key])+(auth.conditions[key] ? ' · '+esc(auth.conditions[key]) : '')])])}
        <details><summary>Access details</summary>${policy(auth,roles)}</details></div>` : esc(op.access);
      return `<div class="cols"><section class="contract"><h1>${esc(d.title)}</h1><p class="lead">${esc(d.summary)}</p>
        <div class="route"><b>${esc(verb)}</b> ${code(path.join(' '))}</div>
        <small>${esc(id)} · ${esc(op.stability)} · ${esc(op.access)}</small> <a class="jump" href="#examples">Examples ↓</a>
        ${op.installed ? '<p>'+esc(op.installed)+'</p>' : ''}
        ${heading('Authorization')}${gate}
        ${op.http ? httpContract(op.http) : dispatchContract(op,payload)}
        </section><section class="related">${section('Guides',links([...related]))}
        ${section('Related operations',links(d.related ?? []))}
        ${section('Extensions',rows(entries.filter(e => extensions.some(x => x.operationId === id && e.href === '/docs/extensions/'+x.id+'/'))))}
        ${section('Changes',changesFor(changes.filter(c => c.id === id)))}</section>
        ${samples(op,payload.examples.filter(e => e.id === id),manifest,runtime)}</div>`;
    },d.summary);
    item.group = d.group;
    item.resource = d.resource;
    item.route = op.operation;
    item.minor = /^(HEAD|OPTIONS) /.test(op.operation) || op.access === 'refused';
    lookup.set(id,item);
  }
  for (const [path,variants] of groups) {
    const id = variants[0].operationId;
    if (!lookup.has(id)) {
      lookup.set(id,add('Variants',id,'Choose a variant',path,() => rows(variants.map(v => resolve(v.id))),variants[0].operation));
    }
  }
  for (const guide of guides) {
    const title = guide.body.match(/^# (.+)$/m)?.[1] ?? guide.id;
    lookup.set(guide.id,add('Guides',guide.id,title,'guides/'+segment(guide.id),() =>
      guideBody(guide.body,resolve) + section('Operations',rows(guide.operations.map(resolve))) + section('Related guides',links(guide.related)),guide.audience));
  }
  for (const [kind,collection,label] of [['roles',iam.byRole,'Role defaults'],['resources',iam.byResource,'Resources'],['actions',iam.byAction,'Permissions']]) {
    for (const [id,node] of Object.entries(collection)) add(label,id,id,'iam/'+kind+'/'+segment(id),() =>
      (node.configuration ? `<p class="lead">${esc(node.configuration)}</p>` + policy(node,roles) : '')
      + (node.label ? '<p>Shipped defaults can differ from effective access. Verify grants in Admin.</p>' : '')
      + section('Permissions',actions(node.actions ?? []))
      + section('Resources',permissions('resources',node.resources ?? []))
      + section('Operations',rows(node.operations.map(resolve))));
  }
  for (const x of extensions) add('Extensions',x.id,x.id,'extensions/'+segment(x.id),() => `<p>${esc(x.description)}</p>${ref(x.operationId)}`);
  add('Overview','guides','Guides','guides',index('Guides'));
  add('Overview','iam','Identity and access','iam',() => ['Permissions','Resources','Role defaults'].map(type => section(type,index(type)())).join(''));
  add('Overview','changes','Changes','changes',() => changesFor(changes) || '<p>No changes recorded for this revision.</p>');
  // One page per group keeps every operation reachable without listing the
  // whole API in each page's sidebar.
  const sets = [...Map.groupBy(entries.filter(e => e.group),e => e.type+' / '+e.group)]
    .toSorted(([a],[b]) => a < b ? -1 : a > b ? 1 : 0);
  const routes = items => list(items,e => `<a class="row" href="${e.href}"><b>${esc(e.title)}</b><span>${code(e.route)}</span></a>`);
  for (const [name,items] of sets) {
    const [main,minor] = [items.filter(e => !e.minor),items.filter(e => e.minor)];
    const page = add('Groups','group.'+slug(name),items[0].group,'groups/'+slug(name),() =>
      list([...Map.groupBy(main,e => e.resource)],([resource,ops]) => section(resource,routes(ops)))
      + section('HEAD, preflight and refused methods',routes(minor)),items.length+(items.length === 1 ? ' operation' : ' operations'));
    page.channel = items[0].type;
    for (const e of items) e.page = page;
  }
  const groupList = channel => {
    const pages = entries.filter(e => e.type === 'Groups' && e.channel === channel);
    return pages.length ? heading(channel)+`<div class="groups">${rows(pages)}</div>` : '';
  };
  const downloads = ['openapi','asyncapi','iam','cli','jobs','extensions','changes'];
  for (const name of downloads) files.set('docs/downloads/'+name+'.json',JSON.stringify(payload[name]));
  add('Overview','downloads','Downloads','downloads',() => list(downloads,name =>
    `<p><a download href="/docs/downloads/${name}.json">${name}.json</a></p>`));
  add('Overview','reference','API reference','',() => '<p class="lead">Choose a resource or start with a step-by-step guide.</p>'
    +section('Guides',index('Guides')()) + list(Object.values(channels),groupList) + section('Extensions',index('Extensions')()));
  files.set('docs/search.json',JSON.stringify(searchIndex(entries,payload)));
  for (const script of ['browser','search','handoff',...(runtime ? ['playground','inspector'] : [])]) files.set('docs/'+script+'.mjs',await readFile(new URL('./'+script+'.mjs',import.meta.url)));
  for (const item of entries) {
    const file = item.href.slice(1)+'index.html';
    if (files.has(file)) throw new Error('Duplicate documentation path');
    files.set(file,layout(item,entries,manifest));
  }
  for (const [file,html] of files) {
    if (!file.endsWith('.html')) continue;
    for (const [,path,anchor] of html.matchAll(/href="(\/docs\/[^"#]*|)#([^"]+)"/g)) {
      const target = path ? files.get(path.slice(1)+'index.html') : html;
      if (!target?.includes('id="'+anchor+'"')) throw new Error('Broken documentation reference in '+file);
    }
  }
  for (const [path,data] of files) {
    const target = join(outDir,path);
    await mkdir(dirname(target),{recursive:true});
    await writeFile(target,data);
  }
  return [...files.keys()];
}

// Anchors come from names, so two can match on one page, or match an ID the
// page itself uses. Number the later ones and point their own links at them.
const reserved = ['search','menu','content','drawer','finder','results','revision','examples'];
function uniqueAnchors(html) {
  const used = new Set(reserved);
  return html.replace(/ id="([^"]*)"((?:[^>]*>)(?:<a class="anchor" href="#\1")?)/g,(all,id,rest) => {
    if (id === 'examples') return all;
    let name = id || 'section';
    for (let n = 2; used.has(name); n++) name = (id || 'section')+'-'+n;
    used.add(name);
    return ` id="${name}"${rest.replace('href="#'+id+'"','href="#'+name+'"')}`;
  });
}

function layout(item,entries,stamp) {
  const navLink = entry => `<a ${entry === item ? 'aria-current="page" ' : ''}href="${entry.href}">${esc(entry.title)}</a>`;
  const page = item.type === 'Groups' ? item : item.page;
  const siblings = page ? entries.filter(e => e.page === page && (!e.minor || e === item)) : [];
  const navigation = (page ? `<h3>${esc(page.channel)} / ${esc(page.title)}</h3>${navLink(page).replace(esc(page.title)+'</a>','All in this group</a>')}`
    + list([...Map.groupBy(siblings,e=>e.resource)],([resource,ops]) => `<strong>${esc(resource)}</strong>${list(ops,navLink)}`) : '')
    + list(['Guides','Extensions','Overview'],type => {
      const items = entries.filter(e=>e.type === type);
      return items.length ? `<h2>${type}</h2>${list(items,navLink)}` : '';
    });
  const { sourceSha,docsSha,buildUtc,softwareTag } = stamp;
  const wide = item.group;
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer"><title>${esc(item.title)} · Dayside Station developer docs</title>
<link rel="icon" href="/assets/logo.svg"><link rel="stylesheet" href="/assets/tokens.css">
<link rel="stylesheet" href="/assets/docs.css"><script type="module" src="/docs/browser.mjs"></script>
</head><body>
<a href="#content" class="skip">Skip to content</a>
<header><a class="brand" href="/"><img width="34" height="34" alt="" src="/assets/logo.svg">Dayside Station</a>
<a class="home" href="/docs/">Developer docs</a>
<div class="top">${link('/docs/','API reference')}${link('/docs/guides/','Guides')}${link('/docs/iam/','IAM')}</div>
<button hidden id="search">Search <kbd>/</kbd></button><button hidden id="menu">Menu</button></header>
<div class="notice"><strong>v0 · Beta · Subject to change</strong> <span>Partial coverage · No compatibility guarantee</span> <a href="#revision">Build details ↓</a></div>
<main><nav aria-label="Documentation">${navigation}</nav>
<article id="content"><div class="crumb">${link('/docs/','Docs')} / ${esc(item.type)}${wide ? ' / '+link(item.page.href,item.group)+' / '+esc(item.resource) : ''}</div>
<div class="${wide ? 'operation' : 'reading'}">${wide || item.type === 'Guides' ? '' : '<h1>'+esc(item.title)+'</h1>'}${uniqueAnchors(item.content())}</div>
<footer id="revision">${esc(item.id)} · Built <time>${esc(buildUtc)}</time> UTC
<br>Software ${esc(softwareTag ?? '')} ${code(sourceSha)}${docsSha !== sourceSha ? '<br>Documentation '+code(docsSha) : ''}
<br>${link('/docs/changes/','Changes')} · ${link('/docs/downloads/','Downloads')}</footer>
</article></main>
<dialog id="drawer" aria-label="Documentation"><button data-close>Close</button></dialog>
<dialog id="finder" aria-label="Search documentation"><button data-close>Close</button>
<label>Search documentation<input type="search" autofocus placeholder="Task, route, ID or permission"></label>
<select aria-label="Filter by type"><option value="">All types</option></select><div id="results" aria-live="polite"></div></dialog>
</body></html>`;
}
