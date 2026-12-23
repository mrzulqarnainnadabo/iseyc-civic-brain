import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
const baseUrl = process.env.BASE_URL;
if (!baseUrl) throw new Error("BASE_URL is required");
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
});
try {
  const page = await context.newPage();
  const response = await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 45_000 });
  if (!response || response.status() >= 500) throw new Error("Homepage did not load successfully: " + (response ? response.status() : "no response"));
  const title = await page.title();
  if (!title.trim()) throw new Error("Homepage has an empty document title");
  await page.addStyleTag({ content: "*, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; }" });
  await page.evaluate(() => document.fonts?.ready);
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  console.log(JSON.stringify({ url: baseUrl, title, violationCount: results.violations.length, violations: results.violations.map(({ id, impact, help, nodes }) => ({ id, impact, help, affectedElements: nodes.length, selectors: nodes.slice(0, 5).map((node) => node.target) })) }, null, 2));
  const blockers = results.violations.filter(({ impact }) => impact === "critical" || impact === "serious");
  if (blockers.length) throw new Error("Accessibility audit found " + blockers.length + " serious/critical violation(s)");
} finally {
  await context.close();
  await browser.close();
}