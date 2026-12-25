// Ship Wreckers: run cargo up a hostile coast. Every crate slows the ship and
// raises what the next harbor pays, so the hold is a wager. Headlands narrow the
// channel, give cover from fire, and carry the batteries that shoot at you.
import { TAU, clamp, createArcade, lerp, near, pick, rand, sweep } from '../shared/arcade.js';
import { drawShip } from '../shared/boats.js';
import { createWater, nightfall } from '../shared/water.js';

const HOLD = 8;
const LEG = 32; // seconds of open water between harbors
const BERTHS = [
  { name: 'Guns', note: '+1 cannon', color: '#ff9a5c', apply() { ship.guns = Math.min(5, ship.guns + 1); } },
  { name: 'Shipwright', note: 'hull +45', color: '#6fe3a1', apply() { ship.hull = Math.min(100, ship.hull + 45); } },
  { name: 'Rigging', note: 'faster sails', color: '#8fd6ff', apply() { ship.sails = Math.min(5, ship.sails + 1); } },
];
// Dawn, noon, dusk and night: the light on everything, and how far the lamps show.
const LIGHT = [[255, 226, 200, 0.2], [255, 255, 250, 0], [236, 160, 142, 0.6], [104, 122, 186, 1]];

let ship, shots, shells, foes, crates, port, boss, beaten;
let leg, clock, score, spawnIn, scroll;

const game = createArcade({ slug: 'ship-wreckers', start, update, draw, idle });
const { width: W, height: H, sound, fx, keys } = game;
const water = createWater({ width: W, height: H, deep: '#0e4a5e', shallow: '#3a9aa0', sand: '#a39a8b', grass: '#64805a' });

/** How far the cliffs on one side (0 or 1) reach into the channel at stage height y. */
function cliff(side, y) {
  const at = (y - scroll) / 210 + side * 57.3, i = Math.floor(at), f = at - i;
  const roll = n => Math.abs(Math.sin(n * 127.1 + side * 311.7) * 43758.5) % 1;
  const cove = port ? clamp(Math.abs(y - port.y - 30) / 130 - 0.6) : 1; // a harbor sits in an opening
  return (22 + (62 + Math.min(leg, 6) * 14) * lerp(roll(i), roll(i + 1), f * f * (3 - 2 * f)) * cove) * (W / 960);
}
const west = y => cliff(0, y), east = y => W - cliff(1, y);
/** Keep x in the channel at height y, `room` clear of both shores. */
const afloat = (x, y, room) => clamp(x, west(y) + room, east(y) - room);

function start() {
  ship = { x: W / 2, y: H * 0.78, vx: 0, vy: 0, r: 17, hull: 100, hold: 0, guns: 2, sails: 1, reload: 0, safe: 1.5 };
  shots = [];
  shells = [];
  foes = [];
  crates = [];
  water.clear();
  leg = 1;
  score = 0;
  scroll = 0;
  setSail();
}

function setSail() {
  clock = LEG;
  spawnIn = 1;
  port = boss = null;
  beaten = false;
}

const danger = () => 1 + (leg - 1) * 0.22;
const flow = () => 84 + Math.min(leg, 8) * 7; // how fast the coast slides past

function idle(dt) { scroll += 60 * dt; churn(ship, ship.y + 34, 9); }

function update(dt) {
  scroll += flow() * dt;
  moveShip(dt);
  if (port) movePort(dt);
  else sail(dt);
  for (const foe of foes) KINDS[foe.kind].move(foe, dt);
  moveFire(dt);
  moveCrates(dt);
  collide();
  sweep(foes);
  sweep(shots);
  sweep(shells);
  sweep(crates);
  game.hud({ score: Math.floor(score).toLocaleString(), leg, hold: `${ship.hold}/${HOLD}`, pays: payout().toLocaleString(), hull: Math.max(0, ship.hull) });
  if (ship.hull <= 0) {
    sound.tone(180, 28, 1.3, 0.3);
    sound.noise(400, 1, 0.25);
    game.end('Wrecked.', `Leg ${leg}, with ${ship.hold} crate${ship.hold === 1 ? '' : 's'} still in the hold. A full hold pays most and steers worst.`, Math.floor(score));
  }
}

const payout = () => ship.hold ** 2 * 40 * leg;

function moveShip(dt) {
  const { x, y } = game.axis();
  const top = (265 + ship.sails * 30) * (1 - ship.hold * 0.055);
  const grip = 1 - Math.exp(-dt * (4.2 + ship.sails * 0.7));
  const n = Math.hypot(x, y) || 1;
  ship.vx = lerp(ship.vx, (x / n) * top, grip);
  ship.vy = lerp(ship.vy, (y / n) * top, grip);
  ship.x = clamp(ship.x + ship.vx * dt, 24, W - 24);
  ship.y = clamp(ship.y + ship.vy * dt, 60, H - 40);
  const clear = afloat(ship.x, ship.y, ship.r);
  if (clear !== ship.x) {
    ship.vx = Math.sign(clear - ship.x) * 210;
    ship.x = clear;
    damage(12);
  }
  ship.safe = Math.max(0, ship.safe - dt);
  ship.reload = Math.max(0, ship.reload - dt);
  churn(ship, ship.y + 34, 9);
  if (!keys.Space || ship.reload > 0) return;
  ship.reload = 0.21;
  for (let i = 0; i < ship.guns; i++) {
    const side = i - (ship.guns - 1) / 2;
    shots.push({ x: ship.x + side * 11, y: ship.y - 30, vx: side * 46 + ship.vx * 0.12, vy: -610, r: 5 });
  }
  sound.noise(1700, 0.08, 0.09);
  sound.tone(165, 70, 0.12, 0.09);
}

/** Two lines of foam off a hull. */
function churn({ x }, y, half) { for (const side of [-half, half]) water.wake(x + side, y, 5, 0.22); }

/** Open water: spend the leg spawning trouble, then raise the harbor. */
function sail(dt) {
  if (!boss) clock -= dt;
  if (clock <= 0 && !boss) {
    if (leg % 3 === 0 && !boss && !beaten) {
      boss = spawn('galleon', W / 2, -90);
      game.say('A galleon bars the harbor.');
      sound.tone(90, 60, 1, 0.25, 'sawtooth');
      return;
    }
    port = { y: -150 };
    game.say('Harbor ahead. Pick a berth to bank your cargo.');
    return;
  }
  spawnIn -= dt * (boss ? 0.35 : 1);
  if (spawnIn > 0) return;
  spawnIn = rand(0.75, 1.15) / danger();
  const table = ['rock', 'rock', 'rock', 'crate', 'crate', 'sloop', 'raider', 'battery'];
  if (leg > 1) table.push('mine', 'mine', 'raider', 'battery');
  if (leg > 3) table.push('sloop', 'sloop');
  let kind = pick(table);
  if (kind === 'sloop' && foes.filter(foe => foe.kind === 'sloop').length > leg) kind = 'rock';
  if (kind === 'battery') {
    // Guns stand only on headlands, and never more of them than the leg number.
    const side = Math.random() < 0.5 ? 0 : 1, reach = cliff(side, -40);
    if (reach > 70 && foes.filter(foe => foe.kind === 'battery').length < Math.min(leg, 3)) { spawn('battery', side ? W - reach + 28 : reach - 28, -40); return; }
    kind = 'rock';
  }
  const x = afloat(rand(W), -50, 44);
  if (kind === 'crate') crates.push({ x, y: -30, r: 15, spin: rand(TAU), turn: rand(-1, 1) });
  else if (kind === 'mine') for (let i = -1; i < 2; i++) spawn('mine', afloat(x + i * 74, -50, 24), -40 - Math.abs(i) * 30);
  else spawn(kind, x, -50);
}

const KINDS = {
  rock: {
    hp: 2, r: 34, worth: 20, hurt: 24, color: '#8696a0',
    make: foe => {
      foe.r = foe.small ? 19 : rand(28, 44);
      foe.hp = foe.small ? 1 : Math.round(foe.r / 13);
    },
    move: (foe, dt) => { foe.y += flow() * dt; foe.x += (foe.drift || 0) * dt; },
    die: foe => { if (!foe.small) for (const drift of [-55, 55]) spawn('rock', foe.x + drift * 0.3, foe.y, { small: true, drift }); },
  },
  mine: { hp: 1, r: 15, worth: 15, hurt: 26, color: '#ff7a5c', move: (foe, dt) => { foe.y += flow() * 0.9 * dt; foe.x += Math.sin(game.time * 2 + foe.y * 0.02) * 16 * dt; }, die: explode },
  // Raiders turn hard towards the ship, then run out of room to correct.
  raider: {
    hp: 2, r: 17, worth: 60, hurt: 18, color: '#ffcf7a',
    move: (foe, dt) => {
      const speed = 190 + danger() * 22;
      const pull = foe.y < ship.y - 90 ? clamp((ship.x - foe.x) * 1.6, -150, 150) : foe.vx;
      foe.vx = lerp(foe.vx, pull, 1 - Math.exp(-dt * 3));
      foe.vy = speed;
      foe.y += speed * dt;
      foe.x = afloat(foe.x + foe.vx * dt, foe.y, 16);
      churn(foe, foe.y - 22, 4);
    },
  },
  sloop: {
    hp: 5, r: 23, worth: 120, hurt: 30, color: '#d9a3ff',
    make: foe => { foe.reload = rand(0.8, 1.6); foe.line = rand(110, 260); },
    move: (foe, dt) => {
      foe.vy = foe.y < foe.line ? 105 : 26;
      foe.vx = Math.sin(game.time * 0.9 + foe.seed) * 62;
      foe.y += foe.vy * dt;
      foe.x = afloat(foe.x + foe.vx * dt, foe.y, 24);
      churn(foe, foe.y - 34, 7);
      foe.reload -= dt;
      if (foe.reload < 0 && foe.y > 30 && foe.y < ship.y - 60) { foe.reload = 2.3 / danger(); aim(foe, 210 + 18 * danger()); }
    },
  },
  // A stone tower on the cliffs. It slides past with the land and leads its shots.
  battery: {
    hp: 5, r: 24, worth: 150, hurt: 0, color: '#c9b79a',
    make: foe => { foe.reload = 1; },
    move: (foe, dt) => {
      foe.y += flow() * dt;
      foe.reload -= dt;
      if (foe.reload > 0 || foe.y < 24 || foe.y > ship.y - 70) return;
      foe.reload = 2.5 / danger();
      aim(foe, 200 + 14 * danger());
    },
  },
  galleon: {
    hp: 60, r: 62, worth: 1500, hurt: 40, color: '#ff7690',
    make: foe => { foe.hp = foe.max = 45 + leg * 9; foe.reload = 1.5; foe.volley = 0; },
    move: (foe, dt) => {
      foe.y = lerp(foe.y, 135, 1 - Math.exp(-dt * 1.2));
      foe.x = W / 2 + Math.sin(game.time * 0.55) * (W / 2 - 205);
      foe.reload -= dt;
      if (foe.reload > 0) return;
      foe.reload = 1.7;
      if (foe.volley++ % 3 === 2) spawn('raider', foe.x, foe.y + 40);
      else {
        const gap = Math.floor(rand(1, 7)); // a broadside always leaves one way through
        for (let i = 0; i < 9; i++) if (i !== gap && i !== gap + 1) shell(foe.x + (i - 4) * 16, foe.y + 34, Math.PI / 2 + (4 - i) * 0.15, 195);
        sound.noise(520, 0.4, 0.24);
      }
    },
    die: () => { boss = null; beaten = true; fx.shake(14); game.say('The way is open.'); for (let i = 0; i < 4; i++) crates.push({ x: W / 2 + rand(-160, 160), y: 60, r: 15, spin: rand(TAU), turn: 1 }); },
  },
};

function spawn(kind, x, y, extra) {
  const foe = { kind, x, y, vx: 0, vy: 0, hp: KINDS[kind].hp, r: KINDS[kind].r, seed: rand(TAU), flash: 0, ...extra };
  KINDS[kind].make?.(foe);
  foes.push(foe);
  return foe;
}

const shell = (x, y, angle, speed) => shells.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: 6 });

/** Fire at where the ship will be, a little loosely. */
function aim(foe, speed) {
  const eta = Math.min(Math.hypot(ship.x - foe.x, ship.y - foe.y) / speed, 1.2);
  shell(foe.x, foe.y + 16, Math.atan2(ship.y + ship.vy * eta * 0.7 - foe.y, ship.x + ship.vx * eta * 0.7 - foe.x) + rand(-0.09, 0.09), speed);
  fx.burst(foe.x, foe.y + 18, '#d8e2e6', 4, 60, 5);
  sound.noise(650, 0.2, 0.1);
}

function explode(foe) {
  fx.ring(foe.x, foe.y, '#ffb36b', 92);
  fx.shake(5);
  sound.noise(380, 0.4, 0.24);
  for (const other of foes) if (other !== foe && !other.dead && near(foe, other, 92 + other.r)) wound(other, 3);
  if (near(foe, ship, 80)) damage(18);
}

function wound(foe, amount) {
  foe.hp -= amount;
  foe.flash = 0.08;
  if (foe.hp > 0) { sound.tone(320, 180, 0.05, 0.05, 'square'); return; }
  foe.dead = true;
  const { worth, color, die } = KINDS[foe.kind];
  const gain = worth * (1 + ship.hold);
  score += gain;
  fx.text(foe.x, foe.y, `+${gain}`, '#fff', foe.kind === 'galleon' ? 30 : 15);
  fx.burst(foe.x, foe.y, color, foe.kind === 'galleon' ? 70 : 12, 180, foe.r / 5);
  sound.tone(170, 45, 0.3, 0.12);
  sound.noise(700, 0.22, 0.12);
  die?.(foe);
}

function damage(amount) {
  if (ship.safe > 0) return;
  ship.hull -= amount;
  ship.safe = 1.1;
  fx.shake(9);
  fx.burst(ship.x, ship.y, '#ff9d7a', 12, 190);
  sound.noise(420, 0.35, 0.28);
  if (!ship.hold) return;
  ship.hold--;
  crates.push({ x: ship.x, y: ship.y - 50, r: 15, spin: 0, turn: 3, loose: 0.7 });
  fx.text(ship.x, ship.y - 40, 'Crate overboard!', '#ffcf7a');
}

function moveFire(dt) {
  for (const list of [shots, shells]) for (const ball of list) {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.y < -20 || ball.y > H + 20) ball.dead = true;
    // Shot clears the shoreline and the towers on it, then buries itself in the hill.
    else if (afloat(ball.x, ball.y, -46) !== ball.x) { ball.dead = true; fx.burst(ball.x, ball.y, '#a39a8b', 4, 70, 4, 0.4); }
  }
  for (const foe of foes) {
    foe.flash -= dt;
    if (foe.y > H + 70) foe.dead = true;
  }
}

function moveCrates(dt) {
  for (const crate of crates) {
    crate.loose = Math.max(0, (crate.loose || 0) - dt);
    crate.y += flow() * (crate.loose ? -1.05 : 0.85) * dt;
    crate.x = afloat(crate.x, crate.y, 20);
    crate.spin += crate.turn * dt;
    if (crate.y > H + 30) crate.dead = true;
    else if (!crate.loose && near(crate, ship, 40)) {
      crate.dead = true;
      if (ship.hold < HOLD) ship.hold++;
      score += 25;
      fx.text(crate.x, crate.y - 16, ship.hold === HOLD ? 'Hold full' : `${ship.hold} aboard`, '#ffe08a', 16);
      sound.tone(440 + ship.hold * 55, 660 + ship.hold * 80, 0.14, 0.12, 'triangle');
    }
  }
}

function collide() {
  for (const foe of foes) {
    if (foe.dead) continue;
    for (const shot of shots) if (!shot.dead && near(shot, foe, foe.r + shot.r)) { shot.dead = true; fx.burst(shot.x, shot.y, '#ffe08a', 3, 80, 3, 0.3); wound(foe, 1); if (foe.dead) break; }
    if (!foe.dead && near(foe, ship, foe.r + ship.r)) { damage(KINDS[foe.kind].hurt); if (foe.kind !== 'galleon') wound(foe, 9); }
  }
  for (const ball of shells) if (near(ball, ship, ball.r + ship.r)) { ball.dead = true; damage(14); }
}

/** Three berths slide down the screen. Whichever one the ship enters is the choice. */
function movePort(dt) {
  port.y += flow() * 1.1 * dt;
  if (!port.done && Math.abs(ship.y - port.y - 30) < 46) {
    const slot = Math.floor(ship.x / (W / 3));
    const middle = (slot + 0.5) * (W / 3);
    if (Math.abs(ship.x - middle) < W / 6 - 34) {
      const berth = BERTHS[slot], paid = payout();
      port.done = true;
      berth.apply();
      score += paid;
      ship.hull = Math.min(100, ship.hull + ship.hold * 3);
      fx.text(ship.x, ship.y - 60, paid ? `Banked ${paid.toLocaleString()}` : 'Empty hold', '#fff', 26);
      fx.text(ship.x, ship.y - 34, berth.note, berth.color, 18);
      fx.ring(ship.x, ship.y, berth.color, 130, 0.8);
      ship.hold = 0;
      [523, 659, 784].forEach((f, i) => sound.tone(f, f, 0.28, 0.12, 'triangle', i * 0.09));
    } else if (!port.bumped) { port.bumped = true; damage(12); }
  }
  if (port.y < H + 170) return;
  if (!port.done) game.say('You passed the harbor with the cargo still aboard.');
  leg++;
  setSail();
  if (leg % 3 === 0) game.say('Lookouts report a galleon at the end of this leg.');
}

// ---------------------------------------------------------------- drawing

const PAINT = {
  rock(ctx, foe) {
    // The water shader draws the stone itself; a hit makes it flash.
    if (foe.flash <= 0) return;
    ctx.fillStyle = '#fff9';
    ctx.beginPath();
    ctx.arc(foe.x, foe.y, foe.r, 0, TAU);
    ctx.fill();
  },
  mine(ctx, foe) {
    ctx.strokeStyle = '#1a2229';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + game.time * 0.4; ctx.moveTo(foe.x, foe.y); ctx.lineTo(foe.x + Math.cos(a) * 20, foe.y + Math.sin(a) * 20); }
    ctx.stroke();
    ctx.fillStyle = '#2c3840';
    ctx.beginPath();
    ctx.arc(foe.x, foe.y, 14, 0, TAU);
    ctx.fill();
    ctx.fillStyle = Math.sin(game.time * 7 + foe.seed) > 0 ? '#ff6a4d' : '#7d2c22';
    ctx.beginPath();
    ctx.arc(foe.x, foe.y, 5, 0, TAU);
    ctx.fill();
  },
  battery(ctx, foe) {
    const disc = (x, y, radius, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, radius, 0, TAU); ctx.fill(); };
    const { x, y } = foe, bore = Math.atan2(ship.y - y, ship.x - x);
    disc(x + 5, y + 7, 25, '#0006');
    disc(x, y, 24, foe.flash > 0 ? '#fff' : '#8d8375');
    for (let i = 0; i < 10; i++) disc(x + Math.cos(i * TAU / 10) * 20.5, y + Math.sin(i * TAU / 10) * 20.5, 4.6, '#c9bda6');
    disc(x, y, 15.5, '#5f574c');
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(bore);
    ctx.fillStyle = '#20262b';
    ctx.fillRect(-8, -6, 38, 12);
    ctx.fillRect(26, -7.5, 6, 15);
    ctx.restore();
    disc(x, y, 5, '#ff6a4d');
  },
  raider: (ctx, foe) => drawShip(ctx, { x: foe.x, y: foe.y, angle: Math.atan2(foe.vy, foe.vx), len: 50, beam: 17, masts: 1, hull: foe.flash > 0 ? '#fff' : '#59411f', deck: '#8d6a35', sail: '#ffcf7a', trim: '#2a1b0c' }),
  sloop: (ctx, foe) => drawShip(ctx, { x: foe.x, y: foe.y, angle: Math.PI / 2 - foe.vx / 260, len: 72, beam: 29, hull: foe.flash > 0 ? '#fff' : '#33203f', deck: '#5b4663', sail: '#17131f', trim: '#d9a3ff' }),
  galleon(ctx, foe) {
    drawShip(ctx, { x: foe.x, y: foe.y, angle: Math.PI / 2, len: 190, beam: 88, masts: 3, hull: foe.flash > 0 ? '#fff' : '#3b1626', deck: '#6b3b45', sail: '#1a1119', trim: '#ff7690' });
    ctx.fillStyle = '#0008';
    ctx.fillRect(foe.x - 60, foe.y - 112, 120, 7);
    ctx.fillStyle = '#ff7690';
    ctx.fillRect(foe.x - 60, foe.y - 112, (120 * foe.hp) / foe.max, 7);
  },
};

function drawCrate(ctx, x, y, spin, size = 24) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.fillStyle = '#0004';
  ctx.fillRect(-size / 2 + 3, -size / 2 + 4, size, size);
  ctx.fillStyle = '#d5a558';
  ctx.fillRect(-size / 2, -size / 2, size, size);
  ctx.strokeStyle = '#7b5322';
  ctx.lineWidth = size / 9;
  ctx.strokeRect(-size / 2, -size / 2, size, size);
  ctx.beginPath();
  ctx.moveTo(-size / 2, -size / 2);
  ctx.lineTo(size / 2, size / 2);
  ctx.stroke();
  ctx.restore();
}

function drawPort(ctx) {
  const { y } = port;
  BERTHS.forEach(({ color }, i) => {
    const x = (i + 0.5) * (W / 3);
    ctx.fillStyle = `${color}${port.done ? '18' : '30'}`;
    ctx.fillRect(x - W / 6 + 26, y - 26, W / 3 - 52, 112);
  });
  for (let i = 0; i < 4; i++) {
    const x = (i * W) / 3;
    ctx.fillStyle = '#5b3d20';
    ctx.fillRect(x - 24, y - 40, 48, 136);
    ctx.strokeStyle = '#3a2613';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let p = -28; p < 96; p += 13) { ctx.moveTo(x - 24, y + p); ctx.lineTo(x + 24, y + p); }
    ctx.stroke();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.arc(x, y + 84, 6, 0, TAU);
    ctx.fill();
  }
}

function draw(ctx, time) {
  const rocks = foes.filter(foe => foe.kind === 'rock');
  water.draw(ctx, time, { scroll, left: west, right: east, islands: rocks.map(({ x, y, r: size }) => ({ x, y, r: size * 1.04, bare: true })) });
  if (port) drawPort(ctx);
  for (const crate of crates) drawCrate(ctx, crate.x, crate.y, crate.spin);
  for (const foe of foes) PAINT[foe.kind](ctx, foe);
  if (ship.safe <= 0 || Math.floor(time * 14) % 2 || game.state === 'menu') {
    drawShip(ctx, { x: ship.x, y: ship.y, angle: -Math.PI / 2 + clamp(ship.vx / 900, -0.4, 0.4), len: 78, beam: 32, fill: 0.6 + clamp(-ship.vy / 500, -0.3, 0.6) });
    for (let i = 0; i < ship.hold; i++) drawCrate(ctx, ship.x + (i % 2 ? 6 : -6), ship.y - 6 + Math.floor(i / 2) * 10, 0, 10);
  }
  // Each leg eases into the light of the next hour.
  const now = LIGHT[(leg - 1) % LIGHT.length], was = LIGHT[(leg + 2) % LIGHT.length];
  const hour = leg === 1 ? 1 : clamp((LEG - clock) / 8);
  const [red, green, blue, dusk] = now.map((v, i) => lerp(was[i], v, hour));
  const lamps = [{ x: ship.x, y: ship.y, r: 150 }];
  for (const { kind, x, y } of foes) if (kind !== 'rock') lamps.push({ x, y, r: kind === 'galleon' ? 170 : 58, color: kind === 'raider' ? 'amber' : 'red' });
  for (const { x, y } of crates) lamps.push({ x, y, r: 34 });
  if (port) for (let i = 0; i < 4; i++) lamps.push({ x: (i * W) / 3, y: port.y + 84, r: 130 });
  nightfall(ctx, W, H, `rgb(${red | 0}, ${green | 0}, ${blue | 0})`, lamps, dusk);

  // Shot, warnings and progress keep their full brightness at night.
  if (port) {
    ctx.textAlign = 'center';
    BERTHS.forEach(({ name, note, color }, i) => {
      ctx.fillStyle = color;
      ctx.font = '700 24px "Avenir Next", system-ui, sans-serif';
      ctx.fillText(name, (i + 0.5) * (W / 3), port.y + 24);
      ctx.fillStyle = '#fff';
      ctx.font = '600 16px "Avenir Next", system-ui, sans-serif';
      ctx.fillText(note, (i + 0.5) * (W / 3), port.y + 48);
    });
  }
  ctx.fillStyle = '#ffd36b';
  ctx.beginPath();
  for (const s of shots) { ctx.moveTo(s.x + 3.5, s.y); ctx.ellipse(s.x, s.y, 3.5, 8, 0, 0, TAU); }
  ctx.fill();
  for (const s of shells) {
    ctx.fillStyle = '#ff6a4d';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 8, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1c1114';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 5, 0, TAU);
    ctx.fill();
  }
  fx.draw(ctx);
  if (!port && game.state === 'playing') {
    ctx.fillStyle = '#fff3';
    ctx.fillRect(0, H - 5, W, 5);
    ctx.fillStyle = '#ffe08a';
    ctx.fillRect(0, H - 5, W * (1 - clamp(clock / LEG)), 5);
  }
}

// Read by the browser checks through ?debug.
game.world = () => ({ ship, foes, crates, shells, port, leg, spawn, west, east, skip: () => { clock = 0; }, dawn: n => { leg = n; setSail(); } });
