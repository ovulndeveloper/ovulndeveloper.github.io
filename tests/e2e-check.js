/*
 * Browser end-to-end checks for the OnionVuln portfolio.
 *
 *   python3 -m http.server 8080 --directory docs &
 *   BASE=http://127.0.0.1:8080/ node tests/e2e-check.js
 *
 * Needs Playwright with Chromium. PLAYWRIGHT_PATH can point at an existing
 * playwright module. Screenshots are written when SCREENSHOT_DIR is set.
 */
"use strict";

const path = require("path");
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

const BASE = process.env.BASE || "http://127.0.0.1:8080/";
const SHOTS = process.env.SCREENSHOT_DIR || "";

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok });
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
}

function shot(page, name) {
  return SHOTS ? page.screenshot({ path: path.join(SHOTS, name) }) : null;
}

(async () => {
  const browser = await chromium.launch();

  // ---------------------------------------------------------------- desktop
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  const external = [];
  page.on("request", (request) => {
    const url = request.url();
    if (!url.startsWith(BASE) && !url.startsWith("data:")) external.push(url);
  });
  page.on("pageerror", (error) => check("no page error", false, error.message));

  await page.goto(BASE, { waitUntil: "networkidle" });

  check("title", (await page.title()).includes("OnionVuln"));
  check(
    "hero headline",
    (await page.locator("h1").textContent()).replace(/\s+/g, " ").includes("found and given away")
  );
  check("aperture rendered", await page.locator(".aperture svg").isVisible());
  check("menu button hidden on desktop", await page.locator("#menu-toggle").isHidden());
  check(
    "seven project cards",
    (await page.locator(".card").count()) === 7,
    String(await page.locator(".card").count())
  );

  const metaDescription = await page.locator('meta[name="description"]').getAttribute("content");
  check("meta description", metaDescription.length > 60);

  // Reveals activate once scrolled into view.
  await page.locator("#research").scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  const visibleReveals = await page.locator("#research .reveal.is-visible").count();
  check("scroll reveals activate", visibleReveals >= 4, String(visibleReveals));

  // All internal anchors resolve.
  const dangling = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('a[href^="#"]').forEach((a) => {
      const id = a.getAttribute("href").slice(1);
      if (id && !document.getElementById(id)) out.push(id);
    });
    return out;
  });
  check("no dangling anchors", dangling.length === 0, dangling.join(", "));

  // Nav highlights the section in view.
  await page.locator("#about").scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  check(
    "active nav link follows scroll",
    (await page.locator('[data-nav="about"]').getAttribute("class") || "").includes("is-current")
  );

  check("footer year", /^\d{4}$/.test((await page.locator("#year").textContent()).trim()));

  // External links are safe.
  const unsafe = await page.evaluate(() =>
    Array.from(document.querySelectorAll('a[target="_blank"]'))
      .filter((a) => !/noopener/.test(a.rel))
      .map((a) => a.href)
  );
  check("all new-tab links are noopener", unsafe.length === 0, unsafe.join(", "));

  check("no external requests", external.length === 0, external.slice(0, 3).join(", "));

  await shot(page, "portfolio-desktop.png");
  await context.close();

  // ----------------------------------------------------------------- mobile
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const mpage = await mobile.newPage();
  await mpage.goto(BASE, { waitUntil: "networkidle" });

  const overflow = await mpage.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  check("no mobile horizontal overflow", overflow <= 0, String(overflow));

  check("menu button visible", await mpage.locator("#menu-toggle").isVisible());
  await mpage.locator("#menu-toggle").click();
  check("menu opens", await mpage.locator("#primary-nav").isVisible());
  check("menu aria-expanded", (await mpage.locator("#menu-toggle").getAttribute("aria-expanded")) === "true");
  await mpage.locator('#primary-nav a[href="#work"]').click();
  await mpage.waitForTimeout(300);
  check("menu closes after navigation", await mpage.locator("#primary-nav").isHidden());
  check("anchor navigates", mpage.url().endsWith("#work"), mpage.url());

  await mpage.goto(BASE, { waitUntil: "networkidle" });
  await shot(mpage, "portfolio-mobile.png");
  await mobile.close();

  // --------------------------------------------------------- reduced motion
  const reduced = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const rpage = await reduced.newPage();
  await rpage.goto(BASE, { waitUntil: "networkidle" });
  const ringAnimation = await rpage
    .locator(".ring-outer")
    .evaluate((el) => getComputedStyle(el).animationName);
  check("reduced motion disables ring animation", ringAnimation === "none", ringAnimation);
  const tickerAnimation = await rpage
    .locator(".ticker-track")
    .evaluate((el) => getComputedStyle(el).animationName);
  check("reduced motion disables ticker", tickerAnimation === "none", tickerAnimation);
  const revealVisible = await rpage
    .locator("#research .reveal")
    .first()
    .evaluate((el) => getComputedStyle(el).opacity);
  check("reduced motion shows reveals immediately", revealVisible === "1", revealVisible);
  await reduced.close();

  await browser.close();

  const failed = results.filter((item) => !item.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
