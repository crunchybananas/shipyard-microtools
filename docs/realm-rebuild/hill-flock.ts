import { workshop } from "./crossing-art.js";
import { loft } from "./pony-art.js";
import { cam, instances, type V, type Mesh } from "./engine.js";
import { finish } from "./surfaces.js";
import { age, firstSnow, sheltered } from "./frost.js";
import type { State, Site } from "./sim.js";

type Shape = ReturnType<typeof workshop>;
const gold = 0xffb842,
  pitch = 0x39272a,
  green = 0x287477,
  red = 0xbb4633;
const sides = [-1, 1];

// Scalloped rings over a broad haunch and narrow brisket. Alternate the
// amount and colour of fleece around the hem, brow and shoulders.
function fleece(b: Shape, k: number, tuft: boolean, brown: boolean) {
  const sizes = tuft
    ? [
        [0.02, 0.048, 0.22, 0.3],
        [0.07, 0.143, 0.181, 0.37],
        [0.146, 0.171, 0.188, 0.38],
        [0.237, 0.144, 0.22, 0.358],
        [0.281, 0.073, 0.25, 0.325],
      ]
    : [
        [-0.486, 0.071, 0.511, 0.68],
        [-0.443, 0.161, 0.412, 0.775],
        [-0.34, 0.258, 0.33, 0.858],
        [-0.216, 0.29, 0.319, 0.89],
        [-0.074, 0.303, 0.318, 0.91],
        [0.042, 0.291, 0.308, 0.906],
        [0.18, 0.276, 0.31, 0.913],
        [0.283, 0.261, 0.347, 0.887],
        [0.378, 0.214, 0.419, 0.819],
        [0.432, 0.091, 0.553, 0.734],
      ];
  const n = tuft ? 12 : 20;
  const rings = sizes.map(([z, r, lo, hi], j) =>
    Array.from({ length: n }, (_, i): V => {
      const a = ((i + 0.23 * (j & 1)) * Math.PI * 2) / n;
      const fluff =
        ((i + j) % 2 ? 0.023 : -0.007) + 0.009 * Math.sin(i * 1.7 + j * 7.2);
      const radius = r + fluff;
      return [
        k * radius * Math.cos(a),
        k * ((lo + hi) / 2 + ((hi - lo) / 2 + fluff) * Math.sin(a)),
        k * (z + 0.015 * Math.sin(i * 3.075 + j * 0.73)),
      ];
    }),
  );
  const sun = brown
    ? [0xd99358, 0xf0ae67, 0xe5a458, 0xe8a86a]
    : [0xffedcc, 0xfbe3ba, 0xfff0d1, 0xf6d9aa];
  for (let j = 1; j < rings.length; j++) {
    const r = rings[j - 1],
      p = rings[j];
    for (let i = 0; i < n; i++) {
      const m = (i + 1) % n;
      const col =
        i > n * 0.55 && i < n * 0.94
          ? brown
            ? 0x9f5a39
            : 0xc29d75
          : sun[(j * 3 + i) % 4];
      b.face(r[i], r[m], p[m], p[i], col, 0);
    }
  }
  for (let i = 1; i < n - 1; i++) {
    const a = rings[0],
      d = rings.at(-1)!;
    b.face(a[0], a[i + 1], a[i], undefined, sun[3], 0);
    b.face(d[0], d[i], d[i + 1], undefined, sun[0], 0);
  }
}

function sheep(lamb: boolean, brown = false) {
  const k = lamb ? 0.674 : 1;
  const chest = workshop(),
    head = workshop(),
    leg = workshop();
  const hide = brown ? 0x512526 : 0x342938,
    muzzle = brown ? 0xb7634c : 0x73505a;
  function section(
    b: Shape,
    rings: [number, number, number, number][],
    tone: number | number[],
    up = false,
    x = 0,
    n = 9,
  ) {
    loft(
      b,
      rings.map(([a, w, l, h]) => [a * k, w * k, l * k, h * k]),
      tone,
      up,
      n,
      x * k,
    );
  }
  fleece(chest, k, false, brown);
  section(
    chest,
    [
      [-0.538, 0.03, 0.455, 0.534],
      [-0.496, 0.076, 0.44, 0.66],
      [-0.416, 0.069, 0.53, 0.67],
    ],
    brown ? 0xd98845 : 0xe3c091,
  );
  // Head and neck are one moving part. The joint sits just under the fleece.
  section(
    head,
    [
      [0.012, 0.112, -0.02, 0.24],
      [0.12, 0.17, -0.066, 0.27],
      [0.212, 0.146, 0.015, 0.295],
      [0.296, 0.122, -0.016, 0.239],
      [0.382, 0.084, -0.079, 0.105],
      [0.419, 0.07, -0.067, 0.014],
    ],
    [hide, hide, hide, hide, muzzle],
  );
  fleece(head, k, true, brown);
  for (const side of sides) {
    const ax = (u: number, v: number, w: number): V => [
      u * k * side,
      v * k,
      w * k,
    ];
    const root = ax(0.104, 0.19, 0.125),
      tip = ax(0.321, 0.184, 0.016);
    const edge = ax(0.217, 0.136, 0.127),
      rim = ax(0.226, 0.244, 0.07);
    head.face(root, edge, tip, rim, hide, 0);
    head.face(rim, tip, edge, root, hide, 0);
    head.face(
      ax(0.152, 0.195, 0.125),
      ax(0.212, 0.157, 0.123),
      ax(0.28, 0.195, 0.066),
      ax(0.222, 0.221, 0.089),
      0xce766d,
      0,
    );
    section(
      head,
      [
        [0.226, 0.012, 0.104, 0.147],
        [0.255, 0.031, 0.097, 0.159],
        [0.281, 0.019, 0.111, 0.144],
      ],
      0xffc764,
      false,
      0.128 * side,
      8,
    );
    section(
      head,
      [
        [0.24, 0.01, 0.111, 0.144],
        [0.26, 0.016, 0.108, 0.147],
        [0.277, 0.009, 0.116, 0.136],
      ],
      0x211620,
      false,
      0.149 * side,
      8,
    );
    section(
      head,
      [
        [0.41, 0.016, -0.016, 0.009],
        [0.423, 0.013, -0.019, 0.004],
      ],
      pitch,
      false,
      0.042 * side,
      6,
    );
    if (!lamb)
      head.timber(
        ax(0.149, 0.055, 0.078),
        ax(0.066, -0.065, 0.112),
        0.047,
        brown ? red : green,
        0.061,
      );
  }
  if (!lamb) {
    section(
      head,
      [
        [-0.149, 0.042, 0.065, 0.154],
        [-0.08, 0.03, 0.078, 0.131],
        [-0.049, 0.015, 0.09, 0.121],
      ],
      gold,
      true,
      0,
      8,
    );
  }
  section(
    leg,
    [
      [-0.454, 0.037, -0.031, 0.065],
      [-0.41, 0.045, -0.039, 0.056],
      [-0.36, 0.034, -0.031, 0.033],
      [-0.231, 0.043, -0.061, 0.026],
      [-0.113, 0.048, -0.046, 0.053],
      [0, 0.088, -0.103, 0.099],
      [0.116, 0.084, -0.081, 0.082],
    ],
    [
      0x261e27,
      hide,
      hide,
      hide,
      brown ? 0xd08548 : 0xedcb91,
      brown ? 0xd08548 : 0xf5d9ac,
    ],
    true,
    0,
    7,
  );
  return { body: chest.bake(), head: head.bake(), leg: leg.bake(), k };
}

function animal(
  mesh: ReturnType<typeof sheep>,
  x: number,
  z: number,
  yaw: number,
  clock: number,
  pace: number,
  hop: number,
  watch: number,
  close: boolean,
) {
  const { k } = mesh,
    sway = Math.sin(clock * 2.41) * 0.009;
  const centre = 0.046 + hop + k * (0.008 * Math.abs(pace) + sway);
  function put(
    part: Mesh,
    u: number,
    height: number,
    v: number,
    tilt: number,
    angle = 0,
  ) {
    const cos = Math.cos(yaw),
      sin = Math.sin(yaw);
    instances.push({
      mesh: part,
      x: x + k * (cos * u - sin * v),
      z: z + k * (sin * u + cos * v),
      lift: height,
      angle: yaw + angle,
      swing: tilt,
      actor: true,
      limit: 500,
    });
  }
  const dip =
    (1 - watch) * Math.min(1, Math.max(0, Math.sin(clock * 1.1) * 1.87 + 0.49));
  const chew = Math.sin(7.19 * clock) * 0.053;
  const bent = 0.07 + dip * 1.398 + chew - 0.23 * watch;
  put(mesh.body, 0, centre, 0, 0.057 * dip - 0.23 * hop);
  put(
    mesh.head,
    0,
    centre + k * (0.624 - 0.142 * dip),
    0.31,
    bent,
    (0.135 + 0.23 * watch) * Math.sin(clock * 1.409),
  );
  for (const fore of sides)
    for (const side of sides) {
      const step = fore * side * pace;
      put(
        mesh.leg,
        side * 0.152,
        centre + 0.457 * k + Math.max(0, step) * 0.027 * k,
        fore * 0.286 - 0.026,
        step * 0.29 - fore * hop * 1.4 + (close ? 0.035 : 0.01) * fore,
      );
    }
}

// Shakes and willow rails follow the framing. The two paddock halves
// leave a narrow latch at the front, with a milk stool under the eaves.
function fold() {
  const b = workshop();
  const { timber: rod, face } = b;
  const oak = 0x935439,
    bark = 0x66392e,
    sun = 0xdb9751;
  // The layers of the pen stand above the common plot pavement.
  const soil = (x: number, z: number): V => [x, 0.037, z];
  face(
    soil(-1.7, -1.7),
    soil(-1.7, 1.7),
    soil(1.7, 1.7),
    soil(1.7, -1.7),
    0x879449,
    finish.plain,
  );
  for (let i = 0; i < 107; i++) {
    const x = 1.46 * Math.sin(i * 4.495),
      z = 1.57 * Math.cos(i * 11.79);
    const tone = [0x738a3e, 0xb7ac4e, 0x5f7837, 0xe3ac40][i % 4];
    if (z < -0.92 || (Math.abs(x) < 0.5 && z > 1)) continue;
    const grain = (j: number): V => [
      x + 0.046 * j,
      0.04 + 0.139 * (1 - j * j) + 0.009 * Math.sin(i),
      z + 0.032 * j,
    ];
    face(grain(-1), grain(0), grain(1), undefined, tone, 0);
    face(
      [x + 0.035, 0.038, z - 0.068],
      [x - 0.081, 0.132, z - 0.032],
      [x + 0.036, 0.038, z + 0.027],
      undefined,
      tone,
      0,
    );
  }
  for (let side = 0; side < 4; side++) {
    const n = Math.cos((side * Math.PI) / 2),
      m = Math.sin((side * Math.PI) / 2);
    const at = (u: number, y: number, bulge = 0): V => [
      u * n - (1.698 + bulge) * m,
      y,
      u * m + (1.698 + bulge) * n,
    ];
    for (let i = 0; i < 6; i++) {
      const a = -1.698 + i * 0.566,
        d = a + 0.566;
      const post = side === 0 && (i === 2 || i === 4);
      const h =
        (side ? 0.57 : 0.39) + (post ? 0.142 : 0) + 0.04 * Math.cos(i * 2.3);
      rod(at(a, 0), at(a, h), 0.083, oak);
      rod(at(a, h - 0.027), at(a, h + 0.01), 0.087, post ? gold : sun);
      if (!side && (i === 2 || i === 3)) continue;
      for (let j = 0; j < (side ? 6 : 3); j++) {
        const height = 0.105 + j * 0.069;
        const bulge = (i + j) % 2 ? 0.052 : -0.052;
        rod(
          at(a, height, bulge),
          at(d, height, -bulge),
          0.055,
          (i + j) % 3 ? 0xb76c38 : 0xd48c46,
          0.047,
        );
      }
    }
  }
  for (const p of [-0.46, 0, 0.46])
    rod([p, 0.052, 1.69], [p, 0.354, 1.69], 0.063, oak);
  for (const y of [0.122, 0.292])
    rod([-0.53, y, 1.66], [0.53, y, 1.66], 0.061, sun);
  rod([-0.438, 0.09, 1.637], [0.42, 0.331, 1.637], 0.041, oak);
  for (const x of [-1.46, 1.46]) {
    for (const z of [-1.53, -0.63]) {
      rod([x, 0, z], [x, 1.36, z], 0.113, bark);
      for (const y of [0.249, 1.15])
        rod([x, y, z], [x, y + 0.043, z], 0.138, 0xb8743d);
      rod([x, 0.907, z], [x - Math.sign(x) * 0.4, 1.299, z], 0.079, oak);
    }
    rod([x, 1.21, -1.73], [x, 1.21, -0.414], 0.13, oak);
    rod([x, 1.34, -1.07], [x, 1.99, -1.07], 0.083, pitch);
    rod([x, 1.93, -1.07], [x, 2.04, -1.07], 0.099, gold);
  }
  for (let i = 0; i < 6; i++)
    rod(
      [-1.49, 0.32 + i * 0.168, -1.547],
      [1.49, 0.32 + i * 0.168, -1.547],
      0.169,
      i % 2 ? bark : oak,
      0.08,
    );
  for (const side of sides) {
    const z = -1.07 + 0.695 * side;
    rod([-1.72, 1.26, z], [1.72, 1.26, z], 0.103, bark);
    for (const x of [-1.65, 1.65, -0.53, 0.53])
      rod([x, 1.24, z], [x, 1.874, -1.07], 0.112, sun);
    const slate = [0x225965, 0x286d72, 0x334966, 0x36717d, 0x4c8188];
    for (let course = 0; course < 4; course++)
      for (let j = 0; j < 12; j++) {
        const x = -1.58 + j * 0.287;
        const point = (a: number): V => [
          x,
          1.927 - a * 0.605 - course * 0.012,
          -1.07 + side * 0.728 * a,
        ];
        rod(
          point(course * 0.25 - 0.01),
          point(course * 0.25 + 0.266 + 0.023 * Math.sin(j * 17.51)),
          0.066,
          slate[(course * 7 + j * 13) % 5],
          0.278,
        );
      }
    for (const x of [-1.702, 1.702]) {
      rod([x, 1.248, z + 0.074 * side], [x, 1.992, -1.079], 0.091, red);
      rod([x, 1.314, z + 0.057 * side], [x, 2.044, -1.059], 0.037, gold);
    }
  }
  rod([-1.802, 1.946, -1.07], [1.802, 1.946, -1.07], 0.108, 0xb95229);
  for (let i = 0; i < 11; i++) {
    const x = -1.633 + i * 0.296,
      z = -0.327;
    const colour = i % 2 ? 0xffdf94 : red;
    const low = 1.088 + 0.051 * Math.sin(i * 1.35);
    face(
      [x, 1.312, z],
      [x + 0.297, 1.312, z],
      [x + 0.28, low, z + 0.022],
      [x + 0.011, low, z + 0.022],
      colour,
      0,
    );
    face(
      [x + 0.011, low, z + 0.022],
      [x + 0.28, low, z + 0.022],
      [x + 0.142, low - 0.088, z + 0.032],
      undefined,
      colour,
      0,
    );
  }
  // A brass-rimmed lamp and two little cheese wheels.
  for (const x of [-1.28, 1.28]) {
    rod([x, 1.314, -0.455], [x, 0.878, -0.455], 0.022, pitch);
    rod(
      [x, 0.818, -0.455],
      [x, 0.973, -0.455],
      0.117,
      0xffba54,
      0.117,
      finish.plain,
    );
    for (const y of [0.775, 0.971])
      rod(
        [x, y, -0.455],
        [x, y + 0.044, -0.455],
        0.154,
        gold,
        0.154,
        finish.brass,
      );
  }
  for (const x of [-0.32, 0.32])
    rod([x, 0.018, -1.296], [x, 0.417, -1.296], 0.136, oak);
  rod([-0.489, 0.413, -1.296], [0.489, 0.413, -1.296], 0.085, sun, 0.381);
  for (const x of [-0.169, 0.17])
    loft(
      b,
      [
        [0.46, 0.142, -1.433, -1.15],
        [0.567, 0.146, -1.44, -1.142],
        [0.582, 0.135, -1.43, -1.16],
      ],
      0xffcd6a,
      true,
      12,
      x,
    );
  return b.bake();
}

function jug(milk: boolean) {
  const b = workshop();
  const copper = 0xd89343;
  loft(
    b,
    [
      [-0.376, 0.117, -0.109, 0.109],
      [-0.345, 0.124, -0.132, 0.132],
      [-0.323, 0.13, -0.137, 0.137],
      [-0.162, 0.13, -0.137, 0.137],
      [-0.142, 0.133, -0.139, 0.139],
      [-0.113, 0.082, -0.085, 0.085],
      [-0.074, 0.079, -0.082, 0.082],
      [-0.069, 0.1, -0.093, 0.093],
      [-0.056, 0.098, -0.096, 0.096],
    ],
    [
      pitch,
      copper,
      milk ? 0x9cdbdb : 0xeb9d34,
      gold,
      milk ? green : red,
      pitch,
      copper,
      0xffdf97,
    ],
    true,
    12,
  );
  for (const side of sides)
    b.timber([0, -0.18, 0.128 * side], [0, 0, 0.057 * side], 0.02, pitch);
  b.timber([0, 0, -0.061], [0, 0, 0.061], 0.026, copper);
  return b.bake();
}

function crook() {
  const b = workshop();
  b.timber([0, -0.742, 0], [0, 0.851, 0], 0.039, 0x894632);
  const at = (i: number): V => [
    0,
    0.831 + 0.117 * Math.sin((Math.PI * i) / 9),
    0.117 * (1 - Math.cos((Math.PI * i) / 9)),
  ];
  for (let i = 0; i < 10; i++) b.timber(at(i), at(i + 1), 0.044, 0xeeab56);
  for (const y of [0.143, 0.192, 0.691, 0.75])
    b.timber([0, y, 0], [0, y + 0.035, 0], 0.05, gold);
  b.timber([0, 0.688, 0], [0.01, 0.544, -0.145], 0.057, red, 0.028);
  return b.bake();
}
const build = () => ({
  pen: fold(),
  ewe: sheep(false),
  sorrel: sheep(false, true),
  lamb: sheep(true),
  milk: jug(true),
  cheese: jug(false),
  crook: crook(),
});
let assets: ReturnType<typeof build> | undefined;
const kit = () => (assets ??= build());

export function drawPasture(s: State, h: Site, subtick: number) {
  const { x, z } = h;
  if (Math.hypot(x - cam.x, z - cam.z) > cam.dist * 1.8 + 9) return;
  const k = kit(),
    t = (s.tick + subtick) / 20;
  instances.push({ mesh: k.pen, x, z, angle: 0, limit: 500 });
  const chill = Math.min(1, Math.max(0, (age(s) + subtick - firstSnow) / 87));
  const shelter = sheltered(s, h);
  const flock = s.frost!.flock!;
  const w = flock.worker ? s.workers[flock.worker - 1] : undefined;
  const milking = w?.phase === "Tending sheep" && w.time > 0;
  for (let i = 0; i < 3; i++) {
    const lamb = i === 2,
      sign = i === 0 ? -1 : 1;
    const near = milking && w && (w.x / 5 - x) * sign > 0 ? 1 : 0;
    const huddle = chill * (shelter ? 0.62 : 1);
    const day = t + i * 3.51;
    const p = (1 + Math.sin(day * 0.71)) * 0.5;
    const hop = lamb
      ? Math.max(0, Math.sin(day * 1.91)) ** 11 * (1 - huddle)
      : 0;
    const pace =
      Math.cos(day * 0.71) * Math.sin(day * 5.238) * (lamb ? 0.56 : 0.32);
    const u = lamb
      ? 0.151 * Math.sin(day * 0.81)
      : sign * (0.867 + 0.126 * Math.cos(0.94 * day) - 0.12 * huddle);
    const v = lamb
      ? 1.014 - 0.804 * huddle
      : 0.262 + 0.388 * (p - 0.5) - 0.938 * huddle;
    const a = lamb
      ? -1.39 + 0.32 * Math.cos(day * 0.81)
      : sign * (0.347 + 0.291 * Math.sin(day * 0.84) - near * 1.26);
    const watch = Math.min(1, huddle * 0.35 + near + hop);
    animal(
      lamb ? k.lamb : i ? k.sorrel : k.ewe,
      x + u,
      z + v,
      a,
      day,
      pace,
      0.214 * hop,
      watch,
      cam.dist < 36,
    );
  }
}

// Carry a lidded pot by its handle. The shepherd lifts the crook to
// call the sheep, then keeps a steady grip as they come to the rail.
export function shepherdHand(phase: string, t: number, step: number) {
  const call = phase === "Tending sheep";
  const milk = phase === "Carrying milk";
  if (!call && !milk && phase !== "Selling cheese") return;
  const lift = call
    ? 0.13 * Math.max(0, Math.sin(t * 2.11)) ** 5
    : 0.029 * Math.sin(step * 2.11);
  const wrist: V = call
    ? [0.372, 0.827 + lift, 0.255]
    : [0.382, 0.615 + lift, 0.063 - 0.074 * Math.cos(step)];
  return {
    mesh: call ? kit().crook : milk ? kit().milk : kit().cheese,
    wrist,
    swing: call ? -0.14 - 0.78 * lift : 0.123 * Math.sin(step),
  };
}
export function handProp(
  hand: NonNullable<ReturnType<typeof shepherdHand>>,
  p: V,
  upper: number,
  focus: boolean,
) {
  instances.push({
    mesh: hand.mesh,
    x: p[0],
    z: p[2],
    angle: upper,
    lift: p[1],
    swing: hand.swing,
    actor: true,
    focus,
    limit: 500,
  });
}
