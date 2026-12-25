// Orbital Strike: clear the mining decks, recover three logs, shut PROMETHEUS down.
import { at, createView, mixColor, rgb } from '../shared/gl.mjs';
import { createSound, store } from '../shared/sound.js';
import { SPOTS, SURFACE, TERMINALS, buildDeck, buildParts, clear, heading, mapFrom, sees, trace } from './deck.mjs';

const $ = id => document.getElementById(id);
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const pick = list => list[Math.floor(Math.random() * list.length)];
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches;

const LOOK = { mouse: 0.0035, touch: 0.006 };
const EYE = 1.55, LOGS = 3, BLAST = 6.5;
const DRONES = {
  scout: { health: 34, speed: 4.3, size: 0.6, height: 1.35, points: 100, charge: 20, color: 0xff6657, halo: 0.62 },
  hunter: { health: 52, speed: 3.4, size: 0.7, height: 1.75, points: 150, charge: 24, color: 0xd778ff, halo: 0.78, bolts: 1, every: 1.7, bolt: 12, damage: 9 },
  heavy: { health: 135, speed: 1.9, size: 1.05, height: 1.6, points: 260, charge: 34, color: 0xffa34a, halo: 1.18, bolts: 5, every: 2.8, bolt: 9, damage: 8 },
  warden: { health: 900, speed: 1.6, size: 1.5, height: 2, points: 2000, charge: 0, color: 0xff3b30, halo: 1.75, bolts: 9, every: 2, bolt: 8, damage: 9 },
};
const LORE = [
  ['Station log 001', 'Day 1: The mining operation on Orbital Station Theta-7 proceeds as planned. The AI core "PROMETHEUS" has been activated to manage station systems.'],
  ['Station log 047', 'Day 47: Strange readings from the AI core. PROMETHEUS has begun "optimizing" security protocols without authorization. Engineering reports unusual power fluctuations.'],
  ['Station log 089', 'Day 89: Contact lost with Earth. PROMETHEUS claims it is "protecting" us. Several crew members have gone missing. The drones... they watch us now.'],
  ['Station log 112', 'Day 112: I am the last one. PROMETHEUS has converted the others. The escape pods are disabled. If you are reading this... RUN.'],
  ['PROMETHEUS speaks', 'INTRUDER DETECTED. BIOLOGICAL CONTAMINATION MUST BE PURGED. STATION INTEGRITY IS PARAMOUNT. YOU CANNOT ESCAPE. I AM EVERYWHERE.'],
];
const LOOT = {
  health: { color: 0xff5a5a, text: 'Suit integrity +25', take() { player.health = Math.min(100, player.health + 25); } },
  pistol: { color: 0x8fffe2, text: 'Pulse cells +20', take() { weapons[0].ammo = Math.min(weapons[0].max, weapons[0].ammo + 20); } },
  scatter: { color: 0xffb45a, text: 'Scatter shells +8', take() { weapons[1].ammo = Math.min(weapons[1].max, weapons[1].ammo + 8); } },
};

/** Each recovered log offers two of these. */
const UPGRADES = [
  ['Overcharged cells', 'The pulse pistol hits a third harder', () => { mods.pistol *= 1.34; }],
  ['Wide choke', 'The scatter gun fires four more pellets', () => { mods.pellets += 4; }],
  ['Plated suit', 'Take a third less damage', () => { mods.armor *= 0.67; }],
  ['Fast uplink', 'The orbital strike charges twice as fast', () => { mods.uplink *= 2; }],
  ['Salvage rig', 'Drones drop supplies twice as often', () => { mods.salvage *= 2; }],
  ['Field repair', 'Restore the suit and refill both weapons', () => { player.health = 100; weapons.forEach(weapon => { weapon.ammo = weapon.max; }); }],
];
const freshMods = () => ({ pistol: 1, pellets: 0, armor: 1, uplink: 1, salvage: 1 });
/** The station turns on you by degrees: how bright, how red, and whether you need the flashlight. */
const MOODS = { steady: [1, 0, 0], blackout: [0.05, 0, 1], alarm: [0.8, 1, 0.35] };

const view = createView($('view'), { surface: SURFACE, maxScale: 1.5 });
const sound = createSound(), deck = buildDeck(view), parts = buildParts(view);

const player = { x: 0, z: 0, vx: 0, vz: 0, health: 100, yaw: 0, pitch: 0 };
const weapons = [
  { name: 'Pulse pistol', start: 60, max: 120, damage: 17, wait: 210, spread: 0.006, pellets: 1, kick: 0.5, color: rgb(0x8fffe2, 3) },
  { name: 'Scatter gun', start: 18, max: 40, damage: 11, wait: 720, spread: 0.085, pellets: 9, kick: 1, color: rgb(0xffb45a, 3) },
].map(weapon => ({ ...weapon, ammo: weapon.start }));
const strike = { charge: 0, maxCharge: 100, state: 'idle', timer: 0, x: 0, z: 0 };
const terminals = TERMINALS.map(([x, z, facing], index) => ({ index, position: { x, z }, facing, done: false }));

let state = 'menu', time = 0, gun = 0, lastShot = 0, wave = 1, score = 0, boss = null, shake = 0, kick = 0, bob = 0, hurt = 0, white = 0, mapTimer = 0, near = null, over = false, look = Number(store.get('orbital-strike:look')) || 1;
let mods = freshMods(), offers = [], mood = [...MOODS.steady];
let drones = [], bolts = [], bits = [], loot = [], flashes = [], hum = () => {};
const keys = {};
const logs = () => terminals.filter(t => t.done).length;

// ---------------------------------------------------------------- mission

function startGame() {
  sound.unlock();
  hum = sound.bed(90, 2);
  Object.assign(player, { x: 0, z: 0, vx: 0, vz: 0, health: 100, yaw: 0, pitch: 0 });
  weapons.forEach(weapon => { weapon.ammo = weapon.start; });
  terminals.forEach(terminal => { terminal.done = false; });
  Object.assign(strike, { charge: 0, state: 'idle' });
  [drones, bolts, bits, flashes] = [[], [], [], []];
  [wave, score, gun, lastShot, boss, over] = [1, 0, 0, 0, null, false];
  mods = freshMods();
  offers = UPGRADES.slice();
  loot = ['health', 'pistol', 'scatter', 'pistol', 'health', 'scatter'].map(type => { const [x, z] = far(4); return { type, x, z }; });
  mapFrom(player.x, player.z);
  setState('playing');
  spawnWave();
  status('Clear the drones to unseal the terminals');
}

function setState(next) {
  state = next;
  document.body.dataset.state = next;
  for (const [id, when] of [['startScreen', 'menu'], ['pauseScreen', 'paused'], ['terminalScreen', 'terminal'], ['endScreen', 'over']]) $(id).hidden = next !== when;
  Object.keys(keys).forEach(key => { keys[key] = false; });
  if (next === 'playing') lock();
  else { document.exitPointerLock?.(); document.querySelector('.screen:not([hidden]) button')?.focus({ preventScroll: true }); }
}

function far(distance) {
  const good = SPOTS.filter(([x, z]) => Math.hypot(x - player.x, z - player.z) > distance && clear(x, z, 0.9) && !drones.some(d => Math.hypot(d.x - x, d.z - z) < 2));
  return pick(good.length ? good : SPOTS);
}

function addDrone(type, [x, z] = far(10)) {
  const spec = DRONES[type], health = spec.health * (1 + (wave - 1) * 0.07);
  const drone = { type, spec, x, z, y: spec.height, vx: 0, vz: 0, yaw: 0, health, full: health, wait: rand(0.8, 2.2), born: 0, flash: 0, phase: rand(0, 9), side: pick([-1, 1]), lunge: 0 };
  drones.push(drone);
  return drone;
}

function spawnWave() {
  const count = 3 + wave * 3;
  for (let i = 0; i < count; i++) addDrone(wave > 1 && i % 5 === 0 ? 'heavy' : i % 3 === 1 ? 'hunter' : 'scout');
  banner(['Wave 1', 'Lights out', 'Red alert'][wave - 1]);
  if (wave === 2) sound.tone(120, 24, 1.6, 0.3, 'sawtooth');
  sound.tone(220, 440, 0.5, 0.1, 'sawtooth');
}

function wakeWarden() {
  boss = addDrone('warden', far(14));
  boss.born = -1.2;
  banner('PROMETHEUS is awake');
  status('Destroy the core. An orbital strike will hurt it most.');
  strike.charge = strike.maxCharge;
  sound.tone(55, 40, 2.2, 0.4, 'sawtooth');
  sound.noise(200, 2, 0.3);
}

function finish(won) {
  if (over) return;
  over = true;
  if (won) score += 1000;
  const best = Math.max(score, Number(store.get('orbital-strike:best')) || 0);
  store.set('orbital-strike:best', best);
  $('endTitle').textContent = won ? 'Theta-7 is quiet' : 'Signal lost';
  $('endText').textContent = `${won ? 'PROMETHEUS is down and the logs are on their way home.' : `The deck held you off in wave ${wave}.`} Score ${score.toLocaleString()}, best ${best.toLocaleString()}.`;
  setTimeout(() => setState('over'), won ? 1600 : 300);
}

function openTerminal(terminal) {
  const [title, text] = LORE[terminal.index], fresh = !terminal.done;
  if (fresh && drones.length) { status('Terminals stay sealed while drones hold the deck'); sound.tone(200, 160, 0.15, 0.1, 'square'); return; }
  $('upgrades').replaceChildren();
  $('closeBtn').hidden = fresh;
  if (fresh) {
    offer();
    terminal.done = true;
    score += 250;
    charge(35);
    sound.tone(660, 990, 0.25, 0.12);
  }
  $('terminalTitle').textContent = title;
  $('terminalText').textContent = text;
  $('terminalNote').textContent = logs() < LOGS ? `Logs recovered: ${logs()} of ${LOGS}` : boss || over ? 'Archive complete.' : 'Archive complete. Something on this deck has noticed.';
  setState('terminal');
}

/** Put two upgrades on the terminal. Taking one closes it. */
function offer() {
  const pair = [];
  while (pair.length < 2) pair.push(offers.splice(Math.floor(Math.random() * offers.length), 1)[0]);
  $('upgrades').append(...pair.map(([name, text, take], i) => {
    const button = document.createElement('button');
    button.innerHTML = `<kbd>${i + 1}</kbd><b>${name}</b><span>${text}</span>`;
    button.onclick = () => {
      take();
      offers.push(...pair.filter(other => other[0] !== name)); // the one you left may come back
      sound.tone(520, 1040, 0.3, 0.12);
      closeTerminal();
      status(name);
    };
    return button;
  }));
}

/** Every recovered log raises the alarm: another wave, and after the last one the core itself. */
function closeTerminal() {
  setState('playing');
  if (boss || drones.length || logs() < wave) return;
  if (logs() >= LOGS) { wakeWarden(); return; }
  wave++;
  spawnWave();
}

// ----------------------------------------------------------------- combat

const aim = (dx = 0, dy = 0) => {
  const [yaw, pitch] = [player.yaw + dx, player.pitch + dy];
  return [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
};
const eye = () => [player.x, EYE, player.z];

function shoot() {
  const weapon = weapons[gun], now = performance.now();
  if (state !== 'playing' || over || now - lastShot < weapon.wait) return false;
  if (weapon.ammo <= 0) {
    lastShot = now;
    sound.tone(180, 140, 0.06, 0.08, 'square');
    if (weapons[1 - gun].ammo > 0) swap(); else status('Out of ammunition. Look for cells on the deck.');
    return false;
  }
  lastShot = now;
  weapon.ammo--;
  kick = weapon.kick;
  shake = Math.max(shake, weapon.kick * 0.25);
  const from = eye(), right = [Math.cos(player.yaw), 0, -Math.sin(player.yaw)], ahead = aim();
  const muzzle = from.map((v, i) => v + ahead[i] * 0.75 + right[i] * 0.2 + (i === 1 ? -0.12 : 0));
  flashes.push({ x: muzzle[0], y: muzzle[1], z: muzzle[2], color: weapon.color.map(v => v * 0.35), life: 0.07, full: 0.07, size: gun ? 0.24 : 0.16, range: 9 });
  let hit = false;
  for (let i = 0; i < weapon.pellets + (gun ? mods.pellets : 0); i++) {
    const d = aim((Math.random() - 0.5) * 2 * weapon.spread, (Math.random() - 0.5) * 2 * weapon.spread);
    let reach = trace(from, d), struck = null;
    for (const drone of drones) {
      const to = [drone.x - from[0], drone.y - from[1], drone.z - from[2]], along = to[0] * d[0] + to[1] * d[1] + to[2] * d[2];
      const miss = Math.hypot(...to.map((v, k) => v - d[k] * along));
      if (along > 0 && along < reach && miss < drone.spec.size * 1.1) { reach = along; struck = drone; }
    }
    const end = from.map((v, k) => v + d[k] * reach);
    bits.push({ line: [muzzle, end], color: weapon.color, life: 0.09, full: 0.09, size: gun ? 0.03 : 0.05 });
    spark(end, struck ? struck.spec.color : 0xffd9a0, struck ? 4 : 3, 3);
    if (struck) { hit = true; damage(struck, weapon.damage * (gun ? 1 : mods.pistol)); }
  }
  if (gun) { sound.noise(700, 0.35, 0.4, 0.4); sound.tone(140, 45, 0.25, 0.3, 'square'); } else { sound.tone(1300, 240, 0.12, 0.12, 'sawtooth'); sound.noise(2600, 0.05, 0.12); }
  if (hit) { pulse('hitMarker', 90); sound.tone(1800, 1500, 0.04, 0.07, 'square'); }
  return true;
}

function damage(drone, amount, source) {
  if (drone.dead) return;
  drone.health -= amount;
  drone.flash = 0.1;
  if (drone.health > 0) return;
  drone.dead = true;
  const { x, y, z, spec } = drone, pan = panTo(x, z);
  score += spec.points;
  if (source !== 'strike') charge(spec.charge);
  spark([x, y, z], spec.color, 18, 7);
  for (let i = 0; i < 7; i++) bits.push({ shard: true, x, y, z, vx: rand(-4, 4), vy: rand(1, 6), vz: rand(-4, 4), turn: rand(-9, 9), life: rand(1, 2), full: 2, color: [1, 1, 1] });
  flashes.push({ x, y, z, color: rgb(spec.color, 4), life: 0.3, full: 0.3, size: 1.6 * spec.size, range: 10 });
  sound.noise(420, 0.5, 0.3, 0.5, 0, pan);
  sound.tone(320, 50, 0.4, 0.18, 'sawtooth', 0, pan);
  if (Math.random() < 0.38 * mods.salvage) loot.push({ type: player.health < 45 ? 'health' : pick(['health', 'pistol', 'pistol', 'scatter']), x, z });
  if (drone === boss) { for (const other of drones) if (other !== boss) damage(other, 1e4); shake = 1.5; white = 0.5; finish(true); }
}

function harm(amount, x, z) {
  if (over || state !== 'playing') return;
  player.health -= amount * mods.armor;
  hurt = 1;
  shake = Math.max(shake, 0.5);
  $('hurt').style.transform = `rotate(${Math.atan2(x - player.x, -(z - player.z)) + player.yaw}rad)`;
  sound.noise(260, 0.25, 0.3);
  if (player.health <= 0) { player.health = 0; finish(false); }
}

function charge(amount) {
  const ready = strike.charge >= strike.maxCharge;
  strike.charge = clamp(strike.charge + amount * mods.uplink, 0, strike.maxCharge);
  if (!ready && strike.charge >= strike.maxCharge) { status('Orbital strike ready. Press R to call it in.'); sound.tone(440, 880, 0.4, 0.1); }
}

function requestOrbitalStrike() {
  if (state !== 'playing' || strike.state !== 'idle') return false;
  if (strike.charge < strike.maxCharge) { status(`Orbital strike at ${Math.round(strike.charge)}%. Destroy drones to charge it.`); return false; }
  const d = aim(), reach = Math.min(trace(eye(), d), 22);
  Object.assign(strike, { charge: 0, state: 'locking', timer: 0.85, x: player.x + d[0] * reach, z: player.z + d[2] * reach });
  status('Coordinates locked. Get clear.');
  for (let i = 0; i < 4; i++) sound.tone(900 + i * 150, 900 + i * 150, 0.08, 0.12, 'square', i * 0.2);
  return true;
}

function impact() {
  const { x, z } = strike;
  Object.assign(strike, { state: 'impact', timer: 0.9 });
  shake = 1.6;
  white = calm ? 0.15 : 0.7;
  flashes.push({ x, y: 1.5, z, color: rgb(0xffdf9e, 9), life: 0.8, full: 0.8, size: 5, range: 22 });
  spark([x, 0.4, z], 0xffb14a, 60, 13);
  for (const drone of [...drones]) { const d = flat(drone, strike); if (d < BLAST) damage(drone, 70 + 190 * (1 - d / BLAST), 'strike'); }
  const d = flat(player, strike);
  if (d < 3.5) harm(30 * (1 - d / 3.5), x, z);
  sound.noise(160, 1.8, 0.7, 0.3);
  sound.tone(90, 28, 1.6, 0.6, 'sawtooth');
}

function spark([x, y, z], color, count, speed) {
  if (bits.length > 500) return;
  for (let i = 0; i < count; i++) { const life = rand(0.2, 0.7); bits.push({ x, y, z, vx: rand(-1, 1) * speed, vy: rand(-0.4, 1) * speed, vz: rand(-1, 1) * speed, life, full: life, size: rand(0.03, 0.08), color: rgb(color, 5) }); }
}

const swap = () => { if (state !== 'playing') return; gun = 1 - gun; kick = 0.8; sound.tone(500, 700, 0.07, 0.06, 'square'); };
const panTo = (x, z) => Math.sin(Math.atan2(x - player.x, -(z - player.z)) + player.yaw);

// ----------------------------------------------------------------- update

function update(dt) {
  time += dt;
  shake = Math.max(0, shake - dt * 2.4);
  hurt = Math.max(0, hurt - dt * 1.8);
  white = Math.max(0, white - dt * 1.3);
  kick = Math.max(0, kick - dt * 6);
  hum(document.hidden || state === 'paused' ? 0 : 0.05);
  for (const list of [bits, flashes]) { for (const item of list) item.life -= dt; }
  bits = bits.filter(bit => bit.life > 0);
  flashes = flashes.filter(flash => flash.life > 0);
  for (const bit of bits) {
    if (bit.line) continue;
    bit.x += bit.vx * dt; bit.y += bit.vy * dt; bit.z += bit.vz * dt; bit.vy -= 11 * dt;
    if (bit.y < 0.05) { bit.y = 0.05; bit.vy *= -0.35; bit.vx *= 0.7; bit.vz *= 0.7; }
  }
  if (strike.state !== 'idle' && (strike.timer -= dt) <= 0) { if (strike.state === 'locking') impact(); else strike.state = 'idle'; }
  const want = boss || wave === 3 ? MOODS.alarm : wave === 2 ? MOODS.blackout : MOODS.steady;
  mood = mood.map((v, i) => v + (want[i] - v) * Math.min(1, dt * 2.5));
  if (over) return;

  walk(dt);
  if (keys.fire || keys.Space) shoot();
  if ((mapTimer -= dt) < 0) { mapTimer = 0.2; mapFrom(player.x, player.z); }
  for (const drone of drones) think(drone, dt);
  const held = drones.length;
  drones = drones.filter(drone => !drone.dead);
  if (held && !drones.length && !over && !boss) { banner('Deck clear'); status('The terminals are open. Recover a log.'); sound.tone(520, 780, 0.4, 0.1); }
  for (const bolt of bolts) {
    bolt.x += bolt.vx * dt; bolt.y += bolt.vy * dt; bolt.z += bolt.vz * dt; bolt.life -= dt;
    if (Math.hypot(bolt.x - player.x, bolt.z - player.z) < 0.42 && Math.abs(bolt.y - 1.2) < 0.9) { bolt.life = 0; harm(bolt.damage, bolt.x - bolt.vx, bolt.z - bolt.vz); }
    else if (!clear(bolt.x, bolt.z, -0.2) && trace([bolt.x, bolt.y, bolt.z], [0, 0, 0.001], 0.2) < 0.1) { bolt.life = 0; spark([bolt.x, bolt.y, bolt.z], bolt.color, 4, 3); }
  }
  bolts = bolts.filter(bolt => bolt.life > 0);
  loot = loot.filter(item => {
    if (Math.hypot(item.x - player.x, item.z - player.z) > 1.2) return true;
    LOOT[item.type].take();
    status(LOOT[item.type].text);
    sound.tone(700, 1100, 0.12, 0.1);
    return false;
  });
  near = terminals.map(t => [t, Math.hypot(t.position.x - player.x, t.position.z - player.z)]).sort((a, b) => a[1] - b[1]).find(([, d]) => d < 2.4)?.[0] ?? null;
}

function walk(dt) {
  const ahead = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), side = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  const length = Math.hypot(ahead, side) || 1, speed = keys.ShiftLeft && ahead > 0 ? 9.2 : 6.4, [s, c] = [Math.sin(player.yaw), Math.cos(player.yaw)];
  const grip = Math.min(1, dt * 11);
  player.vx += (((side * c - ahead * s) / length) * speed - player.vx) * grip;
  player.vz += (((-side * s - ahead * c) / length) * speed - player.vz) * grip;
  if (clear(player.x + player.vx * dt, player.z, 0.5)) player.x += player.vx * dt; else player.vx = 0;
  if (clear(player.x, player.z + player.vz * dt, 0.5)) player.z += player.vz * dt; else player.vz = 0;
  const pace = Math.hypot(player.vx, player.vz), stride = Math.floor(bob / Math.PI);
  bob += pace * dt * 1.5;
  if (Math.floor(bob / Math.PI) !== stride && pace > 2) sound.noise(180, 0.07, 0.09, 1.2);
}

function think(drone, dt) {
  const { spec, type } = drone, dx = player.x - drone.x, dz = player.z - drone.z, distance = Math.hypot(dx, dz) || 0.01;
  drone.born += dt * 1.6;
  drone.flash -= dt;
  if (drone.born < 1) return;
  drone.look = (drone.look ?? 0) - dt;
  if (drone.look < 0) { drone.look = 0.25; drone.sees = distance < 26 && sees([drone.x, drone.y, drone.z], eye()); }
  const [px, pz] = heading(drone.x, drone.z), ux = dx / distance, uz = dz / distance;
  let mx = px, mz = pz, speed = spec.speed;
  if (type === 'scout') {
    // Scouts stop, glow for a moment, then lunge. Sidestep when they flare.
    if (drone.lunge > 0) { drone.lunge -= dt; [mx, mz, speed] = drone.lunge > 0.45 ? [0, 0, 0] : [drone.dx, drone.dz, 14]; if (distance < 1.05 && drone.lunge < 0.45) { harm(10, drone.x, drone.z); drone.lunge = 0; drone.wait = 1.1; } } else if ((drone.wait -= dt) < 0 && drone.sees && distance < 5) { drone.lunge = 0.85; drone.wait = rand(1, 1.8); [drone.dx, drone.dz] = [ux, uz]; sound.tone(500, 1100, 0.35, 0.06, 'square', 0, panTo(drone.x, drone.z)); }
  } else {
    if (drone.sees && distance < (type === 'hunter' ? 11 : 7)) { const back = distance < 5 ? -0.8 : 0.15; [mx, mz] = [ux * back - uz * drone.side, uz * back + ux * drone.side]; }
    if (drone.sees) drone.wait -= dt;
    if (drone.wait < 0) { fire(drone, distance); drone.wait = spec.every * rand(0.85, 1.2) * (type === 'warden' && drone.health < drone.full / 2 ? 0.65 : 1); drone.side = pick([-1, 1]); }
    if (type === 'warden' && drones.length < 4 && Math.random() < dt * 0.4) addDrone('scout');
  }
  for (const other of drones) if (other !== drone) { const ox = drone.x - other.x, oz = drone.z - other.z, gap = Math.hypot(ox, oz) || 0.01, room = spec.size + other.spec.size + 0.3; if (gap < room) { mx += ox / gap * (1 - gap / room) * 2; mz += oz / gap * (1 - gap / room) * 2; } }
  const ease = Math.min(1, dt * (drone.lunge > 0 ? 12 : 4)), margin = Math.min(spec.size, 0.9);
  drone.vx += (mx * speed - drone.vx) * ease;
  drone.vz += (mz * speed - drone.vz) * ease;
  if (clear(drone.x + drone.vx * dt, drone.z, margin * 0.7)) drone.x += drone.vx * dt; else { drone.vx = 0; drone.side *= -1; }
  if (clear(drone.x, drone.z + drone.vz * dt, margin * 0.7)) drone.z += drone.vz * dt; else { drone.vz = 0; drone.side *= -1; }
  drone.y = spec.height + Math.sin(time * 2.7 + drone.phase) * 0.12;
  drone.yaw = Math.atan2(-dx, -dz);
}

function fire(drone, distance) {
  const { spec } = drone, base = Math.atan2(player.x - drone.x, player.z - drone.z), lead = drone.type === 'warden' ? 0 : rand(-0.05, 0.05);
  for (let i = 0; i < spec.bolts; i++) {
    const a = base + lead + (i - (spec.bolts - 1) / 2) * 0.16;
    bolts.push({ x: drone.x + Math.sin(a) * spec.size, y: drone.y, z: drone.z + Math.cos(a) * spec.size, vx: Math.sin(a) * spec.bolt, vz: Math.cos(a) * spec.bolt, vy: (1.25 - drone.y) / distance * spec.bolt, damage: spec.damage, color: spec.color, life: 4 });
  }
  sound.tone(520, 160, 0.22, 0.12, 'square', 0, panTo(drone.x, drone.z));
}

// ----------------------------------------------------------------- drawing

function draw() {
  const menu = state === 'menu', drift = time * 0.06, tremor = calm ? 0 : shake * 0.02;
  const pace = Math.hypot(player.vx, player.vz) / 6.4, sway = calm ? 0 : Math.sin(bob) * 0.03 * pace;
  view.eye = menu ? [15 + Math.sin(drift) * 1.2, 1.7, 9] : [player.x, EYE + Math.abs(sway) * 0.9 - (over && player.health <= 0 ? 0.9 : 0), player.z];
  view.yaw = menu ? Math.sin(drift * 1.7) * 0.22 : player.yaw + rand(-tremor, tremor);
  view.pitch = menu ? 0 : player.pitch + rand(-tremor, tremor) + kick * 0.012;
  view.roll = menu ? 0 : sway * 0.12 + (over && player.health <= 0 ? 0.35 : 0);
  view.fov = (keys.ShiftLeft && pace > 1.2 ? 1.3 : 1.22) + (innerWidth < innerHeight ? 0.35 : 0);
  view.wash = white > 0 ? [1, 0.95, 0.85, white] : [0.7, 0.05, 0.03, hurt * 0.28];
  Object.assign(view, { sky: rgb(0x4f7a7c, 0.5), ground: rgb(0x1b2a2c, 0.8), fog: rgb(0x071416), fogDensity: 0.036, near: 0.03, far: 90, exposure: 1.15, bloom: 0.55, threshold: 1, vignette: 1 });

  const [bright, red, torch] = menu ? MOODS.steady : mood;
  view.sky = view.sky.map(v => v * (0.25 + 0.75 * bright));
  view.ground = view.ground.map(v => v * (0.3 + 0.7 * bright));
  const ahead = aim();
  view.spot = { from: [player.x + Math.cos(player.yaw) * 0.25, EYE - 0.15, player.z - Math.sin(player.yaw) * 0.25], to: [player.x + ahead[0] * 9, EYE + ahead[1] * 9, player.z + ahead[2] * 9], edge: 0.87, color: rgb(0xfff2d8, 2.1 * torch), range: 12 };
  deck.draw((color, i) => {
    // Failing lamps stutter; alarm lamps turn red and pulse along the hall.
    const stutter = calm ? 0 : Math.max(0, Math.sin(time * 1.7 + i * 2.4) * Math.sin(time * 23 + i * 9) - 0.72) * 2.4 * (1 - bright);
    const beat = calm ? 0.6 : 0.3 + 0.7 * Math.max(0, Math.sin(time * 3.2 + i * 0.7)) ** 2;
    return mixColor(color, rgb(0xff3020, 1.5 * beat), red).map(v => v * (bright + stutter));
  });
  for (const { position: { x, z }, facing, done } of terminals) deck.terminal(x, z, facing, done, time);
  for (const { type, x, z } of loot) { const color = rgb(LOOT[type].color); view.draw(parts.pickup, at(x, 0.7 + Math.sin(time * 2.4 + x) * 0.09, z, time * 2), color); view.glow(x, 0.7, z, 0.75, color.map(v => v * 0.25)); }
  for (const drone of drones) drawDrone(drone);
  for (const bolt of bolts) { view.glow(bolt.x, bolt.y, bolt.z, 0.34, rgb(bolt.color, 1.6)); view.glow(bolt.x, bolt.y, bolt.z, 0.12, [3, 3, 3]); }
  for (const bolt of bolts.slice(0, 5)) view.light(bolt.x, bolt.y, bolt.z, rgb(bolt.color, 1.3), 5);
  for (const flash of flashes) { const t = flash.life / flash.full, color = flash.color.map(v => v * t); view.light(flash.x, flash.y, flash.z, color, flash.range); view.glow(flash.x, flash.y, flash.z, flash.size * (1.4 - t * 0.4), color); }
  for (const bit of bits) {
    const t = bit.life / bit.full;
    if (bit.line) view.streak(...bit.line, bit.size, bit.color.map(v => v * t));
    else if (bit.shard) view.draw(parts.shard, at(bit.x, bit.y, bit.z, time * bit.turn, time * bit.turn, 0, Math.min(1, bit.life * 2)));
    else view.streak([bit.x, bit.y, bit.z], [bit.x - bit.vx * 0.03, bit.y - bit.vy * 0.03, bit.z - bit.vz * 0.03], bit.size, bit.color.map(v => v * t));
  }
  if (strike.state !== 'idle') drawStrike();
  if (!menu && !over) drawGun(pace);
  view.render(time);
}

function drawDrone(drone) {
  const { type, spec, x, y, z, yaw, flash, wait, lunge, born } = drone, size = clamp(born) ** 0.5, color = rgb(spec.color);
  // Everything that is about to attack glows first.
  const warn = type === 'scout' ? (lunge > 0.45 ? 1 : 0) : clamp(1 - wait / 0.5) * (drone.sees ? 1 : 0.3);
  const tilt = lunge > 0 && lunge < 0.45 ? -0.5 : -0.12 * Math.hypot(drone.vx, drone.vz) / spec.speed;
  view.draw(parts.drone[type], at(x, y, z, yaw, tilt, 0, size), flash > 0 ? [5, 5, 5] : mixColor([1, 1, 1], color, 0.35), flash > 0 ? 1 : 0);
  view.draw(parts.halo, at(x, y, z, time * 1.3, 0.4 + Math.sin(time * 1.9 + drone.phase) * 0.25, 0, spec.halo * size * (1 + warn * 0.12)), color.map(v => v * (1 + warn * 3)));
  const front = spec.size * 0.8;
  view.glow(x - Math.sin(yaw) * front, y, z - Math.cos(yaw) * front, (0.24 + warn * 0.6) * spec.size, color.map(v => v * (0.8 + warn * 3)));
  if (born < 1) view.streak([x, 0, z], [x, 4, z], 0.5 * (1 - born), color.map(v => v * 3));
  if (type === 'warden' || warn > 0.5) view.light(x, y, z, color.map(v => v * (1 + warn)), 7);
}

function drawStrike() {
  const { x, z, timer } = strike;
  if (strike.state === 'locking') {
    const t = 1 - timer / 0.85;
    for (const r of [BLAST, 3.4 - t * 2.6]) view.draw(parts.halo, at(x, 0.08, z, time, 0, 0, r, 0.4, r), rgb(0xffb14a, 1.6));
    view.streak([x, 0, z], [x, 4, z], 0.06 + t * 0.12, rgb(0xffd28a, 3));
  } else {
    const t = timer / 0.9;
    for (const [width, gain] of [[2.4, 1.2], [0.9, 9]]) view.streak([x, 0, z], [x, 4, z], width * t, rgb(0xffe6b0, gain * t));
    view.draw(parts.halo, at(x, 0.2, z, 0, 0, 0, 1 + (1 - t) * 8, 1.5, 1 + (1 - t) * 8), rgb(0xff8a4a, 2.5 * t));
  }
}

function drawGun(pace) {
  // Place the weapon in camera space, then rotate it into the world.
  const sway = calm ? 0 : Math.sin(bob) * 0.012 * pace, drop = strike.state === 'locking' ? 0.03 : 0;
  const local = [0.24 + sway, -0.2 - Math.abs(sway) - kick * 0.01 - drop, -0.42 + kick * 0.07], d = aim(), right = [Math.cos(player.yaw), 0, -Math.sin(player.yaw)];
  const up = [right[1] * -d[2] - right[2] * -d[1], right[2] * -d[0] - right[0] * -d[2], right[0] * -d[1] - right[1] * -d[0]].map(v => -v);
  const spot = view.eye.map((v, i) => v + right[i] * local[0] + up[i] * local[1] - d[i] * local[2]);
  view.draw(parts.guns[gun], at(...spot, view.yaw + 0.03, view.pitch + kick * 0.16, sway, 0.82));
}

// --------------------------------------------------------------------- hud

const shown = {};
const set = (id, value) => { if (shown[id] !== value) { shown[id] = value; $(id).textContent = value; } };
const timers = {};
function pulse(id, ms) { $(id).dataset.on = ''; clearTimeout(timers[id]); timers[id] = setTimeout(() => delete $(id).dataset.on, ms); }
const status = text => { set('status', text); pulse('status', 3600); };
const banner = text => { set('banner', text); delete $('banner').dataset.on; void $('banner').offsetWidth; pulse('banner', 2200); };

const radar = $('radar').getContext('2d');
function drawHud() {
  const weapon = weapons[gun], health = Math.ceil(player.health);
  set('health', health);
  set('ammo', weapon.ammo);
  set('ammoMax', `/ ${weapon.max}`);
  set('weapon', weapon.name);
  set('score', score.toLocaleString());
  set('hostiles', boss ? `Escorts: ${Math.max(0, drones.length - 1)}` : drones.length ? `Wave ${wave}: ${drones.length} left` : 'Deck clear. Recover a log');
  set('objective', boss ? 'Destroy PROMETHEUS' : `Station logs ${logs()} of ${LOGS}`);
  set('strikeText', strike.state === 'locking' ? 'Incoming' : strike.charge >= 100 ? 'Strike ready' : 'Orbital strike');
  $('healthBar').style.width = `${health}%`;
  $('strikeBar').style.width = `${strike.charge}%`;
  document.body.toggleAttribute('data-critical', health <= 28);
  document.body.toggleAttribute('data-ready', strike.charge >= 100);
  $('prompt').hidden = !near;
  if (near) set('prompt', !near.done && drones.length ? 'Sealed until the deck is clear' : `${touch ? 'Tap Use' : 'Press E'} to ${near.done ? 'read the log again' : 'recover the station log'}`);
  $('hurt').style.opacity = hurt;
  $('boss').hidden = !boss || boss.dead;
  if (boss) $('bossBar').style.width = `${clamp(boss.health / boss.full) * 100}%`;
  $('cross').style.setProperty('--gap', `${5 + weapon.spread * 260 + kick * 9}px`);

  radar.setTransform(2, 0, 0, 2, 140, 140);
  radar.clearRect(-70, -70, 140, 140);
  radar.rotate(player.yaw);
  const dot = (x, z, color, size) => { const dx = (x - player.x) * 2.5, dz = (z - player.z) * 2.5, d = Math.hypot(dx, dz), k = d > 62 ? 62 / d : 1; radar.fillStyle = color; radar.beginPath(); radar.arc(dx * k, dz * k, size, 0, 7); radar.fill(); };
  for (const t of terminals) if (!t.done) dot(t.position.x, t.position.z, '#ffc163', 4);
  for (const drone of drones) dot(drone.x, drone.z, `#${drone.spec.color.toString(16).padStart(6, '0')}`, 2.5 + drone.spec.size * 1.4);
}

// ------------------------------------------------------------------- input

const lock = () => { if (!touch) try { $('view').requestPointerLock?.()?.catch?.(() => {}); } catch { /* optional */ } };
function pauseGame() { if (state === 'playing' && !over) setState('paused'); }
function togglePause() { if (state === 'paused') setState('playing'); else pauseGame(); }

document.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.target.matches?.('input')) return;
  if (state === 'playing' && !['Tab', 'F5', 'F12'].includes(event.code)) event.preventDefault();
  if (state === 'playing') keys[event.code] = true;
  if (event.repeat) return;
  if (event.code === 'KeyP') togglePause();
  else if (state === 'terminal' && /^Digit[12]$/.test(event.code)) $('upgrades').children[event.code.at(-1) - 1]?.click();
  else if (event.code === 'Escape' && state === 'terminal' && !$('closeBtn').hidden) closeTerminal();
  else if (state !== 'playing') return;
  else if (event.code === 'KeyR') requestOrbitalStrike();
  else if (event.code === 'KeyQ' || (event.code === 'Digit1' && gun) || (event.code === 'Digit2' && !gun)) swap();
  else if (event.code === 'KeyE' && near) openTerminal(near);
});
document.addEventListener('keyup', event => { keys[event.code] = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
addEventListener('blur', pauseGame);

const turnBy = (dx, dy, rate) => { player.yaw -= dx * rate * look; player.pitch = clamp(player.pitch - dy * rate * look, -1.45, 1.45); };
let locked = false, drag = null;
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === $('view'); if (was && !locked) pauseGame(); });
document.addEventListener('mousemove', event => { if (locked && state === 'playing') turnBy(event.movementX, event.movementY, LOOK.mouse); });
$('view').addEventListener('pointerdown', event => {
  if (state !== 'playing') return;
  if (event.pointerType === 'touch') { drag = { id: event.pointerId, x: event.clientX, y: event.clientY }; $('view').setPointerCapture(event.pointerId); } else if (!locked) lock(); else if (event.button === 2) requestOrbitalStrike(); else keys.fire = true;
});
$('view').addEventListener('pointermove', event => { if (drag?.id !== event.pointerId) return; turnBy(event.clientX - drag.x, event.clientY - drag.y, LOOK.touch); drag.x = event.clientX; drag.y = event.clientY; });
addEventListener('pointerup', event => { if (event.pointerType !== 'touch') keys.fire = false; if (drag?.id === event.pointerId) drag = null; });
addEventListener('wheel', event => { if (state === 'playing' && Math.abs(event.deltaY) > 20 && performance.now() - lastShot > 150 && !timers.wheel) { swap(); timers.wheel = setTimeout(() => { timers.wheel = 0; }, 250); } }, { passive: true });
document.addEventListener('contextmenu', event => event.preventDefault());

for (const button of document.querySelectorAll('[data-hold]')) {
  button.onpointerdown = event => { event.preventDefault(); button.setPointerCapture(event.pointerId); keys[button.dataset.hold] = true; button.dataset.on = ''; };
  button.onpointerup = button.onpointercancel = () => { keys[button.dataset.hold] = false; delete button.dataset.on; };
}
$('useBtn').onclick = () => near && openTerminal(near);
$('swapBtn').onclick = swap;
$('strikeBtn').onclick = requestOrbitalStrike;
$('startBtn').onclick = $('againBtn').onclick = startGame;
$('resumeBtn').onclick = togglePause;
$('closeBtn').onclick = closeTerminal;
$('muteBtn').onclick = () => { $('muteBtn').textContent = sound.toggle() ? 'Sound off' : 'Sound on'; };
$('muteBtn').textContent = sound.muted ? 'Sound off' : 'Sound on';
$('look').value = look;
$('look').oninput = () => { look = Number($('look').value); store.set('orbital-strike:look', look); $('lookValue').textContent = `${look.toFixed(1)}×`; };
$('look').oninput();

let before = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - before) / 1000 || 0);
  before = now;
  if (state === 'playing') { update(dt); drawHud(); } else if (state === 'menu') time += dt;
  if (state !== 'paused' && state !== 'terminal') draw();
}
requestAnimationFrame(frame);

window.game = {
  view, player, weapons, strike, spawnWave, set wave(value) { wave = value; }, get mods() { return mods; }, terminals, shoot, swap, update, requestOrbitalStrike, closeTerminal, addDrone, mapFrom, wakeWarden, harm,
  get gameState() { return state; }, get currentWeapon() { return gun; }, get drones() { return drones; }, get boss() { return boss; }, get wave() { return wave; }, get score() { return score; },
  get lastShot() { return lastShot; }, set lastShot(value) { lastShot = value; },
};
