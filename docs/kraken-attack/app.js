// Kraken Attack: circle the beast, cut its arms, and shoot the eye when it screams.
// Powder kegs ride the whirlpool in; set one off beside an arm to tear it away.
// Everything is placed in polar space around the kraken, which keeps the
// collision tests to one angle and one radius.
import { TAU, clamp, createArcade, ease, lerp, near, rand, sweep, turn } from '../shared/arcade.js';
import { drawShip } from '../shared/boats.js';
import { createWater, nightfall } from '../shared/water.js';

const ARMS = 8;
const BODY = 74;           // mantle radius
const EYE = 34;
const SEGMENTS = 16;
const INK = '#5ef2d6';
const BLAST = 104;         // reach of a powder keg
// Each depth is lit differently: moonlight, sick green, blood red.
const GLOOM = ['#a7b2ec', '#9fd6b4', '#e09aa6'];

let ship, beast, shots, ink, kegs;
let depth, score, breather, kegIn;

const game = createArcade({ slug: 'kraken-attack', start, update, draw, idle, onKey });
const { width: W, height: H, sound, fx, keys } = game;
const CX = W / 2, CY = H / 2;
const water = createWater({ width: W, height: H, deep: '#14306a', shallow: '#3f86b8' });
const RIM = Math.min(W, H) / 2 - 30;
const NEAR = BODY + 62;
const at = (angle, radius) => ({ x: CX + Math.cos(angle) * radius, y: CY + Math.sin(angle) * radius });

function start() {
  depth = 1;
  score = 0;
  ship = { angle: Math.PI / 2, radius: 230, spin: 0, drift: 0, heading: 1, hull: 100, reload: 0, dash: 0, dashing: 0, safe: 0 };
  shots = [];
  ink = [];
  kegs = [];
  kegIn = 5;
  water.clear();
  surface();
}

/** Bring up a fresh kraken for the current depth. */
function surface() {
  const hp = 800 + depth * 300;
  beast = {
    hp, max: hp, rise: 0, open: 0, stun: 0, hurt: 0, look: Math.PI / 2, next: 2.2, pull: 0,
    arms: Array.from({ length: ARMS }, (_, i) => ({
      home: (i / ARMS) * TAU, angle: (i / ARMS) * TAU, hp: armor(), alive: true, mode: 'idle', t: 0, reach: 0, phase: rand(TAU), flash: 0,
    })),
  };
  breather = 0;
}

const phase = () => (beast.hp > beast.max * 0.66 ? 1 : beast.hp > beast.max * 0.33 ? 2 : 3);
const armor = () => 10 + depth * 3;
const pace = () => 1 + (depth - 1) * 0.12;

function onKey(code) {
  if ((code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyX') && ship.dash <= 0) {
    ship.dash = 1.1;
    ship.dashing = 0.2;
    ship.safe = Math.max(ship.safe, 0.32);
    ship.spin = ship.heading * 5.2;
    sound.noise(1400, 0.22, 0.12);
  }
}

/** Behind the menu the beast just breathes and watches. */
function idle(dt) {
  beast.rise = 1;
  Object.assign(ship, at(ship.angle += dt * 0.1, ship.radius));
  beast.look = ship.angle;
  for (const arm of beast.arms) moveArm(arm, dt);
  churn();
}

function update(dt) {
  moveShip(dt);
  if (breather > 0) {
    breather -= dt;
    if (breather <= 0) { depth++; surface(); game.say(`Depth ${depth}. It is angrier.`); }
  } else {
    moveBeast(dt);
  }
  moveKegs(dt);
  moveShots(dt);
  moveInk(dt);
  churn();
  game.hud({
    score: Math.round(score).toLocaleString(), depth, hull: Math.max(0, ship.hull), beast: Math.max(0, (beast.hp / beast.max) * 100),
    arms: beast.arms.filter(arm => arm.alive).length,
  });
  if (ship.hull <= 0) {
    sound.tone(160, 30, 1.2, 0.3);
    game.end('Dragged under.', `You reached depth ${depth}. Cut the arms first: each one you sever forces the eye open.`, Math.round(score));
  }
}

function moveShip(dt) {
  const { x, y } = game.axis();
  // Steering reads clockwise and anticlockwise, so left stays "turn left" all the way round.
  ship.spin = ship.dashing > 0 ? ship.spin : lerp(ship.spin, -x * 1.75, 1 - Math.exp(-dt * 7));
  ship.drift = lerp(ship.drift, y * 190 - beast.pull, 1 - Math.exp(-dt * 6));
  if (x) ship.heading = -x;
  ship.angle += ship.spin * dt * (230 / Math.max(ship.radius, 180));
  ship.radius = clamp(ship.radius + ship.drift * dt, BODY + 24, RIM);
  for (const timer of ['dash', 'dashing', 'safe', 'reload']) ship[timer] = Math.max(0, ship[timer] - dt);
  Object.assign(ship, at(ship.angle, ship.radius));
  if (ship.radius < NEAR - 20 && breather <= 0) {
    hurtShip(12, 'Too close!');
    ship.drift = 420; // thrown clear, so one mistake costs one hit
    beast.pull = 0;
  }

  if (keys.Space && ship.reload <= 0) {
    ship.reload = 0.2;
    for (const side of [-1, 1]) shots.push({ ...at(ship.angle + (side * 11) / ship.radius, ship.radius - 12), angle: ship.angle + (side * 11) / ship.radius, radius: ship.radius - 12 });
    sound.noise(1700, 0.09, 0.1);
    sound.tone(170, 70, 0.12, 0.1);
  }
}

function hurtShip(amount, word) {
  if (ship.safe > 0) return false;
  ship.hull -= amount;
  ship.safe = 1;
  fx.shake(9);
  fx.burst(ship.x, ship.y, '#ffb070', 14, 190);
  fx.text(ship.x, ship.y - 26, word || `-${amount}`, '#ff9d8a');
  sound.noise(420, 0.35, 0.28);
  sound.tone(120, 45, 0.3, 0.22);
  return true;
}

function moveBeast(dt) {
  const b = beast;
  b.rise = Math.min(1, b.rise + dt * 0.8);
  b.stun = Math.max(0, b.stun - dt);
  b.hurt = Math.max(0, b.hurt - dt * 4);
  b.look += turn(b.look, ship.angle) * dt * 4;
  b.open = lerp(b.open, b.stun > 0 ? 1 : 0, 1 - Math.exp(-dt * 10));
  b.pull = Math.max(0, b.pull - dt * 22);
  for (const arm of b.arms) moveArm(arm, dt);
  if (b.stun > 0 || b.rise < 1) return;

  b.next -= dt * pace();
  if (b.next > 0) return;
  const p = phase();
  const roll = Math.random();
  if (p === 3 && roll < 0.22) whirlpool();
  else if (roll < 0.3 + p * 0.06) spitInk(8 + p * 3 + depth);
  else if (p > 1 && roll < 0.6) command('sweepWind', 1);
  else command('wind', p);
  b.next = 2.7 - p * 0.35;
}

/** Send the free arms nearest the ship to attack. */
function command(mode, count) {
  const lead = ship.angle + ship.spin * 0.45;
  const ready = beast.arms.filter(arm => arm.alive && arm.mode === 'idle').sort((a, b) => Math.abs(turn(a.angle, lead)) - Math.abs(turn(b.angle, lead)));
  ready.slice(0, count).forEach((arm, i) => {
    arm.mode = mode;
    arm.t = 0;
    arm.target = lead + (i ? (i % 2 ? 1 : -1) * 0.5 : 0);
    if (mode === 'sweepWind') { arm.way = Math.sign(turn(lead, ship.angle)) || 1; arm.target -= arm.way * 1.1; }
  });
  if (ready.length) sound.tone(70, 120, 0.5, 0.16, 'triangle');
  else spitInk(12);
}

function whirlpool() {
  beast.pull = 150;
  game.say('Whirlpool! Pull away.');
  sound.noise(260, 1.6, 0.25, 2);
}

function spitInk(count) {
  const base = ship.angle;
  for (let i = 0; i < count; i++) ink.push({ angle: base + (i / count) * TAU, radius: BODY, speed: 88 + 14 * pace(), curl: (i % 2 ? 1 : -1) * 0.22 });
  sound.noise(500, 0.4, 0.2, 2);
}

/** Arm poses: how far it reaches and how it leans, per mode. */
function moveArm(arm, dt) {
  arm.t += dt * (arm.mode === 'dead' ? 1 : pace());
  arm.flash = Math.max(0, arm.flash - dt * 5);
  const settle = 1 - Math.exp(-dt * 5);
  const go = mode => { arm.mode = mode; arm.t = 0; };
  switch (arm.mode) {
    case 'idle':
      arm.angle += turn(arm.angle, arm.home + Math.sin(game.time * 0.3) * 0.4) * settle * 0.4;
      arm.reach = lerp(arm.reach, 0.34 + Math.sin(game.time * 1.3 + arm.phase) * 0.05, settle);
      break;
    case 'wind':
    case 'sweepWind':
      arm.angle += turn(arm.angle, arm.target) * settle * 1.6;
      arm.reach = lerp(arm.reach, 0.22, settle);
      if (arm.t > 0.85) { go(arm.mode === 'wind' ? 'slam' : 'sweep'); sound.noise(300, 0.4, 0.26, 1.5); fx.shake(4); }
      break;
    case 'slam':
      arm.reach = lerp(0.22, 1, ease(arm.t / 0.16));
      strike(arm);
      if (arm.t > 0.5) go('recover');
      break;
    case 'sweep':
      arm.reach = lerp(0.22, 0.66, ease(arm.t / 0.25));
      arm.angle += arm.way * dt * 1.75;
      strike(arm);
      if (arm.t > 1.5) go('recover');
      break;
    case 'recover':
      arm.reach = lerp(arm.reach, 0.34, settle * 0.5);
      if (arm.t > 0.9) go('idle');
      break;
    default: // dead: a stump until it regrows
      arm.reach = lerp(arm.reach, 0.05, settle);
      if (arm.t > 13 - Math.min(depth, 5)) { arm.alive = true; arm.hp = armor(); go('idle'); }
  }
  if (beast.stun > 0 && (arm.mode === 'wind' || arm.mode === 'sweepWind')) go('recover');
}

const tip = arm => BODY + arm.reach * (RIM + 26 - BODY);
/** Is this polar point on the arm? */
const touches = (arm, angle, radius, pad) =>
  radius < tip(arm) && Math.abs(turn(arm.angle + sway(arm, (radius - BODY) / (tip(arm) - BODY)), angle)) * radius < pad;
const sway = (arm, s) => Math.sin(game.time * 2.2 + arm.phase + s * 4) * 0.34 * s * (1 - clamp((arm.reach - 0.3) * 2.2));

function strike(arm) {
  if (!touches(arm, ship.angle, ship.radius, 24)) return;
  if (ship.dashing > 0 && !arm.slipped) {
    arm.slipped = true;
    score += 150 * depth;
    fx.text(ship.x, ship.y - 28, 'Slipped it +150', '#8ff5ff');
    setTimeout(() => { arm.slipped = false; }, 700);
  }
  hurtShip(arm.mode === 'slam' ? 22 : 16);
}

function moveShots(dt) {
  for (const shot of shots) {
    shot.radius -= 560 * dt;
    Object.assign(shot, at(shot.angle, shot.radius));
    // Closer broadsides hit harder, and pay better.
    const punch = lerp(1.7, 1, clamp((ship.radius - NEAR) / (RIM - NEAR)));
    const keg = kegs.find(k => !k.dead && near(k, shot, 22));
    if (keg) { shot.dead = true; detonate(keg); continue; }
    const arm = shot.radius > BODY && beast.arms.find(a => a.alive && touches(a, shot.angle, shot.radius, 17));
    if (arm) { shot.dead = true; hitArm(arm, shot, punch); continue; }
    const orb = ink.find(o => Math.abs(o.radius - shot.radius) < 15 && Math.abs(turn(o.angle, shot.angle)) * shot.radius < 15);
    if (orb) { shot.dead = orb.dead = true; score += 15; fx.burst(shot.x, shot.y, INK, 6); continue; }
    if (breather > 0 ? shot.radius < 10 : shot.radius < (beast.open > 0.5 ? EYE : BODY)) { shot.dead = true; if (breather <= 0) hitBody(shot, punch); }
  }
  sweep(shots);
}

function hitArm(arm, shot, punch) {
  arm.hp -= punch * (arm.mode === 'recover' || arm.mode === 'slam' ? 1.6 : 0.8);
  arm.flash = 1;
  score += 10;
  fx.burst(shot.x, shot.y, '#c79bff', 3, 90, 3, 0.35);
  if (arm.hp > 0) return;
  arm.alive = false;
  arm.mode = 'dead';
  arm.t = 0;
  score += 250 * depth;
  beast.stun = Math.min(5, beast.stun + 3.2);
  fx.text(shot.x, shot.y - 20, 'Severed!', '#ffd1f2', 24);
  fx.burst(shot.x, shot.y, '#8d5bd6', 26, 240, 7, 0.9);
  fx.ring(CX, CY, '#ff8ad8', 210);
  fx.shake(8);
  game.say('The eye is open. Fire!');
  sound.tone(620, 90, 0.8, 0.22, 'sawtooth');
}

function hitBody(shot, punch) {
  if (beast.open <= 0.5) {
    fx.burst(shot.x, shot.y, '#6b58a8', 2, 70, 3, 0.3);
    return;
  }
  beast.hp -= 7 * punch;
  beast.hurt = 1;
  score += Math.round(30 * punch) * depth;
  fx.burst(shot.x, shot.y, '#ffcf6b', 5, 170);
  sound.tone(300, 150, 0.1, 0.1, 'square');
  if (beast.hp > 0) return;
  score += 2000 * depth;
  ship.hull = Math.min(100, ship.hull + 35);
  breather = 3.4;
  ink.length = 0;
  beast.pull = 0;
  for (let i = 0; i < 6; i++) fx.ring(CX + rand(-50, 50), CY + rand(-50, 50), i % 2 ? '#ff8ad8' : INK, 160 + i * 40, 0.8 + i * 0.2);
  fx.burst(CX, CY, '#8d5bd6', 90, 380, 9, 1.6);
  fx.shake(18);
  fx.text(CX, CY - 40, `Depth ${depth} cleared · hull +35`, '#fff', 28);
  game.say('It sinks. Something larger stirs.');
  sound.tone(240, 26, 2, 0.35, 'sawtooth');
  sound.noise(300, 1.6, 0.3);
}

/** The current carries kegs in from the rim until the beast crushes them. */
function moveKegs(dt) {
  if (breather <= 0 && (kegIn -= dt) < 0 && kegs.length < 3) {
    kegIn = rand(6, 9);
    kegs.push({ angle: ship.angle + rand(1.4, 4.8), radius: RIM + 40, turn: rand(TAU) });
  }
  for (const keg of kegs) {
    const pull = 1 + beast.pull / 60;
    keg.radius -= 15 * pull * dt;
    keg.angle += (52 / keg.radius) * pull * dt;
    keg.turn += dt * 0.8;
    Object.assign(keg, at(keg.angle, keg.radius));
    if (keg.radius < BODY + 8) { keg.dead = true; fx.burst(keg.x, keg.y, '#b98750', 8, 90); }
  }
  sweep(kegs);
}

function detonate(keg) {
  if (keg.dead) return;
  keg.dead = true;
  score += 100 * depth;
  fx.burst(keg.x, keg.y, '#ffcf6b', 34, 320, 7, 0.8);
  fx.ring(keg.x, keg.y, '#ffb36b', BLAST, 0.5);
  fx.shake(10);
  for (let i = 0; i < 26; i++) water.wake(keg.x + rand(-60, 60), keg.y + rand(-60, 60), rand(6, 20), 0.5);
  sound.noise(260, 0.7, 0.35);
  sound.tone(110, 32, 0.6, 0.3);
  // It tears at every arm in reach, burns away ink, and sets off its neighbors.
  for (const arm of beast.arms) if (arm.alive && breather <= 0 && tip(arm) > keg.radius - BLAST * 0.7 && Math.abs(turn(arm.angle, keg.angle)) * keg.radius < BLAST) hitArm(arm, keg, 8 + depth * 2);
  if (beast.open > 0.5 && breather <= 0 && keg.radius < BODY + BLAST) for (let i = 0; i < 8 && beast.hp > 0; i++) hitBody(keg, 1.4);
  for (const orb of ink) if (near(at(orb.angle, orb.radius), keg, BLAST)) orb.dead = true;
  for (const other of kegs) if (near(other, keg, BLAST)) detonate(other);
  if (near(ship, keg, BLAST * 0.8)) hurtShip(18, 'Too near the powder!');
}

/** Foam from the hull, the body and the tips of the arms. */
function churn() {
  const stern = ship.angle - 0.13 * ship.heading;
  for (const side of [-9, 9]) { const p = at(stern, ship.radius + side); water.wake(p.x, p.y, 5, 0.16); }
  if (breather > 0) return;
  for (const arm of beast.arms) { const p = at(arm.angle + sway(arm, 1), tip(arm)); water.wake(p.x, p.y, 11, arm.mode === 'slam' || arm.mode === 'sweep' ? 0.6 : 0.035); }
  const p = at(rand(TAU), BODY + 6);
  water.wake(p.x, p.y, 16, 0.3);
}

function moveInk(dt) {
  for (const orb of ink) {
    orb.radius += orb.speed * dt;
    orb.angle += orb.curl * dt;
    if (orb.radius > RIM + 40) orb.dead = true;
    else if (Math.abs(orb.radius - ship.radius) < 20 && Math.abs(turn(orb.angle, ship.angle)) * ship.radius < 20 && hurtShip(10)) orb.dead = true;
  }
  sweep(ink);
}

// ---------------------------------------------------------------- drawing

function drawKeg(ctx, { x, y, turn: lean }, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  ctx.fillStyle = '#0006';
  ctx.beginPath(); ctx.ellipse(3, 5, 17, 12, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#a4552f';
  ctx.beginPath(); ctx.roundRect(-16, -11, 32, 22, 7); ctx.fill();
  ctx.fillStyle = '#2a1a16';
  for (const band of [-10, 6]) ctx.fillRect(band, -11.5, 4, 23);
  ctx.fillStyle = Math.sin(time * 9 + x) > 0 ? '#ffe08a' : '#ff6a4d';
  ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawArm(ctx, arm) {
  const end = tip(arm) - BODY + 34;
  const base = lerp(27, 20, clamp(arm.reach));
  const left = [], right = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    const s = i / SEGMENTS;
    const p = at(arm.angle + sway(arm, s), BODY - 34 + end * s);
    const next = at(arm.angle + sway(arm, s + 0.02), BODY - 34 + end * (s + 0.02));
    const nx = next.y - p.y, ny = p.x - next.x, n = Math.hypot(nx, ny) || 1;
    const w = base * (1 - s) ** 0.7 + (arm.alive ? 2.5 : 9);
    left.push([p.x + (nx / n) * w, p.y + (ny / n) * w]);
    right.push([p.x - (nx / n) * w, p.y - (ny / n) * w]);
  }
  const trace = () => {
    ctx.beginPath();
    for (const [x, y] of left) ctx.lineTo(x, y);
    for (let i = SEGMENTS; i >= 0; i--) ctx.lineTo(...right[i]);
    ctx.closePath();
  };
  trace();
  ctx.fillStyle = arm.flash > 0.4 ? '#e9c8ff' : arm.mode === 'wind' || arm.mode === 'sweepWind' ? '#a03d86' : '#5b3a9c';
  ctx.fill();
  ctx.strokeStyle = '#1b0f3a';
  ctx.lineWidth = 2;
  ctx.stroke();
  // A lit edge and one row of suckers give the flat shape some volume.
  ctx.strokeStyle = '#a98bea';
  ctx.beginPath();
  for (let i = 1; i < SEGMENTS; i++) ctx.lineTo(lerp(left[i][0], right[i][0], 0.14), lerp(left[i][1], right[i][1], 0.14));
  ctx.stroke();
  ctx.fillStyle = '#d9a9d8';
  for (let i = 3; i < SEGMENTS; i++) {
    ctx.beginPath();
    ctx.arc(lerp(left[i][0], right[i][0], 0.72), lerp(left[i][1], right[i][1], 0.72), 4.4 * (1 - i / SEGMENTS) + 0.8, 0, TAU);
    ctx.fill();
  }
}

function drawTelegraph(ctx, arm) {
  const t = clamp(arm.t / 0.85);
  ctx.fillStyle = `rgba(255, 92, 120, ${0.08 + t * 0.2})`;
  ctx.beginPath();
  if (arm.mode === 'wind') {
    const wide = 26 / RIM;
    ctx.moveTo(CX, CY);
    ctx.arc(CX, CY, RIM + 22, arm.target - wide * 1.6, arm.target + wide * 1.6);
  } else {
    const reach = BODY + 0.66 * (RIM + 26 - BODY), to = arm.target + arm.way * 2.6 * t;
    ctx.moveTo(CX, CY);
    ctx.arc(CX, CY, reach, Math.min(arm.target, to), Math.max(arm.target, to));
  }
  ctx.fill();
}

function drawBody(ctx, time) {
  const b = beast;
  const size = BODY * ease(b.rise) * (1 + Math.sin(time * 1.6) * 0.02);
  const glow = ctx.createRadialGradient(CX - 22, CY - 26, 6, CX, CY, size * 1.1);
  glow.addColorStop(0, b.hurt > 0.3 ? '#ffd9f5' : '#a272e6');
  glow.addColorStop(0.5, '#5a3199');
  glow.addColorStop(1, '#2a1257');
  ctx.fillStyle = glow;
  ctx.strokeStyle = '#1b0f3a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * TAU;
    const p = at(a, size * (1 + 0.05 * Math.sin(a * 8 + time * 0.8) + 0.03 * Math.sin(a * 3 - time * 1.7)));
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = `rgba(94, 242, 214, ${0.35 + 0.25 * Math.sin(time * 2)})`;
  for (let i = 0; i < 12; i++) {
    const p = at(i * 2.4, size * (0.6 + (i % 4) * 0.09));
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2 + (i % 3), 0, TAU);
    ctx.fill();
  }

  // The eye follows the ship; the lids part while it is stunned.
  const lid = 0.12 + b.open * 0.88;
  const look = at(b.look, 9);
  if (b.open > 0.4) {
    ctx.fillStyle = `rgba(255, 190, 90, ${0.16 + 0.08 * Math.sin(time * 14)})`;
    ctx.beginPath();
    ctx.arc(CX, CY, EYE * 1.9, 0, TAU);
    ctx.fill();
  }
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(CX, CY, EYE * 1.15, EYE * lid, 0, 0, TAU);
  ctx.fillStyle = '#ffe9b0';
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = b.open > 0.5 ? '#ff5d3a' : '#c7803a';
  ctx.beginPath();
  ctx.arc(look.x, look.y, 21, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#12061f';
  ctx.beginPath();
  ctx.ellipse(look.x, look.y, 5 + b.open * 5, 18, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function draw(ctx, time) {
  water.draw(ctx, time, { swirl: breather > 0 ? 0.35 : 0.8 + beast.pull / 130 });
  if (breather <= 0) {
    for (const arm of beast.arms) if (arm.mode === 'wind' || arm.mode === 'sweepWind') drawTelegraph(ctx, arm);
    for (const arm of beast.arms) if (arm.reach < 0.5) drawArm(ctx, arm);
  }
  for (const keg of kegs) drawKeg(ctx, keg, time);
  if (ship.safe <= 0 || ship.dashing > 0 || Math.floor(time * 14) % 2) {
    const lean = clamp(ship.drift / 300, -0.5, 0.5);
    drawShip(ctx, { x: ship.x, y: ship.y, angle: ship.angle + (Math.PI / 2 + lean) * ship.heading, len: 76, beam: 30, sail: ship.dashing > 0 ? '#b8fbff' : '#f4ead0', fill: 0.4 + Math.abs(ship.spin) * 0.4 });
  }
  if (breather <= 0) {
    for (const arm of beast.arms) if (arm.reach >= 0.5) drawArm(ctx, arm);
    drawBody(ctx, time);
  }
  // The lantern, the ink and the open eye are what light the water.
  const lamps = [{ x: ship.x, y: ship.y, r: 120 }, ...kegs.map(({ x, y }) => ({ x, y, r: 60, color: 'red' }))];
  for (const orb of ink) lamps.push({ ...at(orb.angle, orb.radius), r: 62, color: 'teal' });
  if (breather <= 0 && beast.open > 0.4) lamps.push({ x: CX, y: CY, r: 190 });
  nightfall(ctx, W, H, GLOOM[(depth - 1) % GLOOM.length], lamps, 0.8);

  for (const orb of ink) {
    const p = at(orb.angle, orb.radius);
    ctx.fillStyle = '#5ef2d633';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 17, 0, TAU);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 8, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = '#ffd36b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (const shot of shots) {
    const tail = at(shot.angle, shot.radius + 15);
    ctx.moveTo(shot.x, shot.y);
    ctx.lineTo(tail.x, tail.y);
  }
  ctx.stroke();
  fx.draw(ctx);
}

// Read by the browser checks through ?debug.
game.world = () => ({ ship, beast, ink, shots, kegs, depth, command, spitInk, dive: n => { depth = n; surface(); } });
