/*
 * app.js — UI layer for the OnionVuln 3D workstation.
 *
 * Boot sequence, overlay windows, the terminal, the project filter and text
 * mode. The 3D scene lives in room.js. No network, no storage.
 */
import { createRoom } from "./room.js";

const reduceMotion = window.matchMedia
  ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
  : false;

function isTyping(element) {
  if (!element) return false;
  const tag = element.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || element.isContentEditable;
}

// --------------------------------------------------------------------- boot
const boot = document.getElementById("boot");
const bootLog = document.getElementById("boot-log");
const bootLines = [
  "ONIONVULN SYSTEMS · 3D workstation",
  "webgl context ............ OK",
  "load vendored three.js ... OK",
  "build room ............... OK",
  "start renderer ........... OK"
];
let bootDone = false;
let bootTimer = null;
let room = null;
let roomStarted = false;

function startRoom() {
  if (roomStarted) return;
  roomStarted = true;
  try {
    room = createRoom({ canvas, labels, reducedMotion: reduceMotion });
  } catch (error) {
    if (window.console) console.error(error);
    canvas.hidden = true;
    document.getElementById("labels").hidden = true;
    fallback.hidden = false;
    if (textButton) textButton.hidden = true;
  }
}

function endBoot() {
  if (bootDone || !boot) return;
  bootDone = true;
  if (bootTimer) window.clearInterval(bootTimer);
  boot.classList.add("is-done");
  boot.removeEventListener("click", endBoot);
  document.removeEventListener("keydown", onBootKey);
  window.setTimeout(() => {
    boot.hidden = true;
    startRoom();
  }, reduceMotion ? 0 : 380);
}

function onBootKey() {
  endBoot();
}

if (boot) {
  if (reduceMotion) {
    endBoot();
  } else {
    let lineIndex = 0;
    bootTimer = window.setInterval(() => {
      if (lineIndex >= bootLines.length) {
        window.clearInterval(bootTimer);
        window.setTimeout(endBoot, 320);
        return;
      }
      const line = document.createElement("div");
      if (lineIndex === bootLines.length - 1) {
        const ok = document.createElement("span");
        ok.className = "ok";
        ok.textContent = "[ OK ] ";
        line.appendChild(ok);
      }
      line.appendChild(document.createTextNode(bootLines[lineIndex]));
      bootLog.appendChild(line);
      lineIndex += 1;
    }, 180);
    boot.addEventListener("click", endBoot);
    document.addEventListener("keydown", onBootKey);
  }
}

// ------------------------------------------------------------------ 3D room
const canvas = document.getElementById("scene");
const labels = document.querySelectorAll(".hotspot");
const fallback = document.getElementById("fallback");
const textButton = document.getElementById("text-mode");

// ------------------------------------------------------------------ windows
const scrim = document.getElementById("scrim");
const windows = new Map();
document.querySelectorAll("[data-window]").forEach((element) => {
  windows.set(element.getAttribute("data-window"), element);
});
let opener = null;

function openWindow(id, from) {
  const win = windows.get(id);
  if (!win) return;
  windows.forEach((item) => {
    item.hidden = true;
  });
  win.hidden = false;
  scrim.hidden = false;
  opener = from || document.activeElement;
  win.focus({ preventScroll: true });

  if (id === "terminal") {
    const input = document.getElementById("term-input");
    if (input) input.focus();
  } else if (id === "projects" && window.innerWidth > 720) {
    const filter = document.getElementById("project-filter");
    if (filter) filter.focus();
  }
}

function closeAll() {
  windows.forEach((item) => {
    item.hidden = true;
  });
  scrim.hidden = true;
  if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
}

Array.prototype.forEach.call(document.querySelectorAll("[data-open]"), (button) => {
  button.addEventListener("click", () => {
    openWindow(button.getAttribute("data-open"), button);
  });
});

Array.prototype.forEach.call(document.querySelectorAll("[data-window] [data-action='close']"), (button) => {
  button.addEventListener("click", closeAll);
});

if (scrim) scrim.addEventListener("click", closeAll);

// ------------------------------------------------------------------- filter
const filter = document.getElementById("project-filter");
const projects = Array.prototype.slice.call(document.querySelectorAll("#project-index .project"));
const filterCount = document.getElementById("filter-count");

function applyFilter() {
  const query = filter ? filter.value.trim().toLowerCase() : "";
  const tokens = query.split(/\s+/).filter(Boolean);
  let shown = 0;
  projects.forEach((project) => {
    const haystack = (project.getAttribute("data-search") || "") + " " + project.textContent.toLowerCase();
    const match = tokens.every((token) => haystack.indexOf(token) !== -1);
    project.hidden = !match;
    if (match) shown += 1;
  });
  if (filterCount) filterCount.textContent = shown + " / " + projects.length;
}

if (filter) {
  filter.addEventListener("input", applyFilter);
  applyFilter();
}

// ------------------------------------------------------------------ text mode
function setTextMode(on) {
  document.body.classList.toggle("text-mode", on);
  if (textButton) textButton.setAttribute("aria-pressed", String(on));
  canvas.hidden = on;
  document.getElementById("labels").hidden = on;
  fallback.hidden = !on;
  closeAll();
  if (on) {
    fallback.scrollTop = 0;
    fallback.focus({ preventScroll: true });
  }
}

if (textButton) {
  textButton.addEventListener("click", () => {
    setTextMode(textButton.getAttribute("aria-pressed") !== "true");
  });
}

// The skip link jumps straight into the accessible text version.
const skipLink = document.querySelector(".skip");
if (skipLink) {
  skipLink.addEventListener("click", (event) => {
    event.preventDefault();
    setTextMode(true);
  });
}

// ------------------------------------------------------- brand resets the view
const brand = document.getElementById("brand");
if (brand) {
  brand.addEventListener("click", (event) => {
    event.preventDefault();
    if (room) room.resetView();
  });
}

// ------------------------------------------------------------------ terminal
const termOut = document.getElementById("term-out");
const termForm = document.getElementById("term-form");
const termInput = document.getElementById("term-input");
const history = [];
let historyIndex = -1;

const projectUrls = {
  phishlens: "https://apt-6.github.io/phishlens/",
  atlas: "https://apt-6.github.io/atlas/",
  tools: "https://apt-6.github.io/tools/",
  masklog: "https://github.com/apt-6/masklog",
  linkclean: "https://github.com/apt-6/linkclean",
  confusionguard: "https://github.com/ovulndeveloper/confusionguard",
  pixvelo: "https://ovulndeveloper.github.io/ovulndeveloper/#products",
  research: "https://github.com/ovulndeveloper/darkweb-monitor-research"
};

function print(text, className) {
  if (!termOut) return;
  const row = document.createElement("p");
  row.className = "term-row" + (className ? " " + className : "");
  row.textContent = text;
  termOut.appendChild(row);
  termOut.scrollTop = termOut.scrollHeight;
}

const commands = {
  help() {
    print("commands: help · ls · open <name> · cat <file> · whoami · ovufetch · date · reset · clear · sudo · exit");
  },
  ls() {
    print("about.txt   projects/   research.log   links.txt   terminal");
    print("projects: " + Object.keys(projectUrls).join("  "));
  },
  open(arg) {
    if (!arg) return print("usage: open <name>", "term-err");
    if (windows.has(arg)) {
      openWindow(arg);
      return print("opening " + arg + " ...", "term-ok");
    }
    if (projectUrls[arg]) {
      openWindow("projects");
      if (filter) {
        filter.value = arg;
        applyFilter();
      }
      return print("project '" + arg + "' → " + projectUrls[arg], "term-ok");
    }
    print("open: " + arg + ": no such window or project", "term-err");
  },
  cat(arg) {
    const files = {
      "about.txt": "OnionVuln · independent developer · apt-6 / OnionVuln-Ai\nFree, open, defensive tools. Local-first by default.",
      "research.log": "Research aim: find valuable things on the internet and provide them free on GitHub.\nMethod: collect → verify → de-duplicate → document → publish.",
      "links.txt": "https://github.com/ovulndeveloper\nhttps://github.com/apt-6\nhttps://onionvuln.github.io\nhttps://apt-6.github.io/tools/\nhttps://apt-6.github.io/phishlens/\nhttps://apt-6.github.io/atlas/"
    };
    if (arg && files[arg]) return print(files[arg]);
    print("cat: " + (arg || "") + ": no such file", "term-err");
  },
  whoami() {
    print("onionvuln · independent developer · apt-6 / OnionVuln-Ai");
  },
  ovufetch() {
    print([
      "      .-'''-.        onionvuln@apt-6",
      "     /  .-.  \\       ----------------",
      "    |  ( O )  |      os      open source, free to use",
      "     \\  '-'  /       shell   ovsh 1.0",
      "      '-...-'        scene   WebGL · 3D workstation",
      "                      vendor  Three.js (MIT, self-hosted)",
      "                      ai      powered by onionvuln"
    ].join("\n"));
  },
  date() {
    print(new Date().toString());
  },
  reset() {
    if (room) room.resetView();
    print("camera reset", "term-ok");
  },
  clear() {
    if (termOut) termOut.replaceChildren();
  },
  sudo() {
    print("nice try.", "term-err");
  },
  exit() {
    closeAll();
  }
};

function runCommand(raw) {
  const line = raw.trim();
  if (!line) return;
  print(line, "term-echo");
  const parts = line.split(/\s+/);
  const name = parts[0].toLowerCase();
  const arg = parts.slice(1).join(" ");
  if (commands[name]) commands[name](arg);
  else print(name + ": command not found. type 'help'", "term-err");
}

if (termForm && termInput) {
  termForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = termInput.value;
    termInput.value = "";
    if (!value.trim()) return;
    history.push(value);
    historyIndex = -1;
    runCommand(value);
  });

  termInput.addEventListener("keydown", (event) => {
    if (event.key === "ArrowUp") {
      if (!history.length) return;
      event.preventDefault();
      historyIndex = Math.min(historyIndex + 1, history.length - 1);
      termInput.value = history[history.length - 1 - historyIndex];
      termInput.setSelectionRange(termInput.value.length, termInput.value.length);
    } else if (event.key === "ArrowDown") {
      if (historyIndex < 0) return;
      event.preventDefault();
      historyIndex -= 1;
      termInput.value = historyIndex < 0 ? "" : history[history.length - 1 - historyIndex];
    }
  });
}

// ------------------------------------------------------------ global keys
const order = ["about", "projects", "research", "terminal", "links"];

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeAll();
    return;
  }
  if (isTyping(event.target)) return;

  const number = Number(event.key);
  if (number >= 1 && number <= order.length) {
    event.preventDefault();
    const id = order[number - 1];
    const hotspot = document.querySelector('.hotspot[data-open="' + id + '"]');
    openWindow(id, hotspot || document.body);
    return;
  }

  if (event.key === "/") {
    event.preventDefault();
    if (windows.get("projects").hidden) openWindow("projects");
    if (filter) filter.focus();
  }
});
