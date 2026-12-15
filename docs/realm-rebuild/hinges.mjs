import { court } from "./gate-access.mjs";
import { step, restore, route, complete } from "./build/sim.js";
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

      const s = court();
      assert.equal(step(s, { type: "toggle", id: 3, tick: s.tick }), "");
      const direct = (s) => route(s, { x: 0, z: 8 }, [{ x: 0, z: 10 }])?.length;
      assert.equal(direct(s), undefined);
      await p.evaluate(
        (raw) => (localStorage["oakmoot.v2"] = raw),
        JSON.stringify(s),
      );
      const tapAt = async (x, z, y = 0) => {
        const pt = await p.evaluate(
          async (xyz) =>
            (await import("./build/engine.js")).groundProjector()(...xyz),
          [x, z, y],
        );
        if (desktop) await p.mouse.click(pt.x, pt.y);
        else await p.touchscreen.tap(pt.x, pt.y);
      };
      const gate = async () => {
        await hit("map");
        await p.waitForTimeout(film ? 630 : 150);
        await tapAt(0, 9);
        await hit("inspect");
        await p.waitForTimeout(film ? 1270 : 730);
      };
      const check = async (id, word) =>
        p
          .locator("#" + id)
          .filter({ hasText: word })
          .waitFor({ state: "attached", timeout: 4700 });
      await hit("light");
      await hit("load");
      await gate();
      await check("cross", "No passage");
      await hit("weather");
      await check("status", "Damaged");
      await p.waitForTimeout(film ? 1270 : 200);
      if (desktop) await shot("hinges-damaged");
      await hit("weather");
      await check("status", "Breached");
      await p.waitForTimeout(410);
      if (desktop) await shot("hinges-falling");
      await p.waitForTimeout(932);
      const mid = await save();
      assert.equal(mid.sites[2].hp, 0);
      assert.equal(direct(mid), 2);
      if (desktop || width === 390) await shot("hinges-breached-" + width);
      if (film) await p.waitForTimeout(600);
      await hit("load");
      await gate();
      await check("cross", "Send through");
      await hit("cross");
      await check("hint", "Crossing out");
      if (desktop || width === 390 || width === 568)
        await shot("hinges-cross-" + width);
      await tapAt(0, 8.46, 1.13);
      await check("status", "Ivor");
      await p.waitForTimeout(film ? 1410 : 600);
      await gate();
      await hit("repair");
      await hit("speed");
      await hit("speed");
      await p.waitForTimeout(2890);
      const end = await save();
      assert.ok(complete(end.sites[2]));
      assert.equal(end.sites[2].hp, 2);
      assert.equal(direct(end), undefined);
      if (desktop) await shot("hinges-restored");
      console.log(
        width,
        "breach crossing, Ivor tap and closed repair",
        end.tick,
      );
      assert.deepEqual(errors, []);
      if (film) {
        await p.close();
        await video.saveAs("hinges.webm");
      }
    } finally {
      if (!p.isClosed()) await p.close();
      if (video) await video.delete();
    }
  }
} finally {
  await b.close();
}
