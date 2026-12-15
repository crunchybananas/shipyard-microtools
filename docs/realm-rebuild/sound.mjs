import { chromium } from "playwright";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
const storm = process.argv.includes("--storm");
const flight = process.argv.includes("--flight");
const film = process.argv.includes("--film");
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-gpu", "--mute-audio"],
});
try {
  const p = await b.newPage({
    viewport: { width: 1280, height: 720 },
    hasTouch: true,
  });
  const errors = [];
  p.setDefaultTimeout(12500);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const pieces = [];
  await p.exposeFunction("chunk", (encoded) =>
    pieces.push(Buffer.from(encoded, "base64")),
  );
  // Tap only the game's final stereo output in this isolated test page. The
  // recorder takes frames directly from WebGL, with no microphone or UI video.
  await p.addInitScript((film) => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (to, ...args) {
      if (to instanceof AudioDestinationNode) {
        const c = this.context;
        const meter = c.createAnalyser();
        meter.fftSize = 2048;
        connect.call(this, meter);
        const dest = c.createMediaStreamDestination();
        connect.call(this, dest);
        const canvas = document.querySelector("canvas");
        const stream = film ? canvas.captureStream(30) : new MediaStream();
        stream.addTrack(dest.stream.getAudioTracks()[0]);
        const mimeType = film
          ? "video/webm;codecs=vp8,opus"
          : "audio/webm;codecs=opus";
        const recorder = new MediaRecorder(stream, {
          mimeType,
          videoBitsPerSecond: 2400000,
          audioBitsPerSecond: 128000,
        });
        const parts = [];
        recorder.ondataavailable = (e) => parts.push(e.data);
        window.mix = { meter, recorder, c, parts, mimeType };
        recorder.start(500);
      }
      return connect.call(this, to, ...args);
    };
  }, film);
  const wait = (n) => p.waitForTimeout(n);
  const hit = (id) => p.tap("#" + id);
  const status = (text) =>
    p.locator("#status").filter({ hasText: text }).waitFor();
  const checkMusic = async (enabled) => {
    assert.equal(
      await p.locator("#music").getAttribute("aria-pressed"),
      String(enabled),
    );
  };
  const tap = async (x, z, y = 0) => {
    const pt = await p.evaluate(
      async ([x, z, y]) =>
        (await import("./build/engine.js")).groundProjector()(x, z, y),
      [x, z, y],
    );
    await p.touchscreen.tap(pt.x, pt.y);
  };
  async function glide(goal, seconds) {
    await p.evaluate(
      async ({ goal, seconds }) => {
        const { cam } = await import("./build/engine.js");
        const start = { ...cam },
          begin = performance.now();
        let f = 0;
        while (f < 1) {
          const now = await new Promise(requestAnimationFrame);
          f = Math.max(0, Math.min(1, (now - begin) / (seconds * 1000)));
          for (const k of Object.keys(goal))
            cam[k] = start[k] + (goal[k] - start[k]) * f * f * (3 - 2 * f);
        }
      },
      { goal, seconds },
    );
  }
  const level = () =>
    p.evaluate(() => {
      const { meter } = window.mix;
      const buf = new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(buf);
      return Math.sqrt(buf.reduce((a, v) => a + v * v, 0) / buf.length);
    });
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await status("Choose a building");
  assert.equal(await p.evaluate(() => !!window.mix), false);
  let town;
  if (storm) {
    const { avenueTown } = await import("./avenue-town.mjs");
    town = avenueTown(true);
    await p.evaluate(
      (raw) => (localStorage["oakmoot.v2"] = raw),
      JSON.stringify(town),
    );
    await hit("load");
    await hit("light");
    await hit("light");
    await glide({ x: -5, z: 6, yaw: 0.62, dist: 27, pitch: 0.55 }, 0.03);
  }
  if (flight) {
    const { avenueTown } = await import("./avenue-town.mjs");
    const { step } = await import("./build/sim.js");
    town = avenueTown(true);
    const probe = structuredClone(town);
    for (let i = 0; i < 800; i++) {
      if (
        probe.workers.some(
          (w) => w.phase === "Harvesting" && w.job === 3 && w.time === 0,
        ) &&
        probe.tick - town.tick >= 70
      )
        break;
      step(probe);
    }
    assert.ok(probe.tick - town.tick < 800);
    while (town.tick < probe.tick - 70) step(town);
    await p.evaluate(
      (raw) => (localStorage["oakmoot.v2"] = raw),
      JSON.stringify(town),
    );
    await hit("load");
    await hit("light");
    await glide(
      { x: -4.185, z: 13.815, yaw: 0.89, dist: 3.5, pitch: 0.215 },
      0.04,
    );
  }
  await hit("sound");
  await p.getByText("Sound on").waitFor();
  await checkMusic(true);
  await wait(640);
  assert.ok((await level()) > 0.001);
  let ambient;
  if (storm) {
    const shot = async (name) => {
      if (process.argv.includes("--shot"))
        await p.screenshot({ path: name + ".jpg", quality: 94 });
    };
    await glide({ x: -6, z: 3.4, dist: 14, pitch: 0.328, yaw: -0.024 }, 3.6);
    await tap(-6, 3, 3.8);
    await hit("toggle");
    await status("Closed");
    await wait(790);
    await hit("weather");
    await status("Damaged");
    await glide({ x: -6, z: 3.13, dist: 11.2, pitch: 0.313, yaw: -0.16 }, 1.82);
    await shot("shower-gate");
    await hit("weather");
    await status("Breached");
    await wait(1190);
    await hit("cancel");
    await glide({ x: -6, z: 5.35, dist: 7.7, pitch: 0.162, yaw: -0.362 }, 1.45);
    await shot("shower-plaza");
    await hit("music");
    await checkMusic(false);
    ambient = await level();
    await glide({ x: -6, z: 5.47, dist: 7.3, pitch: 0.194, yaw: 0.308 }, 4.7);
    await glide({ x: -6, z: 3, dist: 15, pitch: 0.435, yaw: 0.157 }, 2.75);
    await tap(-6, 3, 3.8);
    await hit("repair");
    await hit("cancel");
    await hit("speed");
    await glide({ x: -6, z: 3, dist: 13, pitch: 0.327, yaw: -0.28 }, 5.06);
    await wait(890);
    await hit("save");
    const after = await p.evaluate(() =>
      JSON.parse(localStorage["oakmoot.v2"]),
    );
    const gate = after.sites.find((h) => h.id === 14);
    assert.equal(gate.hp, 2);
    assert.equal(gate.open, false);
    assert.ok(ambient > 0.002);
    assert.equal(
      await p.evaluate(() =>
        document.querySelector("canvas").getContext("webgl2").getError(),
      ),
      0,
    );
  } else if (flight) {
    await hit("music");
    ambient = await level();
    const shot = async (name) => {
      if (process.argv.includes("--shot"))
        await p.screenshot({ path: name + ".jpg", quality: 94 });
    };
    await shot("roost");
    await glide({ x: -6, z: 12, dist: 8.4, yaw: 0.82, pitch: 0.315 }, 2.5);
    await wait(650);
    await shot("flight");
    await glide({ x: -6, z: 12, dist: 17, yaw: 0.52, pitch: 0.48 }, 2.1);
    await glide({ x: -6, z: 10, dist: 29, yaw: -0.23, pitch: 0.81 }, 3.85);
    await glide({ x: -6, z: 12, dist: 7.8, yaw: -0.92, pitch: 0.32 }, 4.68);
    await wait(1280);
    await hit("save");
    const end = await p.evaluate(() => JSON.parse(localStorage["oakmoot.v2"]));
    const { step } = await import("./build/sim.js");
    let harvest = false,
      loaded = false;
    while (town.tick < end.tick) {
      step(town);
      const w = town.workers.find((w) => w.job === 3);
      if (w?.phase === "Harvesting") harvest = true;
      if (harvest && w?.cargo === 6) loaded = true;
    }
    assert.ok(harvest && loaded);
    assert.deepEqual(town, end);
  } else {
    await glide({ x: -5, z: -4, dist: 16, pitch: 0.17, yaw: -0.24 }, 1.94);
    await wait(550);
    await hit("speed");
    await hit("map");
    for (const [kind, x, z] of [
      ["gate", 0, 3],
      ["wall", -6, 3],
      ["wall", 6, 3],
    ]) {
      await hit(kind);
      await tap(x, z);
      await hit("place");
    }
    await glide({ x: 0, z: 2.6, dist: 16, pitch: 0.46, yaw: 0.45 }, 1.6);
    await status("Choose a building");
    await wait(510);
    await tap(0, 3);
    await hit("toggle");
    await status("Closed");
    await wait(930);
    await hit("weather");
    await status("Damaged");
    await wait(1250);
    await hit("weather");
    await status("Breached");
    await wait(1350);
    await hit("save");
    const before = await p.evaluate(() =>
      JSON.parse(localStorage["oakmoot.v2"]),
    );
    assert.equal(before.sites[2].hp, 0);
    await hit("repair");
    await hit("cancel");
    await glide({ x: 0, z: 3, dist: 12, pitch: 0.245, yaw: -0.38 }, 2.7);
    await status("Choose a building");
    await wait(1650);
    await hit("save");
    const after = await p.evaluate(() =>
      JSON.parse(localStorage["oakmoot.v2"]),
    );
    assert.equal(after.sites[2].hp, 2);
    assert.equal(after.sites[2].open, false);
    await hit("vista");
    await wait(1600);
    await p.mouse.move(645, 315);
    await p.mouse.wheel(0, 1);
    await wait(120);
    await glide({ x: -19, z: -19, yaw: -1.2, dist: 13, pitch: 0.22 }, 2.8);
    await hit("music");
    await checkMusic(false);
    await wait(900);
    ambient = await level();
    assert.ok(ambient > 0.002);
    await hit("light");
    await hit("light");
    await wait(2500);
  }
  const result = await p.evaluate(async (film) => {
    const { recorder, c, parts, mimeType } = window.mix;
    await new Promise((resolve) => {
      recorder.onstop = resolve;
      recorder.stop();
    });
    const blob = new Blob(parts, { type: mimeType });
    const sound = await c.decodeAudioData(await blob.arrayBuffer());
    const left = sound.getChannelData(0),
      right = sound.getChannelData(1);
    let diff = 0,
      total = 0,
      max = 0;
    for (let i = 0; i < left.length; i++) {
      diff += (left[i] - right[i]) ** 2;
      total += left[i] ** 2;
      max = Math.max(max, Math.abs(left[i]), Math.abs(right[i]));
    }
    if (film) {
      const v = document.createElement("video");
      v.muted = true;
      v.src = URL.createObjectURL(blob);
      await v.play();
      if (v.videoWidth !== 1280 || v.videoHeight !== 720)
        throw Error("Wrong frame size");
      v.pause();
      const data = new Uint8Array(await blob.arrayBuffer());
      for (let i = 0; i < data.length; i += 32768)
        await window.chunk(
          btoa(String.fromCharCode(...data.subarray(i, i + 32768))),
        );
    }
    return {
      duration: sound.duration,
      channels: sound.numberOfChannels,
      rms: Math.sqrt(total / left.length),
      peak: max,
      stereo: Math.sqrt(diff / left.length),
    };
  }, film);
  console.log({ ambient, ...result });
  assert.ok(
    result.rms > 0.005 &&
      result.rms < 0.17 &&
      result.peak < 0.99 &&
      result.stereo > 0.001,
  );
  assert.equal(result.channels, 2);
  if (!flight) {
    await hit("sound");
    await p.getByText("Sound off").waitFor();
    assert.equal(await p.evaluate(() => window.mix.c.state), "suspended");
    await hit("sound");
    await p.getByText("Sound on").waitFor();
    await checkMusic(false);
    await hit("music");
    await checkMusic(true);
    await hit("sound");
    await p.getByText("Sound off").waitFor();
    // Stress the two bars near their CSS breakpoints with late-game totals.
    await p.evaluate(async () => {
      const { initial } = await import("./build/sim.js");
      const s = initial();
      s.workers = Array.from({ length: 16 }, (_, i) => ({
        ...s.workers[0],
        id: i + 1,
      }));
      s.grain = 120;
      s.coins = 326;
      s.stone = 8;
      localStorage["oakmoot.v2"] = JSON.stringify(s);
      document.getElementById("load").click();
    });
    await hit("sound");
    await checkMusic(true);
    for (const [width, height] of [
      [320, 568],
      [540, 320],
      [568, 320],
      [601, 660],
      [660, 360],
      [801, 610],
      [941, 680],
      [1280, 720],
    ]) {
      await p.setViewportSize({ width, height });
      await wait(150);
      assert.ok(
        await p.evaluate(() => {
          const rect = (id) =>
            document.querySelector(id).getBoundingClientRect();
          const a = rect("header"),
            b = rect("nav");
          return (
            a.right <= innerWidth &&
            b.right <= innerWidth &&
            b.left >= 0 &&
            (a.right <= b.left || a.bottom <= b.top) &&
            ["#music", "#sound", "#light", "#save"].every((id) => {
              const r = rect(id);
              return (
                document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
                  ?.id === id.slice(1)
              );
            })
          );
        }),
        "Overlapping controls at " + width + "x" + height,
      );
    }
  }
  assert.deepEqual(errors, []);
  if (film)
    await writeFile(
      storm ? "squall.webm" : flight ? "flight.webm" : "vale.webm",
      Buffer.concat(pieces),
    );
  console.log(
    storm
      ? "Wet plaza, breach, closed repair and stereo playback passed"
      : flight
        ? "Stereo flight, harvest, loaded cart and replay passed"
        : "Stereo audio, gate build and repair, ambience, score and suspend/resume passed",
  );
} finally {
  await b.close();
}
