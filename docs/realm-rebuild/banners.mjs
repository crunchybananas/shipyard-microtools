import { twoWards } from "./mill-yard.mjs";
import { standards } from "./build/banners.js";
import { restore } from "./build/sim.js";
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

      const { s, send } = twoWards();
      send("charter", 24);
      await p.evaluate(
        (raw) => (localStorage["oakmoot.v2"] = raw),
        JSON.stringify(s),
      );
      const wait = (n) => p.waitForTimeout(n),
        pause = (n) => wait(film ? n : 240);
      const check = (id, str) =>
        p
          .locator("#" + id)
          .filter({ hasText: str })
          .waitFor({ state: "visible", timeout: 4600 });
      const charter = async () => {
        await hit("milestone");
        await p.selectOption("#charterMarkets", "24");
      };
      await hit("load");
      await hit("light");
      await charter();
      await check("charterFee", "Heron");
      await pause(1320);
      await hit("bannerSun");
      await check("charterFee", "Sun");
      await pause(1130);
      await hit("seeBanner");
      await check("face1", "Sun #24");
      await wait(film ? 2700 : 1350);
      if (desktop || width === 390) await shot("sun-ward-" + width);
      await hit("face0");
      await check("face0", "Sheaf #6");
      await wait(film ? 2740 : 1260);
      if (desktop) await shot("sheaf-ward");
      await hit("weather");
      await pause(1180);
      await hit("weather");
      await check("face1", "Furled");
      await check("face0", "Furled");
      await wait(film ? 2000 : 650);
      const mid = await save();
      assert.equal(mid.sites[13].hp, 0);
      assert.equal(mid.sites[23].banner, "Sun");
      assert.equal(standards(mid).filter((f) => f.active).length, 0);
      await pause(640);
      await hit("load");
      await charter();
      await check("charterFee", "Sun · Furled");
      await pause(1310);
      await hit("seeBanner");
      await wait(film ? 1790 : 1170);
      if (desktop) await shot("furled");
      await hit("repair");
      await hit("speed");
      await hit("speed");
      await p.waitForFunction(
        () => document.querySelector("#face1").textContent === "Sun #24",
        {},
        { timeout: 6400 },
      );
      await wait(film ? 1900 : 240);
      const end = await save();
      assert.equal(standards(end).filter((f) => f.active).length, 4);
      console.log(
        width,
        "Both wards suspended, loaded, restored",
        mid.tick,
        end.tick,
      );
      assert.deepEqual(errors, []);
      if (film) {
        await p.close();
        await video.saveAs("banners.webm");
      }
    } finally {
      if (!p.isClosed()) await p.close();
      if (video) await video.delete();
    }
  }
} finally {
  await b.close();
}
