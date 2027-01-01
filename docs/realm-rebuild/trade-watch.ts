import { counter } from "./exchange.js";
import {
  complete,
  reachable,
  receiptPrice,
  saleGrain,
  type Site,
  type Point,
  type State,
} from "./sim.js";
export const localStall = (h: Site) =>
  h.kind === "market" && !h.exporting && !h.bakery;
export function firstMarket(s: State) {
  return (
    s.sites.some(localStall) &&
    !s.sites.some((h) => h.kind === "market" && h.output > 0)
  );
}
// A view of an actual trip. Never allocate a worker or change the order log.
export function delivery(s: State, stall = 0) {
  for (const w of s.workers) {
    if (
      w.cargo !== 2 ||
      w.bread ||
      !(w.phase === "Supplying market" || w.phase === "Trading") ||
      (stall && stall !== w.job)
    )
      continue;
    const market = s.sites.find((h) => h.id === w.job);
    if (market && localStall(market) && !w.blocked)
      return { worker: w.id, market: market.id, output: market.output };
  }
}
export type Trip = NonNullable<ReturnType<typeof delivery>>;
// Ease into a three-quarter view along the final approach. Use the
// actual destination side, including stalls reached from a side street.
export function counterView(h: Site, end: Point, yaw: number) {
  const side = counter(h, end);
  const normal = (-side * Math.PI) / 2;
  const front = (-(h.facing ?? Number(h.vertical)) * Math.PI) / 2;
  const towardFront = Math.sin(front - normal);
  const turn =
    Math.abs(towardFront) > 0.5
      ? Math.sign(towardFront)
      : Math.sin(yaw - normal) >= 0
        ? 1
        : -1;
  const delta = normal + turn * 0.91 - yaw;
  return {
    x: h.x + (end.x - h.x) * 0.74,
    z: h.z + (end.z - h.z) * 0.74,
    yaw: yaw + Math.atan2(Math.sin(delta), Math.cos(delta)),
    pitch: 0.18,
  };
}
export function outcome(s: State, t: Trip) {
  const market = s.sites.find((h) => h.id === t.market);
  if (!market) return "lost";
  // Read the actual payment. A gate can close again or a resident
  // can move after the counter recorded a successful sale.
  if (
    market.receipt !== undefined &&
    market.output - t.output === receiptPrice(market)
  )
    return "paid";
  const w = s.workers.find((w) => w.id === t.worker);
  return w?.job === t.market &&
    !w.blocked &&
    (w.phase === "Supplying market" || w.phase === "Trading")
    ? "moving"
    : "lost";
}
export function waiting(s: State, id: number) {
  const stalls = s.sites.filter((h) => localStall(h) && (!id || id === h.id));
  if (!stalls.some(complete)) return "Waiting for the market to open";
  if (!stalls.some((h) => complete(h) && reachable(s, h)))
    return "Open a route to the market";
  if (saleGrain(s) < 2) return "Market needs 2 available grain";
  return "Following the next grain delivery";
}
