// Records the Bolo Order demo as a screen capture (1920x1080) for the submission video.
// Usage: BASE=http://localhost:3100 node scripts/record-demo.mjs <out.webm> [hindi|marathi]
import puppeteer from "puppeteer-core";

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const base = process.env.BASE || "http://localhost:3100";
const out = process.argv[2] || "demo.webm";
const which = process.argv[3] || "hindi";
const label = which === "marathi" ? "Marathi · Patil" : "Hindi · Sharma";
const shop = which === "marathi" ? "Patil" : "Sharma";
const done = which === "marathi" ? "Order milala" : "Order mil gaya";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ["--no-sandbox"], defaultViewport: { width: 1920, height: 1080 } });
const page = await browser.newPage();
const clickText = async (txt) => {
  const h = await page.evaluateHandle((t) => [...document.querySelectorAll("button")].find((b) => b.textContent.includes(t)), txt);
  await h.asElement().click();
};

await fetch(base + "/api/reset", { method: "POST" });
await page.goto(base, { waitUntil: "networkidle0" });
await sleep(800);
const rec = await page.screencast({ path: out });
await sleep(1500); // hold on the empty app
await clickText(label);
await page.waitForFunction((d) => document.body.innerText.includes(d), { timeout: 90000 }, done);
await sleep(2500); // hold on the confirmed chat
await page.evaluate((s) => [...document.querySelectorAll("tbody tr")].find((r) => r.textContent.includes(s))?.click(), shop);
await page.waitForFunction(() => document.body.innerText.includes("Approve ✓"), { timeout: 10000 });
await sleep(3000); // hold on the order detail (transcript, flags)
await clickText("Approve ✓");
await page.waitForFunction(() => document.body.innerText.includes("Tally CSV"), { timeout: 10000 });
await sleep(3000); // hold on the approved order
await rec.stop();
await browser.close();
console.log("recorded", out);
