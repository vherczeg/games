import assert from 'node:assert/strict';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, resolve, sep } from 'node:path';

const source = resolve(process.argv[2] ?? '.game-source');
const require = createRequire(resolve(source, 'package.json'));
const { chromium, devices, expect } = require('@playwright/test');
const root = resolve('_site');
const gamePath = '/brainrot-defense/';
const calcPath = '/bignumcalc/';
const ferryPath = '/lastferry/';
const types = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.wav': 'audio/wav',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

async function serve(request, response) {
  const path = new URL(request.url, 'http://localhost').pathname;
  const file = resolve(root, '.' + path + (path.endsWith('/') ? 'index.html' : ''));
  if (!file.startsWith(root + sep)) {
    response.writeHead(404).end();
    return;
  }
  try {
    if (!(await stat(file)).isFile()) {
      response.writeHead(404).end();
      return;
    }
  } catch (error) {
    response.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
    return;
  }
  response.setHeader('content-type', types[extname(file)] ?? 'application/octet-stream');
  createReadStream(file).pipe(response);
}

async function startPlaying(page) {
  await page.getByTestId('menu-continue').click();
  const tutorial = page.getByTestId('tutorial-dismiss');
  if (await tutorial.isVisible()) await tutorial.click();
  await expect(page.getByTestId('battlefield')).toBeVisible();
}

async function checkSite(browser, origin, device) {
  const context = await browser.newContext(devices[device]);
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
      if (message.text().includes('Service worker registration failed')) errors.push(message.text());
    });
    page.on('response', (response) => {
      if (response.status() >= 400 && new URL(response.url()).origin === origin) {
        errors.push(`${response.status()} ${response.url()}`);
      }
    });

    assert.equal((await page.goto(origin)).status(), 200);
    await expect(page.getByRole('heading', { name: 'Családi játékok.' })).toBeVisible();
    await expect(page.locator('.games-grid .game h2')).toHaveText([
      'BigNumCalc', 'Brainrot Defense', 'Az utolsó komp',
    ]);
    await page.locator('.cover img').evaluateAll((images) => Promise.all(images.map((image) => image.decode())));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    if (process.env.GAMES_SCREENSHOT_DIR) {
      const screenshot = device === 'Pixel 7' ? 'games-mobile.png' : 'games-desktop.png';
      await page.screenshot({ path: resolve(process.env.GAMES_SCREENSHOT_DIR, screenshot), fullPage: true });
    }

    await page.getByRole('link', { name: 'Játék indítása' }).click();
    await expect(page).toHaveURL(origin + gamePath);
    await expect(page.getByTestId('menu-continue')).toBeVisible();
    const manifestUrl = await page.locator('link[rel="manifest"]').evaluate((link) => link.href);
    const manifestResponse = await context.request.get(manifestUrl);
    assert.ok(manifestResponse.ok());
    const manifest = await manifestResponse.json();
    assert.equal(new URL(manifest.scope, manifestUrl).href, origin + gamePath);
    assert.equal(new URL(manifest.start_url, manifestUrl).href, origin + gamePath);
    for (const icon of manifest.icons) {
      const response = await context.request.get(new URL(icon.src, manifestUrl).href);
      assert.ok(response.ok() && response.headers()['content-type'].startsWith('image/'));
    }

    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 45_000 });
    const registration = await page.evaluate(async (siblingPath) => {
      const ready = await navigator.serviceWorker.ready;
      return {
        scope: ready.scope,
        script: ready.active?.scriptURL,
        root: Boolean(await navigator.serviceWorker.getRegistration('/')),
        sibling: Boolean(await navigator.serviceWorker.getRegistration(siblingPath)),
      };
    }, calcPath);
    assert.deepEqual(registration, {
      scope: origin + gamePath,
      script: origin + gamePath + 'sw.js',
      root: false,
      sibling: false,
    });

    await page.getByTestId('menu-profiles').click();
    await page.getByTestId('new-profile-name').fill('Tesztjátékos');
    await page.getByTestId('create-profile').click();
    await page.getByTestId('tutorial-dismiss').click();
    await expect(page.locator('.game-topbar .eyebrow')).toHaveText('Tesztjátékos');

    await page.getByTestId('shop-buy-laser-crocodile').click();
    await expect(page.getByTestId('coins-value')).toHaveAttribute('data-coins', '250');
    await expect(page.getByTestId('unit-count')).toHaveAttribute('data-count', '4');
    await page.getByTestId('accessible-panel').locator('summary').click();
    await page.getByTestId('accessible-unit-unit-2').click();
    await page.getByTestId('accessible-cell-2-4').click();
    await expect(page.getByTestId('unit-inspector')).toContainText('2. rang');
    await expect(page.getByTestId('unit-count')).toHaveAttribute('data-count', '3');

    await page.getByTestId('battle-button').click();
    await expect(page.getByTestId('result-title')).toContainText('teljesítve', { timeout: 60_000 });
    await expect(page.getByTestId('result-xp-reward')).toBeVisible();
    await page.getByTestId('result-next').click();
    await expect(page.locator('.game-topbar__title h1')).toContainText('2. hullám');
    await expect(page.getByTestId('save-status')).toContainText('Elmentve');

    await page.getByTestId('game-menu').click();
    await page.getByTestId('menu-save').click();
    const download = page.waitForEvent('download');
    await page.getByTestId('export-save').click();
    const envelope = JSON.parse(await readFile(await (await download).path(), 'utf8'));
    assert.equal(envelope.profile.name, 'Tesztjátékos');
    envelope.profile.coins = 4321;
    await page.getByTestId('import-save-input').setInputFiles({
      name: 'tesztmentes.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(envelope)),
    });
    await page.getByTestId('import-confirm').click();
    await expect(page.getByTestId('coins-value')).toHaveAttribute('data-coins', '4321');
    await expect(page.getByTestId('save-status')).toContainText('Elmentve');

    // Real sibling route, in the same disposable browser context as the test save.
    const brainrotCaches = await page.evaluate(() => caches.keys());
    assert.ok(brainrotCaches.length > 0);
    await page.goto(origin);
    assert.equal(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)), false);
    await page.getByRole('link', {name:'Óriásszámok kipróbálása',exact:true}).click();
    await expect(page).toHaveURL(origin + calcPath);
    await expect(page.locator('.brand')).toContainText('BigNumCalc');
    await expect(page.locator('.atlas-row')).toHaveCount(52);
    await expect(page.locator('#formula')).toHaveValue('');
    assert.equal(await page.locator('#formula').getAttribute('placeholder'), null);
    await expect(page.getByRole('button',{name:'Számítás',exact:true})).toHaveText('=');
    await expect(page.locator('.exact')).toHaveCount(0);
    await page.locator('.presets button[title="9^99"]').click();
    await expect(page.locator('#formula')).toHaveValue('9^99');
    await expect(page.locator('.metric strong')).toHaveText('95');
    await page.getByRole('button',{name:'Törlés',exact:true}).click();
    await expect(page.locator('#formula')).toHaveValue('');
    await expect(page.locator('.exact')).toHaveCount(0);
    await page.locator('#formula').fill('55555544444');
    await page.getByRole('button',{name:'Számítás',exact:true}).click();
    await expect(page.locator('.exact')).toHaveText('55 555 544 444');
    await expect(page.locator('.readout-text')).toHaveText('55 milliárd 555 millió 544 ezer 444');
    await page.getByText('EN',{exact:true}).click();
    await expect(page.locator('.readout-text')).toHaveText('55 billion 555 million 544 thousand 444');
    await page.getByText('HU',{exact:true}).click();
    await page.locator('#formula').fill('9^999');
    await page.getByRole('button',{name:'Számítás',exact:true}).click();
    await expect(page.locator('.metric strong')).toHaveText('954');
    await expect(page.locator('.readout-text')).toContainText('194 szorozva a tíz 951. hatványával');
    await expect(page.locator('.readout-text')).toContainText('48 ezer plusz 889');
    await expect(page.locator('.readout-text .readout-part')).toHaveCount(6);
    await page.getByRole('button',{name:'Teljes kiolvasás megjelenítése',exact:true}).click();
    await expect(page.locator('.readout-text .readout-part')).toHaveCount(318);
    await expect(page.locator('.readout-text .readout-part').last()).toHaveText('889');
    await page.getByRole('button',{name:'Rövidebb nézet',exact:true}).click();
    await page.getByText('EN',{exact:true}).click();
    await expect(page.locator('.readout-text')).toContainText('194 times ten to the power of 951');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

    // Five missions per round, no repeated questions in consecutive rounds.
    await page.getByText('HU',{exact:true}).click();
    await page.getByRole('button',{name:/Küldetések/}).click();
    await expect(page.locator('.quiz-meta')).toContainText('200 kérdés');
    const seenQuestions = new Set();
    for(let round=0; round<2; round++){
      for(let question=0; question<5; question++){
        const id=await page.locator('.missionquestion').getAttribute('data-question-id');
        assert.ok(id && !seenQuestions.has(id),'New question each round: '+id);
        seenQuestions.add(id);
        await expect(page.locator('.steps button')).toHaveCount(5);
        await expect(page.locator('.counter')).toContainText(String(question)+'/5');
        await expect(page.locator('.answergrid button')).toHaveCount(3);
        if(question===0 && round===0){
          await page.getByRole('button',{name:/Kérek egy tippet/}).click();
          await expect(page.locator('.hint')).toBeVisible();
          await page.getByText('EN',{exact:true}).click();
          await expect(page.locator('.quiz-meta')).toContainText('200 questions');
          await expect(page.locator('.missionquestion')).toHaveAttribute('data-question-id',id);
          await page.getByText('HU',{exact:true}).click();
        }
        // Click answers until we find the single correct one; the UI permits retries.
        for(let option=0; option<3; option++){
          await page.locator('.answergrid button').nth(option).click();
          if(await page.locator('.feedback.success').isVisible())break;
          await expect(page.locator('.feedback.tryagain')).toBeVisible();
        }
        await expect(page.locator('.feedback.success')).toBeVisible();
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1));
        if(question===0&&round===0){
          await page.getByRole('button',{name:'Megnézem a kalkulátorban',exact:true}).click();
          await expect(page.locator('.exact')).toBeVisible();
          await page.getByRole('button',{name:/Küldetések/}).click();
          await expect(page.locator('.missionquestion')).toHaveAttribute('data-question-id',id);
          await expect(page.locator('.feedback.success')).toBeVisible();
        }
        await page.locator('.missionactions .primary').click();
      }
      await expect(page.locator('.victory')).toBeVisible();
      await expect(page.locator('.counter')).toContainText('5/5');
      await page.getByRole('button',{name:'Újabb 5 kérdés',exact:true}).click();
      await expect(page.locator('.counter')).toContainText('0/5');
    }
    const thirdId=await page.locator('.missionquestion').getAttribute('data-question-id');
    assert.ok(!seenQuestions.has(thirdId));
    await page.reload();
    await page.getByRole('button',{name:/Küldetések/}).click();
    const afterReloadId=await page.locator('.missionquestion').getAttribute('data-question-id');
    assert.ok(afterReloadId && afterReloadId!==thirdId && !seenQuestions.has(afterReloadId));
    await page.getByRole('button',{name:'Kalkulátor',exact:false}).click();
    const calcManifestUrl = await page.locator('link[rel="manifest"]').evaluate(link => link.href);
    const calcManifestResponse = await context.request.get(calcManifestUrl);
    assert.ok(calcManifestResponse.ok());
    const calcManifest = await calcManifestResponse.json();
    for (const key of ['scope','start_url','id']) assert.equal(new URL(calcManifest[key],calcManifestUrl).href,origin+calcPath);
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller),null,{timeout:45000});
    const calcIsolation = await page.evaluate(async () => ({
      scopes: (await navigator.serviceWorker.getRegistrations()).map(r=>new URL(r.scope).pathname).sort(),
      root: Boolean(await navigator.serviceWorker.getRegistration('/')),
      controller: navigator.serviceWorker.controller?.scriptURL,
      caches: await caches.keys(),
    }));
    assert.deepEqual(calcIsolation.scopes, [calcPath,gamePath].sort());
    assert.equal(calcIsolation.root,false);
    assert.equal(calcIsolation.controller,origin + calcPath + 'sw.js');
    assert.ok(calcIsolation.caches.some(k=>k.startsWith('bignumcalc-%2Fbignumcalc%2F-')));
    for (const name of brainrotCaches) assert.ok(calcIsolation.caches.includes(name),'Brainrot cache preserved');
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('.brand')).toContainText('BigNumCalc');
    await expect(page.locator('.atlas-row')).toHaveCount(52);
    await context.setOffline(false);
    await page.goto(origin+gamePath);
    await startPlaying(page);
    await expect(page.locator('.game-topbar .eyebrow')).toHaveText('Tesztjátékos');
    await expect(page.getByTestId('coins-value')).toHaveAttribute('data-coins', '4321');
    await expect(page.locator('.game-topbar__title h1')).toContainText('2. hullám');
    await context.setOffline(true);
    await page.reload();
    await startPlaying(page);
    await expect(page.locator('.game-topbar .eyebrow')).toHaveText('Tesztjátékos');
    await expect(page.getByTestId('coins-value')).toHaveAttribute('data-coins', '4321');
    await expect(page.locator('.game-topbar__title h1')).toContainText('2. hullám');
    await context.setOffline(false);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(origin);
    await page.getByRole('link', { name: 'Az utolsó komp indítása' }).click();
    await expect(page).toHaveURL(origin + ferryPath + '?lang=hu');
    await expect(page).toHaveTitle(/^Az utolsó komp/);
    const firstTrip = page.getByRole('button', { name: /^Első fuvar/ });
    await expect(firstTrip).toBeVisible({ timeout: 30000 });
    assert.equal(await page.locator('html').getAttribute('lang'), 'hu');
    await page.waitForFunction(
      path => navigator.serviceWorker.controller?.scriptURL === new URL(path + 'offline.js', location.origin).href,
      ferryPath,
      { timeout: 45000 },
    );
    const ferryScopes = await page.evaluate(async () =>
      (await navigator.serviceWorker.getRegistrations()).map(registration => new URL(registration.scope).pathname).sort(),
    );
    assert.deepEqual(ferryScopes, [calcPath, gamePath, ferryPath].sort());
    await context.setOffline(true);
    await page.reload();
    await expect(firstTrip).toBeVisible({ timeout: 30000 });
    await context.setOffline(false);
    await page.goto(origin);
    await page.getByRole('link', { name: 'Play in English' }).click();
    await expect(page).toHaveURL(origin + ferryPath + '?lang=en');
    await expect(page).toHaveTitle('The Last Ferry');
    await expect(page.getByRole('button', { name: /^First Delivery/ })).toBeVisible({ timeout: 30000 });
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    assert.deepEqual(errors, [], device + ' browser errors');
    console.log(`${device}: portal, assets, profiles, merge, battle, save, offline and isolation passed.`);
  } finally {
    await context.close();
  }
}

const server = process.env.SMOKE_URL ? null : createServer(serve);
if (server) {
  await new Promise((done, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', done);
  });
}
const origin = process.env.SMOKE_URL
  ? new URL(process.env.SMOKE_URL).origin
  : `http://127.0.0.1:${server.address().port}`;

let browser;
try {
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHROME === '1' ? 'chrome' : undefined });
  for (const device of ['Desktop Chrome', 'Pixel 7']) {
    await checkSite(browser, origin, device);
  }
} finally {
  await browser?.close();
  server?.close();
}

