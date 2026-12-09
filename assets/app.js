/*
 * app.js - interaction layer for the OnionVuln 3D portfolio.
 *
 * Pointer-driven 3D: the mascot stage and the work cards tilt toward the
 * cursor, a 3D ring follows the pointer and embers drift in the background.
 * No network, no storage, no frameworks.
 */

const reduceMotion = window.matchMedia
  ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
  : false;
const finePointer = window.matchMedia
  ? window.matchMedia("(pointer: fine)").matches
  : false;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// ------------------------------------------------------------------ embers
const embers = document.getElementById("embers");
if (embers && !reduceMotion) {
  const count = window.innerWidth < 720 ? 7 : 14;
  for (let index = 0; index < count; index += 1) {
    const dot = document.createElement("span");
    dot.className = "ember";
    dot.style.left = (Math.random() * 100).toFixed(1) + "%";
    dot.style.setProperty("--dur", (10 + Math.random() * 12).toFixed(1) + "s");
    dot.style.setProperty("--delay", (-Math.random() * 20).toFixed(1) + "s");
    dot.style.setProperty("--drift", (Math.random() * 80 - 40).toFixed(0) + "px");
    dot.style.width = dot.style.height = (2 + Math.random() * 2).toFixed(1) + "px";
    embers.appendChild(dot);
  }
}

// ------------------------------------------------------------------ cursor
if (finePointer && !reduceMotion) {
  const ring = document.createElement("div");
  ring.className = "cursor";
  ring.setAttribute("aria-hidden", "true");
  document.body.appendChild(ring);

  let targetX = -100;
  let targetY = -100;
  let x = -100;
  let y = -100;

  document.addEventListener("pointermove", (event) => {
    targetX = event.clientX;
    targetY = event.clientY;
    ring.classList.add("is-on");
  }, { passive: true });

  document.addEventListener("pointerover", (event) => {
    const node = event.target;
    const hit = node && node.closest
      ? node.closest("a, button, input, textarea, select")
      : null;
    ring.classList.toggle("is-big", Boolean(hit));
  }, { passive: true });

  document.addEventListener("pointerleave", () => ring.classList.remove("is-on"));

  function follow() {
    x += (targetX - x) * 0.24;
    y += (targetY - y) * 0.24;
    ring.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
    window.requestAnimationFrame(follow);
  }
  window.requestAnimationFrame(follow);
}

// -------------------------------------------------------------- 3D stage
const stage = document.getElementById("stage");
if (stage && finePointer && !reduceMotion) {
  const panel = stage.querySelector(".stage-panel");
  stage.addEventListener("pointermove", (event) => {
    const rect = stage.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    panel.style.setProperty("--rx", (py * -12).toFixed(2) + "deg");
    panel.style.setProperty("--ry", (px * 16).toFixed(2) + "deg");
  }, { passive: true });
  stage.addEventListener("pointerleave", () => {
    panel.style.setProperty("--rx", "0deg");
    panel.style.setProperty("--ry", "0deg");
  });
}

// -------------------------------------------------------------- card tilt
document.querySelectorAll("[data-tilt]").forEach((card) => {
  if (!finePointer || reduceMotion) return;
  card.addEventListener("pointermove", (event) => {
    const rect = card.getBoundingClientRect();
    const px = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    const py = clamp((event.clientY - rect.top) / rect.height, 0, 1);
    card.style.setProperty("--crx", ((py - 0.5) * -8).toFixed(2) + "deg");
    card.style.setProperty("--cry", ((px - 0.5) * 10).toFixed(2) + "deg");
    card.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
    card.style.setProperty("--my", (py * 100).toFixed(1) + "%");
  });
  card.addEventListener("pointerleave", () => {
    card.style.setProperty("--crx", "0deg");
    card.style.setProperty("--cry", "0deg");
  });
});
