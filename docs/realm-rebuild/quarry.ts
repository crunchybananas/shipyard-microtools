import {
  cutsLeft,
  recoveryTicks,
  yardPoint,
  type Plan,
  type Site,
  type State,
} from "./sim.js";

// The end of the arm is over the cut shelf at rest and over the hand
// straps when turned forward. See models/quarry.py for the axle positions.
const arc = Math.atan2(1, 1.334);
const radius = Math.hypot(1, 1.334);
function ease(t: number, a: number, b: number) {
  const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
}
export function cranePose(h: Plan, t = 0, returning = false) {
  const base = h.vertical ? Math.PI / 2 : 0;
  const travel = returning ? 1 - ease(t, 11, 31) : ease(t, 12, 36);
  const height = returning
    ? ease(t, 0, 12) - ease(t, 29, 41)
    : ease(t, 0, 16) - ease(t, 33, 46);
  const swing = arc * (2 * travel - 1);
  const lift = height * 1.502;
  return {
    axle: yardPoint(h, -0.61, 0),
    mast: yardPoint(h, 0.24, 0),
    arm: base + swing,
    wheel: -lift / 0.258,
    base,
    hook: yardPoint(
      h,
      0.24 + radius * Math.cos(swing),
      radius * Math.sin(swing),
    ),
    lift,
    facing: base + Math.PI / 2,
    hasLoad: !returning || t >= 41,
  };
}
export function crane(s: State, h: Site, subtick = 0) {
  const cutter = s.workers.find(
    (w) => w.job === h.id && w.phase === "Cutting stone",
  );
  if (cutter) return cranePose(h, cutter.time + subtick);
  const elapsed = s.tick + subtick + recoveryTicks(h, s) - h.ready;
  const pose = elapsed < 41 ? cranePose(h, elapsed, true) : cranePose(h);
  if (!cutsLeft(s, h)) pose.hasLoad = false;
  return pose;
}
