import { chromium } from "playwright";
import assert from "node:assert/strict";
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
  for (const h of s.sites.filter(
    (h) => edge(h) && (h.x === 9 || (h.z === 9 && h.x >= 0)),
  ))
    cmd("masonry", { id: h.id });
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
    hasTouch: true,
    viewport: { width: 1440, height: 900 },
  });
  p.setDefaultTimeout(9500);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await p.getByText("Choose a building", { exact: false }).waitFor();
  const { posts, people } = await p.evaluate(court);
  assert.equal(posts.length, 4);
  assert.equal(posts.filter((h) => h.stone).length, 2);
  assert.equal(people, 9);
  const aim = async (x, z, yaw, dist, pitch) => {
    await p.evaluate(
      async (view) =>
        Object.assign((await import("./build/engine.js")).cam, view),
      { x, z, yaw, dist, pitch },
    );
    await p.waitForTimeout(300);
  };
  await aim(0, 3, 0.54, 34, 0.51);
  await p.getByText("Choose a building", { exact: false }).waitFor();
  if (process.argv.includes("--shot"))
    await p.screenshot({ path: "watch.jpg", quality: 93 });
  for (const { x, z, stone } of posts.filter((j) => j.z > 0)) {
    // Select an upper gallery above eye level. This camera has no ground hit through that pixel.
    const pitch = 0.16,
      dist = 12,
      dy = (stone ? 4.82 : 4.06) - 1.85;
    await aim(x, z, 0, dist, pitch);
    const y =
      450 - (945 * dy * Math.cos(pitch)) / (dist - dy * Math.sin(pitch));
    if (stone) await p.touchscreen.tap(720, y);
    else await p.mouse.click(720, y);
    await p
      .locator("#status")
      .filter({ hasText: stone ? /Stone Wall/ : /^Wall/ })
      .waitFor();
    await p.click("#cancel");
  }
  assert.deepEqual(errors, []);
  console.log(
    "Four joined towers and nine workers restored. Picked timber and stone galleries above the horizon with mouse and touch.",
  );
} finally {
  await b.close();
}
