// Flowchart Builder engine: the drawing canvas, shapes, dragging, layout, export and storage.
// The toolbar, settings panel and dialogs are Ember (app/components/tools/flowchart.gjs).
/* eslint-disable */
export function mount(hooks) {
  var offs = [];
  function __on(t, e, f, o) { t.addEventListener(e, f, o); offs.push(function () { t.removeEventListener(e, f, o); }); }
  var api = mountInner(hooks, __on);
  return { api: api, off: function () { if (api) api.destroy(); offs.forEach(function (f) { f(); }); } };
}
function mountInner(hooks, __on) {
  var $ = function (id) { return document.getElementById(id); };
  var STORE = "bitk.flow.v1", GRID = 10;
  var TYPES = {
    terminator: { label: "Start / End", w: 140, h: 48, fill: "#c8bfff" },
    process:    { label: "Process", w: 150, h: 60, fill: "" },
    decision:   { label: "Decision", w: 150, h: 84, fill: "#fff1cf" },
    io:         { label: "Input / Output", w: 160, h: 60, fill: "" },
    document:   { label: "Document", w: 150, h: 66, fill: "" },
    subprocess: { label: "Sub-process", w: 160, h: 60, fill: "" },
    database:   { label: "Database", w: 120, h: 76, fill: "" },
    note:       { label: "Note", w: 170, h: 64, fill: "#fffbe6" },
    circle:     { label: "Connector", w: 44, h: 44, fill: "" },
    offpage:    { label: "Off-page link", w: 60, h: 56, fill: "" },
    preparation:{ label: "Preparation", w: 160, h: 60, fill: "" },
    manualinput:{ label: "Manual input", w: 160, h: 60, fill: "" },
    manualop:   { label: "Manual step", w: 160, h: 60, fill: "" },
    delay:      { label: "Delay / wait", w: 150, h: 60, fill: "" },
    text:       { label: "Text", w: 160, h: 36, fill: "" },
    legend:     { label: "Key", w: 200, h: 60, fill: "" }
  };
  var PALGROUPS = [["Flow", ["terminator", "process", "decision", "subprocess", "io", "document", "database"]], ["More", ["preparation", "manualinput", "manualop", "delay", "circle", "offpage"]], ["Annotate", ["note", "text", "legend"]]];
  var FILLNAMES = { "": "Default", "#ede9ff": "Lilac", "#c8bfff": "Purple", "#d8f0e1": "Green", "#fff1cf": "Yellow", "#ffe0c2": "Orange", "#fbdcdc": "Red", "#f8dcef": "Pink", "#dbe8fb": "Blue", "#d3f2ef": "Teal", "#eeeeee": "Grey", "#fffbe6": "Note yellow" };
  var FILLS = ["", "#ede9ff", "#c8bfff", "#d8f0e1", "#fff1cf", "#ffe0c2", "#fbdcdc", "#f8dcef", "#dbe8fb", "#d3f2ef", "#eeeeee"];
  var STROKES = ["", "#522fb6", "#2e8b57", "#c27c0e", "#c0392b", "#2563a8", "#5b5670"];   // borders and arrows ("" = theme default)
  var STROKENAMES = { "": "Default", "#522fb6": "Purple", "#2e8b57": "Green", "#c27c0e": "Amber", "#c0392b": "Red", "#2563a8": "Blue", "#5b5670": "Grey" };
  var SIZES = [["", "Normal"], ["11", "Small"], ["16", "Large"], ["20", "Heading"]];
  var PREF = "bitk.flow.prefs", prefs = { grid: true, snap: true };
  try { var pj = JSON.parse(localStorage.getItem(PREF) || "null"); if (pj) prefs = Object.assign(prefs, pj); } catch (e) {}
  function savePrefs() { try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch (e) {} }
  var svg = $("svg"), world = $("world"), cv = $("cv");

  // ---------- state ----------
  var store = { cur: null, docs: {} }, doc, sel = [], selEdge = null, selLane = null, hover = null;
  var view = { tx: 60, ty: 40, z: 1 }, undo = [], redo = [], clip = null;
  function blank(name) { return { name: name || "Untitled flowchart", nodes: [], edges: [], lanes: [], dir: "TB" }; }
  function uid(p) { var n = 1, used = {}; doc.nodes.concat(doc.edges, doc.lanes).forEach(function (o) { used[o.id] = 1; }); while (used[p + n]) n++; return p + n; }
  function node(id) { for (var i = 0; i < doc.nodes.length; i++) if (doc.nodes[i].id === id) return doc.nodes[i]; return null; }
  function snap(v) { return prefs.snap ? Math.round(v / GRID) * GRID : Math.round(v); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function load() {
    try { var s = JSON.parse(localStorage.getItem(STORE) || "null"); if (s && s.docs) store = s; } catch (e) {}
    if (!store.cur || !store.docs[store.cur]) {
      var ids = Object.keys(store.docs);
      if (ids.length) store.cur = ids[0];
      else { store.cur = "d" + Date.now(); store.docs[store.cur] = { updated: Date.now(), doc: sample() }; }
    }
    doc = store.docs[store.cur].doc;
  }
  var saveT, linkT, PSTORE = "bitk.projects.v1";
  function persist() {
    clearTimeout(saveT);
    saveT = setTimeout(function () {
      store.docs[store.cur] = { updated: Date.now(), doc: doc };
      try { localStorage.setItem(STORE, JSON.stringify(store)); } catch (e) {}
      fillDocs();
      clearTimeout(linkT); linkT = setTimeout(syncLinked, 1200);
    }, 300);
  }
  // ---------- link to Project Planner ----------
  function readProjects() { try { var s = JSON.parse(localStorage.getItem(PSTORE) || "null"); return s && s.projects ? s : null; } catch (e) { return null; } }
  function snapshot() { var x = exportSVG(); try { return { svg: BITK_EXPORT.standalone(x.el), mermaid: mermaid() }; } finally { x.done(); } }
  function syncLinked() { // keep the project copies of this flowchart up to date
    var ps = readProjects(); if (!ps) return;
    var hits = []; Object.keys(ps.projects).forEach(function (k) { (ps.projects[k].diagrams || []).forEach(function (d) { if (d.flowId === store.cur) hits.push([ps.projects[k], d]); }); });
    if (!hits.length) return;
    var snap = doc.nodes.length ? snapshot() : { svg: "", mermaid: "" }, now = new Date().toISOString();
    hits.forEach(function (h) { h[1].doc = JSON.parse(JSON.stringify(doc)); h[1].name = doc.name; h[1].svg = snap.svg; h[1].mermaid = snap.mermaid; h[1].updated = now; h[0].updated = now; });
    try { localStorage.setItem(PSTORE, JSON.stringify(ps)); } catch (e) {}
  }
  function addToProject(pid) {
    var ps = readProjects(), p = ps && ps.projects[pid]; if (!p) return;
    p.diagrams = p.diagrams || [];
    var d = p.diagrams.filter(function (x) { return x.flowId === store.cur; })[0], now = new Date().toISOString();
    if (!d) { d = { id: "g" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), flowId: store.cur, added: now }; p.diagrams.push(d); }
    var snap = snapshot();
    d.name = doc.name; d.doc = JSON.parse(JSON.stringify(doc)); d.svg = snap.svg; d.mermaid = snap.mermaid; d.updated = now; p.updated = now;
    try { localStorage.setItem(PSTORE, JSON.stringify(ps)); } catch (e) { alert("Couldn't save: browser storage is full."); return; }
    return p;
  }
  function change() { redo = []; undo.push(JSON.stringify(doc)); if (undo.length > 150) undo.shift(); }
  function undoIt() { if (!undo.length) return; redo.push(JSON.stringify(doc)); doc = JSON.parse(undo.pop()); store.docs[store.cur].doc = doc; clearSel(); render(); persist(); }
  function redoIt() { if (!redo.length) return; undo.push(JSON.stringify(doc)); doc = JSON.parse(redo.pop()); store.docs[store.cur].doc = doc; clearSel(); render(); persist(); }
  function clearSel() { sel = []; selEdge = null; selLane = null; }

  // ---------- text measuring and wrapping ----------
  var mctx = document.createElement("canvas").getContext("2d"), FONT = 13, LH = 16;
  function uiFont() { return getComputedStyle(document.body).fontFamily || "sans-serif"; }
  var fontFam = uiFont();
  function tw(s, size) { mctx.font = (size || FONT) + "px " + fontFam; return mctx.measureText(s).width; }
  function wrap(text, max, size) {
    var out = [], tw0 = tw; tw = function (t) { return tw0(t, size); };
    try {
    String(text || "").split("\n").forEach(function (para) {
      var words = para.split(/\s+/).filter(Boolean), line = "";
      if (!words.length) { out.push(""); return; }
      words.forEach(function (w) {
        var t = line ? line + " " + w : w;
        if (tw(t) <= max || !line) line = t; else { out.push(line); line = w; }
        while (tw(line) > max && line.length > 3) { var cut = line.length - 1; while (cut > 1 && tw(line.slice(0, cut)) > max) cut--; out.push(line.slice(0, cut)); line = line.slice(cut); }
      });
      out.push(line);
    });
    } finally { tw = tw0; }
    return out;
  }
  function textW(n) { var w = n.w; return n.type === "decision" ? w * 0.62 : n.type === "io" || n.type === "manualop" || n.type === "preparation" ? w - 40 : n.type === "circle" || n.type === "offpage" ? w - 6 : n.type === "delay" ? w - 30 : n.type === "text" ? w - 4 : w - 18; }
  function fsz(n) { return +n.fs || FONT; }
  function lh(n) { return Math.round(fsz(n) * 1.25); }
  // Key / legend: a title and one row per colour (n.items = [{ fill, text }]); not part of the flow
  var KEY_HEAD = 30, KEY_ROW = 24;
  function keyGeom(n) {
    var items = n.items || [], w = Math.max(n.w, tw(n.text || "Key", 14) + 28);
    items.forEach(function (it) { w = Math.max(w, tw(it.text || "…") + 52); });
    return { lines: [], w: Math.ceil(w / 10) * 10, h: Math.max(n.h, KEY_HEAD + Math.max(1, items.length) * KEY_ROW + 10) };
  }
  function geom(n) { // effective height (grows to fit the text)
    if (n.type === "legend") return keyGeom(n);
    var lines = wrap(n.text, textW(n), fsz(n)), need = lines.length * lh(n) + (n.type === "decision" ? 34 : n.type === "document" ? 26 : n.type === "manualinput" ? 26 : n.type === "offpage" ? 24 : n.type === "text" ? 8 : 18);
    return { lines: lines, h: Math.max(n.h, n.type === "circle" ? n.h : need) };
  }

  // ---------- geometry ----------
  function box(n) { var g = geom(n), w = g.w || n.w; return { x: n.x, y: n.y, w: w, h: g.h, cx: n.x + w / 2, cy: n.y + g.h / 2 }; }
  function sidePt(n, side) {
    var b = box(n);
    if (side === "top") return { x: b.cx, y: b.y };
    if (side === "bottom") return { x: b.cx, y: b.y + b.h - (n.type === "document" ? 6 : 0) };
    if (side === "left") return { x: b.x + (n.type === "io" ? 9 : 0), y: b.cy };
    return { x: b.x + b.w - (n.type === "io" ? 9 : 0), y: b.cy };
  }
  var DIRV = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] };
  function autoSides(a, b) {
    var A = box(a), B = box(b), dx = B.cx - A.cx, dy = B.cy - A.cy;
    if (dy < -10 && Math.abs(dx) < Math.max(A.w, B.w) * 0.6) return ["right", "right"]; // loop back up
    var lr = doc.dir === "LR" || doc.lanes.length > 0;
    if (lr && dx < -10 && Math.abs(dy) < Math.max(A.h, B.h) * 0.6) return ["bottom", "bottom"];
    if (lr && dx > 10) {
      if (Math.abs(dy) > Math.max(A.h, B.h) * 0.8) return ["right", dy < 0 ? "bottom" : "top"];
      if (doc.nodes.some(function (n) { if (n === a || n === b) return false; var c = box(n); return c.cx > A.cx && c.cx < B.cx && Math.abs(c.cy - B.cy) < c.h / 2 + 4; })) return ["bottom", "bottom"];
      return ["right", "left"];
    }
    if (Math.abs(dy) >= Math.abs(dx) * 0.6) return dy >= 0 ? ["bottom", "top"] : ["top", "bottom"];
    return dx >= 0 ? ["right", "left"] : ["left", "right"];
  }
  // Spread a decision's branches over different sides so Yes/No don't overlap.
  function decisionSide(a, e, b) {
    var outs = doc.edges.filter(function (x) { return x.from === a.id && node(x.to); });
    if (outs.length < 2) return null;
    var A = box(a), lr = doc.dir === "LR" || doc.lanes.length > 0;
    var info = outs.map(function (x) { var B = box(node(x.to)); return { e: x, dx: B.cx - A.cx, dy: B.cy - A.cy, B: B }; });
    function k(p) { return lr ? Math.abs(p.dy) * 2 + Math.abs(p.dx) : Math.abs(p.dx) * 2 + Math.abs(p.dy); }
    var main = info.slice().sort(function (p, q) { return k(p) - k(q); })[0];
    var me = info.filter(function (x) { return x.e === e; })[0];
    if (lr) {
      if (me.dx < -10) return null; // going back: normal routing
      if (me === main) return autoSides(a, b);
      var fs2 = me.dy < 0 ? "top" : "bottom";
      if (Math.abs(me.dy) < A.h) return [fs2, fs2]; // same row: loop round underneath (or over)
      return [fs2, me.dx > A.w / 2 ? "left" : (me.dy < 0 ? "bottom" : "top")];
    }
    if (me.dy < -10) return null;
    if (me === main) return ["bottom", "top"];
    var side = me.dx < 0 ? "left" : "right";
    if (info.filter(function (x) { return x !== main && (x.dx < 0 ? "left" : "right") === side; })[0] !== me) side = side === "left" ? "right" : "left";
    return [side, me.dy > A.h / 2 ? "top" : (side === "left" ? "right" : "left")];
  }
  function route(e) {
    var a = node(e.from), b = node(e.to); if (!a || !b) return null;
    var au = autoSides(a, b);
    if (a.type === "decision" && !e.fs) { var ds = decisionSide(a, e, b); if (ds) au = ds; }
    var fs = e.fs || au[0], ts = e.ts || au[1];
    var p1 = sidePt(a, fs), p2 = sidePt(b, ts), S = 18;
    var d1 = DIRV[fs], d2 = DIRV[ts];
    var q1 = { x: p1.x + d1[0] * S, y: p1.y + d1[1] * S }, q2 = { x: p2.x + d2[0] * S, y: p2.y + d2[1] * S };
    var h1 = d1[0] !== 0, h2 = d2[0] !== 0, pts = [p1, q1];
    if (h1 && h2) {
      var mx = fs === ts ? (fs === "right" ? Math.max(q1.x, q2.x) : Math.min(q1.x, q2.x)) : (q1.x + q2.x) / 2;
      pts.push({ x: mx, y: q1.y }, { x: mx, y: q2.y });
    } else if (!h1 && !h2) {
      var my = fs === ts ? (fs === "bottom" ? Math.max(q1.y, q2.y) : Math.min(q1.y, q2.y)) : (q1.y + q2.y) / 2;
      pts.push({ x: q1.x, y: my }, { x: q2.x, y: my });
    } else if (h1) pts.push({ x: q2.x, y: q1.y });
    else pts.push({ x: q1.x, y: q2.y });
    pts.push(q2, p2);
    // drop repeated / straight-through points
    var clean = [pts[0]];
    for (var i = 1; i < pts.length; i++) {
      var p = pts[i], l = clean[clean.length - 1];
      if (Math.abs(p.x - l.x) < .5 && Math.abs(p.y - l.y) < .5) continue;
      if (clean.length >= 2) { var ll = clean[clean.length - 2]; if ((Math.abs(ll.x - l.x) < .5 && Math.abs(l.x - p.x) < .5) || (Math.abs(ll.y - l.y) < .5 && Math.abs(l.y - p.y) < .5)) { clean[clean.length - 1] = p; continue; } }
      clean.push(p);
    }
    // label spot: middle of the longest segment
    var best = 0, mid = clean[0];
    for (i = 1; i < clean.length; i++) { var L = Math.abs(clean[i].x - clean[i - 1].x) + Math.abs(clean[i].y - clean[i - 1].y); if (L > best) { best = L; mid = { x: (clean[i].x + clean[i - 1].x) / 2, y: (clean[i].y + clean[i - 1].y) / 2 }; } }
    return { pts: clean, mid: mid };
  }

  // ---------- shapes ----------
  function shape(n, b, fill, stroke, sw, extra) {
    var x = b.x, y = b.y, w = b.w, h = b.h, a = ' fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + sw + '"' + (extra || "");
    switch (n.type) {
      case "terminator": return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + Math.min(h / 2, w / 2) + '"' + a + '/>';
      case "decision": return '<polygon points="' + [x + w / 2, y, x + w, y + h / 2, x + w / 2, y + h, x, y + h / 2].join(",") + '"' + a + '/>';
      case "io": var s = Math.min(18, w / 6); return '<polygon points="' + [x + s, y, x + w, y, x + w - s, y + h, x, y + h].join(",") + '"' + a + '/>';
      case "document": return '<path d="M' + x + ',' + y + ' H' + (x + w) + ' V' + (y + h - 10) + ' C' + (x + w * .75) + ',' + (y + h - 24) + ' ' + (x + w * .25) + ',' + (y + h + 4) + ' ' + x + ',' + (y + h - 10) + ' Z"' + a + '/>';
      case "subprocess": return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3"' + a + '/><path d="M' + (x + 11) + ',' + y + ' V' + (y + h) + ' M' + (x + w - 11) + ',' + y + ' V' + (y + h) + '" fill="none" stroke="' + stroke + '" stroke-width="' + sw + '"/>';
      case "database": var r = Math.min(10, h / 5);
        return '<path d="M' + x + ',' + (y + r) + ' A' + (w / 2) + ',' + r + ' 0 0 1 ' + (x + w) + ',' + (y + r) + ' V' + (y + h - r) + ' A' + (w / 2) + ',' + r + ' 0 0 1 ' + x + ',' + (y + h - r) + ' Z"' + a + '/>' +
          '<path d="M' + x + ',' + (y + r) + ' A' + (w / 2) + ',' + r + ' 0 0 0 ' + (x + w) + ',' + (y + r) + '" fill="none" stroke="' + stroke + '" stroke-width="' + sw + '"/>';
      case "note": return '<path d="M' + x + ',' + y + ' H' + (x + w - 14) + ' L' + (x + w) + ',' + (y + 14) + ' V' + (y + h) + ' H' + x + ' Z"' + a + '/><path d="M' + (x + w - 14) + ',' + y + ' V' + (y + 14) + ' H' + (x + w) + '" fill="none" stroke="' + stroke + '" stroke-width="' + sw + '"/>';
      case "circle": return '<circle cx="' + (x + w / 2) + '" cy="' + (y + h / 2) + '" r="' + Math.min(w, h) / 2 + '"' + a + '/>';
      case "offpage": return '<polygon points="' + [x, y, x + w, y, x + w, y + h * .66, x + w / 2, y + h, x, y + h * .66].join(",") + '"' + a + '/>';
      case "preparation": var q = Math.min(20, w / 6); return '<polygon points="' + [x + q, y, x + w - q, y, x + w, y + h / 2, x + w - q, y + h, x + q, y + h, x, y + h / 2].join(",") + '"' + a + '/>';
      case "manualinput": return '<polygon points="' + [x, y + Math.min(16, h / 3), x + w, y, x + w, y + h, x, y + h].join(",") + '"' + a + '/>';
      case "manualop": var t2 = Math.min(18, w / 6); return '<polygon points="' + [x, y, x + w, y, x + w - t2, y + h, x + t2, y + h].join(",") + '"' + a + '/>';
      case "delay": var rr = Math.min(h / 2, w / 2); return '<path d="M' + x + ',' + y + ' H' + (x + w - rr) + ' A' + rr + ',' + (h / 2) + ' 0 0 1 ' + (x + w - rr) + ',' + (y + h) + ' H' + x + ' Z"' + a + '/>';
      case "text": return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + (fill === "var(--panel)" ? "transparent" : fill) + '" stroke="' + (stroke === "var(--accent)" ? stroke : "transparent") + '" stroke-width="' + sw + '" stroke-dasharray="3,3"/>';
      default: return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="4"' + a + '/>';
    }
  }
  // one key row's sample: a colour swatch, a small shape, or a line style
  function keySample(it, x, y) {
    var k = it.kind || "fill";
    if (k === "shape") {
      var t = it.shape || "process", demo = { type: t }, bx = { x: x, y: y + 1, w: 26, h: 18 };
      if (t === "circle" || t === "offpage") bx = { x: x + 4, y: y, w: 18, h: 20 };
      if (t === "text") return '<text x="' + (x + 13) + '" y="' + (y + 11) + '" text-anchor="middle" dominant-baseline="central" font-size="13" font-weight="700" fill="var(--muted)" font-family="var(--ui)">Aa</text>';
      return shape(demo, bx, it.fill || "var(--panel)", "var(--accent-2)", 1.2, t === "note" ? ' stroke-dasharray="3,2"' : "");
    }
    if (k === "line") {
      var c = it.color || "var(--muted)", mk = it.color ? marker(it.color) : "arr";
      return '<path d="M' + x + ',' + (y + 10) + ' H' + (x + 26) + '" stroke="' + c + '" stroke-width="' + (it.thick ? 2.6 : 1.6) + '"' + (it.dash === "dot" ? ' stroke-dasharray="1.5,3.5" stroke-linecap="round"' : it.dash ? ' stroke-dasharray="5,3"' : "") + ' marker-end="url(#' + mk + ')" fill="none"/>';
    }
    return '<rect x="' + x + '" y="' + (y + 2) + '" width="26" height="16" rx="3" fill="' + (it.fill || "var(--panel)") + '" stroke="var(--accent-2)" stroke-width="1.2"/>';
  }
  function keySVG(n, ui) {
    var g = keyGeom(n), x = n.x, y = n.y, on = ui && sel.indexOf(n.id) >= 0, items = n.items || [];
    var o = '<g data-node="' + n.id + '"><rect x="' + x + '" y="' + y + '" width="' + g.w + '" height="' + g.h + '" rx="6" fill="' + (n.fill || "var(--bg)") + '" stroke="' + (on ? "var(--accent)" : "var(--border)") + '" stroke-width="' + (on ? 2.5 : 1.2) + '"/>' +
      '<text x="' + (x + 12) + '" y="' + (y + KEY_HEAD / 2 + 2) + '" dominant-baseline="central" font-size="14" font-weight="700" fill="' + (n.fill ? "#1d1830" : "var(--text)") + '" font-family="var(--ui)">' + esc(n.text || "Key") + '</text>' +
      '<line x1="' + (x + 10) + '" y1="' + (y + KEY_HEAD) + '" x2="' + (x + g.w - 10) + '" y2="' + (y + KEY_HEAD) + '" stroke="var(--border)"/>';
    if (!items.length) o += '<text x="' + (x + 12) + '" y="' + (y + KEY_HEAD + KEY_ROW / 2 + 4) + '" dominant-baseline="central" font-size="12" fill="var(--muted)" font-family="var(--ui)">Add colours in the panel</text>';
    items.forEach(function (it, i) {
      var ry = y + KEY_HEAD + 6 + i * KEY_ROW;
      o += keySample(it, x + 12, ry + 2) +
        '<text x="' + (x + 46) + '" y="' + (ry + 12) + '" dominant-baseline="central" font-size="' + FONT + '" fill="' + (n.fill ? "#1d1830" : "var(--text)") + '" font-family="var(--ui)">' + esc(it.text || "…") + '</text>';
    });
    return o + '</g>';
  }
  function nodeSVG(n, ui) {
    if (n.type === "legend") return keySVG(n, ui);
    var g = geom(n), b = { x: n.x, y: n.y, w: n.w, h: g.h };
    var fill = n.fill || "var(--panel)", tc = n.fill ? "#1d1830" : "var(--text)";
    var stroke = n.stroke || (n.type === "note" ? "var(--muted)" : "var(--accent-2)");
    var on = ui && sel.indexOf(n.id) >= 0, L = lh(n);
    var o = '<g data-node="' + n.id + '">' + shape(n, b, fill, on ? "var(--accent)" : stroke, on ? 2.5 : (n.thick ? 2.6 : 1.5), n.type === "note" ? ' stroke-dasharray="4,3"' : "");
    var y0 = b.y + b.h / 2 - (g.lines.length - 1) * L / 2 - (n.type === "document" ? 4 : n.type === "offpage" ? 6 : 0) + (n.type === "manualinput" ? 5 : 0);
    o += '<text x="' + (b.x + b.w / 2) + '" y="' + y0 + '" text-anchor="middle" dominant-baseline="central" font-size="' + fsz(n) + '" fill="' + tc + '" font-family="var(--ui)"' + (n.bold ? ' font-weight="700"' : "") + '>';
    g.lines.forEach(function (l, i) { o += '<tspan x="' + (b.x + b.w / 2) + '" dy="' + (i ? L : 0) + '">' + esc(l) + '</tspan>'; });
    return o + '</text></g>';
  }
  function edgeSVG(e, ui) {
    var r = route(e); if (!r) return "";
    var on = ui && selEdge === e.id, d = "M" + r.pts.map(function (p) { return p.x + "," + p.y; }).join(" L");
    var col = on ? "var(--accent)" : (e.color || "var(--muted)"), mk = on ? "url(#arrS)" : e.color ? "url(#" + marker(e.color) + ")" : "url(#arr)";
    var o = '<g data-edge="' + e.id + '">';
    if (ui) o += '<path d="' + d + '" fill="none" stroke="transparent" stroke-width="12" class="noexport"/>';
    o += '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + ((e.thick ? 2.8 : 1.6) + (on ? .6 : 0)) + '"' + (e.dash === "dot" ? ' stroke-dasharray="1.5,4" stroke-linecap="round"' : e.dash ? ' stroke-dasharray="6,4"' : "") +
      (e.arrow === "none" ? "" : ' marker-end="' + mk + '"') + (e.arrow === "both" ? ' marker-start="' + mk + '"' : "") + ' stroke-linejoin="round"/>';
    if (e.label) {
      var lw = tw(e.label, 12) + 10;
      o += '<rect x="' + (r.mid.x - lw / 2) + '" y="' + (r.mid.y - 9) + '" width="' + lw + '" height="18" rx="4" fill="var(--bg)" stroke="var(--border)"/>' +
        '<text x="' + r.mid.x + '" y="' + r.mid.y + '" text-anchor="middle" dominant-baseline="central" font-size="12" fill="var(--text)" font-family="var(--ui)">' + esc(e.label) + '</text>';
    }
    return o + '</g>';
  }
  // arrowheads in an arrow's own colour: one <marker> per colour, kept in the page's <defs> (so exports have them too)
  function marker(c) {
    var idm = "arr-" + String(c).replace(/[^0-9a-z]/gi, "");
    if (!document.getElementById(idm)) {
      var m = document.createElementNS("http://www.w3.org/2000/svg", "marker");
      m.setAttribute("id", idm); m.setAttribute("viewBox", "0 0 10 10"); m.setAttribute("refX", "9"); m.setAttribute("refY", "5"); m.setAttribute("markerWidth", "8"); m.setAttribute("markerHeight", "8"); m.setAttribute("orient", "auto-start-reverse");
      m.innerHTML = '<path d="M0,0 L10,5 L0,10 z" fill="' + c + '"/>'; svg.querySelector("defs").appendChild(m);
    }
    return idm;
  }
  function bounds(withLanes) {
    var x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    doc.nodes.forEach(function (n) { var b = box(n); x1 = Math.min(x1, b.x); y1 = Math.min(y1, b.y); x2 = Math.max(x2, b.x + b.w); y2 = Math.max(y2, b.y + b.h); });
    doc.edges.forEach(function (e) { var r = route(e); if (r) r.pts.forEach(function (p) { x1 = Math.min(x1, p.x); y1 = Math.min(y1, p.y); x2 = Math.max(x2, p.x); y2 = Math.max(y2, p.y); }); });
    if (withLanes && doc.lanes.length) { var L = laneGeom(); x1 = Math.min(x1, L.x); y1 = Math.min(y1, 0); x2 = Math.max(x2, L.x + L.w); y2 = Math.max(y2, L.h); }
    if (x1 === Infinity) return { x: 0, y: 0, w: 400, h: 300 };
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  function laneGeom() {
    var b = { x: Infinity, x2: -Infinity };
    doc.nodes.forEach(function (n) { b.x = Math.min(b.x, n.x); b.x2 = Math.max(b.x2, n.x + n.w); });
    if (b.x === Infinity) { b.x = 60; b.x2 = 900; }
    var x = Math.min(0, b.x - 60), w = Math.max(900, b.x2 + 60 - x), y = 0, out = [];
    doc.lanes.forEach(function (l) { out.push({ l: l, y: y, h: l.h }); y += l.h; });
    return { x: x, w: w, h: y, lanes: out };
  }
  function lanesSVG(ui) {
    if (!doc.lanes.length) return "";
    var L = laneGeom(), o = "";
    L.lanes.forEach(function (r, i) {
      var on = ui && selLane === r.l.id;
      o += '<g data-lane="' + r.l.id + '"><rect x="' + L.x + '" y="' + r.y + '" width="' + L.w + '" height="' + r.h + '" fill="' + (i % 2 ? "var(--bg)" : "var(--panel)") + '" stroke="var(--border)"/>' +
        '<rect data-lanehead="' + r.l.id + '" x="' + L.x + '" y="' + r.y + '" width="34" height="' + r.h + '" fill="' + (on ? "var(--accent)" : "var(--tint)") + '" stroke="var(--border)"/>' +
        '<text data-lanehead="' + r.l.id + '" transform="translate(' + (L.x + 17) + ',' + (r.y + r.h / 2) + ') rotate(-90)" text-anchor="middle" dominant-baseline="central" font-size="13" font-weight="700" fill="' + (on ? "var(--accent-text)" : "var(--tint-text)") + '" font-family="var(--ui)">' + esc(r.l.name) + '</text>';
      if (ui) o += '<rect data-laneedge="' + r.l.id + '" class="noexport" x="' + L.x + '" y="' + (r.y + r.h - 4) + '" width="' + L.w + '" height="8" fill="transparent" style="cursor:ns-resize"/>';
      o += '</g>';
    });
    return o;
  }
  function uiSVG() {
    var o = "";
    var show = {}; if (hover) show[hover] = 1; if (sel.length === 1) show[sel[0]] = 1;
    Object.keys(show).forEach(function (id) {
      var n = node(id); if (!n || n.type === "legend") return;
      ["top", "right", "bottom", "left"].forEach(function (s) { var p = sidePt(n, s); o += '<circle data-h="' + id + '" data-side="' + s + '" cx="' + p.x + '" cy="' + p.y + '" r="5" fill="var(--panel)" stroke="var(--accent)" stroke-width="1.5" style="cursor:crosshair"/>'; });
    });
    if (sel.length === 1 && node(sel[0])) {
      var n = node(sel[0]), b = box(n);
      if (n.type !== "legend") ["top", "right", "bottom", "left"].forEach(function (s) {
        var p = sidePt(n, s), d = DIRV[s], x = p.x + d[0] * 26, y = p.y + d[1] * 26;
        o += '<g data-plus="' + s + '" style="cursor:pointer"><circle cx="' + x + '" cy="' + y + '" r="8" fill="var(--accent)" opacity=".85"/><path d="M' + (x - 4) + ',' + y + ' H' + (x + 4) + ' M' + x + ',' + (y - 4) + ' V' + (y + 4) + '" stroke="var(--accent-text)" stroke-width="2"/></g>';
      });
      o += '<rect data-rs="' + n.id + '" x="' + (b.x + b.w - 5) + '" y="' + (b.y + b.h - 5) + '" width="10" height="10" fill="var(--accent)" style="cursor:nwse-resize"/>';
    }
    if (drag && drag.mode === "marquee") { var m = drag.rect; o += '<rect x="' + m.x + '" y="' + m.y + '" width="' + m.w + '" height="' + m.h + '" fill="var(--tint)" fill-opacity=".35" stroke="var(--accent)" stroke-dasharray="4,3"/>'; }
    if (drag && drag.mode === "connect" && drag.to) { var p0 = sidePt(node(drag.from), drag.side); o += '<path d="M' + p0.x + ',' + p0.y + ' L' + drag.to.x + ',' + drag.to.y + '" stroke="var(--accent)" stroke-width="2" stroke-dasharray="5,4" marker-end="url(#arrS)"/>'; }
    return o;
  }

  // ---------- render ----------
  function render() {
    world.setAttribute("transform", "translate(" + view.tx + "," + view.ty + ") scale(" + view.z + ")");
    $("gLanes").innerHTML = lanesSVG(true);
    $("gEdges").innerHTML = doc.edges.map(function (e) { return edgeSVG(e, true); }).join("");
    $("gNodes").innerHTML = doc.nodes.map(function (n) { return nodeSVG(n, true); }).join("");
    renderUi();
    var g = $("grid"); g.setAttribute("x", view.tx); g.setAttribute("y", view.ty); g.setAttribute("width", 20 * view.z); g.setAttribute("height", 20 * view.z);
    g.firstElementChild.setAttribute("r", Math.max(.6, view.z));
    notify();
  }
  function renderUi() { $("gUi").innerHTML = uiSVG(); }

  function exportSVG() {
    var B = bounds(true), pad = 24, host = document.createElement("div");
    host.style.cssText = "position:absolute;left:-100000px;top:0;";
    host.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + (B.x - pad) + " " + (B.y - pad) + " " + (B.w + 2 * pad) + " " + (B.h + 2 * pad) + '" font-family="var(--ui)">' +
      svg.querySelector("defs").outerHTML.replace(/id="(grid|arr|arrS)"/g, 'id="x$1"').replace(/<pattern[\s\S]*?<\/pattern>/, "") +
      lanesSVG(false) + doc.edges.map(function (e) { return edgeSVG(e, false); }).join("").replace(/url\(#arr\)/g, "url(#xarr)") + doc.nodes.map(function (n) { return nodeSVG(n, false); }).join("") + "</svg>";
    document.body.appendChild(host);
    return { el: host.firstChild, done: function () { host.remove(); } };
  }
  function doExport(kind) {
    if (!doc.nodes.length) { alert("The diagram is empty."); return; }
    var x = exportSVG();
    try { BITK_EXPORT[kind](x.el, doc.name || "Flowchart"); } finally { setTimeout(x.done, 50); }
  }

  // ---------- coordinates ----------
  function toWorld(ev) { var r = svg.getBoundingClientRect(); return { x: (ev.clientX - r.left - view.tx) / view.z, y: (ev.clientY - r.top - view.ty) / view.z }; }
  function nodeAt(p, except) {
    for (var i = doc.nodes.length - 1; i >= 0; i--) { var n = doc.nodes[i], b = box(n); if (n.id !== except && p.x >= b.x - 4 && p.x <= b.x + b.w + 4 && p.y >= b.y - 4 && p.y <= b.y + b.h + 4) return n; }
    return null;
  }
  function nearestSide(n, p) {
    var best = "top", bd = Infinity;
    ["top", "right", "bottom", "left"].forEach(function (s) { var q = sidePt(n, s), d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = s; } });
    return best;
  }
  function viewCentre() { var r = svg.getBoundingClientRect(); return { x: (r.width / 2 - view.tx) / view.z, y: (r.height / 2 - view.ty) / view.z }; }

  // ---------- editing ----------
  function addNode(type, x, y, text) {
    var t = TYPES[type] || TYPES.process;
    var n = { id: uid("n"), type: type, x: snap(x - t.w / 2), y: snap(y - t.h / 2), w: t.w, h: t.h, text: text !== undefined ? text : (type === "terminator" ? (doc.nodes.some(function (o) { return o.type === "terminator"; }) ? "End" : "Start") : type === "decision" ? "Question?" : type === "circle" ? "A" : type === "offpage" ? "1" : type === "text" ? "Label" : t.label), fill: t.fill };
    if (type === "legend") { n.text = "Key"; n.items = coloursUsed().map(function (f) { return { kind: "fill", fill: f, text: "" }; }); if (!n.items.length) n.items = [{ kind: "fill", fill: "#d8f0e1", text: "" }, { kind: "fill", fill: "#fbdcdc", text: "" }]; }
    doc.nodes.push(n); return n;
  }
  function coloursUsed() { var out = []; doc.nodes.forEach(function (n) { if (n.type !== "legend" && n.fill && out.indexOf(n.fill) < 0) out.push(n.fill); }); return out; }
  function addEdge(a, b, fs, ts, label) {
    if (a === b) return null;
    if ((node(a) && node(a).type === "legend") || (node(b) && node(b).type === "legend")) return null;   // the key isn't part of the flow
    var e = { id: uid("e"), from: a, to: b, label: label || "" }; if (fs) e.fs = fs; if (ts) e.ts = ts;
    doc.edges.push(e); return e;
  }
  function quickAdd(side) {
    var src = node(sel[0]); if (!src) return;
    change();
    var b = box(src), d = DIRV[side], type = src.type === "terminator" && doc.edges.some(function (e) { return e.to === src.id; }) ? "process" : (src.type === "decision" || src.type === "terminator" || src.type === "note" || src.type === "circle" ? "process" : src.type);
    var t = TYPES[type], gap = 60;
    var cx = b.cx + d[0] * (b.w / 2 + gap + t.w / 2), cy = b.cy + d[1] * (b.h / 2 + gap + t.h / 2);
    var tries = 0; while (nodeAt({ x: cx, y: cy }) && tries++ < 8) { if (d[0]) cy += t.h + 30; else cx += t.w + 30; }
    var n = addNode(type, cx, cy, "");
    var opp = { top: "bottom", bottom: "top", left: "right", right: "left" };
    var lbl = src.type === "decision" ? (doc.edges.filter(function (e) { return e.from === src.id; }).length ? "No" : "Yes") : "";
    addEdge(src.id, n.id, side, opp[side], lbl);
    sel = [n.id]; selEdge = null; render(); persist();
    editNode(n);
  }
  function del() {
    if (!sel.length && !selEdge && !selLane) return;
    change();
    if (selLane) { doc.lanes = doc.lanes.filter(function (l) { return l.id !== selLane; }); }
    if (sel.length) { doc.nodes = doc.nodes.filter(function (n) { return sel.indexOf(n.id) < 0; }); doc.edges = doc.edges.filter(function (e) { return sel.indexOf(e.from) < 0 && sel.indexOf(e.to) < 0; }); }
    if (selEdge) doc.edges = doc.edges.filter(function (e) { return e.id !== selEdge; });
    clearSel(); render(); persist();
  }
  function copySel() {
    if (!sel.length) return;
    clip = { nodes: doc.nodes.filter(function (n) { return sel.indexOf(n.id) >= 0; }), edges: doc.edges.filter(function (e) { return sel.indexOf(e.from) >= 0 && sel.indexOf(e.to) >= 0; }) };
    clip = JSON.parse(JSON.stringify(clip));
  }
  function paste(off) {
    if (!clip || !clip.nodes.length) return;
    change();
    var map = {}, ids = [];
    clip.nodes.forEach(function (n) { var c = JSON.parse(JSON.stringify(n)); c.id = uid("n"); map[n.id] = c.id; c.x += off; c.y += off; doc.nodes.push(c); ids.push(c.id); });
    clip.edges.forEach(function (e) { var c = JSON.parse(JSON.stringify(e)); c.id = uid("e"); c.from = map[e.from]; c.to = map[e.to]; doc.edges.push(c); });
    clip.nodes.forEach(function (n) { n.x += off; n.y += off; });
    sel = ids; selEdge = null; render(); persist();
  }

  // Inline text editor
  var editing = null;
  function overlay(x, y, w, h, text, fs, done) {
    closeEdit(true);
    var r = svg.getBoundingClientRect(), cr = cv.getBoundingClientRect();
    var d = document.createElement("div"); d.className = "fc-edit"; d.contentEditable = "true"; d.spellcheck = true;
    d.style.left = (r.left - cr.left + view.tx + x * view.z) + "px"; d.style.top = (r.top - cr.top + view.ty + y * view.z) + "px";
    d.style.width = Math.max(60, w * view.z) + "px"; d.style.minHeight = Math.max(24, h * view.z) + "px"; d.style.fontSize = (fs * view.z) + "px";
    d.textContent = text; cv.appendChild(d);
    editing = { el: d, done: done, orig: text };
    d.focus(); var rg = document.createRange(); rg.selectNodeContents(d); var s = window.getSelection(); s.removeAllRanges(); s.addRange(rg);
    d.addEventListener("keydown", function (ev) {
      ev.stopPropagation();
      if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); closeEdit(true); }
      else if (ev.key === "Escape") { ev.preventDefault(); closeEdit(false); }
    });
    d.addEventListener("blur", function () { setTimeout(function () { if (editing && editing.el === d) closeEdit(true); }, 0); });
  }
  function closeEdit(keep) {
    if (!editing) return;
    var e = editing; editing = null;
    var v = e.el.innerText.replace(/ /g, " ").replace(/\n+$/, "");
    e.el.remove();
    if (keep && v !== e.orig) e.done(v);
  }
  function editNode(n) {
    if (n.type === "legend") { var f = PROPS().querySelector("input[type=text]"); if (f) f.focus(); return; }
    var g = geom(n);
    overlay(n.x, n.y, n.w, g.h, n.text, FONT, function (v) { change(); n.text = v; render(); persist(); });
  }
  function editEdge(e) {
    var r = route(e); if (!r) return;
    overlay(r.mid.x - 50, r.mid.y - 12, 100, 24, e.label || "", 12, function (v) { change(); e.label = v.trim(); render(); persist(); });
  }
  function editLane(l) {
    var L = laneGeom(), row = L.lanes.filter(function (x) { return x.l === l; })[0];
    overlay(L.x + 40, row.y + row.h / 2 - 14, 180, 28, l.name, 13, function (v) { change(); l.name = v.trim() || l.name; render(); persist(); });
  }

  // ---------- pointer handling ----------
  var drag = null;
  var lastDown = { t: 0, x: 0, y: 0 };
  svg.addEventListener("pointerdown", function (ev) {
    if (ev.button === 2) return;
    if (document.activeElement && PROPS().contains(document.activeElement)) document.activeElement.blur();
    closeEdit(true);
    var t = ev.target, p = toWorld(ev), g, now = Date.now();
    if (now - lastDown.t < 420 && Math.abs(ev.clientX - lastDown.x) < 6 && Math.abs(ev.clientY - lastDown.y) < 6) { lastDown.t = 0; drag = null; dbl(ev); ev.preventDefault(); return; }
    lastDown = { t: now, x: ev.clientX, y: ev.clientY };
    if ((g = t.closest("[data-plus]"))) { ev.preventDefault(); lastDown.t = 0; quickAdd(g.getAttribute("data-plus")); drag = null; return; }
    if ((g = t.closest("[data-h]"))) { drag = { mode: "connect", from: g.getAttribute("data-h"), side: g.getAttribute("data-side"), to: p }; return; }
    if ((g = t.closest("[data-rs]"))) { var rn = node(g.getAttribute("data-rs")); drag = { mode: "resize", n: rn, w: rn.w, h: rn.h, p: p, snap: JSON.stringify(doc) }; return; }
    if ((g = t.closest("[data-laneedge]"))) { var ln = doc.lanes.filter(function (l) { return l.id === g.getAttribute("data-laneedge"); })[0]; drag = { mode: "lane", l: ln, h: ln.h, p: p, snap: JSON.stringify(doc) }; return; }
    if ((g = t.closest("[data-node]"))) {
      var id = g.getAttribute("data-node");
      if (ev.shiftKey) { var i = sel.indexOf(id); if (i >= 0) sel.splice(i, 1); else sel.push(id); }
      else if (sel.indexOf(id) < 0) sel = [id];
      selEdge = null; selLane = null;
      drag = { mode: "move", p: p, start: sel.map(function (k) { var n = node(k); return { n: n, x: n.x, y: n.y }; }), snap: JSON.stringify(doc), moved: false };
      render(); return;
    }
    if ((g = t.closest("[data-edge]"))) { sel = []; selLane = null; selEdge = g.getAttribute("data-edge"); drag = null; render(); return; }
    if ((g = t.closest("[data-lanehead]"))) { sel = []; selEdge = null; selLane = g.getAttribute("data-lanehead"); drag = null; render(); return; }
    if (ev.shiftKey) { drag = { mode: "marquee", p: p, rect: { x: p.x, y: p.y, w: 0, h: 0 }, base: sel.slice() }; return; }
    drag = { mode: "pan", sx: ev.clientX, sy: ev.clientY, tx: view.tx, ty: view.ty, moved: false };
    cv.classList.add("panning");
  });
  __on(window, "pointermove", function (ev) {
    var p = toWorld(ev);
    if (!drag) {
      if (!svg.contains(ev.target)) { if (hover) { hover = null; renderUi(); } return; }
      var g = ev.target.closest && ev.target.closest("[data-node],[data-h]"), h = g ? (g.getAttribute("data-node") || g.getAttribute("data-h")) : null;
      if (!h) { var near = nodeAt(p); h = near ? near.id : null; }
      if (h !== hover) { hover = h; renderUi(); }
      return;
    }
    if (drag.mode === "pan") { view.tx = drag.tx + ev.clientX - drag.sx; view.ty = drag.ty + ev.clientY - drag.sy; if (Math.abs(ev.clientX - drag.sx) + Math.abs(ev.clientY - drag.sy) > 3) drag.moved = true; render(); return; }
    if (drag.mode === "move") {
      var dx = p.x - drag.p.x, dy = p.y - drag.p.y;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 3 / view.z) return;
      drag.moved = true;
      drag.start.forEach(function (s) { s.n.x = snap(s.x + dx); s.n.y = snap(s.y + dy); });
      render(); return;
    }
    if (drag.mode === "resize") { drag.n.w = Math.max(40, snap(drag.w + p.x - drag.p.x)); drag.n.h = Math.max(30, snap(drag.h + p.y - drag.p.y)); drag.moved = true; render(); return; }
    if (drag.mode === "lane") { drag.l.h = Math.max(80, snap(drag.h + p.y - drag.p.y)); drag.moved = true; render(); return; }
    if (drag.mode === "connect") { drag.to = p; renderUi(); return; }
    if (drag.mode === "marquee") {
      var r = drag.rect = { x: Math.min(p.x, drag.p.x), y: Math.min(p.y, drag.p.y), w: Math.abs(p.x - drag.p.x), h: Math.abs(p.y - drag.p.y) };
      sel = drag.base.slice();
      doc.nodes.forEach(function (n) { var b = box(n); if (b.x >= r.x && b.y >= r.y && b.x + b.w <= r.x + r.w && b.y + b.h <= r.y + r.h && sel.indexOf(n.id) < 0) sel.push(n.id); });
      render();
    }
  });
  __on(window, "pointerup", function (ev) {
    cv.classList.remove("panning");
    var d = drag; drag = null; if (!d) return;
    if (d.moved || d.mode === "connect" || d.mode === "marquee") lastDown.t = 0;
    var p = toWorld(ev);
    if (d.mode === "pan" && !d.moved) { clearSel(); render(); return; }
    if ((d.mode === "move" || d.mode === "resize" || d.mode === "lane") && d.moved) { redo = []; undo.push(d.snap); persist(); render(); return; }
    if (d.mode === "connect") {
      var src = node(d.from), tgt = nodeAt(p, d.from);
      change();
      if (!tgt) {
        if (Math.hypot(p.x - sidePt(src, d.side).x, p.y - sidePt(src, d.side).y) < 20) { undo.pop(); render(); return; }
        var t = TYPES.process, dv = DIRV[d.side];
        tgt = addNode("process", p.x + dv[0] * t.w / 2, p.y + dv[1] * t.h / 2, "");
        var e = addEdge(src.id, tgt.id, d.side, nearestSide(tgt, sidePt(src, d.side)), src.type === "decision" ? (doc.edges.some(function (x) { return x.from === src.id; }) ? "No" : "Yes") : "");
        sel = [tgt.id]; render(); persist(); editNode(tgt); return;
      }
      var lbl = src.type === "decision" ? (doc.edges.some(function (x) { return x.from === src.id; }) ? "No" : "Yes") : "";
      addEdge(src.id, tgt.id, d.side, nearestSide(tgt, p), lbl);
      render(); persist(); return;
    }
    if (d.mode === "marquee") render();
  });
  function dbl(ev) {
    var t = ev.target, g;
    if ((g = t.closest("[data-node]"))) { editNode(node(g.getAttribute("data-node"))); return; }
    if ((g = t.closest("[data-edge]"))) { editEdge(doc.edges.filter(function (e) { return e.id === g.getAttribute("data-edge"); })[0]); return; }
    if ((g = t.closest("[data-lanehead]"))) { editLane(doc.lanes.filter(function (l) { return l.id === g.getAttribute("data-lanehead"); })[0]); return; }
    var p = toWorld(ev); change(); var n = addNode("process", p.x, p.y, ""); sel = [n.id]; render(); persist(); editNode(n);
  }
  svg.addEventListener("wheel", function (ev) {
    ev.preventDefault();
    if (ev.ctrlKey || ev.metaKey) { var r = svg.getBoundingClientRect(); zoomAt(ev.clientX - r.left, ev.clientY - r.top, Math.exp(-ev.deltaY * 0.0022)); }
    else { view.tx -= ev.deltaX; view.ty -= ev.deltaY; render(); }
  }, { passive: false });
  function zoomAt(sx, sy, f) {
    var z = Math.min(3, Math.max(0.2, view.z * f)); f = z / view.z;
    view.tx = sx - (sx - view.tx) * f; view.ty = sy - (sy - view.ty) * f; view.z = z; render();
  }
  function fit() {
    var B = bounds(true), r = svg.getBoundingClientRect(); if (!r.width) return;
    var z = Math.min(1.5, Math.max(0.2, Math.min((r.width - 60) / Math.max(B.w, 1), (r.height - 60) / Math.max(B.h, 1))));
    view.z = z; view.tx = (r.width - B.w * z) / 2 - B.x * z; view.ty = (r.height - B.h * z) / 2 - B.y * z; render();
  }

  // ---------- drag from palette ----------
  $("pal").innerHTML = "";
  PALGROUPS.forEach(function (gr) { var h = document.createElement("div"); h.className = "ph"; h.textContent = gr[0]; $("pal").appendChild(h); gr[1].forEach(function (k) {
    var t = TYPES[k], d = document.createElement("div"); d.className = "shape"; d.draggable = true; d.title = "Drag onto the page, or click to add";
    var demo = { type: k, x: 2, y: 2, w: k === "circle" ? 26 : 60, h: k === "circle" ? 26 : k === "decision" ? 36 : 28, text: "" };
    if (k === "offpage") { demo.w = 26; demo.h = 32; }
    d.innerHTML = '<svg width="64" height="40" viewBox="0 0 64 40">' + shape(demo, { x: 2, y: 2 + (36 - demo.h) / 2, w: demo.w, h: demo.h }, t.fill || "var(--panel)", "var(--accent-2)", 1.4) + "</svg><span>" + t.label + "</span>";
    if (k === "circle") d.querySelector("svg").innerHTML = shape(demo, { x: 19, y: 7, w: 26, h: 26 }, "var(--panel)", "var(--accent-2)", 1.4);
    if (k === "legend") d.querySelector("svg").innerHTML = '<rect x="4" y="2" width="56" height="36" rx="4" fill="var(--bg)" stroke="var(--border)"/><rect x="9" y="9" width="11" height="8" rx="2" fill="#d8f0e1" stroke="var(--accent-2)"/><rect x="9" y="23" width="11" height="8" rx="2" fill="#fbdcdc" stroke="var(--accent-2)"/><path d="M24 13h28M24 27h22" stroke="var(--muted)" stroke-width="2"/>';
    if (k === "offpage") d.querySelector("svg").innerHTML = shape(demo, { x: 19, y: 4, w: 26, h: 32 }, "var(--panel)", "var(--accent-2)", 1.4);
    if (k === "text") d.querySelector("svg").innerHTML = '<text x="32" y="21" text-anchor="middle" dominant-baseline="central" font-size="16" font-weight="700" fill="var(--text)" font-family="var(--ui)">Aa</text>';
    if (k === "legend") d.title = "A key explaining what each colour means. Drag onto the page, or click to add";
    d.addEventListener("dragstart", function (ev) { ev.dataTransfer.setData("text/x-fc", k); ev.dataTransfer.effectAllowed = "copy"; });
    d.addEventListener("click", function () { change(); var c = viewCentre(), off = (doc.nodes.length % 6) * 20; var n = addNode(k, c.x + off, c.y + off); sel = [n.id]; selEdge = null; render(); persist(); });
    $("pal").appendChild(d);
  }); });
  cv.addEventListener("dragover", function (ev) { if (ev.dataTransfer.types.indexOf("text/x-fc") >= 0) { ev.preventDefault(); ev.dataTransfer.dropEffect = "copy"; } });
  cv.addEventListener("drop", function (ev) {
    var k = ev.dataTransfer.getData("text/x-fc"); if (!k) return; ev.preventDefault();
    change(); var p = toWorld(ev), n = addNode(k, p.x, p.y); sel = [n.id]; selEdge = null; render(); persist();
  });

  // ---------- keyboard ----------
  __on(document, "keydown", function (ev) {
    if (editing) return;
    var tag = (document.activeElement && document.activeElement.tagName) || "";
    if (/INPUT|TEXTAREA|SELECT/.test(tag) || (document.activeElement && document.activeElement.isContentEditable)) return;
    if (document.querySelector("dialog[open], .fc-modal")) return;
    var ctrl = ev.ctrlKey || ev.metaKey, k = ev.key;
    if (k === "Delete" || k === "Backspace") { if (sel.length || selEdge || selLane) { ev.preventDefault(); del(); } return; }
    if (ctrl && k.toLowerCase() === "z") { ev.preventDefault(); if (ev.shiftKey) redoIt(); else undoIt(); return; }
    if (ctrl && k.toLowerCase() === "y") { ev.preventDefault(); redoIt(); return; }
    if (ctrl && k.toLowerCase() === "c") { copySel(); return; }
    if (ctrl && k.toLowerCase() === "v") { ev.preventDefault(); paste(30); return; }
    if (ctrl && k.toLowerCase() === "d") { ev.preventDefault(); copySel(); paste(30); return; }
    if (ctrl && k.toLowerCase() === "a") { ev.preventDefault(); sel = doc.nodes.map(function (n) { return n.id; }); selEdge = null; render(); return; }
    if (k === "Escape") { clearSel(); render(); return; }
    if (k === "F2" || (k === "Enter" && sel.length === 1)) { ev.preventDefault(); if (sel.length === 1) editNode(node(sel[0])); else if (selEdge) editEdge(doc.edges.filter(function (e) { return e.id === selEdge; })[0]); return; }
    var mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
    if (mv && sel.length) { ev.preventDefault(); change(); var st = ev.shiftKey ? 1 : GRID; sel.forEach(function (id) { var n = node(id); n.x += mv[0] * st; n.y += mv[1] * st; }); render(); persist(); }
  });

  // ---------- properties panel ----------
  function PROPS() { return document.querySelector(".fc-props") || document.body; }
  function el(tag, attrs, text) { var e = document.createElement(tag); for (var k in attrs || {}) { if (k === "on") continue; e.setAttribute(k, attrs[k]); } if (text !== undefined) e.textContent = text; return e; }
  function btn(label, fn, title) { var b = el("button", title ? { title: title } : {}, label); b.addEventListener("click", fn); return b; }
  function lab(t) { return el("label", {}, t); }

  // ---------- diagrams list, files ----------
  function fillDocs() { notify(); }
  // React Flow / xyflow JSON ({nodes:[{id,type,position,data:{label},style}], edges:[{source,target,label}]}) -> our format
  function isReactFlow(d) { return d && Array.isArray(d.nodes) && (d.nodes.some(function (n) { return n && (n.position || n.data); }) || (d.edges || []).some(function (e) { return e && e.source; })); }
  function fromReactFlow(d) {
    var nodes = [], edges = [], ids = {};
    function clean(c) { c = String(c || "").replace(/[`'"\s]/g, ""); return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c) ? c : ""; }
    function num(v, dflt) { var n = parseFloat(v); return isNaN(n) ? dflt : n; }
    d.nodes.forEach(function (n, i) {
      if (!n || n.id == null) return;
      var lbl = n.data && n.data.label != null ? String(n.data.label) : (n.label != null ? String(n.label) : String(n.id));
      var st = n.style || {}, type = "process", m;
      if ((m = /^\s*(DECISION|DECIDE|IF)\s*:\s*/i.exec(lbl))) { type = "decision"; lbl = lbl.slice(m[0].length); }
      else if (/\?\s*$/.test(lbl.split("\n")[0]) && !/\n/.test(lbl)) type = "decision";
      else if (n.type === "input" || n.type === "output") type = "terminator";
      var w = num(st.width, num(n.width, n.measured && n.measured.width || 180));
      if (type === "decision") w = Math.max(w * 1.15, 190);
      var o = { id: "n" + (i + 1), type: type, text: lbl, x: Math.round(num(n.position && n.position.x, i * 40)), y: Math.round(num(n.position && n.position.y, i * 90)), w: Math.round(w),
        h: Math.round(Math.max(type === "decision" ? 80 : 44, num(st.height, num(n.height, n.measured && n.measured.height || 56)))) };
      var bg = clean(st.background || st.backgroundColor); if (bg && !/^#fff(fff)?$/i.test(bg)) o.fill = bg;
      if (type === "decision") { var ow = num(st.width, o.w), oh = num(st.height, o.h); o.x = Math.round(o.x - (o.w - ow) / 2); o.y = Math.round(o.y - (o.h - oh) / 2); }   // widened diamond keeps its centre
      ids[n.id] = o.id; nodes.push(o);
    });
    (d.edges || []).forEach(function (e, i) {
      if (!e || ids[e.source] == null || ids[e.target] == null) return;
      edges.push({ id: "e" + (i + 1), from: ids[e.source], to: ids[e.target], label: e.label != null ? String(e.label) : "" });
    });
    return { name: d.name || "", nodes: nodes, edges: edges, lanes: [], dir: "TB", imported: "reactflow" };
  }
  function toastMsg(m) {
    var t = document.createElement("div"); t.textContent = m; t.setAttribute("role", "status");
    t.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:50;max-width:420px;padding:10px 14px;border-radius:8px;background:var(--accent);color:var(--accent-text);box-shadow:0 4px 18px rgba(0,0,0,.25);font-size:14px";
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 6000);
  }
  function openText(text, fname) {
    try {
      var j = JSON.parse(text), d = j.doc || j, rf = isReactFlow(d);
      if (rf) d = fromReactFlow(d);
      if (d && Array.isArray(d.nodes)) d.nodes.forEach(function (n) {   // tolerate hand-written files
        n.type = n.type || "process"; n.text = n.text != null ? String(n.text) : ""; n.x = +n.x || 0; n.y = +n.y || 0;
        if (!(+n.w > 0)) n.w = 180; else n.w = +n.w; if (!(+n.h > 0)) n.h = n.type === "decision" ? 80 : 56; else n.h = +n.h;
      });
      if (!d || !Array.isArray(d.nodes) || !d.nodes.length) throw new Error("no shapes found");
      d.edges = d.edges || []; d.lanes = d.lanes || []; d.name = d.name || (fname || "Imported").replace(/\.flow\.json$|\.json$/i, "");
      store.docs[store.cur] = { updated: Date.now(), doc: doc };
      store.cur = "d" + Date.now(); doc = d; store.docs[store.cur] = { updated: Date.now(), doc: doc };
      undo = []; redo = []; clearSel(); fit(); persist(); fillDocs();
      if (rf) toastMsg("Imported " + d.nodes.length + " shapes and " + d.edges.length + " arrows from React Flow JSON. Positions kept; click Tidy to re-lay it out.");
    } catch (e) { alert("Couldn't open that JSON (" + e.message + "). This accepts flowcharts saved from this tool and React Flow / xyflow JSON with nodes and edges."); }
  }

  // ---------- Mermaid ----------
  // what the diagram uses, for "Match diagram"
  function lineKey(e) { return (e.dash === "dot" ? "dot" : e.dash ? "dash" : "solid") + "|" + (e.color || "") + "|" + (e.thick ? 1 : 0); }
  function usedInDiagram() {
    var fills = coloursUsed(), shapes = [], lines = [], seenL = {};
    doc.nodes.forEach(function (n) { if (n.type !== "legend" && n.type !== "text" && shapes.indexOf(n.type) < 0) shapes.push(n.type); });
    doc.edges.forEach(function (e) { var k = lineKey(e); if (!seenL[k]) { seenL[k] = 1; lines.push({ kind: "line", dash: e.dash || undefined, color: e.color, thick: e.thick, text: "" }); } });
    return { fills: fills, shapes: shapes, lines: lines };
  }
  function itemKey(it) { var k = it.kind || "fill"; return k === "fill" ? "f|" + (it.fill || "") : k === "shape" ? "s|" + it.shape : "l|" + lineKey(it); }
  function keyProps(P, n) {
    function redraw() { $("gNodes").innerHTML = doc.nodes.map(function (x) { return nodeSVG(x, true); }).join(""); renderUi(); persist(); }
    n.items = n.items || [];
    P.appendChild(el("h3", {}, "Key"));
    P.appendChild(lab("Title")); var ti = el("input", { type: "text" }); ti.value = n.text || "Key"; P.appendChild(ti);
    ti.addEventListener("input", function () { if (!ti._c) { change(); ti._c = 1; } n.text = ti.value; redraw(); });
    P.appendChild(lab("Rows: what each colour, shape or line means"));
    function opt(sel, v, label, on) { var op = el("option", { value: v }, label); if (on) op.selected = true; sel.appendChild(op); }
    n.items.forEach(function (it, i) {
      var k = it.kind || "fill", row = el("div", { "class": "keyrow" }), pick = el("select", { "aria-label": k === "fill" ? "Colour" : k === "shape" ? "Shape" : "Line style" });
      if (k === "fill") {
        pick.style.background = it.fill || "var(--panel)"; pick.style.color = "#1d1830";
        FILLS.forEach(function (f) { opt(pick, f, FILLNAMES[f] || f, f === (it.fill || "")); });
        if (FILLS.indexOf(it.fill || "") < 0) opt(pick, it.fill, it.fill, true);
        pick.addEventListener("change", function () { change(); it.fill = pick.value; render(); persist(); });
      } else if (k === "shape") {
        pick.style.background = ""; pick.style.color = "";
        Object.keys(TYPES).filter(function (t) { return t !== "legend"; }).forEach(function (t) { opt(pick, t, TYPES[t].label, t === it.shape); });
        pick.addEventListener("change", function () { change(); it.shape = pick.value; render(); persist(); });
      } else {
        pick.style.background = ""; pick.style.color = "";
        [["solid|", "Solid"], ["dash|", "Dashed"], ["dot|", "Dotted"]].forEach(function (o) { STROKES.forEach(function (c) { opt(pick, o[0] + c, o[1] + (c ? " " + STROKENAMES[c].toLowerCase() : ""), (it.dash === "dot" ? "dot" : it.dash ? "dash" : "solid") + "|" + (it.color || "") === o[0] + c); }); });
        pick.addEventListener("change", function () { change(); var v = pick.value.split("|"); it.dash = v[0] === "dot" ? "dot" : v[0] === "dash" ? true : undefined; it.color = v[1] || undefined; render(); persist(); });
      }
      var tx = el("input", { type: "text", placeholder: k === "fill" ? "e.g. " + ["Done by Admissions", "Needs approval", "Automatic step", "Manual check"][i % 4] : k === "shape" ? "e.g. Runs in EBS" : "e.g. Optional / sometimes", "aria-label": "Meaning" }); tx.value = it.text || "";
      tx.addEventListener("input", function () { if (!tx._c) { change(); tx._c = 1; } it.text = tx.value; redraw(); emptyHint(); });
      var up = btn("↑", function () { if (!i) return; change(); n.items.splice(i - 1, 0, n.items.splice(i, 1)[0]); render(); persist(); }, "Move up");
      var rm = btn("✕", function () { change(); n.items.splice(i, 1); render(); persist(); }, "Remove this row");
      row.appendChild(pick); row.appendChild(tx); row.appendChild(rm); P.appendChild(row);
      row.title = "Alt+↑ moves this row up"; tx.addEventListener("keydown", function (e) { if (e.altKey && e.key === "ArrowUp") { e.preventDefault(); up.click(); } });
    });
    function add(it) { change(); n.items.push(it); render(); persist(); var ins = P.querySelectorAll(".keyrow input"); if (ins.length) ins[ins.length - 1].focus(); }
    var r = el("div", { "class": "row" }); r.style.marginTop = "6px"; P.appendChild(r);
    r.appendChild(btn("+ Colour", function () { var used = n.items.map(function (x) { return x.fill; }); add({ kind: "fill", fill: FILLS.filter(function (c) { return c && used.indexOf(c) < 0; })[0] || "", text: "" }); }));
    r.appendChild(btn("+ Shape", function () { add({ kind: "shape", shape: "decision", text: "" }); }));
    r.appendChild(btn("+ Line", function () { add({ kind: "line", dash: true, text: "" }); }));
    var r1 = el("div", { "class": "row" }); r1.style.marginTop = "6px"; P.appendChild(r1);
    function match(kinds) {
      change(); var u = usedInDiagram(), have = {}; n.items.forEach(function (x) { have[itemKey(x)] = x; });
      var want = [];
      if (kinds.indexOf("fill") >= 0) u.fills.forEach(function (f) { want.push({ kind: "fill", fill: f, text: "" }); });
      if (kinds.indexOf("shape") >= 0) u.shapes.forEach(function (t) { want.push({ kind: "shape", shape: t, text: "" }); });
      if (kinds.indexOf("line") >= 0 && u.lines.length > 1) u.lines.forEach(function (l) { want.push(l); });
      var keep = want.map(function (w) { return have[itemKey(w)] || w; }), keys = keep.map(itemKey);
      n.items = keep.concat(n.items.filter(function (x) { return keys.indexOf(itemKey(x)) < 0 && (x.text || "").trim(); }));
      render(); persist();
    }
    r1.appendChild(btn("Match colours", function () { match(["fill"]); }, "One row per colour in the diagram (keeps what you've written)"));
    r1.appendChild(btn("Match everything", function () { match(["fill", "shape", "line"]); }, "Rows for every colour, shape and line style used"));
    var u0 = usedInDiagram(), missing = u0.fills.filter(function (f) { return !n.items.some(function (x) { return (x.kind || "fill") === "fill" && x.fill === f; }); });
    if (missing.length) P.appendChild(el("p", { "class": "hint" }, missing.length + " colour" + (missing.length === 1 ? " is" : "s are") + " used in the diagram but not in the key: " + missing.map(function (f) { return FILLNAMES[f] || f; }).join(", ") + "."));
    var eh = el("p", { "class": "hint", id: "keyEmpty" }); P.appendChild(eh);
    function emptyHint() { var e2 = n.items.filter(function (x) { return !String(x.text || "").trim(); }).length; eh.textContent = e2 ? e2 + " row" + (e2 === 1 ? " has" : "s have") + " no meaning yet." : ""; eh.hidden = !e2; }
    emptyHint();
    P.appendChild(lab("Box fill"));
    var sw2 = el("div", { "class": "row" }); P.appendChild(sw2);
    FILLS.forEach(function (f) {
      var b = el("button", { "class": "sw" + ((n.fill || "") === f ? " on" : ""), title: FILLNAMES[f] || f }); b.style.background = f || "var(--bg)"; if (!f) b.textContent = "∅";
      b.addEventListener("click", function () { change(); n.fill = f; render(); persist(); }); sw2.appendChild(b);
    });
    var r2 = el("div", { "class": "row" }); P.appendChild(lab("")); P.appendChild(r2);
    r2.appendChild(btn("Duplicate", function () { copySel(); paste(30); }));
    r2.appendChild(btn("Delete", del));
    P.appendChild(el("p", { "class": "hint" }, "Keys aren't joined to anything: Tidy leaves them where they are and Mermaid leaves them out. You can have more than one (e.g. one for colours, one for shapes)."));
  }
  function mermaid() {
    var FN = doc.nodes.filter(function (n) { return n.type !== "legend"; });
    var ids = {}, L = ["flowchart " + (doc.dir === "LR" ? "LR" : "TD")];
    FN.forEach(function (n, i) { ids[n.id] = "n" + (i + 1); });
    function q(t) { return '"' + String(t || " ").replace(/"/g, "#quot;").replace(/\n/g, "<br>") + '"'; }
    function nd(n) {
      var t = q(n.text), id = ids[n.id];
      return id + ({ terminator: "([" + t + "])", decision: "{" + t + "}", io: "[/" + t + "/]", subprocess: "[[" + t + "]]", database: "[(" + t + ")]", circle: "((" + t + "))", offpage: ">" + t + "]", preparation: "{{" + t + "}}", manualinput: "[/" + t + "/]", manualop: "[\\" + t + "/]", delay: "(" + t + ")", text: "[" + t + "]", document: "[" + t + "]", note: "[" + t + "]" }[n.type] || "[" + t + "]");
    }
    if (doc.lanes.length) {
      var G = laneGeom(), used = {};
      G.lanes.forEach(function (r, i) {
        var inL = FN.filter(function (n) { var c = box(n).cy; return c >= r.y && c < r.y + r.h; });
        if (!inL.length) return;
        L.push("  subgraph lane" + (i + 1) + "[" + q(r.l.name) + "]");
        inL.forEach(function (n) { used[n.id] = 1; L.push("    " + nd(n)); });
        L.push("  end");
      });
      FN.forEach(function (n) { if (!used[n.id]) L.push("  " + nd(n)); });
    } else FN.forEach(function (n) { L.push("  " + nd(n)); });
    doc.edges.forEach(function (e) {
      if (!ids[e.from] || !ids[e.to]) return;
      var a = e.dash ? "-.->" : e.thick ? "==>" : "-->"; if (e.arrow === "none") a = e.dash ? "-.-" : "---"; if (e.arrow === "both") a = e.dash ? "<-.->" : "<-->";
      L.push("  " + ids[e.from] + " " + a + (e.label ? "|" + q(e.label) + "|" : "") + " " + ids[e.to]);
    });
    return L.join("\n");
  }

  // ---------- Tidy layout ----------
  function tidy(keepLanes) {
    if (!doc.nodes.length) return;
    var N = doc.nodes.filter(function (n) { return n.type !== "note" && n.type !== "legend"; }), byId = {}, out = {}, inc = {};
    N.forEach(function (n) { byId[n.id] = n; out[n.id] = []; inc[n.id] = 0; });
    var E = doc.edges.filter(function (e) { return byId[e.from] && byId[e.to]; });
    // DFS from starts to find back edges (loops)
    E.forEach(function (e) { out[e.from].push(e); });
    var state = {}, back = {}, orderSeen = [];
    var starts = N.filter(function (n) { return n.type === "terminator" && !E.some(function (e) { return e.to === n.id; }); });
    N.forEach(function (n) { if (!E.some(function (e) { return e.to === n.id; }) && starts.indexOf(n) < 0) starts.push(n); });
    if (!starts.length) starts = [N[0]];
    function dfs(id) { state[id] = 1; orderSeen.push(id); out[id].forEach(function (e) { if (state[e.to] === 1) back[e.id] = 1; else if (!state[e.to]) dfs(e.to); }); state[id] = 2; }
    starts.forEach(function (n) { if (!state[n.id]) dfs(n.id); });
    N.forEach(function (n) { if (!state[n.id]) dfs(n.id); });
    // longest-path ranks over forward edges
    var rank = {}, fwd = E.filter(function (e) { return !back[e.id]; });
    N.forEach(function (n) { rank[n.id] = 0; inc[n.id] = 0; });
    fwd.forEach(function (e) { inc[e.to]++; });
    var q = N.filter(function (n) { return !inc[n.id]; }).map(function (n) { return n.id; });
    while (q.length) { var id = q.shift(); fwd.forEach(function (e) { if (e.from !== id) return; rank[e.to] = Math.max(rank[e.to], rank[id] + 1); if (!--inc[e.to]) q.push(e.to); }); }
    // order within each rank: discovery order, then average of parents
    var ranks = {}; orderSeen.forEach(function (id) { (ranks[rank[id]] = ranks[rank[id]] || []).push(id); });
    var pos = {}; Object.keys(ranks).forEach(function (r) { ranks[r].forEach(function (id, i) { pos[id] = i; }); });
    Object.keys(ranks).sort(function (a, b) { return a - b; }).forEach(function (r) {
      var bc = {}; ranks[r].forEach(function (id) { var ps = fwd.filter(function (e) { return e.to === id; }).map(function (e) { return pos[e.from]; }); bc[id] = ps.length ? ps.reduce(function (a, b) { return a + b; }, 0) / ps.length : pos[id]; });
      ranks[r].sort(function (a, b) { return bc[a] - bc[b] || pos[a] - pos[b]; });
      ranks[r].forEach(function (id, i) { pos[id] = i; });
    });
    var maxR = Math.max.apply(null, Object.keys(ranks).map(Number));
    var GX = 60, GY = 56;
    if (doc.lanes.length) {
      // left-to-right columns, each step stays in (or is given) a lane
      var G = laneGeom(), laneOf = {};
      N.forEach(function (n) {
        if (n.lane !== undefined && doc.lanes[n.lane]) { laneOf[n.id] = n.lane; return; }
        var c = box(n).cy, li = 0; G.lanes.forEach(function (r, i) { if (c >= r.y) li = i; }); laneOf[n.id] = li;
      });
      var colW = Math.max.apply(null, N.map(function (n) { return n.w; })) + 70, cells = {}, laneNeed = doc.lanes.map(function () { return 0; });
      for (var r = 0; r <= maxR; r++) (ranks[r] || []).forEach(function (id) { var k = laneOf[id] + "|" + r; (cells[k] = cells[k] || []).push(id); });
      Object.keys(cells).forEach(function (k) { var li = +k.split("|")[0], h = cells[k].reduce(function (a, id) { return a + box(byId[id]).h + 30; }, 0) + 40; laneNeed[li] = Math.max(laneNeed[li], h); });
      doc.lanes.forEach(function (l, i) { l.h = Math.max(140, snap(laneNeed[i])); });
      var y0 = []; var acc = 0; doc.lanes.forEach(function (l, i) { y0[i] = acc; acc += l.h; });
      Object.keys(cells).forEach(function (k) {
        var li = +k.split("|")[0], r = +k.split("|")[1], ids = cells[k];
        var tot = ids.reduce(function (a, id) { return a + box(byId[id]).h; }, 0) + (ids.length - 1) * 30, y = y0[li] + (doc.lanes[li].h - tot) / 2;
        ids.forEach(function (id) { var n = byId[id], h = box(n).h; n.x = Math.round(80 + r * colW + (colW - 70 - n.w) / 2); n.y = Math.round(y); y += h + 30; });
      });
    } else if (doc.dir === "LR") {
      var x = 40;
      for (r = 0; r <= maxR; r++) {
        var ids = ranks[r] || [], wmax = Math.max.apply(null, ids.map(function (id) { return byId[id].w; }).concat([0]));
        var tot = ids.reduce(function (a, id) { return a + box(byId[id]).h; }, 0) + (ids.length - 1) * GY, y = -tot / 2;
        ids.forEach(function (id) { var n = byId[id]; n.x = Math.round(x + (wmax - n.w) / 2); n.y = Math.round(y); y += box(n).h + GY; });
        x += wmax + GX + 40;
      }
    } else {
      var yy = 40;
      for (r = 0; r <= maxR; r++) {
        var ids2 = ranks[r] || [], hmax = Math.max.apply(null, ids2.map(function (id) { return box(byId[id]).h; }).concat([0]));
        var tot2 = ids2.reduce(function (a, id) { return a + byId[id].w; }, 0) + (ids2.length - 1) * GX, xx = -tot2 / 2;
        ids2.forEach(function (id) { var n = byId[id]; n.x = Math.round(xx); n.y = Math.round(yy + (hmax - box(n).h) / 2); xx += n.w + GX; });
        yy += hmax + GY;
      }
    }
    doc.edges.forEach(function (e) { delete e.fs; delete e.ts; });
    // notes: park them to the right of whatever they sat next to
    var B = bounds(false), ny = B.y;
    doc.nodes.filter(function (n) { return n.type === "note"; }).forEach(function (n) { n.x = snap(B.x + B.w + 60); n.y = snap(ny); ny += box(n).h + 20; });
  }

  // ---------- From text ----------
  var TEXT_SAMPLE = [
    "(Start)",
    "Application received",
    "Check entry requirements?",
    "  Yes: Invite to interview",
    "  No: Offer alternative course",
    "    Learner accepts?",
    "      Yes -> Invite to interview",
    "      No: (Withdrawn)",
    "Interview outcome recorded",
    "/Enter offer in EBS/",
    "[[Run enrolment workflow]]",
    "(End)"
  ].join("\n");
  function fromText(src) {
    var lines = [], lanes = [], curLane;
    src.split(/\r?\n/).forEach(function (raw) {
      if (!raw.trim() || /^\s*\/\//.test(raw)) return;
      var m = /^\s*##\s*(.+)$/.exec(raw);
      if (m) {
        var nm = m[1].trim(), ex = lanes.map(function (l) { return l.name.toLowerCase(); }).indexOf(nm.toLowerCase());
        if (ex >= 0) curLane = ex; else { lanes.push({ id: "l" + (lanes.length + 1), name: nm, h: 180 }); curLane = lanes.length - 1; }
        return;
      }
      var ind = raw.match(/^\s*/)[0].replace(/\t/g, "    ").length;
      lines.push({ ind: ind, text: raw.trim(), lane: curLane, kids: [] });
    });
    // tree by indentation
    var root = { ind: -1, kids: [] }, stack = [root];
    lines.forEach(function (l) { while (stack.length > 1 && stack[stack.length - 1].ind >= l.ind) stack.pop(); stack[stack.length - 1].kids.push(l); stack.push(l); });
    var nodes = [], edges = [], byName = {}, jumps = [], nid = 0, eid = 0;
    function parseItem(t, allowLabel) {
      var o = { label: "", jump: "", text: t };
      if (!allowLabel) { var jj = /^(.*?)\s*->\s*(.+)$/.exec(t); if (jj) { o.text = jj[1].trim(); o.jump = jj[2].trim(); } return o; }
      var lm = /^([^:>\[\(\{\/]{1,24}?)\s*:\s+(.*)$/.exec(t); // "Yes: step"
      var lj = /^([^:>\[\(\{\/]{1,24}?)\s*->\s*(.+)$/.exec(t); // "Yes -> step"
      if (lj && !/\s/.test(lj[1].trim()) ) { o.label = lj[1].trim(); o.jump = lj[2].trim(); o.text = ""; return o; }
      if (lm) { o.label = lm[1].trim(); t = lm[2]; }
      var j = /^(.*?)\s*->\s*(.+)$/.exec(t);
      if (j) { t = j[1]; o.jump = j[2].trim(); }
      o.text = t.trim(); return o;
    }
    function kind(t) {
      var m;
      if ((m = /^\(\((.*)\)\)$/.exec(t))) return ["circle", m[1]];
      if ((m = /^\((.*)\)$/.exec(t))) return ["terminator", m[1]];
      if ((m = /^\[\[(.*)\]\]$/.exec(t))) return ["subprocess", m[1]];
      if ((m = /^\/(.*)\/$/.exec(t))) return ["io", m[1]];
      if ((m = /^\{(.*)\}$/.exec(t))) return ["document", m[1]];
      if ((m = /^\[\((.*)\)\]$/.exec(t))) return ["database", m[1]];
      if (/\?$/.test(t)) return ["decision", t];
      if (/^(start|end|stop|finish)$/i.test(t)) return ["terminator", t];
      return ["process", t];
    }
    function key(t) { return kind(t)[1].trim().toLowerCase(); }
    function make(t, lane) {
      var k = kind(t), d = TYPES[k[0]];
      var n = { id: "n" + (++nid), type: k[0], x: 0, y: 0, w: d.w, h: d.h, text: k[1].trim(), fill: d.fill };
      if (lane !== undefined) n.lane = lane;
      nodes.push(n); if (!byName[key(t)]) byName[key(t)] = n; return n;
    }
    function link(tails, n, label) { tails.forEach(function (t, i) { edges.push({ id: "e" + (++eid), from: t.id, to: n.id, label: (t.label !== undefined ? t.label : (i === 0 ? label : "")) || "" }); }); }
    function walk(list, tails, firstLabel) {
      var cur = tails.map(function (t) { return { id: t.id, label: firstLabel }; });
      list.forEach(function (item, idx) {
        var it = parseItem(item.text, false), lbl = idx === 0 ? firstLabel : "";
        if (!it.text && it.jump) { cur.forEach(function (t) { jumps.push({ from: t.id, to: it.jump, label: it.label || t.label || "" }); }); cur = []; return; }
        var n = make(it.text, item.lane), hadIn = cur.length > 0;
        cur.forEach(function (t) { edges.push({ id: "e" + (++eid), from: t.id, to: n.id, label: t.label || "" }); });
        if (it.jump) { jumps.push({ from: n.id, to: it.jump, label: "" }); cur = []; }
        else if (n.type === "terminator" && hadIn) cur = [];
        else cur = [{ id: n.id, label: "" }];
        if (item.kids.length) {
          if (n.type === "decision") {
            // each child with a "Label:" starts a branch; others continue it
            var branches = [], b = null;
            item.kids.forEach(function (k) { var pi = parseItem(k.text, true); if (pi.label || !b) { b = { label: pi.label, items: [] }; branches.push(b); } b.items.push(k); });
            var outT = [];
            branches.forEach(function (br) {
              var first = br.items[0], fp = parseItem(first.text, true);
              var copy = br.items.map(function (x, i) { return i === 0 && fp.label ? { text: (fp.text || "") + (fp.jump ? " -> " + fp.jump : ""), kids: x.kids, lane: x.lane, ind: x.ind, _jumpOnly: !fp.text && fp.jump } : x; });
              if (copy[0]._jumpOnly) { jumps.push({ from: n.id, to: fp.jump, label: br.label }); return; }
              outT = outT.concat(walk(copy, [n], br.label));
            });
            cur = outT;
          } else cur = walk(item.kids, cur.length ? [n] : [], "");
        }
      });
      return cur;
    }
    walk(root.kids, [], "");
    jumps.forEach(function (j) {
      var t = byName[key(j.to)] || byName[j.to.toLowerCase()];
      if (!t) t = make(j.to);
      edges.push({ id: "e" + (++eid), from: j.from, to: t.id, label: j.label || "" });
    });
    return { nodes: nodes, edges: edges, lanes: lanes };
  }

  function sample() {
    var save = doc; doc = blank("Example: enrolment process");
    var d = fromText(TEXT_SAMPLE); doc.nodes = d.nodes; doc.edges = d.edges; tidy(); var out = doc; doc = save; return out;
  }

  function arrange(kind) {
    var ns = sel.map(node).filter(function (n) { return n; }); if (ns.length < 2) { toastMsg("Select two or more shapes first (Shift+click or Shift+drag)."); return; }
    change(); var B = ns.map(box);
    var minX = Math.min.apply(null, B.map(function (b) { return b.x; })), maxR = Math.max.apply(null, B.map(function (b) { return b.x + b.w; }));
    var minY = Math.min.apply(null, B.map(function (b) { return b.y; })), maxB = Math.max.apply(null, B.map(function (b) { return b.y + b.h; }));
    ns.forEach(function (n, i) {
      var b = B[i];
      if (kind === "L") n.x = minX; if (kind === "R") n.x = snap(maxR - b.w); if (kind === "C") n.x = snap(B[0].cx - b.w / 2);
      if (kind === "T") n.y = minY; if (kind === "B") n.y = snap(maxB - b.h); if (kind === "M") n.y = snap(B[0].cy - b.h / 2);
      if (kind === "W") n.w = ns[0].w;
    });
    if (kind === "H" || kind === "V") {
      var o = ns.slice().sort(function (a, b) { return kind === "H" ? a.x - b.x : a.y - b.y; }), tot = o.reduce(function (a, n) { return a + (kind === "H" ? box(n).w : box(n).h); }, 0);
      var span = kind === "H" ? maxR - minX : maxB - minY, gap = Math.max(0, (span - tot) / (o.length - 1)), pos = kind === "H" ? minX : minY;
      o.forEach(function (n) { if (kind === "H") { n.x = snap(pos); pos += box(n).w + gap; } else { n.y = snap(pos); pos += box(n).h + gap; } });
    }
    render(); persist();
  }
  function applyPrefs() { cv.classList.toggle("nogrid", !prefs.grid); notify(); }
  applyPrefs();
  new MutationObserver(function () { fontFam = uiFont(); render(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  __on(window, "resize", function () { render(); });

  // another tab (e.g. the Project Planner) changed the saved flowcharts: take its copy, keep ours for the open one
  __on(window, "storage", function (e) {
    if (e.key !== STORE || !e.newValue || RENDER) return;
    try { var ns = JSON.parse(e.newValue); if (!ns || !ns.docs) return; if (store.docs[store.cur]) ns.docs[store.cur] = store.docs[store.cur]; ns.cur = store.cur; store = ns; fillDocs(); } catch (x) {}
  });


  // ---------- API for the Ember page (toolbar, settings panel, dialogs) ----------
  var uiT = 0, rev = 0, liveKey = null;
  var _change = change; change = function () { rev++; liveKey = null; _change(); };
  function uiState() {
    return {
      zoom: Math.round(view.z * 100), canUndo: !!undo.length, canRedo: !!redo.length, sel: sel.length,
      canDel: !!(sel.length || selEdge || selLane), grid: prefs.grid, snap: prefs.snap, rev: rev,
      cur: store.cur, name: doc ? doc.name : "",
      docs: Object.keys(store.docs).sort(function (a, b) { return (store.docs[b].updated || 0) - (store.docs[a].updated || 0); }).map(function (id) { return { id: id, name: (id === store.cur ? doc.name : store.docs[id].doc.name) || "Untitled" }; }),
      sig: (selLane ? "l:" + selLane : selEdge ? "e:" + selEdge : sel.length ? "n:" + sel.join(",") : "d:" + store.cur)
    };
  }
  function notify() {
    if (!hooks || !hooks.ui || uiT) return;
    uiT = requestAnimationFrame(function () { uiT = 0; hooks.ui(uiState()); });
  }
  function edit(fn) { change(); fn(); render(); persist(); }
  var api = {
    TYPES: TYPES, FILLNAMES: FILLNAMES, FILLS: FILLS, STROKES: STROKES, STROKENAMES: STROKENAMES, SIZES: SIZES, TEXT_SAMPLE: TEXT_SAMPLE,
    state: uiState,
    inspect: function () {
      if (selLane) { var l = doc.lanes.filter(function (x) { return x.id === selLane; })[0]; if (l) return { kind: "lane", lane: l, idx: doc.lanes.indexOf(l), count: doc.lanes.length }; }
      if (selEdge) { var e = doc.edges.filter(function (x) { return x.id === selEdge; })[0]; if (e) return { kind: "edge", edge: e }; }
      var ns = sel.map(node).filter(Boolean);
      if (ns.length === 1 && ns[0].type === "legend") return { kind: "key", node: ns[0] };
      if (ns.length) return { kind: "nodes", nodes: ns };
      return { kind: "doc", doc: doc };
    },
    edit: edit,
    live: function (key, fn) { if (liveKey !== key) { _change(); liveKey = key; } fn(); render(); persist(); },
    undo: function () { undoIt(); }, redo: function () { redoIt(); },
    del: function () { if (sel.length || selEdge || selLane) del(); },
    dup: function () { if (sel.length) { copySel(); paste(30); } },
    arrange: function (k) { arrange(k); },
    connect: function (a, b) { edit(function () { addEdge(a, b); }); },
    addLane: function () { edit(function () { doc.lanes.push({ id: uid("l"), name: "Lane " + (doc.lanes.length + 1), h: 180 }); if (doc.lanes.length === 1) doc.dir = "LR"; }); },
    moveLane: function (l, d) { var i = doc.lanes.indexOf(l), j = i + d; if (j < 0 || j >= doc.lanes.length) return; edit(function () { doc.lanes.splice(i, 1); doc.lanes.splice(j, 0, l); }); },
    rename: function (v) { edit(function () { doc.name = String(v).trim() || "Untitled flowchart"; }); },
    tidy: function () { if (!doc.nodes.length) return; change(); tidy(); render(); fit(); persist(); },
    toggleGrid: function () { prefs.grid = !prefs.grid; savePrefs(); applyPrefs(); },
    toggleSnap: function () { prefs.snap = !prefs.snap; savePrefs(); applyPrefs(); toastMsg(prefs.snap ? "Snap to grid on." : "Snap to grid off: shapes move freely."); },
    zoom: function (f) { var r = svg.getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, f); },
    fit: function () { fit(); },
    exportAs: function (k) { doExport(k); },
    mermaid: function () { return mermaid(); },
    pickDoc: function (id) { if (!store.docs[id] || id === store.cur) return; closeEdit(true); store.docs[store.cur] = { updated: Date.now(), doc: doc }; store.cur = id; doc = store.docs[store.cur].doc; undo = []; redo = []; clearSel(); fit(); notify(); },
    newDoc: function () {
      closeEdit(true); store.docs[store.cur] = { updated: Date.now(), doc: doc };
      store.cur = "d" + Date.now(); doc = blank("Flowchart " + (Object.keys(store.docs).length + 1)); store.docs[store.cur] = { updated: Date.now(), doc: doc };
      undo = []; redo = []; clearSel(); view = { tx: 60, ty: 40, z: 1 }; render(); persist(); fillDocs();
    },
    copyDoc: function () {
      closeEdit(true); store.docs[store.cur] = { updated: Date.now(), doc: doc };
      var copy = JSON.parse(JSON.stringify(doc)); copy.name = (doc.name || "Untitled flowchart") + " (copy)"; delete copy.flowLink;
      store.cur = "d" + Date.now(); store.docs[store.cur] = { updated: Date.now(), doc: copy }; doc = copy; undo = []; redo = []; clearSel(); persist(); fillDocs(); fit();
    },
    deleteDoc: function () {
      clearTimeout(saveT); closeEdit(false);
      delete store.docs[store.cur];
      var ids = Object.keys(store.docs).sort(function (a, b) { return (store.docs[b].updated || 0) - (store.docs[a].updated || 0); });
      if (ids.length) store.cur = ids[0];
      else { store.cur = "d" + Date.now(); store.docs[store.cur] = { updated: Date.now(), doc: blank() }; }
      doc = store.docs[store.cur].doc;
      try { localStorage.setItem(STORE, JSON.stringify(store)); } catch (e) {}
      undo = []; redo = []; clearSel(); fillDocs(); fit();
    },
    fileText: function () { return JSON.stringify({ bitkFlow: 1, doc: doc }, null, 1); },
    fileName: function () { return (doc.name || "flowchart").replace(/[\\/:*?"<>|]+/g, "-") + ".flow.json"; },
    openText: function (t, n) { openText(t, n); },
    textStart: function () { return store.lastText || TEXT_SAMPLE; },
    fromText: function (t) {
      if (/^\s*\{/.test(t)) { openText(t, "Pasted JSON"); return ""; }
      var d; try { d = fromText(t); } catch (e) { return e.message; }
      if (!d.nodes.length) return "Write at least one step.";
      store.lastText = t;
      change(); d.name = doc.name; doc.nodes = d.nodes; doc.edges = d.edges; doc.lanes = d.lanes; doc.dir = d.lanes.length ? "LR" : "TB";
      clearSel(); tidy(); doc.nodes.forEach(function (n) { delete n.lane; });
      render(); fit(); persist(); return "";
    },
    empty: function () { return !doc.nodes.length; },
    projects: function () {
      var ps = readProjects(); if (!ps) return [];
      return Object.keys(ps.projects).map(function (k) { return ps.projects[k]; }).sort(function (a, b) { return (b.updated || "").localeCompare(a.updated || ""); })
        .map(function (p) { return { id: p.id, name: p.name, status: p.status || "", linked: (p.diagrams || []).some(function (d) { return d.flowId === store.cur; }) }; });
    },
    addToProject: function (pid) { return !!addToProject(pid); },
    openProject: function (pid) { var s2 = readProjects(); if (s2) { s2.cur = pid; localStorage.setItem(PSTORE, JSON.stringify(s2)); } },
    keyPanel: function (P, id) {
      if (P.contains(document.activeElement) && document.activeElement.tagName !== "BUTTON") return;
      var n = node(id); P.innerHTML = ""; if (n) keyProps(P, n);
    },
    destroy: function () { clearTimeout(saveT); if (uiT) cancelAnimationFrame(uiT); }
  };

  // Render mode: the Project Planner loads this page hidden and asks it to draw flowcharts.
  var RENDER = /[?&]render=1/.test(location.search);
  if (RENDER) {
    doc = blank();
    __on(window, "message", function (ev) {
      var m = ev.data; if (!m || m.type !== "bitk-flow-render") return;
      var out = { type: "bitk-flow-svg", id: m.id };
      try { doc = m.doc || blank(); doc.nodes = doc.nodes || []; doc.edges = doc.edges || []; doc.lanes = doc.lanes || []; fontFam = uiFont(); var sn = doc.nodes.length ? snapshot() : { svg: "", mermaid: "" }; out.svg = sn.svg; out.mermaid = sn.mermaid; }
      catch (err) { out.error = err.message; }
      (ev.source || parent).postMessage(out, "*");
    });
    parent.postMessage({ type: "bitk-flow-ready" }, "*");
    return api;
  }

  // handoff from the home page (.flow.json dropped there)
  var hand = window.BITK && BITK.take();
  load();
  if (!localStorage.getItem(STORE)) { try { localStorage.setItem(STORE, JSON.stringify(store)); } catch (e) {} }
  if (hand && hand.tool === "flow" && hand.files && hand.files[0]) openText(hand.files[0].text, hand.files[0].name);
  fillDocs(); render();
  requestAnimationFrame(function () { fontFam = uiFont(); fit(); });
  window.__fc = api.__fc = { get doc() { return doc; }, fromText: fromText, mermaid: mermaid, tidy: tidy, render: render, sel: function () { return sel; } };
  return api;
}
