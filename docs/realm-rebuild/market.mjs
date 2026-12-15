import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  const p = await b.newPage({
    viewport: { width: 1280, height: 800 },
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(9000);
  const hit = (id) => p.tap("#" + id);
  const ready = () =>
    p.getByText("Choose a building", { exact: false }).waitFor();
  const aim = async () => {
    await p.evaluate(async () =>
      Object.assign((await import("./build/engine.js")).cam, {
        x: 0,
        z: 6,
        yaw: -0.46,
        pitch: 0.19,
        dist: 10.65,
      }),
    );
    await p.waitForTimeout(300);
  };
  const shot = async (name) => {
    if (process.argv.includes("--shot"))
      await p.screenshot({ path: name + ".jpg", quality: 94 });
  };
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await ready();
  await p.evaluate(async () => {
    const { initial, step, complete } = await import("./build/sim.js");
    const s = initial();
    step(s, {
      type: "build",
      tick: 0,
      plans: [{ kind: "market", x: 0, z: 6, vertical: false }],
    });
    while (!complete(s.sites[2]) && s.tick < 900) step(s);
    localStorage["oakmoot.v2"] = JSON.stringify(s);
  });
  await hit("load");
  await aim();
  await p.touchscreen.tap(640, 409);
  await hit("tradeRoute");
  await p.getByText("Trade locally", { exact: true }).waitFor();
  await hit("save");
  const exporting = () =>
    p.evaluate(() => JSON.parse(localStorage["oakmoot.v2"]).sites[2].exporting);
  assert.equal(await exporting(), true);
  await p.reload();
  await ready();
  await hit("load");
  await aim();
  await ready();
  await shot("market");
  await hit("light");
  await hit("light");
  await ready();
  await shot("market-dusk");
  // This ray passes through the cloth over a metre above the canvas ridge.
  await p.touchscreen.tap(562, 144);
  await p.getByText("Trade locally", { exact: true }).waitFor();
  await hit("tradeRoute");
  await p.getByText("Export", { exact: true }).waitFor();
  await hit("save");
  assert.equal(await exporting(), false);
  assert.deepEqual(errors, []);
  console.log(
    "Selected the river pennant after restoring and switched to local sales",
  );
} finally {
  await b.close();
}
