import { initial, step, route, enclosure, complete } from "./build/sim.js";
let count = 0,
  failed = [],
  crossings = 0,
  blocked = [],
  totalticks = 0;
for (let x = -18; x <= 18; x += 6)
  for (let z = -6; z <= 18; z += 6)
    for (let X = x; X <= 18; X += 6)
      for (let Z = z; Z <= 18; Z += 6) {
        const s = initial();
        let plans = enclosure(s, { x, z }, { x: X, z: Z }).plans;
        step(s, { type: "build", tick: s.tick, plans });
        while (s.tick < 4500 && s.sites.some((h) => !complete(h))) step(s);
        count++;
        totalticks += s.tick;
        if (s.sites.some((h) => !complete(h))) failed.push([x, z, X, Z]);
        const e = step(s, { type: "cross", id: 3, tick: s.tick });
        if (e) {
          blocked.push([x, z, X, Z, e]);
          continue;
        }
        const end = s.tick + 750;
        while (s.tick < end && s.workers.some((w) => w.job)) step(s);
        if (s.tick === end) blocked.push([x, z, X, Z, "timeout"]);
        else crossings++;
      }
console.log({
  count,
  totalticks,
  crossings,
  blocked: blocked.length,
  failed: failed.length,
});
if (failed.length || blocked.length || crossings !== 420)
  throw Error("Invalid enclosure " + JSON.stringify([failed[0], blocked[0]]));
