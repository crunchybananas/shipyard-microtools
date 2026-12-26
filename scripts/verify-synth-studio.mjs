// Synth Studio: songs stay in key, sound right, and survive undo, links, recording and the old format.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DRUMS, FIRST, KNOBS, ROWS, SCALES, SOUNDS, STEPS, fromOldProject, invent, pitch, put, readSong, soundsAt } from '../docs/synth-studio/song.mjs';
import { PHONE, run } from './site.mjs';

const kept = page => page.evaluate(() => JSON.parse(localStorage['synth-studio-song']));
/** The middle of a cell in a grid; rows count up from the bottom. */
async function spot(page, grid, s, n) {
  const box = await page.locator(grid).boundingBox(), rows = grid === '#roll' ? ROWS : DRUMS.length;
  return [box.x + (s + .5) * box.width / STEPS, box.y + (rows - n - .5) * box.height / rows];
}
const same = (notes, wanted) => assert.deepEqual([...notes].sort((a, b) => a.s - b.s || a.n - b.n), wanted);
const OLD = { synth: { waveform: 'square', octave: 0, attack: .01, decay: .1, sustain: .8, release: .2, detune: 10, filterCutoff: 2000, filterResonance: 2, filterEnvAmount: 500 }, sequencer: { bpm: 133, swing: .1, pattern: { synth1: { steps: [true, false, true], note: 'C4' }, synth2: { steps: [false, true], note: 'E3' }, kick: { steps: [true, false, false, false, true] } } }, effects: { delayEnabled: true, delayMix: .3 }, masterVolume: .7 };

await run('synth-studio', {
  'every row of every scale is in the scale, and rises'() {
    for (const [scale, [, tones]] of Object.entries(SCALES)) for (let key = 0; key < 12; key++) {
      const rows = Array.from({ length: ROWS }, (_, row) => pitch({ key, scale }, 4, row));
      assert.ok(rows.every((midi, i) => tones.includes((midi - key) % 12) && (!i || midi > rows[i - 1])), `${scale} ${key}`);
    }
    assert.equal(pitch({ key: 9, scale: 'minor' }, 4, 0), 69);
  },
  'notes never overlap on a row, whatever is put where'() {
    for (let seed = 1; seed < 300; seed++) {
      let x = seed, notes = [];
      const random = count => (x = x * 48271 % 2147483647) % count;
      for (let i = 0; i < 30; i++) { const s = random(STEPS); notes = put(notes, { s, n: random(3), l: 1 + random(STEPS - s) }); }
      for (const a of notes) for (const b of notes) assert.ok(a === b || a.n !== b.n || a.s + a.l <= b.s || b.s + b.l <= a.s);
      for (const { s, n, l } of invent(() => random(9973) / 9973)) assert.ok(s >= 0 && n >= 0 && n < ROWS && l > 0 && s + l <= STEPS);
    }
  },
  'damaged songs are made whole, and old projects come over'() {
    for (const data of [null, 3, [], { patterns: 'x', voices: 4, chain: [9, 'a', -1], tempo: 1e9 }, { patterns: [{ melody: [null, { s: 99, n: -4, l: 1e9 }], drums: [1e9, 'x'] }], voices: { melody: { cutoff: NaN, wave: 'constructor' } }, scale: 'toString' }]) {
      const song = readSong(data);
      assert.deepEqual(readSong(song), song);
      for (const voice of Object.values(song.voices)) for (const [key, , least, most] of Object.values(KNOBS).flat()) assert.ok(voice[key] >= least && voice[key] <= most, key);
      for (let step = 0; step < STEPS; step++) soundsAt(song, 0, step);
    }
    for (const [name, sound] of Object.entries(SOUNDS)) assert.deepEqual(readSong({ voices: { melody: sound } }).voices.melody, sound, name);
    const song = fromOldProject(OLD), heard = soundsAt(song, 0, 0);
    assert.deepEqual([song.tempo, heard.notes[0].midi, soundsAt(song, 0, 1).notes[0].midi, song.patterns[0].drums[0]], [133, 60, 52, 17]);
  },
  'every sound is audible, none distorts, and the first song has both voices': visit => visit({}, async page => {
    const measured = await page.evaluate(async () => {
      const { FIRST, SOUNDS, DRUMS, readSong } = await import('./song.mjs'), { render } = await import('./sound.mjs');
      const listen = async (song, bars) => { const data = (await render(song, bars, 22050)).getChannelData(0); let peak = 0, power = 0; for (const x of data) { peak = Math.max(peak, Math.abs(x)); power += x * x; } return { peak, loud: Math.sqrt(power / data.length) }; };
      const out = { 'the first song': await listen(FIRST, FIRST.chain) };
      for (const [name, sound] of Object.entries(SOUNDS)) out[name] = await listen(readSong({ voices: { melody: sound }, patterns: [{ melody: [{ s: 0, n: 0, l: 4 }, { s: 8, n: 4, l: 4 }] }] }), [0]);
      for (const [d, name] of DRUMS.entries()) out[name] = await listen(readSong({ patterns: [{ drums: DRUMS.map((_, i) => i === d ? 257 : 0) }] }), [0]);
      out.silence = await listen(readSong({}), [0]);
      return out;
    });
    const { silence, ...sounds } = measured;
    assert.equal(silence.peak, 0);
    for (const [name, { peak }] of Object.entries(sounds)) assert.ok(peak > .1 && peak < .98, `${name} peaks at ${peak}`);
  }),
  'notes are written, stretched, moved and removed by hand': visit => visit({}, async page => {
    await page.click('#new');
    const { mouse } = page, drag = async (from, to) => { await mouse.move(...from); await mouse.down(); await mouse.move(...to, { steps: 5 }); await mouse.up(); };
    await drag(await spot(page, '#roll', 2, 5), await spot(page, '#roll', 5, 5));
    same((await kept(page)).patterns[0].melody, [{ s: 2, n: 5, l: 4 }]);
    await drag(await spot(page, '#roll', 3, 5), await spot(page, '#roll', 7, 9));
    same((await kept(page)).patterns[0].melody, [{ s: 6, n: 9, l: 4 }]);
    await mouse.click(...await spot(page, '#roll', 7, 9));
    same((await kept(page)).patterns[0].melody, []);
    await drag(await spot(page, '#drums', 0, 5), await spot(page, '#drums', 3, 5));
    assert.equal((await kept(page)).patterns[0].drums[0], 15, 'drums can be painted');
    await page.click('#undo');
    await page.click('#undo');
    same((await kept(page)).patterns[0].melody, [{ s: 6, n: 9, l: 4 }]);
  }),
  'keys can write a note, and say what they did': visit => visit({}, async page => {
    await page.click('#new');
    await page.locator('#roll').focus();
    for (const key of ['ArrowRight', 'ArrowUp', 'Enter', 'Shift+ArrowRight', 'Shift+ArrowRight']) await page.keyboard.press(key);
    same((await kept(page)).patterns[0].melody, [{ s: 1, n: 8, l: 3 }]);
    assert.match(await page.locator('#spoken').textContent(), /step 2, note, length 3/);
  }),
  'the song plays in order, and playing along is written down': visit => visit({}, async page => {
    await page.click('#new');
    await page.fill('#tempo', '200');
    await page.keyboard.press('Tab');
    await page.click('#record');
    await page.waitForFunction(() => !document.getElementById('now').hidden);
    await page.locator('h1').click();
    await page.keyboard.down('g');
    await page.waitForTimeout(300);
    await page.keyboard.up('g');
    const { melody } = (await kept(page)).patterns[0];
    assert.equal(melody.length, 1);
    assert.equal(melody[0].n, 4);
    assert.ok(melody[0].l >= 2 && melody[0].l <= 7, `held for ${melody[0].l} steps`);
    await page.click('#play');
    assert.equal(await page.locator('#record').getAttribute('aria-pressed'), 'false');
    await page.click('#undo');
    await page.click('#undo');
    await page.click('#undo');
    await page.click('#play');
    const seen = new Set();
    for (const end = Date.now() + 6000; Date.now() < end && seen.size < 3;) { seen.add(await page.locator('#chain .here').textContent().catch(() => 'A')); await page.waitForTimeout(100); }
    assert.deepEqual([...seen].slice(0, 3), ['A', 'B', 'C']);
  }),
  'the export is a proper WAV of the whole song': visit => visit({}, async page => {
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('#export')]), bytes = await readFile(await file.path());
    assert.equal(bytes.toString('latin1', 0, 4) + bytes.toString('latin1', 8, 16), 'RIFFWAVEfmt ');
    const seconds = bytes.readUInt32LE(40) / bytes.readUInt32LE(28);
    assert.ok(Math.abs(seconds - (FIRST.chain.length * 240 / FIRST.tempo + 2.5)) < .1, `${seconds} seconds`);
    assert.equal(bytes.length, 44 + bytes.readUInt32LE(40));
  }),
  'a link carries the song, and changing key moves every note': visit => visit({ permissions: ['clipboard-read', 'clipboard-write'] }, async page => {
    await page.selectOption('#key', '2');
    await page.selectOption('#scale', 'blues');
    await page.selectOption('#sound', 'Glass');
    assert.equal(await page.locator('#names .root').last().textContent(), 'D4');
    await page.click('#share');
    await page.locator('#toast.on').waitFor();
    const link = await page.evaluate(() => navigator.clipboard.readText()), sent = await kept(page);
    await page.click('#new');
    const own = await kept(page);
    await page.goto(link);
    await page.locator('#toast.on', { hasText: 'shared song' }).waitFor();
    assert.deepEqual(await kept(page), sent);
    await page.click('#undo');
    assert.deepEqual(await kept(page), own);
  }),
  'an old project opens with its notes': visit => visit({ before: page => page.addInitScript(project => localStorage.setItem('synth-studio-project', project), JSON.stringify(OLD)) }, async page => {
    assert.equal(await page.locator('#tempo').inputValue(), '133');
    assert.equal(await page.locator('#roll .note').count(), 3);
    assert.equal(await page.locator('#drums .note').count(), 2);
  }),
  'a phone can tap notes, and nothing spills sideways': visit => visit(PHONE, async page => {
    await page.tap('#new');
    await page.touchscreen.tap(...await spot(page, '#roll', 4, 6));
    same((await kept(page)).patterns[0].melody, [{ s: 4, n: 6, l: 1 }]);
    await page.touchscreen.tap(...await spot(page, '#roll', 4, 6));
    same((await kept(page)).patterns[0].melody, []);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  }),
});
