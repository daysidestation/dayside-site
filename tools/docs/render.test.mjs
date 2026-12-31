import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { bundle, trust } from './fixture.mjs';
import { receive } from './receive.mjs';
import { renderDocs } from './render.mjs';

const out = await mkdtemp(join(tmpdir(), 'reference-'));
after(() => rm(out, { recursive: true, force: true }));
const payload = receive(bundle, trust);
const paths = await renderDocs({ ...payload, manifest: bundle.manifest }, out);
const page = key => readFile(join(out, 'docs', key, 'index.html'), 'utf8');

test("retains a discoverable read variant without client JavaScript", async () => {
  assert.match(await readFile(join(out,'docs/http/nfc.household~read/index.html'),'utf8'), /nfc\.household\.read/)
})

test('renders the chooser, exact release stamp, inverse IAM and resolved guide links', async () => {
  const read = await page('http/nfc.household~read');
  for (const value of [bundle.manifest.buildUtc, bundle.manifest.sourceSha, 'v0 · Beta · Subject to change',
    'Partial coverage', 'application/json', 'Unauthorized', 'Forbidden', 'JavaScript', 'Python', 'cURL']) {
    assert.ok(read.includes(value), value);
  }
  assert.doesNotMatch(read, /STALE_REVISION|plex:111/);
  assert.match(await page('http/nfc.household~map'), /STALE_REVISION/);
  for (const key of ['http/nfc.household','iam/actions/nfc.household.read','iam/roles/admin','iam/resources/nfc.tags']) {
    assert.ok((await page(key)).includes('/docs/http/nfc.household~read/'), key);
  }
  assert.match(await page('guides/guide.assign-tag'), /guides\/guide.inspect-tags\/#recover-access/);
  assert.match(await page('guides/guide.inspect-tags'), /id="recover-access"/);
  assert.deepEqual(await readFile(join(out,'docs/downloads/openapi.json')), bundle.files['openapi.json']);
  const files = (await readdir(out,{recursive:true,withFileTypes:true})).filter(f => f.isFile());
  assert.equal(paths.length, files.length);
  for (const file of files) {
    const bytes = await readFile(join(file.parentPath,file.name));
    assert.ok(!bytes.includes('PRIVATE_CANARY'));
    if (!file.name.endsWith('.html')) continue;
    for (const [, path, anchor] of bytes.toString().matchAll(/href="(\/docs\/[^"#]*)(?:#([^"]+))?"/g)) {
      const target = await readFile(join(out,path,path.endsWith('/') ? 'index.html' : ''),'utf8');
      if (anchor) assert.ok(target.includes('id="' + anchor + '"'),path + anchor);
    }
  }
});

test('escapes HTML in guides and samples and rejects missing guide targets and unsafe paths', async () => {
  const p = structuredClone(payload);
  p.guides[0].body += '\n<script>alert(1)</script>';
  p.examples[0].value = '</pre><script>alert(1)</script>';
  const dir = join(out,'escaped');
  await renderDocs({...p,manifest:bundle.manifest},dir);
  for (const key of ['guides/guide.assign-tag','http/nfc.household~map']) {
    const html = await readFile(join(dir,'docs',key,'index.html'),'utf8');
    assert.match(html,/&lt;script&gt;/);
    assert.doesNotMatch(html,/<script>alert/);
  }
  p.guides[0].body += '\n[bad](missing)';
  await assert.rejects(renderDocs({...p,manifest:bundle.manifest},dir), /reference/);
  p.operations[0].id = '../escape';
  await assert.rejects(renderDocs({...p,manifest:bundle.manifest},dir), /identifier/);
});

test('renders command exits, triggers, event schemas, extensions and migration links', async () => {
  const p = structuredClone(payload);
  for (const channel of ['cli','job','ws']) p.operations.push({id:channel,operationId:channel,channel,
    access:'public',operation:channel,publication:{visibility:'published'},stability:'stable',
    sandbox:{support:'unavailable'},dispatch:{input:'topic',output:'result',errors:'failure'},
    documentation:{title:channel,resource:'examples',group:'Test',summary:'Sample',
      ...(channel === 'ws' && {message:{schema:{type:'object',properties:{volume:{type:'integer'}}}}})}});
  p.cli.push({id:'cli',usage:'station list',arguments:[{name:'limit',type:'number',required:false}],exits:[{code:2,meaning:'Invalid argument'}]});
  p.jobs.push({id:'job',trigger:'nightly',context:{authority:'service'}});
  p.extensions.push({id:'hook',operationId:'ws',description:'Listen here'});
  p.changes.push({id:'ws',kinds:['added'],migration:'guide.assign-tag'});
  const dir = join(out,'other');
  await renderDocs({...p,manifest:bundle.manifest},dir);
  for (const [key,match] of [['cli/cli',/Invalid argument/],['job/job',/nightly/],['ws/ws',/volume/],
    ['extensions/hook',/Listen here/],['changes',/guide.assign-tag/]]) {
    assert.match(await readFile(join(dir,'docs',key,'index.html'),'utf8'),match);
  }
});

test('verified mixed NFC build keeps read discoverable and excludes the shared hidden sibling from all files', async () => {
  const { execFileSync } = await import('node:child_process');
  const { createHash } = await import('node:crypto');
  const { cp, symlink, writeFile } = await import('node:fs/promises');
  // Offline only. Reproduce on Station d6bdd98 with NODE_ENV=test and Node 22.
  // Use project.test.mjs fixture() unchanged and check the public row's shared
  // request includes examples.map.value.contentId = PRIVATE_CANARY. Set its
  // http.responses[200].links to {hidden:{operationId:'nfc.household~map',
  // href:'/docs/http/nfc.household~map/'}}. Call build.mjs compileSelection
  // with those rows and the one guide from mixed.fixture.json['guides.json'].
  // Feed its payload to bundle.mjs buildBundle with the checked-in stamp,
  // blocked:false and empty publicChanges/privateChanges. Store manifest.json
  // and the parsed members in one JSON object. Preserve key order and pin the
  // returned digest separately. Never regenerate trust during the site test.
  const mixed = JSON.parse(await readFile(new URL('./mixed.fixture.json',import.meta.url),'utf8'));
  const identity = { ...trust, sourceSha:'d6bdd98bbb77b4e37d06c99596b30f93918d8686',
    digest:'d5ae15ac476694b574118b5e866f5cb3f8ffdb5387f9107013fc9cbd0b814b60' };
  const root = await mkdtemp(join(tmpdir(),'docs-build-'));
  try {
    for (const f of await readdir('.')) {
      if (f.startsWith('.') || f === 'dist') continue;
      if (f === 'node_modules') await symlink(join(process.cwd(),f),join(root,f));
      else await cp(f,join(root,f),{recursive:true});
    }
    const archive = join(root,'docs.zip');
    const pins = join(root,'trust.json');
    execFileSync('python3',['-I','-c',`
import sys,json,zipfile
with zipfile.ZipFile(sys.argv[1],'w') as z:
    for k,v in json.load(sys.stdin).items(): z.writestr(k,v)
`,archive],{input:JSON.stringify(Object.fromEntries(Object.entries(mixed).map(([path,value]) => [path,JSON.stringify(value)])))});
    await writeFile(pins,JSON.stringify({...identity,archiveSha:createHash('sha256').update(await readFile(archive)).digest('hex')}));
    execFileSync(process.execPath,['build.mjs'],{cwd:root,stdio:'pipe',env:{...process.env,DOCS_ARCHIVE:archive,
      DOCS_TRUST:pins,CLICKY_SITE_ID:'test-only',CLICKY_JS_PATH:'/analytics-canary.js'}});
    const dist = join(root,'dist');
    assert.match(await readFile(join(dist,'sitemap.xml'),'utf8'), /docs\/http\/nfc.household~read\//);
    const readPath = 'docs/http/nfc.household~read/';
    const read = await readFile(join(dist,readPath,'index.html'),'utf8');
    assert.match(read, /nfc\.household\.read/);
    assert.match(read, /listed/);
    // The landing page lists groups. Each group page lists its operations.
    const [group] = await readdir(join(dist,'docs/groups'));
    assert.ok((await readFile(join(dist,'docs/index.html'),'utf8')).includes('/docs/groups/'+group+'/'));
    for (const file of ['docs/groups/'+group+'/index.html','docs/http/nfc.household/index.html','docs/search.json','docs/guides/guide.inspect-tags/index.html']) {
      assert.ok((await readFile(join(dist,file),'utf8')).includes('/'+readPath),file);
    }
    const spec = JSON.parse(await readFile(join(dist,'docs/downloads/openapi.json'),'utf8'));
    const endpoint = spec.paths['/api/v1/admin/household/nfc'].post;
    assert.deepEqual(endpoint['x-variants'].map(v => v.id),['nfc.household~read']);
    const hidden = ['PRIVATE_CANARY','contentId','nfc.household~map','nfc.household%7Emap',
      'nfc.household.map','/docs/guides/guide.assign-tag/','/docs/http/nfc.household~map/',
      '/docs/iam/actions/nfc.household.map/','nfc.household~remove'];
    for (const f of await readdir(dist,{recursive:true,withFileTypes:true})) {
      if (!f.isFile()) continue;
      const path = join(f.parentPath,f.name);
      const data = await readFile(path);
      for (const token of hidden) {
        assert.ok(!path.includes(token) && !data.includes(token),token+' leaked into '+path);
      }
      if (path.startsWith(join(dist,'docs')+'/')) assert.ok(!data.includes('analytics-canary'),path);
    }
  } finally {
    await rm(root,{recursive:true,force:true});
  }
});

test('rejects a non-public sibling before writing downloads or search', async () => {
  const p = structuredClone(payload);
  p.operations[0].publication.visibility = 'withheld';
  p.examples[0].value = 'PRIVATE_CANARY';
  const dir = join(out,'hidden');
  await assert.rejects(renderDocs({...p,manifest:bundle.manifest},dir), /non-public/);
  await assert.rejects(readdir(dir),{code:'ENOENT'});
});

test('links directly to the IAM resource and does not add authorization to a public sample', async () => {
  assert.match(await page('http/nfc.household~read'), /href="\/docs\/iam\/resources\/nfc.tags\/"/);
  const p = structuredClone(payload);
  const op = p.operations[0];
  delete p.iam.byOperation[op.id];
  op.access = 'public';
  op.http.security = [];
  const dir = join(out,'public');
  await renderDocs({...p,manifest:bundle.manifest},dir);
  assert.doesNotMatch(await readFile(join(dir,'docs/http/nfc.household~map/index.html'),'utf8'),/Bearer|TOKEN/);
});
