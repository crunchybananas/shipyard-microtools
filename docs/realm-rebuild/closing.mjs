import { chromium } from "playwright";
import assert from "node:assert/strict";
import { court } from "./gate-access.mjs";
import { restore } from "./build/sim.js";
const one = court();
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    const p = await b.newPage({ viewport: { width, height }, hasTouch: true });
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 170));
    });
    p.on("requestfailed", (r) => console.log(r.url(), r.failure()?.errorText));
    p.setDefaultTimeout(9000);
    const click = (id) => (width > 900 ? p.click("#" + id) : p.tap("#" + id));
    const check = (text) =>
      p.locator("#hint").filter({ hasText: text }).waitFor();
    const save = async () => {
      await click("save");
      return restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
    };
    const aim = async (s) => {
      await p.evaluate(
        (raw) => (localStorage["oakmoot.v2"] = raw),
        JSON.stringify(s),
      );
      await click("load");
      await click("map");
      await p.evaluate(
        async (dist) =>
          Object.assign((await import("./build/engine.js")).cam, {
            x: 3,
            z: 5,
            dist,
          }),
        width < 450 ? 42 : height < 400 ? 32 : 28,
      );
      await p.waitForTimeout(180);
      const pt = await p.evaluate(async () =>
        (await import("./build/engine.js")).groundProjector()(0, 9),
      );
      if (width > 900) await p.mouse.click(pt.x, pt.y);
      else await p.touchscreen.tap(pt.x, pt.y);
    };
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await p.getByText("Choose a building", { exact: false }).waitFor();
    await aim(one);
    const label = async (text) =>
      p.locator("#toggle").filter({ hasText: text }).waitFor();
    await click("cross");
    await p
      .locator("#status")
      .filter({ hasText: "Closes after Ivor" })
      .waitFor();
    await click("toggle");
    await label("Keep open");
    await check("Closing after Ivor");
    await click("toggle");
    await label("Close gate");
    const cancelled = await save();
    assert.equal(cancelled.sites[2].closing, undefined);
    assert.equal(cancelled.sites[2].open, true);
    await aim(one);
    await click("cross");
    await p
      .locator("#status")
      .filter({ hasText: "Closes after Ivor" })
      .waitFor();
    await click("toggle");
    await label("Keep open");
    const queued = await save();
    assert.equal(queued.sites[2].closing, true);
    await p.reload();
    await p.getByText("Choose a building", { exact: false }).waitFor();
    await click("load");
    await click("map");
    const point = await p.evaluate(async () =>
      (await import("./build/engine.js")).groundProjector()(0, 9),
    );
    if (width > 900) await p.mouse.click(point.x, point.y);
    else await p.touchscreen.tap(point.x, point.y);
    await check("Closing after Ivor");
    await p.evaluate(
      async (portrait) =>
        Object.assign((await import("./build/engine.js")).cam, {
          x: 0,
          z: 9,
          yaw: 0.16,
          dist: portrait ? 19.5 : 13.9,
          pitch: 0.27,
        }),
      width < 450,
    );
    if (process.argv.includes("--shot") && width === 390)
      await p.screenshot({ path: "closing-phone.jpg", quality: 94 });
    await label("Open gate");
    const done = await save();
    assert.equal(done.sites[2].open, false);
    assert.equal(done.sites[2].closing, undefined);
    assert.ok(done.workers[1].z >= 50);
    assert.equal(done.workers[1].job, 0);
    if (process.argv.includes("--shot") && width === 1280) {
      await p.waitForTimeout(480);
      await p.screenshot({ path: "last-through.jpg", quality: 94 });
    }
    await click("toggle");
    await label("Close gate");
    assert.equal((await save()).sites[2].open, true);
    // At 6x the whole seven-tick swing fits inside 60 ms. Start
    // the second crossing at normal speed, then let it run at 6x.
    await aim(one);
    await click("cross");
    await p
      .locator("#status")
      .filter({ hasText: "Closes after Ivor" })
      .waitFor();
    await click("toggle");
    await label("Keep open");
    await click("speed");
    await click("speed");
    assert.equal(await p.innerText("#speed"), "6×");
    await label("Open gate");
    await p.waitForTimeout(120);
    const fast = await save();
    assert.equal(fast.sites[2].open, false);
    assert.equal(fast.sites[2].swing, undefined);
    assert.equal(fast.workers[1].z, 50);
    assert.equal(fast.workers[1].job, 0);
    assert.deepEqual(errors, []);
    console.log(
      width,
      height,
      "Cancelled, restored, waited for Ivor and closed after crossing",
      queued.tick,
      done.tick,
    );
    await p.close();
  }
} finally {
  await b.close();
}
