import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { PHONE, run } from './site.mjs';

const sample = async (page, name) => { await page.click(`[data-s=${name}]`); await page.waitForSelector('body.loaded #stamp:not([hidden])'); };
const open = async (page, name, bytes) => { await page.setInputFiles('#file-input', { name, mimeType: 'application/octet-stream', buffer: Buffer.from(bytes) }); await page.waitForFunction(name => document.querySelector('#f-name').textContent === name, name); };
const kind = page => page.textContent('#f-sub b');
const saving = async (page, button) => { const [file] = await Promise.all([page.waitForEvent('download'), page.click(button)]); return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) }; };

await run('manifest', {
  'every sample is named by its bytes': visit => visit({}, async page => {
    const expected = { png: /PNG/, jpeg: /JPEG/, photo: /JPEG/, zip: /ZIP/, wav: /WAV/, wasm: /WebAssembly/, liar: /PNG/, noise: /unknown/ };
    for (const [name, type] of Object.entries(expected)) { await sample(page, name); await page.waitForFunction(([source]) => new RegExp(source).test(document.querySelector('#f-sub b').textContent), [type.source]); if (name !== 'liar' && name !== 'noise') assert.match(await page.textContent('#stamp'), /CLEARED/, name); await page.click('#newfile'); }
  }),
  'look-alikes are told apart': visit => visit({}, async page => {
    await open(page, 'A.class', [0xca, 0xfe, 0xba, 0xbe, 0, 0, 0, 61, 0, 1]);
    assert.match(await kind(page), /Java class/);
    await open(page, 'fat', [0xca, 0xfe, 0xba, 0xbe, 0, 0, 0, 2, 0, 1]);
    assert.match(await kind(page), /Mach-O/);
    await open(page, 'notes.txt', Buffer.from('\ufeffplain words', 'utf16le'));
    assert.match(await kind(page), /UTF-16/);
    await open(page, 'empty.bin', []);
    assert.match(await page.textContent('#ins-grid'), /empty/);
  }),
  'a photo says what it gives away, and the clean copy does not': visit => visit({}, async page => {
    await sample(page, 'photo');
    const told = await page.textContent('#hidden-details');
    assert.match(told, /40\.6892, -74\.0445/); assert.match(told, /Harbor Pocket 2/); assert.match(told, /2026:07:04/);
    const { name, bytes } = await saving(page, '#hidden-details button');
    assert.equal(name, 'evening-by-the-water-clean.jpg');
    assert.ok(!bytes.includes('Harbor') && !bytes.includes('Exif'));
    await open(page, name, bytes);
    assert.equal(await page.locator('#hidden-details').count(), 0);
    assert.match(await page.textContent('#stamp'), /CLEARED/);
    assert.ok(await page.evaluate(async data => (await createImageBitmap(new Blob([new Uint8Array(data)]))).width === 320, [...bytes]));
  }),
  'a turned photo keeps the note that turns it': visit => visit({}, async page => {
    await sample(page, 'photo');
    const { bytes } = await saving(page, '#hidden-details button');
    const note = [0xff, 0xe1, 0, 58, 69, 120, 105, 102, 0, 0, 77, 77, 0, 42, 0, 0, 0, 8, 0, 2, 1, 15, 0, 2, 0, 0, 0, 4, 65, 66, 67, 0, 1, 18, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0, ...Array(12).fill(0)];
    await open(page, 'turned.jpg', [...bytes.subarray(0, 2), ...note, ...bytes.subarray(2)]);
    assert.match(await page.textContent('#hidden-details'), /ABC/);
    const clean = await saving(page, '#hidden-details button');
    assert.ok(!clean.bytes.includes('ABC'));
    assert.deepEqual(await page.evaluate(async data => { const b = await createImageBitmap(new Blob([new Uint8Array(data)], { type: 'image/jpeg' })); return [b.width, b.height]; }, [...clean.bytes]), [200, 320]);
  }),
  'typing changes a byte, undo takes it back, and a copy saves': visit => visit({}, async page => {
    await open(page, 'words.txt', 'hello there');
    await page.click('#hex-rows .bytes [data-i="0"]');
    await page.focus('#hexwrap');
    await page.keyboard.type('4a4F');
    assert.equal(await page.textContent('#changed'), '2 bytes changed');
    assert.equal((await saving(page, '#save')).bytes.toString(), 'JOllo there');
    await page.focus('#hexwrap');
    await page.keyboard.press('Control+z');
    await page.keyboard.press('Control+z');
    assert.ok(await page.locator('#changes').isHidden());
    await page.keyboard.press('End');
    assert.match(await page.textContent('#ins-where'), /\(10\)/);
    await page.fill('#new-byte', '21');
    await page.press('#new-byte', 'Enter');
    assert.equal((await saving(page, '#save')).bytes.toString(), 'hello ther!');
  }),
  'breaking a PNG is noticed': visit => visit({}, async page => {
    await sample(page, 'png');
    await page.click('#hex-rows .bytes [data-i="19"]');
    await page.focus('#hexwrap');
    await page.keyboard.type('ff');
    await page.waitForFunction(() => /bad/.test(document.querySelector('#tree').textContent) && /CRC mismatch/.test(document.querySelector('#tree').textContent));
  }),
  'two files can be compared': visit => visit({}, async page => {
    await open(page, 'a.txt', 'one two three four');
    const against = words => page.setInputFiles('#other-input', { name: 'b.txt', mimeType: 'text/plain', buffer: Buffer.from(words) });
    await against('one TWO three fourteen');
    await page.waitForFunction(() => /2 places differ from b\.txt \(7 bytes\)/.test(document.querySelector('#search-info').textContent));
    assert.match(await page.textContent('#ins-grid'), /other file54/);
    await against('one two three four');
    await page.waitForFunction(() => /identical/.test(document.querySelector('#search-info').textContent));
  }),
  'files inside archives open here, with a way back': visit => visit({}, async page => {
    await sample(page, 'zip');
    await page.locator('summary', { hasText: 'captain.log' }).click();
    await page.locator('.act:visible', { hasText: 'inspect' }).click();
    await page.waitForFunction(() => document.querySelector('#f-name').textContent === 'captain.log');
    assert.match(await page.textContent('#back'), /hand-forged\.zip/);
    await page.click('#back');
    await page.waitForFunction(() => document.querySelector('#f-name').textContent === 'hand-forged.zip');
    assert.ok(await page.locator('#back').isHidden());
  }),
  'names inside files are shown, never run': visit => visit({}, async page => {
    const plain = gzipSync('cargo'), evil = Buffer.from('<img src=x onerror=window.bad=1>\0');
    await open(page, 'x.gz', Buffer.concat([plain.subarray(0, 3), Buffer.from([8]), plain.subarray(4, 10), evil, plain.subarray(10)]));
    assert.match(await page.textContent('#tree'), /<img src=x/);
    await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => window.bad), undefined);
    assert.equal(await page.locator('#tree img').count(), 0);
  }),
  'a phone fits a row of bytes and can change one': visit => visit(PHONE, async page => {
    await sample(page, 'wasm');
    assert.equal(await page.locator('.hrow').first().locator('.bytes [data-i]').count(), 8);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('#hexwrap').scrollWidth <= innerWidth), 'a row runs off the screen');
    await page.locator('#hex-rows .bytes [data-i="4"]').tap();
    await page.fill('#new-byte', '07');
    await page.press('#new-byte', 'Enter');
    assert.match(await page.textContent('#changed'), /1 byte changed/);
  }),
});
