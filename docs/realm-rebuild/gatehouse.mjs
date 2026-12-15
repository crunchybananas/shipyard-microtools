import { chromium } from "playwright";
import assert from "node:assert/strict";
import { route } from "./build/sim.js";
async function court() {
  const { initial, step, enclosure, complete, edge } =
    await import("./build/sim.js");
  const { lookouts } = await import("./build/trace.js");
  const s = initial(347);
  const cmd = (type, data) => {
    const error = step(s, { type, tick: s.tick, ...data });
    if (error) throw Error(error);
  };
  const wait = (n) => {
    for (let i = 0; i < n; i++) step(s);
  };
  cmd("build", {
    plans: [
      ["quarry", -12, -6],
      ["hall", 0, 0],
      ["farm", -12, 0],
      ["home", -6, 0],
      ["home", 6, 6],
      ["home", 6, -6],
      ["wood", 0, -6],
      ["market", 0, 6],
      ["farm", -6, 6],
      ["farm", -12, 6],
    ].map(([kind, x, z]) => ({ kind, x, z, vertical: false })),
  });
  wait(3900);
  cmd("build", enclosure(s, { x: -6, z: -6 }, { x: 6, z: 6 }, { x: 0, z: 9 }));
  wait(1600);
  if (!s.sites.every(complete)) throw Error("Construction unfinished");
  const entrance = s.sites.find((h) => h.kind === "gate");
  if (entrance.open) cmd("toggle", { id: entrance.id });
  wait(850);
  if (!s.sites.every(complete)) throw Error("Masonry unfinished");
  localStorage["oakmoot.v2"] = JSON.stringify(s);
  document.getElementById("load").click();
  document.getElementById("map").click();
  return { posts: lookouts(s), people: s.workers.length };
}
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 900 },
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(8000);
  const ready = () =>
    p.getByText("Choose a building", { exact: false }).waitFor();
  const hit = (id) => p.tap("#" + id);
  const read = async () => {
    await hit("save");
    return p.evaluate(() => JSON.parse(localStorage["oakmoot.v2"]));
  };
  const gate = (s) => s.sites.find((h) => h.kind === "gate");
  const passage = (s) =>
    route(s, { x: 0, z: 8 }, [{ x: 0, z: 10 }])?.length ?? 0;
  const history = [];
  const check = async (hp, pass) => {
    const s = await read();
    assert.equal(gate(s).hp, hp);
    assert.equal(passage(s), pass ? 2 : 0);
    history.push([hp, passage(s)]);
  };
  const aim = async (x, z, yaw, dist, pitch) => {
    await p.evaluate(
      async (view) =>
        Object.assign((await import("./build/engine.js")).cam, view),
      { x, z, yaw, dist, pitch },
    );
    await p.waitForTimeout(380);
  };
  const shot = async (name) => {
    if (process.argv.includes("--shot"))
      await p.screenshot({
        path: name + ".jpg",
        clip: { x: 100, y: 123, width: 1240, height: 600 },
        quality: 93,
      });
  };
  const select = async () => {
    await aim(0, 9, 0, 14, 0.29);
    await p.touchscreen.tap(
      720,
      450 - (945 * 3.774 * Math.cos(0.29)) / (14 - 3.774 * Math.sin(0.29)),
    );
    await p
      .locator("#weather:not([hidden]),#repair:not([hidden])")
      .first()
      .waitFor();
  };
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await ready();
  await p.evaluate(court);
  await check(2, false);
  await aim(-0.9, 9, -0.29, 15.4, 0.289);
  await shot("gatehouse");
  await select();
  await hit("toggle");
  await check(2, true);
  await hit("cancel");
  await aim(0.3, 9, 0.61, 14.8, 0.341);
  await shot("folded");
  await p.mouse.click(720, 450);
  await hit("toggle");
  await check(2, false);
  await hit("weather");
  await check(1, false);
  await hit("cancel");
  await aim(0, 9, -0.18, 12, 0.21);
  await shot("split-door");
  await select();
  await hit("weather");
  await check(0, true);
  await p.reload();
  await ready();
  await hit("load");
  await check(0, true);
  await aim(0, 9, -0.18, 12, 0.21);
  await shot("breach-door");
  await select();
  await hit("repair");
  await hit("speed");
  await hit("speed");
  await p.locator("#toggle:not([hidden])").waitFor();
  await check(2, false);
  assert.deepEqual(errors, []);
  console.log(
    "Gatehouse HP and route length after touch, mouse, storms, reload and worker repair",
    history,
  );
} finally {
  await b.close();
}
