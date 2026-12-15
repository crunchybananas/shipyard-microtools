import assert from "node:assert/strict";
import { chromium } from "playwright";
import { restore } from "./build/sim.js";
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
  await hit("quarry");
  await p.waitForTimeout(380);
  await hit("rotate");
  await p.waitForTimeout(400);
  await hit("place");
  await hit("speed");
  const pt = await p.evaluate(async () =>
    (await import("./build/engine.js")).groundProjector()(0, 0),
  );
  await p.touchscreen.tap(pt.x, pt.y);
  await glide({ x: -0.56, z: 0.52, yaw: -1.04, dist: 10.3, pitch: 0.36 }, 2000);
  await status("Quarry · To the quarry");
  await hit("speed");
  await hit("speed");
  await status("Lifting block");
  await glide({ yaw: -1.193, dist: 9.14 }, 995);
  if (shot) await p.screenshot({ path: "lifting.jpg", quality: 94 });
  const mid = await save();
  assert.ok(mid.sites[2].vertical);
  assert.equal(mid.sites[2].output, 0);
  const w = mid.workers.find((w) => w.phase === "Cutting stone");
  assert.ok(w);
  assert.equal(w.x, -5);
  assert.equal(w.z, 10);
  await glide({ x: -1, z: 1.47, dist: 6.164, yaw: -1.398, pitch: 0.289 }, 1130);
  if (shot) await p.screenshot({ path: "handoff-stone.jpg", quality: 94 });
  await hit("stores");
  await p.getByRole("button", { name: "Follow " + w.name }).tap();
  await status("Hauling stone");
  await status("Idle");
  const finished = await save();
  assert.equal(finished.stone, 1);
  assert.equal(finished.sites[2].output, 1);
  assert.deepEqual(errors, []);
  console.log(
    w.name,
    "cut, raised and delivered stone",
    mid.tick,
    finished.tick,
  );
  if (film) {
    await p.waitForTimeout(600);
    const video = p.video();
    await p.close();
    await video.saveAs("lifting.webm");
    await video.delete();
  }
} finally {
  await b.close();
}
