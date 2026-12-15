import { chromium } from "playwright";
import assert from "node:assert/strict";
import { route } from "./build/sim.js";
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

      const s = initial();
      assert.equal(
        step(s, {
          type: "build",
          tick: 0,
          plans: [-12, -6, 0].map((x) => ({
            kind: "wall",
            vertical: false,
            x,
            z: 3,
          })),
        }),
        "",
      );
      while (s.tick < 351) step(s);
      const distance = (state) =>
        route(state, { x: -6, z: 2 }, [{ x: -6, z: 4 }]).length;
      assert.equal(distance(s), 22);
      await p.evaluate(
        (raw) => (localStorage["oakmoot.v2"] = raw),
        JSON.stringify(s),
      );
      await hit("load");
      if (!desktop) await hit("map");
      await p.waitForTimeout(1400);
      await tap({ x: -6, z: 3 });
      if (desktop) await p.waitForTimeout(870);
      await hit("fitGate");
      const card = p.locator('#builders button[data-site="4"]');
      await card.waitFor();
      await p.waitForTimeout(desktop ? 920 : 130);
      if (desktop) await card.click();
      else await card.tap();
      const progress = (n) =>
        p.waitForFunction((n) => {
          const match = document
            .querySelector("#hint")
            .textContent.match(/(\d+)% built/);
          return match && Number(match[1]) >= n;
        }, n);
      await progress(28);
      if (desktop) await shot("fitting-ribs");
      await progress(55);
      if (desktop || width === 390) await shot("fitting-frame-" + width);
      const building = await save();
      const h = building.sites[3];
      assert.ok(h.fittingGate && h.work > 12 && h.work < 60);
      assert.equal(distance(building), 22);
      if (!desktop) {
        await p.reload();
        await ready();
        await hit("load");
        await card.tap();
      }
      await p.locator("#status").filter({ hasText: "Gate complete" }).waitFor();
      await p.waitForTimeout(680);
      if (desktop) await shot("fitting-open");
      const end = await save();
      assert.equal(distance(end), 2);
      while (building.tick < end.tick) step(building);
      assert.deepEqual(building, end);
      assert.deepEqual(errors, []);
      console.log(
        width,
        h.kind,
        h.open,
        end.tick,
        "gate fit, route 22 to 2 and replay passed",
      );
      if (film) {
        await p.close();
        await video.saveAs("fitting.webm");
      }
    } finally {
      if (!p.isClosed()) await p.close();
      if (video) await video.delete();
    }
  }
} finally {
  await b.close();
}
