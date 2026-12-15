import { initial, step, complete, streetPlan } from "./build/sim.js";
import assert from "node:assert/strict";
export const pins = [
  { x: 0, z: 6, plaza: true },
  { x: -6, z: 6 },
  { x: 0, z: 6 },
  { x: 6, z: 6 },
  { x: 0, z: 6 },
  { x: 0, z: 0 },
];
export function plazaTown(pave = false) {
  const s = initial();
  const plans = [
    ["farm", -12, 0],
    ["farm", -12, 6],
    ["market", -6, 6, 3],
    ["home", 0, 0, 0],
    ["farm", -6, 0],
    ["hall", -6, 12],
    ["market", 6, 6, 1],
    ["home", 6, 12, 2],
    ["farm", 12, 6],
    ["farm", 12, 0],
    ["wood", -12, 12],
    ["home", -6, 18, 3],
  ].map(([kind, x, z, facing]) => ({
    kind,
    x,
    z,
    vertical: false,
    ...(facing === undefined ? {} : { facing }),
  }));
  assert.equal(step(s, { type: "build", tick: s.tick, plans }), "");
  for (let i = 0; i < 5400; i++) step(s);
  assert.ok(s.sites.every(complete));
  const { cost, error, revision, next } = streetPlan(s, pins);
  assert.equal(error, "");
  assert.ok(s.coins >= cost);
  if (pave)
    assert.equal(
      step(s, { type: "street", pins, revision, next, tick: s.tick }),
      "",
    );
  return s;
}
