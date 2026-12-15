import { chromium } from "playwright";
import assert from "node:assert/strict";
const rounds = Number(process.argv[2] ?? 6);
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
const times = [],
  errors = [];
async function trial(p, i) {
  if (process.argv.includes("--limited")) {
    const session = await p.context().newCDPSession(p);
    await session.send("Network.enable");
    await session.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 10,
      downloadThroughput: 5000000,
      uploadThroughput: 1000000,
    });
  }
  const started = Date.now();
  const requests = [];
  p.on("requestfailed", (r) =>
    requests.push([r.url().split("/").at(-1), r.failure()?.errorText]),
  );
  p.on("pageerror", (e) => requests.push(["script", e.message]));
  p.on("console", (m) => {
    if (m.type() === "error")
      requests.push(["console", m.text().slice(0, 140)]);
  });
  try {
    await p.goto("http://127.0.0.1:8743/realm-rebuild/", {
      waitUntil: "domcontentloaded",
    });
    await p.waitForFunction(
      () =>
        !document.querySelector("#arrival") ||
        document.querySelector("#arrival button"),
      undefined,
      { timeout: process.argv.includes("--limited") ? 45000 : 11000 },
    );
    const note = await p.evaluate(
      () => document.querySelector("#arrival")?.innerText,
    );
    if (note) throw Error(note);
    const info = await p.evaluate(() => {
      const logs = performance.getEntriesByType("resource");
      const timing = (suffix) => logs.filter((r) => r.name.endsWith(suffix));
      const models = timing(".bin"),
        scripts = timing(".js");
      return {
        scripts: scripts.length,
        models: models.length,
        bytes: models.reduce((n, r) => n + r.decodedBodySize, 0),
        scriptEnd: Math.round(Math.max(...scripts.map((r) => r.responseEnd))),
        modelEnd: Math.round(Math.max(...models.map((r) => r.responseEnd))),
      };
    });
    await p.tap("#farm", { timeout: 2400 });
    await p.locator("#design").waitFor({ timeout: 2400 });
    const elapsed = Date.now() - started;
    console.log(
      i,
      elapsed,
      JSON.stringify(info),
      JSON.stringify(requests.slice(0, 4)),
    );
    assert.deepEqual(requests, []);
    times.push(elapsed);
  } catch (e) {
    errors.push(i);
    console.error(
      i,
      Date.now() - started,
      e.message.slice(0, 125),
      JSON.stringify(requests.slice(0, 6)),
    );
  }
}
try {
  for (let n = 0; n < rounds; n++) {
    const pages = await Promise.all(
      [
        { width: 390, height: 844 },
        { width: 1280, height: 800 },
      ].map((viewport) => b.newPage({ viewport, hasTouch: true })),
    );
    await Promise.all(pages.map((p, j) => trial(p, n * 2 + j)));
    await Promise.all(pages.map((p) => p.close()));
  }
  times.sort((a, b) => a - b);
  console.log(
    "cold pairs",
    rounds,
    "ready",
    times.length,
    "failed",
    errors.length,
    "median ms",
    times[Math.floor(times.length / 2)],
    "max",
    times.at(-1),
  );
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
