import { initial, step, complete, streetPlan } from "./build/sim.js";
import assert from "node:assert/strict";
export const avenue = [
  { x: -6, z: 3 },
  { x: -6, z: 6, plaza: true },
  { x: -12, z: 6 },
  { x: -6, z: 6 },
  { x: 0, z: 6 },
  { x: -6, z: 6 },
  { x: -6, z: 12 },
];
export function avenueTown(pave = false, mixed = false) {
  const s = initial();
  const plans = [
    ["farm", -6, 12],
    ["market", 0, 6, 1, 2],
    ["home", 0, 0, 1, 2],
    ["farm", -12, 12],
    ["home", 6, 6, 1, 0],
    ["farm", 0, 12],
    ["market", -12, 6, 3, 1],
    ["home", 6, 12, 1, 3],
    ["hall", -12, 0],
    ["wood", 6, 18],
    ["farm", -6, 18],
    ["gate", -6, 3],
    ["wall", -12, 3],
    ["wall", 0, 3],
    ["wall", 6, 3],
    ["wall", -18, 3],
  ].map(([kind, x, z, facing, paint]) => ({
    kind,
    x,
    z,
    vertical: false,
    ...(facing === undefined ? {} : { facing, paint }),
  }));
  if (mixed)
    plans
      .filter((p) => p.kind === "farm")
      .forEach((p, i) => (p.crop = [1, 2, 3, 0][i]));
  assert.equal(step(s, { tick: 0, type: "build", plans }), "");
  for (let t = 0; t < 7200; t++) step(s);
  assert.ok(s.sites.every(complete));
  for (const h of s.sites.filter((h) => h.kind === "farm"))
    assert.equal(step(s, { tick: s.tick, type: "cart", id: h.id }), "");
  const { cost, revision, next, error } = streetPlan(s, avenue, true);
  assert.equal(error, "");
  assert.ok(s.coins >= cost);
  if (pave)
    assert.equal(
      step(s, {
        type: "street",
        tick: s.tick,
        pins: avenue,
        wide: true,
        revision,
        next,
      }),
      "",
    );
  return s;
}
