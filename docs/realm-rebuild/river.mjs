import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error" || m.text().includes("GL_INVALID"))
      errors.push(m.text());
  });
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await p.getByText("Choose a building", { exact: false }).waitFor();
  await p.click("#vista");
  await p.getByText(/Toll bridge/).waitFor();
  await p.getByText("Choose a building", { exact: false }).waitFor();
  const run = async (name, view) => {
    const result = await p.evaluate(async (view) => {
      const { cam, canvas } = await import("./build/engine.js");
      const gl = canvas.getContext("webgl2");
      if (view) Object.assign(cam, view);
      const times = [];
      for (let i = 0; i < 200; i++) {
        const t = await new Promise(requestAnimationFrame);
        if (i >= 19) times.push(t);
      }
      if (view && Math.abs(view.dist - cam.dist) > 0.01)
        throw Error("Camera moved during measurement");
      const gaps = times
        .slice(1)
        .map((t, i) => t - times[i])
        .sort((a, b) => a - b);
      if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR)
        throw Error("GPU error");
      return {
        size: [canvas.width, canvas.height],
        fps: Math.round(180000 / (times.at(-1) - times[0])),
        p95: +gaps[171].toFixed(1),
        over32: gaps.filter((v) => v > 32).length,
      };
    }, view);
    console.log(name, result);
    if (process.argv.includes("--shot"))
      await p.screenshot({ path: name + ".jpg", quality: 92 });
  };
  await run("crossing");
  await p.click("#map");
  const view = { x: -19, z: -19, yaw: -1.2, dist: 13, pitch: 0.22 };
  await run("current", view);
  await p.click("#light");
  await p.click("#light");
  await run("afterglow", view);
  await p.click("#light");
  await run("lamplight", view);
  await p.click("#reset");
  await p.waitForTimeout(500);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
