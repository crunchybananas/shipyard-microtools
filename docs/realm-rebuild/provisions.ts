import { complete, reachable, type State } from "./sim.js";
import type { Siege } from "./siege.js";

// The first posting includes enough food for the bridge raid. Thereafter
// the kitchen serves everyone at once, on fixed bells through the last raid.
export const serving = [1, 2, 4] as const;
export type Portion = (typeof serving)[number];
export type Kitchen = {
  plan: Portion;
  served: Portion | 0;
  spent: number;
  shortages: number;
  bought: number;
};
export type KitchenOrder =
  { type: "rations"; portion: Portion } | { type: "buyGrain" };
export const mealNames = { 0: "Empty", 1: "Light", 2: "Full", 4: "Hearty" };
export const noon = 3300;
export const firstMeal = noon + 110 * 20;
export const mealEvery = 40 * 20;
export const lastMeal = firstMeal + 5 * mealEvery;
export function nextMeal(tick: number) {
  if (tick < firstMeal) return firstMeal;
  if (tick >= lastMeal) return;
  return tick + mealEvery - ((tick - firstMeal) % mealEvery);
}
export function bill(d: Siege) {
  return d.guards.length * (d.kitchen?.plan ?? 0);
}
export function setAside(s: State) {
  const d = s.siege;
  if (!d?.kitchen) return 0;
  const at = nextMeal(s.tick);
  return at && at - s.tick <= 300 ? bill(d) : 0;
}
export function afford(grain: number, count: number, plan: Portion) {
  if (!count) return 2;
  if (plan === 4 && grain >= 4 * count) return 4;
  if (plan !== 1 && grain >= 2 * count) return 2;
  return grain >= count ? 1 : 0;
}
export function feedWatch(s: State, d: Siege) {
  const k = d.kitchen;
  if (!k || nextMeal(s.tick - 1) !== s.tick) return;
  const n = d.guards.length;
  k.served = afford(s.grain, n, k.plan);
  const paid = n * k.served;
  if (n && k.served < k.plan) k.shortages++;
  s.grain -= paid;
  k.spent += paid;
}
// New posts pay for the same strength of meal as the existing watch.
// Dismissing and rehiring a sentry cannot grant an unpaid hearty meal.
export const postingCost = (d: Siege) => (d.kitchen?.served === 4 ? 4 : 2);
export function shotDelay(portion: Portion | 0, stone = false) {
  const ticks = { 0: 50, 1: 40, 2: 30, 4: 22 }[portion];
  return stone ? Math.round(ticks * 0.7) : ticks;
}
export function marketIssue(s: State, d: Siege) {
  if (!d.kitchen) return "No watch kitchen";
  if (d.kitchen.bought === d.wave + 1) return "Restocks at the next raid";
  if (
    !s.sites.some((h) => h.kind === "market" && complete(h) && reachable(s, h))
  )
    return "Connect a finished market";
  if (s.coins < 9) return "Trade more grain first";
  return "";
}
export function kitchenOrder(s: State, d: Siege, c: KitchenOrder) {
  const k = d.kitchen;
  if (!k) return "No watch kitchen";
  if (c.type === "rations") {
    if (!nextMeal(s.tick)) return "The last meal has been served";
    if (!serving.includes(c.portion)) return "Choose a watch ration";
    k.plan = c.portion;
  } else {
    const problem = marketIssue(s, d);
    if (problem) return problem;
    s.coins -= 9;
    s.grain += 6;
    k.bought = d.wave + 1;
  }
  return "";
}
export function validKitchen(s: State, d: Siege) {
  const k = d.kitchen;
  if (k === undefined) return true; // Pre-kitchen saves keep their original rules.
  const meals = Math.max(
    0,
    Math.min(6, 1 + Math.floor((s.tick - firstMeal) / mealEvery)),
  );
  return (
    !!k &&
    serving.includes(k.plan) &&
    (k.served === 0 || serving.includes(k.served)) &&
    (meals !== 0 || k.served === 2) &&
    Number.isSafeInteger(k.spent) &&
    k.spent >= 0 &&
    k.spent <= meals * 4 * (s.workers.length - 1) &&
    Number.isSafeInteger(k.shortages) &&
    k.shortages >= 0 &&
    k.shortages <= meals &&
    Number.isSafeInteger(k.bought) &&
    k.bought >= 0 &&
    k.bought <= d.wave + 1
  );
}
