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

// Two adjoining quarters and a strip of crofts along the north road.
import { initial, complete, reason } from "./build/sim.js";
import { Layout } from "./build/layout.js";
import { annexes } from "./build/annex.js";
export function twoWards(bells = false) {
  const s = initial();
  const l = new Layout();
  l.marketQuarter();
  const send = (type, id, data = {}) => {
    const err = step(s, { type, id, tick: s.tick, ...data });
    assert.equal(err, "");
  };
  send("build", 0, { plans: l.plans(s) });
  const m = s.sites.find((h) => h.kind === "market");
  const wait = (n) => {
    for (let i = 0; i < n; i++) step(s);
  };
  wait(3490);
  send("pave", m.id);
  send("charter", m.id);
  const [a] = annexes(s, m);
  if (bells) for (const p of a.plans) if (p.kind === "gate") p.belfry = true;
  send("build", 0, { plans: a.plans, link: a.draft.link });
  wait(2400);
  send("pave", 24);
  send("pave", 25);
  return { s, send, wait };
}
export function millRush() {
  const { s, send, wait } = twoWards();
  for (const h of s.sites.filter((h) => h.kind === "farm")) send("cart", h.id);
  const plans = [-6, 0]
    .flatMap((z) =>
      [-18, -12, -6, 0, 6, 12, 18].map((x) => ({
        x,
        z,
        kind: "farm",
        vertical: false,
      })),
    )
    .filter((p) => !reason(s, p));
  send("build", 0, { plans });
  wait(1200);
  for (const h of s.sites.filter(
    (h) => h.kind === "farm" && !h.cart && complete(h),
  ))
    if (s.coins >= 9) send("cart", h.id);
  return s;
}
