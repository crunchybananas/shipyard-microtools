import assert from 'node:assert/strict';
import { PHONE, run } from './site.mjs';

const dive = (page, metres) => page.evaluate(d => scrollTo(0, document.querySelector('#sky').offsetHeight + d * 2.2 - innerHeight / 2), metres);
const lampAt = page => page.evaluate(() => parseFloat(document.documentElement.style.getPropertyValue('--lx')));

await run('fathom', {
  'no stretch of the dive is empty for long': visit => visit({}, async page => {
    const depths = await page.$$eval('#ocean .at[style*="--d"]', all => all.map(at => +at.style.getPropertyValue('--d')).sort((a, b) => a - b));
    depths.push(10935);
    const gaps = depths.slice(1).map((d, i) => d - depths[i]);
    assert.ok(Math.max(...gaps) <= 560, `a gap of ${Math.max(...gaps)} m`);
  }),
  'every sight opens its own card, and the bottom counts them': visit => visit({ reducedMotion: 'reduce' }, async page => {
    const cards = await page.$$eval('.creature', all => all.map(sight => sight.querySelector('.body').getAttribute('popovertarget') === sight.querySelector('.fact').id));
    assert.ok(cards.length >= 24 && cards.every(Boolean), `${cards.length} sights`);
    await dive(page, 6800);
    await page.click('[popovertarget="pop-sammyb"]');
    await page.locator('#pop-sammyb').waitFor();
    await page.waitForFunction(n => document.querySelector('#dive-met').textContent.includes(`meet 1 of ${n} sights`), cards.length);
  }),
  'the lamp follows the pointer, and sweeps when left alone': visit => visit({}, async page => {
    await dive(page, 7000);
    await page.mouse.move(200, 300);
    await page.waitForFunction(() => parseFloat(document.documentElement.style.getPropertyValue('--lx')) < 20);
    await page.mouse.move(1100, 300);
    await page.waitForFunction(() => parseFloat(document.documentElement.style.getPropertyValue('--lx')) > 80);
    await page.waitForTimeout(4600);
    const at = await lampAt(page);
    await page.waitForTimeout(900);
    assert.notEqual(await lampAt(page), at);
  }),
  'trench walls close in below 6,000 m and nowhere above': visit => visit({ reducedMotion: 'reduce' }, async page => {
    const rock = async metres => { await dive(page, metres); await page.waitForTimeout(700); return page.evaluate(() => { const c = document.querySelector('#walls'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 0; return n / (d.length / 4); }); };
    assert.equal(await rock(3000), 0);
    const [shallow, deep] = [await rock(6600), await rock(10300)];
    assert.ok(shallow > .02 && deep > shallow && deep < .8, `${shallow} then ${deep}`);
    assert.equal(await rock(500), 0);
  }),
  'a phone reads every caption without scrolling sideways': visit => visit(PHONE, async page => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const small = await page.$$eval('.marker .note, .whisper, .zone-fact', all => all.filter(x => parseFloat(getComputedStyle(x).fontSize) < 14).length);
    assert.equal(small, 0);
  }),
});
