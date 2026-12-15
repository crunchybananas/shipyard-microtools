import { annexes } from "./build/annex.js";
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
      const send = (type, id, data = {}) =>
        assert.equal(step(fresh, { type, id, tick: fresh.tick, ...data }), "");
      send("pave", 6);
      send("charter", 6);
      const a = annexes(fresh, fresh.sites[5])[0];
      send("build", 0, { plans: a.plans, link: a.draft.link });

      const load = async () => {
        await p.evaluate(
          (raw) => (localStorage["oakmoot.v2"] = raw),
          JSON.stringify(fresh),
        );
        await hit("load");
        await hit("map");
        await p.waitForTimeout(1460);
      };
      if (desktop) {
        await load();
        await shot("harvest-before");
        await wait(940);
      }
      // Allow the prior basket delivery to finish before starting the watch.
      while (fresh.tick < (film ? 5894 : 5938)) step(fresh);
      const farm = (t) => t.sites.find((h) => h.id === 25);
      assert.equal(fresh.workers.length, 15);
      assert.ok(fresh.sites.every(complete));
      await load();
      if (desktop || width === 390) await shot("harvest-after-" + width);
      await wait(720);
      const choose = async () => {
        await hit("milestone");
        await p.selectOption("#charterMarkets", "24");
        await check("charterFarm", "Croft #25");
      };
      await choose();
      await wait(1050);
      await hit("paveCharter");
      await check("charterRoad", "Mill road paved");
      await wait(760);
      await hit("charterFarm");
      await p.waitForTimeout(1200);
      await hit("pave");
      await hit("cart");
      await p.locator("#cart").waitFor({ state: "hidden" });
      await check("watch", "Watch harvest");
      const start = await save();
      assert.equal(farm(start).output, 15);
      assert.ok(farm(start).cart);
      assert.equal(start.tracks[3 + 64 * 6], 255);
      assert.equal(start.tracks[4 + 64 * 12], 255);
      await hit("watch");
      if (!desktop) {
        await check("watch", "Stop watch");
        await hit("watch");
        await p.reload();
        await ready();
        await hit("load");
        await choose();
        await hit("charterFarm");
        await hit("watch");
      }
      await check("watch", "Stop watch");
      await hit("speed");
      await check("status", "Harvesting barley");
      await check("speed", "1×");
      await p.waitForTimeout(1560);
      if (desktop || width === 390) await shot("harvest-cut-" + width);
      await check("status", "Handcart to mill");
      await p.waitForFunction(() =>
        document.getElementById("hint").textContent.includes("#14"),
      );
      if (desktop || width === 390) await shot("harvest-link-" + width);
      await check("hint", "#14 → #3");
      await check("status", "+6 grain at mill");
      await check("hint", "#14 → #3 → Mill");
      await p.waitForTimeout(430);
      if (desktop) await shot("harvest-mill");
      await check("speed", "3×");
      await check("watch", "Watch harvest");
      await wait(1310);
      const end = await save();
      assert.equal(farm(end).output, farm(start).output + 6);
      while (start.tick < end.tick) step(start);
      assert.deepEqual(start, end);
      assert.deepEqual(errors, []);
      console.log(
        width,
        "two paved gates, 15 residents, six delivered, restored pace and replay",
        end.tick,
      );
      if (film) {
        await p.close();
        await video.saveAs("harvest-watch.webm");
      }
    } finally {
      if (!p.isClosed()) await p.close();
      if (video) await video.delete();
    }
  }
} finally {
  await b.close();
}
