import { chromium } from "playwright";
import assert from "node:assert/strict";
import { Layout } from "./build/layout.js";
import { initial, complete, step, restore } from "./build/sim.js";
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
      p.setDefaultTimeout(11000);
      const ready = () =>
        p.waitForFunction(() => !document.querySelector("#arrival"));
      const hit = (id) => (desktop ? p.click("#" + id) : p.tap("#" + id));
      const tap = async ({ x, z }) => {
        const q = await p.evaluate(
          async (pt) =>
            (await import("./build/engine.js")).groundProjector()(...pt),
          [x, z],
        );
        assert.equal(
          await p.evaluate(
            ({ x, y }) => document.elementFromPoint(x, y)?.tagName,
            q,
          ),
          "CANVAS",
          JSON.stringify({ width, x, z, q }),
        );
        if (desktop) await p.mouse.click(q.x, q.y);
        else await p.touchscreen.tap(q.x, q.y);
      };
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
      const status = (text) =>
        p
          .locator("#status")
          .filter({ hasText: text })
          .waitFor({ timeout: 18000 });
      const s = initial();
      const l = new Layout();
      l.marketQuarter();
      step(s, { type: "build", tick: 0, plans: l.plans(s) });
      while (s.tick < 1190) step(s);
      if (desktop) {
        await hit("found");
        await hit("place");
        await hit("watch");
        await hit("speed");
        await hit("speed");
      } else {
        await p.evaluate(
          (raw) => (localStorage["oakmoot.v2"] = raw),
          JSON.stringify(s),
        );
        await hit("load");
        if (width === 320) {
          await hit("map");
          await tap({ x: 0, z: 6 });
          await p.locator("#tradeRoute").waitFor();
        }
        await hit("watch");
        await hit("watch");
        await p.locator('#watch[aria-pressed="false"]').waitFor();
        await hit("watch");
        await hit("speed");
      }
      const built = await save();
      const camera = () =>
        p.evaluate(async () => ({
          ...(await import("./build/engine.js")).cam,
        }));
      await p.waitForTimeout(880);
      const original = await camera();

      await status("Mill to market");
      assert.equal(await p.textContent("#speed"), "1×");
      await p.waitForTimeout(1630);
      if (desktop) await shot("sale-gate");
      if (width === 320) {
        await hit("speed");
        assert.equal(await p.textContent("#speed"), "3×");
        await hit("speed");
        await hit("cancel");
        assert.equal(await p.textContent("#speed"), "6×");
      } else if (width === 568) {
        await hit("cancel");
        assert.equal(await p.textContent("#speed"), "3×");
      } else {
        await status("At the counter");
        await p.waitForTimeout(360);
        if (desktop) await shot("sale-counter");
        await status("+3 crowns");
        if (width === 390) await shot("sale-phone");
        await p.locator("#cancel").waitFor({ state: "hidden" });
        assert.equal(await p.textContent("#speed"), desktop ? "6×" : "3×");
        await p.waitForTimeout(800);
      }
      if (width === 320 || width === 568) await p.waitForTimeout(1050);
      const returned = await camera();
      for (const k of Object.keys(original))
        assert.ok(
          Math.abs(original[k] - returned[k]) < 0.55,
          JSON.stringify({ k, original, returned }),
        );
      if (width === 320) await p.locator("#tradeRoute").waitFor();
      const final = await save();
      while (built.tick < final.tick) step(built);
      assert.deepEqual(built, final);
      if (width > 320 && width !== 568) assert.ok(final.coins >= 3);
      assert.deepEqual(errors, []);
      console.log(
        width,
        "watch, temporary 1× speed, camera return and replay",
        final.tick,
        final.coins,
      );
      if (film) {
        await p.close();
        await video.saveAs("sale.webm");
      }
    } finally {
      if (!p.isClosed()) await p.close();
      if (video) await video.delete();
    }
  }
} finally {
  await b.close();
}
