import { chromium } from "playwright";
import { divided } from "./divided.mjs";
import { restore, isolated, step, complete } from "./build/sim.js";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [390, 844],
    [1280, 800],
    [320, 568],
    [568, 320],
  ]) {
    const p = await b.newPage({
        viewport: { width, height },
        hasTouch: width < 900,
      }),
      errors = [];
    p.on("pageerror", (err) => errors.push(err.message));
    p.setDefaultTimeout(9000);
    const press = (id) => (width < 900 ? p.tap("#" + id) : p.click("#" + id));
    const save = async () => {
      await press("save");
      return restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
    };
    const visible = async () => {
      const box = await p.locator("#crewAccess").boundingBox();
      assert.ok(
        box &&
          box.x >= 0 &&
          box.x + box.width <= width &&
          box.y >= 0 &&
          box.y + box.height <= height,
        JSON.stringify({ width, box }),
      );
      assert.ok(
        await p
          .locator("#roster")
          .evaluate((el) => el.clientWidth >= el.scrollWidth - 1),
      );
    };
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await p.waitForFunction(() => !document.querySelector("#arrival"));
    const s = divided();
    await p.evaluate(
      (raw) => (localStorage["oakmoot.v2"] = raw),
      JSON.stringify(s),
    );
    await press("load");
    await press("stores");
    await p
      .locator("#crewAccess")
      .filter({ hasText: "9 workers cut off" })
      .waitFor();
    await visible();
    if (width === 390 && process.argv.includes("--shot"))
      await p.screenshot({ path: "crew-access.jpg", quality: 92 });
    await press("crewAccess");
    assert.match(await p.innerText("#accessTarget"), /Mill → Brynne/);
    await press("accessExit");
    const before = await save();
    while (s.tick < before.tick) step(s);
    assert.deepEqual(before, s);
    await press("stores");
    await press("savesTab");
    assert.ok(await p.locator("#crewAccess").isHidden());
    await press("projectsTab");
    await visible();
    assert.match(await p.innerText("#crewAccess"), /Wall · 67/);
    assert.match(await p.innerText("#workSummary"), /1 blocked/);
    if (width === 1280 && process.argv.includes("--shot"))
      await p.screenshot({ path: "wall-access.jpg", quality: 92 });
    await press("crewAccess");
    assert.match(await p.innerText("#accessTarget"), /Mill → Wall/);
    await press("accessApply");
    await p.locator("#stores.cutOff").waitFor({ state: "detached" });
    await press("speed");
    await press("speed");
    await p.waitForTimeout(3100);
    const final = await save();
    assert.ok(complete(final.sites.at(-1)));
    assert.equal(final.workers.filter((w) => isolated(final, w)).length, 0);
    assert.equal(final.sites.filter((h) => h.z === 3 && h.open).length, 1);
    await p.reload();
    await p.waitForFunction(() => !document.querySelector("#arrival"));
    await press("load");
    await press("stores");
    assert.ok(await p.locator("#crewAccess").isHidden());
    assert.match(await p.innerText("#capacity"), /working.*available/);
    assert.deepEqual(errors, []);
    console.log(
      width,
      "nine stranded workers, review, cancellation, wall recovery and page reload passed",
    );
    await p.close();
  }
} finally {
  await b.close();
}
