import { chromium } from "playwright";
import assert from "node:assert/strict";
import { initial, step, complete, restore } from "./build/sim.js";
import { hearths } from "./build/houses.js";
const village = initial();
assert.equal(
  step(village, {
    type: "build",
    tick: 0,
    plans: [
      ...[0, 1, 2, 3].map((paint, i) => ({
        x: (i - 1) * 6,
        z: 6,
        kind: "home",
        paint,
        vertical: false,
        facing: 0,
      })),
      ...[0, -6].map((x) => ({ x, z: 12, kind: "farm", vertical: false })),
    ],
  }),
  "",
);
let before;
for (let i = 0; i < 4000 && village.workers.length < 10; i++) {
  if (village.workers.length === 9 && village.tick % 200 === 140)
    before = JSON.stringify(village);
  step(village);
}
assert.ok(before);
assert.ok(village.sites.every(complete));
assert.equal(village.workers.length, 10);
assert.equal(village.workers[9].home, 6);
assert.equal(hearths(restore(before)).length, 7);
assert.equal(hearths(village).length, 8);
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  const p = await b.newPage({ viewport: { width: 1260, height: 800 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(9500);
  const load = async () => {
    await p.getByText("Choose a building", { exact: false }).waitFor();
    await p.click("#load");
    for (let i = 0; i < 3; i++) await p.click("#light");
    await p.evaluate(async () =>
      Object.assign((await import("./build/engine.js")).cam, {
        x: 3,
        z: 6,
        yaw: -0.16,
        dist: 24,
        pitch: 0.46,
      }),
    );
    await p.waitForTimeout(280);
  };
  const inspect = async (file) => {
    const img = await p.screenshot({
      clip: { x: 78, y: 128, width: 1100, height: 455 },
      type: "jpeg",
      quality: 95,
      ...(process.argv.includes("--shot") ? { path: file + ".jpg" } : {}),
    });
    return p.evaluate(async (data) => {
      const picture = await createImageBitmap(
        await (await fetch("data:image/jpeg;base64," + data)).blob(),
      );
      const ctx = new OffscreenCanvas(picture.width, picture.height).getContext(
        "2d",
      );
      ctx.drawImage(picture, 0, 0);
      const pixels = ctx.getImageData(798, 239, 96, 98).data;
      let warm = 0;
      for (let i = 0; i < pixels.length; i += 4)
        if (pixels[i] > 225 && pixels[i + 1] > 145 && pixels[i + 2] < 137)
          warm++;
      return warm;
    }, img.toString("base64"));
  };
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await p.evaluate((raw) => (localStorage["oakmoot.v2"] = raw), before);
  await load();
  const cold = await inspect("vacant");
  await p.click("#speed");
  await p.click("#speed");
  await p.locator("#stores").filter({ hasText: "10 workers" }).waitFor();
  const moved = await inspect("occupied");
  await p.click("#save");
  const saved = restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
  assert.equal(saved.workers[9].home, 6);
  await p.reload();
  await load();
  const restored = await inspect("residents");
  console.log({ cold, moved, restored });
  assert.ok(moved > cold + 90 && restored > cold + 90);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
