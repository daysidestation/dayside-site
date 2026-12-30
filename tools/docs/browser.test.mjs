import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { bundle, trust } from './fixture.mjs';
import { receive } from './receive.mjs';
import { renderDocs } from './render.mjs';

for (const width of [1440,390]) test('keyboard, copy and local search at ' + width, {
  skip: !existsSync(chromium.executablePath()) && !process.env.DOCS_BROWSER && 'Install playwright chromium to exercise the UI'
}, async t => {
  const out = await mkdtemp(join(tmpdir(),'ui-'));
  t.after(() => rm(out,{recursive:true,force:true}));
  await renderDocs({...receive(bundle,trust),manifest:bundle.manifest},out);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width,height:width === 390 ? 844 : 1000},
    permissions:['clipboard-read','clipboard-write'], reducedMotion:'reduce'});
  page.setDefaultTimeout(3500);
  const unexpected = [];
  page.on('pageerror',e => unexpected.push(e.message));
  await page.route('**/*',route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'https://docs.test') {
      unexpected.push(url.href);
      return route.abort();
    }
    const path = url.pathname;
    return route.fulfill({path:join(path.startsWith('/docs/') ? out : '.',path,path.endsWith('/')?'index.html':'')});
  });
  await page.goto('https://docs.test/docs/http/nfc.household~read/');
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),width);
  if (process.env.DOCS_PREVIEW) await page.screenshot({path:join(process.env.DOCS_PREVIEW,width===390?'mobile.png':'desktop.png')});
  const key = value => page.keyboard.press(value);
  if (width === 390) {
    await page.getByRole('button',{name:'Menu'}).focus();
    await key('Enter');
    await page.getByRole('dialog').waitFor();
    await key('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.id),'menu');
  }
  await key('/');
  const search = page.getByRole('searchbox');
  for (const q of ['/api/v1/admin/household/nfc','Inspect NFC tags','nfc.household~read','nfc.household.read']) {
    await search.fill(q);
    await page.locator('#results a[href="/docs/http/nfc.household~read/"]').waitFor();
  }
  await page.getByLabel('Filter by type').selectOption('Guides');
  assert.equal(await page.locator('#results a[href*="/http/"]').count(),0);
  await key('Escape');
  await page.locator('#search:focus').waitFor();
  await page.getByRole('combobox',{name:'Language'}).selectOption('Python');
  await page.getByRole('button',{name:'Copy request'}).click();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()),/requests/);
  await page.getByRole('tab',{name:'401'}).focus();
  await key('ArrowRight');
  assert.match(await page.getByRole('tabpanel').innerText(),/Forbidden/);
  await page.getByText('Open local Explorer').click();
  await page.getByLabel('Station origin').fill('https://user:secret@local.test/?token=bad');
  assert.equal(await page.getByRole('link',{name:'Continue to Explorer'}).count(),0);
  await page.getByLabel('Station origin').fill('https://local.test');
  assert.equal(await page.getByRole('link',{name:'Continue to Explorer'}).getAttribute('href'),
    'https://local.test/admin/developer/api-explorer?operation=nfc.household~read');
  assert.deepEqual(unexpected,[]);
  assert.equal(page.workers().length,0);
});
