import {
  complete,
  reachable,
  saleGrain,
  type Site,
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
export function outcome(s: State, t: Trip) {
  const market = s.sites.find((h) => h.id === t.market);
  if (!market) return "lost";
  if (
    market.output === t.output + (market.premium ? 4 : 3) &&
    market.receipt !== undefined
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
