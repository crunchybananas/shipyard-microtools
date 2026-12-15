import { chromium } from "playwright";
import assert from "node:assert/strict";
import { Layout } from "./build/layout.js";
import { charterReport, premium } from "./build/sim.js";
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
      const fresh = initial();
      const l = new Layout();
      l.marketQuarter();
      assert.equal(
        step(fresh, { type: "build", tick: 0, plans: l.plans(fresh) }),
        "",
      );
      while (fresh.tick < 3490) step(fresh);
      assert.ok(fresh.sites.every(complete));
      const market = (s) => s.sites.find((h) => h.kind === "market");
      const report = (s) => charterReport(s, market(s));

      for (const type of ["pave", "charter"])
        assert.equal(
          step(fresh, { type, id: market(fresh).id, tick: fresh.tick }),
          "",
        );
      await p.evaluate(
        (raw) => (localStorage["oakmoot.v2"] = raw),
        JSON.stringify(fresh),
      );
      await hit("load");
      await hit("map");
      await wait(1000);
      await hit("milestone");
      await p.selectOption("#charterMarkets", "6");
      await check("charterState", "Chartered");
      await wait(780);
      await hit("extendWard");
      await check("wardVia", "4 crowns");
      await check("wardOuter", "5 crowns");
      if (width === 390) await shot("ward-choice");
      await wait(1620);
      await p.selectOption("#wardSide", "North");
      await check("wardVia", "#12");
      await wait(810);
      await hit("wardBack");
      await hit("extendWard");
      await hit("wardEdit");
      await check("place", "Build 19");
      await p.waitForTimeout(1330);
      if (desktop) await shot("ward-plan");
      if (process.argv.includes("--survey") && (desktop || width === 390))
        await p.screenshot({
          path: "survey-ward-" + width + ".jpg",
          quality: 94,
        });
      await hit("gate");
      const { x, y } = await p.evaluate(async () =>
        (await import("./build/engine.js")).groundProjector()(3, 6),
      );
      await wait(580);
      if (desktop) await p.mouse.click(x, y);
      else await p.touchscreen.tap(x, y);
      await check("place", "Build 18");
      await wait(630);
      await hit("undo");
      await check("place", "Build 19");
      await wait(620);
      await hit("place");
      await wait(680);
      if (process.argv.includes("--survey") && desktop)
        await p.screenshot({ path: "survey-link.jpg", quality: 94 });
      const started = await save();
      const seam = (s) => s.sites.find((h) => h.id === 14);
      assert.ok(seam(started).fittingGate);
      if (!film) {
        await p.reload();
        await ready();
      }
      await hit("load");
      await hit("speed");
      await hit("speed");
      await check("speed", "6×");
      await hit("map");
      await p.waitForTimeout(11400);
      const end = await save();
      assert.equal(seam(end).kind, "gate");
      assert.ok(seam(end).open);
      assert.ok(end.sites.every(complete));
      while (started.tick < end.tick) step(started);
      assert.deepEqual(started, end);
      assert.equal(premium(end, market(end)), 1);
      {
        await hit("milestone");
        await p.selectOption("#charterMarkets", "24");
        await check("charterGate", "#14");
        await wait(1260);
        await hit("charterGate");
        await p.waitForTimeout(1680);
        await check("traffic", "Close-up");
        await check("ride", "Follow");
        assert.equal(await p.locator("#gatePins span").count(), 3);
        const bounds = await p.evaluate(() =>
          Array.from(document.querySelectorAll("#gatePins span"), (e) => {
            const r = e.getBoundingClientRect();
            return [r.left, r.top, r.right, r.bottom];
          }),
        );
        for (const [x, y, right, bottom] of bounds)
          assert.ok(
            x >= 0 && right <= width && y >= 0 && bottom <= height,
            JSON.stringify(bounds),
          );
        await hit("speed");
        await check("speed", "1×");
        await check("ride", "Follow");
        if (desktop) await shot("ward-traffic");
        await wait(3300);
        await check("ride", "Follow");
        await hit("ride");
        await p.waitForTimeout(1370);
        await wait(1230);
        await hit("cancel");
        await check("traffic", "Close-up");
        await hit("traffic");
        await check("traffic", "Traffic");
        await p.waitForTimeout(1560);
        if (desktop) await shot("ward-built");
      }
      await wait(950);
      assert.deepEqual(errors, []);
      console.log(
        width,
        end.tick,
        end.workers.length,
        "two wards, saved fitting, routes and replay passed",
      );
      if (film) {
        await p.close();
        await video.saveAs("annex.webm");
      }
    } finally {
      if (!p.isClosed()) await p.close();
      if (video) await video.delete();
    }
  }
} finally {
  await b.close();
}
