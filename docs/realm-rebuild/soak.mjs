import { threeGates } from "./three-gates.mjs";
import { restore, step, complete, gateCrew } from "./build/sim.js";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
// Play one hour at 20 Hz. One town never reloads. The other takes a
// fresh snapshot at intervals deliberately out of phase with the cycle.
// Compare the complete serialized states, including each current path.
const base = threeGates(),
  serialize = (s) => JSON.stringify(s),
  a = restore(serialize(base));
let b = restore(serialize(base)),
  saves = 0,
  events = 0,
  breaches = 0,
  repairs = 0;
const hash = (s) =>
  createHash("sha256")
    .update(serialize(restore(serialize(s))))
    .digest("hex");
for (let i = 0; i < 72000; i++) {
  const slot = i % 2400,
    h = a.sites[13];
  let cmd;
  if (slot === 230 || slot === 1440) {
    const g = a.sites[2];
    cmd = {
      type: g.closing
        ? "keepOpen"
        : g.open && gateCrew(a, g).length
          ? "closeWhenClear"
          : "toggle",
      id: 3,
    };
  }
  if ((slot === 400 || slot === 540) && h.hp && complete(h))
    cmd = { type: "weather", id: 14 };
  if (slot === 860 && h.hp === 0 && complete(h))
    cmd = { type: "repair", id: 14 };
  if (slot === 1550)
    cmd = { type: "banner", banner: i % 4800 > 2399 ? "Sun" : "Heron", id: 24 };
  if (cmd) {
    cmd.tick = a.tick;
    events++;
  }
  const before = h.hp,
    err = step(a, cmd),
    other = step(b, cmd && JSON.parse(JSON.stringify(cmd)));
  assert.equal(err, other);
  if (err) throw Error(i + " " + err);
  if (before && !h.hp) breaches++;
  if (!before && h.hp) repairs++;
  if (i % 227 === 0) {
    b = restore(serialize(b));
    saves++;
  }
  if ((i + 1) % 2400 === 0) assert.equal(hash(a), hash(b));
}
assert.equal(events, 180);
assert.equal(breaches, 30);
assert.equal(repairs, 30);
assert.equal(saves, 318);
assert.equal(a.workers.length, 16);
assert.ok(a.coins > base.coins);
console.log({
  ticks: a.tick - base.tick,
  events,
  saves,
  breaches,
  repairs,
  workers: a.workers.length,
  sites: a.sites.length,
  earned: a.coins - base.coins,
  finalHash: hash(a),
});
