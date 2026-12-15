import { chromium } from "playwright";
import { initial, step, complete, restore } from "./build/sim.js";
import { benchmark } from "./expansion.mjs";
import assert from "node:assert/strict";

function readCoverage({ x, z, vertical }) {
  // Read the renderer's single-channel contact atlas directly, independent
  // of lighting, canvas scale, sky color and camera position.
  const gl = document.querySelector("canvas").getContext("webgl2");
  const fb = gl.createFramebuffer();
  const previous = gl.getParameter(gl.ACTIVE_TEXTURE);
  gl.activeTexture(gl.TEXTURE4);
  const atlas = gl.getParameter(gl.TEXTURE_BINDING_2D);
  gl.activeTexture(previous);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
  gl.framebufferTexture2D(
    gl.READ_FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    atlas,
    0,
  );
  const region = (u, v, width, height) => {
    const rgba = new Uint8Array(width * height * 4);
    gl.readPixels(
      (24 + x) * 16 + u,
      (12 + z) * 16 + v,
      width,
      height,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      rgba,
    );
    let count = 0;
    for (let i = 0; i < rgba.length; i += 4) if (rgba[i] > 160) count++;
    return count;
  };
  const center = vertical ? region(-6, -20, 12, 40) : region(-20, -6, 40, 12);
  const passage = region(-8, -8, 16, 16);
  const jamb = vertical ? region(-9, 32, 18, 13) : region(32, -9, 13, 18);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
  gl.deleteFramebuffer(fb);
  if (
    gl.getError() !== gl.NO_ERROR ||
    gl.isEnabled(gl.BLEND) ||
    !gl.isEnabled(gl.DEPTH_TEST) ||
    gl.getParameter(gl.BLEND_EQUATION_RGB) !== gl.FUNC_ADD
  )
    throw Error("WebGL state after contact pass");
  return { center, jamb, passage };
}
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(10000);
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await p.waitForFunction(() => !document.querySelector("#arrival"));
  const show = async (s) => {
    await p.evaluate(
      (raw) => {
        localStorage["oakmoot.v2"] = raw;
        document.getElementById("load").click();
      },
      JSON.stringify(restore(JSON.stringify(s))),
    );
    await p.waitForTimeout(275);
  };
  for (const vertical of [false, true]) {
    const s = initial();
    const gate = {
      x: vertical ? 15 : 12,
      z: vertical ? 12 : 15,
      kind: "gate",
      vertical,
    };
    const cmd = (type, data = { id: 3 }) =>
      assert.equal(step(s, { type, tick: s.tick, ...data }), "");
    const wait = (n) => {
      for (let i = 0; i < n; i++) step(s);
    };
    const read = async () => {
      await show(s);
      return p.evaluate(readCoverage, gate);
    };
    const empty = await read();
    cmd("build", { plans: [gate] });
    wait(1300);
    assert.ok(s.sites.every(complete));
    const open = await read();
    cmd("toggle");
    wait(12);
    const shut = await read();
    cmd("weather");
    cmd("weather");
    const gap = await read();
    cmd("repair");
    wait(1500);
    const fixed = await read();
    cmd("remove");
    wait(120);
    const removed = await read();
    console.log({ vertical, empty, open, shut, gap, fixed, removed });
    assert.deepEqual(empty, { center: 0, jamb: 0, passage: 0 });
    assert.deepEqual(empty, removed);
    assert.ok(open.jamb > 50 && shut.jamb > 50 && gap.jamb > 50);
    // The breach still contains splinters at the two shoulders.
    assert.ok(
      shut.center > 50 && open.center === 0 && gap.center < shut.center * 0.2,
    );
    assert.ok(shut.passage > 20 && gap.passage === 0 && open.passage === 0);
    assert.deepEqual(shut, fixed);
  }
  // Draw the same contact frame twice, once with every triangle. Compare
  // all pixels before the simulation or an animation can move a worker.
  await show(benchmark(true).state);
  const matched = await p.evaluate(async () => {
    const { Mesh } = await import("./build/engine.js");
    const gl = document.querySelector("canvas").getContext("webgl2");
    const w = 768,
      h = 576;
    const ref = gl.createFramebuffer(),
      buffer = gl.createRenderbuffer();
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, ref);
    gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.R8, w, h);
    gl.framebufferRenderbuffer(
      gl.DRAW_FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.RENDERBUFFER,
      buffer,
    );
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    const draw = Mesh.prototype.draw;
    let current,
      draws = 0;
    Mesh.prototype.draw = function (contact) {
      if (
        gl.isEnabled(gl.BLEND) &&
        gl.getParameter(gl.BLEND_EQUATION_RGB) === gl.MAX
      ) {
        current = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, ref);
        draw.call(this, false);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, current);
        draws++;
      }
      draw.call(this, contact);
    };
    await new Promise((resolve) => requestAnimationFrame(resolve));
    Mesh.prototype.draw = draw;
    const read = (fb) => {
      const pixels = new Uint8Array(w * h * 4);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      return pixels;
    };
    const a = read(ref),
      b = read(current);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.deleteFramebuffer(ref);
    gl.deleteRenderbuffer(buffer);
    if (gl.getError()) throw Error("Could not compare contact maps");
    let different = 0,
      filled = 0;
    for (let i = 0; i < a.length; i += 4) {
      if (a[i] !== b[i]) different++;
      if (a[i]) filled++;
    }
    return { draws, different, filled };
  });
  console.log("Full town contact comparison", matched);
  assert.equal(matched.different, 0);
  assert.ok(matched.draws > 20 && matched.filled > 5000);
  if (process.argv.includes("--shot")) {
    await show(benchmark(true).state);
    await p.evaluate(async () =>
      Object.assign((await import("./build/engine.js")).cam, {
        x: 9,
        z: 12,
        yaw: 0.04,
        dist: 5.3,
        pitch: 0.16,
      }),
    );
    await p.waitForTimeout(2450);
    await p.screenshot({
      path: "lane.jpg",
      quality: 94,
      clip: { x: 80, y: 143, width: 1280, height: 565 },
    });
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
