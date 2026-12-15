import { chromium } from "playwright";
import assert from "node:assert/strict";
const count = Number(process.argv[2] ?? 24);
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
const errors = [],
  times = [];
try {
  for (let i = 0; i < count; i += 4) {
    const p = await b.newPage({
      viewport:
        i % 8 ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      hasTouch: true,
    });
    p.on("pageerror", (e) => console.error(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") console.error(m.text().slice(0, 240));
    });
    p.on("requestfailed", (r) =>
      console.error(r.url(), r.failure()?.errorText),
    );
    p.on("response", (r) => {
      if (r.status() >= 400) console.error(r.url(), r.status());
    });
    for (let j = 0; j < 4 && j + i < count; j++) {
      const start = Date.now();
      if (!j) await p.goto("http://127.0.0.1:8743/realm-rebuild/");
      else await p.reload();
      try {
        await p.waitForFunction(
          () =>
            !document.querySelector("#arrival") ||
            document.querySelector("#arrival button"),
          undefined,
          { timeout: 11000 },
        );
        const note = await p.evaluate(
          () => document.querySelector("#arrival")?.innerText,
        );
        if (note) throw Error(note);
        await p.locator("#home").tap({ timeout: 2400 });
        await p.locator("#design").waitFor({ timeout: 2400 });
        times.push(Date.now() - start);
      } catch (e) {
        const failure = {
          i: i + j,
          reason: e.message.slice(0, 170),
          status: await p.evaluate(() => document.body.innerText.slice(0, 180)),
        };
        errors.push(failure);
        console.error(failure);
      }
    }
    await p.close();
    console.log(
      "ready",
      times.length,
      "failed",
      errors.length,
      "slowest ms",
      Math.max(...times),
    );
  }
  assert.equal(errors.length, 0);
} finally {
  await b.close();
}
