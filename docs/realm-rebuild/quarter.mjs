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
      const survey = process.argv.includes("--survey");
      await hit("found");
      const check = async (n) =>
        p
          .locator("#place")
          .filter({ hasText: "Build " + n })
          .waitFor();
      await check(20);
      if (survey && (width === 390 || desktop)) {
        await p.waitForTimeout(950);
        await shot("survey-plan-" + width);
      } else if (width === 390) await shot("quarter-plan");
      if (!desktop) {
        await hit("boundary");
        await check(8);
        await hit("undo");
        await check(20);
        await hit("home");
        await tap({ x: -6, z: 6 });
        await check(21);
        await hit("undo");
        await check(20);
        await hit("cancel");
        await hit("found");
        await check(20);
      }
      await hit("place");
      await p.waitForFunction(
        () =>
          document.querySelector("#found").hidden &&
          document.querySelector("#place").hidden,
      );
      if (survey && (desktop || width === 390)) {
        await p.waitForTimeout(1430);
        await shot("survey-yard-" + width);
      }
      const built = await save();
      const l = new Layout();
      l.marketQuarter();
      const ref = initial(),
        plans = l.plans(ref);
      assert.equal(built.sites.length, 22);
      assert.deepEqual(
        built.sites.slice(2).map(({ kind, x, z }) => ({ kind, x, z })),
        plans.map(({ kind, x, z }) => ({ kind, x, z })),
      );
      if (desktop) {
        await hit("speed");
        await hit("speed");
        await p.waitForTimeout(14200);
        if (!survey) await shot("quarter");
        const town = await save();
        assert.ok(town.sites.every(complete));
        assert.ok(town.coins > 0);
        console.log(town.tick, town.coins, town.workers.length);
      }
      await p.reload();
      await ready();
      await hit("load");
      await p.waitForFunction(() => document.querySelector("#found").hidden);
      const final = await save();
      while (built.tick < final.tick) step(built);
      assert.deepEqual(built, final);
      assert.deepEqual(errors, []);
      console.log(
        width,
        "market quarter, construction, reload and replay passed",
        final.tick,
      );
      if (film) {
        await p.close();
        await video.saveAs(survey ? "survey.webm" : "quarter.webm");
      }
    } finally {
      if (!p.isClosed()) await p.close();
      if (video) await video.delete();
    }
  }
} finally {
  await b.close();
}
