import { passAt } from "./passroad.js";
import { passSide, passShelf, passUnlocked } from "./refuge.js";
import { fieldCorner } from "./fields.js";
import { footHeight, orbitLevel, orbitPitch } from "./terrain.js";
import { crane } from "./quarry.js";
import { houses } from "./houses.js";
import { coppice } from "./coppice.js";
import { lookouts, pennant } from "./trace.js";
import {
  bays,
  complete,
  duration,
  edge,
  lookoutLit,
  type State,
} from "./sim.js";

export type Ray = { eye: number[]; d: number[] };

// Intersect a ray with either a rectangular prism or an upright cylinder.
// Both shapes use a vertical interval, including when the ray is horizontal.
function hit(
  { eye, d }: Ray,
  x: number,
  z: number,
  base: number,
  top: number,
  w: number,
  depth?: number,
) {
  let near = 0,
    far = Infinity;
  const slab = (
    origin: number,
    direction: number,
    min: number,
    max: number,
  ) => {
    if (!direction) {
      if (origin < min || origin > max) far = -1;
      return;
    }
    const a = (min - origin) / direction,
      b = (max - origin) / direction;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  };
  slab(eye[1], d[1], base, top);
  const dx = eye[0] - x,
    dz = eye[2] - z;
  if (depth !== undefined) {
    slab(dx, d[0], -w, w);
    slab(dz, d[2], -depth, depth);
  } else {
    const a = d[0] ** 2 + d[2] ** 2,
      b = dx * d[0] + dz * d[2],
      c = dx ** 2 + dz ** 2 - w * w;
    const delta = b * b - a * c;
    if (delta < 0 || (!a && c > 0)) return Infinity;
    if (a) {
      const root = Math.sqrt(delta);
      near = Math.max(near, (-b - root) / a);
      far = Math.min(far, (-b + root) / a);
    }
  }
  return near <= far ? near : Infinity;
}

// Choose a street view once when Follow starts. Aim down open lanes where
// possible. A camera which turns at every corner would fight manual orbit.
export function streetView(
  s: State,
  people: readonly { x: number; z: number }[],
  index: number,
  yaw: number,
  dist: number,
  face: number,
) {
  const p = people[index],
    w = s.workers[index];
  const upcoming = w.path
    .slice(0, 12)
    .filter((_, i) => i % 3 === 2 || i === w.path.length - 1);
  const plots = s.sites.filter(
    (h) => (h.work || h.repair) && Math.hypot(h.x - p.x, h.z - p.z) < dist + 16,
  );
  const height = orbitLevel(p.x, p.z, dist);
  const top = {
    mill: 8.6,
    home: 5.9,
    hall: 9,
    farm: 1.25,
    wood: 4.2,
    quarry: 4.2,
    market: 4.8,
    gate: 5.9,
    wall: 3.1,
  };
  const options: { yaw: number; pitch: number; tilt: number; cost: number }[] =
    [];
  const viewCost = (x: number, z: number, alpha: number, pitch: number) => {
    const u = Math.sin(alpha),
      v = Math.cos(alpha),
      range = dist * Math.cos(pitch);
    const eye = [x + range * u, height + dist * Math.sin(pitch), z + range * v];
    let penalty = 0;
    for (const y of [0.56, 1.43]) {
      const ray = {
        eye,
        d: [x - eye[0], footHeight(x, z) + y - eye[1], z - eye[2]],
      };
      for (const h of plots) {
        const wall = edge(h);
        const r = wall ? 3.14 : h.kind === "home" ? 1.99 : 2.12;
        const side = h.kind === "gate" ? 0.89 : 0.54;
        const high = top[h.kind] * (h.repair ? 1 : h.work / duration);
        const t = hit(
          ray,
          h.x,
          h.z,
          0,
          high,
          wall && h.vertical ? side : r,
          wall && !h.vertical ? side : r,
        );
        if (t >= 0.947) continue;
        // Sight lines below the gallery may pass through folded doors and gaps.
        if (wall && (!h.hp || (h.kind === "gate" && h.open))) {
          const d = h.vertical ? 2 : 0;
          if (
            Math.abs(eye[d] + ray.d[d] * t - (h.vertical ? h.z : h.x)) < 1.18 &&
            eye[1] + ray.d[1] * t < 2.39
          )
            continue;
        }
        penalty += 1 + (1 - t) * 0.21;
      }
      for (const q of people)
        if (
          q !== p &&
          hit(
            ray,
            q.x,
            q.z,
            footHeight(q.x, q.z),
            footHeight(q.x, q.z) + 1.65,
            0.33,
          ) < 0.94
        )
          penalty += 0.35;
    }
    return penalty;
  };
  const headings = [
    yaw,
    face - 0.33,
    face + 0.33,
    ...Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12),
  ];
  for (const a of headings) {
    const delta = Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw));
    for (const pitch of [0.29, 0.42, 0.71]) {
      const tilt = orbitPitch(p.x, p.z, a, pitch, dist, height);
      const cost =
        viewCost(p.x, p.z, a, tilt) +
        upcoming.reduce(
          (sum, q, k) => sum + viewCost(q.x, q.z, a, tilt) * (0.41 - 0.06 * k),
          0,
        ) +
        0.14 * Math.abs(delta) +
        0.34 * (1 - Math.cos(face - a)) +
        Math.abs(pitch - 0.37) * 1.48;
      options.push({ yaw: yaw + delta, pitch, tilt, cost });
    }
  }
  // Check the best candidates against detailed roof profiles. A villager
  // at the doorstep can otherwise be hidden by the upper gallery alone.
  options.sort((a, b) => a.cost - b.cost);
  let chosen = options[0];
  for (const view of options.slice(0, 6)) {
    const reach = dist * Math.cos(view.tilt);
    const eye = [
      p.x + Math.sin(view.yaw) * reach,
      height + dist * Math.sin(view.tilt),
      p.z + Math.cos(view.yaw) * reach,
    ];
    const ray = {
      eye,
      d: [p.x - eye[0], footHeight(p.x, p.z) + 1.35 - eye[1], p.z - eye[2]],
    };
    if (sceneTarget(s, ray, 0, [p]).worker === 0) {
      chosen = view;
      break;
    }
  }
  return { yaw: chosen.yaw, pitch: chosen.pitch };
}

// Share the packed triangles of each tailored roof between all stalls
// with that pattern. Open eaves and the gaps under the peaks stay pickable.
const stalls: DataView[] = [];
export function marketMesh(data: DataView, style = 0) {
  stalls[style] = data;
}
const belfry: Partial<Record<"belfry" | "gatebell", DataView>> = {};
export function bellMesh(name: "belfry" | "gatebell", data: DataView) {
  belfry[name] = data;
}
const courses: DataView[] = [];
export function wallMesh(level: number, bytes: DataView) {
  courses[level] = bytes;
}
function localRay({ eye, d }: Ray, x: number, z: number, angle: number) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const u = eye[0] - x,
    v = eye[2] - z;
  const ox = c * u + s * v,
    oy = eye[1],
    oz = c * v - s * u;
  const dx = c * d[0] + s * d[2],
    dy = d[1],
    dz = c * d[2] - s * d[0];
  return { eye: [ox, oy, oz], d: [dx, dy, dz] };
}
function booth(ray: Ray, x: number, z: number, angle: number, style: number) {
  const stall = stalls[style];
  const local = localRay(ray, x, z, angle);
  const outer = hit(local, 0, 0, 0, 5.72, 2.26, 1.88);
  if (!stall || !Number.isFinite(outer)) return outer;
  return triangles(local, stall, hit(local, 0, 0, 0, 1.13, 1.84, 1.48));
}
// Low continuous core keeps hairline mortar gaps selectable. Above it,
// test the surviving courses so distant objects show between the merlons.
function curtain(ray: Ray, n: number) {
  let t = hit(ray, 0, 0, 0, [0.21, 1.135, 2.28, 3.03][n], 3, 0.555);
  for (let i = 0; i <= n; i++) t = triangles(ray, courses[i], t);
  return t;
}
function triangles({ eye, d }: Ray, bytes: DataView, nearest: number) {
  const [ox, oy, oz] = eye,
    [dx, dy, dz] = d;
  const at = (i: number) => bytes.getInt16(i, true) / 2048;
  for (let i = 0; i < bytes.byteLength; i += 36) {
    const ax = at(i),
      ay = at(i + 2),
      az = at(i + 4);
    const bx = at(i + 12) - ax,
      by = at(i + 14) - ay,
      bz = at(i + 16) - az;
    const cx = at(i + 24) - ax,
      cy = at(i + 26) - ay,
      cz = at(i + 28) - az;
    const px = dy * cz - dz * cy,
      py = dz * cx - dx * cz,
      pz = dx * cy - dy * cx;
    const det = bx * px + by * py + bz * pz;
    if (Math.abs(det) < 1e-10) continue;
    const tx = ox - ax,
      ty = oy - ay,
      tz = oz - az;
    const a = (tx * px + ty * py + tz * pz) / det;
    if (a < 0 || a > 1) continue;
    const qx = ty * bz - tz * by,
      qy = tz * bx - tx * bz,
      qz = tx * by - ty * bx;
    const b = (dx * qx + dy * qy + dz * qz) / det;
    if (b < 0 || a + b > 1) continue;
    const t = (cx * qx + cy * qy + cz * qz) / det;
    if (t >= 0 && t < nearest) nearest = t;
  }
  return nearest;
}
export const shaft = { height: 5.548, reach: 2.139, speed: 0.57 };
// Rotate the ray into the mill's frame so the gaps between sails stay open.
function sails(ray: Ray, x: number, z: number, time: number) {
  const a = shaft.speed * time;
  const c = Math.cos(a),
    s = Math.sin(a);
  const u = ray.eye[0] - x,
    v = ray.eye[1] - shaft.height;
  const { d } = ray;
  const local = {
    eye: [c * u + s * v, c * v - s * u, ray.eye[2] - z - shaft.reach],
    d: [c * d[0] + s * d[1], c * d[1] - s * d[0], d[2]],
  };
  let nearest = hit(local, 0, 0.08, -0.42, 0.42, 0.42, 0.34);
  for (let i = 0; i < 4; i++) {
    nearest = Math.min(
      nearest,
      hit(local, 1.66, 0, -0.11, 0.11, 1.61, 0.091),
      hit(local, 1.35, 0.091, 0.055, 0.58, 0.603, 0.138),
      hit(local, 2.58, 0.091, 0.055, 0.803, 0.647, 0.148),
    );
    for (const p of [local.eye, local.d]) [p[0], p[1]] = [p[1], -p[0]];
  }
  return nearest;
}
// Set a single low bearing along the crossing. Do not rotate on turns.
export function crossingView(s: State, id: number, yaw: number) {
  const w = s.workers.find((w) => w.id === id);
  if (!w) return;
  let from = { x: w.x / 5, z: w.z / 5 };
  for (const p of w.path) {
    const gate = s.sites.find(
      (h) =>
        edge(h) &&
        complete(h) &&
        (!h.hp || (h.kind === "gate" && h.open)) &&
        (h.vertical
          ? p.x === h.x && Math.abs(p.z - h.z) < 2
          : p.z === h.z && Math.abs(p.x - h.x) < 2),
    );
    if (gate) {
      const dx = from.x - p.x,
        dz = from.z - p.z;
      if (!dx && !dz) return;
      const turn = Math.atan2(dx, dz) - yaw;
      return {
        yaw: yaw + Math.atan2(Math.sin(turn), Math.cos(turn)),
        pitch: 0.208,
        dist: 5.45,
      };
    }
    from = p;
  }
}
// Short free orbits can put the camera inside a neighbour. Test the
// segment from the eye to the lower part of the subject.
// Keep the plot beneath the orbit centre intact, even at very low pitch.
export function foreground(
  s: State,
  focus: { x: number; z: number; dist: number },
  eye: number[],
  millView = false,
  lens?: Ray,
) {
  const ids = new Set<number>();
  if (!millView && focus.dist >= 18) return ids;
  const { x, z, dist } = focus;
  const y = footHeight(x, z) + 0.62;
  const ray = { eye, d: [x - eye[0], y - eye[1], z - eye[2]] };
  const stop = 1 - Math.min(0.36, 1.55 / dist);
  for (const h of s.sites) {
    if (h.kind === "farm" || (!h.work && !h.repair)) continue;
    const fence = edge(h);
    const dx = Math.abs(h.x - x),
      dz = Math.abs(h.z - z);
    const atFocus = fence
      ? h.vertical
        ? dx < 1.32 && dz < 3.46
        : dz < 1.32 && dx < 3.46
      : Math.max(dx, dz) < 2.32;
    // A worker may walk along the far face of a wall while the eye
    // clips its length. Keep an occupied arch, but test the wall.
    if (atFocus && !(lens && h.kind === "wall")) {
      if (lens && h.kind === "gate") {
        // Looking down the passage, the arch frames the worker. A
        // sideways view along the wall can put a pier in front of them.
        for (const sign of [-1, 1]) {
          const x = h.x + (h.vertical ? 0 : sign * 2.47);
          const z = h.z + (h.vertical ? sign * 2.47 : 0);
          if (
            hit(
              ray,
              x,
              z,
              0,
              3.5,
              h.vertical ? 0.92 : 0.53,
              h.vertical ? 0.53 : 0.92,
            ) < 0.94
          )
            ids.add(h.id);
        }
      }
      continue;
    }
    const high = {
      home: houses[h.paint & 3].height,
      hall: 10.76,
      mill: 8.36,
      market:
        h.charter !== undefined
          ? 6.84
          : h.bakery
            ? 5.67
            : [4.4, 5.72, 4.4, 5.34][h.paint],
      wood: 4.46,
      quarry: 4.64,
      gate: h.masonry ? 5.32 : h.belfry ? 9.38 : 6.21,
      wall: h.masonry ? 3.76 : 2.68,
    }[h.kind];
    const cap = high * (h.repair ? 1 : h.work / duration);
    const thickness = h.kind === "gate" ? 1.14 : 0.96;
    const half = fence ? (h.vertical ? thickness : 3.05) : 2.13;
    const depth = fence ? (h.vertical ? 3.05 : thickness) : 2.13;

    if (
      hit(ray, h.x, h.z, 0, cap, half, depth) < stop ||
      (lens && hit(lens, h.x, h.z, 0, cap, half, depth) <= 1) ||
      (h.kind === "mill" &&
        hit(ray, h.x, h.z + shaft.reach, 2.22, 8.88, 3.28, 0.23) < stop)
    )
      ids.add(h.id);
  }
  return ids;
}
// The same coverage threshold controls hit testing and small details
// like lanterns. Never carry a half-faded plot into another saved world.
export class ForegroundFade {
  private world?: State;
  private last = 0;
  readonly opacity = new Map<number, number>();
  readonly hidden = new Set<number>();
  update(s: State, now: number, blocked?: Set<number>) {
    this.hidden.clear();
    if (this.world !== s || !blocked) this.opacity.clear();
    this.world = s;
    const progress = Math.min(1, Math.max(0, (now - this.last) / 155));
    this.last = now;
    if (!blocked) return;
    for (const id of blocked)
      if (!this.opacity.has(id)) this.opacity.set(id, 1);
    for (const [id, old] of this.opacity) {
      const next = Math.max(0, old + (blocked.has(id) ? -progress : progress));
      if (next >= 1 && !blocked.has(id)) this.opacity.delete(id);
      else this.opacity.set(id, next);
      if (next <= 0.5) this.hidden.add(id);
    }
  }
}
// Street-level tracking looks under the lintel. Keep the gate and walls
// intact, removing just the buildings between the camera and the traveller.
export function laneCutaway(
  s: State,
  p: { x: number; z: number },
  eye: number[],
) {
  const hidden = new Set<number>();
  const ray = { eye, d: [p.x - eye[0], 0.84 - eye[1], p.z - eye[2]] };
  for (const h of s.sites) {
    if (edge(h) || h.kind === "farm" || (!h.work && !h.repair)) continue;
    if (
      hit(ray, h.x, h.z, 0, h.kind === "hall" ? 10.8 : 7.5, 2.36, 2.36) < 0.88
    )
      hidden.add(h.id);
  }
  return hidden;
}
// A moving observer can pass through a wall several plots away from
// the cart. Clear roofs near the lens, keeping the passage occupied by
// the driver so the crossing is still visible.
export function harvestCutaway(
  s: State,
  p: { x: number; z: number },
  eye: number[],
  dist: number,
  lens?: Ray,
) {
  const hidden = foreground(s, { ...p, dist }, eye, false, lens);
  for (const id of laneCutaway(s, p, eye)) hidden.add(id);
  for (const h of s.sites) {
    if (!edge(h)) continue;
    const across = Math.abs(h.vertical ? h.x - p.x : h.z - p.z),
      along = Math.abs(h.vertical ? h.z - p.z : h.x - p.x);
    if (across < 1.42 && along < 2.9) continue;
    const thickness = h.kind === "gate" ? 1.98 : 1.17;
    const high =
      h.kind === "gate" ? (h.belfry ? 9.4 : 6.35) : h.masonry ? 3.8 : 2.85;
    if (
      eye[1] < high + 0.45 &&
      Math.abs(eye[0] - h.x) < (h.vertical ? thickness : 3.48) &&
      Math.abs(eye[2] - h.z) < (h.vertical ? 3.48 : thickness)
    )
      hidden.add(h.id);
  }
  return hidden;
}
// Cast a small fan towards the jambs, path and lintel. A ray reaches the
// section at t = 1, so a roof on the far side never disappears.
export function cutaway(
  s: State,
  section: State["sites"][number],
  eye: number[],
) {
  const hidden = new Set<number>();
  if (section.kind === "mill") {
    for (const bay of bays) {
      const dist = Math.hypot(eye[0] - bay.x, eye[1], eye[2] - bay.z);
      for (const id of foreground(s, { ...bay, dist }, eye, true))
        if (id !== section.id) hidden.add(id);
    }
    return hidden;
  }
  if (!edge(section)) return hidden;
  const rays: Ray[] = [];
  for (const u of [-2.45, 0, 2.45])
    for (const height of [0.32, 2.48, 4.74]) {
      const x = section.x + (section.vertical ? 0 : u),
        z = section.z + (section.vertical ? u : 0);
      rays.push({ eye, d: [x - eye[0], height - eye[1], z - eye[2]] });
    }
  for (const h of s.sites) {
    if (
      section.kind === "gate" &&
      h.kind === "gate" &&
      h.vertical !== section.vertical &&
      Math.abs(h.x - section.x) === 3 &&
      Math.abs(h.z - section.z) === 3
    ) {
      // A right-angle gatehouse can cover the whole near pier.
      const across = section.vertical ? 0 : 2;
      const center = section.vertical ? section.x : section.z;
      if (
        (eye[across] - center) * ((section.vertical ? h.x : h.z) - center) >
        0
      )
        hidden.add(h.id);
    }
    if (edge(h) || (!h.work && !h.repair)) continue;
    const height =
      h.kind === "home"
        ? houses[h.paint & 3].height
        : h.kind === "mill"
          ? 8.35
          : h.kind === "hall"
            ? 10.78
            : h.kind === "farm"
              ? 1.36
              : h.kind === "market"
                ? 6.02
                : 4.76;
    if (rays.some((ray) => hit(ray, h.x, h.z, 0, height, 2.42, 2.42) < 0.999))
      hidden.add(h.id);
  }
  return hidden;
}
export function structure(s: State, ray: Ray, time = 0) {
  return sceneTarget(s, ray, time, []).site;
}
// Match the three enamel faces on the cantilever ends in models/hoist.py.
export function roundel(side: number) {
  const a = (side * Math.PI) / 4,
    reach = (side ? 3.48 : 3.13) - 0.116;
  return {
    u: Math.sin(a) * reach,
    v: Math.cos(a) * reach,
    angle: side * 0.207,
    y: 2.552,
  };
}
function enamel(ray: Ray, x: number, z: number) {
  let closest = Infinity;
  for (const side of [-1, 0, 1]) {
    const { u, v, y, angle } = roundel(side),
      c = Math.cos(angle),
      s = Math.sin(angle);
    const dx = ray.eye[0] - x - u,
      dz = ray.eye[2] - z - v;
    const d = ray.d[0] * s + ray.d[2] * c;
    if (Math.abs(d) < 1e-7) continue;
    const t = ((d < 0 ? 0.11 : -0.05) - dx * s - dz * c) / d;
    if (
      t > 0 &&
      Math.hypot(
        (dx + ray.d[0] * t) * c - (dz + ray.d[2] * t) * s,
        ray.eye[1] + t * ray.d[1] - y,
      ) < 0.35
    )
      closest = Math.min(closest, t);
  }
  return closest;
}
export function sceneTarget(
  s: State,
  ray: Ray,
  time: number,
  people: readonly { x: number; z: number }[],
  hidden?: ReadonlySet<number>,
): { site: number; worker: number; camp?: true; hoist?: boolean } {
  let distance = Infinity,
    sign = Infinity,
    opening = Infinity,
    openingId = 0,
    selected = 0;
  for (const h of s.sites) {
    if (hidden?.has(h.id)) continue;
    const high = {
      home: houses[h.paint & 3].height,
      hall: 10.76,
      market: 3.84,
      wood: 3.55,
      quarry: 4.7,
      farm: 1.1,
      gate: h.masonry
        ? 5.3
        : !h.hp
          ? h.belfry
            ? 7.62
            : 4.23
          : h.belfry
            ? 9.15
            : 6.09,
      wall: h.masonry ? 3.6 : 2.4,
      mill: 5.79,
    }[h.kind];
    const top = high * (h.repair ? 1 : h.work / duration) + 0.25;
    const w = edge(h) ? (h.vertical ? 0.78 : 3) : 2.15;
    const depth = edge(h) ? (h.vertical ? 3 : 0.78) : 2.15;
    let t = hit(
      ray,
      h.x,
      h.z,
      0,
      h.kind === "hall"
        ? Math.min(top, 3.95)
        : h.kind === "gate" && !h.masonry
          ? Math.min(top, 4.56)
          : top,
      w,
      depth,
    );
    if (h.kind === "farm" && complete(h)) {
      const corner = fieldCorner(h);
      if (corner && (h.output || corner.frame === "corncrib"))
        t = Math.min(
          t,
          hit(
            localRay(ray, h.x, h.z, (corner.quarter * Math.PI) / 2),
            1,
            1.4,
            0.2,
            1.7,
            0.66,
            0.46,
          ),
        );
    }
    if (h.kind === "wall" && h.masonry && courses[h.hp] && Number.isFinite(t)) {
      t = curtain(localRay(ray, h.x, h.z, h.vertical ? Math.PI / 2 : 0), h.hp);
    } else if (h.masonry && h.hp === 0) {
      // Keep the rubble selectable from above, but let low views see
      // the buildings beyond the collapsed span between the piers.
      const section = (u: number, radius: number, depth: number, cap: number) =>
        hit(
          ray,
          h.x + (h.vertical ? 0 : u),
          h.z + (h.vertical ? u : 0),
          0,
          cap,
          h.vertical ? depth : radius,
          h.vertical ? radius : depth,
        );
      t = section(0, 3, 0.81, 0.21);
      for (const side of [-1, 1]) {
        if (h.kind === "gate")
          t = Math.min(
            t,
            section(2.48 * side, 0.54, 1.03, side > 0 ? 3.48 : 3.16),
          );
        else
          t = Math.min(
            t,
            section(2.65 * side, 0.35, 0.54, 2.83),
            section(2.13 * side, 0.35, 0.54, 1.52),
          );
      }
    }
    if (
      edge(h) &&
      !h.masonry &&
      (complete(h) || h.repair) &&
      (!h.hp || (h.kind === "gate" && h.open && h.swing === undefined))
    ) {
      // Keep the gate as the fallback action through an empty arch.
      if (t < opening) {
        opening = t;
        openingId = h.id;
      }
      // Keep the sill easy to tap in Plan. At street height the gap
      // between the surviving posts is a window onto the next worker.
      const local = localRay(ray, h.x, h.z, h.vertical ? Math.PI / 2 : 0);
      const gate = h.kind === "gate";
      t = hit(local, 0, 0, 0, 0.14, 3, 0.78);
      if (gate) t = Math.min(t, hit(local, 0, 0, 2.45, 4.56, 3, 0.78));
      for (const sign of [-1, 1]) {
        t = Math.min(
          t,
          hit(local, sign * 2.26, 0, 0, gate ? 3.28 : 2.58, 0.75, 0.76),
        );
        if (gate && !h.hp) {
          t = Math.min(
            t,
            hit(local, sign * 1.59, -sign * 0.387, 0, 0.45, 0.357, 0.455),
          );
        } else if (gate) {
          t = Math.min(
            t,
            hit(local, sign * 1.813, 0.456, 0, 2.45, 0.256, 0.551),
          );
        }
      }
    }
    if (h.kind === "home" && complete(h)) {
      const style = h.paint & 3;
      const { ridge, eave, height, flue } = houses[style];
      const a = ((h.facing ?? Number(h.vertical)) * Math.PI) / 2;
      const c = Math.cos(a),
        sn = Math.sin(a);
      const rotate = (u: number, v: number, y: number) => [
        c * u + sn * v,
        y,
        -sn * u + c * v,
      ];
      const local = {
        eye: rotate(ray.eye[0] - h.x, ray.eye[2] - h.z, ray.eye[1]),
        d: rotate(ray.d[0], ray.d[2], ray.d[1]),
      };
      t = Math.min(
        hit(local, 0, 0, 0, eave, 1.785, 1.68),
        hit(local, flue[0], flue[1], eave, height, 0.344, 0.344),
      );
      for (let j = 0; j < 7; j++) {
        const step = (ridge + 0.18 - eave) / 7;
        const w = 2.26 * (1 - j / 7);
        const q = eave + j * step;
        t = Math.min(
          t,
          style === 2
            ? hit(local, 0, 0.194, q, q + step, 2.193 - j * 0.137, w)
            : hit(local, 0, 0, q, q + step, w, 2.107),
        );
      }
      if (style === 2)
        t = Math.min(t, hit(local, 0, 2.078, 2.52, 4.21, 1.798, 0.431));
      if (style === 3)
        t = Math.min(t, hit(local, 0, 2.1, 2.12, 3, 0.892, 0.571));
      if (style === 1) {
        t = Math.min(t, hit(local, 0, 2, 2.64, 4.36, 0.778, 0.411));
        for (const side of [-1, 1])
          t = Math.min(
            t,
            hit(local, 1.312 * side, 0.467, 3.33, 4.822, 0.526, 0.632),
          );
      }
    }
    if (h.kind === "quarry" && complete(h)) {
      const { mast, axle, hook, lift } = crane(s, h);
      const patch = (
        x: number,
        z: number,
        lo: number,
        hi: number,
        w: number,
        d: number,
      ) => hit(ray, x, z, lo, hi, h.vertical ? d : w, h.vertical ? w : d);
      t = Math.min(
        hit(ray, h.x, h.z, 0, 0.62, 1.88, 1.81),
        patch(axle.x, axle.z, 0.24, 3.47, 0.92, 1.089),
        patch(axle.x, axle.z, 3.47, 3.96, 0.91, 0.33),
        hit(ray, mast.x, mast.z, 0, 4.702, 0.243),
        hit(ray, hook.x, hook.z, lift + 0.826, lift + 1.548, 0.318),
        hit(ray, hook.x, hook.z, lift + 1.548, 4.013, 0.104),
        patch(
          h.x + (h.vertical ? 1.445 : 0),
          h.z - (h.vertical ? 0 : 1.445),
          0.61,
          1.86,
          1.88,
          0.446,
        ),
      );
      for (let i = 0; i <= 9; i++) {
        const a = i / 9;
        t = Math.min(
          t,
          hit(
            ray,
            mast.x + (hook.x - mast.x) * a,
            mast.z + (hook.z - mast.z) * a,
            3.301 + a * 0.444,
            4.528 - a * 0.391,
            0.212,
          ),
        );
      }
    }
    if (h.kind === "gate" && !h.masonry && top > 3.38) {
      const gallery = (low: number, high: number, w: number, d: number) =>
        top <= low
          ? Infinity
          : hit(
              ray,
              h.x,
              h.z,
              low,
              Math.min(high, top),
              h.vertical ? d : w,
              h.vertical ? w : d,
            );
      if (h.belfry) {
        const outer = gallery(3.21, 9.42, 3.1, 1.5);
        if (complete(h) && h.hp && belfry.belfry && belfry.gatebell) {
          if (Number.isFinite(outer)) {
            const local = localRay(ray, h.x, h.z, h.vertical ? Math.PI / 2 : 0);
            t = triangles(
              local,
              belfry.gatebell,
              triangles(local, belfry.belfry, t),
            );
          }
        } else
          t = Math.min(
            t,
            gallery(3.21, 5.57, 3, 1.3),
            gallery(5.57, 7.46, 0.91, 0.91),
            gallery(7.46, 9.4, 0.56, 0.56),
          );
      } else
        t = Math.min(
          t,
          gallery(3.38, 4.65, 2.98, 1.11),
          gallery(4.65, 5.72, 2.11, 0.77),
          gallery(3.22, 6.28, 0.721, 1.379),
        );
    }
    if (h.kind === "wood" && complete(h))
      for (const tree of coppice(s, h).trees)
        t = Math.min(
          t,
          hit(
            ray,
            tree.x,
            tree.z,
            0.36,
            0.372 + (tree.height - 0.372) * tree.growth,
            0.76 * Math.sqrt(tree.growth),
          ),
        );
    if (h.kind === "mill" && s.sites.some((p) => p.cart))
      sign = enamel(ray, h.x, h.z);
    if (h.kind === "mill")
      t = Math.min(
        t,
        sign,
        sails(ray, h.x, h.z, time),
        hit(ray, h.x, h.z, 6, 7.12, 1.38),
        hit(ray, h.x, h.z, 7.12, 8.35, 0.54),
      );
    if (h.kind === "hall" && top > 3.95) {
      const section = (base: number, cap: number, r: number, d?: number) => {
        if (top > base)
          t = Math.min(t, hit(ray, h.x, h.z, base, Math.min(top, cap), r, d));
      };
      section(3.95, 4.28, 2.29, 2.18);
      section(4.28, 4.82, 1.91, 1.87);
      section(4.82, 5.32, 1.33, 1.22);
      section(5.32, 8.32, 1.035, 1.035);
      section(8.32, 8.75, 1.513);
      section(8.75, 9.44, 0.95);
      section(9.44, 9.84, 0.522);
      section(9.84, 10.78, 0.178);
      if (complete(h))
        t = Math.min(
          t,
          hit(ray, h.x + 0.74, h.z + 0.17, 9.79, 10.51, 0.78, 0.27),
        );
    }
    if (h.kind === "market" && complete(h) && h.bakery !== "ready")
      t = booth(
        ray,
        h.x,
        h.z,
        ((h.facing ?? Number(h.vertical)) * Math.PI) / 2,
        h.paint,
      );
    if (h.bakery === "ready" || (h.bakery === "building" && h.work)) {
      const local = localRay(
        ray,
        h.x,
        h.z,
        ((h.facing ?? Number(h.vertical)) * Math.PI) / 2,
      );
      const cap = h.bakery === "ready" ? 5.6 : (h.work / duration) * 5.66;
      const upper = (
        u: number,
        v: number,
        low: number,
        high: number,
        w: number,
        d: number,
      ) =>
        cap <= low
          ? Infinity
          : hit(local, u, v, low, Math.min(high, cap), w, d);
      t = upper(0, -0.03, 0, 2.78, 1.845, 1.61);
      for (let i = 0; i < 8; i++)
        t = Math.min(
          t,
          upper(
            0,
            -0.403,
            2.51 + i * 0.31,
            2.82 + i * 0.31,
            2.16 - 0.254 * i,
            1.63,
          ),
        );
      t = Math.min(t, upper(0.825, -0.131, 3.24, 5.6, 0.335, 0.335));
    }
    if (h.kind === "market" && h.charter !== undefined && complete(h)) {
      const local = localRay(
        ray,
        h.x,
        h.z,
        ((h.facing ?? Number(h.vertical)) * Math.PI) / 2,
      );
      t = Math.min(
        t,
        hit(local, 1.83, -0.26, 3.87, 6.77, 0.12),
        hit(local, 1.83, 0.01, 4.98, 6.39, 0.634, 0.217),
      );
    }
    if (h.kind === "market" && h.exporting)
      t = Math.min(
        t,
        hit(
          localRay(
            ray,
            h.x,
            h.z,
            ((h.facing ?? Number(h.vertical)) * Math.PI) / 2,
          ),
          -0.96,
          -0.26,
          4.11,
          6.01,
          0.96,
          0.31,
        ),
      );
    if (t < distance) {
      distance = t;
      selected = h.id;
    }
  }
  for (const tower of lookouts(s)) {
    const base = tower.courses * 0.335;
    const cast = (y: number, top: number, r: number) =>
      hit(ray, tower.x, tower.z, y, top, r);
    let t = Math.min(
      cast(0, base + 0.35, 0.8),
      cast(base + 0.35, base + 1.75, tower.stone ? 1.21 : 1.16),
    );
    if (tower.stone) {
      t = Math.min(t, cast(base + 1.75, base + 3.146, 0.12));
      const lit = lookoutLit(s, tower);
      for (let i = 0; i <= 14; i++) {
        for (let j = 0; j < 6; j++) {
          const [x, y, z] = pennant(tower, lit, time, i / 14, (j + 0.5) / 6);
          t = Math.min(t, hit(ray, x, z, y - 0.09, y + 0.09, 0.094));
        }
      }
    } else {
      t = Math.min(t, cast(base + 3.49, base + 4.08, 0.114));
      for (let i = 0; i < 10; i++) {
        const u = i / 10;
        t = Math.min(
          t,
          cast(
            base + 1.65 + i * 0.19,
            base + 1.84 + i * 0.19,
            1.416 * (1 - u) + 0.147 - 0.411 * Math.sin(Math.PI * u),
          ),
        );
      }
    }
    if (t >= distance) continue;
    // Select the adjoining section closest to the actual point of contact.
    const x = ray.eye[0] + t * ray.d[0],
      z = ray.eye[2] + t * ray.d[2];
    let best = Infinity;
    for (const h of s.sites) {
      if (
        !edge(h) ||
        (!complete(h) && !h.repair) ||
        Math.hypot(h.x - tower.x, h.z - tower.z) !== 3
      )
        continue;
      const r = Math.hypot(h.x - x, h.z - z);
      if (r < best) {
        best = r;
        selected = h.id;
        distance = t;
      }
    }
  }
  // Cast against the same positions used by the crowd renderer. Test in
  // depth order, including bridge height and the space between people.
  let worker = -1;
  for (let i = 0; i < people.length; i++) {
    const { x, z } = people[i],
      y = footHeight(x, z);
    const t = Math.min(
      hit(ray, x, z, y + 0.04, y + 0.57, 0.244),
      hit(ray, x, z, y + 0.57, y + 1.224, 0.338),
      hit(ray, x, z, y + 1.224, y + 1.72, 0.281),
    );
    if (t < distance) {
      worker = i;
      distance = t;
    }
  }
  if (s.frost && passUnlocked(s.frost)) {
    const f = s.frost;
    for (const side of [1, 2] as const) {
      const { x, z, bx, lift } = passShelf(side);
      let t = Infinity;
      if (side === passSide(f.year)) {
        if (f.refuge) {
          t = Math.min(
            hit(ray, x, z, lift - 0.4, lift + 2.57, 2.69, 1.68),
            hit(ray, x, z, lift + 2.5, lift + 4.16, 1.87, 1.1),
            hit(ray, x, z, lift + 2.24, lift + 2.77, 3.04, 2.04),
          );
          // Include the steps and planked apron. The east end of the pass
          // curves away, so stop each strip at its own verge.
          for (let i = 0; i < 4; i++) {
            const u = x + (i - 1.5) * 0.98;
            const end = passAt(u) - 0.48;
            const start = z + 1.49;
            const road = passAt(u, 1);
            t = Math.min(
              t,
              hit(
                ray,
                u,
                (start + end) * 0.5,
                Math.min(road, lift) - 0.38,
                Math.max(road, lift) + 0.19,
                0.49,
                (end - start) * 0.5,
              ),
            );
          }
        } else if (!f.beacons?.some((a) => passSide(a.year) === side))
          for (const k of [-1, 1])
            t = Math.min(
              t,
              hit(ray, x + k * 1.79, z, lift - 0.44, lift + 1.4, 0.51, 0.25),
            );
      }
      if (f.beacons?.some((a) => passSide(a.year) === side))
        t = Math.min(t, hit(ray, bx, z, lift - 1.2, lift + 4.1, 0.88));
      if (t < Math.min(distance, opening))
        return { site: 0, worker: -1, camp: true };
    }
  }
  if (worker < 0 && opening < distance) return { site: openingId, worker };
  return {
    site: worker < 0 ? selected : 0,
    worker,
    ...(sign < Infinity && distance === sign ? { hoist: true } : {}),
  };
}
