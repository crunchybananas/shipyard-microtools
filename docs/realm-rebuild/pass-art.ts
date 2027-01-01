import { plankHeight } from "./wayfarers.js";
import { passAt } from "./passroad.js";
import { workshop } from "./crossing-art.js";
import { instances, type Mesh, type V } from "./engine.js";
import { finish } from "./surfaces.js";
import { type State } from "./sim.js";
import { passSide, passShelf, passUnlocked, type BankId } from "./refuge.js";

const gold = 0xe9a548,
  gilt = 0xffdb85,
  smoke = 0x39373c,
  oak = 0x73391c,
  pine = 0x854932;
const tau = Math.PI * 2;
const signs = [-1, 1];
// An open-fronted pavilion stands on a level deck cut into the road
// embankment. All dining positions and supplies share that elevation.
function pavilion(side: BankId) {
  const { timber, face, bake } = workshop();
  const stone = finish.stone,
    plain = finish.plain;
  for (let n = 0; n < 12; n++) {
    const x = -2.475 + 0.45 * n;
    timber(
      [x, -0.1, -1.62],
      [x, -0.1, 1.57],
      0.2,
      n % 3 ? 0xa8663a : 0x934822,
      0.447,
    );
  }
  for (const z of [-1.39, 1.45]) {
    for (let row = 0; row < 4; row++)
      for (let n = 0; n < 6; n++) {
        const a = -2.62 + n * 0.89;
        timber(
          [a, -0.315 - 0.36 * row, z],
          [a + 0.87, -0.315 - 0.36 * row, z],
          0.36,
          (row + n) % 3 ? 0x847779 : 0xa89985,
          0.345,
          stone,
        );
      }
  }
  // Banded sill, stairs to the handoff on the village side.
  for (const side of signs) {
    const x = side * 2.38;
    timber([x, -0.84, -1.45], [x, -0.84, 1.46], 1.37, 0x726773, 0.39, stone);
    timber([x, -0.14, -1.65], [x, -0.14, 1.57], 0.27, pine, 0.41);
    for (const z of [-1.26, 1.26]) {
      timber([x, -0.05, z], [x, 2.52, z], 0.18, oak);
      for (const y of [0.12, 1.72, 2.06])
        timber([x, y, z], [x, y + 0.087, z], 0.228, gold, 0.22, finish.brass);
      timber([x, 1.44, z], [x - side * 0.74, 2.26, z], 0.134, pine);
      timber([x, 1.53, z], [x, 2.31, z * 0.42], 0.13, pine);
    }
    for (const y of [0.21, 0.57])
      timber([x, y, -1.26], [x, y, 1.26], 0.11, pine);
    for (let j = -3; j <= 3; j++)
      timber([x, 0.03, j * 0.27], [x, 0.56, j * 0.27], 0.067, oak);
    // Pegged ropes and turned toggles.
    for (const z of [-1, 1]) {
      const foot: V = [x * 1.3, -0.36, z * 1.36];
      timber([x, 2.33, z * 1.41], foot, 0.035, 0xf8d38e);
      timber(
        [foot[0] + side * 0.12, -0.98, foot[2]],
        [foot[0], -0.11, foot[2]],
        0.12,
        oak,
      );
    }
  }
  for (let n = 0; n < 6; n++) {
    const w = 1.67 + 0.12 * n,
      y = -0.201 - 0.288 * n,
      z = -1.61 - 0.252 * n;
    timber([-w / 2, y, z], [w / 2, y, z], 0.28, pine, 0.39);
    timber(
      [-w / 2, y + 0.11, z - 0.17],
      [w / 2, y + 0.11, z - 0.17],
      0.075,
      0xce8b52,
    );
  }
  // Trestle and woollen blankets. Leave a clear path to both steps.
  for (const k of signs) {
    for (const v of [0.29, 0.77])
      timber([0.41 * k, 0.023, v], [0.41 * k, 0.616, v], 0.105, oak);
    timber(
      [-0.68, 0.612, 0.54 + k * 0.186],
      [0.68, 0.612, 0.54 + k * 0.186],
      0.118,
      0xb16f40,
      0.351,
    );
    timber(
      [-0.151, 0.677, 0.54 + k * 0.186],
      [0.151, 0.677, 0.54 + k * 0.186],
      0.014,
      0xc93825,
      0.351,
    );
    for (let b = 0; b < 3; b++) {
      const z = -0.76 - 0.14 * b,
        y = 0.021 + b * 0.163;
      timber(
        [-0.55, y + 0.096, z],
        [0.55, y + 0.096, z],
        0.15,
        b === 1 ? 0xdec385 : 0x1a5d56,
        0.4,
      );
      for (const u of [-0.3, 0.3])
        timber(
          [u, y + 0.174, z - 0.204],
          [u, y + 0.174, z + 0.204],
          0.027,
          0xcc9e56,
          0.066,
        );
    }
  }
  // Each plank follows the edge of the mountain road, even around the bend.
  const shelf = passShelf(side);
  const boards = side === 1 ? 15 : 6;
  const at = (u: number, t: number): V => {
    const x = shelf.x + u;
    const z = shelf.z + 1.54 + t * (passAt(x) - 0.67 - shelf.z - 1.54);
    return [u, plankHeight(side, x, z) - shelf.lift + 0.015, z - shelf.z];
  };
  for (let i = 0; i < boards; i++) {
    const a = i / boards,
      b = (i + 0.986) / boards;
    for (let j = -2; j < 2; j++) {
      const l = 0.972 * j,
        r = l + 0.972;
      face(
        at(l, a),
        at(l, b),
        at(r, b),
        at(r, a),
        [0x994826, 0xb5653c, 0xad5b31, 0xc47b45][i % 4],
        finish.rail,
      );
    }
  }
  for (const k of signs) {
    const [x, y, z] = at(1.91 * k, 0.91);
    timber([x, y - 0.45, z], [x, y + 0.69, z], 0.148, oak);
    timber(
      [x, y + 0.51, z],
      [x, y + 0.61, z],
      0.165,
      gold,
      0.165,
      finish.brass,
    );
    timber([x, y + 0.49, z], [2.38 * k, 0.81, 1.26], 0.04, 0xe5b572);
  }
  // The tall peaks of a divided canopy. A field of dyed canvas alternates
  // with narrow cream seams, cut into scallops below the eaves.
  const edge = (i: number, k: number): V => [
    -2.84 + i * (5.68 / 14),
    2.37 - 0.117 * Math.sin((Math.PI * i) / 14),
    1.77 * k,
  ];
  const roof = (i: number, k: number, v: number): V => {
    const [x, y, z] = edge(i, k);
    return [
      x * (1 - 0.56 * v),
      y + 1.64 * v - 0.31 * Math.sin(Math.PI * v),
      z * (1 - v),
    ];
  };
  for (const k of signs) {
    const colour = (i: number) => (i % 2 ? 0x14636c : 0x217d81);
    for (let i = 0; i < 14; i++) {
      const a = edge(i, k),
        b = edge(i + 1, k),
        c = colour(i);
      const fringe = (x: V, h: number): V => [x[0], x[1] - h, x[2]];
      const mid: V = [
        (a[0] + b[0]) / 2,
        (a[1] + b[1]) / 2 - 0.45,
        a[2] + k * 0.041,
      ];
      const l = fringe(a, 0.217),
        r = fringe(b, 0.217);
      face(a, l, r, b, i % 2 ? 0xb93128 : 0xd1512d, plain);
      face(l, mid, r, undefined, i % 2 ? 0xffc452 : 0xffdf8a, plain);
      for (const [v, u, tint] of [
        [0, 0.064, gold],
        [0.064, 0.36, c],
        [0.36, 0.72, c],
        [0.72, 0.87, c],
        [0.87, 1, gilt],
      ]) {
        face(
          roof(i, k, v),
          roof(i + 1, k, v),
          roof(i + 1, k, u),
          roof(i, k, u),
          tint,
          plain,
        );
      }
      if (i % 2 === 0)
        for (const [v, u] of [
          [0, 0.36],
          [0.36, 0.72],
          [0.72, 1],
        ]) {
          timber(roof(i, k, v), roof(i, k, u), 0.032, 0xf1c379);
        }
    }
    const x = 1.25 * k;
    for (const z of [-1, 1]) {
      for (const [v, u] of [
        [0, 0.064],
        [0.064, 0.36],
        [0.36, 0.72],
        [0.72, 0.87],
        [0.87, 1],
      ]) {
        const pt = (t: number): V => [
          k * 2.84 * (1 - 0.56 * t),
          2.37 + 1.64 * t - 0.31 * Math.sin(Math.PI * t),
          0,
        ];
        const at = (t: number) => roof(k < 0 ? 0 : 14, z, t);
        if (u === 1) face(pt(v), at(v), at(u), undefined, gilt, plain);
        else
          face(
            pt(v),
            at(v),
            at(u),
            pt(u),
            v === 0 ? gold : z < 0 ? 0x164b5a : 0x18737c,
            plain,
          );
      }
    }
    timber([x, 2.13, 0], [x, 4.28, 0], 0.125, oak);
    timber([x, 4.06, 0], [x, 4.23, 0], 0.205, gold, 0.205, finish.brass);
    for (const z of [-1.26, 1.26]) {
      if (k === 1) timber([-2.74, 2.142, z], [2.74, 2.142, z], 0.178, oak);
      timber([x, 2.17, z], [x, 3.84, 0], 0.096, oak);
    }
  }
  timber([-1.41, 3.975, 0], [1.41, 3.975, 0], 0.11, pine);
  // Red and gold path markers on the two entrances.
  for (const z of [-1.34, 1.34])
    for (const k of signs) {
      const x = k * 1.91;
      timber([x, 1.8, z], [x, 2.29, z], 0.038, smoke);
      timber([x, 1.59, z], [x, 1.86, z], 0.205, 0xffbe52, 0.205, finish.brass);
      for (const y of [1.56, 1.84])
        timber([x, y, z], [x, y + 0.057, z], 0.255, 0x672f22);
    }
  return bake();
}
// Only a successful winter leaves masonry on the ridge. Each course has
// its own bond. In later years this fire stays alight as the camp moves.
function beacon() {
  const { face, timber, bake } = workshop();
  const at = (i: number, y: number, r: number): V => [
    r * Math.cos((tau * i) / 10),
    y,
    r * Math.sin((tau * i) / 10),
  ];
  for (let j = 0; j < 13; j++) {
    const y = j * 0.33 - 1.28,
      r = j < 5 ? 1.01 : j >= 11 ? 0.88 : 0.85 - (j - 4) * 0.047;
    for (let k = 0; k < 10; k++) {
      const a = k + 0.5 * (j % 2),
        b = a + 0.967;
      const shade = (k * 3 + j * 5) % 7;
      const col =
        j === 11
          ? 0xc6894b
          : shade < 2
            ? 0x766965
            : shade < 4
              ? 0x928071
              : 0x998b79;
      face(
        at(a, y, r),
        at(a, y + 0.32, r),
        at(b, y + 0.32, r),
        at(b, y, r),
        col,
        finish.stone,
      );
      face(
        at(a, y + 0.32, r),
        at(a, y + 0.32, 0.42),
        at(b, y + 0.32, 0.42),
        at(b, y + 0.32, r),
        col,
        finish.stone,
      );
    }
  }
  for (let j = 0; j < 10; j++) {
    timber(
      at(j, 2.65, 0.52),
      at(j, 3.77, 0.78),
      0.11,
      smoke,
      0.104,
      finish.iron,
    );
    for (const y of [3.1, 3.54]) {
      const r = y > 3.4 ? 0.75 : 0.63;
      timber(at(j, y, r), at(j + 1, y, r), 0.105, y > 3.4 ? gold : smoke);
    }
  }
  return bake();
}
const tent: Partial<Record<BankId, Mesh>> = {};
let tower: Mesh | undefined;
export function passScenery(s: State, side: BankId) {
  const f = s.frost!;
  const active = side === passSide(f.year) && !!f.refuge;
  const alight = !!f.beacons?.some((b) => passSide(b.year) === side);
  if (!active && !alight && (!passUnlocked(f) || passSide(f.year) !== side))
    return;
  const { x, z, bx, lift } = passShelf(side);
  if (active)
    instances.push({
      mesh: (tent[side] ??= pavilion(side)),
      x,
      z,
      lift,
      angle: 0,
      limit: 500,
    });

  if (alight)
    instances.push({
      mesh: (tower ??= beacon()),
      x: bx,
      z,
      lift: lift - 0.21,
      angle: 0,
      limit: 500,
    });
  return { x, z, bx, y: lift, active, alight };
}
