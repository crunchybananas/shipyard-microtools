import type { State } from "./sim.js";
import { winterPack, winterLot, ryeAshore, slateHaul } from "./frost.js";
import {
  docksAt,
  traderPose,
  derrickPose,
  liftTicks,
  winch,
} from "./river-trade.js";
import { Mesh, cross, instances, sub, unit, type V } from "./engine.js";
import { waterLevel } from "./terrain.js";

// The channel centre and its tangent match terrain.ts. Ease into the
// landing over the last 6 seconds without drifting into the bridge piers.
export function ferryPose(elapsedSeconds: number) {
  const time = Math.max(0, Math.min(32, elapsedSeconds));
  const remaining = 32 - time;
  const distance = time < 26 ? time : 29 - (remaining * remaining) / 12;
  const x = 40 - (51 * distance) / 29;
  return {
    x,
    z: -24 - 5 * Math.sin(0.12 * x),
    angle: Math.atan(-0.6 * Math.cos(0.12 * x)),
    speed: Math.min(1, remaining / 6),
  };
}

const tar = 0x35262a,
  rope = 0xbc935e,
  brass = 0xebb04d,
  cream = 0xffeac6,
  wine = 0xb03331,
  indigo = 0x155466;
const vertices: number[] = [];
let hull: Mesh | undefined, rig: Mesh;

function tri(a: V, b: V, c: V, color: number) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  for (const p of [a, b, c])
    vertices.push(
      ...p,
      ...n,
      (color >>> 16) / 255,
      ((color >>> 8) & 255) / 255,
      (color & 255) / 255,
    );
}
function panel(a: V, b: V, c: V, d: V, color: number) {
  tri(a, b, c, color);
  tri(c, d, a, color);
}
function flush(mesh: Mesh) {
  mesh.upload(vertices);
  vertices.length = 0;
}
// Turn a profile along the spar or upright. Successive rings share an axis.
function spar(a: V, b: V, r: number, colour: number, tip = r, sides = 6) {
  const axis = unit(sub(b, a));
  const right = unit(
    cross(axis, Math.abs(axis[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]),
  );
  const up = cross(axis, right);
  function point(p: V, i: number, k: number): V {
    const t = (i * 2 * Math.PI) / sides;
    const u = k * Math.cos(t),
      v = k * Math.sin(t);
    return [
      p[0] + right[0] * u + up[0] * v,
      p[1] + right[1] * u + up[1] * v,
      p[2] + right[2] * u + up[2] * v,
    ];
  }
  for (let i = 0; i < sides; i++) {
    const c = point(b, i, tip),
      d = point(b, i + 1, tip);
    panel(point(a, i, r), point(a, i + 1, r), d, c, colour);
    if (tip > 0.025) tri(c, d, b, colour);
  }
}
// The boat uses the town's articulated clothes and faces. Keep each hip
// attached to the rolling bench, with feet down and eyes on the landing.
type BoatPose = {
  x: number;
  z: number;
  angle: number;
  swing: number;
  lift: number;
  limit: number;
};
function crew(
  boat: BoatPose,
  time: number,
  age: number,
  settled: number,
  next: number,
  kit: ReadonlyMap<string, Mesh>,
  firstHead: number[],
) {
  const roll = Math.sin(boat.swing),
    c = Math.cos(boat.angle),
    d = Math.sin(boat.angle);
  for (let i = settled; i < 3; i++) {
    const pilot = i === 2;
    const u = pilot ? 2.24 : -1.48,
      v = pilot ? 0 : i === 0 ? 0.52 : -0.52;
    const beat = time * (1.64 + i * 0.21) + i * 3.42;
    const reach = Math.min(1, Math.max(0, (age - 21 - i * 1.1) / 3));
    const wave =
      !pilot && i === 0
        ? reach * Math.max(0, Math.min(1, (31.9 - age) / 0.8))
        : 0;
    const lean = 0.06 + 0.024 * Math.sin(beat) + wave * 0.08;
    const yaw = boat.angle + Math.PI / 2 + (pilot ? 0.17 : -v * 0.46);
    const lift = boat.lift + (pilot ? 0.45 : 0.308) - v * roll;
    const x = boat.x + u * c - v * d,
      z = boat.z + u * d + v * c;
    const body = { x, z, lift, angle: yaw, limit: boat.limit };
    const face = next + i - settled;
    const gaze = 0.32 * Math.sin(beat * 0.81) + v * 0.55 * reach;
    instances.push({
      ...body,
      mesh: kit.get(pilot ? "carrier" : "person" + face)!,
      pivot: 0.648,
      swing: lean,
      coat: pilot
        ? [0, 0, 1, 0, 0, 0]
        : [
            0.96,
            0.96,
            firstHead[face],
            gaze,
            0.07 * Math.sin(beat * 1.43) - 0.11 * reach,
            -boat.swing,
          ],
    });
    for (const sign of [-1, 1]) {
      const offset = (width: number, forward = 0) => ({
        x: x + sign * width * Math.cos(yaw) - forward * Math.sin(yaw),
        z: z + sign * width * Math.sin(yaw) + forward * Math.cos(yaw),
      });
      const sway = 0.03 * Math.sin(beat + sign);
      const raised = sign === 1 ? wave : 0;
      const hip = pilot ? sign * 0.16 : -1.43 + sign * 0.06;
      instances.push(
        {
          ...body,
          ...offset(0.109),
          mesh: kit.get("leg")!,
          pivot: 0.59,
          hinge: 0.324,
          swing: hip,
          bend: pilot ? 0.08 : -hip + 0.11 + sway,
        },
        {
          ...body,
          ...offset(0.251, 0.35 * lean),
          mesh: kit.get(sign === 1 ? "mirror" : "arm")!,
          pivot: 0.998,
          hinge: 0.786,
          swing: pilot ? -0.68 + sway : -0.49 - raised * 1.63 + sway,
          bend: pilot ? -0.61 : -0.82 - raised * 0.26,
          angle:
            yaw + sign * (0.08 - raised * (0.54 + 0.36 * Math.sin(time * 7))),
        },
      );
    }
  }
}
function hullMesh() {
  // Each strake flares out over the plank below. Raise and rake the stems,
  // with a broad waist for the passengers and a narrow waterline.
  function edge(u: number, side: number, v: number, overlap = 0): V {
    const ends = Math.abs(u);
    const width = 1.28 * Math.pow(Math.max(0, 1 - ends ** 2.45), 0.82);
    return [
      0.225 + (3.24 + 0.35 * v) * u,
      -0.32 + 1.25 * v + 0.51 * ends ** 4,
      side *
        (width * (0.49 + 0.56 * v + 0.089 * Math.sin(v * Math.PI)) + overlap),
    ];
  }
  const boards = [tar, 0x583933, 0x905231, 0xad6b38, 0x91512e, indigo];
  for (let i = -16; i < 16; i++) {
    const u = i / 16,
      j = (i + 1) / 16;
    for (const side of [-1, 1]) {
      const a = side > 0 ? u : j,
        b = side > 0 ? j : u;
      for (let k = 0; k < boards.length; k++) {
        const low = k / 6,
          high = (k + 1) / 6;
        panel(
          edge(a, side, low, 0.036),
          edge(b, side, low, 0.036),
          edge(b, side, high),
          edge(a, side, high),
          boards[k],
        );
        panel(
          edge(a, side, low),
          edge(b, side, low),
          edge(b, side, low, 0.036),
          edge(a, side, low, 0.036),
          tar,
        );
      }
      panel(
        edge(a, side, 1),
        edge(b, side, 1),
        edge(b, side, 1, -0.092),
        edge(a, side, 1, -0.092),
        0xeeb252,
      );
      panel(
        edge(a, side, 1, -0.092),
        edge(b, side, 1, -0.092),
        edge(b, side, 0.61, -0.055),
        edge(a, side, 0.61, -0.055),
        0x693e2f,
      );
      panel(
        edge(a, side, 0.848, 0.038),
        edge(b, side, 0.848, 0.038),
        edge(b, side, 0.895, 0.033),
        edge(a, side, 0.895, 0.033),
        cream,
      );
    }
    const plank = [0xb07b4d, 0xbf8854, 0xa36e45][(i + 16) % 3];
    panel(
      edge(u, 1, 0.61),
      edge(j, 1, 0.61),
      edge(j, -1, 0.61),
      edge(u, -1, 0.61),
      plank,
    );
  }
  for (const sign of [-1, 1]) {
    const x = 0.225 + 3.56 * sign;
    spar(edge(sign, 0, 0), [x, 1.65, 0], 0.071, tar, 0.115);
    spar([x, 1.59, 0], [x, 1.74, 0], 0.132, brass, 0.051);
    // Lamps stand clear of the bow and stern fittings.
    const post = 0.225 + 2.87 * sign;
    spar([post, 0.56, 0], [post, 2.04, 0], 0.055, tar);
    spar([post, 1.94, 0], [post, 2.04, 0], 0.184, brass, 0.142);
    spar([post, 2.04, 0], [post, 2.34, 0], 0.14, 0x1ffc666, 0.177);
    spar([post, 2.34, 0], [post, 2.55, 0], 0.219, indigo, 0.049);
    spar([post, 2.53, 0], [post, 2.649, 0], 0.06, brass, 0.016);
    for (const side of [-1, 1])
      spar([post, 2, side * 0.135], [post, 2.36, side * 0.177], 0.016, tar);
    spar([post, 0.96, 0], [0.075, 5.1, 0], 0.015, rope);
  }
  spar([-1.51, 0.696, -1.05], [-1.51, 0.696, 1.05], 0.123, 0x86502e, 0.123, 5);
  // Tarred bundles under crossed rope lashings, just ahead of the helm.
  for (const side of [-1, 1]) {
    const z = 0.414 * side;
    spar(
      [0.68, 0.747, z],
      [1.536, 0.747, z],
      0.301,
      side > 0 ? wine : indigo,
      0.32,
      10,
    );
    for (const x of [0.81, 1.386])
      spar([x, 0.747, z], [x + 0.045, 0.747, z], 0.332, rope, 0.332, 10);
    spar([0.68, 0.85, z - 0.285], [1.536, 0.85, z + 0.285], 0.024, brass);
  }
  spar([1.876, 1.37, 0.13], [3.858, 1.502, 0.13], 0.055, 0x995330);
  spar([3.849, -0.2, 0.13], [3.849, 1.52, 0.13], 0.088, tar);
  spar([0.075, 0.39, 0], [0.075, 5.674, 0], 0.117, 0x7a4229, 0.061);
  for (const level of [0.67, 1.1, 2.06, 4.55, 5.28, 5.61])
    spar([0.075, level, 0], [0.075, level + 0.073, 0], 0.125, brass);
  for (const side of [-1, 1]) {
    spar([0.075, 5.17, 0], [0.65, 0.91, side * 1.29], 0.014, rope);
    spar([0.075, 4.9, 0], [1.42, 0.88, side * 1.172], 0.014, rope);
    // Extra cargo tucked under the shrouds.
    const lading = side * 0.73;
    const barrel = (
      low: number,
      high: number,
      r: number,
      u: number,
      c: number,
    ) => spar([-0.57, low, lading], [-0.57, high, lading], r, c, u, 10);
    barrel(0.45, 0.76, 0.211, 0.248, 0x945332);
    barrel(0.76, 1.046, 0.248, 0.211, 0xb27441);
    barrel(0.53, 0.576, 0.24, 0.24, tar);
    barrel(0.936, 0.982, 0.24, 0.24, tar);
  }
}

// Lower the yard over the last several metres. The broad canvas gathers
// into folds along its foot, while the streaming swallowtail stays aloft.
function sail(speed: number, t: number, merchant = false) {
  const deployed = speed * speed * (3 - 2 * speed);
  const cloth = (u: number, v: number, off = 0): V => {
    const swell =
      (0.83 + 0.108 * Math.sin(2.8 * t + u * 4)) *
      (1 - u * u) *
      Math.sin(Math.PI * v) *
      deployed;
    const fold =
      0.067 *
      Math.sin(8 * Math.PI * u + 0.142 * Math.sin(3 * t)) *
      (1 - 0.64 * deployed);
    const across = u * (1.128 - 0.171 * v);
    return [
      -0.117 + across - 0.77 * swell + fold + off,
      2.198 +
        0.224 * u +
        (0.21 + 2.563 * deployed) * v -
        0.13 * (1 - v) * (1 - u * u) * deployed,
      -1.52 * across - 0.431 * swell + fold + off,
    ];
  };
  const stripe = merchant ? 0x148676 : wine;
  const colours = [
    stripe,
    cream,
    stripe,
    cream,
    indigo,
    indigo,
    indigo,
    indigo,
    cream,
    stripe,
    cream,
    stripe,
  ];
  const flying = deployed > 0.04;
  for (let i = 0; i < 12; i++) {
    const a = i / 6 - 1,
      b = (i + 1) / 6 - 1;
    for (let j = 0; j < 8; j++) {
      if (flying && i >= 4 && i < 8 && j >= 1 && j < 7) continue;
      const c = j / 8,
        d = (j + 1) / 8;
      panel(cloth(a, c), cloth(b, c), cloth(b, d), cloth(a, d), colours[i]);
    }
    panel(
      cloth(a, 0, -0.006),
      cloth(b, 0, -0.006),
      cloth(b, 0.039, -0.006),
      cloth(a, 0.039, -0.006),
      brass,
    );
    tri(
      cloth(a, 0),
      cloth((a + b) / 2, -0.072),
      cloth(b, 0),
      i % 2 ? brass : wine,
    );
  }
  // Piece the sun into the silk. The outside vertices coincide with
  // the stripes, so the emblem folds on both faces without a decal.
  if (flying)
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const at = (x: number, y: number) =>
          cloth((sx * x) / 6, 0.5 + (sy * y) / 8);
        const stitch = (a: V, b: V, c: V, colour = indigo) =>
          sx === sy ? tri(a, b, c, colour) : tri(a, c, b, colour);
        const centre = at(0, 0),
          left = at(0.69, 0.56),
          right = at(0.35, 1.02);
        const ray = at(1.37, 1.77);
        const gold = sx === sy ? 0xf5ae34 : 0xffda71;
        for (let i = 0; i < 2; i++) stitch(at(i, 0), at(i + 1, 0), left, gold);
        stitch(centre, left, ray, cream);
        stitch(centre, ray, right, brass);
        for (let i = 0; i < 3; i++) stitch(at(0, i), right, at(0, i + 1), gold);
        stitch(at(2, 0), at(2, 1), left);
        stitch(left, at(2, 1), ray);
        stitch(at(2, 1), at(2, 2), ray);
        stitch(at(2, 2), at(2, 3), ray);
        stitch(at(2, 3), at(1, 3), ray);
        stitch(at(1, 3), at(0, 3), right);
        stitch(at(1, 3), right, ray);
      }
  for (const v of [0, 1])
    spar(cloth(-1.08, v), cloth(1.08, v), 0.052, 0x693829);
  for (const sign of [-1, 1]) {
    spar([0.075, 5.56, 0], cloth(sign, 1), 0.016, rope);
    spar(cloth(sign, 0), [1.75, 0.942, -sign * 1.1], 0.016, rope);
  }
  const flag = (u: number, v: number): V => [
    0.075 + 1.62 * u,
    5.323 + v * 0.28 + 0.139 * u * Math.sin(6 * u - t * 4),
    0.255 * u * Math.sin(8 * u - 5 * t),
  ];
  for (let i = 0; i < 9; i++) {
    const a = i / 10,
      b = (i + 1) / 10;
    panel(
      flag(a, -1),
      flag(b, -1),
      flag(b, 1),
      flag(a, 1),
      i < 2 ? brass : wine,
    );
  }
  tri(flag(0.9, -1), flag(1.29, -1), flag(0.9, 0), wine);
  tri(flag(0.9, 0), flag(1.17, 1), flag(0.9, 1), wine);
}

function vessel() {
  if (!hull) {
    hull = new Mesh();
    rig = new Mesh();
    hullMesh();
    flush(hull);
  }
  return hull;
}

export function drawFerry(
  elapsedSeconds: number,
  t: number,
  settled: number,
  next: number,
  kit: ReadonlyMap<string, Mesh>,
  firstHead: number[],
) {
  const ship = vessel();
  const { x, z, angle, speed } = ferryPose(elapsedSeconds);
  const boat = {
    x,
    z,
    angle,
    limit: 500,
    lift: waterLevel + 0.039 * Math.sin(2.12 * t),
    swing: 0.027 * Math.sin(1.784 * t) + 0.014 * Math.sin(3.21 * t),
  };
  instances.push({ ...boat, mesh: ship, wakeSpeed: speed });
  crew(boat, t, elapsedSeconds, settled, next, kit, firstHead);
  sail(speed, t);
  flush(rig);
  instances.push({ ...boat, mesh: rig });
}

// One five-sack parcel per purchase, bound in the colours of the
// river guild. Roll the laden bow about the same keel as the pilot.
function ryeSack(u: number, base: number, r: number, i: number, lot: number) {
  const canvas = [0xd3a664, 0xedd399, 0xf1d69e, 0xeaaf55][(lot + i) % 4];
  const point = (h: number): V => [
    u + h * 0.051 * (i - 2),
    base + h,
    r + h * 0.025 * (2 - lot),
  ];
  spar(point(0), point(0.24), 0.159, canvas, 0.221, 9);
  spar(point(0.24), point(0.47), 0.221, canvas, 0.196, 9);
  spar(point(0.32), point(0.377), 0.223, lot === 1 ? wine : indigo, 0.218, 9);
  spar(point(0.47), point(0.556), 0.196, canvas, 0.058, 9);
  spar(point(0.536), point(0.587), 0.084, tar, 0.074);
  spar(point(0.587), point(0.661), 0.057, canvas, 0.122, 8);
}
const sacks: Mesh[] = [];
function parcels(count: number) {
  if (sacks[count]) return sacks[count];
  for (let lot = 0; lot < count; lot++) {
    for (let i = 0; i < 5; i++) {
      const u = -0.925 - 0.52 * lot;
      const r = (i < 3 ? i - 1 : i - 3.5) * (0.44 - 0.04 * lot);
      const base = i < 3 ? 0.66 : 1.24;
      ryeSack(u, base, r, i, lot);
    }
  }
  const load = new Mesh();
  flush(load);
  sacks[count] = load;
  return load;
}

export function drawGrainTrader(
  elapsed: number,
  s: State,
  time: number,
  kit: ReadonlyMap<string, Mesh>,
) {
  const f = s.frost!;
  const hauling = f.runs.reduce(
    (n, r) => n + (r.to === 0 ? s.workers[r.worker - 1].cargo : 0),
    0,
  );
  const loads = drawQuay(
    elapsed,
    f.barges,
    (f.inbound ?? 0) / winterLot,
    f.hoistAt ?? docksAt,
    (ryeAshore(s) - hauling) / winterPack,
  );
  // Stone stays on the inland edge, clear of the derrick's rye slings.
  if (f.slate) {
    const { waiting } = slateHaul(s);
    for (let i = 0; i < Math.min(9, waiting); i++)
      instances.push({
        x: winch.x - 1.02 + (i % 3) * 0.68,
        z: winch.z - 1.95,
        angle: 0,
        lift: 0.54 + Math.floor(i / 3) * 0.496,
        mesh: kit.get("stockstone")!,
        limit: 500,
      });
  }
  const pose = traderPose(elapsed);
  if (!pose.scale) return;
  const { x, z, angle, speed } = pose;
  const ship = vessel();
  const boat = {
    x,
    z,
    angle,
    limit: 500,
    lift: waterLevel + 0.036 * Math.sin(1.87 * time),
    swing: 0.024 * Math.sin(1.61 * time) + 0.011 * Math.sin(3.36 * time),
    dissolve: 1 - pose.scale,
  };
  instances.push({ ...boat, mesh: ship, wakeSpeed: speed * pose.scale });
  if (loads) instances.push({ ...boat, mesh: parcels(loads) });
  if (pose.scale > 0.5) crew(boat, time, 32, 2, 0, kit, []);
  sail(speed, time, true);
  flush(rig);
  instances.push({ ...boat, mesh: rig });
}

// Pin the deck and stonework to the north apron. Only the jib, line,
// and one slung parcel move. All three hold meshes share the boat's cargo.
let landing: Mesh | undefined, boom: Mesh, rigging: Mesh;
function makeLanding() {
  const pale = 0xe4b075,
    oak = 0x986037,
    moss = 0x436863;
  const plank = (i: number) => {
    const u = -1.57 + i * 0.257;
    const c = [0xb87a48, 0xa06940, 0xbf8651, 0xad713c][i % 4];
    panel(
      [u, 0.54, 0.12],
      [u + 0.25, 0.54, 0.12],
      [u + 0.25, 0.54, -2.53],
      [u, 0.54, -2.53],
      c,
    );
    panel(
      [u, 0.42, 0.12],
      [u + 0.25, 0.42, 0.12],
      [u + 0.25, 0.54, 0.12],
      [u, 0.54, 0.12],
      oak,
    );
    for (const z of [-2.19, -0.06])
      spar([u + 0.125, 0.54, z], [u + 0.125, 0.55, z], 0.021, tar, 0.021, 5);
  };
  for (let i = 0; i < 15; i++) plank(i);
  for (const z of [-2.31, -0.04]) {
    spar([-1.64, 0.3, z], [2.41, 0.3, z], 0.16, oak, 0.16, 6);
    for (const x of [-1.52, 2.21]) {
      spar([x, -1.89, z], [x, 1.12, z], 0.136, tar, 0.13, 9);
      for (const y of [0.72, 0.79, 0.86])
        spar([x, y, z], [x, y + 0.075, z], 0.149, rope, 0.149, 9);
      spar([x, 1.11, z], [x, 1.18, z], 0.149, brass, 0.134);
    }
  }
  // Splayed feet and folded braces under the crane.
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      spar(
        [x * 0.73, 0.54, z * 0.32 - 0.28],
        [0, 2.16, 0],
        0.115,
        oak,
        0.096,
        5,
      );
      spar([x * 0.79, 0.56, z * 0.32 - 0.28], [0, 0.56, 0], 0.101, tar);
    }
  spar([0, 0.5, 0], [0, 5.69, 0], 0.275, oak, 0.161, 9);
  for (const y of [0.64, 1.99, 2.17, 3.33, 4.34, 5.16, 5.53]) {
    const r = 0.31 - y * 0.021;
    spar([0, y, 0], [0, y + 0.122, 0], r, tar, r, 9);
    spar([0, y + 0.121, 0], [0, y + 0.16, 0], r, brass, r, 9);
  }
  spar([0, 5.69, 0], [0, 6.045, 0], 0.29, moss, 0.039, 8);
  spar([0, 6, 0], [0, 6.18, 0], 0.044, brass, 0.04, 6);
  landing = new Mesh();
  flush(landing);
  // Pair of timber cheeks with a raised counterweight and brass sheave.
  for (const side of [-1, 1]) {
    const v = side * 0.114;
    spar([-0.98, 5.06, v], [5.73, 5.49, v], 0.105, oak, 0.084, 5);
    spar([0, 3.54, v], [2.21, 5.23, v], 0.119, oak, 0.067);
    spar([0, 5.75, v], [5.49, 5.56, v], 0.024, rope);
    spar([0, 5.75, v], [-0.93, 5.07, v], 0.026, rope);
    spar([-0.75, 5.12, v], [-0.75, 4.25, v], 0.046, tar);
  }
  for (let i = 0; i < 9; i++)
    spar(
      [0.42 + i * 0.61, 5.12 + i * 0.039, -0.19],
      [0.42 + i * 0.61, 5.12 + i * 0.039, 0.19],
      0.037,
      pale,
    );
  spar([-0.74, 4.25, 0], [-0.74, 4.77, 0], 0.26, tar, 0.26, 8);
  for (let i = 0; i < 3; i++)
    spar(
      [-0.74, 4.34 + i * 0.13, 0],
      [-0.74, 4.39 + i * 0.13, 0],
      0.28,
      brass,
      0.28,
      8,
    );
  spar([5.48, 5.48, -0.17], [5.48, 5.48, 0.17], 0.194, tar, 0.194, 9);
  spar([5.48, 5.48, -0.185], [5.48, 5.48, 0.185], 0.104, brass, 0.104, 9);
  boom = new Mesh();
  flush(boom);
  rigging = new Mesh();
}
function drawQuay(
  elapsed: number,
  sold: number,
  onboard: number,
  liftStart: number,
  stock: number,
) {
  if (!landing) makeLanding();
  const pier = { ...winch, angle: 0, limit: 500 };
  instances.push({ ...pier, mesh: landing! });
  const remainder = 3 - sold + onboard;
  const index = Math.max(0, remainder - 1);
  const active = onboard > 0 && elapsed >= liftStart;
  const u = active ? Math.min(1, (elapsed - liftStart) / liftTicks) : 0;
  const boomPose = derrickPose(u, index);
  const { x, z, y, angle, run, loaded, swivel } = boomPose;
  // Swing back empty between hauls without dragging a sling through the deck.
  const back = loaded || u < 0.83 ? 1 : Math.min(1, (1 - u) * 6.3);
  const facing = angle * back + 1.74 * (1 - back);
  instances.push({ ...pier, mesh: boom, angle: facing });
  const p = (h: number): V => [run, h, 0];
  const top = 5.06 + 0.064 * run;
  for (const j of [-1, 1])
    spar(
      [run, top, j * 0.08],
      [run, y + 1.58, j * 0.04],
      0.017,
      rope,
      0.016,
      5,
    );
  spar([run, top - 0.02, -0.21], [run, top - 0.02, 0.21], 0.14, tar, 0.14, 8);
  spar(p(y + 1.46), p(y + 1.64), 0.072, brass, 0.065);
  if (loaded) {
    for (const side of [-1, 1]) {
      const a: V = [run + side * 0.48, y + 0.14, -0.16],
        b: V = [run + side * 0.48, y + 0.14, 0.16];
      spar(p(y + 1.48), a, 0.019, rope);
      spar(p(y + 1.48), b, 0.019, rope);
      spar(a, b, 0.027, tar);
    }
    instances.push({
      x,
      z,
      angle: swivel * 1.52,
      lift: y,
      mesh: deckBags(5),
      limit: 500,
    });
  }
  flush(rigging);
  instances.push({ ...pier, mesh: rigging, angle: facing });
  let count = stock + (active && u >= 0.83 ? 5 : 0);
  for (let i = 0; i < 3 && count > 0; i++, count -= 5) {
    instances.push({
      x: winch.x + 1.28 - 0.68 * i,
      z: winch.z - 1.125,
      angle: 0,
      lift: 0.54,
      mesh: deckBags(Math.min(5, count)),
      limit: 500,
    });
  }
  return remainder - Number(active && !boomPose.onboard);
}
const ashore: Mesh[] = [];
function deckBags(n: number) {
  if (ashore[n]) return ashore[n];
  for (let i = 0; i < n; i++)
    ryeSack(0, i < 3 ? 0 : 0.58, (i < 3 ? i - 1 : i - 3.5) * 0.44, i, 1);
  const bags = new Mesh();
  flush(bags);
  return (ashore[n] = bags);
}
