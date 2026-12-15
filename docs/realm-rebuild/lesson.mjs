import { chromium } from "playwright";
import assert from "node:assert/strict";
import { starter } from "./build/lesson.js";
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
      const prompt = async (phrase) =>
        p.locator("#status").filter({ hasText: phrase }).waitFor();
      const started = Date.now();
      await wait(950);
      await hit("tour");
      await prompt("Build the mill");
      if (!desktop) {
        await hit("cancel");
        await hit("tour");
      }
      await wait(1350);
      await hit("place");
      if (!film) await hit("speed");
      await prompt("Close the gate");
      await wait(950);
      await hit("toggle");
      await prompt("Test the detour");
      assert.match(await p.innerText("#hint"), /22 m/);
      if (width === 390) {
        const closed = await save();
        assert.equal(starter(closed).open, false);
        await p.reload();
        await ready();
        await hit("load");
        await hit("tour");
        await prompt("Test the detour");
      }
      if (!film) {
        await hit("speed");
        await hit("speed");
      }
      await wait(1150);
      await hit("cross");
      await prompt("goes around");
      await p.waitForTimeout(2220);
      if (desktop) await shot("lesson-detour");
      await prompt("Reopen the gate");
      await wait(950);
      await hit("toggle");
      if (desktop) {
        await prompt("Opening the gate");
        await p.waitForTimeout(460);
        await shot("lesson-fold");
      }
      await prompt("Test the shortcut");
      await p.waitForTimeout(1040);
      await hit("cross");
      await prompt("takes the shortcut");
      await p.waitForTimeout(1010);
      if (desktop) await shot("lesson-open");
      await prompt("Gate tour complete");
      console.log(width, "tour completed in", (Date.now() - started) / 1000);
      await wait(1150);
      if (width === 320) {
        await hit("cancel");
        await save();
        await p.reload();
        await ready();
        await hit("load");
        await prompt("restored");
      }
      await hit("found");
      await p.locator("#place").filter({ hasText: "Build 17" }).waitFor();
      await wait(1390);
      await hit("place");
      await p.locator("#place").waitFor({ state: "hidden" });
      const built = await save();
      assert.equal(built.sites.length, 22);
      assert.equal(built.sites.filter((h) => h.kind === "gate").length, 1);
      assert.equal(built.sites[2].open, true);
      if (desktop) {
        await hit("speed");
        await hit("speed");
        await p.waitForTimeout(13900);
        const town = await save();
        assert.ok(town.sites.every(complete));
        assert.ok(town.coins > 0);
      }
      await p.reload();
      await ready();
      await hit("load");
      await p.waitForFunction(() => document.querySelector("#found").hidden);
      const final = await save();
      while (built.tick < final.tick) step(built);
      assert.deepEqual(built, final);
      assert.deepEqual(
        await p.evaluate(() => {
          const gl = document.querySelector("canvas").getContext("webgl2");
          return [
            gl.isContextLost(),
            gl.getError(),
            gl.getVertexAttrib(6, gl.VERTEX_ATTRIB_ARRAY_ENABLED),
          ];
        }),
        [false, 0, false],
      );
      assert.deepEqual(errors, []);
      console.log(
        width,
        "market quarter, construction, reload and replay passed",
        final.tick,
      );
      if (film) {
        await p.close();
        await video.saveAs("lesson.webm");
      }
    } finally {
      if (!p.isClosed()) await p.close();
      if (video) await video.delete();
    }
  }
} finally {
  await b.close();
}
