import { chromium } from "playwright";
import assert from "node:assert/strict";
import { ringRoad } from "./crossroads.mjs";
import { streetTown, pins as normal } from "./street-town.mjs";
import { streetPlan, paved } from "./build/sim.js";
const loop = process.argv.includes("--loop");
const { s, pins } = loop ? ringRoad() : { s: streetTown(), pins: normal };
const q = streetPlan(s, pins, loop);
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    const p = await b.newPage({ viewport: { width, height }, hasTouch: true });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(5000);
    const hit = (id) => (width >= 1000 ? p.click("#" + id) : p.tap("#" + id));
    const tap = async ({ x, z }) => {
      const [u, v, tag] = await p.evaluate(
        async ([x, z]) => {
          const { x: u, y: v } = (
            await import("./build/engine.js")
          ).groundProjector()(x, z);
          return [u, v, document.elementFromPoint(u, v)?.tagName];
        },
        [x, z],
      );
      assert.equal(tag, "CANVAS", JSON.stringify({ x, z, u, v, width }));
      if (width >= 1000) await p.mouse.click(u, v);
      else await p.touchscreen.tap(u, v);
    };
    const save = async () => {
      await hit("save");
      return p.evaluate(() => JSON.parse(localStorage["oakmoot.v2"]));
    };
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await p.getByText("Choose a building", { exact: false }).waitFor();
    await p.evaluate(
      (s) => (localStorage["oakmoot.v2"] = JSON.stringify(s)),
      s,
    );
    await hit("load");
    await hit("map");
    await tap({ x: 6, z: loop ? 6 : 0 });
    await hit("streets");
    await p.getByText("Streets · start", { exact: false }).waitFor();
    await tap({ x: loop ? 0 : -6, z: 3 });
    await p.locator("#status").filter({ hasText: "No passage" }).waitFor();
    if (loop) await hit("wide");
    const add = (point) => (point.loop ? hit("loop") : tap(point));
    for (const point of pins) await add(point);
    await p
      .locator("#place")
      .filter({ hasText: "Pave · " + q.cost })
      .waitFor();
    if (width >= 1000) await p.keyboard.press("Backspace");
    else await hit("undo");
    await add(pins.at(-1));
    await p
      .locator("#place")
      .filter({ hasText: "Pave · " + q.cost })
      .waitFor();
    if (process.argv.includes("--shot") && (width === 1280 || width === 390))
      await p.screenshot({
        path: (loop ? "ring-road-" : "streets-") + width + ".jpg",
        quality: 92,
      });
    await hit("place");
    const paths = (state) =>
      Object.keys(state.tracks).filter((k) => state.tracks[k] === paved);
    const expected = q.cells.map((p) => String(p.x + 64 * p.z)).sort();
    assert.deepEqual(paths(await save()).sort(), expected);
    await p.reload();
    await p.getByText("Choose a building", { exact: false }).waitFor();
    await hit("load");
    assert.deepEqual(paths(await save()).sort(), expected);
    if (width === 1280 && process.argv.includes("--lanterns")) {
      await p.evaluate(async () => {
        const { cam } = await import("./build/engine.js");
        Object.assign(cam, { x: -5, z: 1, yaw: 1.86, dist: 7, pitch: 0.37 });
      });
      for (const [file, n] of [
        ["cobbles", 0],
        ["streetlights", 3],
      ]) {
        for (let j = 0; j < n; j++) await hit("light");
        await p.waitForTimeout(250);
        await p.screenshot({
          path: file + ".jpg",
          clip: { x: 0, y: 128, width: 1280, height: 476 },
          quality: 94,
        });
      }
    }
    assert.deepEqual(errors, []);
    console.log(width, height, expected.length, "m² restored");
    await p.close();
  }
} finally {
  await b.close();
}
