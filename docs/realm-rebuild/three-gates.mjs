import { restore, step, road, gateCrew, charterReport } from "./build/sim.js";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { annexes } from "./build/annex.js";
export function threeGates() {
  const s = restore(readFileSync("./town.json", "utf8"));
  const send = (type, id, data = {}) => {
    let error = step(s, { type, tick: s.tick, id, ...data });
    assert.equal(error, "");
  };
  const wait = (n) => {
    for (let t = 0; t < n; t++) step(s);
  };
  const [a] = annexes(s, s.sites[5]);
  send("build", 0, { plans: a.plans, link: a.draft.link });
  wait(680);
  send("pave", 42);
  send("charter", 42);

  for (let id of [3, 23]) {
    const g = s.sites[id - 1];
    send(gateCrew(s, g).length ? "closeWhenClear" : "toggle", id);
    wait(60);
  }
  for (const id of [25, 6, 24]) {
    const h = s.sites[id - 1];
    if (road(s, h)?.cost) send("pave", id);
  }
  while (s.tick < 8240) step(s);

  assert.ok(
    [6, 24, 42].every((id) => charterReport(s, s.sites[id - 1]).active),
  );
  return s;
}
