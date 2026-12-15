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
      p.setDefaultTimeout(16000);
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

      const wait = (ms) => p.waitForTimeout(film ? ms : 120);

      const check = async (id, word) =>
        p
          .locator("#" + id)
          .filter({ hasText: word })
          .waitFor();

      await hit("found");
      await hit("place");
      const builder = p.locator('#builders button[data-worker="1"]');
      const seeBuilder = async () => {
        await builder.waitFor();
        assert.equal(await builder.getAttribute("data-site"), "3");
        const rects = await p
          .locator("#builders button")
          .evaluateAll((buttons) =>
            buttons.map((b) => {
              const r = b.getBoundingClientRect();
              return [
                r.x,
                r.y,
                r.width,
                r.height,
                b.scrollWidth - b.clientWidth,
              ];
            }),
          );
        assert.equal(rects.length, 3);
        for (const [x, y, w, h, d] of rects)
          assert.ok(
            x >= 0 && y > 0 && x + w <= width && y + h <= height && d <= 1,
            JSON.stringify(rects),
          );
      };
      await seeBuilder();
      const world = await save();
      if (!desktop) {
        await hit("speed");
        await builder.tap();
        await check("speed", "1×");
        await hit("cancel");
        await check("speed", "3×");
        await hit("speed");
        await hit("speed");
        await p.reload();
        await ready();
        await hit("load");
        await seeBuilder();
      }
      await p.waitForTimeout(desktop ? 1030 : 180);
      if (width === 390 || desktop) await shot("builders-" + width);
      if (desktop) await builder.click();
      else await builder.tap();
      await check("status", "Brynne");
      await check("status", "Carrying timber");
      if (desktop) {
        await p.waitForTimeout(475);
        await shot("builders-load");
      }
      const load = await save();
      const till = (s) => {
        while (world.tick < s.tick) step(world);
        assert.deepEqual(s, world);
      };
      till(load);
      assert.equal(load.workers[0].timber, 1);
      if (!desktop) {
        await p.reload();
        await ready();
        await hit("load");
        await seeBuilder();
        await builder.tap();
        await hit("speed");
        await check("speed", "3×");
      }
      await check("status", "Building");
      if (desktop) {
        const atProgress = async (n) =>
          p.waitForFunction((n) => {
            const progress = document
              .querySelector("#hint")
              .textContent.match(/(\d+)% built/);
            return progress && Number(progress[1]) >= n;
          }, n);
        await atProgress(30);
        await shot("builders-ribs");
        await atProgress(60);
        await shot("builders-frame");
      }
      await check("status", "Gate complete");
      await p.waitForTimeout(525);
      if (desktop || width === 320) await shot("builders-done-" + width);
      const done = await save();
      till(done);
      assert.ok(complete(done.sites[2]));
      await p.locator("#builders").waitFor();
      await check("speed", desktop ? "1×" : "3×");
      await wait(1350);
      const end = await save();
      till(end);
      assert.deepEqual(errors, []);
      console.log(
        width,
        world.tick,
        "builder tracking, timber, gate, return and replay passed",
      );
      if (film) {
        await p.close();
        await video.saveAs("builders.webm");
      }
    } finally {
      if (!p.isClosed()) await p.close();
      if (video) await video.delete();
    }
  }
} finally {
  await b.close();
}
