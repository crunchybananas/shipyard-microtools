import { annexes } from "./build/annex.js";
import { forecast, seconds } from "./build/forecast.js";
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

      const a = annexes(fresh, market(fresh))[0];
      assert.equal(
        step(fresh, {
          type: "build",
          tick: fresh.tick,
          plans: a.plans,
          link: a.shared.id,
        }),
        "",
      );
      for (let i = 0; i < 2441; i++) step(fresh);
      assert.equal(fresh.workers.length, 15);
      await p.evaluate(
        (raw) => (localStorage["oakmoot.v2"] = raw),
        JSON.stringify(fresh),
      );
      await hit("load");
      await hit("milestone");
      await p.selectOption("#charterMarkets", "24");
      await hit("charterGate");
      await p.waitForTimeout(1360);
      await hit("review");
      const tick = async () =>
        Number(await p.getAttribute("#forecastBook", "data-tick"));
      const initialTick = await tick();
      await wait(650);
      await hit("forkBack");
      await p.waitForTimeout(170);
      await hit("review");
      const at = await tick();
      assert.ok(at > initialTick);
      while (fresh.tick < at) step(fresh);
      const prediction = forecast(fresh, a.shared);
      const t = prediction.trips.find((w) => w.name === "Ivor");
      assert.ok(
        t && t.closed.via.includes(23) && t.delay > 0,
        JSON.stringify({ at }),
      );
      if (prediction.trips.length > 1) {
        await p.selectOption("#tripList", String(prediction.trips.at(-1).id));
        await wait(1160);
      }
      await p.selectOption("#tripList", String(t.id));
      await check("forkCommit", "Ivor");
      await check("forkResult", seconds(t.delay));
      await check("forkClosed", seconds(t.closed.ticks));
      await wait(1730);
      if (width === 390 || desktop) await shot("forecast-" + width);
      assert.equal(await tick(), at);
      await hit("forkCommit");
      await check("hint", "Expected " + seconds(t.closed.ticks));
      const predict = await save();
      assert.equal(
        step(fresh, { type: "closeWhenClear", id: a.shared.id, tick: at }),
        "",
      );
      while (fresh.tick < predict.tick) step(fresh);
      assert.deepEqual(predict, fresh);
      await p.waitForTimeout(1800);
      if (desktop) await shot("forecast-route");
      if (!film) {
        await hit("speed");
        await hit("speed");
      }
      await check("hint", "As forecast");
      await check("hint", seconds(t.closed.ticks));
      if (desktop) await shot("forecast-arrived");
      await wait(1230);
      await hit("cancel");
      await check("toggle", "Open gate");
      const end = await save();
      while (fresh.tick < end.tick) step(fresh);
      assert.deepEqual(end, fresh);
      assert.equal(a.shared.open, false);
      assert.deepEqual(errors, []);
      console.log(
        width,
        at,
        t.open.ticks,
        t.closed.ticks,
        t.closed.via,
        "forecast, cancel, pause, follow, arrival and replay passed",
      );
      if (film) {
        await p.close();
        await video.saveAs("forecast.webm");
      }
    } finally {
      if (!p.isClosed()) await p.close();
      if (video) await video.delete();
    }
  }
} finally {
  await b.close();
}
