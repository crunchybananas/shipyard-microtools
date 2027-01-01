import type { State, Point } from "./sim.js";

// One fifth of a metre per fixed tick. Job positions and completed
// lengths use the same integer scale as worker movement.
export const spanLength = 170;
export const bridgeFee = 12,
  bridgeStone = 2;
// The road follows the near edge of the north terrace. Every metre
// takes five walking ticks and five ticks setting its stones.
export const riverRoadZ = -44;
export const roadTicks = 10;
export type RiverRoad = { from: number; work: number; builder?: number };
// A roof follows the finished bridge from south to north. The open
// approaches remain paved in all weather. Only the middle bays drift in.
export type BridgeRoof = { span: number; work: number; builder?: number };
export const roofCost = { crowns: 48, stone: 4 } as const;
export const driftLength = 18;
export function driftStart(x: number) {
  return x === banks[0].x ? 14 : 16;
}
export function roofAt(s: State, x: number) {
  return s.frost?.roofs?.find((r) => r.span === x);
}
export type Crossing = { x: number; work: number; builder?: number };
export const banks = [
  {
    x: 2,
    center: 0,
    name: "Alderbank",
    benefit: "Alderbank crofts yield +3 grain",
    trade: "farm",
  },
  {
    x: 16,
    center: 18,
    name: "Eastmere",
    benefit: "Eastmere markets earn +3 per local sale",
    trade: "market",
  },
] as const;
export type Bank = (typeof banks)[number];
export function plots(b: Bank) {
  return [-48, -54].flatMap((z) =>
    [b.center, b.center - 6, b.center + 6].map((x) => ({ x, z })),
  );
}
export type Clearing = { center: number; work: number; builder?: number };
export const clearingWork = 180;
export const lodgeCost = { crowns: 84, grain: 32 } as const;
export const landCost = { crowns: 36, grain: 16, stone: 3 } as const;
export function clearing(s: State, b: Bank) {
  return s.clearings?.find((c) => c.center === b.center);
}
export function expanded(s: State, b: Bank) {
  return clearing(s, b)?.work === clearingWork;
}
export function newPlots(b: Bank) {
  return plots(b).map((p) => ({ ...p, z: p.z - 12 }));
}
// The outside lot of each upper terrace adjoins a natural resource.
// Still an ordinary plot. Other buildings can be placed there freely.
export const spring = {
  x: -6,
  z: -66,
  kind: "farm",
  name: "Spring croft",
} as const;
export const ledge = {
  x: 24,
  z: -66,
  kind: "quarry",
  name: "Slate quarry",
} as const;
export const upland = (b: Bank) =>
  b.center === banks[0].center ? spring : ledge;
export function uplandAt(p: Point) {
  if (p.z !== spring.z) return;
  return p.x === spring.x ? spring : p.x === ledge.x ? ledge : undefined;
}
export function villagePlots(s: State, b: Bank) {
  return expanded(s, b) ? [...plots(b), ...newPlots(b)] : plots(b);
}
export function plotCount(s: State, b: Bank) {
  return expanded(s, b) ? 12 : 6;
}
export function bankAt(p: Point) {
  return p.z <= -45 && p.z >= -69
    ? banks.find((b) => Math.abs(p.x - b.center) <= 9)
    : undefined;
}
export function hasBridge(s: State, b: Bank) {
  return !!s.crossings?.some((c) => c.x === b.x && c.work === spanLength);
}
export const roadLength = banks[1].x - banks[0].x;
export const roadWork = roadLength * roadTicks;
export function roadStep(r: RiverRoad) {
  return r.from === banks[0].x ? 1 : -1;
}
export function roadFront(r: RiverRoad) {
  return r.from + roadStep(r) * Math.floor(r.work / roadTicks);
}
export function roadCrewX(r: RiverRoad) {
  return (
    roadFront(r) * 5 +
    roadStep(r) * Math.max(0, (r.work % roadTicks) - (roadTicks - 5))
  );
}
export function openBank(s: State, b: Bank) {
  return hasBridge(s, b) || s.riverRoad?.work === roadWork;
}
export function northernLand(s: State, p: Point) {
  return (
    p.z <= -45 &&
    p.z >= -69 &&
    banks.some(
      (b) =>
        Math.abs(p.x - b.center) <= 9 &&
        openBank(s, b) &&
        (p.z >= -57 || expanded(s, b)),
    )
  );
}
export function insidePlots(s: State, p: Point) {
  return (Math.abs(p.x) <= 18 && p.z >= -6 && p.z <= 18) || northernLand(s, p);
}
export function meadowCell(x: number, z: number) {
  return z >= -10 && z <= 22 && Math.abs(x) <= 22;
}
// A finished overland road opens both terraces but never grants a
// route over water without a real bridge. The crew alone can walk
// beyond the last open bank until it finishes paving.
export function northCell(s: State, x: number, z: number, k = 1) {
  if (z >= -10 * k || z < -70 * k || !s.crossings) return false;
  if (z < -58 * k)
    return !!s.clearings?.some(
      (c) => c.work === clearingWork && Math.abs(x - c.center * k) <= 10 * k,
    );
  if (z <= riverRoadZ * k && s.riverRoad?.work === roadWork)
    return x >= -10 * k && x <= 28 * k;
  for (const c of s.crossings) {
    if (c.work !== spanLength) continue;
    if (z > -44 * k) {
      if (x === c.x * k) return true;
    } else if (Math.abs(x - (c.x === 2 ? 0 : 18) * k) <= 10 * k) return true;
  }
  return false;
}
export function roadCell(s: State, x: number, z: number) {
  return meadowCell(x, z) || northCell(s, x, z);
}

export type RiverPage = "village" | "bridge" | "road" | "land" | "lodge";
export function neighbor(b: Bank) {
  return b === banks[0] ? banks[1] : banks[0];
}
export function linkedBanks(s: State) {
  if (!openBank(s, banks[0]) || !openBank(s, banks[1])) return false;
  for (let x = banks[0].x; x <= banks[1].x; x++)
    if (s.tracks[x + riverRoadZ * 64] !== 255) return false;
  return true;
}
