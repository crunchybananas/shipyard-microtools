import { restore, route, complete } from "./build/sim.js";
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
      if (width === 390) {
        await p.goto("http://127.0.0.1:8743/");
        await p
          .getByRole("link", { name: "Open Realm Rebuild demo", exact: true })
          .tap();
        await p.waitForURL("**/realm-rebuild/");
      } else if (!film) await p.goto("http://127.0.0.1:8743/realm-rebuild/");
      if (!film) {
        await ready();
        await p.locator("#visitTown").waitFor();
      }
      const pause = (t) => p.waitForTimeout(film ? t : 220);
      const check = (id, text) =>
        p
          .locator("#" + id)
          .filter({ hasText: text })
          .waitFor({ timeout: 6700 });
      if (desktop && !film) await shot("opening");
      await p.goto("http://127.0.0.1:8743/realm-rebuild/?town");
      await ready();
      await check("status", "Two wards");
      await pause(1720);
      const select = async (y) => {
        const pt = await p.evaluate(
          async (y) =>
            (await import("./build/engine.js")).groundProjector()(-6, 3, y),
          y,
        );
        if (desktop) await p.mouse.click(pt.x, pt.y);
        else await p.touchscreen.tap(pt.x, pt.y);
        console.log(
          width,
          y,
          Math.round(pt.x),
          Math.round(pt.y),
          await p.textContent("#status"),
        );
        await check("inspect", "Inspect");
        await hit("inspect");
        await p.waitForTimeout(film ? 1760 : 980);
        await check("face0", "Sheaf");
        assert.ok(await p.isHidden("#face1"));
      };
      await select(4.18);
      await check("cross", "Send through");
      await hit("toggle");
      await check("toggle", "Open gate");
      await check("cross", "Send around");
      await pause(1160);
      const distance = (s) =>
        route(s, { x: -6, z: 2 }, [{ x: -6, z: 4 }])?.length;
      const shut = await save();
      assert.ok(distance(shut) > 2);
      assert.equal(shut.sites[2].hp, 3);
      for (const hp of [2, 1, 0]) {
        await hit("weather");
        await pause(1080);
        if (hp === 1 && desktop) await shot("welcome-storm");
      }
      await check("cross", "Send through");
      await check("face0", "Furled");
      const breach = await save();
      assert.equal(breach.sites[2].hp, 0);
      assert.equal(distance(breach), 2);
      if (desktop || width === 390) await shot("welcome-breach-" + width);
      await pause(900);
      if (!film) {
        await p.reload();
        await ready();
      }
      await hit("load");
      await hit("map");
      await p.waitForTimeout(1220);
      await select(1.2);
      await check("cross", "Send through");
      await check("face0", "Furled");
      const loaded = await save();
      assert.equal(distance(loaded), 2);
      assert.equal(loaded.sites[2].hp, 0);
      await hit("repair");
      await hit("speed");
      await hit("speed");
      await check("cross", "Send around");
      await pause(1610);
      const repaired = await save();
      assert.equal(repaired.sites[2].hp, 3);
      assert.ok(complete(repaired.sites[2]));
      assert.equal(repaired.sites[2].open, false);
      assert.ok(distance(repaired) > 2);
      await hit("toggle");
      await check("toggle", "Close gate");
      await check("cross", "Send through");
      await pause(1260);
      if (desktop) await shot("welcome-open");
      console.log(
        width,
        "gate routes",
        distance(shut),
        distance(breach),
        distance(loaded),
        distance(repaired),
        distance(await save()),
      );
      assert.deepEqual(errors, []);
      if (film) {
        await p.close();
        await video.saveAs("welcome.webm");
      }
    } finally {
      if (!p.isClosed()) await p.close();
      if (video) await video.delete();
    }
  }
} finally {
  await b.close();
}
