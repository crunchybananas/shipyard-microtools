// Cosmos promises one thing above all: zoom in anywhere and you arrive somewhere.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { find, galaxiesIn, galaxyAt, heart, place, planetsOf, starsIn } from '../docs/cosmos/universe.mjs';

const docs = fileURLToPath(new URL('../docs', import.meta.url));
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript' };
const server = createServer(async (request, response) => {
  const path = resolve(docs, `.${new URL(request.url, 'http://x').pathname.replace(/\/$/, '/index.html')}`);
  try {
    if (!path.startsWith(docs + sep)) throw new Error('outside docs');
    const body = await readFile(path);
    response.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }).end(body);
  } catch { response.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;

const home = galaxyAt(0, 0), worlds = [], systems = [];
starsIn(home, 3, 0.29, 0.09, 0.33, 0.13, star => { systems.push(star); worlds.push(...planetsOf(star)); });
const ringed = worlds.find(world => world.ringed);

/** Opens Cosmos, runs a check, and fails on any page error or outside request. */
async function visit({ hash = '', arrive = true, ...options }, check) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options }), page = await context.newPage(), problems = [];
  page.on('pageerror', error => problems.push(error.message));
  page.on('request', request => { if (!request.url().startsWith(origin)) problems.push(`outside request ${request.url()}`); });
  await page.goto(`${origin}/cosmos/${hash}`);
  const landed = () => page.waitForFunction(() => !COSMOS.flying && COSMOS.shown.length > 0, null, { timeout: 40000 });
  if (arrive) await landed();
  await check(page, landed);
  assert.deepEqual(problems, []);
  await context.close();
}
const here = (page, wanted) => page.waitForFunction(address => COSMOS.here === address, wanted, { timeout: 20000 });

const CHECKS = {
  'the same address always holds the same place, and no two systems overlap'() {
    assert.ok(systems.length > 200 && worlds.length > 1000);
    for (const body of [home, heart(home), ...systems, ...worlds]) assert.equal(find(body.address), body);
    for (const wrong of ['', 'x', '0.0/9.1.1', '0.0/-1.4.4', '0.0/3.1', `${systems[0].address}/99`, undefined]) assert.equal(find(wrong), null, `${wrong} is nowhere`);
    for (const [i, a] of systems.entries()) for (const b of systems.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.reach * 1.5, `${a.name} and ${b.name} keep apart`);
    let galaxies = 0;
    galaxiesIn(-13, -8, 10, 5, () => galaxies++);
    assert.ok(galaxies > 20, 'the opening view has galaxies in it');
    assert.notDeepEqual(place(ringed, 0), place(ringed, 10), 'planets move');
  },
  ...Object.fromEntries([[300, 200], [980, 250], [640, 400], [1000, 640], [420, 640], [90, 330]].map(([x, y]) => [`zooming in at ${x}, ${y} arrives at a world`, () => visit({}, async page => {
    await page.mouse.move(x, y);
    let stops = new Set();
    for (let turn = 0; turn < 220; turn++) {
      await page.mouse.wheel(0, -240);
      await page.waitForTimeout(50);
      const { address, visible } = await page.evaluate(() => ({ address: COSMOS.here, visible: COSMOS.shown.some(s => s.shine > 0.3 && s.x > -s.size && s.x < innerWidth + s.size && s.y > -s.size && s.y < innerHeight + s.size) }));
      assert.ok(visible, `something is in view at step ${turn}`);
      stops.add(address ? address.split('/').length : 0);
      if (stops.has(3) || address?.endsWith('/-1.0.0')) break;
    }
    assert.ok(stops.has(1) && (stops.has(3) || await page.evaluate(() => COSMOS.here.endsWith('/-1.0.0'))), `went through ${[...stops]}`);
  })])),
  'links, saved places and the logbook lead back'() {
    return visit({ hash: `#${ringed.address}` }, async (page, landed) => {
      await here(page, ringed.address);
      await page.locator('#name', { hasText: ringed.name }).waitFor();
      await page.click('#save');
      await page.locator('#trail button').first().click();
      await landed();
      await here(page, null);
      await page.reload();
      await landed();
      await page.click('#open-log');
      assert.equal(await page.locator('#finds .found').count(), 1, 'only places you stopped at are logged');
      await page.locator('#saved button').first().click();
      await landed();
      await here(page, ringed.address);
      const { x, y } = await page.evaluate(address => COSMOS.shown.find(s => s.address === address), ringed.address);
      assert.ok(Math.hypot(x - 640, y - 400) < 3, 'the world is in the middle, and stays there as it moves');
    });
  },
  'a click enters a galaxy, and Escape steps back out'() {
    return visit({}, async (page, landed) => {
      const { address, x, y } = await page.evaluate(() => COSMOS.shown.filter(s => s.type === 'galaxy' && s.y > 120 && s.y < 440 && s.x > 420 && s.x < 1200).sort((a, b) => b.size - a.size)[0]);
      await page.mouse.click(x, y);
      await landed();
      await here(page, address);
      await page.locator('#cosmos').focus();
      await page.keyboard.press('Escape');
      await landed();
      await here(page, null);
      assert.ok(Number.isFinite(await page.evaluate(() => COSMOS.scale)));
    });
  },
  'every scale paints a picture'() {
    return visit({ hash: '#0.0' }, async (page, landed) => {
      for (const address of ['0.0', '0.0/-1.0.0', systems[0].address, ringed.address]) {
        await page.evaluate(target => COSMOS.flyTo(target), address);
        await landed();
        const image = (await page.screenshot({ clip: { x: 440, y: 200, width: 400, height: 400 } })).toString('base64');
        const lit = await page.evaluate(async data => {
          const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()), context = new OffscreenCanvas(400, 400).getContext('2d');
          context.drawImage(picture, 0, 0);
          return context.getImageData(0, 0, 400, 400).data.reduce((sum, value, i) => sum + (i % 4 === 0 && value > 90), 0);
        }, image);
        assert.ok(lit > 40, `${address} shows ${lit} bright pixels`);
      }
    });
  },
  'a phone fits, and one tap reaches a world'() {
    return visit({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }, async page => {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
      await page.locator('#surprise').tap();
      await page.waitForFunction(() => COSMOS.here?.split('/').length === 3, null, { timeout: 10000 });
      const [home, card] = await Promise.all(['.suite-home', '#card'].map(s => page.locator(s).boundingBox()));
      assert.ok(card.y + card.height <= home.y, 'the card is clear of the home button');
    });
  },
};

try {
  browser = await chromium.launch(process.env.GPU ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {});
  const queue = Object.entries(CHECKS);
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (queue.length) {
      const [name, check] = queue.shift();
      try { await check(); console.log(`PASS ${name}`); } catch (error) { process.exitCode = 1; console.error(`FAIL ${name}: ${error.message}`); }
    }
  }));
} finally { await browser?.close(); server.close(); }
