import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [568, 320],
  ]) {
    const desktop = width > 1000;
    const p = await b.newPage({
      viewport: { width, height },
      hasTouch: !desktop,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(9500);
    const hit = (id) => (desktop ? p.click("#" + id) : p.tap("#" + id));
    const ready = () =>
      p.getByText("Choose a building", { exact: false }).waitFor();
    const status = (text) =>
      p.locator("#status").filter({ hasText: text }).waitFor();
    const shot = async (name) => {
      if (process.argv.includes("--shot"))
        await p.screenshot({ path: name + ".jpg", quality: 94 });
    };
    const select = async () => {
      const { x, y } = await p.evaluate(async () => {
        const { groundProjector } = await import("./build/engine.js");
        return groundProjector()(-6, -4.54);
      });
      assert.equal(
        await p.evaluate(
          ([x, y]) => document.elementFromPoint(x, y).tagName,
          [x, y],
        ),
        "CANVAS",
      );
      if (desktop) await p.mouse.click(x, y);
      else await p.touchscreen.tap(x, y);
      await p.locator("#reserveGrain").waitFor();
    };
    const save = async () => {
      await hit("save");
      return p.evaluate(() => JSON.parse(localStorage["oakmoot.v2"]));
    };
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await ready();
    await select();
    await status("8 for trade");
    await hit("reserveGrain");
    await status("4 for trade");
    assert.ok((await save()).reserveGrain);
    await p.reload();
    await ready();
    await hit("load");
    await select();
    await status("4 for trade");
    if (width === 390) await shot("mill-phone");
    if (desktop) {
      const aim = async (yaw, dist, pitch, z = -6) => {
        await p.evaluate(
          async (view) =>
            Object.assign((await import("./build/engine.js")).cam, view),
          { x: -6, z, yaw, dist, pitch },
        );
        await p.waitForTimeout(320);
      };
      await aim(0.66, 8.5, 0.15);
      await shot("stores");
      await hit("cancel");
      await aim(-0.33, 18.25, 0.154);
      await shot("mill");
      await hit("light");
      await hit("light");
      await ready();
      await aim(0.775, 17.8, 0.149);
      await shot("mill-sunset");
      await hit("reset");
      await select();
    }
    await hit("reserveGrain");
    await status("8 for trade");
    assert.equal((await save()).reserveGrain, false);
    assert.deepEqual(errors, []);
    console.log(
      "Reserved four grain, restored and released from the opening screen",
      width,
      height,
    );
    await p.close();
  }
} finally {
  await b.close();
}
