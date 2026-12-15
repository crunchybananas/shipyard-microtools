// Exhaustively enumerate simple boundaries in a three-by-three block.
// Shared sides cancel. Ignore islands, holes and self-touching outlines.
import assert from "node:assert/strict";
import {
  initial,
  complete,
  step,
  restore,
  route,
  accessLoss,
} from "./build/sim.js";
import { Trace, commission, closed } from "./build/trace.js";
function corners(mask) {
  const sides = new Map();
  for (let k = 0; k < 9; k++) {
    if (!(mask & (1 << k))) continue;
    const a = (k % 3) + Math.floor(k / 3) * 4;
    const outline = [a, a + 1, a + 5, a + 4, a];
    for (let i = 0; i < 4; i++) {
      const from = outline[i],
        to = outline[i + 1];
      if (!sides.delete(to * 16 + from)) sides.set(from * 16 + to, [from, to]);
    }
  }
  const links = new Map(sides.values());
  if (links.size !== sides.size) return;
  const first = links.keys().next().value;
  const path = [first];
  while (links.size) {
    const last = path.at(-1);
    if (!links.has(last)) return;
    path.push(links.get(last));
    links.delete(last);
  }
  return path.map((n) => ({
    x: (n % 4) * 6 - 9,
    z: Math.floor(n / 4) * 6 - 9,
  }));
}
let tested = 0,
  turns = 0;
for (let mask = 1; mask < 512; mask++) {
  const path = corners(mask);
  if (!path) continue;
  const trace = new Trace();
  let s = initial();
  for (const point of path) assert.equal(trace.tap(s, point), "");
  assert.ok(closed(trace.draft));
  const plans = commission(trace.draft);
  assert.equal(plans.length, path.length - 1);
  assert.equal(plans[0].kind, "gate");
  assert.deepEqual(accessLoss(s, plans), { lots: 0, bridge: false });
  assert.equal(step(s, { type: "build", tick: s.tick, plans }), "");
  while (s.tick < 3000 && s.sites.some((h) => !complete(h))) {
    step(s);
    if (s.tick === 300) s = restore(JSON.stringify(s));
  }
  assert.ok(s.sites.every(complete), "Stalled perimeter " + mask);
  const { x, z, vertical, id } = s.sites[2];
  const at = (k) => ({ x: x + (vertical ? k : 0), z: z + (vertical ? 0 : k) });
  const crossing = () => route(s, at(1), [at(-1)]);
  assert.equal(crossing().length, 2);
  assert.equal(step(s, { type: "toggle", tick: s.tick, id }), "");
  assert.equal(crossing(), null);
  assert.equal(step(s, { type: "toggle", tick: s.tick, id }), "");
  assert.equal(crossing().length, 2);
  tested++;
  turns += s.tick;
}
assert.equal(tested, 213);
console.log({ tested, turns });
