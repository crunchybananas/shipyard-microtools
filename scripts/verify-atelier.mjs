import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PHONE, run } from './site.mjs';

const kept = page => page.evaluate(() => JSON.parse(localStorage.getItem('atelier_sheet')));
/** Where a point on the sheet is on the screen. */
const at = (page, x, y) => page.evaluate(([x, y]) => { const m = document.querySelector('#sheet').getScreenCTM(); return [m.a * x + m.e, m.d * y + m.f]; }, [x, y]);
async function drag(page, from, to, keys) {
  await page.mouse.move(...await at(page, ...from));
  if (keys) await page.keyboard.down(keys);
  await page.mouse.down();
  await page.mouse.move(...await at(page, (from[0] + to[0]) / 2, (from[1] + to[1]) / 2));
  await page.mouse.move(...await at(page, ...to));
  await page.mouse.up();
  if (keys) await page.keyboard.up(keys);
}
const box = (type, x, y, w, h, more) => ({ type, x, y, w, h, fill: '#ff625e', ...more });
const sheet = (...items) => page => page.addInitScript(value => localStorage.atelier_sheet ??= value, JSON.stringify({ size: [900, 620], paper: '#f7f4ec', items }));
const near = (a, b, by = 1.5) => assert.ok(Math.abs(a - b) <= by, `${a} is not near ${b}`);
const saved = async (page, kind) => { await page.click('#save'); const [file] = await Promise.all([page.waitForEvent('download'), page.click(`[data-save=${kind}]`)]); return readFile(await file.path()); };

await run('atelier', {
  'every part can be added, and undo takes each away again': visit => visit({ before: sheet() }, async page => {
    const kinds = await page.$$eval('#shelf button:not([data-add=picture])', all => all.map(b => b.dataset.add));
    for (const kind of kinds) await page.click(`[data-add=${kind}]`);
    assert.deepEqual((await kept(page)).items.map(item => item.type), kinds);
    for (const _ of kinds) await page.click('#undo');
    assert.equal((await kept(page)).items.length, 0);
    await page.keyboard.press('Control+Shift+z');
    assert.equal((await kept(page)).items.length, 1);
  }),
  'moving snaps to other items and to the middle of the sheet': visit => visit({ before: sheet(box('rectangle', 100, 100, 100, 100), box('ellipse', 500, 400, 100, 100)) }, async page => {
    await drag(page, [550, 450], [554, 153]);
    let [, moved] = (await kept(page)).items;
    assert.equal(moved.y, 100);
    await drag(page, [554, 150], [453, 300]);
    [, moved] = (await kept(page)).items;
    assert.equal(moved.x, 400);
  }),
  'a turned item keeps its far corner still while it is sized': visit => visit({ before: sheet(box('rectangle', 300, 200, 200, 120, { turn: 30 })) }, async page => {
    const corners = () => page.evaluate(async () => (await import('./sheet.mjs')).corner(JSON.parse(localStorage.atelier_sheet).items[0]));
    const was = await corners();
    await page.mouse.click(...await at(page, 400, 260));
    await drag(page, was[2], [was[2][0] + 90, was[2][1] + 40]);
    const now = await corners();
    near(now[0][0], was[0][0]); near(now[0][1], was[0][1]);
    near(now[2][0], was[2][0] + 90); near(now[2][1], was[2][1] + 40);
  }),
  'the handle turns an item, and type grows by its corner': visit => visit({ before: sheet(box('text', 300, 200, 0, 0, { text: 'BIG', size: 60, weight: 800 })) }, async page => {
    const [{ w, h }] = (await kept(page)).items;
    await page.mouse.click(...await at(page, 300 + w / 2, 200 + h / 2));
    await drag(page, [300 + w, 200 + h], [300 + w * 2, 200 + h * 2]);
    const [grown] = (await kept(page)).items;
    near(grown.size, 120, 3); near(grown.x, 300);
    const turn = page.locator('.turn'), handle = await turn.boundingBox(), middle = await at(page, grown.x + grown.w / 2, grown.y + grown.h / 2);
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(middle[0] + 150, middle[1] + 2, { steps: 3 });
    await page.mouse.up();
    assert.equal((await kept(page)).items[0].turn, 90);
  }),
  'several items can be banded, lined up, spaced and moved together': visit => visit({ before: sheet(box('rectangle', 100, 100, 60, 60), box('rectangle', 230, 180, 60, 60), box('rectangle', 500, 140, 60, 60)) }, async page => {
    await drag(page, [60, 60], [640, 300]);
    await page.click('[data-act="line top"]');
    await page.click('[data-act="spread x"]');
    let { items } = await kept(page);
    assert.deepEqual(items.map(item => [item.x, item.y]), [[100, 100], [300, 100], [500, 100]]);
    await page.focus('#sheet');
    await page.keyboard.press('Shift+ArrowDown');
    ({ items } = await kept(page));
    assert.deepEqual(items.map(item => item.y), [110, 110, 110]);
    await page.keyboard.press('Delete');
    assert.equal((await kept(page)).items.length, 0);
  }),
  'locked items stay put and hidden items are not drawn or saved': visit => visit({ before: sheet(box('rectangle', 100, 100, 200, 200, { locked: true }), box('star', 500, 300, 100, 100)) }, async page => {
    await drag(page, [150, 150], [400, 400]);
    assert.equal((await kept(page)).items[0].x, 100);
    await page.locator('[data-flag^="hidden"]').first().click();
    assert.equal(await page.locator('#art [data-id]').count(), 1);
    const svg = (await saved(page, 'svg')).toString();
    assert.equal(svg.match(/<path/g).length, 1);
  }),
  'pictures, words and shapes all come out in the PNG': visit => visit({ before: sheet(box('text', 60, 60, 0, 0, { text: 'A & <B>\n"C"', size: 80, fill: '#0000ff' })) }, async page => {
    const red = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 40; const x = c.getContext('2d'); x.fillStyle = '#ff0000'; x.fillRect(0, 0, 40, 40); return c.toDataURL().split(',')[1]; });
    await page.setInputFiles('#file', { name: 'red.png', mimeType: 'image/png', buffer: Buffer.from(red, 'base64') });
    await page.waitForFunction(() => JSON.parse(localStorage.atelier_sheet).items.length === 2);
    const png = (await saved(page, 'png')).toString('base64');
    const seen = await page.evaluate(async data => { const i = new Image(); i.src = `data:image/png;base64,${data}`; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let red = 0, blue = 0; for (let k = 0; k < d.length; k += 4) { red += d[k] > 240 && d[k + 1] < 20 && d[k + 2] < 20; blue += d[k + 2] > 240 && d[k] < 20; } return { size: [c.width, c.height], red, blue }; }, png);
    assert.deepEqual(seen.size, [2700, 1860]);
    assert.ok(seen.red > 100000 && seen.blue > 10000, JSON.stringify(seen));
  }),
  'a link and a file both rebuild the sheet': async visit => {
    let link, file;
    await visit({ before: page => page.addInitScript(() => { navigator.clipboard.writeText = async words => { window.copied = words; }; }) }, async page => {
      await page.click('#invent');
      await page.click('#share');
      await page.waitForFunction(() => window.copied);
      link = new URL(await page.evaluate(() => window.copied)).hash;
      file = await saved(page, 'json');
    });
    const plain = value => value.items.map(({ id, ...rest }) => rest);
    await visit({ hash: link }, async page => { await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('link')); assert.deepEqual(plain(await kept(page)), plain(JSON.parse(file))); });
    await visit({}, async page => { await page.setInputFiles('#file', { name: 'a.json', mimeType: 'application/json', buffer: file }); await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('Opened')); assert.deepEqual(plain(await kept(page)), plain(JSON.parse(file))); });
  },
  'sheets from the first Atelier still open, and bad files are refused': visit => visit({ before: page => page.addInitScript(() => localStorage.setItem('atelier.canvas.v2', JSON.stringify({ version: 2, elements: [{ id: 'a', type: 'circle', x: 10, y: 20, w: 90, h: 90, fill: '#28d7e5' }, { id: 'b', type: 'text', x: 5, y: 6, text: 'OLD', fontSize: 33, fontFamily: 'mono', fontWeight: '800', fill: 'url(#x)"' }] }))) }, async page => {
    const { items } = await kept(page);
    assert.deepEqual(items.map(item => item.type), ['ellipse', 'text']);
    assert.deepEqual([items[1].size, items[1].font, items[1].fill], [33, 'mono', '#0b1730']);
    await page.setInputFiles('#file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"items": 4}') });
    await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('not an Atelier file'));
    assert.equal((await kept(page)).items.length, 2);
    await page.setInputFiles('#file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ items: [{ type: 'picture', src: 'https://example.com/x.png' }, { type: 'text', text: '<img src=x onerror=window.bad=1>' }] })) });
    await page.waitForFunction(() => JSON.parse(localStorage.atelier_sheet).items.length === 1);
    assert.equal(await page.evaluate(() => window.bad), undefined);
  }),
  'made-up posters fill every sheet size and stay on it': visit => visit({ before: sheet() }, async page => {
    const worst = await page.evaluate(async () => { const { SIZES, PALETTES, bounds, compose } = await import('./sheet.mjs'); let out = 0; for (const size of Object.values(SIZES)) for (const palette of Object.keys(PALETTES)) for (let i = 0; i < 20; i++) { const made = compose(size, palette), all = bounds(made.items); out = Math.max(out, -all.x, -all.y, all.x + all.w - size[0], all.y + all.h - size[1]); } return out; });
    assert.ok(worst < 1.5, `something sticks out by ${worst}`);
    for (const size of ['Poster', 'Square', 'Story']) {
      await page.click(`[data-act="size ${size}"]`);
      assert.ok(await page.evaluate(() => { const a = document.querySelector('#page').getBoundingClientRect(), b = document.querySelector('#desk').getBoundingClientRect(); return a.top >= b.top && a.bottom <= b.bottom && a.left >= b.left && a.right <= b.right; }), `${size} runs off the desk`);
    }
  }),
  'a finger can add, move and recolor on a phone': visit => visit({ ...PHONE, before: sheet() }, async page => {
    await page.tap('[data-add=ellipse]');
    const [was] = (await kept(page)).items;
    await page.locator('#desk').scrollIntoViewIfNeeded();
    await drag(page, [was.x + 80, was.y + 80], [was.x + 200, was.y + 120]);
    assert.notEqual((await kept(page)).items[0].x, was.x);
    await page.locator('#panel button[data-color=fill]').nth(4).tap();
    assert.notEqual((await kept(page)).items[0].fill, was.fill);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }),
});
