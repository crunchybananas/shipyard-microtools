// Harbor Master: draw a course for every ship, keep them apart, get them unloaded.
import { TAU, clamp, createArcade, lerp, near, pick, rand, sweep, turn } from '../shared/arcade.js';
import { drawShip, drawWake, leaveWake } from '../shared/boats.js';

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

let ships, docks, rocks, blocked;
let day, due, docked, spawnIn, rest, strikes, score, streak;
let picked = null, course = null, pointer = null;

const game = createArcade({ slug: 'harbor-master', start, update, draw, idle, onKey });
const { width: W, height: H, canvas, sound, fx } = game;

function start() {
  ships = [];
  docks = LINES.map((line, i) => ({ line, x: i < 2 ? W - 34 : 34, y: H * (i % 2 ? 0.72 : 0.3), face: i < 2 ? Math.PI : 0, ship: null, left: 0 }));
  day = strikes = score = streak = 0;
  picked = course = pointer = null;
  openDay();
}

function openDay() {
  day++;
  due = 5 + day * 2;
  docked = 0;
  rest = 0;
  spawnIn = 0.6;
  // Rocks are laid out from the day number, so a given day is always the same chart.
  const seeded = n => ((Math.sin(day * 91.7 + n * 47.3) * 43758.5) % 1 + 1) % 1;
  rocks = Array.from({ length: Math.min(1 + day, 5) }, (_, i) => ({
    x: W * (0.3 + 0.4 * seeded(i * 3)), y: H * (0.2 + 0.62 * ((i + seeded(i * 3 + 1)) / Math.min(1 + day, 5))), r: 24 + 24 * seeded(i * 3 + 2),
    shape: Array.from({ length: 11 }, (_, k) => 0.8 + 0.3 * seeded(i * 20 + k)),
  }));
  blocked = new Set();
  for (let c = 0; c < W / CELL; c++) for (let r = 0; r < H / CELL; r++) if (rocks.some(k => Math.hypot(c * CELL + 12 - k.x, r * CELL + 12 - k.y) < k.r + 32)) blocked.add(c + r * 100);
}

/** The menu shows the harbor working under its own pilot. */
function idle(dt) {
  if (ships.length < 4 && (spawnIn -= dt) < 0) { arrive(); spawnIn = 2; pilot(ships.at(-1)); }
  for (const ship of ships) sail(ship, dt);
  unload(dt);
  sweep(ships);
}

function update(dt) {
  if (rest > 0) {
    rest -= dt;
    if (rest <= 0) { openDay(); game.say(`Day ${day}. ${due} ships due.`); }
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
    ships.push({ kind, ...CLASSES[kind], dock, x, y, angle: fromTop ? Math.PI / 2 : -Math.PI / 2, path: [], wake: [], anchored: false, age: 0, near: 0 });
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
    const m = 46;
    if ((ship.x < m && Math.cos(ship.angle) < 0) || (ship.x > W - m && Math.cos(ship.angle) > 0)) ship.angle = Math.PI - ship.angle;
    if ((ship.y < m && Math.sin(ship.angle) < 0 && ship.age > 2) || (ship.y > H - m && Math.sin(ship.angle) > 0 && ship.age > 2)) ship.angle = -ship.angle;
  }
  // Wait off an occupied berth instead of ramming it.
  const { dock } = ship;
  if (goal && dock.ship && near(dock, ship, 105 + ship.len / 2)) return;
  ship.x += Math.cos(ship.angle) * ship.speed * dt;
  ship.y += Math.sin(ship.angle) * ship.speed * dt;
  leaveWake(ship.wake, ship.x - Math.cos(ship.angle) * ship.len * 0.4, ship.y - Math.sin(ship.angle) * ship.len * 0.4);
  if (!dock.ship && near(dock, ship, 58)) {
    dock.ship = ship;
    dock.left = dock.total = ship.unload;
    ship.berthed = true;
    ship.path = [];
    sound.tone(330, 440, 0.16, 0.1, 'triangle');
  }
}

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
  game.end('Harbor closed.', `Three accidents, on day ${day}. Anchor a ship to let another pass.`, score);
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

const chart = (() => {
  const layer = new OffscreenCanvas(W, H), c = layer.getContext('2d');
  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#1b7f8c');
  g.addColorStop(0.5, '#126276');
  g.addColorStop(1, '#0d4a62');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = '#d5f7f1';
  c.lineCap = 'round';
  c.lineWidth = 2;
  for (let i = 0; i < 170; i++) {
    const x = rand(W), y = rand(H), w = rand(8, 20);
    c.globalAlpha = rand(0.04, 0.14);
    c.beginPath();
    c.moveTo(x - w, y);
    c.quadraticCurveTo(x, y - 6, x + w, y);
    c.stroke();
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

function drawRock(ctx, rock, time) {
  const trace = scale => {
    ctx.beginPath();
    rock.shape.forEach((k, i) => { const a = (i / rock.shape.length) * TAU; ctx.lineTo(rock.x + Math.cos(a) * rock.r * k * scale, rock.y + Math.sin(a) * rock.r * k * scale); });
    ctx.closePath();
  };
  trace(1.42 + Math.sin(time * 1.4 + rock.x) * 0.05);
  ctx.fillStyle = '#8ee7dc2e';
  ctx.fill();
  trace(1.12);
  ctx.fillStyle = '#d9c48f';
  ctx.fill();
  trace(0.9);
  ctx.fillStyle = '#5d8a5c';
  ctx.fill();
  trace(0.5);
  ctx.fillStyle = '#7fae6b';
  ctx.fill();
}

function drawDock(ctx, dock, time) {
  const { x, y, line } = dock, out = Math.cos(dock.face);
  ctx.fillStyle = `${line.color}33`;
  ctx.beginPath();
  ctx.arc(x + out * 26, y, 62 + (dock.ship ? 0 : Math.sin(time * 2.4) * 4), 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#7a5530';
  ctx.fillRect(x - 34, y - 62, 68, 124);
  ctx.strokeStyle = '#573a1d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let p = -50; p < 62; p += 12) { ctx.moveTo(x - 34, y + p); ctx.lineTo(x + 34, y + p); }
  ctx.stroke();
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

function draw(ctx, time) {
  ctx.drawImage(chart, 0, 0);
  for (const rock of rocks) drawRock(ctx, rock, time);
  for (const dock of docks) drawDock(ctx, dock, time);
  for (const ship of ships) drawCourse(ctx, ship);
  for (const ship of ships) {
    drawWake(ctx, ship.wake, ship.beam * 0.6);
    if (ship === picked || ship.near) {
      ctx.strokeStyle = ship.near ? `rgba(255, 107, 94, ${0.55 + 0.4 * Math.sin(time * 14)})` : '#fff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ship.x, ship.y, ship.len * 0.68, 0, TAU);
      ctx.stroke();
    }
    drawShip(ctx, { ...ship, hull: '#4a3020', sail: ship.dock.line.color, trim: '#ffe9bd', fill: ship.anchored || ship.berthed ? 0 : 0.5 });
    symbol(ctx, ship.x, ship.y, ship.dock.line, ship.beam * 0.24, '#fff');
    if (!ship.anchored) continue;
    ctx.fillStyle = '#fff';
    ctx.font = '700 14px "Avenir Next", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('At anchor', ship.x, ship.y + ship.len * 0.5 + 16);
  }
  // Ships still outside the chart announce themselves at the edge.
  for (const ship of ships) if (ship.y < 0 || ship.y > H) symbol(ctx, ship.x, ship.y < 0 ? 16 : H - 16, ship.dock.line, 9);
  fx.draw(ctx);
}

// Read by the browser checks through ?debug.
game.world = () => ({ ships, docks, rocks, day, strikes, score, pilot, clear });
