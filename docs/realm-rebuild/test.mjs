import { readMesh } from "./mesh-reader.mjs";
import { readFileSync } from "node:fs";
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
  // A returning villager changes departure times for the next harvest.
  // Keep protecting the worker on the threshold until both feet clear it.
  for (let i = 0; i < 60; i++) {
    const error = step(s, { type: "toggle", id, tick: s.tick });
    if (!error) break;
    assert.equal(error, "Wait for the crossing to clear");
    assert.equal(dist(), 2);
    if (s.tick % interval === 0) s = restore(JSON.stringify(s));
  }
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

import { enclosure, perimeter, same } from "./build/sim.js";
{
  const a = { x: -12, z: -6 },
    b = { x: 12, z: 6 };
  const s = initial();
  const { plans } = enclosure(s, a, b, { x: -15, z: 0 });
  assert.equal(plans.length, 16);
  assert.equal(plans[0].kind, "gate");
  assert.equal(plans[0].vertical, true);
  assert.equal(plans[0].x, -15);
  assert.deepEqual(perimeter(a, b), perimeter(b, a));
  const order = (type, data) =>
    assert.equal(step(s, { type, tick: s.tick, ...data }), "");
  function finish() {
    const limit = s.tick + 4000;
    while (s.sites.some((h) => !complete(h))) {
      step(s);
      assert.ok(s.tick < limit, "Construction stalled");
    }
  }
  order("build", { plans });
  finish();
  assert.equal(enclosure(s, a, b).plans.length, 0);
  const connection = () => route(s, { x: 0, z: 2 }, [{ x: 0, z: 11 }]);
  assert.ok(connection());
  order("toggle", { id: 3 });
  assert.equal(connection(), null);
  const wall = s.sites.find((h) => same(h, { x: 0, z: 9 }));
  order("fitGate", { id: wall.id });
  assert.equal(connection(), null);
  const reloaded = restore(JSON.stringify(s));
  finish();
  while (reloaded.tick < s.tick) step(reloaded);
  assert.deepEqual(reloaded, s);
  assert.equal(wall.kind, "gate");
  assert.ok(wall.open);
  assert.ok(connection());
  const next = enclosure(
    s,
    { x: -12, z: 12 },
    { x: 12, z: 18 },
    { x: 6, z: 21 },
  );
  assert.equal(next.existing.length, 5);
  assert.equal(next.plans.length, 9);
  order("build", { plans: next.plans });
  finish();
  assert.ok(connection());
  order("toggle", { id: wall.id });
  assert.equal(connection(), null);
  console.log(
    "Joined districts reused five sections, saved a gate retrofit and restored blocking",
  );
}
{
  let count = 0;
  for (let x = -18; x <= 18; x += 6)
    for (let z = -6; z <= 18; z += 6)
      for (let X = x; X <= 18; X += 6)
        for (let Z = z; Z <= 18; Z += 6) {
          const { plans } = enclosure(initial(), { x, z }, { x: X, z: Z });
          assert.equal(plans.length, 4 + 2 * ((X - x + Z - z) / 6));
          assert.equal(
            new Set(plans.map((h) => h.x + 64 * h.z)).size,
            plans.length,
          );
          assert.equal(plans.filter((h) => h.kind === "gate").length, 1);
          count++;
        }
  console.log(count, "rectangular layouts have unique perimeters");
}

import { bridgeOpen, toll } from "./build/sim.js";
{
  const s = initial();
  const order = (type, data) =>
    assert.equal(step(s, { type, tick: s.tick, ...data }), "");
  function until(done, limit = 3000) {
    while (!done() && limit-- > 0) step(s);
    assert.ok(done(), String(done));
  }
  order("build", {
    plans: enclosure(s, { x: -6, z: -6 }, { x: 6, z: 0 }).plans,
  });
  until(() => s.sites.every(complete));
  order("toggle", { id: 3 });
  assert.equal(bridgeOpen(s), false);
  order("build", {
    plans: line({ kind: "market", x: 0, z: 0, vertical: false }, 1),
  });
  until(() => s.sites.every(complete));
  const market = s.sites.at(-1);
  order("tradeRoute", { id: market.id });
  for (let i = 0; i < 180; i++) step(s);
  assert.equal(s.grain, 8);
  order("toggle", { id: 3 });
  until(() => s.workers.some((w) => w.phase === "At the tollhouse"));
  const courier = s.workers.find((w) => w.job === market.id);
  assert.deepEqual({ x: courier.x / 5, z: courier.z / 5 }, toll);
  assert.equal(s.grain, 6);
  order("toggle", { id: 3 });
  until(() => courier.blocked);
  assert.equal(courier.payment, 7);
  assert.equal(s.coins, 0);
  const copy = restore(JSON.stringify(s));
  const removed = restore(JSON.stringify(s));
  step(removed, { type: "remove", tick: removed.tick, id: market.id });
  for (const world of [copy, removed, s]) {
    assert.equal(step(world, { type: "toggle", tick: world.tick, id: 3 }), "");
    for (let i = 0; i < 400; i++) step(world);
    assert.equal(world.coins, 7);
  }
  assert.deepEqual(copy, s);
  assert.equal(market.output, 7);
  console.log(
    "River trader waits for a gate, reloads and delivers payment once even after market removal",
  );
}

{
  const s = initial();
  const seeded = initial();
  const plan = { kind: "home", x: 0, z: 0, vertical: false };
  for (const options of [
    { paint: 4 },
    { paint: -1 },
    { paint: 1.5 },
    { facing: 4 },
    { facing: null },
    { kind: "farm", paint: 1 },
  ]) {
    const bad = initial();
    assert.ok(
      step(bad, { tick: 0, type: "build", plans: [{ ...plan, ...options }] }),
    );
    assert.equal(bad.sites.length, 2);
    assert.equal(bad.seed, s.seed);
  }
  for (let paint = 0; paint < 4; paint++) {
    const lot = { ...plan, x: paint * 6 - 12, z: 6 };
    assert.equal(
      step(s, {
        type: "build",
        tick: s.tick,
        plans: [{ ...lot, paint, facing: 3 - paint }],
      }),
      "",
    );
    assert.equal(
      step(seeded, { type: "build", tick: seeded.tick, plans: [lot] }),
      "",
    );
  }
  assert.equal(s.seed, seeded.seed);
  const copy = restore(JSON.stringify(s));
  for (let i = 0; i < 920; i++) {
    step(s);
    step(copy);
  }
  assert.deepEqual(copy, s);
  assert.ok(s.sites.every(complete));
  assert.deepEqual(
    s.sites.slice(2).map((h) => [h.paint, h.facing]),
    [
      [0, 3],
      [1, 2],
      [2, 1],
      [3, 0],
    ],
  );
  console.log(
    "Cottage selection and orientation survive replay without shifting subsequent seed draws",
  );
}

{
  const s = initial();
  const order = (type, data) => step(s, { type, ...data, tick: s.tick });
  const { plans } = enclosure(s, { x: 0, z: 12 }, { x: 0, z: 12 });
  assert.equal(
    order("build", {
      plans: [...plans, { kind: "gate", x: 6, z: 3, vertical: false }],
    }),
    "",
  );
  for (let i = 0; i < 1400; i++) step(s);
  assert.ok(s.sites.every(complete));
  const [stranded, far, near] = s.workers;
  // An earlier crossing left the first worker inside the sealed district.
  for (const w of s.workers)
    Object.assign(w, { phase: "Idle", time: 0, path: [] });
  Object.assign(stranded, { x: 0, z: 70 });
  Object.assign(far, { x: -20, z: 0 });
  Object.assign(near, { x: 30, z: 10 });
  assert.equal(order("toggle", { id: 3 }), "");
  assert.equal(route(s, { x: 0, z: 14 }, [{ x: 6, z: 4 }]), null);
  const gate = s.sites.at(-1);
  assert.equal(order("cross", { id: gate.id }), "");
  assert.equal(near.job, gate.id);
  assert.equal(far.job, 0);
  const resume = restore(JSON.stringify(s));
  for (let i = 0; i < 14; i++) {
    step(s);
    step(resume);
  }
  assert.deepEqual(s, resume);
  assert.deepEqual([near.x, near.z, near.job], [30, 20, 0]);
  assert.equal(order("cross", { id: gate.id }), "");
  const returning = restore(JSON.stringify(s));
  for (let i = 0; i < 14; i++) {
    step(s);
    step(returning);
  }
  assert.deepEqual(returning, s);
  assert.deepEqual([near.x, near.z, near.job], [30, 10, 0]);
  console.log(
    "Cross picks a reachable worker, takes the nearer approach and reloads in either direction",
  );
}

{
  const s = initial();
  const build = (plans) =>
    assert.equal(step(s, { type: "build", plans, tick: s.tick }), "");
  const advance = (state, n) => {
    while (n-- > 0) step(state);
  };
  const toggle = (state) =>
    assert.equal(step(state, { type: "toggle", id: 3, tick: state.tick }), "");
  build(enclosure(s, { x: 0, z: 12 }, { x: 0, z: 12 }, { x: 0, z: 9 }).plans);
  advance(s, 1500);
  build([{ kind: "market", x: 0, z: 12, vertical: false }]);
  const market = s.sites.at(-1);
  for (let i = 0; i < 900 && !s.workers.some((w) => w.cargo === 2); i++)
    step(s);
  const carrier = s.workers.find((w) => w.cargo === 2);
  assert.ok(carrier);
  assert.equal(s.grain, 6);
  advance(s, 13);
  toggle(s);
  const copy = restore(JSON.stringify(s));
  for (const state of [s, copy]) {
    advance(state, 230);
    assert.equal(
      state.grain,
      8,
      "Blocked courier must bring grain back to the reachable mill",
    );
    assert.equal(state.coins, 0);
    assert.equal(
      state.workers.some((w) => w.cargo || w.job === market.id),
      false,
    );
    toggle(state);
    for (let i = 0; i < 900 && !state.coins; i++) step(state);
    assert.equal(state.grain, 6);
    assert.equal(state.coins, 3);
  }
  assert.deepEqual(copy, s);
  console.log(
    "A gate closed during outward market delivery releases the courier and returns grain exactly once",
  );
}
{
  const s = initial();
  const build = (plans) =>
    assert.equal(step(s, { type: "build", plans, tick: s.tick }), "");
  const advance = (state, n) => {
    while (n-- > 0) step(state);
  };
  const order = (state, type, id) =>
    step(state, { type, id, tick: state.tick });
  build(enclosure(s, { x: 0, z: 12 }, { x: 0, z: 12 }, { x: 0, z: 9 }).plans);
  advance(s, 1300);
  build([{ kind: "market", x: 0, z: 12, vertical: false }]);
  const market = s.sites.at(-1);
  for (let i = 0; i < 900 && !complete(market); i++) step(s);
  let closed = 0,
    occupied = 0;
  for (const river of [true, false]) {
    const base = restore(JSON.stringify(s));
    if (river) assert.equal(order(base, "tradeRoute", market.id), "");
    for (let i = 0; i < 1400 && !base.coins; i++) {
      const state = restore(JSON.stringify(base));
      step(base);
      const result = order(state, "toggle", 3);
      if (result) {
        assert.match(result, /crossing to clear/);
        occupied++;
        continue;
      }
      closed++;
      advance(state, 180);
      const total = (state) =>
        state.grain +
        state.workers.reduce(
          (sum, w) => sum + w.cargo + (w.payment ? 2 : 0),
          0,
        ) +
        (state.coins / (river ? 7 : 3)) * 2;
      assert.equal(total(state), 8);
      const copy = restore(JSON.stringify(state));
      for (const a of [state, copy]) {
        assert.equal(order(a, "toggle", 3), "");
        for (let n = 0; n < 1300 && a.coins === 0; n++) step(a);
        assert.equal(a.coins, river ? 7 : 3);
        assert.equal(total(a), 8);
      }
      assert.deepEqual(copy, state);
    }
    assert.equal(base.coins, river ? 7 : 3);
  }
  assert.ok(closed > 800 && occupied > 10);
  console.log(
    `Gate timing sweep passed for ${closed} closures and ${occupied} occupied crossings`,
  );
}

import { daylight, localTick, lamps } from "./build/lighting.js";
{
  const s = initial();
  const n = lamps(s).length;
  assert.equal(localTick(0), 11100);
  assert.equal(localTick(17700), 0);
  for (let tick = 0; tick < 28800; tick += 5) {
    const sky = daylight(tick, 0);
    assert.deepEqual(sky, daylight(tick + 28800, 0));
    assert.ok(Math.abs(Math.hypot(...sky.dir) - 1) < 1e-9);
    assert.ok(sky.dir[1] > 0 && Math.hypot(sky.dir[0], sky.dir[2]) > 0.1);
  }
  for (const look of [1, 2, 3])
    assert.deepEqual(daylight(23, look), daylight(15000, look));
  assert.equal(
    step(s, {
      type: "build",
      tick: 0,
      plans: [{ kind: "home", x: 0, z: 0, vertical: false, facing: 1 }],
    }),
    "",
  );
  assert.equal(lamps(s).length, n);
  for (let i = 0; i < 500; i++) step(s);
  assert.equal(lamps(s).length, n + 1);
  const lamp = lamps(s).at(-1);
  assert.ok(lamp.x < -2 && Math.abs(lamp.z - 0.56) < 0.001);
  const copy = restore(JSON.stringify(s));
  assert.deepEqual(lamps(copy), lamps(s));
  assert.deepEqual(daylight(copy.tick, 0), daylight(s.tick, 0));
  assert.equal(step(s, { type: "remove", tick: s.tick, id: 3 }), "");
  assert.equal(lamps(s).length, n);
  console.log(
    "Clock wraps, sun vectors, light overrides and restored porch lights passed",
  );
}
import {
  standing,
  room,
  dyes,
  Crowd,
  walkPose,
  features,
} from "./build/crowd.js";
{
  const s = initial();
  s.workers = Array.from({ length: 24 }, (_, i) => ({
    ...s.workers[0],
    id: i + 1,
    x: mill.x * 5,
    z: mill.z * 5,
  }));
  const saved = JSON.stringify(s);
  const positions = standing(s);
  assert.equal(new Set(dyes).size, 24);
  for (const [i, p] of positions.entries()) {
    assert.ok(room(s, p.x, p.z));
    for (const q of positions.slice(0, i))
      assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 0.62);
  }
  const crowd = new Crowd();
  assert.deepEqual(crowd.update(s, 17), positions);
  assert.deepEqual(crowd.update(restore(saved), 17), positions);
  assert.equal(JSON.stringify(s), saved);
  console.log(
    "Twenty-four mill visitors have distinct positions and coats without mutating the saved town",
  );
}

// Pickups reserve material, and cancellations cannot mint a second load.
{
  const send = (s, type, data) =>
    assert.equal(step(s, { tick: s.tick, type, ...data }), "");
  const wait = (s, n) => {
    for (let i = 0; i < n; i++) step(s);
  };
  const yard = initial();
  send(yard, "build", {
    plans: line({ kind: "wood", vertical: false, x: 0, z: 0 }, 1),
  });
  wait(yard, 300);
  assert.equal(yard.sites[2].stock, 3);
  const wall = line({ kind: "wall", x: -6, z: 3, vertical: false }, 3);
  const run = (s, n, save) => {
    send(s, "build", { plans: wall });
    let done = 0;
    for (let i = 0; i < n; i++) {
      if (!done && s.sites.every(complete)) done = i;
      if (save) s = restore(JSON.stringify(s));
      step(s);
    }
    return { s, done };
  };
  const full = run(structuredClone(yard), 650, false);
  assert.deepEqual(full, run(structuredClone(yard), 650, true));
  assert.equal(full.s.sites[2].output, 6);
  assert.equal(full.s.sites[2].stock, 3);
  const empty = structuredClone(yard);
  empty.sites[2].stock = 0;
  const fromMill = run(empty, 650, false);
  assert.ok(full.done > 0 && full.done < fromMill.done);
  const reserved = run(structuredClone(yard), 0, false).s;
  assert.ok(reserved.workers.every((w) => w.source === 3));
  const oversold = structuredClone(reserved);
  oversold.sites[2].stock = 2;
  assert.throws(() => restore(JSON.stringify(oversold)), /stock/);
  send(reserved, "remove", { id: 3 });
  assert.ok(reserved.workers.every((w) => !w.source));
  wait(reserved, 500);
  assert.ok(reserved.sites.every(complete));
  for (let t = 0; t < 85; t++) {
    const s = structuredClone(yard);
    send(s, "build", { plans: wall.slice(0, 1) });
    wait(s, t);
    const used = Number(s.workers[0].phase === "Building");
    send(s, "remove", { id: 4 });
    const r = restore(JSON.stringify(s));
    wait(r, 200);
    assert.equal(r.sites[0].stock + r.sites[2].stock + used, 3);
    assert.ok(r.workers.every((w) => !w.timber && !w.source));
  }
  const old = initial();
  send(old, "build", { plans: wall });
  wait(old, 82);
  for (const w of old.workers) {
    delete w.source;
    delete w.timber;
  }
  for (const h of old.sites) delete h.stock;
  const migrated = restore(JSON.stringify(old));
  assert.ok(migrated.workers.some((w) => w.timber === 1));
  wait(migrated, 350);
  assert.ok(migrated.sites.every(complete));
  console.log(
    "Three sections supplied in",
    full.done,
    "ticks from the yard vs",
    fromMill.done,
    "from the mill. Every-tick saves, 85 cancellations, removal and old saves passed",
  );
}

{
  const s = initial();
  const order = (type, data) =>
    assert.equal(step(s, { tick: s.tick, type, ...data }), "");
  const wait = (n) => {
    for (let i = 0; i < n; i++) step(s);
  };
  order("build", {
    plans: enclosure(s, { x: 0, z: 6 }, { x: 0, z: 6 }, { x: 0, z: 3 }).plans,
  });
  wait(650);
  order("build", {
    plans: line({ kind: "wood", x: 0, z: 0, vertical: false }, 1),
  });
  wait(400);
  order("build", {
    plans: line({ kind: "home", x: 0, z: 6, vertical: false }, 1),
  });
  assert.equal(s.workers[0].source, 7);
  for (let i = 0; i < 80 && !s.workers[0].timber; i++) wait(1);
  assert.equal(s.workers[0].timber, 1);
  order("toggle", { id: 3 });
  wait(140);
  assert.equal(s.sites[0].stock, 1);
  assert.equal(s.sites.at(-1).work, 0);
  order("toggle", { id: 3 });
  const saved = restore(JSON.stringify(s));
  wait(310);
  for (let i = 0; i < 310; i++) step(saved);
  assert.deepEqual(s, saved);
  assert.ok(s.sites.every(complete));
  assert.equal(s.sites[0].stock + s.sites[6].stock, 2);
  console.log(
    "Closed gate returned a bundle, reopening dispatched the delayed builder after reload",
  );
}

// Recover each ankle from the same two joint transforms as the vertex shader.
assert.equal(features.length, dyes.length);
for (const pace of [0, 0.25, 0.75, 1]) {
  for (let i = 0; i < 360; i++) {
    const pose = walkPose((i * Math.PI) / 180, pace);
    assert.equal(Math.min(pose.left.high, pose.right.high), 0);
    for (const leg of [pose.left, pose.right]) {
      const z =
        -0.266 * Math.sin(leg.hip) - 0.224 * Math.sin(leg.hip + leg.knee);
      const y =
        0.49 +
        pose.lift -
        0.266 * Math.cos(leg.hip) -
        0.224 * Math.cos(leg.hip + leg.knee);
      assert.ok(Math.abs(z - leg.z) < 1e-6 && Math.abs(y - leg.high) < 1e-6);
    }
  }
}
console.log(
  "Checked 1,440 poses for a grounded foot and matching ankle targets",
);

import {
  planting,
  plotRays,
  revealPlots,
  woodland,
  floorSize,
} from "./build/flora.js";
import { crags, bareRock } from "./build/crags.js";
import { groundAt, height, skyline } from "./build/terrain.js";
{
  let count = 0,
    exposed = 0;
  crags(groundAt, (a, b, c) => {
    for (const [x, y, z] of [a, b, c]) {
      assert.ok(x > 16 && x < 72 && z > -60 && z < 4);
      assert.ok(skyline(x, z) >= y - 1e-5);
      if (y > groundAt(x, z) + 0.6) exposed++;
    }
    count++;
  });
  assert.ok(exposed > 1000 && count < 30000);
  console.log(count, "river cliff triangles checked against camera clearance");
  const forest = planting();
  assert.deepEqual(forest, planting());
  const shade = woodland(forest);
  assert.deepEqual(shade, woodland(planting()));
  const cover = (x, z) =>
    2 *
    ((floorSize / 2 + Math.floor(4 * z)) * floorSize +
      floorSize / 2 +
      Math.floor(4 * x));
  const center = cover(0, 6);
  assert.equal(shade[center] + shade[center + 1], 0);
  for (const stand of forest) {
    if (!stand.ground) {
      const { start, kind } = stand.spray;
      assert.ok(start > 0 && start % 3 === 0);
      const count = stand.vertices.length / 9 - start;
      assert.ok(count > 0 && count % 6 === 0);
      for (let v = start * 9; v < stand.vertices.length; v += 54) {
        const pos = (k) => stand.vertices.slice(v + 9 * k, v + 9 * k + 3);
        assert.deepEqual(pos(0), pos(3));
        assert.deepEqual(pos(2), pos(4));
      }
      if (stand.name === "alpine") continue;
      for (let i = 0; i < stand.roots.length; i += 8) {
        const n = cover(stand.roots[i], stand.roots[i + 2]);
        assert.ok(shade[n] > 215);
        if (kind === 2) assert.ok(shade[n + 1] > 215);
      }
    } else if (["bracken", "heather"].includes(stand.name)) {
      for (let i = 0; i < stand.roots.length; i += 8) {
        const x = stand.roots[i],
          z = stand.roots[i + 2];
        assert.ok(Math.abs(x) >= 23.5 || Math.abs(z - 6) >= 17.5);
        assert.ok(
          z >= -10 || z <= -40 || Math.abs(x + 16) >= (z < -27 ? 9 : 3),
        );
      }
    }
  }
  let templates = 0,
    placed = 0;
  for (const { vertices, roots, ground } of forest) {
    assert.ok(vertices.length && vertices.length % 27 === 0);
    assert.ok(roots.length && roots.length % 8 === 0);
    assert.ok(vertices.every(Number.isFinite) && roots.every(Number.isFinite));
    templates += vertices.length / 27;
    for (let i = 0; i < vertices.length; i += 9) {
      assert.ok(
        Math.abs(
          1 - Math.hypot(vertices[i + 3], vertices[i + 4], vertices[i + 5]),
        ) < 1e-5,
      );
    }
    for (let i = 0; i < roots.length; i += 8) {
      const [x, y, z, size, c, d] = roots.slice(i, i + 6);
      placed++;
      assert.equal(y, groundAt(x, z));
      assert.ok(size > 0 && Math.abs(c * c + d * d - 1) < 1e-5);
      if (!ground) {
        assert.ok(!bareRock(x, z));
        assert.ok(
          Math.abs(x) >= 23 || Math.abs(z - 6) >= 17,
          "Keep the settlement clear",
        );
        assert.ok(
          z <= -40 || z >= -10 || Math.abs(x + 16) >= (z < -27 ? 9 : 3),
          "Leave the toll bridge clear",
        );
      }
    }
  }
  assert.ok(templates < 20000 && placed > 10000);
  console.log(
    "Verified",
    placed,
    "deterministic roots with",
    templates,
    "source triangles",
  );
}

for (let x = -22; x <= 22; x++)
  for (let z = -10; z <= 22; z++) assert.equal(height(x, z), 0);
for (let x = -21; x <= -11; x++)
  for (let z = -38; z <= -33; z++) assert.ok(groundAt(x, z) <= 0.180001);
for (let x = -60; x <= 60; x++)
  assert.ok(groundAt(x, -24 - 5 * Math.sin(x * 0.12)) < -0.55);
console.log("Meadow, bridge landing and river channel elevations passed");

import { Trace, commission, closed, posts } from "./build/trace.js";
import { accessLoss, reason, reachable } from "./build/sim.js";
{
  const state = initial();
  let paths = 0;
  for (const a of posts)
    for (const b of posts) {
      if (same(a, b)) continue;
      const t = new Trace();
      assert.equal(t.tap(state, a), "");
      assert.equal(t.tap(state, b), "");
      const plans = commission(t.draft);
      assert.equal(
        plans.length,
        (Math.abs(a.x - b.x) + Math.abs(a.z - b.z)) / 6,
      );
      assert.ok(plans.every((p) => !reason(state, p)));
      for (let k = 0; k < plans.length; k++) {
        const left = t.draft.nodes[k],
          right = t.draft.nodes[k + 1];
        assert.equal(plans[k].x, (left.x + right.x) / 2);
        assert.equal(plans[k].z, (left.z + right.z) / 2);
        assert.equal(plans[k].vertical, left.x === right.x);
      }
      t.undo();
      assert.equal(t.draft.sections.length, 0);
      t.undo();
      assert.equal(t.canUndo, false);
      paths++;
    }
  assert.equal(paths, 2256);
  const ring = [
    [-9, -9],
    [3, -9],
    [3, -3],
    [9, -3],
    [9, 3],
    [-9, 3],
    [-9, -9],
  ];
  const t = new Trace();
  const tap = (x, z) => assert.equal(t.tap(state, { x, z }), "");
  assert.match(t.tap(state, { x: 27, z: 0 }), /meadow/);
  tap(-9, -9);
  tap(3, -9);
  assert.match(t.tap(state, { x: -3, z: -9 }), /crosses/);
  t.undo();
  t.undo();
  for (const p of ring) tap(...p);
  assert.equal(closed(t.draft), true);
  assert.equal(t.gates, true);
  const auto = commission(t.draft);
  assert.equal(auto.filter((p) => p.kind === "gate").length, 1);
  assert.equal(auto.length, 10);
  tap(0, 3);
  const sealed = commission(t.draft);
  const snapshot = structuredClone(state);
  const loss = accessLoss(state, sealed);
  assert.deepEqual(loss, { lots: 30, bridge: true });
  assert.deepEqual(state, snapshot);
  t.undo();
  assert.deepEqual(commission(t.draft), auto);
  tap(-6, -9);
  const paired = commission(t.draft);
  assert.deepEqual(accessLoss(state, paired), { lots: 0, bridge: false });
  const send = (s, type, data) =>
    assert.equal(step(s, { type, tick: s.tick, ...data }), "");
  const untilDone = (s) => {
    const end = s.tick + 2500;
    while (s.tick < end && s.sites.some((h) => !complete(h))) step(s);
    assert.ok(s.sites.every(complete));
  };
  send(state, "build", { plans: paired });
  for (let i = 0; i < 220; i++) step(state);
  const saved = restore(JSON.stringify(state));
  untilDone(state);
  untilDone(saved);
  assert.deepEqual(saved, state);
  const [one, two] = state.sites.filter((h) => h.kind === "gate");
  send(state, "toggle", { id: one.id });
  assert.ok(bridgeOpen(state));
  send(state, "toggle", { id: two.id });
  assert.equal(bridgeOpen(state), false);
  let cut = 0;
  for (let x = -18; x <= 18; x += 6)
    for (let z = -6; z <= 18; z += 6)
      if (!reachable(state, { kind: "home", x, z, vertical: false })) cut++;
  assert.equal(cut, loss.lots);
  const target = state.sites.find((a) => a.kind === "wall" && a.z === 3);
  send(state, "weather", { id: target.id });
  assert.ok(!bridgeOpen(state));
  send(state, "weather", { id: target.id });
  assert.ok(bridgeOpen(state));
  const breached = restore(JSON.stringify(state));
  assert.ok(bridgeOpen(breached));
  send(breached, "repair", { id: target.id });
  untilDone(breached);
  assert.ok(!bridgeOpen(breached));
  send(breached, "toggle", { id: one.id });
  assert.ok(bridgeOpen(breached));
  const add = new Trace();
  for (const [x, z] of [
    [-9, 3],
    [9, 3],
    [9, 9],
  ])
    assert.equal(add.tap(breached, { x, z }), "");
  assert.equal(commission(add.draft).length, 1);
  add.gates = true;
  assert.match(add.tap(breached, { x: 0, z: 3 }), /Existing section/);
  send(breached, "build", { plans: commission(add.draft) });
  untilDone(breached);
  assert.equal(breached.sites.length, 13);
  console.log(
    "2,256 post pairs passed. Forecast matched two closed gates, saved breach, repair and extension",
  );
}

// Stone is credited at the mill, held for one job, then consumed on site.
{
  const send = (s, type, data) =>
    assert.equal(step(s, { tick: s.tick, type, ...data }), "");
  const advance = (s, n) => {
    while (n-- > 0) step(s);
  };
  const until = (s, done) => {
    for (let i = 0; i < 1500 && !done(); i++) step(s);
    assert.ok(done());
  };
  const copy = (s) => restore(JSON.stringify(s));
  const plan = (kind, x, z) => ({ kind, x, z, vertical: false });
  const old = initial();
  delete old.stone;
  for (const w of old.workers) delete w.stone;
  assert.deepEqual(copy(old), initial());
  const s = initial();
  send(s, "build", {
    plans: [
      plan("quarry", 0, 0),
      plan("gate", 0, 3),
      plan("wall", 6, 3),
      plan("wall", -6, 3),
    ],
  });
  until(s, () => s.workers.some((w) => w.phase === "Hauling stone"));
  assert.equal(s.stone, 0);
  const lostQuarry = copy(s);
  send(lostQuarry, "remove", { id: 3 });
  advance(lostQuarry, 400);
  assert.equal(lostQuarry.stone, 1);
  advance(s, 2500);
  assert.equal(s.stone, 8);
  assert.equal(s.sites[2].output, 8);
  send(s, "remove", { id: 3 });
  const base = copy(s);
  send(s, "toggle", { id: 4 });
  for (const id of [4, 5, 6]) send(s, "masonry", { id });
  assert.equal(s.stone, 5);
  let replay = copy(s);
  const stages = new Set();
  for (let t = 0; t < 260; t++) {
    for (const h of s.sites) if (h.upgrade) stages.add(h.upgrade);
    step(s);
    step(replay);
    replay = copy(replay);
    assert.deepEqual(replay, s);
  }
  assert.deepEqual([...stages], ["reserved", "carried", "fitting"]);
  assert.ok(s.sites.slice(2).every((h) => h.masonry && h.hp === 3));
  const dist = (s) => route(s, { x: 0, z: 2 }, [{ x: 0, z: 4 }])?.length;
  for (let i = 0; i < 3; i++) {
    assert.ok(dist(s) > 20);
    send(s, "weather", { id: 4 });
  }
  assert.equal(dist(s), 2);
  const restored = copy(s);
  assert.equal(dist(restored), 2);
  send(restored, "repair", { id: 4 });
  advance(restored, 300);
  assert.equal(restored.sites[2].hp, 3);
  assert.ok(dist(restored) > 20);
  send(restored, "toggle", { id: 4 });
  assert.equal(dist(restored), 2);
  send(restored, "fitGate", { id: 5 });
  advance(restored, 300);
  assert.equal(restored.sites[3].kind, "gate");
  assert.equal(restored.sites[3].hp, 3);
  assert.equal(restored.stone, 5);
  for (let t = 0; t <= 180; t++) {
    const v = copy(base);
    send(v, "masonry", { id: 5 });
    advance(v, t);
    const used = v.sites[3].upgrade === "fitting" || v.sites[3].masonry;
    send(v, "remove", { id: 5 });
    const after = copy(v);
    advance(after, 300);
    assert.equal(after.stone, used ? 7 : 8);
  }
  const pocket = initial();
  send(pocket, "build", {
    plans: enclosure(pocket, { x: 0, z: 12 }, { x: 0, z: 12 }, { x: 0, z: 9 })
      .plans,
  });
  advance(pocket, 1300);
  send(pocket, "build", { plans: [plan("quarry", 0, 12)] });
  until(pocket, () => pocket.workers.some((w) => w.phase === "Hauling stone"));
  // The builder walks home through the gate just before the carrier.
  const { previewGate } = await import("./build/sim.js");
  const threshold = previewGate(pocket, pocket.sites[2]);
  until(pocket, () => !threshold.busy());
  assert.ok(
    pocket.workers.some((w) => w.phase === "Hauling stone" && w.z > 50),
  );
  send(pocket, "toggle", { id: 3 });
  advance(pocket, 300);
  assert.equal(pocket.stone, 0);
  const resumed = copy(pocket);
  assert.equal(resumed.workers.filter((w) => w.stone).length, 1);
  send(resumed, "toggle", { id: 3 });
  advance(resumed, 150);
  assert.equal(resumed.stone, 1);
  const court = initial();
  send(court, "build", {
    plans: enclosure(court, { x: 0, z: 6 }, { x: 0, z: 18 }, { x: 0, z: 3 })
      .plans,
  });
  advance(court, 2000);
  send(court, "build", { plans: [plan("wall", 0, 15), plan("quarry", -6, 0)] });
  advance(court, 3000);
  send(court, "remove", { id: court.sites.at(-1).id });
  const id = court.sites.at(-1).id;
  send(court, "masonry", { id });
  until(court, () => court.workers.some((w) => w.phase === "Carrying stone"));
  const invalid = copy(court);
  invalid.workers.push({
    ...invalid.workers.find((w) => w.stone),
    id: invalid.workers.length + 1,
  });
  assert.throws(() => copy(invalid), /Invalid masonry job/);
  advance(court, 9);
  send(court, "toggle", { id: 3 });
  until(court, () => court.workers.some((w) => w.phase === "Restocking stone"));
  const delayed = copy(court);
  advance(delayed, 250);
  assert.equal(delayed.sites.at(-1).upgrade, "reserved");
  assert.equal(delayed.stone, 7);
  assert.ok(delayed.workers.every((w) => !w.stone));
  send(delayed, "toggle", { id: 3 });
  advance(delayed, 300);
  assert.equal(delayed.sites.at(-1).hp, 3);
  assert.equal(delayed.stone, 7);
  console.log(
    "Stone delivery, stranded load, three masons, breached gate, conversion and 181 cancellation timings passed",
  );
}

import { lookouts } from "./build/trace.js";
{
  // Every combination of the four sections sharing one post.
  for (let mask = 1; mask < 16; mask++) {
    const s = initial();
    const plans = [
      [0, 3],
      [6, 3],
      [3, 0],
      [3, 6],
    ].flatMap(([x, z], i) =>
      mask & (1 << i) ? [{ kind: "wall", x, z, vertical: i >= 2 }] : [],
    );
    assert.equal(step(s, { type: "build", tick: 0, plans }), "");
    assert.deepEqual(lookouts(s), []);
    for (let i = 0; i < 800; i++) step(s);
    assert.ok(s.sites.every(complete));
    const joint = !!(mask & 3 && mask & 12);
    const expected = joint ? [{ x: 3, z: 3, courses: 8, stone: false }] : [];
    assert.deepEqual(lookouts(s), expected);
    const send = (type) =>
      assert.equal(step(s, { type, tick: s.tick, id: 3 }), "");
    send("weather");
    send("weather");
    assert.deepEqual(lookouts(restore(JSON.stringify(s))), expected);
    send("fitGate");
    assert.deepEqual(lookouts(s), expected);
    for (let i = 0; i < 400; i++) step(s);
    assert.deepEqual(
      lookouts(s),
      joint ? [{ ...expected[0], courses: 17 }] : [],
    );
    send("remove");
    const remaining = mask & (mask - 1);
    assert.deepEqual(
      lookouts(s),
      remaining & 3 && remaining & 12 ? expected : [],
    );
  }
  console.log(
    "All 15 arrangements at a shared post retained correct towers through breach, conversion and removal",
  );
}

import { structure } from "./build/picking.js";
{
  const s = initial();
  const plans = [
    { kind: "wall", x: 0, z: 3, vertical: false },
    { kind: "wall", x: 3, z: 6, vertical: true },
  ];
  assert.equal(step(s, { type: "build", plans, tick: 0 }), "");
  for (let i = 0; i < 400; i++) step(s);
  const select = (eye, d) => structure(s, { eye, d });
  assert.equal(select([3, 4, 12], [0, 0, -1]), 4);
  assert.equal(select([-3, 4, 3], [1, 0, 0]), 3);
  assert.equal(select([3, 4, 12], [0, 0, 1]), 0);
  assert.equal(select([3.01, 10, 3.54], [0, -1, 0]), 4);
  assert.equal(select([2.58, 10, 3], [0, -1, 0]), 3);
  assert.equal(select([-3, 7, 3], [1, 0, 0]), 0);
  for (let i = -100; i <= 100; i++) {
    assert.equal(select([3, 4, 12], [0, i / 2000, -1]), 4);
    assert.equal(select([-3, 4, 3], [1, i / 2000, 0]), 3);
  }
  console.log(
    "Picked both sides of a turret across the horizon, from above and parallel to the ground",
  );
}

import {
  channel,
  riverWindow,
  waterLevel,
  riverReach,
} from "./build/terrain.js";
{
  let visible = 0,
    skipped = 0,
    clipped = 0,
    tested = 0;
  // Sample the actual wet ground independently of the reflection mesh.
  const wet = [];
  for (let x = -riverReach; x <= riverReach; x += 0.5)
    for (let z = -38; z <= -10; z += 0.5) {
      if (groundAt(x, z) >= waterLevel) continue;
      const patch =
        channel[Math.min(channel.length - 1, Math.floor((x + riverReach) / 4))];
      const f = (x - patch[0][0]) / 4;
      const low = patch[0][2] * (1 - f) + patch[3][2] * f;
      const high = patch[1][2] * (1 - f) + patch[2][2] * f;
      assert.ok(z > low && z < high);
      wet.push([x, z]);
    }
  for (const aspect of [390 / 844, 16 / 9])
    for (const pitch of [0.16, 0.52, 1.38])
      for (const dist of [6, 15, 43, 80])
        for (let n = 0; n < 24; n++) {
          const yaw = (Math.PI * n) / 12,
            c = Math.cos(yaw),
            s = Math.sin(yaw),
            p = Math.sin(pitch),
            q = Math.cos(pitch);
          const targetZ = n % 3 === 0 ? 10 : n % 3 === 1 ? -18 : -31;
          const eye = [
            -13 + dist * s * q,
            1.85 + dist * p,
            targetZ + dist * c * q,
          ];
          const near = Math.min(6, dist * 0.22);
          const box = riverWindow(
            {
              eye,
              R: [c, 0, -s],
              U: [-p * s, q, -p * c],
              F: [-q * s, -p, -q * c],
            },
            aspect,
            near,
          );
          if (!box) skipped++;
          else if (box[0] > 0 || box[1] > 0 || box[2] < 1 || box[3] < 1)
            clipped++;
          tested++;
          for (const [x, z] of wet) {
            const forward = s * (x - eye[0]) + c * (z - eye[2]),
              dy = waterLevel - eye[1];
            const depth = -q * forward - p * dy;
            if (depth < near) continue;
            const u =
              0.5 +
              (1.05 * (c * (x - eye[0]) - s * (z - eye[2]))) / (depth * aspect);
            const v = 0.5 + (1.05 * (q * dy - p * forward)) / depth;
            if (u < 0 || u > 1 || v < 0 || v > 1) continue;
            assert.ok(
              box && u >= box[0] && u <= box[2] && v >= box[1] && v <= box[3],
            );
            visible++;
          }
        }
  assert.ok(visible > 100000 && skipped > 0 && clipped > 0);
  console.log(
    "River samples",
    visible,
    "in",
    tested,
    "views, reflection skipped",
    skipped,
    "cropped",
    clipped,
  );
}

import { focusHeight, deck as bridgeDeck } from "./build/terrain.js";
{
  assert.equal(focusHeight(-16, -34, 6.8), bridgeDeck(-34));
  assert.equal(focusHeight(-16, -21, 6.8), bridgeDeck(-21));
  assert.equal(focusHeight(-16, -29, 32), 3);
  const s = initial();
  const send = (s, type, data) =>
    assert.equal(step(s, { type, tick: s.tick, ...data }), "");
  send(s, "build", {
    plans: [
      [-12, -6],
      [-12, 0],
      [0, -6],
    ].map(([x, z]) => ({ x, z, kind: "market", vertical: false })),
  });
  const at = (w) => w.phase === "At the tollhouse";
  const waiting = (w) => w.phase === "Waiting for scales";
  const copy = (s) => restore(JSON.stringify(s));
  let queued;
  const paid = [];
  for (let i = 0; i < 800; i++) {
    const h = s.sites.find(
      (h) => h.kind === "market" && complete(h) && !h.exporting,
    );
    if (h) send(s, "tradeRoute", { id: h.id });
    else step(s);
    const served = s.workers.filter(at);
    assert.ok(served.length <= 1);
    if (served.length && served[0].time === 0) paid.push(served[0].job);
    if (!queued && served.length && s.workers.some(waiting)) queued = copy(s);
    if (s.coins === 21) break;
  }
  assert.deepEqual(paid, [3, 4, 5]);
  assert.deepEqual(
    s.freight.map((f) => f.bread),
    [false, false, false],
  );
  assert.equal(s.coins, 21);
  assert.ok(queued);
  let replay = copy(queued);
  while (replay.tick < s.tick) {
    step(replay);
    replay = copy(replay);
  }
  assert.deepEqual(replay, s);
  for (const cancel of [at, waiting]) {
    const world = copy(queued);
    send(world, "remove", { id: world.workers.find(cancel).job });
    for (let n = 0; n < 900 && world.coins < 14; n++) step(world);
    assert.equal(world.coins, 14);
    assert.equal(
      world.grain +
        world.workers.reduce(
          (a, w) => a + w.cargo + Number(!!w.payment) * 2,
          0,
        ),
      4,
    );
    assert.ok(world.workers.every((w) => !waiting(w)));
  }
  // Three arrivals on the same tick use stable worker IDs as the tie breaker.
  const sameTick = copy(queued);
  for (const w of sameTick.workers)
    Object.assign(w, {
      phase: "Crossing river",
      x: -80,
      z: -165,
      cargo: 2,
      time: 0,
      payment: 0,
      path: [],
      revision: -1,
    });
  const order = [];
  for (let i = 0; i < 130; i++) {
    step(sameTick);
    const served = sameTick.workers.filter(at);
    assert.ok(served.length <= 1);
    if (served.length && !served[0].time) order.push(served[0].id);
  }
  assert.deepEqual(order, [1, 2, 3]);
  console.log(
    "Toll queue, tie break, mid-exchange replay, active and waiting cancellation and deck focus passed",
  );
}

{
  const s = initial();
  const send = (s, type, data) =>
    assert.equal(step(s, { type, tick: s.tick, ...data }), "");
  const schedule = (id, schedule) => send(s, "schedule", { id, schedule });
  const inspect = (id) => s.sites.find((h) => h.id === id);
  const advance = (s, ticks) => {
    while (ticks-- > 0) step(s);
  };
  send(
    s,
    "build",
    enclosure(s, { x: 0, z: 12 }, { x: 0, z: 12 }, { x: 0, z: 9 }),
  );
  advance(s, 1400);
  send(s, "build", {
    plans: [
      [-12, 6],
      [12, 6],
      [-12, 0],
      [6, 12],
      [12, 12],
      [0, 12],
      [-6, 0],
    ].map(([x, z]) => ({ x, z, kind: "home", vertical: false })),
  });
  assert.deepEqual(
    s.workers.map((w) => w.job),
    [7, 8, 9],
  );
  assert.equal(
    step(s, { type: "schedule", tick: s.tick, id: 7, schedule: "Hold" }),
    "Crew already assigned",
  );
  schedule(10, "Hold");
  schedule(11, "Next");
  schedule(12, "Next");
  assert.equal(inspect(11).schedule, undefined);
  assert.deepEqual(
    s.workers.map((w) => w.job),
    [7, 8, 9],
  );
  const corrupt = structuredClone(s);
  corrupt.sites.at(-1).schedule = "Next";
  assert.throws(() => restore(JSON.stringify(corrupt)), /Invalid work order/);
  send(s, "toggle", { id: 3 });
  advance(s, 1200);
  assert.ok(!complete(inspect(10)) && !complete(inspect(12)));
  assert.ok(complete(inspect(11)) && complete(inspect(13)));
  assert.equal(inspect(12).schedule, "Next");
  const replay = restore(JSON.stringify(s));
  for (const state of [s, replay]) {
    send(state, "toggle", { id: 3 });
    assert.ok(state.workers.some((w) => w.job === 12));
    send(state, "schedule", { id: 10, schedule: "Normal" });
    advance(state, 1200);
    assert.ok(state.sites.every(complete));
    assert.ok(state.sites.every((h) => !h.schedule));
  }
  assert.deepEqual(s, replay);
  assert.equal(
    step(s, { type: "schedule", id: 12, tick: s.tick, schedule: "Hold" }),
    "Already complete",
  );
  console.log(
    "Priority work survives closure, hold, restore, reopening and resume without preemption",
  );
}

{
  const s = initial();
  const send = (type, data) =>
    assert.equal(step(s, { type, tick: s.tick, ...data }), "");
  const advance = (n) => {
    while (n-- > 0) step(s);
  };
  send("build", { plans: [{ x: 0, z: 3, kind: "gate", vertical: false }] });
  advance(550);
  send("toggle", { id: 3 });
  for (let i = 0; i < 2; i++) send("weather", { id: 3 });
  send("build", {
    plans: line({ x: -18, z: 15, kind: "wall", vertical: false }, 7),
  });
  send("repair", { id: 3 });
  send("schedule", { id: 3, schedule: "Hold" });
  for (let i = 0; i < 600 && !s.workers.some((w) => w.job >= 7); i++) step(s);
  assert.ok(s.workers.some((w) => w.job >= 7));
  assert.equal(s.sites[2].hp, 0);
  send("schedule", { id: 3, schedule: "Next" });
  const firstFree = s.workers.map((w) => w.job);
  for (let i = 0; i < 500 && !s.workers.some((w) => w.job === 3); i++) {
    step(s);
    assert.ok(
      s.workers.every(
        (w) => !w.job || w.job === 3 || firstFree.includes(w.job),
      ),
    );
  }
  assert.ok(s.workers.some((w) => w.job === 3));
  advance(1250);
  assert.equal(s.sites[2].hp, 2);
  assert.equal(s.sites[2].open, false);
  assert.ok(s.sites.every(complete));
  console.log(
    "Held gate repair called the next available builder ahead of a seven-wall run",
  );
}

import { LocalTransport } from "./build/sim.js";
{
  const bus = new LocalTransport();
  const actual = initial(),
    direct = initial();
  const build = {
    type: "build",
    plans: line({ x: -18, z: 15, kind: "wall", vertical: false }, 7),
    tick: 0,
  };
  const orders = [
    build,
    ...[6, 7, 8, 9].map((id) => ({
      type: "schedule",
      id,
      schedule: id === 9 ? "Next" : "Hold",
      tick: 0,
    })),
  ];
  for (const order of orders) bus.send(order);
  const recorded = structuredClone(orders);
  orders[0].plans.length = 0;
  orders[1].schedule = "Normal";
  for (let i = 0; i < recorded.length; i++) {
    recorded[i].tick = i;
    assert.deepEqual(bus.pending, recorded[i]);
    assert.equal(bus.advance(actual), "");
    assert.equal(step(direct, recorded[i]), "");
  }
  assert.equal(bus.pending, undefined);
  assert.deepEqual(actual, direct);
  assert.equal(actual.sites.filter((h) => h.schedule === "Hold").length, 3);
  for (let i = 0; i < 1200; i++) {
    bus.advance(actual);
    step(direct);
  }
  assert.deepEqual(actual, direct);
  assert.ok(complete(actual.sites.at(-1)));
  assert.ok(
    actual.sites
      .filter((h) => !complete(h))
      .every((h) => h.schedule === "Hold"),
  );
  console.log(
    "Five commands in one event turn replayed on consecutive ticks without losing or mutating orders",
  );
}

{
  // Newer urgent job vs older normal work and a whole crew of harvesters.
  const s = initial();
  const send = (type, data) =>
    assert.equal(step(s, { type, tick: s.tick, ...data }), "");
  const plan = (kind, x, z) => ({ kind, x, z, vertical: false });
  send("build", {
    plans: [plan("hall", 0, 0), plan("farm", -6, 0), plan("farm", 12, 0)],
  });
  for (let i = 0; i < 650; i++) step(s);
  for (const w of s.workers)
    send("assign", { worker: w.id, priority: "Harvest" });
  send("build", { plans: line(plan("wall", -18, 15), 7) });
  const final = s.sites.at(-1);
  send("schedule", { id: final.id, schedule: "Next" });
  const oldJobs = new Set(s.workers.map((w) => w.job));
  for (let i = 0; i < 900 && !s.workers.some((w) => w.job === final.id); i++) {
    step(s);
    if (!s.workers.some((w) => w.job === final.id))
      assert.ok(s.workers.every((w) => !w.job || oldJobs.has(w.job)));
  }
  assert.equal(s.workers.filter((w) => w.job === final.id).length, 1);
  assert.equal(final.schedule, undefined);
  assert.ok(s.workers.every((w) => w.priority === "Harvest"));
  console.log(
    "New priority job outranked earlier walls and harvest preferences without changing roles",
  );
}

import { Layout, layoutReport } from "./build/layout.js";
{
  const draft = new Layout(),
    town = initial(185);
  const pristine = JSON.stringify(town);
  const add = (x, z, kind) => draft.tap(town, { x, z }, kind, 2, 3);
  assert.match(add(-6, -6, "home"), /already here/);
  assert.match(add(-24, 12, "farm"), /Too far out/);
  assert.equal(add(0, 0, "hall"), "");
  assert.match(add(-6, 0, "hall"), /one guildhall/);
  add(0, 0, "farm");
  assert.equal(draft.draft.lots[0].kind, "farm");
  draft.undo();
  const farms = [
    [-6, 6],
    [6, 6],
    [12, 6],
    [-12, 6],
    [-12, -6],
    [0, -6],
  ];
  for (const [x, z] of farms) assert.equal(add(x, z, "farm"), "");
  add(0, 6, "market");
  add(-12, 0, "wood");
  add(12, 0, "quarry");
  for (let x = -18; x <= 18; x += 6)
    for (let z = -6; z <= 18; z += 6) {
      if (!town.sites.concat(draft.draft.lots).some((p) => same(p, { x, z })))
        assert.equal(add(x, z, "home"), "");
    }
  draft.surround();
  const plans = draft.plans(town);
  assert.equal(plans.length, 57);
  assert.equal(plans[0].kind, "gate");
  assert.deepEqual(layoutReport(town, plans), {
    cut: [],
    homes: 23,
    walls: 23,
    gate: true,
  });
  assert.equal(JSON.stringify(town), pristine);
  assert.ok(
    step(town, { type: "build", tick: 0, plans: [...plans, plans[1]] }),
  );
  assert.equal(town.next, 3);
  assert.equal(town.seed, 185);
  const simulate = (reload) => {
    let s = initial(185);
    assert.equal(step(s, { type: "build", tick: 0, plans }), "");
    for (let i = 1; i <= 8000; i++) {
      step(s);
      if (reload && i % 100 === 0) s = restore(JSON.stringify(s));
    }
    assert.ok(s.sites.every(complete));
    assert.equal(s.workers.length, 16);
    assert.ok(
      s.sites
        .slice(2)
        .filter((p) => p.kind === "home")
        .every((p) => p.paint === 2 && p.facing === 3),
    );
    return s;
  };
  assert.deepEqual(simulate(true), simulate(false));
  console.log(
    "57 projects, 16 workers and 80 reloads match uninterrupted play",
  );
}

// Forecast a neighbouring block sharing an operable gate.
{
  const s = initial(),
    a = new Layout(),
    b = new Layout();
  a.tap(s, { x: 0, z: 6 }, "farm", 0, 0);
  a.surround();
  assert.equal(step(s, { tick: 0, type: "build", plans: a.plans(s) }), "");
  for (let i = 0; i < 700; i++) step(s);
  const gate = s.sites[2];
  assert.ok(complete(gate));
  b.tap(s, { x: 0, z: 12 }, "market", 0, 0);
  b.surround();
  assert.equal(b.plans(s).length, 4);
  assert.match(b.tap(s, { x: 0, z: 9 }, "market", 0, 0), /Shared/);
  const cut = () => layoutReport(s, b.plans(s)).cut.map((h) => h.kind);
  // An interior gate alone cannot connect the combined perimeter to the mill.
  assert.deepEqual(cut(), ["market"]);
  const north = s.sites.find((h) => h.x === 0 && h.z === 3);
  assert.equal(step(s, { type: "fitGate", id: north.id, tick: s.tick }), "");
  assert.deepEqual(cut(), []);
  for (let i = 0; i < 450; i++) step(s);
  const use = (type) =>
    assert.equal(step(s, { tick: s.tick, type, id: gate.id }), "");
  use("toggle");
  assert.deepEqual(cut(), ["market"]);
  b.tap(s, { x: 0, z: 15 }, "market", 0, 0);
  assert.deepEqual(cut(), []);
  b.undo();
  use("weather");
  assert.deepEqual(cut(), ["market"]);
  use("weather");
  assert.deepEqual(cut(), []);
  console.log(
    "Shared gate access forecast follows closing, second gate, undo and breach",
  );
}

import { harvestTicks, ripenTicks } from "./build/sim.js";
import { reaping } from "./build/crowd.js";
{
  const town = initial();
  step(town, {
    type: "build",
    tick: 0,
    plans: [{ kind: "farm", x: 0, z: 6, vertical: false }],
  });
  while (town.workers.every((w) => w.phase !== "Harvesting") && town.tick < 700)
    step(town);
  const index = town.workers.findIndex((w) => w.phase === "Harvesting");
  assert.ok(index >= 0);
  assert.equal(town.workers[index].time, 0);
  const snap = JSON.stringify(town);
  for (const [u, v] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]) {
    let s = restore(snap);
    const farm = s.sites[2];
    const w = s.workers[index];
    w.x = (farm.x + u * 2) * 5;
    w.z = (farm.z + v * 2) * 5;
    const direct = restore(JSON.stringify(s));
    let last = [0, 0, 0, 0];
    for (let tick = 0; tick < harvestTicks; tick++) {
      const worker = s.workers[index];
      const pose = reaping(s, worker);
      assert.equal(worker.time, tick);
      assert.equal(worker.cargo, 0);
      assert.equal(s.grain, 8);
      assert.deepEqual(standing(s)[index], { x: pose.x, z: pose.z });
      assert.equal(Math.abs((pose.x - farm.x) * v - (pose.z - farm.z) * u), 0);
      for (let i = 0; i < 4; i++) {
        assert.ok(pose.cut[i] >= last[i]);
        if (pose.cut[i] > last[i]) {
          const a = (i * Math.PI) / 2;
          const x = Math.cos(a) - Math.sin(a),
            z = Math.cos(a) + Math.sin(a);
          assert.ok((pose.x - farm.x) * x + (pose.z - farm.z) * z > 0.45);
          assert.ok(-x * Math.sin(pose.angle) + z * Math.cos(pose.angle) > 0.5);
        }
      }
      last = pose.cut;
      const cancel = restore(JSON.stringify(s));
      step(cancel, { type: "remove", id: farm.id, tick: cancel.tick });
      assert.ok(cancel.workers.every((w) => !w.cargo));
      assert.equal(cancel.grain, 8);
      step(s);
      step(direct);
      s = restore(JSON.stringify(s));
      assert.deepEqual(s, direct);
    }
    assert.deepEqual(last, [1, 1, 1, 1]);
    assert.equal(s.workers[index].cargo, 3);
    assert.equal(s.workers[index].phase, "Hauling grain");
    assert.equal(s.sites[2].ready, s.tick + ripenTicks);
    for (let k = 0; k < 150; k++) step(s);
    assert.equal(s.grain, 11);
    assert.equal(s.sites[2].output, 3);
  }
  console.log(
    "Four field entrances, four beds, 256 mid-harvest restores and cancellations passed",
  );
}

import { saleGrain, arrivalGrain } from "./build/sim.js";
import { shaft } from "./build/picking.js";
{
  const s = initial();
  const at = (a, time) =>
    structure(
      s,
      {
        eye: [-6 + 3.055 * Math.cos(a), shaft.height + 3.055 * Math.sin(a), -2],
        d: [0, 0, -1],
      },
      time,
    );
  for (let i = 0; i < 120; i++) {
    const a = (2 * Math.PI * i) / 120;
    assert.equal(at(a, a / shaft.speed), 1);
  }
  assert.equal(at(0, Math.PI / 4 / shaft.speed), 0);
  assert.equal(at(Math.PI / 2, Math.PI / 4 / shaft.speed), 0);
  console.log(
    "120 mill sail angles and open spaces between the tips selected correctly",
  );
}
{
  const old = initial();
  delete old.reserveGrain;
  let s = restore(JSON.stringify(old));
  assert.equal(s.reserveGrain, false);
  for (const value of [1, null, "false"]) {
    assert.throws(() => restore(JSON.stringify({ ...s, reserveGrain: value })));
  }
  const send = (type, data) =>
    assert.equal(step(s, { type, tick: s.tick, ...data }), "");
  const wait = (n) => {
    for (let i = 0; i < n; i++) step(s);
  };
  assert.ok(step(s, { type: "reserveGrain", tick: s.tick, id: 2 }));
  send("reserveGrain", { id: 1 });
  send("build", {
    plans: [-12, -6, 0].map((x) => ({
      kind: "market",
      x,
      z: 6,
      vertical: false,
    })),
  });
  wait(950);
  assert.equal(s.grain, 4);
  assert.equal(s.coins, 6);
  assert.equal(saleGrain(s), 0);
  s = restore(JSON.stringify(s));
  assert.equal(s.reserveGrain, true);
  const noBeds = restore(JSON.stringify(s));
  send("build", { plans: [{ kind: "home", x: 12, z: 0, vertical: false }] });
  wait(700);
  assert.equal(s.workers.length, 4);
  assert.equal(s.grain, 0);
  assert.equal(s.coins, 6);
  s = noBeds;
  send("reserveGrain", { id: 1 });
  wait(600);
  assert.equal(s.grain, 0);
  assert.equal(s.coins, 12);
  // Start from three staffed markets, move the crew off the pickup point.
  for (let delay = 0; delay < 60; delay++) {
    const town = restore(JSON.stringify(s));
    town.grain = arrivalGrain;
    town.workers.forEach((w, i) => {
      Object.assign(w, { phase: "Idle", time: 0, path: [] });
      w.x = 5 * (i + 1);
      w.z = 5 * 2;
    });
    for (let i = 0; i < delay; i++) step(town);
    const free = town.grain;
    assert.equal(
      step(town, { type: "reserveGrain", id: 1, tick: town.tick }),
      "",
    );
    const reloaded = restore(JSON.stringify(town));
    for (let i = 0; i < 420; i++) step(reloaded);
    assert.equal(reloaded.grain, free);
    assert.equal(reloaded.coins, 12 + (3 * (arrivalGrain - free)) / 2);
    assert.ok(reloaded.workers.every((w) => !w.job && !w.cargo));
  }
  console.log(
    "Grain reserve protects arrivals, survives reload and respects 60 courier pickup timings",
  );
}

import { axis, terrainMesh, orbitPitch } from "./build/terrain.js";
{
  const { vertices, indices } = terrainMesh();
  assert.ok(axis.length ** 2 <= 65535);
  assert.equal(vertices.length, axis.length * axis.length * 9);
  assert.equal(indices.length, 6 * (axis.length - 1) ** 2);
  let maxError = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 9,
      b = indices[i + 1] * 9,
      c = indices[i + 2] * 9;
    const center = (k) =>
      (vertices[a + k] + vertices[b + k] + vertices[c + k]) / 3;
    const error = Math.abs(groundAt(center(0), center(2)) - center(1));
    maxError = Math.max(maxError, error);
    assert.ok(error < 0.00001);
    const dx = vertices[b] - vertices[a],
      dz = vertices[b + 2] - vertices[a + 2];
    assert.ok(
      dz * (vertices[c] - vertices[a]) -
        dx * (vertices[c + 2] - vertices[a + 2]) >
        0,
    );
  }
  console.log(
    indices.length / 3,
    "continuous terrain triangles checked against sampled ground",
    maxError,
  );
  let frames = 0,
    low = Infinity;
  for (let x = -34; x <= 34; x += 17)
    for (let z = -34; z <= 34; z += 17)
      for (let n = 0; n < 32; n++) {
        const yaw = (n * Math.PI) / 16;
        let last = 0;
        for (let dist = 4.1; dist <= 124; dist += 0.85) {
          const level =
            focusHeight(x, z, dist) +
            1.85 -
            Math.min(0.86, Math.max(0, (9 - dist) * 0.191));
          const angle = orbitPitch(x, z, yaw, 0.16, dist, level);
          assert.ok(angle >= 0.16 && angle <= 1.44);
          if (last) assert.ok(Math.abs(angle - last) < 0.09);
          last = angle;
          const u = Math.sin(yaw) * Math.cos(angle),
            v = Math.cos(yaw) * Math.cos(angle),
            up = Math.sin(angle);
          for (let r = dist; r > 0.24; r -= 0.69) {
            const h = skyline(x + r * u, z + r * v);
            low = Math.min(low, level + up * r - h);
          }
          frames++;
        }
      }
  assert.ok(low > 0.65);
  console.log(
    frames,
    "low camera orbits clear of the terrain, minimum clearance",
    low,
  );
}

import { TownSounds, spatial, riverSource, synth } from "./build/audio.js";
{
  const v = { x: 0, z: 0, yaw: 0, dist: 12 };
  const east = { x: 6, z: 0 };
  assert.ok(spatial(v, east).pan > 0);
  assert.ok(spatial({ ...v, yaw: Math.PI }, east).pan < 0);
  assert.ok(spatial({ ...v, dist: 77 }, east).gain < spatial(v, east).gain);
  assert.ok(
    riverSource({ ...v, x: -16, z: -20 }).gain > riverSource(v).gain * 4,
  );
  for (const voice of [
    "wind",
    "rain",
    "water",
    "sails",
    "wings",
    "bird",
    "cricket",
    "lute",
    "pipe",
    "bell",
    "mallet",
    "finished",
    "trade",
    "latch",
    "storm",
    "collapse",
    "harvest",
    "pick",
  ]) {
    const data = synth(voice);
    assert.deepEqual(synth(voice), data);
    assert.ok(data.every((a) => Number.isFinite(a) && Math.abs(a) < 1.2));
    assert.ok(data.reduce((sum, a) => sum + a * a, 0) / data.length > 0.0005);
    assert.ok(Math.abs(data.at(-1)) < 0.001 && data[0] === 0);
  }
  const s = initial();
  const sounds = new TownSounds();
  assert.deepEqual(sounds.read(s), []);
  const send = (type, data) => {
    assert.equal(step(s, { type, tick: s.tick, ...data }), "");
    const snapshot = JSON.stringify(s);
    const events = sounds.read(s).map((a) => a.cue);
    assert.deepEqual(sounds.read(s), []);
    assert.equal(JSON.stringify(s), snapshot);
    return events;
  };
  send("build", { plans: [{ x: 0, z: 3, vertical: false, kind: "gate" }] });
  const cues = [];
  for (let i = 0; i < 500; i++) {
    step(s);
    cues.push(...sounds.read(s).map((e) => e.cue));
  }
  assert.deepEqual(cues, [...Array(5).fill("mallet"), "finished"]);
  assert.deepEqual(send("toggle", { id: 3 }), ["latch"]);
  assert.deepEqual(send("weather", { id: 3 }), ["storm"]);
  assert.deepEqual(send("weather", { id: 3 }), ["collapse"]);
  assert.deepEqual(send("repair", { id: 3 }), []);
  assert.deepEqual(sounds.read(restore(JSON.stringify(s))), []);
  console.log(
    "Stereo positioning, 16 generated voices, gate sounds, replay silence and state isolation passed",
  );
}
{
  const { streetTown, pins } = await import("./street-town.mjs");
  const { streetPlan, paved } = await import("./build/sim.js");
  const s = streetTown();
  const { revision, next, coins } = s;
  const makeOrder = (pins) => ({
    type: "street",
    revision,
    next,
    pins,
    tick: s.tick,
  });
  const q = streetPlan(s, pins);
  assert.equal(q.error, "");
  assert.equal(q.cost, 15);
  assert.equal(q.cells.length, 43);
  assert.equal(new Set(q.cells.map((p) => p.x + 64 * p.z)).size, 43);
  assert.ok(q.cells.some((p) => p.x === 0 && p.z === 3));
  const t = restore(JSON.stringify(s));
  assert.equal(step(s, makeOrder(pins)), "");
  assert.equal(step(t, { ...makeOrder(pins), tick: t.tick }), "");
  assert.deepEqual(s, t);
  assert.equal(s.coins, coins - q.cost);
  assert.equal(s.tracks[192], paved);
  assert.equal(streetPlan(s, pins).cost, 0);
  // Reusing a street pays only for the branch beyond its last stop.
  const extra = streetPlan(s, [...pins, { x: 7, z: 14 }]);
  assert.equal(extra.shared.length, 43);
  assert.equal(extra.cost, Math.ceil(extra.cells.length / 3));
  assert.ok(extra.cells.length > 0);
  const reject = (town, pins, reason) => {
    const reference = restore(JSON.stringify(town));
    step(reference);
    assert.match(step(town, { ...makeOrder(pins), tick: town.tick }), reason);
    assert.deepEqual(town, reference);
  };
  for (const bad of [
    null,
    [],
    [null],
    [{ x: 2, z: 22.5 }],
    [{ x: 23, z: 0 }],
    [{ x: -16, z: -34 }],
    Array(49).fill(pins[0]),
    [pins[0], pins[0]],
    [pins[0], { x: 6, z: 3 }],
  ])
    reject(streetTown(), bad, /stop|meadow|passage|complete/);
  const poor = streetTown();
  poor.coins = 14;
  reject(poor, pins, /crowns/);
  const changed = streetTown();
  const gate = changed.sites.find((h) => h.kind === "gate");
  for (let i = 0; i < 300 && gate.open; i++)
    step(changed, { type: "toggle", id: gate.id, tick: changed.tick });
  assert.equal(gate.open, false);
  assert.match(streetPlan(changed, pins).error, /passage/);
  reject(changed, pins, /Town changed/);
  const planned = streetTown();
  assert.equal(
    step(planned, {
      type: "build",
      plans: [{ kind: "home", x: 0, z: 0, vertical: false }],
      tick: planned.tick,
    }),
    "",
  );
  reject(planned, pins, /Town changed/);
  assert.ok(
    streetPlan(planned, pins).cells.every(
      (p) => Math.max(Math.abs(p.x), Math.abs(p.z)) > 1,
    ),
  );
  console.log(
    "Branched streets, 43 m paved through gate, shared route, stale and invalid orders passed",
  );
}
{
  const { streetTown, pins } = await import("./street-town.mjs");
  const { lamps } = await import("./build/lighting.js");
  const { paved } = await import("./build/sim.js");
  const s = streetTown();
  const posts = (t) => lamps(t).filter((l) => l.post);
  assert.equal(posts(s).length, 0);
  assert.equal(
    step(s, {
      type: "street",
      revision: s.revision,
      next: s.next,
      tick: s.tick,
      pins,
    }),
    "",
  );
  const fixtures = posts(s);
  assert.equal(fixtures.length, 3);
  assert.deepEqual(posts(restore(JSON.stringify(s))), fixtures);
  for (const { post, x, y, z, angle } of fixtures) {
    assert.equal(s.tracks[x + z * 64], paved);
    assert.ok(Math.abs(post.x + 0.708 * Math.cos(angle) - x) < 0.002);
    assert.ok(Math.abs(post.z + 0.708 * Math.sin(angle) - z) < 0.002);
    assert.ok(y - 0.396 > 1.85);
    assert.ok(Math.abs(post.x % 1) === 0.5 && Math.abs(post.z % 1) === 0.5);
  }
  const former = fixtures.find((l) => l.x === -6);
  const proposal = { kind: "home", x: -6, z: 0, vertical: false };
  assert.ok(former);
  const before = s.revision;
  assert.equal(step(s, { type: "build", plans: [proposal], tick: s.tick }), "");
  assert.equal(s.revision, before);
  assert.ok(
    posts(s).every(
      (l) => Math.max(Math.abs(l.post.x + 6), Math.abs(l.post.z)) >= 2.5,
    ),
  );
  assert.deepEqual(posts(restore(JSON.stringify(s))), posts(s));
  assert.equal(
    step(s, { type: "remove", id: s.sites.at(-1).id, tick: s.tick }),
    "",
  );
  assert.deepEqual(posts(s), fixtures);
  console.log(
    "Streetlight alignment, clearance, work site exclusion, removal and reload passed",
  );
}
{
  const { stools, yardPoint, sawyer, coppice } =
    await import("./build/coppice.js");
  const { structure } = await import("./build/picking.js");
  const { regrowTicks } = await import("./build/sim.js");
  for (const vertical of [false, true]) {
    let s = initial();
    assert.equal(
      step(s, {
        type: "build",
        tick: s.tick,
        plans: [{ kind: "wood", x: 0, z: 0, vertical }],
      }),
      "",
    );
    const cutting = (s) => s.workers.find((w) => w.phase === "Cutting poles");
    while (s.tick < 320 && !cutting(s)) step(s);
    const reference = structuredClone(s);
    let prior;
    for (let t = 0; t < 50; t++) {
      const w = cutting(s);
      const h = s.sites[2],
        tree = coppice(s, h);
      assert.equal(w.time, t);
      const { x, z } = sawyer(s, w);
      assert.ok(Math.max(Math.abs(x), Math.abs(z)) <= 2);
      if (prior) assert.ok(Math.hypot(prior.x - x, prior.z - z) < 0.19);
      prior = { x, z };
      const entrance = yardPoint(h, 2, -1);
      assert.deepEqual({ x: w.x / 5, z: w.z / 5 }, entrance);
      if (t === 0) {
        assert.deepEqual(prior, entrance);
        const c = tree.trees[0];
        const ray = { eye: [c.x, 4.33, c.z + 4], d: [0, 0, -1] };
        assert.equal(structure(s, ray), h.id);
      }
      if (t === 49) {
        const { x, z } = sawyer(s, w, 1);
        assert.deepEqual({ x, z }, entrance);
      }
      assert.equal(
        tree.stock,
        Number(t >= 15) + Number(t >= 29) + Number(t >= 43),
      );
      assert.equal(h.stock, 0);
      assert.equal(h.output, 0);
      assert.equal(tree.trees.length, stools.length);
      const restored = restore(JSON.stringify(s));
      assert.deepEqual(coppice(restored, restored.sites[2]), tree);
      assert.deepEqual(sawyer(restored, cutting(restored)), sawyer(s, w));
      const cancelled = structuredClone(restored);
      assert.equal(
        step(cancelled, { type: "remove", id: h.id, tick: s.tick }),
        "",
      );
      assert.ok(cancelled.workers.every((a) => !a.timber && !a.source));
      assert.equal(cancelled.sites[0].stock, 0);
      assert.ok(!cutting(cancelled));
      s = restored;
      step(s);
      step(reference);
    }
    assert.deepEqual(s, reference);
    assert.equal(s.sites[2].stock, 3);
    assert.equal(s.sites[2].output, 3);
    assert.equal(s.sites[2].ready - s.tick, regrowTicks);
    const c = coppice(s, s.sites[2]).trees[0];
    assert.equal(structure(s, { eye: [c.x, 4.33, c.z + 4], d: [0, 0, -1] }), 0);
    let growth = 0;
    for (let j = 0; j <= regrowTicks; j++) {
      const tree = coppice(s, s.sites[2]);
      assert.ok(tree.trees[0].growth > growth);
      growth = tree.trees[0].growth;
      step(s);
      step(reference);
      if (j % 7 === 0) s = restore(JSON.stringify(s));
    }
    assert.equal(growth, 1);
    assert.deepEqual(s, reference);
  }
  console.log(
    "Three hazels, two yard orientations, 100 saves and cancellations, crown selection and regrowth passed",
  );
}

// Sample the actual baked planks and handles, including damaged panels.
{
  const { panels, span, offset, opening, swingTicks } =
    await import("./build/gate.js");
  const { structure } = await import("./build/picking.js");
  const meshes = {};
  for (const name of ["leaf1", "leaf2", "return1", "return2"]) {
    const bytes = readMesh(
      new URL("./models/" + name + ".bin", import.meta.url),
    );
    const vertices = new Map();
    for (let i = 0; i < bytes.length; i += 12) {
      const u = bytes.readInt16LE(i) / 2048,
        y = bytes.readInt16LE(i + 2) / 2048,
        v = bytes.readInt16LE(i + 4) / 2048;
      assert.ok(y >= 0 && y < 2.447);
      vertices.set(u + ":" + v, [u, v]);
    }
    meshes[name] = [...vertices.values()];
  }
  let reach = 0,
    openRadius = Infinity,
    meeting = Infinity;
  for (const hp of [1, 2])
    for (let j = 0; j <= 180; j++) {
      const doors = panels({ x: 0, z: 0 }, 0, j / 180);
      for (let i = 0; i < doors.length; i++) {
        const { x, z, angle, name } = doors[i];
        const c = Math.cos(angle),
          s = Math.sin(angle),
          side = i < 2 ? -1 : 1;
        if (i % 2 === 0) {
          const a = doors[i + 1];
          assert.ok(
            Math.abs(
              x +
                c * span -
                s * side * offset -
                (a.x - Math.sin(a.angle) * side * offset),
            ) < 1e-9,
          );
          assert.ok(
            Math.abs(
              z +
                s * span +
                c * side * offset -
                (a.z + Math.cos(a.angle) * side * offset),
            ) < 1e-9,
          );
        }
        for (const [u, v] of meshes[name + hp]) {
          const radius = side * (x + c * u - s * v);
          reach = Math.max(reach, Math.abs(z + s * u + c * v));
          meeting = Math.min(meeting, radius);
          if (j === 180) openRadius = Math.min(openRadius, radius);
        }
      }
    }
  console.log(
    "Gate panel sweep, depth",
    reach,
    "open half-width",
    openRadius,
    "minimum centre clearance",
    meeting,
  );
  assert.ok(reach < 0.98 && meeting > 0 && openRadius > 1.39);
  for (const hz of [30, 60, 90, 120]) {
    for (let i = 0; i <= hz; i++) {
      const step = (i * 20) / hz,
        k = Math.min(1, step / swingTicks);
      const swing = Math.floor(step),
        fraction = step - swing;
      const a = opening({ open: true, swing }, fraction);
      const b = opening({ open: false, swing: swingTicks - swing }, fraction);
      assert.ok(Math.abs(a - k * k * (3 - 2 * k)) < 1e-8);
      assert.ok(Math.abs(a + b - 1) < 1e-8);
    }
  }
  for (const vertical of [true, false]) {
    const s = initial();
    step(s, {
      type: "build",
      tick: s.tick,
      plans: [
        { x: vertical ? -3 : 0, z: vertical ? 0 : 3, kind: "gate", vertical },
      ],
    });
    for (let i = 0; i < 250; i++) step(s);
    const h = s.sites[2];
    const cast = (x, y) =>
      structure(s, {
        eye: [h.x + (vertical ? 4 : x), y, h.z + (vertical ? x : 4)],
        d: vertical ? [-1, 0, 0] : [0, 0, -1],
      });
    assert.equal(cast(0, 6.02), 3);
    assert.notEqual(cast(2.72, 5.92), 3);
  }
}

// Bed ownership survives closure, demolition, missed ticks and restoration.
{
  const { doorstep, residence, capacity } = await import("./build/sim.js");
  const send = (s, type, extra = {}) =>
    assert.equal(step(s, { type, tick: s.tick, ...extra }), "");
  const copy = (s) => restore(JSON.stringify(s));
  const wait = (s, n) => {
    while (n--) step(s);
  };
  const old = initial();
  for (const w of old.workers) delete w.home;
  assert.deepEqual(copy(old), initial());
  const wrong = initial();
  wrong.workers[0].home = 2;
  assert.throws(() => copy(wrong), /residence/);
  for (let facing = 0; facing < 4; facing++) {
    const s = initial(2991);
    const homes = [
      { kind: "home", x: 0, z: 6, vertical: false, facing },
      { kind: "home", x: 12, z: 6, vertical: false, facing },
    ];
    send(s, "build", { plans: homes });
    wait(s, 1050);
    assert.equal(s.workers.length, 5);
    assert.deepEqual(
      s.workers.map((w) => residence(s, w).id),
      [1, 2, 2, 3, 3],
    );
    assert.equal(capacity(s), 7);
    assert.ok(s.workers.every((w) => w.phase === "At home"));
    assert.equal(new Set(s.workers.map((w) => w.x + 64 * w.z)).size, 5);
    for (const w of s.workers)
      assert.deepEqual(doorstep(s, w), { x: w.x / 5, z: w.z / 5 });
    send(s, "remove", { id: 2 });
    assert.deepEqual(
      s.workers.map((w) => residence(s, w).id),
      [1, 4, 4, 3, 3],
    );
    const resumed = copy(s);
    wait(resumed, 480);
    wait(s, 480);
    assert.deepEqual(s, resumed);
    send(s, "remove", { id: 3 });
    assert.deepEqual(
      s.workers.map((w) => w.home),
      [0, 4, 4, 0, 0],
    );
    send(s, "build", { plans: [homes[0]] });
    wait(s, 750);
    assert.deepEqual(
      s.workers.map((w) => w.home),
      [0, 4, 4, 5, 5],
    );
    assert.ok(s.workers.every((w) => w.phase === "At home"));
  }
  const court = initial();
  const ring = enclosure(court, { x: 6, z: 0 }, { x: 6, z: 0 }, { x: 6, z: 3 });
  send(court, "build", ring);
  wait(court, 800);
  const gate = court.sites.find((h) => h.kind === "gate");
  assert.ok(court.workers.every((w) => w.phase === "At home"));
  send(court, "toggle", { id: gate.id });
  assert.equal(capacity(court), 1);
  assert.deepEqual(
    court.workers.map((w) => w.home),
    [0, 2, 2],
  );
  send(court, "build", {
    plans: line({ kind: "wall", x: -12, z: 3, vertical: false }, 3),
  });
  assert.deepEqual(
    court.workers.map((w) => !!w.job),
    [true, false, false],
  );
  send(court, "toggle", { id: gate.id });
  assert.ok(court.workers.every((w) => w.job));
  wait(court, 1000);
  assert.ok(court.sites.every(complete));
  const midway = initial();
  for (
    let i = 0;
    i < 300 &&
    !midway.workers.every(
      (w) => w.phase === "Going home" && (w.x % 5 || w.z % 5),
    );
    i++
  )
    step(midway);
  assert.ok(
    midway.workers.every(
      (w) => w.phase === "Going home" && (w.x % 5 || w.z % 5),
    ),
  );
  for (const interrupt of ["build", "remove"]) {
    let s = copy(midway);
    send(
      s,
      interrupt,
      interrupt === "remove"
        ? { id: 2 }
        : { plans: line({ kind: "wall", x: -6, z: 9, vertical: false }, 3) },
    );
    const reference = copy(s);
    for (let i = 0; i < 500; i++) {
      s = copy(s);
      step(s);
      step(reference);
      if (i === 6 && interrupt === "build")
        assert.ok(s.workers.every((w) => w.job));
    }
    assert.deepEqual(s, reference);
    assert.ok(s.sites.every(complete));
  }
  console.log(
    "Households kept through relocation, four orientations, gate closure and 1,000 interrupted journey restores passed",
  );
}

{
  const { houses } = await import("./build/houses.js");
  for (const [paint, model] of houses.entries()) {
    const bytes = readMesh(
      new URL("./models/" + model.mesh + ".bin", import.meta.url),
    );
    const top = [],
      torso = [];
    for (let i = 0; i < bytes.length; i += 12) {
      const x = bytes.readInt16LE(i) / 2048,
        y = bytes.readInt16LE(i + 2) / 2048,
        z = bytes.readInt16LE(i + 4) / 2048;
      if (y > model.height - 0.06) top.push([x, z]);
      if (y > 0.24 && y < 1.65) torso.push([x, z]);
    }
    assert.ok(top.length && torso.length);
    // A loft also has two finials at the same height as its chimney.
    for (const offset of model.pots === 2 ? [-0.145, 0.145] : [0]) {
      const rim = top.filter(
        ([x, z]) =>
          Math.hypot(x - model.flue[0] - offset, z - model.flue[1]) < 0.141,
      );
      assert.ok(rim.length >= 30, model.mesh);
    }
    for (let facing = 0; facing < 4; facing++) {
      const s = initial();
      Object.assign(s.sites[1], { paint, facing });
      for (let i = 0; i < 300; i++) step(s);
      const h = s.sites[1],
        a = (facing * Math.PI) / 2,
        c = Math.cos(a),
        sn = Math.sin(a);
      const world = (u, y, v) => [
        h.x + c * u - sn * v,
        y,
        h.z + sn * u + c * v,
      ];
      const positions = standing(s);
      for (const { x, z } of positions.slice(1)) {
        const u = c * (x - h.x) + sn * (z - h.z),
          v = c * (z - h.z) - sn * (x - h.x);
        assert.ok(Math.abs(v - 2.15) < 1e-5);
        let gap = Infinity;
        for (const [r, t] of torso)
          gap = Math.min(gap, Math.hypot(r - u, t - v));
        assert.ok(gap > 0.32, model.mesh + " " + gap);
      }
      assert.equal(
        structure(s, {
          eye: world(model.flue[0], 8, model.flue[1]),
          d: [0, -1, 0],
        }),
        h.id,
      );
      assert.equal(
        structure(s, { eye: world(0, model.ridge - 0.1, 4), d: [sn, 0, -c] }),
        h.id,
      );
      assert.notEqual(
        structure(s, { eye: world(2.1, model.ridge - 0.1, 2.1), d: [0, 1, 0] }),
        h.id,
      );
    }
  }
  console.log(
    "Four cottage models, four headings, chimney picking and resident clearance passed",
  );
}

{
  const { hearths, smokeVertices, houses } = await import("./build/houses.js");
  const { lamps } = await import("./build/lighting.js");
  for (let paint = 0; paint < 4; paint++)
    for (let facing = 0; facing < 4; facing++) {
      const s = initial();
      const h = s.sites[1];
      h.paint = paint;
      h.facing = facing;
      const sources = hearths(s);
      const { flue, pots, height } = houses[paint];
      assert.equal(sources.length, pots);
      const vertices = smokeVertices(sources);
      assert.equal(vertices.length, pots * 24 * 6 * 9);
      assert.ok(vertices.every(Number.isFinite));
      for (const [i, p] of sources.entries()) {
        assert.equal(p.y, height);
        const a = (facing * Math.PI) / 2,
          du = (p.x - h.x) * Math.cos(a) + (p.z - h.z) * Math.sin(a),
          dv = (p.z - h.z) * Math.cos(a) - (p.x - h.x) * Math.sin(a);
        assert.ok(
          Math.abs(du - flue[0] - (pots === 1 ? 0 : i === 0 ? -0.145 : 0.145)) <
            1e-6,
        );
        assert.ok(Math.abs(dv - flue[1]) < 1e-6);
      }
      assert.deepEqual(hearths(restore(JSON.stringify(s))), sources);
      assert.equal(step(s, { type: "remove", tick: s.tick, id: h.id }), "");
      assert.deepEqual(hearths(s), []);
    }
  const s = initial();
  assert.equal(
    step(s, {
      type: "build",
      tick: 0,
      plans: [{ kind: "home", x: 0, z: 0, paint: 3, vertical: false }],
    }),
    "",
  );
  while (!complete(s.sites[2]) && s.tick < 400) step(s);
  assert.ok(complete(s.sites[2]));
  assert.equal(s.workers.length, 3);
  assert.equal(hearths(s).length, 2);
  assert.equal(lamps(s).at(-1).radius, 1.52);
  const prev = s.revision;
  while (s.workers.length < 4 && s.tick < 600) step(s);
  assert.equal(s.revision, prev);
  assert.equal(hearths(s).length, 3);
  assert.equal(lamps(s).at(-1).radius, 3.35);
  console.log(
    "Resident fires, first arrival, lantern spill and removal in 16 cottage orientations passed",
  );
}

{
  const { clockwork, axle, strike } = await import("./build/clocktower.js");
  const { TownSounds } = await import("./build/audio.js");
  const bell = readMesh(new URL("./models/guildbell.bin", import.meta.url));
  const vertices = new Map();
  for (let i = 0; i < bell.length; i += 12) {
    const x = bell.readInt16LE(i) / 2048,
      y = bell.readInt16LE(i + 2) / 2048,
      z = bell.readInt16LE(i + 4) / 2048;
    vertices.set([x, y, z].join(), [x, y, z]);
  }
  let low = Infinity,
    peak = -Infinity,
    extent = 0;
  for (let i = -80; i <= 640; i++) {
    const { swing } = clockwork(900 + i / 10);
    const c = Math.cos(swing),
      sn = Math.sin(swing);
    for (const [x, y, z] of vertices.values()) {
      const height = axle + (y - axle) * c - z * sn;
      const side = (y - axle) * sn + z * c;
      low = Math.min(low, height);
      peak = Math.max(peak, height);
      extent = Math.max(extent, Math.abs(side));
      assert.ok(Math.abs(x) < 0.6 || Math.abs(side) < 0.5);
    }
  }
  assert.ok(
    low > 7.131 && peak < 8.227 && extent < 0.853,
    JSON.stringify({ low, peak, extent }),
  );
  const hall = initial();
  assert.equal(
    step(hall, {
      type: "build",
      tick: 0,
      plans: [{ kind: "hall", x: 0, z: 6, vertical: false }],
    }),
    "",
  );
  while (hall.tick < 894) step(hall);
  const sound = new TownSounds();
  assert.deepEqual(sound.read(hall), []);
  while (hall.tick < 902) step(hall);
  assert.deepEqual(sound.read(hall), [{ cue: "bell", x: 0, z: 6 }]);
  assert.deepEqual(sound.read(hall), []);
  assert.deepEqual(sound.read(restore(JSON.stringify(hall))), []);
  const atTen = clockwork(900);
  assert.equal(atTen.minuteAngle, 0);
  assert.equal(atTen.swing, 0.47);
  assert.ok(Math.abs(atTen.hourAngle - (5 * Math.PI) / 3) < 1e-8);
  for (let i = 0; i < 28800; i++) {
    const phase = (i + 11100) % 1200;
    assert.equal(strike(i, i + 1), phase === 1199);
    assert.equal(strike(i, i + 16), phase >= 1184);
    assert.deepEqual(clockwork(i), clockwork(i + 28800));
  }
  assert.equal(strike(790, 901), false);
  for (const [x, y, expected] of [
    [0, 6.136, 3],
    [1.299, 8.441, 3],
    [1.28, 10.21, 3],
    [0.895, 9.66, 0],
    [1.43, 6.01, 0],
  ]) {
    assert.equal(structure(hall, { eye: [x, y, 10], d: [0, 0, -1] }), expected);
  }
  console.log(
    "Guildhall clock, midnight, audible strikes, reload, 721 bell poses and roof picking passed",
    { low, peak, extent },
  );
}
{
  const { court } = await import("./gate-access.mjs");
  const { previewGate } = await import("./build/sim.js");
  const send = (s, type, data) => step(s, { tick: s.tick, type, ...data });
  const wait = (s, n) => {
    while (n-- > 0) step(s);
  };
  const district = court();
  const gate = district.sites[2];
  const report = previewGate(district, gate);
  assert.deepEqual(
    report.workers().map((w) => w.name),
    ["Ivor", "Petra"],
  );
  assert.deepEqual(
    report.sites.map((h) => h.id),
    [2],
  );
  assert.equal(report.detour, null);
  assert.equal(report.bridge, false);
  assert.equal(
    send(district, "build", {
      plans: [{ kind: "hall", x: 0, z: 6, vertical: false }],
    }),
    "",
  );
  assert.deepEqual(
    previewGate(district, gate).sites.map((h) => h.id),
    [2, 11],
  );
  const two = court(true);
  const alt = previewGate(two, two.sites[2]);
  assert.equal(alt.detour.length, 13);
  assert.deepEqual(alt.sites, []);
  assert.deepEqual(alt.workers(), []);
  assert.equal(send(two, "toggle", { id: 3 }), "");
  assert.deepEqual(
    route(two, alt.detour[0], [alt.detour.at(-1)]),
    alt.detour.slice(1),
  );
  const millCourt = initial();
  assert.equal(
    send(
      millCourt,
      "build",
      enclosure(millCourt, { x: -6, z: -6 }, { x: -6, z: -6 }),
    ),
    "",
  );
  wait(millCourt, 900);
  assert.ok(previewGate(millCourt, millCourt.sites[2]).bridge);
  let clear = 0,
    blocked = 0,
    instant = 0,
    returned = 0;
  for (let i = 0; i < 150; i++) {
    const s = restore(JSON.stringify(district));
    const hint = previewGate(s, s.sites[2]);
    const busy = hint.busy();
    const err = send(s, "toggle", { id: 3 });
    assert.equal(err, busy ? "Wait for the crossing to clear" : "");
    if (busy) blocked++;
    else {
      clear++;
      const w = s.workers[0];
      const hauling = w.phase === "Carrying timber" && w.blocked;
      const shut = restore(JSON.stringify(s));
      assert.equal(send(s, "toggle", { id: 3 }), "");
      if (hauling) {
        instant++;
        assert.equal(w.job, 11);
        assert.equal(w.timber, 1);
        assert.equal(w.blocked, false);
        assert.equal(w.phase, "Carrying timber");
      }
      wait(s, 500);
      assert.ok(s.sites.every(complete));
      if (i % 5 === 0) {
        wait(shut, 250);
        if (!complete(shut.sites.at(-1)) && shut.sites[0].stock) returned++;
        assert.equal(send(shut, "toggle", { id: 3 }), "");
        const replay = restore(JSON.stringify(shut));
        wait(shut, 580);
        wait(replay, 580);
        assert.deepEqual(replay, shut);
        assert.ok(shut.sites.every(complete));
        assert.ok(shut.workers.every((w) => !w.timber));
        assert.equal(shut.sites[0].stock, 0);
      }
    }
    step(district);
  }
  assert.ok(clear && blocked && instant && returned);
  console.log(
    "Gate previews, detours and closure during construction deliveries",
    { clear, blocked, instant, returned },
  );
}

{
  const { checkpoint, entries, currentKey, previousKey } =
    await import("./build/saves.js");
  const map = new Map();
  let full = "";
  const store = {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, data) => {
      if (key === full) throw Error("Storage full");
      map.set(key, data);
    },
  };
  const s = initial();
  const ticks = () => entries(store).map((e) => e.world?.tick);
  for (let i = 0; i < 8; i++) {
    step(s);
    checkpoint(store, s);
  }
  assert.deepEqual(ticks(), [8, 7, 6, 5]);
  checkpoint(store, s);
  assert.deepEqual(ticks(), [8, 7, 6, 5]);
  step(s);
  for (full of [currentKey, previousKey]) {
    assert.throws(() => checkpoint(store, s), /Storage full/);
    assert.deepEqual(ticks(), [8, 7, 6, 5]);
  }
  full = "";
  map.set(currentKey, '{"version":2,');
  assert.deepEqual(ticks(), [undefined, 7, 6, 5]);
  checkpoint(store, s);
  assert.deepEqual(ticks(), [9, 7, 6, 5]);
  map.set(previousKey, "[]]");
  assert.deepEqual(ticks(), [9]);
  for (const bad of [
    (v) => v.sites.push({ ...v.sites[1] }),
    (v) => (v.sites[1].id = v.next),
    (v) => (v.sites[1].kind = "invalid"),
    (v) => (v.sites[1].x = 31),
    (v) => (v.sites[1].work = 999),
    (v) => (v.sites[1].paint = null),
    (v) => (v.workers[1].id = 1),
    (v) => (v.workers[2].x = -521),
    (v) => v.workers[0].path.push({ x: 1, z: 33 }),
    (v) => (v.workers[0].phase = "Missing"),
    (v) => (v.coins = -1),
    (v) => (v.seed = undefined),
  ]) {
    const invalid = structuredClone(s);
    bad(invalid);
    assert.throws(() => checkpoint(store, invalid));
    assert.deepEqual(ticks(), [9]);
  }
  const { loadSave, clocks } = await import("./build/saves.js");
  const clock = { paused: true, speed: 3 };
  checkpoint(store, s, clock);
  const held = loadSave(store.getItem(currentKey));
  assert.deepEqual(held, s);
  assert.deepEqual(clocks.get(held), clock);
  checkpoint(store, s, { paused: false, speed: 6 });
  const ring = entries(store);
  assert.deepEqual(clocks.get(ring[1].world), clock);
  assert.equal(clocks.has(ring[2].world), false);
  console.log(
    "Four manual saves, quota failures on either write, broken history and 12 invalid snapshots passed",
  );
}

{
  const { checkpoint, entries } = await import("./build/saves.js");
  const town = initial(),
    plans = enclosure(town, { x: -18, z: -6 }, { x: 18, z: 18 }).plans;
  for (let x = -18; x <= 18; x += 6)
    for (let z = -6; z <= 18; z += 6) {
      if (town.sites.some((h) => h.x === x && h.z === z)) continue;
      const kind =
        x === 0 && z === 0
          ? "hall"
          : x === 0
            ? "farm"
            : z === 12
              ? "market"
              : "home";
      plans.push({ kind, x, z, vertical: false });
    }
  assert.equal(step(town, { type: "build", tick: 0, plans }), "");
  const data = new Map();
  const store = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (k, v) => data.set(k, v),
  };
  for (let i = 0; i < 20000; i++) {
    step(town);
    if (i % 200 === 0) checkpoint(store, town);
  }
  assert.equal(town.workers.length, 16);
  assert.equal(town.sites.length, 59);
  assert.ok(town.sites.every(complete));
  const recent = entries(store);
  assert.equal(recent.length, 4);
  for (const { world } of recent) {
    while (world.tick < town.tick) step(world);
    assert.deepEqual(world, town);
  }
  console.log(
    "100 saves of a 59-site town, all four retained versions agree after resuming",
  );
}

{
  const { crane, cranePose } = await import("./build/quarry.js");
  const { yardPoint, road } = await import("./build/sim.js");
  const { Layout } = await import("./build/layout.js");
  let checks = 0;
  for (const vertical of [false, true]) {
    const s = initial(),
      plan = { kind: "quarry", x: 0, z: 6, vertical };
    const l = new Layout();
    assert.equal(l.tap(s, plan, "quarry", 0, 0, !vertical), "");
    assert.equal(l.tap(s, plan, "quarry", 0, 0, vertical), "");
    assert.deepEqual(l.plans(s), [plan]);
    assert.equal(
      step(s, { tick: s.tick, type: "build", plans: l.plans(s) }),
      "",
    );
    const h = s.sites[2];
    while (s.tick < 650 && !s.workers.some((w) => w.phase === "Cutting stone"))
      step(s);
    const w = s.workers.find((w) => w.phase === "Cutting stone");
    assert.ok(w);
    const pickup = yardPoint(h, 2, 1);
    assert.deepEqual({ x: w.x / 5, z: w.z / 5 }, pickup);
    assert.deepEqual(road(s, h).path.at(-1), pickup);
    let prior;
    for (let i = 0; i <= 96; i++) {
      const copy = restore(JSON.stringify(s));
      const pose = crane(s, h);
      assert.deepEqual(pose, crane(copy, copy.sites[2]));
      assert.equal(pose.hasLoad, i < 50 || i >= 91);
      if (i === 49) {
        assert.ok(
          Math.abs(pose.hook.x - (pickup.x - 0.426 * Math.sin(pose.facing))) <
            1e-6,
        );
        assert.ok(
          Math.abs(pose.hook.z - (pickup.z + 0.426 * Math.cos(pose.facing))) <
            1e-6,
        );
        assert.equal(pose.lift, 0);
      }
      if (i === 50) assert.equal(w.stone, 1);
      for (let j = 0; j < 8; j++) {
        const q = crane(s, h, j / 8);
        const { x, z } = q.hook;
        assert.equal(structure(s, { eye: [x, 6, z], d: [0, -1, 0] }), h.id);
        assert.ok(q.lift >= 0 && q.lift <= 1.503);
        if (prior)
          assert.ok(
            Math.hypot(
              x - prior.hook.x,
              z - prior.hook.z,
              q.lift - prior.lift,
            ) < 0.033,
          );
        prior = q;
        checks++;
      }
      assert.equal(
        step(copy, { type: "remove", tick: copy.tick, id: h.id }),
        "",
      );
      for (let j = 0; j < 220; j++) step(copy);
      assert.equal(copy.stone, Number(i >= 50));
      step(s);
    }
    assert.deepEqual(crane(s, h), cranePose(h));
  }
  console.log(
    "Crane clearance, handoff, pickup paving, yaw, picking and 194 cancellations",
    checks,
  );
}

{
  const { wallMesh } = await import("./build/picking.js");
  for (let i = 0; i <= 3; i++) {
    const bytes = readMesh(
      new URL("./models/ashlar" + i + ".bin", import.meta.url),
    );
    wallMesh(i, new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    if (i === 0)
      for (let k = 0; k < bytes.byteLength; k += 12)
        assert.ok(Math.abs(bytes.readInt16LE(k)) >= 1.5 * 2048);
  }
  const { fallenArch } = await import("./build/gate.js");
  const rest = fallenArch(10);
  assert.equal(rest.length, 16);
  assert.deepEqual(fallenArch(1.29), rest);
  for (let i = 0; i <= 180; i++)
    for (const p of fallenArch(i / 120)) {
      assert.ok(p.lift > 0.14 && p.lift < 4.1);
      assert.ok(Math.abs(p.v) < 1.1 && Math.abs(p.u) < 2.1);
      assert.ok(Math.abs(p.u) > 1 || p.lift > 1.8);
    }
  for (const kind of ["gate", "wall"])
    for (const vertical of [false, true]) {
      let s = initial();
      const send = (type, data = {}) =>
        assert.equal(step(s, { type, tick: s.tick, ...data }), "");
      const wait = () => {
        for (let i = 0; i < 900; i++) step(s);
      };
      const edge = { kind, vertical, x: vertical ? 3 : 0, z: vertical ? 6 : 3 };
      send("build", {
        plans: [
          edge,
          { kind: "quarry", vertical: false, x: 0, z: vertical ? 6 : 0 },
        ],
      });
      wait();
      if (kind === "gate") send("toggle", { id: 3 });
      send("masonry", { id: 3 });
      wait();
      const through = (u, y) =>
        structure(s, {
          eye: vertical ? [6, y, u + 6] : [u, y, 6],
          d: vertical ? [-1, 0, 0] : [0, 0, -1],
        });
      for (let i = 3; i > 0; i--) {
        if (kind === "wall") {
          assert.equal(through(0, 1), 3);
          assert.equal(through(0, 1.65), i === 1 ? 4 : 3);
          assert.equal(through(0, 2.54), i === 3 ? 3 : 4);
          if (i === 3) {
            assert.equal(through(0, 3.36), 3);
            assert.notEqual(through(0.68, 3.36), 3);
          }
        } else assert.equal(through(0, 1.65), 3);
        send("weather", { id: 3 });
        s = restore(JSON.stringify(s));
      }
      assert.equal(through(0, 1.65), 4);
      for (const u of [-2.66, 2.66]) assert.equal(through(u, 2.3), 3);
      assert.equal(
        structure(s, { eye: [edge.x, 7, edge.z], d: [0, -1, 0] }),
        3,
      );
      send("repair", { id: 3 });
      wait();
      assert.equal(through(0, 1.65), 3);
    }
  console.log(
    "2896 falling arch samples and sight lines through both breached stone orientations passed",
  );
}

import { linkedWalls, wallTargets, projectDue } from "./build/sim.js";
{
  let s = initial();
  const act = (type, data = {}) => step(s, { type, ...data, tick: s.tick });
  const issue = (...args) => assert.equal(act(...args), "");
  const wait = (n) => {
    for (let i = 0; i < n; i++) step(s);
  };
  const enc = (await import("./build/sim.js")).enclosure;
  const plans = enc(s, { x: -12, z: -6 }, { x: 12, z: 6 }).plans;
  plans.push(
    { kind: "gate", x: 12, z: 3, vertical: false },
    { kind: "wall", x: 18, z: 21, vertical: false },
    ...[
      ["farm", 0, 0],
      ["home", 0, 6],
      ["home", -6, 6],
    ].map(([kind, x, z]) => ({ kind, x, z, vertical: false })),
  );
  issue("build", { plans });
  wait(2400);
  const group = () => linkedWalls(s, 3);
  const order = (action) => ({
    id: 3,
    action,
    ids: wallTargets(s, group(), action).map((h) => h.id),
  });
  assert.equal(group().length, 17);
  assert.equal(group().filter((h) => h.kind === "gate").length, 2);
  assert.equal(linkedWalls(s, 20).length, 1);
  const all = order("Stone");
  for (const ids of [
    [3],
    [...all.ids, 20],
    all.ids.map(() => 3),
    [],
    all.ids.slice().reverse(),
  ]) {
    assert.ok(act("walls", { ...all, ids }));
    assert.equal(s.sites.filter(projectDue).length, 0);
  }
  issue("walls", all);
  assert.ok(group().every((h) => h.request === "Stone" && complete(h)));
  assert.ok(act("walls", all));
  issue("schedule", { id: 4, schedule: "Hold" });
  issue("schedule", { id: 8, schedule: "Next" });
  issue("toggle", { id: 3 });
  issue("toggle", { id: 3 });
  issue("cross", { id: 3 });
  const copy = () => restore(JSON.stringify(s));
  s = copy();
  issue("walls", order("Cancel"));
  assert.ok(group().every((h) => !h.request && !h.schedule));
  wait(350);
  issue("walls", order("Stone"));
  for (const [i, bad] of [
    [0, "Stone"],
    [2, "Repair"],
    [4, "Other"],
  ]) {
    const broken = copy();
    broken.sites[i].request = bad;
    assert.throws(() => restore(JSON.stringify(broken)), /wall request/);
  }
  issue("schedule", { id: 4, schedule: "Hold" });
  issue("schedule", { id: 8, schedule: "Next" });
  issue("build", {
    plans: [
      { kind: "quarry", vertical: true, x: -6, z: 0 },
      { kind: "quarry", vertical: false, x: 6, z: 6 },
    ],
  });
  let control = copy(),
    first,
    loads = 0,
    resumes = 0,
    maxCrew = 0;
  for (let i = 0; i < 6700; i++) {
    step(s);
    step(control);
    if (i % 59 === 0) {
      s = copy();
      resumes++;
    }
    const sections = group();
    const inProgress = sections.filter((h) => h.upgrade);
    first ??= inProgress[0]?.id;
    maxCrew = Math.max(maxCrew, inProgress.length);
    loads = s.sites
      .filter((h) => h.kind === "quarry")
      .reduce((n, h) => n + h.output, 0);
    assert.equal(
      loads,
      s.stone + sections.filter((h) => h.masonry || h.upgrade).length,
    );
    assert.ok(sections.every((h) => !h.upgrade || h.repair));
  }
  assert.deepEqual(s, control);
  assert.equal(first, 8);
  assert.equal(group().filter((h) => h.masonry).length, 16);
  assert.equal(s.sites.find((h) => h.id === 4).schedule, "Hold");
  assert.ok(maxCrew > 1);
  assert.equal(s.sites.find((h) => h.id === 20).masonry, undefined);
  issue("schedule", { id: 4, schedule: "Normal" });
  wait(600);
  assert.ok(group().every((h) => h.masonry && h.hp === 3));
  for (const id of [3, 4, 6, 11, 16])
    for (let n = 0; n < 3; n++) issue("weather", { id });
  const fix = order("Repair");
  assert.equal(fix.ids.length, 5);
  issue("walls", fix);
  s = copy();
  wait(800);
  assert.ok(group().every((h) => h.masonry && h.hp === 3 && !h.request));
  console.log(
    "Connected masonry, delayed supply, isolated section, repair and cancellation passed",
    { loads, maxCrew, resumes },
  );
}

{
  const { enclosure, restorationLoss, forecastTown, bridgeOpen } =
    await import("./build/sim.js");
  let s = initial();
  const send = (type, data) =>
    assert.equal(step(s, { type, tick: s.tick, ...data }), "");
  send("build", enclosure(s, { x: -12, z: -6 }, { x: 12, z: 6 }));
  for (let i = 0; i < 2600; i++) step(s);
  const parts = linkedWalls(s, 3);
  assert.ok(bridgeOpen(s));
  send("toggle", { id: 3 });
  assert.ok(!bridgeOpen(s));
  for (let i = 0; i < 2; i++) send("weather", { id: 4 });
  assert.ok(bridgeOpen(s));
  const targets = wallTargets(s, parts, "Repair");
  const report = restorationLoss(s, targets);
  assert.ok(report.bridge && report.lots > 0);
  send("walls", { action: "Stone", id: 3, ids: parts.map((h) => h.id) });
  assert.equal(s.sites[3].request, "Stone");
  assert.ok(!bridgeOpen(forecastTown(s)));
  assert.ok(bridgeOpen(s));
  send("walls", { action: "Cancel", id: 3, ids: parts.map((h) => h.id) });
  assert.ok(bridgeOpen(forecastTown(s)));
  send("toggle", { id: 3 });
  assert.deepEqual(restorationLoss(s, targets), { bridge: false, lots: 0 });
  console.log(
    "Preview of the last breach matched bridge and lot cutoff, cancellation and gate reopening",
    report,
  );
}

{
  const { nested, strandedCrew } = await import("./gate-access.mjs");
  const { isolated, accessPlan, bridgeOpen, mill, enclosure } =
    await import("./build/sim.js");
  const cmd = (s, type, data) => step(s, { type, tick: s.tick, ...data });
  const tick = (s, n) => {
    while (n-- > 0) step(s);
  };
  const clone = (s) => restore(JSON.stringify(s));
  const reopen = (s, target, ids) => cmd(s, "reconnect", { target, ids });
  const target = { worker: 2 };
  for (const second of [true, false]) {
    const district = nested(second);
    const saved = JSON.stringify(district);
    assert.equal(
      district.workers.filter((w) => isolated(district, w)).length,
      2,
    );
    assert.equal(accessPlan(district, { worker: 1 }), undefined);
    const { steps, path } = accessPlan(district, target);
    const ids = steps.map((h) => h.id);
    assert.deepEqual(ids, [3, 15]);
    assert.equal(JSON.stringify(district), saved);
    assert.deepEqual(accessPlan(district, { site: 2 }).steps, steps);
    for (const bad of [[], [3], [15, 3], [3, 3], [3, 15, 4], undefined]) {
      assert.ok(reopen(district, target, bad));
      assert.ok(steps.every((h) => !h.open));
    }
    const replay = clone(district);
    assert.equal(reopen(district, target, ids), "");
    assert.equal(reopen(replay, target, ids), "");
    assert.ok(district.workers.every((w) => !isolated(district, w)));
    assert.deepEqual(route(district, mill, [path.at(-1)]), path.slice(1));
    assert.equal(district.sites.filter((h) => h.open).length, 2);
    tick(district, 100);
    tick(replay, 100);
    assert.deepEqual(district, replay);
  }
  const gap = nested();
  const id = 15;
  assert.equal(cmd(gap, "remove", { id }), "");
  assert.equal(
    cmd(gap, "build", {
      plans: [{ kind: "wall", vertical: false, x: 6, z: 3 }],
    }),
    "",
  );
  assert.equal(cmd(gap, "toggle", { id: 3 }), "");
  tick(gap, 900);
  const first = accessPlan(gap, { site: 2 });
  assert.equal(first.conversion.kind, "wall");
  assert.ok(
    reopen(
      gap,
      { site: 2 },
      first.steps.map((h) => h.id),
    ),
  );
  assert.equal(cmd(gap, "fitGate", { id: first.conversion.id }), "");
  tick(gap, 900);
  assert.equal(accessPlan(gap, { site: 2 }), undefined);
  const town = initial();
  assert.equal(
    cmd(town, "build", enclosure(town, { x: -6, z: -6 }, { x: 6, z: 0 })),
    "",
  );
  tick(town, 1500);
  assert.equal(cmd(town, "toggle", { id: 3 }), "");
  assert.ok(!bridgeOpen(town));
  assert.equal(reopen(town, { bridge: true }, [3]), "");
  assert.ok(bridgeOpen(town));
  let cargo = strandedCrew();
  assert.ok(cargo.workers.every((w) => isolated(cargo, w) && w.blocked));
  const expected = cargo.sites.map((h) => h.output);
  const before = cargo.stone;
  const grain = cargo.workers.find((w) => w.cargo).cargo;
  assert.equal(cargo.workers.filter((w) => w.stone).length, 2);
  assert.equal(grain, 3);
  const next = clone(cargo);
  for (const world of [cargo, next]) {
    assert.equal(reopen(world, target, [3]), "");
    assert.ok(world.workers.every((w) => !w.blocked && !isolated(world, w)));
  }
  for (let i = 0; i < 235; i++) {
    step(cargo);
    step(next);
    cargo = clone(cargo);
    assert.deepEqual(next, cargo);
  }
  for (let i = 0; i < cargo.sites.length; i++) {
    const h = cargo.sites[i];
    assert.equal(
      h.output,
      expected[i] + (h.kind === "quarry" ? 1 : h.kind === "farm" ? grain : 0),
    );
  }
  assert.equal(cargo.stone, before + 2);
  console.log(
    "Nested gate recovery, spare exit, conversion, bridge, three stranded loads and 235 consecutive reloads passed",
  );
}

{
  const { perimeter, accessPlan, reachable } = await import("./build/sim.js");
  const base = initial(),
    plans = [];
  const doorways = [
    [0, -3],
    [-3, 6],
    [3, 0],
    [0, 3],
    [6, 3],
    [3, 6],
  ];
  for (const x of [0, 6])
    for (const z of [0, 6])
      for (const p of perimeter({ x, z }, { x, z })) {
        if (plans.some((q) => q.x === p.x && q.z === p.z)) continue;
        if (doorways.some(([u, v]) => u === p.x && v === p.z)) p.kind = "gate";
        plans.push(p);
      }
  assert.equal(step(base, { type: "build", plans, tick: 0 }), "");
  for (let i = 0; i < 2000; i++) step(base);
  assert.ok(base.sites.every(complete));
  const doorIds = base.sites.filter((h) => h.kind === "gate").map((h) => h.id);
  assert.equal(doorIds.length, 6);
  const states = Array.from({ length: 64 }, (_, mask) => {
    const s = restore(JSON.stringify(base));
    for (let i = 0; i < doorIds.length; i++)
      if (!(mask & (1 << i)))
        assert.equal(
          step(s, { type: "toggle", id: doorIds[i], tick: s.tick }),
          "",
        );
    return { s, mask, connected: reachable(s, s.sites[1]) };
  });
  for (const { s, mask, connected } of states) {
    const plan = accessPlan(s, { site: 2 });
    if (connected) {
      assert.ok(!plan);
      continue;
    }
    const min = Math.min(
      ...states
        .filter((v) => v.connected && (mask & v.mask) === mask)
        .map(
          (v) => doorIds.filter((_, i) => (v.mask ^ mask) & (1 << i)).length,
        ),
    );
    assert.equal(plan.steps.length, min);
    assert.ok(!plan.conversion);
    const ids = plan.steps.map((h) => h.id);
    assert.equal(
      step(s, { type: "reconnect", target: { site: 2 }, ids, tick: s.tick }),
      "",
    );
    assert.ok(reachable(s, s.sites[1]));
  }
  console.log(
    "Minimal gate count matched exhaustive search across 64 configurations of four linked courts",
  );
}

{
  const { court } = await import("./gate-access.mjs");
  const { lookoutLit } = await import("./build/sim.js");
  const { pennant } = await import("./build/trace.js");
  let widest = 0;
  for (const courses of [8, 12, 17]) {
    const mesh = readMesh(
      new URL("./models/watch" + courses + ".bin", import.meta.url),
    );
    assert.ok(mesh.length > 0 && mesh.length % 36 === 0);
    for (let i = 0; i < mesh.length; i += 12) {
      const x = mesh.readInt16LE(i) / 2048,
        y = mesh.readInt16LE(i + 2) / 2048,
        z = mesh.readInt16LE(i + 4) / 2048;
      if (y < 2.08) widest = Math.max(widest, Math.hypot(x, z));
    }
  }
  assert.ok(widest < 0.855);
  for (const second of [true, false]) {
    let s = court(second);
    const send = (type, id) =>
      assert.equal(step(s, { type, tick: s.tick, id }), "");
    const check = (expected) => {
      const posts = lookouts(s);
      assert.equal(posts.length, 4);
      assert.ok(posts.every((p) => lookoutLit(s, p) === expected));
    };
    check(true);
    send("toggle", 3);
    check(second);
    if (second)
      send("toggle", s.sites.find((h) => h.kind === "gate" && h.id !== 3).id);
    check(false);
    s = restore(JSON.stringify(s));
    check(false);
    send("weather", 3);
    check(false);
    send("weather", 3);
    check(true);
    send("repair", 3);
    for (let i = 0; i < 550; i++) step(s);
    check(false);
    send("toggle", 3);
    check(true);
  }
  for (const lit of [false, true])
    for (const courses of [12, 17]) {
      const tower = { x: 3, z: 9, stone: true, courses };
      for (let frame = 0; frame < 120; frame++)
        for (let i = 0; i <= 14; i++) {
          const p = pennant(tower, lit, frame / 30, i / 14, 1);
          assert.ok(p[1] > courses * 0.335 + 1.75);
        }
    }
  console.log(
    "Tower clearance, 7200 pennant poses and gallery lights with alternate gate, breach and repair passed",
    widest,
  );
}

{
  const { ovenCost, bakeTicks, breadPrice, breadExport } =
    await import("./build/sim.js");
  const { hearths } = await import("./build/houses.js");
  const send = (s, type, data = {}) =>
    step(s, { type, tick: s.tick, id: 3, ...data });
  const clone = (s) => restore(JSON.stringify(s));
  const wait = (s, n) => {
    while (n-- > 0) step(s);
  };
  const until = (s, f) => {
    const start = s.tick;
    while (!f()) {
      step(s);
      assert.ok(s.tick - start < 2500, "bakehouse stalled");
    }
  };
  const s = initial();
  assert.equal(
    send(s, "build", {
      plans: [{ kind: "market", x: 0, z: 6, vertical: false }],
    }),
    "",
  );
  until(s, () => s.coins === ovenCost - 3);
  assert.ok(send(s, "bakehouse"));
  until(s, () => s.coins === ovenCost);
  assert.equal(s.grain, 0);
  assert.equal(send(s, "bakehouse"), "");
  assert.equal(s.coins, 0);
  assert.ok(send(s, "bakehouse"));
  assert.equal(s.sites[2].bakery, "building");
  let resumed = clone(s);
  for (let j = 0; j < 350; j++) {
    step(s);
    step(resumed);
    resumed = clone(resumed);
    assert.deepEqual(resumed, s);
  }
  assert.equal(s.sites[2].bakery, "ready");
  assert.ok(hearths(s).some((p) => p.y === 5.561));
  assert.equal(structure(s, { eye: [0.825, 8, 5.869], d: [0, -1, 0] }), 3);
  assert.equal(send(s, "reserveGrain", { id: 1 }), "");
  s.grain = 4;
  wait(s, 200);
  assert.ok(s.workers.every((w) => !w.job));
  s.grain += 2;
  until(s, () => s.workers.some((w) => w.phase === "Baking"));
  const baker = s.workers.find((w) => w.phase === "Baking");
  assert.equal(s.grain, 4);
  assert.deepEqual([baker.x, baker.z], [0, 40]);
  const start = clone(s);
  wait(s, bakeTicks);
  assert.ok(baker.bread);
  assert.equal(s.coins, 0);
  wait(s, 14);
  assert.equal(s.coins, breadPrice);
  assert.equal(s.sites[2].output, ovenCost + breadPrice);
  assert.ok(!baker.bread && !baker.cargo);
  const invalid = clone(start);
  invalid.workers[baker.id - 1].bread = true;
  assert.throws(() => clone(invalid), /bread/);
  const ship = clone(start);
  assert.equal(send(ship, "tradeRoute"), "");
  let tries = 0;
  while (ship.coins === 0) {
    const paused = clone(ship),
      w = paused.workers[baker.id - 1];
    const value = w.payment || (w.bread ? breadPrice : 0);
    assert.equal(send(paused, "remove"), "");
    const after = clone(paused);
    wait(after, 550);
    assert.ok(
      after.workers.every((w) => !w.job && !w.cargo && !w.payment && !w.bread),
    );
    assert.equal(after.coins, value);
    assert.equal(after.grain, value ? 4 : 6);
    step(ship);
    tries++;
    assert.ok(tries < 1100);
  }
  assert.equal(ship.coins, breadExport);
  assert.deepEqual(
    ship.freight.map((f) => f.bread),
    [true],
  );
  assert.equal(ship.sites[2].output, ovenCost + breadExport);
  const busy = initial();
  busy.coins = ovenCost;
  assert.equal(
    send(busy, "build", {
      plans: [{ kind: "market", x: 0, z: 6, vertical: false }],
    }),
    "",
  );
  until(busy, () => busy.workers.some((w) => w.phase === "Supplying market"));
  assert.equal(send(busy, "bakehouse"), "");
  assert.equal(busy.sites[2].bakery, "ordered");
  const { forecastTown: finished, road: paveTo } =
    await import("./build/sim.js");
  const planned = finished(busy);
  assert.deepEqual(paveTo(planned, planned.sites[2]).path.at(-1), {
    x: 0,
    z: 8,
  });
  assert.equal(busy.sites[2].bakery, "ordered");
  const cancel = clone(busy);
  assert.equal(send(cancel, "remove"), "");
  wait(cancel, 200);
  assert.equal(cancel.coins, ovenCost);
  assert.equal(cancel.grain, 8);
  until(busy, () => busy.sites[2].bakery === "building");
  assert.equal(busy.coins, 3);
  until(busy, () => busy.coins === 3 + breadPrice);
  console.log(
    "Bakehouse, timber construction, grain reserve, active sale, exports, 350 resumes and cancellations",
    tries,
  );
}

{
  const { square } = await import("./build/sim.js");
  const buy = (s, id = 1) => step(s, { type: "square", tick: s.tick, id });
  const s = initial();
  assert.match(buy(s), /crowns/);
  assert.equal(s.trackVersion, 0);
  s.coins = 20;
  const q = square(s, s.sites[0]);
  assert.equal(q.cells.length, 16);
  assert.equal(q.cost, 6);
  assert.equal(buy(s), "");
  assert.equal(s.coins, 14);
  assert.equal(square(s, s.sites[0]).cost, 0);
  assert.match(buy(s), /already/);
  assert.equal(s.coins, 14);
  const trip = (town) => {
    const w = town.workers[0];
    w.x = -30;
    w.z = -40;
    step(town, {
      tick: town.tick,
      type: "build",
      plans: [{ kind: "farm", x: 0, z: 6, vertical: false }],
    });
    let ticks = 1;
    while (w.x !== mill.x * 5 || w.z !== mill.z * 5) {
      step(town);
      assert.ok(++ticks < 100);
    }
    return ticks;
  };
  assert.equal(trip(initial()), 40);
  assert.equal(trip(restore(JSON.stringify(s))), 24);
  const mixed = initial();
  mixed.coins = 40;
  assert.equal(step(mixed, { tick: 0, type: "pave", id: 2 }), "");
  const prev = mixed.coins;
  const shared = square(mixed, mixed.sites[1]);
  assert.ok(shared.cells.length < 16);
  assert.equal(buy(mixed, 2), "");
  assert.equal(mixed.coins, prev - shared.cost);
  assert.equal(step(mixed, { type: "remove", id: 2, tick: mixed.tick }), "");
  assert.ok(shared.cells.every((p) => mixed.tracks[p.x + p.z * 64] === paved));
  assert.match(buy(mixed, 2), /finished/);
  for (const [x, z] of [
    [-18, -6],
    [18, -6],
    [-18, 18],
    [18, 18],
  ]) {
    const a = initial();
    a.coins = 12;
    step(a, {
      type: "build",
      tick: 0,
      plans: [{ kind: "market", x, z, vertical: false }],
    });
    assert.match(buy(a, 3), /finished/);
    while (!complete(a.sites[2])) {
      step(a);
      assert.ok(a.tick < 2000);
    }
    assert.equal(buy(a, 3), "");
    assert.equal(square(restore(JSON.stringify(a)), a.sites[2]).cost, 0);
  }
  console.log(
    "Across mill court 40 → 24 ticks, street credit, removal and four boundary squares passed",
  );
}

{
  const { tops } = await import("./stall-meshes.mjs");
  assert.ok(tops[1] > 5.5 && tops[3] > 5.1 && tops[2] < 4.4);
  const { Layout } = await import("./build/layout.js");
  const town = initial();
  const layout = new Layout();
  for (let style = 0; style < 4; style++)
    assert.equal(
      layout.tap(town, { x: (style - 2) * 6, z: 6 }, "market", style, style),
      "",
    );
  assert.equal(
    step(town, { type: "build", plans: layout.plans(town), tick: 0 }),
    "",
  );
  for (let i = 0; i < 1100; i++) step(town);
  assert.deepEqual(
    restore(JSON.stringify(town))
      .sites.slice(2)
      .map((h) => [h.paint, h.facing, complete(h)]),
    [0, 1, 2, 3].map((i) => [i, i, true]),
  );
  const s = initial();
  step(s, {
    type: "build",
    plans: [{ kind: "market", x: 0, z: 6, vertical: false }],
    tick: 0,
  });
  for (let i = 0; i < 400; i++) step(s);
  assert.ok(complete(s.sites[2]));
  for (let style = 0; style < 4; style++)
    for (let turn = 0; turn < 4; turn++) {
      s.sites[2].paint = style;
      s.sites[2].facing = turn;
      const c = Math.cos((turn * Math.PI) / 2),
        sn = Math.sin((turn * Math.PI) / 2);
      const at = (x, y, z, dy) =>
        structure(s, {
          eye: [x * c - z * sn, y, 6 + x * sn + z * c],
          d: [0, dy, 0],
        });
      for (let i = -10; i <= 10; i++) {
        assert.equal(at(i * 0.21, 5, 1.32, -1), 3);
        assert.equal(at(i * 0.21, style === 0 ? 3.45 : 3.81, 1.32, 1), 0);
        assert.equal(at(i * 0.21, 5, -1.98, -1), 0);
      }
      assert.equal(at(1.83, 4.03, -0.26, 1), 3);
      assert.equal(at(0, 4.62, -0.26, 1), style === 1 ? 3 : 0);
      assert.equal(at(1.092, 4.59, -0.26, 1), style === 3 ? 3 : 0);
    }
  console.log(
    "Market awning, finials and empty corners selected across four rotations",
  );
}

{
  const { sceneTarget } = await import("./build/picking.js");
  const s = initial();
  assert.equal(
    step(s, {
      tick: 0,
      type: "build",
      plans: [{ kind: "wall", x: 0, z: 3, vertical: false }],
    }),
    "",
  );
  for (let j = 0; j < 450; j++) step(s);
  const wall = s.sites[2];
  assert.ok(complete(wall));
  const ray = { eye: [0, 1, 7], d: [0, 0, -1] };
  const aim = (...people) =>
    sceneTarget(
      s,
      ray,
      0,
      people.map((z) => ({ x: 0, z })),
    );
  assert.deepEqual(aim(2), { site: wall.id, worker: -1 });
  assert.deepEqual(aim(2, 4), { site: 0, worker: 1 });
  assert.deepEqual(aim(4, 5), { site: 0, worker: 1 });
  wall.masonry = true;
  for (let hp = 3; hp >= 0; hp--) {
    wall.hp = hp;
    assert.equal(aim(2).worker, hp ? -1 : 0);
    assert.equal(aim(2, 4).worker, 1);
  }
  const bridge = { eye: [-16, 2.53, -16], d: [0, 0, -1] };
  assert.equal(sceneTarget(s, bridge, 0, [{ x: -16, z: -21 }]).worker, 0);
  console.log(
    "Picked nearest villager on the bridge, in front of masonry and beyond a breach",
  );
}

{
  const { court, supplies } = await import("./gate-access.mjs");
  const { gateCrew, previewGate, linkedWalls, wallTargets } =
    await import("./build/sim.js");
  const send = (s, type, id = 3) => step(s, { type, id, tick: s.tick });
  const copy = (s) => restore(JSON.stringify(s));
  const finish = (s) => {
    let ticks = 0;
    while (s.sites[2].open) {
      assert.ok(s.sites[2].closing);
      const backup = copy(s);
      step(s);
      step(backup);
      assert.deepEqual(s, backup);
      assert.ok(++ticks < 240);
    }
    assert.equal(s.sites[2].closing, undefined);
    assert.equal(gateCrew(s, s.sites[2]).length, 0);
    assert.equal(previewGate(s, s.sites[2]).busy(), false);
    return ticks;
  };
  const a = court();
  assert.equal(send(a, "cross"), "");
  assert.equal(send(a, "closeWhenClear"), "");
  assert.ok(a.sites[2].closing);
  assert.ok(send(a, "cross"));
  assert.ok(
    !wallTargets(a, linkedWalls(a, 3), "Stone").some((h) => h.id === 3),
  );
  const cancel = copy(a),
    broken = copy(a),
    remove = copy(a);
  assert.equal(send(cancel, "keepOpen"), "");
  for (let i = 0; i < 120; i++) step(cancel);
  assert.equal(cancel.sites[2].open, true);
  assert.ok(!cancel.sites[2].closing);
  assert.equal(send(broken, "weather"), "");
  assert.ok(copy(broken).sites[2].closing);
  assert.equal(send(broken, "weather"), "");
  assert.equal(copy(broken).sites[2].closing, undefined);
  assert.equal(send(remove, "remove"), "");
  assert.ok(!copy(remove).sites.some((h) => h.id === 3));
  for (const patch of [
    { closing: "yes" },
    { hp: 0 },
    { open: false },
    { kind: "wall" },
  ]) {
    const bad = copy(a);
    Object.assign(bad.sites[2], patch);
    assert.throws(() => copy(bad));
  }
  const crossed = finish(a);
  assert.equal(a.workers[1].z, 50);
  const behind = supplies();
  let loads = 0,
    timings = 0,
    longest = 0;
  for (let i = 0; i < 680; i++) {
    if (previewGate(behind, behind.sites[2]).busy()) {
      const s = copy(behind),
        gate = s.sites[2];
      const crew = gateCrew(s, gate);
      loads += crew.filter((w) => w.timber || w.stone).length;
      const arrivals = s.workers.filter((w) => !crew.includes(w));
      assert.equal(send(s, "closeWhenClear"), "");
      longest = Math.max(longest, finish(s));
      assert.ok(
        arrivals.every(
          (w) =>
            Math.abs(w.z / 5 - gate.z) >= 1 || Math.abs(w.x / 5 - gate.x) >= 2,
        ),
      );
      assert.equal(send(s, "toggle"), "");
      for (let j = 0; j < 90; j++) step(s);
      assert.deepEqual(copy(s), s);
      timings++;
    }
    step(behind);
  }
  assert.ok(loads > 0 && timings > 10);
  for (const vertical of [false, true]) {
    const t = initial();
    const plan = {
      x: vertical ? 3 : 0,
      z: vertical ? 0 : 3,
      vertical,
      kind: "gate",
    };
    step(t, { tick: 0, type: "build", plans: [plan] });
    for (let j = 0; j < 500; j++) step(t);
    for (const [i, w] of t.workers.entries()) {
      w.x = 5 * (plan.x + (vertical ? 0 : i - 1));
      w.z = 5 * (plan.z + (vertical ? i - 1 : 0));
      w.phase = "Idle";
      w.time = 0;
      w.path = [];
    }
    assert.equal(send(t, "closeWhenClear"), "");
    assert.equal(t.workers.filter((w) => w.phase === "Clearing").length, 3);
    finish(t);
  }
  console.log(
    "Close after crossing, cancel, storm, demolition, three idle occupants and loaded traffic",
    { crossed, loads, timings, longest },
  );
}

{
  const { panels, opening, avoidPanels, swingTicks } =
    await import("./build/gate.js");
  const mesh = {};
  for (const n of ["leaf", "return"]) {
    const pts = new Map();
    for (const hp of [1, 2]) {
      const b = readMesh(
        new URL("./models/" + n + hp + ".bin", import.meta.url),
      );
      for (let i = 0; i < b.length; i += 12) {
        const x = b.readInt16LE(i) / 2048,
          z = b.readInt16LE(i + 4) / 2048;
        pts.set(x + ":" + z, [x, z]);
      }
    }
    mesh[n] = [...pts.values()];
  }
  let gap = 10,
    taps = 0;
  for (const vertical of [false, true]) {
    const gate = { x: vertical ? 3 : 0, z: vertical ? 0 : 3, vertical };
    const spot = (u, v) => ({
      x: gate.x + (vertical ? -v : u),
      z: gate.z + (vertical ? u : v),
    });
    for (let i = 0; i <= 150; i++) {
      const amount = i / 150;
      const doors = panels(gate, vertical ? Math.PI / 2 : 0, amount);
      let low = 0,
        high = 0;
      for (const { name, angle, x, z } of doors) {
        for (const [u, v] of mesh[name]) {
          const depth = vertical
            ? gate.x - (x + Math.cos(angle) * u - Math.sin(angle) * v)
            : z + Math.sin(angle) * u + Math.cos(angle) * v - gate.z;
          low = Math.min(low, depth);
          high = Math.max(high, depth);
        }
      }
      for (const side of [-1, 1]) {
        const render = spot(1, side * 0.2);
        avoidPanels(gate, amount, render, spot(1, side));
        const depth = vertical ? gate.x - render.x : render.z - gate.z;
        gap = Math.min(gap, side > 0 ? depth - high : low - depth);
        taps++;
      }
    }
    const town = initial();
    step(town, {
      type: "build",
      tick: town.tick,
      plans: [{ ...gate, kind: "gate" }],
    });
    for (let j = 0; j < 500; j++) step(town);
    const toggle = (s) => step(s, { type: "toggle", id: 3, tick: s.tick });
    const h = town.sites[2];
    assert.equal(toggle(town), "");
    for (let k = 1; k < swingTicks; k++) {
      assert.equal(h.swing, swingTicks - k);
      const back = restore(JSON.stringify(town));
      assert.equal(opening(back.sites[2]), opening(h));
      assert.equal(toggle(back), "");
      assert.equal(
        opening(back.sites[2]),
        opening({ open: true, swing: h.swing + 1 }),
      );
      step(town);
    }
    assert.equal(h.swing, undefined);
    assert.equal(toggle(town), "");
    for (let j = 1; j < swingTicks; j++) {
      assert.equal(h.swing, j);
      assert.deepEqual(restore(JSON.stringify(town)), town);
      step(town);
    }
    assert.equal(opening(h), 1);
  }
  console.log(
    "Folding gate, shoulder clearance, mid-swing restore and reversal",
    gap,
    taps,
  );
  assert.ok(gap >= 0.313);
}

{
  const { nested } = await import("./gate-access.mjs");
  const town = nested();
  const door = town.sites.find((h) => h.kind === "gate" && h.z === 3);
  const issue = (type) => step(town, { type, tick: town.tick, id: door.id });
  assert.equal(issue("toggle"), "");
  for (let j = 0; j < 12; j++) step(town);
  const w = town.workers[0];
  Object.assign(w, {
    phase: "Returning timber",
    job: 0,
    home: 0,
    timber: 1,
    path: [],
    x: 5 * door.x,
    z: 5 * door.z,
    blocked: false,
  });
  step(town);
  assert.ok(w.blocked);
  assert.equal(issue("closeWhenClear"), "");
  for (let j = 0; j < 55; j++) {
    step(town);
    assert.deepEqual(restore(JSON.stringify(town)), town);
  }
  assert.ok(w.blocked);
  assert.equal(w.timber, 1);
  assert.equal(door.open, false);
  assert.ok(Math.abs(w.z / 5 - door.z) >= 1);
  const before = town.sites[0].stock;
  const saved = restore(JSON.stringify(town));
  const outer = town.sites.find((h) => h.kind === "gate" && h.id !== door.id);
  for (const world of [town, saved]) {
    assert.equal(
      step(world, { type: "toggle", id: outer.id, tick: world.tick }),
      "",
    );
    for (let j = 0; j < 310; j++) step(world);
  }
  assert.deepEqual(town, saved);
  assert.equal(town.sites[0].stock, before + 1);
  assert.equal(w.timber, 0);
  assert.equal(door.open, false);
  console.log(
    "Stranded timber load held clear of the inner gate and returned through the outer gate",
  );
}

{
  const { court } = await import("./gate-access.mjs");
  const { opening, swingTicks } = await import("./build/gate.js");
  const { Crowd } = await import("./build/crowd.js");
  const town = court();
  const send = (s, type) => step(s, { tick: s.tick, type, id: 3 });
  assert.equal(send(town, "cross"), "");
  assert.equal(send(town, "closeWhenClear"), "");
  while (town.sites[2].open) {
    assert.ok(town.tick < 1600);
    step(town);
  }
  for (let j = 0; j < 15; j++) step(town);
  const w = town.workers[1];
  assert.equal(w.z, 50);
  for (const rate of [1, 3, 6]) {
    for (const fps of [24, 30, 60, 90]) {
      const s = restore(JSON.stringify(town));
      const crowd = new Crowd();
      const h = s.sites[2];
      crowd.update(s, 0);
      let tick = 0,
        passed = false;
      for (let frame = 1; frame <= fps * 2; frame++) {
        const now = (frame * rate * 20) / fps;
        while (tick < Math.floor(now)) {
          if (tick === 0) assert.equal(send(s, "toggle"), "");
          else if (tick === 1) assert.equal(send(s, "cross"), "");
          else if (tick === 2) assert.equal(send(s, "closeWhenClear"), "");
          else step(s);
          tick++;
          if (h.open && tick < swingTicks) assert.equal(s.workers[1].z, 50);
          if (s.workers[1].z === 45) {
            assert.equal(opening(h), 1);
            passed = true;
          }
        }
        const pose = crowd.update(s, 1000 / fps, now - tick)[1];
        if (opening(h, now - tick) < 1)
          assert.ok(Math.abs(pose.z - h.z) > 0.525);
      }
      assert.ok(passed);
      assert.equal(s.workers[1].z, 40);
      assert.equal(h.open, false);
      assert.equal(opening(h), 0);
    }
  }
  console.log(
    "Ivor waited for both panels, crossed and triggered closure at 1x/3x/6x and 24–90 frames per second",
  );
}

{
  const { benchmark } = await import("./expansion.mjs");
  const base = benchmark(false),
    fast = benchmark(true),
    replay = benchmark(true, true);
  assert.deepEqual(fast, replay);
  assert.equal(fast.state.sites.length, 59);
  assert.equal(fast.state.workers.length, 16);
  assert.ok(fast.finished > 0 && fast.food > 0 && fast.timber > 0);
  assert.ok(fast.times[16] < base.times[16]);
  assert.ok(fast.finished < base.finished);
  assert.ok(fast.food < base.food);
  assert.deepEqual(
    fast.state.sites.map((h) => h.id),
    base.state.sites.map((h) => h.id),
  );
  console.log(
    "Guild growth on 57 projects · first harvest / completion / sixteenth arrival",
    [base.food, base.finished, base.times[16]],
    [fast.food, fast.finished, fast.times[16]],
  );
}
{
  const { guild } = await import("./build/sim.js");
  const s = initial();
  const send = (type, data) => step(s, { type, tick: s.tick, ...data });
  const plan = (kind, x, z) => ({ kind, x, z, vertical: false });
  const build = (plans) => assert.equal(send("build", { plans }), "");
  const advance = (n) => {
    while (n-- > 0) step(s);
  };
  build([plan("hall", 0, 0)]);
  assert.ok(send("growth", { id: 3 }));
  advance(400);
  assert.ok(send("growth", { id: 2 }));
  assert.equal(send("assign", { worker: 3, priority: "Build" }), "");
  build([
    ...line(plan("wall", -18, 15), 7),
    plan("home", -6, 0),
    plan("home", 12, 0),
    plan("farm", 0, -6),
    plan("wood", 12, 6),
  ]);
  const active = s.workers.map((w) => w.job);
  const held = s.sites.at(-4),
    far = s.sites.at(-3),
    next = s.sites.at(-1);
  assert.equal(send("schedule", { id: held.id, schedule: "Hold" }), "");
  assert.equal(send("schedule", { id: next.id, schedule: "Next" }), "");
  assert.equal(send("growth", { id: 3 }), "");
  assert.deepEqual(
    s.workers.map((w) => w.job),
    active,
  );
  assert.ok(guild(s).growth);
  const copy = restore(JSON.stringify(s));
  const newJobs = [];
  for (let j = 0; j < 1500; j++) {
    step(s);
    step(copy);
    for (const w of s.workers) {
      if (w.job && !active.includes(w.job) && !newJobs.includes(w.job))
        newJobs.push(w.job);
    }
    assert.ok(!held.work);
  }
  assert.equal(newJobs[0], next.id);
  assert.ok(newJobs.slice(0, 4).includes(far.id));
  assert.deepEqual(copy, s);
  assert.equal(s.workers[2].priority, "Build");
  assert.equal(held.schedule, "Hold");
  assert.equal(send("growth", { id: 3 }), "");
  assert.equal(guild(s).growth, undefined);
  assert.equal(send("schedule", { id: held.id, schedule: "Normal" }), "");
  advance(650);
  assert.ok(complete(held));
  assert.equal(send("remove", { id: 3 }), "");
  assert.ok(!guild(s));
  assert.ok(send("growth", { id: 3 }));
  const bad = structuredClone(s);
  bad.sites[1].growth = true;
  assert.throws(() => restore(JSON.stringify(bad)));
  console.log(
    "Growth respected prior trips, Next, Hold, specialist, restored order and guild removal",
  );
}

{
  const { court } = await import("./gate-access.mjs");
  const { guild } = await import("./build/sim.js");
  const s = court();
  const cmd = (type, id) => step(s, { type, id, tick: s.tick });
  assert.equal(
    step(s, {
      type: "build",
      tick: s.tick,
      plans: [{ kind: "hall", x: 0, z: 0, vertical: false }],
    }),
    "",
  );
  for (let j = 0; j < 640; j++) step(s);
  const h = guild(s);
  assert.ok(h);
  assert.equal(cmd("growth", h.id), "");
  assert.equal(cmd("toggle", 3), "");
  assert.equal(guild(s), undefined);
  assert.ok(cmd("growth", h.id));
  assert.equal(h.growth, true);
  const copy = restore(JSON.stringify(s));
  assert.equal(step(copy, { type: "toggle", tick: copy.tick, id: 3 }), "");
  assert.equal(guild(copy).growth, true);
  assert.equal(step(copy, { type: "growth", tick: copy.tick, id: h.id }), "");
  assert.equal(guild(copy).growth, undefined);
  console.log(
    "Guild policy suspended on isolation, retained after reload and resumed on reconnection",
  );
}

{
  const { valley } = await import("./expansion.mjs");
  const { sites } = valley();
  const roots = new Float32Array(
    planting()
      .filter((t) => !t.ground)
      .flatMap((t) => t.roots),
  );
  const visibility = new Uint8Array(roots.length / 8).fill(255);
  let hidden = 0;
  for (let i = 0; i < 144; i++) {
    const yaw = (i * Math.PI) / 72,
      pitch = 0.65,
      c = Math.cos(yaw),
      s = Math.sin(yaw),
      h = Math.cos(pitch),
      v = Math.sin(pitch);
    const F = [-s * h, -v, -c * h],
      R = [c, 0, -s],
      U = [-s * v, h, -c * v],
      eye = [52 * s * h, 1.85 + 52 * v, 6 + 52 * c * h];
    const frame = plotRays({ F, R, U, eye }, 1.6, 6, sites);
    const draft = plotRays(frame.view, 1.6, 6, [], sites);
    revealPlots(roots, visibility, frame);
    assert.equal(revealPlots(roots, visibility, draft), false);
    for (let j = 0; j < visibility.length; j++)
      if (!visibility[j]) {
        const k = j * 8;
        const d =
          (roots[k] - eye[0]) * F[0] +
          (roots[k + 1] + 0.64 * roots[k + 3] - eye[1]) * F[1] +
          (roots[k + 2] - eye[2]) * F[2];
        assert.ok(d < frame.far && d + roots[k + 3] * 0.4 > 6);
        hidden++;
      }
    revealPlots(roots, visibility, plotRays(frame.view, 1.6, 6, []));
    assert.ok(visibility.every((x) => x === 255));
  }
  assert.ok(hidden > 144);
  const view = { eye: [0, 3, 40], F: [0, 0, -1], R: [1, 0, 0], U: [0, 1, 0] };
  const trees = Float32Array.from(
    [30, 10, 42].flatMap((z) => [0, 0, z, 5, 1, 0, 0, 0]),
  );
  const fades = new Uint8Array(3).fill(255);
  const active = plotRays(view, 1.6, 1, [], [{ kind: "gate", x: 0, z: 21 }]);
  assert.ok(revealPlots(trees, fades, active, 0.05));
  assert.deepEqual([...fades], [170, 255, 255]);
  revealPlots(trees, fades, active, 0.15);
  assert.deepEqual([...fades], [0, 255, 255]);
  console.log("144 orbits, draft and placed sight lines matched", hidden);
}

{
  const s = initial();
  let count = 0;
  for (let x = -18; x <= 18; x += 6)
    for (let z = -6; z <= 18; z += 6)
      for (let u = x; u <= 18; u += 6)
        for (let v = z; v <= 18; v += 6) {
          const a = { x, z },
            b = { x: u, z: v };
          const one = new Layout(),
            two = new Layout();
          const seeded = s.seed;
          const style = count++ % 4;
          const msg = one.fill(s, a, b, "home", style);
          assert.equal(msg, two.fill(s, b, a, "home", style));
          assert.deepEqual(one.draft, two.draft);
          const lots = one.draft.lots;
          assert.equal(
            lots.length,
            ((u - x) / 6 + 1) * ((v - z) / 6 + 1) -
              s.sites.filter(
                (h) => h.x >= x && h.x <= u && h.z >= z && h.z <= v,
              ).length,
          );
          assert.equal(!!msg, !lots.length);
          for (const p of lots) {
            assert.ok(
              p.paint >= 0 && p.paint <= 3 && p.facing >= 0 && p.facing <= 3,
            );
            for (const q of [...s.sites, ...lots])
              if (
                q.kind === "home" &&
                Math.abs(q.x - p.x) + Math.abs(q.z - p.z) === 6
              )
                assert.notEqual(p.paint, q.paint);
          }
          assert.equal(s.seed, seeded);
          one.undo();
          assert.ok(!one.draft.lots.length && !one.canUndo);
        }
  assert.equal(count, 420);
  const l = new Layout(),
    start = { x: -18, z: -6 },
    end = { x: 18, z: 18 };
  assert.ok(l.fill(s, start, { x: 24, z: 6 }, "home", 0));
  assert.equal(l.tap(s, { x: 0, z: 6 }, "market", 0, 0), "");
  const before = l.draft;
  assert.equal(l.fill(s, { x: -12, z: 6 }, { x: 12, z: 6 }, "farm", 0), "");
  const food = l.draft;
  assert.equal(food.lots.length, 5);
  assert.equal(l.fill(s, start, end, "home", 0), "");
  assert.equal(l.draft.lots.length, 33);
  assert.ok(l.fill(s, end, start, "farm", 0));
  l.undo();
  assert.equal(l.draft, food);
  l.undo();
  assert.equal(l.draft, before);
  const plot = { x: -12, z: 6 };
  const facing = () => {
    assert.equal(l.fill(s, plot, plot, "home", 0), "");
    const f = l.draft.lots.at(-1).facing;
    l.undo();
    return f;
  };
  assert.equal(facing(), 3);
  for (let i = -2; i <= 2; i++) s.tracks[-12 + i + 64 * 9] = 255;
  assert.equal(facing(), 0);
  assert.equal(
    step(s, {
      tick: 0,
      type: "build",
      plans: line({ kind: "wall", x: -12, z: 9, vertical: false }, 1),
    }),
    "",
  );
  assert.equal(facing(), 3);
  console.log(
    "420 cottage fills in both directions, neighboring styles, mixed lots, pavement and wall frontage passed",
  );
}

{
  const { staging, deckRise } = await import("./build/staging.js");
  const { houses } = await import("./build/houses.js");
  function bounds(name) {
    const b = readMesh(
      new URL("./models/works" + name + ".bin", import.meta.url),
    );
    assert.ok(b.length > 0 && b.length % 36 === 0);
    const extent = [0, -Infinity, 0];
    for (let i = 0; i < b.length; i += 12)
      for (let j = 0; j < 3; j++) {
        const a = b.readInt16LE(i + j * 2) / 2048;
        extent[j] = Math.max(extent[j], j === 1 ? a : Math.abs(a));
      }
    return extent;
  }
  for (const [i, style] of houses.entries()) {
    const [x, y, z] = bounds("Truss" + i);
    assert.ok(
      x < 2.25 && z < 2.45 && y > style.ridge && y < style.ridge + 0.15,
    );
  }
  const [ribSpan, ribTop, ribDepth] = bounds("Ribs");
  const [roofSpan, roofTop, roofDepth] = bounds("Rafters");
  assert.ok(ribSpan < 2.2 && ribTop > 3.17 && ribTop < 3.43 && ribDepth < 0.8);
  assert.ok(
    roofSpan < 3.1 && roofTop > 5.87 && roofTop < 6.1 && roofDepth < 1.42,
  );
  const deck = bounds("Deck"),
    narrow = bounds("Narrow"),
    stock = bounds("Stock");
  assert.ok(
    Math.abs(deck[1] - deckRise) < 0.005 &&
      Math.abs(narrow[1] - deckRise) < 0.005,
  );
  assert.ok(stock[0] < 1 && stock[2] < 0.26 && stock[1] < 0.17);
  let cases = 0;
  for (const kind of [
    "home",
    "hall",
    "wood",
    "quarry",
    "market",
    "gate",
    "wall",
    "retrofit",
  ]) {
    const barrier = ["gate", "wall", "retrofit"].includes(kind);
    for (let facing = 0; facing < (kind === "home" ? 4 : 2); facing++) {
      const angle = (facing * Math.PI) / 2,
        c = Math.cos(angle),
        sn = Math.sin(angle);
      const h = {
        x: 0,
        z: 0,
        kind: kind === "retrofit" ? "wall" : kind,
        fittingGate: kind === "retrofit",
        vertical: facing === 1,
        facing,
        work: 0,
      };
      const dir = barrier
        ? [
            [0, 1],
            [0, -1],
          ]
        : [
            [2, 0],
            [-2, 0],
            [0, 2],
            [0, -2],
          ];
      for (const [u, v] of dir) {
        const w = { x: 5 * (u * c - v * sn), z: 5 * (v * c + u * sn) };
        for (h.work = 0; h.work < 60; h.work++) {
          const { stock: stack, bays, tiers, gate } = staging(h, w);
          assert.ok(
            Math.abs(u - stack.x) > stock[0] + 0.4 ||
              Math.abs(v - stack.z) > stock[2] + 0.4,
          );
          const active = h.work >= 5 && h.work <= 56;
          assert.equal(bays.length > 0, active);
          assert.ok(tiers > 0 && tiers <= 3);
          for (const bay of bays) {
            const r = gate ? narrow : deck,
              dx = u - bay.x,
              dz = v - bay.z;
            const across = dx * Math.cos(bay.turn) + dz * Math.sin(bay.turn);
            const along = dz * Math.cos(bay.turn) - dx * Math.sin(bay.turn);
            assert.ok(
              Math.abs(across) > r[0] + 0.4 || Math.abs(along) > r[2] + 0.4,
            );
            if (gate) assert.ok(Math.abs(bay.x) - r[0] > 1.65);
            if (!barrier) assert.ok(Math.abs(bay.x) + r[2] < 3);
          }
          cases++;
        }
      }
    }
  }
  const s = initial();
  const h = s.sites[1];
  h.work = 22;
  const w = s.workers[0];
  Object.assign(w, { phase: "Building", job: h.id, x: 40, z: 0 });
  assert.equal(standing(s)[0].x, 8.39);
  s.sites.push({
    ...h,
    id: 3,
    x: 9,
    z: 0,
    kind: "wall",
    vertical: true,
    work: 60,
  });
  assert.equal(standing(s)[0].x, 8.18);
  console.log(
    "Work decks, stacked timber and four roof frames checked against",
    cases,
    "approach and construction poses",
  );
}

{
  const { valley } = await import("./expansion.mjs");
  const { staging } = await import("./build/staging.js");
  const { guild, edge, crewRoute } = await import("./build/sim.js");
  // Another carrier already picked a route when a new delivery starts.
  for (let offset = 0; offset <= 4; offset++) {
    const s = initial();
    const plans = [0, 6].map((x) => ({
      kind: "home",
      vertical: false,
      x,
      z: 6,
    }));
    assert.equal(step(s, { type: "build", plans, tick: s.tick }), "");
    const [builder, carrier] = s.workers;
    const start = { x: -4, z: 6 },
      goal = { x: 4, z: 6 };
    for (const [w, id, x, z] of [
      [builder, 3, 0, 4],
      [carrier, 4, -4, 6],
    ])
      Object.assign(w, {
        x: x * 5,
        z: z * 5,
        phase: "Carrying timber",
        timber: 1,
        job: id,
        revision: s.revision,
        path: [],
      });
    const direct = route(s, start, [goal]);
    carrier.path = direct.slice();
    carrier.x += offset;
    assert.deepEqual(crewRoute(s, start, [goal]), direct);
    step(s);
    assert.equal(builder.phase, "Delivering");
    if (offset) assert.equal(carrier.x, -20 + offset + 1);
    for (let i = 0; i < 5; i++) step(s);
    assert.ok(
      carrier.path.every((p) => Math.abs(p.x) > 2 || Math.abs(p.z - 6) > 2),
    );
    assert.ok(carrier.path.length > direct.length);
    const restored = restore(JSON.stringify(s));
    for (let i = 0; i < 90; i++) {
      const action =
        i === 0 ? { type: "remove", id: 3, tick: s.tick } : undefined;
      step(s, action);
      step(restored, action);
      assert.deepEqual(restored, s);
      if (i === 5) assert.ok(carrier.path.every((p) => p.z <= 7));
    }
    assert.ok(s.sites[2].work > 0);
  }
  // Force a one-cell corridor between two parallel walls. A deck penalty
  // cannot cut off the only route. An actual closed gate still must.
  {
    const s = initial();
    s.sites = [s.sites[0]];
    for (const z of [3, 9])
      for (const x of [-6, 0, 6])
        s.sites.push({
          ...s.sites[0],
          id: s.next++,
          x,
          z,
          kind: "wall",
          vertical: false,
        });
    for (const x of [-9, 9])
      s.sites.push({
        ...s.sites[0],
        id: s.next++,
        x,
        z: 6,
        kind: "wall",
        vertical: true,
      });
    const gate = {
      ...s.sites[0],
      x: 3,
      z: 6,
      vertical: true,
      id: s.next++,
      kind: "gate",
      open: true,
    };
    s.sites.push(gate);
    const wall = s.sites[2];
    wall.work = 27;
    wall.repair = true;
    Object.assign(s.workers[0], {
      x: 0,
      z: 10,
      phase: "Building",
      job: wall.id,
    });
    const start = { x: -5, z: 4 },
      goal = { x: 6, z: 4 };
    // The southern edge of the work zone can be avoided here.
    const path = crewRoute(s, start, [goal]);
    assert.ok(path && !path.some((p) => p.z === 4 && Math.abs(p.x) <= 2));
    // A delivery to the north door must still reach the scaffold side.
    for (const x of [-6, 0, 6])
      s.sites.push({ ...s.sites[0], id: s.next++, kind: "home", x, z: 6 });
    const door = { x: 0, z: 4 };
    assert.deepEqual(crewRoute(s, goal, [door])?.at(-1), door);
    gate.open = false;
    assert.equal(crewRoute(s, goal, [door]), null);
    gate.hp = 0;
    assert.deepEqual(crewRoute(s, goal, [door])?.at(-1), door);
  }
  for (const grow of [false, true]) {
    const s = valley();
    let core = 0,
      deck = 0,
      other = 0,
      total = 0,
      stock = 0,
      arrival = 0,
      food = 0,
      done = 0;
    while (s.tick < 10000) {
      const hall = guild(s);
      step(
        s,
        grow && hall && !hall.growth
          ? { type: "growth", tick: s.tick, id: hall.id }
          : undefined,
      );
      if (!food && s.sites.some((h) => h.kind === "farm" && h.output))
        food = s.tick;
      if (!arrival && s.workers.length === 16) arrival = s.tick;
      if (!done && s.sites.every(complete)) done = s.tick;
      if (done && arrival && food) break;
      const poses = standing(s);
      for (const h of s.sites) {
        if (complete(h) || !h.work) continue;
        const worker = s.workers.find(
          (w) => w.job === h.id && w.phase === "Building",
        );
        if (!worker) continue;
        const { bays, gate, stock: pile } = staging(h, worker);
        const a = ((h.facing ?? Number(h.vertical)) * Math.PI) / 2,
          c = Math.cos(a),
          d = Math.sin(a);
        for (const [i, w] of s.workers.entries()) {
          if (w === worker) continue;
          const dx = poses[i].x - h.x,
            dz = poses[i].z - h.z;
          if (Math.abs(dx) > 4 || Math.abs(dz) > 4) continue;
          const u = dx * c + dz * d,
            v = dz * c - dx * d;
          total++;
          if (!edge(h) && Math.max(Math.abs(u), Math.abs(v)) < 1.85) core++;
          if (h.kind === "wall" && Math.abs(u) < 2.94 && Math.abs(v) < 0.41)
            other++;
          for (const q of bays) {
            const x = u - q.x,
              z = v - q.z;
            const r = x * Math.cos(q.turn) + z * Math.sin(q.turn),
              t = z * Math.cos(q.turn) - x * Math.sin(q.turn);
            if (Math.abs(r) < (gate ? 0.85 : 2.22) && t < 0.63 && t > -0.52)
              deck++;
          }
          if (
            h.work < 52 &&
            Math.abs(u - pile.x) < 1.09 &&
            Math.abs(v - pile.z) < 0.34
          )
            stock++;
        }
      }
    }
    assert.ok(done && arrival && food && total > 400);
    assert.deepEqual(
      { core, other, deck, stock },
      { core: 0, other: 0, deck: 0, stock: 0 },
    );
    console.log("Clear construction routes", { grow, done, total });
  }
}

{
  const { morning, close, west, east } = await import("./crossroads.mjs");
  const { previewGate } = await import("./build/sim.js");
  const { crossings } = await import("./build/traffic.js");
  const { cutaway, sceneTarget } = await import("./build/picking.js");
  const s = morning(),
    h = west(s),
    eye = [-8, 6.6, 16];
  const hidden = cutaway(s, h, eye);
  assert.deepEqual(
    s.sites.filter((p) => hidden.has(p.id)).map((p) => [p.x, p.z]),
    [
      [-6, 6],
      [-6, 12],
    ],
  );
  const ray = { eye, d: [2, -5.6, -13] };
  assert.ok(hidden.has(sceneTarget(s, ray, 0, []).site));
  assert.equal(sceneTarget(s, ray, 0, [], hidden).site, h.id);
  while (s.tick < close) step(s);
  const couriers = s.workers.filter((w) => w.id === 1 || w.id === 7);
  function checkRoutes(direct) {
    const detour = previewGate(s, h).detour;
    assert.equal(detour.length - 1, 24);
    const paths = crossings(s, h, detour);
    for (const w of couriers) {
      const route = paths.find((r) => s.workers[r.index] === w);
      assert.equal(route.direct, direct);
      assert.ok(Math.abs(route.path.at(-1).x - (direct ? h : east(s)).x) <= 1);
    }
  }
  checkRoutes(true);
  assert.equal(step(s, { type: "closeWhenClear", tick: s.tick, id: h.id }), "");
  while (s.tick < close + 10) step(s);
  checkRoutes(false);
  let saved = restore(JSON.stringify(s));
  const crossed = new Set(),
    delivered = new Set();
  while (s.tick < 3930) {
    step(s);
    step(saved);
    saved = restore(JSON.stringify(saved));
    assert.deepEqual(saved, s);
    for (const w of couriers) {
      if (w.z === 15 && w.cargo) {
        assert.ok(Math.abs(w.x / 5 - east(s).x) <= 1);
        assert.equal(w.cargo, w.id === 1 ? 3 : 2);
        crossed.add(w.id);
      }
      if (crossed.has(w.id) && !w.cargo) delivered.add(w.id);
    }
  }
  assert.equal(delivered.size, 2);
  console.log(
    "Gate inspection and two-way haulage after repeated reloads passed",
  );
}

{
  // Compare visibility before applying the shader's close cutaway. Measure
  // the old steady orbit and new street view with the same six bearings.
  const { standing } = await import("./build/crowd.js");
  const { streetView, sceneTarget } = await import("./build/picking.js");
  const { morning } = await import("./crossroads.mjs");
  const { orbitLevel, deck, orbitPitch } = await import("./build/terrain.js");
  const s = morning();
  for (const dist of [6.8, 8.6]) {
    let old = 0,
      blocked = 0,
      n = 0;
    for (let k = 0; k < 6; k++) {
      const people = standing(s);
      for (const [i, p] of people.entries()) {
        const yaw = (k * Math.PI) / 3;
        const view = streetView(s, people, i, yaw, dist, 0);
        assert.ok(Math.abs(view.yaw - yaw) <= Math.PI + 1e-10);
        const obscured = (yaw, pitch) => {
          const level = orbitLevel(p.x, p.z, dist);
          const a = orbitPitch(p.x, p.z, yaw, pitch, dist, level);
          const eye = [
            p.x + dist * Math.cos(a) * Math.sin(yaw),
            level + dist * Math.sin(a),
            p.z + dist * Math.cos(a) * Math.cos(yaw),
          ];
          return (
            sceneTarget(
              s,
              {
                eye,
                d: [p.x - eye[0], deck(p.z) + 1.35 - eye[1], p.z - eye[2]],
              },
              0,
              [p],
            ).worker === -1
          );
        };
        n++;
        if (obscured(yaw, 0.42)) old++;
        if (obscured(view.yaw, view.pitch)) blocked++;
      }
      for (let j = 0; j < 30; j++) step(s);
    }
    assert.ok(blocked <= old * 0.3);
    console.log("Follow views with obstructed faces before cutaway", {
      dist,
      n,
      old,
      blocked,
    });
  }
}

{
  const { exchange, counter, tradeTicks, stowTicks } =
    await import("./build/exchange.js");
  const { standing } = await import("./build/crowd.js");
  const { yardPoint } = await import("./build/sim.js");
  const { structure } = await import("./build/picking.js");
  const { Layout } = await import("./build/layout.js");
  const counters = new Set();
  for (let facing = 0; facing < 4; facing++) {
    const s = initial(),
      layout = new Layout();
    const send = (type, data) =>
      assert.equal(step(s, { type, tick: s.tick, ...data }), "");
    assert.equal(layout.tap(s, { x: 0, z: 0 }, "market", 0, facing), "");
    const plans = layout.plans(s);
    assert.equal(plans[0].facing, facing);
    send("build", { plans });
    const h = s.sites[2];
    const wait = (f) => {
      while (!f() && s.tick < 4500) step(s);
      assert.ok(f());
    };
    wait(() => s.workers.some((w) => w.phase === "Trading"));
    const w = s.workers.find((w) => w.phase === "Trading");
    const side = counter(h, { x: w.x / 5, z: w.z / 5 });
    counters.add((side - facing + 4) % 4);
    assert.equal(side, 1);
    const place = standing(s);
    assert.deepEqual(place[w.id - 1], { x: -2, z: 0 });
    assert.ok(Math.hypot(place[0].x + 2, place[0].z) > 0.8);
    assert.ok(place[0].z < 0);
    const resumed = restore(JSON.stringify(s));
    let prior = Infinity;
    for (let i = 0; i <= tradeTicks + stowTicks; i++) {
      if (i < tradeTicks)
        assert.ok(
          standing(s)[0].z <= -1,
          "Brynne stays clear of the counter as she leaves",
        );
      const sale = exchange(s, h);
      const paid = i >= tradeTicks;
      assert.equal(w.cargo, paid ? 0 : 2);
      assert.equal(h.output, paid ? 3 : 0);
      assert.equal(s.coins, paid ? 3 : 0);
      assert.equal(
        h.receipt,
        paid && i < tradeTicks + stowTicks ? side : undefined,
      );
      if (i <= tradeTicks) {
        const b = sale.basket;
        assert.ok(b.bottom >= 0.94 && b.bottom < 1.01);
        const r = Math.hypot(b.x - h.x, b.z - h.z);
        assert.ok(r <= prior + 0.00001);
        prior = r;
        if (paid)
          assert.ok(
            Math.abs(
              Math.hypot(b.x - sale.merchant.x, b.z - sale.merchant.z) - 0.396,
            ) < 0.001,
          );
      }
      if (i === tradeTicks) {
        const corrupt = structuredClone(s);
        corrupt.sites[2].receipt = 4;
        assert.throws(() => restore(JSON.stringify(corrupt)), /receipt/);
      }
      const reloaded = restore(JSON.stringify(s));
      assert.deepEqual(
        exchange(reloaded, reloaded.sites[2], 0.5),
        exchange(s, h, 0.5),
      );
      step(s);
      step(resumed);
      assert.deepEqual(s, resumed);
    }
    assert.equal(exchange(s, h).basket, undefined);
    send("tradeRoute", { id: h.id });
    const staff = yardPoint(h, -1.83, -0.26);
    assert.equal(
      structure(s, { eye: [staff.x, 9, staff.z], d: [0, -1, 0] }),
      h.id,
    );
    send("tradeRoute", { id: h.id });
    send("build", {
      plans: [-6, 6].map((x) => ({ kind: "farm", x, z: 6, vertical: false })),
    });
    wait(() => s.coins >= 12);
    send("bakehouse", { id: h.id });
    wait(() => s.workers.some((w) => w.phase === "Baking"));
    const baker = s.workers.find((w) => w.phase === "Baking");
    assert.deepEqual({ x: baker.x / 5, z: baker.z / 5 }, yardPoint(h, 0, 2));
    assert.equal(exchange(s, h), undefined);
    const before = s.coins;
    wait(() => s.coins > before);
    assert.equal(s.coins, before + 6);
    assert.equal(h.receipt, undefined);
  }
  assert.equal(counters.size, 4);
  console.log(
    "Four market counters, restored handoff, single payment, banner and oven access passed",
  );
}

{
  const { plazaTown, pins } = await import("./commons.mjs");
  const { streetPlan, activePlazas, plazaCells, trackAt, paved } =
    await import("./build/sim.js");
  const s = plazaTown();
  const clone = (s) => restore(JSON.stringify(s));
  const purchase = (s, pins) =>
    step(s, {
      tick: s.tick,
      type: "street",
      revision: s.revision,
      next: s.next,
      pins,
    });
  for (const bad of [
    [pins[0], pins[0]],
    [{ x: 6, z: 6, plaza: true }],
    [{ x: 1, z: 6, plaza: true }],
    [{ x: 0, z: 6, plaza: 1 }],
  ]) {
    const t = clone(s);
    assert.match(purchase(t, bad), /plaza/i);
    assert.equal(t.plazas.length, 0);
    assert.equal(t.coins, s.coins);
  }
  const poor = clone(s);
  poor.coins = 13;
  assert.match(purchase(poor, pins), /crowns/);
  assert.deepEqual(poor.plazas, []);
  const old = clone(s);
  delete old.plazas;
  assert.deepEqual(clone(old).plazas, []);
  const before = s.coins;
  assert.equal(purchase(s, pins), "");
  assert.equal(before - s.coins, 14);
  assert.match(streetPlan(s, pins).error, /already/);
  const cells = plazaCells(pins[0]);
  assert.equal(cells.length, 21);
  assert.ok(cells.every((p) => trackAt(s, p.x, p.z) === paved));
  const broken = clone(s);
  delete broken.tracks[384];
  assert.throws(() => clone(broken), /plaza/);
  const wrong = clone(s);
  wrong.workers.find((w) => w.visit).visit.x = 0;
  assert.throws(() => clone(wrong), /plaza/);
  let replay = clone(s),
    groups = 0,
    met = false;
  for (let i = 0; i < 620; i++) {
    const group = s.workers.filter((w) => w.phase === "At the plaza");
    if (group.length >= 2 && !met) groups++;
    met = group.length >= 2;
    if (i === 45) {
      const built = clone(s);
      assert.ok(met);
      assert.equal(
        step(built, {
          type: "build",
          tick: built.tick,
          plans: [{ kind: "home", x: 0, z: 6, vertical: false }],
        }),
        "",
      );
      assert.deepEqual(activePlazas(built), []);
      for (let j = 0; j < 550; j++) step(built);
      assert.ok(!built.workers.some((w) => w.visit));
      assert.ok(complete(built.sites.at(-1)));
      clone(built);
    }
    step(s);
    step(replay);
    if (i % 5 === 0) replay = clone(replay);
  }
  assert.ok(groups >= 2);
  assert.deepEqual(replay, s);
  console.log(
    "Plaza price, overlap, restoration, market gatherings, interruption and construction passed",
  );
}

{
  const { morning, west, close } = await import("./crossroads.mjs");
  const { previewGate } = await import("./build/sim.js");
  const { crossings, leadTraveller } = await import("./build/traffic.js");
  const { crossingView, laneCutaway } = await import("./build/picking.js");
  const s = morning(),
    h = west(s);
  while (s.tick < close) step(s);
  const bypass = previewGate(s, h).detour;
  const arrivals = () => crossings(s, h, bypass);
  assert.equal(leadTraveller(s, arrivals(), 6, true), 6);
  assert.equal(step(s, { tick: s.tick, type: "closeWhenClear", id: h.id }), "");
  while (s.tick < close + 12) step(s);
  const group = arrivals();
  assert.equal(leadTraveller(s, group, 6, true), 6);
  assert.equal(leadTraveller(s, group, -1, false), 0);
  assert.equal(leadTraveller(s, [], 0, true), 0);
  assert.equal(leadTraveller(s, [], 0, false), -1);
  assert.equal(leadTraveller(s, group, 2, true), 0);
  for (const [id, dir] of [
    [1, 1],
    [7, -1],
  ]) {
    const cam = crossingView(s, id, 0.1);
    assert.ok(Math.abs(Math.cos(cam.yaw) - dir) < 1e-6);
    const flip = structuredClone(s);
    for (const p of [
      ...flip.sites,
      ...flip.workers,
      ...flip.workers.flatMap((w) => w.path),
    ]) {
      [p.x, p.z] = [p.z, p.x];
      if ("vertical" in p) p.vertical = !p.vertical;
    }
    const turned = crossingView(flip, id, 3.9);
    assert.ok(Math.abs(Math.sin(turned.yaw) - dir) < 1e-6);
    assert.ok(Math.abs(turned.yaw - 3.9) <= Math.PI);
  }
  const hidden = laneCutaway(s, { x: 0, z: 2 }, [0, 2.2, -3.3]);
  assert.ok(s.sites.some((a) => a.kind === "hall" && hidden.has(a.id)));
  assert.ok(
    !s.sites.some((a) => ["gate", "wall"].includes(a.kind) && hidden.has(a.id)),
  );
  console.log(
    "Delivery focus held through a detour, opposed gate bearings and selective foreground cutaway passed",
  );
}

{
  const { bakeRoad, roadWidth, roadHeight, spacing } =
    await import("./build/cartroad.js");
  const { passAt, passDistance, passStart, passEnd } =
    await import("./build/passroad.js");
  const { roadAtlas, passScale, passX, passZ } =
    await import("./build/cartroad.js");
  const both = roadAtlas();
  const atlas = bakeRoad();
  assert.deepEqual(both.slice(0, atlas.length), atlas);
  const north = both.slice(atlas.length);
  assert.deepEqual(north, bakeRoad(true));
  let rise = 0;
  for (let x = passStart; x <= passEnd; x += 0.125) {
    const z = passAt(x),
      y = groundAt(x, z);
    const i = Math.floor((x - passX) * passScale + roadWidth / 2);
    const j = Math.floor((z - passZ) * passScale + roadHeight / 2);
    assert.ok(north[4 * (j * roadWidth + i)] >= 224);
    assert.ok(Math.abs(y - passAt(x, 1)) < 0.05);
    rise = Math.max(
      rise,
      Math.abs(groundAt(x + 0.125, passAt(x + 0.125)) - y) * 8,
    );
    assert.ok(y > 0);
  }
  assert.ok(rise < 0.2);
  crags(groundAt, (a, b, c) => {
    for (const [x, y, z] of [a, b, c])
      if (y > groundAt(x, z)) assert.ok(passDistance(x, z) > 1.6);
  });
  for (const { roots, ground } of planting())
    if (!ground)
      for (let i = 0; i < roots.length; i += 8)
        assert.ok(passDistance(roots[i], roots[i + 2]) >= 2.25);
  console.log(
    "North-bank wheel beds, grades and tree and cliff clearance passed",
    rise,
  );
  const sample = (x, z, k = 0) =>
    atlas[
      4 *
        (Math.floor(z * spacing + roadHeight / 2) * roadWidth +
          Math.floor(x * spacing + roadWidth / 2)) +
        k
    ];
  assert.equal(atlas.length, roadWidth * roadHeight * 4);
  for (const [x, z] of [
    [-16, -10],
    [-14.5, -3.9],
    [-9.4, 0.08],
    [-3, 2.13],
    [6.6, 2.45],
    [21, 2.65],
  ])
    assert.ok(sample(x, z) > 236);
  assert.ok(sample(-16.5, -10, 1) < 15 && sample(-15.5, -10, 1) > 240);
  assert.ok(sample(-6, -4, 3) > 218);
  assert.ok(sample(-16, 1.9, 3) > 230);
  assert.equal(sample(0, 6), 0);
  const empty = initial();
  assert.deepEqual(empty.tracks, {});
  assert.deepEqual(atlas, bakeRoad());
  console.log("Founding road, wheel directions and two path junctions passed");
}

{
  const { cartTown, hauling } = await import("./cart-town.mjs");
  const { cartLoad, cartCost, gateCrew, growthNeeds } =
    await import("./build/sim.js");
  const { Wheels } = await import("./build/cart.js");
  const copy = (s) => restore(JSON.stringify(s));
  const buy = (s, id = 3) => step(s, { type: "cart", tick: s.tick, id });
  const poor = cartTown();
  poor.coins = cartCost - 1;
  assert.match(buy(poor), /crowns/);
  assert.equal(poor.sites[2].cart, undefined);
  assert.match(buy(poor, 4), /croft/);
  const s = cartTown(true);
  assert.match(buy(s), /croft/);
  assert.equal(s.coins, 0);
  let replay = copy(s);
  const loads = new Set(),
    axes = new Set();
  let cancellations = 0;
  while (s.tick < 1694) {
    const w = s.workers.find((w) => w.cart);
    if (w) {
      assert.ok(growthNeeds(s).grain >= s.grain + cartLoad);
      loads.add(w.cargo);
      const axis = new Wheels().pose(w, { x: w.x / 5, z: w.z / 5 }, 0, 0);
      assert.ok(Math.abs(axis.spin * 0.322 - w.cart.travel / 5) < 1e-7);
      const t = copy(s);
      const worker = t.workers[w.id - 1];
      // Isolate the mill ledger from unrelated sales, arrivals and other hauls.
      const supplied = t.grain;
      t.workers = [{ ...worker, id: 1, home: 0 }];
      t.sites = t.sites.filter(
        (h) =>
          h.kind !== "home" &&
          h.kind !== "market" &&
          (h.kind !== "farm" || h.id === 3),
      );
      assert.equal(step(t, { type: "remove", tick: t.tick, id: 3 }), "");
      let v = copy(t);
      for (let j = 0; j < 116 && v.workers[0].cart; j++) {
        step(v);
        v = copy(v);
      }
      assert.equal(v.workers[0].cart, undefined);
      assert.equal(v.grain, supplied + w.cargo);
      cancellations++;
    }
    step(s);
    step(replay);
    replay = copy(replay);
    assert.deepEqual(s, replay);
  }
  assert.deepEqual([...loads], [0, 6]);
  assert.ok(cancellations >= 200);
  for (const z of [8, 3.4, 2, 1]) {
    let t = hauling(z);
    const h = t.sites[9];
    const w = t.workers.find((w) => w.cart);
    const before = t.sites[2].output;
    if (z === 2) {
      assert.equal(w.z / 5, 2);
      assert.equal(gateCrew(t, h)[0].id, w.id);
      const direct = copy(t);
      assert.match(
        step(direct, { type: "toggle", tick: direct.tick, id: h.id }),
        /clear/,
      );
    }
    assert.equal(
      step(t, { type: "closeWhenClear", tick: t.tick, id: h.id }),
      "",
    );
    assert.equal(!!h.closing, z === 3.4 || z === 2);
    let r = copy(t);
    for (let i = 0; i < 155; i++) {
      if (w.cart && w.z === 15) axes.add(w.x / 5);
      step(t);
      step(r);
      if (i % 4 === 0) r = copy(r);
    }
    assert.deepEqual(t, r);
    assert.equal(h.open, false);
    assert.equal(h.closing, undefined);
    assert.equal(t.sites[2].output, before + cartLoad);
  }
  assert.deepEqual([...axes], [-1, -6]);
  const bad = hauling();
  const one = bad.workers.find((w) => w.cart);
  one.cart.trail[0].x += 4;
  assert.throws(() => copy(bad), /cart/);
  delete one.cart;
  assert.throws(() => copy(bad), /cart/);
  console.log(
    "Farm handcart, queued axle clearance, six-grain detour, replay and cancelled trips passed",
    cancellations,
  );
}

{
  const { plazaTown } = await import("./commons.mjs");
  const s = plazaTown(true);
  const fields = s.sites.filter((h) => h.kind === "farm");
  const initial = fields.map((h) => h.output);
  // Upgrade during an actual basket trip, independent of which villager took it.
  for (
    let i = 0;
    i < 500 &&
    !s.workers.some((w) => w.phase === "Hauling grain" && w.path.length > 4);
    i++
  )
    step(s);
  const loaded = s.workers.filter(
    (w) => w.phase === "Hauling grain" && w.path.length > 4,
  );
  assert.ok(loaded.length);
  for (const h of fields)
    assert.equal(step(s, { tick: s.tick, type: "cart", id: h.id }), "");
  assert.ok(loaded.every((w) => !w.cart && w.cargo === 3));
  let peak = 0,
    copy = restore(JSON.stringify(s));
  for (let t = 0; t < 5000; t++) {
    // Let all five fields ripen together, then release one wave of
    // deliveries through the public mill controls.
    const command =
      t === 0 || t === 521
        ? {
            type: "grainTarget",
            tick: s.tick,
            id: 1,
            target: t === 0 ? 0 : null,
          }
        : undefined;
    assert.equal(step(s, command), "");
    assert.equal(step(copy, command), "");
    if (t % 15 === 0) copy = restore(JSON.stringify(copy));
    const drivers = s.workers.filter((w) => w.cart);
    peak = Math.max(peak, drivers.length);
    assert.equal(new Set(drivers.map((w) => w.job)).size, drivers.length);
  }
  assert.equal(peak, 5);
  assert.deepEqual(copy, s);
  assert.ok(fields.every((h, i) => h.output >= initial[i] + 60));
  console.log(
    "Five simultaneous croft carts, earlier basket delivery and 5000 ticks of restored trade passed",
  );
}

{
  const { hauling } = await import("./cart-town.mjs");
  const { RutMap, roll } = await import("./build/ruts.js");
  const direct = hauling(8),
    diverted = restore(JSON.stringify(direct));
  const west = -6 + 64 * 3,
    east = -1 + 64 * 3;
  const empty = roll(0, 0, 2, false);
  assert.equal(direct.ruts[west], empty);
  assert.equal(
    step(diverted, { type: "closeWhenClear", tick: diverted.tick, id: 10 }),
    "",
  );
  for (let i = 0; i < 155; i++) {
    step(diverted);
    step(direct);
  }
  assert.equal(direct.ruts[west], roll(empty, 2, 0, true));
  assert.equal(direct.ruts[east], undefined);
  assert.equal(diverted.ruts[west], empty);
  assert.equal(diverted.ruts[east], roll(0, 2, 0, true));
  const map = new RutMap();
  map.sync(diverted.ruts);
  assert.equal(map.sync(diverted.ruts), undefined);
  assert.ok(map.pixels.some(Boolean));
  map.sync({});
  assert.ok(!map.pixels.some(Boolean));
  let code = 0;
  for (let n = 0; n < 12; n++)
    for (let i = 0; i < 4; i++)
      for (let j = i + 1; j < 4; j++) code = roll(code, i, j, true);
  assert.equal(code, (1 << 18) - 1);
  for (const ruts of [
    null,
    [],
    { [west]: code + 1 },
    { [west]: 0 },
    { "01": 2 },
    { 1500: 7 },
  ])
    assert.throws(() => restore(JSON.stringify({ ...direct, ruts })));
  delete direct.ruts;
  assert.deepEqual(restore(JSON.stringify(direct)).ruts, {});
  console.log(
    "Wheel wear through alternate crossings, saturation, atlas reset and legacy saves passed",
  );
}

{
  const { receiving } = await import("./mill-yard.mjs");
  const { unloading, unloadTicks, bays } = await import("./build/sim.js");
  const { sling } = await import("./build/cart.js");
  const { start, busy } = receiving();
  const copy = (s) => restore(JSON.stringify(s));
  let replay = copy(start);
  while (start.tick < busy.tick) {
    step(start);
    step(replay);
    replay = copy(replay);
  }
  assert.deepEqual(replay, busy);
  const group = busy.workers.filter(unloading);
  assert.deepEqual(
    group.map((w) => w.x / 5).sort(),
    bays.map((p) => p.x).sort(),
  );
  for (const w of group) {
    const bad = copy(busy);
    bad.workers[w.id - 1].time = unloadTicks;
    assert.throws(() => copy(bad), /cart/);
    const canceled = copy(busy);
    assert.equal(
      step(canceled, { type: "remove", id: w.job, tick: canceled.tick }),
      "",
    );
    let after = copy(canceled);
    for (let i = 0; i < 36; i++) {
      step(canceled);
      step(after);
      after = copy(after);
    }
    assert.deepEqual(after, canceled);
    assert.equal(after.workers[w.id - 1].cart, undefined);
    for (let i = 0; i < unloadTicks; i++) {
      const bed = { x: w.x / 5, z: w.z / 5 + 1.06 };
      const pos = sling({ ...w, time: i }, bed, 0);
      if (Math.hypot(pos.x - w.x / 5, pos.z - w.z / 5) < 0.65)
        assert.ok(pos.lift > 1.08);
    }
  }
  const before = group.map((w) => ({
    id: w.job,
    output: busy.sites.find((h) => h.id === w.job).output,
    remaining: unloadTicks - w.time,
  }));
  for (let i = 1; i <= unloadTicks + 10; i++) {
    step(busy);
    step(replay);
    replay = copy(replay);
    for (const h of before)
      assert.equal(
        busy.sites.find((p) => p.id === h.id).output,
        h.output + (i >= h.remaining ? 6 : 0),
      );
    assert.deepEqual(replay, busy);
  }
  console.log(
    "Three occupied mill bays, simultaneous transfers, restored loads and farm removal passed",
  );
}

{
  const { hauling } = await import("./cart-town.mjs");
  const { plazaTown } = await import("./commons.mjs");
  const { incomingGrain, harvestOpen, saleGrain, guild, LocalTransport } =
    await import("./build/sim.js");
  const copy = (s) => restore(JSON.stringify(s));
  const set = (s, target) =>
    assert.equal(
      step(s, { type: "grainTarget", id: 1, tick: s.tick, target }),
      "",
    );
  const s = hauling(8);
  assert.equal(incomingGrain(s), 12);
  assert.equal(s.grain, 2);
  assert.equal(saleGrain(s), 2);
  const bus = new LocalTransport();
  bus.send({ type: "grainTarget", id: 1, tick: s.tick, target: 12 });
  bus.send({ type: "reserveGrain", id: 1, tick: s.tick });
  assert.equal(bus.advance(s), "");
  assert.equal(bus.advance(s), "");
  assert.equal(saleGrain(s), 0);
  assert.equal(harvestOpen(s), false);
  let replay = copy(s),
    covered = false,
    resumed = false;
  for (let i = 0; i < 5000; i++) {
    step(s);
    step(replay);
    if (i % 13 === 0) replay = copy(replay);
    assert.ok(s.grain + incomingGrain(s) <= 17);
    if (s.grain >= 12 && !incomingGrain(s)) covered = true;
    if (covered && incomingGrain(s)) resumed = true;
  }
  assert.ok(resumed && s.coins > 12);
  assert.deepEqual(s, replay);
  const town = plazaTown(true);
  const send = (c) => assert.equal(step(town, { tick: town.tick, ...c }), "");
  const output = () =>
    town.sites
      .filter((h) => h.kind === "farm")
      .reduce((n, h) => n + h.output, 0);
  const initialOutput = output(),
    due = incomingGrain(town);
  assert.ok(due > 0);
  set(town, 0);
  send({ type: "growth", id: guild(town).id });
  send({ type: "assign", worker: 1, priority: "Harvest" });
  send({
    type: "build",
    plans: [
      { kind: "home", x: 6, z: 18, vertical: false },
      { kind: "home", x: 12, z: 12, vertical: false },
    ],
  });
  for (let i = 0; i < 1700; i++) step(town);
  assert.equal(output(), initialOutput + due);
  assert.equal(incomingGrain(town), 0);
  assert.ok(town.sites.every(complete));
  set(town, null);
  for (let i = 0; i < 600; i++) step(town);
  assert.ok(output() > initialOutput + due);
  // Exhaust the initial eight grain with new residents. A busy Guildhall
  // must respect the pause even when beds and new construction are waiting.
  const fresh = initial();
  const plan = (kind, x, z) => ({ kind, x, z, vertical: false });
  const issue = (c) =>
    assert.equal(step(fresh, { ...c, tick: fresh.tick }), "");
  set(fresh, 0);
  issue({
    type: "build",
    plans: [
      plan("hall", -6, 0),
      plan("farm", 0, 0),
      plan("home", 6, 6),
      plan("home", -6, 6),
      plan("home", 0, 6),
    ],
  });
  for (let i = 0; i < 850; i++) step(fresh);
  assert.equal(fresh.grain, 0);
  assert.equal(fresh.workers.length, 5);
  issue({ type: "growth", id: guild(fresh).id });
  issue({ type: "build", plans: [plan("home", 6, 12)] });
  for (let i = 0; i < 430; i++) {
    step(fresh);
    assert.equal(incomingGrain(fresh), 0);
  }
  assert.ok(fresh.sites.every(complete));
  set(fresh, 12);
  for (let i = 0; i < 4100; i++) step(fresh);
  assert.equal(fresh.workers.length, 11);
  assert.ok(fresh.grain >= 12 && fresh.grain < 15);
  const old = initial();
  delete old.grainTarget;
  assert.equal(copy(old).grainTarget, null);
  for (const target of [-1, 1, 11.5, false, {}, ["12"], "24"]) {
    assert.throws(() => copy({ ...old, grainTarget: target }));
    assert.ok(
      step(town, { type: "grainTarget", id: 1, tick: town.tick, target }),
    );
  }
  assert.ok(
    step(town, { type: "grainTarget", id: 2, tick: town.tick, target: 12 }),
  );
  console.log(
    "Harvest target, incoming cart loads, automatic restart, reserve, pause and guild priorities passed",
  );
}

await import("./sightlines.mjs");

{
  const { avenueTown, avenue } = await import("./avenue-town.mjs");
  const { streetPlan, paved, trackAt, mill } = await import("./build/sim.js");
  const { kerbs, passing } = await import("./build/avenue.js");
  const s = avenueTown();
  const normal = streetPlan(s, avenue),
    wide = streetPlan(s, avenue, true);
  assert.deepEqual(wide.stops, normal.stops);
  assert.deepEqual(
    [
      normal.cost,
      wide.cost,
      wide.cells.length,
      wide.extra.length,
      wide.narrow.length,
    ],
    [13, 22, 63, 28, 0],
  );
  const order = (s, wide = true, pins = avenue) => ({
    type: "street",
    tick: s.tick,
    pins,
    wide,
    revision: s.revision,
    next: s.next,
  });
  const copy = (s) => restore(JSON.stringify(s));
  for (const bad of [null, "true", {}, 1]) {
    const sample = copy(s);
    assert.match(step(sample, order(sample, bad)), /width/);
    assert.equal(sample.coins, s.coins);
  }
  const poor = copy(s);
  poor.coins = 21;
  assert.match(step(poor, order(poor)), /crowns/);
  assert.deepEqual(poor.plazas, []);
  const tight = copy(s);
  const stale = order(tight);
  assert.equal(
    step(tight, {
      type: "build",
      tick: tight.tick,
      plans: [
        { kind: "home", x: -6, z: 0, vertical: false },
        { kind: "wall", x: -9, z: 0, vertical: true },
      ],
    }),
    "",
  );
  const lanes = streetPlan(tight, [{ x: -8, z: 2 }, ...avenue], true);
  assert.equal(lanes.error, "");
  assert.deepEqual(
    lanes.narrow.map((p) => p.z),
    [-1, 0, 1],
  );
  assert.ok(
    lanes.cells.every(
      (p) =>
        !(Math.abs(p.x + 6) <= 1 && Math.abs(p.z) <= 1) &&
        !(p.x === -9 && Math.abs(p.z) <= 3),
    ),
  );
  assert.match(step(tight, { ...stale, tick: tight.tick }), /changed/);
  const plain = copy(s);
  assert.equal(step(plain, order(plain, false)), "");
  const pins = avenue.map(({ x, z }) => ({ x, z }));
  const upgrade = streetPlan(plain, pins, true);
  assert.equal(upgrade.shared.length, 35);
  assert.equal(upgrade.cost, 10);
  assert.equal(step(plain, order(plain, true, pins)), "");
  const old = s.coins;
  assert.equal(step(s, order(s)), "");
  assert.equal(s.coins, old - wide.cost);
  for (const { x, z } of wide.cells) {
    assert.equal(trackAt(s, x, z), paved);
    assert.equal(trackAt(plain, x, z), paved);
  }
  assert.equal(streetPlan(s, pins, true).cost, 0);
  for (let x = -7; x <= -5; x++) assert.equal(trackAt(s, x, 3), paved);
  assert.equal(kerbs(s, -7), 2);
  assert.equal(kerbs(s, -5), 1);
  assert.equal(kerbs(s, -6), 0);
  const pass = (dir) =>
    passing(s, {
      x: -30,
      z: 0,
      path: [
        { x: -6, z: dir },
        { x: -6, z: dir * 2 },
      ],
    });
  assert.ok(pass(1).x < -6 && pass(-1).x > -6);
  const off = streetPlan(
    avenueTown(),
    [
      { x: -7, z: 3 },
      { x: -7, z: 8 },
    ],
    true,
  );
  assert.equal(off.cells.filter((p) => p.z === 3).length, 3);
  const gate = s.sites.find((h) => h.kind === "gate");
  const send = (type) =>
    assert.equal(step(s, { type, tick: s.tick, id: gate.id }), "");
  send("closeWhenClear");
  for (let i = 0; i < 200 && gate.open; i++) step(s);
  assert.equal(gate.open, false);
  const destination = [{ x: -6, z: 6 }];
  const crosses = () =>
    route(s, mill, destination)?.some((p) => p.z === 3 && p.x === -6);
  assert.ok(!crosses());
  send("weather");
  send("weather");
  assert.ok(crosses());
  const replay = copy(s);
  for (let i = 0; i < 5000; i++) {
    step(s);
    step(replay);
  }
  assert.deepEqual(s, replay);
  console.log(
    "Wide market avenue, shared shoulders, narrow forecast, gate closure and breach replay passed",
  );
}

{
  const { Layout, layoutReport } = await import("./build/layout.js");
  const { streetPlan } = await import("./build/sim.js");
  const { avenue } = await import("./avenue-town.mjs");
  const l = new Layout(),
    s = initial();
  l.marketQuarter();
  const plans = l.plans(s);
  assert.deepEqual(layoutReport(s, plans), {
    cut: [],
    homes: 2,
    walls: 11,
    gate: true,
  });
  assert.equal(plans.length, 20);
  assert.equal(l.tap(s, { x: 3, z: 12 }, "farm", 0, 0), "");
  assert.deepEqual([l.plans(s)[0].x, l.plans(s)[0].z], [3, 12]);
  l.undo();
  assert.deepEqual(l.plans(s), plans);
  l.undo();
  assert.equal(l.plans(s).length, 0);
  assert.equal(step(s, { type: "build", plans, tick: 0 }), "");
  const replay = restore(JSON.stringify(s));
  let saved = replay;
  for (let i = 1; i < 3600; i++) {
    step(s);
    step(saved);
    if (i % 189 === 0) saved = restore(JSON.stringify(saved));
  }
  assert.deepEqual(s, saved);
  assert.ok(s.sites.every(complete));
  assert.equal(s.workers.length, 7);
  const q = streetPlan(s, avenue, true);
  assert.equal(q.error, "");
  assert.equal(q.cells.length, 63);
  assert.ok(s.coins >= q.cost);
  console.log(
    "Market district, editable perimeter, saved construction, crew growth and plaza budget passed",
  );
}

{
  const { Layout } = await import("./build/layout.js");
  const { delivery, outcome, firstMarket, waiting } =
    await import("./build/trade-watch.js");
  const l = new Layout(),
    s = initial();
  l.marketQuarter();
  assert.equal(firstMarket(s), false);
  step(s, { type: "build", tick: 0, plans: l.plans(s) });
  assert.equal(firstMarket(s), true);
  assert.match(waiting(s, 0), /open/);
  while (!delivery(s) && s.tick < 1900) step(s);
  const trip = delivery(s);
  assert.ok(trip);
  assert.equal(delivery(s, 1000), undefined);
  assert.deepEqual(delivery(s, trip.market), trip);
  const copy = restore(JSON.stringify(s));
  assert.equal(step(copy, { type: "toggle", id: 3, tick: copy.tick }), "");
  while (copy.tick < 1700 && outcome(copy, trip) === "moving") step(copy);
  assert.equal(outcome(copy, trip), "lost");
  assert.equal(copy.coins, 0);
  while (s.tick < 1700 && outcome(s, trip) === "moving") step(s);
  assert.equal(outcome(s, trip), "paid");
  assert.equal(s.coins, 3);
  assert.equal(firstMarket(s), false);
  assert.equal(outcome(restore(JSON.stringify(s)), trip), "paid");
  console.log(
    "First watched sale, interrupted gate trip, restored receipt and exact payment passed",
  );
}

{
  const { previewGate, perimeter, edge } = await import("./build/sim.js");
  const l = new Layout(),
    s = initial();
  l.marketQuarter();
  const gateCount = () => l.plans(s).filter((p) => p.kind === "gate").length;
  const north = { x: -6, z: 3 },
    east = { x: 0, z: 3 };
  assert.match(l.toggleGate(s, north), /Keep one/);
  assert.match(l.toggleGate(s, { x: -6, z: 12 }), /perimeter/);
  const ring = perimeter({ x: -12, z: 6 }, { x: 0, z: 18 });
  for (const section of ring)
    if (section.x !== -6 || section.z !== 3) {
      assert.equal(l.toggleGate(s, section), "");
      assert.equal(gateCount(), 2);
      assert.equal(l.toggleGate(s, north), "");
      assert.equal(gateCount(), 1);
      assert.deepEqual(l.plans(s)[0], { ...section, kind: "gate" });
      l.undo();
      l.undo();
    }
  l.toggleGate(s, east);
  const plans = l.plans(s);
  assert.equal(plans.length, 20);
  assert.equal(gateCount(), 2);
  assert.deepEqual(layoutReport(s, plans).cut, []);
  l.surround();
  assert.equal(gateCount(), 0);
  l.surround();
  assert.deepEqual(l.plans(s), plans);
  l.tap(s, { x: 12, z: 0 }, "farm", 0, 0);
  assert.equal(gateCount(), 2);
  assert.ok(
    l
      .plans(s)
      .filter((p) => p.kind === "gate")
      .every((p) => p.z === -3),
  );
  l.undo();
  for (const p of plans.filter((p) => p.kind === "wall")) l.toggleGate(s, p);
  assert.equal(gateCount(), 12);
  for (let i = 0; i < 10; i++) l.undo();
  assert.deepEqual(l.plans(s), plans);
  assert.equal(step(s, { type: "build", plans, tick: s.tick }), "");
  while (s.tick < 1950) step(s);
  assert.ok(s.sites.every(complete));
  const [a, b] = s.sites.slice(2, 4);
  const through = ({ x, z }, gate) => z === gate.z && Math.abs(x - gate.x) <= 1;
  const detour = previewGate(s, a).detour;
  assert.equal(detour.length, 13);
  assert.ok(detour.some((p) => through(p, b)));
  const coins = s.coins;
  assert.equal(step(s, { type: "toggle", id: a.id, tick: s.tick }), "");
  let saved = restore(JSON.stringify(s));
  const { crossings } = await import("./build/traffic.js");
  const seen = new Set();
  let samples = 0;
  for (let i = 0; i < 500; i++) {
    step(s);
    step(saved);
    const shown = crossings(s, a, detour);
    for (const [j, w] of s.workers.entries()) {
      if (w.path.some((p) => through(p, b))) {
        samples++;
        assert.ok(shown.some((r) => r.index === j && !r.direct));
      }
      const pos = { x: w.x / 5, z: w.z / 5 };
      assert.ok(!through(pos, a));
      if (through(pos, b)) seen.add(w.id);
    }
    if (i % 43 === 0) saved = restore(JSON.stringify(saved));
  }
  assert.ok(samples > 0);
  assert.ok(seen.size >= 2 && s.coins > coins);
  assert.deepEqual(s, saved);
  assert.equal(s.sites.filter(edge).length, 12);
  console.log(
    "Twelve entrance slots, resize, paired gate detour and restored deliveries passed",
    seen.size,
    samples,
  );
}

{
  const { bellMesh, structure } = await import("./build/picking.js");
  const { opening, gateAxle, bellTilt } = await import("./build/gate.js");
  for (const name of ["gatebell", "belfry"]) {
    const data = readMesh(
      new URL("./models/" + name + ".bin", import.meta.url),
    );
    const bytes = new DataView(data.buffer, data.byteOffset, data.length);
    bellMesh(name, bytes);
    assert.equal(data.length % 36, 0);
    if (name === "gatebell") {
      for (let j = 0; j <= 32; j++) {
        const tilt = bellTilt(j / 32);
        for (let k = 0; k < data.length; k += 12) {
          const y = bytes.getInt16(k + 2, true) / 2048 - gateAxle,
            z = bytes.getInt16(k + 4, true) / 2048;
          const bottom = gateAxle + y * Math.cos(tilt) - z * Math.sin(tilt);
          assert.ok(bottom > 5.756 && bottom < 6.96);
        }
      }
    }
  }
  for (const vertical of [true, false]) {
    const s = initial();
    const p = {
      kind: "gate",
      vertical,
      x: vertical ? 3 : 0,
      z: vertical ? 6 : 9,
      belfry: true,
    };
    assert.equal(step(s, { type: "build", tick: s.tick, plans: [p] }), "");
    while (s.tick < 750) step(s);
    const h = s.sites[2];
    assert.ok(h.belfry && complete(h));
    for (const y of [6.25, 7.68, 8.25, 9.05]) {
      const ray = {
        eye: [p.x + (vertical ? 4 : 0), y, p.z + (vertical ? 0 : 4)],
        d: vertical ? [-1, 0, 0] : [0, 0, -1],
      };
      assert.equal(structure(s, ray), h.id);
    }
    const miss = { eye: [p.x + 1.65, 8.3, p.z + 4], d: [0, 0, -1] };
    assert.notEqual(structure(s, miss), h.id);
    const sound = new TownSounds();
    assert.deepEqual(sound.read(s), []);
    assert.equal(step(s, { type: "toggle", id: h.id, tick: s.tick }), "");
    assert.deepEqual(
      sound.read(s).map((a) => a.cue),
      ["bell", "latch"],
    );
    const saved = restore(JSON.stringify(s));
    assert.deepEqual(sound.read(saved), []);
    for (let tick = 0; tick < 12; tick++) {
      assert.equal(bellTilt(opening(saved.sites[2])), bellTilt(opening(h)));
      step(s);
      step(saved);
    }
    assert.deepEqual(s, saved);
    saved.sites[1].belfry = true;
    assert.throws(() => restore(JSON.stringify(saved)));
  }
  console.log(
    "Bell gate swing, restored sound cues, both spires and clear sky picking passed",
  );
}

{
  const { Itinerary, frameTrip, destination } =
    await import("./build/itinerary.js");
  const { morning, west, east, close } = await import("./crossroads.mjs");
  const s = morning();
  while (s.tick < close) step(s);
  const line = new Itinerary(),
    w = s.workers[0];
  line.update(w);
  const through = (h) =>
    line.line.some((p) => p.z === h.z && Math.abs(p.x - h.x) < 2);
  assert.ok(through(west(s)));
  assert.equal(destination(w), "To mill");
  step(s, { tick: s.tick, id: west(s).id, type: "closeWhenClear" });
  for (let i = 0; i < 10; i++) {
    step(s);
    line.update(w);
  }
  assert.ok(through(east(s)) && !through(west(s)));
  const route = line.line;
  const framing = () => frameTrip(line.line, 1280, 800, 500);
  const original = framing();
  for (let i = 0; i < 80; i++) {
    step(s);
    line.update(w);
  }
  assert.deepEqual(framing(), original);
  assert.equal(route, line.line);
  assert.ok(line.line.length > w.path.length);
  await import("./route-angle.mjs");
}

{
  const { morning, east, west } = await import("./crossroads.mjs");
  const { otherGate } = await import("./build/sim.js");
  const s = morning();
  while (s.tick < 3901) step(s);
  let timings = 0;
  while (s.tick < 3950) {
    const w = s.workers[0],
      alt = otherGate(s, w);
    if (alt) {
      assert.equal(alt.avoid, west(s).id);
      assert.equal(alt.via, east(s).id);
      assert.deepEqual(alt.path.at(-1), w.path.at(-1));
      if (w.x % 5 || w.z % 5) assert.deepEqual(alt.path[0], w.path[0]);
      const order = {
        type: "divert",
        tick: s.tick,
        job: w.job,
        worker: w.id,
        avoid: alt.avoid,
        via: alt.via,
      };
      const a = restore(JSON.stringify(s)),
        stale = structuredClone(s),
        normal = structuredClone(s);
      assert.ok(step(stale, { ...order, via: alt.avoid }));
      step(normal);
      assert.deepEqual(normal, stale);
      assert.equal(step(a, order), "");
      assert.deepEqual(a.workers.slice(1), normal.workers.slice(1));
      const b = restore(JSON.stringify(a));
      const gateUsers = new Set();
      const sales = (t) => t.sites.find((h) => h.id === order.job).output;
      let carried = false;
      for (let i = 0; i < 175; i++) {
        for (const f of a.workers)
          if (f.z === 15 && Math.abs(f.x + 30) <= 5) gateUsers.add(f.name);
        const f = a.workers[0];
        if (f.z === 15 && Math.abs(f.x - 30) <= 5 && f.cargo === 2)
          carried = true;
        assert.ok(east(a).open && west(a).open);
        step(a);
        step(b);
      }
      assert.ok(carried && !gateUsers.has(w.name) && gateUsers.size >= 2);
      assert.equal(sales(a), sales(s) + 3);
      assert.deepEqual(a, b);
      timings++;
    }
    step(s);
  }
  assert.ok(timings >= 30);
  console.log(
    "Individual gate diversion, concurrent traffic, unchanged doors, restored payment and stale orders passed",
    timings,
  );
}

{
  const { unloading } = await import("./build/sim.js");
  // Genuine pre-fix snapshot from 237ad52. Scheduling changes must not
  // invalidate the original reproduction or strand a player's delivery.
  const s = restore(
    readFileSync(new URL("./mill-approach.json", import.meta.url), "utf8"),
  );
  const copy = (s) => restore(JSON.stringify(s));
  // This route used to continue past a newly released centre bay.
  assert.equal(s.tick, 7556);
  const w = s.workers.find((w) => w.name === "Aldwin");
  assert.deepEqual(w.path, [
    { x: -5, z: -4 },
    { x: -4, z: -4 },
  ]);
  const suffix = w.path;
  step(s);
  assert.ok(unloading(w));
  assert.deepEqual(w.path, []);
  const old = structuredClone(s);
  old.workers[w.id - 1].path = suffix;
  const replay = copy(old);
  assert.deepEqual(replay, s);
  for (const path of [
    [suffix[0]],
    [suffix[1]],
    [suffix[0], { x: -6, z: -4 }],
  ]) {
    old.workers[w.id - 1].path = path;
    assert.throws(() => copy(old), /cart/);
  }
  const start = s.grain;
  for (let i = 0; i < 500; i++) {
    assert.deepEqual(copy(s), s);
    step(s);
    step(replay);
    if (i === 15) assert.equal(s.grain, start + 6);
  }
  assert.deepEqual(replay, s);
  console.log(
    "Newly free mill bay, old route recovery, single credit and 500 consecutive saves passed",
  );
}

{
  const { pigeon, roostAt } = await import("./build/birds.js");
  const { avenueTown } = await import("./avenue-town.mjs");
  const s = avenueTown(true);
  const origin = s.tick;
  while (s.tick - origin < 600 && s.sites[2].ready <= s.tick) step(s);
  assert.ok(s.sites[2].ready > s.tick);
  const sounds = new TownSounds();
  const field = s.sites[2];
  assert.ok(roostAt(0) && !roostAt(1) && roostAt(3));
  const flight = (town, f = 0) => {
    const h = town.sites[2];
    const w = town.workers.find(
      (w) => w.job === h.id && w.phase === "Harvesting",
    );
    return [0, 1].map((i) => pigeon(h, town.tick, w, f, i));
  };
  const active = (b) => b.wing !== undefined;
  let previous,
    launches = 0,
    landings = 0,
    maximum = 0,
    cues = 0;
  for (let i = 0; i < 494; i++) {
    const alerts = sounds
      .read(s)
      .filter((e) => e.cue === "wings" && e.x === field.x && e.z === field.z);
    cues += alerts.length;
    assert.equal(sounds.read(s).length, 0);
    if (i % 9 === 0) {
      const saved = restore(JSON.stringify(s));
      assert.deepEqual(flight(s, 0.4), flight(saved, 0.4));
      assert.deepEqual(new TownSounds().read(saved), []);
    }
    for (let n = 0; n < 5; n++) {
      const pair = flight(s, n / 5);
      for (const [j, b] of pair.entries()) {
        const a = previous?.[j];
        if (a) {
          if (!active(a) && active(b)) launches++;
          if (active(a) && !active(b)) landings++;
          const speed = 100 * Math.hypot(a.x - b.x, a.z - b.z, a.lift - b.lift);
          assert.ok(speed < 13);
          maximum = Math.max(speed, maximum);
        }
        const dx = Math.abs(b.x - field.x),
          dz = Math.abs(b.z - field.z);
        if (!active(b)) {
          assert.ok(Math.abs(dx - 1.815) < 0.01 && Math.abs(dz - 1.815) < 0.01);
          assert.equal(b.lift, 0.798);
        }
        if (b.lift < 8.8) assert.ok(Math.max(dx, dz) < 2.4);
        assert.ok(Number.isFinite(b.angle + b.swing + (b.wing ?? 0)));
      }
      previous = pair;
    }
    step(s);
  }
  assert.equal(cues, 1);
  assert.equal(launches, 2);
  assert.equal(landings, 4);
  console.log(
    "Two fence launches, four landings, one takeoff sound, restored wing beats, peak metres per second",
    maximum,
  );
}

{
  const { crewReport } = await import("./build/crew.js");
  const { divided } = await import("./divided.mjs");
  const { accessPlan, initial, complete } = await import("./build/sim.js");
  const s = divided();
  for (let i = 0; i < 300; i++) step(s);
  const before = JSON.stringify(s);
  const report = crewReport(s);
  assert.match(report.title, /9 workers cut off/);
  assert.ok(report.target.worker);
  const target = crewReport(s, true).target;
  assert.equal(target.site, s.sites.at(-1).id);
  assert.equal(JSON.stringify(s), before);
  assert.deepEqual(crewReport(restore(before)), report);
  const ids = accessPlan(s, target).steps.map((h) => h.id);
  assert.equal(step(s, { tick: s.tick, type: "reconnect", target, ids }), "");
  assert.ok(!crewReport(s).target);
  for (let i = 0; i < 450; i++) step(s);
  assert.ok(complete(s.sites.at(-1)));
  const mine = initial();
  const send = (type, data) =>
    assert.equal(step(mine, { type, tick: mine.tick, ...data }), "");
  send("build", { plans: [{ kind: "wall", vertical: false, x: 6, z: 3 }] });
  for (let i = 0; i < 400; i++) step(mine);
  send("walls", { id: 3, ids: [3], action: "Stone" });
  assert.match(crewReport(mine, true).detail, /Build a quarry/);
  send("schedule", { id: 3, schedule: "Hold" });
  assert.equal(crewReport(mine, true).detail, undefined);
  send("build", { plans: [{ kind: "quarry", x: 0, z: 0, vertical: false }] });
  send("schedule", { id: 3, schedule: "Next" });
  assert.match(crewReport(mine, true).detail, /Finish a quarry/);
  for (let i = 0; i < 900 && !complete(mine.sites.at(-1)); i++) step(mine);
  assert.equal(crewReport(mine, true).detail, "Waiting for stone");
  for (let i = 0; i < 1200; i++) step(mine);
  assert.ok(mine.sites[2].masonry);
  assert.equal(crewReport(mine, true).detail, undefined);
  console.log(
    "Crew report, nine workers reconnected, held orders, new quarry and stone delivery passed",
  );
}

{
  const { benchmark } = await import("./expansion.mjs");
  const { state: s } = benchmark(true);
  const start = s.tick,
    coins = s.coins,
    grain = () =>
      s.sites
        .filter((h) => h.kind === "farm")
        .reduce((total, h) => total + h.output, 0);
  const before = grain(),
    jobs = s.workers.map(() => 0),
    last = s.workers.map(() => start);
  let replay = restore(JSON.stringify(s)),
    maxWait = 0,
    travel = 0;
  for (let i = 0; i < 24000; i++) {
    const prior = s.workers.map((w) => w.job);
    step(s);
    step(replay);
    if (i % 211 === 0) replay = restore(JSON.stringify(replay));
    for (const [j, w] of s.workers.entries()) {
      if (w.job) {
        if (!prior[j]) jobs[j]++;
        if (w.path.length) travel++;
        last[j] = s.tick;
      } else maxWait = Math.max(maxWait, s.tick - last[j]);
    }
    if (i === 5999) assert.ok(jobs.every((count) => count >= 1));
  }
  assert.deepEqual(s, replay);
  // Before sharing work this town made 1293 grain and 351 crowns.
  // Seven people never got a job and 70,499 worker ticks went to travel.
  assert.ok(grain() - before >= 1293 && s.coins - coins >= 351);
  assert.ok(travel < 70499 && Math.min(...jobs) >= 8 && maxWait < 2400);
  console.log(
    "Guild dispatch, 24,000 ticks, all 16 workers, reloads and net production passed",
    { grain: grain() - before, coins: s.coins - coins, travel, maxWait, jobs },
  );
}

{
  const { freightTown } = await import("./freight-town.mjs");
  const { freightPose } = await import("./build/freight.js");
  const { freightTicks, breadExport } = await import("./build/sim.js");
  for (const bread of [false, true]) {
    const s = freightTown(bread);
    assert.deepEqual(s.freight, [{ tick: s.tick, bread }]);
    const old = { ...s };
    delete old.freight;
    assert.deepEqual(restore(JSON.stringify(old)).freight, []);
    const first = s.freight[0].tick;
    for (const freight of [
      null,
      {},
      [{ tick: first + 1, bread }],
      [{ tick: -1, bread }],
      [{ tick: first, bread: 1 }],
      [...s.freight, ...s.freight],
    ]) {
      assert.throws(() => restore(JSON.stringify({ ...s, freight })));
    }
    assert.equal(step(s, { tick: s.tick, type: "remove", id: 3 }), "");
    let copy = restore(JSON.stringify(s));
    let prev = freightPose(0);
    for (let age = 1; age <= freightTicks; age++) {
      assert.equal(s.freight.length, Number(age < freightTicks));
      const pose = freightPose(age);
      const { bed, driver } = pose;
      assert.ok(Math.hypot(driver.x - bed.x, driver.z - bed.z) > 0.99);
      assert.ok(Math.abs(bed.y - driver.y) < 0.23);
      const speed = Math.hypot(
        prev.bed.x - bed.x,
        prev.bed.z - bed.z,
        prev.bed.y - bed.y,
      );
      assert.ok(speed > 0.08 && speed < 0.103);
      prev = pose;
      if (age % 17 === 0) copy = restore(JSON.stringify(copy));
      step(s);
      step(copy);
    }
    assert.deepEqual(s, copy);
    assert.equal(s.coins, bread ? breadExport : 7);
  }
  console.log(
    "Cargo at the scales, 2,640 rolling poses, replay, expiry and sole courier payment passed",
  );
}

{
  const { depot } = await import("./build/passroad.js");
  const { receiving, freightPose } = await import("./build/freight.js");
  const { freightTicks } = await import("./build/sim.js");
  const halfWidth = (name) => {
    const mesh = readMesh(
      new URL("./models/" + name + ".bin", import.meta.url),
    );
    assert.ok(mesh.length > 0 && mesh.length % 36 === 0);
    let reach = 0;
    for (let i = 0; i < mesh.length; i += 12)
      reach = Math.max(reach, Math.abs(mesh.readInt16LE(i)) / 2048);
    return reach;
  };
  assert.ok(halfWidth("depot") > 4);
  const width = halfWidth("barnslider");
  const axle = Math.max(
    halfWidth("cartwheels"),
    halfWidth("cartbread"),
    halfWidth("cartgrain"),
  );
  const driverWidth = Math.max(0.36, halfWidth("carrier"));
  const single = [{ tick: 0 }];
  let crossings = 0;
  for (let age = 1190; age <= freightTicks; age += 0.25) {
    const { driver, bed, dissolve } = freightPose(age);
    const open = receiving(age, single);
    assert.equal(dissolve, 0);
    assert.ok(open >= 0 && open <= 1);
    for (const [point, extent] of [
      [driver, driverWidth],
      [bed, axle],
    ]) {
      if (Math.abs(point.x - depot.door) > 0.72) continue;
      const room = 0.699 + 1.39 * open - width - Math.abs(point.z - depot.z);
      assert.ok(room > extent + 0.13);
      crossings++;
    }
    for (let gap = 36; gap <= 96; gap++) {
      const both = receiving(age, [...single, { tick: gap }]);
      assert.equal(both, Math.max(open, receiving(age - gap, single)));
    }
  }
  assert.ok(crossings > 100);
  assert.equal(receiving(freightTicks, single), 0);
  assert.equal(receiving(freightTicks, [...single, { tick: 41 }]), 1);
  console.log(
    "Granary doors, driver, both loads, wheels and 61 convoy intervals passed",
    crossings,
  );
}

{
  const { PassageReport, bypass } = await import("./build/flow.js");
  const { morning, west, east, close } = await import("./crossroads.mjs");
  let s = morning(),
    g = west(s);
  const report = new PassageReport();
  const signal = () => report.read(s, g, s.tick * 50);
  const send = (type) => {
    assert.equal(step(s, { type, tick: s.tick, id: g.id }), "");
    return signal();
  };
  const run = (t) => {
    while (s.tick < t) {
      step(s);
      signal();
    }
  };
  const direct = (w, a) =>
    w.path.some((p) => p.z === a.z && Math.abs(p.x - a.x) <= 1);
  const at = (w, a) => w.z === a.z * 5 && Math.abs(w.x - a.x * 5) <= 5;
  run(close);
  assert.equal(signal(), "2 heading through · Brynne & Sibyl");
  assert.deepEqual(report.preferred, [1, 7]);
  const before = JSON.stringify(s);
  const path = bypass(s, g);
  assert.ok(path.length > 3);
  assert.equal(JSON.stringify(s), before);
  assert.equal(send("closeWhenClear"), "Via east gate · Brynne");
  assert.ok(direct(s.workers[6], g), "Sibyl has not reached the next cell");
  run(3731);
  assert.equal(signal(), "2 via east gate · Brynne & Sibyl");
  for (const i of [0, 6]) assert.ok(direct(s.workers[i], east(s)));
  run(3760);
  send("weather");
  assert.equal(g.hp, 1);
  run(3782);
  send("weather");
  run(3786);
  assert.equal(signal(), "Via breach · Brynne");
  assert.deepEqual(report.preferred, [1]);
  assert.deepEqual(bypass(s, g), path);
  assert.ok(direct(s.workers[0], g) && direct(s.workers[6], east(s)));
  s = restore(JSON.stringify(s));
  g = west(s);
  assert.equal(signal(), "Using breach · Brynne");
  assert.equal(g.hp, 0);
  run(3795);
  assert.ok(at(s.workers[6], east(s)));
  run(3813);
  assert.ok(at(s.workers[0], g) && s.workers[0].cargo);
  run(3900);
  send("repair");
  run(3941);
  assert.match(signal(), /^3 using breach/);
  run(4046);
  assert.ok(complete(g) && g.hp === 2 && !g.open);
  assert.equal(signal(), "Via east gate · Juna");
  const juna = s.workers.find((w) => w.name === "Juna");
  assert.ok(direct(juna, east(s)) && !direct(juna, g));
  run(4125);
  assert.ok(at(juna, east(s)));
  console.log(
    "Live crossing report, delayed turn, split deliveries, restored breach and actual east-gate return passed",
  );
}

{
  const { ringRoad, west, east } = await import("./crossroads.mjs");
  const { mill, streetPlan } = await import("./build/sim.js");
  const { streetTown } = await import("./street-town.mjs");
  const { s, pins } = ringRoad();
  const end = { ...mill, loop: true };
  assert.match(
    streetPlan(streetTown(), [{ x: 0, z: 6 }, end]).error,
    /separate return/,
  );
  assert.match(streetPlan(s, [end]).error, /stop/);
  assert.match(streetPlan(s, [pins[0], { ...end, x: 0 }]).error, /stop/);
  assert.match(streetPlan(s, [{ x: -6, z: -3 }, end]).error, /separate return/);
  const quote = streetPlan(s, pins, true);
  assert.equal(quote.error, "");
  assert.equal(quote.cost, 39);
  assert.equal(quote.cells.length, 117);
  assert.deepEqual(quote.returns[0].at(-1), mill);
  const before = streetPlan(s, pins.slice(0, -1)).spine;
  for (const p of quote.returns[0].slice(1, -1))
    assert.ok(!before.has(p.x + p.z * 64));
  const order = {
    type: "street",
    pins,
    wide: true,
    tick: s.tick,
    revision: s.revision,
    next: s.next,
  };
  const replay = restore(JSON.stringify(s));
  for (const state of [s, replay]) {
    assert.equal(step(state, structuredClone(order)), "");
  }
  const side = new Map(s.workers.map((w) => [w.id, Math.sign(w.z - 15)]));
  function record(n) {
    const loads = [0, 0];
    for (let i = 0; i < n; i++) {
      step(s);
      step(replay);
      for (const w of s.workers) {
        if (w.z === 15) continue;
        const before = side.get(w.id);
        side.set(w.id, Math.sign(w.z - 15));
        if (before === 1 && w.z < 15 && w.phase === "Hauling grain") {
          const gate = w.x < 0 ? west(s) : east(s);
          assert.ok(gate.open && Math.abs(gate.x - w.x / 5) <= 1);
          loads[+(w.x > 0)]++;
        }
      }
    }
    assert.deepEqual(replay, s);
    return loads;
  }
  const both = record(1500);
  assert.ok(both.every(Boolean));
  for (const state of [s, replay])
    assert.equal(
      step(state, {
        type: "closeWhenClear",
        tick: state.tick,
        id: west(state).id,
      }),
      "",
    );
  const single = record(1500);
  assert.ok(single[0] === 0 && single[1] > 0);
  assert.deepEqual(restore(JSON.stringify(s)), s);
  console.log("Ring road grain crossings", both, "after west closure", single);
}

{
  const { Layout } = await import("./build/layout.js");
  const { avenueTown } = await import("./avenue-town.mjs");
  const { reason } = await import("./build/sim.js");
  const l = new Layout(),
    town = initial();
  assert.equal(l.fill(town, { x: -12, z: 6 }, { x: 6, z: 6 }, "farm", 2), "");
  assert.deepEqual(
    l.plans(town).map((p) => p.crop),
    [2, 2, 2, 2],
  );
  assert.equal(l.tap(town, { x: 0, z: 6 }, "farm", 1, 0), "");
  assert.deepEqual(
    l.plans(town).map((p) => p.crop),
    [2, 2, 1, 2],
  );
  const plan = l.plans(town)[0];
  for (const crop of [-1, 4, 0.5, "1", null])
    assert.match(reason(town, { ...plan, crop }), /Invalid/);
  assert.match(reason(town, { ...plan, kind: "home" }), /Invalid/);
  const s = avenueTown(true, true);
  const crops = (t) => t.sites.filter((h) => h.kind === "farm");
  assert.deepEqual(
    crops(s).map((h) => h.crop),
    [1, 2, 3, 0],
  );
  assert.ok(crops(s).every((h) => h.output > 0));
  const corrupt = structuredClone(s);
  crops(corrupt)[1].crop = 4;
  assert.throws(() => restore(JSON.stringify(corrupt)), /Invalid site/);
  const control = avenueTown(true),
    replay = restore(JSON.stringify(s));
  for (let i = 0; i < 1600; i++) {
    step(s);
    step(control);
    step(replay);
  }
  assert.deepEqual(s, replay);
  for (const h of crops(s)) delete h.crop;
  assert.deepEqual(s, control);
  console.log(
    "Four crop types, cart harvests, identical economy, replay and old wheat saves passed",
  );
}

{
  const { readdirSync } = await import("node:fs");
  const { decodeMesh, indexMesh, foundations } =
    await import("./build/mesh.js");
  const { finishes } = await import("./build/surfaces.js");
  const folder = new URL("./models/", import.meta.url);
  let packed = 0,
    raw = 0;
  for (const name of readdirSync(folder).filter((f) => f.endsWith(".bin"))) {
    const url = new URL(name, folder);
    const bytes = readFileSync(url);
    const decoded = await decodeMesh(Uint8Array.from(bytes).buffer);
    assert.deepEqual(Buffer.from(decoded.buffer), readMesh(url));
    const tags = finishes(name.slice(0, -4), decoded);
    if (tags) {
      const indexed = indexMesh(decoded, tags);
      assert.equal(indexed.indices.length, tags.length);
      assert.ok(indexed.first.length < tags.length);
      const heights = new Float32Array(indexed.first.length * 9);
      indexed.first.forEach(
        (original, at) =>
          (heights[at * 9 + 1] =
            decoded.getInt16(original * 12 + 2, true) / 2048),
      );
      const low = foundations(heights, indexed.indices);
      let retained = 0;
      for (let i = 0; i < tags.length; i += 3) {
        if (
          [0, 1, 2].some(
            (k) => decoded.getInt16((i + k) * 12 + 2, true) / 2048 <= 1.2,
          )
        ) {
          for (let j = 0; j < 3; j++)
            assert.equal(low[retained++], indexed.indices[i + j]);
        }
      }
      assert.equal(retained, low.length);
      for (let i = 0; i < tags.length; i++) {
        const at = indexed.indices[i];
        const first = indexed.first[at];
        assert.equal(indexed.tags[at], tags[i]);
        for (let k = 0; k < 12; k += 4)
          assert.equal(
            decoded.getUint32(first * 12 + k),
            decoded.getUint32(i * 12 + k),
          );
      }
    }
    packed += bytes.length;
    raw += decoded.byteLength;
  }
  const good = Uint8Array.from(readFileSync(new URL("gate.bin", folder)));
  const badLength = good.slice();
  new DataView(badLength.buffer).setUint32(4, 36, true);
  await assert.rejects(decodeMesh(badLength.buffer), /Oversized/);
  await assert.rejects(decodeMesh(good.slice(0, -12).buffer));
  good[good.length - 8] ^= 1;
  await assert.rejects(decodeMesh(good.buffer));
  console.log(
    "Mesh integrity, gzip checksum and length checks passed",
    packed,
    raw,
  );
}

{
  const { fieldPaths, fieldCorner, fieldBank } =
    await import("./build/fields.js");
  const { avenueTown } = await import("./avenue-town.mjs");
  const { structure } = await import("./build/picking.js");
  const s = avenueTown(true, true);
  const farms = s.sites.filter((h) => h.kind === "farm");
  const [middle, left, right] = farms;
  const before = JSON.stringify(s);
  const stamp = () => {
    const path = new Set();
    fieldPaths(s, middle, (x, z) => path.add(x + 64 * z));
    return path;
  };
  assert.equal(fieldCorner(middle), undefined);
  assert.equal(fieldCorner(left).frame, "corncrib");
  assert.equal(fieldCorner(right).frame, "strawstand");
  for (const i of [-1, 1])
    for (let n = 1; n <= 4; n++)
      assert.ok(stamp().has(middle.x + i * n + 64 * middle.z));
  for (const h of farms) {
    const corner = fieldCorner(h);
    if (!corner) continue;
    const a = (corner.quarter * Math.PI) / 2;
    const x = h.x + Math.cos(a) - Math.sin(a) * 1.38,
      z = h.z + Math.sin(a) + Math.cos(a) * 1.38;
    assert.equal(
      structure(s, {
        eye: [x - 1.5 * Math.sin(a), 1.49, z + 1.5 * Math.cos(a)],
        d: [Math.sin(a), 0, -Math.cos(a)],
      }),
      h.id,
    );
  }
  assert.equal(JSON.stringify(s), before);
  const barrier = s.sites.find((h) => h.kind === "wall");
  Object.assign(barrier, { vertical: true, x: -3, z: 12 });
  assert.ok(!stamp().has(-3 + 12 * 64));
  barrier.hp = 0;
  assert.ok(stamp().has(-3 + 12 * 64));
  s.tracks = {};
  assert.equal(fieldBank(s, middle, 0), 1);
  s.tracks[-4 + 14 * 64] = 5;
  assert.equal(fieldBank(s, middle, 0), 0.5);
  s.tracks[-4 + 14 * 64] = 255;
  assert.equal(fieldBank(s, middle, 0), 0);
  const limits = (name) => {
    const b = readMesh(new URL("./models/" + name + ".bin", import.meta.url));
    let width = 0,
      height = 0;
    for (let i = 0; i < b.length; i += 12) {
      width = Math.max(width, Math.abs(b.readInt16LE(i) / 2048));
      height = Math.max(height, b.readInt16LE(i + 2) / 2048);
    }
    return { width, height };
  };
  const carts = ["cartwheels", "cartbed", "cartgrain"].map(limits);
  const span = Math.max(...carts.map((c) => c.width)),
    height = Math.max(...carts.map((c) => c.height));
  for (const name of [
    "corncrib",
    "cribstraw",
    "strawstand",
    "stooks",
    "bankherbs",
  ]) {
    const b = readMesh(new URL("./models/" + name + ".bin", import.meta.url));
    for (let i = 0; i < b.length; i += 12) {
      const x = b.readInt16LE(i) / 2048,
        y = b.readInt16LE(i + 2) / 2048,
        z = b.readInt16LE(i + 4) / 2048;
      assert.ok(
        Math.min(x, z) > (y <= height ? span : 0.33),
        name + " enters cart or centre lane " + [x, y, z],
      );
    }
  }
  console.log(
    "Farm paths, breach, shelf picking, verge wear and parked cart clearance passed",
  );
}

{
  const { restDay, west, east } = await import("./crossroads.mjs");
  const { isolated } = await import("./build/sim.js");
  const s = restDay(),
    fields = s.sites.filter((h) => h.kind === "farm");
  const paused = JSON.stringify(s),
    w = s.workers.at(-1);
  const send = (s, type, data) =>
    assert.equal(step(s, { type, tick: s.tick, ...data }), "");
  const staff = (s, id, worker) => send(s, "staff", { id, worker });
  const resume = (s) => send(s, "grainTarget", { id: 1, target: null });
  const [field, other] = fields;
  const out = field.output;
  assert.equal(w.phase, "At home");
  staff(s, field.id, w.id);
  assert.equal(w.job, 0);
  resume(s);
  assert.equal(w.job, field.id);
  assert.equal(s.workers.filter((a) => a.job === field.id).length, 1);
  while (!w.cargo && s.tick < 4600) step(s);
  assert.equal(w.cargo, 3);
  staff(s, other.id, w.id);
  assert.equal(w.job, field.id);
  assert.equal(w.post, other.id);
  assert.equal(w.cargo, 3);
  const replay = restore(JSON.stringify(s));
  for (let i = 0; i < 145; i++) {
    step(s);
    step(replay);
  }
  assert.deepEqual(s, replay);
  assert.equal(field.output, out + 3);
  staff(s, other.id, 1);
  assert.equal(w.post, undefined);
  assert.equal(s.workers[0].post, other.id);
  const invalid = structuredClone(s);
  invalid.workers[2].post = other.id;
  assert.throws(() => restore(JSON.stringify(invalid)), /workplace/);
  for (const id of [0, 1, 2, 999999, null]) {
    invalid.workers[2].post = id;
    assert.throws(() => restore(JSON.stringify(invalid)), /workplace/);
  }
  staff(s, other.id, 0);
  assert.ok(s.workers.every((a) => !a.post));
  staff(s, other.id, w.id);
  send(s, "remove", { id: other.id });
  assert.equal(w.post, undefined);
  assert.deepEqual(restore(JSON.stringify(s)), s);
  const t = restore(paused);
  const north = fields[4].id;
  staff(t, north, w.id);
  for (const g of [west(t), east(t)]) send(t, "closeWhenClear", { id: g.id });
  assert.ok(isolated(t, t.workers.at(-1)));
  resume(t);
  const cover = t.workers.find((a) => a.job === north);
  assert.ok(cover && cover.id !== w.id);
  assert.equal(t.workers.at(-1).post, north);
  send(t, "toggle", { id: west(t).id });
  assert.equal(cover.job, north);
  for (const [id, worker] of [
    [1, 2],
    [2, 1],
    [north, 55],
    [west(t).id, 3],
  ])
    assert.ok(step(t, { type: "staff", tick: t.tick, id, worker }));
  for (const kind of ["market", "wood", "quarry"])
    staff(t, t.sites.find((h) => h.kind === kind).id, w.id);
  send(t, "remove", { id: t.sites.find((h) => h.kind === "hall").id });
  assert.match(
    step(t, { type: "staff", tick: t.tick, id: north, worker: w.id }),
    /guildhall/,
  );
  assert.deepEqual(restore(JSON.stringify(t)), t);
  console.log(
    "Workplace choice, mid-delivery transfer, replacement, dismissal, disconnected cover, removal and replay passed",
  );
}

{
  const { Lesson, starter, approachPlans } = await import("./build/lesson.js");
  const { Layout } = await import("./build/layout.js");
  const s = initial(),
    guide = new Lesson();
  const send = (type, params = { id: 3 }) => {
    assert.equal(step(s, { type, tick: s.tick, ...params }), "");
    guide.observe(s);
  };
  const until = (action) => {
    for (let i = 0; i < 600; i++) {
      if (guide.update(s, 22).action === action) return;
      step(s);
      guide.observe(s);
    }
    assert.fail(JSON.stringify(guide.update(s, 22)));
  };
  assert.equal(guide.update(s, 0).action, "place");
  send("build", { plans: approachPlans });
  guide.placed = true;
  until("toggle");
  send("closeWhenClear");
  until("cross");
  const test = restore(JSON.stringify(s));
  assert.equal(starter(test).open, false);
  const distance = () => route(s, { x: -6, z: 2 }, [{ x: -6, z: 4 }]).length;
  assert.equal(distance(), 22);
  send("cross");
  until("toggle");
  assert.ok(guide.around);
  send("toggle");
  until("cross");
  assert.equal(distance(), 2);
  send("cross");
  until("done");
  assert.ok(guide.through);
  const l = new Layout();
  l.marketQuarter(true);
  const extra = l.plans(s);
  assert.equal(extra.length, 17);
  assert.equal(extra.filter((h) => h.kind === "gate").length, 0);
  assert.equal(l.toggleGate(s, { x: 3, z: 12 }), "");
  assert.equal(l.plans(s).filter((h) => h.kind === "gate").length, 1);
  l.undo();
  assert.deepEqual(l.plans(s), extra);
  send("build", { plans: extra });
  assert.equal(starter(s), undefined);
  for (let i = 0; i < 2400; i++) step(s);
  assert.ok(s.sites.every(complete));
  assert.equal(s.workers.length, 7);
  assert.ok(s.coins > 0);
  console.log(
    "Gate tour, 22 m detour, 2 m crossing and shared market entrance passed",
  );
}

{
  const { finishes, finish } = await import("./build/surfaces.js");
  const data = (name) => {
    const b = readMesh(new URL("./models/" + name + ".bin", import.meta.url));
    return new DataView(b.buffer, b.byteOffset, b.length);
  };
  for (const name of [
    "gate",
    "belfry",
    "wall2",
    "cottage",
    "loft",
    "porch",
    "gallery",
    "leaf1",
    "leaf2",
    "return1",
    "return2",
  ]) {
    const mesh = data(name),
      tags = finishes(name, mesh);
    assert.equal(tags.length * 12, mesh.byteLength);
    for (let i = 0; i < tags.length; i += 3) {
      assert.equal(tags[i], tags[i + 1]);
      assert.equal(tags[i], tags[i + 2]);
      const color =
        mesh.getUint16(i * 12 + 9) * 256 + mesh.getUint8(i * 12 + 11);
      if (color === 0xffba53) assert.equal(tags[i], finish.plain);
    }
    for (const k of ["post", "brass", "iron"])
      assert.ok(tags.includes(finish[k]), name + " misses " + k);
    if (name === "leaf2" || name === "return2")
      assert.ok(tags.includes(finish.brace));
    if (!/^(leaf|return)/.test(name)) assert.ok(tags.includes(finish.stone));
  }
  assert.equal(finishes("person0", data("person0")), undefined);
  console.log(
    "Gate, cottage and wall surface tags, glazing and untagged clothing passed",
  );
}

{
  const { Layout } = await import("./build/layout.js");
  const { charterCost, charterReport, premium } =
    await import("./build/sim.js");
  const { delivery, outcome } = await import("./build/trade-watch.js");
  const draft = new Layout();
  draft.marketQuarter();
  const s = initial();
  const send = (type, id, details = {}) =>
    step(s, { type, id, tick: s.tick, ...details });
  const wait = (n) => {
    for (let j = 0; j < n; j++) step(s);
  };
  assert.equal(send("build", 0, { plans: draft.plans(s) }), "");
  const m = s.sites.find((h) => h.kind === "market");
  const report = () => charterReport(s, m);
  assert.equal(report().lots.length, 9);
  assert.equal(report().sealed, false);
  assert.ok(send("charter", m.id));
  wait(1750);
  assert.ok(report().sealed);
  assert.equal(report().rim.length, 12);
  assert.ok(report().croft && report().home && report().gate);
  assert.ok(send("charter", m.id));
  assert.equal(send("pave", m.id), "");
  assert.ok(report().active);
  assert.ok(send("charter", m.id));
  wait(1750);
  const before = s.coins;
  assert.equal(send("charter", m.id), "");
  assert.equal(s.coins, before - charterCost);
  assert.equal(m.charter, 0);
  assert.ok(send("charter", m.id));
  assert.ok(send("charter", report().home.id));
  const original = restore(JSON.stringify(s));
  const trip = () => delivery(s, m.id);
  let sale;
  for (let i = 0; i < 500 && !sale; i++) {
    step(s);
    sale = trip();
  }
  assert.ok(sale);
  for (let i = 0; i < 500 && outcome(s, sale) === "moving"; i++) step(s);
  assert.equal(outcome(s, sale), "paid");
  assert.equal(m.charter, 1);
  assert.equal(m.output, sale.output + 4);
  assert.equal(m.premium, true);
  assert.deepEqual(s, restore(JSON.stringify(s)));
  while (original.tick < s.tick) step(original);
  assert.deepEqual(original, s);
  for (const value of [null, -1, false, 0.2, 9999]) {
    const bad = structuredClone(s);
    bad.sites.find((a) => a.id === m.id).charter = value;
    assert.throws(() => restore(JSON.stringify(bad)), /Invalid charter/);
  }
  const id = report().rim.find((h) => h.kind === "wall").id;
  assert.equal(send("weather", id), "");
  assert.equal(premium(s, m), 1);
  assert.equal(send("weather", id), "");
  assert.equal(report().gap.id, id);
  assert.equal(premium(s, m), 0);
  const broken = restore(JSON.stringify(s)),
    output = m.output;
  wait(750);
  assert.ok(m.output > output);
  assert.equal(m.charter, 1);
  assert.equal((m.output - output) % 3, 0);
  while (broken.tick < s.tick) step(broken);
  assert.deepEqual(broken, s);
  assert.equal(send("repair", id), "");
  wait(800);
  assert.equal(premium(s, m), 1);
  assert.ok(m.charter > 1);
  const gate = report().gate;
  assert.equal(send("closeWhenClear", gate.id), "");
  wait(180);
  assert.equal(premium(s, m), 0);
  assert.equal(send("toggle", gate.id), "");
  wait(30);
  assert.equal(premium(s, m), 1);
  assert.equal(send("bakehouse", m.id), "");
  for (let j = 0; j < 900; j++) {
    step(s);
    if (j % 19 === 0) restore(JSON.stringify(s));
  }
  assert.equal(m.bakery, "ready");
  assert.equal(premium(s, m), 1);
  const baked = m.output,
    extra = m.charter;
  wait(1200);
  assert.ok(m.charter > extra);
  assert.equal(m.output - baked, 7 * (m.charter - extra));
  assert.equal(send("remove", id), "");
  assert.equal(report().enclosed, false);
  assert.equal(premium(s, m), 0);
  console.log(
    "Market charter, gate closure, suspended sales, breach replay, repair, bakehouse and removal passed",
  );
}

{
  const { ward } = await import("./build/ward.js");
  const { perimeter, yardPoint, duration } = await import("./build/sim.js");
  const { structure } = await import("./build/picking.js");
  const s = initial();
  const a = { kind: "market", x: -6, z: 6, vertical: false },
    b = { ...a, x: 0 };
  const shell = perimeter(a, { x: 0, z: 12 });
  const gate = { kind: "gate", x: -3, z: 6, vertical: true };
  const divider = { kind: "wall", x: 0, z: 9, vertical: false };
  assert.equal(
    step(s, { type: "build", plans: [a, b, ...shell, gate, divider], tick: 0 }),
    "",
  );
  const [left, right] = s.sites.slice(2);
  const shared = s.sites.at(-2);
  assert.equal(shared.open, true);
  assert.ok(ward(s, left).rim.includes(shared));
  assert.ok(ward(s, right).rim.includes(shared));
  assert.equal(ward(s, left).lots.length, 3);
  assert.equal(ward(s, left).rim.length, 8);
  assert.equal(ward(s, right).lots.length, 1);
  assert.ok(ward(s, right).enclosed);
  s.sites.pop();
  assert.equal(ward(s, left).lots.length, 4);
  assert.ok(!ward(s, left).rim.includes(shared));
  s.sites.splice(4, 1);
  assert.ok(!ward(s, left).enclosed);
  for (let facing = 0; facing < 4; facing++) {
    const shop = { ...left, work: duration, facing, charter: 0 };
    const state = { ...s, sites: [shop] };
    const face = yardPoint(shop, 1.83, 2);
    const origin = yardPoint(shop, 1.83, 0);
    const ray = {
      eye: [face.x, 5.58, face.z],
      d: [(origin.x - face.x) / 2, 0, (origin.z - face.z) / 2],
    };
    assert.equal(structure(state, ray), shop.id);
    shop.bakery = "ready";
    assert.equal(structure(state, ray), shop.id);
    delete shop.charter;
    assert.equal(structure(state, ray), 0);
  }
  console.log(
    "Irregular charter boundary, shared gate, interior spur and four hanging sign picks passed",
  );
}

{
  const { annexes } = await import("./build/annex.js");
  const { Layout } = await import("./build/layout.js");
  const { charterReport, premium } = await import("./build/sim.js");
  const s = initial();
  const l = new Layout();
  l.marketQuarter();
  const send = (type, id, data = {}) =>
    assert.equal(step(s, { type, id, tick: s.tick, ...data }), "");
  const wait = (n) => {
    for (let i = 0; i < n; i++) step(s);
  };
  send("build", 0, { plans: l.plans(s) });
  wait(3489);
  const market = s.sites.find((h) => h.kind === "market");
  send("pave", market.id);
  send("charter", market.id);
  const before = JSON.stringify(s);
  const [a, b] = annexes(s, market);
  assert.equal(JSON.stringify(s), before);
  assert.deepEqual(
    [a.name, b.name, a.beds, a.places, a.linkRoad.cost, a.outerRoad.cost],
    ["East", "North", 8, 8, 4, 5],
  );
  const draft = new Layout();
  draft.extend(a.draft);
  assert.equal(draft.link(s), a.shared);
  draft.surround();
  assert.equal(draft.link(s), undefined);
  draft.undo();
  assert.equal(draft.toggleGate(s, a.shared), "");
  assert.equal(draft.link(s), undefined);
  draft.undo();
  assert.equal(draft.link(s), a.shared);
  for (const bad of [
    { plans: a.plans, link: market.id },
    { plans: a.plans, link: b.shared.id },
    { plans: [...a.plans, a.plans[0]], link: a.shared.id },
  ]) {
    const attempt = restore(before),
      expected = restore(before);
    assert.ok(step(attempt, { type: "build", tick: s.tick, ...bad }));
    step(expected);
    assert.deepEqual(attempt, expected);
  }
  send("build", 0, { plans: draft.plans(s), link: draft.link(s).id });
  assert.ok(a.shared.fittingGate);
  const replay = restore(JSON.stringify(s));
  wait(2400);
  for (let i = 0; i < 2400; i++) step(replay);
  assert.deepEqual(s, replay);
  assert.equal(s.workers.length, 15);
  assert.ok(s.sites.every(complete));
  assert.ok(a.shared.open);
  const { adjoining } = await import("./build/ward.js");
  const { previewGate } = await import("./build/sim.js");
  assert.equal(adjoining(s, a.shared).length, 18);
  assert.equal(
    adjoining(
      s,
      s.sites.find((h) => h.id === 3),
    ),
    undefined,
  );
  const crossing = restore(JSON.stringify(s));
  const h = crossing.sites.find((h) => h.id === a.shared.id);
  const change = previewGate(crossing, h);
  let busy = 0;
  for (let i = 0; i < 360; i++) {
    step(crossing);
    if (change.busy()) busy++;
    assert.deepEqual(change.workers(), []);
  }
  assert.ok(busy);
  const east = s.sites.find((h) => h.x === 6 && h.z === 6);
  const quote = () => charterReport(s, east).street;
  assert.deepEqual(quote(), a.linkRoad);
  send("toggle", a.shared.id);
  wait(100);
  assert.deepEqual(quote(), a.outerRoad);
  send("toggle", a.shared.id);
  wait(10);
  assert.deepEqual(quote(), a.linkRoad);
  send("pave", east.id);
  send("charter", east.id);
  wait(500);
  for (const shop of [market, east]) {
    assert.equal(premium(s, shop), 1);
    assert.ok(shop.charter > 0);
  }
  assert.deepEqual(s, restore(JSON.stringify(s)));
  console.log(
    "Two wards, atomic gate fit, alternate road quotes, replay and 15 residents passed",
  );
}

{
  const { washLine } = await import("./build/houses.js");
  const mesh = (name) =>
    readMesh(new URL("./models/" + name + ".bin", import.meta.url));
  const shirt = mesh("linenshirt");
  let high = 0;
  for (let i = 0; i < 16; i++) {
    const b = mesh("face" + i);
    for (let j = 0; j < b.length; j += 12)
      high = Math.max(high, b.readInt16LE(j + 2) / 2048);
  }
  const s = initial(),
    h = s.sites[1];
  let low = 10;
  for (let facing = 0; facing < 4; facing++) {
    h.facing = facing;
    const line = washLine(s, h, 0);
    assert.deepEqual(
      line.map((g) => g.id),
      [2, 3],
    );
    assert.deepEqual(washLine(restore(JSON.stringify(s)), h, 0), line);
    for (let i = 0; i < 60; i++) {
      for (const g of washLine(s, h, i / 7)) {
        const a = Math.cos(g.swing),
          b = Math.sin(g.swing);
        for (let j = 0; j < shirt.length; j += 12) {
          const y = shirt.readInt16LE(j + 2) / 2048,
            z = shirt.readInt16LE(j + 4) / 2048;
          low = Math.min(low, g.lift + y * a - z * b);
          assert.ok(1.907 + y * b + z * a > 1.73);
        }
      }
    }
  }
  assert.ok(low - high > 0.09);
  s.workers[1].home = 0;
  assert.deepEqual(
    washLine(s, h, 3).map((g) => g.id),
    [3],
  );
  s.workers[2].home = 0;
  assert.deepEqual(washLine(s, h, 3), []);
  console.log(
    "Wash line occupancy, four rotations, restoration and hat clearance",
    low - high,
  );
}

{
  const { forecast } = await import("./build/forecast.js");
  const { morning, west, east } = await import("./crossroads.mjs");
  const { court } = await import("./gate-access.mjs");
  const single = court();
  const sealed = forecast(single, single.sites[2]);
  assert.deepEqual([sealed.workers, sealed.sites], [2, 1]);
  const pair = court(true);
  const [a, b] = pair.sites.filter((h) => h.kind === "gate");
  assert.equal(forecast(pair, a).workers, 0);
  assert.equal(step(pair, { type: "cross", id: b.id, tick: pair.tick }), "");
  assert.equal(
    step(pair, { type: "closeWhenClear", id: b.id, tick: pair.tick }),
    "",
  );
  assert.ok(b.closing);
  const second = forecast(pair, a);
  assert.ok(second.queued);
  assert.ok(second.sites > 0);
  assert.equal(forecast(pair, b), undefined);
  const s = morning();
  for (const tick of [3714, 3726, 3750]) {
    while (s.tick < tick) step(s);
    const raw = JSON.stringify(s);
    const r = forecast(s, west(s));
    assert.equal(JSON.stringify(s), raw);
    if (tick === 3726)
      assert.deepEqual(
        r.trips.map((t) => [t.name, t.delay]),
        [
          ["Brynne", 100],
          ["Sibyl", 40],
        ],
      );
    else assert.ok(r.crew.length && r.shut > 1);
    for (const closed of [false, true]) {
      const state = restore(raw);
      const legs = r.trips.map((t) => (closed ? t.closed : t.open));
      const actual = r.trips.map((t, i) => [legs[i].path[0]]);
      for (let j = 1; j <= Math.max(...legs.map((t) => t.ticks)); j++) {
        assert.equal(
          step(
            state,
            closed && j === 1
              ? { type: "closeWhenClear", id: r.id, tick: state.tick }
              : undefined,
          ),
          "",
        );
        assert.equal(west(state).open, !closed || j < r.shut);
        for (const [i, t] of r.trips.entries()) {
          const leg = legs[i];
          if (j > leg.ticks) continue;
          const w = state.workers[t.id - 1];
          const p = { x: w.x / 5, z: w.z / 5 },
            last = actual[i].at(-1);
          if (last.x !== p.x || last.z !== p.z) actual[i].push(p);
          if (j === leg.ticks) {
            assert.equal(w.phase, leg.endPhase);
            assert.deepEqual(actual[i], leg.path);
            if (closed) assert.ok(leg.via.includes(east(state).id));
          }
        }
      }
    }
  }
  console.log(
    "Per-worker forecasts match both trajectories, exit ticks, time loss and queued access",
  );
}

{
  const { builderList, stage, task, buildState, siteView } =
    await import("./build/builders.js");
  const { Layout } = await import("./build/layout.js");
  const s = initial(),
    l = new Layout();
  l.marketQuarter();
  assert.equal(step(s, { type: "build", tick: 0, plans: l.plans(s) }), "");
  assert.deepEqual(
    builderList(s, 0).map(({ w, h }) => [w.name, task(h)]),
    [
      ["Brynne", "Gate"],
      ["Ivor", "Cottage"],
      ["Petra", "Croft"],
    ],
  );
  const watch = { worker: 1, site: 3 };
  assert.equal(buildState(s, watch), "on foot");
  const copy = restore(JSON.stringify(s));
  assert.equal(step(copy, { type: "remove", tick: copy.tick, id: 3 }), "");
  assert.equal(buildState(copy, watch), "lost");
  const states = new Set();
  while (s.tick < 245) {
    const group = builderList(s, 3);
    if (group.length) {
      const [{ w, h }] = group;
      states.add(stage(w, h));
      if (w.phase === "Building") {
        assert.equal(buildState(s, watch), "site");
        const pose = siteView(h, { x: w.x / 5, z: w.z / 5 }, 17, 320, 568);
        assert.ok(Math.abs(pose.yaw - 17) <= Math.PI);
        assert.ok(pose.dist > 13);
        assert.ok((pose.z - h.z) * (w.z / 5 - h.z) > 0);
      }
    }
    step(s);
  }
  assert.ok(
    ["Fetching", "Hauling", "Unloading", "50% built"].every((k) =>
      states.has(k),
    ),
  );
  assert.equal(buildState(s, watch), "finished");
  assert.equal(builderList(s, 3).length, 0);
  console.log(
    "Three simultaneous builders, interruption, supply stages and site camera passed",
  );
}

{
  const { timeline, windowTicks } = await import("./build/timeline.js");
  const { annexes } = await import("./build/annex.js");
  const fresh = initial();
  const l = new Layout();
  l.marketQuarter();
  assert.equal(
    step(fresh, { type: "build", tick: 0, plans: l.plans(fresh) }),
    "",
  );
  while (fresh.tick < 3490) step(fresh);
  const send = (type, id, data = {}) =>
    assert.equal(step(fresh, { type, id, tick: fresh.tick, ...data }), "");
  send("pave", 6);
  send("charter", 6);
  const a = annexes(fresh, fresh.sites[5])[0];
  send("build", 0, { plans: a.plans, link: a.draft.link });
  while (fresh.tick < 5894) step(fresh);
  assert.equal(fresh.workers.length, 15);
  send("walls", 3, {
    action: "Stone",
    ids: wallTargets(fresh, linkedWalls(fresh, 3), "Stone").map((h) => h.id),
  });

  const original = structuredClone(fresh);
  const base = timeline(fresh);
  const changed = timeline(fresh, 23);
  assert.deepEqual(original, fresh);
  assert.equal(base.find((r) => r.id === 23).reason, "Needs stone");
  assert.equal(changed.find((r) => r.id === 23).finish, 218);
  assert.ok(
    changed.find((r) => r.id === 14).finish >
      base.find((r) => r.id === 14).finish,
  );
  for (const [next, rows] of [
    [0, base],
    [23, changed],
  ]) {
    let trial = restore(JSON.stringify(original));
    for (let t = 1; t <= windowTicks; t++) {
      assert.equal(
        step(
          trial,
          t === 1 && next
            ? { type: "schedule", id: next, tick: trial.tick, schedule: "Next" }
            : undefined,
        ),
        "",
      );
      if (t === 80) trial = restore(JSON.stringify(trial));
      for (const r of rows)
        assert.equal(projectDue(trial.sites[r.id - 1]), !(r.finish <= t));
    }
  }
  console.log(
    "All 21 project forecasts matched every tick before and after reprioritizing a gate and restoring",
  );
}

{
  const { survey, clearance } = await import("./build/survey.js");
  const { withLink } = await import("./build/layout.js");
  const { annexes } = await import("./build/annex.js");
  const l = new Layout();
  l.marketQuarter();
  const s = initial(),
    plans = l.plans(s),
    before = structuredClone(s);
  const planned = survey(s, plans);
  assert.deepEqual(before, s);
  assert.equal(planned.find((p) => p.x === -6 && p.z === 3).uses, 8);
  assert.ok(
    !planned.some((p) => Math.abs(p.x + 6) < 2 && Math.abs(p.z - 12) < 2),
  );
  assert.deepEqual(
    survey(
      s,
      plans.map((p) => (p.kind === "gate" ? { ...p, kind: "wall" } : p)),
    ),
    [],
  );
  assert.equal(step(s, { type: "build", tick: 0, plans }), "");
  assert.deepEqual(survey(s), planned);
  assert.equal(clearance(s.sites[2], 0), 0);
  assert.equal(clearance(s.sites[3], 2), 0);
  while (s.tick < 3490) step(s);
  assert.deepEqual(survey(s), []);
  assert.equal(clearance(s.sites[3], 2), 94);
  for (const type of ["pave", "charter"])
    assert.equal(step(s, { type, id: 6, tick: s.tick }), "");
  const a = annexes(s, s.sites[5])[0];
  const pass = ({ x, z }) => x === 3 && Math.abs(z - 6) <= 1;
  assert.ok(!survey(s, a.plans).some(pass));
  const linked = survey(withLink(s, a.shared), a.plans);
  assert.equal(
    linked.filter(pass).reduce((sum, r) => sum + r.uses, 0),
    7,
  );
  assert.equal(
    step(s, {
      type: "build",
      tick: s.tick,
      plans: a.plans,
      link: a.draft.link,
    }),
    "",
  );
  assert.deepEqual(survey(restore(JSON.stringify(s))), linked);
  console.log(
    "Survey lanes, sealed perimeter, shared route, clearance and restored 19-order expansion passed",
  );
}

{
  const { gateFit } = await import("./build/staging.js");
  const { opening } = await import("./build/gate.js");
  for (const hits of [0, 1, 2]) {
    let s = initial();
    assert.equal(
      step(s, {
        type: "build",
        tick: 0,
        plans: [-12, -6, 0].map((x) => ({
          kind: "wall",
          vertical: false,
          x,
          z: 3,
        })),
      }),
      "",
    );
    while (s.tick < 351) step(s);
    for (let i = 0; i < hits; i++)
      assert.equal(step(s, { type: "weather", tick: s.tick, id: 4 }), "");
    assert.equal(step(s, { type: "fitGate", tick: s.tick, id: 4 }), "");
    const routeLength = () =>
      route(s, { x: -6, z: 2 }, [{ x: -6, z: 4 }]).length;
    const copy = structuredClone(s);
    while (s.sites[3].kind === "wall") {
      const h = s.sites[3],
        stage = gateFit(h);
      assert.equal(stage.door, h.work >= 12);
      assert.ok(stage.height >= 2.34 && stage.height < 6.34);
      assert.equal(routeLength(), hits === 2 ? 2 : 22);
      assert.ok(s.tick < 750);
      step(s);
      s = restore(JSON.stringify(s));
    }
    for (let i = 0; i <= 7; i++) {
      const h = s.sites[3];
      assert.equal(routeLength(), 2);
      assert.equal(gateFit(h), undefined);
      assert.equal(opening(h) === 1, hits === 2 || i === 7);
      step(s);
      s = restore(JSON.stringify(s));
    }
    while (copy.tick < s.tick) step(copy);
    assert.deepEqual(copy, s);
  }
  console.log(
    "Three gate conversions, open breach, blocked path, hinged panels and every-tick restore passed",
  );
}

{
  const { harvest } = await import("./build/harvest-watch.js");
  const { annexes } = await import("./build/annex.js");
  let fresh = initial();
  const l = new Layout();
  l.marketQuarter();
  assert.equal(
    step(fresh, { type: "build", tick: 0, plans: l.plans(fresh) }),
    "",
  );
  while (fresh.tick < 3490) step(fresh);
  const send = (type, id, data = {}) =>
    assert.equal(step(fresh, { type, id, tick: fresh.tick, ...data }), "");
  send("pave", 6);
  send("charter", 6);
  const a = annexes(fresh, fresh.sites[5])[0];
  send("build", 0, { plans: a.plans, link: a.draft.link });
  while (fresh.tick < 5894) step(fresh);
  assert.equal(fresh.workers.length, 15);

  const farm = () => fresh.sites[24];
  const basket = harvest(fresh, farm());
  assert.equal(basket.load, 3);
  send("pave", 24);
  send("pave", 25);
  send("cart", 25);
  assert.equal(harvest(fresh, farm()).load, 3);
  const finish = (trip) => {
    const replay = structuredClone(fresh);
    while (trip.outcome(fresh) === "moving") {
      assert.ok(fresh.tick < 7000);
      step(fresh);
      step(replay);
      trip.observe(fresh);
      fresh = restore(JSON.stringify(fresh));
    }
    assert.deepEqual(replay, fresh);
    assert.equal(trip.outcome(fresh), "delivered");
    assert.equal(farm().output, trip.initial + trip.load);
  };
  finish(basket);
  while (!harvest(fresh, farm()) && fresh.tick < 6500) step(fresh);
  const cart = harvest(fresh, farm());
  assert.equal(cart.load, 6);
  const missing = structuredClone(fresh);
  assert.equal(
    step(missing, { type: "remove", id: 25, tick: missing.tick }),
    "",
  );
  assert.equal(cart.outcome(missing), "lost");
  finish(cart);
  assert.deepEqual(cart.crossings, [14, 3]);
  console.log(
    "Harvest watch, mid-delivery cart purchase, field removal, two crossings and 6 grain delivered passed",
  );
}

{
  const { millRush } = await import("./mill-yard.mjs");
  const { Receiving } = await import("./build/receiving.js");
  const { unloading, unloadTicks } = await import("./build/sim.js");
  const s = millRush();
  while (s.tick < 8000 && s.workers.filter(unloading).length < 3) step(s);
  assert.equal(s.workers.length, 15);
  const panel = new Receiving();
  panel.observe(s, 0);
  assert.ok(panel.rows(s, 0).every((row) => row.progress > 0));
  const drivers = s.workers
    .filter(unloading)
    .map((w) => ({ name: w.name, field: w.job, due: unloadTicks - w.time }));
  assert.equal(drivers.length, 3);
  for (let frame = 1; frame <= unloadTicks; frame++) {
    for (const delivery of drivers.filter((d) => d.due === frame)) {
      const canceled = restore(JSON.stringify(s));
      const board = new Receiving();
      board.observe(canceled, 0);
      assert.equal(
        step(canceled, {
          type: "remove",
          id: delivery.field,
          tick: canceled.tick,
        }),
        "",
      );
      board.observe(canceled, 50);
      assert.ok(
        !board
          .rows(canceled, 50)
          .some((row) => row.paid?.field === delivery.field),
      );
    }
    step(s);
    panel.observe(s, frame * 50);
    for (const d of drivers) {
      assert.equal(
        panel.rows(s, frame * 50).find((row) => row.paid?.field === d.field)
          ?.paid.amount,
        frame >= d.due ? 6 : undefined,
      );
    }
  }
  assert.ok(panel.rows(s, 3000).every((r) => !r.paid));
  const loaded = restore(JSON.stringify(s));
  panel.observe(loaded, 810);
  assert.ok(panel.rows(loaded, 810).every((r) => !r.paid));
  console.log(
    "Three simultaneous receipts, last-tick cancellation, expiry and load passed",
  );
}

{
  const { millRush } = await import("./mill-yard.mjs");
  const { roundel, sceneTarget, shaft } = await import("./build/picking.js");
  const s = millRush(),
    h = s.sites[0];
  const mesh = readMesh(new URL("./models/millhoist.bin", import.meta.url));
  const centers = [-1, 0, 1].map(roundel);
  const vertices = centers.map(() => 0);
  for (let i = 0; i < mesh.length; i += 12) {
    const x = mesh.readInt16LE(i) / 2048,
      y = mesh.readInt16LE(i + 2) / 2048,
      z = mesh.readInt16LE(i + 4) / 2048;
    if (Math.abs(z - shaft.reach) < 0.25)
      assert.ok(Math.hypot(x, y - shaft.height) > 3.3);
    centers.forEach((pt, j) => {
      if (Math.hypot(x - pt.u, y - pt.y, z - pt.v) < 0.36) vertices[j]++;
    });
  }
  assert.ok(
    vertices.every((n) => n > 150),
    vertices.join(","),
  );
  for (const { u, v, y } of centers) {
    const ray = { eye: [h.x + u, y, h.z + v + 2], d: [0, 0, -1] };
    const picked = sceneTarget(s, ray, 0, []);
    assert.equal(picked.site, h.id);
    assert.equal(picked.hoist, true);
    assert.equal(sceneTarget(initial(), ray, 0, []).hoist, undefined);
    assert.equal(sceneTarget(s, ray, 0, [], new Set([h.id])).hoist, undefined);
  }
  console.log(
    "Three enamel signs, locations, sail clearance and direct taps passed",
  );
}

{
  const { fallenLeaves } = await import("./build/gate.js");
  const { sceneTarget } = await import("./build/picking.js");
  const mesh = readMesh(new URL("./models/leaf0.bin", import.meta.url));
  const vertices = [];
  const seen = new Set();
  for (let i = 0; i < mesh.length; i += 12) {
    const k = mesh.toString("hex", i, i + 6);
    if (!seen.has(k))
      vertices.push([0, 2, 4].map((j) => mesh.readInt16LE(i + j) / 2048));
    seen.add(k);
  }
  let minimum = Infinity,
    lane = Infinity;
  for (const open of [0, 0.5, 1])
    for (let f = 0; f <= 84; f++) {
      for (const { x, z, angle, swing, pivot } of fallenLeaves(
        { x: 0, z: 0 },
        0,
        open,
        f / 60,
      )) {
        const c = Math.cos(swing),
          s = Math.sin(swing),
          a = Math.sin(angle),
          b = Math.cos(angle);
        for (const [u, y, v] of vertices) {
          minimum = Math.min(minimum, pivot + (y - pivot) * c - v * s);
          const depth = v * c + (y - pivot) * s;
          lane = Math.min(lane, Math.abs(x + u * b - depth * a));
          assert.ok(Math.abs(z + u * a + depth * b) < 0.85);
        }
      }
    }
  assert.ok(
    minimum > 0 && minimum < 0.03 && lane > 1.14,
    [minimum, lane].join(","),
  );
  assert.deepEqual(
    fallenLeaves({ x: 0, z: 0 }, 0, 1, 2),
    fallenLeaves({ x: 0, z: 0 }, 0, 0, 100),
  );
  for (const vertical of [false, true]) {
    const s = initial(),
      x = vertical ? 3 : 0,
      z = vertical ? 0 : 3;
    const send = (type) =>
      assert.equal(step(s, { type, id: 3, tick: s.tick }), "");
    assert.equal(
      step(s, {
        type: "build",
        plans: [{ kind: "gate", vertical, x, z }],
        tick: 0,
      }),
      "",
    );
    for (let i = 0; i < 500; i++) step(s);
    const pos = (u, v) =>
      vertical ? { x: x - v, z: z + u } : { x: x + u, z: z + v };
    const eye = pos(0, 5),
      d = pos(0, 4);
    const tap = () =>
      sceneTarget(
        s,
        { eye: [eye.x, 1, eye.z], d: [d.x - eye.x, 0, d.z - eye.z] },
        0,
        [pos(0, -1)],
      );
    assert.equal(tap().worker, 0);
    send("toggle");
    send("weather");
    assert.equal(tap().site, 3);
    send("weather");
    assert.equal(tap().worker, 0);
    for (const sign of [-1, 1]) {
      const p = pos(1.56 * sign, -0.729 * sign);
      assert.equal(
        sceneTarget(s, { eye: [p.x, 1, p.z], d: [0, -1, 0] }, 0, []).site,
        3,
      );
    }
  }
  console.log(
    "Falling panels, through-gate worker picks and settled clearance passed",
    minimum,
    lane,
  );
}

{
  const { Squall } = await import("./build/squall.js");
  const run = new Squall(),
    dry = { rain: 0, wet: 0 };
  assert.deepEqual(run.sample(0), dry);
  run.strike(0);
  assert.deepEqual(run.sample(0), dry);
  assert.deepEqual(run.sample(1.62), { rain: 1, wet: 1 });
  assert.equal(run.sample(6.2).rain, 0);
  assert.ok(run.sample(7).wet > 0);
  const before = run.sample(8);
  run.strike(8);
  assert.deepEqual(run.sample(8), before);
  const intense = run.sample(8.456);
  run.strike(8.456);
  assert.deepEqual(run.sample(8.456), intense);
  assert.deepEqual(run.sample(22), dry);
  assert.deepEqual(new Squall().sample(9), dry);
  console.log(
    "Dry start, repeated storm, clearing sky, drying ground and reload passed",
  );
}

{
  const { lanternFade, lamps } = await import("./build/lighting.js");
  const { avenueTown } = await import("./avenue-town.mjs");
  const s = avenueTown(true);
  const lamp = lamps(s).find((l) => l.post?.z === 8.5);
  const cam = { x: -6, z: 5.35, dist: 7.7, yaw: -0.362 };
  for (const aspect of [390 / 844, 1280 / 720]) {
    assert.equal(lanternFade(lamp, cam, 0.162, aspect), 1);
    assert.equal(lanternFade(lamp, cam, 1.1, aspect), 0);
    assert.equal(lanternFade(lamp, { ...cam, dist: 29 }, 0.2, aspect), 0);
    assert.equal(lanternFade(lamp, { ...cam, yaw: Math.PI }, 0.2, aspect), 0);
  }
  console.log(
    "Foreground lamp clears the plaza at street level and returns in Plan",
  );
}

{
  const { twoWards } = await import("./mill-yard.mjs");
  const { standards, Standards } = await import("./build/banners.js");
  const { s, send, wait } = twoWards(),
    cache = new Standards();
  assert.ok(step(s, { type: "banner", tick: s.tick, id: 24, banner: "Sun" }));
  send("charter", 24);
  const both = (s) => cache.read(s).filter((f) => f.gate.id === 14);
  assert.deepEqual(
    both(s).map((f) => [f.market.id, f.banner, f.active]),
    [
      [6, "Sheaf", true],
      [24, "Heron", true],
    ],
  );
  assert.equal(Math.abs(both(s)[0].angle - both(s)[1].angle), Math.PI);
  assert.ok(step(s, { type: "banner", tick: s.tick, id: 24, banner: "Bad" }));
  send("banner", 24, { banner: "Sun" });
  send("weather", 14);
  assert.ok(standards(s).every((f) => f.active));
  send("weather", 14);
  const saved = restore(JSON.stringify(s));
  assert.equal(both(saved)[1].banner, "Sun");
  assert.equal(standards(saved).length, 4);
  assert.ok(standards(saved).every((f) => !f.active));
  send("repair", 14);
  wait(340);
  assert.equal(step(saved, { type: "repair", tick: saved.tick, id: 14 }), "");
  while (saved.tick < s.tick) step(saved);
  assert.deepEqual(saved, restore(JSON.stringify(s)));
  assert.ok(standards(saved).every((f) => f.active));
  delete saved.sites[23].banner;
  assert.equal(both(restore(JSON.stringify(saved)))[1].banner, "Sheaf");
  saved.sites[23].banner = "Bad";
  assert.throws(() => restore(JSON.stringify(saved)), /Invalid banner/);
  console.log(
    "Shared gate colors, common suspension, reload, repair replay and legacy banners passed",
  );
}

await import("./visit.mjs");

{
  const { threeGates } = await import("./three-gates.mjs");
  const { harvest } = await import("./build/harvest-watch.js");
  const { nextPassage } = await import("./build/passage.js");
  const { harvestCutaway } = await import("./build/picking.js");
  const s = threeGates();
  const farm = s.sites[24];
  while (s.tick < 8341) step(s);
  const trip = harvest(s, farm);
  assert.ok(trip);
  const driver = s.workers.find((w) => w.id === trip.worker);
  const seen = new Map();
  const reroute = [
    { x: 3, z: 6 },
    { x: 4, z: 6 },
  ];
  assert.equal(nextPassage(s, { x: 4, z: 6 }, reroute), undefined);
  assert.equal(nextPassage(s, { x: 2, z: 6 }, reroute)?.flag?.banner, "Heron");
  assert.equal(harvestCutaway(s, { x: 3, z: 6 }, [3, 4, 6], 7).has(14), false);
  const blocked = harvestCutaway(s, { x: 0, z: 4 }, [5.5, 3, 3.5], 7);
  assert.ok(blocked.has(23));
  assert.ok(blocked.has(6));
  while (s.tick < 8550) {
    const next = nextPassage(s, trip.head, driver.path);
    if (next) seen.set(next.h.id, next.flag?.banner);
    step(s);
    trip.observe(s);
  }
  assert.deepEqual(
    [...seen],
    [
      [14, "Sheaf"],
      [12, "Sun"],
      [41, undefined],
    ],
  );
  assert.deepEqual(trip.crossings, [14, 12, 41]);
  assert.equal(trip.outcome(s), "delivered");
  assert.deepEqual(trip.head, { x: -8, z: -4 });
  assert.deepEqual(trip.trail.at(-1), trip.head);
  assert.equal(farm.output, trip.initial + 6);
  console.log(
    "Three forecast and actual passages, map destination, guest gate and mill receipt passed",
  );
}

await import("./soak.mjs");

// A shared home can seed a second ward without losing its own resident.
// Both outpost work faces are on the existing road grid. They extend
// hiring only while reachable, and do not enable arbitrary off-grid sites.
{
  const {
    initial,
    step,
    snap,
    complete,
    restore,
    road,
    square,
    streetPlan,
    reason,
    newResident,
    capacity,
    connectedBeds,
    guildLimit,
  } = await import("./build/sim.js");
  const remote = [
    snap({ x: -24, z: 6 }, "wood"),
    snap({ x: 12, z: -12 }, "quarry"),
  ];
  const runOutposts = (reload) => {
    let s = initial(717);
    const order = (type, options) =>
      assert.equal(step(s, { tick: s.tick, type, ...options }), "");
    assert(reason(s, { ...remote[1], vertical: false }));
    assert(reason(s, { ...remote[0], kind: "home" }));
    assert(reason(s, { ...remote[0], x: -30 }));
    const plans = [...remote, snap({ x: 0, z: 0 }, "hall")];
    for (let x = -18; x <= 18; x += 6) plans.push(snap({ x, z: 12 }, "home"));
    for (let x of [-6, 0, 6]) plans.push(snap({ x, z: 18 }, "home"));
    for (let x of [-12, -6, 0, 6, 12]) plans.push(snap({ x, z: 6 }, "farm"));
    order("build", { plans });
    let relocated = false;
    const phases = new Set();
    for (let tick = 1; tick < 13000; tick++) {
      for (const w of s.workers)
        if (w.job === 3 || w.job === 4) phases.add(w.phase);
      if (!relocated && s.workers.length >= 16) {
        const cottage = s.sites.find((h) => newResident(s, h));
        if (cottage) {
          const w = newResident(s, cottage);
          const original = w.home;
          order("resettle", { id: cottage.id, worker: w.id });
          assert.equal(w.home, cottage.id);
          assert(s.workers.some((a) => a.home === original));
          relocated = true;
        } else step(s);
      } else step(s);
      if (reload && tick % 53 === 0) s = restore(JSON.stringify(s));
    }
    for (const h of s.sites.slice(2, 4)) {
      assert(complete(h) && h.output > 0);
      assert(road(s, h));
      assert.equal(square(s, h), null);
      assert(!streetPlan(s, [{ x: h.x, z: h.z }]).error);
    }
    assert(
      phases.has("Hauling stone") && phases.has("Cutting poles") && relocated,
    );
    assert.equal(s.workers.length, 20);
    assert.equal(new Set(s.workers.map((w) => w.name)).size, 20);
    assert.equal(connectedBeds(s), 23);
    assert.equal(capacity(s), 20);
    order("remove", { id: 3 });
    assert.equal(guildLimit(s), 18);
    assert.equal(s.workers.length, 20);
    return restore(JSON.stringify(s));
  };
  assert.deepEqual(runOutposts(true), runOutposts(false));
  console.log(
    "Grove, ridge, 20 workers, resident transfer and removal passed with 245 reloads",
  );
}

{
  const S = await import("./build/sim.js");
  const C = await import("./build/crossings.js");
  const { delivery, outcome, counterView } =
    await import("./build/trade-watch.js");
  const { townView } = await import("./build/overview.js");
  const { harvest } = await import("./build/harvest-watch.js");
  // The shot looks into, rather than through, every reachable counter.
  for (const [x, z] of [
    [0, 2],
    [-2, 0],
    [0, -2],
    [2, 0],
  ])
    for (let facing = 0; facing < 4; facing++)
      for (const yaw of [-7, -2, 0, 1, 8]) {
        const shot = counterView({ x: 0, z: 0, facing }, { x, z }, yaw);
        assert(Math.abs(shot.yaw - yaw) <= Math.PI);
        assert(x * Math.sin(shot.yaw) + z * Math.cos(shot.yaw) > 1);
      }
  const { proposedHamlet } = await import("./build/crossing-view.js");
  const run = (reload) => {
    let s = restore(
      readFileSync(new URL("./town.json", import.meta.url), "utf8"),
    );
    const tick = (c) => {
      const invalid = step(s, c);
      if (
        reload &&
        (s.tick % 17 === 0 || s.crossings?.some((c) => c.work < C.spanLength))
      )
        s = restore(JSON.stringify(s));
      return invalid;
    };
    function send(type, more = {}) {
      assert.equal(tick({ type, tick: s.tick, ...more }), "");
    }
    function until(ok, n = 2500) {
      let i = 0;
      while (!ok() && i++ < n) tick();
      assert(ok(), "Failed to reach a northern milestone at tick " + s.tick);
    }
    const cross = (x, part) =>
      send("crossing", { x, part, next: s.next, revision: s.revision });
    const [west, east] = C.banks;
    const first = S.snap(C.plots(west)[0], "home");
    const last = S.snap(C.plots(east)[0], "home");
    assert(S.reason(s, first));
    assert(!S.route(s, S.mill, [first]));
    const start = s.coins;
    const quote = S.crossingQuote(s, west);
    assert(quote.road.cost > 0);
    const invalid = {
      type: "crossing",
      x: west.x,
      part: "bridge",
      revision: s.revision,
      next: s.next,
    };
    assert(tick({ ...invalid, tick: s.tick }));
    assert.equal(s.coins, start);
    cross(west.x, "road");
    assert.equal(s.coins, start - quote.road.cost);
    assert(tick({ ...invalid, tick: s.tick }));
    assert.equal(S.crossingQuote(s, west).road.cost, 0);
    assert(S.reason(s, first));
    const budget = s.coins,
      stone = s.stone;
    cross(west.x, "bridge");
    assert.equal(s.coins, budget - C.bridgeFee);
    assert.equal(s.stone, stone - C.bridgeStone);
    until(() => s.crossings[0].work >= 84);
    const partial = structuredClone(s);
    assert(!S.route(s, S.mill, [first]));
    assert.throws(() => restore(JSON.stringify({ ...partial, crossings: [] })));
    assert.throws(() =>
      restore(
        JSON.stringify({
          ...partial,
          crossings: [{ x: west.x, work: C.spanLength }],
        }),
      ),
    );
    until(() => C.openBank(s, west));
    assert(!S.reason(s, first));
    assert(S.reason(s, last));
    const route = S.route(s, S.mill, [first]);
    assert(route.some((p) => p.x === west.x && p.z === -25));
    assert(!S.route(s, S.mill, [last]));
    const hamlet = (bank) => s.sites.filter((h) => C.bankAt(h) === bank);
    const lot = (bank, kind) => hamlet(bank).find((h) => h.kind === kind);
    function build(bank) {
      send("build", { plans: proposedHamlet(s, bank) });
      until(() => hamlet(bank).every(complete));
      const h = lot(bank, "home");
      if (!S.residents(s, bank).length) {
        const w = S.newResident(s, h);
        assert(w);
        send("resettle", { worker: w.id, id: h.id });
      }
      const work = () => lot(bank, bank.trade);
      const prior = work().output;
      assert.equal(S.northernBonus(s, work()), 3);
      let trip;
      until(() => {
        const site = work();
        trip ??=
          bank.trade === "market" ? delivery(s, site.id) : harvest(s, site);
        return site.output > prior;
      });
      assert(trip);
      if (bank.trade === "market") {
        assert.equal(outcome(s, trip), "paid");
        const receipt = restore(JSON.stringify(s)).sites.find(
          (h) => h.id === work().id,
        );
        assert.equal(S.receiptPrice(receipt), 6);
      } else {
        assert.equal(trip.outcome(s), "delivered");
        assert.equal(trip.bonus, 3);
      }
      assert.equal(work().output - prior, 6);
    }
    build(west);
    const farm = () => lot(west, "farm");
    const { plans } = S.enclosure(s, { x: -6, z: -48 }, { x: 6, z: -48 });
    assert.equal(plans.length, 8);
    send("build", { plans });
    until(() => hamlet(west).every(complete));
    const gate = () => lot(west, "gate");
    assert(S.reachable(s, farm()));
    send("closeWhenClear", { id: gate().id });
    until(() => !gate().open);
    assert(!S.reachable(s, farm()));
    assert.equal(S.northernBonus(s, farm()), 0);
    send("toggle", { id: gate().id });
    until(() => S.reachable(s, farm()));
    until(() => s.stone >= C.bridgeStone);
    cross(east.x, "road");
    cross(east.x, "bridge");
    until(() => C.openBank(s, east));
    build(east);
    const markers = [{ x: 18, z: 18 }, ...C.banks.flatMap(C.plots)];
    for (const [width, height, top, bottom] of [
      [844, 390, 69, 259],
      [568, 320, 71, 186],
      [390, 844, 126, 704],
      [1280, 720, 110, 560],
    ]) {
      const v = townView(s, width, height, top, bottom, markers);
      for (const p of markers) {
        const dz = p.z - v.z;
        const k = (height * 1.05) / (v.dist - dz * Math.cos(v.pitch));
        const y = height / 2 + k * dz * Math.sin(v.pitch);
        assert(y > top && y < bottom && Math.abs(p.x - v.x) * k < width / 2);
      }
    }
    const path = S.route(s, { x: 0, z: -44 }, [{ x: 18, z: -44 }]);
    assert.equal(path.length, 18);
    const pins = C.banks.map(({ x }) => ({ x, z: -44 }));
    const cost = S.streetPlan(s, pins).cost;
    assert(cost > 0);
    send("street", { pins, revision: s.revision, next: s.next });
    assert.equal(S.trackAt(s, 9, -44), S.paved);
    assert.equal(S.streetPlan(s, pins).cost, 0);
    const h = lot(east, "market"),
      street = S.streetPlan(s, [{ x: h.x, z: h.z }]);
    assert(!street.error);
    if (street.cost)
      send("street", {
        pins: [{ x: h.x, z: h.z }],
        revision: s.revision,
        next: s.next,
      });
    assert.equal(S.road(s, h).cost, 0);
    return restore(JSON.stringify(s));
  };
  assert.deepEqual(run(true), run(false));
  console.log(
    "Two bridges, staged crossing access, connected sales and grain, northern gates, roads and construction reloads passed",
  );
}

{
  const S = await import("./build/sim.js");
  const C = await import("./build/crossings.js");
  const { proposedHamlet } = await import("./build/crossing-view.js");
  const F = await import("./build/frost.js");
  const { northRoutes } = await import("./build/haul.js");
  function grow(from, reload) {
    const to = C.banks.find((b) => b !== from);
    let s = S.initial();
    let saves = 0;
    function run(command) {
      const e = step(s, command);
      if (
        reload &&
        (s.tick % 29 === 0 ||
          (s.riverRoad && s.riverRoad.work < C.roadWork) ||
          s.clearings?.some((a) => a.work < C.clearingWork))
      ) {
        s = restore(JSON.stringify(s));
        saves++;
      }
      return e;
    }
    const send = (type, args = {}) => {
      const e = run({
        type,
        tick: s.tick,
        next: s.next,
        revision: s.revision,
        ...args,
      });
      assert.equal(e, "", type + " at " + s.tick + " " + e);
    };
    const until = (ok, n = 6000) => {
      let i = 0;
      while (!ok() && i++ < n) run();
      assert(ok(), "Timed out " + s.tick + " " + ok.toString());
    };
    const home = (b) =>
      s.sites.find((h) => C.bankAt(h) === b && h.kind === "home");
    const found = (b) => {
      send("build", { plans: proposedHamlet(s, b) });
      until(() => s.sites.every(complete));
      if (!S.residents(s, b).length) {
        const w = S.newResident(s, home(b));
        if (w) send("resettle", { worker: w.id, id: home(b).id });
      }
      until(() => S.residents(s, b).length > 0);
    };
    for (const [kind, x, z] of [
      ["home", 0, 0],
      ["farm", 0, 6],
      ["market", 6, 6],
      ["farm", -6, 6],
      ["quarry", 12, -12],
    ])
      send("build", { plans: [S.snap({ x, z }, kind, kind === "quarry")] });
    const bridge = (part, b = from) => send("crossing", { x: b.x, part });
    until(
      () =>
        s.coins >= S.crossingQuote(s, from).road.cost + C.bridgeFee &&
        s.stone >= C.bridgeStone,
    );
    bridge("road");
    bridge("bridge");
    until(() => C.hasBridge(s, from));
    assert(S.riverRoadQuote(s, from).error);
    found(from);
    until(() => !S.riverRoadQuote(s, from).error);
    const state = JSON.stringify(s);
    const timings = northRoutes(s, to);
    assert.deepEqual(
      timings,
      to === C.banks[0] ? { via: 228, direct: 144 } : { via: 186, direct: 186 },
    );
    assert.equal(JSON.stringify(s), state);
    const cost = S.riverRoadQuote(s, from).cost;
    const prior = s.coins;
    send("riverRoad", { from: from.x });
    assert.equal(s.coins, prior - cost);
    assert.equal(northRoutes(s, to), undefined);
    const reach = () => S.route(s, S.mill, [C.plots(to)[0]]);
    until(() => s.riverRoad.work >= C.roadWork / 2);
    assert(!C.openBank(s, to));
    assert(!reach());
    assert.throws(() =>
      restore(
        JSON.stringify({
          ...s,
          riverRoad: { ...s.riverRoad, work: C.roadWork },
        }),
      ),
    );
    assert(
      run({
        type: "crossing",
        part: "bridge",
        x: to.x,
        tick: s.tick,
        next: s.next,
        revision: s.revision,
      }),
    );
    until(() => C.openBank(s, to));
    assert(!C.hasBridge(s, to));
    const route = reach();
    assert(route.some((p) => p.x === from.x && p.z === -24));
    assert(route.some((p) => p.x === 9 && p.z === -44));
    assert(!S.route(s, S.mill, [{ x: to.x, z: -25 }]));
    found(to);
    until(() => !S.landQuote(s, from));
    const refused = restore(JSON.stringify(s));
    refused.reserveGrain = true;
    refused.grain = C.landCost.grain;
    assert.match(S.landQuote(refused, from), /grain/);
    for (const b of [from, to]) {
      until(() => !S.landQuote(s, b));
      const cold = () => S.snap(C.newPlots(b).at(-1), "home");
      assert(S.reason(s, cold()));
      const stamp = {
        type: "clearLand",
        center: b.center,
        tick: s.tick,
        revision: s.revision,
        next: s.next,
      };
      assert.equal(run(stamp), "");
      assert(run({ ...stamp, tick: s.tick }));
      until(() => C.clearing(s, b).builder);
      const forester = C.clearing(s, b).builder;
      const crew = () => s.workers.find((w) => w.id === forester);
      assert(["To the woodland", "Clearing land"].includes(crew().phase));
      assert.equal(crew().timber, 0);
      until(() => C.clearing(s, b).work >= 92);
      assert(!C.expanded(s, b));
      assert(S.reason(s, cold()));
      assert.throws(() => restore(JSON.stringify({ ...s, clearings: [] })));
      until(() => C.expanded(s, b));
      assert.equal(crew().phase, "Returning timber");
      assert.equal(crew().timber, 1);
      assert.deepEqual(restore(JSON.stringify(s)), s);
      until(() => !crew().timber);
      assert.equal(crew().x, S.mill.x * 5);
      assert.equal(crew().z, S.mill.z * 5);
      assert.equal(C.villagePlots(s, b).length, 12);
      assert(!S.reason(s, cold()));
      send("build", { plans: [cold()] });
      until(() => s.sites.every(complete));
      assert(S.reachable(s, s.sites.at(-1)));
    }
    until(() => s.stone >= 2 && s.coins >= 40);
    if (S.crossingQuote(s, to).road.cost) bridge("road", to);
    bridge("bridge", to);
    until(() => C.hasBridge(s, to));
    assert(
      C.banks.every((b) => C.expanded(s, b) && S.residents(s, b).length > 0),
    );
    assert(
      S.route(s, { x: to.x, z: -10 }, [{ x: to.x, z: -44 }]).length === 34,
    );
    // Use the valley's production, never inject currency or settlers.
    assert.match(S.lodgeNeed(s, from), /guildhall/);
    send("build", {
      plans: [
        S.snap({ x: 0, z: 12 }, "hall"),
        S.snap({ x: -24, z: 6 }, "wood"),
      ],
    });
    until(() => s.sites.every(complete));
    assert.equal(S.guildLimit(s), 20);
    for (const b of [from, to]) {
      until(() => !S.lodgeNeed(s, b), 12000);
      const center = b.center,
        lot = S.lodgeLots(s, b)[1];
      const before = S.guildLimit(s);
      const stamp = {
        type: "lodge",
        center,
        lot,
        tick: s.tick,
        next: s.next,
        revision: s.revision,
      };
      const refused = restore(JSON.stringify(s));
      assert(step(refused, { ...stamp, lot: S.mill }));
      assert(!S.lodgeAt(refused, b));
      const refund = restore(JSON.stringify(s));
      assert.equal(step(refund, stamp), "");
      const h = S.lodgeAt(refund, b);
      assert.equal(h.x, lot.x);
      assert.equal(h.z, lot.z);
      assert(S.lodgeNeed(refund, b));
      assert.equal(
        step(refund, { type: "remove", id: h.id, tick: refund.tick }),
        "",
      );
      assert(!S.lodgeAt(refund, b));
      assert.equal(S.guildLimit(refund), before);
      send("lodge", { center, lot });
      assert.equal(S.guildLimit(s), before);
      assert(!S.lodgeLots(s, b).length);
      until(() => S.lodgeAt(s, b).work > 0);
      assert.deepEqual(restore(JSON.stringify(s)), s);
      until(() => s.sites.every(complete));
      assert.equal(S.guildLimit(s), before + 2);
    }
    const homes = [from, to]
      .flatMap((b) => C.villagePlots(s, b))
      .map((p) => S.snap(p, "home"))
      .filter((p) => !S.reason(s, p))
      .slice(0, 6);
    send("build", { plans: homes });
    until(() => s.sites.every(complete) && s.workers.length === 24, 12000);
    assert.equal(S.capacity(s), 24);
    assert.equal(new Set(s.workers.map((w) => w.name)).size, 24);
    const copy = restore(JSON.stringify(s));
    assert.equal(
      step(copy, {
        type: "remove",
        tick: copy.tick,
        id: S.lodgeAt(copy, from).id,
      }),
      "",
    );
    assert.equal(S.guildLimit(copy), 22);
    assert.equal(restore(JSON.stringify(copy)).workers.length, 24);
    // Winter provisions follow the cleared land even if a lodge is sold.
    // The original free-build state is independent of the winter copy.
    copy.frost = F.firstFrost(copy.tick, copy);
    assert(copy.frost.hands > 2 && copy.frost.hands <= F.maxPorters);
    assert.equal(F.villageCapacity(copy, 1), 24);
    assert.equal(F.villageCapacity(copy, 2), 24);
    copy.frost.homes[1].store = 24;
    assert.equal(restore(JSON.stringify(copy)).frost.homes[1].store, 24);
    copy.frost.homes[1].store++;
    assert.throws(() => restore(JSON.stringify(copy)));
    assert.equal(s.frost, undefined);
    if (reload) assert(saves > 500);
    return restore(JSON.stringify(s));
  }
  for (const bank of C.banks)
    assert.deepEqual(grow(bank, true), grow(bank, false));
  console.log(
    "Empty meadow, both overland directions, two settled villages, both clearings, extra bridge, two guild lodges, 24 workers and per-tick reloads passed",
  );
}

{
  const F = await import("./build/frost.js");
  const S = await import("./build/sim.js");
  function winterRun(strategy, replay) {
    let s = F.frostTown();
    const bus = new S.LocalTransport(),
      orders = [];
    const issue = (c) => {
      bus.send({ ...c, tick: s.tick });
    };
    assert(s.workers.every((w) => !S.isolated(s, w)));
    const farm = F.winterFields(s)[0];
    const gate = s.sites.find((h) => h.kind === "gate");
    const id = gate.id;
    let loads = 0,
      seenSnow = false;
    while (!s.frost.outcome) {
      if (replay) {
        if (replay[orders.length]?.tick === s.tick)
          issue(replay[orders.length]);
      } else if (strategy === "merchant") {
        if (!s.tick) issue({ type: "porters", hands: 4 });
        if (s.tick >= 1600 && s.tick % 50 === 0 && !F.ryeReason(s))
          issue({ type: "barge" });
        if (s.tick === F.firstSnow)
          issue({ type: "winterTrade", trade: "hold" });
      } else if (strategy === "grow" && !s.tick) {
        issue({ type: "winterTrade", trade: "hold" });
        issue({
          type: "build",
          plans: F.winterFields(s)
            .filter((h) => !F.windbreak(s, h))
            .map(F.wallCell),
        });
      } else if (strategy === "grow" && s.tick === F.firstSnow + 150) {
        issue({ type: "repair", id: F.windbreak(s, farm).id });
      } else if (strategy === "shut" && !s.tick) issue({ type: "toggle", id });
      if (bus.pending) orders.push(structuredClone(bus.pending));
      assert.equal(bus.advance(s), "");
      if (s.tick === F.firstSnow) {
        seenSnow = true;
        assert.equal(F.windbreak(s, farm).hp, 1);
        if (strategy === "grow")
          assert(F.winterFields(s).every((h) => F.canReap(s, h)));
      }
      if (s.tick <= 20) {
        assert.equal(s.grain, 18);
        assert.equal(s.frost.runs.length, 0);
      }
      if (s.tick === F.whiteout)
        assert.equal(F.windbreak(s, farm).hp, strategy === "grow" ? 1 : 0);
      if (replay && (s.tick % 29 === 0 || s.tick % F.bellEvery <= 2)) {
        const raw = JSON.stringify(s);
        s = S.restore(raw);
        assert.equal(JSON.stringify(s), raw);
        loads++;
      }
    }
    if (replay) {
      assert.deepEqual(orders, replay);
      assert(loads > 60);
    }
    if (strategy !== "shut") assert(seenSnow);
    return { orders, state: S.restore(JSON.stringify(s)) };
  }
  for (const strategy of ["grow", "merchant", "idle", "shut"]) {
    const result = winterRun(strategy);
    const s = result.state;
    assert.deepEqual(winterRun(strategy, result.orders), result);
    const success = ["grow", "merchant"].includes(strategy);
    assert.equal(s.frost.outcome, success ? "spring" : "lost");
    if (strategy === "shut") {
      assert.equal(F.villageDoor(s, 1), undefined);
      assert.equal(s.frost.homes[1].fire, 0);
      assert(!s.frost.homes[2].misses);
    }
    if (strategy === "merchant") {
      assert.equal(s.frost.landed, F.winterLot * 3);
      assert.equal(s.frost.barges, 3);
    }
    if (strategy === "grow") {
      assert.equal(s.frost.landed, 0);
      assert(s.frost.homes.every((h) => !h.misses));
    }
    const end = JSON.stringify(s);
    assert(S.step(s));
    assert.equal(JSON.stringify(s), end);
    if (success) {
      assert.equal(S.step(s, { type: "anotherWinter", tick: s.tick }), "");
      assert.equal(s.frost.year, 2);
      assert.equal(F.age(s), 1);
      S.restore(JSON.stringify(s));
    }
  }
  const s = F.frostTown();
  for (let n = 0; n < 400; n++) {
    S.step(s);
    if (s.frost.runs.some((r) => s.workers[r.worker - 1].cargo)) break;
  }
  assert(s.frost.runs.length);
  const raw = JSON.stringify(s);
  const corrupt = (patch) => {
    const copy = JSON.parse(raw);
    patch(copy);
    assert.throws(() => S.restore(JSON.stringify(copy)));
  };
  corrupt((t) => (t.frost.homes[1].store = 700));
  corrupt((t) => t.frost.runs.push(t.frost.runs[0]));
  corrupt((t) => delete t.frost);
  corrupt((t) => (t.frost.runs[0].worker = 999));
  corrupt((t) => (t.frost.outcome = "spring"));
  corrupt((t) => (t.frost.hands = -1));
  console.log(
    "First Frost passed both food strategies, two losses, restart, worker cargo, gate closure and command replay with reloads",
  );
}

{
  const F = await import("./build/frost.js");
  const S = await import("./build/sim.js");
  const { TownSounds } = await import("./build/audio.js");
  const { snowfall } = await import("./build/snow.js");
  let s = F.frostTown();
  const fx = new TownSounds();
  assert.deepEqual(fx.read(s), []);
  assert.deepEqual(snowfall(s), [0, 0]);
  assert.equal(S.step(s, { type: "porters", hands: 0, tick: s.tick }), "");
  const advanceTo = (n) => {
    while (s.tick < n) assert.equal(S.step(s), "");
    const cues = fx.read(s).map((e) => e.cue);
    assert.deepEqual(fx.read(s), []);
    return cues;
  };
  assert(advanceTo(424).includes("bell"));
  advanceTo(1590);
  assert(advanceTo(1611).includes("alarm"));
  assert.deepEqual(fx.read(S.restore(JSON.stringify(s))), []);
  const farmRun = F.frostTown();
  s = farmRun;
  assert.deepEqual(fx.read(s), []);
  advanceTo(F.firstSnow - 1);
  const h = F.winterFields(s).find((a) => !F.windbreak(s, a));
  h.ready = s.tick + 120;
  advanceTo(F.firstSnow + 135);
  assert.equal(h.ready - s.tick, 120);
  assert(!F.canReap(s, h));
  assert(snowfall(s)[0] > 0);
  assert.deepEqual(snowfall(S.restore(JSON.stringify(s))), snowfall(s));
  const raw = JSON.stringify(s);
  const thawCrop = () => {
    const crop = s.sites.find((a) => a.id === h.id);
    assert.equal(
      S.step(s, { type: "build", plans: [F.wallCell(crop)], tick: s.tick }),
      "",
    );
    let limit = 1400;
    while (!F.canReap(s, crop) && --limit) S.step(s);
    assert(limit);
    assert(crop.ready - s.tick >= 118);
    const remaining = crop.ready - s.tick;
    for (let i = 0; i < 40; i++) S.step(s);
    assert.equal(crop.ready - s.tick, remaining - 40);
    return JSON.stringify(s);
  };
  const restored = thawCrop();
  s = S.restore(raw);
  assert.equal(thawCrop(), restored);
  advanceTo(F.whiteout + 110);
  assert(snowfall(s)[1] > 0.68);
  let ending = false;
  while (!s.frost.outcome) {
    S.step(s);
    if (s.frost.outcome)
      ending = fx
        .read(s)
        .some(
          (e) => e.cue === (s.frost.outcome === "lost" ? "defeat" : "victory"),
        );
  }
  assert(ending);
  assert.deepEqual(fx.read(S.restore(JSON.stringify(s))), []);
  console.log(
    "First Frost held and restored ripening, replayed shelter work, sounded meal and outcome cues once and suppressed them on load",
  );
}

{
  const { traderPose, docksAt, lastTrade, liftTicks, derrickPose } =
    await import("./build/river-trade.js");
  const F = await import("./build/frost.js");
  const S = await import("./build/sim.js");
  const { height, waterLevel } = await import("./build/terrain.js");
  let floor = -100,
    ground = 0,
    bad,
    mind = 999,
    maxdx = 0,
    old;
  for (let i = 0; i <= 6000; i++) {
    const p = traderPose(i);
    if (p.scale === 0) continue;
    if (old) maxdx = Math.max(maxdx, Math.hypot(p.x - old.x, p.z - old.z));
    old = p;
    for (const u of [-3.48, -2, -1, 0, 1, 2, 3.48])
      for (const k of [-1, 1]) {
        const v = k * (1.28 * (1 - (Math.abs(u) / 3.6) ** 2.45) ** 0.82);
        const c = Math.cos(p.angle),
          d = Math.sin(p.angle);
        const x = p.x + u * c - v * d,
          z = p.z + u * d + v * c;
        const h = height(x, z);
        if (h > waterLevel) ground++;
        if (h > floor) {
          floor = h;
          bad = { t: i, x, z, h };
        }
        mind = Math.min(mind, Math.abs(x + 16) - 1.65);
      }
  }
  assert(floor < waterLevel - 0.27, JSON.stringify(bad));
  assert.equal(ground, 0);
  assert(mind > 0.18);
  assert(maxdx < 0.22);
  function earlyPurchase(reload) {
    let s = F.frostTown();
    let bought = 0,
      sawDelivery = false;
    const issued = [];
    while (!s.frost.outcome) {
      const order =
        s.tick === 0
          ? { type: "porters", hands: 4 }
          : s.tick === F.firstSnow
            ? { type: "winterTrade", trade: "hold" }
            : !F.ryeReason(s) && s.tick % 100 === 0
              ? { type: "barge" }
              : undefined;
      if (order) {
        order.tick = s.tick;
        issued.push(order);
      }
      if (order?.type === "barge") bought++;
      assert.equal(S.step(s, order), "");
      if (s.tick < docksAt) {
        assert.equal(F.ryeAshore(s), 0);
        assert.equal(F.winterDue(s, 0), 0);
        assert.equal(s.frost.landed, 0);
        assert.equal(s.frost.inbound ?? 0, F.winterLot * bought);
      }
      if (s.tick === docksAt) {
        assert(bought);
        assert.equal(F.ryeAshore(s), 0);
        assert.equal(s.frost.inbound, bought * F.winterLot);
      }
      if (s.tick === docksAt + liftTicks) {
        assert.equal(F.ryeAshore(s), F.winterLot);
        assert.equal(s.frost.landed, 0);
      }
      if (s.frost.inbound && s.tick >= docksAt) {
        const stage = (s.tick - s.frost.hoistAt) / liftTicks;
        const crane = derrickPose(stage, 2);
        assert(crane.y > 0 && crane.y < 3.4);
        if (reload) s = S.restore(JSON.stringify(s));
      }
      if (s.tick >= lastTrade) assert(F.ryeReason(s));
      if (s.frost.landed > 0) sawDelivery = true;
      if (reload && (s.tick % 43 === 0 || Math.abs(s.tick - docksAt) < 3))
        s = S.restore(JSON.stringify(s));
    }
    assert(sawDelivery);
    assert.equal(s.frost.outcome, "spring");
    assert.equal(s.frost.landed, 45);
    assert.equal(s.frost.bought, 45);
    return { issued, s };
  }
  assert.deepEqual(earlyPurchase(false), earlyPurchase(true));
  console.log(
    "Rye trader kept clear of land and piers, honored preorders after reload, delivered 45 grain and closed before the blizzard",
  );
}

{
  const S = await import("./build/sim.js");
  const F = await import("./build/frost.js");
  function campaign(playback, skip = false) {
    const bus = new S.LocalTransport(),
      orders = [];
    let s = F.frostTown(),
      restored = 0;
    const issue = (type, fields = {}) =>
      bus.send({ type, ...fields, tick: s.tick });
    const planned = [5, 11, 6, 15];
    let storms = 0;
    for (let i = 0; i < 3; i++) {
      if (i) {
        issue("anotherWinter");
        orders.push(bus.pending);
        assert.equal(bus.advance(s), "");
      }
      const opening = F.age(s);
      while (!s.frost.outcome) {
        const t = F.age(s);
        if (playback) {
          if (playback[orders.length]?.tick === s.tick)
            bus.send(playback[orders.length]);
        } else if (!bus.pending) {
          if (t === opening) {
            issue("winterTrade", { trade: "hold" });
            if (!i)
              issue("build", {
                plans: F.winterFields(s)
                  .filter((h) => !F.windbreak(s, h))
                  .map(F.wallCell),
              });
            if (!i && !skip)
              issue("build", {
                plans: [{ kind: "quarry", x: -6, z: 0, vertical: false }],
              });
            if (i) issue("porters", { hands: i + 2 });
          } else if (t === 1700) issue("winterFair", { to: i });
          else if ((!skip || !i) && t % 120 === 60) {
            let money = s.coins,
              stone = s.stone;
            if (i === 2 && !s.frost.roofs && stone >= 4) {
              issue("bridgeRoof", { x: 2 });
              stone -= 4;
            }
            if (i === 2 && !s.frost.barges && t > 1500 && money >= F.winterPrice) {
              issue("barge");
              money -= F.winterPrice;
            }
            for (const id of planned) {
              if (
                !s.sites.find((h) => h.id === id).cart &&
                money >= S.cartCost
              ) {
                issue("cart", { id });
                money -= S.cartCost;
              }
            }
            for (const h of F.winterFields(s)) {
              // Year three saves the first four blocks for the bridge.
              if (i === 2 && !s.frost.roofs && t < F.firstSnow - 150) break;
              const wall = F.windbreak(s, h);
              if (!wall || !S.complete(wall) || wall.request) continue;
              if (wall.hp < S.strength(wall)) {
                if (
                  wall.hp <= F.blowsLeft(s, h) &&
                  (!wall.masonry || stone || (wall.hp < 2 && !s.stone))
                ) {
                  issue("repair", { id: wall.id });
                  if (wall.masonry && stone) stone--;
                }
              } else if (!wall.masonry && stone > 0) {
                issue("masonry", { id: wall.id });
                stone--;
              }
            }
          }
        }
        if (bus.pending) orders.push(bus.pending);
        const target = F.galeDistrict(s);
        const cross = target !== undefined && t === F.crosswind - 1;
        const walls = cross
          ? F.winterFields(s).map((h) => ({
              zone: F.district(h),
              wall: F.windbreak(s, h),
              hp: F.windbreak(s, h).hp,
            }))
          : null;
        assert.equal(bus.advance(s), "");
        if (walls) {
          storms++;
          for (const { zone, wall, hp } of walls)
            assert.equal(wall.hp, Math.max(0, hp - Number(zone === target)));
        }
        if (
          playback &&
          (s.tick % 37 === 0 ||
            F.age(s) % 400 < 2 ||
            orders.at(-1)?.tick === s.tick - 1)
        ) {
          const raw = JSON.stringify(s);
          s = S.restore(raw);
          assert.equal(JSON.stringify(s), raw);
          restored++;
        }
      }
      if (s.frost.outcome === "lost") break;
      assert(F.honored(s.frost, i));
      assert.equal(F.fairCount(s.frost), i + 1);
    }
    if (playback) assert(restored > 500);
    assert.equal(storms,skip?1:2);
    return { s, orders };
  }
  const journey = campaign();
  assert.equal(journey.s.frost.outcome, "spring");
  assert.equal(journey.s.frost.roofs?.[0].work, 170);
  assert.equal(journey.s.frost.landed, F.winterLot);
  assert.equal(F.fairCount(journey.s.frost), 3);
  {
    const {book,thirdLight,procession,eveningCamera}=await import("./build/lanterns.js");
    const s=journey.s;
    const f=s.frost;
    assert(thirdLight(f));
    assert.equal(f.lanternYears.length,3);
    const count=f.lanternYears.reduce((n,h)=>n+h.served,0);
    assert(count>=3*F.lanternTarget&&count<=3*F.fairMeals);
    assert(book(f).includes(count+" of 30"));
    const seen=procession(s);
    assert.deepEqual(seen.map(a=>a.to),[0,1,2]);
    const before=JSON.stringify(s);
    for(const stop of seen){
       assert.equal(stop.site.kind,"market");
       for(const aspect of [390/844,1,844/390])for(const frame of [0,.5,1]){
         const shot=eveningCamera(stop,frame,aspect);
         assert(Object.values(shot).every(Number.isFinite));
         assert(shot.dist>=9);
       }
    }
    assert.equal(JSON.stringify(s),before);
    const prior=structuredClone(s);
    delete prior.frost.lanternYears;
    assert.deepEqual(S.restore(JSON.stringify(prior)),prior);
    assert.equal(procession(prior).length,3);
    assert(!book(prior.frost).includes("winning fairs"));
    for(const change of [
      years=>{years[0].year=years[1].year},
      years=>{years[1].to=years[0].to},
      years=>{years[2].served=7},
      years=>{years[2].served=11},
      years=>{years.push(years[2])},
    ]){
      const bad=structuredClone(s);
      change(bad.frost.lanternYears);
      assert.throws(()=>S.restore(JSON.stringify(bad)));
    }
  }
  {
    const P = await import("./build/refuge.js");
    const L = await import("./build/lighting.js");
    const { passWarning } = await import("./build/refuge-view.js");
    const { sceneTarget } = await import("./build/picking.js");
    const home = journey.s;
    const prep = new S.LocalTransport();
    const base = S.restore(JSON.stringify(home));
    const drive = (s, bus, type, values = {}) => {
      if (type) bus.send({ type, tick: s.tick, ...values });
      assert.equal(bus.advance(s), "");
    };
    const one = (type, args) => drive(base, prep, type, args);
    one("summer");
    one("winterTrade", { trade: "hold" });
    for (const id of [16, 21, 22, 23]) one("brace", { id });
    for (let j = 0; j < 2100; j++) one();
    const origin = JSON.stringify(base);
    const go = (sponsor, fair, amend = false, replay) => {
      let s = S.restore(origin);
      const bus = new S.LocalTransport(),
        orders = [];
      let saves = 0,
        cache = 0,
        travel = 0,
        stalled = 0;
      const start = s.tick;
      const emit = (type, fields = {}) =>
        bus.send({ type, tick: s.tick, ...fields });
      while (!s.frost.outcome) {
        const t = F.age(s),
          elapsed = s.tick - start;
        if (replay) {
          const c = replay[orders.length];
          if (c?.tick === s.tick) bus.send(c);
        } else if (!bus.pending) {
          if (!elapsed) {
            emit("refuge", { from: sponsor });
            emit("anotherWinter");
            emit("porters", { hands: 4 });
          } else if (t === 1620 && fair) emit("winterFair", { to: 2 });
          else if (amend) {
            if (t === 19) emit("refuge", { from: 0 });
            if (t === 84) emit("refuge", { from: 2 });
            if (t === 1600) emit("winterPriority", { to: 2, reserve: true });
            if (t === 2400) emit("refuge", { from: 1 });
            if (t === 2610) emit("winterPriority", { to: 0 });
          }
        }
        if (bus.pending) orders.push(bus.pending);
        assert.equal(bus.advance(s), "");
        const f = s.frost,
          r = f.refuge,
          w = r.worker ? s.workers[r.worker - 1] : undefined;
        if (!elapsed) assert.equal(s.coins, base.coins - P.refugePrice);
        const at = F.age(s);
        if (at >= F.firstSnow && at % F.bellEvery < 114)
          assert.equal(P.atTable(s), r.meals.at(-1));
        else assert.equal(P.atTable(s), undefined);
        if (r.cache === 2) {
          assert(!w);
          cache++;
        }
        if (w?.cargo) {
          travel++;
          assert.equal(w.cargo, 3);
        }
        if (
          f.reserve &&
          r.from === 2 &&
          P.passReserve(s, 2) > F.villageCapacity(s, 2) &&
          !w?.cargo &&
          t > 1999
        ) {
          stalled++;
          if (t > 2001) assert(!w);
          assert.match(passWarning(s)[0], /storage holds 12/);
        }
        if (
          replay &&
          (s.tick % 13 === 0 ||
            orders.at(-1)?.tick === s.tick - 1 ||
            s.frost.outcome ||
            t % 400 > 397)
        ) {
          const raw = JSON.stringify(s);
          s = S.restore(raw);
          assert.equal(JSON.stringify(s), raw);
          saves++;
        }
      }
      return { end: JSON.stringify(s), s, saves, orders, cache, travel, stalled };
    };
    const town = go(1, false),
      again = go(1, false, false, town.orders),
      local = go(2, false),
      over = go(2, true),
      switching = go(1, true, true),
      repaired = go(1, true, true, switching.orders);

    assert.equal(again.end, town.end);
    assert.equal(repaired.end, switching.end);
    assert.deepEqual(again.orders, town.orders);
    assert.deepEqual(repaired.orders, switching.orders);
    assert(again.saves > 400 && repaired.saves > 400);
    assert(again.travel > 0 && again.cache > 3000);
    assert.equal(switching.stalled, 400);
    assert.equal(town.s.frost.outcome, "spring");
    assert.equal(over.s.frost.outcome, "lost");
    assert.equal(over.s.frost.beacons, undefined);
    assert.equal(base.frost.lastHost, 2);
    assert.equal(F.fairPrice(base.frost, 2), 6);
    assert.equal(F.fairPrice(base.frost, 1), 7);
    assert.equal(F.fairPay(over.s.frost.fair, over.s.frost),
      over.s.frost.fair.served * 6 + " crowns");
    const T = await import("./build/lanterns.js");
    assert(T.newBeacon(local.s.frost));
    const stops = T.procession(local.s);
    assert.equal(stops.at(-1).beacon, 2);
    for (const aspect of [0.44, 1.7]) {
      const camera = T.eveningCamera(stops.at(-1), 0.8, aspect);
      assert(Object.values(camera).every(Number.isFinite));
    }
    assert.equal(town.s.frost.beacons[0].served, 9);
    assert.equal(local.s.frost.beacons[0].served, 10);
    const east = P.passShelf(2);
    assert(L.lamps(local.s).some((a) => a.x === east.bx && a.z === east.z));
    const aim = (a, x) => sceneTarget(a, {
      eye: [x, 16, east.z], d: [0, -1, 0]
    }, 0, []);
    const held = S.restore(origin);
    drive(held, new S.LocalTransport(), "refuge", { from: 2 });
    assert(aim(held, east.x).camp);
    const apron = (x, z) => sceneTarget(held, { eye: [x, 14, z], d: [0, -1, 0] }, 0, []);
    assert(apron(east.x, east.z + 2.4).camp);
    assert(!apron(east.x, east.z + 4.8).camp);
    assert(!apron(east.x + 3.5, east.z + 2.5).camp);
    for (const change of [
      (f) => (f.lastHost = 3),
      (f) => (f.refuge.cache = 3),
      (f) => (f.refuge.from = 3),
      (f) => (f.refuge.meals[4] = 0),
      (f) => f.refuge.meals.pop(),
      (f) => (f.refuge.worker = 1),
      (f) => (f.beacons[0].year = 5),
      (f) => (f.beacons[0].served = 9),
      (f) => f.beacons.push({ ...f.beacons[0] }),
    ]) {
      const bad = JSON.parse(local.end);
      change(bad.frost);
      assert.throws(() => S.restore(JSON.stringify(bad)));
    }
    const next = S.restore(local.end),
      bus = new S.LocalTransport();
    drive(next, bus, "summer");
    assert.equal(next.frost.refuge, undefined);
    assert.equal(next.frost.beacons[0].served, 10);
    assert.equal(next.frost.lastHost, undefined);
    assert.equal(F.fairPrice(next.frost, 2), 11);
    assert.equal(P.passSide(next.frost.year), 1);
    assert(aim(next, east.bx).camp);
    assert(!aim(next, east.x).camp);
    assert(L.lamps(next).some((a) => a.x === east.bx && a.z === east.z));
    assert(
      !L.lamps(next).some((a) => a.x === east.x + 1.89 && a.z === east.z + 1.34),
    );
    const rebuilt = S.restore(over.end);
    drive(rebuilt, bus, "summer");
    assert.equal(rebuilt.frost.year, 4);
    assert.equal(rebuilt.frost.lastHost, 2);
    assert.equal(rebuilt.frost.refuge, undefined);
    assert.equal(rebuilt.frost.beacons, undefined);
    assert.equal(P.passSide(rebuilt.frost.year), 2);
    assert.match(
      P.refugeOrder(F.frostTown(), { type: "refuge", from: 1 }),
      /three market lanterns/,
    );
    console.log(
      "Year four sponsored both supply routes. Overcommitting lost the valley.",
      again.saves + repaired.saves,
      "restores with runner release, mid-load orders, held meals and persistent beacon.",
    );
  }
  assert.deepEqual(campaign(journey.orders), journey);
  const neglected = campaign(undefined, true).s;
  assert.equal(neglected.frost.outcome, "lost");
  function offSeason(final, retry, reload) {
    let state = S.restore(JSON.stringify(final));
    const previous = state.frost;
    const year = previous.year + Number(!retry);
    const send = (command) => {
      const order = command ? { ...command, tick: state.tick } : undefined;
      assert.equal(S.step(state, order), "");
      if (reload && (order || state.tick % 79 === 0))
        state = S.restore(JSON.stringify(state));
    };
    send({ type: "summer" });
    assert.equal(state.frost.summer, retry ? "rebuild" : "peace");
    assert.equal(state.frost.year, year);
    assert.equal(state.frost.lanterns, final.frost.lanterns);
    assert(!state.frost.fair);
    assert(!F.cold(state));
    assert(!F.fairAppeal(state));
    assert(F.ryeReason(state));
    send({ type: "winterTrade", trade: "surplus" });
    for (let n = 0; n < F.thaw + 500; n++) send();
    assert.equal(F.age(state), 0);
    assert.equal(state.frost.runs.length, 0);
    assert(state.frost.homes.every((h) => h.fire === 3 && !h.eaten));
    assert(state.coins > final.coins);
    const bad = structuredClone(state);
    bad.frost.summer = "skip";
    assert.throws(() => S.restore(JSON.stringify(bad)));
    send({ type: "anotherWinter" });
    assert.equal(F.age(state), 1);
    assert.equal(state.frost.year, year);
    assert(!state.frost.summer);
    assert.equal(state.frost.lanterns, final.frost.lanterns);
    assert.equal(state.frost.barges, retry ? final.frost.barges : 0);
    return state;
  }
  for (const end of [journey.s, neglected]) {
    const retry = end.frost.outcome === "lost";
    assert.deepEqual(offSeason(end, retry, true), offSeason(end, retry, false));
  }
  console.log(
    "Summer preserved lanterns, goods and damaged land through replay, recovery and a new harvest",
  );
  const s = F.frostTown();
  const advance = (time) => {
    while (s.tick < time) S.step(s);
  };
  const choose = (to) => S.step(s, { type: "winterFair", to, tick: s.tick });
  assert(choose(0));
  advance(1600);
  assert(choose(4));
  assert.equal(choose(1), "");
  assert.equal(choose(null), "");
  assert.equal(s.frost.fair, undefined);
  assert.equal(choose(1), "");
  assert(!!F.fairMarket(s, 1));
  advance(F.firstSnow - 5);
  const id = s.sites.find((h) => h.kind === "gate").id;
  assert.equal(S.step(s, { type: "toggle", id, tick: s.tick }), "");
  assert(!F.villageDoor(s, 1));
  advance(F.firstSnow);
  assert.equal(s.frost.fair.served, 0);
  assert(choose(null));
  assert.equal(S.step(s, { type: "toggle", id, tick: s.tick }), "");
  advance(F.firstSnow + 400);
  assert.equal(s.frost.fair.served, 1);
  for (const [key, n] of [
    ["served", 11],
    ["to", 3],
  ]) {
    const t = structuredClone(s);
    t.frost.fair[key] = n;
    assert.throws(() => S.restore(JSON.stringify(t)));
  }
  console.log(
    "Three Fires survived 18,000 ticks, 3 connected fairs, 2 regional gales and exact replay. Neglect lost and a shut gate stopped earnings.",
  );
}

{
  const F = await import("./build/frost.js"),
    S = await import("./build/sim.js");
  const choices = (s, t = s.tick) => {
    const id = (kind, n) =>
      s.sites.find((h) => h.kind === kind && F.district(h) === n).id;
    const oven = (to) => ({
      type: "villageOven",
      local: true,
      id: id("market", to),
    });
    if (!t) return { type: "porters", hands: 1 };
    if (t === 1) return oven(1);
    if (t === 2)
      return {
        type: "build",
        plans: F.winterFields(s)
          .filter((h) => !F.windbreak(s, h))
          .map(F.wallCell),
      };
    if (t === 650) return oven(2);
    if (t === 651) return { type: "winterTrade", trade: "hold" };
    if ([t - 800, t - 3000, t - 4900].some((n) => n >= 0 && n < 4)) {
      const h = F.winterFields(s)[t % 100];
      const a = F.windbreak(s, h);
      if (a && S.complete(a) && !a.request) {
        if (a.hp < S.strength(a) && a.hp<=F.blowsLeft(s,h) && (!a.masonry||s.stone)) return { type: "repair", id: a.id };
        if (!a.masonry && s.stone) return { type: "masonry", id: a.id };
      }
    }
  };
  // The gate and six-grain bonus in these checks belong to Alderbank.
  const westBaker = (s) =>
    s.workers.find(
      (w) =>
        w.oven && w.cargo &&
        F.district(s.sites.find((h) => h.id === w.oven)) === 1,
    );
  function replayKitchen(orders) {
    let s = F.frostTown(),
      trace = [],
      checked = 0;
    let walking, baking;
    const live = {};
    let enroute = 0, oven = 0, late = 0, baked = 0, frozen = 0;
    function checkBatch() {
      for (const i of [1, 2]) {
        const mark = live[i];
        const h = s.frost.homes[i];
        if (mark) {
          if (s.revision !== mark.rev) delete live[i];
          else if (h.baked !== mark.total) {
            assert.equal(mark.at, s.tick);
            assert.equal(h.baked - (mark.total ?? 0), mark.amount);
            if (F.cold(s)) frozen++;
            baked++;
            delete live[i];
          }
        }
        const due = F.onTheWay(s, i);
        if (due.batch) {
          const { ticks, amount } = due.batch;
          const at = s.tick + ticks;
          if (ticks > S.bakeTicks) enroute++;
          else oven++;
          if (ticks > F.bellEvery - (s.tick % F.bellEvery)) {
            assert(due.late >= amount);
            late++;
          } else {
            assert(due.soon >= amount);
            assert(due.first <= ticks);
          }
          if (live[i]) assert.equal(at, live[i].at);
          else live[i] = { rev: s.revision, at, amount, total: h.baked };
        }
      }
    }
    while (!s.frost.outcome) {
      const c = orders
        ? orders[trace.length]?.tick === s.tick
          ? orders[trace.length]
          : undefined
        : choices(s);
      const order = c ? { ...c, tick: s.tick } : undefined;
      if (order) trace.push(order);
      assert.equal(S.step(s, order), "");
      checkBatch();
      const baker = westBaker(s);
      if (baker?.time > 0 && !baking) baking = JSON.stringify(s);
      if (baker && (baker.x % 5 || baker.z % 5) && !walking)
        walking = JSON.stringify(s);
      if (orders && (order || baker || s.tick % 37 === 0)) {
        const snap = JSON.stringify(s);
        s = S.restore(snap);
        assert.equal(JSON.stringify(s), snap);
        checked++;
      }
    }
    assert(enroute && oven && late && baked >= 5 && frozen);
    if (orders) assert(checked > 600);
    return { s, trace, baking, walking };
  }
  const plan = replayKitchen();
  assert.deepEqual(replayKitchen(plan.trace), plan);
  assert.equal(plan.s.frost.outcome, "spring");
  assert(plan.s.frost.homes.every((h) => !h.misses));
  assert.equal(plan.s.frost.hands, 1);
  const local = plan.s.frost.homes.reduce((n, h) => n + (h.baked ?? 0), 0);
  assert(local > plan.s.frost.delivered);
  for (const raw of [plan.walking, plan.baking]) {
    for (const branch of ["market", "farm", "gate", "sales"]) {
      let s = S.restore(raw);
      let w = westBaker(s);
      const { id, oven, job } = w;
      const home = s.frost.homes[1],
        before = home.baked ?? 0;
      const c =
        branch === "gate"
          ? { type: "toggle", id: s.sites.find((h) => h.kind === "gate").id }
          : branch === "sales"
            ? { type: "villageOven", id: oven, local: false }
            : { type: "remove", id: branch === "market" ? oven : job };
      assert.equal(S.step(s, { ...c, tick: s.tick }), "");
      let drift = 0;
      while (s.workers[id - 1].cargo && drift++ < 600) {
        s = S.restore(JSON.stringify(s));
        S.step(s);
      }
      const after = s.frost.homes[1].baked ?? 0;
      assert(drift < 600);
      assert.equal(after - before, branch === "sales" ? 6 : 0);
    }
  }

  for (const mutate of [
    (s, w) => {
      w.oven = s.sites[0].id;
    },
    (s, w) => {
      s.frost.homes[1].store = F.hearthCapacity;
    },
    (s, w) => {
      s.frost.homes[1].baked = 1;
    },
    (s, w) => {
      s.sites[0].villageOven = true;
    },
    (s, w) => {
      w.time = S.bakeTicks;
    },
  ]) {
    const s = S.restore(plan.baking);
    mutate(
      s,
      westBaker(s),
    );
    assert.throws(() => S.restore(JSON.stringify(s)));
  }
  console.log(
    "Village ovens served all 15 bells on one porter, replayed each basket and rerouted after closure, removal and policy changes.",
  );
}
{
  const F = await import("./build/frost.js"),
    S = await import("./build/sim.js");
  let s = F.frostTown(),
    checks = 0,
    early = 0,
    late = 0,
    frozen = 0;
  let carried = {};
  while (!s.frost.outcome) {
    const t = F.age(s);
    const order =
      t === 0
        ? { type: "winterTrade", trade: "hold" }
        : t === 1650
          ? { type: "winterFair", to: 2 }
          : undefined;
    assert.equal(S.step(s, order ? { ...order, tick: s.tick } : undefined), "");
    for (let key of Object.keys(carried)) {
      const mark = carried[key];
      if (s.revision !== mark.revision) {
        delete carried[key];
        continue;
      }
      if (!s.workers[Number(key) - 1].cargo) {
        assert.equal(s.tick, mark.at);
        if (mark.cold) frozen++;
        checks++;
        delete carried[key];
      }
    }
    for (const r of s.frost.runs) {
      const eta = F.deliveryTime(s, r);
      if (eta === undefined) continue;
      const left = F.bellEvery - (F.age(s) % F.bellEvery);
      const due = F.onTheWay(s, r.to);
      const at = s.tick + eta;
      if (eta <= left) {
        assert(due.soon >= 3);
        early++;
      } else {
        assert(due.late >= 3);
        late++;
      }
      const last = carried[r.worker];
      if (last) assert.equal(at, last.at);
      else carried[r.worker] = { revision: s.revision, at, cold: F.cold(s) };
    }
  }
  assert(checks > 10 && early && late && frozen);
  console.log(
    "Provisions matched arrival forecasts on unchanged routes before and after first snow",
    checks,
    "loads",
  );
}

{
  const F = await import("./build/frost.js"),
    S = await import("./build/sim.js");
  const play = (replay) => {
    let s = F.frostTown(),
      receipts = [],
      loaded = 0;
    const send = (c) => {
      const order = c && { ...c, tick: s.tick };
      const error = S.step(s, order);
      if (order) receipts.push([order, error]);
      if (
        replay &&
        (c ||
          F.age(s) % 43 === 0 ||
          s.sites.some((h) => h.upgrade || h.bracing))
      ) {
        const txt = JSON.stringify(s);
        s = S.restore(txt);
        assert.equal(JSON.stringify(s), txt);
        loaded++;
      }
      return error;
    };
    const until = (t) => {
      while (s.tick < t) assert.equal(send(), "");
    };
    const stone = () => s.sites.filter((h) => h.masonry);
    const farms = F.winterFields(s);
    const wall = F.windbreak(s, farms[0]);
    // Recovery fixture with three blocks banked before removing the last quarry.
    s.stone = 3;
    assert.equal(
      send({ type: "remove", id: s.sites.find((h) => h.kind === "quarry").id }),
      "",
    );
    assert.equal(send({ type: "winterTrade", trade: "hold" }), "");
    assert.equal(send({ type: "masonry", id: wall.id }), "");
    assert.equal(
      send({ type: "build", plans: farms.slice(1).map(F.wallCell) }),
      "",
    );
    const near = () => F.windbreak(s, F.winterFields(s)[1]);
    until(1200);
    assert.equal(send({ type: "masonry", id: near().id }), "");
    until(F.firstSnow);
    assert.deepEqual(
      stone().map((h) => h.hp),
      [2, 2],
    );
    assert.equal(s.stone, 1);
    assert.equal(send({ type: "repair", id: wall.id }), "");
    assert.equal(s.stone, 0);
    assert(stone()[0].upgrade);
    assert.match(send({ type: "repair", id: near().id }), /stone/);
    until(F.whiteout);
    assert.deepEqual(
      stone().map((h) => h.hp),
      [2, 1],
    );
    assert.equal(send({ type: "repair", id: near().id }), "");
    assert(near().bracing);
    const forged = structuredClone(s);
    forged.sites.find((h) => h.bracing).hp = 2;
    assert.throws(() => S.restore(JSON.stringify(forged)));
    until(5400);
    assert(!near().bracing);
    assert.equal(near().hp, 2);
    if (replay) assert(loaded > 250);
    return { s, receipts };
  };
  assert.deepEqual(play(true), play(false));
  const s = F.frostTown();
  const quarry = s.sites.find((h) => h.kind === "quarry");
  const wall = F.windbreak(s, F.winterFields(s)[0]);
  const act = (c) => S.step(s, c && { ...c, tick: s.tick });
  const full = S.stoneTarget;
  // A valley can stockpile during summer, then spend just before the freeze.
  s.stone = full;
  assert.equal(act({ type: "winterTrade", trade: "hold" }), "");
  while (s.tick < F.firstSnow - 3) act();
  assert.equal(s.stone, full);
  assert.equal(
    act({ type: "walls", id: wall.id, ids: [wall.id], action: "Stone" }),
    "",
  );
  assert.equal(s.stone, full - 1);
  const deliveries = quarry.output;
  while (s.tick < F.firstSnow + 1000) act();
  // A trip already dispatched at first snow may finish. The next one
  // must wait until summer even if the mill has space for a new block.
  assert.equal(quarry.output, deliveries + 1);
  assert.equal(act({ type: "weather", id: wall.id }), "");
  assert.equal(act({ type: "repair", id: wall.id }), "");
  assert.equal(s.stone, full - 1);
  while (!s.frost.outcome) act();
  assert.equal(quarry.output, deliveries + 1);
  assert.equal(act({ type: "summer" }), "");
  for (let t = 0; t < 850; t++) act();
  assert.equal(quarry.output, deliveries + 2);
  console.log(
    "Winter stone, stockpiling, timber braces and the quarry reopening passed",
  );
}

{
  const F = await import("./build/frost.js"),
    S = await import("./build/sim.js"),
    V = await import("./build/frost-view.js");
  let s = F.frostTown();
  const next = (cmd) =>
    assert.equal(S.step(s, cmd ? { ...cmd, tick: s.tick } : undefined), "");
  function at(t) {
    while (s.tick < t && !s.frost.outcome) next();
    assert.equal(s.tick, t);
    const raw = JSON.stringify(s);
    s = S.restore(raw);
    assert.equal(JSON.stringify(s), raw);
    return s.frost.homes[2].shortage;
  }
  next({ type: "porters", hands: 0 });
  next({ type: "winterTrade", trade: "hold" });
  const initial = at(1600);
  assert.equal(initial.cause, "unassigned");
  assert.match(V.mealNote(initial), /24 at mill · No porters/);
  next({ type: "porters", hands: 1 });
  at(1650);
  next({ type: "winterFair", to: 2 });
  assert.deepEqual(at(1977).arrival, { at: 1977, by: "porter", amount: 3 });
  assert.deepEqual(at(2400), {
    at: 2400,
    paid: 1,
    need: 5,
    mill: 27,
    cause: "porter",
  });
  const late = at(2410);
  assert.deepEqual(late.arrival, { at: 2410, amount: 3, by: "porter" });
  assert.equal(
    V.mealNote(late),
    "Meal 6 · 1/5 eaten · 27 at mill · +3 delivered under 1s later",
  );
  assert.equal(at(2470).arrival.at, 2410);
  for (const bad of [
    { paid: 5 },
    { mill: -1 },
    { at: 2399 },
    { at: 2800 },
    { cause: "garbage" },
    ...[{ by: "wagon" }, { amount: 6 }, { at: 2400 }, { at: 2471 }].map(
      (x) => ({ arrival: { ...late.arrival, ...x } }),
    ),
  ]) {
    const copy = structuredClone(s);
    Object.assign(copy.frost.homes[2].shortage, bad);
    assert.throws(() => S.restore(JSON.stringify(copy)), /winter/);
  }
  const old = structuredClone(s);
  for (const h of old.frost.homes) delete h.shortage;
  S.restore(JSON.stringify(old));
  assert.equal(at(3241).arrival, undefined);
  assert.equal(at(3242).arrival.at, 3242);
  while (!s.frost.outcome) next();
  next({ type: "summer" });
  assert(!s.frost.homes.some((h) => h.shortage));
  console.log(
    "Late delivery recorded after a missed fair meal, restored at the bell and cleared in summer",
  );
}

{
  const S = await import("./build/sim.js"),
    F = await import("./build/frost.js"),
    X = await import("./build/crossings.js");
  function twoBanks(replay) {
    let s = F.frostTown();
    Object.assign(s.frost, { year: 2, windSeed: 1, windward: 2 });
    Object.assign(s, { grain: 130, coins: 192, stone: 8 });
    let orders = [],
      loads = [],
      restored = 0,
      midRoof;
    const act = (command) => {
      const order = command && { ...command, tick: s.tick };
      const taught = replay?.[orders.length];
      if (order && replay) assert.deepEqual(order, taught);
      if (order) orders.push(order);
      assert.equal(S.step(s, order && replay ? taught : order), "");
      const roof = X.roofAt(s, 2);
      if (roof?.work === 74) midRoof = JSON.stringify(s);
      if (
        replay &&
        (s.tick % 83 === 0 ||
          order ||
          roof?.builder ||
          Math.abs(s.tick - F.crosswind) < 3)
      ) {
        const raw = JSON.stringify(s);
        s = S.restore(raw);
        assert.equal(JSON.stringify(s), raw);
        restored++;
      }
      for (const w of s.workers) {
        if (w.cargo && w.phase === "Delivering provisions" && w.z === -125)
          loads.push([
            s.tick,
            w.id,
            w.x / 5,
            s.tick < F.crosswind ? "before" : F.icySpan(s) ? "storm" : "after",
          ]);
      }
    };
    const until = (to) => {
      while (s.tick < to) act();
    };
    const chosen = () =>
      [1, 2].map(
        (i) =>
          S.crewRoute(s, S.mill, S.approach(F.villageDoor(s, i))).find(
            (p) => p.z === -24,
          ).x,
      );
    act({ type: "winterTrade", trade: "hold" });
    act({ type: "porters", hands: 4 });
    for (const part of ["road", "bridge"])
      act({
        type: "crossing",
        part,
        x: 16,
        revision: s.revision,
        next: s.next,
      });
    until(F.crosswind - 1);
    assert.deepEqual(chosen(), [2, 2]);
    act();
    assert.deepEqual(chosen(), [16, 16]);
    assert.equal(F.icySpan(s), 2);
    const deck = X.banks.map(
      (b) =>
        Array.from({ length: 35 }, (_, i) => -10 - i).filter((z) =>
          F.iceUnderfoot(s, b.x, z),
        ).length,
    );
    assert.deepEqual(deck, [X.driftLength, 0]);
    until(4080);
    const pay = s.coins,
      rock = s.stone;
    act({ type: "bridgeRoof", x: 2 });
    assert.equal(s.coins, pay - X.roofCost.crowns);
    assert.equal(s.stone, rock - X.roofCost.stone);
    assert.match(F.roofReason(s, 2), /ordered/);
    until(5600);
    assert.equal(X.roofAt(s, 2).work, X.spanLength);
    assert(!F.icySpan(s));
    assert.deepEqual(chosen(), [2, 2]);
    for (const [period, x] of [
      ["before", 2],
      ["storm", 16],
      ["after", 2],
    ])
      assert(loads.some((a) => a[2] === x && a[3] === period));
    assert(midRoof);
    if (replay) assert(restored > 200);
    return { s, orders, loads, midRoof };
  }
  const first = twoBanks();
  assert.deepEqual(twoBanks(first.orders), first);
  for (const change of [
    (r) => {
      r.work++;
    },
    (r) => {
      delete r.builder;
    },
    (r) => {
      r.span = 0;
    },
    (r) => {
      r.work = X.spanLength;
    },
    (r) => {
      r.span = 16;
    },
    (r) => {
      r.center = 0;
    },
  ]) {
    const bad = JSON.parse(first.midRoof);
    change(bad.frost.roofs[0]);
    assert.throws(() => S.restore(JSON.stringify(bad)));
  }
  const duplicate = JSON.parse(first.midRoof);
  duplicate.frost.roofs.push(duplicate.frost.roofs[0]);
  assert.throws(() => S.restore(JSON.stringify(duplicate)));
  const poor = F.frostTown();
  assert.match(F.roofReason(poor, 2), /crowns/);
  assert.match(F.roofReason(poor, 16), /Finish/);
  console.log(
    "Loaded porters changed bridges in the gale, then returned under the new roof. Every construction tick restored.",
  );
}

{
  const { VillagerMotion } = await import("./build/motion.js");
  const F = await import("./build/frost.js");

  const gust = (angle, flurry, carrying = false, working = false) => {
    const s = F.frostTown(),
      w = s.workers[0],
      gait = new VillagerMotion(0, 0, w.id);
    w.phase = working
      ? "Roofing bridge"
      : carrying
        ? "Delivering provisions"
        : "Collecting provisions";
    let brace = 0,
      scarf = 0,
      tilt = 0;
    const before = JSON.stringify(s);
    for (let i = 0; i < 450; i++) {
      s.tick = 5000 + Math.floor(i / 3);
      const pose = gait.pose(
        s,
        w,
        0,
        0,
        i / 60,
        (i % 3) / 3,
        angle,
        angle,
        undefined,
        working,
        false,
        0,
        carrying,
        false,
        flurry,
      );
      assert(
        Number.isFinite(pose.left.knee) && Number.isFinite(pose.right.hip),
      );
      brace += gait.brace;
      scarf = Math.max(scarf, gait.scarf);
      tilt += gait.lean;
    }
    s.tick = JSON.parse(before).tick;
    assert.equal(JSON.stringify(s), before);
    return { brace: brace / 450, tilt: tilt / 450, scarf };
  };
  const west = gust(Math.PI / 2, 1),
    east = gust(-Math.PI / 2, 1);
  assert(west.brace > 2 * east.brace && west.tilt > east.tilt + 0.04);
  assert(west.scarf > 0.9);
  assert.equal(gust(0, 1, true).scarf, 0);
  assert.equal(gust(0, 1, false, true).scarf, 0);
  assert.equal(gust(0, 0).brace, 0);
  const g = new VillagerMotion(0, 0, 1);
  assert.equal(g.exhale(19, 1, 5, 1, 2, 0, 1), undefined);
  const puff = g.exhale(23, 1, 3, 1, 2, 0, 1);
  assert(puff.x > 5 && puff.y > 1);
  assert.deepEqual(g.exhale(23, 1, 9, 1, 9, -2, 1), puff);
  assert.equal(g.exhale(34, 1, 9, 1, 9, -2, 1), undefined);
  console.log(
    "Snow posture responds to direction, leaves working hands free and freezes vapor on pause",
  );
}

{
  const F = await import("./build/frost.js");
  const S = await import("./build/sim.js");
  // Same one-porter winter. Let a northern pantry send help at a short
  // bell instead of always making the round trip to the mill.
  function easternFair(on, reload = false) {
    let s = F.frostTown(),
      pending,
      packed;
    const walls = F.winterFields(s)
      .filter((h) => !F.windbreak(s, h))
      .map(F.wallCell);
    const cmds = new Map([
      [0, { type: "winterTrade", trade: "hold" }],
      [1, { type: "porters", hands: 1 }],
      [2, { type: "build", plans: walls }],
      [43, { type: "villageOven", id: 14, local: true }],
      [44, { type: "masonry", id: 16 }],
      [45, { type: "winterShare", on }],
      [363, { type: "masonry", id: 21 }],
      [1323, { type: "masonry", id: 22 }],
      [2444, { type: "repair", id: 23 }],
      [2924, { type: "masonry", id: 23 }],
      [1660, { type: "winterFair", to: 2 }],
      ...[5, 6, 11, 15].map((id, i) => [
        [2443, 2923, 3243, 4843][i],
        { type: "cart", id },
      ]),
    ]);
    let first = 0,
      done = 0;
    while (!s.frost.outcome) {
      const c = cmds.get(s.tick);
      const prev = s.frost.shared;
      assert.equal(S.step(s, c && { ...c, tick: s.tick }), "");
      const aid = s.frost.runs.find((r) => r.from);
      if (aid) {
        const w = s.workers[aid.worker - 1];
        if (!first) first = s.tick;
        if (!w.cargo) pending ??= JSON.stringify(s);
        if (w.cargo && w.path.length) packed ??= JSON.stringify(s);
      }
      if (s.frost.shared !== prev && !done) done = s.tick;
      if (reload && (aid || c || s.tick % 129 === 0))
        s = S.restore(JSON.stringify(s));
    }
    return { s, first, done, pending, packed };
  }
  const no = easternFair(false);
  const yes = easternFair(true, true);
  assert.deepEqual(easternFair(true), yes);
  assert.equal(no.s.frost.fair.served, 7);
  assert.equal(yes.s.frost.fair.served, 8);
  assert(!F.honored(no.s.frost, 2));
  assert(F.honored(yes.s.frost, 2));
  assert.equal(yes.s.frost.shared, 3);
  assert(yes.packed && yes.pending && yes.done > yes.first);
  for (const [raw, full] of [
    [yes.pending, false],
    [yes.packed, true],
  ]) {
    let s = S.restore(raw);
    const gate = s.sites.find((h) => h.kind === "gate");
    const id = s.frost.runs.find((r) => r.from).worker;
    const carrier = () => s.workers[id - 1];
    const before = s.frost.homes[1].store;
    const toggle = () =>
      assert.equal(
        S.step(s, { type: "toggle", id: gate.id, tick: s.tick }),
        "",
      );
    toggle();
    for (let i = 0; i < 90; i++) {
      S.step(s);
      s = S.restore(JSON.stringify(s));
    }
    assert.equal(s.frost.homes[1].store, before);
    assert.equal(carrier().cargo, full ? 3 : 0);
    assert.equal(s.frost.shared, undefined);
    if (full) {
      assert(carrier().blocked);
      toggle();
      const stop = s.tick + 205;
      while (!s.frost.shared && s.tick < stop) {
        S.step(s);
        s = S.restore(JSON.stringify(s));
      }
      assert.equal(s.frost.shared, 3);
      assert.equal(carrier().cargo, 0);
    } else assert(!s.frost.runs.some((r) => r.worker === id));
  }
  for (const bad of [
    (f) => (f.sharing = 1),
    (f) => (f.shared = 2),
    (f) => (f.runs[0].from = 2),
    (f) => (f.runs[0].from = 3),
  ]) {
    const copy = JSON.parse(yes.packed);
    bad(copy.frost);
    assert.throws(() => S.restore(JSON.stringify(copy)));
  }
  const stale = S.restore(yes.packed);
  assert.equal(
    S.step(stale, { tick: stale.tick, type: "winterShare", on: false }),
    "",
  );
  for (let i = 0; i < 200; i++) S.step(stale);
  assert.equal(stale.frost.shared, 3);
  assert.equal(stale.frost.sharing, undefined);
  console.log(
    "One porter fed Eastmere at eight fair meals instead of seven. Gate closures, mid-route saves, opt-out and exact replay passed.",
  );
}

{
  const F = await import("./build/frost.js");
  const S = await import("./build/sim.js");
  const s = F.frostTown(),
    ridge = s.sites.find((h) => h.kind === "quarry");
  const act = (fields) =>
    assert.equal(S.step(s, fields && { ...fields, tick: s.tick }), "");
  assert.equal(s.stone, 1);
  const near = { kind: "quarry", x: -6, z: 0, vertical: false };
  assert.equal(S.recoveryTicks(near, s), 90 * S.hz);
  assert.equal(S.recoveryTicks(ridge, s), 45 * S.hz);
  act({ type: "winterTrade", trade: "hold" });
  while (s.tick < F.firstSnow) act();
  assert.equal(s.stone, 3);
  // The last quarryman left before the cold. Let that cut finish.
  assert(s.workers.some((w) => w.job === ridge.id));
  while (!s.frost.outcome) act();
  assert.equal(s.stone, 4);
  act({ type: "summer" });
  assert.equal(S.recoveryTicks(near, s), S.ripenTicks);
  assert.equal(S.recoveryTicks(ridge, s), S.ripenTicks / 2);
  for (let i = 0; i < 1350; i++) act();
  assert.equal(s.stone, S.stoneTarget);
  assert.deepEqual(S.restore(JSON.stringify(s)), s);
  console.log(
    "Ridge quarry delivered two blocks before frost, finished a last cut and stocked eight in summer.",
  );
}

{
  const S = await import("./build/sim.js"),
    F = await import("./build/frost.js"),
    C = await import("./build/crossings.js"),
    H = await import("./build/haul.js");
  const s = F.frostTown();
  const clean = JSON.stringify(s);
  assert.equal(H.winterRoads(s).now[1].via, C.banks[0]);
  assert.equal(JSON.stringify(s), clean);
  function walkTime(source, quote, to) {
    const t = structuredClone(source),
      w = S.worker(1, S.mill.x, S.mill.z);
    const house = F.villageDoor(t, to);
    const goals = S.approach(house);
    w.cargo = 3;
    for (let n = 1; n <= 420; n++) {
      t.tick++;
      if (S.walk(t, w, goals)) {
        assert.equal(quote.ticks, n);
        return;
      }
      if (n === 1) {
        assert.equal(H.chosenBridge(w.path), quote.via);
        assert.deepEqual(w.path, quote.path);
      }
    }
    assert.fail("A forecast delivery must reach the cottage");
  }
  // Hold every other job and the weather fixed for a one-way measurement.
  const weather = { ...s.frost, year: 2, windward: 2 };
  const future = { ...s, frost: weather };
  const overview = H.winterRoads(future);
  const storm = { ...future, tick: F.crosswind };
  const both = H.withSpan(storm, C.banks[1]);
  const covered = H.withSpan(storm, C.banks[0]);
  const spare = H.winterRoads(both);
  for (const [source, quotes] of [
    [future, overview.now],
    [storm, overview.winter],
    [both, overview.works[1]],
    [covered, overview.works[0]],
  ]) {
    for (const to of [1, 2]) walkTime(source, quotes[to - 1], to);
  }
  assert.equal(overview.winter[1].via, C.banks[0]);
  assert.equal(spare.now[1].via, C.banks[1]);
  assert(overview.winter[1].ticks - spare.now[1].ticks >= 78);
  assert.equal(spare.works[0][0].via, C.banks[0]);
  assert.equal(
    S.step(s, {
      type: "toggle",
      id: s.sites.find((h) => h.kind === "gate").id,
      tick: s.tick,
    }),
    "",
  );
  const blocked = H.winterRoads(s);
  assert(!blocked.now[0] && !blocked.works[1][0]);
  assert(blocked.now[1]);
  const copy = S.restore(JSON.stringify(s));
  assert.deepEqual(H.winterRoads(copy), blocked);
  console.log(
    "Both mill routes matched eight actual walks. Roof, diversion, blocked gate and reload passed.",
  );
}

{
  const S = await import("./build/sim.js"),
    F = await import("./build/frost.js");
  function trace(seed, hands) {
    // Stress the hoists with several crofts on one approach and a mix of carts and baskets.
    let s = F.frostTown(seed),
      expected = new Map(),
      checks = 0,
      drives = 0,
      baskets = 0,
      arrival = 0,
      blocked = 0;

    {
      for (const h of F.winterFields(s))
        h.cart = (seed + h.id) % 4 !== 2 || undefined;
      s.grainTarget = null;
      s.frost.hands = hands;
      for (const [x, z] of [
        [-12, 6],
        [-6, 6],
        [6, 0],
        [12, 0],
        [6, -54],
        [18, -54],
      ]) {
        const plan = { x, z, kind: "farm", vertical: false };
        if (S.reason(s, plan)) continue;
        s.sites.push(S.site(s.next++, plan, 0));
        s.sites.at(-1).cart = (seed + z + x) % 3 !== 0 || undefined;
      }
    }
    for (let i = 0; i < 5520 && !s.frost.outcome; i++) {
      const cmd = !i ? { type: "winterTrade", trade: "hold" } : undefined;
      assert.equal(S.step(s, cmd && { tick: s.tick, ...cmd }), "");
      if (i % 356 === 0) s = S.restore(JSON.stringify(s));
      const due = F.onTheWay(s, 0);
      let tally = 0;
      for (const w of s.workers) {
        const old = expected.get(w.id);
        const load = F.millDelivery(s, w);
        if (old) {
          if (old.rev !== s.revision || (!load && w.cargo)) {
            expected.delete(w.id);
            blocked++;
          } else if (!w.cargo) {
            assert.equal(old.at, s.tick);
            checks++;
            expected.delete(w.id);
            assert.equal(
              s.sites.find((h) => h.id === old.farm).output - old.before,
              old.amount,
            );
            if (old.cart) drives++;
            else baskets++;
          } else assert.equal(s.tick + load.ticks, old.at);
        }
        if (load) {
          const farm = s.sites.find((h) => h.id === w.job);
          expected.set(w.id, {
            rev: s.revision,
            at: s.tick + load.ticks,
            amount: load.amount,
            before: farm.output,
            farm: w.job,
            cart: !!w.cart,
          });
          if (load.ticks <= F.bellEvery - (F.age(s) % F.bellEvery))
            tally += load.amount;
          if (w.time) arrival++;
        }
      }
      assert.equal(tally, due.soon);
    }
    assert(checks > 10 && drives && arrival);
    return { checks, blocked };
  }
  let checked = 0,
    conflict = 0;
  // A full mill pauses the farms. Keep the hoists busy across every
  // combination of the four cart layouts and four original crew sizes.
  for (let i = 0; i < 4; i++) {
    for (let hands=1;hands<=4;hands++) {
      const { checks, blocked } = trace(i + 1,hands);
      checked += checks;
      conflict += blocked;
    }
  }
  assert(checked > 130 && conflict > 0);
  console.log(
    "Mill forecasts matched",
    checked,
    "basket and cart arrivals. Held back",
    conflict,
    "loads during route changes and hoist conflicts.",
  );
}

{
  const S = await import("./build/sim.js"),
    F = await import("./build/frost.js"),
    Q = await import("./build/quarry.js");
  let s = F.frostTown();
  const send = (type, other = {}) => {
    const c = type ? { ...other, type, tick: s.tick } : undefined;
    const e = S.step(s, c);
    assert.equal(e, "");
  };
  send("winterTrade", { trade: "hold" });
  send("porters", { hands: 4 });
  send("winterShare", { on: true });
  send("villageOven", { id: 12, local: true });
  send("build", {
    plans: F.winterFields(s)
      .filter((h) => !F.windbreak(s, h))
      .map(F.wallCell),
  });
  while (!s.frost.outcome) {
    if (s.tick === 1670) send("winterFair", { to: 2 });
    else if (s.tick === 2450) {
      for (const h of F.winterFields(s))
        send("repair", { id: F.windbreak(s, h).id });
    } else send();
  }
  assert.equal(s.frost.outcome, "spring");
  const ridge = () => s.sites.find((h) => h.kind === "quarry" && S.outpost(h));
  const seen = ridge().output,
    before = s.stone;
  send("summer");
  assert.equal(S.cutsLeft(s, ridge()), 3);
  while (s.tick < 8400) {
    send();
    if (s.tick % 95 === 33) s = S.restore(JSON.stringify(s));
  }
  assert.equal(s.stone, before + 3);
  assert.equal(ridge().output, seen + 3);
  assert.equal(S.cutsLeft(s, ridge()), 0);
  assert.equal(Q.crane(s, ridge()).hasLoad, false);
  // A new layer belongs to the land. Rebuilding on the same footprint
  // does not produce extra stone, nor does switching to harvest.
  const damaged = JSON.stringify(s);
  for (const mutate of [
    (a) => a.push({ ...a[0] }),
    (a) => (a[0].cuts = 4),
    (a) => (a[0].cuts = 0),
    (a) => (a[0].x = 1),
    (a) => (a[0].z = 100),
    (a) => (a.length = 0),
  ]) {
    const bad = JSON.parse(damaged);
    mutate(bad.frost.seams);
    assert.throws(() => S.restore(JSON.stringify(bad)));
  }
  send("bridgeRoof", { x: 2 });
  send("remove", { id: ridge().id });
  send("build", {
    plans: [
      S.hinterland.quarry,
      { kind: "quarry", x: -6, z: 0, vertical: false },
    ],
  });
  const spent = s.stone;
  assert.equal(S.cutsLeft(s, ridge()), 0);
  const town = () => s.sites.find((h) => h.kind === "quarry" && !S.outpost(h));
  assert.equal(S.cutsLeft(s, town()), 2);
  for (let i = 0; i < 2100; i++) {
    send();
    if (s.tick % 109 === 3) s = S.restore(JSON.stringify(s));
  }
  assert.equal(ridge().output, 0);
  assert.equal(town().output, 2);
  assert.equal(s.stone, spent + 2);
  send("anotherWinter");
  const end = s.tick + 1500;
  while (s.tick < end) send();
  assert.equal(ridge().output, 0);
  assert.equal(town().output, 2);
  assert.deepEqual(S.restore(JSON.stringify(s)), s);
  console.log(
    "Thaw yielded three ridge blocks plus two from a second quarry. Summer, rebuilding, harvest and reload respected the same seams.",
  );
}

{
  const S = await import("./build/sim.js"),
    F = await import("./build/frost.js"),
    L = await import("./build/lanterns.js");

  function serve(reload) {
    let s = F.frostTown(184),
      inHand,
      beforeSnow,
      pending,
      settled = 0,
      active = 0;
    const orders = new Map([
      [0, { type: "winterTrade", trade: "hold" }],
      [1, { type: "porters", hands: 3 }],
      [
        2,
        {
          type: "build",
          plans: F.winterFields(s)
            .filter((h) => !F.windbreak(s, h))
            .map(F.wallCell),
        },
      ],
      [43, { type: "villageOven", id: 12, local: true }],
      [45, { type: "winterShare", on: true }],
      [1660, { type: "winterFair", to: 2 }],
      [2443, { type: "villageOven", id: 14, local: true }],
      [3243, { type: "cart", id: 5 }],
      [3723, { type: "cart", id: 6 }],
      [4523, { type: "barge" }],
      [6000, { type: "summer" }],
      [6001, { type: "winterTrade", trade: "surplus" }],
      [6501, { type: "anotherWinter" }],
      [6502, { type: "winterTrade", trade: "hold" }],
      [6503, { type: "porters", hands: 5 }],
      [8161, { type: "winterFair", to: 1, masons: true }],
      [8464, { type: "barge" }],
      ...[44, 363, 1323, 2923].map((t, i) => [
        t,
        { type: "masonry", id: [16, 21, 22, 23][i] },
      ]),
      ...[2444, 6544, 6545, 6704, 9904, 10864, 11824].map((t, i) => [
        t,
        { type: "repair", id: [23, 16, 21, 22, 16, 21, 23][i] },
      ]),
    ]);
    while (s.tick < 12501) {
      const f = s.frost;
      const c = orders.get(s.tick),
        was = f.slate ?? 0;
      if (s.tick === 6501 + 2356) beforeSnow = JSON.stringify(s);
      const old = s.tick;
      assert.equal(S.step(s, c && { tick: old, ...c }), "");
      assert(s.tick > old);
      if ((f.slate ?? 0) < was) settled++;
      const r = f.runs.find((r) => r.slate);
      if (r) {
        const w = s.workers[r.worker - 1];
        active++;
        assert.equal(
          F.winterDue(s, 0),
          f.runs.filter((run) => !run.to && !run.slate).length * 3,
        );
        assert(!w.cargo);
        if (w.stone && w.path.length) inHand ??= JSON.stringify(s);
        if (!w.stone) pending ??= JSON.stringify(s);
      }
      if (
        reload &&
        (c ||
          s.tick % 171 === 0 ||
          f.outcome ||
          (r && s.tick % 23 === 0) ||
          (f.missedPledge !== undefined && s.tick % 50 === 0))
      ) {
        const raw = JSON.stringify(s);
        s = S.restore(raw);
        assert.equal(JSON.stringify(s), raw);
      }
    }
    return { s, inHand, pending, beforeSnow, settled, active };
  }
  const trial = serve(true);
  const { s, inHand, pending, beforeSnow, settled } = trial;

  assert(inHand && pending && trial.active);
  assert.deepEqual(serve(false), trial);
  assert.equal(s.frost.outcome, "spring");
  assert.equal(s.frost.fair.served, 10);
  assert.equal(s.frost.arches, 2);
  assert.equal(s.frost.lanterns, 6);
  assert.equal(F.fairPay(s.frost.fair), "5 stone");
  assert.equal(s.frost.slate + settled, 5);
  assert.equal(s.frost.lanternYears[1].masons, true);
  assert.match(L.book(s.frost), /Stone arch/);
  assert.throws(() =>
    S.restore(JSON.stringify({ ...s, frost: { ...s.frost, arches: 1 } })),
  );
  const bare = F.frostTown();
  assert.match(
    F.winterOrder(bare, { type: "winterFair", to: 0, masons: true }),
    /year two/,
  );
  const g = S.restore(beforeSnow);
  const gate = g.sites.find((h) => h.kind === "gate");
  assert(F.winterOrder(g, { type: "winterFair", to: 0, masons: 1 }));
  assert.equal(
    F.winterOrder(g, { type: "winterFair", to: 2, masons: true }),
    "",
  );
  assert.equal(S.step(g, { type: "toggle", tick: g.tick, id: gate.id }), "");
  while (F.age(g) < F.firstSnow) S.step(g);
  assert.deepEqual(
    g.frost.homes.map((h) => h.misses),
    [0, 0, 0],
  );
  assert.equal(g.frost.missedPledge, 1);
  assert.equal(g.frost.fair.served, 0);
  assert.equal(g.frost.fair.to, 2);
  assert(F.winterOrder(g, { type: "winterFair", to: 2 }));
  assert.equal(S.restore(JSON.stringify(g)).frost.missedPledge, 1);
  for (const raw of [pending, inHand]) {
    let w = S.restore(raw);
    const run = w.frost.runs.find((r) => r.slate),
      porter = () => w.workers[run.worker - 1];
    assert.deepEqual(F.slateHaul(w), {
      waiting: raw === pending ? 1 : 0,
      carried: raw === inHand ? 1 : 0,
    });
    const bad = JSON.parse(raw);
    delete bad.frost.slate;
    assert.throws(() => S.restore(JSON.stringify(bad)));
    const other = JSON.parse(raw);
    other.frost.runs.find((r) => r.slate).slate = 1;
    assert.throws(() => S.restore(JSON.stringify(other)));
    const owed = w.stone + 1;
    const ring = S.enclosure(w, { x: -6, z: -6 }, { x: 6, z: 0 }).plans;
    const id = w.next;
    for (const p of ring) w.sites.push(S.site(w.next++, p));
    w.revision++;
    const toggle = () =>
      assert.equal(S.step(w, { type: "toggle", id, tick: w.tick }), "");
    toggle();
    for (let i = 0; i < 80; i++) S.step(w);
    assert(!S.bridgeOpen(w));
    assert.equal(w.frost.slate, 1);
    if (raw === pending) assert(!w.frost.runs.some((r) => r.slate));
    else assert(porter().stone && porter().blocked);
    w = S.restore(JSON.stringify(w));
    toggle();
    for (let i = 0; i < 800 && w.frost.slate; i++) S.step(w);
    assert.equal(w.stone, owed);
    assert(!w.frost.slate);
    S.restore(JSON.stringify(w));
  }
  assert.equal(S.step(s, { type: "summer", tick: s.tick }), "");
  assert.equal(s.frost.slate, 1);
  for (let i = 0; i < 800 && s.frost.slate; i++) S.step(s);
  assert(!s.frost.slate);
  assert.equal(S.restore(JSON.stringify(s)).frost.arches, 2);
  console.log(
    "Alderbank's arch, mixed rye and slate, gated pickup, mid-trip restores and summer wages passed",
  );
}

{
  const S = await import("./build/sim.js"),
    F = await import("./build/frost.js"),
    C = await import("./build/crossings.js"),
    H = await import("./build/haul.js"),
    M = await import("./build/winter-map.js");
  const s = F.frostTown();
  const start = JSON.stringify(s);
  const base = M.dispatchMap(s);
  assert.equal(JSON.stringify(s), start);
  assert.deepEqual(
    base.village.map((h) => h.via.name),
    ["Alderbank", "Alderbank"],
  );
  assert.deepEqual(base.paths[2].at(-1), { x: -16, z: -30 });
  assert.equal(base.paths[2].find((p) => p.z === -18).x, -16);
  assert(!base.paths[1].some((p) => p.z === -18 && p.x === -16));
  const east = H.withSpan(s, C.banks[1]);
  const calm = M.dispatchMap(east);
  assert.equal(calm.village[1].via.name, "Alderbank");
  // A new crossing can be insurance. Only the forecast drift makes
  // the eastern trip faster via the direct bridge in this settlement.
  const gale = {
    ...east,
    tick: F.crosswind,
    frost: { ...east.frost, year: 2, windward: 2 },
  };
  const direct = M.dispatchMap(gale);
  assert.equal(direct.village[1].via.name, "Eastmere");
  assert.deepEqual(direct.paths[1].find((p) => p.z === -24).x, 16);
  const gate = s.sites.find((h) => h.kind === "gate");
  assert.equal(S.step(s, { type: "toggle", id: gate.id, tick: s.tick }), "");
  const cut = M.dispatchMap(s);
  assert.equal(cut.paths[0].length, 0);
  assert.equal(cut.village[0], undefined);
  assert.deepEqual(cut.paths[1], base.paths[1]);
  assert.deepEqual(M.dispatchMap(S.restore(JSON.stringify(s))), cut);
  console.log(
    "Mill map separated the toll quay and both village routes, tracked the direct bridge and hid a blocked destination",
  );
}

{
  const S = await import("./build/sim.js"),
    F = await import("./build/frost.js");
  // These towns differ only in the chosen farm and quarry lots.

  const C = await import("./build/crossings.js");
  function valley(atSpring, atLedge, playback) {
    let s = F.frostTown();
    // A second-year valley with funds for clearing both banks, but
    // only the single original crossing and no spare group of workers.
    Object.assign(s.frost, {
      year: 2,
      windward: 2,
      windSeed: 124,
      summer: "peace",
    });
    Object.assign(s, { coins: 180, grain: 56, stone: 6, grainTarget: 24 });
    let check = 0,
      orders = [],
      inTransit = false;
    const quarry = atLedge ? C.ledge : { x: 18, z: -66 };
    const farm = atSpring ? C.spring : { x: 0, z: -66 };
    const find = (p) => s.sites.find((h) => S.same(h, p)),
      lot = (p, kind) => ({ x: p.x, z: p.z, kind, vertical: false });
    function send(type, p = {}) {
      const command = type ? { ...p, type, tick: s.tick } : undefined;
      if (command && playback)
        assert.deepEqual(command, playback[orders.length]);
      const next = command && playback ? playback[orders.length] : command;
      if (command) orders.push(command);
      let old = s.tick;
      const msg = S.step(s, next);
      if (msg) throw Error(JSON.stringify({ msg, command, when: s.tick }));
      if (old === s.tick) throw Error("Ended " + s.frost.outcome);
      const carrying = s.workers.some((w) => w.stone && w.x > 0 && w.z < -210);
      if (carrying) inTransit = true;
      if (
        playback &&
        (s.tick % 79 === 0 || command || (carrying && s.tick % 19 === 0))
      ) {
        const raw = JSON.stringify(s);
        s = S.restore(raw);
        assert.equal(JSON.stringify(s), raw);
        check++;
      }
    }
    function until(pred, n = 3300) {
      for (let i = 0; !pred() && i < n; i++) send();
      if (!pred())
        throw Error(
          "time " +
            s.tick +
            " " +
            pred.toString() +
            " " +
            [s.grain, s.coins, s.stone],
        );
    }
    send("winterTrade", { trade: "hold" });
    for (const b of C.banks) {
      const target =
        b === C.banks[0] ? lot(farm, "farm") : lot(quarry, "quarry");
      assert(S.reason(s, target));
      send("clearLand", {
        center: b.center,
        next: s.next,
        revision: s.revision,
      });
      until(() => C.expanded(s, b));
      send("build", { plans: [target] });
    }
    until(() => S.complete(find(farm)) && S.complete(find(quarry)));
    send("villageOven", { id: 12, local: true });
    send("anotherWinter");
    const start = s.tick;
    send("porters", { hands: 2 });
    send("build", {
      plans: F.winterFields(s)
        .filter((h) => !S.same(h, farm) && !F.windbreak(s, h))
        .map(F.wallCell),
    });
    const sample = [];
    let n = 0,
      before = 0;
    while (!s.frost.outcome) {
      if (F.age(s) === 1660) send("winterFair", { to: 2, masons: true });
      else if (F.age(s) === 2600) {
        for (const h of F.winterFields(s)) {
          const wall = F.windbreak(s, h);
          if (wall && wall.hp < S.strength(wall) && !wall.request)
            send("repair", { id: wall.id });
        }
      } else send();
      const output = find(quarry).output;
      if (output !== n) {
        n = output;
        sample.push([s.tick - start, s.stone]);
      }
      if (F.age(s) === F.firstSnow) before = find(farm).output;
    }
    return {
      s,
      inTransit,
      before,
      after: find(farm).output,
      n,
      sample,
      orders,
      check,
    };
  }

  const both = valley(true, true);
  const offSpring = valley(false, true);
  const byHand = valley(true, false);
  const neither = valley(false, false);
  const again = valley(true, true, both.orders);
  assert.deepEqual(again.s, both.s);
  assert(again.check > 90 && again.inTransit);
  assert.equal(both.s.frost.outcome, "spring");
  assert.equal(both.s.frost.fair.served, 8);
  assert.equal(offSpring.s.frost.fair.served, 7);
  assert.equal(byHand.s.frost.fair.served, 9);
  assert.equal(neither.s.frost.outcome, "lost");
  assert.equal(both.s.frost.arches, 4);
  assert(!offSpring.s.frost.arches);
  assert(both.after - both.before > offSpring.after - offSpring.before);
  assert.equal(both.n, 3);
  assert.equal(byHand.n, 2);
  const q = both.s.sites.find((h) => S.same(h, C.ledge));
  assert.equal(S.cutsLeft(both.s, q), 1);
  assert.equal(S.recoveryTicks(q, both.s), 30 * S.hz);
  const over = JSON.parse(JSON.stringify(both.s));
  over.frost.seams.find((h) => S.same(h, C.ledge)).cuts = 5;
  assert.throws(() => S.restore(JSON.stringify(over)));
  assert.equal(S.step(both.s, { type: "summer", tick: both.s.tick }), "");
  assert.equal(S.cutsLeft(both.s, q), 4);
  console.log(
    "Two porters, four siting choices, late slate, spring harvest, arch and loss all matched",
    again.check,
    "restores",
  );
}

{
  const F = await import("./build/frost.js"),
    S = await import("./build/sim.js");
  // Four cart fields. Both northern bakeries. Two windbreaks will
  // fall to the blizzard if the skilled crew stays in the loft.

  function startHarvest(seed = 204) {
    const s = F.frostTown(seed),
      f = s.frost;
    f.year = 3;
    f.windSeed = 2;
    f.windward = 2;
    f.trade = "hold";
    f.hands = 6;
    f.sharing = true;
    f.priority = 2;
    f.roofs = [{ span: 2, work: 170 }];
    s.clearings = [
      { center: 0, work: 180 },
      { center: 18, work: 180 },
    ];
    for (const q of [12, 14]) {
      const h = s.sites.find((h) => h.id === q);
      h.bakery = "ready";
      h.villageOven = true;
    }
    for (const h of F.winterFields(s)) {
      h.cart = true;
      if (!F.windbreak(s, h)) s.sites.push(S.site(s.next++, F.wallCell(h), 0));
      const a = F.windbreak(s, h);
      a.masonry = true;
      a.hp = 3;
    }
    s.grain = 28;
    s.stone = 0;
    s.coins = 120;
    f.homes[1].store = 7;
    f.homes[2].store = 9;
    s.revision++;
    return S.restore(JSON.stringify(s));
  }
  function winter(seed, choices) {
    let s = startHarvest(seed);
    let record = [];
    const send = (type, o = {}) => {
      const c = type ? { tick: s.tick, type, ...o } : undefined;
      if (c) record.push(c);
      const problem = S.step(s, c);
      if (problem) throw Error(problem + JSON.stringify(c));
    };

    while (!s.frost.outcome) {
      const t = F.age(s);
      if (t === 12 && choices.dry) send("grainTarget", { id: 1, target: 48 });
      else if (t === 1700) send("winterFair", { to: 0, masons: true });
      else if ((t === 3290 || t === 3871) && choices.repair)
        send("repair", { id: t === 3290 ? 16 : 21 });
      else send();

      if (s.tick % 198 === 0) {
        s = S.restore(JSON.stringify(s));
      }
    }
    return { s, record };
  }
  const abandoned = winter(204, {}),
    walls = winter(204, { repair: true }),
    loft = winter(204, { dry: true });
  assert.equal(abandoned.s.frost.fair.served, 9);
  assert.equal(abandoned.s.frost.homes[0].misses, 1);
  assert.equal(walls.s.frost.fair.served, 10);
  assert.equal(loft.s.frost.fair.served, 10);
  assert.equal(walls.s.stone + 2, loft.s.stone);
  for (const h of [16, 21]) {
    assert(walls.s.sites[h - 1].hp);
    assert(!loft.s.sites[h - 1].hp);
  }
  const bus = new S.LocalTransport();
  let replay = startHarvest(204);
  const states = new Set();
  let restored = 0;
  while (!replay.frost.outcome) {
    const c = loft.record.find((x) => x.tick === replay.tick);
    if (c) bus.send(c);
    assert.equal(bus.advance(replay), "");
    states.add(F.dryLimit(replay));
    if (replay.tick < 120 || replay.tick % 51 === 0) {
      const raw = JSON.stringify(replay);
      replay = S.restore(raw);
      assert.equal(JSON.stringify(replay), raw);
      restored++;
    }
  }
  assert.deepEqual(replay, loft.s);
  assert(states.has(24) && states.has(48));
  assert.equal(new Set(replay.frost.loft).size, 2);
  for (const corrupt of [
    (q) => q.frost.loft.reverse(),
    (q) => (q.frost.loft[0] = q.frost.loft[1]),
    (q) => (q.frost.loft = []),
    (q) => (q.grainTarget = 24),
    (q) => (q.workers[q.frost.loft[0] - 1].phase = "Idle"),
  ]) {
    const q = structuredClone(replay);
    corrupt(q);
    assert.throws(() => S.restore(JSON.stringify(q)));
  }
  // Cancel both while en route. No teleports or dropped cargo.
  let tests = 0;
  for (let t = 1; t < 79; t += 3) {
    let s = F.frostTown();
    const set = (target) =>
      assert.equal(
        S.step(s, { type: "grainTarget", target, id: 1, tick: s.tick }),
        "",
      );
    set(48);
    while (s.tick < t) S.step(s);
    const crew = s.frost.loft.map((id) => s.workers[id - 1]),
      was = crew.map((w) => [w.x, w.z]);
    if (crew.some((w) => w.x % 5 || w.z % 5)) tests++;
    set(24);
    assert(!s.frost.loft);
    crew.forEach((w, i) =>
      assert(Math.abs(w.x - was[i][0]) + Math.abs(w.z - was[i][1]) <= 2),
    );
    S.restore(JSON.stringify(s));
  }
  assert(tests > 0);
  // Each lot gives a single early crop. Incoming goods finish as usual.
  let s = abandoned.s;
  const issue = (type, c) =>
    assert.equal(
      S.step(s, type ? { tick: s.tick, type, ...c } : undefined),
      "",
    );
  issue("summer");
  issue("grainTarget", { id: 1, target: 48 });
  for (let i = 0; i < 2900; i++) issue();
  const cut = JSON.stringify(s);
  assert(s.frost.stubble?.length === 4);
  const harvests = F.winterFields(s).map((h) => h.output);
  const grain = s.grain;
  for (let i = 0; i < 1300; i++) issue();
  assert.equal(s.grain, grain);
  assert.deepEqual(
    F.winterFields(s).map((h) => h.output),
    harvests,
  );
  assert(grain > 0);
  assert.deepEqual(s.frost.stubble, S.restore(cut).frost.stubble);
  for (const change of [
    (q) => q.frost.stubble[0].cuts++,
    (q) => q.frost.stubble.push(q.frost.stubble[0]),
    (q) => (q.frost.stubble[0].z = 9000),
    (q) => delete q.frost.summer,
  ]) {
    const q = JSON.parse(cut);
    change(q);
    assert.throws(() => S.restore(JSON.stringify(q)));
  }
  issue("anotherWinter");
  assert(!s.frost.stubble);
  assert(F.winterFields(s).every((h) => F.canReap(s, h)));
  assert.equal(F.drying(s), 2);
  issue("grainTarget", { id: 1, target: 24 });
  assert.equal(F.drying(s), 0);
  assert.equal(s.grain, grain);
  console.log(
    "Masons at Oakmoot, loft and repairs, two breaches, fallow summer,",
    restored,
    "restores,",
    tests,
    "mid-step releases",
  );
}

{
  const S = await import("./build/sim.js"),
    F = await import("./build/frost.js");
  let raw,
    samples = 0,
    hits = 0,
    late = 0,
    exact = 0,
    cold = 0;
  const first = F.frostTown(184);
  const orders = new Map([
    [0, { type: "winterTrade", trade: "hold" }],
    [1, { type: "porters", hands: 3 }],
    [
      2,
      {
        type: "build",
        plans: F.winterFields(first)
          .filter((h) => !F.windbreak(first, h))
          .map(F.wallCell),
      },
    ],
    [43, { type: "villageOven", id: 12, local: true }],
    [45, { type: "winterShare", on: true }],
    [1660, { type: "winterFair", to: 2 }],
    [2443, { type: "villageOven", id: 14, local: true }],
    [3243, { type: "cart", id: 5 }],
    [3723, { type: "cart", id: 6 }],
    [4523, { type: "barge" }],
    [6000, { type: "summer" }],
    [6001, { type: "winterTrade", trade: "surplus" }],
    [6501, { type: "anotherWinter" }],
    [6502, { type: "winterTrade", trade: "hold" }],
    [6546, { type: "cart", id: 11 }],
    [8161, { type: "winterFair", to: 1, masons: true }],
    [8464, { type: "barge" }],
    ...[44, 363, 1323, 2923].map((t, i) => [
      t,
      { type: "masonry", id: [16, 21, 22, 23][i] },
    ]),
    ...[2444, 6544, 6545, 6704, 9904, 11024, 11664].map((t, i) => [
      t,
      { type: "repair", id: [23, 16, 21, 22, 16, 21, 23][i] },
    ]),
  ]);
  let shortage;
  function run(policy, reload) {
    let s = raw ? S.restore(raw) : F.frostTown(184);
    const next = [[], [], []];
    while (s.tick < 12501) {
      const t = s.tick;
      if (t === 8144) raw = JSON.stringify(s);
      if (t === 10440 && !policy.to) shortage = JSON.stringify(s);
      const c =
        t === 8144 ? { type: "winterPriority", ...policy } : orders.get(t);
      const baked = s.frost.homes.map((h) => h.baked ?? 0);
      if (reload && !s.frost.summer && t % 17 === 0) {
        for (const i of [1, 2]) {
          const loaf = F.plannedLoaf(s, i);
          if (!loaf) continue;
          const due = F.onTheWay(s, i);
          assert(!due.batch);
          samples++;
          if (F.cold(s)) cold++;
          next[i].push([t, t + loaf.ticks, loaf.amount]);
          if (loaf.ticks > 400 - (F.age(s) % 400)) late++;
        }
      }
      const err = S.step(s, c && { ...c, tick: t });
      if (t === 9904 && !policy.reserve) assert.match(err, /stone/);
      else assert.equal(err, "");
      assert(s.tick > t);
      if (reload) {
        for (const i of [1, 2]) {
          const amount = (s.frost.homes[i].baked ?? 0) - baked[i];
          if (amount > 0) {
            for (const [when, eta, n] of next[i]) {
              assert.equal(n, amount);
              assert.equal(eta, s.tick);
              hits++;
            }
            next[i] = [];
          }
        }
        if (
          c ||
          s.tick % 73 === 0 ||
          (!s.frost.summer && F.age(s) % 400 === 0)
        ) {
          const b = JSON.stringify(s);
          s = S.restore(b);
          assert.equal(JSON.stringify(s), b);
          exact++;
        }
      }
      if (t === 10900) {
        assert.equal(s.frost.homes[1].misses, policy.reserve ? 0 : 1);
        if (!policy.reserve) assert(s.grain >= 12);
        const miss = { n: 6, to: 1, why: "grain" };
        assert.deepEqual(F.lastSupper(s), policy.reserve ? undefined : miss);
        assert.deepEqual(F.lastSupper(S.restore(JSON.stringify(s))), F.lastSupper(s));
        assert.equal(F.lampAt(s.frost.fair, F.fairBells(s), 6), "due");
        const market = F.fairMarket(s, 1).id;
        const wicks = lamps(s).filter((l) => l.site === market && !l.hanging);
        assert.equal(wicks.length, policy.reserve ? 6 : 5);
      }
    }
    assert.equal(s.frost.outcome, "spring");
    assert.equal(s.frost.fair.served, policy.reserve ? 10 : 9);
    assert.equal(F.lastSupper(s), undefined);
    assert.deepEqual(
      [4,5,6].map((i) => F.lampAt(s.frost.fair, F.fairBells(s), i)),
      ["paid", policy.reserve ? "paid" : "lost", "paid"],
    );
    assert.deepEqual(
      s.frost.homes.map((h) => h.misses),
      [0, policy.reserve ? 0 : 1, 0],
    );
    return JSON.stringify(s);
  }
  const reserve = { to: 1, reserve: true };
  const keep = run(reserve, true);
  assert.equal(keep, run(reserve, false));
  const nearMiss = run({ to: 0 }, false);
  const v = S.restore(nearMiss);
  assert.equal(JSON.stringify(v), nearMiss);
  for (const [key, x] of [["n",0],["n",11],["n",4],["to",3],["why","lost"]]) {
    const wrong = JSON.parse(nearMiss);
    wrong.frost.fair.missed[0][key] = x;
    assert.throws(() => S.restore(JSON.stringify(wrong)));
  }
  // A ledger from before the individual bells were recorded.
  delete v.frost.fair.missed;
  for (const entry of v.frost.lanternYears) delete entry.missed;
  assert.equal(S.restore(JSON.stringify(v)).frost.fair.served, 9);
  run({ to: 1 }, false);
  assert.equal(samples, hits);
  assert(samples >= 200 && late > 100 && cold > 100);
  // Two bells to go. One grain left after the first meal, five needed
  // at the next. A farmer in town is closer than the baker at the mill.
  function takeOver(reload) {
    let v = S.restore(shortage);
    assert.equal(F.plannedLoaf(v, 1).ticks, 545);
    const c = { type: "winterPriority", ...reserve, tick: v.tick };
    let before, at;
    while (v.tick < 10901) {
      if (v.tick === 10440) before = v.workers[0].x;
      assert.equal(S.step(v, v.tick === 10440 ? c : undefined), "");
      if (v.tick === 10441) {
        assert.notEqual(before, v.workers[0].x);
        assert.equal(v.workers[0].oven, 12);
      }
      if (v.workers[5].oven && !at) {
        at = v.tick;
        assert(!v.workers[0].oven);
        assert.equal(v.workers[5].oven, 12);
        assert.equal(v.workers.filter((w) => w.oven === 12).length, 1);
        assert(F.plannedLoaf(v, 1).ticks < 10901 - v.tick);
      }
      if (reload && (v.tick < 10455 || v.tick % 19 === 0))
        v = S.restore(JSON.stringify(v));
    }
    assert(at > 10441 && at < 10450);
    assert.equal(v.frost.homes[1].misses, 0);
    assert.equal(v.frost.fair.served, 6);
    return JSON.stringify(v);
  }
  assert.equal(takeOver(true), takeOver(false));
  const w = S.restore(raw);
  const change = (o) => F.winterOrder(w, { type: "winterPriority", ...o });
  for (const c of [
    { to: 0, reserve: true },
    { to: 1, reserve: 2 },
    { to: 2, reserve: false },
  ]) {
    assert.match(change(c), /river/);
    assert.throws(() =>
      S.restore(
        JSON.stringify({
          ...w,
          frost: { ...w.frost, priority: c.to, reserve: c.reserve },
        }),
      ),
    );
  }
  const need = F.winterNeeds(w);
  assert.equal(change(reserve), "");
  assert.equal(F.pantryGoal(w, 1, need[1]), need[1] + F.secondMeal(w, 1));
  assert.equal(change({ to: 2, reserve: true }), "");
  assert.equal(F.pantryGoal(w, 1, need[1]), need[1]);
  assert.equal(change({ to: 0 }), "");
  assert(!("reserve" in w.frost));
  console.log(
    "Keeping two meals in Alderbank fed all ten at the fair instead of nine.",
    hits,
    "oven forecasts,",
    late,
    "after the bell,",
    exact,
    "restores.",
  );
}

{
  const S = await import("./build/sim.js"),
    F = await import("./build/frost.js");
  // A fair invitation and an oven conversion can overlap. The
  // host is unavailable during work, but the market still exists.
  let s = F.frostTown();
  const wall = F.windbreak(s, F.winterFields(s)[0]);
  const sequence = new Map([
    [0, { type: "porters", hands: 3 }],
    [1660, { type: "villageOven", id: 14, local: true }],
    [3292, { type: "repair", id: wall.id }],
  ]);
  while (s.tick < 3293) {
    const t = s.tick,
      c = sequence.get(t);
    const before = F.millBefore(s);
    assert.equal(S.step(s, c && { tick: t, ...c }), "");
    const description = F.millReceipt(s, before);
    switch (t) {
      case 1900:
        assert.match(F.fairReason(s, 2), /Fitting oven · Waiting/);
        break;
      case 2300:
        assert.equal(F.fairReason(s, 2), "Fitting oven · 10%");
        assert.equal(F.fairWork(s, 2).id, 14);
        break;
      case 2370:
        assert.equal(F.fairReason(s, 2), "");
        break;
      case 2399:
        assert.match(description, /3 for supper/);
        break;
      case 2408:
        assert.match(description, /2 to market/);
        break;
      case 2562:
        assert.match(description, /\+3 delivered/);
        break;
      case 3292:
        assert(wall.repair);
        assert.equal(F.frozenReason(s, F.winterFields(s)[0]), "Frozen · Wall under repair");
        assert.equal(description, "Grain · 3 to Alderbank");
        assert.equal(before.grain - s.grain, 3);
        assert.deepEqual(F.onTheWay(s, 0).promised, 0);
    }
  }
  const { banks } = await import("./build/crossings.js");
  const estimate = () => S.approachLabel(S.crossingQuote(s, banks[1]));
  assert.match(estimate(), /^Road [0-9]+ crowns/);
  assert.equal(
    S.step(s, {
      type: "crossing",
      tick: s.tick,
      part: "road",
      x: 16,
      next: s.next,
      revision: s.revision,
    }),
    "",
  );
  assert.equal(estimate(), "Road paved · Bridge 12 crowns + 2 stone");
  s = S.restore(JSON.stringify(s));
  assert.match(estimate(), /Road paved/);
  console.log(
    "Separated market pickups, supper and a porter leaving during a timber repair. Tracked the oven upgrade through the fair window.",
  );
}

{
  const S = await import("./build/sim.js"),
    F = await import("./build/frost.js");
  const M = await import("./build/pony-motion.js");
  const buy = { type: "pony", action: "buy" },
    rest = { type: "pony", action: "rest" };
  let saves = 0,
    frames = 0;
  function gateRun(shut, reload) {
    let s = F.frostTown(712);
    s.frost.year = 2;
    s.frost.hands = 1;
    s.frost.homes[1].store = 0;
    s.coins = 50;
    s.frost.trade = "hold";
    const gate = s.sites.find((h) => h.kind === "gate").id;
    const orders = new Map([
      [0, buy],
      [31, rest],
    ]);
    if (shut) orders.set(94, { type: "toggle", id: gate });
    let eta, returned, loaded, mid;
    const poseCache = new M.PonyMotion();
    let previous;

    while (s.tick < 405) {
      const c = orders.get(s.tick);
      assert.equal(S.step(s, c && { ...c, tick: s.tick }), "");
      const r = s.frost.runs.find((r) => r.pony);
      const w = r && s.workers[r.worker - 1];
      const hand = w && { x: w.x / 5, z: w.z / 5 };
      const leading = r && (w.cargo || r.returning);
      const target = leading ? M.hoofTrack(r, w, hand) : M.hitch;
      const view = poseCache.update(target, s.tick);
      assert.deepEqual(view, poseCache.update(target, s.tick));
      if (leading) {
        assert(Math.hypot(view.x - previous.x, view.z - previous.z) <= 0.396);
        assert(Math.abs(view.angle - previous.angle) <= 0.381);
        assert(Math.hypot(view.x - hand.x, view.z - hand.z) > 0.7);
      }
      previous = view;
      if (s.tick === 1) assert.equal(s.coins, 8);
      if (s.tick === 22) {
        assert.equal(F.onTheWay(s, 0).promised, 7);
        assert.equal(F.onTheWay(s, 1).waiting, 6);
      }
      if (s.tick === 74) {
        assert.equal(w.cargo, 6);
        assert.equal(s.grain, 11);
        assert(!s.frost.pony.working);
        loaded = s.tick;
      }
      if (s.tick === 111) {
        assert(w.cargo === 6);
        assert.equal(!!r.returning, shut);
        eta = s.tick + F.deliveryTime(s, r);
        // Three more from a croft reach the mill in both branches.
        assert.equal(F.onTheWay(s, 0).soon, shut ? 9 : 3);
        assert.equal(F.onTheWay(s, 1).soon, shut ? 0 : 6);
        mid = JSON.stringify(s);
      }
      if (s.tick === eta) {
        assert.equal(s.grain, 17);
        assert.equal(s.frost.homes[1].store, shut ? 0 : 6);
        if (!shut) assert(r.returning && w.cargo === 0);
      }
      if (loaded && !r && !returned) returned = s.tick;
      if (reload) {
        const pose = w && M.hoofTrack(r, w, hand);
        const raw = JSON.stringify(s);
        s = S.restore(raw);
        saves++;
        assert.equal(JSON.stringify(s), raw);
        if (w) {
          const actual = M.hoofTrack(
            s.frost.runs.find((a) => a.pony),
            s.workers[r.worker - 1],
            hand,
          );
          assert.deepEqual(actual, pose);
          assert(Object.values(actual).every(Number.isFinite));
          if (w.cargo || r.returning) {
            frames++;
            assert(Math.hypot(actual.x - hand.x, actual.z - hand.z) < 2.25);
          }
        }
      }
    }
    assert.equal(eta, shut ? 118 : 239);
    assert.equal(returned, shut ? 118 : 402);
    assert.deepEqual(s.frost.pony, {
      working: false,
      trips: 1,
      delivered: shut ? 0 : 6,
    });
    return { end: JSON.stringify(s), mid };
  }
  for (const shut of [true, false]) {
    const a = gateRun(shut, true);
    assert.deepEqual(a, gateRun(shut, false));
    for (const edit of [
      (s, r, w) => delete s.frost.pony,
      (s, r, w) => (s.frost.pony.trips = 0),
      (s, r, w) => (s.frost.pony.delivered = 6),
      (s, r, w) => (r.from = 2),
      (s, r, w) => (r.pony.trail[1].x += 5),
      (s, r, w) => (r.pony.steps = -1),
      (s, r, w) => (w.cargo = 3),
    ]) {
      const b = S.restore(a.mid),
        r = b.frost.runs.find((r) => r.pony);
      edit(b, r, b.workers[r.worker - 1]);
      assert.throws(() => S.restore(JSON.stringify(b)));
    }
  }
  // One oven and one loaded bridge. The pony frees the second porter,
  // but costs a grain every time she leaves the mill.
  function fair(hands, pony, reload = false) {
    let s = F.frostTown(204);
    const f = s.frost;
    f.windSeed = 2;
    f.windward = 2;
    f.year = 3;
    f.trade = "hold";
    f.sharing = true;
    f.roofs = [{ span: 2, work: 170 }];
    const h = s.sites.find((h) => h.id === 12);
    h.bakery = "ready";
    h.villageOven = true;
    for (const farm of F.winterFields(s)) {
      farm.cart = true;
      if (!F.windbreak(s, farm))
        s.sites.push(S.site(s.next++, F.wallCell(farm), 0));
      const a = F.windbreak(s, farm);
      a.masonry = true;
      a.hp = 3;
    }
    s.grain = 24;
    s.stone = 0;
    s.coins = 120;
    f.homes[1].store = 7;
    f.homes[2].store = 9;
    s.revision++;
    const actions = new Map([
      [0, { type: "porters", hands }],
      [1650, { type: "winterFair", to: 2 }],
    ]);
    if (pony) actions.set(2, buy);
    while (!s.frost.outcome && s.tick < 6001) {
      const c = actions.get(s.tick);
      assert.equal(S.step(s, c && { tick: s.tick, ...c }), "");
      if (reload && (c || s.tick % 57 === 0 || s.tick % 400 === 0)) {
        const raw = JSON.stringify(s);
        s = S.restore(raw);
        assert.equal(JSON.stringify(s), raw);
        saves++;
      }
    }
    return s;
  }
  const bare = fair(1, false),
    foot = fair(2, false),
    horse = fair(1, true, true);
  assert.equal(bare.frost.outcome, "lost");
  assert.equal(bare.frost.fair.served, 6);
  for (const s of [foot, horse]) {
    assert.equal(s.frost.outcome, "spring");
    assert.equal(s.frost.fair.served, 9);
  }
  assert.equal(horse.frost.pony.trips, 7);
  assert.equal(horse.frost.pony.delivered, 42);
  assert.equal(foot.coins - horse.coins, F.ponyPrice);
  assert.equal(JSON.stringify(horse), JSON.stringify(fair(1, true)));
  const s = F.frostTown();
  assert.match(F.winterOrder(s, buy), /year two/);
  s.frost.year = 2;
  assert.match(F.winterOrder(s, buy), /crowns/);
  s.coins = F.ponyPrice;
  assert.equal(F.winterOrder(s, buy), "");
  assert.match(F.winterOrder(s, buy), /already/);
  assert.equal(s.coins, 0);
  assert.equal(F.winterOrder(s, rest), "");
  assert.equal(F.winterOrder(s, { type: "pony", action: "work" }), "");
  assert(s.frost.pony.working);
  for (const front of [true, false])
    for (const side of [1, -1])
      for (const pace of [0.45, 1])
        for (let i = 0; i < 128; i++) {
          const u = M.stride(i / 96, front, side, pace, pace);
          const a = M.legAngles(u.forward, 0.89 - u.rise, front);
          assert(Math.abs(a.x - 0.465 * Math.sin(a.lower) - u.forward) < 1e-8);
          assert(
            Math.abs(a.y - 0.465 * Math.cos(a.lower) + 0.89 - u.rise) < 1e-8,
          );
        }
  console.log(
    "Bracken delivered 42 grain in seven trips. Loaded retreat, return and gate closure,",
    saves,
    "restores,",
    frames,
    "matching poses.",
  );
}

{
  const S = await import("./build/sim.js"),
    F = await import("./build/frost.js"),
    { lamps } = await import("./build/lighting.js"),
    { hearths } = await import("./build/houses.js");
  const s = F.frostTown();
  const door = F.villageDoor(s, 1);
  const radii = () =>
    lamps(s)
      .filter((p) => p.site === door.id)
      .map((p) => p.radius);
  const smoke = () =>
    hearths(s)
      .filter((p) => Math.hypot(p.x - door.x, p.z - door.z) < 2)
      .map((p) => p.density);
  const gain = smoke();
  assert(gain.length > 0);
  assert.deepEqual(radii(), [3.35]);
  const cached = lamps(s);
  assert.equal(cached, lamps(s));
  s.frost.homes[1].fire = 1;
  assert.deepEqual(radii(), [1.85]);
  assert.notEqual(cached, lamps(s));
  assert.deepEqual(
    smoke(),
    gain.map((n) => n * (1 / 3)),
  );
  s.frost.homes[1].fire = 0;
  assert.deepEqual(smoke(), []);
  s.frost.homes[1].fire = 3;
  assert.deepEqual(smoke(), gain);
  assert.deepEqual(lamps(s), cached);
  console.log(
    "Cooling village lamps and chimneys respond to missed meals without changing road state.",
  );
}

{
  const S = await import("./build/sim.js"),
    F = await import("./build/frost.js"),
    C = await import("./build/crossings.js"),
    G = await import("./build/flock.js");
  // Play through the first fair. Its proceeds pay for the upper land and the flock.
  function reachSummer(center) {
    let s = F.frostTown();
    const go = (type, opts = {}) => {
      let c = type ? { type, tick: s.tick, ...opts } : undefined;
      let e = S.step(s, c);
      if (e) throw Error([s.tick, e, JSON.stringify(c)]);
    };
    go("winterTrade", { trade: "hold" });
    go("build", {
      plans: F.winterFields(s)
        .filter((h) => !F.windbreak(s, h))
        .map(F.wallCell),
    });
    while (s.tick < 1640) go();
    go("winterFair", { to: 1 });
    while (s.tick < 2550 && !s.frost.outcome) go();
    for (const h of F.winterFields(s)) {
      const w = F.windbreak(s, h);
      if (w?.hp === 1) go("repair", { id: w.id });
    }
    while (!s.frost.outcome) go();
    assert.equal(s.frost.outcome, "spring");
    go("summer");
    go("grainTarget", { id: 1, target: 48 });
    while (
      F.winterFields(s).some((h) => h.ready > s.tick) ||
      s.stone < 3 ||
      s.grain < 16
    ) {
      if (s.tick > 8600)
        throw Error("Waited too long " + [s.tick, s.coins, s.stone, s.grain]);
      go();
    }
    go("clearLand", { center, next: s.next, revision: s.revision });
    while (
      !C.expanded(
        s,
        C.banks.find((b) => b.center === center),
      ) &&
      s.tick < 9600
    )
      go();
    const plot = { x: center, z: -60, kind: "farm", vertical: false },
      wind = F.wallCell(plot);
    const find = (p) => s.sites.find((h) => S.same(p, h));
    go("build", { plans: [plot, wind] });
    while (![find(plot), find(wind)].every(S.complete) && s.tick < 11800) go();
    return s;
  }
  const seed = reachSummer(0);
  const field = F.winterFields(seed).at(-1),
    id = field.id;
  const gate = seed.sites.find((h) => h.kind === "gate").id;
  const wall = F.windbreak(seed, field).id;
  const clone = (s) => S.restore(JSON.stringify(s));
  const check = (s, action, id) =>
    S.step(s, { type: "flock", id, action, tick: s.tick });
  assert(check(clone(seed), "milk", 5));
  const poor = clone(seed);
  poor.coins = G.leasePrice - 1;
  assert(check(poor, "milk", id));
  assert(!poor.frost.flock);
  let restores = 0;
  const run = (replay = false) => {
    let s = clone(seed);
    const orders = [],
      trail = [];
    let seenBlocked = false,
      loaded,
      milk,
      cold,
      fixed;
    const actions = new Map([
      [84, { type: "toggle", id: gate }],
      [238, { type: "flock", id, action: "cheese" }],
      [322, { type: "toggle", id: gate }],
      [666, { type: "flock", id, action: "milk" }],
      [1670, { type: "winterFair", to: 1 }],
      [2410, { type: "weather", id: wall }],
      [2920, { type: "repair", id: wall }],
    ]);
    const step = (c) => {
      if (c) {
        c = { ...c, tick: s.tick };
        orders.push(c);
      }
      const e = S.step(s, c);
      if (e) throw Error([s.tick, JSON.stringify(c), e].join(" "));
      const f = s.frost,
        worker = s.workers[f.flock.worker - 1],
        age = F.age(s);
      if (worker.phase === "Carrying milk") {
        if (worker.x % 5 || worker.z % 5) loaded ??= JSON.stringify(s);
        if (worker.blocked) seenBlocked = true;
      }
      if (f.dairy?.milk) milk ??= JSON.stringify(s);
      if (f.dairy?.bell !== trail.at(-1)?.bell && f.dairy)
        trail.push({ ...f.dairy, at: age });
      if (age === 2850) cold = clone(s);
      if (age === 4300) fixed = clone(s);
      if (
        replay &&
        (age < 720 || age % 37 === 0 || c || age % 400 === 0 || f.outcome)
      ) {
        const raw = JSON.stringify(s);
        s = S.restore(raw);
        assert.equal(JSON.stringify(s), raw);
        restores++;
      }
    };
    step({ type: "flock", id, action: "milk" });
    assert.equal(s.coins, seed.coins - G.leasePrice);
    assert(
      !F.canReap(
        s,
        s.sites.find((h) => h.id === id),
      ),
    );
    step({ type: "anotherWinter" });
    while (!s.frost.outcome) step(actions.get(F.age(s)));
    return { s, orders, trail, seenBlocked, loaded, milk, cold, fixed };
  };
  const a = run();

  const b = run(true);
  assert.deepEqual(a, b);
  assert(a.seenBlocked && a.loaded && a.milk);
  assert(a.trail.length >= 7);
  const dairy = a.trail;
  assert.equal(dairy[0].earned, G.cheesePrice);
  assert(dairy[0].at > 238 && dairy[0].at < 322);
  assert(dairy[1].earned === 2 * G.cheesePrice);
  assert(dairy.every((d, i) => !i || d.bell > dairy[i - 1].bell));
  assert.equal(F.windbreak(a.cold, field).hp, 0);
  assert(G.foldBlocked(a.cold, field));
  assert(F.windbreak(a.fixed, field).hp > 0);
  assert(!G.foldBlocked(a.fixed, field));
  assert(!dairy.some((d) => d.at > 2410 && d.at < 2920));
  assert(dairy.some((d) => d.at > 2920));
  const active = S.restore(a.milk);
  const w = active.frost.flock.worker;
  const goal = F.winterNeeds(active);
  const at = active.frost.dairy.bell;
  assert.equal(goal[1], 1);
  assert.equal(F.winterNeeds(active, at + F.bellEvery)[1], 2);
  // The meal already at the door survives the lease. The unserved pot
  // goes with the sheep, leaving the handler free even between cells.
  for (const raw of [a.loaded, a.milk]) {
    const s = S.restore(raw),
      coins = s.coins;
    assert.equal(check(s, "release", id), "");
    assert.equal(s.coins, coins);
    assert(!s.frost.flock);
    if (s.frost.dairy) assert.equal(F.winterNeeds(s)[1], goal[1]);
    for (let i = 0; i < 60; i++) {
      S.step(s);
      if (i < 5) clone(s);
    }
    assert(!s.workers.some((w) => w.phase === "Carrying milk"));
  }
  const closed = clone(a.cold);
  assert.equal(check(closed, "release", id), "");
  assert(check(closed, "milk", id));
  for (const tweak of [
    (f) => (f.flock.site = 5),
    (f) => (f.flock.worker = f.loft[0]),
    (f) => (f.dairy.bell = at + F.bellEvery),
    (f) => (f.dairy.batches = 100),
    (f) => f.dairy.earned++,
    (f) => delete f.flock,
  ]) {
    const q = clone(active);
    tweak(q.frost);
    assert.throws(() => clone(q));
  }
  const end = clone(a.s);
  assert.equal(S.step(end, { type: "summer", tick: end.tick }), "");
  assert(!end.frost.flock && !end.frost.dairy);
  assert(
    ![
      "To the flock",
      "Tending sheep",
      "Carrying milk",
      "Selling cheese",
    ].includes(end.workers[w - 1].phase),
  );
  clone(end);
  console.log(
    "Milk and cheese replayed through a closed gate, a breached pasture, repairs and " +
      restores +
      " restores",
  );
}

{
  const S = await import("./build/sim.js"),
    F = await import("./build/frost.js");
  const s = F.frostTown();
  const field = F.winterFields(s)[0],
    w = F.windbreak(s, field);
  const take = (s, type) => S.step(s, { type, id: w.id, tick: s.tick });
  assert(!S.canBrace(s, w));
  assert(take(s, "brace"));
  assert.equal(take(s, "masonry"), "");
  for (let i = 0; i < 1700 && !S.complete(w); i++) S.step(s);
  assert(w.masonry && w.hp === 3);
  assert.equal(take(s, "weather"), "");
  assert(!S.canBrace(s, w));
  assert.equal(take(s, "weather"), "");
  assert(S.canBrace(s, w));
  assert(s.stone > 0);
  const raw = JSON.stringify(s);
  const run = (type, load) => {
    let q = S.restore(raw);
    const find = () => q.sites.find((h) => h.id === w.id);
    const stone = q.stone;
    assert.equal(take(q, type), "");
    assert.equal(q.stone, stone - Number(type === "repair"));
    assert.equal(!!find().bracing, type === "brace");
    for (let i = 0; i < 1500 && !S.complete(find()); i++) {
      S.step(q);
      if (load) q = S.restore(JSON.stringify(q));
    }
    assert(S.complete(find()));
    assert(!find().bracing);
    assert.equal(find().hp, type === "brace" ? 2 : 3);
    return JSON.stringify(q);
  };
  for (const type of ["repair", "brace"])
    assert.equal(run(type, true), run(type, false));
  console.log(
    "Timber and stone repairs under identical funded conditions matched saves on every tick.",
  );
}

{
  const S = await import("./build/sim.js"),
    F = await import("./build/frost.js"),
    C = await import("./build/crossings.js"),
    G = await import("./build/flock.js"),
    { dairyForecast } = await import("./build/fold-route.js");
  const s = F.frostTown(2027);
  Object.assign(s.frost, {
    year: 2,
    summer: "peace",
    windSeed: 124,
    windward: 2,
    trade: "hold",
  });
  Object.assign(s, { coins: 140, grain: 56, stone: 6 });
  const send = (s, type, args = {}) => {
    const result = S.step(
      s,
      type ? { type, tick: s.tick, ...args } : undefined,
    );
    if (result) throw Error(result + " " + [type, s.tick]);
  };
  const until = (s, fn, n = 3900) => {
    while (!fn() && n-- > 0) send(s);
    assert(fn());
  };
  send(s, "clearLand", { center: 0, next: s.next, revision: s.revision });
  until(s, () => C.expanded(s, C.banks[0]));
  send(s, "build", { plans: [S.snap(C.spring, "farm")] });
  until(s, () => F.winterFields(s).length === 5);
  for (let i = 0; i < 610; i++) send(s);
  const farm = F.winterFields(s).at(-1);
  const raw = JSON.stringify(s);
  const before = dairyForecast(s, farm);
  assert.equal(JSON.stringify(s), raw);
  assert(before.milk > F.bellEvery && before.lane.ticks < F.bellEvery);
  const lease = (town, mode = "milk") =>
    send(town, "flock", { id: farm.id, action: mode });
  const staff = s.workers.filter((w) => w.home === 10 || w.home === 13);
  assert.equal(staff.length, 4);
  for (const w of staff) {
    const copy = S.restore(raw);
    send(copy, "staff", { id: farm.id, worker: w.id });
    lease(copy);
    assert.equal(copy.frost.flock.worker, w.id);
  }
  const round = (pave, mode = "milk") => {
    let t = S.restore(raw);
    if (pave)
      send(t, "street", {
        next: t.next,
        revision: t.revision,
        pins: before.lane.pins,
      });
    const forecast = dairyForecast(t, farm);
    lease(t, mode);
    for (let i = 0; i < 320; i++) send(t);
    send(t, "anotherWinter");
    send(t, "porters", { hands: 2 });
    let tally = 0,
      work = 0;
    while (!t.frost.outcome) {
      const w = t.workers[t.frost.flock.worker - 1];
      if (w.phase === "Tending sheep") work++;
      send(t);
      if (t.tick % 113 === 0) t = S.restore(JSON.stringify(t));
    }
    if (pave) assert.equal(forecast.milk, before.lane.ticks);
    assert(work > 0);
    return t;
  };
  const dirt = round(false),
    paved = round(true);
  assert.equal(paved.frost.dairy.batches, 15);
  assert(dirt.frost.dairy.batches < 15);
  const copy = (s) => S.restore(JSON.stringify(s));
  // Rebuilding is safe for food, but waiting after a loss cannot
  // create unlimited crowns. The count survives another defeat.
  const failed = copy(dirt);
  assert.equal(failed.frost.outcome, "lost");
  send(failed, "summer");
  send(failed, "winterTrade", { trade: "sell" });
  until(failed, () => F.recoveryTrade(failed) === 0);
  assert.equal(S.marketGrain(failed), 0);
  assert(S.saleGrain(failed) >= 2);
  for (let i = 0; i < 1800; i++) send(failed);
  const balance = failed.coins;
  for (let i = 0; i < 1600; i++) send(failed);
  assert.equal(failed.coins, balance);
  const retry = copy(failed);
  send(retry, "anotherWinter");
  assert.equal(F.recoveryTrade(retry), Infinity);
  send(retry, "porters", { hands: 0 });
  until(retry, () => !!retry.frost.outcome, 6100);
  assert.equal(retry.frost.outcome, "lost");
  send(retry, "summer");
  assert.equal(F.recoveryTrade(copy(retry)), 0);
  retry.frost.recoveryLoads = F.reliefLoads + 1;
  assert.throws(() => copy(retry));
  console.log(
    "All four named croft workers got first choice. Paving advanced milk deliveries from " +
      dirt.frost.dairy.batches +
      " to 15. Rebuilding trade stayed finite across two losses.",
  );
}

{
  // Replay the last two metres at every cottage door and both corners of the gate.
  const M = await import("./build/pony-motion.js");
  let count = 0;
  for (let i = 0; i < 4; i++)
    for (const side of [-1, 0, 1]) {
      const home = { x: 18, z: -48 };
      const orient = (a, b) => ({
        x: 90 + [a, -b, -a, b][i],
        z: -240 + [b, a, -b, -a][i],
      });
      const steps = [];
      for (let a = 32; a >= 10; a--) steps.push(orient(5 * side, a));
      if (side) for (let a = 4; a >= 0; a--) steps.push(orient(side * a, 10));
      const end = steps.length - 1;
      steps.push(...steps.slice(0, -1).reverse());
      const damp = new M.PonyMotion();
      let close = 99,
        min = 99,
        max = 0,
        rear = 99;
      for (let j = 10; j < steps.length; j++) {
        const w = { ...steps[j], path: [steps.at(-1)] };
        const r = {
          returning: j >= end,
          pony: { trail: steps.slice(j - 10, j).reverse(), steps: j },
        };
        const p = { x: w.x / 5, z: w.z / 5 };
        const target = M.hoofTrack(r, w, p, home);
        const motion = damp.update(target, j);
        const axis = orient(0, 1);
        for (const h of [target, motion]) {
          const project = (x, z) =>
            (x - home.x) * (axis.x - 90) + (z - home.z) * (axis.z + 240);
          const nose = project(
            h.x - 1.43 * Math.sin(h.angle),
            h.z + 1.43 * Math.cos(h.angle),
          );
          const lead = Math.hypot(p.x - h.x, p.z - h.z);
          const hip = project(
            h.x + 0.68 * Math.sin(h.angle),
            h.z - 0.68 * Math.cos(h.angle),
          );
          min = Math.min(min, nose);
          rear = Math.min(rear, hip);
          close = Math.min(close, lead);
          max = Math.max(lead, max);
          count++;
        }
      }
      assert(min > 2.1 && rear > 2.1, "Muzzle and hips clear the house");
      assert(close > 0.8 && max < 2.18, "Handler keeps control of the lead");
    }
  console.log(
    "Bracken cleared all four doors from three approaches,",
    count,
    "poses",
  );
}

{
  const S = await import("./build/sim.js"),
    F = await import("./build/frost.js"),
    C = await import("./build/crossings.js"),
    V = await import("./build/banners.js");
  const s = F.frostTown(),
    [west, east] = C.banks;
  const gate = V.signalPost(s, west);
  assert.equal(gate.kind, "gate");
  assert.equal(V.signalPost(s, east).kind, "home");
  gate.open = false;
  assert.equal(V.signalPost(s, west), gate);
  gate.hp = 0;
  assert.equal(V.signalPost(s, west).kind, "home");
  gate.hp = 2;
  assert.equal(V.signalPost(s, west), gate);
  for (const w of s.workers) w.home = 0;
  assert.equal(V.signalPost(s, west), undefined);
  assert.equal(V.signalPost(s, east), undefined);
  console.log(
    "Occupied villages flew their colours on the cottage or gate, keeping closed gates visible and relocating after a breach",
  );
}

{
  const W = await import("./build/wayfarers.js");
  const P = await import("./build/refuge.js");
  const F = await import("./build/frost.js");
  let steps = 0;
  for (const bank of [1, 2])
    for (const k of [-1, 1]) {
      const spot = P.passShelf(bank);
      let prev;
      for (let t = F.firstSnow - 160; t <= F.thaw; t++) {
        const g = W.traveller(bank, k, t);
        if (!g || g.fade >= 1) {
          prev = undefined;
          continue;
        }
        steps++;
        assert(Number.isFinite(g.pose.left.knee + g.pose.right.hip + g.y));
        if (prev) {
          assert(Math.hypot(prev.x - g.x, prev.z - g.z, prev.y - g.y) <= 0.078);
          const a = g.angle - prev.angle;
          assert(Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.21);
        }
        if (t % F.bellEvery === 0) {
          assert.equal(g.sit, 1);
          assert.equal(g.party, (t - F.firstSnow) / F.bellEvery);
          assert.equal(g.x, spot.x + k * 1.24);
          assert.equal(g.y, spot.lift);
          assert.deepEqual(g, W.traveller(bank, k, t));
        }
        prev = g;
      }
    }
  assert(steps > 14000);
  console.log(
    steps,
    "traveller poses checked on both grades through the last meal.",
  );
}
