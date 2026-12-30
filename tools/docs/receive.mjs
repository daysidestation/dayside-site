import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const publisher = 'daysidestation/dayside-station';
const workflow = publisher + '/.github/workflows/docs-artifact.yml@refs/heads/main';
const components = 'openapi asyncapi operations iam cli jobs extensions guides examples search changes'.split(' ');
const names = components.map(key => key + '.json');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const record = value => value && Object.getPrototypeOf(value) === Object.prototype;
const text = value => typeof value === 'string' && value.trim().length > 0;
const version = value => value === null || (text(value) && /^[a-zA-Z0-9][a-zA-Z0-9._+-]{0,127}$/.test(value));

function check(ok, reason) {
  if (!ok) throw new Error('Documentation verification failed: ' + reason);
}

function shape(value, required, optional = '') {
  const keys = required.split(' ');
  const allowed = [...keys, ...optional.split(' ').filter(Boolean)];
  return record(value) && keys.every(key => Object.hasOwn(value, key))
    && Object.keys(value).every(key => allowed.includes(key));
}

// Match the producer's canonical JSON, including numeric keys and ordered arrays.
function encode(value) {
  return Buffer.from(JSON.stringify(value, (_, node) => record(node)
    ? Object.fromEntries(Object.keys(node).sort().map(key => [key, node[key]])) : node));
}

function parse(bytes) {
  const value = JSON.parse(bytes.toString('utf8'));
  check(encode(value).equals(bytes), 'noncanonical JSON');
  return value;
}

function validatePayload(p) {
  const { openapi, asyncapi, iam } = p;
  check(shape(openapi, 'openapi info paths components') && openapi.openapi === '3.1.0'
    && record(openapi.paths) && shape(openapi.components, 'securitySchemes') && record(openapi.components.securitySchemes)
    && shape(asyncapi, 'asyncapi info channels operations') && asyncapi.asyncapi === '3.0.0'
    && record(asyncapi.channels) && record(asyncapi.operations)
    && [openapi, asyncapi].every(spec => shape(spec.info, 'title version description') && spec.info.version === 'v0'), 'specification schema');
  check(shape(iam, 'byAction byOperation byResource byRole') && Object.values(iam).every(record), 'IAM schema');
  for (const key of components.filter(k => !['openapi', 'asyncapi', 'iam'].includes(k))) {
    check(Array.isArray(p[key]) && p[key].every(row => record(row) && text(row.id)), key + ' schema');
  }
  const ids = new Set(p.operations.map(row => row.id));
  check(ids.size > 0 && ids.size === p.operations.length, 'operation IDs');
  for (const row of p.operations) {
    check(shape(row, 'id operationId operation channel access publication documentation stability sandbox',
      'variant action additionalActions additionalActionConditions installed selector dispatch http')
      && shape(row.publication, 'visibility') && row.publication.visibility === 'published'
      && shape(row.documentation, 'group resource title summary', 'guide related extension cli message')
      && [row.operationId, row.operation, row.access, row.documentation.title, row.documentation.summary,
        row.documentation.resource, row.documentation.group].every(text)
      && ['stable', 'experimental', 'deprecated'].includes(row.stability)
      && ['native', 'simulated', 'example-only', 'unavailable'].includes(row.sandbox?.support)
      && shape(row.sandbox, 'support', 'adapter reason')
      && ['http', 'ws', 'cli', 'job'].includes(row.channel)
      && (row.channel === 'http' ? record(row.http?.responses) : record(row.dispatch))
      && (row.access !== 'protected' || iam.byOperation[row.id]?.actions?.[0] === row.action && text(row.action)),
      'operation schema');
  }
  check(p.guides.length && p.guides.every(g => shape(g, 'id audience body operations publication related')
    && g.publication === 'published' && text(g.audience) && text(g.body) && Array.isArray(g.related)
    && Array.isArray(g.operations) && g.operations.every(id => ids.has(id))), 'guide schema');
  check(p.examples.every(e => shape(e, 'id location mediaType name value') && ids.has(e.id)), 'example schema');
  check(p.changes.every(c => shape(c, 'id kinds', 'migration') && ids.has(c.id)
    && Array.isArray(c.kinds) && c.kinds.length && c.kinds.every(text)), 'change schema');
  check(p.search.every(s => ids.has(s.id) ? shape(s, 'id operation resource summary title')
    : shape(s, 'id body') && p.guides.some(g => g.id === s.id)), 'search schema');
  check(p.cli.every(c => shape(c, 'id operation arguments exits usage output errors', 'installed') && ids.has(c.id))
    && p.jobs.every(j => shape(j, 'id operation trigger context output errors', 'installed') && ids.has(j.id))
    && p.extensions.every(e => shape(e, 'id operationId description') && ids.has(e.operationId)), 'reference schema');
}

// Trust is a separate input from the verified CI attestation, never dispatch data.
export function receive({ manifest, digest, files }, trust) {
  check(trust?.publisher === publisher && trust.workflow === workflow, 'untrusted publisher or workflow');
  check(shape(manifest, 'format sourceSha docsSha buildUtc softwareTag workerVersion files'), 'manifest schema');
  check(manifest.format === 1, 'unsupported format');
  const { sourceSha, docsSha, buildUtc, softwareTag, workerVersion } = manifest;
  check(text(sourceSha) && /^[a-f0-9]{40}$/.test(sourceSha) && sourceSha === trust.sourceSha
    && docsSha === sourceSha && version(softwareTag) && version(workerVersion)
    && text(buildUtc) && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(buildUtc)
    && Number.isFinite(Date.parse(buildUtc))
    && new Date(buildUtc).toISOString() === buildUtc.replace(/(:\d\d)Z$/, '$1.000Z'), 'invalid stamp');
  check(shape(manifest.files, names.join(' ')) && shape(files, names.join(' ')), 'unexpected members');
  check(digest === trust.digest && digest === hash(encode(manifest)), 'manifest digest');
  for (const name of names) {
    check(Buffer.isBuffer(files[name]) && hash(files[name]) === manifest.files[name], name + ' digest');
  }
  const payload = Object.fromEntries(components.map(key => [key, parse(files[key + '.json'])]));
  validatePayload(payload);
  return payload;
}

// The trusted workflow can attest manifestBytes before supplying DOCS_TRUST.
// Read the same hashed bytes in memory. Never extract archive paths to disk.
const unpack = `
import base64, io, json, stat, sys, zipfile
with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as archive:
    members = archive.infolist()
    if (sorted(m.orig_filename for m in members) != sorted(sys.argv[1:])
        or any(stat.S_IFMT(m.external_attr >> 16) not in (0, stat.S_IFREG)
               or m.external_attr & 16 for m in members)
        or sum(m.file_size for m in members) > 32 * 1024 * 1024):
        sys.exit("unexpected archive members")
    print(json.dumps({m.filename: base64.b64encode(archive.read(m)).decode() for m in members}))
`;

export function readArchive(zipPath, archiveSha) {
  const stat = fs.lstatSync(zipPath);
  check(stat.isFile() && stat.size <= 40 * 1024 * 1024, 'invalid archive');
  const input = fs.readFileSync(zipPath);
  check(hash(input) === archiveSha, 'archive digest');
  const raw = execFileSync('python3', ['-I', '-c', unpack, 'manifest.json', ...names],
    { input, maxBuffer: 48 * 1024 * 1024, stdio: 'pipe' });
  const data = JSON.parse(raw);
  const files = Object.fromEntries(names.map(name => [name, Buffer.from(data[name], 'base64')]));
  const manifestBytes = Buffer.from(data['manifest.json'], 'base64');
  return { files, manifestBytes, manifest: parse(manifestBytes), digest: hash(manifestBytes) };
}

export function receiveBuild({ DOCS_ARCHIVE, DOCS_TRUST }) {
  if (DOCS_ARCHIVE === undefined && DOCS_TRUST === undefined) return;
  check(text(DOCS_ARCHIVE) && text(DOCS_TRUST), 'incomplete docs request');
  const trust = JSON.parse(fs.readFileSync(DOCS_TRUST, 'utf8'));
  const bundle = readArchive(DOCS_ARCHIVE, trust.archiveSha);
  return { ...bundle, payload: receive(bundle, trust) };
}
