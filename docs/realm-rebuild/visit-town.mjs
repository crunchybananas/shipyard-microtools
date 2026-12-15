import { restore, step, complete, charterReport } from "./build/sim.js";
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

      const check = (id, str) =>
        p
          .locator("#" + id)
          .filter({ hasText: str })
          .waitFor({ state: "visible", timeout: 6600 });
      const wait = (n) => p.waitForTimeout(film ? n : 150);
      const raw = () => p.evaluate(() => localStorage["oakmoot.v2"]);
      await save();
      const prior = await raw();
      await wait(700);
      if (width === 568 || width === 320) {
        await p.goto(p.url() + "?town");
        await ready();
      } else await hit("visitTown");
      await check("status", "Two wards");
      assert.equal(await raw(), prior);
      await p.waitForTimeout(580);
      if (desktop || width === 390) await shot("visit-" + width);
      await wait(1770);
      await hit("milestone");
      await p.selectOption("#charterMarkets", "6");
      await wait(900);
      await hit("extendWard");
      await wait(1060);
      await hit("wardEdit");
      await check("place", "Build 12");
      await p.waitForTimeout(film ? 1960 : 720);
      if (desktop) await shot("third-plan");
      await hit("place");
      await wait(850);
      const started = await save();
      assert.equal(started.sites.length, 51);
      assert.ok(started.sites[11].fittingGate);
      await hit("speed");
      await hit("speed");
      await p.waitForTimeout(5220);
      await hit("speed");
      const grown = await save();
      assert.ok(grown.sites.every(complete));
      assert.equal(grown.sites[11].kind, "gate");
      assert.ok(grown.sites[11].masonry);
      while (started.tick < grown.tick) step(started);
      assert.deepEqual(started, grown);
      await hit("milestone");
      await p.selectOption("#charterMarkets", "42");
      await wait(980);
      await hit("paveCharter");
      await check("charterRoad", "Mill road paved");
      await wait(860);
      await hit("signCharter");
      await check("charter", "Chartered");
      await wait(1310);
      const signed = await save();
      assert.equal(signed.workers.length, 16);
      assert.equal(signed.sites[41].banner, "Sun");
      if (!film) {
        await p.reload();
        await ready();
      }
      await hit("load");
      await hit("map");
      await p.waitForTimeout(film ? 1900 : 770);
      if (desktop || width === 390) await shot("three-wards-" + width);
      const loaded = await save();
      while (signed.tick < loaded.tick) step(signed);
      assert.deepEqual(signed, loaded);
      assert.equal(
        loaded.sites.filter(
          (h) => h.charter !== undefined && charterReport(loaded, h).active,
        ).length,
        3,
      );
      await hit("milestone");
      await p.selectOption("#charterMarkets", "42");
      await hit("seeBanner");
      await p.waitForTimeout(film ? 2550 : 1390);
      if (desktop) await shot("third-passage");
      console.log(
        width,
        "expanded through a stone gate, 16 people, three charters and reload",
        grown.tick,
        signed.tick,
      );
      assert.deepEqual(errors, []);
      if (film) {
        await p.close();
        await video.saveAs("visit-town.webm");
      }
    } finally {
      if (!p.isClosed()) await p.close();
      if (video) await video.delete();
    }
  }
} finally {
  await b.close();
}
