import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
import { bundle, trust } from './fixture.mjs';
import { promote, deliver, withdraw, checkDispatch } from './promote.mjs';

const older = { sequence:1, digest:trust.digest, sourceSha:trust.sourceSha, siteSha:'a'.repeat(40), verified:true, withdrawn:false };
const current = { ...older, sequence:2, siteSha:'b'.repeat(40) };
const hash = data => createHash('sha256').update(data).digest('hex');

test("rejects a delayed build after a newer promotion", async () => {
  assert.throws(() => promote(older, current, 'promote'), /stale/)
})

test('rejects an untrusted, conflicting or withdrawn release', () => {
  assert.equal(promote({...current},current,'promote'),current);
  for (const patch of [{withdrawn:true},{verified:false},{siteSha:'../'},{digest:'x'},{siteSha:older.siteSha}]) {
    assert.throws(()=>promote({...current,...patch},current,'promote'));
  }
  assert.throws(()=>promote(older,current,'rollback'));
});

function destination(t) {
  const root = fs.mkdtempSync(join(tmpdir(),'release-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const notices = [];
  const site = join(root,'current/public');
  return { root, site, notices, read:path=>fs.readFileSync(join(site,'docs',path),'utf8'),
    send:(release,options={})=>deliver(root,release,{bundle,trust,notify:event=>notices.push(event),...options}) };
}

test('failed preview, duplicate, stale delivery, unauthorized rollback leave the last good pair intact', async t => {
  const {root,send,read,notices} = destination(t);
  await send(older);
  assert.doesNotMatch(read('index.html'),/Documentation versions/);
  await send(current);
  const pointer = ()=>fs.readlinkSync(join(root,'current'));
  const good = pointer();
  await send(current);
  await assert.rejects(send(older),/stale/);
  const next = {...older,sequence:3};
  await assert.rejects(send(next,{mode:'preview',bundle:{...bundle,files:{...bundle.files,'iam.json':Buffer.from('{}')}}}),/digest/);
  await assert.rejects(send(next,{mode:'rollback'}),/authorized/);
  await assert.rejects(send({...next,siteSha:'c'.repeat(40)},{mode:'rollback',authorized:true}),/history/);
  assert.equal(pointer(),good);
  assert.equal(notices.length,4);
  const restored = await send(next,{mode:'rollback',authorized:true});
  assert.equal(restored.siteSha,older.siteSha);
  assert.equal(restored.digest,older.digest);
  assert.notEqual(pointer(),good);
});

test('a competing writer cannot replace the newer pair during render', async t => {
  const {send} = destination(t);
  const a = send(older);
  const b = send(current);
  const outcomes = await Promise.allSettled([a,b]);
  assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,1);
  assert.match(outcomes.find(x=>x.status==='rejected').reason.message,/stale/);
});

function revision(fields, files=bundle.files) {
  const manifest = {...bundle.manifest,...fields,files:Object.fromEntries(Object.entries(files).map(([k,v])=>[k,hash(v)]))};
  const digest = hash(JSON.stringify(manifest));
  return {bundle:{manifest,files,digest},trust:{...trust,digest,docsSha:manifest.docsSha}};
}

test('missing guide or example evidence prevents staging even when repinned', async t => {
  const {send} = destination(t);
  for (const name of ['guides.json','examples.json']) {
    const input = revision({},{...bundle.files,[name]:Buffer.from('[]')});
    await assert.rejects(send({...older,digest:input.trust.digest},input),/guide|example/);
  }
});

test('stable, next and pinned correction use scoped links and search, then withdrawal purges all aliases and caches', async t => {
  const {root,read,send,site} = destination(t);
  const first = revision({softwareTag:'v2.0.0'});
  const corrected = revision({softwareTag:'v2.0.0',docsSha:'f'.repeat(40)});
  const release = {...older,digest:first.trust.digest,channel:'latest'};
  await send(release,first);
  await send({...current,channel:'next'});
  await send({...release,sequence:3,digest:corrected.trust.digest},corrected);
  assert.match(read('next/index.html'),/Next preview/);
  assert.match(read('latest/index.html'),/Documentation versions/);
  assert.match(read('latest/index.html'),/href="\/docs\/v2.0.0\/"/);
  assert.match(read('v2.0.0/index.html'),/f{40}/);
  assert.ok(read('v2.0.0/index.html').includes(trust.sourceSha));
  assert.ok(JSON.parse(read('latest/search.json')).every(x=>x.href.startsWith('/docs/latest/')));
  assert.equal(read('latest/downloads/openapi.json'),bundle.files['openapi.json'].toString());
  const cache = new Map([['/docs/latest/search.json','old'],['/docs/v2.0.0/downloads/openapi.json','old'],['/','keep']]);
  await withdraw(root,{sequence:4,digest:corrected.trust.digest,authorized:true},cache);
  assert.deepEqual([...cache.keys()],['/']);
  for (const path of ['latest','v2.0.0']) assert.equal(fs.existsSync(join(site,'docs',path)),false);
  assert.match(read('next/index.html'),/Next preview/);
  await assert.rejects(send({...release,sequence:5,digest:corrected.trust.digest},corrected),/withdrawn/);
});

test('dispatch cannot change a protected release pin, workflow or sender', () => {
  const input = {...trust,archiveSha:'d'.repeat(64),artifactId:'123',runId:'456'};
  const pin = {...input,siteSha:older.siteSha,sender:'sender',sequence:1,withdrawn:false};
  assert.equal(checkDispatch(input,pin,'sender',older.siteSha).sequence,1);
  for (const key of Object.keys(input)) assert.throws(()=>checkDispatch({...input,[key]:'x'},pin,'sender',older.siteSha));
  assert.throws(()=>checkDispatch(input,pin,'other',older.siteSha));
  assert.throws(()=>checkDispatch(input,{...pin,withdrawn:true},'sender',older.siteSha));
});

test('follow both NFC guides with no station details sent back to the site', {
  skip:!fs.existsSync(chromium.executablePath()) && !process.env.DOCS_BROWSER
}, async t => {
  const {send,site} = destination(t);
  await send(older);
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  for (const [guide,operation,label] of [['inspect-tags','read','tag requests'],['assign-tag','map','assignment request']]) {
    const context = await browser.newContext();
    const external = [],leaks = [];
    await context.route('**/*',route=>{
      const request = route.request(), url = new URL(request.url());
      if (url.origin !== 'https://docs.test') {
        external.push([url.href,request.method(),request.headers().referer]);
        return route.fulfill({body:'local'});
      }
      if (JSON.stringify([url.href,request.headers(),request.postData()]).includes('private.test')) leaks.push(url.href);
      return route.fulfill({path:join(url.pathname.startsWith('/docs/')?site:'.',url.pathname,url.pathname.endsWith('/')?'index.html':'')});
    });
    const page = await context.newPage();
    page.setDefaultTimeout(4000);
    await page.goto('https://docs.test/docs/guides/guide.'+guide+'/');
    await page.getByText(label,{exact:true}).click();
    assert.ok(page.url().endsWith('/nfc.household~'+operation+'/'));
    await page.getByText('Open local Explorer').click();
    await page.getByLabel('Station origin').fill('https://private.test');
    assert.deepEqual(external,[]);
    await Promise.all([context.waitForEvent('page'),page.getByText('Continue to Explorer').click()]);
    assert.deepEqual(external,[['https://private.test/admin/developer/api-explorer?operation=nfc.household~'+operation,'GET',undefined]]);
    assert.deepEqual(leaks,[]);
    await context.close();
  }
});

test('documentation-only correction requires a tagged release and an exact independent revision pin', async t => {
  const {send} = destination(t);
  for (const tag of [null,'v2.0.0']) {
    const changed = revision({softwareTag:tag,docsSha:'f'.repeat(40)});
    for (const docsSha of [undefined,'e'.repeat(40),...tag ? [] : ['f'.repeat(40)]]) {
      await assert.rejects(send({...older,digest:changed.trust.digest,channel:tag?'latest':''},
        {...changed,trust:{...changed.trust,docsSha}}),/stamp/);
    }
  }
});

test('damaged historical download cannot be restored on rollback', async t => {
  const {root,send,read} = destination(t);
  await send(older);
  await send(current);
  fs.writeFileSync(join(root,'objects',older.digest,older.siteSha,'downloads/openapi.json'),'corrupted');
  await assert.rejects(send({...older,sequence:3},{mode:'rollback',authorized:true}),/corrupt/);
  assert.equal(read('downloads/openapi.json'),bundle.files['openapi.json'].toString());
  assert.equal(JSON.parse(fs.readFileSync(join(root,'current/state.json'))).siteSha,current.siteSha);
});

test('a request example cannot cover another required guide step', async t => {
  const {send} = destination(t);
  const examples = JSON.parse(bundle.files['examples.json']).filter(e=>e.name!=='detail');
  const input = revision({},{...bundle.files,'examples.json':Buffer.from(JSON.stringify(examples))});
  await assert.rejects(send({...older,digest:input.trust.digest},input),/example/);
});

test('a separately pinned correction updates latest only when it followed the same release', async t => {
  const {send,read} = destination(t);
  const first = revision({softwareTag:'v2.0.0'});
  const corrected = revision({softwareTag:'v2.0.0',docsSha:'f'.repeat(40)});
  await send({...older,digest:first.trust.digest,channel:'latest'},first);
  await send({...current,digest:corrected.trust.digest,channel:'v2.0.0'},corrected);
  assert.equal(read('latest/downloads/changes.json'),read('v2.0.0/downloads/changes.json'));
  assert.ok(read('latest/index.html').includes('f'.repeat(40)));
});
