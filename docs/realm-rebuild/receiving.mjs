import { millRush } from "./mill-yard.mjs";
import { step, restore, unloading } from "./build/sim.js";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    const size = { width, height },
      desktop = width === 1280,
      film = desktop && process.argv.includes("--film");
    const p = await b.newPage({
      viewport: size,
      hasTouch: !desktop,
      ...(film ? { recordVideo: { dir: "node_modules", size } } : {}),
    });
    const video = p.video(),
      errors = [];
    try {
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(22000);
      const ready = () =>
        p.waitForFunction(() => !document.querySelector("#arrival"));
      const hit = (id) => (desktop ? p.click("#" + id) : p.tap("#" + id));
      const save = async () => {
        await hit("save");
        return restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
      };
      const shot = async (name) => {
        if (process.argv.includes("--shot"))
          await p.screenshot({ path: name + ".jpg", quality: 94 });
      };
      await p.goto("http://127.0.0.1:8743/realm-rebuild/");
      await ready();

      const s = millRush();
      while (s.tick < 7500) step(s);
      await p.evaluate(
        (raw) => (localStorage["oakmoot.v2"] = raw),
        JSON.stringify(s),
      );
      await hit("light");
      await hit("load");
      await hit("map");
      await p.waitForTimeout(film ? 1830 : 1050);
      const point = await p.evaluate(async () =>
        (await import("./build/engine.js")).groundProjector()(-6, -6),
      );
      if (desktop) await p.mouse.click(point.x, point.y);
      else await p.touchscreen.tap(point.x, point.y);
      await p
        .locator("#inspect")
        .filter({ hasText: "Hoists" })
        .waitFor({ timeout: 2000 });
      if (film) await p.waitForTimeout(1030);
      await hit("inspect");
      await p.waitForTimeout(1180);
      const box = await p.locator("#hoists").boundingBox();
      assert.ok(
        box &&
          box.x >= 0 &&
          box.x + box.width <= width &&
          box.y + box.height < height,
        JSON.stringify(box),
      );
      await p.waitForFunction(() => {
        if (document.querySelectorAll("#hoists .lifting").length !== 3)
          return false;
        document.querySelector("#save").click();
        return true;
      });
      const mid = restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
      const drivers = mid.workers.filter(unloading);
      assert.equal(drivers.length, 3);
      if (desktop || width === 390) await shot("mill-lift-" + width);
      await p.waitForFunction(
        () => document.querySelectorAll("#hoists .received").length === 3,
        undefined,
        { timeout: 1800 },
      );
      if (desktop || width === 390) await shot("mill-receipt-" + width);
      for (const w of drivers)
        assert.ok((await p.locator("#hoists").innerText()).includes(w.name));
      await p.waitForTimeout(film ? 1340 : 90);
      await hit("inspect");
      await p.locator("#hoists").waitFor({ state: "hidden" });
      if (film) await p.waitForTimeout(1270);
      await hit("load");
      await p.waitForTimeout(film ? 1710 : 1080);
      const end = await save();
      while (s.tick < mid.tick) step(s);
      assert.deepEqual(s, mid);
      while (s.tick < end.tick) step(s);
      assert.deepEqual(s, end);
      for (const w of drivers)
        assert.equal(
          end.sites.find((h) => h.id === w.job).output,
          mid.sites.find((h) => h.id === w.job).output + 6,
        );
      console.log(
        width,
        "three receipts, +18 across reload",
        mid.tick,
        end.tick,
        errors,
      );
      assert.deepEqual(errors, []);
      if (film) {
        await p.close();
        await video.saveAs("receiving.webm");
      }
    } finally {
      if (!p.isClosed()) await p.close();
      if (video) await video.delete();
    }
  }
} finally {
  await b.close();
}
