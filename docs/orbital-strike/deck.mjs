// The mining deck of Theta-7: its floor plan, its geometry and how things move through it.
import { at, box, gem, loft, rgb, span, torus, tube } from '../shared/gl.mjs';

/** Five corridors: center x, center z, width, depth. */
const HALLS = [[0, 0, 8, 30], [15, 0, 8, 30], [-15, 0, 8, 30], [0, 15, 40, 8], [0, -15, 40, 8]];
/** Cargo to hide behind: x, z, width, height, depth. */
const CRATES = [[-2.6, 4.5, 1.6, 1.3, 1.6], [2.4, -4, 1.7, 1.5, 1.7], [2.7, 5.9, 1.2, 1.1, 1.2], [13, -2, 1.7, 1.4, 1.7], [17, 5.5, 1.6, 1.2, 1.6], [-17, 1.5, 1.8, 1.5, 1.8], [-13, -5.5, 1.5, 1.2, 1.5],
  [-7.5, 13.2, 1.7, 1.4, 1.7], [7.5, 16.8, 1.6, 1.2, 1.6], [7.8, -13.2, 1.7, 1.5, 1.7], [-7.5, -16.8, 1.6, 1.2, 1.6]];
export const TERMINALS = [[3.1, 9, -1], [-3.1, -9, 1], [18.1, 3, -1], [-18.1, -3, 1], [10, 11.9, 0]];
export const LAMPS = HALLS.flatMap(([x, z, w, d], i) => [-12, -4.5, 4.5, 12].map(o => ({ x: w > d ? x + o * 1.25 : x, z: w > d ? z : z + o * 0.72, long: w > d, color: [0x8fffe2, 0x9fd4ff, 0x9fd4ff, 0xffb45a, 0xff7a5e][i] })));

export const inside = (x, z, margin = 0) => HALLS.some(([cx, cz, w, d]) => Math.abs(x - cx) <= w / 2 - margin && Math.abs(z - cz) <= d / 2 - margin);
const crateAt = (x, z, margin) => CRATES.find(([cx, cz, w, , d]) => Math.abs(x - cx) < w / 2 + margin && Math.abs(z - cz) < d / 2 + margin);
/** Can something `margin` wide stand here? */
export const clear = (x, z, margin = 0.7) => inside(x, z, margin + 0.2) && !crateAt(x, z, margin * 0.8);

const solid = (x, y, z) => {
  if (y < 0 || y > 4 || !inside(x, z)) return true;
  const crate = crateAt(x, z, 0);
  return Boolean(crate && y < crate[3]);
};
/** Distance along a ray to the first wall, floor or crate. */
export function trace([x, y, z], [dx, dy, dz], reach = 55) {
  for (let t = 0.1; t < reach; t += 0.12) if (solid(x + dx * t, y + dy * t, z + dz * t)) return t - 0.06;
  return reach;
}
export function sees(a, b) {
  const d = b.map((v, i) => v - a[i]), length = Math.hypot(...d);
  return trace(a, d.map(v => v / length), length) >= length;
}

// ------------------------------------------------------------- pathfinding
// Every drone shares one map of walking distance to the player.

const N = 42, cell = v => Math.floor(v + N / 2), middle = i => i - N / 2 + 0.5;
const open = Array.from({ length: N * N }, (_, i) => clear(middle(i % N), middle(Math.floor(i / N)), 0.55));
export const SPOTS = open.flatMap((free, i) => (free ? [[middle(i % N), middle(Math.floor(i / N))]] : []));
const steps = new Int16Array(N * N), line = new Int32Array(N * N);
const AROUND = [1, -1, N, -N];

export function mapFrom(x, z) {
  steps.fill(-1);
  let head = 0, tail = 0;
  const start = cell(z) * N + cell(x);
  steps[start] = 0;
  line[tail++] = start;
  while (head < tail) {
    const i = line[head++];
    for (const step of AROUND) if (steps[i + step] === -1 && open[i + step]) { steps[i + step] = steps[i] + 1; line[tail++] = i + step; }
  }
}
/** Direction from here toward the player, around corners and cargo. */
export function heading(x, z) {
  const i = cell(z) * N + cell(x);
  let best = null, least = steps[i] < 0 ? Infinity : steps[i];
  for (const step of [...AROUND, N + 1, N - 1, 1 - N, -N - 1]) if (steps[i + step] >= 0 && steps[i + step] < least) { least = steps[i + step]; best = i + step; }
  if (best === null) return [0, 0];
  const dx = middle(best % N) - x, dz = middle(Math.floor(best / N)) - z, length = Math.hypot(dx, dz) || 1;
  return [dx / length, dz / length];
}

// ---------------------------------------------------------------- geometry

/** Fine surface detail, computed from world position so it needs no textures. */
export const SURFACE = /* glsl */`
  if (kind == 1) {                                     // deck plates, polished by traffic
    vec2 q = p.xz / 2., f = abs(fract(q) - .5); float seam = smoothstep(.49, .475, max(f.x, f.y));
    float tread = smoothstep(.12, .05, abs(abs(fract(p.x * 3. + floor(p.z * 3.) * .5) - .5) - .2)) * smoothstep(.5, .3, abs(fract(p.z * 3.) - .5));
    float wear = noise(p.xz * .7) * .6 + noise(p.xz * 3.1) * .4;
    albedo *= mix(.35, 1., seam) * (.75 + .5 * wear) * (1. - tread * .18); gloss = mix(.2, .95, wear) * seam;
    vec3 r = reflect(normalize(p - uEye), vec3(0, 1, 0)); vec2 hit = p.xz + r.xz * (3.8 / max(r.y, .05));
    for (int i = 0; i < uLightCount; i++) { vec4 l = uLights[i * 2]; if (l.y < 3.) continue; vec2 o = abs(hit - l.xz) - (abs(l.w - 11.) < .01 ? vec2(1.2, .1) : vec2(.1, 1.2)); float spill = .25 + 1.3 * (1. - r.y); albedo += uLights[i * 2 + 1].rgb * .035 * exp(-dot(max(o, 0.), max(o, 0.)) / (spill * spill)) * gloss; }
    glow = .55 * gloss;
  } else if (kind == 2) {                              // wall panels
    float along = abs(n.x) > abs(n.z) ? p.z : p.x; vec2 q = vec2(along / 2., p.y); vec2 f = abs(fract(q) - .5);
    float seam = smoothstep(.492, .48, f.x) * smoothstep(.008, .02, abs(p.y - 1.35)) * smoothstep(.008, .02, abs(p.y - 2.75));
    float scuff = noise(vec2(along, p.y) * 2.3) * .6 + noise(vec2(along, p.y) * 9.) * .4;
    albedo *= mix(.3, 1., seam) * (.7 + .55 * scuff); gloss = .35 + .4 * scuff;
    float vent = step(.5, hash(vec2(floor(along / 2.), 3.))) * step(abs(p.y - 2.05), .34) * step(f.x, .26);
    albedo *= 1. - vent * .75 * step(.5, fract(p.y * 12.));
  } else if (kind == 3) gloss = .75;
  else if (kind == 5) {                                // a window: stars, and the planet Theta-7 orbits
    vec3 d = normalize(p - uEye); float turn = uTime * .006; d.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * d.xz;
    vec2 g = vec2(atan(d.z, d.x) * 40., d.y * 46.), cell = floor(g); float pickStar = hash(cell);
    vec3 sky = vec3(.006, .01, .018) + step(.86, pickStar) * smoothstep(.16, 0., length(fract(g) - .3 - .4 * vec2(hash(cell + 3.), hash(cell + 7.)))) * mix(vec3(.7, .85, 1.3), vec3(1.3, 1., .7), hash(cell + 11.)) * 1.6;
    vec3 c = vec3(1.35, -1.15, -2.1), sun = normalize(vec3(-.75, .5, -.2)); float along = dot(d, c), miss = dot(c, c) - along * along, r2 = 2.6;
    sky += vec3(.16, .42, .62) * smoothstep(1.3, 1., miss / r2) * step(0., along) * .45;
    if (along > 0. && miss < r2) {
      vec3 s = (d * (along - sqrt(r2 - miss)) - c) / sqrt(r2); float day = smoothstep(-.12, .5, dot(s, sun)), rim = pow(1. - max(dot(s, -d), 0.), 3.);
      // Two stacks of noise, one for land and one for weather, sharpened toward the small scales.
      float land = 0., cloud = 0., size = 3., part = .5;
      for (int i = 0; i < 5; i++) { vec2 o = vec2(float(i) * 7.1, uTime * .004); land += part * noise(s.xy * size + s.z * size * .7 + o.x); cloud += part * noise(vec2(s.x + s.z * .6, s.y * 2.2) * size * 1.4 + o); size *= 2.3; part *= .55; }
      vec3 ground = mix(vec3(.012, .05, .1), mix(vec3(.17, .1, .055), vec3(.07, .1, .05), noise(s.zx * 6.)), smoothstep(.5, .56, land));
      sky = mix(ground, vec3(.5, .55, .6), smoothstep(.5, .8, cloud) * .85) * day * .85 + vec3(.12, .34, .55) * rim * (day * .8 + .05);
    }
    albedo = sky; gloss = .5; glow = 1.15;
  }
  else if (kind == 4) { float f = step(.5, fract((p.x + p.z + p.y) * 2.6)); albedo = mix(albedo * (.7 + .5 * noise((p.xz + p.y) * 5.)), vec3(.02), f * step(abs(p.y - .22), .09)); gloss = .4; }`;

const steel = rgb(0x5d7374), plate = rgb(0x33474a), dark = rgb(0x1a2527), amber = rgb(0xffb14a), cyan = rgb(0x6ff2dc);
const panel = { kind: 2 }, metal = { kind: 3 };
const slab = (y0, in0, y1, in1) => loft([0.5, -0.5].map(x => [[x, y0, in0], [x, y1, in1], [x, y1, in1 - 0.4], [x, y0, in0 - 0.4]]));

/** Build every mesh the game needs. Wall pieces face +Z and are one meter wide. */
export function buildDeck(view) {
  const wall = view.mesh([
    [slab(0, 0.72, 0.8, 0.12), at(0, 0, 0), plate, panel], [slab(0.8, 0.12, 3.2, 0.12), at(0, 0, 0), plate, panel], [slab(3.2, 0.12, 4, 0.72), at(0, 0, 0), dark, panel],
    [box(1.01, 0.07, 0.08), at(0, 0.82, 0.16), steel, metal], [box(1.01, 0.09, 0.09), at(0, 3.16, 0.16), steel, metal], [tube(0.06, 0.06, 1.01, 6), at(0, 3.42, 0.42, 0, 0, Math.PI / 2), steel, metal],
    [box(0.92, 0.035, 0.03), at(0, 0.93, 0.14), cyan, { glow: 1.6 }],
  ]);
  // The same wall with its middle cut out for glass.
  const port = view.mesh([
    [slab(0, 0.72, 0.8, 0.12), at(0, 0, 0), plate, panel], [slab(3.2, 0.12, 4, 0.72), at(0, 0, 0), dark, panel], [box(1.01, 2.4, 0.02), at(0, 2, -0.08), [1, 1, 1], { kind: 5 }],
    [box(1.01, 0.16, 0.26), at(0, 0.84, 0.04), steel, metal], [box(1.01, 0.16, 0.26), at(0, 3.14, 0.04), steel, metal], [tube(0.06, 0.06, 1.01, 6), at(0, 3.42, 0.42, 0, 0, Math.PI / 2), steel, metal],
  ]);
  const mullion = view.mesh([[box(0.14, 2.4, 0.28), at(0, 2, 0.05), steel, metal]]);
  const floor = view.mesh([[box(46, 0.1, 44), at(0, -0.05, 0), rgb(0x3a4648), { kind: 1 }], [box(46, 0.1, 44), at(0, 4.05, 0), dark, panel]]);
  const post = view.mesh([[tube(0.82, 0.82, 4, 8), at(0, 2, 0, Math.PI / 8), dark, metal], ...[0.9, 3.1].map(y => [tube(0.86, 0.86, 0.12, 8), at(0, y, 0, Math.PI / 8), amber, { glow: y > 2 ? 0.7 : 0 }])]);
  const lamp = view.mesh([[box(2.6, 0.1, 0.34), at(0, 3.93, 0), dark], [box(2.4, 0.05, 0.18), at(0, 3.87, 0), [1, 1, 1], { glow: 4 }]]);
  const crate = view.mesh([[box(1), at(0, 0.5, 0), rgb(0xb8733a), { kind: 4 }], ...[-1, 1].flatMap(x => [-1, 1].map(z => [box(0.09, 1.02, 0.09), at(x * 0.47, 0.51, z * 0.47), steel, metal])), [box(1.02, 0.06, 1.02), at(0, 0.98, 0), steel, metal]]);
  const terminal = view.mesh([[box(0.7, 1.1, 0.5), at(0, 0.55, 0), dark, metal], [box(0.8, 0.62, 0.08), at(0, 1.42, 0, 0, -0.3), steel, metal]]);
  const display = view.mesh([[box(0.68, 0.48, 0.02), at(0, 1.43, 0.05, 0, -0.3), [1, 1, 1], { glow: 1 }], [box(0.5, 0.05, 0.02), at(0, 0.9, 0.26), [1, 1, 1], { glow: 1 }]]);

  // Arches cross each hall wherever it has walls on both sides.
  const arches = [];
  for (const [cx, cz, w, d] of HALLS) for (let o = -17.5; o <= 17.5; o += 5) {
    const long = w > d, [x, z] = long ? [cx + o, cz] : [cx, cz + o], half = 3.86;
    if (Math.abs(o) > Math.max(w, d) / 2 || [-1, 1].some(side => inside(x + (long ? 0 : side * 4.6), z + (long ? side * 4.6 : 0)))) continue;
    const ring = [[-half + 0.7, 0.05], [-half, 0.8], [-half, 3.2], [-half + 0.7, 3.95], [half - 0.7, 3.95], [half, 3.2], [half, 0.8], [half - 0.7, 0.05]];
    ring.slice(1).forEach((p, i) => { const point = ([side, y]) => (long ? [x, y, z + side] : [x + side, y, z]); arches.push([box(1), span(point(ring[i]), point(p), 0.26, 0.34), steel, metal]); });
  }
  const arch = view.mesh(arches);

  const walls = [], posts = [], ports = [], mullions = [];
  for (let x = -21.5; x < 22; x++) for (let z = -20.5; z < 21; z++) {
    if (!inside(x, z)) continue;
    for (const [dx, dz, yaw] of [[1, 0, -Math.PI / 2], [-1, 0, Math.PI / 2], [0, 1, Math.PI], [0, -1, 0]]) {
      if (inside(x + dx, z + dz)) continue;
      // Long runs of the outer hull are glass, broken every five meters.
      const place = at(x + dx / 2, 0, z + dz / 2, yaw), along = dx ? z : x, outer = Math.abs(dx ? x : z) > 18;
      const glass = outer && Math.abs(along) < 13 && Math.floor(Math.abs(along)) % 5 !== 2;
      (glass ? ports : walls).push(place);
      if (glass && Math.floor(Math.abs(along)) % 5 === 0) mullions.push(place);
    }
    for (const dx of [1, -1]) for (const dz of [1, -1]) if (inside(x + dx, z) && inside(x, z + dz) && !inside(x + dx, z + dz)) posts.push(at(x + dx / 2, 0, z + dz / 2));
  }
  const crates = CRATES.map(([x, z, w, h, d]) => at(x, 0, z, 0, 0, 0, w, h, d));

  return {
    /** `power(i)` gives each lamp its color and strength this frame. */
    draw(power) {
      view.draw(floor, at(0, 0, 0));
      view.draw(arch, at(0, 0, 0));
      for (const place of walls) view.draw(wall, place);
      for (const place of ports) view.draw(port, place);
      for (const place of mullions) view.draw(mullion, place);
      for (const place of posts) view.draw(post, place);
      for (const place of crates) view.draw(crate, place);
      // The light's range also tells the floor shader which way the fixture runs.
      LAMPS.forEach(({ x, z, long, color }, i) => {
        const shine = power(rgb(color), i);
        view.draw(lamp, at(x, 0, z, long ? 0 : Math.PI / 2), shine);
        view.light(x, 3.5, z, shine.map(v => v * 1.7), long ? 11 : 11.5);
      });
    },
    terminal(x, z, facing, done, time) {
      const yaw = facing * Math.PI / 2, color = done ? rgb(0xffa94f, 0.5) : rgb(0x59f5d2, 0.7 + 0.2 * Math.sin(time * 3));
      view.draw(terminal, at(x, 0, z, yaw));
      view.draw(display, at(x, 0, z, yaw), color);
      view.light(x + Math.sin(yaw) * 0.7, 1.7, z + Math.cos(yaw) * 0.7, color.map(v => v * 2), 5);
    },
  };
}

/** Drones, weapons and small parts. All of them face -Z. */
export function buildParts(view) {
  const eye = z => [gem(0.17, 0.12), at(0, 0, z), [1, 1, 1], { glow: 3 }];
  const hull = rgb(0x8fa3a7), shell = rgb(0xc4d3d6), gunmetal = rgb(0x46565a), barrel = rgb(0x7b8d90);
  const fins = (n, r, size) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 + 0.5; return [tube(0.16 * size, 0.02, 0.75 * size, 4), at(Math.cos(a) * r, 0, Math.sin(a) * r, -a, 0, -Math.PI / 2), shell, metal]; });
  const drone = {
    scout: view.mesh([[gem(0.5, 0.34), at(0, 0, 0), hull, metal], [box(0.16, 0.1, 1), at(0.36, 0, -0.1, 0.2), shell, metal], [box(0.16, 0.1, 1), at(-0.36, 0, -0.1, -0.2), shell, metal], eye(-0.42)]),
    hunter: view.mesh([[gem(0.46, 0.62), at(0, 0, 0), hull, metal], ...fins(3, 0.66, 1), [tube(0.09, 0.06, 0.8, 6), at(0, -0.24, -0.45, 0, Math.PI / 2), shell, metal], eye(-0.4)]),
    heavy: view.mesh([[gem(0.86, 0.72), at(0, 0, 0, Math.PI / 4), hull, metal], ...fins(4, 1.02, 1.3), ...[-0.5, 0.5].map(x => [tube(0.15, 0.12, 1, 8), at(x, -0.2, -0.5, 0, Math.PI / 2), shell, metal]), eye(-0.72)]),
    warden: view.mesh([[gem(1.15, 1.1), at(0, 0, 0), dark, metal], ...fins(6, 1.6, 2), [gem(0.5, 0.42), at(0, 0, -0.82), [1, 1, 1], { glow: 5 }]]),
  };
  const halo = view.mesh([[torus(1, 0.07, 20, 5), at(0, 0, 0), [1, 1, 1], { glow: 2.2 }]]);
  const shard = view.mesh([[gem(0.16, 0.24), at(0, 0, 0), shell, metal]]);
  const pickup = view.mesh([[gem(0.24, 0.32), at(0, 0, 0), [1, 1, 1], { glow: 1.8 }]]);
  const grip = [box(0.075, 0.2, 0.1), at(0, -0.14, 0.12, 0, 0.3), dark];
  const guns = [
    view.mesh([[box(0.085, 0.1, 0.4), at(0, 0, 0), gunmetal, metal], [box(0.095, 0.04, 0.27), at(0, 0.06, -0.03), barrel, metal], [tube(0.026, 0.022, 0.3, 8), at(0, 0.012, -0.3, 0, Math.PI / 2), barrel, metal], [box(0.012, 0.012, 0.2), at(0, 0.085, -0.04), rgb(0x8fffe2), { glow: 1.1 }], [box(0.09, 0.022, 0.05), at(0, -0.01, 0.17), rgb(0x8fffe2), { glow: 0.7 }], grip]),
    view.mesh([[box(0.12, 0.11, 0.42), at(0, 0, 0.03), rgb(0x5a4430), metal], ...[-0.032, 0.032].map(x => [tube(0.031, 0.031, 0.46, 8), at(x, 0.02, -0.36, 0, Math.PI / 2), barrel, metal]), [box(0.13, 0.055, 0.17), at(0, -0.035, -0.3), gunmetal, metal], [box(0.012, 0.012, 0.24), at(0, 0.064, 0.02), rgb(0xffb45a), { glow: 1.1 }], grip]),
  ];
  return { drone, halo, shard, pickup, guns };
}
