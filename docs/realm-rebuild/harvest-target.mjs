import { chromium } from "playwright";
import assert from "node:assert/strict";
import { hauling } from "./cart-town.mjs";
import { step, restore, incomingGrain } from "./build/sim.js";
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    const touch = width < 1000;
    const p = await b.newPage({ viewport: { width, height }, hasTouch: touch });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(10000);
    const hit = (id) => (touch ? p.tap("#" + id) : p.click("#" + id));
    const save = async () => {
      await hit("save");
      return restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
    };
    const ready = () =>
      p.waitForFunction(() => !document.querySelector("#arrival"));
    const open = async () => {
      await hit("map");
      await p.waitForTimeout(140);
      const pt = await p.evaluate(async () =>
        (await import("./build/engine.js")).groundProjector()(-6, -6),
      );
      if (touch) await p.touchscreen.tap(pt.x, pt.y);
      else await p.mouse.click(pt.x, pt.y);
      await hit("harvestPlan");
      await p.locator("#grainBook").waitFor();
    };
    const choose = async (text) => {
      const choice = p
        .locator("#grainChoices button")
        .filter({ hasText: text });
      if (touch) await choice.tap();
      else await choice.click();
      await p
        .locator("#grainChoices [aria-pressed=true]")
        .filter({ hasText: text })
        .waitFor();
    };
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await ready();
    await p.evaluate(
      (raw) => (localStorage["oakmoot.v2"] = raw),
      JSON.stringify(hauling(8)),
    );
    await hit("load");
    await open();
    await choose("24");
    const view = await p.evaluate(() => {
      const d = document.querySelector("#grainBook");
      return [
        d.clientWidth >= d.scrollWidth,
        d.clientHeight >= d.scrollHeight,
        document.querySelector("#grainDue").innerText,
      ];
    });
    assert.deepEqual(view.slice(0, 2), [true, true]);
    if (width === 390 && process.argv.includes("--shot"))
      await p.screenshot({ path: "grain-target.jpg", quality: 94 });
    await choose("12");
    await hit("grainDone");
    const before = await save();
    assert.equal(before.grainTarget, 12);
    await p.reload();
    await ready();
    await hit("load");
    await open();
    assert.equal(await p.innerText("#grainChoices [aria-pressed=true]"), "12");
    await choose("Pause");
    await hit("grainDone");
    await hit("speed");
    await hit("speed");
    const paused = await save();
    assert.equal(paused.grainTarget, 0);
    await p.waitForTimeout(2250);
    const later = await save();
    assert.equal(incomingGrain(later), 0);
    while (paused.tick < later.tick) step(paused);
    assert.deepEqual(paused, later);
    await hit("harvestPlan");
    await choose("All");
    await hit("grainDone");
    assert.equal((await save()).grainTarget, null);
    assert.deepEqual(errors, []);
    console.log(
      width,
      "target saved and restored, pause drained incoming loads, unlimited resumed",
      view,
    );
    await p.close();
  }
} finally {
  await b.close();
}
