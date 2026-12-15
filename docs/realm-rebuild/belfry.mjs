import { chromium } from "playwright";
import assert from "node:assert/strict";
import { initial, step, complete } from "./build/sim.js";
import { synth } from "./build/audio.js";
const hall = initial();
assert.equal(
  step(hall, {
    type: "build",
    tick: 0,
    plans: [{ kind: "hall", x: 0, z: 6, vertical: false }],
  }),
  "",
);
while (hall.tick < 810) step(hall);
assert.ok(hall.sites.every(complete));
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-gpu", "--mute-audio"],
});
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 900 },
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(12000);
  await p.addInitScript(
    ({ length, samples }) => {
      window.strikes = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.buffer?.length === length) {
          const actual = this.buffer.getChannelData(0);
          if (samples.every((v, i) => actual[i + 500] === v))
            window.strikes.push(this.context.currentTime);
        }
        return start.apply(this, args);
      };
    },
    {
      length: synth("bell").length,
      samples: Array.from(synth("bell").slice(500, 580)),
    },
  );
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await p.getByText("Choose a building", { exact: false }).waitFor();
  await p.evaluate(
    (s) => (localStorage["oakmoot.v2"] = JSON.stringify(s)),
    hall,
  );
  await p.tap("#sound");
  await p.getByText("Sound on").waitFor();
  await p.tap("#load");
  const aim = async (yaw) => {
    await p.evaluate(
      async (yaw) =>
        Object.assign((await import("./build/engine.js")).cam, {
          x: 0,
          z: 6,
          dist: 24,
          pitch: 0.48,
          yaw,
        }),
      yaw,
    );
    await p.waitForTimeout(200);
  };
  const shot = async (name) => {
    if (process.argv.includes("--shot"))
      await p.screenshot({
        path: name + ".jpg",
        clip: { x: 275, y: 72, width: 890, height: 569 },
        quality: 94,
      });
  };
  await aim(-0.55);
  await shot("guild-clock");
  assert.equal(await p.evaluate(() => window.strikes.length), 0);
  await p.waitForFunction(() => window.strikes.length > 0);
  await p.tap("#save");
  const saved = await p.evaluate(() => JSON.parse(localStorage["oakmoot.v2"]));
  assert.ok(saved.tick >= 900 && saved.tick < 950);
  await p.tap("#load");
  await aim(0.72);
  for (let i = 0; i < 3; i++) await p.tap("#light");
  await p.waitForTimeout(260);
  await shot("guild-night");
  await p.waitForTimeout(2600);
  assert.equal(await p.evaluate(() => window.strikes.length), 1);
  for (let i = 0; i < 4; i++) {
    await aim((i * Math.PI) / 2);
    const { x, y } = await p.evaluate(async () => {
      const { cam, groundProjector } = await import("./build/engine.js");
      const { x, y, scale } = groundProjector()(cam.x, cam.z);
      const rise = 6.136;
      const frac = (rise * scale) / (1.05 * innerHeight);
      return {
        x,
        y:
          innerHeight / 2 +
          (y - innerHeight / 2 - rise * scale * Math.cos(cam.pitch)) /
            (1 - frac * Math.sin(cam.pitch)),
      };
    });
    await p.touchscreen.tap(x, y);
    await p.locator("#crew").waitFor();
    await p.tap("#cancel");
    await p.locator("#crew").waitFor({ state: "hidden" });
  }
  assert.deepEqual(errors, []);
  console.log(
    "Guildhall bell played once at ten, reload stayed silent, four clock faces selected",
  );
} finally {
  await b.close();
}
