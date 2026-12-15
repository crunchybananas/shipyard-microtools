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
      await p.evaluate(
        (raw) => (localStorage["oakmoot.v2"] = raw),
        JSON.stringify(fresh),
      );
      await hit("load");
      await hit("map");
      await wait(1240);
      await hit("milestone");
      await check("charterRoad", "Pave the mill route");
      assert.ok(await p.isDisabled("#signCharter"));
      if (width === 390) await shot("charter-map");
      await wait(1640);
      await hit("paveCharter");
      await check("charterRoad", "Mill road paved");
      await wait(1080);
      await hit("signCharter");
      await p.locator("#charterBook").waitFor({ state: "hidden" });
      await check("charter", "Chartered");
      if (height >= 480) await check("hint", "Charter active");
      if (desktop) {
        await p.waitForTimeout(1550);
        await shot("charter-stall");
      }
      const issued = await save();
      assert.equal(premium(issued, market(issued)), 1);
      const gate = report(issued).gate.id;
      assert.equal(gate, 3);
      if (desktop) {
        await hit("watch");
        await check("status", "+4 crowns");
        await wait(1280);
        await p.locator("#charter").waitFor();
      }
      if (!desktop) {
        await hit("speed");
        await hit("speed");
        for (let i = 0; i < 20; i++) {
          await p.waitForTimeout(240);
          if (market(await save()).charter > 0) break;
        }
        assert.ok(market(await save()).charter > 0);
        await hit("speed");
      }
      await hit("charter");
      await check("charterState", "Chartered");
      await wait(910);
      await hit("charterWall");
      await wait(1420);
      await hit("weather");
      await wait(780);
      await hit("weather");
      await p.locator("#repair").waitFor();
      await wait(1300);
      const broken = await save();
      assert.ok(!report(broken).active);
      assert.equal(report(broken).gap.hp, 0);
      await p.reload();
      await ready();
      await hit("load");
      await hit("milestone");
      await check("charterState", "Suspended");
      await check("charterWall", "Repair the breach");
      assert.equal(
        await p.inputValue("#charterMarkets"),
        String(market(broken).id),
      );
      if (desktop) await shot("charter-breach");
      await wait(1310);
      await hit("charterWall");
      await wait(1180);
      const replay = await save();
      while (broken.tick < replay.tick) step(broken);
      assert.deepEqual(broken, replay);
      await hit("speed");
      await hit("repair");
      await p.locator("#repair").waitFor({ state: "hidden" });
      await p.locator("#weather").waitFor();
      await wait(840);
      const healed = await save();
      assert.equal(premium(healed, market(healed)), 1);
      assert.ok(market(healed).charter >= market(issued).charter);
      await hit("cancel");
      await hit("milestone");
      await p.selectOption("#charterMarkets", String(market(healed).id));
      await check("charterState", "Chartered");
      await wait(1120);
      await hit("charterVisit");
      await check("charter", "Chartered");
      if (height >= 480) await check("hint", "Charter active");
      await wait(1540);
      const end = await save();
      while (healed.tick < end.tick) step(healed);
      assert.deepEqual(healed, end);
      assert.deepEqual(errors, []);
      console.log(
        width,
        "charter paid, suspended, restored, repaired and replayed",
        market(end).charter,
      );
      if (film) {
        await p.close();
        await video.saveAs("charter.webm");
      }
    } finally {
      if (!p.isClosed()) await p.close();
      if (video) await video.delete();
    }
  }
} finally {
  await b.close();
}
