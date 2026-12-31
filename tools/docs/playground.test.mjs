import test from 'node:test';
import assert from 'node:assert/strict';
import {canRun, mountPlayground} from './playground.mjs';

test("keeps a mismatched worker offline", async () => {
  assert.equal(canRun('native','worker-1','worker-2'), false)
})

test('requires executable support and an exact, nonempty revision', () => {
  assert.equal(typeof mountPlayground,'function');
  for (const support of ['native','simulated','example-only','unavailable','other']) {
    for (const version of ['',null,undefined,'  ',123]) assert.equal(canRun(support,version,version),false);
    assert.equal(canRun(support,'v1','v1'),['native','simulated'].includes(support));
  }
});

import {chromium} from 'playwright';
import {existsSync} from 'node:fs';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {bundle,trust} from './fixture.mjs';
import {receive} from './receive.mjs';
import {renderDocs} from './render.mjs';

const revision = 'pd06-nfc-1';
const operations = ['nfc.household~read','nfc.household~map'];
const browserOptions = {skip:!existsSync(chromium.executablePath()) && !process.env.DOCS_BROWSER};
const directory = async t => {
  const path = await mkdtemp(join(tmpdir(),'playground-'));
  t.after(() => rm(path,{recursive:true,force:true}));
  return path;
};
function preview(support) {
  const payload = receive(bundle,trust);
  for (const row of payload.operations) row.sandbox = {support};
  return {...payload,manifest:{...bundle.manifest,workerVersion:revision}};
}

test('missing worker, wrong source or revision, altered bytes and static modes emit no loader controls', async t => {
  const dir = await directory(t);
  const files = {};
  for (const name of ['docs-port.mjs','docs-worker.mjs']) {
    await writeFile(join(dir,name),name);
    files[name] = createHash('sha256').update(name).digest('hex');
  }
  const pin = {sourceSha:trust.sourceSha,revision,files};
  for (const [support,descriptor,coverage=operations] of [
    ['native',null],['simulated',{...pin,revision:'older'}],['native',{...pin,sourceSha:'0'.repeat(40)}],
    ['native',{...pin,files:{...files,'docs-worker.mjs':'0'.repeat(64)}}],
    ['example-only',pin],['unavailable',pin],['native',pin,[...operations,'excluded']],
    ['native',pin,[]],['native',pin,operations.slice(0,1)]
  ]) {
    const out = await directory(t);
    await renderDocs(preview(support),out,{descriptor,directory:dir,operations:coverage});
    const html = await readFile(join(out,'docs/http/nfc.household~read/index.html'),'utf8');
    assert.doesNotMatch(html,/data-open|data-requests/);
    assert.match(html,/Execution is unavailable/);
    for (const name of Object.keys(files)) assert.equal(existsSync(join(out,'docs',name)),false);
  }
});

async function playbackDemo(t) {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.route('https://demo.invalid/**',route => {
    const path = new URL(route.request().url()).pathname;
    return path === '/' ? route.fulfill({contentType:'text/html',body:'<div></div>'})
      : route.fulfill({path:join('tools/docs',path)});
  });
  await page.goto('https://demo.invalid/');
  await page.evaluate(async () => {
    const {mountPlayground} = await import('/playground.mjs');
    const root = document.querySelector('div');
    const id = 'playback.example';
    const data = {id,title:'Playback',name:'Play',support:'native',value:{track:'sample'}};
    const listeners = new Set();
    window.stats = {close:0,calls:0};
    const port = {
      invoke() {
        stats.calls++;
        return new Promise((resolve,reject) => {
          window.timeout = () => { listeners.clear(); reject(Error('Worker timed out')); };
          window.complete = () => resolve({outcome:{status:200,body:'late'}});
        });
      },
      subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
      reset() { listeners.clear(); },
      close() { stats.close++; }
    };
    Object.assign(root.dataset,{requests:JSON.stringify([data]),workerVersion:'1',revision:'1',support:'native'});
    window.unmount = mountPlayground(root,port,id);
    window.count = () => listeners.size;
    window.emit = () => listeners.forEach(fn => fn({
      id,generation:2,requestId:2,decision:{effect:'allow',actions:['play'],reason:'granted',policy:'SECRET'},
      outcome:{status:200,body:'SECRET'},effects:[{type:'started',payload:'SECRET'}],input:'SECRET'
    }));
  });
  await page.context().setOffline(true);
  return page;
}

test('timeout blocks Run and Replay until keyboard Reset restores the inspector',browserOptions,async t => {
  const page = await playbackDemo(t);
  const run = page.locator('[data-run]'), replay = page.locator('[data-replay]');
  await run.press('Enter');
  await page.evaluate(() => window.timeout());
  assert.match(await page.getByRole('status').innerText(),/Reset/);
  await page.evaluate(() => {
    document.querySelector('[data-run]').click();
    document.querySelector('[data-replay]').click();
  });
  assert.equal(await page.evaluate(() => stats.calls),1);
  assert.ok(await run.isDisabled());
  assert.ok(await replay.isDisabled());
  assert.ok(await page.locator('[data-reset]:focus').count());
  await page.keyboard.press('Enter');
  assert.ok(await run.isEnabled());
  assert.ok(await replay.isDisabled());
  await run.press('Enter');
  await page.evaluate(() => { emit(); complete(); });
  assert.equal(await page.evaluate(() => stats.calls),2);
  assert.match(await page.locator('[data-inspector]').innerText(),/started/);
});

test('demo borrows a playback port, drops late results, filters traces and detaches without closing',browserOptions,async t => {
  const page = await playbackDemo(t);
  await page.getByText('Run',{exact:true}).press('Enter');
  await page.getByText('Reset',{exact:true}).press('Enter');
  await page.evaluate(() => { complete(); emit(); });
  assert.match(await page.locator('body').innerText(),/Session reset/);
  assert.match(await page.locator('body').innerText(),/started/);
  assert.doesNotMatch(await page.locator('body').textContent(),/SECRET|late/);
  assert.deepEqual(await page.evaluate(() => { unmount(); return [stats,count()]; }),[{close:0,calls:1},0]);
});

if (process.env.DOCS_TEST_WORKER) test('paired dedicated worker offline keyboard journey, identity and teardown',async t => {
  const dir = process.env.DOCS_TEST_WORKER;
  const descriptor = JSON.parse(await readFile(process.env.DOCS_TEST_DESCRIPTOR,'utf8'));
  const out = await directory(t);
  await renderDocs(preview('simulated'),out,{descriptor,directory:dir,operations});
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const traffic = [];
  for (const altered of ['docs-port.mjs','docs-worker.mjs',null]) {
    const context = await browser.newContext({viewport:{width:390,height:844}});
    const page = await context.newPage();
    page.setDefaultTimeout(4000);
    let offline = false;
    page.on('pageerror',e => traffic.push(e.message));
    page.on('websocket',s => traffic.push(s.url()));
    page.on('request',req => { if (offline) traffic.push(req.url()); });
    await context.route('**/*',route => {
      const url = new URL(route.request().url());
      if (offline || url.origin !== 'https://docs.invalid') {
        traffic.push(url.href);
        return route.abort();
      }
      const path = url.pathname;
      if (altered && path === '/docs/'+altered) return route.fulfill({body:'throw Error("tampered")'});
      return route.fulfill({path:join(path.startsWith('/docs/') ? out : '.',path,path.endsWith('/')?'index.html':'')});
    });
    await page.goto('https://docs.invalid/docs/http/nfc.household~read/');
    await page.evaluate(() => document.fonts.ready);
    assert.equal(page.workers().length,0);
    const panel = page.locator('[data-playground]');
    const press = name => panel.getByRole('button',{name,exact:true}).press('Enter');
    await press('Open playground');
    if (altered) {
      await panel.getByText(/unavailable · Retry/).waitFor();
      assert.equal(page.workers().length,0);
      await context.close();
      continue;
    }
    const picker = panel.locator('[data-sample]');
    await picker.waitFor();
    assert.equal(page.workers().length,1);
    offline = true;
    await context.setOffline(true);
    const status = panel.getByRole('status');
    const run = async (expected,button='Run') => {
      await press(button);
      await status.filter({hasText:String(expected)}).waitFor();
    };
    const result = panel.locator('pre');
    await panel.locator('textarea').fill('{"token":"SECRET"}');
    await run('valid JSON');
    assert.equal(await panel.locator('li').count(),0);
    await panel.locator('textarea').fill('{"op":"read","uid":"04cc"}');
    await run(200);
    assert.match(await result.innerText(),/unmapped/);
    await picker.press('a');
    await panel.locator('[data-role]').press('a');
    await run(200);
    assert.match(await panel.locator('ol').innerText(),/nfc\.tags.*tag\.mapped/);
    await picker.selectOption({index:1});
    await run(200);
    assert.match(await result.innerText(),/A sample song/);
    await picker.selectOption({index:0});
    await panel.locator('[data-role]').press('l');
    await run(403,'Replay');
    assert.match(await panel.locator('li').first().innerText(),/deny.*map-required.*No effects/);
    assert.doesNotMatch(await panel.locator('ol').innerText(),/SECRET|revision|plex:111/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),390);
    await press('Reset');
    assert.equal(await panel.locator('li').count(),0);
    await run(200);
    assert.match(await result.innerText(),/unmapped/);
    const closed = page.workers()[0].waitForEvent('close');
    await press('Close playground');
    await closed;
    await context.close();
  }
  assert.deepEqual(traffic,[]);
});
