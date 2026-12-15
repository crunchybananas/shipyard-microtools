import { plazaTown } from "./commons.mjs";
import { step, unloading, restore } from "./build/sim.js";
import assert from "node:assert/strict";
// Run the economy normally until a triple unload. Keep the approach
// as a separate playable snapshot so recordings can show how it happened.
export function receiving() {
  const start = plazaTown(true);
  for (const h of start.sites.filter((h) => h.kind === "farm"))
    assert.equal(step(start, { type: "cart", tick: start.tick, id: h.id }), "");
  const busy = restore(JSON.stringify(start));
  while (busy.tick < start.tick + 30000) {
    step(busy);
    if (busy.workers.filter(unloading).length === 3) break;
  }
  assert.equal(busy.workers.filter(unloading).length, 3);
  while (start.tick < busy.tick - 123) step(start);
  return { start, busy };
}
