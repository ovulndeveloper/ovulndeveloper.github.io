/*
 * app.js — the OnionVuln desktop.
 *
 * Hand-written window manager, boot sequence, taskbar and a small shell.
 * No frameworks, no network, no storage. Motion is limited to transform and
 * opacity and is skipped under prefers-reduced-motion.
 */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;

  function isMobile() {
    return window.matchMedia("(max-width: 720px)").matches;
  }

  function isTyping(element) {
    if (!element) return false;
    var tag = element.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || element.isContentEditable;
  }

  // ------------------------------------------------------------------- boot
  var boot = document.getElementById("boot");
  var bootLog = document.getElementById("boot-log");
  var bootLines = [
    "ONIONVULN BIOS v1.0 · apt-6 systems",
    "memory test ............... 640K OK",
    "mount /dev/onion .......... OK",
    "load kernel/desktop ....... OK",
    "start window manager ...... OK"
  ];
  var bootDone = false;
  var bootTimer = null;

  function endBoot() {
    if (bootDone || !boot) return;
    bootDone = true;
    if (bootTimer) window.clearInterval(bootTimer);
    boot.classList.add("is-done");
    boot.removeEventListener("click", endBoot);
    document.removeEventListener("keydown", onBootKey);
    window.setTimeout(function () {
      boot.hidden = true;
    }, reduceMotion ? 0 : 380);
    window.setTimeout(function () {
      openWindow("about", { silent: true });
    }, 220);
  }

  function onBootKey() {
    endBoot();
  }

  if (boot) {
    if (reduceMotion) {
      endBoot();
    } else {
      var lineIndex = 0;
      bootTimer = window.setInterval(function () {
        if (lineIndex >= bootLines.length) {
          window.clearInterval(bootTimer);
          window.setTimeout(endBoot, 320);
          return;
        }
        var line = document.createElement("div");
        if (lineIndex === bootLines.length - 1) {
          var ok = document.createElement("span");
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

  // ------------------------------------------------------------------ clock
  var clock = document.getElementById("clock");
  function tickClock() {
    if (!clock) return;
    var now = new Date();
    var hours = String(now.getHours()).padStart(2, "0");
    var minutes = String(now.getMinutes()).padStart(2, "0");
    clock.textContent = hours + ":" + minutes;
    clock.setAttribute("datetime", now.toISOString());
  }
  tickClock();
  window.setInterval(tickClock, 30000);

  // -------------------------------------------------------- window manager
  var windows = {};
  var topZ = 30;
  var lastFocus = null;
  var taskWindows = document.getElementById("task-windows");

  Array.prototype.forEach.call(document.querySelectorAll("[data-window]"), function (element) {
    windows[element.getAttribute("data-window")] = {
      el: element,
      id: element.getAttribute("data-window"),
      title: element.getAttribute("data-title") || element.getAttribute("data-window"),
      btn: null,
      positioned: false
    };
    initWindow(windows[element.getAttribute("data-window")]);
  });

  function initWindow(item) {
    var bar = item.el.querySelector(".titlebar");

    Array.prototype.forEach.call(item.el.querySelectorAll("[data-action]"), function (button) {
      button.addEventListener("click", function () {
        var action = button.getAttribute("data-action");
        if (action === "close") closeWindow(item.id);
        else if (action === "minimize") minimizeWindow(item.id);
        else if (action === "maximize") item.el.classList.toggle("is-max");
      });
    });

    item.el.addEventListener("pointerdown", function () {
      focusWindow(item.id, { focus: false });
    });

    if (!bar) return;

    var drag = null;

    bar.addEventListener("pointerdown", function (event) {
      if (event.button !== 0 || event.target.closest("button")) return;
      if (isMobile() || item.el.classList.contains("is-max")) return;
      var rect = item.el.getBoundingClientRect();
      drag = { dx: event.clientX - rect.left, dy: event.clientY - rect.top, id: event.pointerId };
      bar.setPointerCapture(event.pointerId);
      focusWindow(item.id, { focus: false });
    });

    bar.addEventListener("pointermove", function (event) {
      if (!drag || drag.id !== event.pointerId) return;
      var parent = item.el.parentElement.getBoundingClientRect();
      var maxLeft = parent.width - Math.min(160, item.el.offsetWidth);
      var maxTop = parent.height - 44;
      var left = Math.min(Math.max(0, event.clientX - parent.left - drag.dx), maxLeft);
      var top = Math.min(Math.max(0, event.clientY - parent.top - drag.dy), maxTop);
      item.el.style.left = left + "px";
      item.el.style.top = top + "px";
    });

    function endDrag(event) {
      if (!drag || drag.id !== event.pointerId) return;
      drag = null;
    }
    bar.addEventListener("pointerup", endDrag);
    bar.addEventListener("pointercancel", endDrag);

    bar.addEventListener("dblclick", function (event) {
      if (event.target.closest("button")) return;
      item.el.classList.toggle("is-max");
    });
  }

  function placeWindow(item) {
    var defaults = {
      about: [120, 64],
      projects: [210, 104],
      research: [264, 128],
      terminal: [176, 190],
      links: [300, 84]
    };
    var point = defaults[item.id] || [120, 80];
    var maxLeft = Math.max(8, window.innerWidth - 300);
    var maxTop = Math.max(8, window.innerHeight - 240);
    item.el.style.left = Math.min(point[0], maxLeft) + "px";
    item.el.style.top = Math.min(point[1], maxTop) + "px";
    item.positioned = true;
  }

  function addTaskButton(item) {
    if (item.btn) return;
    var button = document.createElement("button");
    button.type = "button";
    var dot = document.createElement("span");
    dot.className = "tw-dot";
    dot.setAttribute("aria-hidden", "true");
    button.appendChild(dot);
    button.appendChild(document.createTextNode(item.title));
    button.addEventListener("click", function () {
      toggleWindow(item.id);
    });
    taskWindows.appendChild(button);
    item.btn = button;
  }

  function updateTaskButtons(activeId) {
    Object.keys(windows).forEach(function (key) {
      var item = windows[key];
      if (!item.btn) return;
      var active = key === activeId && !item.el.hidden;
      item.btn.classList.toggle("is-active", active);
      if (active) item.btn.setAttribute("aria-current", "true");
      else item.btn.removeAttribute("aria-current");
    });
  }

  function focusWindow(id, options) {
    var item = windows[id];
    if (!item || item.el.hidden) return;
    options = options || {};
    topZ += 1;
    item.el.style.zIndex = String(topZ);
    Object.keys(windows).forEach(function (key) {
      windows[key].el.classList.toggle("is-active", key === id);
    });
    updateTaskButtons(id);
    if (options.focus !== false) item.el.focus({ preventScroll: true });
  }

  function openWindow(id, options) {
    var item = windows[id];
    if (!item) return;
    options = options || {};

    if (isMobile()) {
      Object.keys(windows).forEach(function (key) {
        if (key !== id) windows[key].el.hidden = true;
      });
    }

    if (item.el.hidden) {
      item.el.hidden = false;
      if (!item.positioned) placeWindow(item);
    }

    addTaskButton(item);
    focusWindow(id, { focus: options.silent ? false : true });

    if (!options.silent && id === "terminal") {
      var input = document.getElementById("term-input");
      if (input) input.focus();
    }
    if (!options.silent && id === "projects") {
      var filter = document.getElementById("project-filter");
      if (filter && window.innerWidth > 720) filter.focus();
    }
  }

  function minimizeWindow(id) {
    var item = windows[id];
    if (!item) return;
    item.el.hidden = true;
    updateTaskButtons(null);
  }

  function closeWindow(id) {
    var item = windows[id];
    if (!item) return;
    item.el.hidden = true;
    item.el.classList.remove("is-active", "is-max");
    if (item.btn) {
      item.btn.remove();
      item.btn = null;
    }
    updateTaskButtons(null);
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }

  function toggleWindow(id) {
    var item = windows[id];
    if (!item) return;
    if (item.el.hidden) {
      openWindow(id);
      return;
    }
    if (item.el.classList.contains("is-active")) minimizeWindow(id);
    else focusWindow(id);
  }

  // launchers: desktop icons and start menu
  Array.prototype.forEach.call(document.querySelectorAll("[data-open]"), function (button) {
    button.addEventListener("click", function () {
      lastFocus = button;
      openWindow(button.getAttribute("data-open"));
      closeStartMenu();
    });
  });

  // -------------------------------------------------------------- start menu
  var startButton = document.getElementById("start-button");
  var startMenu = document.getElementById("start-menu");

  function closeStartMenu() {
    if (!startMenu || startMenu.hidden) return;
    startMenu.hidden = true;
    startButton.setAttribute("aria-expanded", "false");
  }

  if (startButton && startMenu) {
    startButton.addEventListener("click", function () {
      var open = startMenu.hidden;
      startMenu.hidden = !open;
      startButton.setAttribute("aria-expanded", String(open));
      if (open) {
        var first = startMenu.querySelector(".start-item");
        if (first) first.focus();
      }
    });

    document.addEventListener("click", function (event) {
      if (startMenu.hidden) return;
      if (startMenu.contains(event.target) || startButton.contains(event.target)) return;
      closeStartMenu();
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeStartMenu();
    });
  }

  // ------------------------------------------------------------- project filter
  var filter = document.getElementById("project-filter");
  var projects = Array.prototype.slice.call(document.querySelectorAll("#project-index .project"));
  var filterCount = document.getElementById("filter-count");

  function applyFilter() {
    var query = filter ? filter.value.trim().toLowerCase() : "";
    var tokens = query.split(/\s+/).filter(Boolean);
    var shown = 0;
    projects.forEach(function (project) {
      var haystack = (project.getAttribute("data-search") || "") + " " + project.textContent.toLowerCase();
      var match = tokens.every(function (token) {
        return haystack.indexOf(token) !== -1;
      });
      project.hidden = !match;
      if (match) shown += 1;
    });
    if (filterCount) filterCount.textContent = shown + " / " + projects.length;
  }

  if (filter) {
    filter.addEventListener("input", applyFilter);
    applyFilter();
  }

  // "/" jumps to the project filter from anywhere that is not a text field.
  document.addEventListener("keydown", function (event) {
    if (event.key !== "/" || isTyping(event.target) || !bootDone) return;
    event.preventDefault();
    openWindow("projects");
    if (filter) filter.focus();
  });

  // -------------------------------------------------- cursor memory + haunt
  var trailLayer = document.getElementById("trail");
  var haunt = document.getElementById("haunt");
  var hauntClose = document.getElementById("haunt-close");
  var projectsWindow = document.getElementById("win-projects");
  var canHover = window.matchMedia
    ? window.matchMedia("(hover: hover) and (pointer: fine)").matches
    : true;

  var hauntOpen = false;
  var lastHaunt = 0;
  var HAUNT_SPEED = 1.7; // pixels per millisecond
  var lastPoint = null;
  var lastDot = { x: -999, y: -999 };

  function addTrail(x, y) {
    if (!trailLayer) return;
    if (Math.hypot(x - lastDot.x, y - lastDot.y) < 18) return;
    lastDot = { x: x, y: y };
    var dot = document.createElement("span");
    dot.className = "trail-dot";
    dot.style.left = x + "px";
    dot.style.top = y + "px";
    trailLayer.appendChild(dot);
    dot.addEventListener("animationend", function () {
      dot.remove();
    });
    while (trailLayer.childElementCount > 40) {
      trailLayer.firstElementChild.remove();
    }
  }

  function openHaunt() {
    if (!haunt || hauntOpen) return;
    hauntOpen = true;
    lastHaunt = Date.now();
    haunt.hidden = false;
    haunt.classList.add("is-open");
    if (hauntClose) hauntClose.focus();
  }

  function closeHaunt() {
    if (!haunt || !hauntOpen) return;
    hauntOpen = false;
    haunt.classList.remove("is-open");
    haunt.hidden = true;
    if (projectsWindow && !projectsWindow.hidden) {
      projectsWindow.focus({ preventScroll: true });
    }
  }

  if (haunt) {
    haunt.addEventListener("click", function (event) {
      if (event.target === haunt) closeHaunt();
    });
    if (hauntClose) hauntClose.addEventListener("click", closeHaunt);
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && hauntOpen) closeHaunt();
    });
    haunt.addEventListener("keydown", function (event) {
      if (event.key !== "Tab") return;
      var focusables = haunt.querySelectorAll("button, a[href], input");
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  if (!reduceMotion && canHover) {
    document.addEventListener("pointermove", function (event) {
      var now = event.timeStamp || 0;

      if (lastPoint && projectsWindow && !projectsWindow.hidden) {
        var dt = Math.max(1, now - lastPoint.t);
        var distance = Math.hypot(event.clientX - lastPoint.x, event.clientY - lastPoint.y);
        var overProjects = projectsWindow.contains(event.target);
        if (
          overProjects &&
          distance / dt > HAUNT_SPEED &&
          Date.now() - lastHaunt > 6000 &&
          !hauntOpen
        ) {
          openHaunt();
        }
      }

      lastPoint = { x: event.clientX, y: event.clientY, t: now };
      addTrail(event.clientX, event.clientY);
    });
  }

  // ------------------------------------------------------------------ terminal
  var termOut = document.getElementById("term-out");
  var termForm = document.getElementById("term-form");
  var termInput = document.getElementById("term-input");
  var history = [];
  var historyIndex = -1;

  var projectUrls = {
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
    var row = document.createElement("p");
    row.className = "term-row" + (className ? " " + className : "");
    row.textContent = text;
    termOut.appendChild(row);
    termOut.scrollTop = termOut.scrollHeight;
  }

  var commands = {
    help: function () {
      print("commands: help · ls · open <name> · cat <file> · whoami · ovufetch · date · theme <amber|green> · clear · sudo · exit");
    },
    ls: function () {
      print("about.txt   projects/   research.log   links.txt   terminal   rig.scene");
      print("projects: " + Object.keys(projectUrls).join("  "));
    },
    open: function (arg) {
      if (!arg) return print("usage: open <name>", "term-err");
      if (windows[arg]) {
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
    cat: function (arg) {
      var files = {
        "about.txt": "OnionVuln · independent developer · apt-6 / OnionVuln-Ai\nFree, open, defensive tools. Local-first by default.",
        "research.log": "Research aim: find valuable things on the internet and provide them free on GitHub.\nMethod: collect → verify → de-duplicate → document → publish.",
        "links.txt": "https://github.com/ovulndeveloper\nhttps://github.com/apt-6\nhttps://onionvuln.github.io\nhttps://apt-6.github.io/tools/\nhttps://apt-6.github.io/phishlens/\nhttps://apt-6.github.io/atlas/"
      };
      if (arg && files[arg]) return print(files[arg]);
      print("cat: " + (arg || "") + ": no such file", "term-err");
    },
    whoami: function () {
      print("onionvuln · independent developer · apt-6 / OnionVuln-Ai");
    },
    ovufetch: function () {
      print([
        "      .-'''-.        onionvuln@apt-6",
        "     /  .-.  \\       ----------------",
        "    |  ( O )  |      os      open source, free to use",
        "     \\  '-'  /       shell   ovsh 1.0",
        "      '-...-'        tools   phishlens atlas toolbox masklog linkclean",
        "                      vendor  0 frameworks",
        "                      memory  all local",
        "                      ai      powered by onionvuln"
      ].join("\n"));
    },
    date: function () {
      print(new Date().toString());
    },
    theme: function (arg) {
      if (arg === "green") {
        document.body.setAttribute("data-theme", "green");
        return print("theme: green", "term-ok");
      }
      if (arg === "amber" || !arg) {
        document.body.removeAttribute("data-theme");
        return print("theme: amber", "term-ok");
      }
      print("theme: " + arg + ": choose amber or green", "term-err");
    },
    clear: function () {
      if (termOut) termOut.replaceChildren();
    },
    sudo: function () {
      print("nice try.", "term-err");
    },
    exit: function () {
      closeWindow("terminal");
    }
  };

  function runCommand(raw) {
    var line = raw.trim();
    if (!line) return;
    print(line, "term-echo");
    var parts = line.split(/\s+/);
    var name = parts[0].toLowerCase();
    var arg = parts.slice(1).join(" ");
    if (commands[name]) commands[name](arg);
    else print(name + ": command not found. type 'help'", "term-err");
  }

  if (termForm && termInput) {
    termForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var value = termInput.value;
      termInput.value = "";
      if (!value.trim()) return;
      history.push(value);
      historyIndex = -1;
      runCommand(value);
    });

    termInput.addEventListener("keydown", function (event) {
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

    var termBody = termOut ? termOut.parentElement : null;
    if (termBody) {
      termBody.addEventListener("click", function (event) {
        if (event.target.closest("a, button")) return;
        termInput.focus();
      });
    }
  }

  // --------------------------------------------------------------- resize clamp
  window.addEventListener("resize", function () {
    Object.keys(windows).forEach(function (key) {
      var item = windows[key];
      if (item.el.hidden || isMobile()) return;
      var parent = item.el.parentElement.getBoundingClientRect();
      var left = Math.min(item.el.offsetLeft, Math.max(0, parent.width - 160));
      var top = Math.min(item.el.offsetTop, Math.max(0, parent.height - 44));
      item.el.style.left = Math.max(0, left) + "px";
      item.el.style.top = Math.max(0, top) + "px";
    });
  });
})();
