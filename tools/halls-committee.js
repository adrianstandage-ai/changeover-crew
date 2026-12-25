/* Turns tools/halls-committee.html into public/halls-committee.pdf. Needs Playwright. */
const { chromium } = require("playwright"), path = require("path");
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  await p.goto("file://" + path.join(__dirname, "halls-committee.html"), { waitUntil: "networkidle" }); await p.evaluate(() => document.fonts.ready);
  console.log("fonts:", await p.evaluate(() => [...document.fonts].filter(f => f.status === "loaded").map(f => f.family).join(", ")), "spare height:", await p.evaluate(() => { const f = document.querySelector(".foot").getBoundingClientRect(), n = document.querySelector(".note").getBoundingClientRect(); return [f.top - n.bottom, innerHeight, f.bottom]; }));
  await p.pdf({ path: path.join(__dirname, "../public/halls-committee.pdf"), format: "A4", printBackground: true, preferCSSPageSize: true }); await b.close();
})();
