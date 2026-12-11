// Project Planner engine: projects, storage (browser, folder, GitHub), Markdown in/out and the
// tab views. The toolbar, project list, header, tabs and edit forms are Ember
// (app/components/tools/project-planner.gjs).
/* eslint-disable */
import { putBlob, getBlob, delBlob, boardHtml, sealed, SANDBOX, putHtml, getHtml, delHtml, readStore as pvRead, writeStore as pvWrite, uid as pvUid, newBoard as pvNew, htmlFromReply, titleFromHtml } from "./previs";
export function mount(hooks) {
  var offs = [];
  function __on(t, e, f, o) { t.addEventListener(e, f, o); offs.push(function () { t.removeEventListener(e, f, o); }); }
  var api = mountInner(hooks, __on);
  return { api: api, off: function () { api.destroy(); offs.forEach(function (f) { f(); }); } };
}
function mountInner(hooks, __on) {
  var $ = function (id) { return document.getElementById(id); };
  var STORE = "bitk.projects.v1", GHCFG = "bitk.projects.github";
  var STATUSES = ["Planning", "Active", "On hold", "Done"];
  // Match the project status words people (or other tools) use to the four list groups
  var STATUS_WORDS = {
    Planning: /^(planning|planned|plan|not started|to ?do|backlog|new|proposed|idea|draft)$/,
    Active: /^(active|in progress|in-progress|doing|ongoing|started|live|current|open|wip)$/,
    "On hold": /^(on hold|on-hold|hold|paused|blocked|waiting|parked|deferred)$/,
    Done: /^(done|complete|completed|closed|finished|delivered|cancelled|canceled)$/
  };
  function normStatus(st) {
    var t = String(st || "").trim(), k = t.toLowerCase().replace(/[_]+/g, " ").replace(/\s+/g, " ");
    if (!t) return "Planning";
    for (var i = 0; i < STATUSES.length; i++) if (STATUS_WORDS[STATUSES[i]].test(k)) return STATUSES[i];
    return t; // unknown: kept as written, listed in its own group
  }
  function tidyProject(p) { if (p) p.status = normStatus(p.status); return p; }
  var TSTAT = [["todo", "To do"], ["doing", "Doing"], ["blocked", "Blocked"], ["done", "Done"]];
  var PRI = ["High", "Medium", "Low"];
  var RAIDT = ["Risk", "Assumption", "Issue", "Dependency"];
  var NKIND = [["note", "Note"], ["meeting", "Meeting"], ["decision", "Decision"]];

  var db = { cur: null, projects: {} }, tab = "overview", sortT = { k: "status", d: 1 }, fT = { status: "", owner: "", phase: "", q: "" }, fR = "";
  function today() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function id(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function slug(s) { return String(s || "project").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "project"; }
  function fmtDate(d) { if (!d) return ""; var p = d.split("-"); return p.length === 3 ? +p[2] + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][+p[1] - 1] + " " + p[0] : d; }
  function late(t) { return t.due && t.status !== "done" && t.due < today(); }
  function qname(q) { return q.file || slug(q.name || "query") + "-" + q.id.slice(-4); } // preview only; fixed on first save
  function qfile(q) { if (!q.file) q.file = slug(q.name || "query") + "-" + q.id.slice(-4); return q.file; }
  function pgname(g) { return g.file || slug(g.name || "doc") + "-" + g.id.slice(-4); } // preview only; fixed on first save
  function pgfile(g) { if (!g.file) g.file = slug(g.name || "doc") + "-" + g.id.slice(-4); return g.file; }
  function dfile(d) { if (!d.file) d.file = slug(d.name) + "-" + d.id.slice(-4); return d.file; }
  function blank(name) {
    return { bitkProject: 1, id: id("p"), name: name || "New project", status: "Planning", owner: "", start: today(), due: "", summary: "", folder: "",
      tasks: [], notes: [], raid: [], created: new Date().toISOString(), updated: new Date().toISOString() };
  }
  function P() { return db.projects[db.cur]; }

  // ---------- browser storage ----------
  function load() {
    try { var s = JSON.parse(localStorage.getItem(STORE) || "null"); if (s && s.projects) { db = s; Object.keys(db.projects).forEach(function (k) { tidyProject(db.projects[k]); }); } } catch (e) {}
    if (!db.cur || !db.projects[db.cur]) db.cur = Object.keys(db.projects)[0] || null;
  }
  var saveT, dirty = {};
  function touch(p) {
    p = p || P(); if (!p) return; p.updated = new Date().toISOString(); dirty[p.id] = 1;
    var h = p.history = p.history || [], d = today(), done = p.tasks.filter(function (t) { return t.status === "done"; }).length, last = h[h.length - 1];
    if (last && last.d === d) { last.done = done; last.total = p.tasks.length; } else h.push({ d: d, done: done, total: p.tasks.length });
    if (h.length > 400) h.splice(0, h.length - 400);
    save();
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(db)); } catch (e) { alert("Couldn't save in this browser (storage full?). Export a file as a backup."); }
    clearTimeout(saveT); saveT = setTimeout(flushFolder, 700);
  }

  // ---------- Markdown out ----------
  function toMarkdown(p) {
    var L = ["# " + p.name, ""];
    L.push("**Status:** " + p.status + (p.owner ? " · **Owner:** " + p.owner : "") + (p.start ? " · **Start:** " + p.start : "") + (p.due ? " · **Due:** " + p.due : ""), "");
    if (p.summary) L.push(p.summary.trim(), "");
    var done = p.tasks.filter(function (t) { return t.status === "done"; }).length;
    L.push("## Tasks (" + done + "/" + p.tasks.length + " done)", "");
    var phases = []; p.tasks.forEach(function (t) { if (phases.indexOf(t.phase || "") < 0) phases.push(t.phase || ""); });
    phases.forEach(function (ph) {
      if (ph) L.push("### " + ph, "");
      p.tasks.filter(function (t) { return (t.phase || "") === ph; }).forEach(function (t) {
        var bits = []; if (t.status === "doing") bits.push("in progress"); if (t.status === "blocked") bits.push("BLOCKED"); if (t.owner) bits.push("@" + t.owner); if (t.priority && t.priority !== "Medium") bits.push("!" + t.priority.toLowerCase()); if (t.due) bits.push("due:" + t.due);
        L.push("- [" + (t.status === "done" ? "x" : " ") + "] " + t.title + (bits.length ? " " + bits.join(" ") : ""));
        (t.subs || []).forEach(function (x) { L.push("  - [" + (x.done ? "x" : " ") + "] " + x.title); });
        if (t.notes) t.notes.split("\n").forEach(function (l) { if (l.trim()) L.push("  " + l); });
      });
      L.push("");
    });
    if (p.raid.length) {
      L.push("## Risks & issues", "", "| Type | Item | Impact | Likelihood | Owner | Status | Action |", "|---|---|---|---|---|---|---|");
      p.raid.forEach(function (r) { L.push("| " + [r.type, r.title, r.impact, r.likelihood, r.owner, r.status, r.action].map(function (x) { return String(x == null ? "" : x).replace(/\|/g, "/").replace(/\n/g, " "); }).join(" | ") + " |"); });
      L.push("");
    }
    var dec = p.notes.filter(function (n) { return n.kind === "decision"; }), other = p.notes.filter(function (n) { return n.kind !== "decision"; });
    if (dec.length) { L.push("## Decisions", ""); dec.forEach(function (n) { L.push("- **" + n.date + "**: " + n.title + (n.body ? " — " + n.body.replace(/\n+/g, " ") : "")); }); L.push(""); }
    if (other.length) { L.push("## Notes", ""); other.forEach(function (n) { L.push("### " + n.date + " · " + n.title + (n.kind === "meeting" ? " (meeting)" : ""), "", n.body || "", ""); }); }
    if ((p.queries || []).length) { L.push("## SQL", ""); p.queries.forEach(function (q) { L.push("- [" + q.name + "](sql/" + qfile(q) + ".sql)" + (q.db ? " · " + q.db : "") + (q.desc ? ": " + q.desc.replace(/\n+/g, " ") : "")); }); L.push(""); }
    if ((p.pages || []).length) { L.push("## Docs", ""); p.pages.forEach(function (g) { L.push("- [" + g.name + "](pages/" + pgfile(g) + ".md)" + (g.tags ? " · " + g.tags : "")); }); L.push(""); }
    if ((p.images || []).length) { L.push("## Images", ""); p.images.forEach(function (im) { L.push("- [" + im.name + "](images/" + im.file + ")" + (im.caption ? ": " + im.caption : "")); }); L.push(""); }
    if ((p.previs || []).length) { L.push("## Previs (screen mock-ups)", ""); p.previs.forEach(function (e) { L.push("- [" + e.name + "](previs/" + pvfile(e) + ".html)"); }); L.push(""); }
    if ((p.screens || []).length) { L.push("## Screen Designer screens", ""); p.screens.forEach(function (sc) { L.push("- [" + sc.name + "](screens/" + sfile(sc) + ".uafx)" + (sc.title ? ": " + sc.title : "") + (sc.notes ? " · " + sc.notes.replace(/\n+/g, " ") : "")); }); L.push(""); }
    if ((p.diagrams || []).length) { L.push("## Diagrams", ""); p.diagrams.forEach(function (d) { L.push("![" + d.name + "](diagrams/" + dfile(d) + ".svg)", ""); }); }
    L.push("_Saved from BI Toolkit Project Planner, " + new Date().toISOString().slice(0, 16).replace("T", " ") + "_");
    return L.join("\n");
  }

  // ---------- Markdown in ----------
  function parseQuick(s) {
    var t = { title: s, owner: "", priority: "Medium", due: "", phase: "" }, m;
    s = s.replace(/\s@([\w.'-]+)/, function (_, o) { t.owner = o; return ""; });
    s = s.replace(/\s!(high|h|medium|med|m|low|l)\b/i, function (_, p) { p = p[0].toLowerCase(); t.priority = p === "h" ? "High" : p === "l" ? "Low" : "Medium"; return ""; });
    s = s.replace(/\sdue:(\d{4}-\d{2}-\d{2})/i, function (_, d) { t.due = d; return ""; });
    s = s.replace(/\s#([\w-]+)/, function (_, ph) { t.phase = ph.replace(/-/g, " "); return ""; });
    if ((m = /\s(in progress|BLOCKED)\s*$/i.exec(s))) { t.status = /block/i.test(m[1]) ? "blocked" : "doing"; s = s.slice(0, m.index); }
    t.title = s.trim(); return t;
  }
  function fromMarkdown(md) {
    var p = blank("Imported plan"), section = "", phase = "", lines = md.replace(/\r/g, "").split("\n"), summary = [], gotTitle = false, lastTask = null, noteBuf = null;
    function flushNote() { if (noteBuf) { noteBuf.body = noteBuf.body.trim(); p.notes.push(noteBuf); noteBuf = null; } }
    lines.forEach(function (raw) {
      var line = raw.replace(/\s+$/, ""), m;
      if ((m = /^#\s+(.+)/.exec(line)) && !gotTitle) { p.name = m[1].trim(); gotTitle = true; return; }
      if ((m = /^(#{1,4})\s+(.+)/.exec(line))) {
        flushNote(); lastTask = null;
        var h = m[2].replace(/\(.*?\)\s*$/, "").trim(), hl = h.toLowerCase();
        if (/^(risks?|issues?|raid|risks?\s*(&|and)\s*issues?|assumptions?|dependenc)/.test(hl)) { section = "raid:" + (/issue/.test(hl) && !/risk/.test(hl) ? "Issue" : /assum/.test(hl) ? "Assumption" : /depend/.test(hl) ? "Dependency" : "Risk"); return; }
        if (/^diagrams?$|^sql$|^queries$|^sql queries$|^docs$|^previs|^images$/.test(hl)) { section = "skip"; return; }
        if (/^decisions?/.test(hl)) { section = "decision"; return; }
        if (/^(notes?|meeting)/.test(hl)) { section = "notes"; return; }
        if (/^(summary|overview|goal|goals|background|scope|aim|aims|objective)/.test(hl)) { section = "summary"; return; }
        if (/^tasks?$|^actions?$|^to ?do$|^plan$|^next steps$/.test(hl)) { section = "tasks"; phase = ""; return; }
        if (section === "notes" && m[1].length >= 3) { noteBuf = { id: id("n"), date: (/\d{4}-\d{2}-\d{2}/.exec(h) || [today()])[0], kind: /meeting/i.test(h) ? "meeting" : "note", title: h.replace(/\d{4}-\d{2}-\d{2}\s*·?\s*/, "").replace(/\(meeting\)/i, "").trim() || "Note", body: "" }; return; }
        section = "tasks"; phase = h; return;
      }
      if (/^\*\*Status:\*\*/.test(line)) {
        var st = /\*\*Status:\*\*\s*([^·]+)/.exec(line), ow = /\*\*Owner:\*\*\s*([^·]+)/.exec(line), sd = /\*\*Start:\*\*\s*([\d-]+)/.exec(line), dd = /\*\*Due:\*\*\s*([\d-]+)/.exec(line);
        if (st && STATUSES.indexOf(st[1].trim()) >= 0) p.status = st[1].trim(); if (ow) p.owner = ow[1].trim(); if (sd) p.start = sd[1]; if (dd) p.due = dd[1]; return;
      }
      if (/^_Saved from BI Toolkit/.test(line)) return;
      if (section.indexOf("raid") === 0) {
        if ((m = /^\|(.+)\|$/.exec(line))) {
          var c = m[1].split("|").map(function (x) { return x.trim(); });
          if (/^-+$/.test(c[0].replace(/:/g, "")) || /^type$/i.test(c[0])) return;
          if (c.length >= 2) p.raid.push({ id: id("r"), type: RAIDT.indexOf(c[0]) >= 0 ? c[0] : section.split(":")[1], title: c[1], impact: +c[2] || 2, likelihood: +c[3] || 2, owner: c[4] || "", status: c[5] === "Closed" ? "Closed" : "Open", action: c[6] || "", detail: "", date: today() });
          return;
        }
        if ((m = /^\s*[-*+]\s+(?:\[[ xX]\]\s*)?(.+)/.exec(line))) { p.raid.push({ id: id("r"), type: section.split(":")[1], title: m[1].trim(), impact: 2, likelihood: 2, owner: "", status: "Open", action: "", detail: "", date: today() }); return; }
        return;
      }
      if (section === "decision" && (m = /^\s*[-*+]\s+(.+)/.exec(line))) {
        var dm = /^\*\*(\d{4}-\d{2}-\d{2})\*\*:\s*(.+)$/.exec(m[1]), txt = dm ? dm[2] : m[1], parts = txt.split(" — ");
        p.notes.push({ id: id("n"), date: dm ? dm[1] : today(), kind: "decision", title: parts[0].trim(), body: (parts[1] || "").trim() }); return;
      }
      if (section === "notes") {
        if (noteBuf) { noteBuf.body += raw + "\n"; return; }
        if ((m = /^\s*[-*+]\s+(.+)/.exec(line))) { p.notes.push({ id: id("n"), date: today(), kind: "note", title: m[1].trim().slice(0, 80), body: m[1].trim().length > 80 ? m[1].trim() : "" }); }
        return;
      }
      if (section === "summary") { summary.push(raw); return; }
      if (section === "skip") return;
      if ((m = /^(\s*)(?:[-*+]|\d+[.)])\s+(\[([ xX])\]\s+)?(.+)/.exec(line))) {
        if (m[1].length >= 2 && lastTask && !m[2]) { lastTask.notes = (lastTask.notes ? lastTask.notes + "\n" : "") + "- " + m[4]; return; }
        if (m[1].length >= 2 && lastTask && m[2]) { lastTask.subs = lastTask.subs || []; lastTask.subs.push({ id: id("s"), title: m[4].trim(), done: m[3].toLowerCase() === "x", doneOn: m[3].toLowerCase() === "x" ? today() : "" }); return; }
        var q = parseQuick(" " + m[4]);
        var t = { id: id("t"), title: q.title, status: m[3] && m[3].toLowerCase() === "x" ? "done" : (q.status || "todo"), priority: q.priority, owner: q.owner, due: q.due, phase: q.phase || phase, notes: "", created: today() };
        if (t.title) { p.tasks.push(t); lastTask = t; }
        return;
      }
      if (lastTask && /^\s{2,}\S/.test(raw)) { lastTask.notes = (lastTask.notes ? lastTask.notes + "\n" : "") + raw.trim(); return; }
      if (!section && line.trim()) summary.push(raw);
    });
    flushNote();
    p.summary = summary.join("\n").trim();
    return p;
  }

  // ---------- tiny Markdown renderer (notes, summary) ----------
  function md(s) {
    var out = [], list = false, code = null;
    function endList() { if (list) { out.push(list === "ol" ? "</ol>" : "</ul>"); list = false; } }
    String(s || "").split("\n").forEach(function (l) {
      // ``` code blocks are shown as typed
      if (/^\s*```/.test(l)) { if (code) { out.push("<pre><code>" + esc(code.join("\n")) + "</code></pre>"); code = null; } else { endList(); code = []; } return; }
      if (code) { code.push(l); return; }
      var m, h = esc(l)
        .replace(/!\[([^\]]*)\]\((?:\.\.\/)?images\/([^)\s]+)\)/g, '<img class="pimg" data-pimg="$2" alt="$1">').replace(/!\[([^\]]*)\]\(([^)]*)\)/g, '<span class="pimgx">[image: $1]</span>')
        .replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>")
        .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
      if ((m = /^\s*[-*+]\s+(?:\[([ xX])\]\s*)?(.*)$/.exec(h))) { if (list !== "ul") { endList(); out.push("<ul>"); list = "ul"; } out.push("<li>" + (m[1] ? (m[1] === " " ? "☐ " : "☑ ") : "") + m[2] + "</li>"); return; }
      if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(h))) { if (list !== "ol") { endList(); out.push("<ol>"); list = "ol"; } out.push("<li>" + m[1] + "</li>"); return; }
      endList();
      if (/^\s*\|.*\|\s*$/.test(h)) {
        var cells = h.trim().replace(/^\||\|$/g, "").split("|").map(function (c) { return c.trim(); });
        if (cells.every(function (c) { return /^:?-{2,}:?$/.test(c); })) return;
        var prev = out[out.length - 1] || "", head = !/<\/tr>$/.test(prev) && !/^<tr>/.test(prev);
        if (head) out.push("<table>");
        out.push("<tr>" + cells.map(function (c) { return (head ? "<th>" : "<td>") + c + (head ? "</th>" : "</td>"); }).join("") + "</tr>");
        return;
      }
      if (/<\/tr>$/.test(out[out.length - 1] || "")) out.push("</table>");
      if (/^-{3,}$/.test(h.trim())) { out.push("<hr>"); return; }
      if ((m = /^(#{1,4})\s+(.*)$/.exec(h))) { out.push("<h" + (m[1].length + 2) + ">" + m[2] + "</h" + (m[1].length + 2) + ">"); return; }
      if (h.trim()) out.push("<p>" + h + "</p>");
    });
    if (code) out.push("<pre><code>" + esc(code.join("\n")) + "</code></pre>");
    endList();
    if (/<\/tr>$/.test(out[out.length - 1] || "")) out.push("</table>");
    return out.join("");
  }

  // ---------- project list ----------
  function renderList() {}

  // ---------- main pane ----------
  function render() { renderPane(); notify(); }
  function renderPane() {
    var p = P(), B = $("tabBody"); if (!B) return;
    B.innerHTML = "";
    if (!p) return;
    ({ overview: vOverview, tasks: vTasks, board: vBoard, notes: vNotes, raid: vRaid, sql: vSql, pages: vPages, diagrams: vDiagrams, previs: vPrevis, images: vImages, screens: vScreens, docs: vDocs })[tab](B, p);
  }

  // The project's file stores share one "Files" tab with a second row of tabs
  var FILE_KINDS = [["sql", "SQL", "queries", "query", "queries"], ["pages", "Docs", "pages", "doc", "docs"], ["images", "Images", "images", "image", "images"], ["diagrams", "Diagrams", "diagrams", "diagram", "diagrams"], ["previs", "Previs", "previs", "previs", "previs"], ["screens", "Screens", "screens", "screen", "screens"]];
  var lastFile = "sql";
  try { var lf = localStorage.getItem("bitk.projects.filetab"); if (FILE_KINDS.some(function (k) { return k[0] === lf; })) lastFile = lf; } catch (e) {}
  function isFileTab(t) { return FILE_KINDS.some(function (k) { return k[0] === t; }); }
  function fileCount(p, k) { return (p[k[2]] || []).length; }
  function vOverview(B, p) {
    var n = p.tasks.length, d = p.tasks.filter(function (t) { return t.status === "done"; }).length, pct = n ? Math.round(d / n * 100) : 0;
    var lateT = p.tasks.filter(late), blocked = p.tasks.filter(function (t) { return t.status === "blocked"; });
    var openR = p.raid.filter(function (r) { return r.status !== "Closed"; }).sort(function (a, b) { return b.impact * b.likelihood - a.impact * a.likelihood; });
    var upcoming = p.tasks.filter(function (t) { return t.status !== "done" && t.due; }).sort(function (a, b) { return a.due.localeCompare(b.due); }).slice(0, 6);
    var h = '<div class="cards">' +
      card("Progress", pct + "%", '<div class="bar"><i style="width:' + pct + '%"></i></div><div class="hint" style="margin-top:6px">' + d + " of " + n + " tasks done</div>") +
      card("Overdue tasks", lateT.length, lateT.length ? '<div class="hint late">' + esc(lateT[0].title) + (lateT.length > 1 ? " +" + (lateT.length - 1) + " more" : "") + "</div>" : '<div class="hint">None</div>') +
      card("Blocked", blocked.length, blocked.length ? '<div class="hint">' + esc(blocked[0].title) + "</div>" : '<div class="hint">Nothing blocked</div>') +
      card("Open risks & issues", openR.length, openR.length ? '<div class="hint">Top: ' + esc(openR[0].title) + "</div>" : '<div class="hint">None logged</div>') + "</div>";
    h += '<h3>Summary</h3>' + (p.summary ? '<div class="md">' + md(p.summary) + "</div>" : '<p class="hint">No summary yet. Use <strong>Edit details</strong> to add goals and scope.</p>');
    h += "<h3>Coming up</h3>" + (upcoming.length ? '<table class="pt"><tr><th>Due</th><th>Task</th><th>Owner</th><th>Status</th></tr>' + upcoming.map(function (t) {
      return '<tr class="trow" data-t="' + t.id + '"><td class="' + (late(t) ? "late" : "") + '">' + esc(fmtDate(t.due)) + '</td><td>' + esc(t.title) + "</td><td>" + esc(t.owner) + "</td><td>" + statusLabel(t.status) + "</td></tr>";
    }).join("") + "</table>" : '<p class="hint">No dated tasks.</p>');
    var lastDec = p.notes.filter(function (x) { return x.kind === "decision"; }).sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 3);
    var fl = FILE_KINDS.filter(function (k) { return fileCount(p, k); });
    h += "<h3>Files</h3>" + (fl.length ? '<p class="ovfiles">' + fl.map(function (k) { var c = fileCount(p, k); return '<button type="button" class="linkish" data-goto="' + k[0] + '">' + c + " " + (c === 1 ? k[3] : k[4]) + "</button>"; }).join(" · ") + "</p>"
      : '<p class="hint">No files yet. The <button type="button" class="linkish" data-goto="' + lastFile + '">Files</button> tab keeps the project\'s SQL, docs, screenshots, diagrams, mock-ups and Screen Designer exports.</p>');
    if (lastDec.length) h += "<h3>Latest decisions</h3><ul>" + lastDec.map(function (x) { return "<li><strong>" + esc(fmtDate(x.date)) + "</strong>: " + esc(x.title) + "</li>"; }).join("") + "</ul>";
    B.innerHTML = h;
    B.querySelectorAll("[data-t]").forEach(function (r) { r.addEventListener("click", function () { editTask(p.tasks.filter(function (t) { return t.id === r.getAttribute("data-t"); })[0]); }); });
    B.querySelectorAll("[data-goto]").forEach(function (b) { b.addEventListener("click", function () { api.tab(b.getAttribute("data-goto")); }); });
  }
  function card(k, v, extra) { return '<div class="card"><div class="k">' + k + '</div><div class="v">' + v + "</div>" + (extra || "") + "</div>"; }
  function statusLabel(s) { var x = TSTAT.filter(function (t) { return t[0] === s; })[0]; return x ? x[1] : s; }
  function uniq(arr) { var o = []; arr.forEach(function (x) { if (x && o.indexOf(x) < 0) o.push(x); }); return o.sort(); }

  function quickBox(B, p, ph) {
    var q = document.createElement("div"); q.className = "quick";
    q.innerHTML = '<input type="text" placeholder="Add a task… e.g. Build fees report @yourname !high due:2026-12-05 #Build" aria-label="Add a task"><button class="primary">Add</button>';
    var inp = q.querySelector("input");
    function go() { var v = inp.value.trim(); if (!v) return; var t = parseQuick(" " + v); p.tasks.push({ id: id("t"), title: t.title, status: t.status || "todo", priority: t.priority, owner: t.owner, due: t.due, phase: t.phase || ph || "", notes: "", created: today() }); touch(p); render(); var n = $("tabBody").querySelector(".quick input"); if (n) n.focus(); }
    q.querySelector("button").addEventListener("click", go);
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
    B.appendChild(q);
  }
  // ---------- sub-tasks: t.subs = [{ id, title, done, doneOn }] ----------
  var openSubs = {};
  function subCount(t) { var s2 = t.subs || []; return { n: s2.length, d: s2.filter(function (x) { return x.done; }).length }; }
  function subChip(t) { var c = subCount(t); return c.n ? '<span class="subt' + (c.d === c.n ? " all" : "") + '" title="Sub-tasks done">☑ ' + c.d + "/" + c.n + "</span>" : ""; }
  function vTasks(B, p) {
    B.innerHTML = "";
    quickBox(B, p);
    var f = document.createElement("div"); f.className = "filters";
    function sel(key, label, opts) { return '<select data-f="' + key + '"><option value="">' + label + "</option>" + opts.map(function (o) { var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (fT[key] === v ? " selected" : "") + ">" + esc(l) + "</option>"; }).join("") + "</select>"; }
    f.innerHTML = sel("status", "Any status", [["open", "Not done"]].concat(TSTAT)) + sel("owner", "Any owner", uniq(p.tasks.map(function (t) { return t.owner; }))) + sel("phase", "Any phase", uniq(p.tasks.map(function (t) { return t.phase; }))) +
      '<input data-f="q" type="search" placeholder="Search" value="' + esc(fT.q) + '">';
    B.appendChild(f);
    f.querySelectorAll("[data-f]").forEach(function (e) { e.addEventListener(e.tagName === "INPUT" ? "input" : "change", function () { fT[e.getAttribute("data-f")] = e.value; drawT(); }); });
    var host = document.createElement("div"); B.appendChild(host);
    function drawT() {
      var ord = { todo: 1, doing: 0, blocked: 2, done: 3 }, pri = { High: 0, Medium: 1, Low: 2 };
      var rows = p.tasks.filter(function (t) {
        if (fT.status === "open" ? t.status === "done" : fT.status && t.status !== fT.status) return false;
        if (fT.owner && t.owner !== fT.owner) return false; if (fT.phase && t.phase !== fT.phase) return false;
        if (fT.q && (t.title + " " + t.notes + " " + (t.subs || []).map(function (x) { return x.title; }).join(" ")).toLowerCase().indexOf(fT.q.toLowerCase()) < 0) return false; return true;
      });
      var k = sortT.k;
      rows.sort(function (a, b) {
        var x = k === "status" ? ord[a.status] - ord[b.status] : k === "priority" ? pri[a.priority] - pri[b.priority] : k === "due" ? (a.due || "9999").localeCompare(b.due || "9999") : String(a[k] || "").localeCompare(String(b[k] || ""));
        return x * sortT.d || ord[a.status] - ord[b.status] || (a.due || "9999").localeCompare(b.due || "9999");
      });
      if (!p.tasks.length) { host.innerHTML = '<div class="empty">No tasks yet. Type one above and press Enter.</div>'; return; }
      host.innerHTML = '<table class="pt"><tr>' + [["", ""], ["title", "Task"], ["phase", "Phase"], ["owner", "Owner"], ["priority", "Priority"], ["due", "Due"], ["status", "Status"]].map(function (c) {
        return c[0] ? '<th data-s="' + c[0] + '">' + c[1] + (sortT.k === c[0] ? (sortT.d > 0 ? " ▲" : " ▼") : "") + "</th>" : '<th style="width:28px"></th>';
      }).join("") + "</tr>" + rows.map(function (t) {
        var subs = t.subs || [], c = subCount(t), open = openSubs[t.id] || (fT.q && subs.some(function (x) { return x.title.toLowerCase().indexOf(fT.q.toLowerCase()) >= 0; }));
        var main = '<tr class="trow' + (t.status === "done" ? " done" : "") + '" data-t="' + t.id + '"><td><input type="checkbox" data-done="' + t.id + '"' + (t.status === "done" ? " checked" : "") + ' aria-label="Done"></td><td class="tt">' +
          '<button type="button" class="stog" data-tog="' + t.id + '" aria-expanded="' + (open ? "true" : "false") + '" title="' + (subs.length ? "Show sub-tasks" : "Add sub-tasks") + '">' + (open ? "▾" : "▸") + "</button>" + esc(t.title) + subChip(t) + (t.notes ? ' <span class="hint">✎</span>' : "") +
          "</td><td>" + esc(t.phase) + "</td><td>" + esc(t.owner) + '</td><td class="pr-' + t.priority + '">' + t.priority + '</td><td class="' + (late(t) ? "late" : "") + '">' + esc(fmtDate(t.due)) + "</td><td>" + statusLabel(t.status) + "</td></tr>";
        if (!open) return main;
        return main + subs.map(function (x) {
          return '<tr class="sub' + (x.done ? " done" : "") + '"><td></td><td class="st" colspan="6"><label style="display:inline-flex;gap:8px;align-items:center;cursor:pointer"><input type="checkbox" data-sdone="' + t.id + ":" + x.id + '"' + (x.done ? " checked" : "") + '><span>' + esc(x.title) + "</span></label></td></tr>";
        }).join("") + '<tr class="sub"><td></td><td class="st" colspan="6"><input type="text" data-sadd="' + t.id + '" placeholder="Add a sub-task and press Enter">' +
          (c.n && c.d === c.n && t.status !== "done" ? '<button type="button" data-sall="' + t.id + '">All sub-tasks done: mark task done</button>' : "") + "</td></tr>";
      }).join("") + "</table>" + (rows.length < p.tasks.length ? '<p class="hint">' + (p.tasks.length - rows.length) + " hidden by filters.</p>" : "");
      host.querySelectorAll("[data-s]").forEach(function (h) { h.addEventListener("click", function () { var k2 = h.getAttribute("data-s"); sortT = { k: k2, d: sortT.k === k2 ? -sortT.d : 1 }; drawT(); }); });
      host.querySelectorAll("[data-done]").forEach(function (c) { c.addEventListener("click", function (e) { e.stopPropagation(); var t = p.tasks.filter(function (x) { return x.id === c.getAttribute("data-done"); })[0]; t.status = c.checked ? "done" : "todo"; if (c.checked) t.doneOn = today(); touch(p); renderList(); drawT(); }); });
      host.querySelectorAll("tr[data-t]").forEach(function (r) { r.addEventListener("click", function () { editTask(p.tasks.filter(function (t) { return t.id === r.getAttribute("data-t"); })[0]); }); });
      function task(i) { return p.tasks.filter(function (x) { return x.id === i; })[0]; }
      host.querySelectorAll("[data-tog]").forEach(function (b) { b.addEventListener("click", function (e) { e.stopPropagation(); var i = b.getAttribute("data-tog"); openSubs[i] = !openSubs[i]; drawT(); if (openSubs[i]) { var a = host.querySelector('[data-sadd="' + i + '"]'); if (a && !(task(i).subs || []).length) a.focus(); } }); });
      host.querySelectorAll("[data-sdone]").forEach(function (c) { c.addEventListener("change", function () {
        var k = c.getAttribute("data-sdone").split(":"), t = task(k[0]), x = (t.subs || []).filter(function (y) { return y.id === k[1]; })[0]; if (!x) return;
        x.done = c.checked; x.doneOn = c.checked ? today() : ""; if (!c.checked && t.status === "done") t.status = "doing";
        openSubs[t.id] = true; touch(p); renderList(); drawT();
      }); });
      host.querySelectorAll("[data-sadd]").forEach(function (inp) { inp.addEventListener("keydown", function (e) {
        if (e.key !== "Enter" || !inp.value.trim()) return; e.preventDefault();
        var t = task(inp.getAttribute("data-sadd")); t.subs = t.subs || []; t.subs.push({ id: id("s"), title: inp.value.trim(), done: false });
        if (t.status === "done") t.status = "doing";
        openSubs[t.id] = true; touch(p); renderList(); drawT(); var again = host.querySelector('[data-sadd="' + t.id + '"]'); if (again) again.focus();
      }); });
      host.querySelectorAll("[data-sall]").forEach(function (b) { b.addEventListener("click", function () { var t = task(b.getAttribute("data-sall")); t.status = "done"; t.doneOn = today(); touch(p); renderList(); drawT(); }); });
    }
    drawT();
  }
  function vBoard(B, p) {
    B.innerHTML = '<div class="board">' + TSTAT.map(function (s) {
      var ts = p.tasks.filter(function (t) { return t.status === s[0]; });
      return '<div class="col" data-col="' + s[0] + '"><h3><span>' + s[1] + '</span><span class="hint">' + ts.length + "</span></h3>" + ts.map(function (t) {
        return '<div class="kc" draggable="true" data-t="' + t.id + '"><div>' + esc(t.title) + '</div><div class="m">' + (t.priority !== "Medium" ? '<span class="pr-' + t.priority + '">' + t.priority + "</span>" : "") + (t.owner ? "<span>@" + esc(t.owner) + "</span>" : "") +
          (t.due ? '<span class="' + (late(t) ? "late" : "") + '">' + esc(fmtDate(t.due)) + "</span>" : "") + (t.phase ? "<span>#" + esc(t.phase) + "</span>" : "") + subChip(t).replace('class="subt', 'style="margin-left:0" class="subt') + "</div></div>";
      }).join("") + '<button class="add" data-add="' + s[0] + '">+ Add</button></div>';
    }).join("") + "</div>";
    var dragId = null;
    B.querySelectorAll(".kc").forEach(function (c) {
      c.addEventListener("dragstart", function (e) { dragId = c.getAttribute("data-t"); c.classList.add("dragging"); e.dataTransfer.setData("text/plain", dragId); e.dataTransfer.effectAllowed = "move"; });
      c.addEventListener("dragend", function () { c.classList.remove("dragging"); });
      c.addEventListener("click", function () { editTask(p.tasks.filter(function (t) { return t.id === c.getAttribute("data-t"); })[0]); });
    });
    B.querySelectorAll(".col").forEach(function (col) {
      col.addEventListener("dragover", function (e) { e.preventDefault(); col.classList.add("over"); });
      col.addEventListener("dragleave", function () { col.classList.remove("over"); });
      col.addEventListener("drop", function (e) {
        e.preventDefault(); col.classList.remove("over");
        var tid = e.dataTransfer.getData("text/plain") || dragId, t = p.tasks.filter(function (x) { return x.id === tid; })[0]; if (!t) return;
        // drop position: before the card under the pointer
        var after = null; col.querySelectorAll(".kc").forEach(function (k) { var r = k.getBoundingClientRect(); if (!after && e.clientY < r.top + r.height / 2 && k.getAttribute("data-t") !== tid) after = k.getAttribute("data-t"); });
        t.status = col.getAttribute("data-col"); if (t.status === "done") t.doneOn = today();
        p.tasks.splice(p.tasks.indexOf(t), 1);
        var at = after ? p.tasks.indexOf(p.tasks.filter(function (x) { return x.id === after; })[0]) : p.tasks.length;
        p.tasks.splice(at < 0 ? p.tasks.length : at, 0, t);
        touch(p); render();
      });
    });
    B.querySelectorAll("[data-add]").forEach(function (b) { b.addEventListener("click", function () { var t = { id: id("t"), title: "", status: b.getAttribute("data-add"), priority: "Medium", owner: "", due: "", phase: "", notes: "", created: today() }; editTask(t, true); }); });
  }
  function vNotes(B, p) {
    B.innerHTML = '<div class="filters"><button class="primary" id="addNote">Add note</button><button id="addDec">Log a decision</button><button id="addMeet">Meeting notes</button></div><div id="nl"></div>';
    var list = p.notes.slice().sort(function (a, b) { return b.date.localeCompare(a.date) || 0; });
    $("nl").innerHTML = list.length ? list.map(function (n) {
      return '<div class="note"><div class="nh"><span class="chip k-' + n.kind + '">' + (NKIND.filter(function (k) { return k[0] === n.kind; })[0] || [0, "Note"])[1] + "</span><span>" + esc(fmtDate(n.date)) + "</span><b>" + esc(n.title) + '</b><span class="acts"><button data-n="' + n.id + '">Edit</button></span></div>' + (n.body ? '<div class="md">' + md(n.body) + "</div>" : "") + "</div>";
    }).join("") : '<div class="empty">No notes yet. Log decisions here so you can find out later why something was done.</div>';
    function add(kind) { editNote({ id: id("n"), date: today(), kind: kind, title: "", body: "" }, true); }
    $("addNote").addEventListener("click", function () { add("note"); }); $("addDec").addEventListener("click", function () { add("decision"); }); $("addMeet").addEventListener("click", function () { add("meeting"); });
    B.querySelectorAll("[data-n]").forEach(function (b) { b.addEventListener("click", function () { editNote(p.notes.filter(function (n) { return n.id === b.getAttribute("data-n"); })[0]); }); });
  }
  function score(r) { var s = (+r.impact || 1) * (+r.likelihood || 1); return '<span class="sc ' + (s >= 6 ? "sc-hi" : s >= 3 ? "sc-md" : "sc-lo") + '">' + s + "</span>"; }
  function vRaid(B, p) {
    B.innerHTML = '<div class="filters"><button class="primary" id="addR">Add risk / issue</button><select id="fR"><option value="">All types</option>' + RAIDT.map(function (t) { return "<option" + (fR === t ? " selected" : "") + ">" + t + "</option>"; }).join("") +
      '</select><span class="hint">Score = impact × likelihood (each 1–3). 6+ is high.</span></div><div id="rl"></div>';
    var rows = p.raid.filter(function (r) { return !fR || r.type === fR; }).sort(function (a, b) { return (a.status === "Closed") - (b.status === "Closed") || b.impact * b.likelihood - a.impact * a.likelihood; });
    $("rl").innerHTML = rows.length ? '<table class="pt"><tr><th>Type</th><th>Item</th><th>Score</th><th>Owner</th><th>Action</th><th>Status</th></tr>' + rows.map(function (r) {
      return '<tr class="trow' + (r.status === "Closed" ? " done" : "") + '" data-r="' + r.id + '"><td>' + esc(r.type) + '</td><td class="tt">' + esc(r.title) + "</td><td>" + score(r) + "</td><td>" + esc(r.owner) + "</td><td>" + esc(r.action) + "</td><td>" + esc(r.status) + "</td></tr>";
    }).join("") + "</table>" : '<div class="empty">Nothing logged. Add risks (might happen), issues (happening now), assumptions and dependencies.</div>';
    $("fR").addEventListener("change", function () { fR = this.value; vRaid(B, p); });
    $("addR").addEventListener("click", function () { editRaid({ id: id("r"), type: fR || "Risk", title: "", detail: "", impact: 2, likelihood: 2, owner: "", status: "Open", action: "", date: today() }, true); });
    B.querySelectorAll("[data-r]").forEach(function (r) { r.addEventListener("click", function () { editRaid(p.raid.filter(function (x) { return x.id === r.getAttribute("data-r"); })[0]); }); });
  }


  // ---------- forecast (from the project's own history) ----------
  function addDays(d, n) { var x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + Math.round(n)); return x.toISOString().slice(0, 10); }
  function daysBetween(a, b) { return Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5); }
  function forecast(p) {
    var t = today(), open = p.tasks.filter(function (x) { return x.status !== "done"; }).length;
    var doneDates = p.tasks.filter(function (x) { return x.status === "done" && x.doneOn; }).map(function (x) { return x.doneOn; }).sort();
    var f = { open: open, note: "" };
    if (!open) { f.done = true; return f; }
    var first = doneDates[0] || (p.history && p.history[0] && p.history[0].d) || p.start || t;
    var span = Math.max(7, Math.min(28, daysBetween(first, t) || 7));
    var since = addDays(t, -span), since14 = addDays(t, -Math.min(14, span));
    var n = doneDates.filter(function (d) { return d >= since; }).length, n14 = doneDates.filter(function (d) { return d >= since14; }).length;
    var added = p.tasks.filter(function (x) { return x.created && x.created >= since; }).length;
    f.rate = n / span * 7; f.rate14 = n14 / Math.min(14, span) * 7; f.added = added / span * 7; f.span = span;
    if (n < 2) { f.note = "Not enough finished tasks yet to forecast (" + n + " in the last " + span + " days). Tick tasks off as they finish and this fills in."; return f; }
    var weeks = open / f.rate, lo = open / Math.max(f.rate, f.rate14), hi = open / Math.min(f.rate, f.rate14 || f.rate);
    f.date = addDays(t, weeks * 7); f.early = addDays(t, lo * 7); f.late = addDays(t, Math.min(hi, 104) * 7);
    if (f.added >= f.rate * 0.8 && added >= 2) f.note = "New tasks are being added nearly as fast as they're finished (" + f.added.toFixed(1) + " added vs " + f.rate.toFixed(1) + " done a week), so the finish date keeps moving.";
    return f;
  }
  function rag(p, f) {
    var why = [], lvl = 0, t = today();
    var lateT = p.tasks.filter(late), blocked = p.tasks.filter(function (x) { return x.status === "blocked"; });
    var hiR = p.raid.filter(function (r) { return r.status !== "Closed" && r.type !== "Issue" && r.impact * r.likelihood >= 6; });
    var issues = p.raid.filter(function (r) { return r.status !== "Closed" && r.type === "Issue"; });
    if (p.due && f.date && f.date > p.due) { var gap = daysBetween(p.due, f.date); if (gap > 14) { lvl = 2; why.push("forecast finish " + fmtDate(f.date) + " is " + gap + " days after the due date"); } else { lvl = Math.max(lvl, 1); why.push("forecast finish " + fmtDate(f.date) + " is just after the due date"); } }
    if (p.due && p.due < t && f.open) { lvl = 2; why.push("past the due date with " + f.open + " task" + (f.open > 1 ? "s" : "") + " open"); }
    if (lateT.length) { lvl = Math.max(lvl, lateT.length >= 3 ? 2 : 1); why.push(lateT.length + " overdue task" + (lateT.length > 1 ? "s" : "")); }
    if (blocked.length) { lvl = Math.max(lvl, 1); why.push(blocked.length + " blocked"); }
    if (hiR.length) { lvl = Math.max(lvl, 1); why.push(hiR.length + " high-scoring risk" + (hiR.length > 1 ? "s" : "") + " open"); }
    if (issues.length) { lvl = Math.max(lvl, 1); why.push(issues.length + " open issue" + (issues.length > 1 ? "s" : "")); }
    if (f.note && /keeps moving/.test(f.note)) { lvl = Math.max(lvl, 1); why.push("scope still growing"); }
    if (!why.length) why.push(f.done ? "all tasks done" : "no overdue or blocked work and no high risks");
    return { level: ["Green", "Amber", "Red"][lvl], why: why };
  }
  function phases(p) { var o = []; p.tasks.forEach(function (t) { var k = t.phase || ""; if (o.indexOf(k) < 0) o.push(k); }); return o; }
  function links(p) {
    var txt = [p.summary].concat(p.tasks.map(function (t) { return t.notes; }), p.notes.map(function (n) { return n.body; }), p.raid.map(function (r) { return r.detail; })).join("\n"), out = [], m, re = /https?:\/\/[^\s)>\]]+/g;
    while ((m = re.exec(txt))) if (out.indexOf(m[0]) < 0) out.push(m[0]);
    return out;
  }
  function tline(t, extra) {
    var b = []; if (t.owner) b.push(t.owner); if (t.due) b.push((late(t) ? "**overdue**, was due " : "due ") + fmtDate(t.due)); if (extra) b.push(extra);
    return "- " + t.title + (b.length ? " (" + b.join(", ") + ")" : "");
  }
  function firstPara(s) { return String(s || "").trim().split(/\n\s*\n/)[0] || ""; }
  var TODO = function (s) { return "_To do: " + s + "_"; };

  var DOCS = {
    status: { label: "Status update", build: function (p, f, R) {
      var t = today(), wk = addDays(t, -7), two = addDays(t, 14), L = [];
      var done = p.tasks.filter(function (x) { return x.status === "done"; }).length, n = p.tasks.length;
      L.push("# " + p.name + ": status update", "", "**Date:** " + fmtDate(t) + (p.owner ? " · **Owner:** " + p.owner : ""), "");
      L.push("**Overall: " + R.level + ".** " + R.why[0].charAt(0).toUpperCase() + R.why.join("; ").slice(1) + ".", "");
      L.push("**Progress:** " + done + " of " + n + " tasks done (" + (n ? Math.round(done / n * 100) : 0) + "%)." + (p.due ? " **Due:** " + fmtDate(p.due) + "." : ""));
      if (f.date) L.push("**Forecast finish:** " + fmtDate(f.date) + (f.early !== f.late ? " (likely between " + fmtDate(f.early) + " and " + fmtDate(f.late) + ")" : "") + ", based on " + f.rate.toFixed(1) + " tasks finished a week.");
      else if (!f.done && f.note) L.push("**Forecast:** " + f.note);
      L.push("");
      var recent = p.tasks.filter(function (x) { return x.status === "done" && x.doneOn && x.doneOn >= wk; });
      L.push("## Done in the last week", ""); L.push(recent.length ? recent.map(function (x) { return "- " + x.title; }).join("\n") : "- Nothing marked done this week."); L.push("");
      var doing = p.tasks.filter(function (x) { return x.status === "doing"; });
      L.push("## In progress", ""); L.push(doing.length ? doing.map(function (x) { return tline(x); }).join("\n") : "- Nothing marked in progress."); L.push("");
      var bl = p.tasks.filter(function (x) { return x.status === "blocked"; });
      if (bl.length) { L.push("## Blocked: help needed", ""); bl.forEach(function (x) { L.push(tline(x)); }); L.push(""); }
      var od = p.tasks.filter(late);
      if (od.length) { L.push("## Overdue", ""); od.forEach(function (x) { L.push(tline(x)); }); L.push(""); }
      var up = p.tasks.filter(function (x) { return x.status !== "done" && x.due && x.due >= t && x.due <= two; }).sort(function (a, b) { return a.due.localeCompare(b.due); });
      L.push("## Coming up (next 2 weeks)", ""); L.push(up.length ? up.map(function (x) { return tline(x); }).join("\n") : "- No dated tasks in the next 2 weeks."); L.push("");
      var rr = p.raid.filter(function (r) { return r.status !== "Closed"; }).sort(function (a, b) { return b.impact * b.likelihood - a.impact * a.likelihood; }).slice(0, 5);
      if (rr.length) { L.push("## Top risks and issues", "", "| Type | Item | Score | Owner | Action |", "|---|---|---|---|---|"); rr.forEach(function (r) { L.push("| " + [r.type, r.title, r.impact * r.likelihood, r.owner || "", r.action || ""].join(" | ") + " |"); }); L.push(""); }
      var dec = p.notes.filter(function (x) { return x.kind === "decision" && x.date >= addDays(t, -14); });
      if (dec.length) { L.push("## Decisions in the last 2 weeks", ""); dec.forEach(function (x) { L.push("- " + fmtDate(x.date) + ": " + x.title); }); L.push(""); }
      var asks = bl.map(function (x) { return "Unblock: " + x.title; }).concat(p.raid.filter(function (r) { return r.status !== "Closed" && !r.owner; }).map(function (r) { return "Needs an owner: " + r.title; }));
      L.push("## Asks", ""); L.push(asks.length ? asks.map(function (a) { return "- " + a; }).join("\n") : "- None this week."); 
      return L.join("\n");
    } },
    brief: { label: "Project brief", build: function (p, f, R) {
      var L = [], ph = phases(p), owners = uniq(p.tasks.map(function (t) { return t.owner; }).concat([p.owner], p.raid.map(function (r) { return r.owner; })));
      L.push("# " + p.name + ": project brief", "", "**Owner:** " + (p.owner || TODO("name")) + " · **Start:** " + (p.start ? fmtDate(p.start) : "-") + " · **Due:** " + (p.due ? fmtDate(p.due) : TODO("set a date")) + " · **Status:** " + p.status, "");
      L.push("## Purpose", "", firstPara(p.summary) || TODO("why this project exists and the problem it solves"), "");
      L.push("## Objectives", "", TODO("2–4 measurable outcomes, e.g. 'one destinations figure agreed by Careers and curriculum'"), "");
      L.push("## Scope", "");
      if (ph.length && !(ph.length === 1 && !ph[0])) {
        L.push("| Phase | Tasks | Dates |", "|---|---|---|");
        ph.forEach(function (k) { var ts = p.tasks.filter(function (t) { return (t.phase || "") === k; }), ds = ts.map(function (t) { return t.due; }).filter(Boolean).sort(); L.push("| " + (k || "General") + " | " + ts.length + " | " + (ds.length ? fmtDate(ds[0]) + (ds.length > 1 ? " to " + fmtDate(ds[ds.length - 1]) : "") : "-") + " |"); });
      } else L.push(p.tasks.length ? p.tasks.slice(0, 12).map(function (t) { return "- " + t.title; }).join("\n") : TODO("what's in and what's out"));
      L.push("", "**Out of scope:** " + TODO("anything people might assume is included but isn't"), "");
      L.push("## Deliverables", "");
      var del = ph.filter(Boolean); L.push(del.length ? del.map(function (k) { return "- " + k; }).join("\n") : TODO("the things that will exist at the end (reports, screens, documents)"));
      L.push("", "## People", "", owners.length ? owners.map(function (o) { return "- " + o; }).join("\n") : TODO("owner, sponsor, users, who signs off"), "");
      var rk = p.raid.filter(function (r) { return r.status !== "Closed"; });
      L.push("## Risks, assumptions and dependencies", "");
      if (rk.length) { L.push("| Type | Item | Score | Mitigation |", "|---|---|---|---|"); rk.forEach(function (r) { L.push("| " + [r.type, r.title, r.impact * r.likelihood, r.action || ""].join(" | ") + " |"); }); }
      else L.push(TODO("what could go wrong, and what we're relying on"));
      var dec = p.notes.filter(function (x) { return x.kind === "decision"; });
      if (dec.length) { L.push("", "## Decisions so far", ""); dec.forEach(function (x) { L.push("- " + fmtDate(x.date) + ": " + x.title); }); }
      L.push("", "## Timeline", "", (p.start ? "- Start: " + fmtDate(p.start) + "\n" : "") + (p.due ? "- Due: " + fmtDate(p.due) + "\n" : "") + (f.date ? "- Current forecast: " + fmtDate(f.date) : "- Forecast: not enough history yet"));
      if ((p.diagrams || []).length) { L.push("", "## Process", ""); p.diagrams.forEach(function (d) { L.push("![" + d.name + "](../diagrams/" + dfile(d) + ".svg)"); }); }
      L.push("", "## Success measures", "", TODO("how we'll know it worked"), "", "## Sign-off", "", TODO("who approves, and when"));
      return L.join("\n");
    } },
    closure: { label: "Closure report", build: function (p, f, R) {
      var L = [], done = p.tasks.filter(function (t) { return t.status === "done"; }), open = p.tasks.filter(function (t) { return t.status !== "done"; });
      var lastDone = done.map(function (t) { return t.doneOn; }).filter(Boolean).sort().pop();
      L.push("# " + p.name + ": closure report", "", "**Owner:** " + (p.owner || "-") + " · **Closed:** " + fmtDate(today()), "");
      L.push("## Summary", "", firstPara(p.summary) || TODO("what the project set out to do"), "", TODO("one or two sentences on the outcome"), "");
      L.push("## Dates", "", "| | Planned | Actual |", "|---|---|---|", "| Start | " + (p.start ? fmtDate(p.start) : "-") + " | " + (p.start ? fmtDate(p.start) : "-") + " |", "| Finish | " + (p.due ? fmtDate(p.due) : "-") + " | " + (lastDone ? fmtDate(lastDone) : "-") + " |");
      if (p.due && lastDone) { var g = daysBetween(p.due, lastDone); L.push("", g > 0 ? "Finished " + g + " days late." : g < 0 ? "Finished " + (-g) + " days early." : "Finished on the due date."); }
      L.push("", "## Delivered (" + done.length + ")", "");
      phases(p).forEach(function (k) { var ts = done.filter(function (t) { return (t.phase || "") === k; }); if (!ts.length) return; if (k) L.push("**" + k + "**", ""); ts.forEach(function (t) { L.push("- " + t.title); }); L.push(""); });
      L.push("## Not delivered (" + open.length + ")", ""); L.push(open.length ? open.map(function (t) { return "- " + t.title + " " + TODO("dropped, moved to another project, or handed over?"); }).join("\n") : "- Everything planned was delivered.");
      var iss = p.raid.filter(function (r) { return r.type === "Issue" || r.status === "Closed"; });
      L.push("", "## Issues and risks along the way", ""); L.push(iss.length ? iss.map(function (r) { return "- " + r.type + ": " + r.title + (r.status === "Closed" ? " (closed)" : " (**still open**)") + (r.action ? ": " + r.action : ""); }).join("\n") : "- None logged.");
      var dec = p.notes.filter(function (x) { return x.kind === "decision"; });
      if (dec.length) { L.push("", "## Key decisions", ""); dec.forEach(function (x) { L.push("- " + fmtDate(x.date) + ": " + x.title); }); }
      L.push("", "## Lessons learned", "", "- What went well: " + TODO(""), "- What didn't: " + TODO(""), "- Do differently next time: " + TODO(""));
      L.push("", "## Handover", "", "- Who looks after it now: " + TODO(""), "- Where things live: " + (links(p).length ? links(p).join(", ") : TODO("report paths, repos, documents")));
      return L.join("\n");
    } },
    readme: { label: "README / handover", build: function (p, f, R) {
      var L = [], lk = links(p), owners = uniq(p.tasks.map(function (t) { return t.owner; }).concat([p.owner]));
      L.push("# " + p.name, "", p.summary ? p.summary.trim() : TODO("what this is and who uses it"), "");
      L.push("## Status", "", "- " + p.status + ", " + p.tasks.filter(function (t) { return t.status === "done"; }).length + "/" + p.tasks.length + " tasks done" + (p.due ? ", due " + fmtDate(p.due) : ""), "");
      L.push("## How it's put together", "");
      var ph = phases(p).filter(Boolean); L.push(ph.length ? ph.map(function (k) { return "- **" + k + "**: " + p.tasks.filter(function (t) { return t.phase === k; }).map(function (t) { return t.title; }).slice(0, 6).join("; "); }).join("\n") : TODO("main parts, e.g. SQL views, SSRS report, schedule"));
      L.push("", "## Open items", ""); var op = p.tasks.filter(function (t) { return t.status !== "done"; }); L.push(op.length ? op.map(function (t) { return tline(t); }).join("\n") : "- None.");
      L.push("", "## Contacts", "", owners.length ? owners.map(function (o) { return "- " + o; }).join("\n") : TODO("who to ask"));
      var dec = p.notes.filter(function (x) { return x.kind === "decision"; });
      if (dec.length) { L.push("", "## Decision log", "", "| Date | Decision | Why |", "|---|---|---|"); dec.forEach(function (x) { L.push("| " + x.date + " | " + x.title + " | " + (x.body || "").replace(/\n+/g, " ").replace(/\|/g, "/") + " |"); }); }
      var kr = p.raid.filter(function (r) { return r.status !== "Closed"; });
      if (kr.length) { L.push("", "## Known issues and risks", ""); kr.forEach(function (r) { L.push("- " + r.type + ": " + r.title); }); }
      if ((p.previs || []).length) { L.push("", "## Previs", ""); p.previs.forEach(function (e) { L.push("- [" + e.name + "](../previs/" + pvfile(e) + ".html)"); }); }
      if ((p.pages || []).length) { L.push("", "## Docs", ""); p.pages.forEach(function (g) { L.push("- [" + g.name + "](../pages/" + pgfile(g) + ".md)" + (g.tags ? " · " + g.tags : "")); }); }
      if ((p.queries || []).length) { L.push("", "## SQL", "", "| Query | Database | What it does |", "|---|---|---|"); p.queries.forEach(function (q) { L.push("| [" + q.name + "](../sql/" + qfile(q) + ".sql) | " + (q.db || "") + " | " + (q.desc || "").replace(/\n+/g, " ").replace(/\|/g, "/") + " |"); }); }
      if ((p.diagrams || []).length) { L.push("", "## Diagrams", ""); p.diagrams.forEach(function (d) { L.push("![" + d.name + "](../diagrams/" + dfile(d) + ".svg)"); }); }
      L.push("", "## Links", "", lk.length ? lk.map(function (u) { return "- " + u; }).join("\n") : TODO("report server paths, repo, documentation"));
      return L.join("\n");
    } }
  };
  var docType = "status";
  var AI = [["claude", "Claude"], ["chatgpt", "ChatGPT"], ["copilot", "Microsoft Copilot"], ["gemini", "Gemini"], ["other", "Any AI"]];
  var aiTool = (function () { try { return localStorage.getItem("bitk.projects.ai") || "claude"; } catch (e) { return "claude"; } })(), aiShort = false;
  // A compact version of the project for tools that limit how much you can paste in.
  function shortMarkdown(p) {
    var t = today(), L = ["# " + p.name, "", "Status: " + p.status + (p.owner ? " · Owner: " + p.owner : "") + (p.start ? " · Start: " + p.start : "") + (p.due ? " · Due: " + p.due : ""), ""];
    if (p.summary) L.push(firstPara(p.summary).slice(0, 600), "");
    var done = p.tasks.filter(function (x) { return x.status === "done"; });
    L.push("Done: " + done.length + " of " + p.tasks.length + " tasks." + (done.length ? " Recently: " + done.filter(function (x) { return x.doneOn; }).sort(function (a, b) { return b.doneOn.localeCompare(a.doneOn); }).slice(0, 5).map(function (x) { return x.title; }).join("; ") + "." : ""), "");
    L.push("Open tasks:");
    p.tasks.filter(function (x) { return x.status !== "done"; }).slice(0, 25).forEach(function (x) { L.push("- " + x.title + " [" + statusLabel(x.status) + (x.owner ? ", " + x.owner : "") + (x.due ? ", due " + x.due + (late(x) ? " OVERDUE" : "") : "") + (x.phase ? ", " + x.phase : "") + "]"); });
    var rr = p.raid.filter(function (r) { return r.status !== "Closed"; }).sort(function (a, b) { return b.impact * b.likelihood - a.impact * a.likelihood; }).slice(0, 5);
    if (rr.length) { L.push("", "Top open risks/issues:"); rr.forEach(function (r) { L.push("- " + r.type + ": " + r.title + " (score " + r.impact * r.likelihood + (r.owner ? ", " + r.owner : "") + (r.action ? "; action: " + r.action : "") + ")"); }); }
    var dec = p.notes.filter(function (x) { return x.kind === "decision"; }).sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 5);
    if (dec.length) { L.push("", "Recent decisions:"); dec.forEach(function (x) { L.push("- " + x.date + ": " + x.title); }); }
    return L.join("\n");
  }
  function aiPrompt(p, kind, tool, short) {
    var what = { status: "a short weekly status update for my manager", brief: "a project brief (one to two pages) to agree scope with stakeholders", closure: "a project closure report", readme: "a README / handover document for whoever supports this next" }[kind];
    var f = forecast(p), R = rag(p, f);
    var calc = "Overall status: " + R.level + ". Reasons: " + R.why.join("; ") + "." + (f.date ? " Forecast finish: " + f.date + " (likely " + f.early + " to " + f.late + "), from " + f.rate.toFixed(1) + " tasks finished a week." : f.done ? " All tasks are done." : " No forecast yet: " + f.note) + " Today is " + today() + ".";
    var data = short ? shortMarkdown(p) : toMarkdown(p).replace(/\n## Diagrams\n[\s\S]*?(?=\n_Saved from)/, "\n");
    var dg = (p.diagrams || []).filter(function (d) { return d.mermaid; });
    var qs = p.queries || [];
    var scr = p.screens || [];
    if (scr.length) data += "\n\n## Screen Designer screens in this project\n" + scr.map(function (sc) { var I = parseScreen(sc), pg = I.pages[I.pages.length - 1]; return "- " + sc.name + (sc.title ? " (" + sc.title + ")" : "") + (pg ? ": DataLinks " + pg.datalinks.map(function (d) { return d.name; }).join(", ") + (pg.checks.filter(function (c) { return c.level !== "info"; }).length ? "; open checks: " + pg.checks.filter(function (c) { return c.level !== "info"; }).map(function (c) { return c.text; }).join(" / ") : "") : ""); }).join("\n");
    if (qs.length) data += "\n\n## SQL queries in this project\n" + qs.map(function (q) { return "- " + q.name + (q.db ? " (" + q.db + ")" : "") + (q.desc ? ": " + q.desc.replace(/\n+/g, " ") : ""); }).join("\n");
    if (dg.length) data += "\n\n## Process diagrams (Mermaid flowchart syntax)\n" + dg.map(function (d) { return "\n### " + d.name + "\n```mermaid\n" + (short && d.mermaid.length > 2500 ? d.mermaid.slice(0, 2500) + "\n%% (trimmed)" : d.mermaid) + "\n```"; }).join("\n");
    var rules = [
      "Write " + what + " for the project below.",
      "Use UK English. Keep it plain and concise, with headings and bullet points, in Markdown.",
      "Use only the project data given. Don't invent names, dates, figures or outcomes. Where something is missing, put a clearly marked placeholder like [To confirm: ...].",
      "Use the overall status, reasons and forecast exactly as given; they were calculated from the task history."
    ];
    if (tool === "copilot" || tool === "gemini") rules.push("Don't search the web or my files for this; everything you need is below.");
    if (tool === "claude") {
      return rules.join("\n") + "\n\n<calculated_status>\n" + calc + "\n</calculated_status>\n\n<project_data>\n" + data + "\n</project_data>";
    }
    return rules.join("\n") + "\n\nCALCULATED STATUS: " + calc + "\n\n=== PROJECT DATA START ===\n" + data + "\n=== PROJECT DATA END ===";
  }
  function claudePrompt(p, kind) { return aiPrompt(p, kind, "claude", false); }
  // ---------- Screens (Screen Designer .uafx exports) ----------
  var selS = null;
  function sfile(sc) { if (!sc.file) sc.file = slug(sc.name || "screen") + "-" + sc.id.slice(-4); return sc.file; }
  function parseScreen(sc) { try { return UAFX.parse(sc.xml); } catch (e) { return { pages: [], error: e.message }; } }
  function addScreen(p, name, text) {
    var info = UAFX.parse(text), now = new Date().toISOString(), nm = info.screenName || name.replace(/\.uafx$/i, "");
    p.screens = p.screens || [];
    var ex = p.screens.filter(function (x) { return x.name.toLowerCase() === nm.toLowerCase(); })[0];
    if (ex) {
      if (ex.xml === text) return { sc: ex, same: true };
      ex.hist = ex.hist || []; ex.hist.push({ at: ex.updated, xml: ex.xml, file: ex.src }); if (ex.hist.length > 3) ex.hist.shift();
      ex.xml = text; ex.title = info.title; ex.src = name; ex.updated = now; return { sc: ex, replaced: true };
    }
    var sc = { id: id("s"), name: nm, title: info.title || "", src: name, xml: text, notes: "", added: now, updated: now, hist: [] };
    p.screens.push(sc); return { sc: sc };
  }
  // A made-up screen for the example project and the "Load example" button (no real screen content)
  function exampleUafx() {
    function anc(inner, at) { return "<UAF_ANC_Entity Type='" + (/PageConfig/.test(inner) ? 12 : 16) + "' UAFSchemaVersion='1' CreatedBy='example' CreatedDate='" + at + "' UpdatedBy='example' UpdatedDate='" + at + "' Comment='Example screen' JobNumber='' IssueNumber=''><UAF><SchemaVersion>1</SchemaVersion><UAFEntity><EntityVersion>51.0.1</EntityVersion>" + inner + "</UAFEntity></UAF></UAF_ANC_Entity>"; }
    function x(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
    function dl(idn, name, sql, single) { return anc("<DataLinkEntity><ID>" + idn + "</ID><DataSourceID>1</DataSourceID><DataLinkName>" + name + "</DataLinkName><DataLookup>" + x(sql) + "</DataLookup><ExpectedResultType>" + (single ? 1 : 0) + "</ExpectedResultType><MaximumRows>" + (single ? 0 : 200) + "</MaximumRows><UpdatedDate>01/Sep/2026 10:00:00</UpdatedDate><Deleted>false</Deleted></DataLinkEntity>", "01/Sep/2026 10:00:00"); }
    function col(idn, name, text, extra, attrs) { return "<ControlColumnConfigEntity><ColumnConfigID>" + idn + "</ColumnConfigID><ColumnName>" + name + "</ColumnName><DisplayText>" + x(text) + "</DisplayText><SequenceNumber>" + (idn % 100) + "</SequenceNumber>" + (extra || "") + "<TableColumn>" + name + "</TableColumn><CUSTOMATTRIBUTES>" + x(attrs || "CSSSTYLE=ParagraphStyle") + "</CUSTOMATTRIBUTES></ControlColumnConfigEntity>"; }
    function ctl(idn, name, type, view, parent, attrs, cols, html) { return "<ControlConfigEntity><ControlConfigID>" + idn + "</ControlConfigID>" + (view ? "<ViewName>" + view + "</ViewName>" : "") + "<ConfigType>" + type + "</ConfigType><SequenceNumber>" + (idn % 10) + "</SequenceNumber><ControlName>" + name + "</ControlName><CUSTOMATTRIBUTES>" + x(attrs || "") + "</CUSTOMATTRIBUTES>" + (html ? "<HTMLTEMPLATE>" + x(html) + "</HTMLTEMPLATE>" : "") + (parent ? "<ParentID>" + parent + "</ParentID>" : "") + (cols || "") + "</ControlConfigEntity>"; }
    var HID = "|VISIBLEXS=False|VISIBLESM=False|VISIBLEMD=False|VISIBLELG=False", ACC = '|EVENTHANDLER={"ControlledBy":{"Control":"AccessFormatter","Column":"ACCESS","Value":"1"},"IsInverse":true,"ClassNames":"hidden"}';
    var dls = dl(9001, "DestList", "SELECT * FROM (\n  SELECT l.ID, l.LEARNER_REF, l.FIRST_NAME, l.LAST_NAME, l.COURSE,\n         d.DESTINATION, d.RECORDED_ON, 'Save' AS BUTTON\n  FROM EXAMPLE_LEARNERS l\n  OUTER APPLY (\n      SELECT TOP 1 x.DESTINATION, x.RECORDED_ON\n      FROM EXAMPLE_DESTINATIONS x\n      WHERE x.LEARNER_REF = l.LEARNER_REF\n      ORDER BY x.RECORDED_ON DESC) d\n  WHERE l.END_DATE >= '31/07/2026'\n) q\nWHERE {{search}}\nORDER BY q.LAST_NAME") +
      dl(9002, "DestDetail", "SELECT * FROM (\n  SELECT l.ID, l.PHONE, l.EMAIL\n  FROM EXAMPLE_LEARNERS l\n) sq\nWHERE 1=1\n{{parent:DestList:ID}}", true) +
      dl(9003, "Access", "SELECT CASE WHEN EXISTS (SELECT NULL FROM GROUP_LINKS WHERE GROUP_DEFS_ID IN (999) AND PERSON_CODE = u.EBS_PERSON_CODE) THEN 1 END ACCESS\nFROM USERS u\nWHERE u.NAME = {GLOBAL:UserName}", true);
    var page = "<PageConfigEntity><PageConfigID>9100</PageConfigID><ScreenName>U_ExampleDestinations</ScreenName><Title>Example destinations check (made up)</Title><UpdatedDate>01/Sep/2026 10:05:00</UpdatedDate>" +
      "<PageDefinitionEntity><PageDefinitionID>9101</PageDefinitionID><Description>U_ExampleDestinations_v1</Description><PageContext>General</PageContext></PageDefinitionEntity>" +
      [9001, 9002, 9003].map(function (n) { return "<ConfigDataLinkEntity><DataLinkID>" + n + "</DataLinkID></ConfigDataLinkEntity>"; }).join("") +
      ctl(9201, "DataFormatter", 75, "", "", "CSSSTYLE=PrimaryBorder" + ACC, col(9301, "", "", "", "SPANSM=12")) +
      ctl(9202, "DestGrid", 76, "DestList", 9301, "CSSSTYLE=Primary|USERTABLE=UT_EXAMPLE_DESTINATIONS|EXPANDERCONTENTCONTROL=DestDetailPanel",
        col(9401, "LEARNER_REF", "Learner ref") + col(9402, "FIRST_NAME", "First name") + col(9403, "LAST_NAME", "Last name") + col(9404, "COURSE", "Course") +
        col(9405, "DESTINATION", "Destination", "<Editable>-1</Editable><LookUpSqlParam1>U_DESTINATIONS</LookUpSqlParam1>", "CSSSTYLE=Primary|WRITEBACKFIELD=DESTINATION") +
        col(9406, "LEARNER_REF_WB", "Learner ref", "<Editable>-1</Editable>", "WRITEBACKFIELD=LEARNER_REF" + HID) + col(9407, "BUTTON", "", "", "ISSUBMIT=True|ROUTE=RestServiceWriteback")) +
      ctl(9203, "DestDetailPanel", 4, "DestDetail", "", "DISPLAYINLINE=True" + HID, col(9501, "PHONE", "Phone") + col(9502, "EMAIL", "Email")) +
      ctl(9204, "AccessFormatter", 75, "Access", "", "CSSSTYLE=DataFormatterBorder1Style" + HID, col(9601, "ACCESS", "Access", "", HID)) +
      ctl(9205, "RowColours", 97, "", 9301, "CSSSTYLE=DataFormatterBorder1Style", "", "<style>\n.dest-missing { background: #fff1cc; }\n</style>") +
      "</PageConfigEntity>";
    return "<?xml version='1.0' encoding='utf-8'?><UAFEntities xmlType='True' DeltaXML='False'>" + dls + anc(page, "01/Sep/2026 10:05:00") + "</UAFEntities>";
  }
  function vScreens(B, p) {
    var ss = p.screens || [];
    if (selS && !ss.some(function (x) { return x.id === selS; })) selS = null;
    if (!selS && ss.length) selS = ss[0].id;
    B.innerHTML = '<div class="filters"><button class="primary" id="scAdd">Upload .uafx</button><input type="file" id="scFile" accept=".uafx,.xml" multiple hidden>' +
      '<span class="hint">Screen Designer exports. Kept with the project and saved as <code>screens/*.uafx</code> to a folder or GitHub. You can also drop files here. Uploading the same screen again replaces it (the last 3 copies are kept).</span></div><div id="scMsg" class="hint"></div>' +
      (ss.length ? '<div class="scw"><div class="qlist" id="scItems"></div><div class="sced" id="scEd"></div></div>'
        : '<div class="empty">No screens yet. In Screen Designer, export a page or screen (.uafx) and upload it here to keep it with the project, read its DataLinks and layout, and check it for common problems. <button id="scEx" style="min-height:0;padding:3px 10px;font-size:13px">Load a made-up example</button></div>');
    function importFiles(files) {
      var left = files.length, msgs = [];
      Array.prototype.forEach.call(files, function (f) {
        var r = new FileReader();
        r.onload = function () {
          try { var res = addScreen(p, f.name, r.result); selS = res.sc.id; msgs.push(res.same ? f.name + ": already here, unchanged." : res.replaced ? f.name + ": replaced " + res.sc.name + " (previous copy kept)." : f.name + ": added as " + res.sc.name + "."); }
          catch (e) { msgs.push(f.name + ": " + e.message); }
          if (!--left) { touch(p); render(); var M = $("scMsg"); if (M) M.textContent = msgs.join(" "); }
        };
        r.readAsText(f);
      });
    }
    $("scAdd").addEventListener("click", function () { $("scFile").click(); });
    if ($("scEx")) $("scEx").addEventListener("click", function () { var r = addScreen(p, "U_ExampleDestinations.uafx", exampleUafx()); r.sc.notes = "Made-up example to show what the Screens tab reads. Remove it when you add your own."; selS = r.sc.id; touch(p); render(); });
    $("scFile").addEventListener("change", function () { importFiles(this.files); this.value = ""; });
    B.addEventListener("dragover", function (e) { if (e.dataTransfer && Array.prototype.some.call(e.dataTransfer.items || [], function (i) { return i.kind === "file"; })) e.preventDefault(); });
    B.addEventListener("drop", function (e) { var fl = Array.prototype.filter.call(e.dataTransfer.files || [], function (f) { return /\.(uafx|xml)$/i.test(f.name); }); if (fl.length) { e.preventDefault(); importFiles(fl); } });
    if (!ss.length) return;
    var parsed = {}, verSel = {};
    function info(sc) { return parsed[sc.id] || (parsed[sc.id] = parseScreen(sc)); }
    function drawList() {
      $("scItems").innerHTML = ss.slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (sc) {
        var I = info(sc), pg = I.pages[I.pages.length - 1], bad = pg ? pg.checks.filter(function (c) { return c.level === "bad"; }).length : 0;
        return '<button class="qi' + (sc.id === selS ? " on" : "") + '" data-s="' + sc.id + '"><b>' + esc(sc.name) + (bad ? ' <span class="fixn">' + bad + " to fix</span>" : "") + "</b><span>" +
          esc((sc.title || "") + " · " + I.pages.length + " page version" + (I.pages.length === 1 ? "" : "s")) + "</span></button>";
      }).join("");
      $("scItems").querySelectorAll("[data-s]").forEach(function (b) { b.addEventListener("click", function () { selS = b.getAttribute("data-s"); drawList(); drawEd(); }); });
    }
    function tree(list) {
      if (!list.length) return "";
      return "<ul>" + list.map(function (c) {
        var vis = c.cols.filter(function (k) { return k.name; }), hid = vis.filter(function (k) { return k.hidden; }).length, ed = vis.filter(function (k) { return k.editable; }).length;
        var bits = [c.view ? "DataLink " + c.view : "", vis.length ? vis.length + " columns" + (hid ? " (" + hid + " hidden" + (ed ? ", " + ed + " editable" : "") + ")" : ed ? " (" + ed + " editable)" : "") : "",
          c.attrs.USERTABLE ? "writes to " + c.attrs.USERTABLE : "", c.attrs.EXPANDERCONTENTCONTROL ? "expands to " + c.attrs.EXPANDERCONTENTCONTROL : "",
          c.event && c.event.ControlledBy ? (c.event.IsInverse ? "shown when " : "hidden when ") + c.event.ControlledBy.Control + "." + c.event.ControlledBy.Column + " = " + c.event.ControlledBy.Value : "",
          c.hidden ? "hidden" : ""].filter(Boolean);
        var head = "<b>" + esc(c.name) + '</b><span class="ty">' + esc(c.typeName) + "</span>" + (bits.length ? ' <span class="hint">' + esc(bits.join(" · ")) + "</span>" : "");
        var table = vis.length ? "<table><tr><th>Column</th><th>Label</th><th>Notes</th></tr>" + vis.map(function (k) {
          var n = [k.hidden ? "hidden" : "", k.editable ? "editable" : "", k.required ? "required" : "", k.writeback ? "writes " + k.writeback : "", k.lookup ? "lookup " + k.lookup : "", k.link ? (k.link.action || "link") + " → " + k.link.to : ""].filter(Boolean).join(", ");
          return '<tr class="' + (k.hidden ? "hid" : "") + '"><td>' + esc(k.name) + "</td><td>" + esc(k.text) + "</td><td>" + esc(n) + "</td></tr>";
        }).join("") + "</table>" : "";
        return "<li>" + (table ? "<details><summary>" + head + "</summary>" + table + "</details>" : head) + tree(c.children) + "</li>";
      }).join("") + "</ul>";
    }
    function drawEd() {
      var sc = ss.filter(function (x) { return x.id === selS; })[0], E = $("scEd"); if (!sc) { E.innerHTML = ""; return; }
      var I = info(sc);
      if (!I.pages.length) { E.innerHTML = '<p style="color:var(--danger)">' + esc(I.error || "No pages found in this file.") + '</p><div class="scbar"><button id="scDel">Remove</button></div>'; $("scDel").onclick = remove; return; }
      var vi = verSel[sc.id] != null ? verSel[sc.id] : I.pages.length - 1, pg = I.pages[vi];
      var html = '<div class="scbar" style="margin-bottom:6px"><h3 style="margin:0;flex:1">' + esc(pg.screen) + ' <span class="hint">' + esc(pg.title) + "</span></h3>" +
        (I.pages.length > 1 ? '<select id="scVer" title="Page versions in this file">' + I.pages.map(function (x, i) { return '<option value="' + i + '"' + (i === vi ? " selected" : "") + ">" + esc(x.version || "Page " + x.id) + " · " + esc(x.updated) + "</option>"; }).join("") + "</select>" : "") +
        '<button id="scDl">Download .uafx</button><button id="scUp">Replace…</button><button id="scDel">Remove</button></div>' +
        '<div class="meta"><span>Version: <b>' + esc(pg.version || "–") + "</b></span><span>Context: " + esc(pg.context || "–") + (pg.params.length ? " (" + esc(pg.params.map(function (x) { return x.name + (x.test ? " e.g. " + x.test : ""); }).join(", ")) + ")" : "") + "</span>" +
        "<span>Last change: " + esc(pg.updated) + (pg.meta.by ? " by " + esc(pg.meta.by) : "") + "</span>" + (pg.meta.comment ? "<span>Comment: “" + esc(pg.meta.comment) + "”</span>" : "") +
        "<span>File: " + esc(sc.src || "") + "</span>" + (sc.hist && sc.hist.length ? "<span>" + sc.hist.length + " older cop" + (sc.hist.length === 1 ? "y" : "ies") + " kept</span>" : "") + "</div>";
      html += "<h3>Checks</h3>" + (pg.checks.length ? '<ul class="chk">' + pg.checks.map(function (c) { return '<li class="' + c.level + '"><b>' + (c.level === "bad" ? "Fix" : c.level === "warn" ? "Check" : "Note") + "</b>" + esc(c.text) + "</li>"; }).join("") + "</ul>" : '<p class="hint">Nothing found.</p>');
      html += "<h3>DataLinks (" + pg.datalinks.length + ")</h3>" + pg.datalinks.map(function (d, i) {
        var apply = /\b(OUTER|CROSS)\s+APPLY\b|\bSTRING_AGG\s*\(/i.test(d.sql || "");
        return '<details class="dl"><summary><b>' + esc(d.name) + '</b><span class="ty">' + (d.single ? "one row" : "list" + (d.maxRows ? ", max " + d.maxRows : "")) + "</span>" + (apply ? '<span class="vw">APPLY / STRING_AGG</span>' : "") + '<span class="hint">' + (d.sql || "").split("\n").length + " lines</span></summary>" +
          (d.sql ? "<pre>" + esc(d.sql) + '</pre><div class="acts"><button data-dc="' + i + '">Copy SQL</button><button data-ds="' + i + '">Add to SQL store</button><button data-dk="' + i + '">Check in SQL Checker</button>' + (apply ? '<button data-df="' + i + '" class="primary">Fix for EBS</button>' : "") + "</div>" : '<p class="hint" style="padding:0 10px">No SQL in this file.</p>') + "</details>";
      }).join("");
      html += "<h3>Layout</h3><ul class=\"tree\">" + tree(pg.roots).replace(/^<ul>|<\/ul>$/g, "") + "</ul>";
      var htmls = pg.controls.filter(function (c) { return c.html && c.html.trim(); });
      if (htmls.length) html += "<h3>Custom HTML (" + htmls.length + ")</h3>" + htmls.map(function (c, i) { return '<details class="dl"><summary><b>' + esc(c.name) + '</b><span class="hint">' + c.html.split("\n").length + ' lines</span></summary><pre>' + esc(c.html) + '</pre><div class="acts"><button data-hc="' + i + '">Copy</button></div></details>'; }).join("");
      html += '<h3>Notes</h3><textarea id="scNotes" rows="3" style="width:100%;box-sizing:border-box" placeholder="What this screen is for, where it is in Ontrack, who uses it…">' + esc(sc.notes || "") + "</textarea>";
      E.innerHTML = html;
      function flash(b, t) { var o = b.textContent; b.textContent = t; setTimeout(function () { b.textContent = o; }, 1400); }
      function copy(b, t) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { flash(b, "Copied"); }, function () { flash(b, "Copy failed"); }); }
      if ($("scVer")) $("scVer").onchange = function () { verSel[sc.id] = +this.value; drawEd(); };
      $("scDl").onclick = function () { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([sc.xml], { type: "application/xml" })); a.download = sc.src && /\.uafx$/i.test(sc.src) ? sc.src : sfile(sc) + ".uafx"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); };
      $("scUp").onclick = function () { $("scFile").click(); };
      function remove() { if (!confirm("Remove " + sc.name + " from this project?")) return; p.screens = p.screens.filter(function (x) { return x !== sc; }); selS = null; touch(p); render(); }
      $("scDel").onclick = remove;
      E.querySelectorAll("[data-dc]").forEach(function (b) { b.onclick = function () { copy(b, pg.datalinks[+b.getAttribute("data-dc")].sql); }; });
      E.querySelectorAll("[data-hc]").forEach(function (b) { b.onclick = function () { copy(b, htmls[+b.getAttribute("data-hc")].html); }; });
      E.querySelectorAll("[data-ds]").forEach(function (b) { b.onclick = function () {
        var d = pg.datalinks[+b.getAttribute("data-ds")], nm = sc.name + " · " + d.name, ex = (p.queries || []).filter(function (q) { return q.name === nm; })[0];
        if (ex) { if (ex.sql !== d.sql) { qHist(ex); ex.sql = d.sql; ex.updated = new Date().toISOString(); } }
        else ex = newQuery(p, nm, d.sql, { db: "EBS", tags: "screen", desc: "DataLink " + d.name + " on Screen Designer screen " + sc.name + (pg.version ? " (" + pg.version + ")" : "") });
        selQ = ex.id; touch(p); flash(b, "Added ✓");
      }; });
      function give(tool, page, d) { if (window.BITK && BITK.give({ tool: tool, files: [{ name: slug(sc.name + "-" + d.name) + ".sql", text: d.sql }] })) window.open("../" + page + "/index.html", "_blank"); }
      E.querySelectorAll("[data-dk]").forEach(function (b) { b.onclick = function () { give("sql", "sql-checker", pg.datalinks[+b.getAttribute("data-dk")]); }; });
      E.querySelectorAll("[data-df]").forEach(function (b) { b.onclick = function () { give("ebsfix", "ebs-fixer", pg.datalinks[+b.getAttribute("data-df")]); }; });
      var nt; $("scNotes").addEventListener("input", function () { var v = this.value; clearTimeout(nt); nt = setTimeout(function () { sc.notes = v; touch(p); }, 400); });
    }
    drawList(); drawEd();
  }

  function vDocs(B, p) {
    var f = forecast(p), R = rag(p, f);
    B.innerHTML = '<div class="fc"><span class="rag rag-' + R.level + '">' + R.level + '</span> ' + esc(R.why.join("; ")) + ".<br>" +
      (f.done ? "All tasks are done." : f.date ? "<strong>Forecast finish: " + esc(fmtDate(f.date)) + "</strong>" + (f.early !== f.late ? " (likely " + esc(fmtDate(f.early)) + " to " + esc(fmtDate(f.late)) + ")" : "") + ", at " + f.rate.toFixed(1) + " tasks a week over the last " + f.span + " days, with " + f.open + " left." + (p.due ? " Due " + esc(fmtDate(p.due)) + "." : "") : esc(f.note)) +
      (f.date && f.note ? '<br><span class="hint">' + esc(f.note) + "</span>" : "") + "</div>" +
      '<div class="doctypes">' + Object.keys(DOCS).map(function (k) { return '<button data-doc="' + k + '" class="' + (k === docType ? "on" : "") + '">' + DOCS[k].label + "</button>"; }).join("") +
      '<span class="sep" style="width:1px;background:var(--border);margin:0 4px"></span><button id="dCopy">Copy</button><button id="dDown">Download .md</button><button id="dFolder">Save to project folder</button><button id="dGh">Save to GitHub</button></div><div class="doctypes" style="align-items:center"><span class="hint">AI prompt for a fuller write-up:</span><select id="aiSel" aria-label="AI tool" style="min-height:0;padding:4px 8px">' + AI.map(function (a) { return '<option value="' + a[0] + '"' + (a[0] === aiTool ? " selected" : "") + ">" + a[1] + "</option>"; }).join("") + '</select>' +
      '<label class="hint" style="display:flex;gap:5px;align-items:center"><input type="checkbox" id="aiShort"' + (aiShort ? " checked" : "") + '> Short version</label><button id="dPrompt">Copy prompt</button><button id="dPromptDl" title="Save the prompt as a text file you can attach">Download prompt</button><span class="hint" id="aiLen"></span></div>' +
      '<p class="hint" style="margin-top:0">Drafted from this project\'s tasks, dates, risks and decisions. Edit on the left; the preview updates. Lines in <em>italics</em> starting "To do" are gaps it can\'t fill from the data.</p>' +
      '<div class="docs"><textarea id="docMd" spellcheck="true" aria-label="Markdown"></textarea><div class="prev md" id="docPrev"></div></div>';
    var ta = $("docMd");
    function gen() { ta.value = DOCS[docType].build(p, f, R); prev(); }
    function prev() { $("docPrev").innerHTML = md(ta.value); fillImgs(p, $("docPrev")); }
    gen();
    ta.addEventListener("input", prev);
    B.querySelectorAll("[data-doc]").forEach(function (b) { b.addEventListener("click", function () { docType = b.getAttribute("data-doc"); B.querySelectorAll("[data-doc]").forEach(function (x) { x.classList.toggle("on", x === b); }); gen(); }); });
    function fname() { return (docType === "readme" ? "README-handover" : docType) + "-" + today() + ".md"; }
    function flash(btn, txt) { var o = btn.textContent; btn.textContent = txt; setTimeout(function () { btn.textContent = o; }, 1600); }
    function copy(text, btn) { (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { flash(btn, "Copied"); }, function () { prompt("Copy this:", text); }); }
    $("dCopy").addEventListener("click", function () { copy(ta.value, this); });
    function curPrompt() { return aiPrompt(p, docType, aiTool, aiShort); }
    function showLen() { var n = curPrompt().length; $("aiLen").textContent = n.toLocaleString() + " characters" + (!aiShort && n > 8000 ? " (try Short version if the tool says it's too long)" : ""); }
    $("aiSel").addEventListener("change", function () { aiTool = this.value; try { localStorage.setItem("bitk.projects.ai", aiTool); } catch (e) {} showLen(); });
    $("aiShort").addEventListener("change", function () { aiShort = this.checked; showLen(); });
    $("dPrompt").addEventListener("click", function () { copy(curPrompt(), this); });
    $("dPromptDl").addEventListener("click", function () { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([curPrompt()], { type: "text/plain" })); a.download = slug(p.name) + "-" + docType + "-prompt.txt"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); });
    showLen();
    B.querySelectorAll("[data-doc]").forEach(function (b) { b.addEventListener("click", showLen); });
    $("dDown").addEventListener("click", function () { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([ta.value], { type: "text/markdown" })); a.download = slug(p.name) + "-" + fname(); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); });
    $("dFolder").addEventListener("click", async function () {
      var btn = this;
      if (!dir || !dirOK) { alert("Connect a folder first with 'Save to a folder' at the top."); return; }
      try { if (!p.folder) p.folder = slug(p.name) + "-" + p.id.slice(-4); var sub = await dir.getDirectoryHandle(p.folder, { create: true }), dd = await sub.getDirectoryHandle("docs", { create: true }); await writeFile(dd, fname(), ta.value); flash(btn, "Saved to " + p.folder + "/docs"); }
      catch (e) { alert("Couldn't save: " + e.message); }
    });
    $("dGh").addEventListener("click", async function () {
      var btn = this, c = ghCfg();
      if (!c.repo || !c.token) { alert("Set up GitHub first with the 'GitHub…' button at the top."); return; }
      try { btn.textContent = "Saving…"; await ghPut(ghPath(p, "docs/" + fname()), ta.value, DOCS[docType].label + ": " + p.name); btn.textContent = "Save to GitHub"; flash(btn, "Saved to GitHub"); }
      catch (e) { btn.textContent = "Save to GitHub"; alert("GitHub save failed: " + e.message); }
    });
  }



  // ---------- SQL store ----------
  var selQ = null, qSearch = "", diskSql = {}, diskScr = {};
  function qHist(q) {
    q.hist = q.hist || [];
    var last = q.hist[q.hist.length - 1];
    if (q.sql && (!last || last.sql !== q.sql)) { q.hist.push({ at: q.updated || new Date().toISOString(), sql: q.sql }); if (q.hist.length > 30) q.hist.splice(0, q.hist.length - 30); }
  }
  function newQuery(p, name, sql, extra) {
    var now = new Date().toISOString(), q = Object.assign({ id: id("q"), name: name || "New query", db: "", tags: "", desc: "", sql: sql || "", created: now, updated: now, hist: [] }, extra || {});
    p.queries = p.queries || []; p.queries.push(q); return q;
  }
  function handTo(tool, page, q, p) {
    if (!q.sql.trim()) return;
    if (window.BITK && BITK.give({ tool: tool, files: [{ name: qname(q) + ".sql", text: q.sql }], from: { project: p.id, query: q.id, name: q.name, projectName: p.name } })) window.open("../" + page + "/index.html", "_blank");
  }
  function vSql(B, p) {
    var qs = p.queries || [];
    if (selQ && !qs.some(function (q) { return q.id === selQ; })) selQ = null;
    if (!selQ && qs.length) selQ = qs.slice().sort(function (a, b) { return (b.updated || "").localeCompare(a.updated || ""); })[0].id;
    B.innerHTML = '<div class="filters"><button class="primary" id="qNew">New query</button><button id="qImp">Import .sql files</button><input type="file" id="qFile" accept=".sql,.txt" multiple hidden>' +
      '<span class="hint">Saved with the project as <code>sql/*.sql</code> when you save to a folder or GitHub. You can also drop .sql files here.</span></div>' +
      (qs.length ? '<div class="sqlw"><div class="qlist"><input type="search" id="qFind" placeholder="Search name, tag or SQL" value="' + esc(qSearch) + '"><div id="qItems"></div></div><div class="qed" id="qEd"></div></div>'
        : '<div class="empty">No queries yet. Click <strong>New query</strong>, import .sql files, or use <em>Save to project</em> in the <a href="../sql-checker/index.html">SQL Checker</a>.</div>');
    $("qNew").addEventListener("click", function () { var q = newQuery(p, "New query", ""); selQ = q.id; touch(p); render(); var n = $("qName"); if (n) { n.focus(); n.select(); } });
    $("qImp").addEventListener("click", function () { $("qFile").click(); });
    function importFiles(files) {
      var left = files.length, last = null;
      Array.prototype.forEach.call(files, function (f) {
        var r = new FileReader();
        r.onload = function () {
          var base = f.name.replace(/\.(sql|txt)$/i, ""), fn = slug(base), taken = (p.queries || []).some(function (x) { return x.file === fn; });
          var q = newQuery(p, base.replace(/[-_]+/g, " "), r.result, taken ? {} : { file: fn }); last = q; if (!--left) { selQ = last.id; touch(p); render(); } };
        r.readAsText(f);
      });
    }
    $("qFile").addEventListener("change", function () { importFiles(this.files); this.value = ""; });
    B.addEventListener("dragover", function (e) { if (e.dataTransfer && Array.prototype.some.call(e.dataTransfer.items || [], function (i) { return i.kind === "file"; })) e.preventDefault(); });
    B.addEventListener("drop", function (e) { var fl = Array.prototype.filter.call(e.dataTransfer.files || [], function (f) { return /\.(sql|txt)$/i.test(f.name); }); if (fl.length) { e.preventDefault(); importFiles(fl); } });
    if (!qs.length) return;
    function drawList() {
      var t = qSearch.toLowerCase();
      $("qItems").innerHTML = qs.filter(function (q) { return !t || (q.name + " " + q.tags + " " + q.db + " " + q.desc + " " + q.sql).toLowerCase().indexOf(t) >= 0; })
        .sort(function (a, b) { return a.name.localeCompare(b.name); })
        .map(function (q) { return '<button class="qi' + (q.id === selQ ? " on" : "") + '" data-q="' + q.id + '"><b>' + esc(q.name) + "</b><span>" + esc([q.db, q.tags].filter(Boolean).join(" · ") || (q.sql.trim().split("\n")[0] || "(empty)")) + "</span></button>"; }).join("") || '<p class="hint" style="padding:6px">No matches.</p>';
      $("qItems").querySelectorAll("[data-q]").forEach(function (b) { b.addEventListener("click", function () { selQ = b.getAttribute("data-q"); drawList(); drawEd(); }); });
    }
    $("qFind").addEventListener("input", function () { qSearch = this.value; drawList(); });
    var saveQT;
    function drawEd() {
      var q = qs.filter(function (x) { return x.id === selQ; })[0], E = $("qEd"); if (!q) { E.innerHTML = ""; return; }
      var dbs = uniq(qs.map(function (x) { return x.db; }).concat(["EBS", "4CAST"]));
      E.innerHTML = '<div class="fg"><div><label>Name</label><input id="qName" value="' + esc(q.name) + '"></div><div><label>Database</label><input id="qDb" list="qDbs" value="' + esc(q.db) + '" placeholder="e.g. EBS, 4CAST"><datalist id="qDbs">' + dbs.map(function (d) { return '<option value="' + esc(d) + '">'; }).join("") + "</datalist></div>" +
        '<div><label>Tags</label><input id="qTags" value="' + esc(q.tags) + '" placeholder="e.g. ILR, attendance, SSRS dataset"></div><div><label>File</label><input value="sql/' + esc(qname(q)) + '.sql" readonly title="Name of the file in the project folder / GitHub. It stays the same if you rename the query, so git history isn\'t broken."></div>' +
        '<div class="full"><label>What it does</label><textarea id="qDesc" placeholder="Purpose, parameters, where it\'s used (e.g. which SSRS report)">' + esc(q.desc) + "</textarea></div></div>" +
        '<div class="qbar"><button id="qCopy">Copy</button><button id="qDl">Download .sql</button><button id="qChk">Check in SQL Checker</button><button id="qErd">Show joins (Query ERD)</button><button id="qNb" title="Add or update the standard notes block in the SQL Notes Block tool, then Save back">Notes block</button><button id="qFx" title="Rewrite OUTER/CROSS APPLY and STRING_AGG for the EBS Central validator, then Save back">Fix for EBS</button>' +
        '<select id="qHist" title="Earlier versions saved here"><option value="">History (' + (q.hist || []).length + ")</option>" + (q.hist || []).slice().reverse().map(function (h, i) { return '<option value="' + ((q.hist.length - 1) - i) + '">' + esc(h.at.slice(0, 16).replace("T", " ")) + " · " + h.sql.length + " chars</option>"; }).join("") + "</select>" +
        '<button id="qDup">Duplicate</button><button id="qDel">Delete</button><span class="saved" id="qSaved">Saved ' + esc((q.updated || "").slice(0, 16).replace("T", " ")) + "</span></div>" +
        '<textarea class="sqlbox" id="qSql" spellcheck="false" aria-label="SQL" placeholder="SELECT ...">' + esc(q.sql) + "</textarea>";
      function changed(field, v) {
        q[field] = v; clearTimeout(saveQT);
        $("qSaved").textContent = "Saving…";
        saveQT = setTimeout(function () { q.updated = new Date().toISOString(); touch(p); $("qSaved").textContent = "Saved " + q.updated.slice(11, 16); drawList(); }, 600);
      }
      $("qName").addEventListener("input", function () { changed("name", this.value.trim() || "Untitled query"); });
      $("qDb").addEventListener("input", function () { changed("db", this.value.trim()); });
      $("qTags").addEventListener("input", function () { changed("tags", this.value.trim()); });
      $("qDesc").addEventListener("input", function () { changed("desc", this.value); });
      var ta = $("qSql"), before = q.sql;
      ta.addEventListener("focus", function () { before = q.sql; });
      ta.addEventListener("input", function () { changed("sql", ta.value); });
      ta.addEventListener("blur", function () { if (q.sql !== before) { var keep = q.sql; q.sql = before; qHist(q); q.sql = keep; touch(p); } });
      ta.addEventListener("keydown", function (e) {
        if (e.key !== "Tab") return; e.preventDefault();
        var a = ta.selectionStart, z = ta.selectionEnd, v = ta.value;
        if (a === z && !e.shiftKey) { ta.value = v.slice(0, a) + "    " + v.slice(z); ta.selectionStart = ta.selectionEnd = a + 4; }
        else { // indent / outdent the selected lines
          var ls = v.lastIndexOf("\n", a - 1) + 1, block = v.slice(ls, z), nb = e.shiftKey ? block.replace(/^ {1,4}/gm, "") : block.replace(/^/gm, "    ");
          ta.value = v.slice(0, ls) + nb + v.slice(z); ta.selectionStart = ls; ta.selectionEnd = ls + nb.length;
        }
        changed("sql", ta.value);
      });
      function flash(b, t) { var o = b.textContent; b.textContent = t; setTimeout(function () { b.textContent = o; }, 1500); }
      $("qCopy").addEventListener("click", function () { var b = this; (navigator.clipboard ? navigator.clipboard.writeText(q.sql) : Promise.reject()).then(function () { flash(b, "Copied"); }, function () { ta.select(); document.execCommand("copy"); flash(b, "Copied"); }); });
      $("qDl").addEventListener("click", function () { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([q.sql], { type: "text/plain" })); a.download = qname(q) + ".sql"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); });
      $("qChk").addEventListener("click", function () { handTo("sql", "sql-checker", q, p); });
      $("qErd").addEventListener("click", function () { handTo("erd", "query-erd", q, p); });
      $("qNb").addEventListener("click", function () { handTo("notes", "sql-notes", q, p); });
      $("qFx").addEventListener("click", function () { handTo("ebsfix", "ebs-fixer", q, p); });
      $("qHist").addEventListener("change", function () {
        if (this.value === "") return; var h = q.hist[+this.value];
        if (confirm("Put back the version from " + h.at.slice(0, 16).replace("T", " ") + "? The current text is kept in History.")) { qHist(q); q.sql = h.sql; q.updated = new Date().toISOString(); touch(p); drawEd(); }
        else this.value = "";
      });
      $("qDup").addEventListener("click", function () { var c = newQuery(p, q.name + " (copy)", q.sql, { db: q.db, tags: q.tags, desc: q.desc }); selQ = c.id; touch(p); render(); });
      $("qDel").addEventListener("click", async function () {
        if (!confirm("Delete \"" + q.name + "\" from this project?" + (dir && dirOK ? " Its .sql file in the project folder is deleted too." : ""))) return;
        if (dir && dirOK && p.folder) { try { var sub = await dir.getDirectoryHandle(p.folder), sq = await sub.getDirectoryHandle("sql"); await sq.removeEntry(qfile(q) + ".sql"); } catch (e) {} }
        p.queries.splice(p.queries.indexOf(q), 1); selQ = null; touch(p); render();
      });
    }
    drawList(); drawEd();
  }



  // ---------- Images: screenshots and pictures kept with the project ----------
  // The files live in IndexedDB (key = entry id); the project keeps a small entry. A file is never changed
  // once added (renaming only changes the label), so folder / GitHub saves only upload ones that aren't there yet.
  var diskImg = {}, imgUrl = {}, imgFind = "";
  var IMG_TYPES = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp", "image/bmp": "bmp" };
  function stamp() { var d = new Date(); return today() + " " + String(d.getHours()).padStart(2, "0") + "-" + String(d.getMinutes()).padStart(2, "0") + "-" + String(d.getSeconds()).padStart(2, "0"); }
  async function imgBlob(p, im) {
    var b = await getBlob(im.id); if (b) return b;
    if (dir && dirOK && p.folder) { try { var sub = await dir.getDirectoryHandle(p.folder), idr = await sub.getDirectoryHandle("images"), fh = await idr.getFileHandle(im.file); b = await fh.getFile(); } catch (x) { b = null; } }
    if (!b && p.ghAt) { try { b = await ghRawBlob(ghPath(p, "images/" + im.file)); } catch (x) { b = null; } }
    if (b) { b = new Blob([b], { type: im.type || "image/png" }); await putBlob(im.id, b); }
    return b;
  }
  async function ghRawBlob(path) {
    var c = ghCfg(); if (!c.owner || !c.repo) return null;
    var r = await fetch("https://api.github.com/repos/" + encodeURIComponent(c.owner) + "/" + encodeURIComponent(c.repo) + "/contents/" + path.split("/").map(encodeURIComponent).join("/") + "?ref=" + encodeURIComponent(c.branch || "main"),
      { headers: Object.assign({ "Accept": "application/vnd.github.raw", "X-GitHub-Api-Version": "2022-11-28" }, c.token ? { "Authorization": "Bearer " + c.token } : {}), cache: "no-store" });
    return r.ok ? r.blob() : null;
  }
  async function imgSrc(p, im) { if (imgUrl[im.id]) return imgUrl[im.id]; var b = await imgBlob(p, im); if (!b) return ""; imgUrl[im.id] = URL.createObjectURL(b); return imgUrl[im.id]; }
  // Fill in <img data-pimg="file"> tags (from Markdown) with this project's images
  function fillImgs(p, root) {
    (root || document).querySelectorAll("img[data-pimg]").forEach(function (el) {
      var f = el.getAttribute("data-pimg"), im = (p.images || []).filter(function (x) { return x.file === f; })[0];
      if (!im) { el.replaceWith(Object.assign(document.createElement("span"), { className: "pimgx", textContent: "[image not in this project: " + f + "]" })); return; }
      imgSrc(p, im).then(function (u) { if (u) el.src = u; else el.alt = "[" + im.name + ": not in this browser]"; });
    });
  }
  function addImages(p, files) {
    var list = Array.prototype.filter.call(files, function (f) { return IMG_TYPES[f.type]; }), skipped = files.length - list.length, done = 0, added = [];
    if (skipped) alert(skipped + " file(s) skipped: only PNG, JPG, GIF, WebP and BMP images can be added.");
    list.forEach(function (f) {
      if (f.size > 15 * 1048576) { alert((f.name || "That image") + " is over 15 MB."); if (++done === list.length) finish(); return; }
      var base = (f.name && !/^image\.\w+$/i.test(f.name) ? f.name.replace(/\.\w+$/, "") : "Screenshot " + stamp());
      var im = { id: id("i"), name: base, caption: "", type: f.type, size: f.size, added: new Date().toISOString() };
      im.file = slug(base).slice(0, 60) + "-" + im.id.slice(-4) + "." + IMG_TYPES[f.type];
      var u = URL.createObjectURL(f), pic = new Image();
      pic.onload = function () { im.w = pic.naturalWidth; im.h = pic.naturalHeight; store(); };
      pic.onerror = store; pic.src = u;
      function store() { imgUrl[im.id] = u; putBlob(im.id, f).then(function () { added.push(im); if (++done === list.length) finish(); }, function () { alert("Couldn't store " + base + " in this browser (storage full?)."); if (++done === list.length) finish(); }); }
    });
    function finish() { if (!added.length) return; p.images = p.images || []; Array.prototype.push.apply(p.images, added); touch(p); render(); }
  }
  function mdLink(im) { return "![" + (im.caption || im.name).replace(/[\[\]]/g, "") + "](../images/" + im.file + ")"; }
  function vImages(B, p) {
    var ims = (p.images || []).slice().reverse();
    B.innerHTML = '<div class="filters"><button class="primary" id="imUp">Add images</button><input type="file" id="imFile" accept="image/png,image/jpeg,image/gif,image/webp,image/bmp" multiple hidden>' +
      (ims.length ? '<input type="search" id="imFind" placeholder="Search names and captions" value="' + esc(imgFind) + '" style="max-width:260px">' : "") +
      '<span class="hint">Paste a screenshot with <kbd>Ctrl</kbd>+<kbd>V</kbd> on this tab, or drop image files here. Saved as <code>images/*</code> with the project. Use <em>Copy for Docs</em> to show one in a doc.</span></div>' +
      (ims.length ? '<div class="imgrid" id="imGrid"></div>' : '<div class="empty imdrop">No images yet. Take a screenshot (<kbd>Win</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd>) and press <kbd>Ctrl</kbd>+<kbd>V</kbd> here, or drop image files on this tab.</div>');
    function eBy(x) { return ims.filter(function (im) { return im.id === x; })[0]; }
    function draw() {
      var G = $("imGrid"); if (!G) return;
      var t = imgFind.toLowerCase(), shown = ims.filter(function (im) { return !t || (im.name + " " + im.caption).toLowerCase().indexOf(t) >= 0; });
      G.innerHTML = shown.map(function (im) {
        return '<figure class="imcard"><button type="button" class="imthumb" data-iview="' + im.id + '" aria-label="View ' + esc(im.name) + '"><img alt="' + esc(im.caption || im.name) + '" data-ithumb="' + im.id + '"></button>' +
          '<figcaption><b>' + esc(im.name) + "</b>" + (im.caption ? "<span>" + esc(im.caption) + "</span>" : "") + '<small class="hint">' + (im.w ? im.w + " × " + im.h + " · " : "") + kb(im.size || 0) + " · " + esc(fmtDate((im.added || "").slice(0, 10))) + "</small></figcaption>" +
          '<div class="acts"><button data-iview="' + im.id + '">View</button><button data-imd="' + im.id + '" title="Copy a Markdown line that shows this image in a doc">Copy for Docs</button><button data-idl="' + im.id + '">Download</button><button data-idel="' + im.id + '">Remove</button></div></figure>';
      }).join("") || '<p class="hint" style="padding:8px">No matches.</p>';
      G.querySelectorAll("[data-ithumb]").forEach(function (el) { imgSrc(p, eBy(el.getAttribute("data-ithumb"))).then(function (u) { if (u) el.src = u; else el.replaceWith(Object.assign(document.createElement("span"), { className: "hint", textContent: "Not in this browser" })); }); });
      G.querySelectorAll("[data-iview]").forEach(function (b) { b.addEventListener("click", function () { view(b.getAttribute("data-iview")); }); });
      G.querySelectorAll("[data-imd]").forEach(function (b) { b.addEventListener("click", function () { var im = eBy(b.getAttribute("data-imd")), t2 = mdLink(im); (navigator.clipboard ? navigator.clipboard.writeText(t2) : Promise.reject()).then(function () { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy for Docs"; }, 1500); }, function () { prompt("Copy this line:", t2); }); }); });
      G.querySelectorAll("[data-idl]").forEach(function (b) { b.addEventListener("click", async function () { var im = eBy(b.getAttribute("data-idl")), bl = await imgBlob(p, im); if (!bl) { alert("This image isn't in this browser. Connect the project folder or GitHub where it was saved."); return; } var a = document.createElement("a"); a.href = URL.createObjectURL(bl); a.download = im.file; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); }); });
      G.querySelectorAll("[data-idel]").forEach(function (b) { b.addEventListener("click", async function () {
        var im = eBy(b.getAttribute("data-idel"));
        if (!confirm("Remove \"" + im.name + "\" from this project?" + (dir && dirOK ? " Its file in the project folder is deleted too." : ""))) return;
        if (dir && dirOK && p.folder) { try { var sub = await dir.getDirectoryHandle(p.folder), idr = await sub.getDirectoryHandle("images"); await idr.removeEntry(im.file); } catch (x) {} }
        delBlob(im.id); if (imgUrl[im.id]) { URL.revokeObjectURL(imgUrl[im.id]); delete imgUrl[im.id]; }
        p.images.splice(p.images.indexOf(im), 1); touch(p); render();
      }); });
    }
    // big viewer with next / previous, and the name and caption to edit
    function view(idv) {
      var F = $("dlgForm"), i = ims.indexOf(eBy(idv)); $("dlg").classList.add("pp-big", "pv-wide");
      function show() {
        var im = ims[i];
        F.innerHTML = '<h2>' + esc(im.name) + '</h2><div class="imview"><button type="button" class="imnav" id="imPrev" aria-label="Previous image"' + (i ? "" : " disabled") + '>‹</button><div class="imbox"><img id="imBig" alt="' + esc(im.caption || im.name) + '"></div><button type="button" class="imnav" id="imNext" aria-label="Next image"' + (i < ims.length - 1 ? "" : " disabled") + '>›</button></div>' +
          '<div class="fg" style="margin-top:10px"><div><label for="imName">Name</label><input id="imName" value="' + esc(im.name) + '"></div><div><label for="imCap">Caption</label><input id="imCap" value="' + esc(im.caption) + '" placeholder="What it shows"></div></div>' +
          '<div class="dlg-acts"><span class="hint">' + (i + 1) + " of " + ims.length + " · images/" + esc(im.file) + '</span><span class="sp"></span><button type="button" id="dCancel" class="primary">Close</button></div>';
        imgSrc(p, im).then(function (u) { var el = $("imBig"); if (el && u) el.src = u; });
        function save() { var n = $("imName").value.trim(), c = $("imCap").value.trim(); if ((n && n !== im.name) || c !== im.caption) { im.name = n || im.name; im.caption = c; touch(p); } }
        $("imName").addEventListener("change", save); $("imCap").addEventListener("change", save);
        $("imPrev").onclick = function () { save(); if (i > 0) { i--; show(); } };
        $("imNext").onclick = function () { save(); if (i < ims.length - 1) { i++; show(); } };
        $("dCancel").onclick = function () { save(); $("dlg").close(); render(); };
      }
      F.onkeydown = function (e) { if (e.target.tagName === "INPUT") return; if (e.key === "ArrowLeft" && $("imPrev") && !$("imPrev").disabled) $("imPrev").click(); if (e.key === "ArrowRight" && $("imNext") && !$("imNext").disabled) $("imNext").click(); };
      show(); $("dlg").showModal();
      $("dlg").addEventListener("close", function () { F.onkeydown = null; render(); }, { once: true });
    }
    $("imUp").addEventListener("click", function () { $("imFile").click(); });
    $("imFile").addEventListener("change", function () { addImages(p, this.files); this.value = ""; });
    if ($("imFind")) $("imFind").addEventListener("input", function () { imgFind = this.value; draw(); });
    B.addEventListener("dragover", function (e) { if (e.dataTransfer && Array.prototype.some.call(e.dataTransfer.items || [], function (it) { return it.kind === "file"; })) { e.preventDefault(); B.classList.add("imover"); } });
    B.addEventListener("dragleave", function (e) { if (!B.contains(e.relatedTarget)) B.classList.remove("imover"); });
    B.addEventListener("drop", function (e) { B.classList.remove("imover"); var fl = e.dataTransfer && e.dataTransfer.files; if (fl && fl.length) { e.preventDefault(); addImages(p, fl); } });
    draw();
  }
  // Ctrl+V on the Images tab adds a pasted screenshot (not while typing in a box)
  __on(document, "paste", function (e) {
    if (tab !== "images" || !P()) return;
    var t = e.target; if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if ($("dlg") && $("dlg").open) return;
    var files = Array.prototype.map.call((e.clipboardData && e.clipboardData.items) || [], function (it) { return it.kind === "file" ? it.getAsFile() : null; }).filter(Boolean);
    if (files.length) { e.preventDefault(); addImages(P(), files); }
  });

  // ---------- Docs: Markdown pages kept with the project (execution notes, runbooks, how-tos) ----------
  var selG = null, gSearch = "", diskPg = {}, gView = "split";
  try { gView = localStorage.getItem("bitk.projects.pageview") || "split"; } catch (e) {}
  if (!/^(edit|split|read)$/.test(gView)) gView = "split";
  var PAGE_TPL = {
    blank: ["Blank page", function () { return ""; }],
    exec: ["Execution notes", function (p) { return "# Execution notes: " + p.name + "\n\n**Run on:** " + today() + "  \n**Environment:** TEST / LIVE  \n**Run by:** " + (p.owner ? "@" + p.owner : "") + "\n\n## Before you start\n- [ ] Backup / snapshot taken\n- [ ] Change approved\n- [ ] Users told\n\n## Steps\n1. \n2. \n3. \n\n## Checks\n- [ ] Row counts match\n- [ ] Spot-check a few records\n\n## Roll back\nHow to undo it if something goes wrong.\n\n## Outcome\nWhat happened, timings, anything odd.\n"; }],
    runbook: ["Runbook", function (p) { return "# Runbook: " + p.name + "\n\n## What this is for\n\n## When to run it\n\n## Steps\n1. \n2. \n\n## If it fails\n\n## Who to contact\n"; }],
    meeting: ["Meeting notes", function () { return "# Meeting: \n\n**Date:** " + today() + "  \n**Who:** \n\n## Agenda\n- \n\n## Notes\n\n## Actions\n- [ ] \n"; }]
  };
  function titleOf(text, fallback) { var m = /^#\s+(.+)/m.exec(text || ""); return m ? m[1].trim().slice(0, 80) : String(fallback || "New doc").replace(/[-_]+/g, " "); }
  function pgHist(g) {
    g.hist = g.hist || [];
    var last = g.hist[g.hist.length - 1];
    if (g.md && (!last || last.md !== g.md)) { g.hist.push({ at: g.updated || new Date().toISOString(), md: g.md }); if (g.hist.length > 30) g.hist.splice(0, g.hist.length - 30); }
  }
  function newPage(p, name, text, extra) {
    var now = new Date().toISOString(), g = Object.assign({ id: id("g"), name: name || "New doc", tags: "", md: text || "", created: now, updated: now, hist: [] }, extra || {});
    p.pages = p.pages || []; p.pages.push(g); return g;
  }
  function vPages(B, p) {
    var gs = p.pages || [];
    if (selG && !gs.some(function (g) { return g.id === selG; })) selG = null;
    if (!selG && gs.length) selG = gs.slice().sort(function (a, b) { return (b.updated || "").localeCompare(a.updated || ""); })[0].id;
    B.innerHTML = '<div class="filters"><select id="gTpl" aria-label="Start from">' + Object.keys(PAGE_TPL).map(function (k) { return '<option value="' + k + '"' + (k === "exec" ? " selected" : "") + ">" + PAGE_TPL[k][0] + "</option>"; }).join("") + '</select><button class="primary" id="gNew">New doc</button><button id="gImp">Import .md files</button><input type="file" id="gFile" accept=".md,.markdown,.txt" multiple hidden>' +
      '<span class="hint">Execution notes, runbooks, how-tos: any Markdown you want kept with the project. Saved as <code>pages/*.md</code> when you save to a folder or GitHub. You can also drop .md files here.</span></div>' +
      (gs.length ? '<div class="sqlw"><div class="qlist"><input type="search" id="gFind" placeholder="Search name, tag or text" value="' + esc(gSearch) + '"><div id="gItems"></div></div><div class="qed" id="gEd"></div></div>'
        : '<div class="empty">No docs yet. Pick a starting point and click <strong>New doc</strong>, or import .md files.</div>');
    $("gNew").addEventListener("click", function () {
      var t = PAGE_TPL[$("gTpl").value] || PAGE_TPL.blank, text = t[1](p), g = newPage(p, text ? titleOf(text) : "New doc", text); selG = g.id; touch(p); render(); var n = $("gName"); if (n) { n.focus(); n.select(); } });
    $("gImp").addEventListener("click", function () { $("gFile").click(); });
    function importFiles(files) {
      var left = files.length, last = null;
      Array.prototype.forEach.call(files, function (f) {
        var r = new FileReader();
        r.onload = function () {
          var base = f.name.replace(/\.(md|markdown|txt)$/i, ""), fn = slug(base), taken = (p.pages || []).some(function (x) { return x.file === fn; });
          last = newPage(p, titleOf(r.result, base), r.result, taken ? {} : { file: fn }); if (!--left) { selG = last.id; touch(p); render(); } };
        r.readAsText(f);
      });
    }
    $("gFile").addEventListener("change", function () { importFiles(this.files); this.value = ""; });
    B.addEventListener("dragover", function (e) { if (e.dataTransfer && Array.prototype.some.call(e.dataTransfer.items || [], function (i) { return i.kind === "file"; })) e.preventDefault(); });
    B.addEventListener("drop", function (e) { var fl = Array.prototype.filter.call(e.dataTransfer.files || [], function (f) { return /\.(md|markdown|txt)$/i.test(f.name); }); if (fl.length) { e.preventDefault(); importFiles(fl); } });
    if (!gs.length) return;
    function drawList() {
      var t = gSearch.toLowerCase();
      $("gItems").innerHTML = gs.filter(function (g) { return !t || (g.name + " " + g.tags + " " + g.md).toLowerCase().indexOf(t) >= 0; })
        .sort(function (a, b) { return (b.updated || "").localeCompare(a.updated || ""); })
        .map(function (g) { return '<button class="qi' + (g.id === selG ? " on" : "") + '" data-g="' + g.id + '"><b>' + esc(g.name) + "</b><span>" + esc([g.tags, fmtDate((g.updated || "").slice(0, 10))].filter(Boolean).join(" · ")) + "</span></button>"; }).join("") || '<p class="hint" style="padding:6px">No matches.</p>';
      $("gItems").querySelectorAll("[data-g]").forEach(function (b) { b.addEventListener("click", function () { selG = b.getAttribute("data-g"); drawList(); drawEd(); }); });
    }
    $("gFind").addEventListener("input", function () { gSearch = this.value; drawList(); });
    var saveGT;
    function drawEd() {
      var g = gs.filter(function (x) { return x.id === selG; })[0], E = $("gEd"); if (!g) { E.innerHTML = ""; return; }
      E.innerHTML = '<div class="fg"><div><label>Name</label><input id="gName" value="' + esc(g.name) + '"></div><div><label>File</label><input value="pages/' + esc(pgname(g)) + '.md" readonly title="Name of the file in the project folder / GitHub. It stays the same if you rename the doc, so git history isn\'t broken."></div>' +
        '<div class="full"><label>Tags</label><input id="gTags" value="' + esc(g.tags) + '" placeholder="e.g. execution, LIVE run, handover"></div></div>' +
        '<div class="qbar"><span class="pgview" role="group" aria-label="View">' + [["edit", "Edit", "Markdown only"], ["split", "Split", "Markdown and preview side by side"], ["read", "Read", "Preview only"]].map(function (v) { return '<button data-view="' + v[0] + '" title="' + v[2] + '" aria-pressed="' + (gView === v[0]) + '" class="' + (gView === v[0] ? "on" : "") + '">' + v[1] + "</button>"; }).join("") + '</span><button id="gCopy">Copy</button><button id="gDl">Download .md</button><button id="gStamp" title="Add today\'s date and time as a new line, for logging each step">Add timestamp</button>' + ((p.images || []).length ? '<select id="gImg" title="Put one of this project\'s images (Images tab) in the doc"><option value="">Insert image…</option>' + p.images.slice().reverse().map(function (im) { return '<option value="' + im.id + '">' + esc(im.name) + "</option>"; }).join("") + "</select>" : "") + '' +
        '<select id="gHist" title="Earlier versions saved here"><option value="">History (' + (g.hist || []).length + ")</option>" + (g.hist || []).slice().reverse().map(function (h, i) { return '<option value="' + ((g.hist.length - 1) - i) + '">' + esc(h.at.slice(0, 16).replace("T", " ")) + " · " + h.md.length + " chars</option>"; }).join("") + "</select>" +
        '<button id="gDup">Duplicate</button><button id="gDel">Delete</button><span class="saved" id="gSaved">Saved ' + esc((g.updated || "").slice(0, 16).replace("T", " ")) + "</span></div>" +
        '<div class="docs pgdocs v-' + gView + '"><textarea id="gMd" spellcheck="true" aria-label="Markdown" placeholder="# Heading&#10;&#10;Write in Markdown: ## headings, - lists, - [ ] checkboxes, **bold**, `code`, ```sql blocks```">' + esc(g.md) + '</textarea><div class="prev md" id="gPrevBox"></div></div>';
      var ta = $("gMd"), before = g.md;
      function prev() { if (gView !== "edit") { $("gPrevBox").innerHTML = md(ta.value); fillImgs(p, $("gPrevBox")); } }
      prev();
      function changed(field, v) {
        g[field] = v; clearTimeout(saveGT);
        $("gSaved").textContent = "Saving…";
        saveGT = setTimeout(function () { g.updated = new Date().toISOString(); touch(p); $("gSaved").textContent = "Saved " + g.updated.slice(11, 16); drawList(); }, 600);
      }
      $("gName").addEventListener("input", function () { changed("name", this.value.trim() || "Untitled doc"); });
      $("gTags").addEventListener("input", function () { changed("tags", this.value.trim()); });
      ta.addEventListener("focus", function () { before = g.md; });
      ta.addEventListener("input", function () { changed("md", ta.value); prev(); });
      ta.addEventListener("blur", function () { if (g.md !== before) { var keep = g.md; g.md = before; pgHist(g); g.md = keep; touch(p); } });
      ta.addEventListener("keydown", function (e) {
        if (e.key !== "Tab") return; e.preventDefault();
        var a = ta.selectionStart, z = ta.selectionEnd, v = ta.value;
        if (a === z && !e.shiftKey) { ta.value = v.slice(0, a) + "  " + v.slice(z); ta.selectionStart = ta.selectionEnd = a + 2; }
        else { var ls = v.lastIndexOf("\n", a - 1) + 1, block = v.slice(ls, z), nb = e.shiftKey ? block.replace(/^ {1,2}/gm, "") : block.replace(/^/gm, "  "); ta.value = v.slice(0, ls) + nb + v.slice(z); ta.selectionStart = ls; ta.selectionEnd = ls + nb.length; }
        changed("md", ta.value); prev();
      });
      function flash(b, t) { var o = b.textContent; b.textContent = t; setTimeout(function () { b.textContent = o; }, 1500); }
      E.querySelectorAll("[data-view]").forEach(function (b) { b.addEventListener("click", function () { gView = b.getAttribute("data-view"); try { localStorage.setItem("bitk.projects.pageview", gView); } catch (e) {} drawEd(); }); });
      $("gCopy").addEventListener("click", function () { var b = this; (navigator.clipboard ? navigator.clipboard.writeText(g.md) : Promise.reject()).then(function () { flash(b, "Copied"); }, function () { ta.select(); document.execCommand("copy"); flash(b, "Copied"); }); });
      $("gDl").addEventListener("click", function () { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([g.md], { type: "text/markdown" })); a.download = pgname(g) + ".md"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); });
      $("gStamp").addEventListener("click", function () {
        var d = new Date(), st = "**" + today() + " " + d.toTimeString().slice(0, 5) + "** ", a = ta.selectionStart, v = ta.value;
        var ins = (a > 0 && v[a - 1] !== "\n" ? "\n" : "") + st;
        ta.value = v.slice(0, a) + ins + v.slice(ta.selectionEnd); ta.focus(); ta.selectionStart = ta.selectionEnd = a + ins.length; changed("md", ta.value); prev();
      });
      if ($("gImg")) $("gImg").addEventListener("change", function () {
        var im = (p.images || []).filter(function (x) { return x.id === this.value; }, this)[0]; this.value = ""; if (!im) return;
        var a = ta.selectionStart, v = ta.value, ins = (a > 0 && v[a - 1] !== "\n" ? "\n" : "") + mdLink(im) + "\n";
        ta.value = v.slice(0, a) + ins + v.slice(ta.selectionEnd); ta.focus(); ta.selectionStart = ta.selectionEnd = a + ins.length; changed("md", ta.value); prev();
      });
      $("gHist").addEventListener("change", function () {
        if (this.value === "") return; var h = g.hist[+this.value];
        if (confirm("Put back the version from " + h.at.slice(0, 16).replace("T", " ") + "? The current text is kept in History.")) { pgHist(g); g.md = h.md; g.updated = new Date().toISOString(); touch(p); drawEd(); }
        else this.value = "";
      });
      $("gDup").addEventListener("click", function () { var c = newPage(p, g.name + " (copy)", g.md, { tags: g.tags }); selG = c.id; touch(p); render(); });
      $("gDel").addEventListener("click", async function () {
        if (!confirm("Delete \"" + g.name + "\" from this project?" + (dir && dirOK ? " Its .md file in the project folder is deleted too." : ""))) return;
        if (dir && dirOK && p.folder) { try { var sub = await dir.getDirectoryHandle(p.folder), gd = await sub.getDirectoryHandle("pages"); await gd.removeEntry(pgfile(g) + ".md"); } catch (e) {} }
        p.pages.splice(p.pages.indexOf(g), 1); selG = null; touch(p); render();
      });
    }
    drawList(); drawEd();
  }


  // ---------- Previs: screen mock-ups (from the Previs Builder, an AI chat, or an uploaded HTML file) ----------
  // Built boards live in the project (small JSON). Pasted / uploaded HTML can be big, so it's kept in IndexedDB
  // (key = entry id) and the project holds a small entry; it's written to previs/*.html in the folder / GitHub.
  // Every previs is shown in a sealed frame (no scripts' access to this page, no network).
  var diskPv = {};
  function pvfile(e) { if (!e.file) e.file = slug(e.name || "previs") + "-" + e.id.slice(-4); return e.file; }
  // HTML for an entry: built from its board, or from IndexedDB, else fetched back from the folder or GitHub
  async function pvHtml(p, e) {
    if (e.kind === "built") return boardHtml(e.board);
    var h = await getHtml(e.id); if (h) return h;
    if (dir && dirOK && p.folder) { try { var sub = await dir.getDirectoryHandle(p.folder), vd = await sub.getDirectoryHandle("previs"), fh = await vd.getFileHandle(pvfile(e) + ".html"); h = await (await fh.getFile()).text(); } catch (x) { h = null; } }
    if (!h && p.ghAt) { try { h = await ghRaw(ghPath(p, "previs/" + pvfile(e) + ".html")); } catch (x) { h = null; } }
    if (h) await putHtml(e.id, h);
    return h;
  }
  async function ghRaw(path) {
    var c = ghCfg(); if (!c.owner || !c.repo) return null;
    var r = await fetch("https://api.github.com/repos/" + encodeURIComponent(c.owner) + "/" + encodeURIComponent(c.repo) + "/contents/" + path.split("/").map(encodeURIComponent).join("/") + "?ref=" + encodeURIComponent(c.branch || "main"),
      { headers: Object.assign({ "Accept": "application/vnd.github.raw", "X-GitHub-Api-Version": "2022-11-28" }, c.token ? { "Authorization": "Bearer " + c.token } : {}), cache: "no-store" });
    return r.ok ? r.text() : null;
  }
  function pvAddHtml(p, name, html) {
    var now = new Date().toISOString(), e = { id: id("v"), kind: "html", name: name || titleFromHtml(html, "Previs"), size: html.length, added: now, updated: now };
    return putHtml(e.id, html).then(function () { p.previs = p.previs || []; p.previs.push(e); touch(p); render(); return e; }, function () { alert("Couldn't store that file in this browser."); });
  }
  function pvOpenBuilder(p, e) {
    var st = pvRead();
    if (e) {
      if (!e.boardId || !st.boards[e.boardId]) { e.boardId = e.boardId || pvUid("pb"); st.boards[e.boardId] = { updated: Date.now(), board: e.board }; touch(p); }
      st.cur = e.boardId;
    }
    if (!pvWrite(st)) { alert("Browser storage is full."); return; }
    window.open("../previs-builder/", "_blank");
  }
  // Full size in a new tab. The new tab is a plain page holding a sealed frame that fills the window,
  // so a pasted file still can't reach this site's storage (tokens) or the internet.
  function pvNewTab(e, h) {
    var inner = e.kind === "built" ? h : sealed(h), sb = e.kind === "built" ? "" : SANDBOX;
    // The frame inherits this page's Content Security Policy, so the page gets the sealed one (no network); it runs no script itself
    var page = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>' + esc(e.name) + ' (previs)</title>' +
      '<style>html,body{margin:0;height:100%;background:#fff}iframe{display:block;border:0;width:100%;height:100%}</style></head><body>' +
      '<iframe title="' + esc(e.name) + '" sandbox="' + sb + '" srcdoc="' + String(inner).replace(/&/g, "&amp;").replace(/"/g, "&quot;") + '"></iframe></body></html>';
    var u = URL.createObjectURL(new Blob([sealed(page)], { type: "text/html" })), w = window.open(u, "_blank");
    if (!w) alert("Your browser blocked the new tab. Allow pop-ups for this site, or use Download .html.");
    setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
  }
  // Edit a pasted / uploaded previs's HTML, with a live sealed preview. The version before each save is kept.
  async function pvEdit(p, e) {
    var h = await pvHtml(p, e); if (h == null) { alert("This file isn't in this browser. Connect the project folder or GitHub where it was saved."); return; }
    var prev = await getHtml(e.id + "~prev"), F = $("dlgForm"); $("dlg").classList.add("pp-big", "pv-wide");
    F.innerHTML = "<h2>Edit HTML: " + esc(e.name) + '</h2><div class="pvedit"><textarea id="pvCode" spellcheck="false" aria-label="HTML">' + esc(h) + '</textarea><div class="pvview" id="pvLive"></div></div>' +
      '<p class="hint" id="pvInfo" style="margin:6px 0 0">The preview updates as you type. It runs sealed: no internet, no access to this toolkit.</p>' +
      '<div class="dlg-acts">' + (prev ? '<button type="button" id="pvUndo" title="Put back the version from before your last save">Restore previous version</button>' : "") + '<span class="sp"></span><button type="button" id="dCancel">Cancel</button><button type="button" class="primary" id="pvSaveEd">Save</button></div>';
    var ta = $("pvCode"), t0 = null;
    function live() { var V = $("pvLive"); if (!V) return; var f = document.createElement("iframe"); f.setAttribute("sandbox", SANDBOX); f.title = "Preview"; f.srcdoc = sealed(ta.value); V.innerHTML = ""; V.appendChild(f); }
    ta.addEventListener("input", function () { clearTimeout(t0); t0 = setTimeout(live, 500); });
    ta.addEventListener("keydown", function (ev) { if (ev.key === "Tab") { ev.preventDefault(); var a = ta.selectionStart; ta.value = ta.value.slice(0, a) + "  " + ta.value.slice(ta.selectionEnd); ta.selectionStart = ta.selectionEnd = a + 2; } });
    live();
    async function store(html) {
      await putHtml(e.id + "~prev", h); await putHtml(e.id, html);
      e.size = html.length; e.updated = new Date().toISOString(); touch(p); $("dlg").close(); render();
    }
    $("dCancel").onclick = function () { $("dlg").close(); };
    $("pvSaveEd").onclick = function () { if (ta.value === h) { $("dlg").close(); return; } store(ta.value).catch(function () { alert("Couldn't save (browser storage full?)."); }); };
    if ($("pvUndo")) $("pvUndo").onclick = function () { if (confirm("Put back the version from before your last save? What's saved now becomes the previous version.")) store(prev); };
    $("dlg").showModal(); ta.focus(); ta.setSelectionRange(0, 0); ta.scrollTop = 0;
  }
  function kb(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB"; }
  function vPrevis(B, p) {
    var es = p.previs || [], st = pvRead();
    B.innerHTML = '<div class="filters"><button class="primary" id="pvAdd">Add from Previs Builder</button><button id="pvNew">New previs for this project</button><button id="pvUp">Upload .html</button><button id="pvPaste">Paste HTML</button><input type="file" id="pvFile" accept=".html,.htm" multiple hidden>' +
      '<span class="hint">Screen mock-ups for this project. Saved as <code>previs/*.html</code> with the project. Uploaded and pasted files open in a sealed frame: they can\'t reach the internet or anything in this toolkit.</span></div>' +
      (es.length ? '<div class="dgrid">' + es.map(function (e) {
        var linked = e.kind === "built" && e.boardId && st.boards[e.boardId];
        return '<div class="dcard"><div class="img pvthumb" data-view="' + e.id + '" title="Open">' + (e.kind === "built" ? '<iframe tabindex="-1" aria-hidden="true" sandbox="" data-thumb="' + e.id + '"></iframe>' : '<span class="pvfile">HTML<small>' + kb(e.size || 0) + "</small></span>") + "</div>" +
          '<div class="dt"><b>' + esc(e.name) + '</b><span class="hint">' + (e.kind === "built" ? (linked ? "Linked to Previs Builder" : "Built with Previs Builder") : "HTML file") + " · updated " + esc(fmtDate((e.updated || "").slice(0, 10))) + "</span></div>" +
          '<div class="acts"><button data-view="' + e.id + '">View</button><button data-tab="' + e.id + '" title="Full size in a new tab">New tab ↗</button>' + (e.kind === "built" ? '<button data-ed="' + e.id + '">Open in builder</button>' : '<button data-edh="' + e.id + '">Edit HTML</button>') + '<button data-dl="' + e.id + '">Download .html</button><button data-ren="' + e.id + '">Rename</button><button data-del="' + e.id + '">Remove</button></div></div>';
      }).join("") + "</div>" : '<div class="empty">No previs yet. Sketch screens in the <a href="../previs-builder/" target="_blank">Previs Builder</a>, or upload / paste an HTML mock-up (for example one an AI chat made).</div>');
    function eBy(x) { return es.filter(function (e) { return e.id === x; })[0]; }
    // thumbnails of built boards: our own escaped HTML, no scripts
    B.querySelectorAll("[data-thumb]").forEach(function (f) { var e = eBy(f.getAttribute("data-thumb")); f.srcdoc = boardHtml(e.board, { only: e.board.screens[0] && e.board.screens[0].id }); });
    $("pvAdd").addEventListener("click", function () {
      var F = $("dlgForm"), ids = Object.keys(st.boards).sort(function (a, b) { return (st.boards[b].updated || 0) - (st.boards[a].updated || 0); });
      F.innerHTML = "<h2>Add from Previs Builder</h2>" + (ids.length ? '<p class="hint" style="margin-top:0">Previs saved in this browser:</p>' + ids.map(function (k) {
        var b = st.boards[k].board || {}, already = es.some(function (e) { return e.boardId === k; });
        return '<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--border)"><div style="flex:1"><strong>' + esc(b.title || "Untitled") + '</strong> <span class="hint">' + (b.screens || []).length + " screen" + ((b.screens || []).length === 1 ? "" : "s") + (already ? " · already in this project" : "") + '</span></div><button type="button" data-pick="' + k + '"' + (already ? "" : ' class="primary"') + ">" + (already ? "Update" : "Add") + "</button></div>";
      }).join("") : '<p>No previs in this browser yet. Use <strong>New previs for this project</strong>, or open the <a href="../previs-builder/" target="_blank">Previs Builder</a>.</p>') +
        '<div class="dlg-acts"><span class="sp"></span><button type="button" id="dCancel">Close</button></div>';
      $("dCancel").onclick = function () { $("dlg").close(); };
      F.querySelectorAll("[data-pick]").forEach(function (b) {
        b.onclick = function () {
          var k = b.getAttribute("data-pick"), bd = st.boards[k].board, now = new Date().toISOString();
          p.previs = p.previs || [];
          var e = p.previs.filter(function (x) { return x.boardId === k; })[0];
          if (!e) { e = { id: id("v"), kind: "built", boardId: k, added: now }; p.previs.push(e); }
          e.name = bd.title; e.board = JSON.parse(JSON.stringify(bd)); e.updated = now;
          b.textContent = "Added ✓"; b.disabled = true; touch(p); render();
        };
      });
      $("dlg").showModal();
    });
    $("pvNew").addEventListener("click", function () {
      var bd = pvNew(p.name + " screens"), k = pvUid("pb"), now = new Date().toISOString(), st2 = pvRead();
      bd.about = p.summary ? p.summary.split("\n")[0].slice(0, 300) : "";
      st2.boards[k] = { updated: Date.now(), board: bd }; st2.cur = k;
      if (!pvWrite(st2)) { alert("Browser storage is full."); return; }
      p.previs = p.previs || []; p.previs.push({ id: id("v"), kind: "built", boardId: k, name: bd.title, board: bd, added: now, updated: now });
      touch(p); render(); window.open("../previs-builder/", "_blank");
    });
    $("pvUp").addEventListener("click", function () { $("pvFile").click(); });
    function addFiles(files) {
      Array.prototype.forEach.call(files, function (f) {
        if (f.size > 20 * 1048576) { alert(f.name + " is over 20 MB."); return; }
        f.text().then(function (t) { pvAddHtml(p, titleFromHtml(t, f.name.replace(/\.html?$/i, "")), t); });
      });
    }
    $("pvFile").addEventListener("change", function () { addFiles(this.files); this.value = ""; });
    B.addEventListener("dragover", function (e) { if (e.dataTransfer && Array.prototype.some.call(e.dataTransfer.items || [], function (i) { return i.kind === "file"; })) e.preventDefault(); });
    B.addEventListener("drop", function (e) { var fl = Array.prototype.filter.call(e.dataTransfer.files || [], function (f) { return /\.html?$/i.test(f.name); }); if (fl.length) { e.preventDefault(); addFiles(fl); } });
    $("pvPaste").addEventListener("click", function () {
      var F = $("dlgForm"); $("dlg").classList.add("pp-big");
      F.innerHTML = '<h2>Paste HTML</h2><p class="hint" style="margin-top:0">Paste an AI chat\'s answer (with or without the chat around it) or any HTML mock-up. Use made-up names only.</p>' +
        '<div class="fg"><div class="full"><label for="pvTxt">HTML</label><textarea id="pvTxt" rows="8" spellcheck="false" placeholder="<!DOCTYPE html>…" style="font-family:var(--mono)"></textarea></div><div class="full"><label for="pvName">Name</label><input id="pvName" placeholder="e.g. Booking screen, option A"></div></div>' +
        '<div class="pvview" id="pvPrev" style="height:40vh;display:none"></div><p class="hint" id="pvErr"></p>' +
        '<div class="dlg-acts"><span class="sp"></span><button type="button" id="dCancel">Cancel</button><button type="button" class="primary" id="pvSave">Save to project</button></div>';
      var t = $("pvTxt"), last = "";
      t.addEventListener("input", function () {
        var h = htmlFromReply(t.value); if (h === last) return; last = h;
        $("pvErr").textContent = h || !t.value.trim() ? "" : "Couldn't find any HTML in that yet.";
        if (h && !$("pvName").value) $("pvName").value = titleFromHtml(h, "");
        $("pvPrev").style.display = h ? "" : "none";
        $("pvPrev").innerHTML = ""; if (h) { var f = document.createElement("iframe"); f.setAttribute("sandbox", SANDBOX); f.title = "Pasted previs"; f.srcdoc = sealed(h); $("pvPrev").appendChild(f); }
      });
      $("dCancel").onclick = function () { $("dlg").close(); };
      $("pvSave").onclick = function () { var h = htmlFromReply(t.value); if (!h) { $("pvErr").textContent = "Couldn't find any HTML in that."; return; } pvAddHtml(p, $("pvName").value.trim() || titleFromHtml(h, "Previs"), h); $("dlg").close(); };
      $("dlg").showModal(); t.focus();
    });
    B.querySelectorAll("[data-view]").forEach(function (b) { b.addEventListener("click", async function () {
      var e = eBy(b.getAttribute("data-view")), F = $("dlgForm"); $("dlg").classList.add("pp-big", "pv-wide");
      F.innerHTML = "<h2>" + esc(e.name) + '</h2><div class="pvview" id="pvView"><p class="hint" style="padding:10px">Loading…</p></div><div class="dlg-acts"><span class="hint">' + (e.kind === "built" ? "Built with the Previs Builder" : "Sealed: no internet, no access to this toolkit") + '</span><span class="sp"></span>' +
        '<button type="button" id="pvTabB">Open in new tab ↗</button>' + (e.kind === "built" ? '<button type="button" id="pvBld">Open in builder</button>' : '<button type="button" id="pvEdB">Edit HTML</button>') + '<button type="button" id="dCancel" class="primary">Close</button></div>';
      $("dCancel").onclick = function () { $("dlg").close(); };
      $("pvTabB").onclick = async function () { var hh = await pvHtml(p, e); if (hh) pvNewTab(e, hh); };
      if ($("pvBld")) $("pvBld").onclick = function () { $("dlg").close(); pvOpenBuilder(p, e); };
      if ($("pvEdB")) $("pvEdB").onclick = function () { $("dlg").close(); setTimeout(function () { pvEdit(p, e); }, 0); };
      $("dlg").showModal();
      var h = await pvHtml(p, e), V = $("pvView"); if (!V) return;
      if (!h) { V.innerHTML = '<p class="hint" style="padding:10px">This file isn\'t in this browser. Connect the project folder or GitHub where it was saved, then try again.</p>'; return; }
      var f = document.createElement("iframe"); f.title = e.name; f.setAttribute("sandbox", e.kind === "built" ? "" : SANDBOX); f.srcdoc = e.kind === "built" ? h : sealed(h); V.innerHTML = ""; V.appendChild(f);
    }); });
    B.querySelectorAll("[data-ed]").forEach(function (b) { b.addEventListener("click", function () { pvOpenBuilder(p, eBy(b.getAttribute("data-ed"))); }); });
    B.querySelectorAll("[data-edh]").forEach(function (b) { b.addEventListener("click", function () { pvEdit(p, eBy(b.getAttribute("data-edh"))); }); });
    B.querySelectorAll("[data-tab]").forEach(function (b) { b.addEventListener("click", async function () { var e = eBy(b.getAttribute("data-tab")), hh = await pvHtml(p, e); if (!hh) { alert("This file isn't in this browser. Connect the project folder or GitHub where it was saved."); return; } pvNewTab(e, hh); }); });
    B.querySelectorAll("[data-dl]").forEach(function (b) { b.addEventListener("click", async function () {
      var e = eBy(b.getAttribute("data-dl")), h = await pvHtml(p, e); if (!h) { alert("This file isn't in this browser. Connect the project folder or GitHub where it was saved."); return; }
      var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([h], { type: "text/html" })); a.download = pvfile(e) + ".html"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    }); });
    B.querySelectorAll("[data-ren]").forEach(function (b) { b.addEventListener("click", function () {
      var e = eBy(b.getAttribute("data-ren")), n = prompt("Name for this previs:", e.name); if (!n || !n.trim()) return;
      e.name = n.trim(); if (e.kind === "built") e.board.title = e.name; e.updated = new Date().toISOString(); touch(p); render();
    }); });
    B.querySelectorAll("[data-del]").forEach(function (b) { b.addEventListener("click", async function () {
      var e = eBy(b.getAttribute("data-del"));
      if (!confirm("Remove \"" + e.name + "\" from this project?" + (e.kind === "built" ? " (It stays in the Previs Builder.)" : "") + (dir && dirOK ? " Its file in the project folder is deleted too." : ""))) return;
      if (dir && dirOK && p.folder) { try { var sub = await dir.getDirectoryHandle(p.folder), vd = await sub.getDirectoryHandle("previs"); await vd.removeEntry(pvfile(e) + ".html"); if (e.kind === "built") await vd.removeEntry(pvfile(e) + ".previs.json"); } catch (x) {} }
      if (e.kind === "html") { delHtml(e.id); delHtml(e.id + "~prev"); }
      p.previs.splice(p.previs.indexOf(e), 1); touch(p); render();
    }); });
  }

  // ---------- diagrams (from the Flowchart Builder) ----------
  var FSTORE = "bitk.flow.v1";
  function flowStore() { try { var s = JSON.parse(localStorage.getItem(FSTORE) || "null"); return s && s.docs ? s : { cur: null, docs: {} }; } catch (e) { return { cur: null, docs: {} }; } }
  // The Flowchart Builder draws previews for us in a hidden frame.
  var rq = { n: 0, wait: {}, frame: null, ready: null };
  __on(window, "message", function (ev) {
    var m = ev.data || {};
    if (m.type === "bitk-flow-ready" && rq.ready) { rq.ready(); rq.ready = null; }
    if (m.type === "bitk-flow-svg" && rq.wait[m.id]) { rq.wait[m.id](m); delete rq.wait[m.id]; }
  });
  function renderer() {
    if (rq.frame) return rq.frame;
    rq.frame = new Promise(function (res) {
      var f = document.createElement("iframe"); f.title = "Flowchart renderer"; f.setAttribute("aria-hidden", "true"); f.tabIndex = -1;
      f.style.cssText = "position:absolute;left:-10000px;top:0;width:1200px;height:800px;border:0";
      rq.ready = function () { res(f); };
      f.src = "../flowchart/index.html?render=1"; document.body.appendChild(f);
      setTimeout(function () { if (rq.ready) { rq.ready = null; res(f); } }, 6000);
    });
    return rq.frame;
  }
  function renderFlow(doc) {
    return renderer().then(function (f) {
      return new Promise(function (res) {
        var id = "r" + (++rq.n); rq.wait[id] = res;
        f.contentWindow.postMessage({ type: "bitk-flow-render", id: id, doc: doc }, "*");
        setTimeout(function () { if (rq.wait[id]) { delete rq.wait[id]; res({ error: "timed out" }); } }, 8000);
      });
    });
  }
  async function attachFlow(p, doc, flowId) {
    var r = await renderFlow(doc), now = new Date().toISOString();
    p.diagrams = p.diagrams || [];
    var d = flowId && p.diagrams.filter(function (x) { return x.flowId === flowId; })[0];
    if (!d) { d = { id: id("g"), flowId: flowId || null, added: now }; p.diagrams.push(d); }
    d.name = doc.name || "Flowchart"; d.doc = doc; d.svg = r.svg || ""; d.mermaid = r.mermaid || ""; d.updated = now;
    touch(p); return d;
  }
  // Pull in changes made in the Flowchart Builder to linked diagrams.
  async function refreshLinked(p) {
    var fs = flowStore(), changed = false;
    for (var i = 0; i < (p.diagrams || []).length; i++) {
      var d = p.diagrams[i], src = d.flowId && fs.docs[d.flowId];
      if (!src || !src.updated || src.updated <= Date.parse(d.updated || 0)) continue;
      var r = await renderFlow(src.doc); d.doc = src.doc; d.name = src.doc.name || d.name; d.svg = r.svg || d.svg; d.mermaid = r.mermaid || d.mermaid; d.updated = new Date().toISOString(); changed = true;
    }
    if (changed) { touch(p); if (tab === "diagrams" && P() === p) renderPane(); }
  }
  function svgURL(svg) { return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); }
  function openInBuilder(p, d) {
    var fs = flowStore();
    if (!d.flowId || !fs.docs[d.flowId]) { d.flowId = d.flowId || "d" + Date.now(); fs.docs[d.flowId] = { updated: Date.now(), doc: d.doc }; touch(p); }
    fs.cur = d.flowId;
    try { localStorage.setItem(FSTORE, JSON.stringify(fs)); } catch (e) { alert("Browser storage is full."); return; }
    window.open("../flowchart/index.html", "_blank");
  }
  function vDiagrams(B, p) {
    var ds = p.diagrams || [], fs = flowStore();
    B.innerHTML = '<div class="filters"><button class="primary" id="dgAdd">Add from Flowchart Builder</button><button id="dgNew">New flowchart for this project</button><button id="dgImp">Import .flow.json</button><input type="file" id="dgFile" accept=".json" multiple hidden>' +
      '<span class="hint">Linked flowcharts update here when you change them in the builder.</span></div>' +
      (ds.length ? '<div class="dgrid">' + ds.map(function (d) {
        var linked = d.flowId && fs.docs[d.flowId];
        return '<div class="dcard"><div class="img" data-zoom="' + d.id + '">' + (d.svg ? '<img alt="' + esc(d.name) + '" src="' + svgURL(d.svg) + '">' : '<span class="hint">No preview yet</span>') + "</div>" +
          '<div class="dt"><b>' + esc(d.name) + '</b><span class="hint">' + (linked ? "Linked to Flowchart Builder" : "Copy in this project") + " · updated " + esc(fmtDate((d.updated || "").slice(0, 10))) + "</span></div>" +
          '<div class="acts"><button data-open="' + d.id + '">Open in builder</button><button data-svg="' + d.id + '">SVG</button><button data-pdf="' + d.id + '">PDF</button><button data-json="' + d.id + '">.flow.json</button><button data-del="' + d.id + '">Remove</button></div></div>';
      }).join("") + "</div>" : '<div class="empty">No diagrams yet. Add a process map from the Flowchart Builder, or start a new one for this project.</div>');
    function dById(x) { return ds.filter(function (d) { return d.id === x; })[0]; }
    function dl(blob, name) { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); }
    $("dgAdd").addEventListener("click", function () {
      var F = $("dlgForm"), ids = Object.keys(fs.docs).sort(function (a, b) { return (fs.docs[b].updated || 0) - (fs.docs[a].updated || 0); });
      F.innerHTML = "<h2>Add from Flowchart Builder</h2>" + (ids.length ? '<p class="hint" style="margin-top:0">Flowcharts saved in this browser:</p>' + ids.map(function (k) {
        var already = ds.some(function (d) { return d.flowId === k; }), doc = fs.docs[k].doc || {};
        return '<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--border)"><div style="flex:1"><strong>' + esc(doc.name || "Untitled") + '</strong> <span class="hint">' + (doc.nodes || []).length + " shapes" + (already ? " · already in this project" : "") + '</span></div><button type="button" data-pick="' + k + '"' + (already ? "" : ' class="primary"') + ">" + (already ? "Update" : "Add") + "</button></div>";
      }).join("") : '<p>No flowcharts in this browser yet. Use <strong>New flowchart for this project</strong>, or draw one in the <a href="../flowchart/index.html">Flowchart Builder</a>.</p>') +
        '<div class="dlg-acts"><span class="sp"></span><button type="button" id="dCancel">Close</button></div>';
      $("dCancel").onclick = function () { $("dlg").close(); };
      F.querySelectorAll("[data-pick]").forEach(function (b) {
        b.onclick = async function () { b.disabled = true; b.textContent = "Adding…"; var k = b.getAttribute("data-pick"); await attachFlow(p, JSON.parse(JSON.stringify(fs.docs[k].doc)), k); b.textContent = "Added ✓"; render(); };
      });
      $("dlg").showModal();
    });
    $("dgNew").addEventListener("click", async function () {
      var fid = "d" + Date.now(), doc = { name: p.name + " process", nodes: [], edges: [], lanes: [], dir: "TB" }, f2 = flowStore();
      f2.docs[fid] = { updated: Date.now(), doc: doc }; f2.cur = fid;
      try { localStorage.setItem(FSTORE, JSON.stringify(f2)); } catch (e) { alert("Browser storage is full."); return; }
      p.diagrams = p.diagrams || []; p.diagrams.push({ id: id("g"), flowId: fid, name: doc.name, doc: doc, svg: "", mermaid: "", added: new Date().toISOString(), updated: new Date(0).toISOString() });
      touch(p); render(); window.open("../flowchart/index.html", "_blank");
    });
    $("dgImp").addEventListener("click", function () { $("dgFile").click(); });
    $("dgFile").addEventListener("change", function () {
      Array.prototype.forEach.call(this.files, function (f) {
        var r = new FileReader();
        r.onload = async function () {
          try { var j = JSON.parse(r.result), doc = j.doc || j; if (!doc || !Array.isArray(doc.nodes)) throw new Error("not a flowchart"); doc.name = doc.name || f.name.replace(/\.flow\.json$|\.json$/i, ""); await attachFlow(p, doc, null); render(); }
          catch (e) { alert(f.name + " isn't a flowchart saved from the Flowchart Builder (" + e.message + ")."); }
        };
        r.readAsText(f);
      });
      this.value = "";
    });
    B.querySelectorAll("[data-open]").forEach(function (b) { b.addEventListener("click", function () { openInBuilder(p, dById(b.getAttribute("data-open"))); }); });
    B.querySelectorAll("[data-svg]").forEach(function (b) { b.addEventListener("click", function () { var d = dById(b.getAttribute("data-svg")); if (d.svg) dl(new Blob([d.svg], { type: "image/svg+xml" }), dfile(d) + ".svg"); }); });
    B.querySelectorAll("[data-pdf]").forEach(function (b) { b.addEventListener("click", function () { var d = dById(b.getAttribute("data-pdf")); if (d.svg && window.BITK_EXPORT) BITK_EXPORT.pdf(d.svg, d.name, { title: p.name + " · " + d.name }); }); });
    B.querySelectorAll("[data-json]").forEach(function (b) { b.addEventListener("click", function () { var d = dById(b.getAttribute("data-json")); dl(new Blob([JSON.stringify({ bitkFlow: 1, doc: d.doc }, null, 1)], { type: "application/json" }), dfile(d) + ".flow.json"); }); });
    B.querySelectorAll("[data-del]").forEach(function (b) { b.addEventListener("click", function () { var d = dById(b.getAttribute("data-del")); if (!confirm("Remove \"" + d.name + "\" from this project? (The flowchart itself stays in the Flowchart Builder.)")) return; p.diagrams.splice(p.diagrams.indexOf(d), 1); touch(p); render(); }); });
    B.querySelectorAll("[data-zoom]").forEach(function (z) { z.addEventListener("click", function () {
      var d = dById(z.getAttribute("data-zoom")); if (!d.svg) return;
      var F = $("dlgForm"); $("dlg").classList.add("pp-big");
      F.innerHTML = "<h2>" + esc(d.name) + '</h2><div class="img"><img alt="" src="' + svgURL(d.svg) + '"></div><div class="dlg-acts"><span class="sp"></span><button type="button" id="dCancel" class="primary">Close</button></div>';
      $("dCancel").onclick = function () { $("dlg").close(); }; $("dlg").showModal();
    }); });
    refreshLinked(p);
  }

  // ---------- generic form dialog ----------
  function form(title, fields, obj, onSave, onDelete, subs) {
    hooks.form({ title: title, fields: fields, obj: obj, onSave: onSave, onDelete: onDelete, subs: subs });
  }
  function editTask(t, isNew) {
    var p = P();
    form(isNew ? "New task" : "Task", [
      { k: "title", l: "Task", full: 1, req: 1 },
      { k: "status", l: "Status", t: "select", o: TSTAT }, { k: "priority", l: "Priority", t: "select", o: PRI },
      { k: "owner", l: "Owner", list: uniq(p.tasks.map(function (x) { return x.owner; }).concat([p.owner])) }, { k: "due", l: "Due", t: "date" },
      { k: "phase", l: "Phase / milestone", list: uniq(p.tasks.map(function (x) { return x.phase; })), full: 1 },
      { k: "notes", l: "Notes (Markdown)", t: "area", full: 1 }
    ], t, function (o, work) {
      if (o.status === "done" && t.status !== "done") o.doneOn = today();
      o.subs = (work || []).filter(function (x) { return x.title.trim(); }).map(function (x) { return { id: x.id || id("s"), title: x.title.trim(), done: !!x.done, doneOn: x.done ? (x.doneOn || today()) : "" }; });
      Object.assign(t, o); if (isNew) p.tasks.push(t); touch(p); render();
    }, isNew ? null : function () { p.tasks.splice(p.tasks.indexOf(t), 1); touch(p); render(); }, (t.subs || []).map(function (x) { return { id: x.id, title: x.title, done: x.done, doneOn: x.doneOn }; }));
  }
  function editNote(n, isNew) {
    var p = P();
    form(isNew ? "New " + (n.kind === "decision" ? "decision" : n.kind === "meeting" ? "meeting notes" : "note") : "Note", [
      { k: "title", l: n.kind === "decision" ? "What was decided" : "Title", full: 1, req: 1 },
      { k: "kind", l: "Type", t: "select", o: NKIND }, { k: "date", l: "Date", t: "date" },
      { k: "body", l: n.kind === "decision" ? "Why, who agreed, alternatives (Markdown)" : "Notes (Markdown)", t: "area", full: 1 }
    ], n, function (o) { Object.assign(n, o); if (isNew) p.notes.push(n); touch(p); render(); }, isNew ? null : function () { p.notes.splice(p.notes.indexOf(n), 1); touch(p); render(); });
  }
  function editRaid(r, isNew) {
    var p = P(), lv = [[1, "1 Low"], [2, "2 Medium"], [3, "3 High"]];
    form(isNew ? "New risk / issue" : r.type, [
      { k: "title", l: "Item", full: 1, req: 1 },
      { k: "type", l: "Type", t: "select", o: RAIDT }, { k: "status", l: "Status", t: "select", o: ["Open", "Closed"] },
      { k: "impact", l: "Impact", t: "select", o: lv }, { k: "likelihood", l: "Likelihood", t: "select", o: lv },
      { k: "owner", l: "Owner" }, { k: "date", l: "Raised", t: "date" },
      { k: "action", l: "Action / mitigation", full: 1 }, { k: "detail", l: "Detail", t: "area", full: 1 }
    ], r, function (o) { o.impact = +o.impact; o.likelihood = +o.likelihood; Object.assign(r, o); if (isNew) p.raid.push(r); touch(p); render(); }, isNew ? null : function () { p.raid.splice(p.raid.indexOf(r), 1); touch(p); render(); });
  }
  function editProject() {
    var p = P();
    form("Project details", [
      { k: "name", l: "Name", full: 1, req: 1 }, { k: "status", l: "Status", t: "select", o: STATUSES.indexOf(p.status) < 0 && p.status ? STATUSES.concat([p.status]) : STATUSES }, { k: "owner", l: "Owner" },
      { k: "start", l: "Start", t: "date" }, { k: "due", l: "Due", t: "date" },
      { k: "summary", l: "Summary: goals, scope, stakeholders (Markdown)", t: "area", full: 1 }
    ], p, function (o) { Object.assign(p, o); touch(p); render(); }, function () {
      delete db.projects[p.id]; db.cur = Object.keys(db.projects)[0] || null; save(); render();
      alert("Deleted from this browser. Copies already saved to a folder or GitHub are left alone; delete those yourself if you want them gone.");
    });
  }

  // ---------- toolbar ----------
  var onNew = function () {
    var p = blank(""); p.name = "";
    form("New project", [{ k: "name", l: "Name", full: 1, req: 1 }, { k: "owner", l: "Owner" }, { k: "due", l: "Due", t: "date" }, { k: "summary", l: "Summary (optional)", t: "area", full: 1 }], p, function (o) {
      Object.assign(p, o); db.projects[p.id] = p; db.cur = p.id; tab = "tasks"; touch(p); render();
    });
  };
  var onMd = function () {
    var F = $("dlgForm");
    F.innerHTML = '<h2>Import a Markdown plan</h2><p class="hint" style="margin-top:0">Paste a plan, e.g. from a Claude chat. <code># Title</code> names the project; other headings become phases; <code>- [ ]</code> and bullet lines become tasks (<code>@owner !high due:YYYY-MM-DD</code> work too). Sections headed Risks, Issues, Assumptions, Dependencies, Decisions, Notes or Summary go to their own places.</p>' +
      '<textarea id="mdIn" style="width:100%;min-height:300px;font-family:var(--mono);font-size:13px;box-sizing:border-box" placeholder="# Learner destinations report&#10;&#10;## Summary&#10;Replace the Excel destinations tracker with an SSRS report.&#10;&#10;## Discovery&#10;- [x] Agree fields with Careers @yourname&#10;- [ ] Map EBS tables !high due:2026-12-05&#10;&#10;## Build&#10;- [ ] Dataset query&#10;- [ ] Report layout&#10;&#10;## Risks&#10;- Destinations data entered late by tutors&#10;&#10;## Decisions&#10;- Use EBS as the single source"></textarea>' +
      '<div class="dlg-acts"><label style="display:flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" id="mdInto"> Add to the current project instead of creating a new one</label><span class="sp"></span><button type="button" id="dCancel">Cancel</button><button type="submit" class="primary">Import</button></div>';
    $("dCancel").onclick = function () { $("dlg").close(); };
    if (!P()) { $("mdInto").disabled = true; }
    F.onsubmit = function (e) {
      e.preventDefault();
      var txt = $("mdIn").value; if (!txt.trim()) return;
      var np = fromMarkdown(txt);
      if ($("mdInto").checked && P()) {
        var p = P(); p.tasks = p.tasks.concat(np.tasks); p.notes = p.notes.concat(np.notes); p.raid = p.raid.concat(np.raid);
        if (np.summary && !p.summary) p.summary = np.summary; touch(p);
      } else { db.projects[np.id] = np; db.cur = np.id; touch(np); }
      $("dlg").close(); tab = "overview"; render();
    };
    $("dlg").showModal(); $("mdIn").focus();
  };
  var onCopyMd = function () {
    var p = P(); if (!p) return; var t = toMarkdown(p), b = this;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy as Markdown"; }, 1500); }, function () { prompt("Copy this:", t); });
  };
  var onExport = function () {
    var p = P(); if (!p) return;
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(p, null, 2)], { type: "application/json" }));
    a.download = slug(p.name) + ".project.json"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  };
  var onImportBtn = function () { $("importFile").click(); };
  var onImportFile = function () {
    Array.prototype.forEach.call(this.files, function (f) { var r = new FileReader(); r.onload = function () { importText(r.result, f.name); }; r.readAsText(f); });
    this.value = "";
  };
  function valid(p) { return p && p.bitkProject && p.id && Array.isArray(p.tasks); }
  function mergeIn(p) {
    p.notes = p.notes || []; p.raid = p.raid || []; tidyProject(p);
    var mine = db.projects[p.id];
    if (mine && (mine.updated || "") > (p.updated || "")) return false;
    db.projects[p.id] = p; return true;
  }
  function importText(text, name) {
    try { var p = JSON.parse(text); if (!valid(p)) throw new Error("not a project file"); mergeIn(p); db.cur = p.id; save(); render(); }
    catch (e) { alert(name + " isn't a project saved from this tool (" + e.message + ")."); }
  }

  // ---------- local folder (File System Access API, Chrome/Edge) ----------
  var dir = null, dirOK = false, folderMsg = "";
  var hasFS = typeof window.showDirectoryPicker === "function";
  function idb(op, val) {
    return new Promise(function (res) {
      try {
        var rq = indexedDB.open("bitk-projects", 1);
        rq.onupgradeneeded = function () { rq.result.createObjectStore("kv"); };
        rq.onsuccess = function () {
          try {
          var tx = rq.result.transaction("kv", op === "get" ? "readonly" : "readwrite"), st = tx.objectStore("kv");
          var r2 = op === "get" ? st.get("dir") : op === "del" ? st.delete("dir") : st.put(val, "dir");
          r2.onsuccess = function () { res(r2.result); }; r2.onerror = function () { res(null); };
          } catch (e) { res(null); }
        };
        rq.onerror = function () { res(null); };
      } catch (e) { res(null); }
    });
  }
  async function writeFile(d, name, text) { var fh = await d.getFileHandle(name, { create: true }); var w = await fh.createWritable(); await w.write(text); await w.close(); }
  async function writeProject(p) {
    if (!p.folder) p.folder = slug(p.name) + "-" + p.id.slice(-4);
    var sub = await dir.getDirectoryHandle(p.folder, { create: true });
    await writeFile(sub, "project.json", JSON.stringify(p, null, 2));
    await writeFile(sub, "README.md", toMarkdown(p));
    var qs = p.queries || [];
    if (qs.length) { var sq = await sub.getDirectoryHandle("sql", { create: true }); for (var qi = 0; qi < qs.length; qi++) { var qq = qs[qi]; if (diskSql[qq.id] !== qq.sql) { await writeFile(sq, qfile(qq) + ".sql", qq.sql || ""); diskSql[qq.id] = qq.sql; } } }
    var gs = p.pages || [];
    if (gs.length) { var gd = await sub.getDirectoryHandle("pages", { create: true }); for (var gi = 0; gi < gs.length; gi++) { var gg = gs[gi]; if (diskPg[gg.id] !== gg.md) { await writeFile(gd, pgfile(gg) + ".md", gg.md || ""); diskPg[gg.id] = gg.md; } } }
    var ims = p.images || [];
    if (ims.length) {
      var idr = await sub.getDirectoryHandle("images", { create: true });
      for (var ii = 0; ii < ims.length; ii++) {
        var im = ims[ii]; if (diskImg[im.id]) continue;
        var there = true; try { await idr.getFileHandle(im.file); } catch (x) { there = false; }
        if (!there) { var bl = await getBlob(im.id); if (!bl) continue; await writeFile(idr, im.file, bl); }
        diskImg[im.id] = 1;
      }
    }
    var pvs = p.previs || [];
    if (pvs.length) {
      var vd = await sub.getDirectoryHandle("previs", { create: true });
      for (var vi = 0; vi < pvs.length; vi++) {
        var ve = pvs[vi], vk = ve.id + ve.updated; if (diskPv[ve.id] === vk) continue;
        if (ve.kind === "built") { await writeFile(vd, pvfile(ve) + ".html", boardHtml(ve.board)); await writeFile(vd, pvfile(ve) + ".previs.json", JSON.stringify({ bitkPrevis: 1, board: ve.board }, null, 1)); }
        else { var vh = await getHtml(ve.id); if (!vh) continue; await writeFile(vd, pvfile(ve) + ".html", vh); }
        diskPv[ve.id] = vk;
      }
    }
    var scs = p.screens || [];
    if (scs.length) { var sd = await sub.getDirectoryHandle("screens", { create: true }); for (var si = 0; si < scs.length; si++) { var key = scs[si].id + scs[si].updated; if (diskScr[scs[si].id] !== key) { await writeFile(sd, sfile(scs[si]) + ".uafx", scs[si].xml || ""); diskScr[scs[si].id] = key; } } }
    var ds = p.diagrams || [];
    if (ds.length) {
      var dd = await sub.getDirectoryHandle("diagrams", { create: true }), keep = {};
      for (var i = 0; i < ds.length; i++) { var f = dfile(ds[i]); keep[f + ".svg"] = keep[f + ".flow.json"] = 1; if (ds[i].svg) await writeFile(dd, f + ".svg", ds[i].svg); await writeFile(dd, f + ".flow.json", JSON.stringify({ bitkFlow: 1, doc: ds[i].doc }, null, 1)); }
      for await (var e of dd.values()) if (e.kind === "file" && /\.(svg|flow\.json)$/.test(e.name) && !keep[e.name]) { try { await dd.removeEntry(e.name); } catch (x) {} }
    }
  }
  async function flushFolder() {
    if (!dir || !dirOK) return;
    var ids = Object.keys(dirty); dirty = {};
    try { for (var i = 0; i < ids.length; i++) if (db.projects[ids[i]]) await writeProject(db.projects[ids[i]]); folderMsg = "Saved " + new Date().toTimeString().slice(0, 5); localStorage.setItem(STORE, JSON.stringify(db)); }
    catch (e) { folderMsg = "Folder save failed: " + e.message; ids.forEach(function (k) { dirty[k] = 1; }); }
    syncState();
  }
  // .sql files edited or added in the folder (SSMS, VS Code, git pull) come back into the project
  async function readSql(pdir, p) {
    var sq; try { sq = await pdir.getDirectoryHandle("sql"); } catch (e) { return false; }
    var changed = false; p.queries = p.queries || [];
    for await (var e of sq.values()) {
      if (e.kind !== "file" || !/\.sql$/i.test(e.name)) continue;
      var file = await e.getFile(), text = await file.text(), base = e.name.replace(/\.sql$/i, "");
      var q = p.queries.filter(function (x) { return qfile(x) === base; })[0];
      if (q) {
        if (text !== q.sql && file.lastModified > Date.parse(q.updated || 0) + 1000) { qHist(q); q.sql = text; diskSql[q.id] = text; q.updated = new Date(file.lastModified).toISOString(); changed = true; }
        else diskSql[q.id] = text;
      } else {
        var nq = { id: id("q"), name: base.replace(/[-_]+/g, " "), file: base, db: "", tags: "", desc: "", sql: text, created: new Date(file.lastModified).toISOString(), updated: new Date(file.lastModified).toISOString(), hist: [] };
        p.queries.push(nq); diskSql[nq.id] = text; changed = true;
      }
    }
    if (changed) { p.updated = new Date().toISOString(); dirty[p.id] = 1; }
    return changed;
  }
  // .md files edited or added in the pages folder come back into the project
  async function readPages(pdir, p) {
    var gd; try { gd = await pdir.getDirectoryHandle("pages"); } catch (e) { return false; }
    var changed = false; p.pages = p.pages || [];
    for await (var e of gd.values()) {
      if (e.kind !== "file" || !/\.md$/i.test(e.name)) continue;
      var file = await e.getFile(), text = await file.text(), base = e.name.replace(/\.md$/i, "");
      var g = p.pages.filter(function (x) { return pgfile(x) === base; })[0];
      if (g) {
        if (text !== g.md && file.lastModified > Date.parse(g.updated || 0) + 1000) { pgHist(g); g.md = text; diskPg[g.id] = text; g.updated = new Date(file.lastModified).toISOString(); changed = true; }
        else diskPg[g.id] = text;
      } else {
        var ng = newPage(p, titleOf(text, base), text, { file: base, created: new Date(file.lastModified).toISOString(), updated: new Date(file.lastModified).toISOString() });
        diskPg[ng.id] = text; changed = true;
      }
    }
    if (changed) { p.updated = new Date().toISOString(); dirty[p.id] = 1; }
    return changed;
  }
  async function readFolder() {
    var n = 0;
    for await (var entry of dir.values()) {
      if (entry.kind !== "directory") continue;
      try { var fh = await entry.getFileHandle("project.json"), txt = await (await fh.getFile()).text(), p = JSON.parse(txt); if (valid(p)) { p.folder = entry.name; if (mergeIn(p)) n++; if (await readSql(entry, db.projects[p.id])) n++; if (await readPages(entry, db.projects[p.id])) n++; } } catch (e) {}
    }
    return n;
  }
  async function connectFolder(pick) {
    try {
      if (pick || !dir) { dir = await window.showDirectoryPicker({ id: "bitk-projects", mode: "readwrite" }); await idb("put", dir); }
      var perm = dir.requestPermission ? await dir.requestPermission({ mode: "readwrite" }) : "granted";
      if (perm !== "granted") { dirOK = false; folderMsg = "Permission not given"; syncState(); return; }
      dirOK = true;
      var got = await readFolder();
      Object.keys(db.projects).forEach(function (k) { dirty[k] = 1; });
      await flushFolder();
      if (!db.cur) db.cur = Object.keys(db.projects)[0] || null;
      save(); render();
      folderMsg = "Connected" + (got ? ", loaded " + got + " project" + (got > 1 ? "s" : "") : ""); syncState();
    } catch (e) { if (e.name !== "AbortError") alert("Couldn't use that folder: " + e.message); }
  }
  var onFolder = function () {
    if (!hasFS) { alert("Saving straight to a folder needs Chrome or Edge. In this browser, use Export file and Import file instead."); return; }
    if (dir && !dirOK) { connectFolder(false); return; }
    if (dir && dirOK) {
      var F = $("dlgForm");
      F.innerHTML = '<h2>Folder</h2><p>Saving to <strong>' + esc(dir.name) + '</strong>. Each project is a subfolder with <code>project.json</code> and <code>README.md</code>.</p><div class="dlg-acts"><button type="button" id="fDisc">Stop saving to this folder</button><span class="sp"></span><button type="button" id="fPick">Choose another folder</button><button type="button" id="fReload">Reload from folder</button><button type="button" class="primary" id="fOk">OK</button></div>';
      $("fOk").onclick = function () { $("dlg").close(); };
      $("fPick").onclick = function () { $("dlg").close(); connectFolder(true); };
      $("fReload").onclick = async function () { $("dlg").close(); var n = await readFolder(); save(); render(); folderMsg = "Reloaded (" + n + " newer)"; syncState(); };
      $("fDisc").onclick = function () { $("dlg").close(); dir = null; dirOK = false; idb("del"); folderMsg = ""; syncState(); };
      $("dlg").showModal(); return;
    }
    connectFolder(true);
  };
  (async function () {
    if (!hasFS) return;
    var h = await idb("get"); if (!h) return; dir = h;
    try { var q = dir.queryPermission ? await dir.queryPermission({ mode: "readwrite" }) : "granted"; dirOK = q === "granted"; } catch (e) { dirOK = false; }
    if (dirOK) { await readFolder(); Object.keys(db.projects).forEach(function (k) { dirty[k] = 1; }); save(); render(); folderMsg = "Connected"; }
    syncState();
  })();

  // ---------- GitHub (optional, opt-in) ----------
  function ghCfg() { try { return JSON.parse(localStorage.getItem(GHCFG) || sessionStorage.getItem(GHCFG) || "null") || {}; } catch (e) { return {}; } }
  var ghMsg = "";
  function b64(s) { var b = new TextEncoder().encode(s), out = ""; for (var i = 0; i < b.length; i += 0x8000) out += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(out); }
  function unb64(s) { var bin = atob(s.replace(/\s/g, "")), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new TextDecoder().decode(u); }
  async function gh(method, path, body) {
    var c = ghCfg();
    var r = await fetch("https://api.github.com/repos/" + encodeURIComponent(c.owner) + "/" + encodeURIComponent(c.repo) + path, {
      method: method, headers: Object.assign({ "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }, c.token ? { "Authorization": "Bearer " + c.token } : {}),
      body: body ? JSON.stringify(body) : undefined, cache: "no-store"
    });
    if (r.status === 404 && method === "GET") return null;
    if (!r.ok) {
      var t = ""; try { t = (await r.json()).message; } catch (e) {}
      if (r.status === 401) t = "the token was refused. It may have expired or been revoked; make a new one (GitHub… → How to get a token)";
      else if (r.status === 403 && method !== "GET") t = "the token can't write to this repo. Check it has Contents: Read and write for " + c.repo;
      else if (r.status === 404 && method !== "GET") t = "repo not found. Check the owner and repo name, and that the token can see this repo";
      if (!t && r.status >= 500) t = "GitHub had a server error";
      throw new Error(r.status + " " + (t || r.statusText));
    }
    return r.status === 204 ? {} : r.json();
  }
  function ghPath(p, file) { var c = ghCfg(), base = (c.path || "projects").replace(/^\/+|\/+$/g, ""); if (!p.folder) p.folder = slug(p.name) + "-" + p.id.slice(-4); return (base ? base + "/" : "") + p.folder + "/" + file; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  // GitHub sometimes answers 500/502/409 when several commits land close together: wait, re-read the file's sha and try again
  // Upload a binary file (an image) unless it's already there. Images never change once added.
  var ghImg = {};
  function ghKey() { var c = ghCfg(); return c.owner + "/" + c.repo + "@" + (c.branch || "main"); }
  async function ghPutBlob(path, blob, msg) {
    var c = ghCfg(), enc = path.split("/").map(encodeURIComponent).join("/"), cur = null;
    try { cur = await gh("GET", "/contents/" + enc + "?ref=" + encodeURIComponent(c.branch || "main")); } catch (e) { cur = null; }
    if (cur && cur.sha) return false;
    var b64s = await new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(",")[1]); }; r.onerror = rej; r.readAsDataURL(blob); });
    await gh("PUT", "/contents/" + enc, { message: msg, content: b64s, branch: c.branch || "main" });
    await wait(250);
    return true;
  }
  async function ghPut(path, text, msg) {
    var c = ghCfg(), enc = path.split("/").map(encodeURIComponent).join("/"), content = b64(text);
    for (var attempt = 1; ; attempt++) {
      try {
        var cur = await gh("GET", "/contents/" + enc + "?ref=" + encodeURIComponent(c.branch || "main"));
        if (cur && cur.content && unb64(cur.content) === text) return false;
        var body = { message: msg, content: content, branch: c.branch || "main" }; if (cur && cur.sha) body.sha = cur.sha;
        await gh("PUT", "/contents/" + enc, body);
        await wait(250);                                  // space out commits
        return true;
      } catch (e) {
        var st = parseInt(e.message, 10);
        if (attempt < 4 && (st >= 500 || st === 409 || st === 422 || isNaN(st))) { ghMsg = "GitHub busy, retrying " + path.split("/").pop() + "…"; syncState(); await wait(1000 * Math.pow(2, attempt - 1)); continue; }
        throw new Error(e.message + " (while saving " + path + ")");
      }
    }
  }
  async function ghSave(all) {
    var list = all ? Object.keys(db.projects).map(function (k) { return db.projects[k]; }) : [P()];
    ghMsg = "Saving…"; syncState();
    try {
      var n = 0;
      for (var i = 0; i < list.length; i++) {
        var p = list[i], msg = "Update project: " + p.name;
        if (await ghPut(ghPath(p, "project.json"), JSON.stringify(p, null, 2), msg)) n++;
        await ghPut(ghPath(p, "README.md"), toMarkdown(p), msg);
        for (var qj = 0; qj < (p.queries || []).length; qj++) { var qx = p.queries[qj]; await ghPut(ghPath(p, "sql/" + qfile(qx) + ".sql"), qx.sql || "", msg); }
        for (var gk = 0; gk < (p.pages || []).length; gk++) { var gx = p.pages[gk]; await ghPut(ghPath(p, "pages/" + pgfile(gx) + ".md"), gx.md || "", msg); }
        for (var ik = 0; ik < (p.images || []).length; ik++) { var ix = p.images[ik]; if (ghImg[ix.id] === ghKey()) continue; var ib = await getBlob(ix.id); if (ib) { await ghPutBlob(ghPath(p, "images/" + ix.file), ib, msg); ghImg[ix.id] = ghKey(); } }
        for (var vj = 0; vj < (p.previs || []).length; vj++) {
          var vx = p.previs[vj];
          if (vx.kind === "built") { await ghPut(ghPath(p, "previs/" + pvfile(vx) + ".html"), boardHtml(vx.board), msg); await ghPut(ghPath(p, "previs/" + pvfile(vx) + ".previs.json"), JSON.stringify({ bitkPrevis: 1, board: vx.board }, null, 1), msg); }
          else { var vhx = await getHtml(vx.id); if (vhx) await ghPut(ghPath(p, "previs/" + pvfile(vx) + ".html"), vhx, msg); }
        }
        for (var sj = 0; sj < (p.screens || []).length; sj++) { var sx = p.screens[sj]; await ghPut(ghPath(p, "screens/" + sfile(sx) + ".uafx"), sx.xml || "", msg); }
        for (var j = 0; j < (p.diagrams || []).length; j++) { var dg = p.diagrams[j], fn = dfile(dg); if (dg.svg) await ghPut(ghPath(p, "diagrams/" + fn + ".svg"), dg.svg, msg); await ghPut(ghPath(p, "diagrams/" + fn + ".flow.json"), JSON.stringify({ bitkFlow: 1, doc: dg.doc }, null, 1), msg); }
      }
      var at = new Date().toISOString(); list.forEach(function (x) { x.ghAt = at; });
      save(); render(); ghMsg = "Saved to GitHub " + new Date().toTimeString().slice(0, 5) + (n ? "" : " (no changes)");
    } catch (e) { ghMsg = "GitHub save failed: " + e.message; }
    syncState();
  }
  async function ghLoad() {
    var c = ghCfg(), base = (c.path || "projects").replace(/^\/+|\/+$/g, "");
    ghMsg = "Loading…"; syncState();
    try {
      var items = await gh("GET", "/contents/" + base.split("/").map(encodeURIComponent).join("/") + "?ref=" + encodeURIComponent(c.branch || "main")) || [];
      var n = 0;
      for (var i = 0; i < items.length; i++) {
        if (items[i].type !== "dir") continue;
        var f = await gh("GET", "/contents/" + items[i].path.split("/").map(encodeURIComponent).join("/") + "/project.json?ref=" + encodeURIComponent(c.branch || "main"));
        if (!f || !f.content) continue;
        try { var p = JSON.parse(unb64(f.content)); if (valid(p)) { p.folder = items[i].name; p.ghAt = new Date().toISOString(); if (mergeIn(p)) n++; else if (db.projects[p.id]) { db.projects[p.id].ghAt = p.ghAt; db.projects[p.id].folder = db.projects[p.id].folder || p.folder; } } } catch (e) {}
      }
      if (!db.cur) db.cur = Object.keys(db.projects)[0] || null;
      save(); render(); ghMsg = "Loaded " + n + " newer project" + (n === 1 ? "" : "s") + " from GitHub";
    } catch (e) { ghMsg = "GitHub load failed: " + e.message; }
    syncState();
  }

  function ghWeb(p) {
    var c = ghCfg(); if (!c.owner || !c.repo || !p.folder) return "";
    var base = (c.path == null ? "projects" : c.path).replace(/^\/+|\/+$/g, "");
    return "https://github.com/" + encodeURIComponent(c.owner) + "/" + encodeURIComponent(c.repo) + "/tree/" + encodeURIComponent(c.branch || "main") + "/" + (base ? base.split("/").map(encodeURIComponent).join("/") + "/" : "") + encodeURIComponent(p.folder);
  }
  function ghLink(p) { var u = p.ghAt && ghWeb(p); return u ? '<a class="chip" href="' + esc(u) + '" target="_blank" rel="noopener" title="Open this project\'s folder in your GitHub repo">View on GitHub ↗</a>' : ""; }
  // List every project saved in the repo, including ones no longer in this browser, and open any of them.
  async function ghBrowse() {
    var c = ghCfg();
    if (!c.owner || !c.repo) { onGh(); return; }
    var F = $("dlgForm"), base = (c.path == null ? "projects" : c.path).replace(/^\/+|\/+$/g, ""), ref = "?ref=" + encodeURIComponent(c.branch || "main");
    F.innerHTML = "<h2>Open from GitHub</h2><p class=\"hint\" style=\"margin-top:0\">" + esc(c.owner + "/" + c.repo + "/" + base) + '</p><div id="ghList"><p>Loading…</p></div><div class="dlg-acts"><button type="button" id="ghAllBtn" disabled>Load all missing and newer</button><span class="sp"></span><button type="button" id="dCancel" class="primary">Close</button></div>';
    $("dCancel").onclick = function () { $("dlg").close(); };
    $("dlg").showModal();
    var rows = [];
    try {
      var items = (await gh("GET", "/contents/" + base.split("/").map(encodeURIComponent).join("/") + ref)) || [];
      var dirs = items.filter(function (x) { return x.type === "dir"; });
      rows = (await Promise.all(dirs.map(async function (d) {
        var f = await gh("GET", "/contents/" + d.path.split("/").map(encodeURIComponent).join("/") + "/project.json" + ref);
        if (!f || !f.content) return null;
        try { var p = JSON.parse(unb64(f.content)); if (!valid(p)) return null; p.folder = d.name; return p; } catch (e) { return null; }
      }))).filter(Boolean);
    } catch (e) { $("ghList").innerHTML = '<p class="late">Couldn\'t read the repo: ' + esc(e.message) + "</p><p class=\"hint\">For a private repo you need a token (GitHub… button). Check the owner, repo, branch and folder.</p>"; return; }
    if (!rows.length) { $("ghList").innerHTML = '<p>No projects found in that folder yet. Save one with <strong>GitHub… → Save this project</strong>.</p>'; return; }
    function state(p) { var l = db.projects[p.id]; if (!l) return ["missing", "Not in this browser"]; var a = l.updated || "", b = p.updated || ""; return a === b ? ["same", "Same as this browser"] : b > a ? ["newer", "GitHub copy is newer"] : ["older", "This browser's copy is newer"]; }
    function take(p) { p.ghAt = new Date().toISOString(); tidyProject(p); db.projects[p.id] = p; }
    function draw() {
      rows.sort(function (a, b) { return (b.updated || "").localeCompare(a.updated || ""); });
      $("ghList").innerHTML = '<table class="pt"><tr><th>Project</th><th>Status</th><th>Last change</th><th>Here?</th><th></th></tr>' + rows.map(function (p, i) {
        var st = state(p), open = p.tasks.filter(function (t) { return t.status !== "done"; }).length;
        return "<tr><td><strong>" + esc(p.name) + '</strong><br><span class="hint">' + open + " open tasks" + ((p.queries || []).length ? " · " + p.queries.length + " queries" : "") + "</span></td><td>" + esc(p.status) + "</td><td>" + esc((p.updated || "").slice(0, 16).replace("T", " ")) + '</td><td class="' + (st[0] === "missing" || st[0] === "newer" ? "" : "hint") + '">' + st[1] +
          '</td><td style="white-space:nowrap"><button type="button" data-o="' + i + '" class="' + (st[0] === "missing" || st[0] === "newer" ? "primary" : "") + '">Open</button>' + (st[0] === "older" ? ' <button type="button" data-r="' + i + '" title="Replace this browser\'s copy with the one on GitHub">Use GitHub copy</button>' : "") + "</td></tr>";
      }).join("") + "</table>";
      var todo = rows.filter(function (p) { var s2 = state(p)[0]; return s2 === "missing" || s2 === "newer"; });
      $("ghAllBtn").disabled = !todo.length; $("ghAllBtn").textContent = todo.length ? "Load all missing and newer (" + todo.length + ")" : "Everything here is up to date";
      $("ghList").querySelectorAll("[data-o]").forEach(function (b) { b.onclick = function () {
        var p = rows[+b.getAttribute("data-o")], st = state(p)[0];
        if (st === "missing" || st === "newer") take(p); else db.projects[p.id].ghAt = db.projects[p.id].ghAt || new Date().toISOString();
        db.cur = p.id; dirty[p.id] = 1; save(); $("dlg").close(); tab = "overview"; render();
      }; });
      $("ghList").querySelectorAll("[data-r]").forEach(function (b) { b.onclick = function () {
        var p = rows[+b.getAttribute("data-r")];
        if (!confirm("Replace \"" + p.name + "\" in this browser with the GitHub copy? Changes made here since it was last saved to GitHub are lost (export a file first if unsure).")) return;
        take(p); db.cur = p.id; dirty[p.id] = 1; save(); $("dlg").close(); render();
      }; });
    }
    $("ghAllBtn").onclick = function () { var n = 0; rows.forEach(function (p) { var s2 = state(p)[0]; if (s2 === "missing" || s2 === "newer") { take(p); dirty[p.id] = 1; n++; } }); if (!db.cur) db.cur = rows[0].id; save(); render(); ghMsg = "Loaded " + n + " from GitHub"; syncState(); draw(); };
    draw();
  }
  var onGhOpen = ghBrowse;
  var onGh = function () {
    var c = ghCfg(), F = $("dlgForm"), set = !!(c.owner && c.repo);
    F.innerHTML = '<h2>GitHub</h2><p class="hint" style="margin-top:0">Optional. Saves each project (with its SQL and diagrams) into a repo using GitHub\'s API. Nothing is sent until you click Save or Open. A private repo is best for work projects.</p>' +
      '<details' + (c.token ? "" : " open") + ' style="margin:0 0 12px"><summary style="cursor:pointer;font-weight:600">How to get a token (2 minutes)</summary><ol class="hint" style="margin:8px 0 0;padding-left:20px;line-height:1.6">' +
      '<li>If you don\'t have one yet, <a href="https://github.com/new" target="_blank" rel="noopener">create a repo ↗</a> (e.g. <code>projects</code>, set to Private).</li>' +
      '<li>Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener"><strong>New fine-grained token ↗</strong></a> (GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens).</li>' +
      '<li>Name it e.g. <em>BI Toolkit planner</em> and pick an expiry date (you\'ll make a new one when it runs out).</li>' +
      '<li><strong>Repository access</strong>: <em>Only select repositories</em> → your projects repo.</li>' +
      '<li><strong>Permissions → Repository permissions → Contents</strong>: <em>Read and write</em>. Nothing else is needed.</li>' +
      '<li>Click <strong>Generate token</strong>, copy it (it starts <code>github_pat_</code>) and paste it below. GitHub only shows it once; if you lose it, just make a new one.</li>' +
      '</ol><p class="hint" style="margin:6px 0 0">See or revoke your tokens: <a href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noopener">your fine-grained tokens ↗</a> · <a href="https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens" target="_blank" rel="noopener">GitHub\'s guide ↗</a>. To only <em>read</em> a public repo you can leave the token blank.</p></details>' +
'<div class="fg"><div><label>Owner</label><input name="owner" value="' + esc(c.owner || "") + '" placeholder="your GitHub username or organisation"></div><div><label>Repo</label><input name="repo" value="' + esc(c.repo || "") + '" placeholder="e.g. projects"></div>' +
      '<div><label>Branch</label><input name="branch" value="' + esc(c.branch || "main") + '"></div><div><label>Folder in repo</label><input name="path" value="' + esc(c.path == null ? "projects" : c.path) + '"></div>' +
      '<div class="full"><label>Token</label><input name="token" type="password" value="' + esc(c.token || "") + '" autocomplete="off" placeholder="github_pat_…"></div>' +
      '<div class="full"><label style="display:flex;gap:6px;align-items:center;color:var(--text)"><input type="checkbox" name="remember"' + (localStorage.getItem(GHCFG) ? " checked" : "") + ' style="width:auto"> Remember the token in this browser (otherwise it\'s forgotten when you close the tab)</label></div></div>' +
      '<div class="dlg-acts"><button type="button" id="gForget">Forget settings</button><span class="sp"></span><button type="button" id="gLoad"' + (set ? "" : " disabled") + '>Open from GitHub…</button><button type="button" id="gAll"' + (set ? "" : " disabled") + '>Save all</button><button type="submit" class="primary">Save this project</button></div>';
    function canGo() { var ok = F.elements.owner.value.trim() && F.elements.repo.value.trim(); $("gLoad").disabled = !ok; $("gAll").disabled = !(ok && F.elements.token.value.trim()); }
    ["owner", "repo", "token"].forEach(function (n) { F.elements[n].addEventListener("input", canGo); });
    function keep() {
      var o = { owner: F.elements.owner.value.trim(), repo: F.elements.repo.value.trim(), branch: F.elements.branch.value.trim() || "main", path: F.elements.path.value.trim(), token: F.elements.token.value.trim() };
      localStorage.removeItem(GHCFG); sessionStorage.removeItem(GHCFG);
      (F.elements.remember.checked ? localStorage : sessionStorage).setItem(GHCFG, JSON.stringify(o));
      return o.owner && o.repo;
    }
    canGo();
    $("gForget").onclick = function () { localStorage.removeItem(GHCFG); sessionStorage.removeItem(GHCFG); ghMsg = ""; $("dlg").close(); syncState(); };
    $("gLoad").onclick = function () { if (keep()) { $("dlg").close(); ghBrowse(); } };
    $("gAll").onclick = function () { if (keep() && ghCfg().token) { $("dlg").close(); ghSave(true); } else alert("Saving needs a token."); };
    F.onsubmit = function (e) { e.preventDefault(); if (!keep() || !ghCfg().token) { alert("Fill in owner, repo and a token to save."); return; } $("dlg").close(); if (P()) ghSave(false); };
    $("dlg").showModal();
  };

  function syncState() { notify(); }

  hooks.onFormClose = function () { if (pendingDb && !$("dlg").open) { applyDb(pendingDb); pendingDb = null; } };
  $("dlg").addEventListener("close", function () { $("dlg").classList.remove("pp-big", "pv-wide"); if (pendingDb) { applyDb(pendingDb); pendingDb = null; } });
  // Another tab (e.g. the Flowchart Builder) changed the saved projects: pick that up.
  var pendingDb = null;
  function applyDb(text) {
    try {
      var nd = JSON.parse(text); if (!nd || !nd.projects) return;
      Object.keys(nd.projects).forEach(function (k) { if (!db.projects[k] || (nd.projects[k].updated || "") > (db.projects[k].updated || "")) dirty[k] = 1; });
      var cur = db.cur; db = nd; Object.keys(db.projects).forEach(function (k) { tidyProject(db.projects[k]); }); if (db.projects[cur]) db.cur = cur;
      clearTimeout(saveT); saveT = setTimeout(flushFolder, 700); render();
    } catch (e) {}
  }
  __on(window, "storage", function (e) { if (e.key !== STORE || !e.newValue) return; if ($("dlg").open || hooks.busy()) pendingDb = e.newValue; else applyDb(e.newValue); });


  // ---------- API for the Ember page ----------
  var uiT = 0;
  function uiState() {
    var c = ghCfg(), p = P(), groups = [];
    var ids = Object.keys(db.projects);
    // the four usual groups first, then any other status so no project is ever left out of the list
    var extra = ids.map(function (k) { return db.projects[k].status; }).filter(function (st, i, a) { return STATUSES.indexOf(st) < 0 && a.indexOf(st) === i; });
    STATUSES.concat(extra).forEach(function (st) {
      var ps = ids.map(function (k) { return db.projects[k]; }).filter(function (x) { return x.status === st; }).sort(function (a, b) { return (b.updated || "").localeCompare(a.updated || ""); });
      if (ps.length) groups.push({ name: st || "No status", items: ps.map(function (x) { var open = x.tasks.filter(function (t) { return t.status !== "done"; }).length; return { id: x.id, name: x.name, on: x.id === db.cur, sub: open + " open task" + (open === 1 ? "" : "s") + (x.due ? " · due " + fmtDate(x.due) : "") }; }) });
    });
    var head = null;
    if (p) {
      var openT = p.tasks.filter(function (t) { return t.status !== "done"; }).length, openR = p.raid.filter(function (r) { return r.status !== "Closed"; }).length;
      head = {
        name: p.name, status: p.status, owner: p.owner || "", due: p.due ? fmtDate(p.due) : "", late: !!(p.due && p.due < today() && p.status !== "Done"),
        gh: p.ghAt ? ghWeb(p) || "" : "",
        tabs: [["overview", "Overview", ""], ["tasks", "Tasks", openT], ["board", "Board", ""], ["notes", "Notes & decisions", p.notes.length], ["raid", "Risks & issues", openR],
          ["files", "Files", FILE_KINDS.reduce(function (n, k) { return n + fileCount(p, k); }, 0) || ""], ["docs", "Write-ups", ""]]
          .map(function (t) { return { id: t[0], name: t[1], n: t[2] === "" ? "" : String(t[2]), on: t[0] === "files" ? isFileTab(tab) : tab === t[0] }; }),
        sub: isFileTab(tab) ? FILE_KINDS.map(function (k) { var c = fileCount(p, k); return { id: k[0], name: k[1], n: String(c), on: tab === k[0], none: !c }; }) : []
      };
    }
    return {
      groups: groups, cur: db.cur, tab: tab, head: head, hasFS: hasFS,
      folder: !hasFS ? "" : dir ? { name: dir.name, ok: dirOK, err: /fail/.test(folderMsg), msg: dirOK ? folderMsg : "click Reconnect folder" } : null,
      folderBtn: dir ? (dirOK ? "Folder…" : "Reconnect folder") : "Save to a folder",
      gh: c.repo ? { repo: c.owner + "/" + c.repo, msg: ghMsg, err: /fail/.test(ghMsg) } : null
    };
  }
  function notify() {
    if (!hooks.ui || uiT) return;
    uiT = requestAnimationFrame(function () { uiT = 0; hooks.ui(uiState()); });
  }
  var api = {
    state: uiState,
    pick: function (pid) { db.cur = pid; save(); render(); },
    tab: function (t) {
      if (t === "files") t = lastFile;
      if (isFileTab(t)) { lastFile = t; try { localStorage.setItem("bitk.projects.filetab", t); } catch (e) {} }
      tab = t; render();
    },
    editProject: function () { editProject(); },
    newProject: function () { onNew(); },
    importMarkdown: function (txt, into) {
      if (!txt.trim()) return;
      var np = fromMarkdown(txt);
      if (into && P()) {
        var p = P(); p.tasks = p.tasks.concat(np.tasks); p.notes = p.notes.concat(np.notes); p.raid = p.raid.concat(np.raid);
        if (np.summary && !p.summary) p.summary = np.summary; touch(p);
      } else { db.projects[np.id] = np; db.cur = np.id; touch(np); }
      tab = "overview"; render();
    },
    hasProject: function () { return !!P(); },
    markdown: function () { var p = P(); return p ? toMarkdown(p) : ""; },
    exportFile: function () { onExport(); },
    importText: function (t, n) { importText(t, n); },
    folder: function () { onFolder(); },
    gh: function () { onGh(); },
    ghOpen: function () { onGhOpen(); },
    destroy: function () { if (uiT) cancelAnimationFrame(uiT); clearTimeout(saveT); }
  };

  // ---------- start ----------
  load();
  var hand = window.BITK && BITK.take();
  if (hand && hand.tool === "project" && hand.files) hand.files.forEach(function (f) { importText(f.text, f.name); });
  var openGh = false;   // from Report Datasets to Project: open a project on a tab, optionally save it to GitHub
  if (hand && hand.tool === "project-open" && db.projects[hand.project]) { db.cur = hand.project; tab = hand.tab || "overview"; openGh = !!hand.ghsave; }
  var seeded = false; try { seeded = !!localStorage.getItem("bitk.projects.seeded"); localStorage.setItem("bitk.projects.seeded", "1"); } catch (e) {}
  if (!Object.keys(db.projects).length && !seeded) {
    var ex = fromMarkdown("# Example: Learner destinations report\n\n## Summary\nReplace the Excel destinations tracker with an SSRS report fed from EBS, so Careers and curriculum see one version.\n\n## Discovery\n- [x] Agree fields with Careers @yourname\n- [ ] Map EBS destination tables @yourname !high due:" + today() + "\n\n## Build\n- [ ] Dataset query in progress\n- [ ] Report layout and parameters\n- [ ] Publish to report server\n\n## Risks\n- Tutors enter destinations late, so early figures look low\n\n## Issues\n- No access to the careers system's database yet\n\n## Decisions\n- **" + today() + "**: Use EBS as the single source — the careers spreadsheet is retired once the report is live");
    ex.status = "Active"; ex.owner = "yourname";
    try { var exs = addScreen(ex, "U_ExampleDestinations.uafx", exampleUafx()).sc; exs.notes = "Made-up example to show what the Screens tab reads. Remove it when you add your own."; } catch (e) {}
    db.projects[ex.id] = ex; db.cur = ex.id; save();
  }
  render();
  if (openGh) setTimeout(function () { if (ghCfg().token && ghCfg().repo) ghSave(false); else onGh(); }, 300);
  window.__pp = api.__pp = { get db() { return db; }, fromMarkdown: fromMarkdown, toMarkdown: toMarkdown, parseQuick: parseQuick, forecast: forecast, rag: rag, DOCS: DOCS, claudePrompt: claudePrompt, aiPrompt: aiPrompt, renderFlow: renderFlow };
  return api;
}
