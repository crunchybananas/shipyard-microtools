#!/usr/bin/env node
// Plays Kraken Attack, Ship Wreckers, Harbor Master and Beacon in a real browser:
// controls, scoring, pause, losing, starting again, phone layout and network silence.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const docs = fileURLToPath(new URL('../docs', import.meta.url));
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml' };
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
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

const browser = await chromium.launch();
/** Open a game, run `play(page)`, and fail on any page error or outside request. */
async function visit(name, slug, options, play) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options });
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', error => problems.push(error.message));
  page.on('console', message => { if (message.text().startsWith('Drawing a plain sea')) problems.push(message.text()); });
  page.on('request', request => { if (!/^(data|blob):/.test(request.url()) && !request.url().startsWith(origin)) problems.push(`outside request ${request.url()}`); });
  await page.goto(`${origin}/${slug}/?debug`);
  try {
    await play(page);
    assert.deepEqual(problems, []);
    console.log(`PASS ${name}`);
  } catch (error) {
    process.exitCode = 1;
    console.error(`FAIL ${name}: ${error.message}`);
  }
  await context.close();
}
const until = (page, test, arg) => page.waitForFunction(test, arg, { timeout: 15000 });
const state = page => page.evaluate(() => ARCADE.state);

/** What every arcade game shares: start, pause, resume and mute. */
async function shell(page) {
  assert.equal(await state(page), 'menu');
  await page.click('#menu [data-start]');
  assert.equal(await state(page), 'playing');
  await page.keyboard.press('KeyP');
  const time = await page.evaluate(() => ARCADE.time);
  await page.waitForTimeout(250);
  assert.equal(await page.evaluate(() => ARCADE.time), time, 'pause stops the clock');
  await page.click('#resume');
  await until(page, t => ARCADE.time > t, time);
}
async function phone(page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
  await page.tap('#menu [data-start]');
  assert.equal(await state(page), 'playing');
  const box = await page.locator('#stage').boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 391 && box.width > 300, 'the stage fits the screen');
}
async function restart(page) {
  await until(page, () => ARCADE.state === 'over');
  await page.click('#over [data-start]');
  assert.equal(await state(page), 'playing');
}

const checks = [
  visit('Kraken Attack', 'kraken-attack', {}, async page => {
    await shell(page);
    const from = await page.evaluate(() => ARCADE.world().ship.angle);
    await page.keyboard.down('ArrowRight');
    await until(page, angle => Math.abs(ARCADE.world().ship.angle - angle) > 0.4, from);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.down('Space');
    await until(page, () => ARCADE.world().shots.length > 1);
    await page.keyboard.up('Space');
    // A keg set off beside an arm hurts that arm and leaves the far side alone.
    const [close, far] = await page.evaluate(() => {
      const { beast, kegs, shots } = ARCADE.world(), arm = beast.arms.find(a => a.alive && a.mode === 'idle');
      const other = beast.arms[(beast.arms.indexOf(arm) + 4) % 8], armor = [arm.hp, other.hp];
      const x = ARCADE.width / 2 + Math.cos(arm.angle) * 130, y = ARCADE.height / 2 + Math.sin(arm.angle) * 130;
      kegs.push({ angle: arm.angle, radius: 130, turn: 0, x, y });
      shots.push({ angle: arm.angle, radius: 150, x, y });
      return new Promise(done => setTimeout(() => done([armor[0] - arm.hp, armor[1] - other.hp]), 400));
    });
    assert.ok(close >= 8 && far < 8, `the blast is local (${close} near, ${far} far)`);
    await page.evaluate(() => { ARCADE.world().ship.hull = 1; ARCADE.world().command('wind', 6); });
    await page.evaluate(() => { ARCADE.pester = setInterval(() => ARCADE.world().spitInk(12), 300); });
    await restart(page);
  }),
  visit('Ship Wreckers', 'ship-wreckers', {}, async page => {
    await shell(page);
    const from = await page.evaluate(() => ARCADE.world().ship.x);
    await page.keyboard.down('ArrowLeft');
    await until(page, x => ARCADE.world().ship.x < x - 60, from);
    await page.keyboard.up('ArrowLeft');
    // Holding into the cliffs costs hull but never leaves the water.
    await page.evaluate(() => { ARCADE.keys.ArrowLeft = true; ARCADE.world().ship.safe = 0; });
    await until(page, () => ARCADE.world().ship.hull < 100);
    assert.ok(await page.evaluate(() => { const { ship, west } = ARCADE.world(); return ship.x >= west(ship.y); }), 'the ship stays off the land');
    await page.evaluate(() => { ARCADE.keys.ArrowLeft = false; Object.assign(ARCADE.world().ship, { x: ARCADE.width / 2, vx: 0 }); });
    await page.evaluate(() => { ARCADE.world().spawn('battery', 60, 120).reload = 0; });
    await until(page, () => ARCADE.world().shells.length > 0);
    await page.evaluate(() => { ARCADE.world().ship.hold = 4; ARCADE.world().skip(); });
    await until(page, () => ARCADE.world().port);
    await until(page, () => ARCADE.world().leg === 2);
    assert.ok(Number(await page.evaluate(() => document.querySelector('[data-hud=score]').textContent.replace(/\D/g, ''))) > 0, 'a harbor pays');
  }),
  visit('Harbor Master', 'harbor-master', {}, async page => {
    await shell(page);
    await until(page, () => ARCADE.world().ships.some(ship => ship.y > 20 && ship.y < ARCADE.height - 20));
    const box = await page.locator('#stage').boundingBox();
    const [ship, dock, width] = await page.evaluate(() => {
      const { x, y, dock } = ARCADE.world().ships.find(s => s.y > 20 && s.y < ARCADE.height - 20);
      return [{ x, y }, { x: dock.x, y: dock.y }, ARCADE.width];
    });
    const k = box.width / width;
    await page.mouse.move(box.x + ship.x * k, box.y + ship.y * k);
    await page.mouse.down();
    await page.mouse.move(box.x + dock.x * k, box.y + dock.y * k, { steps: 20 });
    await page.mouse.up();
    assert.ok(await page.evaluate(() => ARCADE.world().ships.some(s => s.path.length > 3)), 'dragging draws a course');
    await page.evaluate(() => { ARCADE.crew = setInterval(() => { for (const s of ARCADE.world().ships) if (!s.path.length && !s.berthed) ARCADE.world().pilot(s); }, 100); });
    await page.waitForFunction(() => ARCADE.world().score > 0, null, { timeout: 45000 });
    // Day two brings the ferry, which sinks whatever lies in her lane.
    await page.evaluate(() => {
      const { openDay, ships } = ARCADE.world();
      clearInterval(ARCADE.crew);
      ships.length = 0;
      openDay();
      ARCADE.world().ferry.wait = 0;
      ARCADE.lane = setInterval(() => { const [ship] = ARCADE.world().ships; if (ship) Object.assign(ship, { x: ARCADE.width / 2, y: ARCADE.world().ferry.y, anchored: true }); }, 50);
    });
    await until(page, () => ARCADE.world().strikes > 0);
  }),
  visit('Beacon', 'beacon', {}, async page => {
    await page.click('#begin');
    await until(page, () => BEACON.state.mode === 'watch');
    // Answer a ship's own lamp signal by eye, then let one through and lose it.
    const saved = await page.evaluate(() => {
      const ship = BEACON.spawn('fishing', 0);
      Object.assign(ship, { distance: 200, born: -9 });
      BEACON.aim(0);
      BEACON.signal('white');
      return ship.state;
    });
    assert.notEqual(saved, 'inbound', 'the right signal turns a ship');
    // A lost ship leaves a lifeboat, and the lamp brings her crew home.
    const crew = await page.evaluate(() => {
      const ship = BEACON.spawn('fishing', 2), { home } = BEACON.state;
      Object.assign(ship, { distance: 54, lean: 0 });
      for (let i = 0; i < 60 && !BEACON.boats.length; i++) BEACON.update(1 / 60);
      const launched = BEACON.boats.length;
      for (let i = 0; i < 60 * 12 && BEACON.boats.length; i++) { BEACON.aim(BEACON.boats[0].bearing); BEACON.update(1 / 60); }
      return { launched, left: BEACON.boats.length, landed: BEACON.state.home - home };
    });
    assert.deepEqual(crew, { launched: 1, left: 0, landed: 1 }, 'the light brings a lifeboat home');
    // Answer everything until dawn, then fit one of the two improvements.
    await page.evaluate(() => {
      for (let i = 0; i < 60 * 400 && BEACON.state.mode === 'watch'; i++) {
        for (const ship of BEACON.ships) if (ship.state === 'inbound' && ship.distance < 300) { BEACON.aim(ship.bearing); ship.spec.code.forEach(lamp => BEACON.signal(lamp)); }
        BEACON.update(1 / 60);
      }
    });
    assert.equal(await page.locator('#dawn button').count(), 2, 'dawn offers two improvements');
    const plain = await page.evaluate(() => JSON.stringify(BEACON.light));
    await page.keyboard.press('Digit1');
    assert.equal(await page.evaluate(() => BEACON.state.night), 2, 'choosing starts the next night');
    assert.notEqual(await page.evaluate(() => JSON.stringify(BEACON.light)), plain, 'the improvement is fitted');
    await page.evaluate(() => {
      for (let i = 0; i < 60 * 900 && BEACON.state.mode !== 'over'; i++) BEACON.update(1 / 60);
    });
    assert.equal(await page.evaluate(() => BEACON.state.mode), 'over', 'an empty lamp room loses ships');
    await page.click('#again');
    await until(page, () => BEACON.state.mode !== 'over');
  }),
  ...['kraken-attack', 'ship-wreckers', 'harbor-master'].map(slug => visit(`${slug} on a phone`, slug, PHONE, phone)),
  visit('beacon on a phone', 'beacon', PHONE, async page => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
    await page.tap('#begin');
    await until(page, () => BEACON.state.mode === 'watch');
  }),
];
await Promise.all(checks);
await browser.close();
server.close();
