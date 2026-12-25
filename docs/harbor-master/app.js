// Harbor Master: draw a course for every ship, keep them apart, get them unloaded.
import { TAU, clamp, createArcade, ease, lerp, near, pick, rand, sweep, turn } from '../shared/arcade.js';
import { drawShip, hullPath } from '../shared/boats.js';
import { createWater, nightfall } from '../shared/water.js';

// Color is always paired with a symbol, so matching never depends on hue.
const LINES = [
  { name: 'red', color: '#ff6b5e', sides: 3 },
  { name: 'green', color: '#58d68d', sides: 0 },
  { name: 'blue', color: '#6cb8ff', sides: 4 },
  { name: 'yellow', color: '#ffcf45', sides: 5 },
];
const CLASSES = {
  skiff: { len: 46, beam: 18, speed: 74, unload: 1.4, worth: 60, masts: 1 },
  trader: { len: 64, beam: 25, speed: 52, unload: 2.4, worth: 100, masts: 2 },
  freighter: { len: 92, beam: 35, speed: 34, unload: 4, worth: 200, masts: 3 },
};
const CELL = 24;
const WARN = 92;

let ships, docks, rocks, blocked, ferry;
let day, total, due, docked, spawnIn, rest, strikes, score, streak;
let picked = null, course = null, pointer = null;

const game = createArcade({ slug: 'harbor-master', start, update, draw, idle, onKey });
const { width: W, height: H, canvas, sound, fx } = game;
const water = createWater({ width: W, height: H, deep: '#0f5a70', shallow: '#3fb6b0' });
const LANE = H * 0.51; // the ferry's crossing
const QUAYS = [H * 0.3, H * 0.72];

/** Width of the land at height y, the same on both sides: slim at the docks, broad between them. */
const shore = y => 90 - 58 * QUAYS.reduce((most, quay) => Math.max(most, Math.exp(-(((y - quay) / 72) ** 2))), 0);
const ashore = (p, room = 26) => p.x < shore(p.y) + room || p.x > W - shore(p.y) - room;

function start() {
  ships = [];
  docks = LINES.map((line, i) => ({ line, x: i < 2 ? W - 34 : 34, y: QUAYS[i % 2], face: i < 2 ? Math.PI : 0, ship: null, left: 0 }));
  ferry = { x: shore(LANE) + 44, y: LANE, way: 1, wait: 9, len: 88, beam: 34 };
  water.clear();
  day = strikes = score = streak = 0;
  picked = course = pointer = null;
  openDay();
}

function openDay() {
  day++;
  total = due = 5 + day * 2;
  docked = 0;
  rest = 0;
  spawnIn = 0.6;
  // Rocks are laid out from the day number, so a given day is always the same chart.
  const seeded = n => ((Math.sin(day * 91.7 + n * 47.3) * 43758.5) % 1 + 1) % 1;
  rocks = Array.from({ length: Math.min(1 + day, 5) }, (_, i) => ({
    x: W * (0.3 + 0.4 * seeded(i * 3)), y: H * (0.2 + 0.62 * ((i + seeded(i * 3 + 1)) / Math.min(1 + day, 5))), r: 24 + 24 * seeded(i * 3 + 2),
  }));
  // The ferry's lane stays open.
  for (const rock of rocks) {
    const room = rock.r + 52;
    if (Math.abs(rock.y - LANE) < room) rock.y = LANE + (rock.y < LANE ? -room : room);
  }
  blocked = new Set();
  for (let c = 0; c < W / CELL; c++) for (let r = 0; r < H / CELL; r++) {
    const p = { x: c * CELL + 12, y: r * CELL + 12 };
    // Pilots also keep clear of the ferry's landings.
    const landing = Math.abs(p.y - LANE) < 54 && ashore(p, 112);
    if (landing || ashore(p) || rocks.some(rock => near(rock, p, rock.r + 32))) blocked.add(c + r * 100);
  }
}

/** The menu shows the harbor working under its own pilot. */
function idle(dt) {
  if (ships.length < 4 && (spawnIn -= dt) < 0) { arrive(); spawnIn = 2; pilot(ships.at(-1)); }
  for (const ship of ships) sail(ship, dt);
  cross(dt);
  unload(dt);
  sweep(ships);
}

function update(dt) {
  if (rest > 0) {
    rest -= dt;
    if (rest <= 0) { openDay(); game.say(day === 2 ? 'Day 2. The ferry is running, and she never gives way.' : `Day ${day}. ${due} ships due.`); }
  } else if (due > 0 && (spawnIn -= dt) <= 0) {
    spawnIn = arrive() ? Math.max(1.7, 5 - day * 0.4) * rand(0.8, 1.2) : 0.5;
  } else if (!due && !ships.length) {
    rest = 3;
    score += 250 * day;
    strikes = Math.max(0, strikes - 1);
    fx.text(W / 2, H / 2, `Day ${day} cleared  +${250 * day}`, '#fff', 34);
    [392, 523, 659].forEach((f, i) => sound.tone(f, f, 0.35, 0.12, 'triangle', i * 0.12));
  }
  for (const ship of ships) sail(ship, dt);
  if (day > 1) cross(dt);
  unload(dt);
  collide();
  sweep(ships);
  if (picked?.dead || picked?.berthed) drop();
  game.hud({ score: score.toLocaleString(), day, due: due + ships.length, streak, safety: '●'.repeat(3 - strikes) + '○'.repeat(strikes) });
}

function arrive() {
  const kinds = day > 1 ? ['skiff', 'trader', 'trader', 'freighter'] : ['skiff', 'trader', 'trader'];
  const kind = pick(kinds), dock = pick(docks);
  for (let tries = 0; tries < 10; tries++) {
    const fromTop = Math.random() < 0.5;
    const x = rand(W * 0.2, W * 0.8), y = fromTop ? -40 : H + 40;
    if (ships.some(other => Math.hypot(other.x - x, other.y - y) < 150)) continue;
    ships.push({ kind, ...CLASSES[kind], dock, x, y, angle: fromTop ? Math.PI / 2 : -Math.PI / 2, path: [], anchored: false, age: 0, near: 0 });
    due--;
    sound.tone(196, 185, 0.5, 0.06, 'triangle');
    return true;
  }
  return false;
}

function sail(ship, dt) {
  ship.age += dt;
  if (ship.berthed || ship.anchored) return;
  const goal = ship.path[0];
  if (goal) {
    ship.angle += clamp(turn(ship.angle, Math.atan2(goal.y - ship.y, goal.x - ship.x)), -dt * 5, dt * 5);
    if (near(goal, ship, 12)) ship.path.shift();
  } else {
    // With no course left a ship holds its heading, and turns back at the edge.
    const m = 46, edge = shore(ship.y) + 30;
    if ((ship.x < edge && Math.cos(ship.angle) < 0) || (ship.x > W - edge && Math.cos(ship.angle) > 0)) ship.angle = Math.PI - ship.angle;
    if ((ship.y < m && Math.sin(ship.angle) < 0 && ship.age > 2) || (ship.y > H - m && Math.sin(ship.angle) > 0 && ship.age > 2)) ship.angle = -ship.angle;
  }
  // Wait off an occupied berth instead of ramming it.
  const { dock } = ship;
  if (goal && dock.ship && near(dock, ship, 105 + ship.len / 2)) return;
  if (ship.piloted && yields(ship)) return;
  ship.x = clamp(ship.x + Math.cos(ship.angle) * ship.speed * dt, shore(ship.y) + ship.beam / 2, W - shore(ship.y) - ship.beam / 2);
  ship.y += Math.sin(ship.angle) * ship.speed * dt;
  churn(ship);
  if (!dock.ship && near(dock, ship, 58)) {
    dock.ship = ship;
    dock.left = dock.total = ship.unload;
    ship.berthed = true;
    ship.path = [];
    sound.tone(330, 440, 0.16, 0.1, 'triangle');
  }
}

const churn = ({ x, y, angle, len, beam }) => water.wake(x - Math.cos(angle) * len * 0.42, y - Math.sin(angle) * len * 0.42, beam * 0.34, 0.07);

/** The ferry crosses on her own clock and never turns or stops for anyone. */
function cross(dt) {
  const { wait } = ferry;
  ferry.wait -= dt;
  if (wait > 2 && ferry.wait <= 2 && game.state === 'playing') for (const f of [98, 124]) sound.tone(f, f, 0.8, 0.1, 'sawtooth');
  if (ferry.wait > 0) return;
  ferry.x += ferry.way * 66 * dt;
  churn({ ...ferry, angle: ferry.way > 0 ? 0 : Math.PI });
  const dockside = shore(LANE) + 44;
  if (ferry.way > 0 ? ferry.x < W - dockside : ferry.x > dockside) return;
  ferry.way *= -1;
  ferry.wait = Math.max(4, 12 - day);
}

/** A pilot waits short of the lane until the ferry has gone by. */
const yields = ship => {
  const off = LANE - ship.y, room = ship.len / 2 + 24;
  return day > 1 && ferry.wait < 2 && Math.abs(off) > room && Math.abs(off) < room + 30
    && off * Math.sin(ship.angle) > 0 && (ship.x - ferry.x) * ferry.way > -70;
};

function unload(dt) {
  for (const dock of docks) {
    const { ship } = dock;
    if (!ship) continue;
    ship.x = lerp(ship.x, dock.x + Math.cos(dock.face) * 52, 1 - Math.exp(-dt * 6));
    ship.y = lerp(ship.y, dock.y, 1 - Math.exp(-dt * 6));
    ship.angle += turn(ship.angle, Math.PI / 2) * (1 - Math.exp(-dt * 6));
    dock.left -= dt;
    if (dock.left > 0) continue;
    dock.ship = null;
    ship.dead = true;
    if (game.state !== 'playing') continue;
    docked++;
    streak++;
    // Prompt handling pays: a ship is worth most when it does not idle in the roads.
    const gain = Math.round((ship.worth * clamp(1.4 - ship.age / 60, 0.4, 1.2) * (1 + Math.min(streak, 10) * 0.1) * (ship.piloted ? 0.5 : 1)) / 5) * 5;
    score += gain;
    fx.text(ship.x, ship.y - 30, `+${gain}`, dock.line.color, 22);
    fx.ring(ship.x, ship.y, dock.line.color, 60);
    sound.tone(523, 784, 0.2, 0.12, 'triangle');
  }
}

function collide() {
  for (const ship of ships) ship.near = 0;
  for (let i = 0; i < ships.length; i++) {
    const a = ships[i];
    if (a.berthed || a.dead) continue;
    for (const rock of rocks) if (near(rock, a, rock.r + a.beam * 0.5)) { wreck([a], 'Aground!'); break; }
    if (day > 1 && !a.dead) {
      const x = Math.max(0, Math.abs(a.x - ferry.x) - ferry.len * 0.36), gap = Math.hypot(x, a.y - LANE) - a.beam * 0.6;
      if (gap < 15) wreck([a], 'Rammed by the ferry!');
      else if (gap < 60) a.near = 1;
    }
    for (let j = i + 1; j < ships.length && !a.dead; j++) {
      const b = ships[j];
      if (b.berthed || b.dead) continue;
      const gap = Math.hypot(a.x - b.x, a.y - b.y);
      if (gap < (a.len + b.len) * 0.36) wreck([a, b], 'Collision!');
      else if (gap < WARN + (a.len + b.len) / 4) a.near = b.near = 1;
    }
  }
  if (ships.some(ship => ship.near) && game.time - (collide.beep || -1) > 0.7) { collide.beep = game.time; sound.tone(740, 740, 0.07, 0.05, 'square'); }
}

function wreck(sunk, word) {
  strikes++;
  streak = 0;
  for (const ship of sunk) {
    ship.dead = true;
    fx.burst(ship.x, ship.y, '#ffb36b', 22, 170, 6, 0.9);
    fx.ring(ship.x, ship.y, '#ff6b5e', 90);
  }
  fx.text(sunk[0].x, sunk[0].y - 24, word, '#ff9d8a', 26);
  fx.shake(10);
  sound.noise(340, 0.6, 0.3);
  sound.tone(110, 40, 0.6, 0.25);
  if (strikes < 3) { game.say(`${3 - strikes} accident${strikes === 2 ? '' : 's'} left before the harbor is closed.`); return; }
  game.hud({ safety: '○○○' });
  game.end('Harbor closed.', `Three accidents, on day ${day}. Anchor a ship to let another pass${day > 1 ? ', and give the ferry her lane' : ''}.`, score);
}

// ------------------------------------------------------------------ orders

const clear = p => !blocked.has(Math.floor(p.x / CELL) + Math.floor(p.y / CELL) * 100);

/** Breadth-first route from the berth back to the ship, then thinned out. */
function pilot(ship) {
  const cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL);
  const cell = p => clamp(Math.floor(p.x / CELL), 0, cols - 1) + clamp(Math.floor(p.y / CELL), 0, rows - 1) * 100;
  const berth = mouth(ship.dock), from = cell(berth), to = cell(ship);
  const next = new Map([[from, null]]);
  const queue = [from];
  for (const at of queue) {
    if (at === to) break;
    const c = at % 100, r = Math.floor(at / 100);
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const id = c + dc + (r + dr) * 100;
      if (c + dc < 0 || r + dr < 0 || c + dc >= cols || r + dr >= rows || next.has(id) || (blocked.has(id) && id !== to)) continue;
      next.set(id, at);
      queue.push(id);
    }
  }
  const path = [];
  for (let at = next.get(to); at != null; at = next.get(at)) path.push({ x: (at % 100) * CELL + CELL / 2, y: Math.floor(at / 100) * CELL + CELL / 2 });
  ship.path = [...path.filter((_, i) => i % 3 === 2), berth, { x: ship.dock.x, y: ship.dock.y }];
  ship.anchored = false;
}

const mouth = dock => ({ x: dock.x + Math.cos(dock.face) * 90, y: dock.y });

function drop() { picked = course = pointer = null; }

function toggleAnchor(ship) {
  ship.anchored = !ship.anchored;
  sound.tone(ship.anchored ? 260 : 180, ship.anchored ? 180 : 260, 0.12, 0.1);
}

function onKey(code, event) {
  const afloat = ships.filter(ship => !ship.berthed);
  if (code === 'Tab' && afloat.length) picked = afloat[(afloat.indexOf(picked) + (event.shiftKey ? afloat.length - 1 : 1)) % afloat.length];
  if (!picked || picked.berthed) return;
  if (code === 'Space') toggleAnchor(picked);
  if (code === 'Enter') { pilot(picked); picked.piloted = true; }
}

const toStage = event => {
  const box = canvas.getBoundingClientRect();
  return { x: ((event.clientX - box.left) * W) / box.width, y: ((event.clientY - box.top) * H) / box.height };
};

canvas.addEventListener('pointerdown', event => {
  if (game.state !== 'playing' || pointer !== null) return;
  const p = toStage(event);
  const hit = ships.filter(ship => !ship.berthed).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  if (!hit || Math.hypot(hit.x - p.x, hit.y - p.y) > 52) { picked = null; return; }
  picked = hit;
  course = [];
  pointer = event.pointerId;
  canvas.setPointerCapture(pointer);
});

canvas.addEventListener('pointermove', event => {
  if (event.pointerId !== pointer || !picked) return;
  const p = toStage(event);
  if (!near(p, picked.dock, 80)) p.x = clamp(p.x, shore(p.y) + 28, W - shore(p.y) - 28); // courses stay afloat
  if (Math.hypot(p.x - picked.x, p.y - picked.y) < 26 && !course.length) return;
  const last = course.at(-1);
  if (last && Math.hypot(p.x - last.x, p.y - last.y) < 14) return;
  course.push(p);
  // The ship starts following while the line is still being drawn.
  picked.path = course.slice();
  picked.anchored = picked.piloted = false;
  if (Math.hypot(p.x - picked.dock.x, p.y - picked.dock.y) < 80) {
    picked.path.push({ x: picked.dock.x, y: picked.dock.y });
    sound.tone(660, 880, 0.1, 0.1, 'triangle');
    drop();
  }
});

for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, event => {
  if (event.pointerId !== pointer) return;
  if (picked && type === 'pointerup' && !course.length) toggleAnchor(picked);
  course = pointer = null;
});

// ----------------------------------------------------------------- drawing

const HOUSES = [['#b5533c', '#8f3d2c'], ['#c9793f', '#a35c2b'], ['#7d8794', '#5f6975'], ['#a8483a', '#7f342a']];

// The town is painted once, on the land the water shader has already lit.
const windows = [];
const town = (() => {
  const layer = new OffscreenCanvas(W, H), c = layer.getContext('2d');
  const tree = (x, y, r) => {
    for (const [dx, dy, k, color] of [[3, 4, 1.05, '#0004'], [0, 0, 1, '#3d6b45'], [-r * 0.25, -r * 0.3, 0.6, '#5f9157']]) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(x + dx, y + dy, r * k, 0, TAU);
      c.fill();
    }
  };
  for (const side of [0, 1]) for (let y = 16; y < H; y += 25) {
    if ([...QUAYS, LANE].some((quay, i) => Math.abs(y - quay) < (i < 2 ? 74 : 32))) continue;
    for (let inland = 26; inland < shore(y) + 8; inland += 29) {
      const x = side ? W - shore(y) + inland : shore(y) - inland, wide = rand(17, 23), deep = rand(14, 18);
      if (Math.random() < 0.3) { tree(x, y, rand(7, 10)); continue; }
      const [lit, shaded] = pick(HOUSES);
      c.save();
      c.translate(x, y);
      c.rotate(rand(-0.12, 0.12) + (Math.random() < 0.4 ? Math.PI / 2 : 0));
      c.fillStyle = '#0005';
      c.fillRect(-wide / 2 + 3, -deep / 2 + 4, wide, deep);
      c.fillStyle = lit;
      c.fillRect(-wide / 2, -deep / 2, wide, deep / 2);
      c.fillStyle = shaded;
      c.fillRect(-wide / 2, 0, wide, deep / 2);
      c.fillStyle = '#e8d9bf';
      c.fillRect(-wide / 2, -0.8, wide, 1.6);
      c.fillRect(wide * 0.18, -deep * 0.34, 4, 4);
      c.restore();
      if (Math.random() < 0.7) windows.push({ x, y: y + deep / 2, r: rand(14, 24) });
    }
  }
  // The ferry's two landings.
  for (const x of [shore(LANE) - 20, W - shore(LANE) - 18]) {
    c.fillStyle = '#0004';
    c.fillRect(x + 3, LANE - 15, 38, 38);
    c.fillStyle = '#8f8a80';
    c.fillRect(x, LANE - 19, 38, 38);
    c.fillStyle = '#ffcf45';
    for (let k = 0; k < 4; k++) c.fillRect(x + 3 + k * 9, LANE - 2, 5, 4);
    windows.push({ x: x + 19, y: LANE, r: 46, color: 'white' });
  }
  return layer;
})();

/** The line's symbol: a circle for 0 sides, otherwise a regular polygon. */
function symbol(ctx, x, y, { sides, color }, r = 9, fill = color) {
  ctx.beginPath();
  if (!sides) ctx.arc(x, y, r, 0, TAU);
  else for (let i = 0; i < sides; i++) ctx.lineTo(x + Math.cos((i / sides) * TAU - Math.PI / 2) * r * 1.15, y + Math.sin((i / sides) * TAU - Math.PI / 2) * r * 1.15);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = '#0b2530';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawDock(ctx, dock, time) {
  const { x, y, line } = dock, out = Math.cos(dock.face);
  ctx.fillStyle = `${line.color}33`;
  ctx.beginPath();
  ctx.arc(x + out * 26, y, 62 + (dock.ship ? 0 : Math.sin(time * 2.4) * 4), 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#0005';
  ctx.fillRect(x - 31, y - 57, 70, 124);
  ctx.fillStyle = '#8a6238';
  ctx.fillRect(x - 34, y - 62, 68, 124);
  ctx.strokeStyle = '#573a1d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let p = -50; p < 62; p += 12) { ctx.moveTo(x - 34, y + p); ctx.lineTo(x + 34, y + p); }
  ctx.stroke();
  // Bollards along the edge, and the last ship's cargo stacked at each end.
  ctx.fillStyle = '#2b3338';
  for (const dy of [-52, -20, 20, 52]) { ctx.beginPath(); ctx.arc(x + out * 29, y + dy, 3.5, 0, TAU); ctx.fill(); }
  for (const [dx, dy] of [[-14, -46], [2, -42], [-10, 45], [6, 48]]) {
    ctx.fillStyle = '#d5a558';
    ctx.fillRect(x + dx - 6, y + dy - 6, 12, 12);
    ctx.strokeRect(x + dx - 6, y + dy - 6, 12, 12);
  }
  symbol(ctx, x, y, line, 21);
  if (!dock.ship) return;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(x, y, 31, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - dock.left / dock.total));
  ctx.stroke();
}

function drawCourse(ctx, ship) {
  if (!ship.path.length) return;
  ctx.strokeStyle = ship.dock.line.color;
  ctx.lineWidth = ship === picked ? 6 : 4;
  ctx.globalAlpha = ship === picked ? 0.95 : 0.6;
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.setLineDash([1, 11]);
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  for (const p of ship.path) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  // Mark the first point where the course would run onto a rock.
  const bad = ship.path.find(p => rocks.some(rock => near(rock, p, rock.r + ship.beam * 0.5)));
  if (!bad) return;
  ctx.strokeStyle = '#ff6b5e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(bad.x - 9, bad.y - 9); ctx.lineTo(bad.x + 9, bad.y + 9);
  ctx.moveTo(bad.x + 9, bad.y - 9); ctx.lineTo(bad.x - 9, bad.y + 9);
  ctx.stroke();
}

function drawFerry(ctx) {
  if (day < 2 && game.state !== 'menu') return;
  const { x, y, len, beam, way, wait } = ferry;
  if (wait < 2) {
    // Her lane shows from the horn until she lands.
    ctx.strokeStyle = '#fff8';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 12]);
    ctx.beginPath();
    ctx.moveTo(x + way * len * 0.6, y);
    ctx.lineTo(way > 0 ? W - shore(y) : shore(y), y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(way, 1);
  ctx.fillStyle = '#0005';
  ctx.translate(-3, 5);
  hullPath(ctx, len, beam);
  ctx.fill();
  ctx.translate(3, -5);
  hullPath(ctx, len, beam);
  ctx.fillStyle = '#f2f0e6';
  ctx.fill();
  ctx.strokeStyle = '#c8402f';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#4b565c';
  ctx.fillRect(-32, -10, 50, 20);
  ['#c8402f', '#e8b13a', '#3f7fb5', '#e9e9e4'].forEach((color, i) => { ctx.fillStyle = color; ctx.fillRect(-29 + i * 12, i % 2 ? 1 : -8, 9, 6); });
  ctx.fillStyle = '#fff';
  ctx.fillRect(16, -11, 9, 22);
  ctx.restore();
}

const text = (ctx, words, x, y) => {
  ctx.fillStyle = '#fff';
  ctx.font = '700 14px "Avenir Next", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(words, x, y);
};

// Each day runs from morning to lamplight as its ships come in.
const DAYLIGHT = [[255, 250, 238], [255, 244, 226], [255, 190, 150], [118, 134, 196]];
function daylight() {
  const hour = clamp(1 - (due + ships.length) / total) * (DAYLIGHT.length - 1);
  draw.hour = lerp(draw.hour ?? hour, hour, 0.02);
  const k = Math.min(Math.floor(draw.hour), DAYLIGHT.length - 2);
  return `rgb(${DAYLIGHT[k].map((v, n) => Math.round(lerp(v, DAYLIGHT[k + 1][n], draw.hour - k)))})`;
}

function draw(ctx, time) {
  water.draw(ctx, time, { islands: rocks, left: shore, right: y => W - shore(y) });
  ctx.drawImage(town, 0, 0);
  for (const dock of docks) drawDock(ctx, dock, time);
  drawFerry(ctx);
  for (const ship of ships) drawShip(ctx, { ...ship, hull: '#4a3020', sail: ship.dock.line.color, trim: '#ffe9bd', fill: ship.anchored || ship.berthed ? 0 : 0.5 });

  const tint = daylight(), dusk = ease(clamp(draw.hour - 1.6));
  const lamps = ships.map(({ x, y, angle, len }) => ({ x: x + Math.cos(angle) * len * 0.4, y: y + Math.sin(angle) * len * 0.4, r: 52 }));
  nightfall(ctx, W, H, tint, [...windows, ...docks.map(({ x, y, face }) => ({ x: x + Math.cos(face) * 30, y, r: 90 })), ...lamps, { x: ferry.x, y: LANE, r: 80, color: 'white' }], dusk);

  // Orders and warnings stay at full brightness, whatever the hour.
  for (const ship of ships) drawCourse(ctx, ship);
  for (const ship of ships) {
    if (ship === picked || ship.near) {
      ctx.strokeStyle = ship.near ? `rgba(255, 107, 94, ${0.55 + 0.4 * Math.sin(time * 14)})` : '#fff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ship.x, ship.y, ship.len * 0.68, 0, TAU);
      ctx.stroke();
    }
    symbol(ctx, ship.x, ship.y, ship.dock.line, ship.beam * 0.34, ship.dock.line.color);
    if (ship.anchored) text(ctx, 'At anchor', ship.x, ship.y + ship.len * 0.5 + 16);
  }
  // Ships still outside the chart announce themselves at the edge.
  for (const ship of ships) if (ship.y < 0 || ship.y > H) symbol(ctx, ship.x, ship.y < 0 ? 16 : H - 16, ship.dock.line, 9);
  fx.draw(ctx);
}

// Read by the browser checks through ?debug.
game.world = () => ({ ships, docks, rocks, ferry, day, strikes, score, pilot, clear, openDay });
