// Optional comparison of frame callback time, including graphics waits.
// Serve the previous engine only
// to this browser context, without changing the files being measured.
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { threeGates } from "./three-gates.mjs";
const ref = process.argv[2];
if (ref && !/^[0-9a-f]{7,40}$/.test(ref))
  throw Error("Supply a previous engine commit hash");
const prior = ref
  ? execFileSync("git", ["show", ref + ":docs/realm-rebuild/build/engine.js"], {
      encoding: "utf8",
    })
  : undefined;
const s = threeGates();
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const baseline of prior ? [true, false, false, true] : [false]) {
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
    try {
      if (baseline)
        await p.route("**/build/engine.js*", (route) =>
          route.fulfill({ contentType: "application/javascript", body: prior }),
        );
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.addInitScript(() => {
        const frame = window.requestAnimationFrame.bind(window);
        const gl = WebGL2RenderingContext.prototype;
        const query = gl.getUniformLocation;
        let lookups = 0,
          writes = 0;
        for (const name of [
          "uniform1i",
          "uniform1f",
          "uniform2f",
          "uniform3f",
          "uniform4f",
        ]) {
          const original = gl[name];
          gl[name] = function (...args) {
            writes++;
            return original.apply(this, args);
          };
        }
        gl.getUniformLocation = function (...args) {
          lookups++;
          return query.apply(this, args);
        };
        window.costs = [];
        window.requestAnimationFrame = function (fn) {
          if (fn.name !== "frame") return frame(fn);
          return frame(function (t) {
            const start = performance.now(),
              before = lookups,
              count = writes;
            fn(t);
            if (window.costs.length < 500)
              window.costs.push([
                performance.now() - start,
                lookups - before,
                writes - count,
              ]);
          });
        };
      });
      await p.goto("http://127.0.0.1:8743/realm-rebuild/");
      await p.waitForFunction(() => !document.querySelector("#arrival"));
      await p.evaluate((raw) => {
        localStorage["oakmoot.v2"] = raw;
        for (const id of [
          "light",
          "light",
          "light",
          "load",
          "map",
          "speed",
          "speed",
        ])
          document.getElementById(id).click();
      }, JSON.stringify(s));
      await p.waitForTimeout(1500);
      await p.evaluate(() => (window.costs = []));
      await p.waitForFunction(() => window.costs.length >= 240);
      const readings = await p.evaluate(() => window.costs.slice(0, 240));
      const sorted = readings.map((r) => r[0]).sort((a, b) => a - b);
      const queries = readings.reduce((sum, r) => sum + r[1], 0);
      console.log({
        baseline,
        frames: sorted.length,
        median: sorted[120].toFixed(2),
        p95: sorted[228].toFixed(2),
        lookups: queries,
        writes: readings.reduce((n, row) => n + row[2], 0),
      });
      if (!baseline) assert.equal(queries, 0);
      assert.deepEqual(errors, []);
    } finally {
      await p.close();
    }
  }
} finally {
  await b.close();
}
