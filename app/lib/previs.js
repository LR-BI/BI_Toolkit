// Previs: quick screen mock-ups ("pre-visualisations") built from parts, in the toolkit's own flat look or a plain wireframe.
// A board holds labelled screens. Each screen has a top strip and 1-3 columns of parts.
// Renders a self-contained HTML page (no scripts, no outside requests). Also: an AI prompt,
// a sealed viewer for any HTML previs, and an IndexedDB store for big HTML files.
/* eslint-disable */

// ---------- parts ----------
// Each field: [key, label, kind ('text' | 'lines' | 'num'), placeholder/hint]
export var PARTS = {
  header: { name: "App header", fields: [["app", "App name", "text", "Ontrack"], ["crumbs", "Where you are", "text", "Rooms › Book a room"], ["user", "Right side", "text", "Signed in as [STAFF NAME]"]],
    make: function () { return { app: "Ontrack", crumbs: "Area › Page", user: "Signed in as [STAFF NAME]" }; } },
  title: { name: "Page title", fields: [["text", "Title", "text", "Book a room"], ["sub", "Line under it", "text", "What this page is for"]],
    make: function () { return { text: "Page title", sub: "One line on what this page is for." }; } },
  steps: { name: "Steps", fields: [["items", "Steps (one per line)", "lines", "Choose\nDetails\nSubmit"], ["current", "Current step (number)", "num", "2"]],
    make: function () { return { items: "Choose\nDetails\nCheck\nSubmit", current: 2 }; } },
  tabs: { name: "Tabs", fields: [["items", "Tabs (one per line)", "lines", "Pending\nApproved\nAll"], ["current", "Selected tab (number)", "num", "1"]],
    make: function () { return { items: "Pending\nApproved\nAll", current: 1 }; } },
  calendar: { name: "Calendar", fields: [["month", "Month", "text", "January 2027"], ["start", "First day falls on (1 = Mon … 7 = Sun)", "num", "5"], ["days", "Days in month", "num", "31"], ["selected", "Selected day", "num", "7"], ["range", "Shaded range (from-to)", "text", "6-12"], ["dots", "Days with a bar (day:count, …)", "text", "5:2, 6:4, 7:1"], ["note", "Note under it", "text", "Bars show bookings that day."]],
    make: function () { return { month: "January 2027", start: 5, days: 31, selected: 7, range: "6-12", dots: "5:2, 6:4, 7:4, 8:4, 11:4, 12:4, 13:3, 14:2", note: "Bars show bookings that day. Shaded days are inside the window." }; } },
  table: { name: "Table", fields: [["heading", "Heading", "text", "Rooms"], ["filters", "Filters above it (Label: value, one per line)", "lines", "Site: All sites\nSize: Any"], ["columns", "Columns (comma between)", "text", "Pick, Room, Seats, Free"], ["rows", "Rows (one per line, | between cells; [x] / [ ] = tick box, ! at the start of a cell = highlight)", "lines", "[x] | Room G12 | 30 | !Yes"], ["note", "Note under it", "text", ""]],
    make: function () { return { heading: "Learners", filters: "", columns: "Book, Name, Group, Status", rows: "[x] | Learner One | CP2A | !Needs check\n[x] | Learner Two | CP2A | OK\n[ ] | Learner Three | CP2B | OK", note: "" }; } },
  form: { name: "Form", fields: [["heading", "Heading", "text", "Details"], ["fields", "Fields (Label: value, one per line). Start the value with [select], [area], [date], [toggle] A | *B, [check] or [readonly]", "lines", "Room: Room G12\nLayout: [toggle] Rows | *Groups"]],
    make: function () { return { heading: "Details", fields: "Name: \nType: [toggle] *Written | Online\nWhen: [date] Thu 7 Jan\nNotes: [area] Anything the team should know" }; } },
  buttons: { name: "Buttons", fields: [["items", "Buttons (one per line; * = main button, - = quiet)", "lines", "*Send request\n-Cancel"], ["full", "Full width (1 = yes)", "num", "0"]],
    make: function () { return { items: "*Save\n-Cancel", full: 0 }; } },
  card: { name: "Info card", fields: [["kicker", "Small label", "text", "SELECTED ROOM"], ["heading", "Heading", "text", "Room G12"], ["sub", "Line under it", "text", "Main site · ground floor"], ["pairs", "Details (Label: value, one per line)", "lines", "Seats: 30\nScreen: Yes"], ["note", "Small note", "text", "From the rooms list"], ["accent", "Outline it (1 = yes)", "num", "1"]],
    make: function () { return { kicker: "SELECTED", heading: "Item name", sub: "", pairs: "Code: ABC123\nDuration: 1 hour", note: "", accent: 1 }; } },
  stats: { name: "Number tiles", fields: [["items", "Tiles (Label: value, one per line)", "lines", "Requests: 12\nWaiting: 3\nApproved: 9"]],
    make: function () { return { items: "Requests: 12\nWaiting: 3\nApproved: 9" }; } },
  list: { name: "List", fields: [["heading", "Heading", "text", "Requests"], ["items", "Items (one per line; | then a badge; ! before the badge = highlight)", "lines", "Room G12 · 7 Jan | !Waiting"]],
    make: function () { return { heading: "Items", items: "First item | New\nSecond item | !Waiting\nThird item" }; } },
  note: { name: "Note", fields: [["text", "Text", "lines", "Only rooms free for the whole slot are shown."], ["kind", "Kind: info, ok, warn or plain", "text", "info"]],
    make: function () { return { text: "A note about how this works.", kind: "info" }; } },
  box: { name: "Placeholder box", fields: [["text", "Label", "text", "Chart goes here"], ["height", "Height in pixels", "num", "160"]],
    make: function () { return { text: "Something goes here", height: 160 }; } }
};
export var LAYOUTS = [["1", "One column"], ["1:1", "Two equal"], ["1:2", "Narrow + wide"], ["2:1", "Wide + narrow"], ["1:2:1", "Three: narrow, wide, narrow"], ["1:1:1", "Three equal"]];
export function areasFor(layout) { var n = String(layout || "1").split(":").length, a = [["top", "Top strip"]]; for (var i = 1; i <= n; i++) a.push([String(i), n === 1 ? "Main" : "Column " + i]); return a; }

var seq = 0;
export function uid(p) { return (p || "x") + Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 5); }
export function newPart(type, area) { return Object.assign({ id: uid("b"), type: type, area: area || "1" }, PARTS[type].make()); }
export function newScreen(name) {
  return { id: uid("s"), name: name || "New screen", layout: "1:2", notes: "",
    blocks: [newPart("header", "top"), newPart("title", "top"), newPart("card", "1"), newPart("form", "2"), newPart("buttons", "2")] };
}
export function newBoard(title) { return { title: title || "New previs", look: "toolkit", palette: "aurora", about: "", screens: [newScreen("Screen 1")] }; }

// ---------- drawing ----------
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function lines(s) { return String(s || "").split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean); }
function pairs(s) { return lines(s).map(function (l) { var i = l.indexOf(":"); return i < 0 ? [l, ""] : [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }); }
function hi(c) { c = String(c); return c[0] === "!" ? '<span class="hl">' + esc(c.slice(1)) + "</span>" : esc(c); }
function cell(c) {
  c = String(c).trim();
  if (/^\[x\]$/i.test(c)) return '<span class="tick on" aria-label="ticked"></span>';
  if (/^\[ \]$/.test(c)) return '<span class="tick" aria-label="not ticked"></span>';
  var m = /^(.*?)\s*\/\/\s*(.+)$/.exec(c); // "Name // 1234" = two lines
  if (m) return '<b>' + hi(m[1]) + '</b><small>' + esc(m[2]) + "</small>";
  return hi(c);
}

var DRAW = {
  header: function (b) { return '<div class="p-head"><span class="logo">' + esc((b.app || "A").trim().charAt(0).toUpperCase()) + '</span><b>' + esc(b.app) + '</b><span class="crumbs">' + esc(b.crumbs) + '</span><span class="sp"></span><span class="user">' + esc(b.user) + "</span></div>"; },
  title: function (b) { return '<div class="p-title"><h1>' + esc(b.text) + "</h1>" + (b.sub ? "<p>" + esc(b.sub) + "</p>" : "") + "</div>"; },
  steps: function (b) { var c = +b.current || 1; return '<div class="p-steps">' + lines(b.items).map(function (s, i) { return '<span class="st' + (i + 1 < c ? " done" : i + 1 === c ? " now" : "") + '">' + (i + 1) + " " + esc(s) + (i + 1 < c ? " ✓" : "") + "</span>"; }).join("") + "</div>"; },
  tabs: function (b) { var c = +b.current || 1; return '<div class="p-tabs">' + lines(b.items).map(function (s, i) { return '<span class="' + (i + 1 === c ? "on" : "") + '">' + esc(s) + "</span>"; }).join("") + "</div>"; },
  calendar: function (b) {
    var start = Math.min(7, Math.max(1, +b.start || 1)), days = Math.min(31, Math.max(28, +b.days || 31)), sel = +b.selected || 0, dots = {};
    String(b.dots || "").split(",").forEach(function (x) { var m = /(\d+)\s*:\s*(\d+)/.exec(x); if (m) dots[+m[1]] = Math.min(6, +m[2]); });
    var rg = /(\d+)\s*-\s*(\d+)/.exec(b.range || ""), lo = rg ? +rg[1] : 0, hi2 = rg ? +rg[2] : -1, cells = "";
    for (var i = 1; i < start; i++) cells += "<i></i>";
    for (var d = 1; d <= days; d++) cells += '<i class="d' + (d === sel ? " sel" : d >= lo && d <= hi2 ? " rng" : "") + '">' + d + (dots[d] ? '<em style="width:' + (dots[d] * 5) + 'px" title="' + dots[d] + '"></em>' : "") + "</i>";
    return '<div class="p-panel p-cal"><div class="calhd"><span class="nav">‹</span><b>' + esc(b.month) + '</b><span class="nav">›</span></div><div class="grid">' +
      ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(function (x) { return "<u>" + x + "</u>"; }).join("") + cells + "</div>" + (b.note ? '<p class="small">' + esc(b.note) + "</p>" : "") + "</div>";
  },
  table: function (b) {
    var cols = String(b.columns || "").split(",").map(function (c) { return c.trim(); }).filter(Boolean);
    var f = pairs(b.filters);
    return '<div class="p-panel p-table"><div class="thd">' + (b.heading ? "<h2>" + esc(b.heading) + "</h2>" : "") + '<span class="sp"></span>' +
      f.map(function (x) { return '<label class="fl"><span>' + esc(x[0]) + '</span><span class="in sel">' + esc(x[1]) + "</span></label>"; }).join("") + "</div>" +
      '<div class="tw"><table><thead><tr>' + cols.map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      lines(b.rows).map(function (r) { var cs = r.split("|"); return "<tr>" + cs.map(function (c) { return "<td>" + cell(c) + "</td>"; }).join("") + "</tr>"; }).join("") +
      "</tbody></table></div>" + (b.note ? '<p class="small">' + esc(b.note) + "</p>" : "") + "</div>";
  },
  form: function (b) {
    return '<div class="p-panel p-form">' + (b.heading ? "<h2>" + esc(b.heading) + "</h2>" : "") + pairs(b.fields).map(function (x) {
      var lab = x[0], v = x[1], m = /^\[(select|area|date|toggle|check|readonly)\]\s*(.*)$/i.exec(v), k = m ? m[1].toLowerCase() : "text", val = m ? m[2] : v, inner;
      if (k === "toggle") inner = '<span class="tog">' + val.split("|").map(function (o) { o = o.trim(); return '<span class="' + (o[0] === "*" ? "on" : "") + '">' + esc(o.replace(/^\*/, "")) + "</span>"; }).join("") + "</span>";
      else if (k === "check") return '<label class="chk"><span class="tick' + (/^(yes|y|1|x|on|true)$/i.test(val) ? " on" : "") + '"></span>' + esc(lab) + "</label>";
      else if (k === "area") inner = '<span class="in area">' + esc(val) + "</span>";
      else inner = '<span class="in' + (k === "select" ? " sel" : k === "date" ? " date" : k === "readonly" ? " ro" : "") + '">' + esc(val) + "</span>";
      return '<label class="fld"><span>' + esc(lab) + "</span>" + inner + "</label>";
    }).join("") + "</div>";
  },
  buttons: function (b) { return '<div class="p-btns' + (+b.full ? " full" : "") + '">' + lines(b.items).map(function (x) { var k = x[0] === "*" ? "main" : x[0] === "-" ? "quiet" : ""; return '<span class="btn ' + k + '">' + esc(x.replace(/^[*-]/, "").trim()) + "</span>"; }).join("") + "</div>"; },
  card: function (b) {
    return '<div class="p-panel p-card' + (+b.accent ? " accent" : "") + '">' + (b.kicker ? '<span class="kick">' + esc(b.kicker) + "</span>" : "") + (b.heading ? "<h2>" + esc(b.heading) + "</h2>" : "") + (b.sub ? '<p class="muted">' + esc(b.sub) + "</p>" : "") +
      '<dl>' + pairs(b.pairs).map(function (x) { return "<div><dt>" + esc(x[0]) + "</dt><dd>" + hi(x[1]) + "</dd></div>"; }).join("") + "</dl>" + (b.note ? '<p class="small">' + esc(b.note) + "</p>" : "") + "</div>";
  },
  stats: function (b) { return '<div class="p-stats">' + pairs(b.items).map(function (x) { return '<div class="p-panel"><span>' + esc(x[0]) + "</span><b>" + hi(x[1]) + "</b></div>"; }).join("") + "</div>"; },
  list: function (b) {
    return '<div class="p-panel p-list">' + (b.heading ? "<h2>" + esc(b.heading) + "</h2>" : "") + "<ul>" + lines(b.items).map(function (l) {
      var p = l.split("|"), badge = (p[1] || "").trim();
      return '<li><span class="lt">' + cell(p[0]) + "</span>" + (badge ? '<span class="badge' + (badge[0] === "!" ? " hl" : "") + '">' + esc(badge.replace(/^!/, "")) + "</span>" : "") + "</li>";
    }).join("") + "</ul></div>";
  },
  note: function (b) { return '<div class="p-note ' + esc(/^(ok|warn|plain)$/.test(b.kind) ? b.kind : "info") + '">' + lines(b.text).map(esc).join("<br>") + "</div>"; },
  box: function (b) { return '<div class="p-box" style="height:' + Math.max(40, Math.min(900, +b.height || 160)) + 'px">' + esc(b.text) + "</div>"; }
};
export function drawPart(b) { var f = DRAW[b.type]; return f ? '<div class="part" data-part="' + esc(b.id) + '">' + f(b) + "</div>" : ""; }
export function drawScreen(s, opt) {
  opt = opt || {};
  var cols = String(s.layout || "1").split(":").map(function (x) { return +x || 1; });
  var top = s.blocks.filter(function (b) { return b.area === "top"; }).map(drawPart).join("");
  var colHtml = cols.map(function (w, i) {
    var mine = s.blocks.filter(function (b) { return String(b.area) === String(i + 1) || (+b.area > cols.length && i === cols.length - 1); });
    return '<div class="col">' + mine.map(drawPart).join("") + "</div>";
  }).join("");
  var hasTop = s.blocks.some(function (b) { return b.area === "top" && b.type === "header"; });
  return '<div class="screen' + (hasTop ? " has-head" : "") + '" data-screen="' + esc(s.id) + '">' + top + '<div class="cols" style="grid-template-columns:' + cols.map(function (w) { return "minmax(0," + w + "fr)"; }).join(" ") + '">' + colHtml + "</div></div>";
}

// ---------- styles ----------
var BASE = "*{box-sizing:border-box}body{margin:0}.pv{font:14px/1.45 system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;padding:28px 32px 40px}" +
  ".pv>header h1{font-size:22px;margin:0 0 4px}.pv>header p{margin:0 0 18px;max-width:900px}" +
  ".frame{margin:0 0 34px}.frame>.lbl{font-size:12.5px;margin:0 0 8px}.frame>.notes{margin:10px 0 0;padding:10px 14px;font-size:13px;max-width:1000px;border-left:4px solid}" +
  ".screen{min-height:420px;padding:0 26px 26px}.screen.has-head{padding-top:0}.screen:not(.has-head){padding-top:22px}" +
  ".cols{display:grid;gap:16px;align-items:start}.col{display:flex;flex-direction:column;gap:16px;min-width:0}.part{min-width:0}" +
  ".screen>.part{margin-bottom:14px}.p-head{display:flex;align-items:center;gap:10px;margin:0 -26px 22px;padding:12px 26px}.p-head .logo{width:26px;height:26px;display:grid;place-items:center;font-weight:700;font-size:13px}" +
  ".p-head .crumbs{opacity:.8}.sp{flex:1}.p-head .user{font-size:13px}.p-title h1{font-size:26px;margin:0}.p-title p{margin:4px 0 0}" +
  ".p-steps,.p-tabs{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}.p-steps .st{padding:4px 12px;font-size:13px}.p-tabs{justify-content:flex-start;gap:0}.p-tabs span{padding:8px 16px;font-size:13.5px}" +
  ".p-panel{padding:14px 16px}.p-panel h2{font-size:15px;margin:0 0 10px}.small{font-size:12px;margin:10px 0 0}" +
  ".p-cal .calhd{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}.p-cal .nav{width:30px;height:26px;display:grid;place-items:center}" +
  ".p-cal .grid{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center}.p-cal u{text-decoration:none;font-size:11.5px}.p-cal i{font-style:normal;min-height:38px;padding-top:6px;font-size:13px;position:relative}.p-cal i em{display:block;height:3px;margin:3px auto 0;max-width:80%}" +
  ".p-table .thd{display:flex;align-items:flex-end;gap:10px;margin-bottom:10px;flex-wrap:wrap}.p-table .thd h2{margin:0}.fl{display:flex;flex-direction:column;gap:3px;font-size:12px}.tw{overflow:hidden}" +
  "table{width:100%;border-collapse:collapse;font-size:13px}th{text-align:left;font-size:12px;padding:8px 10px}td{padding:8px 10px;vertical-align:top}td b{display:block}td small{display:block;font-size:11.5px}" +
  ".tick{display:inline-block;width:17px;height:17px;vertical-align:middle;position:relative}.tick.on::after{content:'✓';position:absolute;inset:0;display:grid;place-items:center;font-size:12px;font-weight:700}" +
  ".fld{display:flex;flex-direction:column;gap:4px;margin-bottom:10px;font-size:12.5px}.in{display:block;min-height:34px;padding:7px 10px;font-size:13px}.in.area{min-height:60px}.in.sel::after{content:'⌄';float:right}.in.date::after{content:'▦';float:right;opacity:.6}" +
  ".tog{display:flex;gap:6px}.tog span{flex:1;text-align:center;padding:8px;font-weight:600;font-size:13.5px}.chk{display:flex;gap:8px;align-items:center;margin-bottom:10px;font-size:13px}" +
  ".p-btns{display:flex;gap:8px;flex-wrap:wrap}.p-btns.full .btn{flex:1}.btn{display:inline-block;padding:10px 18px;font-weight:600;font-size:13.5px;text-align:center}" +
  ".p-card .kick{display:block;font-size:11px;font-weight:700;letter-spacing:.06em;margin-bottom:4px}.p-card h2{margin:0 0 4px;font-size:16px}.p-card .muted{margin:0 0 10px}.p-card dl{display:grid;grid-template-columns:1fr 1fr;gap:8px 14px;margin:0}.p-card dt{font-size:11.5px}.p-card dd{margin:0}" +
  ".p-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px}.p-stats>div>span{display:block;font-size:12px}.p-stats b{font-size:24px}" +
  ".p-list ul{list-style:none;margin:0;padding:0}.p-list li{display:flex;justify-content:space-between;gap:10px;padding:9px 0;align-items:center}.p-list .lt{min-width:0}.p-list .lt b,.p-list .lt small{display:block}.p-list .lt small{font-size:12px;opacity:.75}.badge{font-size:11.5px;padding:2px 8px;white-space:nowrap}" +
  ".p-note{padding:10px 14px;font-size:13px}.p-box{display:grid;place-items:center;font-size:13px}";
var LOOKS = {
  // The toolkit's own look: flat, square, thin rules, small labelled strips; colours from the chosen scheme (see PALETTES)
  toolkit: "body{background:var(--page)}.pv{color:var(--ink)}.frame>.lbl{color:var(--mute);text-transform:uppercase;letter-spacing:.08em;font-size:11px;font-weight:700}.frame>.notes{background:#fff;border-color:var(--a);color:var(--ink)}" +
    ".screen{background:#fff;color:var(--ink);border:1px solid var(--rule)}.p-head{background:var(--deep);color:#fff}.p-head .logo{border:1.5px solid #fff;color:#fff}.p-head .crumbs{opacity:.85}.p-head .user{color:#fff;opacity:.85}" +
    ".p-title h1{font-weight:650;letter-spacing:-.01em}.p-title p{color:var(--mute)}" +
    ".p-steps{gap:0;border:1px solid var(--rule);width:fit-content;margin-left:auto}.p-steps .st{padding:6px 14px;border-left:1px solid var(--rule);color:var(--mute);background:#fff}.p-steps .st:first-child{border-left:0}.p-steps .st.done{color:var(--tt);background:var(--tint)}.p-steps .st.now{background:var(--a);color:#fff;font-weight:600}" +
    ".p-tabs{gap:0;border:1px solid var(--rule)}.p-tabs span{flex:1;text-align:center;border-left:1px solid var(--rule);color:var(--ink);background:#fff}.p-tabs span:first-child{border-left:0}.p-tabs span.on{background:var(--a);color:#fff;font-weight:600}" +
    ".p-panel{background:#fff;border:1px solid var(--rule);padding:0 0 14px}.p-panel>h2,.p-table .thd{margin:0 0 12px;padding:8px 16px;background:var(--tint);color:var(--tt);font-size:11.5px;text-transform:uppercase;letter-spacing:.08em;border-bottom:1px solid var(--rule)}" +
    ".p-panel>*:not(h2):not(.thd):not(.tw):not(ul){margin-left:16px;margin-right:16px}.p-table .thd h2{margin:0;font-size:11.5px;color:var(--tt)}.p-table .fl{text-transform:none;letter-spacing:0;font-size:11.5px;color:var(--tt)}" +
    ".p-panel:not(.p-table):not(.p-list)>:first-child:not(h2){margin-top:14px}.small,.muted,.p-card dt,.fl,.fld{color:var(--mute)}" +
    ".p-cal .calhd{margin-top:14px}.p-cal .nav{border:1px solid var(--rule);color:var(--ink)}.p-cal u{color:var(--mute)}.p-cal i.d{border:1px solid var(--rule)}.p-cal i.rng{background:var(--tint);color:var(--tt)}.p-cal i.sel{background:var(--a);color:#fff;font-weight:700;border-color:var(--a)}.p-cal i em{background:var(--hl)}.p-cal i.sel em{background:#fff}" +
    ".tw{border-top:1px solid var(--rule);border-bottom:1px solid var(--rule);margin:0}th{background:#fff;color:var(--mute);font-size:11px;text-transform:uppercase;letter-spacing:.06em;border-bottom:1px solid var(--rule)}td{border-top:1px solid var(--rule)}tr:first-child td{border-top:0}td small{color:var(--mute)}.hl{color:var(--hl);font-weight:650}" +
    ".tick{border:1.5px solid var(--a)}.tick.on{background:var(--a)}.tick.on::after{color:#fff}" +
    ".in{background:#fff;border:0;border-bottom:1.5px solid var(--rule2);color:var(--ink);padding-left:2px}.in.ro{color:var(--mute)}.tog{gap:0;border:1px solid var(--rule)}.tog span{border-left:1px solid var(--rule);color:var(--ink)}.tog span:first-child{border-left:0}.tog span.on{background:var(--a);color:#fff}" +
    ".btn{background:var(--tint);color:var(--tt)}.btn.main{background:var(--a);color:#fff}.btn.quiet{background:none;color:var(--a);text-decoration:underline;padding-left:6px;padding-right:6px}" +
    ".p-card .kick{color:var(--a)}.p-card.accent{border-left:4px solid var(--a)}.p-card .kick{margin:14px 16px 2px}.p-card>h2{background:none;border:0;padding:0;margin:0 16px 4px;text-transform:none;letter-spacing:0;font-size:16px;color:var(--ink)}.p-card>h2:first-child{margin-top:14px}.p-card dl{margin:0 16px}" +
    ".p-stats>div{padding:12px 16px;border-left:4px solid var(--a)}.p-stats>div>span{text-transform:uppercase;letter-spacing:.06em;font-size:11px;color:var(--mute)}.p-stats b{font-size:26px;font-weight:650;color:var(--ink)}" +
    ".p-list ul{margin:0 16px}.p-list li{border-top:1px solid var(--rule)}.p-list li:first-child{border-top:0}.badge{background:var(--tint);color:var(--tt);text-transform:uppercase;font-size:10.5px;letter-spacing:.05em}.badge.hl{background:var(--hl);color:#fff}" +
    ".p-note{background:var(--tint);color:var(--tt);border-left:4px solid var(--a)}.p-note.ok{border-left-color:#2f6b2f}.p-note.warn{background:#fff4e5;color:#6b3a06;border-left-color:var(--hl)}.p-note.plain{background:none;border:0;padding:0;color:var(--mute)}" +
    ".p-box{border:1px dashed var(--rule2);color:var(--mute);background:var(--page)}",
  wire: "body{background:#fafafa}.pv{color:#222}.frame>.lbl{color:#666}.frame>.notes{background:#fff;border-color:#999;color:#333}" +
    ".screen{background:#fff;color:#222;border:2px solid #333}.p-head{border-bottom:2px solid #333;background:#eee}.p-head .logo{border:2px solid #333;border-radius:50%}.p-head .user,.p-title p{color:#555}" +
    ".p-steps .st{border:1.5px solid #555;border-radius:999px;color:#444}.p-steps .st.done{background:#ddd}.p-steps .st.now{background:#333;color:#fff;border-color:#333}" +
    ".p-tabs{border-bottom:2px solid #333}.p-tabs span{color:#555}.p-tabs span.on{color:#000;font-weight:700;box-shadow:inset 0 -3px 0 #333}" +
    ".p-panel{background:#fff;border:1.5px solid #555;border-radius:4px}.small,.muted,.p-card dt,.fl,.fld{color:#555}" +
    ".p-cal .nav{border:1.5px solid #555;border-radius:4px}.p-cal u{color:#666}.p-cal i.d{border:1px solid #ccc}.p-cal i.rng{background:#e6e6e6}.p-cal i.sel{background:#333;color:#fff}.p-cal i em{color:#333}" +
    ".tw{border:1.5px solid #555}th{background:#eee;color:#222;border-bottom:1.5px solid #555}td{border-top:1px solid #ccc}td small{color:#666}.hl{font-weight:700;text-decoration:underline}" +
    ".tick{border:1.5px solid #333}.tick.on::after{color:#000}.in{background:#fff;border:1.5px solid #777;border-radius:3px;color:#333}.in.ro{background:#eee}.tog span{border:1.5px solid #555;border-radius:3px}.tog span.on{background:#333;color:#fff}" +
    ".btn{border:1.5px solid #333;border-radius:3px;background:#fff;color:#222}.btn.main{background:#333;color:#fff}.btn.quiet{border-style:dashed;color:#555}" +
    ".p-card.accent{border-width:2.5px}.p-card .kick{color:#555}.p-list li{border-top:1px solid #ccc}.p-list li:first-child{border-top:0}.badge{border:1px solid #777;border-radius:999px}.badge.hl{background:#333;color:#fff}" +
    ".p-note{border:1.5px dashed #777;background:#f6f6f6;color:#333}.p-note.warn{border-style:solid;background:#eee}.p-note.plain{border:0;background:none;padding:0;color:#555}" +
    ".p-box{border:2px dashed #888;color:#666;background:repeating-linear-gradient(45deg,#fff,#fff 10px,#f3f3f3 10px,#f3f3f3 20px)}"
};
// Colour schemes for the toolkit look (the same four as the site's themes)
export var PALETTES = {
  aurora: { name: "Aurora", a: "#522fb6", deep: "#2e176d", tint: "#efebfb", tt: "#2e176d" },
  antarctica: { name: "Antarctica", a: "#1d5d64", deep: "#12393d", tint: "#e3eff0", tt: "#12393d" },
  galapagos: { name: "Galápagos", a: "#a3000a", deep: "#5c0010", tint: "#fbe7de", tt: "#5c0010" },
  aotearoa: { name: "Aotearoa", a: "#2f5700", deep: "#1f3a00", tint: "#e9efdf", tt: "#1f3a00" }
};
export function lookOf(board) { return board && board.look === "wire" ? "wire" : "toolkit"; }
export function css(look, palette) {
  var P = PALETTES[palette] || PALETTES.aurora;
  var vars = ":root{--a:" + P.a + ";--deep:" + P.deep + ";--tint:" + P.tint + ";--tt:" + P.tt + ";--ink:#1d1b24;--mute:#5d5a69;--rule:#dcd9e3;--rule2:#9a96a8;--page:#f5f4f7;--hl:#9a4a06}";
  return vars + BASE + (look === "wire" ? LOOKS.wire : LOOKS.toolkit);
}
// One screen (or the whole board) as a self-contained page
export function boardHtml(board, opt) {
  opt = opt || {};
  var screens = opt.only ? board.screens.filter(function (s) { return s.id === opt.only; }) : board.screens;
  var body = (opt.only ? "" : "<header><h1>" + esc(board.title) + "</h1>" + (board.about ? "<p>" + lines(board.about).map(esc).join("<br>") + "</p>" : "") + "</header>") +
    screens.map(function (s) {
      return '<section class="frame"><div class="lbl">' + esc(s.name) + "</div>" + drawScreen(s) + (s.notes ? '<div class="notes">' + lines(s.notes).map(esc).join("<br>") + "</div>" : "") + "</section>";
    }).join("");
  return "<!DOCTYPE html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"generator\" content=\"BI Toolkit Previs Builder\"><title>" + esc(board.title) + "</title><style>" + css(lookOf(board), board.palette) + "</style></head><body><div class=\"pv\">" + body + "</div></body></html>";
}

// ---------- AI prompt ----------
export function aiPrompt(board, extra) {
  var L = [];
  L.push("Make a screen mock-up (\"previs\") for me as ONE self-contained HTML file.", "");
  L.push("Rules:", "- One file: all CSS inline in a <style> tag. No external fonts, images, scripts, CDNs or network requests of any kind (the file is opened in a sealed viewer that blocks them).",
    "- Use made-up example data only (fake names like Jordan Lee, IDs like 10001234). No real people, real student data or real server names.",
    "- Lay it out as a board: each screen in its own frame with a small label above it, stacked down the page, about 1400px wide.",
    "- Mock-up only: it doesn't need to work. Show realistic states (selected rows, a highlighted day, a filled form).",
    board.look === "wire" ? "- Style: plain grey wireframe (white boxes, dark outlines, no colour), so people focus on layout." :
      "- Style: clean and flat. Light grey page, white panels with thin grey borders and square corners (no rounded corners, no shadows, no gradients). Each panel has a small uppercase label on a pale tinted strip. Header bar in " + (PALETTES[board.palette] || PALETTES.aurora).deep + " with white text; accent " + (PALETTES[board.palette] || PALETTES.aurora).a + " for the selected item, ticks and the main button; steps and tabs as joined-up boxes, not pills. System fonts only.",
    "- Reply with only the HTML file, nothing before or after it.", "");
  L.push("Board: " + board.title);
  if (board.about) L.push("What it's for: " + board.about.replace(/\n+/g, " "));
  if (extra) L.push("", "Project context:", extra);
  L.push("", "Screens (a rough first draft made with blocks; improve on it, keep the intent):");
  board.screens.forEach(function (s, i) {
    L.push("", (i + 1) + ". " + s.name + " (layout: top strip, then columns " + s.layout + ")");
    if (s.notes) L.push("   Notes: " + s.notes.replace(/\n+/g, " "));
    s.blocks.forEach(function (b) {
      var P = PARTS[b.type]; if (!P) return;
      var bits = P.fields.map(function (f) { var v = b[f[0]]; if (v === "" || v == null || v === 0) return ""; return f[0] + "=" + String(v).replace(/\n/g, " / "); }).filter(Boolean);
      L.push("   - " + P.name + " in " + (b.area === "top" ? "top strip" : "column " + b.area) + (bits.length ? ": " + bits.join("; ") : ""));
    });
  });
  return L.join("\n");
}
// Pull the HTML out of an AI reply (it may be wrapped in ``` fences or have chat around it)
export function htmlFromReply(text) {
  var t = String(text || "").trim(), m = /```(?:html)?\s*\n([\s\S]*?)```/i.exec(t);
  if (m) t = m[1].trim();
  var a = t.search(/<!doctype html|<html[\s>]/i); if (a > 0) t = t.slice(a);
  var z = t.toLowerCase().lastIndexOf("</html>"); if (z > 0) t = t.slice(0, z + 7);
  return /<(html|body|div|section|style)[\s>]/i.test(t) ? t : "";
}
export function titleFromHtml(html, fallback) { var m = /<title[^>]*>([^<]{1,120})<\/title>/i.exec(html || ""); return (m && m[1].trim()) || fallback || "Previs"; }

// ---------- sealed viewing ----------
// Any previs HTML (ours, an upload, an AI reply) is shown in an iframe with sandbox="allow-scripts" (no same-origin:
// it can't read this site's storage, tokens or page) plus a Content Security Policy that blocks every network request.
var CSP = "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob: data:; style-src 'unsafe-inline' blob: data:; img-src data: blob:; font-src data: blob:; media-src data: blob:; connect-src data: blob:; frame-src blob: data: about:; worker-src blob: data:; form-action 'none'; base-uri 'none'";
export function sealed(html) {
  var meta = '<meta http-equiv="Content-Security-Policy" content="' + CSP + '">';
  var s = String(html || "");
  if (/<head[^>]*>/i.test(s)) return s.replace(/<head[^>]*>/i, function (m) { return m + meta; });
  if (/<html[^>]*>/i.test(s)) return s.replace(/<html[^>]*>/i, function (m) { return m + "<head>" + meta + "</head>"; });
  return "<!DOCTYPE html><html><head>" + meta + "</head><body>" + s + "</body></html>";
}
export var SANDBOX = "allow-scripts";

// ---------- big HTML kept in IndexedDB (localStorage is too small) ----------
function db() {
  return new Promise(function (res, rej) {
    try {
      // v1: "html" (previs files). v2 adds "blob" (project images, e.g. screenshots)
      var rq = indexedDB.open("bitk-previs", 2);
      rq.onupgradeneeded = function () { var d = rq.result; if (!d.objectStoreNames.contains("html")) d.createObjectStore("html"); if (!d.objectStoreNames.contains("blob")) d.createObjectStore("blob"); };
      rq.onsuccess = function () { res(rq.result); }; rq.onerror = function () { rej(rq.error); };
    } catch (e) { rej(e); }
  });
}
export function putHtml(key, html) { return db().then(function (d) { return new Promise(function (res, rej) { var tx = d.transaction("html", "readwrite"); tx.objectStore("html").put(html, key); tx.oncomplete = function () { res(true); }; tx.onerror = function () { rej(tx.error); }; }); }); }
export function getHtml(key) { return db().then(function (d) { return new Promise(function (res) { var r = d.transaction("html").objectStore("html").get(key); r.onsuccess = function () { res(r.result || null); }; r.onerror = function () { res(null); }; }); }).catch(function () { return null; }); }
function put(store, key, v) { return db().then(function (d) { return new Promise(function (res, rej) { var tx = d.transaction(store, "readwrite"); tx.objectStore(store).put(v, key); tx.oncomplete = function () { res(true); }; tx.onerror = function () { rej(tx.error); }; }); }); }
function get(store, key) { return db().then(function (d) { return new Promise(function (res) { var r = d.transaction(store).objectStore(store).get(key); r.onsuccess = function () { res(r.result || null); }; r.onerror = function () { res(null); }; }); }).catch(function () { return null; }); }
function del(store, key) { return db().then(function (d) { return new Promise(function (res) { var tx = d.transaction(store, "readwrite"); tx.objectStore(store).delete(key); tx.oncomplete = function () { res(true); }; tx.onerror = function () { res(false); }; }); }).catch(function () { return false; }); }
// Images (Blobs) for the Project Planner's Images tab
export function putBlob(key, blob) { return put("blob", key, blob); }
export function getBlob(key) { return get("blob", key); }
export function delBlob(key) { return del("blob", key); }
export function delHtml(key) { return db().then(function (d) { return new Promise(function (res) { var tx = d.transaction("html", "readwrite"); tx.objectStore("html").delete(key); tx.oncomplete = function () { res(true); }; tx.onerror = function () { res(false); }; }); }).catch(function () { return false; }); }

// ---------- builder storage + Project Planner link ----------
export var STORE = "bitk.previs.v1", PSTORE = "bitk.projects.v1";
export function readStore() { try { var s = JSON.parse(localStorage.getItem(STORE) || "null"); if (s && s.boards) return s; } catch (e) {} return { cur: null, boards: {} }; }
export function writeStore(s) { try { localStorage.setItem(STORE, JSON.stringify(s)); return true; } catch (e) { return false; } }
export function readProjects() { try { var s = JSON.parse(localStorage.getItem(PSTORE) || "null"); return s && s.projects ? s : null; } catch (e) { return null; } }
// Copy a built board into a project (or refresh the copy that's already there)
export function attachBoard(pid, boardId, board) {
  var ps = readProjects(), p = ps && ps.projects[pid]; if (!p) return null;
  p.previs = p.previs || [];
  var now = new Date().toISOString(), e = p.previs.filter(function (x) { return x.boardId === boardId; })[0];
  if (!e) { e = { id: uid("v"), kind: "built", boardId: boardId, added: now }; p.previs.push(e); }
  e.name = board.title; e.board = JSON.parse(JSON.stringify(board)); e.updated = now; p.updated = now;
  try { localStorage.setItem(PSTORE, JSON.stringify(ps)); } catch (err) { return null; }
  return p;
}
// Keep project copies of a board up to date as it's edited
export function syncLinked(boardId, board) {
  var ps = readProjects(); if (!ps) return;
  var now = new Date().toISOString(), hit = false;
  Object.keys(ps.projects).forEach(function (k) {
    (ps.projects[k].previs || []).forEach(function (e) { if (e.boardId === boardId) { e.board = JSON.parse(JSON.stringify(board)); e.name = board.title; e.updated = now; ps.projects[k].updated = now; hit = true; } });
  });
  if (hit) try { localStorage.setItem(PSTORE, JSON.stringify(ps)); } catch (e) {}
}
// Add a pasted / uploaded HTML previs to a project: the file goes to IndexedDB, the project keeps a small entry
export function attachHtml(pid, name, html) {
  var ps = readProjects(), p = ps && ps.projects[pid]; if (!p) return Promise.resolve(null);
  var now = new Date().toISOString(), e = { id: uid("v"), kind: "html", name: name || titleFromHtml(html), size: html.length, added: now, updated: now };
  return putHtml(e.id, html).then(function () {
    var ps2 = readProjects(), p2 = ps2 && ps2.projects[pid]; if (!p2) return null;
    p2.previs = p2.previs || []; p2.previs.push(e); p2.updated = now;
    localStorage.setItem(PSTORE, JSON.stringify(ps2)); return p2;
  });
}

// ---------- a starter board (made-up example: booking a meeting room) ----------
export function sample() {
  var s1 = { id: uid("s"), name: "Staff: Book a room", layout: "2:1", notes: "Staff pick a free room for a date and time, add what they need, and send the request. Facilities approve it on the next screen.", blocks: [
    Object.assign(newPart("header", "top"), { app: "Ontrack", crumbs: "Rooms › Book a room", user: "Signed in as [STAFF NAME]" }),
    Object.assign(newPart("title", "top"), { text: "Book a room", sub: "Find a free room, say what you need, and send the request to facilities." }),
    Object.assign(newPart("steps", "top"), { items: "Choose a room\nDetails\nSend", current: 1 }),
    Object.assign(newPart("tabs", "1"), { items: "Tue 12 Jan\nWed 13 Jan\nThu 14 Jan", current: 1 }),
    Object.assign(newPart("table", "1"), { heading: "Free rooms", filters: "Site: Main site\nTime: 10:00 – 11:30\nSeats: 20 or more", columns: "Pick, Room, Seats, Kit, Free", rows: "[x] | Room G12 // Ground floor | 30 | Screen, whiteboard | !All slot\n[ ] | Room 1.04 // First floor | 24 | Screen | All slot\n[ ] | Library meeting room // Library | 20 | Screen, video call | From 10:30\n[ ] | Room 2.10 // Second floor | 40 | Projector | All slot", note: "Only rooms free for at least half the slot are shown." }),
    Object.assign(newPart("card", "2"), { kicker: "SELECTED ROOM", heading: "Room G12", sub: "Main site · ground floor", pairs: "Seats: 30\nKit: Screen, whiteboard\nDate: Tue 12 Jan\nTime: 10:00 – 11:30", note: "", accent: 1 }),
    Object.assign(newPart("form", "2"), { heading: "Details", fields: "What it's for: Team planning day\nLayout: [toggle] Rows | *Groups\nPeople: 18\nRefreshments: [check] yes\nAnything else: [area] Need the screen set up for a laptop." }),
    Object.assign(newPart("buttons", "2"), { items: "*Send request\n-Cancel", full: 0 })
  ] };
  var s2 = { id: uid("s"), name: "Facilities: Booking requests", layout: "1:2", notes: "Facilities see requests by day, approve them or offer another room. Approved bookings show on the room's calendar.", blocks: [
    Object.assign(newPart("header", "top"), { app: "Ontrack", crumbs: "Rooms › Requests", user: "Signed in as [FACILITIES TEAM]" }),
    Object.assign(newPart("title", "top"), { text: "Booking requests", sub: "Approve a request or offer another room." }),
    Object.assign(newPart("stats", "top"), { items: "Waiting: 4\nApproved this week: 17\nClashes: !1" }),
    Object.assign(newPart("calendar", "1"), { month: "January 2027", start: 5, days: 31, selected: 12, range: "11-15", dots: "11:3, 12:5, 13:2, 14:4, 15:1, 18:2", note: "Bars show how many bookings. Shaded days are this week." }),
    Object.assign(newPart("list", "2"), { heading: "Waiting", items: "Room G12 · Tue 12 Jan 10:00 // Team planning day · [STAFF NAME] | !New\nRoom 1.04 · Wed 13 Jan 14:00 // Parents' evening prep · [STAFF NAME] | New\nRoom 2.10 · Thu 14 Jan 09:00 // Interview day · [STAFF NAME] | !Clash\nLibrary meeting room · Fri 15 Jan 13:00 // Governors · [STAFF NAME] | New" }),
    Object.assign(newPart("note", "2"), { text: "Room 2.10 is already booked 09:00 – 10:00 on Thu 14 Jan.", kind: "warn" }),
    Object.assign(newPart("buttons", "2"), { items: "*Approve\nOffer another room\n-Open the room's calendar", full: 0 })
  ] };
  return { title: "Room booking (example)", look: "toolkit", palette: "aurora", about: "A made-up example: staff book a meeting room on one screen; facilities approve it on another.", screens: [s1, s2] };
}
