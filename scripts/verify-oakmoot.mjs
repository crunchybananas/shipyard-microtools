import assert from 'node:assert/strict';
import { PHONE, run } from './site.mjs';

const LANDSCAPE = { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true };
const ready = page => page.waitForSelector('#arrival', { state: 'detached' });
/** What stands or is being built, read from a real save. The mill and first cottage are left out. */
async function sites(page) {
  await page.click('#save');
  return page.evaluate(() => Object.values(localStorage).flatMap(value => { try { return JSON.parse(value).sites ?? []; } catch { return []; } }).filter(h => h.id > 2).map(({ kind, x, z, vertical }) => ({ kind, x, z, vertical })));
}
const steps = page => page.$$eval('#stepList li', all => all.map(li => [li.querySelector('b').textContent, li.className]));
const text = (page, id) => page.textContent(id);
const shows = (page, id, words) => page.waitForFunction(([id, words]) => document.querySelector(id).textContent.includes(words), [id, words]);
/** Waits until the camera has stopped, seen by the plan's label staying put. */
const settled = page => page.waitForFunction(() => {
  const now = document.querySelector('#plotTag').getAttribute('style');
  if (now !== window.tagAt) [window.tagAt, window.tagSince] = [now, performance.now()];
  return performance.now() - window.tagSince > 400;
});

await run('realm-rebuild', {
  'choose a cottage, click the meadow, and it is being built': visit => visit({}, async page => {
    await ready(page);
    await page.click('#home');
    await settled(page);
    await page.mouse.move(640, 480);
    await shows(page, '#plotTag', 'Click to build');
    const first = await page.getAttribute('#plotTag', 'style');
    await page.mouse.move(800, 480);
    await page.waitForFunction(style => document.querySelector('#plotTag').getAttribute('style') !== style, first);
    await page.mouse.click(800, 480);
    await page.waitForSelector('#home', { state: 'visible' });
    assert.deepEqual((await sites(page)).map(h => h.kind), ['home']);
    await shows(page, '#stepList', 'is fetching timber');
  }),
  'dragging moves the view, a bad spot says why, and right-click cancels': visit => visit({}, async page => {
    await ready(page);
    await page.click('#farm');
    await settled(page);
    await page.mouse.move(640, 450);
    await page.mouse.down();
    await page.mouse.move(700, 470, { steps: 4 });
    await page.mouse.up();
    await page.mouse.move(40, 500);
    await shows(page, '#plotTag', 'Too far out');
    await page.mouse.click(40, 500);
    const box = await page.locator('#plotTag').boundingBox();
    assert.ok(box.x >= 0, 'the warning runs off the screen');
    assert.ok(await page.isVisible('#place'), 'a bad spot ended placing');
    await page.mouse.click(640, 450, { button: 'right' });
    await page.waitForSelector('#home', { state: 'visible' });
    assert.deepEqual(await sites(page), []);
  }),
  'the keyboard can build, and Shift keeps building': visit => visit({}, async page => {
    await ready(page);
    await page.keyboard.press('1');
    await page.waitForSelector('#plotTag', { state: 'visible' });
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#home', { state: 'visible' });
    await page.keyboard.press('2');
    await settled(page);
    await page.mouse.move(560, 500);
    await page.keyboard.down('Shift');
    await page.mouse.click(560, 500);
    await shows(page, '#status', 'Started');
    await page.mouse.click(720, 520);
    await page.keyboard.up('Shift');
    await page.waitForTimeout(200);
    await page.keyboard.press('Escape');
    assert.deepEqual((await sites(page)).map(h => h.kind), ['home', 'farm', 'farm']);
  }),
  'no click is lost when buildings are placed quickly': visit => visit({}, async page => {
    await ready(page);
    await page.keyboard.press('2');
    await settled(page);
    await page.keyboard.down('Shift');
    for (const [x, y] of [[560, 500], [720, 520], [640, 600]]) await page.mouse.click(x, y);
    await page.keyboard.up('Shift');
    await page.waitForTimeout(400);
    await page.keyboard.press('Escape');
    assert.deepEqual((await sites(page)).map(h => h.kind), ['farm', 'farm', 'farm']);
  }),
  'the first steps lead to a working village': visit => visit({}, async page => {
    await ready(page);
    page.setDefaultTimeout(40000);
    for (const [title, x, y] of [['Build a cottage', 640, 470], ['Plant a croft', 480, 470], ['Build a market', 780, 500]]) {
      assert.ok((await steps(page)).some(([name, state]) => name === title && state === 'next'), `${title} is not next`);
      await page.click('#stepList .next button');
      await settled(page);
      await page.mouse.click(x, y);
      await page.waitForSelector('#home', { state: 'visible' });
      await page.waitForTimeout(200);
    }
    await page.click('#speed');
    await page.click('#speed');
    await page.waitForSelector('#firstSteps', { state: 'hidden' });
    assert.match(await text(page, '#stores'), /^4 workers/);
  }),
  'a raid waits for the player, and its steps can be done while paused': visit => visit({}, async page => {
    await ready(page);
    await page.click('#scenario');
    await page.click('#provisions');
    await shows(page, '#frontClock', '1:10');
    await page.waitForTimeout(1500);
    assert.match(await text(page, '#frontClock'), /1:10/);
    await page.click('#stepList .next button');
    await page.mouse.click(800, 500);
    await page.waitForSelector('#home', { state: 'visible' });
    await page.click('#stepList .next button');
    await page.click('#toggle');
    await page.waitForFunction(() => document.querySelector('#stepList .next b').textContent === 'Guard the mill');
    await page.click('#stepList .next button');
    await page.click('#station');
    await page.waitForFunction(() => document.querySelectorAll('#stepList .done').length === 2);
    await page.keyboard.press('Escape');
    await page.click('#holdTime');
    await page.waitForFunction(() => !document.querySelector('#frontClock').textContent.includes('1:10'));
  }),
  'help explains the controls and opens the finished town': visit => visit({}, async page => {
    await ready(page);
    await page.keyboard.press('?');
    assert.match(await text(page, '#help'), /pick a spot on the meadow/);
    await page.click('#visitTown');
    await shows(page, '#stores', '15 workers');
    assert.ok(!await page.isVisible('#help') && !await page.isVisible('#firstSteps'));
    await page.click('#map');
    await page.waitForSelector('#map[aria-pressed=true]');
    await page.click('#map');
    await page.waitForSelector('#map[aria-pressed=false]');
  }),
  'on a phone, tap to place and tap again to build': visit => visit(PHONE, async page => {
    await ready(page);
    await page.tap('#home');
    await page.touchscreen.tap(130, 560);
    await page.waitForTimeout(150);
    assert.ok(await page.isVisible('#place'), 'the first tap built at once');
    await page.touchscreen.tap(130, 560);
    await page.waitForSelector('#home', { state: 'visible' });
    await page.tap('#farm');
    await page.touchscreen.tap(250, 600);
    await page.tap('#place');
    await page.waitForSelector('#home', { state: 'visible' });
    assert.deepEqual((await sites(page)).map(h => h.kind), ['home', 'farm']);
  }),
  'nothing covers the first steps on small screens': async visit => {
    for (const size of [PHONE, LANDSCAPE, { ...PHONE, viewport: { width: 320, height: 568 } }, { ...PHONE, viewport: { width: 820, height: 1180 } }]) await visit(size, async page => {
      const clear = () => page.evaluate(() => { const r = document.querySelector('#firstSteps').getBoundingClientRect(); return ['header', 'nav', '#scenario', '#siegeBar', '#controls aside', 'footer'].filter(id => { const o = document.querySelector(id).getBoundingClientRect(); return o.width && o.left < r.right && o.right > r.left && o.top < r.bottom && o.bottom > r.top; }); });
      await ready(page);
      await page.waitForTimeout(150);
      assert.deepEqual(await clear(), []);
      await page.tap('#scenario');
      await page.tap('#provisions');
      await page.waitForTimeout(400);
      assert.deepEqual(await clear(), []);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page scrolls sideways');
    });
  },
});
