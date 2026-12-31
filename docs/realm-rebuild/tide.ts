import { noon } from "./provisions.js";
import { complete, edge, type State, type Point, type Site } from "./sim.js";

export const rise = noon + 120 * 20,
  ebb = noon + 200 * 20;
export const fare = 18,
  crossing = 32 * 20,
  millPeriod = 8 * 20;
export type Tide = {
  version: 1;
  // Two six-metre plots deep, from west to east. Depth is in fixed ticks.
  depth: number[];
  milling: number;
  launched: number;
  passengers: number[];
};
export const newTide = (): Tide => ({
  version: 1,
  depth: Array(14).fill(0),
  milling: 0,
  launched: 0,
  passengers: [],
});
export const underway = (t: Tide, tick: number) =>
  !!t.launched && tick < t.launched + crossing;
export const docked = (t: Tide, tick: number) =>
  !!t.launched && tick >= t.launched + crossing;
export const high = (tick: number) => tick >= rise && tick < ebb;
export const wheelCoins = (t: Tide) => Math.floor(t.milling / millPeriod);
export const sluice = (h: Point) => h.z === -9 && (h.x === -6 || h.x === 0);
export const running = (h: Site) =>
  sluice(h) && h.kind === "gate" && complete(h) && !!h.hp && h.open;
export function water(t: Tide, p: Point) {
  if ((p.z !== -6 && p.z !== 0) || Math.abs(p.x) > 18) return 0;
  return t.depth[3 + p.x / 6 + (p.z === 0 ? 7 : 0)] ?? 0;
}
export const wetPlot = (t: Tide, h: Point) => water(t, h) >= 50;
const sealed = (h: Site) =>
  edge(h) && !h.vertical && !!h.hp && complete(h) && !h.open;
export function shelteredPlot(s: State, h: Point) {
  return (
    h.z > 0 ||
    s.sites.some((b) => b.x === h.x && b.z < h.z && b.z >= -9 && sealed(b))
  );
}
export function riverStep(s: State, t: Tide) {
  const crest = high(s.tick);
  if (!crest && (s.tick < rise || s.tick > ebb + 100)) return;
  let bank = 0,
    hedge = 0;
  const earned = wheelCoins(t);
  for (const h of s.sites) {
    if (crest && running(h)) t.milling++;
    if (!sealed(h)) continue;
    const mask = 1 << (3 + h.x / 6);
    if (h.z === -9) bank |= mask;
    else if (h.z === -3) hedge |= mask;
  }
  s.coins += wheelCoins(t) - earned;
  for (let i = 0; i < 7; i++) {
    const blocked = !!(bank & (1 << i));
    const depth = t.depth;
    depth[i] =
      crest && !blocked
        ? Math.min(100, depth[i] + 1)
        : Math.max(0, depth[i] - 1);
    depth[i + 7] =
      crest && !blocked && depth[i] >= 50 && !(hedge & (1 << i))
        ? Math.min(100, depth[i + 7] + 1)
        : Math.max(0, depth[i + 7] - 1);
  }
  // A standing crop can still be collected. New growth waits for the water
  // to drain, preserving ripening progress and already reserved trips.
  for (const h of s.sites)
    if (h.kind === "farm" && complete(h) && h.ready >= s.tick && wetPlot(t, h))
      h.ready++;
}
export function validTide(s: State) {
  const d = s.siege!,
    t = d.tide;
  if (t === undefined) return true;
  const tick = s.tick;
  return (
    !!t &&
    !d.convoy &&
    t.version === 1 &&
    Array.isArray(t.depth) &&
    t.depth.length === 14 &&
    t.depth.every(
      (n) =>
        Number.isSafeInteger(n) &&
        n >= 0 &&
        n <=
          Math.min(
            100,
            Math.max(0, tick - rise + 1),
            Math.max(0, ebb + 99 - tick),
          ),
    ) &&
    Number.isSafeInteger(t.milling) &&
    t.milling >= 0 &&
    t.milling <= 2 * Math.max(0, Math.min(ebb, tick + 1) - rise) &&
    Number.isSafeInteger(t.launched) &&
    (t.launched === 0 || (t.launched >= noon && t.launched < tick)) &&
    Array.isArray(t.passengers) &&
    t.passengers.length <= 2 &&
    (!t.passengers.length || docked(t, tick)) &&
    t.passengers.every(
      (id, i) =>
        Number.isSafeInteger(id) &&
        id >= 4 &&
        id <= s.workers.length &&
        (!i || id === t.passengers[0] + 1),
    )
  );
}
function ramp(v: number) {
  let f = Math.max(0, Math.min(v, 1));
  return f * f * (3 - 2 * f);
}
export function stormAt(s: State) {
  const time = s.siege?.tide ? (s.tick - noon) / 20 : 0;
  return {
    time,
    front: ramp((time - 85) / 52) * (1 - ramp((time - 178) / 32)),
    rain: ramp((time - 102) / 24) * (1 - ramp((time - 179) / 21)),
    wet: ramp((time - 104) / 28) * (1 - ramp((time - 194) / 46)),
  };
}
