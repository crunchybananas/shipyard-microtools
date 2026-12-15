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
    const { flora, hills, land } = await import("./build/art.js");
    let roots = 0,
      source = 0,
      submitted = 0;
    for (const m of flora) {
      roots += m.copies;
      source += m.count / 3;
      submitted += (m.count * m.copies) / 3;
    }
    return { roots, source, submitted, land: (hills.count + land.count) / 3 };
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
        gl.getVertexAttrib(5, gl.VERTEX_ATTRIB_ARRAY_ENABLED),
        gl.getVertexAttrib(5, gl.VERTEX_ATTRIB_ARRAY_DIVISOR),
      ];
    });
    assert.deepEqual(state, [false, 0, false, 0, false, 0]);
  };
  // Sample the actual off-screen renders before a second draw can hide
  // a bad texture binding at startup. Inspect both branch masks too.
  await capture("opening");
  const coverage = await p.evaluate(async () => {
    const { foliageAtlas } = await import("./build/foliage.js");
    const atlas = foliageAtlas().getContext("2d", { willReadFrequently: true });
    const coverage = (ctx, x, size, height) => {
      const pixels = ctx.getImageData(x, 0, size, height).data;
      let area = 0;
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 96) area++;
      return area / (size * height);
    };
    const icons = await Promise.all(
      [...document.querySelectorAll("button.lot img")].map(async (img) => {
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0);
        return coverage(ctx, 0, c.width, c.height);
      }),
    );
    return {
      icons,
      masks: [coverage(atlas, 0, 512, 512), coverage(atlas, 512, 512, 512)],
    };
  });
  console.log("Mask and icon coverage", coverage);
  assert.ok(
    coverage.icons.length >= 8 && coverage.icons.every((v) => v > 0.01),
  );
  assert.ok(coverage.masks.every((v) => v > 0.18 && v < 0.94));
  // Pull back from a low orbit using the normal pointer handlers. The
  // crosshair should still be over the same location high above the valley.
  await p.mouse.move(710, 423);
  await p.mouse.down({ button: "right" });
  await p.mouse.move(710, 321, { steps: 8 });
  await p.mouse.up({ button: "right" });
  await p.mouse.wheel(0, 3300);
  await p.waitForFunction(
    async () => (await import("./build/engine.js")).cam.dist > 123,
  );
  const wide = await p.evaluate(async () => {
    const { cam, cameraPitch, pick } = await import("./build/engine.js");
    return {
      requested: cam.pitch,
      actual: cameraPitch(),
      point: pick(innerWidth / 2, innerHeight / 2, 1.85),
    };
  });
  assert.ok(wide.actual > 0.7 && wide.requested < 0.18);
  assert.ok(Math.hypot(wide.point.x, wide.point.z) < 0.001);
  console.log("Full zoom kept target", wide);
  await capture("high-valley");
  await p.mouse.down({ button: "right" });
  await p.mouse.move(710, 345, { steps: 3 });
  await p.mouse.up({ button: "right" });
  assert.ok(
    (await p.evaluate(async () =>
      (await import("./build/engine.js")).cameraPitch(),
    )) >
      wide.actual + 0.09,
    "Tilt should start at the effective height",
  );
  for (const [name, x, z, yaw, pitch, dist] of [
    ["meadow", 0.4, 1, 0.09, 0.195, 5.3],
    ["woodland", -16, -25, 0.33, 0.32, 20],
    ["grove", 16, -11, 0.32, 0.127, 10],
    ["copse", 0, 6, 0.35, 0.42, 55],
    ["pass", 32, -30, -1.57, 0.16, 43],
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
