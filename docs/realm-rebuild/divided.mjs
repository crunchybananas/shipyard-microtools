import assert from "node:assert/strict";
import { morning, east, west } from "./crossroads.mjs";
import { step, isolated, reachable } from "./build/sim.js";
export function divided() {
  const s = morning();
  for (const h of [west(s), east(s)])
    assert.equal(
      step(s, { type: "closeWhenClear", id: h.id, tick: s.tick }),
      "",
    );
  for (let i = 0; i < 20; i++) step(s);
  assert.equal(
    step(s, {
      type: "build",
      plans: [{ kind: "wall", x: 6, z: 9, vertical: false }],
      tick: s.tick,
    }),
    "",
  );
  assert.equal(s.workers.length, 16);
  assert.equal(s.workers.filter((w) => isolated(s, w)).length, 9);
  assert.ok(!reachable(s, s.sites.at(-1)));
  return s;
}
