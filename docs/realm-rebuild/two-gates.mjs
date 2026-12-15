import { chromium } from "playwright";
import assert from "node:assert/strict";
import { initial, complete, step, restore, perimeter } from "./build/sim.js";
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
      await hit("found");
      await hit("gate");
      const count = async (n) =>
        p
          .locator("#status")
          .filter({ hasText: n + " gate" })
          .waitFor();
      await count(1);
      const north = { x: -6, z: 3 },
        east = { x: 0, z: 3 };
      const rim = perimeter({ x: -12, z: 6 }, { x: 0, z: 18 });
      if (!desktop) {
        for (const side of rim) {
          if (side.x === north.x && side.z === north.z) continue;
          await tap(side);
          await count(2);
          await tap(side);
          await count(1);
        }
        await tap(north);
        await p
          .locator("#status")
          .filter({ hasText: "Keep one gate" })
          .waitFor();
        await tap(east);
        await count(2);
        await tap(north);
        await count(1);
        await hit("undo");
        await count(2);
        await hit("undo");
        await count(1);
      }
      await tap(east);
      await count(2);
      if (width === 390) await shot("entrances");
      await hit("place");
      await p.locator("#place").waitFor({ state: "hidden" });
      const start = await save();
      assert.equal(start.sites.length, 22);
      const [a, b] = start.sites.slice(2, 4);
      assert.deepEqual(
        [a.kind, a.x, a.z, b.kind, b.x, b.z],
        ["gate", -6, 3, "gate", 0, 3],
      );
      if (desktop) {
        await hit("speed");
        await hit("speed");
        await p.waitForTimeout(16100);
        await hit("speed");
        const town = await save();
        assert.ok(town.sites.every(complete));
        while (start.tick < town.tick) step(start);
        assert.deepEqual(start, town);
        await hit("map");
        await p.waitForTimeout(200);
        await tap(north);
        await p.locator("#toggle").waitFor();
        await hit("toggle");
        await p.locator('#gatePins [data-state="Closed"]').waitFor();
        await p.locator('#gatePins [data-state="Open"]').waitFor();
        await hit("inspect");
        await p.locator("#traffic").waitFor();
        await hit("traffic");
        await hit("speed");
        await p.waitForTimeout(900);
        await p.waitForFunction(() =>
          Array.from(
            document.querySelectorAll('#journeys [data-route="around"] .flow'),
          ).some((el) => (el.getAttribute("d") || "").split("L").length > 5),
        );
        await shot("two-gates");
        await p.waitForTimeout(3800);
      }
      const built = await save();
      assert.equal(built.sites[2].open, !desktop);
      assert.equal(built.sites[3].open, true);
      await p.reload();
      await ready();
      await hit("load");
      const final = await save();
      while (built.tick < final.tick) step(built);
      assert.deepEqual(built, final);
      assert.deepEqual(errors, []);
      console.log(
        width,
        "paired gates, draft and restored open states passed",
        final.tick,
      );
      if (film) {
        await p.close();
        await video.saveAs("two-gates.webm");
      }
    } finally {
      if (!p.isClosed()) await p.close();
      if (video) await video.delete();
    }
  }
} finally {
  await b.close();
}
