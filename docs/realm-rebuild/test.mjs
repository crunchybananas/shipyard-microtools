import { initial, step, restore, reason } from "./build/sim.js";
import assert from "node:assert/strict";
const commands = [0, 500, 1000].map((tick, i) => ({
  tick,
  type: "home",
  x: i * 4,
  z: i * 4,
}));
function run(interval) {
  let s = initial();
  while (s.tick < 1500) {
    step(
      s,
      commands.find((c) => c.tick === s.tick),
    );
    if (s.tick % interval === 0) s = restore(JSON.stringify(s));
  }
  return s;
}
const s = run(Infinity);
assert.deepEqual(run(1), s);
assert.deepEqual(run(7), s);
assert.equal(s.homes.length, 4);
assert.ok(reason(s, 0, 0));
assert.throws(() => restore("{}"));
console.log("Replay and round trips passed");
import { wall, route } from "./build/sim.js";
let a = initial();
function order(type) {
  step(a, { type, tick: a.tick, x: 0, z: 0 });
  const start = a.tick;
  while (a.phase !== "Idle") {
    assert.ok(a.tick - start < 500);
    step(a);
    a = restore(JSON.stringify(a));
  }
}
order("wall");
assert.equal(route(a, 0, -2).length, 8);
order("weather");
assert.equal(wall(a).hp, 1);
order("weather");
assert.equal(route(a, 0, -2).length, 4);
order("cross");
order("repair");
assert.equal(route(a, 0, -2).length, 8);
console.log("Wall detour, breach and repair passed");
assert.throws(() => restore('{"version":1,"homes":[],"tick":5}'));
assert.throws(() => step(initial(), { type: "wall", tick: 1, x: 0, z: 0 }));
assert.throws(() => step(initial(), { type: "wall", tick: 0, x: 8, z: -4 }));
for (const x of [-12, 0, 12])
  for (const z of [-8, 8]) {
    a = initial();
    step(a, { type: "wall", tick: 0, x, z });
    for (let i = 0; i < 400; i++) step(a);
    assert.equal(route(a, x, z - 2).length, 8);
    order("weather");
    order("weather");
    assert.equal(route(a, x, z - 2).length, 4);
    order("repair");
    assert.equal(route(a, x, z - 2).length, 8);
  }

// Fill the whole meadow and verify every free lot supports an identical
// replay through the narrowest possible approach lanes.
for (let wx = -12; wx <= 12; wx += 4) {
  for (let wz = -8; wz <= 8; wz += 4) {
    a = initial(1);
    if (reason(a, wx, wz, "wall")) continue;
    for (let x = -12; x <= 12; x += 4)
      for (let z = -8; z <= 8; z += 4) {
        if (reason(a, x, z)) continue;
        const type = x === wx && z === wz ? "wall" : "home";
        step(a, { type, tick: a.tick, x, z });
        for (let i = 0; i < 500 && a.phase !== "Idle"; i++) step(a);
        assert.equal(a.phase, "Idle");
      }
    assert.equal(a.homes.length, 34);
    assert.equal(new Set(a.homes.map((h) => h.id)).size, 34);
    const id = wall(a).id;
    order("cross");
    assert.equal(route(a, wx, wz + 2).length, 8);
    order("weather");
    assert.equal(route(a, wx, wz + 2).length, 8);
    order("weather");
    a = restore(JSON.stringify(a));
    assert.equal(route(a, wx, wz + 2).length, 4);
    order("repair");
    assert.equal(wall(a).id, id);
    assert.equal(route(a, wx, wz - 2).length, 8);
  }
}
console.log("All 33 wall positions passed at full occupancy");
