import { initial, step, enclosure, complete } from "./build/sim.js";
import assert from "node:assert/strict";
const command = (s, type, data) => step(s, { tick: s.tick, type, ...data });
const wait = (s, n) => {
  while (n-- > 0) step(s);
};
export function court(second = false) {
  const s = initial();
  const plans = enclosure(
    s,
    { x: 0, z: 0 },
    { x: 6, z: 6 },
    { x: 0, z: 9 },
  ).plans;
  if (second) plans.find((h) => h.x === 6 && h.z === 9).kind = "gate";
  assert.equal(command(s, "build", { plans }), "");
  wait(s, 1200);
  assert.ok(s.sites.every(complete));
  return s;
}
