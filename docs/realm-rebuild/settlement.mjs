import { chromium } from "playwright";
import assert from "node:assert/strict";
const film = process.argv.includes("--film");
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  const p = await b.newPage({
    viewport: { width: 1280, height: 800 },
    hasTouch: true,
    ...(film
      ? {
          recordVideo: {
            dir: "node_modules",
            size: { width: 1280, height: 800 },
          },
        }
      : {}),
  });
  p.setDefaultTimeout(6000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.log(e);
  });
  p.on("console", (m) => console.log(m.text().slice(0, 120)));
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  const click = (id) => p.click("#" + id),
    shot = async (name) => {
      await p.waitForTimeout(360);
      if (!process.argv.includes("--check"))
        await p.screenshot({ path: name + ".jpg", quality: 91 });
    };
  await p.getByText("Choose a building", { exact: false }).waitFor();
  await shot("opening");
  await p.mouse.move(640, 400);
  await p.mouse.wheel(0, -900);
  await shot("villagers");
  await click("reset");
  await click("speed");
  await click("speed");
  function tapPlot(x, z) {
    const a = 1.37,
      range = 49 + 1.85 * Math.sin(a) - (z - 7) * Math.cos(a);
    return p.touchscreen.tap(
      640 + (840 * x) / range,
      400 + (840 * ((z - 7) * Math.sin(a) + 1.85 * Math.cos(a))) / range,
    );
  }
  for (const [k, x, z, rotate, n = 1] of [
    ["gate", 0, 9],
    ["wall", -12, 9, false, 2],
    ["wall", 6, 9, false, 2],
    ["wall", -15, -6, true, 3],
    ["wall", 15, -6, true, 3],
    ["wall", -12, -9, false, 5],
    ["market", 0, 0],
    ["farm", -6, 6],
    ["home", 6, 6],
    ["home", -12, 0],
    ["farm", 12, 6],
    ["market", 12, -6],
  ]) {
    await click(k);
    if (rotate) await click("rotate");
    await tapPlot(x, z);
    for (let i = 1; i < n; i++) await click("more");
    await click("place");
  }
  await shot("jobs");
  await p
    .getByText("Choose a building", { exact: false })
    .waitFor({ timeout: 45000 });
  await click("save");
  const state = () => p.evaluate(() => JSON.parse(localStorage["oakmoot.v2"]));
  const s = await state();
  console.log(
    s.sites.map((h) => [h.kind, h.x, h.z, h.work]),
    s.workers.length,
  );
  await shot("plan");
  await tapPlot(0, 9);
  await click("toggle");
  await p.getByText("Gate · Closed").waitFor();
  await p.waitForTimeout(700);
  await p.getByText(/No passage/).waitFor();
  assert.ok(await p.isDisabled("#cross"));
  await p.waitForTimeout(700);
  await click("toggle");
  await p.getByText("Gate · Open").waitFor();
  await click("cross");
  await p.waitForTimeout(1350);
  await click("cancel");
  await click("reset");
  await shot("town");
  await p.mouse.move(650, 410);
  await p.mouse.wheel(0, -900);
  await shot("crew");
  console.log(
    "Average frame interval",
    await p.evaluate(async () => {
      const start = performance.now();
      for (let i = 0; i < 90; i++) await new Promise(requestAnimationFrame);
      return (performance.now() - start) / 90;
    }),
  );
  assert.ok(s.sites.every((h) => h.work === 60));
  await p.reload();
  await p.getByText("Choose a building", { exact: false }).waitFor();
  await click("load");
  await p.getByText("Vale restored").waitFor();
  await click("save");
  const permanent = ({ ready, output, ...rest }) => rest;
  assert.deepEqual(
    (await state()).sites.map(permanent),
    s.sites.map(permanent),
  );
  await p.waitForTimeout(500);
  assert.deepEqual(errors, []);
  if (film) {
    const v = p.video();
    await p.waitForTimeout(1100);
    await p.close();
    await v.saveAs("settlement.webm");
    await v.delete();
  }
} finally {
  await b.close();
}
