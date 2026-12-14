import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-gpu"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 1344, height: 840 },
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const tap = (id) => p.tap("#" + id);
  const save = async () => {
    await tap("save");
    return await p.evaluate(() => JSON.parse(localStorage["oakmoot.v2"]));
  };
  const ready = () =>
    p.getByText("Choose a building", { exact: false }).waitFor();
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await ready();
  for (const id of ["speed", "speed", "map", "wood", "place"]) await tap(id);
  await ready();
  await p.touchscreen.tap(672, 306);
  await p.getByText(/Woodyard · 3\/4/).waitFor({ timeout: 9000 });
  assert.equal((await save()).sites[2].stock, 3);
  await p.reload();
  await ready();
  await tap("load");
  await p.getByText("Vale restored").waitFor();
  await tap("map");
  await p.touchscreen.tap(672, 306);
  await p.getByText(/Woodyard · 3\/4/).waitFor({ timeout: 6000 });
  if (process.argv.includes("--shot")) {
    await p.evaluate(async () =>
      Object.assign((await import("./build/engine.js")).cam, {
        dist: 10.8,
        x: 0,
        z: 0,
        pitch: 0.42,
        yaw: -0.54,
      }),
    );
    await p.waitForTimeout(400);
    await p.screenshot({ path: "woodyard.jpg", quality: 93 });
  }
  await tap("cancel");
  await tap("map");
  await tap("wall");
  await p.touchscreen.tap(569, 354);
  await tap("more");
  await tap("more");
  await tap("place");
  const loads = await save();
  assert.equal(loads.sites.length, 6);
  assert.equal(
    loads.workers.filter((w) => w.source === 3 || w.timber).length,
    3,
  );
  for (const id of ["speed", "speed"]) await tap(id);
  await ready();
  const built = await save();
  assert.ok(built.sites.every((h) => h.work === 60));
  assert.equal(built.sites[2].stock, 0);
  assert.deepEqual(errors, []);
  console.log(
    "Woodyard harvested, saved, restored and supplied a connected three-section wall",
  );
} finally {
  await browser.close();
}
