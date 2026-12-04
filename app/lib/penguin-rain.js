// Home page background: whole ASCII penguins falling down the page like digital rain.
// startRain() adds the canvas and returns a function that removes it again.
/* eslint-disable */
export const PENGUIN_ART = [
"dHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHb",
"HHP%%#%%%%%%%%%%%%%%%%#%%%%%%%#%%VHH",
"HH%%%%%%%%%%#%v~~~~~~\\%%%#%%%%%%%%HH",
"HH%%%%%#%%%%v'        ~~~~\\%%%%%#%HH",
"HH%%#%%%%%%v'dHHb      a%%%#%%%%%%HH",
"HH%%%%%#%%v'dHHHA     :%%%%%%#%%%%HH",
"HH%%%#%%%v' VHHHHaadHHb:%#%%%%%%%%HH",
"HH%%%%%#v'   `VHHHHHHHHb:%%%%%#%%%HH",
"HH%#%%%v'      `VHHHHHHH:%%%#%%#%%HH",
"HH%%%%%'        dHHHHHHH:%%#%%%%%%HH",
"HH%%#%%        dHHHHHHHH:%%%%%%#%%HH",
"HH%%%%%       dHHHHHHHHH:%%#%%%%%%HH",
"HH#%%%%       VHHHHHHHHH:%%%%%#%%%HH",
"HH%%%%#   b    HHHHHHHHV:%%%#%%%%#HH",
"HH%%%%%   Hb   HHHHHHHV'%%%%%%%%%%HH",
"HH%%#%%   HH  dHHHHHHV'%%%#%%%%%%%HH",
"HH%#%%%   VHbdHHHHHHV'#%%%%%%%%#%%HH",
"HHb%%#%    VHHHHHHHV'%%%%%#%%#%%%%HH",
"HHHHHHHb    VHHHHHHH:%odHHHHHHbo%dHH",
"HHHHHHHHboodboooooodHHHHHHHHHHHHHHHH",
"HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH",
"VHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHV"
];

export function startRain() {
  var art = PENGUIN_ART, W = art[0].length, H = art.length;

  var cv = document.createElement("canvas");
  cv.className = "rain"; cv.setAttribute("aria-hidden", "true");
  document.body.insertBefore(cv, document.body.firstChild);
  var ctx = cv.getContext("2d"), FS = 11, LH = 12, CW = 0, AW = 0, AH = H * LH, lanes = [], vh = 0, dpr = 1, raf = 0, last = 0, col = "#765de5", base = 0.3;
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var GLYPH = "H%#dbVA:~'`ao";
  // How strongly each character shows: the solid H outline and body stand out, the % fill sits back
  function weight(ch) { return /[HdbVA]/.test(ch) ? 1 : /[%#]/.test(ch) ? 0.38 : 0.75; }

  function theme() {
    var t = document.documentElement.getAttribute("data-theme");
    var dark = t === "dark" || (!t && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
    var cs = getComputedStyle(document.documentElement);
    col = (cs.getPropertyValue(dark ? "--accent" : "--accent-2") || "").trim() || (dark ? "#9e89ff" : "#765de5"); base = dark ? 0.34 : 0.28;
  }
  var SCALES = [0.6, 0.75, 0.9, 1, 1.15], vw = 0, GUT = 10, MAXP = 70;
  // Penguins fall in columns, side by side, so none overlap: each column has one size and one speed
  // (small ones fainter and slower, for depth), and its penguins follow each other with a small gap.
  function speed(sc) { return (1.6 + Math.random() * 2.4) * sc; }
  function gap(h) { return h * (0.08 + Math.random() * 0.35); }
  function peng(y) { return { y: y, glitch: {} }; }
  function size() {
    // Never draw below 1 canvas pixel per CSS pixel: when the page is zoomed out, tiny canvas text smears into
    // solid blocks. Drawing at full size and letting the browser shrink the picture keeps each letter crisp.
    dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
    var w = window.innerWidth; vh = window.innerHeight; vw = w;
    cv.width = Math.round(w * dpr); cv.height = Math.round(vh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = FS + "px Consolas, 'Cascadia Mono', 'Courier New', monospace"; ctx.textBaseline = "top";
    CW = ctx.measureText("H").width; AW = Math.ceil(CW * W);
    // pack columns across the page, then share the spare width out as even gutters.
    // On a very big (or zoomed-out) screen, draw the penguins larger instead of drawing more of them.
    var k = 1;
    for (var tries = 0; tries < 5; tries++) {
      lanes = build(w, k);
      var total = lanes.reduce(function (n, c) { return n + c.ps.length; }, 0);
      if (total <= MAXP) break;
      k *= Math.sqrt(total / MAXP) * 1.03;
    }
  }
  function build(w, k) {
    var cols = [], used = 0;
    for (;;) {
      var s0 = SCALES[Math.floor(Math.random() * SCALES.length)], cw = AW * s0 * k;
      if (used + cw > w) { if (used + AW * SCALES[0] * k <= w) continue; break; }
      cols.push({ s0: s0, sc: s0 * k, w: cw }); used += cw + GUT;
    }
    var spare = Math.max(0, w - (used - GUT)), x = spare / (cols.length + 1);
    return cols.map(function (c) {
      var h = AH * c.sc, col = { s0: c.s0, sc: c.sc, x: x, h: h, v: speed(c.s0) * k, ps: [] };
      x += c.w + GUT + spare / (cols.length + 1);
      // fill the column from a random start above the top down past the bottom
      for (var y = -Math.random() * h; y < vh; y += h + gap(h)) col.ps.push(peng(y));
      col.ps.reverse();   // lowest first: it leaves the page first
      return col;
    });
  }
  function draw() {
    ctx.clearRect(0, 0, cv.width, cv.height); ctx.fillStyle = col;
    for (var i = 0; i < lanes.length; i++) {
      var L = lanes[i], cw = CW * L.sc, lh = LH * L.sc, depth = 0.55 + 0.45 * (L.s0 - 0.6) / 0.55;
      ctx.font = (FS * L.sc).toFixed(1) + "px Consolas, 'Cascadia Mono', 'Courier New', monospace";
      for (var j = 0; j < L.ps.length; j++) {
        var p = L.ps[j];
        for (var r = 0; r < H; r++) {
          var y = p.y + r * lh; if (y < -lh || y > vh) continue;
          var fade = 0.25 + 0.75 * (r / (H - 1));            // top of the penguin trails off, leading edge brightest
          for (var c = 0; c < W; c++) {
            var ch = p.glitch[r * W + c] || art[r][c]; if (ch === " ") continue;
            ctx.globalAlpha = Math.min(1, base * depth * fade * weight(art[r][c]) * (r === H - 1 ? 1.6 : 1));
            ctx.fillText(ch, L.x + c * cw, y);
          }
        }
      }
    }
    ctx.globalAlpha = 1;
  }
  function step(t) {
    raf = requestAnimationFrame(step);
    if (t - last < 33) return;                       // ~30 fps is plenty
    var dt = Math.min((t - last) / 33, 3); last = t;
    for (var i = 0; i < lanes.length; i++) {
      var L = lanes[i];
      for (var j = 0; j < L.ps.length; j++) {
        var p = L.ps[j]; p.y += L.v * dt;
        // a few characters flicker, like falling code, without losing the shape
        if (Math.random() < 0.5) { var k = Math.floor(Math.random() * W * H); if (art[Math.floor(k / W)][k % W] !== " ") p.glitch[k] = GLYPH[Math.floor(Math.random() * GLYPH.length)]; }
        if (Math.random() < 0.5) { var keys = Object.keys(p.glitch); if (keys.length) delete p.glitch[keys[Math.floor(Math.random() * keys.length)]]; }
      }
      // drop the ones that have left the bottom; queue the next one above the top with a fresh gap
      while (L.ps.length && L.ps[0].y > vh) L.ps.shift();
      var top = L.ps.length ? L.ps[L.ps.length - 1].y : vh;
      if (top > -L.h * 0.5) L.ps.push(peng(top - L.h - gap(L.h)));
    }
    draw();
  }
  function start() { if (!still && !raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(step); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  theme(); size(); draw(); start();
  var rt;
  function onResize() { clearTimeout(rt); rt = setTimeout(function () { size(); draw(); }, 150); }
  function onVis() { if (document.hidden) stop(); else start(); }
  function onScheme() { theme(); draw(); }
  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onVis);
  var mo = new MutationObserver(onScheme); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-palette"] });
  var mq = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null; if (mq && mq.addEventListener) mq.addEventListener("change", onScheme);
  return function () {
    stop(); clearTimeout(rt); cv.remove(); mo.disconnect();
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", onVis);
    if (mq && mq.removeEventListener) mq.removeEventListener("change", onScheme);
  };
}
