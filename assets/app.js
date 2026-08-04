/* ------------------------------------------------------------------ *
   CFA Level I Mind Map
   Three zoom levels: topics -> learning modules -> learning outcomes.
 * ------------------------------------------------------------------ */
(function () {
  "use strict";

  var DATA = window.CURRICULUM;
  var SVG_NS = "http://www.w3.org/2000/svg";

  /* world coordinate space */
  var W = 1800;
  var H = 1200;
  var CX = W / 2;
  var CY = H / 2;
  var HUB_R = 96;

  var STORE_KEY = "cfa-l1-mindmap.progress.v1";
  var THEME_KEY = "cfa-l1-mindmap.theme";

  /* ---------------------------------------------------------------- *
     small helpers
   * ---------------------------------------------------------------- */

  function el(tag, attrs, parent) {
    var n = document.createElementNS(SVG_NS, tag);
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  function $(sel) { return document.querySelector(sel); }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function mid(range) { return (range[0] + range[1]) / 2; }

  /* Approximate line-breaking. The map is drawn in world units, so we
     measure in "ems" using an average glyph width for the UI sans. */
  function wrap(text, maxChars, maxLines) {
    var words = String(text).split(/\s+/);
    var lines = [];
    var line = "";
    for (var i = 0; i < words.length; i++) {
      var probe = line ? line + " " + words[i] : words[i];
      if (probe.length > maxChars && line) {
        lines.push(line);
        line = words[i];
      } else {
        line = probe;
      }
    }
    if (line) lines.push(line);
    if (maxLines && lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      var last = lines[maxLines - 1];
      lines[maxLines - 1] =
        last.length > maxChars - 1 ? last.slice(0, maxChars - 1) + "…" : last + "…";
    }
    return lines;
  }

  function hexToRgb(hex) {
    var h = hex.replace("#", "");
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16)
    ];
  }

  function shade(hex, amt) {
    var c = hexToRgb(hex);
    var f = amt < 0 ? 0 : 255;
    var p = Math.abs(amt);
    return (
      "rgb(" +
      c.map(function (v) { return Math.round(v + (f - v) * p); }).join(",") +
      ")"
    );
  }

  function rgba(hex, a) {
    var c = hexToRgb(hex);
    return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")";
  }

  /* ---------------------------------------------------------------- *
     progress (localStorage)
   * ---------------------------------------------------------------- */

  var done = Object.create(null);

  function loadProgress() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      JSON.parse(raw).forEach(function (k) { done[k] = 1; });
    } catch (e) { /* storage unavailable — run without persistence */ }
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(Object.keys(done)));
    } catch (e) { /* ignore */ }
  }

  function losKey(t, mi, li) { return t.id + ":" + mi + ":" + li; }

  function moduleProgress(t, mi) {
    var m = t.modules[mi], n = 0;
    for (var i = 0; i < m.los.length; i++) if (done[losKey(t, mi, i)]) n++;
    return { done: n, total: m.los.length };
  }

  function topicProgress(t) {
    var n = 0, total = 0;
    for (var mi = 0; mi < t.modules.length; mi++) {
      var p = moduleProgress(t, mi);
      n += p.done; total += p.total;
    }
    return { done: n, total: total };
  }

  function overallProgress() {
    var n = 0, total = 0;
    DATA.topics.forEach(function (t) {
      var p = topicProgress(t);
      n += p.done; total += p.total;
    });
    return { done: n, total: total };
  }

  /* ---------------------------------------------------------------- *
     layout
   * ---------------------------------------------------------------- */

  /* Topic bubbles: area proportional to exam weight, then relaxed
     off an elliptical seed ring so nothing overlaps. Deterministic. */
  function layoutTopics() {
    var topics = DATA.topics;
    var n = topics.length;
    var k = 38;

    topics.forEach(function (t, i) {
      t.r = k * Math.sqrt(mid(t.weight));
      /* session 1 fills the left arc, session 2 the right */
      var order = topics.filter(function (x) { return x.session === t.session; }).indexOf(t);
      var per = topics.filter(function (x) { return x.session === t.session; }).length;
      var base = t.session === 1 ? Math.PI : 0;
      var spread = Math.PI * 0.94;
      var a = base + (order / (per - 1) - 0.5) * spread;
      t.x = CX + Math.cos(a) * 580;
      t.y = CY + Math.sin(a) * 430;
      t._seed = { x: t.x, y: t.y };
    });

    for (var it = 0; it < 600; it++) {
      for (var i = 0; i < n; i++) {
        var a2 = topics[i];
        /* keep clear of the hub */
        var dx = a2.x - CX, dy = a2.y - CY;
        var d = Math.hypot(dx, dy) || 1;
        var need = a2.r + HUB_R + 46;
        if (d < need) {
          a2.x += (dx / d) * (need - d) * 0.5;
          a2.y += (dy / d) * (need - d) * 0.5;
        }
        for (var j = i + 1; j < n; j++) {
          var b = topics[j];
          var ux = b.x - a2.x, uy = b.y - a2.y;
          var dd = Math.hypot(ux, uy) || 1;
          var min = a2.r + b.r + 34;
          if (dd < min) {
            var push = (min - dd) / 2;
            a2.x -= (ux / dd) * push; a2.y -= (uy / dd) * push;
            b.x += (ux / dd) * push; b.y += (uy / dd) * push;
          }
        }
        /* gentle pull back toward the seed so the ring keeps its shape */
        a2.x += (a2._seed.x - a2.x) * 0.012;
        a2.y += (a2._seed.y - a2.y) * 0.012;
      }
    }
  }

  /* Module bubbles sit inside their topic circle, on one or two rings. */
  function layoutModules(t) {
    if (t._modulesLaid) return;
    var mods = t.modules;
    var n = mods.length;
    var rings;

    if (n <= 3) {
      rings = [{ count: n, radius: t.r * 0.46 }];
    } else if (n <= 9) {
      rings = [{ count: n, radius: t.r * 0.60 }];
    } else {
      /* two rings, sized so both hold bubbles of the same radius */
      var inner = Math.max(4, Math.round(n * 0.33));
      rings = [
        { count: inner, radius: t.r * 0.38 },
        { count: n - inner, radius: t.r * 0.82 }
      ];
    }

    /* one bubble size per topic: the largest that fits on every ring */
    var cap = Math.min.apply(null, rings.map(function (ring) {
      return ring.count === 1
        ? ring.radius * 0.85
        : ring.radius * Math.sin(Math.PI / ring.count) * 0.86;
    }));
    cap = Math.min(cap, t.r * 0.22);
    t.coreR = Math.max(t.r * 0.12, rings[0].radius - cap - t.r * 0.05);

    var idx = 0;
    rings.forEach(function (ring, ri) {
      var offset = ri % 2 ? Math.PI / ring.count : 0;
      for (var i = 0; i < ring.count; i++) {
        var m = mods[idx];
        var a = -Math.PI / 2 + offset + (i / ring.count) * Math.PI * 2;
        m.r = cap;
        m.x = t.x + Math.cos(a) * ring.radius;
        m.y = t.y + Math.sin(a) * ring.radius;
        m.angle = a;
        m.index = idx;
        idx++;
      }
    });

    t._modulesLaid = true;
  }

  /* Learning outcomes fan out either side of the module bubble. */
  function layoutLos(t, m) {
    if (m._losLaid) return;
    var r = m.r;
    var fs = r * 0.26;                /* font size       */
    var cw = r * 7.4;                 /* card width      */
    var lh = fs * 1.36;               /* line height     */
    var pad = r * 0.36;
    var gap = r * 0.34;
    var stem = r * 1.45;              /* gap from bubble */
    var maxChars = Math.floor((cw - pad * 2 - fs * 1.7) / (fs * 0.52));

    var cards = m.los.map(function (text, i) {
      var lines = wrap(text, maxChars);
      return {
        i: i, text: text, lines: lines,
        w: cw, h: pad * 2 + lines.length * lh
      };
    });

    /* read down the left column first, then down the right */
    var half = Math.ceil(cards.length / 2);
    var cols = [cards.slice(0, half), cards.slice(half)];

    cols.forEach(function (col, ci) {
      var side = ci === 0 ? -1 : 1;
      var total = col.reduce(function (s, c) { return s + c.h; }, 0) +
        gap * Math.max(0, col.length - 1);
      var y = m.y - total / 2;
      col.forEach(function (c) {
        c.side = side;
        c.x = side > 0 ? m.x + stem : m.x - stem - c.w;
        c.y = y;
        y += c.h + gap;
      });
    });

    m._cards = cards;
    m._style = { fs: fs, lh: lh, pad: pad };
    m._losLaid = true;
  }

  /* ---------------------------------------------------------------- *
     camera
   * ---------------------------------------------------------------- */

  var svg = $("#map");
  var scene = null;
  var cam = { cx: CX, cy: CY, w: W };
  var target = { cx: CX, cy: CY, w: W };
  var anim = null;

  function aspect() {
    var r = svg.getBoundingClientRect();
    return (r.width || 1) / (r.height || 1);
  }

  function applyCamera() {
    var h = cam.w / aspect();
    svg.setAttribute(
      "viewBox",
      (cam.cx - cam.w / 2) + " " + (cam.cy - h / 2) + " " + cam.w + " " + h
    );
  }

  /* The usable part of the viewport: the top bar and the side panel sit
     on top of the map, so the camera has to aim at what is left. */
  function stage() {
    var r = svg.getBoundingClientRect();
    var vw = r.width || 1, vh = r.height || 1;
    var left = 18, right = vw - 18, top = 66, bottom = vh - 88;
    var panel = $("#panel");
    if (vw > 700 && !panel.classList.contains("collapsed")) {
      right = Math.min(right, panel.getBoundingClientRect().left - r.left - 16);
    }
    if (vw <= 900) top = 116;
    return {
      vw: vw, vh: vh,
      x: left, y: top,
      w: Math.max(80, right - left),
      h: Math.max(80, bottom - top)
    };
  }

  var lastBox = { x: 0, y: 0, w: W, h: H, pad: 0.02 };

  function fitBox(box, padFrac) {
    var p = padFrac == null ? 0.12 : padFrac;
    lastBox = { x: box.x, y: box.y, w: box.w, h: box.h, pad: p };
    var st = stage();
    var bw = box.w * (1 + p * 2);
    var bh = box.h * (1 + p * 2);
    var s = Math.min(st.w / bw, st.h / bh);   /* px per world unit */
    return {
      cx: box.x + box.w / 2 + (st.vw / 2 - (st.x + st.w / 2)) / s,
      cy: box.y + box.h / 2 + (st.vh / 2 - (st.y + st.h / 2)) / s,
      w: st.vw / s
    };
  }

  function refit(ms) {
    flyTo(fitBox(lastBox, lastBox.pad), ms == null ? 320 : ms);
  }

  var reduceMotion = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function flyTo(t, ms) {
    target = t;
    if (reduceMotion) {
      if (anim) { cancelAnimationFrame(anim); anim = null; }
      cam.cx = t.cx; cam.cy = t.cy; cam.w = t.w;
      applyCamera();
      return;
    }
    var from = { cx: cam.cx, cy: cam.cy, w: cam.w };
    var t0 = performance.now();
    var dur = ms == null ? 720 : ms;
    if (anim) cancelAnimationFrame(anim);
    /* interpolate log(width) so zooming feels linear */
    var lw0 = Math.log(from.w), lw1 = Math.log(t.w);
    function step(now) {
      var k = clamp((now - t0) / dur, 0, 1);
      var e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      cam.cx = from.cx + (t.cx - from.cx) * e;
      cam.cy = from.cy + (t.cy - from.cy) * e;
      cam.w = Math.exp(lw0 + (lw1 - lw0) * e);
      applyCamera();
      if (k < 1) anim = requestAnimationFrame(step);
      else anim = null;
    }
    anim = requestAnimationFrame(step);
  }

  /* ---------------------------------------------------------------- *
     scene construction
   * ---------------------------------------------------------------- */

  var gLinks, gTopics, gHub;
  var nodes = {};   /* topic id -> { group, ... } */

  function buildDefs() {
    var defs = el("defs", null, svg);
    DATA.topics.forEach(function (t) {
      var g = el("radialGradient", {
        id: "grad-" + t.id, cx: "38%", cy: "30%", r: "78%"
      }, defs);
      el("stop", { offset: "0%", "stop-color": shade(t.color, 0.28) }, g);
      el("stop", { offset: "62%", "stop-color": t.color }, g);
      el("stop", { offset: "100%", "stop-color": shade(t.color, -0.30) }, g);
    });
    var hub = el("radialGradient", { id: "grad-hub", cx: "40%", cy: "30%", r: "80%" }, defs);
    el("stop", { offset: "0%", "stop-color": "#5b76c9" }, hub);
    el("stop", { offset: "100%", "stop-color": "#1d2b55" }, hub);

    var blur = el("filter", {
      id: "soft", x: "-40%", y: "-40%", width: "180%", height: "180%"
    }, defs);
    el("feGaussianBlur", { stdDeviation: 14 }, blur);
  }

  function arcPath(cx, cy, r, frac) {
    if (frac <= 0) return "";
    if (frac >= 1) frac = 0.9999;
    var a0 = -Math.PI / 2;
    var a1 = a0 + frac * Math.PI * 2;
    var large = frac > 0.5 ? 1 : 0;
    return "M " + (cx + r * Math.cos(a0)) + " " + (cy + r * Math.sin(a0)) +
      " A " + r + " " + r + " 0 " + large + " 1 " +
      (cx + r * Math.cos(a1)) + " " + (cy + r * Math.sin(a1));
  }

  function buildScene() {
    scene = el("g", { id: "scene" }, svg);
    gLinks = el("g", { class: "links" }, scene);
    gHub = el("g", { class: "hub" }, scene);
    gTopics = el("g", { class: "topics" }, scene);

    /* hub */
    el("circle", {
      cx: CX, cy: CY, r: HUB_R + 26, fill: "rgba(120,150,255,0.10)",
      filter: "url(#soft)"
    }, gHub);
    el("circle", {
      cx: CX, cy: CY, r: HUB_R, fill: "url(#grad-hub)",
      stroke: "rgba(190,210,255,0.35)", "stroke-width": 2
    }, gHub);
    var ht = el("text", {
      x: CX, y: CY - 16, "text-anchor": "middle", class: "bubble-label",
      "font-size": 26
    }, gHub);
    ht.textContent = "CFA";
    var ht2 = el("text", {
      x: CX, y: CY + 14, "text-anchor": "middle", class: "bubble-label",
      "font-size": 26
    }, gHub);
    ht2.textContent = "Level I";
    var ht3 = el("text", {
      x: CX, y: CY + 42, "text-anchor": "middle", class: "bubble-sub",
      "font-size": 16
    }, gHub);
    ht3.textContent = DATA.meta.year + " · 10 topics";

    DATA.topics.forEach(function (t) {
      /* spoke from hub */
      var ang = Math.atan2(t.y - CY, t.x - CX);
      el("line", {
        x1: CX + Math.cos(ang) * HUB_R, y1: CY + Math.sin(ang) * HUB_R,
        x2: t.x - Math.cos(ang) * t.r, y2: t.y - Math.sin(ang) * t.r,
        stroke: rgba(t.color, 0.45), "stroke-width": 2.5,
        "stroke-dasharray": "1 9", "stroke-linecap": "round"
      }, gLinks);

      var g = el("g", { class: "node fade", "data-topic": t.id }, gTopics);

      el("circle", {
        cx: t.x, cy: t.y, r: t.r + 16, fill: rgba(t.color, 0.20),
        filter: "url(#soft)", class: "glow"
      }, g);
      var circle = el("circle", {
        cx: t.x, cy: t.y, r: t.r, fill: "url(#grad-" + t.id + ")",
        stroke: rgba(t.color, 0.9), "stroke-width": 2
      }, g);
      /* progress ring */
      var ring = el("path", {
        d: "", fill: "none", stroke: "#38d39f", "stroke-width": 6,
        "stroke-linecap": "round", opacity: 0.95, class: "ring"
      }, g);

      var labelG = el("g", { class: "tlabel" }, g);
      var lines = wrap(t.short, 15, 3);
      var fs = t.r * 0.185;
      var block = lines.length * fs * 1.16;
      lines.forEach(function (ln, i) {
        var n = el("text", {
          x: t.x, y: t.y - block / 2 + fs * 0.9 + i * fs * 1.16,
          "text-anchor": "middle", class: "bubble-label", "font-size": fs
        }, labelG);
        n.textContent = ln;
      });
      var wt = el("text", {
        x: t.x, y: t.y + block / 2 + fs * 1.0,
        "text-anchor": "middle", class: "bubble-sub", "font-size": fs * 0.86
      }, labelG);
      wt.textContent = t.weight[0] + "–" + t.weight[1] + "%";
      var ct = el("text", {
        x: t.x, y: t.y + block / 2 + fs * 2.15,
        "text-anchor": "middle", class: "bubble-sub", "font-size": fs * 0.7
      }, labelG);
      ct.textContent = t.modules.length + " modules · " +
        t.modules.reduce(function (s, m) { return s + m.los.length; }, 0) + " LOS";

      var gModules = el("g", { class: "modules fade", opacity: 0 }, g);

      nodes[t.id] = {
        topic: t, group: g, circle: circle, ring: ring,
        label: labelG, modules: gModules, built: false
      };

      g.addEventListener("click", function (ev) {
        ev.stopPropagation();
        if (state.topic !== t.id) goTopic(t.id);
      });
      g.addEventListener("mouseenter", function () { showTip(t); });
      g.addEventListener("mousemove", moveTip);
      g.addEventListener("mouseleave", hideTip);
    });
  }

  function buildModules(t) {
    var node = nodes[t.id];
    if (node.built) return;
    layoutModules(t);
    var host = node.modules;

    /* core of the topic: keeps the middle from looking hollow */
    var core = el("g", { class: "core fade" }, host);
    node.core = core;
    el("circle", {
      cx: t.x, cy: t.y, r: t.coreR, fill: shade(t.color, -0.42),
      stroke: rgba(t.color, 0.75), "stroke-width": t.coreR * 0.05
    }, core);
    var cfs = t.coreR * 0.20;
    var clines = wrap(t.short, 13, 3);
    clines.forEach(function (ln, i) {
      var n = el("text", {
        x: t.x, y: t.y - (clines.length * cfs * 1.15) / 2 + cfs * 0.9 + i * cfs * 1.15 - cfs * 0.4,
        "text-anchor": "middle", class: "bubble-label", "font-size": cfs
      }, core);
      n.textContent = ln;
    });
    var cw2 = el("text", {
      x: t.x, y: t.y + (clines.length * cfs * 1.15) / 2 + cfs * 0.9,
      "text-anchor": "middle", class: "bubble-sub", "font-size": cfs * 0.8
    }, core);
    cw2.textContent = t.weight[0] + "–" + t.weight[1] + "%";

    t.modules.forEach(function (m, mi) {
      var g = el("g", { class: "node module", "data-module": mi }, host);
      var ang = Math.atan2(m.y - t.y, m.x - t.x);

      el("line", {
        x1: t.x + Math.cos(ang) * t.coreR, y1: t.y + Math.sin(ang) * t.coreR,
        x2: m.x - Math.cos(ang) * m.r, y2: m.y - Math.sin(ang) * m.r,
        stroke: rgba(t.color, 0.45), "stroke-width": t.r * 0.008
      }, g);
      var c = el("circle", {
        cx: m.x, cy: m.y, r: m.r,
        fill: shade(t.color, -0.18),
        stroke: shade(t.color, 0.35), "stroke-width": m.r * 0.055
      }, g);
      var ring = el("path", {
        d: "", fill: "none", stroke: "#38d39f",
        "stroke-width": m.r * 0.12, "stroke-linecap": "round", class: "mring"
      }, g);

      var fs = m.r * 0.20;
      var maxChars = Math.max(8, Math.floor((m.r * 1.6) / (fs * 0.52)));
      var lines = wrap(m.name, maxChars, 5);
      var block = lines.length * fs * 1.15;
      var labelG = el("g", null, g);
      lines.forEach(function (ln, i) {
        var n = el("text", {
          x: m.x, y: m.y - block / 2 + fs * 0.9 + i * fs * 1.15 - fs * 0.5,
          "text-anchor": "middle", class: "bubble-label", "font-size": fs
        }, labelG);
        n.textContent = ln;
      });
      var cnt = el("text", {
        x: m.x, y: m.y + block / 2 + fs * 0.7,
        "text-anchor": "middle", class: "bubble-sub", "font-size": fs * 0.85
      }, labelG);
      cnt.textContent = m.los.length + " LOS";

      /* the same bubble reads much larger once zoomed in, so the deep
         label can afford smaller type and the module's full name */
      var zoomG = el("g", { class: "fade", opacity: 0 }, g);
      var zfs = m.r * 0.135;
      var zlines = wrap(m.name, Math.floor((m.r * 1.62) / (zfs * 0.52)), 7);
      var zblock = zlines.length * zfs * 1.2;
      zlines.forEach(function (ln, i) {
        var n = el("text", {
          x: m.x, y: m.y - zblock / 2 + zfs * 0.9 + i * zfs * 1.2 - zfs * 0.8,
          "text-anchor": "middle", class: "bubble-label", "font-size": zfs
        }, zoomG);
        n.textContent = ln;
      });
      var zc = el("text", {
        x: m.x, y: m.y + zblock / 2 + zfs * 1.1,
        "text-anchor": "middle", class: "bubble-sub", "font-size": zfs * 0.9
      }, zoomG);
      zc.textContent = "Module " + (mi + 1) + " · " + m.los.length + " LOS";

      var gLos = el("g", { class: "los fade", opacity: 0 }, g);

      m._node = {
        group: g, circle: c, ring: ring, label: labelG,
        zoom: zoomG, los: gLos, built: false
      };

      g.addEventListener("click", function (ev) {
        ev.stopPropagation();
        goModule(t.id, mi);
      });
      g.addEventListener("mouseenter", function () { showTip(t, mi); });
      g.addEventListener("mousemove", moveTip);
      g.addEventListener("mouseleave", hideTip);
    });

    node.built = true;
  }

  function buildLos(t, mi) {
    var m = t.modules[mi];
    if (m._node.built) return;
    layoutLos(t, m);
    var host = m._node.los;
    var st = m._style;

    m._cards.forEach(function (c) {
      var g = el("g", { class: "los-card", "data-los": c.i }, host);
      var anchorX = c.side > 0 ? c.x : c.x + c.w;
      var midY = c.y + c.h / 2;
      var handleX = m.x + c.side * m.r;

      el("path", {
        d: "M " + handleX + " " + m.y +
           " C " + (handleX + c.side * m.r * 0.9) + " " + m.y +
           ", " + (anchorX - c.side * m.r * 0.9) + " " + midY +
           ", " + anchorX + " " + midY,
        class: "link", stroke: rgba(t.color, 0.5), "stroke-width": m.r * 0.05
      }, g);

      var rect = el("rect", {
        x: c.x, y: c.y, width: c.w, height: c.h,
        rx: st.pad * 0.8, ry: st.pad * 0.8,
        fill: "var(--card-bg)", stroke: rgba(t.color, 0.55),
        "stroke-width": m.r * 0.035
      }, g);

      /* left rail marks a completed outcome */
      var rail = el("rect", {
        x: c.x, y: c.y, width: st.pad * 0.5, height: c.h,
        rx: st.pad * 0.25, fill: t.color, opacity: 0.65, class: "rail"
      }, g);

      var num = el("text", {
        x: c.x + st.pad * 1.35, y: c.y + st.pad + st.fs * 0.85,
        class: "los-num", "font-size": st.fs * 0.92
      }, g);
      num.textContent = (c.i + 1) + ".";

      c.lines.forEach(function (ln, i) {
        var n = el("text", {
          x: c.x + st.pad * 1.35 + st.fs * 1.5,
          y: c.y + st.pad + st.fs * 0.85 + i * st.lh,
          class: "los-text", "font-size": st.fs
        }, g);
        n.textContent = ln;
      });

      var check = el("g", { class: "check", opacity: 0 }, g);
      el("circle", {
        cx: c.x + c.w - st.pad * 1.1, cy: c.y + st.pad * 1.1,
        r: st.fs * 0.62, fill: "#38d39f"
      }, check);
      el("path", {
        d: "M " + (c.x + c.w - st.pad * 1.1 - st.fs * 0.30) + " " + (c.y + st.pad * 1.1) +
           " l " + (st.fs * 0.22) + " " + (st.fs * 0.24) +
           " l " + (st.fs * 0.42) + " " + (-st.fs * 0.50),
        fill: "none", stroke: "#08301f", "stroke-width": st.fs * 0.16,
        "stroke-linecap": "round", "stroke-linejoin": "round"
      }, check);

      c._g = g; c._rect = rect; c._check = check; c._rail = rail;

      g.addEventListener("click", function (ev) {
        ev.stopPropagation();
        toggleLos(t, mi, c.i);
      });
    });

    m._node.built = true;
  }

  /* ---------------------------------------------------------------- *
     state + navigation
   * ---------------------------------------------------------------- */

  var state = { level: 0, topic: null, module: null };

  function topicById(id) {
    for (var i = 0; i < DATA.topics.length; i++)
      if (DATA.topics[i].id === id) return DATA.topics[i];
    return null;
  }

  /* extents of every bubble, so nothing clips at the home view */
  function worldBox() {
    var x0 = CX - HUB_R, y0 = CY - HUB_R, x1 = CX + HUB_R, y1 = CY + HUB_R;
    DATA.topics.forEach(function (t) {
      x0 = Math.min(x0, t.x - t.r); y0 = Math.min(y0, t.y - t.r);
      x1 = Math.max(x1, t.x + t.r); y1 = Math.max(y1, t.y + t.r);
    });
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  function goHome(skipFly) {
    state = { level: 0, topic: null, module: null };
    render();
    if (!skipFly) flyTo(fitBox(worldBox(), 0.05));
  }

  function goTopic(id, skipFly) {
    var t = topicById(id);
    buildModules(t);
    state = { level: 1, topic: id, module: null };
    render();
    if (!skipFly) {
      flyTo(fitBox({ x: t.x - t.r, y: t.y - t.r, w: t.r * 2, h: t.r * 2 }, 0.14));
    }
  }

  function goModule(id, mi, skipFly) {
    var t = topicById(id);
    buildModules(t);
    buildLos(t, mi);
    state = { level: 2, topic: id, module: mi };
    render();
    if (!skipFly) {
      var m = t.modules[mi];
      var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      m._cards.forEach(function (c) {
        x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y);
        x1 = Math.max(x1, c.x + c.w); y1 = Math.max(y1, c.y + c.h);
      });
      x0 = Math.min(x0, m.x - m.r); x1 = Math.max(x1, m.x + m.r);
      y0 = Math.min(y0, m.y - m.r); y1 = Math.max(y1, m.y + m.r);
      flyTo(fitBox({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, 0.07));
    }
  }

  function back() {
    if (state.level === 2) goTopic(state.topic);
    else goHome();
  }

  /* ---------------------------------------------------------------- *
     rendering
   * ---------------------------------------------------------------- */

  function render() {
    var st = state;

    gHub.setAttribute("opacity", st.level === 0 ? 1 : 0);
    gLinks.setAttribute("opacity", st.level === 0 ? 1 : 0);

    DATA.topics.forEach(function (t) {
      var node = nodes[t.id];
      var isSel = st.topic === t.id;
      var atHome = st.level === 0;

      node.group.setAttribute("opacity", atHome || isSel ? 1 : 0.07);
      node.group.style.pointerEvents = atHome || isSel ? "auto" : "none";
      node.label.setAttribute("opacity", atHome ? 1 : 0);
      node.modules.setAttribute("opacity", isSel ? 1 : 0);
      node.modules.style.pointerEvents = isSel ? "auto" : "none";
      node.circle.setAttribute("fill-opacity", isSel && st.level === 2 ? 0.14 : 1);

      var p = topicProgress(t);
      node.ring.setAttribute("d",
        atHome && p.done ? arcPath(t.x, t.y, t.r + 9, p.done / p.total) : "");

      if (node.built) {
        node.core.setAttribute("opacity", st.level === 2 && isSel ? 0.16 : 1);
        t.modules.forEach(function (m, mi) {
          var n = m._node;
          var selM = isSel && st.module === mi;
          var dim = isSel && st.level === 2 && !selM;
          n.group.setAttribute("opacity", dim ? 0.09 : 1);
          n.label.setAttribute("opacity", st.level === 2 && selM ? 0 : 1);
          n.zoom.setAttribute("opacity", st.level === 2 && selM ? 1 : 0);
          n.los.setAttribute("opacity", selM ? 1 : 0);
          n.los.style.pointerEvents = selM ? "auto" : "none";
          /* the open module has to paint above its siblings */
          if (selM && n.group.parentNode.lastChild !== n.group) {
            n.group.parentNode.appendChild(n.group);
          }
          var mp = moduleProgress(t, mi);
          n.ring.setAttribute("d",
            !dim && mp.done ? arcPath(m.x, m.y, m.r + m.r * 0.16, mp.done / mp.total) : "");
          if (selM && n.built) paintLos(t, mi);
        });
      }
    });

    renderChrome();
  }

  function paintLos(t, mi) {
    var m = t.modules[mi];
    m._cards.forEach(function (c) {
      var isDone = !!done[losKey(t, mi, c.i)];
      c._check.setAttribute("opacity", isDone ? 1 : 0);
      c._rail.setAttribute("fill", isDone ? "#38d39f" : t.color);
      c._rect.setAttribute("stroke", isDone ? "rgba(56,211,159,0.75)" : rgba(t.color, 0.55));
      c._g.setAttribute("opacity", isDone ? 0.82 : 1);
    });
  }

  function toggleLos(t, mi, li) {
    var k = losKey(t, mi, li);
    if (done[k]) delete done[k]; else done[k] = 1;
    saveProgress();
    paintLos(t, mi);
    var mp = moduleProgress(t, mi);
    var m = t.modules[mi];
    m._node.ring.setAttribute("d",
      mp.done ? arcPath(m.x, m.y, m.r + m.r * 0.16, mp.done / mp.total) : "");
    renderChrome();
  }

  /* ---------------------------------------------------------------- *
     chrome: breadcrumbs + side panel
   * ---------------------------------------------------------------- */

  var crumbs = $("#crumbs");
  var panelHead = $("#panel-head");
  var panelBody = $("#panel-body");
  var panelFoot = $("#panel-foot");
  var backBtn = $("#back");

  function renderChrome() {
    var t = state.topic ? topicById(state.topic) : null;
    var m = t && state.module != null ? t.modules[state.module] : null;

    crumbs.innerHTML = "";
    addCrumb("All topics", state.level === 0, goHome);
    if (t) {
      addSep();
      addCrumb(t.name, state.level === 1, function () { goTopic(t.id); });
    }
    if (m) {
      addSep();
      addCrumb(m.name, true, null);
    }
    backBtn.disabled = state.level === 0;

    if (state.level === 0) renderTopicList();
    else renderModuleList(t);

    var op = overallProgress();
    panelFoot.innerHTML =
      "<span>" + op.done + " / " + op.total + " LOS marked</span>" +
      "<button class='btn' id='reset' style='padding:5px 9px;font-size:11px'>Reset</button>";
    $("#reset").addEventListener("click", function () {
      if (!confirm("Clear all study progress?")) return;
      done = Object.create(null);
      saveProgress();
      render();
      if (state.level === 2) paintLos(topicById(state.topic), state.module);
    });
  }

  function addCrumb(text, current, fn) {
    var b = document.createElement("button");
    b.className = "crumb" + (current ? " current" : "");
    b.textContent = text;
    if (fn && !current) b.addEventListener("click", fn);
    crumbs.appendChild(b);
  }

  function addSep() {
    var s = document.createElement("span");
    s.className = "crumb-sep";
    s.textContent = "›";
    crumbs.appendChild(s);
  }

  function renderTopicList() {
    var op = overallProgress();
    panelHead.innerHTML =
      "<h2>" + DATA.meta.level + " · " + DATA.meta.year + "</h2>" +
      "<p>10 topics · 93 learning modules · " + op.total + " learning outcomes</p>";

    panelBody.innerHTML = "";
    [1, 2].forEach(function (session) {
      var h = document.createElement("div");
      h.style.cssText =
        "font-size:10.5px;letter-spacing:.6px;text-transform:uppercase;" +
        "color:var(--ink-faint);padding:10px 10px 4px";
      h.textContent = "Exam session " + session;
      panelBody.appendChild(h);

      DATA.topics.filter(function (t) { return t.session === session; })
        .forEach(function (t) {
          var p = topicProgress(t);
          var b = document.createElement("button");
          b.className = "row";
          b.innerHTML =
            "<span class='dot' style='background:" + t.color + "'></span>" +
            "<span class='txt'>" + t.name +
            "<span class='meta'>" + t.weight[0] + "–" + t.weight[1] + "% · " +
            t.modules.length + " modules · " + p.total + " LOS</span>" +
            "<span class='bar'><i style='width:" +
            (p.total ? (p.done / p.total) * 100 : 0) + "%'></i></span></span>" +
            "<span class='pct'>" +
            Math.round(p.total ? (p.done / p.total) * 100 : 0) + "%</span>";
          b.addEventListener("click", function () { goTopic(t.id); });
          b.addEventListener("mouseenter", function () { pulse(t.id); });
          panelBody.appendChild(b);
        });
    });
  }

  function renderModuleList(t) {
    var p = topicProgress(t);
    panelHead.innerHTML =
      "<h2>" + t.name + "</h2>" +
      "<p>" + t.weight[0] + "–" + t.weight[1] + "% of the exam · session " +
      t.session + " · " + t.modules.length + " modules · " + p.total + " LOS</p>";

    panelBody.innerHTML = "";
    t.modules.forEach(function (m, mi) {
      var mp = moduleProgress(t, mi);
      var b = document.createElement("button");
      b.className = "row" + (state.module === mi ? " active" : "");
      b.innerHTML =
        "<span class='idx'>" + (mi + 1) + "</span>" +
        "<span class='txt'>" + m.name +
        "<span class='meta'>" + m.los.length + " LOS · " +
        mp.done + " done</span>" +
        "<span class='bar'><i style='width:" +
        (mp.done / mp.total) * 100 + "%'></i></span></span>";
      b.addEventListener("click", function () { goModule(t.id, mi); });
      panelBody.appendChild(b);
    });
  }

  function pulse(id) {
    var n = nodes[id];
    if (state.level !== 0) return;
    n.circle.setAttribute("stroke-width", 6);
    setTimeout(function () { n.circle.setAttribute("stroke-width", 2); }, 320);
  }

  /* ---------------------------------------------------------------- *
     tooltip
   * ---------------------------------------------------------------- */

  var tip = $("#tip");

  function showTip(t, mi) {
    if (mi == null) {
      if (state.level !== 0) return;
      var p = topicProgress(t);
      tip.innerHTML = "<b>" + t.name + "</b><span>" +
        t.weight[0] + "–" + t.weight[1] + "% · session " + t.session + " · " +
        t.modules.length + " modules · " + p.total + " LOS</span>";
    } else {
      var m = t.modules[mi];
      var mp = moduleProgress(t, mi);
      tip.innerHTML = "<b>" + (mi + 1) + ". " + m.name + "</b><span>" +
        m.los.length + " learning outcomes · " + mp.done + " marked</span>";
    }
    tip.classList.add("show");
  }

  function moveTip(ev) {
    var x = ev.clientX + 16, y = ev.clientY + 16;
    var r = tip.getBoundingClientRect();
    if (x + r.width > window.innerWidth - 12) x = ev.clientX - r.width - 16;
    if (y + r.height > window.innerHeight - 12) y = ev.clientY - r.height - 16;
    tip.style.left = x + "px";
    tip.style.top = y + "px";
  }

  function hideTip() { tip.classList.remove("show"); }

  /* ---------------------------------------------------------------- *
     search
   * ---------------------------------------------------------------- */

  var index = [];

  function buildIndex() {
    DATA.topics.forEach(function (t) {
      t.modules.forEach(function (m, mi) {
        index.push({
          kind: "module", topic: t, mi: mi,
          label: m.name, where: t.short,
          hay: (m.name + " " + t.name).toLowerCase()
        });
        m.los.forEach(function (l, li) {
          index.push({
            kind: "los", topic: t, mi: mi, li: li,
            label: l, where: t.short + " › " + m.name,
            hay: l.toLowerCase()
          });
        });
      });
    });
  }

  function escapeHtml(s) {
    return s.replace(/[&<>]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c];
    });
  }

  function highlight(text, q) {
    var i = text.toLowerCase().indexOf(q);
    if (i < 0) return escapeHtml(text);
    return escapeHtml(text.slice(0, i)) + "<mark>" +
      escapeHtml(text.slice(i, i + q.length)) + "</mark>" +
      escapeHtml(text.slice(i + q.length));
  }

  function runSearch(q) {
    var box = $("#results");
    q = q.trim().toLowerCase();
    if (q.length < 2) { box.classList.remove("open"); box.innerHTML = ""; return; }

    var hits = index.filter(function (r) { return r.hay.indexOf(q) >= 0; });
    hits.sort(function (a, b) {
      if (a.kind !== b.kind) return a.kind === "module" ? -1 : 1;
      return a.hay.indexOf(q) - b.hay.indexOf(q);
    });

    box.innerHTML = "";
    if (!hits.length) {
      box.innerHTML = "<div class='empty'>No match for “" + escapeHtml(q) + "”</div>";
      box.classList.add("open");
      return;
    }
    hits.slice(0, 60).forEach(function (r) {
      var b = document.createElement("button");
      b.className = "result";
      b.innerHTML = "<span class='where'>" + escapeHtml(r.where) + "</span>" +
        highlight(r.label, q);
      b.addEventListener("click", function () {
        box.classList.remove("open");
        $("#q").value = "";
        goModule(r.topic.id, r.mi);
        if (r.kind === "los") flash(r.topic, r.mi, r.li);
      });
      box.appendChild(b);
    });
    box.classList.add("open");
  }

  function flash(t, mi, li) {
    var c = t.modules[mi]._cards[li];
    if (!c) return;
    var n = 0;
    var iv = setInterval(function () {
      c._rect.setAttribute("stroke", n % 2 ? "var(--accent)" : rgba(t.color, 0.55));
      c._rect.setAttribute("stroke-width",
        (n % 2 ? t.modules[mi].r * 0.09 : t.modules[mi].r * 0.035));
      if (++n > 5) { clearInterval(iv); paintLos(t, mi); }
    }, 180);
  }

  /* ---------------------------------------------------------------- *
     pan + zoom
   * ---------------------------------------------------------------- */

  function toWorld(ev) {
    var r = svg.getBoundingClientRect();
    var h = cam.w / aspect();
    return {
      x: cam.cx - cam.w / 2 + ((ev.clientX - r.left) / r.width) * cam.w,
      y: cam.cy - h / 2 + ((ev.clientY - r.top) / r.height) * h
    };
  }

  function bindNavigation() {
    var drag = null;

    svg.addEventListener("pointerdown", function (ev) {
      if (ev.button !== 0) return;
      drag = { x: ev.clientX, y: ev.clientY, cx: cam.cx, cy: cam.cy, moved: false };
      svg.setPointerCapture(ev.pointerId);
    });

    svg.addEventListener("pointermove", function (ev) {
      if (!drag) return;
      var r = svg.getBoundingClientRect();
      var dx = (ev.clientX - drag.x) / r.width * cam.w;
      var dy = (ev.clientY - drag.y) / r.height * (cam.w / aspect());
      if (Math.abs(dx) + Math.abs(dy) > 3) {
        drag.moved = true;
        svg.classList.add("dragging");
      }
      if (anim) { cancelAnimationFrame(anim); anim = null; }
      cam.cx = drag.cx - dx;
      cam.cy = drag.cy - dy;
      applyCamera();
    });

    function endDrag(ev) {
      if (!drag) return;
      var moved = drag.moved;
      drag = null;
      svg.classList.remove("dragging");
      if (!moved && ev.target === svg) back();
    }
    svg.addEventListener("pointerup", endDrag);
    svg.addEventListener("pointercancel", function () {
      drag = null; svg.classList.remove("dragging");
    });

    svg.addEventListener("wheel", function (ev) {
      ev.preventDefault();
      if (anim) { cancelAnimationFrame(anim); anim = null; }
      var p = toWorld(ev);
      var f = Math.exp(ev.deltaY * 0.0012);
      var w = clamp(cam.w * f, 40, W * 3);
      var k = w / cam.w;
      cam.cx = p.x + (cam.cx - p.x) * k;
      cam.cy = p.y + (cam.cy - p.y) * k;
      cam.w = w;
      applyCamera();
    }, { passive: false });

    window.addEventListener("keydown", function (ev) {
      if (ev.target.tagName === "INPUT") {
        if (ev.key === "Escape") { ev.target.blur(); ev.target.value = ""; runSearch(""); }
        return;
      }
      if (ev.key === "Escape" || ev.key === "Backspace") { ev.preventDefault(); back(); }
      else if (ev.key === "0") goHome();
      else if (ev.key === "/") { ev.preventDefault(); $("#q").focus(); }
      else if (ev.key >= "1" && ev.key <= "9" && state.level === 0) {
        var t = DATA.topics[+ev.key - 1];
        if (t) goTopic(t.id);
      } else if (ev.key === "[" || ev.key === "]") {
        stepModule(ev.key === "]" ? 1 : -1);
      }
    });

    var rt = null;
    window.addEventListener("resize", function () {
      applyCamera();
      clearTimeout(rt);
      rt = setTimeout(function () { refit(240); }, 160);
    });
  }

  function stepModule(dir) {
    if (state.level !== 2) return;
    var t = topicById(state.topic);
    var next = (state.module + dir + t.modules.length) % t.modules.length;
    goModule(t.id, next);
  }

  /* ---------------------------------------------------------------- *
     boot
   * ---------------------------------------------------------------- */

  /* the head script has already resolved the theme; this only wires the toggle */
  function initTheme() {
    if (!document.documentElement.getAttribute("data-theme")) {
      document.documentElement.setAttribute("data-theme", "dark");
    }
    $("#theme").addEventListener("click", function () {
      var cur = document.documentElement.getAttribute("data-theme");
      var nxt = cur === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", nxt);
      try { localStorage.setItem(THEME_KEY, nxt); } catch (e) { /* ignore */ }
    });
  }

  function init() {
    loadProgress();
    initTheme();
    /* on a small screen the map needs the whole viewport */
    if (window.innerWidth < 1000) $("#panel").classList.add("collapsed");
    layoutTopics();
    buildDefs();
    buildScene();
    buildIndex();
    bindNavigation();

    $("#back").addEventListener("click", back);
    $("#panel-toggle").addEventListener("click", function () {
      $("#panel").classList.toggle("collapsed");
      setTimeout(refit, 300);
    });
    $("#q").addEventListener("input", function () { runSearch(this.value); });
    document.addEventListener("click", function (ev) {
      if (!ev.target.closest(".search")) $("#results").classList.remove("open");
    });

    goHome(true);
    cam = { cx: CX, cy: CY, w: W * 1.8 };
    applyCamera();
    flyTo(fitBox(worldBox(), 0.05), 900);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
