import { chromium } from "playwright";
import { nested, strandedCrew } from "./gate-access.mjs";
import { restore, isolated } from "./build/sim.js";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  const district = nested(true),
    cargo = strandedCrew();
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844],
    [1280, 800],
  ]) {
    const p = await b.newPage({
      viewport: { width, height },
      hasTouch: width < 900,
    });
    p.setDefaultTimeout(7500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const press = (loc) => (width > 900 ? loc.click() : loc.tap());
    const hit = (id) => press(p.locator("#" + id));
    const ready = () =>
      p.waitForFunction(() => !document.querySelector("#arrival"));
    const save = async () => {
      await hit("save");
      return restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
    };
    const load = async (state) => {
      if (state)
        await p.evaluate(
          (raw) => (localStorage["oakmoot.v2"] = raw),
          JSON.stringify(state),
        );
      await hit("load");
    };
    const follow = async (n, name) => {
      await hit("stores");
      assert.equal(await p.locator("#members .cutOff").count(), n);
      await press(p.getByRole("button", { name: "Follow " + name }));
      await p
        .locator("#status")
        .filter({ hasText: "Cut off from mill" })
        .waitFor();
      await hit("access");
      await p
        .locator("#accessMap svg polyline")
        .first()
        .waitFor({ state: "attached" });
      const fit = await p
        .locator("#accessBook")
        .evaluate(
          (d) =>
            d.scrollHeight <= d.clientHeight + 1 &&
            d.scrollWidth <= d.clientWidth + 1,
        );
      assert.ok(fit, "route dialog exceeds " + width + "x" + height);
    };
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await ready();
    await load(district);
    await p.locator("#stores.cutOff").waitFor();
    await follow(2, "Ivor");
    assert.equal(await p.locator("#accessApply").textContent(), "Open 2 gates");
    if (process.argv.includes("--shot") && width === 390)
      await p.screenshot({ path: "mill-access.jpg", quality: 92 });
    await hit("accessExit");
    assert.ok(!(await save()).sites.some((h) => h.open));
    await hit("access");
    await hit("accessApply");
    await p.locator("#access").waitFor({ state: "hidden" });
    await p.locator("#stores.cutOff").waitFor({ state: "detached" });
    const opened = await save();
    assert.deepEqual(
      opened.sites.filter((h) => h.open).map((h) => h.id),
      [3, 15],
    );
    assert.ok(opened.workers.every((w) => !isolated(opened, w)));
    await load(cargo);
    await follow(3, "Petra");
    await hit("accessExit");
    await save();
    await p.reload();
    await ready();
    await load();
    await follow(3, "Brynne");
    assert.equal(await p.locator("#accessApply").textContent(), "Open gate");
    await hit("accessApply");
    await hit("speed");
    await hit("speed");
    await p.waitForTimeout(1850);
    const end = await save();
    assert.ok(end.workers.every((w) => !isolated(end, w)));
    assert.equal(end.stone, cargo.stone + 2);
    assert.equal(end.grain, cargo.grain + 3);
    assert.deepEqual(errors, []);
    console.log(
      width,
      height,
      "two-gate route, spare remains closed, three saved deliveries recovered",
    );
    await p.close();
  }
} finally {
  await b.close();
}
