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
import { road, mill, paved } from "./build/sim.js";
{
  const s = initial();
  const pave = () => step(s, { tick: s.tick, type: "pave", id: 2 });
  const quote = road(s, s.sites[1]);
  assert.ok(quote.cost);
  assert.match(pave(), /crowns/);
  assert.equal(s.trackVersion, 0);
  s.coins = quote.cost;
  assert.equal(pave(), "");
  assert.equal(s.coins, 0);
  assert.equal(road(s, s.sites[1]).cost, 0);
  assert.ok(Object.values(s.tracks).every((v) => v === paved));
  assert.deepEqual(restore(JSON.stringify(s)).tracks, s.tracks);
  assert.match(pave(), /complete/);
  const plain = initial();
  const trip = (world) => {
    const w = world.workers[0];
    w.x = quote.path.at(-1).x * 5;
    w.z = quote.path.at(-1).z * 5;
    step(world, {
      tick: world.tick,
      type: "build",
      plans: [{ kind: "farm", x: 12, z: 0, vertical: false }],
    });
    let ticks = 1;
    while (w.x !== mill.x * 5 || w.z !== mill.z * 5) {
      step(world);
      assert.ok(++ticks < 200);
    }
    return ticks;
  };
  assert.equal(trip(s), quote.path.length * 3);
  assert.equal(trip(plain), quote.path.length * 5);
  assert.ok(Object.keys(plain.tracks).length);
  const detour = initial();
  for (let x = 0; x <= 10; x++) detour.tracks[x + 12 * 64] = paved;
  const path = route(detour, { x: 0, z: 11 }, [{ x: 10, z: 11 }]);
  assert.equal(path.length, 12);
  assert.ok(path.some((p) => p.z === 12));
  console.log(
    "Road cost, shared paving, saved wear and faster worker detours passed",
  );
}
{
  const s = initial();
  s.grain = 0;
  step(s, {
    tick: s.tick,
    type: "build",
    plans: [
      { kind: "farm", x: 0, z: 0, vertical: false },
      { kind: "market", x: 6, z: 6, vertical: false },
    ],
  });
  const until = (check) => {
    const t = s.tick;
    while (!check()) {
      assert.ok(s.tick - t < 900);
      step(s);
    }
  };
  until(() => s.workers.some((w) => w.phase === "Hauling grain"));
  assert.equal(s.grain, 0);
  assert.equal(s.coins, 0);
  const snap = JSON.stringify(s);
  until(() => s.workers.some((w) => w.phase === "Supplying market"));
  assert.equal(s.grain, 1);
  assert.equal(s.coins, 0);
  const removed = restore(JSON.stringify(s));
  step(removed, { type: "remove", tick: removed.tick, id: 4 });
  for (let i = 0; i < 100; i++) step(removed);
  assert.equal(removed.coins, 0);
  assert.equal(removed.grain, 3);
  until(() => s.coins === 3);
  assert.equal(s.sites.find((h) => h.id === 4).output, 3);
  const replay = restore(snap);
  while (replay.tick < s.tick) step(replay);
  assert.deepEqual(replay, s);
  console.log(
    "Grain is delivered before sale, returned on cancellation and preserved mid-haul",
  );
}

{
  const s = initial();
  const assign = () =>
    step(s, { type: "assign", tick: s.tick, worker: 3, priority: "Build" });
  assert.match(assign(), /guildhall/);
  const build = (kind, x, z) =>
    step(s, {
      tick: s.tick,
      type: "build",
      plans: [{ kind, x, z, vertical: false }],
    });
  assert.equal(build("hall", 0, 0), "");
  for (let i = 0; i < 400; i++) step(s);
  assert.ok(complete(s.sites.at(-1)));
  assert.equal(assign(), "");
  assert.equal(build("home", -12, 6), "");
  assert.equal(s.workers[2].job, 4);
  assert.equal(s.workers[0].job, 0);
  assert.ok(build("hall", 6, 6));
  assert.equal(restore(JSON.stringify(s)).workers[2].priority, "Build");
  console.log("Guildhall dispatch and saved worker preferences passed");
}

// A large town keeps supplying both markets with repeated save/reload.
{
  let s = initial(185);
  const plans = [
    ["hall", 0, 0],
    ["farm", -6, 6],
    ["farm", 6, 6],
    ["farm", 12, 6],
    ["farm", -12, 6],
    ["market", 0, 6],
    ["market", 12, -6],
    ["farm", -12, -6],
    ["farm", 0, -6],
  ];
  for (let x = -18; x <= 18; x += 6) plans.push(["home", x, 12]);
  assert.equal(
    step(s, {
      type: "build",
      tick: 0,
      plans: plans.map(([kind, x, z]) => ({ kind, x, z, vertical: false })),
    }),
    "",
  );
  for (let i = 0; i < 30000; i++) {
    if (i % 200 === 0) s = restore(JSON.stringify(s));
    step(s);
  }
  assert.equal(s.workers.length, 16);
  assert.ok(s.sites.every(complete));
  assert.ok(
    s.sites.every((h) => !["farm", "market"].includes(h.kind) || h.output > 0),
  );
  assert.equal(new Set(s.workers.map((w) => w.id)).size, 16);
  console.log("16-worker guild town ran 30,000 ticks with 150 restorations");
}
