import { chromium } from "playwright";
import assert from "node:assert/strict";
import { initial, complete, step, restore } from "./build/sim.js";
import { Layout } from "./build/layout.js";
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
      const tap = async ({ x, z }, y = 0) => {
        const q = await p.evaluate(
          async (pt) =>
            (await import("./build/engine.js")).groundProjector()(...pt),
          [x, z, y],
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
      const aim = async (x, z, yaw, dist, pitch) => {
        await p.evaluate(
          async (view) =>
            Object.assign((await import("./build/engine.js")).cam, view),
          { x, z, yaw, dist, pitch },
        );
        await p.waitForTimeout(270);
      };
      const vertical = width === 320 || width === 568;
      const at = vertical ? { x: 3, z: 6 } : { x: 0, z: 9 };
      await hit("map");
      await hit("gate");
      await hit("design");
      if (vertical) await hit("rotate");
      await p.locator("#design").filter({ hasText: "Bell" }).waitFor();
      await tap(at);
      await hit("place");
      await hit("speed");
      await hit("speed");
      await p.waitForTimeout(3050);
      await hit("speed");
      const single = await save();
      const g = single.sites[2];
      assert.ok(
        complete(g) &&
          g.belfry &&
          g.vertical === vertical &&
          g.x === at.x &&
          g.z === at.z,
      );
      await p.reload();
      await ready();
      await hit("load");
      await hit("map");
      await aim(
        at.x,
        at.z,
        vertical ? Math.PI / 2 : 0,
        desktop ? 22 : 32,
        0.68,
      );
      await tap(at, 8.1);
      await p.locator("#toggle").waitFor();
      await hit("toggle");
      await p.waitForTimeout(470);
      const shut = await save();
      assert.equal(shut.sites[2].open, false);
      assert.equal(shut.sites[2].belfry, true);
      if (desktop) {
        const l = new Layout(),
          s = initial();
        l.marketQuarter();
        l.toggleGate(s, { x: 0, z: 3 });
        step(s, { type: "build", tick: 0, plans: l.plans(s) });
        while (s.tick < 1950) step(s);
        assert.ok(s.sites[3].belfry && !s.sites[2].belfry);
        await p.evaluate(
          (raw) => (localStorage["oakmoot.v2"] = raw),
          JSON.stringify(s),
        );
        await hit("load");
        await hit("light");
        await aim(-3, 4.3, 2.76, 21, 0.63);
        await p.waitForTimeout(2400);
        await shot("belfry");
        await tap({ x: 0, z: 3 }, 8.1);
        await p.locator("#status").filter({ hasText: "Bell gate" }).waitFor();
        await hit("toggle");
        await p.waitForTimeout(1420);
        await hit("cancel");
        await aim(-3, 3, 0.31, 21, 0.67);
        await p.waitForTimeout(2100);
        await hit("light");
        await p.waitForTimeout(2100);
        await hit("light");
        await p.waitForTimeout(1500);
        await shot("belfry-night");
        const pair = await save();
        assert.ok(!pair.sites[3].open && pair.sites[2].open);
      }
      assert.deepEqual(errors, []);
      console.log(
        width,
        "bell gate placement, restored spire selection and closure passed",
      );
      if (film) {
        await p.close();
        await video.saveAs("belfry.webm");
      }
    } finally {
      if (!p.isClosed()) await p.close();
      if (video) await video.delete();
    }
  }
} finally {
  await b.close();
}
