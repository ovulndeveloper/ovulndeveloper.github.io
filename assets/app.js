/*
 * app.js — navigation, scroll reveals and small progressive enhancements.
 *
 * Motion rules: only transform/opacity are animated (in CSS), every effect is
 * disabled under prefers-reduced-motion, and nothing is required for content
 * to be readable.
 */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;

  // ---------------------------------------------------------------- mobile nav
  var toggle = document.getElementById("menu-toggle");
  var nav = document.getElementById("primary-nav");

  function setMenu(open) {
    if (!toggle || !nav) return;
    toggle.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("is-open", open);
  }

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      setMenu(toggle.getAttribute("aria-expanded") !== "true");
    });

    nav.addEventListener("click", function (event) {
      if (event.target.closest("a")) setMenu(false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && nav.classList.contains("is-open")) {
        setMenu(false);
        toggle.focus();
      }
    });

    document.addEventListener("click", function (event) {
      if (!nav.classList.contains("is-open")) return;
      if (nav.contains(event.target) || toggle.contains(event.target)) return;
      setMenu(false);
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth > 820) setMenu(false);
    });
  }

  // ------------------------------------------------------------- scroll reveal
  var revealables = Array.prototype.slice.call(document.querySelectorAll(".reveal"));

  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealables.forEach(function (element) {
      element.classList.add("is-visible");
    });
  } else {
    var revealObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    revealables.forEach(function (element) {
      revealObserver.observe(element);
    });
  }

  // --------------------------------------------------------- active nav state
  var links = {};
  Array.prototype.forEach.call(document.querySelectorAll("[data-nav]"), function (link) {
    links[link.getAttribute("data-nav")] = link;
  });

  var sections = ["work", "research", "toolkit", "about"]
    .map(function (id) {
      return document.getElementById(id);
    })
    .filter(Boolean);

  function setCurrent(id) {
    Object.keys(links).forEach(function (key) {
      links[key].classList.toggle("is-current", key === id);
      if (key === id) links[key].setAttribute("aria-current", "true");
      else links[key].removeAttribute("aria-current");
    });
  }

  if ("IntersectionObserver" in window && sections.length) {
    var sectionObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) setCurrent(entry.target.id);
        });
      },
      { rootMargin: "-38% 0px -54% 0px", threshold: 0 }
    );
    sections.forEach(function (section) {
      sectionObserver.observe(section);
    });
  }

  // ------------------------------------------------------------------- footer
  var year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());
})();
