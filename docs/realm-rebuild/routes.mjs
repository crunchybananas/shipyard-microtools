import { chromium } from "playwright";
import { benchmark } from "./expansion.mjs";
import { step, restore } from "./build/sim.js";
import assert from "node:assert/strict";

// Isolate path cost when the whole town reconsiders trips on one tick.
// A stress fixture, not a playthrough. Give each villager an active job.
function crowded() {
  const s = benchmark(true).state;
  const plans = [];
  for (const z of [3, 9, 15])
    for (const x of [-18, -12, -6, 0, 6, 12, 18])
      plans.push({
        kind: x === 0 || x === -12 ? "gate" : "wall",
        vertical: false,
        x,
        z,
      });
  assert.equal(step(s, { type: "build", plans, tick: s.tick }), "");
  const sites = s.sites.slice(-plans.length);
  for (const [i, w] of s.workers.entries()) {
    const h = sites[i];
    h.work = 29;
    Object.assign(w, {
      phase: "Building",
      job: h.id,
      x: h.x * 5,
      z: (h.z - 1) * 5,
      source: 0,
      path: [],
      timber: 0,
      stone: 0,
      cargo: 0,
      payment: 0,
      time: 0,
      blocked: false,
      revision: -1,
    });
  }
  return restore(JSON.stringify(s));
}
async function measure(town) {
  const { crewRoute, route } = await import("./build/sim.js");
  const from = { x: -6, z: -4 };
  const goals = town.workers.map((_, i) => [{ x: 20 - i, z: 20 }]);
  const times = { normal: [], busy: [] };
  for (let i = 0; i < 64; i++) {
    await new Promise(requestAnimationFrame);
    for (const key of i % 2 ? ["normal", "busy"] : ["busy", "normal"]) {
      const fn = key === "normal" ? route : crewRoute;
      const start = performance.now();
      for (const end of goals) {
        const path = fn(town, from, end);
        if (!path?.length) throw Error("No path");
      }
      if (i > 3) times[key].push(performance.now() - start);
    }
  }
  for (const key of ["normal", "busy"]) {
    const t = times[key].sort((a, b) => a - b);
    times[key] = {
      medianMs: +t[30].toFixed(2),
      p95Ms: +t[57].toFixed(2),
      maxMs: +t[59].toFixed(2),
    };
  }
  return times;
}
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await p.waitForFunction(() => !document.querySelector("#arrival"));
  console.log(
    "60 batches of 16 route searches",
    await p.evaluate(measure, crowded()),
  );
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
