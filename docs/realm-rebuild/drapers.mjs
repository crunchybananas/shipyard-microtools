import { chromium } from "playwright";
import { canopies, complete, restore, step } from "./build/sim.js";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    const desktop = width === 1280;
    const size = { width, height },
      film = desktop && process.argv.includes("--film");
    const p = await b.newPage({
      viewport: size,
      hasTouch: !desktop,
      ...(film ? { recordVideo: { dir: "node_modules", size } } : {}),
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(9500);
    const hit = (id) => (desktop ? p.click("#" + id) : p.tap("#" + id));
    const ready = () =>
      p.waitForFunction(() => !document.querySelector("#arrival"));
    const save = async () => {
      await hit("save");
      return restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
    };
    const point = async (x, z, y = 0) => {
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
    const aim = async (x, z, yaw, dist, pitch) => {
      await p.evaluate(
        async (view) =>
          Object.assign((await import("./build/engine.js")).cam, view),
        { x, z, yaw, dist, pitch },
      );
      await p.waitForTimeout(225);
    };
    const video = p.video();
    try {
      await p.goto("http://127.0.0.1:8743/realm-rebuild/");
      await ready();
      await hit("market");
      await p.locator("#design").filter({ hasText: "Cloth" }).waitFor();
      for (
        let i = 0;
        i < 4 && !(await p.innerText("#design")).includes("Madder");
        i++
      ) {
        const old = await p.innerText("#design");
        await hit("design");
        await p.waitForFunction(
          (old) => document.querySelector("#design").textContent !== old,
          old,
        );
      }
      await hit("layout");
      const xs = [-12, -6, 0, 6];
      for (const [i, x] of xs.entries()) {
        if (i) await hit("design");
        await p.locator("#status").filter({ hasText: canopies[i] }).waitFor();
        await point(x, 6);
        await p
          .locator("#status")
          .filter({ hasText: i + 1 + " plot" })
          .waitFor();
      }
      await hit("place");
      await hit("speed");
      await hit("speed");
      const start = await save();
      assert.deepEqual(
        start.sites.slice(2).map((h) => h.paint),
        [0, 1, 2, 3],
      );
      if (desktop) await aim(-3, 6, 0.05, 21, 0.57);
      await p.waitForTimeout(5100);
      const built = await save();
      assert.ok(built.sites.every(complete));
      while (start.tick < built.tick) step(start);
      assert.deepEqual(start, built);
      await p.reload();
      await ready();
      await hit("load");
      if (desktop) {
        await aim(-3, 6, 0.035, 19.65, 0.35);
        await p.waitForTimeout(2410);
        if (process.argv.includes("--shot"))
          await p.screenshot({ path: "market-row.jpg", quality: 94 });
      }
      for (const [i, x] of xs.entries()) {
        await aim(x, 6, 0.26, desktop ? 8.1 : 12, 0.39);
        if (desktop) await p.waitForTimeout(760);
        await point(x, 6, 3.2);
        await p.locator("#bakehouse").waitFor();
        await hit("cancel");
      }
      const final = await save();
      while (built.tick < final.tick) step(built);
      assert.deepEqual(built, final);
      assert.deepEqual(errors, []);
      console.log(
        width,
        "market layout, four cloth styles, reload and counter selection passed",
      );
      if (film) {
        await p.close();
        await video.saveAs("drapers.webm");
      }
    } finally {
      if (!p.isClosed()) await p.close();
      if (video) await video.delete();
    }
  }
} finally {
  await b.close();
}
