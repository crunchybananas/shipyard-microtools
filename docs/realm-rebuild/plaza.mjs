import { chromium } from "playwright";
import assert from "node:assert/strict";
import { plazaTown, pins } from "./commons.mjs";
import { streetPlan, paved, step, restore } from "./build/sim.js";
const s = plazaTown(),
  q = streetPlan(s, pins);
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    const film = width === 1280 && process.argv.includes("--film");
    const size = { width, height };
    const p = await b.newPage({
      viewport: size,
      hasTouch: true,
      ...(film ? { recordVideo: { dir: "node_modules", size } } : {}),
    });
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
    await tap({ x: 6, z: 0 });
    await hit("streets");
    await p.getByText("Streets · start", { exact: false }).waitFor();
    await hit("plaza");
    await tap({ x: 6, z: 0 });
    await p.getByText("Choose an empty plot", { exact: false }).waitFor();
    await tap(pins[0]);
    await p.locator("#status").filter({ hasText: "1 plaza" }).waitFor();
    await hit("undo");
    await hit("plaza");
    for (const point of pins) await tap(point);
    await p
      .locator("#place")
      .filter({ hasText: "Pave · " + q.cost })
      .waitFor();
    if (width >= 1000) await p.keyboard.press("Backspace");
    else await hit("undo");
    await tap(pins.at(-1));
    await p
      .locator("#place")
      .filter({ hasText: "Pave · " + q.cost })
      .waitFor();
    if (process.argv.includes("--shot") && (width === 1280 || width === 390))
      await p.screenshot({ path: "plaza-" + width + ".jpg", quality: 92 });
    await hit("place");
    const paths = (state) =>
      Object.keys(state.tracks).filter((k) => state.tracks[k] === paved);
    const expected = q.cells.map((p) => String(p.x + 64 * p.z)).sort();
    const raw = await save();
    const replay = restore(JSON.stringify(raw));
    assert.deepEqual(paths(raw).sort(), expected);
    assert.ok(replay.workers.some((w) => w.visit));
    await p.reload();
    await p.getByText("Choose a building", { exact: false }).waitFor();
    await hit("load");
    assert.deepEqual(paths(await save()).sort(), expected);
    assert.deepEqual((await save()).plazas, [{ x: 0, z: 6 }]);
    if (width === 1280 && process.argv.includes("--shot")) {
      await p.evaluate(async () =>
        Object.assign((await import("./build/engine.js")).cam, {
          x: 0,
          z: 6.6,
          yaw: -0.18,
          dist: 11,
          pitch: 0.76,
        }),
      );
      await p.waitForTimeout(2100);
      await p.screenshot({
        path: "plaza.jpg",
        quality: 94,
        clip: { x: 0, y: 120, width: 1280, height: 500 },
      });
    }
    if (film) {
      await p.evaluate(async () =>
        Object.assign((await import("./build/engine.js")).cam, {
          x: 0,
          z: 6,
          yaw: 0.26,
          dist: 7,
          pitch: 0.48,
        }),
      );
      await p.waitForTimeout(3300);
      await hit("speed");
      await p.waitForTimeout(3400);
      await hit("speed");
      await hit("speed");
      await p.waitForTimeout(2350);
    }
    const restored = await save();
    while (replay.tick < restored.tick) step(replay);
    assert.deepEqual(replay, restore(JSON.stringify(restored)));
    assert.deepEqual(errors, []);
    console.log(width, height, expected.length, "m restored");
    const video = p.video();
    await p.close();
    if (film) {
      await video.saveAs("plaza.webm");
      await video.delete();
    }
  }
} finally {
  await b.close();
}
