// Beacon: you keep the last lighthouse. Aim the lamp, name the ship, flash its signal.
//
// Bearings are clockwise from north, which is straight ahead at the start.
import { at, ball, box, createView, mixColor, rgb, sheet, torus, tube } from '../shared/gl.mjs';
import { createSound, store } from '../shared/sound.js';
import { FLEET, LIGHTS, MAST, buildFleet } from './fleet.mjs';
import { SEA, SEA_VERTEX, SKY, swell } from './sea.mjs';

const TAU = Math.PI * 2, HORIZON = 430, ROCKS = 52, ADRIFT = 215, LAMP = 33, LIVES = 5;
const $ = id => document.getElementById(id);
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const turn = (a, b) => ((((b - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ------------------------------------------------------------------ world

const view = createView($('c'));
const sound = createSound();
const fleet = buildFleet(view);
const sky = view.shader(SKY), water = view.shader(SEA, SEA_VERTEX), sea = view.mesh([[sheet(3000, 110)]]);
const white = rgb(0xd9dde0), iron = rgb(0x20262e), red = rgb(0x9e2f27);

const tower = view.mesh([
  [tube(5.6, 5, 5, 24), at(0, 24, 0), white], [tube(7.4, 5.6, 17, 24), at(0, 13, 0), white],
  ...[[8.5, 7.5], [17, 6.4]].map(([y, r]) => [tube(r + 0.12, r - 0.4, 3.6, 24), at(0, y, 0), red]),
  [tube(7.6, 7.6, 0.8, 24), at(0, 27, 0), iron], [tube(4.4, 4.4, 1.4, 16), at(0, 28, 0), iron],
  [torus(7.3, 0.07, 40, 5), at(0, 29.6, 0), iron], [torus(7.3, 0.05, 40, 5), at(0, 28.6, 0), iron],
  ...Array.from({ length: 20 }, (_, i) => [box(0.1, 2.4, 0.1), at(Math.cos(i / 20 * TAU) * 7.3, 28.5, Math.sin(i / 20 * TAU) * 7.3), iron]),
  ...[6, 14].map((y, i) => [box(1.5, 2.4, 0.4), at(0, y + 1, 7.1 - i * 0.75), rgb(0xffcf80), { glow: 4 }]),
]);
// The lantern roof is left out while you stand under it.
const roof = view.mesh([[tube(5.6, 0.6, 4.2, 16), at(0, 37.2, 0), iron], [ball(0.8), at(0, 39.8, 0), iron], ...Array.from({ length: 8 }, (_, i) => [box(0.16, 7, 0.16), at(Math.cos(i / 8 * TAU) * 4.3, 32, Math.sin(i / 8 * TAU) * 4.3), iron])]);

function rock(size, seed) {
  const jag = i => 0.75 + 0.45 * Math.abs(Math.sin(i * 12.9898 + seed * 78.233));
  const base = tube(size, size * 0.45, size * 0.9, 7);
  for (let i = 0; i < base.length; i += 6) { const k = Math.round(Math.atan2(base[i + 2], base[i]) * 3) + Math.sign(base[i + 1]) * 5; base[i] *= jag(k); base[i + 2] *= jag(k); base[i + 1] *= jag(k + 2); }
  return base;
}
const rocks = view.mesh([
  [rock(21, 1), at(0, 1, 0), rgb(0x2a2e33)], [rock(15, 2), at(9, 0, 7), rgb(0x24282d)], [rock(13, 3), at(-11, -1, -6), rgb(0x2e3237)],
  ...Array.from({ length: 22 }, (_, i) => { const a = i / 22 * TAU + Math.sin(i * 7) * 0.12, d = 38 + 9 * Math.sin(i * 3.7); return [rock(3.5 + 2 * Math.abs(Math.sin(i * 5)), i), at(Math.cos(a) * d, 0.4, Math.sin(a) * d, i), rgb(0x1f2327)]; }),
]);

// ------------------------------------------------------------------- game

/** Each dawn offers two of these, and each can be fitted once. */
const UPGRADES = [
  ['Wider lens', 'The beam covers a third more sea', () => { light.beam *= 1.33; }],
  ['Oiled bearings', 'The lamp turns half again as fast', () => { light.turn *= 1.5; }],
  ['Twin foghorns', 'The horn is ready twice as often', () => { light.horn *= 2; }],
  ['Bell buoys', 'The chart always shows every ship', () => { light.bells = true; }],
  ['Reef marker', 'One ship each night steers clear by herself', () => { light.marker = 1; }],
  ['Trained crews', 'Lifeboats row home slowly without your light', () => { light.crews = true; }],
];
const plainLight = () => ({ beam: 0.13, turn: 1.5, horn: 1 / 24, bells: false, marker: 0, crews: false });

let mode = 'title', time = 0, modeTime = 0, night = 1, score = 0, streak = 0, wrecks = 0, home = 0, sent = 0, quota = 0, nextShip = 0;
let bearing = 0, spin = 0, steer = 0, drag = null, horn = 1, hush = 0, dawn = 0, flash = 0, thunder = 0, flare = null, flareTime = 0, shake = 0, target = null;
let light = plainLight(), offers = [], markers = 0, reach = 330;
let ships = [], boats = [], sparks = [], surf = () => {}, wind = () => {};
const weather = { fog: 0.0016, cloud: 0.2, rough: 0.9, rain: 0, aurora: 0.3 };
const FORECASTS = [
  { name: 'Clear skies', fog: 0.0015, cloud: 0.15, rough: 0.8, rain: 0, aurora: 0.25 },
  { name: 'Northern lights', fog: 0.0014, cloud: 0.1, rough: 0.9, rain: 0, aurora: 1 },
  { name: 'Heavy weather', fog: 0.0019, cloud: 0.95, rough: 2, rain: 1, aurora: 0 },
  { name: 'Fog', fog: 0.0031, cloud: 0.6, rough: 0.6, rain: 0, aurora: 0 },
  { name: 'Storm and fog', fog: 0.0025, cloud: 1, rough: 2.3, rain: 1, aurora: 0 },
];
const forecast = n => FORECASTS[(n - 1) % 5];
const PITCH = { green: 523, red: 330, white: 784 };
const known = () => Object.entries(FLEET).filter(([, ship]) => ship.from <= night);
const place = (b, d) => [Math.sin(b) * d, -Math.cos(b) * d];

function begin() {
  sound.unlock();
  surf = sound.bed(420, 0.4);
  wind = sound.bed(900, 1.4);
  score = streak = wrecks = 0;
  bearing = spin = 0;
  ships = [];
  boats = [];
  light = plainLight();
  offers = UPGRADES.slice();
  $('title').hidden = $('over').hidden = true;
  startNight(1);
}

function startNight(n) {
  night = n;
  quota = 4 + n * 2;
  sent = home = 0;
  nextShip = 2.5;
  horn = 1;
  markers = light.marker;
  $('dawn').hidden = true;
  setMode('watch');
  document.body.dataset.playing = '';
  const fresh = Object.entries(FLEET).filter(([, ship]) => ship.from === n);
  const card = $('card');
  card.replaceChildren(el('h2', '', `Night ${n}`), el('p', '', forecast(n).name + (fresh.length ? '. New in the codebook:' : '')));
  for (const [type] of fresh) card.append(entry(type));
  card.hidden = false;
  setTimeout(() => { card.hidden = true; }, 5200);
  $('book').replaceChildren(...known().map(([type]) => entry(type)));
  hud();
}

function setMode(next) { mode = next; modeTime = 0; }

function spawn(type = known()[Math.floor(Math.random() * known().length)][0], b = rand(0, TAU)) {
  const spec = FLEET[type];
  // Keep new arrivals apart, so two ships never share the beam at first.
  for (let i = 0; i < 12 && ships.some(s => Math.abs(turn(s.bearing, b)) < 0.35); i++) b = rand(0, TAU);
  const ship = { type, spec, bearing: b, distance: HORIZON, lean: rand(0.6, 1) * (Math.random() < 0.5 ? -1 : 1), speed: spec.speed * (1 + night * 0.04), done: 0, lit: 0, heard: 6, state: 'inbound', age: 0, reply: 0, born: time, seen: null };
  ships.push(ship);
  const pan = Math.sin(turn(bearing, b));
  sound.tone(type === 'fishing' ? 196 : 104, type === 'fishing' ? 190 : 99, 1.3, 0.09, 'sawtooth', 0, pan);
  return ship;
}

/** The ship nearest the middle of the beam, if any. */
function aimed() {
  let best = null, nearest = Infinity;
  for (const ship of ships) {
    if (ship.state !== 'inbound') continue;
    const off = Math.abs(turn(bearing, ship.bearing)), room = light.beam + ship.spec.size / ship.distance * 0.6;
    if (off < room && off < nearest) { nearest = off; best = ship; }
  }
  return best;
}

function signal(lamp) {
  if (mode !== 'watch') return;
  flare = lamp;
  flareTime = 0.24;
  sound.tone(PITCH[lamp], PITCH[lamp], 0.2, 0.14, 'triangle');
  const button = document.querySelector(`[data-light="${lamp}"]`);
  button.dataset.on = '';
  setTimeout(() => delete button.dataset.on, 160);
  const ship = target = aimed();
  if (!ship) { note('No ship in the beam'); return; }
  if (lamp !== ship.spec.code[ship.done]) {
    ship.done = 0;
    streak = 0;
    note('Wrong light. Check the codebook');
    sound.tone(160, 110, 0.35, 0.12, 'square');
    hud();
    return;
  }
  if (++ship.done < ship.spec.code.length) return;
  ship.state = 'safe';
  ship.age = 0;
  ship.reply = 1.2;
  home++;
  streak++;
  const gain = Math.round((60 + ship.distance * 0.35) / 10) * 10 * Math.min(streak, 5);
  score += gain;
  note(`${ship.spec.name} turned away safely  +${gain}`, true);
  [523, 659, 784].forEach((f, i) => sound.tone(f, f, 0.35, 0.1, 'sine', i * 0.09));
  hud();
}

function blowHorn() {
  if (mode !== 'watch' || horn < 1) return;
  horn = 0;
  hush = 4;
  shake = 0.5;
  sound.tone(87, 82, 2.2, 0.3, 'sawtooth');
  sound.tone(58, 55, 2.4, 0.3, 'square');
  note('The foghorn holds every ship for a moment', true);
}

/** Every dawn that has something left to fit offers a choice, and waits for it. */
function offer() {
  const pair = [];
  while (pair.length < 2 && offers.length) pair.push(offers.splice(Math.floor(Math.random() * offers.length), 1)[0]);
  if (!pair.length) return;
  $('dawn').replaceChildren(el('h2', '', 'Dawn'), el('p', '', `${home} of ${quota} crews came home. The supply boat brings one of these:`), ...pair.map(([name, text, fit], i) => {
    const button = el('button');
    button.append(el('b', '', name), el('span', '', text));
    button.onclick = () => {
      fit();
      offers.push(...pair.filter((_, k) => k !== i)); // the one you left comes back
      sound.tone(523, 1046, 0.4, 0.1, 'sine');
      startNight(night + 1);
    };
    return button;
  }));
  $('dawn').hidden = false;
}

/** A crew rows toward the tower while the lamp shows them the way, and drifts out to sea while it doesn't. */
function row(boat, dt) {
  boat.age += dt;
  boat.lit += ((Math.abs(turn(bearing, boat.bearing)) < light.beam + 0.03 ? 1 : 0) - boat.lit) * Math.min(1, dt * 6);
  boat.distance += (boat.lit > 0.5 ? -10 : light.crews ? -3 : 3) * dt;
  if (boat.distance < ROCKS - 6) {
    boat.done = true;
    home++;
    score += 100;
    note(`The ${boat.name} crew is ashore  +100`, true);
    [392, 523, 659].forEach((f, i) => sound.tone(f, f, 0.35, 0.1, 'sine', i * 0.09));
    hud();
  } else if (boat.distance > ADRIFT) {
    boat.done = true;
    note('A lifeboat drifted out of sight');
    sound.tone(196, 130, 0.9, 0.1, 'sine');
  }
}

function wreck(ship) {
  ship.state = 'wrecked';
  ship.age = 0;
  wrecks++;
  streak = 0;
  shake = 1;
  const pan = Math.sin(turn(bearing, ship.bearing));
  sound.noise(300, 1.4, 0.4, 0.5, 0, pan);
  sound.tone(110, 40, 1.2, 0.25, 'sawtooth', 0, pan);
  const [x, z] = place(ship.bearing, ship.distance);
  for (let i = 0; i < 46; i++) sparks.push({ x, y: 4, z, vx: rand(-9, 9), vy: rand(6, 24), vz: rand(-9, 9), life: rand(0.6, 2), size: rand(0.5, 1.6) });
  hud();
  if (wrecks < LIVES) {
    boats.push({ name: ship.spec.name.toLowerCase(), bearing: ship.bearing + rand(0.12, 0.2) * Math.sign(ship.lean || 1), distance: 135, age: 0, lit: 0 });
    note(`${ship.spec.name} lost. Hold the light on her lifeboat`);
    return;
  }
  setMode('over');
  delete document.body.dataset.playing;
  const best = Math.max(score, Number(store.get('beacon:best')) || 0);
  store.set('beacon:best', best);
  $('overText').textContent = `You kept the light for ${night === 1 ? 'one night' : `${night} nights`} and scored ${score.toLocaleString()}. Best watch: ${best.toLocaleString()}.`;
  $('over').hidden = false;
  $('again').focus();
}

function update(dt) {
  time += dt;
  modeTime += dt;
  const watching = mode === 'watch';
  // The lens is heavy: it takes a moment to start and to stop.
  const push = watching ? steer * light.turn : 0;
  spin += (push - spin) * Math.min(1, dt * 5);
  if (mode === 'title' || mode === 'over') bearing += dt * 0.35;
  else if (!drag) bearing += spin * dt;
  else { const step = drag.want * Math.min(1, dt * 14); bearing += step; drag.want -= step; }
  bearing = ((bearing % TAU) + TAU) % TAU;

  for (const key in weather) weather[key] += (forecast(night)[key] - weather[key]) * Math.min(1, dt * 0.5);
  dawn += ((mode === 'dawn' ? 1 : 0) - dawn) * Math.min(1, dt * (mode === 'dawn' ? 0.9 : 1.6));
  flash = Math.max(0, flash - dt * 2.6);
  if (weather.rain > 0.6 && (thunder -= dt) < 0) { thunder = rand(5, 13); flash = 1; sound.noise(120, 2.6, 0.35, 0.3, rand(0.3, 1.2)); }
  hush = Math.max(0, hush - dt);
  horn = Math.min(1, horn + dt * light.horn);
  flareTime -= dt;
  shake = Math.max(0, shake - dt * 1.2);
  surf(document.hidden ? 0 : 0.05 + weather.rough * 0.025, 0.8);
  wind(document.hidden ? 0 : weather.rain * 0.05, 1 + Math.sin(time * 0.4) * 0.2);

  target = watching ? aimed() : null;
  for (const ship of ships) {
    ship.age += dt;
    ship.reply = Math.max(0, ship.reply - dt);
    ship.heard = Math.max(0, ship.heard - dt);
    ship.lit += ((Math.abs(turn(bearing, ship.bearing)) < light.beam + ship.spec.size / ship.distance * 0.5 ? 1 : 0) - ship.lit) * Math.min(1, dt * 6);
    if (ship.state === 'inbound') {
      if (ship.lit > 0.5 || flash > 0.6 || light.bells) ship.seen = { bearing: ship.bearing, distance: ship.distance, at: time };
      if (!watching) continue;
      const lean = ship.lean * clamp(ship.distance / 330, 0.15, 1), pace = ship.speed * (hush ? 0.08 : 1) * dt;
      ship.distance -= Math.cos(lean) * pace;
      ship.bearing += Math.sin(lean) * pace / ship.distance;
      if (ship.distance > ROCKS + ship.spec.size * 0.3) continue;
      if (!markers) { wreck(ship); continue; }
      markers--;
      home++;
      Object.assign(ship, { state: 'safe', age: 0 });
      note(`${ship.spec.name} steered clear of the reef marker`, true);
      hud();
    } else if (ship.state === 'safe') ship.distance += ship.speed * dt * 2.2 * clamp(ship.age - 0.6);
  }
  ships = ships.filter(ship => !(ship.state === 'safe' && ship.age > 11) && !(ship.state === 'wrecked' && ship.age > 9));
  sparks = sparks.filter(s => (s.life -= dt) > 0);
  for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vy -= 14 * dt; }

  if (watching) {
    for (const boat of boats) row(boat, dt);
    boats = boats.filter(boat => !boat.done);
    // The lamp, and your eye with it, dips onto a lifeboat in its path.
    const boat = boats.find(b => b.lit > 0.2);
    reach += ((boat ? boat.distance : 330) - reach) * Math.min(1, dt * 4);
    const inbound = ships.filter(ship => ship.state === 'inbound').length;
    nextShip = Math.min(nextShip, inbound ? Infinity : 3) - dt;
    if (sent < quota && nextShip < 0) { spawn(); sent++; nextShip = Math.max(5, 13 - night * 1.3) * rand(0.8, 1.2); }
    if (sent === quota && !inbound && !boats.length && wrecks < LIVES) {
      setMode('dawn');
      if (wrecks && home === quota) { wrecks--; note('Every crew came home. One wreck repaired', true); }
      score += home * 50;
      hud();
      offer();
    }
  } else if (mode === 'dawn' && modeTime > 5 && $('dawn').hidden) startNight(night + 1);
}

// ----------------------------------------------------------------- drawing

const NIGHT_FOG = rgb(0x14233a), DAWN_FOG = rgb(0xe0a47c), MOON = [0.42, 0.3, -0.86].map(v => v / Math.hypot(0.42, 0.3, 0.86));

function draw() {
  // The title circles the tower; starting a watch flies the camera up into the lantern.
  const outside = mode === 'title' || mode === 'over';
  const climb = outside ? 0 : night === 1 && mode === 'watch' ? smooth(modeTime / 2.4) : 1;
  const orbit = time * 0.05 + 0.6, wide = view.gl.canvas.clientWidth > 800;
  const far = [Math.sin(orbit) * 92, 25, Math.cos(orbit) * 92];
  view.eye = far.map((v, i) => v + ([0, 31.4, 0][i] - v) * climb);
  view.yaw = outside || climb < 1 ? orbit + turn(orbit, -bearing) * climb - (1 - climb) * (wide ? -0.3 : 0) : -bearing;
  view.pitch = -(0.075 + (330 - reach) / 2000) * climb + 0.02 * (1 - climb);
  view.roll = calm ? 0 : (Math.random() - 0.5) * shake * 0.012 - spin * 0.012 * climb;
  view.fov = (innerWidth < innerHeight ? 1.15 : 0.92) - (target ? 0.05 : 0);
  view.near = 0.4;
  view.far = 2600;

  // The aurora is bright enough to show a ship's outline without the lamp.
  const glow = weather.aurora * (1 - dawn);
  const color = flareTime > 0 ? LIGHTS[flare] : rgb(0xffe7b0, 1.5), pulse = flareTime > 0 ? 1.8 : 1;
  const [bx, bz] = place(bearing, 1);
  view.spot = { from: [0, LAMP, 0], to: [bx * reach, 0, bz * reach], edge: Math.cos(light.beam * 1.15), color: color.map(v => v * 1.15 * pulse * (1 - dawn * 0.8)), range: 240 };
  view.sunDir = dawn > 0.5 ? [0.35, 0.25, -1] : MOON;
  view.sun = mixColor(rgb(0x7f97c9, 0.5 - weather.cloud * 0.3), rgb(0xffb27a, 1.6), dawn).map(v => v + flash * 0.9);
  view.sky = mixColor(rgb(0x33486b, 0.75), rgb(0xa9b6cc, 0.9), dawn).map((v, i) => v + flash * 0.4 + glow * [0.05, 0.3, 0.17][i]);
  view.ground = mixColor(rgb(0x0a121c), rgb(0x57483f), dawn);
  view.fog = mixColor(NIGHT_FOG, DAWN_FOG, dawn).map(v => v * (1 - weather.cloud * 0.3 * (1 - dawn)) + flash * 0.12);
  view.fogDensity = weather.fog * (1 - dawn * 0.45);
  Object.assign(view, { exposure: 1.25 - dawn * 0.55, bloom: 0.75, threshold: 0.75, vignette: 0.75 });

  const air = { uDawn: dawn, uFlash: flash, uCloud: weather.cloud, uMoon: MOON, uRough: weather.rough, uAurora: glow };
  view.paint(water, air, sea);
  view.paint(sky, air);
  view.draw(rocks, at(0, 0, 0));
  view.draw(tower, at(0, 0, 0));
  if (climb < 0.9) view.draw(roof, at(0, 0, 0));
  view.light(0, LAMP, 0, color.map(v => v * 10), 46);
  if (climb < 1) view.glow(0, LAMP, 0, 17, color.map(v => v * (1 - climb)));
  // The shaft is a chain of soft lights that widens with distance, denser in fog.
  const haze = (0.012 + weather.fog * 10) * (1 - dawn);
  for (let i = 1; i <= 30; i++) { const d = 8 + i * i * 0.42; view.glow(bx * d, LAMP - d * 0.1, bz * d, 1.6 + d * light.beam * 1.5, color.map(v => v * haze * (climb < 1 ? 1.6 : 0.45) * (1 - i / 34))); }

  for (const ship of ships) drawShip(ship);
  for (const boat of boats) drawBoat(boat);
  for (const s of sparks) view.glow(s.x, s.y, s.z, s.size, rgb(0xff8a3c, s.life * 2));
  if (weather.rain > 0.05) for (let i = 0; i < 420 * weather.rain; i++) {
    const a = i * 2.399, d = 6 + (i * 7.3) % 46, y = 56 - ((time * 46 + i * 13.7) % 50), x = view.eye[0] + Math.sin(a) * d, z = view.eye[2] + Math.cos(a) * d;
    view.streak([x, y, z], [x + 0.5, y - 2.2, z], 0.03, rgb(0x9fb6d6, 0.3 + flash));
  }
  view.render(time);
}

function drawBoat({ bearing: b, distance, age, lit }) {
  const [x, z] = place(b, distance), y = swell(x, z, time, weather.rough) - 0.4, pull = lit > 0.5 ? Math.sin(time * 5) : 0;
  view.draw(fleet.lifeboat, at(x, y, z, Math.PI - b, pull * 0.05, Math.sin(time * 1.3 + b * 9) * 0.08 * weather.rough, 1.25));
  for (const side of [-1, 1]) view.streak([x + Math.cos(b) * side * 2.6, y + 3, z + Math.sin(b) * side * 2.6], [x + Math.cos(b) * side * 9 + Math.sin(b) * pull * 3, y + 0.6, z + Math.sin(b) * side * 9 - Math.cos(b) * pull * 3], 0.3, rgb(0xc99a5c, 0.5 + lit));
  // They burn a flare so you can find them.
  const burn = 0.7 + 0.3 * Math.sin(age * 17) * Math.sin(age * 11);
  view.glow(x, y + 9, z, 5, rgb(0xff5a2a, 1.6 * burn));
  view.light(x, y + 9, z, rgb(0xff6a30, 26 * burn), 46);
}

function drawShip(ship) {
  const { spec, state, age } = ship, [x, z] = place(ship.bearing, ship.distance);
  const lean = ship.lean * clamp(ship.distance / 330, 0.15, 1), sink = state === 'wrecked' ? smooth(age / 8) : 0;
  const y = swell(x, z, time, weather.rough) - 1 - sink * 26, away = state === 'safe' ? smooth(age / 3) * Math.PI * Math.sign(ship.lean || 1) : 0;
  const yaw = Math.PI - ship.bearing - lean - away;
  const pitch = (swell(x, z + 6, time, weather.rough) - swell(x, z - 6, time, weather.rough)) * 0.05 + sink * 0.5, roll = Math.sin(time * 0.9 + ship.bearing * 9) * 0.03 * weather.rough + sink * 0.7;
  const fade = clamp((time - ship.born) / 2);
  view.draw(fleet[ship.type], at(x, y, z, yaw, pitch, roll), [fade, fade, fade]);
  const mast = MAST[ship.type], dim = fade * (1 - sink);
  view.glow(x, y + mast, z, 1.7, rgb(ship.type === 'pirate' ? 0xff4a30 : 0xfff0cf, 1.5 * dim));
  if (ship.reply > 0) view.glow(x, y + mast, z, 9, LIGHTS[spec.code[Math.floor((1.2 - ship.reply) / 0.4) % spec.code.length]].map(v => v * ((ship.reply * 5) % 2 > 1 ? 1.4 : 0.1)));
  if (sink) view.light(x, y + 12, z, rgb(0xff7a30, 60 * (1 - sink)), 90);
}

// --------------------------------------------------------------------- hud

const el = (tag, className = '', text = '') => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };

function entry(type) {
  const { name, code, outline } = FLEET[type], row = el('div', 'entry');
  row.innerHTML = `<svg viewBox="-38 -26 76 38" aria-hidden="true"><polygon points="${outline.join(' ')}"/></svg>`;
  const lamps = el('span', 'lamps');
  lamps.setAttribute('aria-label', code.join(', '));
  lamps.append(...code.map(light => el('i', light)));
  row.append(el('span', '', name), lamps);
  return row;
}

let noteTimer;
function note(text, good = false) {
  $('note').textContent = text;
  $('note').dataset.good = good;
  $('note').hidden = false;
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => { $('note').hidden = true; }, 2600);
}

function hud() {
  $('night').textContent = night;
  $('home').textContent = `${home}/${quota}`;
  $('score').textContent = score.toLocaleString();
  $('streak').textContent = streak > 1 ? `×${Math.min(streak, 5)}` : '';
  $('lives').replaceChildren(...Array.from({ length: LIVES }, (_, i) => el('i', i < LIVES - wrecks ? 'on' : '')));
  $('lives').setAttribute('aria-label', `${LIVES - wrecks} of ${LIVES} wrecks left`);
}

const chart = $('chart').getContext('2d');
function drawChart() {
  const c = chart, R = 96, scale = 88 / HORIZON;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, 192, 192);
  c.translate(R, R);
  c.fillStyle = '#0c1a26e0';
  c.beginPath(); c.arc(0, 0, 92, 0, TAU); c.fill();
  c.strokeStyle = '#6f8ba033';
  for (const r of [0.33, 0.66, 1]) { c.beginPath(); c.arc(0, 0, 88 * r, 0, TAU); c.stroke(); }
  c.fillStyle = '#ffe7b055';
  c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 88, bearing - Math.PI / 2 - light.beam, bearing - Math.PI / 2 + light.beam); c.fill();
  c.fillStyle = '#8b5a45';
  c.beginPath(); c.arc(0, 0, ROCKS * scale, 0, TAU); c.fill();
  c.fillStyle = '#ffe7b0';
  c.beginPath(); c.arc(0, 0, 3, 0, TAU); c.fill();
  for (const boat of boats) {
    const [x, z] = place(boat.bearing, boat.distance * scale);
    c.strokeStyle = '#ff7a3c';
    c.lineWidth = 2.5;
    c.beginPath(); c.arc(x, z, 5 + (time * 6) % 5, 0, TAU); c.stroke();
    c.lineWidth = 1;
  }
  for (const ship of ships) {
    if (ship.state !== 'inbound') continue;
    if (ship.seen) {
      const [x, z] = place(ship.seen.bearing, ship.seen.distance * scale), old = time - ship.seen.at;
      c.fillStyle = ship.distance < 150 ? '#ff7a5c' : '#dff3ff';
      c.globalAlpha = clamp(1.1 - old * 0.04, 0.35, 1);
      c.beginPath(); c.arc(x, z, 4, 0, TAU); c.fill();
      c.globalAlpha = 1;
    } else if (ship.heard > 0 || ship.distance < 230) {
      // A horn in the dark: you know the direction, not the distance.
      const a = ship.bearing - Math.PI / 2;
      c.strokeStyle = `rgba(255,196,92,${0.4 + 0.6 * Math.abs(Math.sin(time * 4))})`;
      c.lineWidth = 4;
      c.beginPath(); c.arc(0, 0, 86, a - 0.16, a + 0.16); c.stroke();
      c.lineWidth = 1;
    }
  }
}

function drawPips() {
  const spot = target && target.lit > 0.3 && view.project([...place(target.bearing, target.distance), 0].slice(0, 1).concat(MAST[target.type] + 10, place(target.bearing, target.distance)[1]));
  $('pips').hidden = !spot;
  if (!spot) return;
  $('pips').style.transform = `translate(${spot[0]}px, ${spot[1]}px) translate(-50%, -100%)`;
  const text = target.spec.code.slice(0, target.done).join();
  if ($('pips').dataset.now !== `${text}|`) { $('pips').dataset.now = `${text}|`; $('pips').replaceChildren(...target.spec.code.slice(0, target.done).map(light => el('i', light)), el('i')); }
}

// ------------------------------------------------------------------- input

const keys = new Set(), SIGNALS = { KeyG: 'green', KeyR: 'red', KeyW: 'white', Digit1: 'green', Digit2: 'red', Digit3: 'white' };
const steering = () => { steer = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0); };
addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || mode === 'title' || mode === 'over') return;
  if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  keys.add(event.code);
  steering();
  if (event.repeat) return;
  if (SIGNALS[event.code]) signal(SIGNALS[event.code]);
  if (mode === 'dawn' && /^Digit[12]$/.test(event.code)) $('dawn').querySelectorAll('button')[event.code.at(-1) - 1]?.click();
  if (event.code === 'Space') blowHorn();
  if (event.code === 'KeyP' || event.code === 'Escape') pause();
});
addEventListener('keyup', event => { keys.delete(event.code); steering(); });
addEventListener('blur', () => { keys.clear(); steering(); if (mode === 'watch') pause(true); });

$('c').addEventListener('pointerdown', event => { $('c').setPointerCapture(event.pointerId); drag = { x: event.clientX, want: 0 }; });
$('c').addEventListener('pointermove', event => { if (!drag || mode !== 'watch') return; drag.want -= (event.clientX - drag.x) * view.fov / innerHeight * 1.5; drag.x = event.clientX; });
for (const type of ['pointerup', 'pointercancel']) $('c').addEventListener(type, () => { drag = null; });
for (const button of document.querySelectorAll('[data-light]')) button.addEventListener('pointerdown', () => signal(button.dataset.light));
for (const button of document.querySelectorAll('[data-light]')) button.addEventListener('click', event => { if (!event.detail) signal(button.dataset.light); });
$('horn').onclick = event => { blowHorn(); event.currentTarget.blur(); };
$('begin').onclick = $('again').onclick = begin;
$('mute').onclick = () => { $('mute').textContent = sound.toggle() ? 'Sound off' : 'Sound on'; };
$('mute').textContent = sound.muted ? 'Sound off' : 'Sound on';

let paused = false;
function pause(value = !paused) { paused = value; $('paused').hidden = !paused; if (paused) $('resume').focus(); }
$('resume').onclick = () => pause(false);

let before = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - before) / 1000 || 0);
  before = now;
  if (!paused) update(dt);
  draw();
  if (mode === 'watch' || mode === 'dawn') { drawChart(); drawPips(); $('horn').style.setProperty('--ready', horn); $('horn').disabled = horn < 1; }
}
$('intro').replaceChildren(...['fishing', 'passenger'].map(entry));
requestAnimationFrame(frame);

if (new URLSearchParams(location.search).has('debug')) {
  window.BEACON = { view, begin, signal, blowHorn, startNight, spawn, aimed, update, get ships() { return ships; }, get boats() { return boats; }, get light() { return light; }, aim(b) { bearing = b; }, get state() { return { mode, night, score, wrecks, home, quota, bearing, horn, paused }; } };
}
