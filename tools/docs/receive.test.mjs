import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { receive, readArchive, receiveBuild } from './receive.mjs';
import { bundle, trust } from './fixture.mjs';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const tamperedBundle = { ...bundle, files: { ...bundle.files,
  'openapi.json': Buffer.from(bundle.files['openapi.json'].toString().replace('bearer', 'altered')) } };

test("rejects a tampered nested download even with a valid manifest", async () => {
  assert.throws(() => receive(tamperedBundle, trust), /digest/)
})

test('receives the pinned Station pilot and all its components', () => {
  const payload = receive(bundle, trust);
  assert.equal(Object.keys(payload).length, 11);
  assert.deepEqual(payload.operations.map(row => row.id), ['nfc.household~map', 'nfc.household~read']);
  assert.equal(payload.guides.length, 2);
});

test('requires independent publisher, workflow, source, and digest pins', () => {
  for (const key of ['publisher', 'workflow', 'sourceSha', 'digest']) {
    for (const value of [undefined, 'f'.repeat(trust[key].length)]) {
      assert.throws(() => receive(bundle, { ...trust, [key]: value }));
    }
  }
  assert.throws(() => receive({ ...bundle, digest: '0'.repeat(64) }, trust), /digest/);
  assert.throws(() => receive({ ...bundle, manifest: { ...bundle.manifest, softwareTag: 'new' } }, trust), /digest/);
});

function repin(fields, files = bundle.files) {
  const manifest = { ...bundle.manifest, ...fields };
  const digest = hash(JSON.stringify(manifest));
  return () => receive({ manifest, files, digest }, { ...trust, digest });
}

test('rejects unsupported format, malformed stamp and file set even if repinned', () => {
  assert.throws(repin({ format: 2 }), /format/);
  assert.throws(repin({ buildUtc: '2026-02-31T00:00:00Z' }), /stamp/);
  assert.throws(repin({ docsSha: '1'.repeat(40) }), /stamp/);
  assert.throws(repin({ extra: true }), /manifest/);
  const { 'iam.json': missing, ...files } = bundle.files;
  assert.throws(() => receive({ ...bundle, files }, trust), /members/);
  assert.throws(repin({ files: {} }), /members/);
  assert.throws(repin({}, { ...files, '../iam.json': missing }), /members/);
});

test('rejects duplicate JSON keys and incompatible payloads even if repinned', () => {
  for (const input of ['{"a":0,"a":1}', '{}', 'null']) {
    const bytes = Buffer.from(input);
    assert.throws(repin({ files: { ...bundle.manifest.files, 'iam.json': hash(bytes) } },
      { ...bundle.files, 'iam.json': bytes }), /canonical|schema/);
  }
});

for (const [key, label, mutate] of [
  ['iam', 'unlisted operation', p => { p.byOperation.zzz = Object.values(p.byOperation)[0]; }],
  ['iam', 'unlisted action', p => { p.byAction.zzz = Object.values(p.byAction)[0]; }],
  ['iam', 'unlisted resource', p => { p.byResource.zzz = Object.values(p.byResource)[0]; }],
  ['iam', 'unlisted role', p => { p.byRole.zzz = p.byRole.owner; }],
  ['iam', 'extra field', p => { p.byRole.admin.zzz = 'private'; }],
  ['iam', 'invalid proof', p => { p.byAction['admin.enter'].proof = [{}]; }],
  ['iam', 'unknown reference', p => { p.byResource['nfc.tags'].operations.push('private'); }],
  ['examples', 'object media type', p => { p[0].mediaType = {}; }],
  ['search', 'object body', p => { p[0].body = {}; }],
  ['search', 'object title', p => { p.find(r => r.title).title = {}; }],
  ['guides', 'object link', p => { p[0].related = [{}]; }],
  ['operations', 'object selector', p => { p[0].selector.value = {}; }],
]) {
  test(`rejects repinned ${key} with ${label}`, () => {
    const name = key + '.json';
    const data = JSON.parse(bundle.files[name]);
    mutate(data);
    const bytes = Buffer.from(JSON.stringify(data));
    assert.throws(repin({ files: { ...bundle.manifest.files, [name]: hash(bytes) } },
      { ...bundle.files, [name]: bytes }), /schema/);
  });
}

function archive(t, mutation = '') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const zip = path.join(root, 'preview.zip');
  execFileSync('python3', ['-I', '-c', `
import sys, json, zipfile
with zipfile.ZipFile(sys.argv[1], 'w', zipfile.ZIP_DEFLATED) as z:
    for key, data in json.load(sys.stdin).items():
        m = zipfile.ZipInfo(sys.argv[2] or key if key == 'iam.json' else key)
        if key == 'iam.json' and sys.argv[2] == 'link':
            m = zipfile.ZipInfo(key)
            m.external_attr = 0o120777 << 16
        z.writestr(m, data, compress_type=zipfile.ZIP_DEFLATED)
`, zip, mutation], { input: JSON.stringify({ 'manifest.json': JSON.stringify(bundle.manifest),
    ...Object.fromEntries(Object.entries(bundle.files).map(([k, v]) => [k, v.toString()])) }), stdio: 'pipe' });
  const archiveSha = hash(fs.readFileSync(zip));
  const file = path.join(root, 'trust.json');
  fs.writeFileSync(file, JSON.stringify({ ...trust, archiveSha }));
  return { zip, archiveSha, env: { DOCS_ARCHIVE: zip, DOCS_TRUST: file } };
}

test('reads exact archived bytes and binds them to trusted build inputs', t => {
  const { zip, archiveSha, env } = archive(t);
  assert.equal(receiveBuild({}), undefined);
  assert.throws(() => receiveBuild({ DOCS_ARCHIVE: zip }), /incomplete/i);
  assert.throws(() => readArchive(zip, '0'.repeat(64)), /digest/);
  assert.equal(hash(readArchive(zip, archiveSha).manifestBytes), trust.digest);
  assert.deepEqual(receiveBuild(env).payload, receive(bundle, trust));
  fs.writeFileSync(env.DOCS_TRUST, JSON.stringify({ ...trust, archiveSha, digest: '0'.repeat(64) }));
  assert.throws(() => receiveBuild(env), /manifest digest/);
});

test('rejects absolute, traversal, symlink and duplicate ZIP members before extraction', t => {
  for (const mutation of ['/iam.json', '../iam.json', 'link', 'jobs.json']) {
    const { zip, archiveSha } = archive(t, mutation);
    assert.throws(() => readArchive(zip, archiveSha), /members/);
  }
});

test('an incomplete docs request stops the site build before replacing dist', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'build-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'dist'));
  fs.writeFileSync(path.join(root, 'dist/index.html'), 'current');
  for (const key of ['tools', 'node_modules']) fs.symlinkSync(path.resolve(key), path.join(root, key));
  fs.copyFileSync('build.mjs', path.join(root, 'build.mjs'));
  const child = spawnSync(process.execPath, ['build.mjs'], { cwd: root, encoding: 'utf8',
    env: { ...process.env, DOCS_ARCHIVE: '', DOCS_TRUST: '' } });
  assert.equal(child.status, 1);
  assert.match(child.stderr, /incomplete/i);
  assert.equal(fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8'), 'current');
});

for (const softwareTag of ['next', 'v2.0.0-rc.1']) {
  test('rejects a separately pinned documentation revision on ' + softwareTag, () => {
    const docsSha = 'f'.repeat(40);
    const manifest = { ...bundle.manifest, softwareTag, docsSha };
    const digest = hash(JSON.stringify(manifest));
    assert.throws(() => receive({ ...bundle, manifest, digest }, { ...trust, docsSha, digest }), /stamp/);
  });
}
