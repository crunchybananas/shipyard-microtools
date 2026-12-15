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
  await tap("speed");
  const camera = async (x, z, yaw, dist, pitch) =>
    p.evaluate(
      async (view) =>
        Object.assign((await import("./build/engine.js")).cam, view),
      { x, z, yaw, dist, pitch },
    );
  await camera(1, -0.89, 0.28, 3.8, 0.32);
  await p.getByText(/Binding 2\/3/).waitFor({ timeout: 15500 });
  const inProgress = await save();
  const cutter = inProgress.workers.find((w) => w.phase === "Cutting poles");
  assert.ok(cutter && cutter.time >= 15 && cutter.time < 50);
  assert.equal(inProgress.sites[2].stock, 0);
  if (process.argv.includes("--shot"))
    await p.screenshot({
      path: "sawyer.jpg",
      clip: { x: 260, y: 134, width: 824, height: 490 },
      quality: 93,
    });
  await p.reload();
  await ready();
  await tap("load");
  const resumed = await save();
  assert.ok(
    resumed.workers.find((w) => w.id === cutter.id).time >= cutter.time,
  );
  await tap("map");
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
    await tap("speed");
    await tap("speed");
    const readyTick = (await save()).sites[2].ready;
    for (let i = 0; i < 21; i++) {
      if ((await save()).tick >= readyTick) break;
      await p.waitForTimeout(250);
    }
    await tap("speed");
    assert.ok((await save()).tick >= readyTick);
    await p.getByText(/Woodyard · 3\/4/).waitFor();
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
  const yard = built.sites[2];
  assert.equal(yard.output - yard.stock, 3);
  assert.equal(yard.output, process.argv.includes("--shot") ? 6 : 3);
  assert.deepEqual(errors, []);
  console.log(
    "Woodyard reloaded mid-cut, harvested, saved, restored and supplied a connected three-section wall",
  );
} finally {
  await browser.close();
}
