// Lockstep: one console, one or two players, here or across the internet.
//
// Online, both browsers run the whole machine and trade only button presses. A
// frame runs once both players' buttons for it have arrived. The host's machine
// is the reference: starting, loading and repairing all send a copy of it.
import { Link } from './link.mjs';
import { Nes } from './nes.mjs';
import { bindTouch, readPads } from './pads.mjs';
import { fingerprint, pack, readRom, unpack } from './rom.mjs';
import { buildCartridge } from './wake.mjs';

const $ = id => document.getElementById(id);
const FRAME = 1000 / 60.0988;
const CHECK_EVERY = 60;     // frames between comparisons of the two machines
const REWIND_EVERY = 6, REWIND_KEEP = 300; // half a minute of history

const screen = $('screen').getContext('2d', { alpha: false });
const image = screen.createImageData(256, 240);
const words = new Uint32Array(image.data.buffer);

let nes, game, paused = true, link = null, online = null;
let lag = 0, before = 0, waiting = 0, rewinding = false, speaker, volume, sound;
const past = [];

// ------------------------------------------------------------------- game

async function insert(name, bytes) {
  nes = new Nes(bytes, sound?.sampleRate ?? 48000);
  game = { name: name.replace(/\.nes$/i, ''), id: fingerprint(bytes), bytes, battery: Boolean(bytes[6] & 2) };
  const kept = game.battery && read(`battery:${game.id}`);
  if (kept) nes.cart.wram.set(await unpack(kept));
  past.length = 0;
  $('name').textContent = game.name;
  $('load').disabled = !read(`save:${game.id}`);
  setPaused(false);
  link?.send('game', { id: game.id, name: game.name });
  await sync();
}

const read = key => { try { return localStorage.getItem(`lockstep:${key}`); } catch { return null; } };
const keep = (key, value) => { try { localStorage.setItem(`lockstep:${key}`, value); return true; } catch { return false; } };

async function openFile(file) {
  if (!file) return;
  try { const { name, bytes } = await readRom(file); await insert(name, bytes); say(`Loaded ${game.name}`); } catch (error) { say(error.message); }
}

function setPaused(value) {
  paused = value;
  before = 0;
  $('pause').textContent = paused ? 'Resume' : 'Pause';
  document.body.toggleAttribute('data-paused', paused);
}

let sayTimer;
function say(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(sayTimer);
  sayTimer = setTimeout(() => { $('toast').hidden = true; }, 3200);
}

// ------------------------------------------------------------------- loop

function show() {
  words.set(nes.pixels);
  screen.putImageData(image, 0, 0);
}

function play(one, two) {
  const samples = nes.frame(one, two);
  if (speaker && samples.length) { const copy = samples.slice(); speaker.port.postMessage(copy, [copy.buffer]); }
}

/** Run one frame if its inputs are known. Returns false while waiting for the other player. */
function step() {
  const [one, two] = readPads();
  if (!online) {
    if (nes.ppu.frame % REWIND_EVERY === 0) { past.push(nes.save()); if (past.length > REWIND_KEEP) past.shift(); }
    play(one, two);
    return true;
  }
  const { epoch, delay, port, mine, theirs } = online;
  const ahead = online.frame + delay;
  if (!mine.has(ahead)) { mine.set(ahead, one); link.input(epoch, ahead, one); }
  if (!theirs.has(online.frame)) return false;
  const pair = [mine.get(online.frame), theirs.get(online.frame)];
  mine.delete(online.frame);
  theirs.delete(online.frame);
  play(pair[port], pair[port ^ 1]);
  online.frame++;
  if (online.frame % CHECK_EVERY === 0) compare(online.frame, nes.hash());
  return true;
}

function tick(now) {
  requestAnimationFrame(tick);
  if (!nes || paused || (online && !online.epoch)) { before = now; return; }
  lag = Math.min(lag + (before ? now - before : FRAME), FRAME * 4);
  before = now;
  if (rewinding && !online) {
    lag = 0;
    if (past.length) { nes.load(past.length > 1 ? past.pop() : past[0]); nes.frame(); show(); }
    return;
  }
  let ran = false;
  while (lag >= FRAME * 0.98) {
    if (!step()) { lag = Math.min(lag, FRAME); break; }
    lag -= FRAME;
    ran = true;
  }
  if (ran) { show(); waiting = 0; } else if (online && ++waiting === 40) status('Waiting for the other player…', 'warn');
  if (ran && online && $('net').dataset.tone === 'warn') status(`Connected · ${online.ping} ms`, 'good');
}

// ----------------------------------------------------------------- online

const status = (text, tone = '') => { $('net').textContent = text; $('net').dataset.tone = tone; };

/** Host only: send this machine to the other player and restart both from it. */
async function sync() {
  if (!link?.ready || !online || online.port !== 0 || !online.matched) return;
  const epoch = (online.epoch % 255) + 1;
  const delay = Math.max(2, Math.min(9, Math.ceil(online.ping / 2 / FRAME) + 1));
  const state = nes.save();
  online.epoch = 0; // hold still while the copy travels
  link.send('state', { epoch, delay, state: await pack(state) });
  begin(epoch, delay, state);
}

function begin(epoch, delay, state) {
  nes.load(state);
  const early = online.early.get(epoch) ?? new Map();
  Object.assign(online, { epoch, delay, frame: 0, mine: new Map(), theirs: early, hashes: new Map(), early: new Map() });
  for (let i = 0; i < delay; i++) { online.mine.set(i, 0); online.theirs.set(i, 0); }
  setPaused(false);
}

/** Either side may finish a frame first, so keep hashes until both are here. */
function compare(frame, hash, remote = false) {
  if (!remote) link.send('hash', { epoch: online.epoch, frame, hash });
  const other = online.hashes.get(frame);
  if (other === undefined) { online.hashes.set(frame, hash); return; }
  online.hashes.delete(frame);
  if (other === hash) return;
  online.repairs++;
  say('The two games drifted apart. Repairing…');
  sync();
}

function connect(port) {
  link?.close();
  online = { port, epoch: 0, ping: 60, matched: false, repairs: 0, early: new Map(), hashes: new Map() };
  link = new Link({
    async open() {
      document.body.dataset.online = port ? 'guest' : 'host';
      $('link').hidden = true;
      status('Connected', 'good');
      link.send('game', { id: game.id, name: game.name });
      link.send('ping', { at: performance.now() });
    },
    ping({ at }) { link.send('pong', { at }); },
    pong({ at }) {
      online.ping = Math.round(performance.now() - at);
      status(`Connected · ${online.ping} ms`, 'good');
      if (!online.epoch) sync();
    },
    game({ id, name }) {
      online.matched = id === game.id;
      if (online.matched) { sync(); return; }
      online.epoch = 0;
      status(`Other player loaded ${name}. Load the same file to play.`, 'warn');
    },
    async state({ epoch, delay, state }) { if (port === 1 && online.matched) begin(epoch, delay, await unpack(state)); },
    input(packet) {
      const [epoch, frame, mask] = [packet.getUint8(0), packet.getUint32(1), packet.getUint8(5)];
      if (epoch === online.epoch) online.theirs.set(frame, mask);
      else { if (!online.early.has(epoch)) online.early.set(epoch, new Map()); online.early.get(epoch).set(frame, mask); }
    },
    hash({ epoch, frame, hash }) { if (epoch === online.epoch) compare(frame, hash, true); },
    paused({ value }) { setPaused(value); say(value ? 'The other player paused' : 'Back on'); },
    close() {
      delete document.body.dataset.online;
      link = online = null;
      status('Playing on this device');
      $('link').hidden = true;
      say('The online game ended. Your machine keeps running.');
    },
  });
  return link;
}

async function host() {
  openPanel('Invite a friend', 'Send this link. It only works once.', 'Then paste the reply they send back:', 'Connect');
  try { $('out').value = `${location.href.split('#')[0]}#join=${await connect(0).host()}`; status('Waiting for a reply…', 'warn'); } catch (error) { fail(error); }
}

async function join(invite) {
  openPanel('Join a friend', invite ? 'Send this reply back to your friend:' : 'Paste the invite below. Your reply will appear here:', invite ? '' : 'Invite from your friend:', 'Make reply');
  if (!invite) return;
  try { $('out').value = await connect(1).join(invite); status('Waiting for your friend…', 'warn'); } catch (error) { fail(error); }
}

const fail = error => { console.warn(error); say('That code did not work. Ask for a new one.'); link?.close(); };

function openPanel(title, first, second, action) {
  $('link').hidden = false;
  $('linkTitle').textContent = title;
  $('outLabel').textContent = first;
  $('inLabel').textContent = second;
  $('pasteRow').hidden = !second;
  $('go').textContent = action;
  $('out').value = $('in').value = '';
}

$('go').onclick = async () => {
  const text = $('in').value.trim().replace(/^.*#join=/, '');
  if (!text) return;
  if (online?.port !== 0) { join(text); return; }
  try { await link.accept(text); status('Connecting…', 'warn'); } catch { say('That reply did not work. Check that all of it was copied.'); }
};
$('copy').onclick = async () => { $('out').select(); try { await navigator.clipboard.writeText($('out').value); say('Copied'); } catch { say('Press Ctrl or ⌘ C to copy'); } };
$('cancel').onclick = () => { $('link').hidden = true; link?.close(); };
$('host').onclick = host;
$('join').onclick = () => join('');
$('leave').onclick = () => link?.close();

// --------------------------------------------------------------- controls

$('pause').onclick = () => { setPaused(!paused); link?.send('paused', { value: paused }); };
$('reset').onclick = () => { if (online?.port === 1) { say('Only the host can reset'); return; } nes.reset(); sync(); };
$('save').onclick = async () => { if (keep(`save:${game.id}`, await pack(nes.save()))) { $('load').disabled = false; say('Saved in this browser'); } else say('This browser has no room to save'); };
$('load').onclick = async () => {
  if (online?.port === 1) { say('Only the host can load'); return; }
  nes.load(await unpack(read(`save:${game.id}`)));
  await sync();
  say('Loaded');
};
$('bundled').onclick = () => insert('WAKE', buildCartridge());
$('open').onclick = () => $('file').click();
$('file').onchange = event => { openFile(event.target.files[0]); event.target.value = ''; };
$('mute').onclick = () => {
  const muted = $('mute').getAttribute('aria-pressed') !== 'true';
  $('mute').setAttribute('aria-pressed', muted);
  $('mute').textContent = muted ? 'Sound off' : 'Sound on';
  if (volume) volume.gain.value = muted ? 0 : 0.8;
};

const rewind = on => { if (on && online) say('Rewind works offline only'); rewinding = on && !online; document.body.toggleAttribute('data-rewind', rewinding); };
addEventListener('keydown', event => { if (event.code === 'Backspace' && !event.target.closest('input, textarea')) { event.preventDefault(); rewind(true); } });
addEventListener('keyup', event => { if (event.code === 'Backspace') rewind(false); });
$('rewind').onpointerdown = () => rewind(true);
for (const type of ['pointerup', 'pointercancel', 'blur']) addEventListener(type, () => rewinding && rewind(false));

addEventListener('dragover', event => { event.preventDefault(); document.body.toggleAttribute('data-drop', true); });
addEventListener('dragleave', event => { if (!event.relatedTarget) document.body.removeAttribute('data-drop'); });
addEventListener('drop', event => { event.preventDefault(); document.body.removeAttribute('data-drop'); openFile(event.dataTransfer.files[0]); });
addEventListener('pagehide', keepBattery);
document.addEventListener('visibilitychange', () => { if (document.hidden) keepBattery(); });
async function keepBattery() { if (game?.battery) keep(`battery:${game.id}`, await pack(nes.cart.wram)); }

/** Browsers allow sound only after a click or key press. */
async function startSound() {
  removeEventListener('pointerdown', startSound);
  removeEventListener('keydown', startSound);
  try {
    sound = new AudioContext({ latencyHint: 'interactive' });
    await sound.audioWorklet.addModule('speaker.js');
    speaker = new AudioWorkletNode(sound, 'speaker', { numberOfInputs: 0, outputChannelCount: [2] });
    volume = new GainNode(sound, { gain: $('mute').getAttribute('aria-pressed') === 'true' ? 0 : 0.8 });
    speaker.connect(volume).connect(sound.destination);
    nes.apu._step = sound.sampleRate / 1789773;
    await sound.resume();
  } catch { speaker = null; /* the game still runs without sound */ }
}
addEventListener('pointerdown', startSound);
addEventListener('keydown', startSound);

bindTouch($('touch'));
if (new URLSearchParams(location.search).has('debug')) window.LOCKSTEP = { get nes() { return nes; }, get online() { return online; } };
await insert('WAKE', buildCartridge());
status('Playing on this device');
requestAnimationFrame(tick);
const invite = location.hash.match(/^#join=(.+)$/)?.[1];
if (invite) { history.replaceState(null, '', location.pathname + location.search); join(invite); }
