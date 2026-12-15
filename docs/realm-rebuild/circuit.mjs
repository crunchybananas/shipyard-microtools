import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { chromium } from "playwright";
import { restore, step } from "./build/sim.js";
import { morning, west, east, close } from "./crossroads.mjs";
const origin = JSON.stringify(morning()),
  film = process.argv.includes("--film"),
  shot = process.argv.includes("--shot");
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    const size = { width, height },
      recording = film && width === 1280;
    const p = await b.newPage({
      viewport: size,
      hasTouch: true,
      ...(recording ? { recordVideo: { dir: "node_modules", size } } : {}),
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(9000);
    const hit = (id) => p.tap("#" + id);
    const save = async () => {
      await hit("save");
      return restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
    };
    const frame = async (x) =>
      p.evaluate(async (x) => {
        const { cam, groundProjector } = await import("./build/engine.js");
        const project = groundProjector();
        return {
          cam,
          roof: project(x, 3, 5.7).y,
          road: project(x, 3).y,
          top: Math.max(
            ...["header", "nav"].map(
              (t) => document.querySelector(t).getBoundingClientRect().bottom,
            ),
          ),
          bottom: document.querySelector("#controls").getBoundingClientRect()
            .top,
        };
      }, x);
    async function inspect(x) {
      await p.waitForFunction(() => !document.querySelector("#arrival"));
      await hit("load");
      await hit("map");
      await p.waitForTimeout(160);
      const plan = (await frame(x)).cam;
      const pt = await p.evaluate(
        async (x) =>
          (await import("./build/engine.js")).groundProjector()(x, 3, 4),
        x,
      );
      await p.touchscreen.tap(pt.x, pt.y);
      await hit("inspect");
      await p.waitForTimeout(1280);
      const f = await frame(x);
      console.log(
        width,
        x,
        f.roof.toFixed(),
        f.road.toFixed(),
        [f.top, f.bottom],
        await p.innerText("#hint"),
      );
      assert.ok(
        Math.abs(f.cam.x - x) < 0.04 &&
          f.roof >= f.top - 2 &&
          f.road <= f.bottom,
        JSON.stringify(f),
      );
      assert.equal(await p.getAttribute("#inspect", "aria-pressed"), "true");
      return plan;
    }
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await p.evaluate((raw) => (localStorage["oakmoot.v2"] = raw), origin);
    let plan = await inspect(-6);
    await hit("traffic");
    if (width === 1280) {
      const trial = await save();
      await p.waitForTimeout(Math.max(0, (close - trial.tick) * 50 - 60));
      await hit("toggle");
      await p.waitForTimeout(1100);
      const detours = await p
        .locator('#journeys g[data-route="around"]')
        .evaluateAll((els) => els.map((e) => e.dataset.worker));
      const lead = await p.locator("#journeys text:visible").allTextContents();
      assert.equal(lead.length, 1);
      assert.ok(["Brynne", "Sibyl"].includes(lead[0]), JSON.stringify(lead));
      assert.equal(await p.innerText("#ride"), "Follow " + lead[0]);
      for (const name of ["Brynne", "Sibyl"])
        assert.ok(detours.includes(name), JSON.stringify(detours));
      if (shot) await p.screenshot({ path: "gate-routes.jpg", quality: 94 });
      const mid = await save();
      let replay;
      const couriers = (s) => s.workers.filter((w) => [1, 7].includes(w.id));
      const going = (s, gate) =>
        couriers(s).every(
          (w) =>
            w.cargo &&
            w.path.some((q) => q.z === 3 && Math.abs(q.x - gate.x) <= 1),
        );
      for (let tick = close - 12; tick <= close + 12; tick++) {
        const s = restore(origin);
        while (s.tick < tick) step(s);
        if (!going(s, west(s))) continue;
        step(s, { tick, type: "closeWhenClear", id: west(s).id });
        while (s.tick < mid.tick) step(s);
        if (isDeepStrictEqual(s, mid)) {
          replay = s;
          console.log("West closing", tick, "saved", mid.tick);
          break;
        }
      }
      assert.ok(
        replay && !west(mid).open && going(mid, east(mid)),
        JSON.stringify(couriers(mid)),
      );
      await p.reload();
      plan = await inspect(6);
      await p.waitForTimeout(Math.max(0, (3810 - mid.tick) * 50 - 1650));
      if (shot) await p.screenshot({ path: "gate-traffic.jpg", quality: 94 });
      await p.waitForTimeout(1500);
      await hit("inspect");
      await p.waitForTimeout(4600);
      const final = await save();
      const crossed = new Set(),
        delivered = new Set();
      while (replay.tick < final.tick) {
        step(replay);
        for (const w of couriers(replay)) {
          if (w.z === 15 && Math.abs(w.x - 30) <= 5 && w.cargo)
            crossed.add(w.id);
          if (crossed.has(w.id) && !w.cargo) delivered.add(w.id);
        }
      }
      assert.deepEqual(replay, final);
      assert.equal(delivered.size, 2);
      console.log("Crossed and delivered after reload", final.tick);
    } else {
      await p.waitForTimeout(1070);
      assert.ok(Math.abs((await frame(-6)).cam.x) < 1);
      await p.locator("#ride:enabled").waitFor();
      assert.equal(await p.locator("#journeys text:visible").count(), 1);
      if (shot && width === 390)
        await p.screenshot({ path: "traffic-phone.jpg", quality: 92 });
      const buttons = await p
        .locator("footer button:visible")
        .evaluateAll((els) =>
          els.map((e) => {
            const b = e.getBoundingClientRect();
            return [b.y, b.x, b.right, e.scrollWidth - e.clientWidth];
          }),
        );
      assert.ok(
        buttons.every(
          ([y, x, right, clip]) =>
            Math.abs(y - buttons[0][0]) < 1 &&
            x >= 0 &&
            right <= width &&
            clip <= 1,
        ),
        JSON.stringify(buttons),
      );
      if (width === 390) {
        await p.mouse.move(160, 410);
        await p.mouse.wheel(0, -160);
        await p.waitForTimeout(180);
      }
      const trafficView = (await frame(-6)).cam;
      await hit("ride");
      await p.locator("#cancel").filter({ hasText: "Back to gate" }).waitFor();
      assert.equal(await p.locator("#journeys text").count(), 0);
      await p.waitForTimeout(660);
      await hit("next");
      if (width === 568) await p.keyboard.press("Escape");
      else await hit("cancel");
      await p.locator("#ride").waitFor();
      await p.waitForTimeout(1120);
      const resumed = (await frame(-6)).cam;
      if (width === 390) assert.deepEqual(resumed, trafficView);
      else assert.ok(Math.abs(resumed.x) < 1);
      await hit("inspect");
      await p.waitForTimeout(1400);
    }
    assert.equal(await p.locator("#journeys text").count(), 0);
    const end = (await frame(-6)).cam;
    for (const k in plan) assert.ok(Math.abs(plan[k] - end[k]) < 0.05, k);
    assert.deepEqual(errors, []);
    const video = p.video();
    await p.close();
    if (recording) {
      await video.saveAs("circuit.webm");
      await video.delete();
    }
  }
} finally {
  await b.close();
}
