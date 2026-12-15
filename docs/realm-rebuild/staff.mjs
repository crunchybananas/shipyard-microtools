import { chromium } from "playwright";
import assert from "node:assert/strict";
import { restDay } from "./crossroads.mjs";
import { step, restore } from "./build/sim.js";
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
const s = restDay();
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    const desktop = width > 1000,
      film = desktop && process.argv.includes("--film"),
      size = { width, height };
    const p = await b.newPage({
      viewport: size,
      hasTouch: !desktop,
      ...(film ? { recordVideo: { dir: "node_modules", size } } : {}),
    });
    const errors = [],
      v = p.video();
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(8500);
    const hit = (id) => (desktop ? p.click("#" + id) : p.tap("#" + id));
    const ready = () =>
      p.waitForFunction(() => !document.querySelector("#arrival"));
    const tap = async (x, z) => {
      const q = await p.evaluate(
        async (a) =>
          (await import("./build/engine.js")).groundProjector()(...a),
        [x, z],
      );
      if (desktop) await p.mouse.click(q.x, q.y);
      else await p.touchscreen.tap(q.x, q.y);
    };
    const saved = async () => {
      await hit("save");
      return restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
    };
    const check = (id, text) =>
      p
        .locator("#" + id)
        .filter({ hasText: text })
        .waitFor();
    const shot = async (name) => {
      if (process.argv.includes("--shot"))
        await p.screenshot({ path: name + ".jpg", quality: 94 });
    };
    try {
      await p.goto("http://127.0.0.1:8743/realm-rebuild/");
      await ready();
      await p.evaluate(
        (raw) => (localStorage["oakmoot.v2"] = raw),
        JSON.stringify(s),
      );
      await hit("load");
      await hit("map");
      await tap(-6, 6);
      await hit("staff");
      await p.selectOption("#staffNames", "16");
      await check("staffPlan", "Lilian gets first choice");
      if (width === 390) await shot("staff-choice");
      assert.ok(
        await p
          .locator("#staffBook")
          .evaluate(
            (d) =>
              d.scrollWidth <= d.clientWidth &&
              d.scrollHeight <= d.clientHeight,
          ),
        String(width),
      );
      if (film) await p.waitForTimeout(900);
      await hit("staffSet");
      await check("staff", "Lilian");
      const first = await saved();
      assert.equal(first.workers[15].post, 5);
      await p.reload();
      await ready();
      await hit("load");
      await hit("stores");
      await check("member16 .post", "Croft #5");
      await hit("member16 .post");
      await check("staff", "Lilian");
      await hit("staff");
      assert.equal(await p.inputValue("#staffNames"), "16");
      await hit("staffBook form button");
      await hit("cancel");
      await hit("map");
      await tap(-6, -6);
      await hit("harvestPlan");
      await hit("grainChoices button:last-child");
      await check("grainChoices [aria-pressed=true]", "All");
      await hit("grainDone");
      await hit("stores");
      await hit("member16 .post");
      await hit("staff");
      await check("staffLive", "Lilian");
      await hit("staffWatch");
      await check("status", "Lilian");
      const working = await saved();
      assert.equal(working.workers.at(-1).job, 5);
      if (desktop) {
        await check("status", "Harvesting");
        await p.waitForTimeout(550);
        await shot("staff-harvest");
        await check("status", "Hauling grain");
        const carrying = await saved();
        assert.equal(carrying.workers.at(-1).cargo, 3);
        const delivered = (t) => t.sites.find((h) => h.id === 5).output;
        await p.waitForTimeout(6200);
        const finished = await saved();
        assert.equal(delivered(finished), delivered(working) + 3);
        while (working.tick < finished.tick) step(working);
        assert.deepEqual(finished, working);
        console.log("Lilian harvested, delivered, replayed", finished.tick);
      }
      await hit("stores");
      await hit("member16 .post");
      await hit("staff");
      await p.selectOption("#staffNames", "0");
      await hit("staffSet");
      await check("staff", "Staff");
      assert.equal((await saved()).workers.at(-1).post, undefined);
      assert.deepEqual(errors, []);
      console.log(width, "assigned, restored, visited, followed and cleared");
      await p.close();
      if (v) await v.saveAs("staff.webm");
    } finally {
      if (!p.isClosed()) await p.close();
      if (v) await v.delete();
    }
  }
} finally {
  await b.close();
}
