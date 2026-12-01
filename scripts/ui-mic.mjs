// Checks the hold-to-talk recording + upload path with a fake microphone (no speech recognition in headless).
import puppeteer from "puppeteer-core";
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const base = process.env.BASE || "http://localhost:3200";
const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: true,
  args: ["--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 950 });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await fetch(base + "/api/reset", { method: "POST" });
await page.goto(base, { waitUntil: "networkidle0" });
const mic = await page.$('button[aria-label="Hold to talk"]');
const box = await mic.boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.down();
await new Promise((r) => setTimeout(r, 2500));
await page.mouse.up();
await page.waitForFunction(() => document.querySelector("audio"), { timeout: 15000 });
const audioSrc = await page.evaluate(() => document.querySelector("audio").getAttribute("src"));
const res = await fetch(base + audioSrc);
console.log("voice bubble with audio:", audioSrc, "-> HTTP", res.status, (await res.arrayBuffer()).byteLength, "bytes");
console.log("reply:", (await page.evaluate(() => document.body.innerText)).includes("Awaaz saaf nahi") ? "not_clear (expected: headless has no speech recognition)" : "other");
console.log("page errors:", errors.length ? errors : "none");
await browser.close();
