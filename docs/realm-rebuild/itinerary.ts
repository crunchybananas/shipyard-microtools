import type { Point, State } from "./sim.js";
type Worker = State["workers"][number];
// Keep a stable camera for a leg. The simulation shortens paths in place
// but replaces the array when the worker replans, e.g. after a gate closes.
export class Itinerary {
  resumeSpeed = false;
  private path?: Point[];
  line: Point[] = [];
  update(w: Worker) {
    if (w.path === this.path) return;
    this.path = w.path;
    const end = this.line.at(-1);
    if (!w.path.length && end && end.x === w.x / 5 && end.z === w.z / 5) return;
    this.line = [{ x: w.x / 5, z: w.z / 5 }, ...w.path];
  }
}
// North stays at the top through reversals, with a small oblique angle
// to retain the depth of roof ridges. Fit the boot line and headroom.
export function frameTrip(
  line: Point[],
  width: number,
  height: number,
  space: number,
) {
  const yaw = -0.185,
    pitch = 1.366;
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  let left = Infinity,
    right = -Infinity,
    far = Infinity,
    near = -Infinity;
  for (const p of line) {
    const u = p.x * c - p.z * s,
      v = p.x * s + p.z * c;
    left = Math.min(left, u);
    right = Math.max(right, u);
    far = Math.min(far, v);
    near = Math.max(near, v);
  }
  const u = (left + right) / 2,
    v = (far + near) / 2 + 0.54;
  const focal = height * 1.05;
  const dist = Math.min(
    124,
    Math.max(
      18,
      ((right - left + 5) * focal) / Math.max(160, width - 30),
      (((near - far) * Math.sin(pitch) + 5) * focal) / Math.max(85, space - 12),
    ) + Math.max(2, 0.23 * (near - far)),
  );
  return { x: u * c + v * s, z: v * c - u * s, yaw, pitch, dist };
}

export function drawTrip(
  layer: SVGSVGElement,
  actor: Point,
  path: Point[],
  project: (
    x: number,
    z: number,
    y: number,
  ) => { x: number; y: number; scale: number },
  level: (z: number) => number,
  alternate?: Point[],
) {
  const ground = (p: Point) => project(p.x, p.z, level(p.z) + 0.17);
  const from = project(actor.x, actor.z, level(actor.z) + 0.88);
  const [border, option, rim, flow, goal, focus] = layer.children;
  const radius = Math.max(12, Math.min(34, from.scale * 0.62));
  function line(path: Point[]) {
    let d = "";
    for (const point of path) {
      const p = ground(point);
      if (!d) {
        const dx = p.x - from.x,
          dy = p.y - from.y,
          length = Math.hypot(dx, dy);
        if (length <= radius) continue;
        d =
          "M" +
          (from.x + (dx * radius) / length).toFixed(1) +
          " " +
          (from.y + (dy * radius) / length).toFixed(1);
      }
      d += "L" + p.x.toFixed(1) + " " + p.y.toFixed(1);
    }
    return d;
  }
  const d = line(path),
    preview = alternate ? line(alternate) : "";
  border.setAttribute("d", preview);
  option.setAttribute("d", preview);
  rim.setAttribute("d", d);
  flow.setAttribute("d", d);
  const last = path.at(-1);
  const end = last ? ground(last) : from;
  const dist = Math.hypot(end.x - from.x, end.y - from.y);
  goal.setAttribute("display", dist > radius + 14 ? "inline" : "none");
  goal.setAttribute("transform", "translate(" + end.x + "," + end.y + ")");
  for (const ring of focus.children) ring.setAttribute("r", radius.toFixed(1));
  focus.setAttribute("transform", "translate(" + from.x + "," + from.y + ")");
}

export function destination(w: Worker) {
  if (w.oven && w.phase === "Hauling grain") return "To village oven";
  switch (w.phase) {
    case "To the mill":
    case "Collecting grain":
    case "Collecting stone":
    case "Fetching cart":
    case "Hauling grain":
    case "Hauling stone":
    case "Returning grain":
    case "Returning stone":
    case "Returning timber":
    case "Returning crowns":
    case "Bringing crowns":
      return "To mill";
    case "Crossing river":
      return "To tollhouse";
    case "To the stack":
      return "To timber stack";
  }
  return "";
}
