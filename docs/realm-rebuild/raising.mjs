import assert from "node:assert/strict";
import { chromium } from "playwright";
import { restore, initial, step, complete } from "./build/sim.js";
// Stagger the three ordinary orders to compensate for distance from the mill.
function row() {
  const s = initial();
  for (let i = 0; i < 3; i++) {
    while (s.tick < [0, 36, 49][i]) step(s);
    assert.equal(
      step(s, {
        type: "build",
        tick: s.tick,
        plans: [
          {
            kind: "home",
            x: 6 - i * 6,
            z: 12,
            vertical: false,
            paint: [1, 2, 3][i],
            facing: 2,
          },
        ],
      }),
      "",
    );
  }
  while (s.tick < 97) step(s);
  return s;
}
const film = process.argv.includes("--film"),
  shot = process.argv.includes("--shot");
const size = { width: 1280, height: 800 };
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  const p = await b.newPage({
    viewport: size,
    hasTouch: true,
    ...(film ? { recordVideo: { dir: "node_modules", size } } : {}),
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(14000);
  const hit = (id) => p.tap("#" + id);
  const status = (text) =>
    p.locator("#status").filter({ hasText: text }).waitFor();
  const save = async () => {
    await hit("save");
    return restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
  };
  const glide = async (goal, duration) =>
    p.evaluate(
      async ({ goal, duration }) => {
        const { cam } = await import("./build/engine.js");
        const start = { ...cam },
          t0 = performance.now();
        let f = 0;
        while (f < 1) {
          const time = await new Promise(requestAnimationFrame);
          f = Math.min(1, Math.max(0, (time - t0) / duration));
          for (const k of Object.keys(goal))
            cam[k] = start[k] + (goal[k] - start[k]) * f * f * (3 - 2 * f);
        }
      },
      { goal, duration },
    );
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await status("Choose a building");

  const replay = row();
  await p.evaluate((raw) => {
    localStorage["oakmoot.v2"] = raw;
  }, JSON.stringify(replay));
  await hit("load");
  await p.evaluate(async () =>
    Object.assign((await import("./build/engine.js")).cam, {
      x: -4,
      z: 3,
      yaw: 2.79,
      dist: 26,
      pitch: 0.81,
    }),
  );
  await glide({ x: 0, z: 11.84, yaw: 3.21, dist: 18.8, pitch: 0.548 }, 6660);
  const mid = await save();
  const advance = (s) => {
    while (replay.tick < s.tick) step(replay);
    assert.deepEqual(replay, s);
  };
  advance(mid);
  assert.equal(mid.workers.filter((w) => w.phase === "Building").length, 3);
  const wait = Math.max(0, (244 - mid.tick) * 50 - 90);
  await p.waitForTimeout(wait);
  if (shot)
    await p.screenshot({
      path: "raising.jpg",
      quality: 94,
      clip: { x: 80, y: 118, width: 1120, height: 497 },
    });
  await glide({ yaw: 3.05, dist: 19.96, pitch: 0.51 }, 2450);
  const final = await save();
  advance(final);
  assert.ok(final.sites.every(complete));
  assert.equal(final.sites.length, 5);
  assert.deepEqual(errors, []);
  console.log(
    "Three builders, mid-construction save and completed street matched replay",
    mid.tick,
    mid.sites.slice(2).map((h) => h.work),
    final.tick,
  );
  if (film) {
    await p.waitForTimeout(600);
    const video = p.video();
    await p.close();
    await video.saveAs("raising.webm");
    await video.delete();
  }
} finally {
  await b.close();
}
