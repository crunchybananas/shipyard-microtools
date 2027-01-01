import { workshop } from "./crossing-art.js";
import { cam, instances, type V, type Mesh } from "./engine.js";
import { footHeight } from "./terrain.js";
import {
  PonyMotion,
  hoofTrack,
  hitch,
  legAngles,
  stride,
} from "./pony-motion.js";
import type { WinterRun } from "./frost.js";
import type { Point, State } from "./sim.js";

// Bracken, the mill pony. Curves are sectioned through the animal,
// with separate shoulder, hock, poll and tail joints. These meshes
// are baked only once, on the first purchase.
type Shape = ReturnType<typeof workshop>;
type Ring = [along: number, width: number, bottom: number, top: number];
const hide = 0xbc6439,
  chest = 0x9f472d,
  golden = 0xe99051,
  knees = 0x713828;
const dark = 0x332330,
  harness = 0x50292b,
  shoes = 0x2c2425,
  brass = 0xffba43;
const mane = 0xffdb99,
  flax = 0xffebbe,
  root = 0xd79250;
const rug = 0x1f555c,
  piped = 0xff9c36,
  sash = 0xb62e32,
  linen = 0xffe6b8;
const signs = [-1, 1];
// Axial sections. A vertical section runs from the ground upwards,
// while a horizontal section runs from the tail forwards.
export function loft(
  b: Shape,
  rings: Ring[],
  coat: number | number[],
  up = false,
  n = 10,
  x = 0,
) {
  const hoops = rings.map(([a, w, lo, hi]) =>
    Array.from({ length: n }, (_, i): V => {
      const theta = (Math.PI * 2 * i) / n;
      const u = x + w * Math.cos(theta),
        v = (lo + hi + (hi - lo) * Math.sin(theta) * (up ? -1 : 1)) / 2;
      return up ? [u, a, v] : [u, v, a];
    }),
  );
  for (let j = 1; j < hoops.length; j++) {
    const r = hoops[j - 1],
      p = hoops[j];
    const paint =
      typeof coat === "number" ? coat : coat[Math.min(j - 1, coat.length - 1)];
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      b.face(r[i], r[k], p[k], p[i], paint, 0);
    }
  }
  const a = hoops[0],
    d = hoops.at(-1)!;
  const low = typeof coat === "number" ? coat : coat[0],
    high = typeof coat === "number" ? coat : coat.at(-1)!;
  for (let i = 1; i < n - 1; i++) {
    b.face(a[0], a[i + 1], a[i], undefined, low, 0);
    b.face(d[0], d[i], d[i + 1], undefined, high, 0);
  }
}
function body() {
  const b = workshop();
  loft(
    b,
    [
      [-0.791, 0.085, 0.907, 1.12],
      [-0.725, 0.215, 0.817, 1.208],
      [-0.55, 0.319, 0.734, 1.271],
      [-0.321, 0.324, 0.693, 1.234],
      [-0.1, 0.342, 0.625, 1.214],
      [0.17, 0.341, 0.624, 1.224],
      [0.38, 0.318, 0.67, 1.264],
      [0.59, 0.26, 0.758, 1.243],
      [0.704, 0.114, 0.89, 1.104],
    ],
    [chest, hide, hide, hide, chest, hide, hide, chest],
    false,
    14,
  );
  // Woven blanket wraps the back with piping, straps and a split hem.
  for (const s of signs) {
    const edge = (z: number, y: number): V => [
      s * ((y > 1.26 ? 0.228 : 0.365) + 0.017 * Math.sin(8 * z)),
      y,
      z,
    ];
    for (let i = 0; i < 8; i++) {
      const a = -0.403 + i * 0.09,
        c = a + 0.09;
      const v = 0.788 + 0.04 * Math.cos(a * 6);
      const hem = [v, v + 0.029, v + 0.054, v + 0.147, 1.19, 1.28];
      for (let j = 0; j < 5; j++) {
        const left = s < 0 ? a : c,
          right = s < 0 ? c : a;
        b.face(
          edge(left, hem[j]),
          edge(right, hem[j]),
          edge(right, hem[j + 1]),
          edge(left, hem[j + 1]),
          [sash, piped, rug, rug, rug][j],
          0,
        );
      }
      b.face(
        edge(a, v + 0.124),
        edge(c, v + 0.124),
        edge((a + c) * 0.5, v + 0.064),
        undefined,
        linen,
        0,
      );
    }
    for (const z of [-0.305, 0.234]) {
      b.timber([0, 1.278, z], edge(z, 1.19), 0.047, harness, 0.039, 0);
      b.timber(edge(z, 1.19), edge(z, 0.852), 0.041, harness, 0.037, 0);
      b.timber(edge(z, 0.91), edge(z, 0.964), 0.058, brass, 0.05, 3);
    }
    b.timber(
      [s * 0.263, 1.144, 0.446],
      [s * 0.248, 0.848, 0.634],
      0.052,
      harness,
      0.05,
      0,
    );
    b.timber(
      [s * 0.248, 0.848, 0.634],
      [0, 0.836, 0.709],
      0.052,
      sash,
      0.05,
      0,
    );
  }
  loft(
    b,
    [
      [-0.389, 0.152, 1.161, 1.281],
      [-0.328, 0.235, 1.158, 1.336],
      [0.196, 0.24, 1.145, 1.3],
      [0.292, 0.183, 1.113, 1.315],
    ],
    harness,
  );
  loft(
    b,
    [
      [0.762, 0.038, 0.641, 0.712],
      [0.842, 0.066, 0.631, 0.738],
      [0.871, 0.02, 0.671, 0.71],
    ],
    brass,
    true,
    8,
  );
  return b.bake();
}
function yoke() {
  const b = workshop();
  for (const side of signs) {
    const x = side * 0.398;
    // Each pannier has its own tied sack, bands and a small heraldic tab.
    loft(
      b,
      [
        [0.867, 0.11, -0.197, 0.187],
        [0.994, 0.166, -0.296, 0.235],
        [1.238, 0.153, -0.259, 0.193],
        [1.315, 0.132, -0.203, 0.144],
        [1.39, 0.057, -0.1, 0.02],
        [1.422, 0.111, -0.128, 0.062],
      ],
      [0xa46a3f, 0xdbac69, 0xffd796, linen, harness],
      true,
      10,
      x,
    );
    for (const z of [-0.183, 0.114]) {
      b.timber(
        [side * 0.539, 0.974, z],
        [side * 0.535, 1.256, z],
        0.031,
        harness,
        0.05,
        0,
      );
      b.timber(
        [side * 0.535, 1.256, z],
        [side * 0.211, 1.35, z],
        0.032,
        harness,
        0.049,
        0,
      );
    }
    const badge = (v: number, z: number): V => [0.561 * side, v, z - 0.027];
    b.face(
      badge(1.27, 0.106),
      badge(1.27, -0.106),
      badge(1.009, -0.094),
      badge(1.009, 0.094),
      sash,
      0,
    );
    b.face(
      badge(1.009, 0.094),
      badge(1.009, -0.094),
      badge(0.923, 0),
      undefined,
      sash,
      0,
    );
    b.timber(badge(1.18, 0), badge(1.071, 0), 0.044, piped, 0.063, 3);
    b.timber(badge(1.125, 0.058), badge(1.125, -0.058), 0.038, piped, 0.035, 3);
  }
  return b.bake();
}
function head() {
  const b = workshop();
  // The base of the neck is inside the withers. A narrow blaze opens
  // out to a pale nose, with eye ridges just below the brow band.
  loft(
    b,
    [
      [-0.224, 0.176, -0.19, 0.236],
      [0.048, 0.229, -0.167, 0.302],
      [0.241, 0.162, -0.036, 0.362],
      [0.419, 0.133, 0.095, 0.427],
      [0.479, 0.102, 0.191, 0.388],
    ],
    [chest, hide, golden, hide],
    true,
    12,
  );
  loft(
    b,
    [
      [0.194, 0.09, 0.233, 0.468],
      [0.309, 0.158, 0.168, 0.512],
      [0.423, 0.166, 0.155, 0.485],
      [0.541, 0.127, 0.145, 0.417],
      [0.693, 0.099, 0.106, 0.288],
      [0.772, 0.112, 0.071, 0.251],
      [0.858, 0.101, 0.089, 0.233],
      [0.899, 0.071, 0.121, 0.191],
    ],
    [chest, hide, hide, golden, root, linen, 0xe3af87],
    false,
    12,
  );
  for (const side of signs) {
    const a = side * 0.089;
    loft(
      b,
      [
        [0.442, 0.047, 0.202, 0.329],
        [0.53, 0.05, 0.219, 0.315],
        [0.64, 0.025, 0.262, 0.316],
        [0.694, 0.006, 0.275, 0.3],
      ],
      [hide, chest, golden],
      true,
      7,
      a,
    );
    b.face(
      [a - 0.027, 0.535, 0.32],
      [a + 0.027, 0.535, 0.32],
      [a, 0.647, 0.317],
      undefined,
      dark,
      0,
    );
    const eye = side * 0.147;
    loft(
      b,
      [
        [0.28, 0.016, 0.401, 0.486],
        [0.333, 0.03, 0.39, 0.501],
        [0.372, 0.021, 0.421, 0.48],
      ],
      knees,
      true,
      8,
      eye,
    );
    loft(
      b,
      [
        [0.293, 0.014, 0.408, 0.477],
        [0.33, 0.029, 0.406, 0.486],
        [0.361, 0.016, 0.42, 0.466],
      ],
      0x1b1423,
      true,
      8,
      eye + side * 0.011,
    );
    b.timber(
      [side * 0.186, 0.34, 0.451],
      [side * 0.186, 0.352, 0.459],
      0.014,
      0xfff2da,
      0.015,
      0,
    );
    b.timber(
      [side * 0.085, 0.174, 0.854],
      [side * 0.074, 0.139, 0.885],
      0.034,
      0x4f302f,
      0.03,
      0,
    );
    b.timber(
      [side * 0.103, 0.175, 0.76],
      [side * 0.042, 0.118, 0.89],
      0.012,
      knees,
      0.012,
      0,
    );
    // Bridle and brow.
    const buckle: V = [side * 0.132, 0.218, 0.676];
    b.timber(
      [side * 0.137, 0.484, 0.343],
      [side * 0.166, 0.31, 0.346],
      0.029,
      harness,
      0.034,
      0,
    );
    b.timber([side * 0.166, 0.31, 0.346], buckle, 0.033, harness, 0.036, 0);
    b.timber([0, 0.299, 0.687], buckle, 0.032, sash, 0.038, 0);
    b.timber(buckle, [0, 0.092, 0.67], 0.021, harness, 0.026, 0);
    b.timber(
      [side * 0.163, 0.402, 0.391],
      [0, 0.439, 0.546],
      0.028,
      sash,
      0.034,
      0,
    );
    b.timber(buckle, [side * 0.134, 0.191, 0.683], 0.044, brass, 0.052, 3);
  }
  b.face(
    [-0.047, 0.495, 0.431],
    [0.045, 0.495, 0.431],
    [0.039, 0.42, 0.546],
    [-0.042, 0.42, 0.546],
    flax,
    0,
  );
  b.face(
    [-0.042, 0.42, 0.546],
    [0.039, 0.42, 0.546],
    [0.021, 0.298, 0.697],
    [-0.015, 0.298, 0.697],
    flax,
    0,
  );
  // Separated flaxen locks layer down one side of the neck.
  for (let j = 0; j < 8; j++) {
    const t = j / 7,
      top = 0.225 + 0.343 * t,
      front = -0.143 + 0.374 * t;
    const x = 0.098 + Math.sin(1.42 * j) * 0.013;
    loft(
      b,
      [
        [top - 0.24, 0.039, front - 0.016, front + 0.066],
        [top - 0.14, 0.105, front - 0.038, front + 0.068],
        [top - 0.049, 0.115, front - 0.084, front + 0.042],
        [top, 0.073, front - 0.032, front + 0.026],
      ],
      [root, mane, j % 3 ? mane : flax],
      true,
      6,
      x,
    );
  }
  loft(
    b,
    [
      [0.401, 0.047, 0.415, 0.565],
      [0.504, 0.084, 0.327, 0.48],
      [0.557, 0.058, 0.296, 0.408],
    ],
    mane,
    true,
    7,
    -0.026,
  );
  return b.bake();
}
function tail() {
  const b = workshop();
  loft(
    b,
    [
      [-0.951, 0.054, -0.285, -0.152],
      [-0.882, 0.084, -0.261, -0.085],
      [-0.61, 0.117, -0.257, -0.036],
      [-0.295, 0.114, -0.242, -0.042],
      [-0.091, 0.087, -0.169, 0.028],
      [0.012, 0.044, -0.077, 0.06],
    ],
    [root, mane, mane, root, root],
    true,
    9,
  );
  for (const s of signs)
    loft(
      b,
      [
        [-0.815, 0.021, -0.214, -0.184],
        [-0.523, 0.043, -0.189, -0.049],
        [-0.171, 0.033, -0.17, -0.106],
      ],
      flax,
      true,
      6,
      s * 0.08,
    );
  return b.bake();
}
function thigh(fore: boolean) {
  const b = workshop();
  const hind: Ring[] = [
    [-0.548, 0.052, -0.046, 0.044],
    [-0.487, 0.088, -0.08, 0.087],
    [-0.327, 0.108, -0.063, 0.18],
    [-0.197, 0.163, -0.126, 0.216],
    [0.008, 0.17, -0.163, 0.171],
    [0.153, 0.092, -0.117, 0.072],
  ];
  const front: Ring[] = [
    [-0.55, 0.048, -0.05, 0.052],
    [-0.491, 0.069, -0.08, 0.071],
    [-0.382, 0.071, -0.09, 0.065],
    [-0.22, 0.104, -0.119, 0.086],
    [-0.042, 0.125, -0.12, 0.122],
    [0.109, 0.081, -0.071, 0.105],
  ];
  loft(b, fore ? front : hind, [knees, chest, chest, hide, hide], true, 9);
  return b.bake();
}
function fetlock() {
  const b = workshop();
  loft(
    b,
    [
      [-0.509, 0.077, -0.071, 0.121],
      [-0.445, 0.072, -0.056, 0.094],
      [-0.391, 0.052, -0.069, 0.041],
      [-0.328, 0.062, -0.075, 0.04],
      [-0.24, 0.038, -0.044, 0.03],
      [-0.075, 0.044, -0.046, 0.032],
      [0.028, 0.061, -0.06, 0.068],
    ],
    [shoes, linen, linen, knees, dark, knees],
    true,
    8,
  );
  return b.bake();
}
const make = () => ({
  body: body(),
  head: head(),
  tail: tail(),
  packs: yoke(),
  fore: thigh(true),
  hind: thigh(false),
  ankle: fetlock(),
});
let meshes: ReturnType<typeof make> | undefined;
export const ponyMotion = new PonyMotion();
// Place each joint in local coordinates, then rotate about the
// longitudinal grade of the bridge. Hooves sample their own ground.
export function drawPony(
  s: State,
  trip: WinterRun | undefined,
  people: Point[],
  follow: number,
  subtick: number,
) {
  if (!s.frost?.pony) return;
  const w = trip && s.workers[trip.worker - 1];
  const led = !!(w && trip && (w.cargo || trip.returning));
  const target = led
    ? hoofTrack(
        trip!,
        w!,
        people[w!.id - 1],
        s.sites.find((h) => h.id === trip!.site),
      )
    : hitch;
  const { x, z, angle, pace, metres, trot, clock, nod, bob } =
    ponyMotion.update(target, s.tick + subtick);
  const focus = led && follow === w!.id;
  if (!focus && Math.hypot(x - cam.x, z - cam.z) > cam.dist * 1.75 + 8) return;
  const kit = (meshes ??= make());
  const a = Math.cos(angle),
    d = Math.sin(angle);
  const floor = (u: number, v: number) =>
    footHeight(x + a * u - d * v, z + d * u + a * v);
  const hill = Math.atan2(floor(0, -0.52) - floor(0, 0.52), 1.04);
  const rise = 0.5 * (floor(0, 0.49) + floor(0, -0.49)) + bob;
  const joint = (u: number, y: number, v: number): V => [
    x + a * u - d * v,
    rise + y * Math.cos(hill) - v * Math.sin(hill),
    z + d * u + a * v,
  ];
  function place(mesh: Mesh, p: V, swing = 0, yaw = 0) {
    instances.push({
      mesh,
      x: p[0],
      z: p[2],
      angle: angle + yaw,
      lift: p[1],
      swing,
      focus,
      limit: 500,
      actor: true,
    });
  }
  const origin: V = [x, rise, z];
  place(kit.body, origin, hill);
  if (led && w!.cargo) place(kit.packs, origin, hill);
  const tailTip =
    0.092 * Math.sin(clock * 2.74) +
    0.29 * Math.max(0, Math.sin(clock * 1.52)) ** 7;
  place(kit.tail, joint(0, 1.157, -0.74), hill + 0.082 + 0.144 * pace, tailTip);
  const poll = joint(0, 1.021, 0.49);
  let look =
    (1 - pace) * 0.179 * Math.sin(clock * 1.55) +
    0.024 * Math.sin(clock * 2.48);
  // The lead hand crosses in front at a switchback. Turn the muzzle
  // away from the handler for the brief overlap in their paths.
  if (led) {
    const handler = people[w!.id - 1];
    const dx = handler.x - x,
      dz = handler.z - z;
    const side = dx * a + dz * d,
      front = dz * a - dx * d;
    if (front > 0.65 && front < 1.67 && Math.abs(side) < 0.375) {
      const near = Math.min(1, (front - 0.65) * 4, (1.67 - front) * 4);
      look += (side >= 0 ? 1 : -1) * near * (0.375 - Math.abs(side)) * 1.19;
    }
  }
  place(kit.head, poll, hill + nod, look);
  for (const front of [true, false]) {
    for (const side of signs) {
      const u = side * (front ? 0.18 : 0.195),
        v = front ? 0.425 : -0.469;
      const hip = joint(u, 0.944, v);
      const hoof = stride(metres, front, side, pace, trot);
      const off = hoof.forward + (front ? 0.044 : -0.049);
      const drop = hip[1] - floor(u, v + off) - hoof.rise - 0.047;
      const bend = legAngles(off, drop, front);
      place(front ? kit.fore : kit.hind, hip, bend.angle);
      place(
        kit.ankle,
        [hip[0] - d * bend.x, hip[1] + bend.y, hip[2] + a * bend.x],
        bend.lower,
      );
    }
  }
  if (led) {
    // Near-side cheek ring. The handler's hand supplies the second
    // endpoint, so the strap stays attached during turns.
    const f = hill + nod,
      yaw = angle + look;
    const v = 0.676 * Math.cos(f) + 0.218 * Math.sin(f);
    return [
      poll[0] + 0.132 * Math.cos(yaw) - v * Math.sin(yaw),
      poll[1] + 0.218 * Math.cos(f) - 0.676 * Math.sin(f),
      poll[2] + 0.132 * Math.sin(yaw) + v * Math.cos(yaw),
    ] as V;
  }
}
