// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

// Guide pages: the cover's ASCII field, copy buttons, OS tabs and the
// highlighted table of contents. Works from file:// with no server.
(function () {
  /* ASCII breathing field, after guizang-ppt-skill's Swiss template (MIT, op7418):
     a sin/cos noise field picks which characters show, drawn white on blue. */
  var PALETTE = "   ...:::---+++***◦◦••▢▣";
  var CELL = 16;
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var canvases = [].slice.call(document.querySelectorAll("canvas.field"));
  var raf = 0;
  var t0 = performance.now();
  var visible = new Set();

  function setup(c) {
    var r = c.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (r.width < 4 || r.height < 4) return;
    c.width = Math.round(r.width * dpr);
    c.height = Math.round(r.height * dpr);
    var g = c.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.font = '500 13px "JetBrains Mono", ui-monospace, monospace';
    g.textBaseline = "top";
    c._g = g;
    c._w = r.width;
    c._h = r.height;
  }
  function draw(c, t) {
    var g = c._g;
    if (!g) return;
    var cols = Math.ceil(c._w / CELL);
    var rows = Math.ceil(c._h / CELL);
    g.clearRect(0, 0, c._w, c._h);
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        var n =
          (Math.sin(x * 0.18 + t) +
            Math.sin(y * 0.24 - t * 0.7) +
            Math.sin((x + y) * 0.12 + t * 0.45) +
            Math.sin(Math.hypot(x - cols * 0.5, y - rows * 0.5) * 0.16 - t * 0.55)) /
          4;
        var v = (n + 1) / 2;
        if (v < 0.22) continue;
        var ch = PALETTE[Math.min(PALETTE.length - 1, Math.floor(v * PALETTE.length))];
        if (ch === " ") continue;
        g.fillStyle = "rgba(255,255,255," + (0.08 + (v - 0.22) * 0.55).toFixed(3) + ")";
        g.fillText(ch, x * CELL, y * CELL);
      }
    }
  }
  function tick(now) {
    raf = 0;
    if (document.hidden) return;
    var t = ((now - t0) / 1000) * 0.55;
    visible.forEach(function (c) { draw(c, t); });
    if (visible.size) raf = requestAnimationFrame(tick);
  }
  function run() { if (!still && !raf) raf = requestAnimationFrame(tick); }
  function frame() { canvases.forEach(function (c) { setup(c); draw(c, 1.2); }); }
  if (canvases.length) {
    var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    ready.then(function () {
      frame();
      if (still) return;
      if ("IntersectionObserver" in window) {
        var io = new IntersectionObserver(function (entries) {
          entries.forEach(function (e) {
            if (e.isIntersecting) visible.add(e.target);
            else visible.delete(e.target);
          });
          run();
        });
        canvases.forEach(function (c) { io.observe(c); });
      } else {
        canvases.forEach(function (c) { visible.add(c); });
        run();
      }
    });
    var rt;
    addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(frame, 120); }, { passive: true });
    document.addEventListener("visibilitychange", run);
  }

  // Copy buttons: copy the commands, without prompts or output lines.
  document.querySelectorAll(".term, .code").forEach(function (box) {
    var btn = box.querySelector(".copy");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var pre = box.querySelector("pre");
      var text;
      if (box.classList.contains("term")) {
        text = [].slice
          .call(pre.querySelectorAll(".cmd"))
          .map(function (el) { return el.textContent; })
          .join("\n");
      } else {
        text = pre.textContent;
      }
      var done = function () {
        btn.textContent = "Copied";
        setTimeout(function () { btn.textContent = "Copy"; }, 1400);
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(done);
      } else {
        var ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
        done();
      }
    });
  });

  // OS tabs: remember the choice across pages.
  var KEY = "guide-os";
  function pickOs(os) {
    document.querySelectorAll(".os button").forEach(function (b) {
      b.setAttribute("aria-selected", String(b.dataset.os === os));
    });
    document.querySelectorAll(".ospane").forEach(function (p) {
      p.hidden = p.dataset.os !== os;
    });
    try { localStorage.setItem(KEY, os); } catch (e) {}
  }
  if (document.querySelector(".os")) {
    var saved = null;
    try { saved = localStorage.getItem(KEY); } catch (e) {}
    var guess = /Win/.test(navigator.platform) ? "windows" : /Mac/.test(navigator.platform) ? "macos" : "linux";
    pickOs(saved || guess);
    document.querySelectorAll(".os button").forEach(function (b) {
      b.addEventListener("click", function () { pickOs(b.dataset.os); });
    });
  }

  // Table of contents: highlight the section being read.
  var links = [].slice.call(document.querySelectorAll(".toc a"));
  if (links.length && "IntersectionObserver" in window) {
    var byId = {};
    links.forEach(function (a) { byId[a.hash.slice(1)] = a; });
    var spy = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          links.forEach(function (a) { a.classList.remove("on"); });
          var a = byId[e.target.id];
          if (a) a.classList.add("on");
        });
      },
      { rootMargin: "-20% 0px -70% 0px" }
    );
    Object.keys(byId).forEach(function (id) {
      var s = document.getElementById(id);
      if (s) spy.observe(s);
    });
  }
})();
