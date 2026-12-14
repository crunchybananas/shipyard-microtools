import { height } from "./terrain.js";
import { Mesh, instances, sub, unit, cross, type V } from "./engine.js";
import { type State, type Plan, edge, complete, duration } from "./sim.js";
let data: number[] = [],
  seed = 222;
const rand = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const choose = (cs: number[]) => cs[Math.floor(rand() * cs.length)];
const wood = 0x703d28,
  dark = 0x402a27,
  oak = 0xb8733b,
  linen = 0xffe5ae,
  red = 0xc24529;
function tri(a: V, b: V, c: V, color: number) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  const rgb =
    color === -1
      ? [-1, 0, 0]
      : color > 0xffffff
        ? [1.2, ((color >> 8) & 255) / 255, (color & 255) / 255]
        : [(color >> 16) & 255, (color >> 8) & 255, color & 255].map(
            (v) => v / 255,
          );
  for (const p of [a, b, c]) data.push(...p, ...n, ...rgb);
}
function quad(a: V, b: V, c: V, d: V, col: number) {
  tri(a, b, c, col);
  tri(c, d, a, col);
}
function beam(a: V, b: V, width: number, col: number, depth = width) {
  const f = unit(sub(b, a)),
    r = unit(cross(f, Math.abs(f[2]) > 0.99 ? [0, 1, 0] : [0, 0, 1])),
    u = cross(f, r);
  function pt(p: V, i: number, j: number) {
    return p.map((v, k) => v + (i * r[k] * width + j * u[k] * depth) / 2) as V;
  }
  const A = pt(a, -1, -1),
    B = pt(a, 1, -1),
    C = pt(a, 1, 1),
    D = pt(a, -1, 1),
    E = pt(b, -1, -1),
    F = pt(b, 1, -1),
    G = pt(b, 1, 1),
    H = pt(b, -1, 1);
  quad(D, C, B, A, col);
  quad(E, F, G, H, col);
  quad(A, B, F, E, col);
  quad(B, C, G, F, col);
  quad(C, D, H, G, col);
  quad(D, A, E, H, col);
}
function box(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: number,
) {
  beam([x, y, z], [x, y + h, z], w, c, d);
}
function cone(
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  c: number,
  n = 7,
  top = 0,
) {
  const p = (i: number, k: number, v: number): V => [
    x + k * Math.sin((i * 6.283185) / n),
    y + v,
    z + k * Math.cos((i * 6.283185) / n),
  ];
  for (let i = 0; i < n; i++) {
    const a = p(i, r, 0),
      b = p(i + 1, r, 0),
      d = p(i, top, h);
    tri(a, b, d, c);
    if (top) {
      const e = p(i + 1, top, h);
      tri(b, e, d, c);
      tri(d, e, [x, y + h, z], c);
    }
  }
}
function flush(m: Mesh) {
  m.upload(data);
  data = [];
}
export const land = new Mesh(),
  moving = new Mesh();
export function landscape() {
  quad(
    [-210, -0.55, -210],
    [-210, -0.55, 210],
    [210, -0.55, 210],
    [210, -0.55, -210],
    -1,
  );
  const point = (x: number, z: number): V => [x, height(x, z), z];
  for (let x = -72; x < 72; x += 2)
    for (let z = -66; z < 66; z += 2) {
      const y = height(x, z);
      const palette =
        y < 0
          ? [0xd4b473, 0xceb67d]
          : y > 6
            ? [0x59736a, 0x677969, 0x627566]
            : [0x9eb847, 0xa4bc49, 0x99b347, 0xa6ba4b, 0x95b048];
      quad(
        point(x, z),
        point(x, z + 2),
        point(x + 2, z + 2),
        point(x + 2, z),
        choose(palette),
      );
    }
  for (let i = 0; i < 62; i++) {
    const a = i * 2.4,
      r = 78 + rand() * 55,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      h = 11 + rand() * 26,
      b = 12 + rand() * 21;
    cone(
      x,
      -5,
      z,
      b,
      h * 0.74,
      choose([0x394968, 0x486477, 0x486278]),
      8,
      b * 0.26,
    );
    cone(x, h * 0.74 - 5, z, b * 0.26, h * 0.26, 0xe5ede9, 8);
  }
  for (let i = 0; i < 1750; i++) {
    const x = rand() * 110 - 55,
      z = rand() * 98 - 49,
      y = height(x, z);
    if (
      (Math.abs(x + 16) < (z < -27 ? 9 : 3) && z < -10 && z > -40) ||
      (Math.abs(x) < 23 && Math.abs(z - 6) < 17) ||
      y < 0 ||
      (z > 9 && z < 20 && Math.abs(x) < 13)
    )
      continue;
    const h = 1.7 + rand() * 5;
    cone(x, y - 2, z, 0.17, 1.95 + h * 0.65, wood, 5, 0.09);
    if (rand() < 0.18) {
      const c = choose([0xf9ad21, 0xe67c24, 0xf7c735, 0xdb5626]);
      for (let j = 0; j < 4; j++) {
        const a = x + (rand() - 0.5) * h * 0.35,
          b = y + h * (0.54 + rand() * 0.28),
          d = z + (rand() - 0.5) * h * 0.35,
          r = h * (0.17 + rand() * 0.12);
        cone(a, b - r * 0.83, d, r * 0.45, r * 0.83, c, 7, r);
        cone(a, b, d, r, r * 0.93, c + 0x000704, 7, r * 0.36);
      }
    } else {
      const c = choose([0x175547, 0x216357, 0x205047, 0x357159]);
      for (let j = 0; j < 3; j++)
        cone(
          x,
          y + h * (0.15 + 0.2 * j),
          z,
          h * (0.23 - 0.04 * j),
          h * 0.5,
          c + j * 0x050803,
          6,
        );
    }
  }
  for (let i = 0; i < 13000; i++) {
    const x = rand() * 48 - 24,
      z = rand() * 38 - 19,
      y = height(x, z);
    if (y < 0) continue;
    if (
      Math.abs(z - 2) < 0.53 + rand() * 0.25 ||
      (Math.abs(x + 6) < 0.42 + rand() * 0.2 && z < 2 && z > -4)
    ) {
      cone(
        x,
        0.012,
        z,
        0.18 + rand() * 0.3,
        0.005,
        choose([0xd4a969, 0xddb776, 0xe3ba76]),
        6,
      );
      continue;
    }
    const h = 0.06 + rand() * 0.18;
    tri(
      [x - 0.06, y, z],
      [x + 0.06, y, z],
      [x + 0.07, y + h, z],
      choose([0x809a31, 0xcbcf54, 0xdadc62, 0x849f38]),
    );
    if (rand() < 0.045)
      cone(
        x,
        y + h * 0.6,
        z,
        0.078,
        0.083,
        choose([0xfff9cb, 0xff9132, 0xf7e952]),
        5,
        0.047,
      );
  }
  cone(-6, 0, -6, 1.65, 5, linen, 12, 0.94);
  for (const h of [0.3, 3.5, 4.8])
    cone(-6, h, -6, 1.74 - h * 0.14, 0.2, wood, 12, 1.74 - h * 0.14);
  cone(-6, 5, -6, 1.46, 2, red, 12);
  box(-6, 0, -4.49, 0.98, 1.8, 0.18, dark);
  // The abandoned toll crossing beyond the mill.
  const stone = 0x857c71,
    cap = 0xb6a489;
  for (let i = 0; i <= 40; i++) {
    const z = -12 - i * 0.5,
      y = deck(z);
    box(-16, y - 0.25, z, 3.2, 0.25, 0.51, i % 2 ? oak : 0x995432);
    for (const x of [-17.4, -14.6]) {
      if (i % 4 === 0) box(x, -6, z, 0.25, 6.93 + y, 0.25, wood);
      if (i < 40)
        beam([x, y + 0.83, z], [x, deck(z - 0.5) + 0.83, z - 0.5], 0.13, wood);
    }
  }
  function deck(z: number) {
    return 0.33 + 1.1 * Math.sin((Math.PI * (-12 - z)) / 20);
  }
  for (const x of [-21, -11]) {
    const z = -34,
      h = x === -21 ? 9 : 6;
    cone(x, -1, z, 2.22, h + 1, stone, 10, 1.88);
    for (let y = 1; y < h; y += 2)
      cone(x, y, z, 2.28 - y * 0.035, 0.21, cap, 10, 2.26 - y * 0.035);
    cone(x, h, z, 2, 0.62, cap, 10, 2.32);
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      box(
        x + 1.91 * Math.sin(a),
        h + 0.61,
        z + 1.91 * Math.cos(a),
        0.69,
        0.72,
        0.69,
        stone,
      );
    }
    for (const dx of [-0.65, 0.65])
      box(x + dx, h - 2, z + 1.82, 0.24, 1.14, 0.24, dark);
    if (h === 9) {
      cone(x, h + 0.5, z, 1.46, 2.15, linen, 10, 1.41);
      cone(x, h + 2.65, z, 2.02, 4.65, 0x254555, 10);
      box(x, h + 7, z, 0.11, 1.65, 0.11, wood);
      tri([x, h + 8.6, z], [x + 2.2, h + 8.08, z], [x, h + 7.78, z], red);
    }
  }
  flush(land);
}
const kit = new Map<string, Mesh>();
await Promise.all(
  [
    "cottage",
    "gate",
    "leaf1",
    "leaf2",
    "wall0",
    "wall1",
    "wall2",
    "farm",
    "market",
  ].map(async (name) => {
    const res = await fetch(
      new URL("../models/" + name + ".bin", import.meta.url),
    );
    if (!res.ok) throw Error("Missing model " + name);
    const bytes = new DataView(await res.arrayBuffer()),
      vertices: number[] = [];
    for (let i = 0; i < bytes.byteLength; i += 12) {
      for (let j = 0; j < 6; j += 2)
        vertices.push(bytes.getInt16(i + j, true) / 2048);
      for (let j = 6; j < 9; j++) vertices.push(bytes.getInt8(i + j) / 127);
      for (let j = 9; j < 12; j++) vertices.push(bytes.getUint8(i + j) / 255);
    }
    const mesh = new Mesh();
    mesh.upload(vertices);
    kit.set(name, mesh);
  }),
);
function model(name: string, x: number, z: number, angle = 0, limit = 500) {
  instances.push({ mesh: kit.get(name)!, x, z, angle, limit });
}
function outline(p: Plan, c: number) {
  const a = edge(p) && p.vertical ? 0.38 : 2.94,
    b = edge(p) && !p.vertical ? 0.38 : 2.94;
  for (const i of [-1, 1]) {
    box(p.x, 0.09, p.z + i * b, a * 2, 0.07, 0.084, c);
    box(p.x + i * a, 0.09, p.z, 0.084, 0.07, b * 2, c);
    box(p.x + i * a, 0, p.z - b, 0.1, 0.65, 0.1, c);
  }
}
export function animate(
  s: State,
  t: number,
  plans: Plan[],
  valid: boolean,
  selected: number,
) {
  instances.length = 0;
  for (let i = 0; i < 4; i++) {
    const a = t * 0.57 + (i * Math.PI) / 2;
    const p = (r: number, k = 0): V => [
      -6 + r * Math.cos(a) - k * Math.sin(a),
      4.45 + r * Math.sin(a) + k * Math.cos(a),
      -4.25,
    ];
    beam(p(0), p(3.36), 0.13, wood);
    quad(p(0.94), p(3.27), p(3.27, 0.64), p(0.94, 0.35), linen);
    beam(p(0.94), p(0.94, 0.35), 0.066, oak);
    beam(p(3.27), p(3.27, 0.64), 0.066, oak);
  }
  box(-6, 4.22, -4.25, 0.46, 0.46, 0.58, dark);
  for (const h of s.sites) {
    const { x, z, kind, hp } = h;
    if (!complete(h) || h.id === selected)
      outline(h, h.id === selected ? 0x1ffda77 : 0xe6b64c);
    if (kind === "mill") continue;
    const angle = h.vertical ? Math.PI / 2 : 0;
    const limit =
      complete(h) || h.repair
        ? 500
        : Math.max(
            0.08,
            (h.work / duration) *
              { wall: 2.8, home: 5.6, market: 3.4, gate: 5.9, farm: 1.4 }[kind],
          );
    model(
      kind === "wall" ? "wall" + hp : kind === "home" ? "cottage" : kind,
      x,
      z,
      angle,
      limit,
    );
    if (kind === "gate" && hp)
      for (const i of [-1, 1]) {
        model(
          "leaf" + hp,
          x + Math.cos(angle) * 1.89 * i,
          z + Math.sin(angle) * 1.89 * i,
          angle + (h.open ? Math.PI / 2 : i === 1 ? Math.PI : 0),
          limit,
        );
      }
  }
  for (const p of plans) outline(p, valid ? 0x36fbc4 : 0x1ff3030);
  for (const w of s.workers) {
    const x = w.x / 5,
      z = w.z / 5,
      b = w.path.length ? Math.sin(s.tick * 0.87) : 0;
    for (const i of [-1, 1]) {
      box(x + i * 0.119, 0, z + i * b * 0.14, 0.17, 0.47, 0.19, dark);
      beam(
        [x + i * 0.23, 0.89, z],
        [x + i * 0.37, 0.54 + i * b * 0.12, z + 0.14],
        0.15,
        linen,
      );
    }
    cone(
      x,
      0.39,
      z,
      0.34,
      0.56,
      [0x196788, 0xb63d32, 0x39704b][w.id % 3],
      8,
      0.24,
    );
    box(x - 0.17, 0.72, z - 0.2, 0.39, 0.25, 0.37, red);
    box(x - 0.18, 0.87, z - 0.24, 0.38, 0.095, 0.39, 0x1ffca6b);
    box(x, 0.92, z, 0.4, 0.4, 0.39, 0xffbb76);
    for (const i of [-1, 1]) {
      box(x + i * 0.093, 1.09, z + 0.2, 0.044, 0.061, 0.025, dark);
      box(x + i * 0.19, 1.04, z - 0.08, 0.074, 0.21, 0.25, wood);
    }
    box(x, 1, z - 0.18, 0.39, 0.26, 0.105, wood);
    cone(x, 1.24, z, 0.46, 0.08, oak, 10, 0.42);
    cone(x, 1.32, z, 0.28, 0.29, 0xf2b834, 9, 0.18);
    if (w.phase === "Carrying timber" || w.phase === "Delivering")
      for (let i = 0; i < 3; i++)
        beam(
          [x - 0.71, 0.7 + i * 0.15, z + 0.31],
          [x + 0.71, 0.7 + i * 0.15, z + 0.31],
          0.15,
          oak,
        );
    if (w.phase === "Building" || w.phase === "Gathering timber")
      beam(
        [x + 0.31, 0.63, z],
        [x + 0.56, 1 + Math.sin(t * 10) * 0.45, z - 0.35],
        0.14,
        dark,
      );
    for (const p of w.path) {
      cone(p.x, 0.065, p.z, 0.167, 0.035, dark, 8);
      cone(p.x, 0.104, p.z, 0.127, 0.04, 0x1fff4aa, 8);
    }
  }
  if (plans.length)
    for (let x = -21; x <= 21; x += 6)
      for (let z = -9; z <= 21; z += 6) {
        box(x, 0.065, z, 0.67, 0.035, 0.055, linen);
        box(x, 0.065, z, 0.055, 0.035, 0.67, linen);
      }
  // A pair of swallows circling above the far bank.
  for (let i = 0; i < 5; i++) {
    const a = t * 0.29 + i * 0.19,
      x = 14 * Math.cos(a),
      z = -20 + Math.sin(a) * 6,
      y = 5 + i * 0.49;
    for (const k of [-1, 1])
      tri(
        [x, y, z],
        [x + k * 0.53, y + 0.24 * Math.sin(7 * t + i), z + 0.13],
        [x, y, z + 0.17],
        dark,
      );
  }
  for (const sign of [-1, 1]) {
    const a = sign * 22.45;
    box(a, 0, 1, 0.15, 3.65, 0.15, wood);
    for (let i = 0; i < 6; i++) {
      const point = (u: number, v: number): V => [
        a - sign * u * 0.29,
        3.5 - v + 0.085 * Math.sin(u * 0.9 + t * 3),
        1 + 0.13 * Math.sin(t * 3 + u),
      ];
      quad(
        point(i, 0),
        point(i, 0.82 - i * 0.07),
        point(i + 1, 0.75 - i * 0.07),
        point(i + 1, 0),
        i === 1 ? linen : 0xac3321,
      );
    }
  }
  flush(moving);
}
