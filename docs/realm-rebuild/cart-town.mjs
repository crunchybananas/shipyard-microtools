import { initial, step, complete, restore, cartCost } from "./build/sim.js";
import assert from "node:assert/strict";
export function cartTown(buy = false) {
  const s = initial();
  const plans = [
    ["farm", -6, 12],
    ["market", 6, 6],
    ["farm", 12, 0],
    ["home", 0, 0],
    ["home", 6, 12],
    ["farm", 12, 6],
    ["wall", -12, 3],
    ["gate", -6, 3],
    ["gate", 0, 3],
    ["wall", 6, 3],
  ].map(([kind, x, z]) => ({ kind, x, z, vertical: false }));
  assert.equal(step(s, { tick: 0, type: "build", plans }), "");
  for (let i = 0; i < 4000; i++) {
    step(s);
    if (
      s.coins >= cartCost &&
      s.sites.every(complete) &&
      s.sites[2].ready - s.tick === 35 &&
      !s.workers.some((w) => w.job === 3)
    )
      break;
  }
  assert.ok(s.tick < 4000);
  if (buy) assert.equal(step(s, { tick: s.tick, type: "cart", id: 3 }), "");
  return s;
}
export function hauling(z = 8) {
  const s = cartTown(true);
  for (let i = 0; i < 700; i++) {
    const w = s.workers.find((w) => w.cart && w.cargo);
    if (w && w.z <= z * 5) return restore(JSON.stringify(s));
    step(s);
  }
  throw Error("Missing handcart");
}
