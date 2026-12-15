import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-gpu"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  const click = (id) => p.click("#" + id);
  const state = async () => {
    await click("save");
    return p.evaluate(() => JSON.parse(localStorage["oakmoot.v2"]));
  };
  const tap = (x, z) => {
    const a = 1.37,
      d = 49 + 1.85 * Math.sin(a) - (z - 7) * Math.cos(a);
    return p.touchscreen.tap(
      640 + (840 * x) / d,
      400 + (840 * ((z - 7) * Math.sin(a) + 1.85 * Math.cos(a))) / d,
    );
  };
  const shot = async (name) => {
    await p.waitForTimeout(400);
    await p.screenshot({ path: name + ".jpg", quality: 90 });
  };
  await p
    .getByText("Choose a building", { exact: false })
    .waitFor({ timeout: 10000 });
  if (process.argv.includes("--shot")) {
    await shot("opening");
    await p.evaluate(async () =>
      Object.assign((await import("./build/engine.js")).cam, {
        x: -13,
        z: -3.5,
        yaw: 0.48,
        dist: 9.5,
        pitch: 0.4,
      }),
    );
    await shot("wheel-ruts");
    await click("reset");
  }
  await click("map");
  await tap(6, 0);
  await p.getByText("Cottage · Complete").waitFor({ timeout: 4000 });
  assert.ok(await p.locator("#pave").isDisabled());
  await click("cancel");
  await click("speed");
  await click("speed");
  for (const [k, x, z] of [
    ["market", 6, 6],
    ["farm", -6, 6],
    ["home", -12, 0],
    ["farm", 12, 6],
  ]) {
    await click(k);
    await tap(x, z);
    await click("place");
  }
  await p.getByText("Choose a building", { exact: false }).waitFor();
  await p.waitForFunction(
    () =>
      parseInt(document.querySelector("#stores").innerText.split("·")[2]) >= 15,
  );
  await tap(6, 6);
  await p.locator("#pave:enabled").waitFor({ state: "visible", timeout: 3000 });
  assert.ok(await p.locator("#pave").isEnabled());
  await click("pave");
  await p.getByText("Paved road to the mill").waitFor();
  await click("cancel");
  await tap(6, 0);
  await p.getByText("Cottage · Complete").waitFor({ timeout: 4000 });
  if (await p.locator("#pave").isVisible()) await click("pave");
  await click("cancel");
  const before = await state();
  assert.ok(Object.values(before.tracks).some((v) => v === 255));
  assert.ok(Object.values(before.tracks).some((v) => v < 255));
  await shot("road-plan");
  await click("reset");
  await p.mouse.move(640, 400);
  await p.mouse.wheel(0, -710);
  await shot("roads");
  await p.reload();
  await p.getByText("Choose a building", { exact: false }).waitFor();
  await click("load");
  await p.getByText("Vale restored").waitFor();
  const after = await state();
  for (const [key, val] of Object.entries(before.tracks)) {
    assert.ok(after.tracks[key] >= val);
    if (val === 255) assert.equal(after.tracks[key], 255);
  }
  assert.ok(after.sites.some((h) => h.kind === "farm" && h.output >= 3));
  assert.ok(after.sites.some((h) => h.kind === "market" && h.output >= 15));
  assert.deepEqual(errors, []);
  console.log(
    "Touch paving, market payment, ground wear and restoration passed",
  );
} finally {
  await browser.close();
}
