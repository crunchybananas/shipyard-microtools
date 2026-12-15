import { chromium } from "playwright";
import assert from "node:assert/strict";
import { avenue, avenueTown } from "./avenue-town.mjs";
import { streetPlan, step, restore, paved } from "./build/sim.js";
const s = avenueTown(),
  wide = streetPlan(s, avenue, true),
  thin = streetPlan(s, avenue);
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
      const aim = async (x, z, yaw, dist, pitch) =>
        p.evaluate(
          async (a) =>
            Object.assign((await import("./build/engine.js")).cam, a),
          { x, z, yaw, dist, pitch },
        );
      const save = async () => {
        await hit("save");
        return restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
      };
      const price = (n) =>
        p
          .locator("#place")
          .filter({ hasText: "Pave · " + n })
          .waitFor();
      const shot = async (name) => {
        if (process.argv.includes("--shot"))
          await p.screenshot({ path: name + ".jpg", quality: 94 });
      };
      await p.goto("http://127.0.0.1:8743/realm-rebuild/");
      await ready();
      await p.evaluate(
        (raw) => (localStorage["oakmoot.v2"] = raw),
        JSON.stringify(s),
      );
      await hit("load");
      await hit("map");
      await tap({ x: 6, z: 0 });
      await hit("streets");
      for (const pin of avenue) {
        if (pin.plaza) await hit("plaza");
        await tap(pin);
      }
      await price(thin.cost);
      await hit("wide");
      await price(wide.cost);
      await hit("undo");
      await tap(avenue.at(-1));
      await price(wide.cost);
      await hit("wide");
      await price(thin.cost);
      await hit("wide");
      await price(wide.cost);
      if (width === 390) await shot("avenue-plan");
      await hit("place");
      const built = await save();
      assert.equal(
        Object.values(built.tracks).filter((v) => v === paved).length,
        wide.cells.length,
      );
      assert.deepEqual(built.plazas, wide.plazas);
      await p.reload();
      await ready();
      await hit("load");
      if (desktop) {
        await hit("light");
        await aim(-6, 3, 0.09, 26, 1.07);
        await hit("speed");
        await p.waitForTimeout(2170);
        await hit("speed");
        await hit("speed");
        await aim(-6, 0.18, 0.38, 11, 0.68);
        await p.waitForTimeout(3100);
        await aim(-6, 5.9, -0.17, 16, 0.77);
        await p.waitForTimeout(2350);
        await shot("avenue");
        await hit("speed");
        await aim(-6, 2.9, 0.15, 23, 1.19);
        await p.waitForTimeout(2700);
        await aim(-6, 0.54, -0.42, 12, 0.63);
        await p.waitForTimeout(1850);
      }
      const final = await save();
      while (built.tick < final.tick) step(built);
      assert.deepEqual(built, final);
      assert.deepEqual(errors, []);
      console.log(
        width,
        "width toggle, undo, 63 paved cells, plaza, reload and replay passed",
        final.tick,
      );
      if (film) {
        await p.close();
        await video.saveAs("avenue.webm");
      }
    } finally {
      if (!p.isClosed()) await p.close();
      if (video) await video.delete();
    }
  }
} finally {
  await b.close();
}
