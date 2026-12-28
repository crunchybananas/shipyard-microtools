import { initial, step, enclosure, complete } from "./build/sim.js";
import assert from "node:assert/strict";
export const pins = [
  [0, 3],
  [0, 6],
  [6, 6],
  [0, 3],
  [-6, 6],
  [-6, 12],
  [6, 12],
].map(([x, z]) => ({ x, z }));
export function streetTown() {
  const s = initial();
  const plans = [
    ["farm", -6, 6],
    ["market", 0, 6],
    ["home", 6, 6],
    ["farm", -6, 12],
    ["home", 0, 12],
    ["hall", 6, 12],
    ["wood", -12, 0],
    ["quarry", 12, -6],
  ].map(([kind, x, z]) => ({ kind, x, z, vertical: false }));
  plans.push(
    ...enclosure(s, { x: -6, z: 6 }, { x: 6, z: 12 }, { x: 0, z: 3 }).plans,
  );
  assert.equal(step(s, { type: "build", tick: s.tick, plans }), "");
  for (let i = 0; i < 5500; i++) step(s);
  assert.ok(s.sites.every(complete));
  assert.ok(s.coins >= 22);
  return s;
}
