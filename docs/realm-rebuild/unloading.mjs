import { chromium } from "playwright";
import { step, restore, unloading } from "./build/sim.js";
import { receiving } from "./mill-yard.mjs";
import assert from "node:assert/strict";
const { start, busy } = receiving();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-gpu"],
});
try {
  const size = { width: 1280, height: 800 },
    film = process.argv.includes("--film");
  const p = await browser.newPage({
    viewport: size,
    ...(film ? { recordVideo: { dir: "node_modules", size } } : {}),
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(12000);
  const aim = async (x, z, yaw, dist, pitch) =>
    p.evaluate(
      async (view) =>
        Object.assign((await import("./build/engine.js")).cam, view),
      { x, z, yaw, dist, pitch },
    );
  const boot = () =>
    p.waitForFunction(() => !document.querySelector("#arrival"));
  const save = async () =>
    restore(
      await p.evaluate(() => {
        document.querySelector("#save").click();
        return localStorage["oakmoot.v2"];
      }),
    );
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await boot();
  await p.evaluate(
    (raw) => (localStorage["oakmoot.v2"] = raw),
    JSON.stringify(start),
  );
  await p.click("#load");
  await p.click("#light");
  await aim(-3, 1, 0.57, 29, 0.77);
  await p.waitForTimeout(2260);
  await aim(-6, -2, -0.42, 14, 0.65);
  await p.waitForTimeout(1970);
  await aim(-6, -3.6, -0.26, 9.2, 0.5);
  const before = await save();
  await p.waitForTimeout(Math.max(0, (busy.tick - before.tick) * 50 + 9));
  const mid = await save();
  assert.equal(
    mid.workers.filter(unloading).length,
    3,
    "Missed joint lift at tick " + mid.tick,
  );
  if (process.argv.includes("--shot"))
    await p.screenshot({ path: "three-bays.jpg", quality: 94 });
  await p.waitForTimeout(1150);
  await p.reload();
  await boot();
  await p.evaluate(async () => {
    document.querySelector("#light").click();
    document.querySelector("#load").click();
    Object.assign((await import("./build/engine.js")).cam, {
      x: -6,
      z: -3.6,
      yaw: -0.26,
      dist: 9.2,
      pitch: 0.5,
    });
  });
  await p.waitForTimeout(1640);
  await aim(-4, 3, 0.45, 19, 0.65);
  await p.waitForTimeout(1940);
  const after = await save();
  const grain = (s) =>
    s.sites.filter((h) => h.kind === "farm").reduce((n, h) => n + h.output, 0);
  const delivered = grain(after) - grain(mid);
  assert.ok(delivered >= 18);
  while (start.tick < mid.tick) step(start);
  assert.deepEqual(start, mid);
  while (mid.tick < after.tick) step(mid);
  assert.deepEqual(mid, after);
  assert.deepEqual(errors, []);
  console.log(
    "Three simultaneous deliveries saved",
    start.tick,
    "restored",
    after.tick,
    "grain delivered",
    delivered,
  );
  const video = p.video();
  await p.close();
  if (film) {
    await video.saveAs("unloading.webm");
    await video.delete();
  }
} finally {
  await browser.close();
}
