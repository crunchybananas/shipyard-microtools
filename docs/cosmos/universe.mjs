// The universe as pure functions: the same address always holds the same place.
// Galaxies sit in an endless grid, stars in grids inside each galaxy, planets around each star.

const TAU = Math.PI * 2;
const GALAXY_CELL = 3;             // world units; a large galaxy has a radius of about one
const FINEST = 3, FINE = 24 * 4 ** FINEST; // star grids get four times finer, down to 1 / FINE of a galaxy
export const STAR_LEVELS = FINEST + 1;

/** A small seeded random generator. */
export function random(...seeds) {
  let h = 0x9e3779b9;
  for (const seed of seeds) {
    h = Math.imul(h ^ seed, 0x85ebca6b);
    h = Math.imul(h ^ h >>> 13, 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return () => {
    h = h + 0x6d2b79f5 | 0;
    let t = Math.imul(h ^ h >>> 15, 1 | h);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const pick = (list, r) => list[Math.floor(r * list.length)];
const START = ['Al', 'Be', 'Cy', 'De', 'El', 'Fa', 'Ga', 'He', 'Io', 'Ja', 'Ka', 'Lo', 'Ma', 'Ne', 'Or', 'Pa', 'Ra', 'Sa', 'Ta', 'Ul', 'Ve', 'Xe', 'Yr', 'Zu'];
const MIDDLE = ['pha', 'tar', 'rix', 'don', 'nar', 'ven', 'kor', 'mel', 'sar', 'thi', 'ron', 'dan', 'lex', 'mar', 'nis', 'por', 'rel', 'sol'];
const END = ['is', 'us', 'a', 'on', 'ar', 'ix', 'or', 'ia', 'um', 'es', 'i', 'ae', 'os', 'an', 'en'];
const name = next => pick(START, next()) + (next() < 0.6 ? pick(MIDDLE, next()) : '') + pick(END, next());

/** Remembers what a grid cell holds, and forgets everything when it grows too large. */
function remember(make, limit = 40000) {
  const known = new Map();
  return (key, ...rest) => {
    if (known.has(key)) return known.get(key);
    if (known.size > limit) known.clear();
    const made = make(...rest);
    known.set(key, made);
    return made;
  };
}

// ---------------------------------------------------------------- galaxies

const corner = (x, y, salt) => random(x, y, salt)();
function noise(x, y, salt) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const mix = (p, q, t) => p + (q - p) * t;
  return mix(mix(corner(i, j, salt), corner(i + 1, j, salt), a), mix(corner(i, j + 1, salt), corner(i + 1, j + 1, salt), a), b);
}
/** The cosmic web: galaxies gather along threads, with wide voids between them. */
const thread = (x, y, salt) => Math.exp(-(((noise(x, y, salt) - 0.5) / 0.09) ** 2));
const crowding = (i, j) => 0.05 + 0.85 * Math.max(thread(i * 0.13, j * 0.13, 22), thread(i * 0.21, j * 0.21, 12) * 0.7);

export const FORMS = ['Spiral galaxy', 'Barred spiral galaxy', 'Elliptical galaxy', 'Irregular galaxy'];
const TINTS = [[0.5, 0.68, 1], [0.62, 0.6, 1], [0.45, 0.8, 0.95], [0.75, 0.62, 0.95]];
const makeGalaxy = remember((i, j) => {
  const next = random(i, j, 1), home = i === 0 && j === 0;
  if (!home && next() > crowding(i, j)) return null;
  const roll = next(), form = home || roll < 0.45 ? 0 : roll < 0.65 ? 1 : roll < 0.85 ? 2 : 3;
  const size = 0.35 + 0.65 * next() ** 1.7;
  return {
    type: 'galaxy', address: `${i}.${j}`, i, j, form, name: home ? 'Haven' : name(next),
    x: home ? 0 : (i + (next() - 0.5) * 0.5) * GALAXY_CELL, y: home ? 0 : (j + (next() - 0.5) * 0.5) * GALAXY_CELL,
    r: home ? 1 : size, angle: next() * TAU, tilt: form === 2 ? 0.65 + next() * 0.3 : 0.48 + next() * 0.45,
    arms: next() < 0.6 ? 2 : 3, twist: 2.6 + next() * 1.8, tint: pick(TINTS, next()), seed: next() * 100, billions: Math.round(20 + 480 * (home ? 0.6 : size ** 2)),
  };
});
export const galaxyAt = (i, j) => makeGalaxy(`${i}.${j}`, i, j);

/** Calls back for every galaxy whose cell touches a box. */
export function galaxiesIn(left, top, right, bottom, visit) {
  for (let i = Math.floor(left / GALAXY_CELL); i <= Math.ceil(right / GALAXY_CELL); i++)
    for (let j = Math.floor(top / GALAXY_CELL); j <= Math.ceil(bottom / GALAXY_CELL); j++) {
      const galaxy = galaxyAt(i, j);
      if (galaxy) visit(galaxy);
    }
}

/** World position to a position on the galaxy's own tilted disc, where its edge is at distance 1. */
export function toDisc({ x, y, r, angle, tilt }, wx, wy) {
  const dx = (wx - x) / r, dy = (wy - y) / r, c = Math.cos(angle), s = Math.sin(angle);
  return [dx * c + dy * s, (dy * c - dx * s) / tilt];
}
function fromDisc({ x, y, r, angle, tilt }, u, v) {
  const c = Math.cos(angle), s = Math.sin(angle), w = v * tilt;
  return [x + (u * c - w * s) * r, y + (u * s + w * c) * r];
}

/** How thickly stars lie at a point on the disc. The galaxy shader draws the same shape. */
function starlight({ form, arms, twist, seed }, u, v) {
  const rho = Math.hypot(u, v);
  if (rho > 0.96) return 0;
  if (form === 2) return Math.exp(-rho * 3.2) * 1.2;
  if (form === 3) return Math.exp(-rho * 2) * noise(u * 5 + seed, v * 5, 13) * 1.5;
  const wave = 0.5 + 0.5 * Math.cos(arms * (Math.atan2(v, u) - twist * Math.log(rho + 0.08)));
  return Math.exp(-rho * 2.1) * (0.2 + wave * wave) + Math.exp(-((rho / 0.16) ** 2));
}

// ------------------------------------------------------------------- stars

const CLASSES = [
  { name: 'Red dwarf', color: [1, 0.5, 0.32], heat: 3200, light: 0.25, size: 0.026 },
  { name: 'Orange star', color: [1, 0.72, 0.45], heat: 4600, light: 0.5, size: 0.034 },
  { name: 'Yellow star', color: [1, 0.9, 0.68], heat: 5800, light: 1, size: 0.04 },
  { name: 'White star', color: [0.9, 0.94, 1], heat: 8200, light: 2.2, size: 0.045 },
  { name: 'Blue giant', color: [0.58, 0.74, 1], heat: 19000, light: 6, size: 0.075 },
  { name: 'Red giant', color: [1, 0.42, 0.24], heat: 3500, light: 3, size: 0.095 },
];
const HOLE = { name: 'Supermassive black hole', color: [1, 0.72, 0.4], heat: 0, light: 6, size: 0.06 };
const PULSAR = { name: 'Pulsar', color: [0.7, 0.85, 1], heat: 600000, light: 1.4, size: 0.012 };

/** Which of the finest cells a star occupies, so that no two systems overlap. */
function starCell(galaxy, level, i, j) {
  const span = 4 ** (FINEST - level), next = random(galaxy.i, galaxy.j, level, i, j, 2);
  const fi = i * span + Math.floor(next() * span), fj = j * span + Math.floor(next() * span);
  if ((fi === 0 || fi === -1) && (fj === 0 || fj === -1)) return null; // the center belongs to the black hole
  return next() < 0.06 + starlight(galaxy, (fi + 0.5) / FINE, (fj + 0.5) / FINE) * 1.5 && Math.hypot(fi, fj) < FINE * 0.96 ? { fi, fj, next } : null;
}
const makeStar = remember((galaxy, level, i, j) => {
  const center = level < 0, cell = center ? { next: random(galaxy.i, galaxy.j, 3) } : starCell(galaxy, level, i, j);
  if (!cell) return null;
  for (let up = level - 1; up >= 0; up--) {
    const span = 4 ** (level - up), above = starCell(galaxy, up, Math.floor(i / span), Math.floor(j / span));
    if (above && above.fi === cell.fi && above.fj === cell.fj) return null;
  }
  const { fi, fj, next } = cell, roll = next();
  const kind = center ? HOLE : roll < 0.035 ? PULSAR : level < 2
    ? CLASSES[roll < 0.4 ? 4 : roll < 0.65 ? 5 : roll < 0.85 ? 3 : 2] : CLASSES[roll < 0.32 ? 0 : roll < 0.58 ? 1 : roll < 0.82 ? 2 : roll < 0.95 ? 3 : 4];
  const [x, y] = center ? [galaxy.x, galaxy.y] : fromDisc(galaxy, (fi + 0.5 + (next() - 0.5) * 0.3) / FINE, (fj + 0.5 + (next() - 0.5) * 0.3) / FINE);
  const reach = 0.3 * galaxy.tilt / FINE * galaxy.r;
  return {
    type: 'star', address: `${galaxy.address}/${level}.${i}.${j}`, galaxy, level, kind, x, y, reach, r: kind.size * reach,
    name: center ? `${galaxy.name} Heart` : name(next), hole: center, pulsar: kind === PULSAR, binary: !center && kind !== PULSAR && next() < 0.16,
    tilt: 0.42 + next() * 0.4, angle: next() * TAU, seed: next() * 100, age: (0.2 + next() * 11).toFixed(1),
  };
});
export const starAt = (galaxy, level, i, j) => makeStar(`${galaxy.address}/${level}.${i}.${j}`, galaxy, level, i, j);
export const heart = galaxy => starAt(galaxy, -1, 0, 0);
export const cellSize = (galaxy, level) => galaxy.r / 24 / 4 ** level;

/** Calls back for every star of one level whose cell touches a box in world space. */
export function starsIn(galaxy, level, left, top, right, bottom, visit) {
  const n = 24 * 4 ** level, corners = [[left, top], [right, top], [left, bottom], [right, bottom]].map(([x, y]) => toDisc(galaxy, x, y));
  const range = axis => { const all = corners.map(c => c[axis]); return [Math.floor(Math.max(-1, Math.min(...all)) * n), Math.floor(Math.min(1, Math.max(...all)) * n)]; };
  const [i0, i1] = range(0), [j0, j1] = range(1);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const star = starAt(galaxy, level, i, j);
    if (star) visit(star);
  }
}

// ----------------------------------------------------------------- planets

export const WORLDS = [
  { name: 'Barren world', lines: ['Nothing has moved here but falling rock.', 'Its craters are older than its sun looks.'] },
  { name: 'Desert world', lines: ['Dust storms cross it from pole to pole.', 'Dry riverbeds, and no one to say when they ran.'] },
  { name: 'Ocean world', lines: ['Blue all the way round, with islands for punctuation.', 'It rains here. It has always rained here.'] },
  { name: 'Gas giant', lines: ['No ground at all, only deeper weather.', 'One of its storms could swallow a smaller world.'] },
  { name: 'Ice world', lines: ['A white shell over a sea nobody has seen.', 'The cracks glow faintly blue at dawn.'] },
  { name: 'Lava world', lines: ['So close to its sun that the rock never set.', 'The night side is the bright side.'] },
];
const [BARREN, DESERT, OCEAN, GAS, ICE, LAVA] = WORLDS.keys();

/** The planets of a star, made the first time someone looks. */
export function planetsOf(star) {
  if (star.planets) return star.planets;
  const next = random(star.galaxy.i, star.galaxy.j, Math.floor(star.seed * 1e6), 4);
  const count = star.hole ? 0 : star.pulsar ? 2 : 3 + Math.floor(next() * 6), first = star.binary ? 0.26 : 0.17;
  star.belt = count > 3 && next() < 0.55 ? 1 + Math.floor(next() * (count - 2)) : -1; // after which planet the asteroids lie
  const gap = (0.95 - first) / (count + (star.belt >= 0 ? 1 : 0));
  star.beltAt = first + gap * (star.belt + 1);
  star.planets = Array.from({ length: count }, (_, n) => {
    const orbit = first + gap * (n + (star.belt >= 0 && n > star.belt ? 1 : 0) + (next() - 0.5) * 0.3), warmth = Math.sqrt(star.kind.light) / orbit, roll = next();
    const world = star.pulsar ? BARREN : warmth > 6.5 ? (roll < 0.65 ? LAVA : BARREN) : warmth > 1.5 && warmth < 4.2 && roll < 0.5 ? OCEAN : orbit > 0.42 && roll < 0.75 ? GAS : warmth < 1.9 ? ICE : roll > 0.7 ? BARREN : DESERT;
    const gas = world === GAS, size = gas ? 0.0135 + next() * 0.007 : 0.0045 + next() * 0.004;
    return {
      type: 'planet', address: `${star.address}/${n}`, star, n, world, orbit, r: size * star.reach, name: `${star.name} ${'bcdefghijk'[n]}`,
      phase: next() * TAU, speed: 0.022 * (0.3 / orbit) ** 1.5, seed: next() * 100, ringed: gas && next() < 0.55, living: world === OCEAN && next() < 0.3,
      moons: Array.from({ length: Math.floor(next() * (gas ? 4 : 2.2)) }, (_, m) => ({ orbit: (gas ? 3 : 2.4) + m * 1.1 + next() * 0.4, size: 0.1 + next() * 0.14, phase: next() * TAU, speed: 0.16 / (m + 1), seed: next() * 100 })),
      km: Math.round(size * (gas ? 3.9e6 : 1.1e6) / 100) * 100, degrees: Math.round(world === OCEAN ? 14 * warmth - 18 : 278 * warmth ** 0.5 / 1.6 - 273 + (world === LAVA ? 600 : 0)), hours: Math.round(8 + next() * 60), line: pick(WORLDS[world].lines, next()),
    };
  });
  return star.planets;
}

/** Where a body is at a moment. Only planets move. */
export function place(body, time) {
  if (body.type !== 'planet') return [body.x, body.y];
  const { star, orbit, phase, speed } = body, a = phase + time * speed, u = Math.cos(a) * orbit, v = Math.sin(a) * orbit * star.tilt, c = Math.cos(star.angle), s = Math.sin(star.angle);
  return [star.x + (u * c - v * s) * star.reach, star.y + (u * s + v * c) * star.reach];
}

/** Finds a body from its address, such as "0.0/3.120.-88/2". Returns null for anything that is not there. */
export function find(address) {
  if (!/^-?\d+\.-?\d+(\/-?\d+\.-?\d+\.-?\d+(\/\d+)?)?$/.test(address ?? '')) return null;
  const [g, s, p] = address.split('/'), galaxy = galaxyAt(...g.split('.').map(Number));
  if (!galaxy || !s) return galaxy;
  const [level, i, j] = s.split('.').map(Number);
  if (level > FINEST || level < 0 && s !== '-1.0.0') return null;
  const star = starAt(galaxy, level, i, j);
  return p === undefined || !star ? star : planetsOf(star)[p] ?? null;
}
