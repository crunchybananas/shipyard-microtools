import { annexes } from "./build/annex.js";
import { timeline } from "./build/timeline.js";
import { wallTargets, linkedWalls } from "./build/sim.js";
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
      const send = (type, id, data = {}) =>
        assert.equal(step(fresh, { type, id, tick: fresh.tick, ...data }), "");
      send("pave", 6);
      send("charter", 6);
      const a = annexes(fresh, fresh.sites[5])[0];
      send("build", 0, { plans: a.plans, link: a.draft.link });
      while (fresh.tick < 5894) step(fresh);
      assert.equal(fresh.workers.length, 15);
      send("walls", 3, {
        action: "Stone",
        ids: wallTargets(fresh, linkedWalls(fresh, 3), "Stone").map(
          (h) => h.id,
        ),
      });

      await p.evaluate(
        (raw) => (localStorage["oakmoot.v2"] = raw),
        JSON.stringify(fresh),
      );
      for (const id of ["load", "stores", "projectsTab", "projectTimes"])
        await hit(id);
      await hit("timeBack");
      await hit("projectTimes");
      const at = Number(await p.getAttribute("#projectBook", "data-tick"));
      while (fresh.tick < at) step(fresh);
      const baseline = timeline(fresh);
      await wait(1350);
      await p.selectOption("#timeChoice", "23");
      const estimate = timeline(fresh, 23);
      const finish = estimate.find((r) => r.id === 23).finish;
      assert.ok(finish > 0);
      assert.ok(!baseline.find((r) => r.id === 23).finish);
      assert.equal(
        await p.getAttribute("#timeRows .picked", "data-finish"),
        String(finish),
      );
      assert.ok(await p.locator("#timeRows .later").count());
      assert.ok(
        await p
          .locator("#projectBook")
          .evaluate(
            (d) =>
              d.scrollWidth <= d.clientWidth + 1 &&
              d.scrollHeight <= d.clientHeight + 1 &&
              document.querySelector("#timeRows").clientHeight > 60,
          ),
      );
      if (desktop || width === 320) await shot("timeline-" + width);
      await wait(2250);
      await hit("timeApply");
      send("schedule", 23, { schedule: "Next" });
      await p.locator("#project23 button").click();
      if (!film) {
        await hit("speed");
        await hit("speed");
      }
      await p.waitForTimeout((1000 * finish) / (20 * (film ? 1 : 6)) + 420);
      const end = await save();
      while (fresh.tick < end.tick) step(fresh);
      assert.ok(end.sites[22].masonry);
      assert.deepEqual(end, fresh);
      assert.deepEqual(errors, []);
      console.log(
        width,
        at,
        finish,
        "ticks, completed priority gate, save and replay passed",
      );
      if (film) {
        await p.close();
        await video.saveAs("timeline.webm");
      }
    } finally {
      if (!p.isClosed()) await p.close();
      if (video) await video.delete();
    }
  }
} finally {
  await b.close();
}
