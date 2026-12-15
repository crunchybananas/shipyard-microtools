import { chromium } from "playwright";
import assert from "node:assert/strict";
import { morning, west, east } from "./crossroads.mjs";
import { step, restore, complete, gateCrew } from "./build/sim.js";
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
const film = process.argv.includes("--film");
const shot = process.argv.includes("--shot");
const origin = morning();
const lane = (p, g) => p.z === g.z && Math.abs(p.x - g.x) <= 1;
const taking = (w, g) => w.path.some((p) => lane(p, g));
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [568, 320],
  ]) {
    if (process.argv.includes("--desktop") && width !== 1280) continue;
    const size = { width, height },
      desktop = width === 1280,
      record = film && desktop;
    const p = await b.newPage({
      viewport: size,
      hasTouch: !desktop,
      ...(record ? { recordVideo: { dir: "node_modules", size } } : {}),
    });
    const video = p.video();
    try {
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      p.setDefaultTimeout(11500);
      const hit = (id) => (desktop ? p.click("#" + id) : p.tap("#" + id));
      const wait = (n) => p.waitForTimeout(n);
      const check = (id, text) =>
        p
          .locator("#" + id)
          .filter({ hasText: text })
          .waitFor();
      const save = async () => {
        await hit("save");
        return restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
      };
      const capture = async (name) => {
        const info = await p.evaluate(() => {
          const report = document.querySelector("#flowReport");
          const r = report.getBoundingClientRect();
          return [
            report.innerText,
            r.left,
            r.right,
            r.bottom,
            document.querySelector("footer").getBoundingClientRect().bottom,
          ];
        });
        assert.ok(
          info[1] >= 0 &&
            info[2] <= width &&
            info[3] < height &&
            info[4] <= height,
          JSON.stringify(info),
        );
        console.log(width, name, info[0]);
        if (shot && (desktop || name === "detour"))
          await p.screenshot({
            path: "reroute-" + width + "-" + name + ".jpg",
            quality: 93,
          });
      };
      const inspect = async (broken = false) => {
        await hit("load");
        await hit("map");
        await wait(100);
        const pt = await p.evaluate(
          async (broken) =>
            (await import("./build/engine.js")).groundProjector()(
              -6,
              3,
              broken ? 0.33 : 4,
            ),
          broken,
        );
        if (desktop) await p.mouse.click(pt.x, pt.y);
        else await p.touchscreen.tap(pt.x, pt.y);
        await hit("inspect");
        await wait(480);
        await hit("traffic");
      };
      await p.goto("http://127.0.0.1:8743/realm-rebuild/");
      await p.waitForFunction(() => !document.querySelector("#arrival"));
      await p.evaluate(
        (raw) => (localStorage["oakmoot.v2"] = raw),
        JSON.stringify(origin),
      );
      await inspect();
      await check("flowReport", "2 heading through");
      await hit("toggle");
      await check("flowReport", "2 via east gate");
      await wait(390);
      await capture("detour");
      const detour = await save();
      assert.ok(!west(detour).open && east(detour).open);
      for (const name of ["Brynne", "Sibyl"])
        assert.ok(
          taking(
            detour.workers.find((w) => w.name === name),
            east(detour),
          ),
        );
      await wait(Math.max(0, (3754 - detour.tick) * 50));
      await hit("weather");
      await check("status", "Damaged");
      await wait(980);
      await hit("weather");
      await check("flowReport", "Via breach");
      await check("ride", "Follow Brynne");
      assert.equal(
        await p.locator("#journeys text:visible").textContent(),
        "Brynne",
      );
      await capture("breach");
      const gap = await save();
      assert.equal(west(gap).hp, 0);
      assert.ok(taking(gap.workers[0], west(gap)));
      const atGap = restore(JSON.stringify(gap));
      let crossed = false;
      for (let j = 0; j < 100; j++) {
        step(atGap);
        const w = atGap.workers[0];
        if (lane({ x: w.x / 5, z: w.z / 5 }, west(atGap)) && w.cargo)
          crossed = true;
      }
      assert.ok(crossed);
      await wait(record ? 3500 : 1800);
      await inspect(true);
      const loaded = await save();
      while (gap.tick < loaded.tick) step(gap);
      assert.deepEqual(loaded, gap);
      await wait(Math.max(0, (3898 - loaded.tick) * 50));
      await hit("repair");
      await check("flowReport", "using breach");
      await capture("crew");
      await p.locator('#gatePins [data-focus][data-state="Closed"]').waitFor();
      await wait(500);
      await capture("restored");
      const end = await save();
      assert.ok(complete(west(end)) && west(end).hp === 2 && !west(end).open);
      assert.ok(!gateCrew(end, west(end)).length);
      assert.ok(end.workers.every((w) => !taking(w, west(end))));
      let around = false;
      for (let j = 0; j < 160; j++) {
        step(end);
        if (
          end.workers.some((w) => lane({ x: w.x / 5, z: w.z / 5 }, east(end)))
        )
          around = true;
        assert.ok(!gateCrew(end, west(end)).length);
      }
      assert.ok(around);
      assert.deepEqual(errors, []);
      await wait(record ? 4700 : 150);
    } catch (e) {
      console.log(await p.locator("aside").innerText());
      throw e;
    } finally {
      await p.close();
      if (video) {
        try {
          await video.saveAs("reroute.webm");
        } finally {
          await video.delete();
        }
      }
    }
  }
} finally {
  await b.close();
}
