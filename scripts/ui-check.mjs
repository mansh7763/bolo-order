import puppeteer from "puppeteer-core";
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const base = process.env.BASE || "http://localhost:3100";
const browser = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 950 });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await fetch(base + "/api/reset", { method: "POST" });
await page.goto(base, { waitUntil: "networkidle0" });
const clickText = async (txt) => {
  const h = await page.evaluateHandle((t) => [...document.querySelectorAll("button")].find((b) => b.textContent.includes(t)), txt);
  await h.asElement().click();
};
await clickText("Tamil · Murugan");
await page.waitForFunction(() => document.body.innerText.includes("Ungal order:") && document.body.innerText.includes("Order kidaichadhu"), { timeout: 60000 });
console.log("tamil demo finished");
await page.screenshot({ path: "ui-chat.png" });
// open desk row, approve
await page.evaluate(() => [...document.querySelectorAll("tbody tr")].find((r) => r.textContent.includes("Murugan"))?.click());
await page.waitForFunction(() => document.body.innerText.includes("Approve ✓"));
await clickText("Approve ✓");
await page.waitForFunction(() => document.body.innerText.includes("Tally CSV"), { timeout: 8000 });
await page.waitForFunction(() => document.body.innerText.includes("Order approve aachu"), { timeout: 8000 });
console.log("approved; approval message reached chat");
await page.screenshot({ path: "ui-desk.png" });
// Hindi demo + clerk learning flow
await page.waitForFunction(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent.includes("Hindi · Sharma")); return b && !b.disabled; }, { timeout: 90000 });
await clickText("Hindi · Sharma");
try {
  await page.waitForFunction(() => document.body.innerText.includes("Aapka order:") && document.body.innerText.includes("Order mil gaya"), { timeout: 40000 });
} catch (e) {
  console.log((await page.evaluate(() => document.body.innerText)).slice(0, 2500));
  throw e;
}
console.log("hindi demo finished");
console.log("page errors:", errors.length ? errors : "none");
await browser.close();
