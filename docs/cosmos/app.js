import { FORMS, STAR_LEVELS, WORLDS, cellSize, find, galaxiesIn, galaxyAt, heart, place, planetsOf, random, starAt, starsIn } from './universe.mjs';
import { KIND, createView } from './view.mjs';

const $ = selector => document.querySelector(selector);
const canvas = $('#cosmos'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const view = createView(canvas);

const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
const smooth = (x, low, high) => { const t = low === high ? +(x >= high) : clamp((x - low) / (high - low), 0, 1); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ camera

let width = 1, height = 1, least = 1, ratio = Math.min(devicePixelRatio || 1, 1.75), time = 0;
const camera = { x: 0.8, y: 0.3, scale: 12, panX: 0, panY: 0 }; // scale is pixels per world unit
let zoom = null, flight = null, glide = null; // at most one of these moves the camera
let shown = [], here = { galaxy: null, star: null, planet: null };

const current = () => here.planet ?? here.star ?? here.galaxy;
const parent = body => body.star ?? body.galaxy ?? null;
const toScreen = body => { const [x, y] = place(body, time); return [(x - camera.x) * camera.scale, (y - camera.y) * camera.scale]; };
const widest = () => Math.sqrt(width * height / 90000);
/** The scale at which a body fills a comfortable part of the screen. */
const closeUp = body => least * (body.type === 'galaxy' ? 0.42 / body.r : body.hole ? 0.075 / body.r : body.type === 'star' ? 0.44 / body.reach : (body.ringed ? 0.16 : 0.25) / body.r);
const closest = body => least * (body.type === 'planet' ? 0.46 : body.hole ? 0.12 : 0.3) / body.r;

/** Fly to a body: pull back until both places fit on the screen, then drop in at a steady pace. */
function flyTo(body, scale = body ? closeUp(body) : widest() * 3) {
  const [x, y] = body ? place(body, time) : [camera.x, camera.y], dx = camera.x - x, dy = camera.y - y;
  const from = Math.log(camera.scale), to = Math.log(scale), top = Math.min(from, to, Math.log(least / (Math.hypot(dx, dy) * 1.3 + 1e-12)));
  const out = from - top, back = to - top, steps = 160, path = [];
  const turn = out + back > 0 ? clamp(out / (out + back), 0, 1) : 0;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    path.push(t < turn ? from - out * smooth(t, 0, turn) : top + back * smooth(t, turn, 1));
  }
  // Sideways movement is shared out so that it looks equally fast on the screen all the way.
  const left = new Float64Array(steps + 2);
  for (let i = steps; i >= 0; i--) left[i] = left[i + 1] + Math.exp(-path[i]) * Math.sin(Math.PI * clamp((i + 0.5) / (steps + 1), 0, 1));
  zoom = glide = null;
  flight = { body, x, y, dx, dy, path, left, steps, age: 0, length: still ? 0.001 : clamp(0.7 + 0.24 * (out + back), 0.9, 6.5) };
}
function fly(dt) {
  flight.age += dt;
  const t = Math.min(1, flight.age / flight.length), at = t * flight.steps, i = Math.min(flight.steps - 1, Math.floor(at)), part = at - i;
  const { path, left, dx, dy, body } = flight, rest = t === 1 ? 0 : (left[i] + (left[i + 1] - left[i]) * part) / left[0];
  const [x, y] = body ? place(body, time) : [flight.x, flight.y];
  camera.scale = Math.exp(path[i] + (path[i + 1] - path[i]) * part);
  camera.x = x + dx * rest;
  camera.y = y + dy * rest;
  if (t === 1) flight = null;
}

/** What zooming in should arrive at: the nearest thing one step further down. */
function nextDown(x, y) {
  if (here.planet) return here.planet;
  const wanted = here.star ? ['planet', 'star'] : here.galaxy ? ['star'] : ['galaxy'];
  let best = null, distance = Infinity;
  for (const spot of shown) {
    if (!wanted.includes(spot.body.type) || here.star && spot.body !== here.star && spot.body.star !== here.star) continue;
    const d = Math.hypot(spot.x - x, spot.y - y) - Math.min(spot.size, 40);
    if (d < distance) { distance = d; best = spot.body; }
  }
  return best;
}
function zoomBy(amount, x = 0, y = 0) {
  flight = glide = null;
  const level = current(), kept = zoom && zoom.level === level && performance.now() - zoom.at < 700;
  zoom = { left: clamp((kept ? zoom.left : 0) + amount, -4, 4), x, y, level, at: performance.now(), body: amount > 0 ? kept && zoom.body || nextDown(x, y) : null };
}
function applyZoom(dt) {
  const { body, x, y } = zoom, step = zoom.left * (still ? 1 : 1 - Math.exp(-dt * 9)), before = camera.scale;
  if (body && current() !== zoom.level) zoom.level = current(), zoom.body = nextDown(x, y) ?? body;
  const limit = Math.max(before, body && (body.type !== 'galaxy') ? closest(body) : 1e13);
  camera.scale = clamp(before * Math.exp(step), widest(), limit);
  zoom.left -= step;
  const inside = body?.type === 'galaxy' && Math.hypot(...toScreen(body).map((v, i) => v - [x, y][i])) < body.r * before * 0.8;
  if (body && !inside) {
    // Zoom about the body itself, easing it toward the middle, so that you always arrive.
    const [bx, by] = place(body, time), pull = Math.exp(-Math.abs(step) * 0.7) / camera.scale * before;
    camera.x = bx + (camera.x - bx) * pull;
    camera.y = by + (camera.y - by) * pull;
  } else {
    camera.x += x / before - x / camera.scale;
    camera.y += y / before - y / camera.scale;
  }
  if (Math.abs(zoom.left) < 0.002) zoom = null;
}
function panBy(x, y) {
  camera.x -= x / camera.scale;
  camera.y -= y / camera.scale;
  camera.panX -= x * 0.2;
  camera.panY -= y * 0.2;
}

// ------------------------------------------------------------------- scene

const WHITE = [1, 1, 1], ORBIT = [0.55, 0.68, 0.95], NONE = [0, 0, 0, 0];

function drawStar(star, shine) {
  const { scale } = camera, { kind } = star, x = (star.x - camera.x) * scale, y = (star.y - camera.y) * scale, reach = star.reach * scale, real = star.r * scale;
  const glow = Math.max((4.5 + 7 * kind.light ** 0.4) * [1.9, 1.35, 1, 0.8][Math.max(0, star.level)] * shine, reach * 0.14);
  shown.push({ body: star, x, y, size: Math.max(real, 4), shine });
  if (star.hole) view.add(KIND.hole, x, y, Math.max(real, 1.1), WHITE, shine, NONE, [7, 0, 0, 0]);
  else {
    const pair = star.binary ? smooth(reach, 20, 90) : 0, swing = time * 0.5 + star.seed;
    const paint = (px, py, size, color) => { const edge = Math.max(glow, size * 5); view.add(KIND.star, px, py, edge, color, shine, [star.seed, Math.max(size, 0.7) / edge, 0.55, star.pulsar ? pair + smooth(reach, 20, 90) : 0], [1, 0, 0, 0]); };
    const away = reach * 0.075 * pair, sx = Math.cos(swing), sy = Math.sin(swing) * star.tilt;
    paint(x - sx * away * 0.6, y - sy * away * 0.6, real, kind.color);
    if (pair) paint(x + sx * away, y + sy * away, real * 0.6 * pair, [1, 0.6, 0.4]);
  }
  const near = smooth(reach, 26, 100);
  if (!near || Math.abs(x) - reach > width / 2 || Math.abs(y) - reach > height / 2) return;
  const planets = planetsOf(star), sun = kind.color.map(c => 0.55 + c * 0.45);
  for (const { orbit, phase, speed } of planets) view.add(KIND.orbit, x, y, orbit * reach, ORBIT, near * 0.75, [0, phase + time * speed, 0, 0], [1.02, star.tilt, star.angle, 0]);
  if (star.belt >= 0) view.add(KIND.orbit, x, y, star.beltAt * reach, [0.8, 0.7, 0.58], near * 0.8, [0, 0, 0, 1], [1.1, star.tilt, star.angle, 0]);
  for (const planet of planets) {
    const [wx, wy] = place(planet, time), px = (wx - camera.x) * scale, py = (wy - camera.y) * scale, truth = planet.r * scale;
    const size = Math.hypot(truth, near * 2.4 * Math.sqrt(planet.r / (0.006 * star.reach)) * (1 - smooth(truth, 0, 60))); // small ones are drawn larger than life
    const away = Math.hypot(x - px, y - py) || 1, light = [(x - px) / away, (y - py) / away];
    const moon = side => { for (const m of truth > 5 ? planet.moons : []) {
      const a = m.phase + time * m.speed, ex = Math.cos(a) * m.orbit, ey = Math.sin(a) * m.orbit * 0.35;
      if (ey > 0 === side) view.add(KIND.planet, px + ex * size, py + ey * size, m.size * size, sun, smooth(truth, 5, 14), [m.seed, 0, 0, 0], [1.25, ...light, 0]);
    } };
    moon(false);
    view.add(KIND.planet, px, py, size, sun, near, [planet.seed, planet.world, +planet.ringed, +planet.living], [planet.ringed ? 2.4 : 1.25, ...light, 0]);
    moon(true);
    shown.push({ body: planet, x: px, y: py, size: Math.max(size, 6), shine: near });
  }
}

function drawScene() {
  const { x, y, scale } = camera, halfW = width / 2 / scale, halfH = height / 2 / scale, tint = here.galaxy?.tint ?? [0.35, 0.3, 0.6];
  shown = [];
  view.add(KIND.sky, 0, 0, 1, tint, here.galaxy ? 0.17 : 0.1, NONE, [width, 0, 0, 0]);
  const large = [];
  galaxiesIn(x - halfW - 1, y - halfH - 1, x + halfW + 1, y + halfH + 1, galaxy => {
    const px = (galaxy.x - x) * scale, py = (galaxy.y - y) * scale, size = galaxy.r * scale;
    if (Math.abs(px) - size > width / 2 || Math.abs(py) - size > height / 2) return;
    const alpha = size < 700 ? 1 : Math.max(0.05, (700 / size) ** 0.4);
    view.add(KIND.galaxy, px, py, size, galaxy.tint, alpha, [galaxy.seed, galaxy.twist, galaxy.arms, galaxy.form], [1, galaxy.tilt, galaxy.angle, 0]);
    shown.push({ body: galaxy, x: px, y: py, size, shine: 1 });
    if (size > 240) large.push(galaxy);
  });
  for (const galaxy of large) for (let level = -1; level < STAR_LEVELS; level++) {
    if (level < 0) { drawStar(heart(galaxy), smooth(galaxy.r * scale, 240, 700)); continue; }
    const shine = smooth(cellSize(galaxy, level) * scale, 10, 34), margin = 0.35;
    if (shine) starsIn(galaxy, level, x - halfW * (1 + margin), y - halfH * (1 + margin), x + halfW * (1 + margin), y + halfH * (1 + margin), star => drawStar(star, shine));
  }
  view.draw(time, Math.log2(scale) * 0.13, camera.panX, camera.panY);
}

/** Works out which galaxy, star and planet you are at. */
function locate() {
  const nearest = (type, fits) => {
    let best = null, distance = Infinity;
    for (const spot of shown) {
      const d = Math.hypot(spot.x, spot.y);
      if (spot.body.type === type && d < distance && fits(spot.body, d)) { best = spot.body; distance = d; }
    }
    return best;
  };
  const { scale } = camera, planet = nearest('planet', (p, d) => p.r * scale > least * 0.045 && d < p.r * scale * 7);
  const star = planet?.star ?? nearest('star', (s, d) => s.reach * scale > least * 0.26 && d < s.reach * scale * 1.5);
  const galaxy = star?.galaxy ?? nearest('galaxy', (g, d) => g.r * scale > least * 0.34 && d < g.r * scale * 1.1);
  here = { galaxy, star, planet };
}

// ----------------------------------------------------------------- logbook

const FINDS = [
  { id: 'spiral', name: 'A spiral galaxy', hint: 'You start beside one.', is: b => b.type === 'galaxy' && b.form < 2 },
  { id: 'elliptical', name: 'An elliptical galaxy', hint: 'Smooth, golden and without arms.', is: b => b.form === 2 },
  { id: 'irregular', name: 'An irregular galaxy', hint: 'Torn cloud, no shape to speak of.', is: b => b.form === 3 },
  { id: 'hole', name: 'A black hole', hint: 'Look where every arm begins.', is: b => b.hole },
  { id: 'giant', name: 'A blue giant', hint: 'The brightest stars in the arms.', is: b => b.kind?.name === 'Blue giant' },
  { id: 'binary', name: 'A pair of suns', hint: 'About one star in six has company.', is: b => b.binary },
  { id: 'pulsar', name: 'A pulsar', hint: 'Small, pale and sweeping two beams.', is: b => b.pulsar },
  { id: 'lava', name: 'A lava world', hint: 'Closest in, round a hot star.', is: b => b.world === 5 },
  { id: 'ringed', name: 'A ringed giant', hint: 'Far out, where it is cold.', is: b => b.ringed },
  { id: 'ice', name: 'An ice world', hint: 'The last orbit of a dim star.', is: b => b.world === 4 },
  { id: 'ocean', name: 'An ocean world', hint: 'Not too near, not too far.', is: b => b.world === 2 },
  { id: 'living', name: 'Somebody’s home', hint: 'Look for lights on the night side.', is: b => b.living },
];
const STORE = 'cosmos-logbook';
const log = { found: {}, saved: [] };
try {
  const kept = JSON.parse(localStorage.getItem(STORE)) ?? {};
  for (const { id } of FINDS) if (find(kept.found?.[id])) log.found[id] = kept.found[id];
  if (Array.isArray(kept.saved)) log.saved = kept.saved.filter(find);
} catch { /* a damaged or blocked store starts an empty logbook */ }
function keep() {
  try { localStorage.setItem(STORE, JSON.stringify(log)); } catch { /* the logbook still works until you leave */ }
  $('#log-count').textContent = `${Object.keys(log.found).length}/${FINDS.length}`;
}

// --------------------------------------------------------------- interface

const element = (tag, props = {}, ...children) => { const made = Object.assign(document.createElement(tag), props); made.append(...children); return made; };
const visit = (body, ...label) => element('button', { type: 'button', onclick: () => { $('#logbook').close(); flyTo(body); } }, ...label);
const typeOf = body => body.type === 'galaxy' ? FORMS[body.form] : body.type === 'star' ? body.binary ? `${body.kind.name} and companion` : body.kind.name : body.ringed ? 'Ringed gas giant' : body.living ? 'Living world' : WORLDS[body.world].name;
const count = (n, thing) => `${n || 'no'} ${thing}${n === 1 ? '' : 's'}`;

let toastTimer;
function tell(message) {
  $('#toast').textContent = message;
  $('#toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 3200);
}

function describe(body) {
  if (!body) return 'Every speck is a galaxy, and every galaxy can be entered. Zoom toward one.';
  if (body.type === 'galaxy') return `${body.billions} billion stars. Keep zooming: each point of light is a sun you can reach.`;
  if (body.hole) return 'Everything in this galaxy circles this point. The bright ring is light that nearly escaped.';
  if (body.type === 'star') return `${body.kind.heat.toLocaleString('en-US')} K, ${body.age} billion years old, ${count(planetsOf(body).length, 'planet')}${body.pulsar ? '. Two beams sweep round as it turns' : ''}.`;
  return `${body.living ? 'There are lights on the night side.' : body.line} ${body.km.toLocaleString('en-US')} km in radius, ${body.degrees} °C, ${body.hours}-hour days, ${count(body.moons.length, 'moon')}.`;
}

/** Nearby places worth a button. This is also how you travel without a mouse. */
function suggestions() {
  if (here.star) return planetsOf(here.star).filter(p => p !== here.planet);
  const type = here.galaxy ? 'star' : 'galaxy', bright = spot => Math.hypot(spot.x, spot.y) / (type === 'star' ? spot.body.kind.light ** 0.5 + 0.4 : 1);
  const spots = shown.filter(s => s.body.type === type && !s.body.hole && s.shine > 0.5 && Math.abs(s.x) < width / 2 && Math.abs(s.y) < height / 2).sort((a, b) => bright(a) - bright(b)).slice(0, 3).map(s => s.body);
  return here.galaxy ? [heart(here.galaxy), ...spots] : spots;
}

let cardFor, listed = '';
function updateCard() {
  const body = current(), next = suggestions(), key = next.map(b => b.address).join();
  if (body !== cardFor) {
    cardFor = body;
    $('#kind').textContent = body ? typeOf(body) : 'Everything';
    $('#name').textContent = body?.name ?? 'The cosmic web';
    $('#facts').textContent = describe(body);
    $('#save').hidden = $('#share').hidden = !body;
    const trail = [];
    for (let b = body; b; b = parent(b)) trail.unshift(b);
    $('#trail').replaceChildren(...[null, ...trail].map((b, i, all) => element('li', {}, i === all.length - 1
      ? element('span', { textContent: b?.name ?? 'Cosmic web', ariaCurrent: 'location' })
      : element('button', { type: 'button', textContent: b?.name ?? 'Cosmic web', onclick: () => flyTo(b) }))));
    history.replaceState(null, '', body ? `#${body.address}` : location.pathname + location.search);
    if (body && !flight) for (const { id, name, is } of FINDS) if (!log.found[id] && is(body)) { log.found[id] = body.address; keep(); tell(`Logged: ${name.toLowerCase()}`); }
    if (flight) cardFor = undefined; // look again on arrival, so that passing by does not count as a visit
  }
  if (key !== listed) {
    listed = key;
    $('#nearby').replaceChildren(...next.map(b => visit(b, element('b', { textContent: b.type === 'planet' ? b.name.slice(-1) : b.name }), ` ${typeOf(b)}`)));
  }
}
/** What the ruler measures. Real space between stars is far emptier than this one. */
function updateRuler() {
  const span = 120 / camera.scale, { star, planet } = here;
  const [size, unit] = planet ? [span / planet.r * planet.km, 'km'] : star ? [span / star.reach * 40, 'AU'] : [span * 50000, 'light-years'];
  const round = size >= 1e6 ? `${+(size / 1e6).toPrecision(2)} million` : Number(size.toPrecision(2)).toLocaleString('en-US');
  $('#ruler').textContent = `${round} ${unit}`;
}

function openLogbook() {
  $('#finds').replaceChildren(...FINDS.map(({ id, name, hint }) => {
    const body = find(log.found[id]);
    return element('li', { className: body ? 'found' : '' }, body ? visit(body, element('b', { textContent: name }), ` ${body.name}`) : element('p', {}, element('b', { textContent: name }), ` ${hint}`));
  }));
  $('#saved').replaceChildren(...log.saved.map(address => {
    const body = find(address);
    return element('li', { className: 'found' }, visit(body, element('b', { textContent: body.name }), ` ${typeOf(body)}`),
      element('button', { type: 'button', className: 'remove', textContent: '×', ariaLabel: `Remove ${body.name}`, onclick: () => { log.saved = log.saved.filter(a => a !== address); keep(); openLogbook(); } }));
  }));
  $('#nothing-saved').hidden = log.saved.length > 0;
  if (!$('#logbook').open) $('#logbook').showModal();
}
function surprise() {
  for (let tries = 0; tries < 500; tries++) {
    const next = random(Math.random() * 2 ** 31), near = here.galaxy ?? galaxyAt(0, 0), spread = () => Math.round((next() - 0.5) * 12);
    const galaxy = galaxyAt(near.i + spread(), near.j + spread());
    const star = galaxy && starAt(galaxy, 3, ...[0, 0].map(() => Math.round((next() - 0.5) * 1600)));
    const planets = star ? planetsOf(star).filter(p => p.world > 1) : [];
    if (planets.length) return flyTo(planets[Math.floor(next() * planets.length)]);
  }
}

$('#surprise').onclick = surprise;
$('#open-log').onclick = openLogbook;
$('#logbook').onclick = event => { if (event.target === event.currentTarget) event.currentTarget.close(); };
$('#close-log').onclick = () => $('#logbook').close();
$('#save').onclick = () => {
  const { address, name } = current();
  if (log.saved.includes(address)) return tell(`${name} is already in your logbook`);
  log.saved.unshift(address);
  keep();
  tell(`Saved ${name}`);
};
$('#share').onclick = async () => {
  const link = location.href;
  try { await navigator.clipboard.writeText(link); tell('Link copied. It opens this exact place.'); } catch { tell(link); }
};
$('#in').onclick = () => zoomBy(1.1);
$('#out').onclick = () => zoomBy(-1.1);

// ------------------------------------------------------------------- input

const fingers = new Map();
let moved = 0;
const local = event => [event.clientX - width / 2, event.clientY - height / 2];
function under(x, y) {
  const order = { planet: 0, star: 1, galaxy: 2 };
  return shown.filter(s => s.body !== current() && s.shine > 0.4 && Math.hypot(s.x - x, s.y - y) < (s.body.type === 'galaxy' ? s.size * 0.8 : s.size + 12) && !(s.body.type === 'galaxy' && here.galaxy))
    .sort((a, b) => order[a.body.type] - order[b.body.type] || Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]?.body;
}
canvas.addEventListener('pointerdown', event => {
  canvas.setPointerCapture(event.pointerId);
  fingers.set(event.pointerId, local(event));
  if (fingers.size === 1) moved = 0;
  glide = null;
});
canvas.addEventListener('pointermove', event => {
  const [x, y] = local(event), last = fingers.get(event.pointerId);
  if (!last) {
    const body = under(x, y), label = $('#label');
    canvas.style.cursor = body ? 'pointer' : '';
    label.hidden = !body;
    if (body) { label.textContent = body.name; label.style.translate = `${event.clientX + 14}px ${event.clientY + 12}px`; }
    return;
  }
  const other = [...fingers].find(([id]) => id !== event.pointerId)?.[1];
  moved += Math.hypot(x - last[0], y - last[1]);
  if (moved > 6) {
    flight = null;
    if (other) zoomBy(Math.log(Math.hypot(x - other[0], y - other[1]) / Math.hypot(last[0] - other[0], last[1] - other[1])) * 1.4, (x + other[0]) / 2, (y + other[1]) / 2);
    panBy((x - last[0]) / fingers.size, (y - last[1]) / fingers.size);
    glide = { x: x - last[0], y: y - last[1], at: performance.now() };
  }
  fingers.set(event.pointerId, [x, y]);
});
for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, event => {
  if (!fingers.delete(event.pointerId)) return;
  if (type === 'pointerup' && moved <= 6 && !fingers.size) { const body = under(...local(event)); if (body) flyTo(body); }
  if (still || glide && performance.now() - glide.at > 60) glide = null;
});
canvas.addEventListener('pointerleave', () => { $('#label').hidden = true; });
canvas.addEventListener('wheel', event => {
  event.preventDefault();
  const amount = event.deltaY * (event.deltaMode ? 0.05 : event.ctrlKey ? 0.012 : 0.0022);
  zoomBy(clamp(-amount, -0.6, 0.6), ...local(event));
}, { passive: false });
canvas.addEventListener('keydown', event => {
  const step = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
  if (step) { flight = null; panBy(step[0] * 60, step[1] * 60); }
  else if (event.key === '+' || event.key === '=') zoomBy(0.7);
  else if (event.key === '-') zoomBy(-0.7);
  else if (event.key === 'Escape' || event.key === 'Backspace') { if (current()) flyTo(parent(current())); }
  else return;
  event.preventDefault();
});

// -------------------------------------------------------------------- loop

function resize() {
  width = innerWidth;
  height = innerHeight;
  least = Math.min(width, height);
  view.resize(width, height, ratio);
}
let previous = 0, slow = 0, checked = 0;
function frame(now) {
  const dt = Math.min((now - previous) / 1000, 0.05);
  previous = now;
  slow = dt > 0.026 ? slow + 1 : Math.max(0, slow - 1);
  if (slow > 45 && ratio > 0.7) { ratio *= 0.8; slow = 0; resize(); }
  // Stay with a planet as it moves along its orbit.
  const riding = zoom?.body?.type === 'planet' ? zoom.body : here.planet, before = riding && place(riding, time);
  if (!still) time += dt;
  if (riding && !flight) { const [x, y] = place(riding, time); camera.x += x - before[0]; camera.y += y - before[1]; }
  if (flight) fly(dt);
  else if (zoom) applyZoom(dt);
  else if (glide && !fingers.size) {
    panBy(glide.x, glide.y);
    glide.x *= Math.exp(-dt * 5); glide.y *= Math.exp(-dt * 5);
    if (Math.hypot(glide.x, glide.y) < 0.2) glide = null;
  }
  drawScene();
  locate();
  if (now - checked > 160) { checked = now; updateCard(); updateRuler(); }
  requestAnimationFrame(frame);
}

if (view) {
  addEventListener('resize', resize);
  addEventListener('hashchange', () => { const body = find(location.hash.slice(1)); if (body && body !== current()) flyTo(body); });
  resize();
  keep();
  camera.scale = widest() * 2.2;
  flyTo(find(location.hash.slice(1)) ?? galaxyAt(0, 0), location.hash ? undefined : least * 0.085);
  requestAnimationFrame(frame);
} else $('#unsupported').hidden = false;

// For the tests: where the camera is and what it can see.
globalThis.COSMOS = { get here() { return current()?.address ?? null; }, get scale() { return camera.scale; }, get flying() { return !!flight; }, get shown() { return shown.map(({ body, x, y, size, shine }) => ({ address: body.address, type: body.type, x: x + width / 2, y: y + height / 2, size, shine })); }, flyTo: address => flyTo(find(address)) };
