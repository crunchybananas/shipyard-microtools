import { chromium } from "playwright";
import assert from "node:assert/strict";
import { freightTown } from "./freight-town.mjs";
import { restore, freightTicks, step } from "./build/sim.js";
import { freightPose } from "./build/freight.js";
const arrival = process.argv.includes("--arrival");
const film = process.argv.includes("--film");
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height, bread] of [
    [390, 844, false],
    [740, 360, true],
    [1280, 800, true],
  ]) {
    const size = { width, height },
      record = film && width === 1280;
    const p = await b.newPage({
      viewport: size,
      hasTouch: true,
      ...(record ? { recordVideo: { dir: "node_modules", size } } : {}),
    });
    const video = p.video();
    try {
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      p.setDefaultTimeout(10000);
      const tap = (id) => p.tap("#" + id);
      const wait = (n) => p.waitForTimeout(n);
      const text = (id, t) =>
        p
          .locator("#" + id)
          .filter({ hasText: t })
          .waitFor();
      const load = async () => {
        await tap("load");
        await text("status", "restored");
      };
      const save = async () => {
        await tap("save");
        return restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
      };
      const follow = async () => {
        await tap("vista");
        await text("vista", "Cargo");
        await wait(record && !arrival ? 1200 : 180);
        await tap("vista");
        await text("status", bread ? "Fresh bread" : "Grain");
        await wait(670);
      };
      const check = async () => {
        const cam = await p.evaluate(async () => ({
          ...(await import("./build/engine.js")).cam,
        }));
        const s = await save(),
          f = s.freight.at(-1);
        assert.equal(f.bread, bread);
        const { bed } = freightPose(s.tick - f.tick);
        assert.ok(Math.hypot(cam.x - bed.x, cam.z - bed.z) < 1.55);
        assert.equal(s.coins, bread ? 11 : 7);
        return s;
      };
      const town = freightTown(bread, arrival ? 0 : 365);
      if (arrival) {
        assert.equal(
          step(town, { type: "tradeRoute", tick: town.tick, id: 3 }),
          "",
        );
        while (town.tick - town.freight[0].tick < 1184) step(town);
        assert.equal(town.freight.length, 1);
      }
      await p.goto("http://127.0.0.1:8743/realm-rebuild/");
      await text("status", "Choose");
      await p.evaluate(
        (raw) => (localStorage["oakmoot.v2"] = raw),
        JSON.stringify(town),
      );
      if (arrival && width === 1280)
        for (let j = 0; j < 3; j++) await tap("light");
      await load();
      await follow();
      if (arrival) {
        await text("status", "East granary");
        await wait(1270);
        const saved = await save();
        const age = saved.tick - saved.freight[0].tick;
        assert.ok(age >= 1221 && age < 1284, "Unexpected door timing " + age);
        if (process.argv.includes("--shot"))
          await p.screenshot({ path: "depot-" + width + ".jpg", quality: 94 });
        if (!record) {
          await load();
          await follow();
          await text("status", "East granary");
          const restored = await save();
          assert.deepEqual(restored.freight, saved.freight);
        }
        await text("status", "Delivered to the east granary");
        await wait(930);
        const final = await save();
        assert.equal(final.freight.length, 0);
        assert.ok(final.tick >= saved.freight[0].tick + freightTicks);
        assert.deepEqual(errors, []);
        assert.ok(
          Math.abs(
            (await p.evaluate(
              async () => (await import("./build/engine.js")).cam.x,
            )) + 16,
          ) < 1.4,
        );
        console.log(
          "Cart crossed granary threshold and returned to bridge",
          width,
          age,
        );
        continue;
      }
      const saved = await check();
      if (record) await wait(1100);
      if (process.argv.includes("--shot"))
        await p.screenshot({ path: "freight-" + width + ".jpg", quality: 93 });
      await load();
      await follow();
      const second = await check();
      assert.deepEqual(second.freight, saved.freight);
      assert.ok(second.tick > saved.tick && second.tick - saved.tick < 95);
      await tap("speed");
      if (record) await wait(3400);
      await tap("speed");
      await text("status", "Delivered to the east granary");
      await wait(280);
      const final = await save();
      assert.ok(final.tick >= town.freight[0].tick + freightTicks);
      assert.ok(!final.freight.some((f) => f.tick === town.freight[0].tick));
      assert.equal(
        await p.evaluate(() =>
          document.querySelector("canvas").getContext("webgl2").getError(),
        ),
        0,
      );
      assert.deepEqual(errors, []);
      console.log(
        "Follow export, restore, delivery and return",
        width,
        saved.tick,
        second.tick,
        final.tick,
      );
    } finally {
      await p.close();
      if (video) {
        try {
          await video.saveAs(arrival ? "granary.webm" : "freight.webm");
        } finally {
          await video.delete();
        }
      }
    }
  }
} finally {
  await b.close();
}
