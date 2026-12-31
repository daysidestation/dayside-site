// Build the public documentation bundle for the whole API: every HTTP, socket,
// CLI and job operation in the station's contracts. Browser pages are not API
// operations and are left out. Run it inside a clean station checkout:
//   node <site>/tools/docs/publish.mjs . <site>/published-docs.json.gz
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import yaml from 'js-yaml';
import { pathToFileURL } from 'node:url';

const [station, out] = process.argv.slice(2).map(p => path.resolve(p));
const here = path.dirname(new URL(import.meta.url).pathname);
const load = file => import(pathToFileURL(path.join(station, file)).href);
const { checkout } = await load('scripts/access/docs/build.mjs');
const { registeredGuides } = await load('scripts/access/docs/guides.mjs');
const { compileDocs } = await load('scripts/access/docs/compile.mjs');
const { iamGraph } = await load('scripts/access/docs/iam.mjs');
const { buildBundle } = await load('scripts/access/docs/bundle.mjs');
const { permissionMatrix } = await load('scripts/access/permission-matrix.mjs');
const { decisionParity } = await load('scripts/access/decision-parity.mjs');
const { readContractManifests } = await load('__backend/src/5_composition/access/accessModelSources.mjs');
const { httpPath, httpSecuritySchemes } = await load('__backend/src/5_composition/access/contractCatalog.mjs');
const { dispatchReference } = await load('__capabilities/iam/server/application/dispatchReference.mjs');
const { receive } = await import(pathToFileURL(path.join(here, 'receive.mjs')).href);

const pick = (source, names) => Object.fromEntries(Object.entries(source ?? {})
  .filter(([key, value]) => names.split(' ').includes(key) && value !== undefined && value !== null && value !== ''));

const source = checkout();
process.chdir(station);
const manifests = readContractManifests();
const components = new Map(source.paths.filter(p => p.endsWith('api.contract.yml')).map(p => {
  const manifest = yaml.load(source.read(p));
  return [manifest.owner, manifest.components ?? {}];
}));

// Write shared definitions out in place. A schema that contains itself stops
// at the second visit and is shown as a plain object.
function inline(node, shared, local = node, seen = new Set()) {
  if (Array.isArray(node)) return node.map(item => inline(item, shared, local, seen));
  if (!node || typeof node !== 'object') return node;
  if (typeof node.$ref === 'string') {
    const [, kind, name] = /^#\/(?:components\/)?(\w+)\/(.+)$/.exec(node.$ref) ?? [];
    // A few contracts name a shape that only a neighbouring owner defines.
    const target = shared[kind]?.[name] ?? local?.[kind]?.[name]
      ?? [...components.values()].find(c => c[kind]?.[name])?.[kind][name];
    if (!target) throw new Error('Unresolved reference ' + node.$ref);
    if (seen.has(node.$ref)) return { type: 'object' };
    return inline(target, shared, target, new Set([...seen, node.$ref]));
  }
  return Object.fromEntries(Object.entries(node)
    .filter(([key]) => !['$defs', 'definitions', '$comment'].includes(key) && !key.startsWith('x-'))
    .map(([key, value]) => [key, inline(value, shared, local, seen)]));
}

// Examples are request and reply values: copy them as written.
function content(map, shared, selector) {
  if (!map || !Object.keys(map).length) return undefined;
  return Object.fromEntries(Object.entries(map).map(([type, media]) => {
    let schema = inline(media.schema ?? {}, shared);
    if (selector) {
      const branch = (schema.oneOf ?? schema.anyOf ?? [schema]).find(item => {
        const field = item.properties?.[selector.name];
        return field && (field.const === selector.value || field.enum?.includes(selector.value));
      });
      schema = branch ?? schema;
    }
    const written = media.examples ?? ('example' in media ? { sample: { value: media.example } } : {});
    const examples = Object.fromEntries(Object.entries(written)
      .map(([name, item]) => [name, inline(item, shared)])
      .filter(([, item]) => item && 'value' in item
        && (!selector || item.value?.[selector.name] === selector.value))
      .map(([name, item]) => [name, { value: item.value }]));
    return [type, Object.keys(examples).length ? { schema, examples } : { schema }];
  }));
}

function responses(map, shared, variant) {
  return Object.fromEntries(Object.entries(map ?? {}).flatMap(([status, raw]) => {
    let response = raw.$ref ? shared.responses?.[raw.$ref.split('/').pop()] : raw;
    if (!response) throw new Error('Unresolved response ' + raw.$ref);
    if (variant) {
      if (response['x-excluded-variants']?.includes(variant)) return [];
      response = response['x-variant-responses']?.[variant] ?? response;
    }
    const body = content(response.content, shared);
    return [[status, { description: response.description ?? '', ...body && { content: body } }]];
  }));
}

function http(row, shared) {
  const h = row.http;
  const result = { summary: row.documentation.title, description: row.documentation.summary,
    ...pick(h, 'security deprecated'), responses: responses(h.responses, shared, row.selector && row.variant) };
  if (h.optionalPath) result.optionalPath = { ...pick(h.optionalPath, 'operationId description'),
    responses: responses(h.optionalPath.responses, shared) };
  if (h.parameters) result.parameters = h.parameters.map(raw => {
    const p = inline(raw, shared);
    return { ...pick(p, 'name in required description'),
      ...p.content ? { content: content(p.content, shared) } : { schema: p.schema ?? { type: 'string' } } };
  });
  if (h.requestBody) {
    const raw = h.requestBody.$ref ? shared.requestBodies?.[h.requestBody.$ref.split('/').pop()] : h.requestBody;
    const body = content(raw.content, shared, row.selector);
    result.requestBody = { ...pick(raw, 'required'), content: body };
  }
  return result;
}

const rows = source.rows.filter(r => r.channel !== 'spa');
const ids = new Set(rows.map(r => r.id));
const skipped = [];
const projected = [];
for (const row of rows) {
  try {
    const shared = components.get(row.owner) ?? {};
    const result = pick(row, 'surfaceId operationId channel operation variant action additionalActions '
      + 'additionalActionConditions access installed stability selector');
    result.publication = { visibility: 'published' };
    result.documentation = pick(row.documentation, 'group resource title summary related');
    if (result.documentation.related) result.documentation.related = result.documentation.related.filter(id => ids.has(id));
    const { extension, cli, message } = row.documentation;
    if (extension) result.documentation.extension = pick(extension, 'id description');
    if (row.channel === 'cli' && cli) result.documentation.cli = {
      arguments: cli.arguments.map(a => pick(a, 'name type required')), exits: cli.exits.map(e => pick(e, 'code meaning')) };
    if (row.channel === 'ws') {
      // Sockets without a message schema still document their input and output.
      if (message) result.documentation.message = content({ 'application/json': message }, shared, row.selector)['application/json'];
    }
    result.sandbox = pick(row.sandbox, 'support adapter reason');
    if (row.http) result.http = http(row, shared);
    if (row.channel !== 'http') {
      const dispatch = row.registeredDispatch && dispatchReference(row);
      if (!dispatch) throw new Error('No dispatch reference');
      result.dispatch = pick(dispatch, 'input output errors');
      if (row.channel === 'job') result.dispatch.authority = row.registeredDispatch.workloadAuthority;
    }
    projected.push({ ...result, id: row.id, owner: row.owner });
  } catch (error) {
    skipped.push([row.id, error.message]);
  }
}

// The two written guides ship with the set.
const guideIds = ['nfc.household~map', 'nfc.household~read'];
const docFiles = ['__docs/reference/api/guides/inspect-tags.md', '__docs/reference/api/guides/assign-tag.md',
  '__capabilities/device-dispatch/api.docs/tag-revisions.md'];
const published = source.rows.map(r => guideIds.includes(r.id) ? { ...r, publication: { visibility: 'published' } } : r);
const files = Object.fromEntries(docFiles.map(p => [p, source.read(p).replace(/^publication: withheld$/m, 'publication: published')]));
const guides = registeredGuides(source.paths, p => files[p] ?? source.read(p), published);

const matrix = permissionMatrix(manifests);
const parity = await decisionParity(manifests);
// OpenAPI cannot write a wildcard or WebDAV method, and AsyncAPI needs a message
// schema. Those operations keep their page and search entry only.
const standard = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|TRACE)$/;
const expressible = row => row.channel === 'ws' ? !!row.documentation.message : row.channel !== 'http' || standard.test(httpPath(row.operation,
  { refused: row.access === 'refused', unprotected: row.access !== 'protected' })?.method);
// The compiler knows the station's shared sign-in schemes. Add an owner's own
// scheme, such as a webhook secret, once the document is compiled.
const known = httpSecuritySchemes();
const custom = new Map(projected.filter(r => r.http?.security?.some(s => Object.keys(s).some(k => !known[k])))
  .map(r => [r.id, r.http.security]));
const payload = compileDocs(projected.filter(expressible).map(r => custom.has(r.id)
  ? { ...r, http: { ...r.http, security: [] } } : r), iamGraph(projected.filter(expressible), matrix, parity), guides);
payload.iam = JSON.parse(JSON.stringify(iamGraph(projected, matrix, parity)));
for (const row of payload.operations.filter(r => custom.has(r.id))) {
  const security = row.http.security = custom.get(row.id);
  const { owner } = projected.find(r => r.id === row.id);
  for (const scheme of security.flatMap(Object.keys)) {
    payload.openapi.components.securitySchemes[scheme] ??= known[scheme] ?? components.get(owner).securitySchemes[scheme];
  }
  for (const methods of Object.values(payload.openapi.paths)) {
    for (const operation of Object.values(methods)) if (operation.operationId === row.operationId) operation.security = security;
  }
}
for (const { owner, surfaceId, ...row } of projected.filter(r => !expressible(r))) {
  payload.operations.push(JSON.parse(JSON.stringify(row)));
  const { title, summary, resource } = row.documentation;
  payload.search.push({ id: row.id, title, summary, resource, operation: row.operation });
  for (const [status, reply] of Object.entries(row.http?.responses ?? {})) {
    for (const [mediaType, media] of Object.entries(reply.content ?? {})) {
      for (const [name, { value }] of Object.entries(media.examples ?? {})) {
        payload.examples.push({ id: row.id, location: status, mediaType, name, value });
      }
    }
  }
}
const stamp = { format: 1, sourceSha: source.revision, docsSha: source.revision,
  buildUtc: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), softwareTag: null, workerVersion: null };
const bundle = buildBundle(payload, { blocked: false, publicChanges: [], privateChanges: [] }, stamp);
console.log(`published ${payload.operations.length} operations, skipped ${skipped.length}`);
for (const [reason, list] of Map.groupBy(skipped, s => s[1])) console.log(list.length, reason, list.slice(0, 3).map(s => s[0]).join(' '));
receive({ manifest: bundle.manifest, digest: bundle.digest, files: bundle.files }, {
  publisher: 'daysidestation/dayside-station',
  workflow: 'daysidestation/dayside-station/.github/workflows/docs-artifact.yml@refs/heads/main',
  sourceSha: source.revision, digest: bundle.digest });
fs.writeFileSync(out, gzipSync(JSON.stringify({ manifest: bundle.manifest,
  files: Object.fromEntries(Object.entries(bundle.files).map(([name, bytes]) => [name, bytes.toString()])) }), { level: 9 }));
