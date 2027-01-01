import { workshop } from "./crossing-art.js";
import { instances, cross, sub, unit, type V } from "./engine.js";
import { finish } from "./surfaces.js";
import { groundAt } from "./terrain.js";

// Distance runs north from the crew's entry at z = -58. Leave a central
// ride between the two coppices and keep the taller crowns towards the rear.
const species = {
  rowan: [2.44, 0xcf5725, 0x64432d],
  birch: [4.12, 0xbcba38, 0xdacdba],
  maple: [5.16, 0xd98829, 0x71442a],
  copper: [5.68, 0xc4521f, 0x573626],
  pine: [3.35, 0x315d47, 0x684835],
  spruce: [6.18, 0x265445, 0x573929],
  fir: [4.86, 0x245047, 0x674839],
} as const;
type Kind = keyof typeof species;
type Root = [offset: number, depth: number, kind: Kind, heading: number];
const alder: Root[] = [
  [-2.73, 1.12, "rowan", -0.2],
  [5.82, 1.83, "birch", -0.15],
  [-6.13, 2.69, "maple", 0.12],
  [3.41, 3.56, "copper", 0.07],
  [-3.08, 4.48, "fir", -0.06],
  [6.51, 5.27, "pine", 0.28],
  [3.15, 6.03, "birch", -0.12],
  [-6.04, 6.94, "copper", 0.06],
  [-2.57, 8.14, "birch", 0.14],
  [5.77, 9.03, "maple", -0.1],
];
const mere: Root[] = [
  [3.24, 1.15, "rowan", 0.19],
  [-5.62, 1.93, "pine", -0.19],
  [6.53, 2.88, "fir", -0.12],
  [-3.29, 3.55, "maple", -0.07],
  [2.69, 4.31, "spruce", 0.16],
  [-6.64, 5.32, "birch", -0.17],
  [6.18, 6.09, "copper", 0.05],
  [-3.63, 7.21, "spruce", 0.12],
  [2.93, 8.21, "pine", -0.18],
  [6.23, 9.11, "fir", 0.16],
];

type Kit = ReturnType<typeof workshop>;
const stump = 0.23;
const offset = (p: V, a: number, r: number, h: number): V => [
  p[0] + Math.sin(a) * r,
  p[1] + h,
  p[2] + Math.cos(a) * r,
];
const between = (a: V, b: V, f: number): V =>
  a.map((x, i) => x + (b[i] - x) * f) as V;
function random(seed: number) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function tint(c: number, f: number) {
  const dye = (v: number) => Math.min(253, Math.round((v & 255) * f));
  return (dye(c >> 16) << 16) + (dye(c >> 8) << 8) + dye(c);
}

// Taper each branch about its own axis rather than flattening the forks.
function limb(kit: Kit, a: V, b: V, r: number, s: number, wood: number, n = 5) {
  const axis = unit(sub(b, a)),
    u = unit(cross(axis, Math.abs(axis[0]) > 0.9 ? [0, 0, 1] : [1, 0, 0])),
    v = cross(axis, u);
  const at = (p: V, i: number, w: number): V => {
    const t = (i * 2 * Math.PI) / n;
    return p.map(
      (q, k) => q + w * (u[k] * Math.cos(t) + v[k] * Math.sin(t)),
    ) as V;
  };
  const grain =
    Math.abs(axis[1]) > 0.6
      ? finish.post
      : Math.abs(axis[0]) > 0.6
        ? finish.lintel
        : finish.rail;
  for (let i = 0; i < n; i++)
    kit.face(
      at(a, i, r),
      at(a, i + 1, r),
      at(b, i + 1, s),
      at(b, i, s),
      tint(wood, 0.83 + (0.24 * ((i * 3) % n)) / n),
      grain,
    );
}

// Bent, two-sided fans catch the light differently across the midrib.
function spray(
  kit: Kit,
  root: V,
  a: number,
  length: number,
  rise: number,
  width: number,
  c: number,
) {
  const tip = offset(root, a, length, rise);
  const ridge = offset(root, a, length * 0.51, rise * 0.57 + width * 0.31);
  for (const k of [-1, 1]) {
    const edge = offset(
      offset(root, a, length * (k > 0 ? 0.48 : 0.59), rise * 0.44),
      a + k * 1.571,
      width,
      -width * 0.23,
    );
    const dye = tint(c, k === 1 ? 0.9 : 1);
    const left = k === 1 ? ridge : edge,
      right = k === 1 ? edge : ridge;
    kit.face(root, left, right, undefined, dye, finish.plain);
    kit.face(right, left, tip, undefined, tint(dye, 1.14), finish.plain);
  }
}

function crown(kind: Kind) {
  const [h, dye, bark] = species[kind];
  const rnd = random(dye);
  const kit = workshop();
  const conifer = kind === "spruce" || kind === "fir" || kind === "pine";
  const narrow = kind === "birch";
  const ankle: V = [0, stump - 0.016, 0],
    fork: V = [0.017 * h, h * 0.291, -0.021 * h];
  const lean: V = [
    (rnd() - 0.5) * h * 0.095,
    h * (conifer ? 0.98 : 0.608),
    0.032 * h,
  ];
  limb(kit, ankle, fork, h * 0.031, h * 0.022, bark, 7);
  limb(kit, fork, lean, h * 0.023, h * (conifer ? 0.003 : 0.011), bark, 6);
  if (conifer) {
    // Recurved lower branches give way to climbing shoots at the tip.
    const tiers = kind === "pine" ? 6 : 8;
    for (let j = 0; j < tiers; j++) {
      const f = j / tiers;
      const base = between(fork, lean, f);
      for (let k = 0; k < 6; k++) {
        const a = k * 1.047 + 2.4 * j + rnd() * 0.37;
        const r = h * (0.229 - 0.182 * f) * (0.82 + 0.31 * rnd());
        const dip = r * (0.65 * f - 0.36 - 0.17 * rnd());
        const elbow = offset(base, a, r * 0.49, dip * 0.16);
        if (j < 4) limb(kit, base, elbow, 0.007 * h, 0.003 * h, bark, 3);
        const colour = tint(dye, 0.79 + 0.53 * f + 0.17 * rnd());
        spray(kit, base, a, r, dip, 0.43 * r, colour);
        for (const side of [-1, 1]) {
          spray(
            kit,
            base,
            a + side * 0.24,
            r * 0.79,
            dip * 0.51,
            0.264 * r,
            colour,
          );
          spray(
            kit,
            elbow,
            a + side * 0.64,
            r * 0.53,
            dip * 0.83,
            0.188 * r,
            tint(colour, 1.08),
          );
        }
      }
    }
    for (let i = 0; i < 6; i++)
      spray(
        kit,
        between(fork, lean, 0.895),
        i * 1.047,
        0.074 * h,
        0.105 * h,
        0.031 * h,
        tint(dye, 1.34),
      );
  } else {
    // Copper maples spread in layered whorls. Birch carries a narrower
    // crown with pendulous tips and dark lenticels on the pale lower bark.
    if (narrow)
      for (let j = 0; j < 13; j++) {
        const base = between(ankle, fork, (j + 0.5) / 13),
          a = j * 2.41,
          r = h * (0.032 - j * 0.00066);
        kit.face(
          offset(base, a - 0.64, r, 0),
          offset(base, a + 0.58, r, -0.014),
          offset(base, a, r + 0.003, 0.033),
          undefined,
          0x524437,
          finish.plain,
        );
      }
    for (let i = 0; i < 8; i++) {
      const f = i / 7,
        a = i * 2.4 + rnd() * 0.32;
      const base = between(fork, lean, f * 0.91);
      const r = (0.253 - 0.141 * f) * h * (narrow ? 0.67 : 1);
      const bend = offset(base, a - 0.31, r * 0.51, h * (0.082 + 0.062 * f));
      const end = offset(bend, a, r * 0.51, h * (0.095 + 0.063 * f));
      limb(kit, base, bend, h * 0.016, h * 0.009, bark);
      limb(kit, bend, end, h * 0.009, h * 0.005, bark, 4);
      for (let j = 0; j < 4; j++) {
        const stem = between(bend, end, 0.31 + j * 0.226);
        const tip = offset(
          stem,
          a + 2.39 * j,
          r * (0.32 + 0.17 * rnd()),
          h * (rnd() * 0.1 - 0.009),
        );
        limb(kit, stem, tip, h * 0.005, h * 0.001, bark, 3);
        const colour = tint(dye, 0.76 + 0.27 * f + 0.17 * rnd());
        for (let k = 0; k < 7; k++) {
          const len = h * (0.078 + 0.072 * rnd()) * (narrow ? 0.84 : 1);
          spray(
            kit,
            tip,
            a + 2.399 * k + j,
            len,
            len * (rnd() * 1.68 - (narrow ? 0.93 : 0.73)),
            len * 0.55,
            tint(colour, 0.82 + 0.34 * rnd()),
          );
        }
      }
    }
  }
  return kit.bake();
}

function thicket(kit: Kit, base: V, rnd: () => number, rock: boolean) {
  if (rock) {
    // Damp slate on the broken faces, lichen over the upper ledges.
    const size = 0.31 + 0.33 * rnd();
    const rim = Array.from({ length: 7 }, (_, i) =>
      offset(
        base,
        0.898 * i,
        size * (0.69 + 0.28 * rnd()),
        size * (0.33 + 0.27 * rnd()),
      ),
    );
    const tip = offset(base, 1, size * 0.22, size * 0.83);
    for (let i = 0; i < 7; i++) {
      const low = (j: number) => offset(base, 0.898 * j, size, -0.08);
      const a = rim[i],
        b = rim[(i + 1) % 7];
      kit.face(
        low(i),
        low(i + 1),
        b,
        a,
        tint(0x867869, 0.79 + 0.28 * rnd()),
        finish.stone,
      );
      kit.face(
        a,
        b,
        tip,
        undefined,
        rnd() < 0.6 ? 0x808047 : 0xa09170,
        finish.stone,
      );
    }
  }
  for (let i = 0; i < 4; i++) {
    const p = offset(base, i * 2.398, 0.32 + rnd() * 0.28, 0.024);
    const size = 0.183 + 0.198 * rnd();
    const tone = rnd() > 0.71 ? 0xbd7c2a : 0x798530;
    for (let k = 0; k < 6; k++)
      spray(
        kit,
        p,
        k * 1.047 + i,
        size * (0.75 + 0.52 * rnd()),
        size * (0.31 + rnd() * 0.94),
        size * 0.227,
        tint(tone, 0.7 + 0.42 * rnd()),
      );
  }
}

// The understorey, spent leaves and freshly exposed ends of the stools
// share one index stream. Pack the north end first to clear from the south.
function grove(center: number) {
  const roots = center === 0 ? alder : mere;
  const kit = workshop();
  const rnd = random(73 + center);
  const cuts: { after: number; count: number }[] = [];
  const trees = roots.map(([u, depth, kind, yaw], i) => {
    const x = center + u,
      z = -58 - depth;
    let mesh = crowns.get(kind);
    if (!mesh) {
      mesh = crown(kind);
      crowns.set(kind, mesh);
    }
    return {
      mesh,
      kind,
      x,
      z,
      depth,
      lift: groundAt(x, z),
      yaw,
      flip: i % 2 === 1,
    };
  });
  for (let i = trees.length - 1; i >= 0; i--) {
    const { x, z, kind, lift, depth } = trees[i];
    const [h, leaves, bark] = species[kind];
    const point: V = [x - center, lift, z + 63];
    const lower = offset(point, 0, 0, -0.074),
      top = offset(point, 0, 0, stump);
    limb(kit, lower, top, h * 0.046, h * 0.031, bark, 7);
    for (let k = 0; k < 7; k++) {
      const a = k * 0.897598;
      kit.face(
        top,
        offset(top, a, h * 0.031, 0),
        offset(top, a + 0.897598, h * 0.031, 0),
        undefined,
        0xf2be77,
        finish.lintel,
      );
      const root = offset(point, a, h * 0.086, -0.026);
      limb(kit, offset(point, 0, 0, 0.133), root, 0.064, 0.019, bark, 3);
    }
    // Pull the leaf litter and low sprays away from the approach road.
    const bank = offset(point, 0, Math.min(0, depth - 1.77), 0);
    for (let n = 0; n < 19; n++) {
      const a = n * 2.4;
      const p = offset(bank, a, 0.27 + Math.sqrt(rnd()) * 1.033, 0.014);
      const w = 0.041 + 0.084 * rnd();
      kit.face(
        p,
        offset(p, a - 0.91, w, 0.017),
        offset(p, a + 0.37, w, 0.009),
        undefined,
        tint(n % 3 ? 0xd28c39 : leaves, 0.67 + 0.4 * rnd()),
        finish.plain,
      );
    }
    thicket(kit, offset(bank, i * 1.34, 0.64, 0), rnd, i % 2 === 1);
    thicket(kit, offset(bank, i * 1.34 + 2.93, 0.751, 0), rnd, i % 3 === 0);
    cuts.push({
      after: Math.min(9, depth + 0.47),
      count: kit.indices.length,
    });
  }
  return { mesh: kit.bake(), trees, cuts };
}
const crowns = new Map<Kind, ReturnType<typeof crown>>();
const groves = new Map<number, ReturnType<typeof grove>>();

// Only the breeze uses render time. The cut, fall and removal are keyed
// to work, so a reload never needs to restore a separate animation clock.
export function drawWildwood(center: number, progress: number, t: number) {
  if (progress >= 1) return;
  let stand = groves.get(center);
  if (!stand) {
    stand = grove(center);
    groves.set(center, stand);
  }
  const { trees, cuts, mesh } = stand;
  const distance = progress * 9;
  let i = cuts.length - 1;
  while (i >= 0 && cuts[i].after <= distance) i--;
  if (i >= 0) {
    mesh.count = cuts[i].count;
    instances.push({ mesh, x: center, z: -63, angle: 0, limit: 500 });
  }
  for (const tree of trees) {
    const { x, z, depth, yaw, lift, flip } = tree;
    const cut = Math.max(0, (distance - depth + 0.98) / 0.78);
    if (cut >= 1) continue;
    const breeze =
      0.009 * Math.sin(x * 0.79 + z * 0.43 - t * 2.1) +
      0.004 * Math.sin(t * 3.38 + x);
    // Lay the front trees forward and the back row into the cleared strip.
    // The hinge is at the saw cut, leaving the pale stool behind.
    const tilt = Math.min(1, cut / 0.84);
    const rebound = Math.sin(Math.max(0, cut - 0.84) * 19.63) * 0.066;
    const fall =
      (depth < 5 ? -1 : 1) * (1.07 * tilt * tilt - rebound) * (flip ? -1 : 1);
    instances.push({
      mesh: tree.mesh,
      x,
      z,
      lift,
      angle: yaw + (flip ? Math.PI : 0),
      limit: 500,
      swing: fall + breeze * (1 - cut),
      pivot: stump,
      dissolve: Math.max(0, (cut - 0.77) / 0.23),
    });
  }
}
