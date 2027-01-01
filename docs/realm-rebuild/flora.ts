import { passAt, passDistance } from "./passroad.js";
import { bareRock } from "./crags.js";
import { alpineHeight, groundAt, shelfDistance, terraceNorth } from "./terrain.js";
import type { Plan } from "./sim.js";
import type { V } from "./engine.js";

// Each species has its own local geometry. Roots and wind variation are
// separate so hundreds of trees share a single vertex buffer.
export type Stand = {
  name: string;
  vertices: number[];
  roots: number[];
  ground: boolean;
  spray?: { start: number; kind: 1 | 2 };
};
const { sin, cos, PI, abs, sqrt } = Math;
const turn = 2 * PI;
const polar = (p: V, a: number, r: number, y: number): V => [
  p[0] + sin(a) * r,
  p[1] + y,
  p[2] + cos(a) * r,
];
const between = (a: V, b: V, t: number): V =>
  a.map((v, i) => v + (b[i] - v) * t) as V;
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const normal = (a: V, b: V): V => {
  const n = [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const d = Math.hypot(...n) || 1;
  return n.map((v) => v / d) as V;
};
export function planting(seed = 8321) {
  const placementSeed = (2510239771 + seed - 8321) >>> 0;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const range = (a: number, b: number) => a + (b - a) * random();
  const stands: Stand[] = [];
  let vertices: number[] = [];
  function tri(a: V, b: V, c: V, color: number, light = 1, leaf = false) {
    const n = normal(sub(b, a), sub(c, a));
    if (leaf) {
      if (n[1] < 0) for (let k = 0; k < 3; k++) n[k] *= -1;
      n[1] += 0.48;
      const d = Math.hypot(...n);
      for (let i = 0; i < 3; i++) n[i] /= d;
    }
    const rgb = [color >> 16, (color >> 8) & 255, color & 255].map((k) =>
      Math.min(1, (k * light) / 255),
    );
    for (const v of [a, b, c]) vertices.push(...v, ...n, ...rgb);
  }
  function finish(name: string, ground = false) {
    const batch: Stand = { name, ground, vertices, roots: [] };
    vertices = [];
    stands.push(batch);
    return batch;
  }
  function plant(
    group: Stand,
    x: number,
    z: number,
    size: number,
    tint = 1,
    warmth = 0,
  ) {
    const a = random() * turn;
    // Cull after the random draw so clearing a plot doesn't shift the
    // forest. Keep the crane sweep and the approaches free of branches.
    if (shelfDistance(x, z) < (group.ground ? 2.84 : 4.25)) return;
    if (z < -9) {
      // Keep the two roadside landings clear of heather under the planks.
      if (group.ground && z > -43.32 && z < -36.19) {
        const dx = abs(x - (x < 9 ? -6 : 24));
        if (dx < 3.06 && z < passAt(x) - 0.24) return;
      }
      const spread = group.ground ? 0.28 : size * 0.3;
      if (
        abs(x - 9) <= 19 + spread &&
        z >= terraceNorth - spread &&
        z <= -44 + spread
      ) return;
      if (z >= -44 && abs(x - (x < 9 ? 2 : 16)) <= 2 + spread) return;
    }
    const y = groundAt(x, z);
    if (!group.ground) {
      if (x > 8 && x < 22 && z < -11 && z > -18) return;
      if (x > 80 && x < 101 && z > -39 && z < -26) return;
      if (bareRock(x, z) || passDistance(x, z) < 2.25) return;
      // Keep the exposed verge low through the bends above the water.
      if (x > 19 && x < 37 && z > passAt(x) && z < passAt(x) + 7) return;
      // Avoid placing roots on the steep faces above the river.
      const r = size * 0.086;
      for (const [u, v] of [
        [r, 0],
        [-r, 0],
        [0, r],
        [0, -r],
      ])
        if (abs(groundAt(x + u, z + v) - y) > r * 1.04) return;
    }
    group.roots.push(x, y, z, size, cos(a), sin(a), tint, warmth);
  }
  // Tapering bark, flare at the root, bends at branch junctions.
  function bough(a: V, b: V, r: number, s: number, color: number, n = 5) {
    const dir = sub(b, a),
      u = normal(dir, abs(dir[0]) > abs(dir[1]) ? [0, 1, 0] : [1, 0, 0]),
      v = normal(u, dir);
    const at = (p: V, t: number, w: number): V =>
      p.map((x, i) => x + w * (u[i] * sin(t) + v[i] * cos(t))) as V;
    for (let i = 0; i < n; i++) {
      const t = (i * turn) / n,
        next = t + turn / n;
      const m = at(a, t, r),
        l = at(a, next, r),
        k = at(b, next, s),
        h = at(b, t, s);
      const light = range(0.76, 1.14);
      tri(m, l, k, color, light);
      tri(m, k, h, color, light);
    }
  }
  function trunk(top: V, bark: number) {
    const base: V = [0, 0.024, 0],
      mid: V = [0.009, 0.216, -0.014];
    bough([0, -0.112, 0], base, 0.046, 0.037, bark, 8);
    bough(base, mid, 0.037, 0.023, bark, 8);
    bough(mid, top, 0.024, 0.01, bark, 7);
    for (let j = 0; j < 6; j++) {
      const a = (turn * j) / 6;
      bough(
        [0, 0.068, 0],
        polar(base, a, range(0.067, 0.108), -0.138),
        0.021,
        0.008,
        bark,
        4,
      );
    }
  }
  // Build a separate set of folded, fixed sprays after the woody part of
  // each species. No leaf turns to face the camera. Every six vertices
  // carry one twig from the stem (base) to its growing tip.
  let leaves: number[] = [];
  function spray(base: V, tip: V, right: V, color: number, tone: number) {
    const point = (a: V, w: number): V => [
      a[0] + right[0] * w,
      a[1] + right[1] * w,
      a[2] + right[2] * w,
    ];
    const a = point(base, -1),
      b = point(base, 1),
      c = point(tip, 1),
      d = point(tip, -1);
    const wood = vertices;
    vertices = leaves;
    tri(a, b, c, color, tone, true);
    tri(a, c, d, color, tone, true);
    vertices = wood;
  }
  function crown(name: string, kind: 1 | 2) {
    const start = vertices.length / 9;
    const stand = finish(name);
    stand.vertices = stand.vertices.concat(leaves);
    stand.spray = { start, kind };
    leaves = [];
    return stand;
  }
  function fir(lean: number, shade: number, tiers: number) {
    const bark = 0x654739;
    const peak: V = [lean, 0.97, 0.02];
    trunk(peak, bark);
    const arms = tiers > 8 ? 7 : 6;
    for (let j = 0; j < tiers; j++) {
      const t = j / tiers;
      const hub = between([0.009, 0.213, -0.014], peak, t);
      const spin = j * 2.398 + range(-0.43, 0.43);
      for (let k = 0; k < arms; k++) {
        const a = spin + (turn * (k + range(-0.19, 0.19))) / arms;
        const r = (0.251 - 0.2 * t) * range(0.72, 1.18);
        const drop = range(0.31, 0.68) - 0.84 * t;
        const end = polar(hub, a, r, -r * drop);
        const elbow = polar(
          hub,
          a + 0.047,
          r * 0.54,
          -r * (0.07 + drop * 0.37),
        );
        if (tiers > 8 || j < 3) bough(hub, elbow, 0.007, 0.0024, bark, 3);
        const light = range(0.77, 1.13) + 0.52 * t;
        const side = (w: number, u: number): V => [
          r * w * cos(a),
          u * r,
          -r * w * sin(a),
        ];
        spray(hub, end, side(0.45, range(-0.13, 0.13)), shade, light * 0.88);
        for (const d of [-1, 1]) {
          const top = polar(hub, a, r * 0.33, r * (0.26 + t * 0.39));
          const low = polar(end, a + 1.57, d * r * 0.14, -r * 0.06);
          spray(hub, low, side(0.21 * d, 0.38), shade, light);
          spray(hub, top, side(0.25 * d, 0.05), shade, light * 1.13);
          if (tiers > 8) {
            const out = polar(
              elbow,
              a + d * 0.78,
              r * range(0.46, 0.63),
              -r * range(0.11, 0.27),
            );
            spray(
              between(hub, elbow, 0.6),
              out,
              side(0.25 * d, 0.18),
              shade,
              light * 1.18,
            );
          }
        }
      }
    }
    for (let j = 0; j < 7; j++) {
      const a = j * 2.4;
      spray(
        between([0, 0, 0], peak, 0.83 + j * 0.018),
        polar(peak, a, 0.069 - j * 0.011, range(-0.04, -0.003) + j * 0.014),
        [(0.044 - j * 0.004) * cos(a), 0, -(0.044 - j * 0.004) * sin(a)],
        shade,
        1.07 + j * 0.046,
      );
    }
    return crown("fir" + tiers, 1);
  }
  function maple(
    shade: number,
    bark: number,
    form: "upright" | "wide" | "birch" | "leaning",
  ) {
    const slim = form === "birch";
    const joint: V = [0.026, 0.479, -0.021];
    trunk(joint, bark);
    if (slim) {
      // Short dark lenticels following the curve of the white bark.
      for (let j = 0; j < 24; j++) {
        const y = 0.068 + 0.015 * j,
          angle = j * 2.4;
        const upper = y > 0.216;
        const pos = upper
          ? between([0.009, 0.216, -0.014], joint, (y - 0.216) / 0.263)
          : between([0, 0.024, 0], [0.009, 0.216, -0.014], (y - 0.024) / 0.192);
        const r = upper
          ? 0.025 - (0.014 * (y - 0.216)) / 0.263
          : 0.038 - (0.014 * (y - 0.024)) / 0.192;
        tri(
          polar(pos, angle - 0.54, r, 0),
          polar(pos, angle, r + 0.002, 0.006),
          polar(pos, angle + 0.54, r, 0.002),
          0x51453d,
        );
      }
    }
    // Follow a few main limbs all the way out to their forked tips.
    // A leaning riverside tree has a low spreading side and a high leader.
    const wide = form === "wide";
    const riverside = form === "leaning";
    const arms = slim ? 5 : riverside ? 6 : 7;
    const width = slim ? 0.59 : wide ? 1.16 : 1;
    for (let j = 0; j < arms; j++) {
      const angle = j * 2.399 + range(-0.23, 0.23);
      const t = j / (arms - 1);
      const spread = width * (0.293 - 0.19 * t * t) * range(0.78, 1.17);
      const rise =
        (wide ? 0.069 : 0.13) +
        t * (wide ? 0.268 : 0.346) +
        range(-0.058, 0.053);
      const base = between([0.009, 0.216, -0.014], joint, 0.43 + 0.57 * t);
      const fork = polar(
        base,
        angle - 0.26,
        spread * 0.33,
        (joint[1] - base[1] + rise) * 0.51,
      );
      const elbow = polar(joint, angle, spread * 0.67, rise * 0.67);
      const tip = polar(joint, angle - 0.11, spread, rise);
      if (riverside) {
        for (const p of [fork, elbow, tip]) p[0] += (p[1] - base[1]) * 0.29;
      }
      bough(base, fork, 0.019, 0.016, bark, 7);
      bough(fork, elbow, 0.016, 0.012, bark, 6);
      bough(elbow, tip, 0.012, 0.005, bark, 5);
      for (let l = 0; l < 5; l++) {
        const stem =
          l < 2
            ? between(fork, elbow, 0.54 + l * 0.42)
            : between(elbow, tip, 0.33 * (l - 1));
        const heading = angle + (l % 2 ? 1 : -1) * range(0.55, 1.42);
        const reach = range(0.08, 0.146) * width;
        const twig = polar(
          stem,
          heading,
          reach,
          range(0.036, 0.146) * (slim ? 1.19 : 1),
        );
        const kink = polar(
          between(stem, twig, 0.54),
          heading + 1.57,
          0.023,
          0.024,
        );
        bough(stem, kink, 0.008, 0.005, bark, 4);
        bough(kink, twig, 0.005, 0.002, bark, 3);
        const dye = range(0.72, 1.03) + 0.31 * t;
        for (let m = 0; m < 3; m++) {
          const dir = heading + 2.399 * m;
          const cluster = polar(
            twig,
            dir,
            range(0.036, 0.094) * width,
            range(-0.042, 0.073),
          );
          bough(twig, cluster, 0.003, 0.0013, bark, 3);
          const tone = dye * range(0.85, 1.19);
          const size = range(0.076, 0.129) * (slim ? 0.85 : 1);
          for (let k = 0; k < 7; k++) {
            const a = dir + k * 2.399;
            const slope = range(-0.84, 0.86) + (slim ? -0.24 : 0.15);
            const len = size * range(0.69, 1.29);
            const end = polar(cluster, a, len * cos(slope), len * sin(slope));
            const w = len * range(0.36, 0.66);
            const roll = range(-1.45, 1.45);
            spray(
              between(twig, cluster, 0.84),
              end,
              [
                w * (cos(a) * cos(roll) - sin(a) * sin(slope) * sin(roll)),
                w * cos(slope) * sin(roll),
                -w * (sin(a) * cos(roll) + cos(a) * sin(slope) * sin(roll)),
              ],
              shade,
              tone * range(0.85, 1.23) * (1 + slope * 0.21),
            );
          }
        }
      }
    }
    return crown(slim ? "birch" : "maple", 2);
  }
  // Curved blades, oat panicles, daisies and poppies grow in colonies.
  function blade(
    base: V,
    a: number,
    h: number,
    r: number,
    w: number,
    color: number,
  ) {
    const mid = polar(base, a, r * 0.3, h * 0.62),
      tip = polar(base, a, r, h);
    const l = polar(base, a - 1.57, w, 0),
      v = polar(base, a + 1.57, w, 0);
    const m = polar(mid, a - 1.57, w * 0.67, 0),
      n = polar(mid, a + 1.57, w * 0.67, 0);
    tri(l, v, m, color, 0.63, true);
    tri(m, v, n, color, 0.88, true);
    tri(m, n, tip, color, 1.18, true);
  }
  function tuft(color: number, tall = false) {
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4,
        b = polar([0, -0.024, 0], a, 0.008 * k, 0);
      blade(
        b,
        a,
        range(0.105, 0.256) * (tall ? 1.48 : 1),
        range(0.04, 0.21),
        0.018,
        color,
      );
    }
    if (tall) {
      const a = range(0, turn);
      const stalk = polar([0, 0, 0], a, 0.071, 0.354);
      bough([0, 0, 0], stalk, 0.007, 0.003, 0x978939, 3);
      for (let k = 0; k < 8; k++)
        blade(
          polar(stalk, a, 0.006 * k, 0.014 * k),
          a + k * 2.4,
          0.059,
          0.038,
          0.012,
          0xe1b965,
        );
    }
    return finish(tall ? "oats" : "grass", true);
  }
  function flower(petal: number, eye: number, count: number) {
    for (let k = 0; k < 4; k++) {
      const a = 2.399 * k;
      blade([0, -0.014, 0], a, 0.128, 0.132, 0.026, 0x74973b);
    }
    const stem: V = [0.06, 0.264, 0];
    bough([0, -0.021, 0], stem, 0.009, 0.005, 0x567522, 4);
    const bud: V = [0.064, 0.281, 0.003];
    for (let i = 0; i < count; i++) {
      const a = (turn * i) / count;
      const tip = polar(stem, a, range(0.058, 0.084), 0.038 + 0.024 * cos(a));
      const base = between(stem, tip, 0.66);
      const l = polar(base, a - 1.57, 0.144 / count, -0.004);
      const r = polar(base, a + 1.57, 0.144 / count, -0.003);
      tri(stem, l, r, petal, 0.93, true);
      tri(l, r, tip, petal, 1.13, true);
      tri(
        bud,
        polar(stem, a, 0.023, 0.008),
        polar(stem, a + turn / count, 0.023, 0.008),
        eye,
        1,
        true,
      );
    }
    return finish("flower", true);
  }
  const spruces = [
    fir(0.033, 0x285346, 10),
    fir(-0.021, 0x1b4b44, 11),
    fir(-0.023, 0x23443e, 7),
  ];
  const canopies = [
    maple(0xce631b, 0x654029, "upright"),
    maple(0xdf912b, 0x684026, "wide"),
    maple(0x9baf34, 0xe1d3b5, "birch"),
    maple(0xbf4320, 0x55352b, "leaning"),
  ];
  // Keep existing tree and meadow positions stable as branches evolve.
  seed = placementSeed;
  const blades = [tuft(0x8d9f34), tuft(0xbbbe45), tuft(0x86a03a, true)];
  const blooms = [
    flower(0xfff6ce, 0xe7981e, 9),
    flower(0xed5325, 0x41281c, 5),
    flower(0xffbe23, 0x9e4413, 6),
  ];
  for (let i = 0; i < 850; i++) {
    const x = range(-59, 59),
      z = range(-52, 52);
    if (
      (abs(x + 16) < (z < -27 ? 9 : 3) && z < -10 && z > -40) ||
      (abs(x) < 23 && abs(z - 6) < 17) ||
      groundAt(x, z) < -0.08
    )
      continue;
    const near = abs(x) < 36 && abs(z) < 39;
    const h = range(2.88, 8.9);
    const deciduous = random() < (near ? 0.34 : 0.105);
    const bank = abs(z + 24 + 5 * sin(x * 0.12));
    const group = deciduous
      ? canopies[bank < 10 && i % 2 === 0 ? 3 : i % 3]
      : spruces[near ? i % 2 : 2];
    plant(
      group,
      x,
      z,
      h * (deciduous ? 0.86 : 1),
      range(0.78, 1.11),
      range(-0.12, 0.14),
    );
  }
  // Leave the starting track visible. The path texture suppresses individual
  // roots in real time as the crew wear new tracks and lay paving.
  for (let i = 0; i < 10100; i++) {
    const x = range(-24, 24),
      z = range(-13, 24);
    if (groundAt(x, z) < -0.06) continue;
    const field =
      (sin(0.76 * x + 0.44 * z) + cos(0.88 * z - 0.21 * x)) * 0.22 + 0.5;
    const k = random() < 0.087 * field ? 2 : random() < field ? 1 : 0;
    plant(
      blades[k],
      x,
      z,
      range(0.42, 1.07) * (0.73 + 0.48 * field),
      range(0.82, 1.22),
      range(-0.08, 0.07),
    );
  }
  for (let i = 0; i < 187; i++) {
    const x = range(-22, 22),
      z = range(-10, 22);
    const species = blooms[i % 3];
    for (let j = 0; j < 6; j++) {
      const a = j * 2.4,
        r = range(0.04, 0.238) * sqrt(j);
      plant(
        species,
        x + sin(a) * r,
        z + cos(a) * r,
        range(0.51, 1.21),
        range(0.86, 1.09),
      );
    }
  }
  // The high valley is seen in silhouette from across the river. Each crown
  // uses five tiers of overlapping folded boughs with varied droop and reach.
  function alpine(color: number, lean: number, arms: number) {
    const peak: V = [lean, 1, 0.012];
    bough([0, -0.063, 0], peak, 0.034, 0.006, 0x463427, 4);
    for (let j = 0; j < 5; j++) {
      const t = j / 5,
        spin = j * 2.38;
      const core = between([0, 0.26, 0], peak, t);
      const top = between(core, peak, 0.134 + t * 0.19);
      for (let k = 0; k < arms; k++) {
        const a = spin + (turn * k) / arms;
        const radius = (0.265 - t * 0.204) * range(0.83, 1.19);
        const tip = polar(core, a, radius, -radius * range(0.24, 0.65));
        const light = range(0.75, 1.12) + 0.51 * t;
        for (const side of [-1, 1]) {
          const width = radius * 0.45;
          spray(
            top,
            tip,
            [width * cos(a), side * width * 0.75, -width * sin(a)],
            color,
            light,
          );
        }
      }
    }
    for (let j = 0; j < 6; j++) {
      const a = j * 2.4;
      spray(
        between([0, 0, 0], peak, 0.79),
        polar(peak, a, 0.076 - 0.011 * j, j * 0.017 - 0.047),
        [0.048 * cos(a), 0, -0.048 * sin(a)],
        color,
        1.29,
      );
    }
    return crown("alpine", 1);
  }
  const high = [
    alpine(0x193d39, 0.029, 6),
    alpine(0x26473e, -0.036, 7),
    alpine(0xbd822f, 0.022, 6),
  ];
  // Leave wind-scoured ridges bare and run darker stands up sheltered gullies.
  for (let patch = 0; patch < 492; patch++) {
    const x0 = range(-105, 105),
      z0 = range(-97, 97);
    const larch = random() < 0.105;
    for (let j = 0; j < 11; j++) {
      const r = range(1, 3.7) * sqrt(j),
        a = turn * 0.38197 * j;
      const x = x0 + sin(a) * r,
        z = z0 + cos(a) * r;
      if ((abs(x) < 56 && abs(z) < 50) || Math.hypot(x, z) > 119) continue;
      const y = alpineHeight(x, z);
      if (y < 0.24 || y > range(10.5, 23)) continue;
      const f = Math.min(1, 0.51 + (20 - y) / 21);
      plant(
        high[larch && random() < 0.77 ? 2 : j % 2],
        x,
        z,
        range(2.85, 7.73) * f,
        range(0.77, 1.17),
        range(-0.14, 0.1),
      );
    }
  }
  // Low clumps follow the actual tree locations. Keep the bridge approach
  // and the entire building meadow clear, even on the smallest maps.
  for (let j = 0; j < 7; j++) {
    const a = j * 2.399,
      length = range(0.31, 0.64),
      arch = range(0.16, 0.33);
    const base: V = [0, -0.045, 0];
    const point = (t: number) =>
      polar(base, a, length * t, 0.38 * t + arch * sin(t * PI));
    for (let i = 0; i < 7; i++) {
      const t = i / 7;
      const m = point(t),
        next = point(t + 1 / 7);
      const l = polar(m, a + 1.57, 0.011, 0),
        r = polar(m, a - 1.57, 0.011, 0);
      tri(l, r, next, 0x749437, 0.72 + t * 0.49, true);
      for (const side of [-1, 1]) {
        const span = length * (0.39 - 0.27 * t);
        const tip = polar(
          next,
          a + side * (1.13 - 0.56 * t),
          span,
          -0.74 * t * span,
        );
        const center = polar(next, a + side * 0.97, span * 0.49, 0.036);
        const tint = j % 3 === 0 ? 0xa2b442 : 0x688b36;
        tri(m, tip, center, tint, 0.71 + t * 0.48, true);
        tri(next, center, tip, tint, 0.85 + t * 0.54, true);
      }
    }
  }
  const fern = finish("bracken", true);
  for (let j = 0; j < 6; j++) {
    const a = j * 2.399,
      h = range(0.34, 0.67);
    const tip = polar([0, -0.04, 0], a, 0.28, h);
    bough([0, -0.04, 0], tip, 0.012, 0.003, 0x62432c, 3);
    for (let k = 0; k < 13; k++) {
      const t = 0.24 + 0.058 * k,
        stem = between([0, 0, 0], tip, t);
      const end = polar(stem, k * 2.4, 0.153 - 0.094 * t, 0.066);
      const color = k < 6 ? 0x465b28 : k < 9 ? 0x9e4e69 : 0xe9a4ae;
      const edge = polar(stem, k * 2.4 + 1.42, 0.034, 0.052);
      const other = polar(stem, k * 2.4 - 1.42, 0.034, 0.052);
      tri(stem, end, edge, color, 1, true);
      tri(other, stem, end, color, 0.84, true);
    }
  }
  const heather = finish("heather", true);
  for (const tree of [...spruces, ...canopies]) {
    for (let i = 0; i < tree.roots.length; i += 8) {
      const x0 = tree.roots[i],
        z0 = tree.roots[i + 2],
        radius = tree.roots[i + 3] * 0.53;
      const violet = random() < 0.21;
      for (let j = 0; j < 7; j++) {
        const a = random() * turn,
          d = range(0.22, 1.2) * radius;
        const x = x0 + cos(a) * d,
          z = z0 + sin(a) * d;
        if (
          (abs(x) < 23.5 && abs(z - 6) < 17.5) ||
          (z < -10 && z > -40 && abs(x + 16) < (z < -27 ? 9 : 3)) ||
          groundAt(x, z) < 0.04
        )
          continue;
        const group = violet && j < 4 ? heather : j < 3 ? fern : blades[j % 3];
        plant(
          group,
          x,
          z,
          range(0.56, 1.19),
          range(0.68, 1.06),
          range(-0.05, 0.17),
        );
      }
    }
  }
  // Brush along the cut and below the retaining stones, in broken drifts.
  // The pass has its own stream so clearing northern trees and the ferns
  // beneath them leaves the roadside and the receiving bay in place.
  seed = (placementSeed + 799576369 - 2510239771) >>> 0;
  for (let patch = 0; patch < 124; patch++) {
    const x0 = range(-6, 58);
    const side = patch % 2 ? 1 : -1;
    const d = side * range(3.16, 4.47);
    for (let j = 0; j < 6; j++) {
      const x = x0 + range(-1.38, 1.38);
      const z = passAt(x) + d + range(-0.36, 0.36);
      if (groundAt(x, z) < -0.18) continue;
      const group =
        j === 0 ? (patch % 5 === 1 ? heather : fern) : blades[j % 3];
      plant(
        group,
        x,
        z,
        range(0.58, 1.33),
        range(0.63, 1.12),
        range(-0.11, 0.14),
      );
    }
  }
  // Small windbreak around the receiving bay. Leave the doors and dock open.
  for (let j = 0; j < 440; j++) {
    const x = range(79, 99),
      z = range(-43, -27);
    if (
      passDistance(x, z) < 1.41 ||
      groundAt(x, z) < 0.38 ||
      (x > 87.9 && z > -36.1 && z < -28.8)
    )
      continue;
    plant(
      j % 21 === 0 ? heather : j % 14 === 0 ? fern : blades[j % 3],
      x,
      z,
      range(0.52, 1.24),
      range(0.63, 1.12),
      range(-0.08, 0.057),
    );
  }
  // A dark stand behind the sawyers and lighter birch at the edge of the
  // coppice frame the clearing from the mill. Reuse the existing batches.
  plant(spruces[1], -28.39, 6.91, 7.37, 0.93);
  plant(canopies[0], -28.65, 3.32, 5.46, 1.04);
  plant(canopies[2], -25.34, 10.63, 3.76, 1.08);
  plant(canopies[2], -24.07, 11.19, 2.89, 1.02);
  plant(spruces[0], -27.83, 10.93, 5.61, 0.98);
  for (let i = 0; i < 54; i++) {
    const a = i * 2.4;
    const x = -24 - 4.53 * abs(cos(a)) + range(-0.54, 0.54);
    const z = 6 + 4.41 * sin(a) + range(-0.6, 0.6);
    if (x > -23.5 || shelfDistance(x, z) < 3.26) continue;
    plant(i % 5 ? fern : heather, x, z, range(0.57, 1.25), range(0.82, 1.09));
  }
  // Silver birch and autumn maple frame the west terrace. Dark, taller
  // spruce climb the east bowl behind the limestone spurs. Leave a low
  // saddle at the join so the roofs read against the hills.
  for (const [x, z, h, species] of [
    [-11.8, -50.6, 4.1, 2],
    [-11.7, -61.1, 3.8, 2], [-13.4, -63.4, 6.7, 3],
    [-12.1, -66.2, 4.2, 1],
    [-10.8, -73.2, 5.1, 1], [-11.4, -71.6, 3.4, 2],
    [-1.8, -71.3, 3.4, 0], [0.2, -73.5, 6.5, 1],
    [2.1, -72.1, 4.3, 2], [7.4, -72.3, 4.4, 0],
  ]) plant(canopies[species], x, z, h, 1.04, 0.04);
  for (const [x, z, h] of [
    [13.9, -72.2, 4.6], [15.5, -73.7, 7.5], [18.3, -72.1, 3.7],
    [19.78, -73.72, 8.2], [28.48, -75.26, 6.8], [28.6, -71.5, 4.6],
    [30.7, -67.1, 7.1], [29.8, -64.5, 3.6], [31.4, -60.9, 5.8],
    [30.6, -57.3, 6.5], [30.1, -54.4, 3.2],
  ]) plant(spruces[h > 6 ? 1 : 0], x, z, h, 0.96);
  for (const center of [-9, -5, 1, 5, 13, 17, 21, 27]) {
    const depth = terraceNorth - range(1.35, 2.4);
    for (let j = 0; j < 14; j++) {
      const x = center + range(-1.91, 1.91);
      const z = depth + range(-0.66, 0.66);
      plant(j % 4 ? fern : heather, x, z, range(0.54, 1.23), range(0.8, 1.2));
    }
  }
  for (const side of [-1, 1]) {
    for (const center of [-61, -65, -69]) {
      for (let j = 0; j < 12; j++) {
        const x = 9 + side * range(19.8, 21.4);
        const z = center + range(-1.7, 1.7);
        plant(j % 3 ? fern : heather, x, z, range(0.53, 1.1), range(0.8, 1.2));
      }
    }
  }
  return stands;
}

// A fixed ground mask keeps shadows and fallen leaves attached to the
// parent stands independently of camera angle and crown cutaways.
export const floorSize = 640;
export function woodland(stands: Stand[]) {
  const pixels = new Uint8Array(floorSize * floorSize * 2);
  for (const tree of stands) {
    if (tree.ground || tree.name === "alpine") continue;
    const deciduous = tree.name === "maple" || tree.name === "birch";
    for (let i = 0; i < tree.roots.length; i += 8) {
      const x0 = tree.roots[i] * 4 + floorSize / 2,
        z0 = tree.roots[i + 2] * 4 + floorSize / 2;
      const r = tree.roots[i + 3] * (deciduous ? 2.77 : 2.2);
      for (
        let z = Math.max(0, Math.floor(z0 - r));
        z < Math.min(floorSize, z0 + r);
        z++
      )
        for (
          let x = Math.max(0, Math.floor(x0 - r));
          x < Math.min(floorSize, x0 + r);
          x++
        ) {
          const edge = Math.max(
            0,
            1 - Math.hypot(x + 0.5 - x0, z + 0.5 - z0) / r,
          );
          const n = 2 * (z * floorSize + x);
          pixels[n] = Math.max(pixels[n], Math.round(255 * edge));
          if (deciduous)
            pixels[n + 1] = Math.max(pixels[n + 1], Math.round(255 * edge));
        }
    }
  }
  return pixels;
}

// Perspective rays through the useful part of each plot. Keep the samples in
// camera space so a pan costs one projection per tree, not one per tree/plot.
type View = { F: V; R: V; U: V; eye: V };
type Ray = { x: number; y: number; depth: number; spread: number };
export function plotRays(
  view: View,
  aspect: number,
  near: number,
  sites: Plan[],
  draft: Plan[] = [],
) {
  const rays: Ray[] = [];
  let far = 0;
  const add = (x: number, y: number, z: number, r: number) => {
    x -= view.eye[0];
    y -= view.eye[1];
    z -= view.eye[2];
    const dot = (a: V) => x * a[0] + y * a[1] + z * a[2];
    const depth = dot(view.F),
      right = dot(view.R),
      up = dot(view.U);
    if (
      depth <= near ||
      Math.abs(right) > (depth * aspect) / 2.1 + r + 3 ||
      Math.abs(up) > depth / 2.1 + r + 3
    )
      return;
    rays.push({ x: right / depth, y: up / depth, depth, spread: r / depth });
    far = Math.max(far, depth);
  };
  for (const list of [sites, draft])
    for (const p of list) {
      if (p.kind === "wall" || p.kind === "gate") {
        for (const d of [-1.55, 1.55])
          add(
            p.x + (p.vertical ? 0 : d),
            1.25,
            p.z + (p.vertical ? d : 0),
            1.88,
          );
      } else
        add(p.x, p.kind === "hall" || p.kind === "mill" ? 2.75 : 1.8, p.z, 2.8);
    }
  return { rays, far, view, near, aspect };
}
export function revealPlots(
  roots: Float32Array,
  values: Uint8Array,
  {
    rays,
    far,
    view: { F, R, U, eye },
    near,
    aspect,
  }: ReturnType<typeof plotRays>,
  elapsed = 1,
) {
  let dirty = false;
  const delta = Math.max(1, Math.ceil((elapsed * 255) / 0.15));
  for (let i = 0, j = 0; i < roots.length; i += 8, j++) {
    const height = roots[i + 3],
      x = roots[i] - eye[0],
      y = roots[i + 1] + 0.64 * height - eye[1],
      z = roots[i + 2] - eye[2];
    const d = x * F[0] + y * F[1] + z * F[2],
      radius = height * 0.4;
    // Leave a small margin before bringing a tree back. A stationary
    // camera always settles to solid foliage or a clear line of sight.
    const margin = values[j] < 128 ? 0.65 : 0.2;
    let hide = false;
    if (d < far && d + radius > near) {
      const right = x * R[0] + z * R[2],
        up = x * U[0] + y * U[1] + z * U[2];
      if (
        Math.abs(right) < (d * aspect) / 2.1 + radius * 2 + 1 &&
        Math.abs(up) < d / 2.1 + radius * 2 + 1
      )
        for (const ray of rays) {
          if (ray.depth <= d) continue;
          const dx = right - ray.x * d,
            dy = up - ray.y * d;
          const reach = radius + ray.spread * d;
          const distance = dx * dx + dy * dy;
          if (
            distance < (reach + margin) ** 2 &&
            ray.depth - d > 1.25 - margin
          ) {
            hide = true;
            break;
          }
        }
    }
    const a = hide
      ? Math.max(0, values[j] - delta)
      : Math.min(255, values[j] + delta);
    if (a !== values[j]) {
      values[j] = a;
      dirty = true;
    }
  }
  return dirty;
}
