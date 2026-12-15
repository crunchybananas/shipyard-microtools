import { groundAt } from "./terrain.js";
import type { Plan } from "./sim.js";
import type { V } from "./engine.js";

// Each species has its own local geometry. Roots and wind variation are
// separate so hundreds of trees share a single vertex buffer.
export type Stand = {
  name: string;
  vertices: number[];
  roots: number[];
  ground: boolean;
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
    const y = groundAt(x, z);
    if (!group.ground) {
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
  function fir(lean: number, shade: number, tiers: number) {
    const bark = 0x644333;
    const apex: V = [lean, 0.936, 0.021];
    trunk(apex, bark);
    for (let j = 0; j < tiers; j++) {
      const f = j / tiers;
      const heart = between([0, 0.25, 0], apex, f);
      const peak = polar(heart, 0, 0, 0.15 - 0.031 * f);
      const r = (1 - f) * 0.218 + 0.051;
      const b = range(0, turn);
      const arms = tiers > 8 ? 7 : 5;
      for (let k = 0; k < arms; k++) {
        const a = b + (k * turn) / arms + range(-0.108, 0.108);
        const len = r * range(0.65, 1.12);
        const fletch = (t: number, u: number, v: number) =>
          polar(polar(heart, a, t * len, v * len), a + PI * 0.5, u * len, 0);
        const crest = fletch(0.51, 0, -0.136);
        const seam = (angle: number) => polar(heart, angle, r * 0.663, -0.032);
        const left = seam(b + (k * turn) / arms),
          right = seam(b + ((k + 1) * turn) / arms);
        tri(peak, left, right, shade, 0.75 + f * 0.57, true);
        tri(peak, left, crest, shade, 0.86 + f * 0.58, true);
        const tip = fletch(1.02, 0, -0.299);
        const light = range(0.69, 0.96) + f * 0.55;
        for (const side of [-1, 1]) {
          const wing = fletch(0.47, 0.38 * side, -0.325);
          tri(heart, wing, crest, shade, light, true);
          tri(crest, wing, tip, shade, light * 1.05, true);
          const teeth = tiers > 8 ? 4 : 2;
          for (let q = 0; q < teeth; q++) {
            const t = q / teeth;
            const off = (0.36 - 0.21 * t) * side;
            const p = fletch(0.19 + t * 0.72, off, -0.368 - 0.14 * t);
            const out = fletch(
              0.54 + t * 0.69,
              off * range(1.16, 1.57),
              -0.566 + t * 0.144,
            );
            const top = between(heart, tip, 0.1 + t * 0.76);
            tri(top, p, out, shade, light * range(0.95, 1.36), true);
            tri(top, out, between(top, tip, 0.64), shade, light * 1.16, true);
          }
        }
        if (j < 3 && tiers > 8)
          bough(heart, fletch(0.75, 0, -0.39), 0.008, 0.002, bark, 3);
      }
    }
    return finish("fir" + tiers);
  }
  function maple(shade: number, bark: number, slim = false) {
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
    for (let j = 0; j < 12; j++) {
      const a = j * 2.399;
      const reach = (0.301 - 0.019 * j) * (slim ? 0.59 : 1);
      const branch = polar(joint, a, reach * 0.39, j * 0.028 + 0.016);
      const end = polar(
        joint,
        a + 0.18,
        reach,
        j * 0.041 + range(0.016, 0.095),
      );
      bough(
        between(joint, [0, 0.286, 0], (j % 4) * 0.19),
        branch,
        0.021,
        0.014,
        bark,
        5,
      );
      bough(branch, end, 0.014, 0.005, bark, 4);
      for (let l = 0; l < 4; l++) {
        const center = polar(
          end,
          l * 2.399,
          range(0.036, 0.113),
          range(-0.058, 0.078),
        );
        const radius = range(0.074, 0.158) * (slim ? 0.77 : 1);
        if (l < 2)
          bough(between(branch, end, 0.72), center, 0.006, 0.003, bark, 3);
        const tone = range(0.7, 1.05) + j * 0.022;
        const p = polar(center, 0, 0, radius * 0.66),
          q = polar(center, 0, 0, -radius * 0.68);
        const ring = Array.from({ length: 7 }, (_, i) =>
          polar(
            center,
            (i * turn) / 7,
            radius * range(0.85, 1.16),
            radius * range(-0.19, 0.24),
          ),
        );
        for (let i = 0; i < 7; i++) {
          const u = ring[i],
            v = ring[(i + 1) % 7];
          tri(p, u, v, shade, tone * range(0.91, 1.2), true);
          tri(q, v, u, shade, tone * range(0.54, 0.73), true);
          // Irregular sprays over the outer canopy break up the crown.
          for (let k = 0; k < 3; k++) {
            const dir = (i * turn) / 7 + k * 0.27;
            const foot = between(k === 0 ? p : q, u, range(0.46, 1));
            const tip = polar(
              foot,
              dir,
              radius * range(0.39, 0.83),
              radius * range(-0.56, 0.45),
            );
            const middle = between(foot, tip, 0.59);
            const leaf = tone * range(0.84, 1.36);
            for (const s of [-1, 1])
              tri(
                foot,
                polar(middle, dir + s * 1.57, radius * 0.23, radius * 0.099),
                tip,
                shade,
                leaf * (s === 1 ? 1 : 0.87),
                true,
              );
          }
        }
      }
    }
    return finish(slim ? "birch" : "maple");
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
    maple(0xce631b, 0x654029),
    maple(0xdf912b, 0x684026),
    maple(0x9baf34, 0xe1d3b5, true),
  ];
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
    const group = deciduous ? canopies[i % 3] : spruces[near ? i % 2 : 2];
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
      const top = between(core, peak, 0.243 + t * 0.84);
      for (let k = 0; k < arms; k++) {
        const a = spin + (turn * k) / arms;
        const radius = (0.265 - t * 0.204) * range(0.83, 1.19);
        const left = polar(core, a - 0.56, radius * 0.74, -radius * 0.221);
        const right = polar(core, a + 0.56, radius * 0.74, -radius * 0.221);
        const tip = polar(core, a, radius, -radius * range(0.26, 0.57));
        const shoulder = polar(core, a, radius * 0.49, radius * 0.16);
        const light = range(0.655, 0.939) + 0.51 * t;
        tri(top, left, shoulder, color, light, true);
        tri(top, shoulder, right, color, light * 0.93, true);
        tri(shoulder, left, tip, color, light * 0.93, true);
        tri(shoulder, tip, right, color, light * 1.08, true);
      }
    }
    return finish("alpine");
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
      const y = groundAt(x, z);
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
  return stands;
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
