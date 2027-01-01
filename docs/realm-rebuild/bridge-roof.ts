import { workshop } from "./crossing-art.js";
import { instances, type V } from "./engine.js";
import { finish } from "./surfaces.js";
import { crossingFloor } from "./terrain.js";
import { driftLength, driftStart, spanLength } from "./crossings.js";

// Build each bridge's roof once. The index cursor follows the carpenter.
// Perpendicular bent frames leave the towpath open through both portals.
const oak = 0x633927,
  redwood = 0x9f542e,
  deep = 0x34252a,
  copper = 0xe8a644;
const both = [-1, 1];
function joinery(x: number) {
  const west = x < 9;
  const colour = west ? 0x087373 : 0xad3834;
  const slate = west
    ? [0x215661, 0x214755, 0x32616a, 0x306574]
    : [0x462e4c, 0x603650, 0x552d3f, 0x783752];
  const from = driftStart(x) - 1.6,
    to = from + driftLength + 2.2,
    mid = (from + to) / 2;
  const bays = 6;
  const { timber, face, bake, indices } = workshop();
  const cuts: { end: number; count: number }[] = [];
  const mark = (end: number) => cuts.push({ end, count: indices.length });
  const point = (d: number, u: number, y: number): V => [
    u,
    crossingFloor(x, -d) + y,
    mid - d,
  ];
  const post = (
    d: number,
    u: number,
    y: number,
    height: number,
    diameter: number,
    color: number,
    tag?: number,
  ) =>
    timber(
      point(d, u, y),
      point(d, u, y + height),
      diameter,
      color,
      diameter,
      tag,
    );

  function frame(d: number, edge: number) {
    timber(point(d, -1.92, 3.13), point(d, 1.92, 3.13), 0.201, oak, 0.216);
    for (const side of both) {
      const u = 1.53 * side;
      post(d, u, 0, 3.45, 0.212, oak);
      post(d, u, 0.05, 0.66, 0.277, deep, finish.iron);
      post(d, u, 2.69, 0.285, 0.301, colour);
      post(d, u, 2.97, 0.09, 0.352, copper, finish.brass);
      timber(point(d, u, 2.08), point(d, u * 0.44, 3.08), 0.147, redwood);
      timber(point(d, u * 1.27, 3.21), point(d, 0, 4.68), 0.161, deep);
      if (!edge) continue;
      const front = d + edge * 0.11;
      timber(
        point(front, u * 1.36, 3.26),
        point(front, 0, 4.83),
        0.161,
        colour,
        0.21,
      );
      timber(
        point(front, u * 1.05, 3.26),
        point(front, 0, 4.55),
        0.075,
        copper,
        0.104,
        finish.brass,
      );
      // Coloured glass and brass surround the radial transom.
      const a = point(d, 0, 4.64),
        b = point(d, edge * side * 1.7, 3.24),
        c = point(d, 0, 3.24);
      face(
        a,
        side === 1 ? b : c,
        side === 1 ? c : b,
        undefined,
        colour,
        finish.plain,
      );
      for (let j = 0; j < 4; j++) {
        const dx = side * (j + 0.25) * 0.326;
        timber(
          point(front, 0, 3.34),
          point(front, dx, 4.52 - Math.abs(dx) * 0.77),
          0.049,
          copper,
          0.039,
          finish.brass,
        );
      }
      post(front, u, 1.89, 0.43, 0.218, 0xffba54, finish.plain);
      post(front, u, 1.8, 0.09, 0.26, copper, finish.brass);
    }
    if (edge) {
      post(d, 0, 4.64, 0.58, 0.097, copper, finish.brass);
      post(d, 0, 5.06, 0.126, 0.196, 0xffc758, finish.brass);
    }
  }
  function shingle(a: number, b: number, k: number) {
    // Each slate overlaps the course below it. The reveal is a small
    // vertical face so the lower edge casts a shadow on the next course.
    for (const side of both) {
      const u = side * 1.535;
      for (const d of [a, b]) {
        timber(
          point(d, u, 2.31),
          point(d + (d === a ? 1 : -1) * 0.87, u, 3.11),
          0.146,
          redwood,
        );
      }
      timber(point(a, u, 3.125), point(b, u, 3.125), 0.212, oak);
      timber(
        point(a, u * 1.3, 3.197),
        point(b, u * 1.3, 3.197),
        0.133,
        colour,
        0.161,
      );
      timber(
        point(a, u * 1.32, 3.129),
        point(b, u * 1.32, 3.129),
        0.037,
        copper,
        0.069,
        finish.brass,
      );
      const cut = (q: number, d: number, lift: number) =>
        point(d, side * 2.066 * q, 4.787 - 1.594 * q + 0.105 * q * q + lift);
      const panel = (l: V, r: V, s: V, t: V, c: number) =>
        face(l, side > 0 ? r : t, s, side > 0 ? t : r, c, finish.plain);
      panel(
        cut(0, a, -0.063),
        cut(0, b, -0.063),
        cut(1, b, -0.063),
        cut(1, a, -0.063),
        deep,
      );
      for (let tile = 0; tile < 6; tile++) {
        const upper = tile / 6,
          lower = (tile + 1) / 6;
        for (let i = 0; i < 6; i++) {
          const d = a + ((b - a) * i) / 6,
            e = a + ((b - a) * (i + 1)) / 6;
          const color = slate[(i + tile * 3 + k * 5 + ((i * tile) % 3)) % 4];
          panel(
            cut(upper, d, 0),
            cut(lower, d, 0.065),
            cut(lower, e, 0.065),
            cut(upper, e, 0),
            color,
          );
          panel(
            cut(lower, d, 0.065),
            cut(lower, d, -0.04),
            cut(lower, e, -0.04),
            cut(lower, e, 0.065),
            0x302434,
          );
        }
      }
    }
    timber(
      point(a, 0, 4.79),
      point(b, 0, 4.79),
      0.164,
      copper,
      0.194,
      finish.brass,
    );
  }

  // A glazed signal cupola rises above the snow line. Its waist and
  // finial remain visible from the broad town view, even after a storm.
  function beacon() {
    const base = point(mid, 0, 4.16);
    const n = 8;
    const radial = (i: number, r: number, y: number): V => {
      const t = ((i + 0.5) * 2 * Math.PI) / n;
      return [Math.sin(t) * r, base[1] + y, Math.cos(t) * r];
    };
    function band(
      bottom: number,
      top: number,
      a: number,
      b: number,
      dye: number,
      tag: number,
    ) {
      for (let i = 0; i < n; i++)
        face(
          radial(i, a, bottom),
          radial(i + 1, a, bottom),
          radial(i + 1, b, top),
          radial(i, b, top),
          dye,
          tag,
        );
    }
    band(-0.28, 0.73, 0.92, 0.92, colour, finish.post);
    band(0.72, 0.85, 0.99, 1.04, copper, finish.brass);
    band(0.84, 0.99, 1.05, 0.76, slate[2], finish.plain);
    band(0.97, 1.88, 0.665, 0.665, 0xffba54, finish.plain);
    band(1.33, 1.39, 0.695, 0.695, deep, finish.iron);
    for (let i = 0; i < n; i++)
      timber(radial(i, 0.705, 0.98), radial(i, 0.705, 1.91), 0.113, oak);
    band(1.86, 1.98, 0.74, 1.18, redwood, finish.lintel);
    band(1.98, 2.06, 1.18, 1.18, copper, finish.brass);
    band(2.06, 2.48, 1.18, 0.64, slate[2], finish.plain);
    band(2.48, 3.07, 0.64, 0.283, slate[0], finish.plain);
    band(3.07, 3.93, 0.283, 0.058, colour, finish.plain);
    for (let i = 0; i < n; i += 2) {
      timber(
        radial(i, 1.18, 2.06),
        radial(i, 0.64, 2.48),
        0.041,
        copper,
        0.046,
        finish.brass,
      );
      timber(
        radial(i, 0.64, 2.48),
        radial(i, 0.283, 3.07),
        0.039,
        copper,
        0.04,
        finish.brass,
      );
    }
    post(mid, 0, 8.023, 0.92, 0.061, deep, finish.iron);
    post(mid, 0, 8.078, 0.21, 0.205, copper, finish.brass);
    post(mid, 0, 8.842, 0.13, 0.13, copper, finish.brass);
    for (const side of both) {
      const at = (u: number, y: number): V => [u, base[1] + y, 0.01 * side];
      face(
        at(0, 4.56),
        at(0.94 * side, side === 1 ? 4.34 : 4.58),
        at(0, 4.14),
        undefined,
        copper,
        finish.brass,
      );
    }
  }
  frame(from, -1);
  mark(from + 0.38);
  for (let i = 0; i < bays; i++) {
    const a = from + ((to - from) * i) / bays,
      b = from + ((to - from) * (i + 1)) / bays;
    frame(b, i === bays - 1 ? 1 : 0);
    mark(a + (b - a) * 0.55);
    shingle(a, b, i);
    mark(b);
  }
  beacon();
  mark(44);
  return { mesh: bake(), cuts, mid };
}

// Raised banks leave narrow wheel ruts in the centre. The wind packs
// one rail much deeper, with a scalloped lip spilling over the deck.
function snowpack(x: number) {
  const mid = driftStart(x) + (driftLength - 1) / 2;
  const { face, bake } = workshop();
  const steps = driftLength * 3;
  const hues = [0xb6cfdc, 0xdfeef2, 0xf4f9f8, 0xd1e7ef];
  function ridge(i: number, j: number, side: number): V {
    const d = mid + driftLength * (i / steps - 0.5);
    const wav =
      0.63 * Math.sin(d * 1.63) +
      0.23 * Math.cos(d * 0.63) +
      0.14 * Math.sin(d * 2.83);
    const k = Math.min(1, i / 3, (steps - i) / 4);
    const tall = side > 0 ? 0.62 : 0.34;
    const u =
      [0, 0.41, 0.62, 0.86 + 0.14 * wav, 1.23, 1.57, 1.68, 1.53][j] * side;
    const h = [0.092, 0.047, 0.052, 0.27, 0.98, 0.62, 0.38, -0.097][j];
    const y = crossingFloor(x, -d) + 0.032 + k * (tall + 0.16 * wav * side) * h;
    return [u, y, mid - d];
  }
  for (const side of both)
    for (let i = 0; i < steps; i++)
      for (let j = 0; j < 7; j++) {
        const a = ridge(i, j, side),
          b = ridge(i, j + 1, side),
          c = ridge(i + 1, j + 1, side),
          d = ridge(i + 1, j, side);
        const colour = j === 1 || j > 4 ? 0x8db8cc : hues[(i + 2 * j) % 4];
        face(a, side > 0 ? b : d, c, side > 0 ? d : b, colour, finish.plain);
      }
  return { mesh: bake(), mid };
}

const galleries = new Map<number, ReturnType<typeof joinery>>();
const drifts = new Map<number, ReturnType<typeof snowpack>>();
export function drawCover(x: number, work: number, ice: boolean) {
  if (ice) {
    let snow = drifts.get(x);
    if (!snow) {
      snow = snowpack(x);
      drifts.set(x, snow);
    }
    instances.push({ mesh: snow.mesh, x, z: -snow.mid, angle: 0, limit: 500 });
  }
  if (!work) return;
  let g = galleries.get(x);
  if (!g) {
    g = joinery(x);
    galleries.set(x, g);
  }
  const cursor = 10 + 34 * Math.min(1, work / spanLength);
  let i = g.cuts.length - 1;
  while (i >= 0 && g.cuts[i].end > cursor) i--;
  if (i < 0) return;
  g.mesh.count = g.cuts[i].count;
  instances.push({ mesh: g.mesh, x, z: -g.mid, angle: 0, limit: 500 });
}
