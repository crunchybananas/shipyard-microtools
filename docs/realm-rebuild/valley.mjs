import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-gpu"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await p.waitForFunction(() => !document.getElementById("arrival"));
  const info = await p.evaluate(async () => {
    const { flora, land } = await import("./build/art.js");
    let roots = 0,
      source = 0,
      submitted = 0;
    for (const m of flora) {
      roots += m.copies;
      source += m.count / 3;
      submitted += (m.count * m.copies) / 3;
    }
    return { roots, source, submitted, land: land.count / 3 };
  });
  assert.ok(info.roots > 10000 && info.source < 20000);
  console.log(info);
  const capture = async (name) => {
    await p.waitForTimeout(320);
    if (process.argv.includes("--shot"))
      await p.screenshot({ path: name + ".jpg", quality: 92 });
    const state = await p.evaluate(() => {
      const gl = document.querySelector("canvas").getContext("webgl2");
      return [
        gl.isContextLost(),
        gl.getError(),
        gl.getVertexAttrib(3, gl.VERTEX_ATTRIB_ARRAY_ENABLED),
        gl.getVertexAttrib(4, gl.VERTEX_ATTRIB_ARRAY_DIVISOR),
      ];
    });
    assert.deepEqual(state, [false, 0, false, 0]);
  };
  await capture("opening");
  for (const [name, x, z, yaw, pitch, dist] of [
    ["meadow", 0.4, 1, 0.09, 0.195, 5.3],
    ["woodland", -16, -25, 0.33, 0.32, 20],
    ["basin", -9, -1, -0.45, 0.26, 48],
  ]) {
    await p.evaluate(
      async (target) =>
        Object.assign((await import("./build/engine.js")).cam, target),
      { x, z, yaw, pitch, dist },
    );
    await capture(name);
  }
  await p.tap("#map");
  await p.tap("#farm");
  await p.tap("#place");
  await p.tap("#save");
  const state = async () =>
    p.evaluate(() => JSON.parse(localStorage["oakmoot.v2"]));
  assert.equal((await state()).sites[2].kind, "farm");
  await p.touchscreen.tap(720, 335);
  await p.tap("#remove");
  await p.tap("#remove");
  await p.tap("#save");
  assert.equal((await state()).sites.length, 2);
  await p.reload();
  await p.waitForFunction(() => !document.getElementById("arrival"));
  await p.tap("#load");
  await p.getByText("Vale restored").waitFor();
  await p.tap("#save");
  assert.equal((await state()).sites.length, 2);
  assert.deepEqual(errors, []);
  console.log(
    "Valley views, WebGL draw state, order cancellation and reload passed",
  );
} finally {
  await browser.close();
}
