// The studio: a grid to write in, knobs to shape the sound, pads to play along, and the clock that runs them.
import { Steps, copy, linkTo, onLink, saveFile, say, store } from '../shared/work.mjs';
import { DRUMS, FIRST, KEYS, KNOBS, LETTERS, ROWS, SCALES, SOUNDS, STEPS, VOICES, WAVES, fromOldProject, invent, noteName, pitch, put, readSong } from './song.mjs';
import { Rig, render, wav } from './sound.mjs';

const $ = id => document.getElementById(id);
const make = (tag, props = {}, ...kids) => { const node = Object.assign(document.createElement(tag), props); node.append(...kids); return node; };
const NOW = 'synth-studio-song', OLD = 'synth-studio-project', LETTER_KEYS = 'asdfghjkl;\'';
const roll = $('roll'), drums = $('drums'), pads = $('pads');

const old = store.read(OLD), saved = store.read(NOW);
let song = saved ? readSong(saved) : old ? fromOldProject(old) : structuredClone(FIRST);
let shown = song.chain[0], voice = 'melody', whole = true, cursor = { s: 0, n: 7 };
const steps = new Steps(song);
const pattern = () => song.patterns[shown], notes = () => pattern()[voice];

function commit(tag) {
  if (steps.add(song, tag)) store.write(NOW, song);
  rig?.set(song);
  draw();
}
function open(next) {
  song = next;
  shown = song.chain[0];
  whole = song.chain.length > 1;
  commit();
}
function travel(state) {
  if (!state) return;
  const single = song.chain.length === 1;
  song = readSong(state);
  if (single && song.chain.length > 1) whole = true;
  store.write(NOW, song);
  rig?.set(song);
  draw();
}

// ---- Sound and time. Steps are scheduled a little ahead, and further ahead while the page is hidden.

let rig = null, clock = 0, playing = null, recording = false;
const held = new Map(); // what is being played by hand: pad or key -> { off, row, at }
async function wake() {
  if (!rig) { rig = new Rig(new AudioContext({ latencyHint: 'interactive' })); rig.set(song); requestAnimationFrame(watch); }
  if (rig.ctx.state !== 'running') await rig.ctx.resume();
}
function tick() {
  const until = rig.ctx.currentTime + (document.hidden ? 1.6 : .12);
  while (playing.next < until) {
    if (playing.step === STEPS) { playing.step = 0; playing.bar++; }
    const order = whole ? song.chain : [shown], bar = playing.bar % order.length;
    rig.step(order[bar], playing.step, playing.next);
    playing.log.push({ at: playing.next, pattern: order[bar], bar, step: playing.step });
    playing.next += 15 / song.tempo;
    playing.step++;
  }
}
async function play(on) {
  if (on) {
    await wake();
    if (playing) return;
    playing = { next: rig.ctx.currentTime + .06, step: 0, bar: whole ? Math.max(0, song.chain.indexOf(shown)) : 0, log: [], here: null };
    clock = setInterval(tick, 25);
    tick();
  } else if (playing) {
    clearInterval(clock);
    playing = null;
    record(false);
    rig.hush();
    $('now').hidden = true;
  }
  $('play').textContent = on ? 'Stop' : 'Play';
  $('play').setAttribute('aria-pressed', on);
  drawChain();
}
function record(on) {
  recording = on;
  $('record').setAttribute('aria-pressed', on);
  if (on) { play(true); say('Play the pads or keys A to L. What you play is written down.'); }
}

function press(id, row) {
  if (held.has(id)) return;
  held.set(id, null);
  wake().then(() => {
    if (!held.has(id)) return;
    const at = rig.ctx.currentTime;
    held.set(id, { row, voice, at, off: rig.note(voice, pitch(song, song.voices[voice].octave, row), at) });
    drawPads();
  });
}
function lift(id) {
  const key = held.get(id);
  held.delete(id);
  drawPads();
  if (!key) return;
  const at = rig.ctx.currentTime;
  key.off(Math.max(at, key.at + .03));
  if (!recording || !playing) return;
  // Written at the step nearest to when it was heard.
  const step = 15 / song.tempo, start = playing.log.findLast(({ at: when }) => when <= key.at - lag() + step / 2);
  if (!start) return;
  const target = song.patterns[start.pattern], l = Math.max(1, Math.min(STEPS - start.step, Math.round((at - key.at) / step)));
  target[key.voice] = put(target[key.voice], { s: start.step, n: key.row, l });
  commit();
}
const lag = () => (rig.ctx.outputLatency || 0) + rig.ctx.baseLatency;
/** Plays a note briefly while editing, unless the song is already playing it. */
const hear = row => { if (!playing) wake().then(() => rig.note(voice, pitch(song, song.voices[voice].octave, row), rig.ctx.currentTime, .22)); };

// ---- Drawing

const mark = (button, on) => button.setAttribute('aria-pressed', on);
function tabs(box, items, use) {
  box.replaceChildren(...items.map(([value, words]) => { const button = make('button', { type: 'button', textContent: words, onclick: () => use(value) }); button.dataset.value = value; return button; }));
  return now => { for (const button of box.children) mark(button, button.dataset.value === String(now)); };
}
const pickPattern = tabs($('patterns'), [...LETTERS].map((letter, i) => [i, letter]), i => { shown = +i; if (playing && whole) { whole = false; } draw(); });
const pickVoice = tabs($('voices'), [['melody', 'Melody'], ['bass', 'Bass']], name => { voice = name; draw(); });
const pickLoop = tabs($('loop'), [[true, 'Whole song'], [false, 'This pattern']], on => { whole = on; if (playing) { playing.bar = 0; } draw(); });
const choices = (select, entries) => select.append(...entries.map(([value, words]) => make('option', { value, textContent: words })));
choices($('key'), KEYS.map((name, i) => [i, name]));
choices($('scale'), Object.entries(SCALES).map(([id, [name]]) => [id, name]));

const block = (className, { s, n, l }, rows) => { const node = make('i', { className }); node.style.gridArea = `${rows - n} / ${s + 1} / auto / span ${l}`; return node; };
function draw() {
  $('tempo').value = song.tempo;
  $('swing').value = song.swing;
  $('key').value = song.key;
  $('scale').value = song.scale;
  $('undo').disabled = !steps.past.length;
  $('redo').disabled = !steps.future.length;
  pickPattern(shown);
  pickVoice(voice);
  pickLoop(whole);
  document.body.dataset.voice = voice;
  const other = VOICES.find(name => name !== voice), octave = song.voices[voice].octave, size = SCALES[song.scale][1].length;
  $('names').replaceChildren(...Array.from({ length: ROWS }, (_, i) => make('span', { textContent: noteName(pitch(song, octave, ROWS - 1 - i)), className: (ROWS - 1 - i) % size ? '' : 'root' })));
  roll.replaceChildren(
    ...Array.from({ length: Math.ceil(ROWS / size) }, (_, i) => block('home', { s: 0, n: i * size, l: STEPS }, ROWS)),
    ...pattern()[other].map(note => block('ghost', note, ROWS)), ...notes().map(note => block('note', note, ROWS)), block('cursor', { ...cursor, l: 1 }, ROWS),
  );
  drums.replaceChildren(...pattern().drums.flatMap((bits, d) => Array.from({ length: STEPS }, (_, s) => bits >> s & 1 ? block('note', { s, n: DRUMS.length - 1 - d, l: 1 }, DRUMS.length) : null).filter(Boolean)), block('cursor', { s: cursor.s, n: DRUMS.length - 1 - (cursor.d ?? 0), l: 1 }, DRUMS.length));
  drawChain();
  drawPads();
  drawShape();
}
$('kit').append(...DRUMS.map(name => make('span', { textContent: name })));

function drawChain() {
  const here = playing?.here;
  $('chain').replaceChildren(...song.chain.map((i, at) => {
    const button = make('button', { type: 'button', textContent: LETTERS[i], title: 'Remove from the song', disabled: song.chain.length === 1, onclick: () => { song.chain = song.chain.toSpliced(at, 1); commit(); } });
    button.setAttribute('aria-label', `Remove ${LETTERS[i]}, number ${at + 1} in the song`);
    if (whole && here?.bar === at) button.className = 'here';
    return make('li', {}, button);
  }));
}

for (let row = 0; row < ROWS; row++) {
  const pad = make('button', { type: 'button' }, make('b'), make('span', { textContent: LETTER_KEYS[row]?.toUpperCase() ?? '' }));
  pad.dataset.row = row;
  pads.append(pad);
}
function drawPads() {
  const on = new Set([...held.values()].map(key => key?.row));
  for (const pad of pads.children) {
    const row = +pad.dataset.row, name = noteName(pitch(song, song.voices[voice].octave, row));
    pad.firstChild.textContent = name;
    pad.setAttribute('aria-label', `Play ${name}`);
    pad.classList.toggle('on', on.has(row));
  }
}

// The knobs are built once and then only told their values.
const shape = $('shape'), dials = [], scope = make('canvas', { width: 600, height: 150 });
const sounds = make('select', { id: 'sound', onchange: () => { if (SOUNDS[sounds.value]) { song.voices[voice] = { ...SOUNDS[sounds.value] }; commit(); hear(voice === 'bass' ? 0 : 7); } } });
choices(sounds, [['', 'Your own'], ...Object.keys(SOUNDS).map(name => [name, name])]);
const waves = make('div', { className: 'tabs' }), pickWave = tabs(waves, WAVES.map(name => [name, { sine: 'Sine', triangle: 'Triangle', sawtooth: 'Saw', square: 'Square' }[name]]), name => { song.voices[voice].wave = name; commit(); });
const octave = make('input', { type: 'number', min: 1, max: 6, oninput: () => { if (octave.checkValidity() && octave.value) { song.voices[voice].octave = octave.valueAsNumber; commit('octave'); } } });
scope.setAttribute('aria-hidden', 'true');
const volume = make('input', { type: 'range', min: 0, max: 1, step: .01, oninput: () => { song.volume = volume.valueAsNumber; commit('volume'); } });
function dial([key, label, least, most, ratio, words]) {
  const input = make('input', { type: 'range', min: 0, max: 1000 }), out = make('output');
  input.oninput = () => { const at = input.value / 1000; song.voices[voice][key] = +(ratio ? least * (most / least) ** at : least + (most - least) * at).toPrecision(4); commit(voice + key); };
  dials.push(patch => {
    const at = ratio ? Math.log(patch[key] / least) / Math.log(most / least) : (patch[key] - least) / (most - least);
    if (document.activeElement !== input || Math.abs(input.value - at * 1000) > 2) input.value = at * 1000;
    out.textContent = words(patch[key]);
    input.setAttribute('aria-valuetext', words(patch[key]));
  });
  return make('label', { className: 'dial' }, make('span', { textContent: label }), input, out);
}
const groups = Object.entries(KNOBS).map(([title, knobs]) => make('fieldset', {}, make('legend', { textContent: title }), ...knobs.map(dial)));
shape.append(scope, make('label', { className: 'dial' }, make('span', { textContent: 'Everything' }), volume, make('output')), make('label', { className: 'pick' }, make('span', { textContent: 'Sound' }), sounds), make('label', { className: 'pick' }, make('span', { textContent: 'Octave' }), octave), waves, ...groups);
waves.setAttribute('role', 'group');
waves.setAttribute('aria-label', 'Wave');
function drawShape() {
  const patch = song.voices[voice], same = Object.entries(SOUNDS).find(([, sound]) => Object.keys(sound).every(key => sound[key] === patch[key]));
  sounds.value = same?.[0] ?? '';
  if (document.activeElement !== octave) octave.value = patch.octave;
  pickWave(patch.wave);
  volume.value = song.volume;
  volume.nextSibling.textContent = `${Math.round(song.volume * 100)}%`;
  dials.forEach(show => show(patch));
}

/** Follows the sound: the marker over the grid, and the wave and spectrum. Rests when there is nothing to show. */
const pen = scope.getContext('2d'), wave = new Uint8Array(1024), bands = new Uint8Array(1024);
let still = 0;
function watch() {
  requestAnimationFrame(watch);
  if (playing) {
    const heard = rig.ctx.currentTime - lag(), here = playing.log.findLast(({ at }) => at <= heard);
    if (here && here !== playing.here) {
      const moved = playing.here?.bar !== here.bar;
      playing.here = here;
      playing.log = playing.log.filter(({ at }) => at > heard - 3);
      if (moved && whole && shown !== here.pattern && !busy) { shown = here.pattern; draw(); } else if (moved) drawChain();
      $('now').hidden = here.pattern !== shown;
      $('now').style.setProperty('--s', here.step);
    }
  }
  if (!rig.sounding.size && !playing) { if (still++ > 150) return; } else still = 0;
  const { width, height } = scope;
  rig.scope.getByteTimeDomainData(wave);
  rig.scope.getByteFrequencyData(bands);
  pen.clearRect(0, 0, width, height);
  pen.fillStyle = '#6d7a55';
  for (let i = 0; i < 48; i++) { const loud = bands[Math.floor(2 * 1.112 ** i)] / 255 * height; pen.fillRect(i * width / 48, height - loud, width / 48 - 3, loud); }
  pen.strokeStyle = getComputedStyle(document.body).getPropertyValue('--voice');
  pen.lineWidth = 4;
  pen.beginPath();
  let from = 0;
  while (from < 500 && !(wave[from] < 128 && wave[from + 1] >= 128)) from++;
  for (let i = 0; i < 512; i++) pen.lineTo(i * width / 511, height / 2 + (128 - wave[from + i]) / 128 * height * .8);
  pen.stroke();
}

// ---- Writing in the grids

let busy = null;
const cell = (event, grid, rows) => {
  const box = grid.getBoundingClientRect(), into = (at, size, count) => Math.max(0, Math.min(count - 1, Math.floor(at / size * count)));
  return { s: into(event.clientX - box.left, box.width, STEPS), n: rows - 1 - into(event.clientY - box.top, box.height, rows) };
};
const noteAt = ({ s, n }) => notes().find(note => note.n === n && s >= note.s && s < note.s + note.l);
const swap = (from, to) => { pattern()[voice] = put(notes().filter(note => note !== from), to); return to; };

roll.addEventListener('pointerdown', event => {
  if (event.button) return;
  const at = cell(event, roll, ROWS), found = noteAt(at), box = roll.getBoundingClientRect(), end = found && box.left + (found.s + found.l) * box.width / STEPS;
  cursor = { ...cursor, ...at };
  if (!found && event.pointerType === 'touch') { busy = { kind: 'tap', at, x: event.clientX, y: event.clientY }; return; } // it may be a scroll
  roll.setPointerCapture(event.pointerId);
  const stretch = found ? end - event.clientX < Math.min(9, box.width / STEPS / 3) : true;
  busy = { kind: stretch ? 'stretch' : 'move', note: found ?? swap(null, { ...at, l: 1 }), at, base: structuredClone(notes()), made: !found };
  if (!found) hear(at.n);
  draw();
});
roll.addEventListener('pointermove', event => {
  if (!busy?.note) { if (busy && Math.hypot(event.clientX - busy.x, event.clientY - busy.y) > 8) busy = null; return; }
  const at = cell(event, roll, ROWS), { kind, at: from, base } = busy, first = busy.first ??= { ...busy.note };
  if (at.s === busy.last?.s && at.n === busy.last?.n) return;
  busy.last = at;
  if (at.s !== from.s || at.n !== from.n) busy.moved = true;
  if (!busy.moved) return;
  const next = kind === 'stretch' ? { ...first, l: Math.max(1, at.s - first.s + 1) } : { ...first, s: Math.max(0, Math.min(STEPS - first.l, first.s + at.s - from.s)), n: Math.max(0, Math.min(ROWS - 1, first.n + at.n - from.n)) };
  if (next.n !== busy.note.n) hear(next.n);
  pattern()[voice] = put(base.filter(note => note.s !== first.s || note.n !== first.n), next);
  busy.note = next;
  draw();
});
function release(event) {
  if (!busy) return;
  const { kind, at, moved, made, note } = busy;
  busy = null;
  if (event.type === 'pointercancel') { if (kind !== 'tap') commit(); return; }
  if (kind === 'tap') { swap(null, { ...at, l: 1 }); hear(at.n); } else if (!moved && !made) pattern()[voice] = notes().filter(other => other.s !== note.s || other.n !== note.n);
  commit();
}
roll.addEventListener('pointerup', release);
roll.addEventListener('pointercancel', release);

let paint = null;
const hits = ({ s, n }, on) => {
  const d = DRUMS.length - 1 - n, bit = 1 << s, before = pattern().drums[d];
  pattern().drums[d] = on ? before | bit : before & ~bit;
  cursor = { ...cursor, s, d };
  if (on && !(before & bit) && !playing) wake().then(() => rig.drum(d, rig.ctx.currentTime, 1));
  draw();
};
const struck = ({ s, n }) => pattern().drums[DRUMS.length - 1 - n] >> s & 1;
drums.addEventListener('pointerdown', event => { if (event.button) return; const at = cell(event, drums, DRUMS.length); drums.setPointerCapture(event.pointerId); paint = { on: !struck(at) }; hits(at, paint.on); });
drums.addEventListener('pointermove', event => { if (!paint) return; const at = cell(event, drums, DRUMS.length); if (!!struck(at) !== paint.on) hits(at, paint.on); });
for (const type of ['pointerup', 'pointercancel']) drums.addEventListener(type, () => { if (paint) { paint = null; commit(); } });

const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
const clamp = (value, count) => Math.max(0, Math.min(count - 1, value));
/** Arrows move, Enter writes or removes, and Shift with left or right changes a note's length. */
for (const grid of [roll, drums]) grid.addEventListener('keydown', event => {
  const kit = grid === drums, arrow = ARROWS[event.key], spot = kit ? { s: cursor.s, n: DRUMS.length - 1 - (cursor.d ?? 0) } : cursor, found = kit ? struck(spot) : noteAt(cursor);
  if (arrow && !kit && event.shiftKey && arrow[0] && found) { swap(found, { ...found, l: Math.max(1, Math.min(STEPS - found.s, found.l + arrow[0])) }); commit('length'); }
  else if (arrow) { cursor.s = clamp(cursor.s + arrow[0], STEPS); if (kit) cursor.d = clamp((cursor.d ?? 0) - arrow[1], DRUMS.length); else cursor.n = clamp(cursor.n + arrow[1], ROWS); draw(); }
  else if (event.key === 'Enter') { if (kit) hits(spot, !found); else if (found) pattern()[voice] = notes().filter(note => note !== found); else { swap(null, { s: cursor.s, n: cursor.n, l: 1 }); hear(cursor.n); } commit(); } else return;
  event.preventDefault();
  event.stopPropagation();
  const written = kit ? pattern().drums[cursor.d ?? 0] >> cursor.s & 1 : noteAt(cursor);
  $('spoken').textContent = `${kit ? DRUMS[cursor.d ?? 0] : noteName(pitch(song, song.voices[voice].octave, cursor.n))}, step ${cursor.s + 1}${written ? kit ? ', on' : `, note, length ${written.l}` : ''}`;
});

// ---- Playing along: pads by pointer, sliding from one to the next, and keys

const padUnder = event => document.elementFromPoint(event.clientX, event.clientY)?.closest('#pads button');
pads.addEventListener('pointerdown', event => {
  const pad = event.target.closest('button');
  if (!pad || event.button) return;
  if (pad.hasPointerCapture(event.pointerId)) pad.releasePointerCapture(event.pointerId);
  press(`p${event.pointerId}`, +pad.dataset.row);
});
addEventListener('pointermove', event => {
  const id = `p${event.pointerId}`, key = held.get(id), pad = key && padUnder(event);
  if (pad && +pad.dataset.row !== key.row) { lift(id); press(id, +pad.dataset.row); }
});
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, event => lift(`p${event.pointerId}`));
const letGo = () => { for (const id of [...held.keys()]) lift(id); };
addEventListener('blur', letGo);
pads.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.repeat) press('enter', +event.target.dataset.row); });
pads.addEventListener('keyup', event => { if (event.key === 'Enter') lift('enter'); });

addEventListener('keydown', event => {
  const key = event.key.toLowerCase(), command = event.metaKey || event.ctrlKey, row = LETTER_KEYS.indexOf(key);
  if (event.target.matches('input[type=number], select')) return;
  if (command && key === 'z') $(event.shiftKey ? 'redo' : 'undo').click(); else if (command && key === 'y') $('redo').click();
  else if (command || event.altKey) return;
  else if (key === ' ') { if (event.target.matches('button')) event.target.blur(); if (!event.repeat) play(!playing); }
  else if (key.length === 1 && row >= 0) { if (!event.repeat) press(key, row); }
  else if ((key === 'z' || key === 'x') && !event.repeat) { const patch = song.voices[voice]; patch.octave = Math.max(1, Math.min(6, patch.octave + (key === 'x' ? 1 : -1))); commit('octave'); } else return;
  event.preventDefault();
});
addEventListener('keyup', event => lift(event.key.toLowerCase()));

// ---- Buttons

$('play').onclick = () => play(!playing);
$('record').onclick = () => record(!recording);
$('tempo').onchange = ({ target }) => { if (target.value) song.tempo = Math.max(50, Math.min(200, Math.round(target.valueAsNumber))); commit(); };
$('swing').oninput = ({ target }) => { song.swing = target.valueAsNumber; commit('swing'); };
$('key').onchange = ({ target }) => { song.key = +target.value; commit(); };
$('scale').onchange = ({ target }) => { song.scale = target.value; commit(); };
$('undo').onclick = () => travel(steps.undo());
$('redo').onclick = () => travel(steps.redo());
$('new').onclick = () => { open(readSong({ ...song, chain: [0], patterns: [] })); say('An empty song with the same sounds. Undo brings the last one back.'); };
$('invent').onclick = () => { pattern()[voice] = voice === 'bass' ? invent().map(note => ({ ...note, n: note.n % 7 })) : invent(); commit(); if (!playing) { whole = false; play(true); draw(); } };
$('clear').onclick = () => { pattern()[voice] = []; commit(); };
$('extend').onclick = () => { if (song.chain.length < 32) song.chain = [...song.chain, shown]; whole = true; commit(); };
$('share').onclick = async () => copy(await linkTo(song), 'Link copied. It holds the whole song.');
$('export').onclick = async ({ target }) => {
  target.disabled = true;
  try { saveFile('synth-studio.wav', wav(await render(song, whole ? song.chain : Array(4).fill(shown)))); say(whole ? 'Saved the whole song' : 'Saved this pattern four times over'); } catch { say('This browser could not make the file'); }
  target.disabled = false;
};
document.addEventListener('visibilitychange', () => { if (playing) tick(); else letGo(); });

if (!saved && old) { steps.add(song); store.write(NOW, song); }
whole = song.chain.length > 1;
draw();
await onLink(data => { if (!Array.isArray(data?.patterns)) return false; open(readSong(data)); say('Opened a shared song. Undo brings back what was here.'); });
