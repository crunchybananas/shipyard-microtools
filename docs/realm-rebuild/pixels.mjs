// Compare the actual WebGL buffers for the same frame times in two
// versions of engine.js. Use only when the rest of the game is unchanged.
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const ref = process.argv[2];
if (!/^[0-9a-f]{7,40}$/.test(ref ?? ""))
  throw Error("Supply a previous engine commit hash");
const prior = execFileSync(
  "git",
  ["show", ref + ":docs/realm-rebuild/build/engine.js"],
  { encoding: "utf8" },
);
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  let expected;
  for (const baseline of [true, false]) {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    if (baseline)
      await p.route("**/build/engine.js*", (r) =>
        r.fulfill({ contentType: "application/javascript", body: prior }),
      );
    await p.addInitScript(() => {
      const schedule = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (fn) => {
        if (fn.name !== "frame") return schedule(fn);
        window.renderFrame = fn;
        return 0;
      };
    });
    await p.goto("http://127.0.0.1:8743/realm-rebuild/?town");
    await p.waitForFunction(() => !!window.renderFrame);
    const results = await p.evaluate(async () => {
      const c = document.querySelector("canvas"),
        gl = c.getContext("webgl2");
      const hashes = [];
      let now = 60000;
      for (const ids of [
        [],
        ["light", "light"],
        ["light"],
        ["map"],
        ["home"],
        ["rotate", "design"],
        ["cancel", "reset"],
      ]) {
        for (const id of ids) document.getElementById(id).click();
        for (let i = 0; i < 8; i++) window.renderFrame((now += 100));
        const data = new Uint8Array(
          gl.drawingBufferWidth * gl.drawingBufferHeight * 4,
        );
        gl.readPixels(
          0,
          0,
          gl.drawingBufferWidth,
          gl.drawingBufferHeight,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          data,
        );
        if (gl.getError() !== gl.NO_ERROR || gl.isContextLost())
          throw Error("WebGL read failed");
        const digest = await crypto.subtle.digest("SHA-256", data);
        hashes.push(
          [...new Uint8Array(digest)]
            .map((v) => v.toString(16).padStart(2, "0"))
            .join(""),
        );
      }
      return hashes;
    });
    await p.close();
    assert.deepEqual(errors, []);
    assert.equal(new Set(results).size, results.length);
    console.log(
      baseline ? "Previous" : "Current",
      results.map((x) => x.slice(0, 10)),
    );
    if (baseline) expected = results;
    else assert.deepEqual(results, expected);
  }
} finally {
  await b.close();
}
