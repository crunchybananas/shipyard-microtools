import { plazaTown } from "./commons.mjs";
import { step } from "./build/sim.js";
import { steer, reaping, standing, Crowd, room } from "./build/crowd.js";
import { Wheels, pullAngle } from "./build/cart.js";
import assert from "node:assert/strict";
import { avenueTown } from "./avenue-town.mjs";
const avenue = process.argv.includes("--avenue");
import { millRush } from "./mill-yard.mjs";
const rush = process.argv.includes("--mill");
const s = rush ? millRush() : avenue ? avenueTown(true) : plazaTown(true);
if (!avenue && !rush)
  for (const h of s.sites.filter((h) => h.kind === "farm"))
    assert.equal(step(s, { type: "cart", tick: s.tick, id: h.id }), "");
const plain = { ...s, tracks: {} };
const control = process.argv.includes("--control");
const wheels = new Wheels(),
  crowd = new Crowd();
const angles = new Map();
const stats = () => ({
  carts: 0,
  people: 0,
  drivers: 0,
  pairs: 0,
  wall: 0,
  collisions: 0,
});
const yard = stats();
const goals = stats(),
  animated = stats();
function measure(points, counts) {
  const beds = [];
  for (const [i, w] of s.workers.entries()) {
    if (!w.cart) continue;
    const farm = s.sites.find((h) => h.id === w.job);
    const target =
      pullAngle(w) ??
      reaping(s, w)?.angle ??
      (farm
        ? Math.atan2(points[i].x - farm.x, farm.z - points[i].z)
        : (angles.get(i) ?? 0));
    const last = angles.get(i) ?? target;
    const turned =
      counts === goals
        ? target
        : last +
          0.32 * Math.atan2(Math.sin(target - last), Math.cos(target - last));
    const angle =
      points[i].bearing ??
      (w.phase === "Harvesting"
        ? turned
        : steer(s, points[i].x, points[i].z, turned, last));
    if (counts === animated) angles.set(i, angle);
    const cart = wheels.pose(w, points[i], angle, s.tick / 20, farm);
    counts.carts++;
    const local =
      counts === animated && Math.hypot(cart.x + 6, cart.z + 4) < 3.8;
    if (local) yard.carts++;
    if (!room(s, cart.x, cart.z)) counts.wall++;
    for (const [j, p] of points.entries())
      if (j !== i && Math.hypot(p.x - cart.x, p.z - cart.z) < 0.57) {
        const k = s.workers[j].cart ? "drivers" : "people";
        counts[k]++;
        if (local) yard[k]++;
      }
    for (const other of beds)
      if (Math.hypot(cart.x - other.x, cart.z - other.z) < 0.81) {
        counts.pairs++;
        if (local) yard.pairs++;
      }
    beds.push(cart);
  }
  for (let i = 0; i < points.length; i++)
    for (let j = 0; j < i; j++)
      if (
        Math.hypot(points[i].x - points[j].x, points[i].z - points[j].z) < 0.4
      ) {
        counts.collisions++;
        if (
          counts === animated &&
          Math.hypot(points[i].x + 6, points[i].z + 4) < 3.8
        )
          yard.collisions++;
      }
}
const fast = process.argv.includes("--fast");
for (let i = 0; i < 5000; i++) {
  step(s);
  plain.tick = s.tick;
  measure(standing(s), goals);
  if (fast && i % 2 === 0) continue;
  for (let j = 0; j < (fast ? 1 : 3); j++)
    measure(crowd.update(control ? plain : s, 1000 / 60, j / 3), animated);
}
console.log({ goals, animated, yard });
if (rush) {
  assert.ok(animated.carts > (fast ? 24000 : 145000));
  assert.equal(animated.wall, 0);
  assert.ok(
    yard.people < (fast ? 72 : 300) &&
      yard.drivers < (fast ? 90 : 300) &&
      yard.pairs < (fast ? 130 : 350) &&
      yard.collisions < (fast ? 42 : 180),
  );
} else {
  // Geometric proxy at 60 Hz, independent of Chrome frame pacing.
  assert.ok(animated.carts > 30000);
  assert.ok(
    animated.people < 410 && animated.drivers < 110 && animated.pairs < 130,
  );
  assert.ok(animated.wall < 100 && animated.collisions < 480);
}
