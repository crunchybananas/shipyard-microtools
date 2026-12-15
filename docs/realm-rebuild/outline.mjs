import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-gpu"],
});
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: true,
    });
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await p.waitForFunction(() => !document.querySelector("#arrival"));
    const click = (id) => (width >= 1000 ? p.click("#" + id) : p.tap("#" + id));
    const status = (text) =>
      p.locator("#status").filter({ hasText: text }).waitFor();
    await click("wall");
    await click("trace");
    await status("Tap a post");
    const view = await p.evaluate(async () => ({
      ...(await import("./build/engine.js")).cam,
    }));
    const hit = async (x, z) => {
      const delta = z - view.z;
      const sin = Math.sin(view.pitch),
        cos = Math.cos(view.pitch);
      const scale = (1.05 * height) / (view.dist + 1.85 * sin - delta * cos);
      const u = width * 0.5 + x * scale,
        v = height * 0.5 + scale * (delta * sin + 1.85 * cos);
      assert.ok(
        await p.evaluate(
          ([a, b]) => document.elementFromPoint(a, b)?.tagName === "CANVAS",
          [u, v],
        ),
        "post obscured " + [width, x, z, u, v],
      );
      if (width >= 1000) await p.mouse.click(u, v);
      else await p.touchscreen.tap(u, v);
    };
    await hit(-21, -9);
    await hit(21, 21);
    await status("12 walls");
    if (width >= 1000) await p.keyboard.press("Meta+z");
    else await click("undo");
    await status("Tap the next post");
    await click("undo");
    for (const [x, z] of [
      [-9, -9],
      [3, -9],
      [3, -3],
      [9, -3],
      [9, 3],
      [-9, 3],
      [-9, -9],
    ])
      await hit(x, z);
    await status("9 walls · 1 gate");
    await hit(0, 3);
    await status("30 lots cut off");
    await click("undo");
    await status("9 walls · 1 gate");
    await hit(-6, -9);
    await status("8 walls · 2 gates");
    if (process.argv.includes("--shot") && (width === 1280 || width === 390))
      await p.screenshot({
        path: width === 1280 ? "trace.jpg" : "trace-phone.jpg",
        quality: 92,
      });
    await click("place");
    await click("save");
    const read = () => p.evaluate(() => JSON.parse(localStorage["oakmoot.v2"]));
    const s = await read();
    assert.equal(s.sites.length, 12);
    assert.deepEqual(
      s.sites.slice(2, 4).map((h) => h.kind),
      ["gate", "gate"],
    );
    assert.equal(new Set(s.sites.map((h) => [h.x, h.z].join("/"))).size, 12);
    if (width === 1280 || width === 390) {
      await p.reload();
      await p.waitForFunction(() => !document.querySelector("#arrival"));
      await click("load");
      await status("Vale restored");
      await click("speed");
      await click("speed");
      await p
        .getByText("Choose a building", { exact: false })
        .waitFor({ timeout: 17000 });
      await click("save");
      const town = await read();
      assert.ok(town.sites.every((a) => a.work === 60));
      await click("wall");
      await click("trace");
      await hit(-9, 3);
      await hit(9, 3);
      await hit(9, 9);
      await status("3 reused");
      await click("place");
      await click("save");
      assert.equal((await read()).sites.length, 13);
    }
    assert.deepEqual(errors, []);
    console.log(
      "Irregular perimeter, corner undo, access warning, paired gates",
      width,
      height,
    );
    await p.close();
  }
} finally {
  await browser.close();
}
