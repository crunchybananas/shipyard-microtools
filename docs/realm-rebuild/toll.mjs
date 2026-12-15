import { chromium } from "playwright";
import assert from "node:assert/strict";
async function trading() {
  const { initial, step, complete } = await import("./build/sim.js");
  const s = initial();
  const send = (type, data) => {
    const why = step(s, { tick: s.tick, type, ...data });
    if (why) throw Error(why);
  };
  send("build", {
    plans: [
      [-12, -6],
      [-12, 0],
      [0, -6],
    ].map(([x, z]) => ({ x, z, kind: "market", vertical: false })),
  });
  for (let i = 0; i < 440; i++) {
    const market = s.sites.find(
      (h) => h.kind === "market" && complete(h) && !h.exporting,
    );
    if (market) send("tradeRoute", { id: market.id });
    else step(s);
    if (s.workers[0].phase === "Crossing river" && s.workers[0].z <= -65) {
      localStorage["oakmoot.v2"] = JSON.stringify(s);
      document.getElementById("load").click();
      document.getElementById("map").click();
      return s.tick;
    }
  }
  throw Error("No convoy");
}
const film = process.argv.includes("--film");
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  const size = { width: 1280, height: 800 };
  const p = await b.newPage({
    viewport: size,
    hasTouch: true,
    ...(film ? { recordVideo: { dir: "node_modules", size } } : {}),
  });
  p.setDefaultTimeout(17000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const hit = (id) => p.tap("#" + id);
  const status = (text) =>
    p.locator("#status").filter({ hasText: text }).waitFor();
  const pic = async (name) => {
    if (process.argv.includes("--shot"))
      await p.screenshot({ path: name + ".jpg", quality: 94 });
  };
  const wait = (n) => p.waitForTimeout(n);
  const orbit = async (dx, dy, n) => {
    await p.mouse.move(640, 380);
    await p.mouse.down({ button: "right" });
    await p.mouse.move(640 + dx, 380 + dy, { steps: n });
    await p.mouse.up({ button: "right" });
  };
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await status("Choose a building");
  const start = await p.evaluate(trading);
  await hit("stores");
  await p.getByRole("button", { name: "Follow Brynne" }).tap();
  await status("Crossing river");
  await wait(570);
  await orbit(-65, -33, 24);
  await pic("convoy");
  await wait(950);
  await p.mouse.wheel(0, -275);
  await status("At the tollhouse");
  await wait(780);
  await pic("exchange");
  await status("Bringing crowns");
  await hit("cancel");
  await p.mouse.wheel(0, 310);
  await orbit(62, 79, 15);
  await p.locator("#hint").filter({ hasText: "Waiting for scales" }).waitFor();
  await pic("queue");
  await hit("stores");
  await p.getByRole("button", { name: "Follow Petra" }).tap();
  await status("At the tollhouse");
  await status("Bringing crowns");
  await orbit(-414, 3, 76);
  await pic("homeward");
  await hit("speed");
  await p.locator("#stores").filter({ hasText: "21 crowns" }).waitFor();
  await hit("save");
  const s = await p.evaluate(() => JSON.parse(localStorage["oakmoot.v2"]));
  assert.equal(s.coins, 21);
  assert.deepEqual(
    s.sites.slice(2).map((h) => h.output),
    [7, 7, 7],
  );
  assert.deepEqual(errors, []);
  console.log(
    "Three markets earned seven crowns each from tick",
    start,
    "to",
    s.tick,
  );
  if (film) {
    await wait(660);
    const v = p.video();
    await p.close();
    await v.saveAs("toll.webm");
    await v.delete();
  }
} finally {
  await b.close();
}
