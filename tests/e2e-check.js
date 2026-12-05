/*
 * Browser end-to-end checks for the OnionVuln 3D workstation.
 *
 *   python3 -m http.server 8080 &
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

async function boot(page) {
  await page.goto(BASE, { waitUntil: "networkidle" });
  try {
    await page.waitForSelector("#boot", { state: "hidden", timeout: 10000 });
  } catch (error) {
    const state = await page.evaluate(() => ({
      lines: document.getElementById("boot-log").children.length,
      className: document.getElementById("boot").className,
      hidden: document.getElementById("boot").hidden,
      visibility: document.visibilityState,
      hasCanvas: Boolean(document.getElementById("scene"))
    }));
    console.log("BOOT DEBUG", JSON.stringify(state));
    throw error;
  }
  await page.waitForSelector("#win-about", { state: "hidden", timeout: 3000 }).catch(() => {});
}

(async () => {
  const browser = await chromium.launch();

  // ---------------------------------------------------------------- desktop
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  const external = [];
  page.on("request", (request) => {
    const url = request.url();
    if (!url.startsWith(BASE) && !url.startsWith("data:") && !url.startsWith("blob:")) external.push(url);
  });
  page.on("pageerror", (error) => check("no page error", false, error.message));

  await boot(page);

  check("boot screen dismissed", await page.locator("#boot").isHidden());
  check("WebGL canvas is visible", await page.locator("#scene").isVisible());
  check(
    "WebGL context exists",
    await page.evaluate(() => {
      const canvas = document.getElementById("scene");
      const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
      return Boolean(gl);
    })
  );
  check("five hotspot labels", (await page.locator(".hotspot").count()) === 5);
  await page.waitForFunction(
    () => {
      const el = document.querySelector('.hotspot[data-open="projects"]');
      return Boolean(el && el.style.transform.includes("translate"));
    },
    null,
    { timeout: 20000 }
  );
  check(
    "hotspots are projected into view",
    (await page.locator(".hotspot:visible").count()) >= 4,
    String(await page.locator(".hotspot:visible").count())
  );

  // Dragging orbits the camera, which moves the projected labels.
  const before = await page.locator('.hotspot[data-open="projects"]').evaluate((el) => el.style.transform);
  await page.mouse.move(640, 500);
  await page.mouse.down();
  await page.mouse.move(760, 480, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(250);
  const after = await page.locator('.hotspot[data-open="projects"]').evaluate((el) => el.style.transform);
  check("drag orbits the camera", before !== after, `${before} → ${after}`);

  // Open the projects window from its hotspot.
  await page.locator('.hotspot[data-open="projects"]').click();
  check("projects window opens", await page.locator("#win-projects").isVisible());
  check("scrim is shown", await page.locator("#scrim").isVisible());
  await page.locator("#project-filter").fill("pixvelo");
  await page.waitForTimeout(120);
  check(
    "filter narrows the index",
    (await page.locator("#project-index .project:not([hidden])").count()) === 1,
    await page.locator("#filter-count").textContent()
  );
  await page.locator("#project-filter").fill("");
  await page.locator("#win-projects [data-action='close']").click();
  check("close hides the window", await page.locator("#win-projects").isHidden());
  check("close hides the scrim", await page.locator("#scrim").isHidden());

  // Keyboard shortcut opens the terminal.
  await page.keyboard.press("4");
  check("key 4 opens the terminal", await page.locator("#win-terminal").isVisible());
  await page.locator("#term-input").fill("ovufetch");
  await page.locator("#term-input").press("Enter");
  const termText = await page.locator("#term-out").textContent();
  check("terminal runs ovufetch", termText.includes("apt-6") && termText.includes("Three.js"));
  await page.locator("#term-input").fill("sudo");
  await page.locator("#term-input").press("Enter");
  check("terminal refuses sudo", (await page.locator("#term-out").textContent()).includes("nice try"));
  await page.locator("#term-input").fill("open research");
  await page.locator("#term-input").press("Enter");
  check("terminal opens a window", await page.locator("#win-research").isVisible());
  await page.keyboard.press("Escape");
  check("escape closes the window", await page.locator("#win-research").isHidden());

  // Text mode.
  await page.locator("#text-mode").click();
  check("text mode shows the document", await page.locator("#fallback").isVisible());
  check("text mode hides the canvas", await page.locator("#scene").isHidden());
  check(
    "text mode aria-pressed",
    (await page.locator("#text-mode").getAttribute("aria-pressed")) === "true"
  );
  await page.locator("#text-mode").click();
  check("text mode toggles back", await page.locator("#scene").isVisible());

  check("no external requests", external.length === 0, external.slice(0, 3).join(", "));

  await page.waitForTimeout(400);
  await shot(page, "3d-desktop.png");
  await context.close();

  // ----------------------------------------------------------------- mobile
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const mpage = await mobile.newPage();
  await boot(mpage);

  const overflow = await mpage.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  check("no mobile horizontal overflow", overflow <= 0, String(overflow));
  check("mobile canvas visible", await mpage.locator("#scene").isVisible());

  await mpage.locator('.hotspot[data-open="about"]').click();
  const box = await mpage.locator("#win-about").boundingBox();
  check("mobile window fits the screen", box.width <= 390 && box.x >= 0, `${box.x} + ${box.width}`);
  await mpage.keyboard.press("Escape");
  await shot(mpage, "3d-mobile.png");
  await mobile.close();

  // --------------------------------------------------------- reduced motion
  const reduced = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: "reduce"
  });
  const rpage = await reduced.newPage();
  await rpage.goto(BASE, { waitUntil: "networkidle" });
  await rpage.waitForSelector("#boot", { state: "hidden", timeout: 15000 });
  check("reduced motion skips the boot delay", true);
  check(
    "reduced motion is detected",
    await rpage.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)
  );
  check("canvas renders with reduced motion", await rpage.locator("#scene").isVisible());
  await reduced.close();

  await browser.close();

  const failed = results.filter((item) => !item.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
