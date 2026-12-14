import assert from "node:assert/strict";
import { chromium } from "playwright";
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
const capture = process.argv.includes("--film");
const p = await b.newPage({
  viewport: { width: 1280, height: 800 },
  hasTouch: true,
  ...(capture
    ? { recordVideo: { dir: ".", size: { width: 1280, height: 800 } } }
    : {}),
});
const errors = [];
p.on("pageerror", (e) => errors.push(e));
p.on("console", (m) => console.log(m.text().slice(0, 190)));
await p.goto("http://127.0.0.1:8743/realm-rebuild/");
await p.waitForTimeout(1300);
console.log(
  await p.evaluate(() => {
    let g = document.querySelector("canvas").getContext("webgl2");
    return [
      g.getParameter(
        g.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
      ),
      g.getError(),
    ];
  }),
);
if (!capture)
  console.log(
    await p.evaluate(async () => {
      const ms = [];
      let last = performance.now();
      for (let i = 0; i < 180; i++) {
        await new Promise(requestAnimationFrame);
        const now = performance.now();
        ms.push(now - last);
        last = now;
      }
      ms.sort((a, b) => a - b);
      return {
        fps: 180000 / ms.reduce((a, b) => a + b),
        median: ms[90],
        p95: ms[171],
      };
    }),
  );
await p.screenshot({ path: "vale.jpg" });
const click = (id) => p.locator("#" + id).click();
await click("vista");
await p.waitForTimeout(1700);
await p.screenshot({ path: "bridge.jpg" });
await click("reset");
await click("wall");
await p.waitForTimeout(950);
await click("place");
await p.waitForTimeout(4000);
await p.screenshot({ path: "worker.jpg" });
await p.getByText("Palisade intact").waitFor();
await click("cross");
await p.waitForTimeout(680);
await p.screenshot({ path: "detour.jpg" });
await click("weather");
await p.getByText(/Damaged/).waitFor();
await p.waitForTimeout(1450);
await p.screenshot({ path: "damaged.jpg" });
await click("weather");
await p.waitForTimeout(1350);
await p.getByText(/Breached/).waitFor();
await click("save");
assert.equal(
  await p.evaluate(
    () =>
      JSON.parse(localStorage["oakmoot.v1"]).homes.find(
        (h) => h.kind === "wall",
      ).hp,
  ),
  0,
);
await p.reload();
await click("load");
await p.getByText(/Breached/).waitFor();
await p.screenshot({ path: "breach.jpg" });
await click("cross");
await p.waitForTimeout(2700);
await click("repair");
await p.getByText("Palisade intact").waitFor();
await click("cross");
await p.waitForTimeout(2800);
assert.deepEqual(errors, []);
if (capture) {
  const video = p.video();
  await p.close();
  await video.saveAs("palisade.webm");
  await video.delete();
  await b.close();
  process.exit(0);
}
await p.setViewportSize({ width: 390, height: 844 });
await p.tap("#home");
await p.tap("canvas", { position: { x: 205, y: 520 } });
await p.screenshot({ path: "touch.jpg" });
await p.tap("#place", { timeout: 3000 });
await p.getByText(/Gathering timber/).waitFor();
await click("save");
await p.reload();
await click("load");
await p.getByText(/Palisade intact/).waitFor();
await click("save");
const saved = await p.evaluate(() => JSON.parse(localStorage["oakmoot.v1"]));
assert.equal(saved.homes.length, 3);
assert.equal(saved.homes.find((h) => h.kind === "wall").hp, 2);
assert.deepEqual(errors, []);
await click("sound");
await p.getByText("Sound on").waitFor();
await click("sound");
await click("home");
await p.tap("canvas", { position: { x: 195, y: 165 } });
await p
  .waitForFunction(() => document.querySelector("#place").disabled, null, {
    timeout: 2000,
  })
  .catch(async () => {
    console.log(await p.locator("#status").innerText());
    await p.screenshot({ path: "invalid.jpg" });
  });
assert.ok(await p.locator("#place").isDisabled());
await click("cancel");
await p.setViewportSize({ width: 1280, height: 800 });
await click("reset");
await p.mouse.move(590, 360);
await p.mouse.down();
await p.mouse.move(670, 400, { steps: 8 });
await p.mouse.up();
await p.mouse.down({ button: "right" });
await p.mouse.move(770, 342, { steps: 8 });
await p.mouse.up({ button: "right" });
await p.mouse.wheel(0, 230);
await p.waitForTimeout(400);
await p.screenshot({ path: "orbit.jpg" });
const film = await p.evaluate(async () => {
  const v = document.createElement("video");
  v.muted = true;
  v.src = URL.createObjectURL(await (await fetch("palisade.webm")).blob());
  await v.play();
  v.pause();
  const samples = [];
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 40;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  for (const at of [3, 11, 20, 26, 34, 40]) {
    await new Promise((resolve, reject) => {
      v.onseeked = resolve;
      v.onerror = reject;
      v.currentTime = at;
    });
    await new Promise(requestAnimationFrame);
    ctx.drawImage(v, 0, 0, 64, 40);
    samples.push(
      ctx.getImageData(0, 0, 64, 40).data.reduce((a, b) => a + b, 0),
    );
  }
  return [v.duration, v.videoWidth, v.videoHeight, new Set(samples).size];
});
console.log("Video duration, dimensions and distinct samples", film);
assert.equal(film[3], 6);
assert.deepEqual(errors, []);
console.log("Browser play passed");
await b.close();
