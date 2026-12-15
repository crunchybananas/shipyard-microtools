import { chromium } from "playwright";
import assert from "node:assert/strict";
import { restore, step } from "./build/sim.js";
import { threeGates } from "./three-gates.mjs";
const fresh = threeGates();
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    if (width !== 1280 && process.argv.includes("--desktop")) continue;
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

      await p.evaluate(
        (raw) => (localStorage["oakmoot.v2"] = raw),
        JSON.stringify(fresh),
      );
      await hit("load");
      await hit("map");
      await wait(1150);
      await hit("milestone");
      await p.selectOption("#charterMarkets", "24");
      await check("charterFarm", "Croft #25");
      await wait(780);
      await hit("charterFarm");
      await wait(1180);
      const start = await save();
      await hit("watch");
      await check("status", "Harvesting barley");
      await check("passageMap", "Croft #25");
      await hit("passageMap");
      assert.equal(
        await p.getAttribute("#passageMap", "aria-expanded"),
        "false",
      );
      await hit("passageMap");
      await check("status", "Handcart to mill");
      await check("passageMap", "Gate #14 · Sheaf");
      await check("hint", "#14");
      await check("passageMap", "Gate #12 · Sun");
      await p.waitForTimeout(510);
      await shot("passage-" + width);
      await check("hint", "#14 → #12");
      await check("passageMap", "Gate #41");
      await check("hint", "#14 → #12 → #41");
      await check("status", "+6 grain at mill");
      await check("hint", "#14 → #12 → #41 → Mill");
      await check("passageMap", "Delivered");
      await wait(670);
      if (desktop) await shot("passage-yard");
      await wait(690);
      const end = await save();
      assert.equal(end.sites[24].output, start.sites[24].output + 6);
      while (start.tick < end.tick) step(start);
      assert.deepEqual(start, end);
      console.log(width, "Three gates, +6 and replay", end.tick);
      assert.deepEqual(errors, []);
      if (film) {
        await p.close();
        await video.saveAs("passage.webm");
      }
    } finally {
      if (!p.isClosed()) await p.close();
      if (video) await video.delete();
    }
  }
} finally {
  await b.close();
}
