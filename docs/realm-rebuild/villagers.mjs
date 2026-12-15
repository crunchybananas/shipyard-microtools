import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { morning } from "./crossroads.mjs";
const s = morning(),
  names = s.workers.map((w) => w.name);
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  const p = await b.newPage({
    viewport: { width: 1280, height: 800 },
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.message));
  p.setDefaultTimeout(10000);
  const hit = (id) => p.tap("#" + id);
  const ready = () =>
    p.getByText("Choose a building", { exact: false }).waitFor();
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await ready();
  await p.evaluate(
    (raw) => (localStorage["oakmoot.v2"] = raw),
    JSON.stringify(s),
  );
  await hit("load");
  await hit("stores");
  const portraits = async () => {
    await p.locator("#members img").last().waitFor();
    return p.locator("#members img").evaluateAll(async (pics) => {
      await Promise.all(pics.map((pic) => pic.decode()));
      return pics.map((img) => img.src);
    });
  };
  const before = await portraits();
  assert.equal(new Set(before).size, 16);
  if (process.argv.includes("--shot")) {
    const sheet = await p.evaluate((names) => {
      const c = document.createElement("canvas");
      c.width = 4 * 176;
      c.height = 4 * 160;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#142722";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.textAlign = "center";
      ctx.font = "bold 16px Georgia";
      ctx.fillStyle = "#ffe8b2";
      document.querySelectorAll("#members img").forEach((img, i) => {
        const x = (i % 4) * 176,
          y = Math.floor(i / 4) * 160;
        ctx.drawImage(img, x, y);
        ctx.fillText(names[i], x + 88, y + 151);
      });
      return c.toDataURL("image/png").split(",")[1];
    }, names);
    writeFileSync("villagers.png", Buffer.from(sheet, "base64"));
  }
  await p.getByRole("button", { name: "Follow " + names[0] }).tap();
  for (const [i, name] of names.entries()) {
    if (i) await hit("next");
    await p.locator("#status").filter({ hasText: name }).waitFor();
    await p.waitForTimeout(360);
    assert.equal(
      await p.evaluate(() =>
        document.querySelector("canvas").getContext("webgl2").getError(),
      ),
      0,
    );
    if (process.argv.includes("--review"))
      await p.screenshot({
        path: "node_modules/face-" + i + ".jpg",
        quality: 90,
        clip: { x: 412, y: 182, width: 456, height: 423 },
      });
  }
  await hit("save");
  await p.reload();
  await ready();
  await p.setViewportSize({ width: 390, height: 844 });
  await hit("load");
  await hit("stores");
  const after = await portraits();
  assert.equal(after.length, before.length);
  for (const [i, url] of before.entries())
    assert.ok(after[i] === url, names[i] + " changed on reload");
  await p.getByRole("button", { name: "Follow " + names.at(-1) }).tap();
  await hit("next");
  await p.locator("#status").filter({ hasText: names[0] }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "16 individual portraits, street views, reload on phone layout and wraparound passed",
  );
} finally {
  await b.close();
}
