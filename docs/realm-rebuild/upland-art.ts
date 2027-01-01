// Crofts and quarry sheds still use ordinary lots. These formations sit
// beyond the north path, on the rising ground behind the last two plots.
import { workshop } from "./crossing-art.js";
import { spring, ledge } from "./crossings.js";
import { instances, cam, dustPuff, type V } from "./engine.js";
import { finish } from "./surfaces.js";
import { complete, same, type State } from "./sim.js";

type Batch = ReturnType<typeof workshop>;
const tau = 2 * Math.PI;
const rock = [0x575868, 0x596881, 0x767d90, 0x899199, 0x4d5d72];
const granite = [0x586559, 0x666957, 0x6e7865, 0x7d7f6b, 0x516058];
const bank = -72;
// Rings of fractured stone with a common dip. The same vertices join the
// exposed vein, dark cleft and lighter lip so there are no open seams.
function bluff(
  batch: Batch,
  x: number,
  z: number,
  w: number,
  d: number,
  top: number,
  seed: number,
  slate: boolean,
) {
  const count = slate ? 7 : 8;
  const tint = slate ? rock : granite;
  const origin = slate ? -0.28 : 0.19;
  const tex = finish.stone;
  const turn = seed * 0.426;
  const levels =
    top > 1.5
      ? [
          [-0.2, 1.13],
          [0.48, 1.02],
          [0.52, 1.007],
          [0.533, 1.011],
          [0.86, 0.916],
          [0.985, 0.91],
          [1, 0.765],
        ]
      : [
          [-0.29, 1.03],
          [0.62, 0.91],
          [1, 0.52],
        ];
  const rim = levels.map(([height, rad]) =>
    Array.from({ length: count }, (_, i): V => {
      const q = turn + (tau * i) / count;
      const k = rad * (0.9 + 0.15 * Math.cos(3 * q + seed));
      const a = w * k * Math.cos(q),
        b = d * k * Math.sin(q);
      const up =
        height * top +
        (a * origin + b * 0.075 + Math.cos(seed + i * 2) * 0.065) *
          Math.min(1, top);
      return [
        x + a + height * origin * w * 0.65,
        up,
        z + b - height * 0.12 * d,
      ];
    }),
  );
  for (let j = 0; j < rim.length - 1; j++) {
    const lo = rim[j],
      hi = rim[j + 1];
    for (let i = 0; i < count; i++) {
      const k = (i + 1) % count;
      const face =
        j === 1 && rim.length > 3
          ? slate
            ? 0xc3dcd9
            : 0x8d9c79
          : j === 2
            ? 0x393943
            : tint[(seed + i + (j === 4 ? 2 : 0)) % tint.length];
      batch.face(lo[i], hi[i], hi[k], lo[k], face, tex);
    }
  }
  const cap = rim.at(-1)!;
  for (let i = 1; i < count - 1; i++)
    batch.face(
      cap[0],
      cap[i + 1],
      cap[i],
      undefined,
      slate ? 0xa4acb1 : 0x858842,
      tex,
    );
}
function escarpment() {
  const b = workshop();
  const shelves = [
    [-3.1, -2.86, 1.49, 1.64, 3.68],
    [-1.44, -3.03, 1.71, 1.59, 5.42],
    [0.04, -3.13, 1.69, 1.72, 6.15],
    [1.98, -2.79, 1.92, 1.88, 4.9],
    [3.44, -2.04, 1.2, 1.25, 2.89],
    [-2.61, -1.36, 1.14, 1.12, 2.2],
    [-0.78, -1.81, 1.32, 1.11, 3.89],
    [1.11, -1.45, 1.17, 0.93, 3.14],
    [2.52, -0.61, 0.88, 0.73, 1.63],
    [-3.34, 0.05, 0.88, 0.83, 1.04],
  ];
  shelves.forEach(([x, z, w, d, h], i) => bluff(b, x, z, w, d, h, i, true));
  for (let i = 0; i < 19; i++) {
    const u = i * 2.42;
    bluff(
      b,
      (i % 2 ? 1 : -1) * (1.96 + Math.abs(Math.sin(u)) * 1.23),
      0.32 + 0.61 * Math.cos(u),
      0.43,
      0.28,
      0.23 + 0.39 * Math.sin(u) ** 2,
      13 + i,
      true,
    );
  }
  // A dark face behind four pale courses. Each block removed this year
  // takes one section of chalked stone off the front of the rock.
  bluff(b, 0.16, -0.8, 2.06, 1.04, 1.42, 9, true);
  const cuts = [b.indices.length];
  for (let i = 0; i < 4; i++) {
    const x = -1.53 + i * 1.02;
    const top = 1.24 + 0.48 * Math.sin(i + 1.1);
    const l = x - 0.5,
      r = x + 0.478;
    const c = [0x778da1, 0x99aab4, 0x74879f, 0x859eac][i];
    const corner = (u: number, y: number, z: number): V => [
      u - 0.136 * y,
      y + 0.13 * (u - x),
      z - 0.28 * y,
    ];
    const face = (u: number, y: number) => corner(u, y, 1.05);
    for (const [y, h, shade] of [
      [-0.15, 0.39, c],
      [0.39, 0.48, 0xe0dcc1],
      [0.48, top - 0.12, c],
      [top - 0.12, top, 0x6e7788],
    ]) {
      b.face(
        face(l, y),
        face(r, y),
        face(r, h),
        face(l, h),
        shade,
        finish.stone,
      );
    }
    for (const side of [l, r]) {
      b.face(
        face(side, -0.16),
        face(side, top),
        corner(side, top, -0.49),
        corner(side, -0.16, -0.49),
        0x4f6172,
        finish.stone,
      );
    }
    b.face(
      face(l, top),
      face(r, top),
      corner(r, top, -0.49),
      corner(l, top, -0.49),
      0xa8b8be,
      finish.stone,
    );
    for (const side of [-0.27, 0.24]) {
      b.timber(
        corner(x + side, top - 0.19, 0.68),
        corner(x + side, top + 0.11, 0.86),
        0.099,
        0x262e3b,
        0.084,
        finish.iron,
      );
    }
    cuts.push(b.indices.length);
  }
  return { mesh: b.bake(), cuts };
}

// A cascade starts on the upper shelf and falls into a rock-lined pool.
// Each separate jet follows a parabolic drop after leaving the lip.
function cascade() {
  const b = workshop();
  const falls = [
    [-2.89, -2.25, 1.46, 1.66, 4.57],
    [-1.36, -3.75, 1.74, 1.63, 5.55],
    [-0.76, -2.43, 1.21, 0.98, 4.45],
    [0.66, -2.58, 1.12, 1.31, 5.05],
    [1.89, -1.98, 1.36, 1.38, 3.32],
    [3.05, -1.64, 1.42, 1.54, 2.29],
    [-2.45, -1.02, 1.04, 0.74, 2.09],
    [2.45, -0.34, 0.86, 0.81, 1.47],
  ];
  falls.forEach(([x, z, w, d, h], i) => bluff(b, x, z, w, d, h, i, false));
  const pool = (t: number): V => [
    Math.sin(t) * 2.53,
    0.486,
    0.24 + Math.cos(t) * 1.42,
  ];
  for (let q = 0; q < 29; q++) {
    const angle = (tau * q) / 29;
    const a = pool(angle),
      c = pool(angle + tau / 29);
    b.face([0, 0.486, 0.24], a, c, undefined, 0x34969b, finish.runoff);
    if (a[2] > -0.68)
      bluff(
        b,
        a[0],
        a[2],
        0.523,
        0.281 + 0.076 * Math.sin(q * 2.74),
        0.61 + 0.45 * Math.sin(q * 3.77) ** 2,
        q + 14,
        false,
      );
  }
  // Broken white water runs through the low gaps in the boulder ring.
  for (let i = 0; i < 17; i++) {
    const a = i * 1.849;
    const width = 0.124 + 0.102 * Math.cos(i * 2.441);
    const x = -0.65 + 0.82 * Math.sin(a),
      z = 0.374 + 0.35 * Math.cos(a),
      y = 0.515 + Math.abs(Math.cos(a)) * 0.125;
    const base: V = [x, y, z],
      tip: V = [x + 0.08, y + 0.13, z + 0.12];
    b.face(
      [x - width, y, z - 0.11],
      tip,
      [x + width, y, z + 0.01],
      base,
      0xd6f2e8,
      finish.runoff,
    );
  }
  for (let strand = 0; strand < 9; strand++) {
    const u = strand / 8;
    const height = 4.62 + Math.cos(strand * 2.77) * 0.05;
    const tint = [0x90d1ce, 0xbee7d9, 0x68babb, 0xe0efd8][strand % 4];
    const edge = (q: number, side: number): V => {
      const spray = Math.max(0, q - 0.72);
      return [
        -1.61 +
          u * 1.39 +
          side * (0.14 + 0.36 * spray) +
          q * (0.113 + 0.11 * Math.sin(strand * 4)),
        height - 4.26 * q * q,
        -1.83 +
          q * (2.18 + 0.178 * Math.cos(strand * 3.1)) +
          0.056 * Math.sin(strand * 3.2 + q * 2.08) +
          side * 0.028,
      ];
    };
    for (let k = 0; k < 9; k++) {
      const a = k / 9,
        d = (k + 1) / 9;
      b.face(
        edge(a, -1),
        edge(d, -1),
        edge(d, 1),
        edge(a, 1),
        tint,
        finish.runoff,
      );
    }
  }
  return b.bake();
}

const spinner = {
  x: spring.x + 0.175,
  z: bank + 0.324,
  lift: 1.784,
  angle: 1.18,
  limit: 500,
};
const brass = 0xefbc52,
  tar = 0x502d20,
  cedar = 0xaa5428;
function wheel() {
  const b = workshop();
  // The bucket faces turn around the local X axle. Two offset iron tyres
  // surround the spokes. Each timber of the rim meets its radial paddle.
  const p = (q: number, r: number, u: number): V => [
    u,
    r * Math.cos(q),
    r * Math.sin(q),
  ];
  for (let j = 0; j < 18; j++) {
    const q = (j * tau) / 18,
      k = ((j + 1) * tau) / 18;
    for (const face of [-1, 1]) {
      const u = 0.37 * face;
      if (j % 3 === 0) b.timber(p(q, 0, u * 0.65), p(q, 1.22, u), 0.112, cedar);
      b.timber(p(q, 1.093, u), p(k, 1.093, u), 0.154, tar, 0.131);
      b.timber(
        p(q, 1.099, u + face * 0.074),
        p(k, 1.099, u + face * 0.074),
        0.051,
        brass,
        0.026,
        finish.brass,
      );
      if (j % 3 === 0)
        b.timber(
          p(q, 1.057, u),
          p(q, 1.057, face * 0.491),
          0.088,
          brass,
          0.088,
          finish.brass,
        );
    }
    b.timber(
      p(q, 1.035, 0),
      p(q + 0.055, 1.456, 0),
      0.072,
      j % 2 ? 0xc87a41 : 0x99502a,
      0.736,
    );
  }
  b.timber([-0.85, 0, 0], [0.85, 0, 0], 0.26, tar);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 8; j++) {
      const a = (j * tau) / 8;
      b.timber(
        p(a, 0.28, 0.323 * side),
        p(a + tau / 8, 0.28, 0.323 * side),
        0.102,
        tar,
        0.156,
      );
    }
    b.timber(
      [side * 0.78, 0, 0],
      [side * 0.99, 0, 0],
      0.162,
      brass,
      0.162,
      finish.brass,
    );
  }
  return b.bake();
}
function flume() {
  const b = workshop();
  for (const k of [-1, 1]) {
    const u = k * 0.699;
    for (const side of [-1, 1]) {
      const base: V = [u, -1.783, side * 0.82];
      b.timber(base, [u, 0.18, 0], 0.147, tar);
      b.timber([u, -0.69, 0], [u, -1.14, side * 0.55], 0.083, cedar);
      b.timber(
        [u, -1.783, side * 0.82],
        [u, -1.214, side * 0.82],
        0.296,
        0x7d7668,
        0.32,
        finish.stone,
      );
    }
    b.timber([u, -1.094, -0.79], [u, -1.094, 0.79], 0.125, cedar);
    b.timber([u, -0.155, -0.271], [u, -0.155, 0.271], 0.238, cedar);
    b.timber(
      [u - 0.144, 0.18, 0],
      [u + 0.144, 0.18, 0],
      0.12,
      brass,
      0.13,
      finish.brass,
    );
  }
  return b.bake();
}
let rockFace: ReturnType<typeof escarpment> | undefined,
  springhead: ReturnType<typeof cascade> | undefined;
let mill: ReturnType<typeof wheel> | undefined,
  crib: ReturnType<typeof flume> | undefined;
export function uplands(s: State, subtick: number) {
  rockFace ??= escarpment();
  springhead ??= cascade();
  const used = s.frost?.seams?.find((p) => same(p, ledge))?.cuts ?? 0;
  rockFace.mesh.count = rockFace.cuts[4 - used];
  const area = { angle: 0, z: bank, limit: 500 };
  instances.push(
    { ...area, x: ledge.x, mesh: rockFace.mesh },
    { ...area, x: spring.x, mesh: springhead },
  );
  // The spray shares the breath pass, and never competes with
  // smoke or distant town activity when the source is out of view.
  if (cam.z < -53 && Math.abs(cam.x - spring.x) < 17 && cam.dist < 46) {
    const t = s.tick + subtick;
    for (let i = 0; i < 14; i++) {
      const age = (t / (i % 2 ? 34 : 47) + i * 0.38197) % 1;
      const arc = i * 1.76 + t * 0.00068;
      const plume = age * (2 - age);
      dustPuff(
        spring.x - 0.73 + Math.cos(arc) * (0.45 + age * 0.93),
        0.61 + plume * (1.18 + 0.54 * Math.sin(i * 3.7)),
        bank + 0.45 + 0.29 * Math.sin(arc) + 0.82 * age,
        0.33 + 0.52 * age,
        age,
        0.56,
        i * 2.121,
        true,
      );
    }
  }
  if (
    !s.clearings ||
    !s.sites.some((h) => h.kind === "farm" && same(h, spring) && complete(h))
  )
    return;
  mill ??= wheel();
  crib ??= flume();
  instances.push(
    { ...spinner, mesh: crib },
    { ...spinner, mesh: mill, swing: (s.tick + subtick) * 0.047 },
  );
}
