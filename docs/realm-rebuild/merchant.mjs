import assert from "node:assert/strict";
import { chromium } from "playwright";
import { restore, step } from "./build/sim.js";
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
const film = process.argv.includes("--film"),
  shot = process.argv.includes("--shot");
try {
  for (const [width, height, turn] of [
    [1280, 800, 1],
    [390, 844, 2],
    [568, 320, 3],
    [320, 568, 0],
  ]) {
    const desktop = width === 1280,
      size = { width, height };
    const p = await b.newPage({
      viewport: size,
      hasTouch: !desktop,
      ...(film && desktop
        ? { recordVideo: { dir: "node_modules", size } }
        : {}),
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(14000);
    const hit = (id) => (desktop ? p.click("#" + id) : p.tap("#" + id));
    const ready = () =>
      p.waitForFunction(() => !document.querySelector("#arrival"));
    const status = (text) =>
      p.waitForFunction(
        (t) => document.querySelector("#status").textContent.includes(t),
        text,
      );
    const save = async () => {
      await hit("save");
      return restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
    };
    const aim = (x, z, yaw, dist, pitch) =>
      p.evaluate(
        async (view) =>
          Object.assign((await import("./build/engine.js")).cam, view),
        { x, z, yaw, dist, pitch },
      );
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await ready();
    await hit("market");
    for (let i = 0; i < turn; i++) await hit("rotate");
    await p
      .locator("#hint")
      .filter({ hasText: ["south", "west", "north", "east"][turn] })
      .waitFor({ state: "attached" });
    await hit("place");
    await hit("speed");
    await hit("speed");
    if (desktop) await aim(-2.3, -0.6, -0.57, 14, 0.48);
    await p.waitForTimeout(1450);
    await hit("map");
    const pt = await p.evaluate(async () =>
      (await import("./build/engine.js")).groundProjector()(0, 0, 1.8),
    );
    if (desktop) await p.mouse.click(pt.x, pt.y);
    else await p.touchscreen.tap(pt.x, pt.y);
    await status("Market");
    await status("Supplying market");
    await hit("speed");
    if (desktop) await aim(-1.29, 0, -0.69, 4.75, 0.208);
    await status("Trading");
    await p.waitForTimeout(125);
    if (shot && desktop)
      await p.screenshot({ path: "counter.jpg", quality: 94 });
    const mid = await save();
    const h = mid.sites[2],
      w = mid.workers.find((a) => a.phase === "Trading");
    assert.equal(h.facing, turn);
    assert.ok(
      w && w.cargo === 2 && h.output === 0,
      JSON.stringify(mid.workers),
    );
    console.log("Saved", width, turn, w.name, w.time);
    await p.waitForTimeout(900);
    await p.reload();
    await ready();
    await hit("load");
    if (desktop) await aim(-1.29, 0, -0.69, 5.9, 0.3);
    await p.waitForTimeout(725);
    const paid = await save();
    assert.equal(paid.sites[2].receipt, 1);
    assert.equal(paid.coins, 3);
    while (mid.tick < paid.tick) step(mid);
    assert.deepEqual(paid, mid);
    await p.waitForTimeout(1280);
    const final = await save();
    while (mid.tick < final.tick) step(mid);
    assert.deepEqual(final, mid);
    assert.equal(final.coins, 3);
    assert.equal(final.sites[2].receipt, undefined);
    assert.deepEqual(errors, []);
    console.log(
      "One payment after reload and cleared ledge",
      width,
      final.tick,
    );
    const video = p.video();
    await p.close();
    if (film && desktop) {
      await video.saveAs("counter.webm");
      await video.delete();
    }
  }
} finally {
  await b.close();
}
