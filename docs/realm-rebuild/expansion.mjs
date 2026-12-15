import { initial, step, complete, guild, restore } from "./build/sim.js";
import { Layout } from "./build/layout.js";
import assert from "node:assert/strict";
export function valley() {
  const s = initial(185),
    layout = new Layout();
  const add = (kind, x, z) => {
    const row = z / 6 + 1,
      col = x / 6 + 3;
    const facing =
      Math.abs(x) > Math.abs(z - 6) ? (x > 0 ? 1 : 3) : z > 6 ? 2 : 0;
    const paint =
      (col + row * 2 + Math.floor(col / 3) + Math.floor(row / 2)) % 4;
    assert.equal(layout.tap(s, { x, z }, kind, paint, facing), "");
  };
  add("hall", 0, 0);
  for (const [x, z] of [
    [-6, 6],
    [6, 6],
    [12, 6],
    [-12, 6],
    [-12, -6],
    [0, -6],
  ])
    add("farm", x, z);
  add("market", 0, 6);
  add("wood", -12, 0);
  add("quarry", 12, 0);
  for (let x = -18; x <= 18; x += 6)
    for (let z = -6; z <= 18; z += 6) {
      if (
        ![...s.sites, ...layout.draft.lots].some((h) => h.x === x && h.z === z)
      )
        add("home", x, z);
    }
  layout.surround();
  assert.equal(step(s, { tick: 0, type: "build", plans: layout.plans(s) }), "");
  return s;
}
export function benchmark(grow = false, reload = false) {
  let s = valley(),
    growth = false,
    times = {},
    timber = 0,
    food = 0,
    finished = 0;
  while (s.tick < 10000) {
    if (!growth && guild(s)) {
      growth = true;
      if (grow)
        assert.equal(
          step(s, { tick: s.tick, type: "growth", id: guild(s).id }),
          "",
        );
      else step(s);
    } else step(s);
    if (reload && s.tick % 100 === 0) s = restore(JSON.stringify(s));
    if (!times[s.workers.length]) times[s.workers.length] = s.tick;
    if (!timber && s.sites.some((h) => h.kind === "wood" && h.output))
      timber = s.tick;
    if (!food && s.sites.some((h) => h.kind === "farm" && h.output))
      food = s.tick;
    if (!finished && s.sites.every(complete)) finished = s.tick;
    if (finished && timber && food && s.workers.length === 16) break;
  }
  return { times, timber, food, finished, state: s };
}
