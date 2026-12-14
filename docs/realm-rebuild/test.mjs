import { initial, step, restore, route, line, complete } from "./build/sim.js";
import assert from "node:assert/strict";
function run(interval) {
  let s = initial();
  const send = (type, data) =>
    assert.equal(step(s, { tick: s.tick, type, ...data }), "");
  const build = (kind, x, z, vertical = false, n = 1) =>
    send("build", { plans: line({ kind, x, z, vertical }, n) });
  const wait = (n) => {
    for (let i = 0; i < n; i++) {
      step(s);
      if (s.tick % interval === 0) s = restore(JSON.stringify(s));
    }
  };
  build("wall", -6, 3);
  build("gate", 0, 3);
  build("wall", 6, 3);
  assert.equal(new Set(s.workers.map((w) => w.job)).size, 3);
  build("farm", -6, 6);
  build("home", 6, 6);
  build("market", 0, 6);
  wait(900);
  assert.ok(s.sites.every(complete));
  assert.equal(s.workers.length, 5);
  assert.ok(s.coins);
  const dist = () => route(s, { x: 0, z: 2 }, [{ x: 0, z: 4 }])?.length;
  assert.equal(dist(), 2);
  const id = 4;
  send("toggle", { id });
  assert.ok(dist() > 20);
  send("weather", { id });
  assert.ok(dist() > 20);
  send("weather", { id });
  assert.equal(dist(), 2);
  send("repair", { id });
  wait(500);
  assert.ok(dist() > 20);
  send("toggle", { id });
  assert.equal(dist(), 2);
  build("wall", -9, 6, true);
  build("wall", 9, 6, true);
  build("wall", -6, 9, false, 3);
  wait(950);
  assert.ok(s.sites.every(complete));
  send("toggle", { id });
  assert.equal(dist(), undefined);
  build("home", 0, 12);
  wait(450);
  send("toggle", { id });
  wait(600);
  assert.ok(s.sites.every(complete));
  return s;
}
assert.deepEqual(run(1), run(Infinity));
assert.throws(() => restore("{}"));
console.log(
  "Parallel jobs, economy, enclosed blocks, gate, breach, repair and every-tick restoration passed",
);
// Sealed lots stay queued. Work on the mill side can still start and reopening
// the gate resumes all pending construction.
{
  const s = initial();
  function plan(kind, x, z, vertical = false) {
    assert.equal(
      step(s, {
        type: "build",
        plans: [{ kind, x, z, vertical }],
        tick: s.tick,
      }),
      "",
    );
  }
  function wait(n) {
    while (n--) step(s);
  }
  plan("gate", 0, 9);
  plan("wall", 0, 15);
  plan("wall", -3, 12, true);
  plan("wall", 3, 12, true);
  wait(800);
  assert.ok(s.sites.every(complete));
  const toggle = () =>
    assert.equal(step(s, { type: "toggle", id: 3, tick: s.tick }), "");
  toggle();
  plan("market", 0, 12);
  plan("farm", 12, 12);
  wait(700);
  assert.equal(s.sites.at(-2).work, 0);
  assert.ok(complete(s.sites.at(-1)));
  toggle();
  wait(700);
  assert.ok(s.sites.every(complete));
  console.log("Blocked lots do not starve the rest of the queue");
}
