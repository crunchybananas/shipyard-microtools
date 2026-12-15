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
    const pin = (state) =>
      p.locator('#gatePins [data-focus][data-state="' + state + '"]').waitFor();
    const action = async (text) =>
      assert.equal(await p.innerText("#cross"), text);
    await check("Cuts off 2 workers · Cottage");
    await pin("Open");
    await action("Send through");
    assert.ok(
      await p.locator("#toggle").evaluate((e) => e.classList.contains("risk")),
    );
    if (process.argv.includes("--shot") && width === 390)
      await p.screenshot({ path: "gate-loss.jpg", quality: 94 });
    await click("toggle");
    await check("Reconnects 2 workers · Cottage");
    await pin("Closed");
    await action("No passage");
    assert.ok(await p.isDisabled("#cross"));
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
    await check("12 m around · Send");
    await pin("Closed");
    await action("Send around");
    await p.locator('#gatePins [data-state="Open"]').waitFor();
    if (process.argv.includes("--shot") && (width === 390 || width === 1280))
      await p.screenshot({ path: "gate-pins-" + width + ".jpg", quality: 94 });
    await click("cross");
    await p.waitForFunction(
      () =>
        document.querySelector("#status").textContent.split(" · ").length >= 3,
    );
    await p.locator('#journeys g[stroke="#ffce63"] text').first().waitFor();
    if (width === 1280 && process.argv.includes("--shot"))
      await p.screenshot({ path: "sent-around.jpg", quality: 94 });
    await click("speed");
    await click("speed");
    await p.waitForTimeout(1700);
    const result = await save();
    assert.ok(result.workers.every((w) => w.job === 0));
    assert.equal(await p.locator("#journeys text").count(), 0);
    await click("weather");
    await p
      .locator("#status")
      .filter({ hasText: "Damaged · Closed" })
      .waitFor();
    await click("weather");
    await pin("Breached");
    await action("Send through");
    assert.deepEqual(errors, []);
    console.log(width, "isolation, reload, detour and crossing passed");
    await p.close();
  }
} finally {
  await b.close();
}
