import { chromium } from "playwright";
import { valley } from "./expansion.mjs";
import { step, restore, guild, complete } from "./build/sim.js";
import assert from "node:assert/strict";
const s = valley();
while (!guild(s)) {
  step(s);
  assert.ok(s.tick < 500);
}
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-gpu"],
});
try {
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [568, 320],
    [1280, 800],
  ]) {
    const errors = [],
      desktop = width > 900;
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: !desktop,
    });
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(12000);
    const click = (id) => (desktop ? p.click("#" + id) : p.tap("#" + id));
    const ready = () =>
      p.getByText("Choose a building", { exact: false }).waitFor();
    const shot = async (name) => {
      if (
        process.argv.includes("--shot") ||
        (name === "growth-district" && process.argv.includes("--district"))
      )
        await p.screenshot({ path: name + ".jpg", quality: 92 });
    };
    const save = async () => {
      await click("save");
      return restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
    };
    const set = async (active) =>
      p.locator("#growth[aria-pressed=" + active + "]").waitFor();
    const fit = async () =>
      assert.ok(
        await p.locator("#roster").evaluate((el) => {
          const btn = document.getElementById("growth").getBoundingClientRect();
          return (
            el.scrollWidth <= el.clientWidth + 1 &&
            btn.left >= 0 &&
            btn.right < innerWidth &&
            btn.bottom < innerHeight
          );
        }),
      );
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await ready();
    await click("stores");
    assert.ok(await p.isHidden("#growth"));
    await p.locator("#roster form button").click();
    await p.evaluate(
      (raw) => (localStorage["oakmoot.v2"] = raw),
      JSON.stringify(s),
    );
    await click("load");
    await click("stores");
    await set(false);
    await fit();
    await click("growth");
    await set(true);
    await fit();
    if (width === 390) await shot("growth-phone");
    await click("projectsTab");
    assert.ok(await p.isHidden("#growth"));
    await click("savesTab");
    assert.ok(await p.isHidden("#growth"));
    await click("villagersTab");
    await set(true);
    await p.locator("#roster form button").click();
    const snapshot = await save();
    assert.equal(guild(snapshot).growth, true);
    await p.reload();
    await ready();
    await click("load");
    await click("stores");
    await set(true);
    if (!desktop) {
      await click("growth");
      await set(false);
      await p.locator("#roster form button").click();
      assert.equal(guild(await save()).growth, undefined);
    } else {
      await p.locator("#roster form button").click();
      await click("speed");
      await click("speed");
      await p
        .locator("#stores")
        .filter({ hasText: "10 workers" })
        .waitFor({ timeout: 26000 });
      await click("stores");
      await set(true);
      await shot("growth-crew");
      await p.locator("#roster form button").click();
      await p
        .locator("#stores")
        .filter({ hasText: "16 workers" })
        .waitFor({ timeout: 30000 });
      await ready();
      const finished = await save();
      assert.equal(finished.sites.length, 59);
      assert.ok(finished.sites.every(complete));
      assert.equal(finished.workers.length, 16);
      const replay = restore(JSON.stringify(snapshot));
      while (replay.tick < finished.tick) step(replay);
      assert.deepEqual(replay, finished);
      await p.evaluate(async () =>
        Object.assign((await import("./build/engine.js")).cam, {
          x: 0,
          z: 8.75,
          yaw: -0.175,
          dist: 52.4,
          pitch: 0.65,
        }),
      );
      await p.waitForTimeout(2400);
      await shot("growth-district");
      console.log(
        "16 villagers and 59 structures matched replay",
        snapshot.tick,
        finished.tick,
      );
    }
    assert.deepEqual(errors, []);
    console.log("Growth enabled and restored", width, height);
    await p.close();
  }
} finally {
  await browser.close();
}
