import {
  banks,
  roofAt,
  spanLength,
  riverRoadZ,
  neighbor,
  hasBridge,
  openBank,
  roadWork,
  type Bank,
} from "./crossings.js";
import {
  age,
  firstSnow,
  crosswind,
  walkTicks,
  villageDoor,
  type WinterRun,
} from "./frost.js";
import {
  approach,
  mill,
  crewRoute,
  crossingQuote,
  riverRoadQuote,
  route,
  key,
  paved,
  type Point,
  type State,
} from "./sim.js";

// Model a new delivery from the mill in steady weather. An active porter
// can already be on another road. Use that person's actual path instead.
export function chosenBridge(path: Point[]) {
  const span = path.find((p) => p.z < -10 && p.z > riverRoadZ);
  return span && banks.find((b) => b.x === span.x);
}
export function porterWay(s: State, r: WinterRun) {
  const w = s.workers[r.worker - 1];
  if (
    !r.to ||
    (!w.cargo && !r.returning) ||
    w.blocked ||
    s.revision !== w.revision
  )
    return "";
  const b = chosenBridge(w.path);
  return b ? "via " + b.name + " bridge" : r.from ? "North road" : "";
}
type Trip = { ticks: number; via: Bank; path: Point[] };
export function haul(s: State, to: 1 | 2): Trip | undefined {
  const h = villageDoor(s, to);
  if (!h) return;
  const path = crewRoute(s, mill, approach(h));
  const via = path && chosenBridge(path);
  if (!path || !via) return;
  const ticks =
    1 + walkTicks(s, { path, id: 1, x: mill.x * 5, z: mill.z * 5 }, true);
  return { via, ticks, path };
}
function pair(s: State) {
  return [haul(s, 1), haul(s, 2)] as const;
}
// Only the projected graph is changed. The optional approach uses all
// the cells in the same quote the player would see before paying.
export function withSpan(s: State, bank: Bank): State | undefined {
  const x = bank.x;
  const { road, connectedEnd, project } = crossingQuote(s, bank);
  if (!connectedEnd) return;
  if (project?.work === spanLength) {
    const roofs = s.frost?.roofs?.filter((r) => r.span !== x) ?? [];
    return {
      ...s,
      frost: { ...s.frost!, roofs: [...roofs, { span: x, work: spanLength }] },
    };
  }
  if (!project && road.error) return;
  const tracks = { ...s.tracks };
  if (!project) for (const c of road.cells) tracks[key(c.x, c.z)] = paved;
  for (let z = -10; z >= riverRoadZ; z--) tracks[key(x, z)] = paved;
  return {
    ...s,
    tracks,
    crossings: [
      ...(s.crossings ?? []).filter((c) => c.x !== x),
      { x, work: spanLength },
    ],
  };
}
// Compare the same endpoint at both prices before the second village
// exists. Use the road junction rather than assuming where a home will go.
// Use the best open path and the cost of one worker's walk in fair weather.
export function northRoutes(s: State, b: Bank) {
  const from = neighbor(b);
  if (
    s.siege ||
    s.frost ||
    !hasBridge(s, from) ||
    openBank(s, b) ||
    s.riverRoad ||
    s.crossings?.length !== 1
  )
    return;
  const tracks = { ...s.tracks };
  const quote = riverRoadQuote(s, from);
  for (const cell of quote.cells) tracks[key(cell.x, cell.z)] = paved;
  const road = { ...s, tracks, riverRoad: { from: from.x, work: roadWork } };
  const bridge = withSpan(s, b);
  const walk = (plan: State | undefined) => {
    if (!plan) return;
    const path = route(plan, mill, [{ x: b.x, z: riverRoadZ }]);
    if (!path) return;
    return walkTicks(plan, { path, id: 1, x: mill.x * 5, z: mill.z * 5 }, true);
  };
  const via = walk(road),
    direct = walk(bridge);
  if (via && direct) return { via, direct };
}
export function winterRoads(s: State) {
  const f = s.frost!;
  const now = pair(s);
  const later = f.windward !== undefined ? crosswind : firstSnow;
  const future =
    age(s) < later
      ? { ...s, frost: { ...f, start: s.tick - later, summer: undefined } }
      : s;
  const winter = future === s ? now : pair(future);
  const works = banks.map((b) => {
    const ready = s.crossings?.some(
      (c) => c.x === b.x && c.work === spanLength,
    );
    if (ready && (roofAt(s, b.x)?.work === spanLength || b.x !== f.windward))
      return;
    const plan = withSpan(future, b);
    if (!plan) return;
    return pair(plan);
  });
  return { now, winter, works };
}
