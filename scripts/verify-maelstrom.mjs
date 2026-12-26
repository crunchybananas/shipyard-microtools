import assert from 'node:assert/strict';
import { DESKTOP, PHONE, run } from './site.mjs';

// The lowest quality keeps a machine without a graphics card quick enough to answer.
const before = page => page.addInitScript(() => localStorage.setItem('maelstrom.q', '0'));
const small = { viewport: { width: 900, height: 600 }, before }, phone = { ...PHONE, before };
const lit = page => page.evaluate(() => { renderFrame(1); const p = new Uint8Array(4 * canvas.width * canvas.height); gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, p); let white = 0, bright = 0; for (let i = 0; i < p.length; i += 4) { bright += p[i] > 60; white += p[i] > 252 && p[i + 1] > 252 && p[i + 2] > 252; } return { bright: bright / (p.length / 4), white: white / (p.length / 4) }; });

await run('maelstrom', {
  'the bright side of the disk keeps its detail': visit => visit(small, async page => {
    const seen = await lit(page);
    assert.ok(seen.bright > .05, `only ${seen.bright} of the picture is lit`);
    assert.ok(seen.white < .01, `${seen.white} of the picture is burnt to white`);
  }),
  'the tour visits all seven stops, then puts everything back': visit => visit({ ...small, reducedMotion: 'reduce' }, async page => {
    await page.click('#b-tour');
    const titles = new Set();
    for (let stop = 0; stop < 7; stop++) {
      titles.add(await page.textContent('#tour-title'));
      if (stop === 1) { await page.click('#tour-try'); assert.equal(await page.evaluate(() => S.lensing), false); assert.equal(await page.textContent('#tour-try'), 'Turn bending on'); }
      if (stop === 2) assert.equal(await page.evaluate(() => S.lensing), true, 'the next stop starts plain');
      if (stop === 5) await page.waitForFunction(() => S.a > .99);
      if (stop === 6) { await page.click('#tour-try'); await page.waitForFunction(() => PR.live && PR.tau > 0); }
      await page.click('#tour-next');
    }
    assert.equal(titles.size, 7);
    await page.waitForFunction(() => Math.abs(S.a - .7) < .001 && !document.body.classList.contains('touring'));
    assert.equal(await page.inputValue('#c-spin'), '0.7');
  }),
  'the controls change the picture': visit => visit(small, async page => {
    await page.click('#b-explore');
    await page.waitForSelector('#intro', { state: 'detached' });
    await page.locator('#c-expo').fill('0.4');
    assert.equal(await page.evaluate(() => S.expo), .4);
    await page.click('#p-disk');
    assert.ok((await lit(page)).bright < .05);
  }),
  'a phone starts with the picture, and the controls open and close': visit => visit(phone, async page => {
    await page.tap('#b-explore');
    await page.waitForFunction(() => getComputedStyle(document.querySelector('#dock')).visibility === 'hidden');
    await page.tap('#stow');
    await page.locator('#dock').waitFor();
    await page.locator('#b-hide').scrollIntoViewIfNeeded();
    await page.tap('#b-hide');
    await page.waitForFunction(() => getComputedStyle(document.querySelector('#dock')).visibility === 'hidden');
  }),
  'the physics in the panel match the textbook': visit => visit({ ...DESKTOP, before }, async page => {
    await page.waitForFunction(() => /✓|pass/i.test(document.querySelector('#selftest-line').textContent) || document.querySelector('.selftest'));
    assert.doesNotMatch(await page.textContent('#selftest-line'), /✗|fail/i);
  }),
});
