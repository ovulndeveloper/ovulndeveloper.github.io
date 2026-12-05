/*
 * Browser end-to-end checks for the OnionVuln desktop.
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
  await page.waitForSelector("#boot", { state: "hidden", timeout: 8000 });
  await page.waitForSelector("#win-about:not([hidden])", { timeout: 4000 });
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

  await boot(page);

  check("boot screen dismissed", await page.locator("#boot").isHidden());
  check("about window opens on boot", await page.locator("#win-about").isVisible());
  check("six desktop icons", (await page.locator(".desk-icon").count()) === 6);
  check(
    "clock is HH:MM",
    /^\d{2}:\d{2}$/.test((await page.locator("#clock").textContent()).trim()),
    await page.locator("#clock").textContent()
  );
  check("taskbar lists the open window", (await page.locator("#task-windows button").count()) === 1);

  // Drag the about window by its title bar.
  const before = await page.locator("#win-about").boundingBox();
  const bar = await page.locator("#win-about .titlebar").boundingBox();
  await page.mouse.move(bar.x + bar.width / 2, bar.y + bar.height / 2);
  await page.mouse.down();
  await page.mouse.move(bar.x + bar.width / 2 + 70, bar.y + bar.height / 2 + 50, { steps: 6 });
  await page.mouse.up();
  const after = await page.locator("#win-about").boundingBox();
  check("window drags", after.x > before.x + 40 && after.y > before.y + 20, `${before.x}→${after.x}`);

  // Maximise and restore.
  await page.locator("#win-about [data-action='maximize']").click();
  check("maximise", await page.locator("#win-about").evaluate((el) => el.classList.contains("is-max")));
  await page.locator("#win-about [data-action='maximize']").click();
  check("restore", !(await page.locator("#win-about").evaluate((el) => el.classList.contains("is-max"))));

  // Close it.
  await page.locator("#win-about [data-action='close']").click();
  check("close removes the window", await page.locator("#win-about").isHidden());
  check("close removes the taskbar button", (await page.locator("#task-windows button").count()) === 0);

  // Projects window and filter.
  await page.locator('.desk-icon[data-open="projects"]').click();
  check("projects window opens", await page.locator("#win-projects").isVisible());
  await page.locator("#project-filter").fill("pixvelo");
  await page.waitForTimeout(120);
  check(
    "filter narrows the index",
    (await page.locator("#project-index .project:not([hidden])").count()) === 1,
    await page.locator("#filter-count").textContent()
  );
  await page.locator("#project-filter").fill("");
  await page.waitForTimeout(120);
  check(
    "filter clears",
    (await page.locator("#project-index .project:not([hidden])").count()) === 8
  );

  // Terminal.
  await page.locator('.desk-icon[data-open="terminal"]').click();
  check("terminal opens", await page.locator("#win-terminal").isVisible());
  await page.locator("#term-input").fill("ovufetch");
  await page.locator("#term-input").press("Enter");
  const termText = await page.locator("#term-out").textContent();
  check("terminal runs ovufetch", termText.includes("apt-6") && termText.includes("frameworks"));

  await page.locator("#term-input").fill("sudo");
  await page.locator("#term-input").press("Enter");
  check("terminal refuses sudo", (await page.locator("#term-out").textContent()).includes("nice try"));

  await page.locator("#term-input").fill("open research");
  await page.locator("#term-input").press("Enter");
  check("terminal opens a window", await page.locator("#win-research").isVisible());

  await page.locator("#term-input").press("ArrowUp");
  check(
    "terminal history",
    (await page.locator("#term-input").inputValue()) === "open research",
    await page.locator("#term-input").inputValue()
  );

  await page.locator("#term-input").fill("theme green");
  await page.locator("#term-input").press("Enter");
  check(
    "terminal theme command",
    (await page.evaluate(() => document.body.getAttribute("data-theme"))) === "green"
  );
  await page.locator("#term-input").fill("theme amber");
  await page.locator("#term-input").press("Enter");

  // Start menu.
  await page.locator("#start-button").click();
  check("start menu opens", await page.locator("#start-menu").isVisible());
  check(
    "start menu aria-expanded",
    (await page.locator("#start-button").getAttribute("aria-expanded")) === "true"
  );
  await page.keyboard.press("Escape");
  check("escape closes the start menu", await page.locator("#start-menu").isHidden());

  // Slash shortcut focuses the filter.
  await page.keyboard.press("/");
  await page.waitForTimeout(120);
  check(
    "slash focuses the project filter",
    (await page.evaluate(() => document.activeElement.id)) === "project-filter"
  );

  // Rig scene.
  await page.locator('.desk-icon[data-open="rig"]').click();
  check("rig window opens", await page.locator("#win-rig").isVisible());
  check("rig illustration renders", await page.locator("#win-rig .rig-figure svg").isVisible());

  // Cursor memory trail.
  await page.mouse.move(300, 200);
  await page.mouse.move(420, 260, { steps: 4 });
  await page.mouse.move(540, 320, { steps: 4 });
  check(
    "cursor leaves a memory trail",
    (await page.locator(".trail-dot").count()) > 0,
    String(await page.locator(".trail-dot").count())
  );
  await page.waitForTimeout(1000);
  check("trail fades", (await page.locator(".trail-dot").count()) === 0);

  // Fast movement over the project index reveals the old house.
  await page.locator('.desk-icon[data-open="projects"]').click();
  await page.evaluate(() => {
    const target = document.querySelector("#win-projects .window-body");
    const box = target.getBoundingClientRect();
    const at = (x, y) => new PointerEvent("pointermove", {
      bubbles: true, clientX: x, clientY: y, pointerType: "mouse"
    });
    target.dispatchEvent(at(box.left + 30, box.top + 40));
    target.dispatchEvent(at(box.left + box.width - 40, box.top + box.height - 40));
  });
  await page.waitForTimeout(150);
  check("fast movement opens the old house", await page.locator("#haunt").isVisible());
  await page.keyboard.press("Escape");
  check("escape closes the old house", await page.locator("#haunt").isHidden());

  // Credits.
  check(
    "credits name the developer",
    (await page.locator(".credits").first().textContent()).includes("powered by onionvuln")
  );

  // External links are safe.
  const unsafe = await page.evaluate(() =>
    Array.from(document.querySelectorAll('a[target="_blank"]'))
      .filter((a) => !/noopener/.test(a.rel))
      .map((a) => a.href)
  );
  check("all new-tab links are noopener", unsafe.length === 0, unsafe.join(", "));
  check("no external requests", external.length === 0, external.slice(0, 3).join(", "));

  await shot(page, "desktop.png");
  await context.close();

  // ----------------------------------------------------------------- mobile
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const mpage = await mobile.newPage();
  await boot(mpage);

  const overflow = await mpage.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  check("no mobile horizontal overflow", overflow <= 0, String(overflow));
  check("taskbar visible on mobile", await mpage.locator(".taskbar").isVisible());

  const box = await mpage.locator("#win-about").boundingBox();
  check("window fills the phone width", box.width >= 370 && box.x <= 8, `${box.x} + ${box.width}`);

  await mpage.locator("#win-about [data-action='close']").click();
  await mpage.locator('.desk-icon[data-open="terminal"]').click();
  check("mobile terminal opens", await mpage.locator("#win-terminal").isVisible());
  check("mobile windows are exclusive", await mpage.locator("#win-projects").isHidden());
  await shot(mpage, "desktop-mobile.png");
  await mobile.close();

  // --------------------------------------------------------- reduced motion
  const reduced = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: "reduce"
  });
  const rpage = await reduced.newPage();
  await rpage.goto(BASE, { waitUntil: "networkidle" });
  await rpage.waitForSelector("#boot", { state: "hidden", timeout: 3000 });
  check("reduced motion skips the boot delay", true);
  const animation = await rpage
    .locator("#win-about")
    .evaluate((el) => getComputedStyle(el).animationName);
  check("reduced motion disables window animation", animation === "none", animation);

  await rpage.mouse.move(200, 200);
  await rpage.mouse.move(360, 260, { steps: 3 });
  check(
    "reduced motion disables the cursor trail",
    (await rpage.locator(".trail-dot").count()) === 0
  );

  await reduced.close();

  await browser.close();

  const failed = results.filter((item) => !item.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
