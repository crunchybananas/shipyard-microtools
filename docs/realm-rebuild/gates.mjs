import { chromium } from "playwright";
import assert from "node:assert/strict";
import { court } from "./gate-access.mjs";
import { restore } from "./build/sim.js";
const one = court(),
  two = court(true);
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
    await check("Cuts off 2 workers · Cottage");
    assert.ok(
      await p.locator("#toggle").evaluate((e) => e.classList.contains("risk")),
    );
    if (process.argv.includes("--shot") && width === 390)
      await p.screenshot({ path: "gate-loss.jpg", quality: 94 });
    await click("toggle");
    await check("Reconnects 2 workers · Cottage");
    const closed = await save();
    assert.equal(closed.sites[2].open, false);
    await p.reload();
    await p.getByText("Choose a building", { exact: false }).waitFor();
    await aim(closed);
    await check("Reconnects 2 workers · Cottage");
    await click("toggle");
    await check("Cuts off 2 workers · Cottage");
    await aim(two);
    await check("12 m around");
    assert.ok(
      !(await p
        .locator("#toggle")
        .evaluate((e) => e.classList.contains("risk"))),
    );
    if (process.argv.includes("--shot") && width === 1280)
      await p.screenshot({ path: "gate-detour.jpg", quality: 94 });
    await click("toggle");
    await check("12 m around · Cross");
    await click("cross");
    await p.waitForFunction(
      () =>
        document.querySelector("#status").textContent.split(" · ").length >= 3,
    );
    await click("speed");
    await click("speed");
    await p.waitForTimeout(1700);
    const result = await save();
    assert.ok(result.workers.every((w) => w.job === 0));
    assert.deepEqual(errors, []);
    console.log(width, "isolation, reload, detour and crossing passed");
    await p.close();
  }
} finally {
  await b.close();
}
