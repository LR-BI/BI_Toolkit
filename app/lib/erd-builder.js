// ERD Builder: a custom entity relationship diagram from a short text definition.
// Reads the text, checks it, lays it out, draws it as SVG and writes it out as
// Mermaid, CREATE TABLE SQL or the same text. Imports CREATE TABLE SQL, Mermaid
// erDiagram and tables from the Schema Map tool. Nothing leaves the browser.
/* eslint-disable */

// ---------- colours for table headers ----------
export var COLOURS = { blue: "#2f5fb8", green: "#24774a", orange: "#a8571a", purple: "#5b3cb0", red: "#b23a31", teal: "#13706f", grey: "#5d5a69", pink: "#a83a6a" };

// Relationship ends. '>' many-to-one, '<' one-to-many, '-' one-to-one, '<>' many-to-many, '~' just linked
var OPS = ["<>", ">", "<", "-", "~"];
var OPNAME = { ">": "many to one", "<": "one to many", "-": "one to one", "<>": "many to many", "~": "linked" };

function splitRef(s) {
  // TABLE.COL, schema.TABLE.COL or [My Table].[Col]
  s = String(s || "").trim().replace(/[\[\]"`]/g, "");
  if (!s) return null;
  var i = s.lastIndexOf(".");
  if (i <= 0) return { t: s, c: null, whole: s };
  return { t: s.slice(0, i), c: s.slice(i + 1), whole: s };
}
function unq(s) { return String(s || "").trim().replace(/^\[(.*)\]$/, "$1").replace(/^"(.*)"$/, "$1").replace(/^`(.*)`$/, "$1"); }
function note(s) { var m = /"([^"]*)"\s*$/.exec(s); return m ? { text: m[1], rest: s.slice(0, m.index).trim() } : { text: "", rest: s.trim() }; }

// ---------- read the text ----------
// "Title X" before any table, or "Title: X" anywhere (not indented)
function isTitle(s, beforeTables) {
  if (/^title\s*:?$/i.test(s) && beforeTables) return " ";
  var m = /^title\s*:\s*(.+)$/i.exec(s) || (beforeTables ? /^title\s+(.+)$/i.exec(s) : null);
  return m ? m[1].trim() : "";
}
export function parseDef(text) {
  var M = { title: "", tables: [], refs: [], errors: [], pos: {} }, cur = null, byName = {};
  String(text || "").split(/\r?\n/).forEach(function (raw, li) {
    var line = li + 1, s = raw.replace(/(^|\s)(#(\s|$)|\/\/).*$/, "").trim();
    if (!s) return;
    var m;
    if ((m = /^@pos\s+(.+?)\s+(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/i.exec(s))) { M.pos[unq(m[1]).toUpperCase()] = { x: +m[2], y: +m[3] }; return; }
    // Inside a table, indented lines are always columns (so a column called TITLE or REF is fine)
    var top = !cur || !/^\s/.test(raw);
    if (top && (m = isTitle(s, !M.tables.length))) { M.title = m.trim(); return; }
    if (top && (m = /^table\s+(.+)$/i.exec(s))) {
      var n = note(m[1]), rest = n.rest.replace(/\{\s*$/, "").trim(), colour = "";
      var cm = /\[\s*([a-z]+)\s*\]\s*$/i.exec(rest);
      if (cm) { colour = cm[1].toLowerCase(); rest = rest.slice(0, cm.index).trim(); if (!COLOURS[colour]) { M.errors.push({ line: line, sev: "warn", t: "Unknown colour \"" + cm[1] + "\". Use one of: " + Object.keys(COLOURS).join(", ") + "." }); colour = ""; } }
      var name = unq(rest);
      if (!name) { M.errors.push({ line: line, sev: "error", t: "Table has no name." }); cur = null; return; }
      if (byName[name.toUpperCase()]) { M.errors.push({ line: line, sev: "error", t: "Table " + name + " is listed twice. Its columns are added to the first one." }); cur = byName[name.toUpperCase()]; return; }
      cur = { name: name, colour: colour, note: n.text, cols: [], line: line };
      byName[name.toUpperCase()] = cur; M.tables.push(cur);
      return;
    }
    if (/^}$/.test(s)) { cur = null; return; }
    if (top && (m = /^ref\s*:?\s+(.+)$/i.exec(s)) && (!cur || /\s(<>|>|<|-|~)\s/.test(m[1]) || /^ref\s*:/i.test(s))) {
      var rn = note(m[1]), parts = null;
      for (var oi = 0; oi < OPS.length && !parts; oi++) {
        var at = rn.rest.indexOf(" " + OPS[oi] + " ");
        if (at > 0) parts = [rn.rest.slice(0, at), OPS[oi], rn.rest.slice(at + OPS[oi].length + 2)];
      }
      cur = null;
      if (!parts) { M.errors.push({ line: line, sev: "error", t: "Can't read this link. Write it like: Ref ORDERS.CUSTOMER_ID > CUSTOMERS.ID" }); return; }
      var a = splitRef(parts[0]), b = splitRef(parts[2]);
      if (!a || !b) { M.errors.push({ line: line, sev: "error", t: "Links need a table (or TABLE.COLUMN) on both sides." }); return; }
      M.refs.push({ a: a, b: b, op: parts[1], label: rn.text, line: line });
      return;
    }
    // a column of the current table
    if (!cur) { M.errors.push({ line: line, sev: "error", t: "\"" + s + "\" isn't under a table. Start a table with: Table NAME" }); return; }
    var cn = note(s), body = cn.rest.replace(/,\s*$/, ""), ref = null;
    for (var oj = 0; oj < OPS.length && !ref; oj++) {
      var at2 = body.indexOf(" " + OPS[oj] + " ");
      if (at2 > 0) { ref = { op: OPS[oj], to: body.slice(at2 + OPS[oj].length + 2).trim() }; body = body.slice(0, at2).trim(); }
    }
    var tok = body.match(/\[[^\]]+\]|\S+/g) || [], col = { name: unq(tok.shift()), type: "", pk: false, fk: false, nullable: false, unique: false, note: cn.text, line: line };
    var typeParts = [];
    for (var ti = 0; ti < tok.length; ti++) {
      var w = tok[ti].toLowerCase().replace(/[\[\],]/g, "");
      if (w === "pk" || w === "primary") { col.pk = true; if ((tok[ti + 1] || "").toLowerCase() === "key") ti++; }
      else if (w === "fk") col.fk = true;
      else if (w === "null" || w === "nullable" || w === "?") col.nullable = true;
      else if (w === "not" && (tok[ti + 1] || "").toLowerCase() === "null") { ti++; }
      else if (w === "nn") {}
      else if (w === "unique" || w === "uq") col.unique = true;
      else typeParts.push(tok[ti]);
    }
    col.type = typeParts.join(" ");
    if (cur.cols.some(function (c) { return c.name.toUpperCase() === col.name.toUpperCase(); })) M.errors.push({ line: line, sev: "warn", t: cur.name + " has two columns called " + col.name + "." });
    cur.cols.push(col);
    if (ref) {
      var b2 = splitRef(ref.to);
      if (!b2) M.errors.push({ line: line, sev: "error", t: "Links need TABLE.COLUMN after " + ref.op + "." });
      else M.refs.push({ a: { t: cur.name, c: col.name }, b: b2, op: ref.op, label: "", line: line });
    }
  });
  // check links and mark foreign keys
  M.refs.forEach(function (r) {
    var ok = true;
    [r.a, r.b].forEach(function (e) {
      var t = byName[e.t.toUpperCase()];
      if (!t && e.whole && byName[e.whole.toUpperCase()]) { t = byName[e.whole.toUpperCase()]; e.c = null; }
      if (!t) { M.errors.push({ line: r.line, sev: "error", t: "Link uses table " + e.t + ", which isn't in the diagram." }); ok = false; return; }
      e.t = t.name;
      if (!e.c) return;
      var c = t.cols.filter(function (x) { return x.name.toUpperCase() === e.c.toUpperCase(); })[0];
      if (!c) { M.errors.push({ line: r.line, sev: "warn", t: "Link uses " + t.name + "." + e.c + ", which isn't one of its columns. The line goes to the table's title." }); e.c = null; }
      else e.c = c.name;
    });
    r.ok = ok;
    if (ok && r.a.c && (r.op === ">" || r.op === "-")) { var ac = colOf(byName[r.a.t.toUpperCase()], r.a.c); if (ac && !ac.pk) ac.fk = true; }
    if (ok && r.b.c && r.op === "<") { var bc = colOf(byName[r.b.t.toUpperCase()], r.b.c); if (bc && !bc.pk) bc.fk = true; }
  });
  M.refs = M.refs.filter(function (r) { return r.ok; });
  M.tables.forEach(function (t) { if (!t.cols.length) M.errors.push({ line: t.line, sev: "info", t: "Table " + t.name + " has no columns yet." }); });
  M.errors.sort(function (a, b) { return a.line - b.line; });
  return M;
}
function colOf(t, c) { return t ? t.cols.filter(function (x) { return x.name.toUpperCase() === String(c).toUpperCase(); })[0] : null; }

// ---------- write the text back ----------
function nm(s) { return /\s/.test(s) ? "[" + s + "]" : s; }
export function toText(M, pos) {
  var L = [];
  if (M.title) L.push("Title " + M.title, "");
  var inline = {};
  M.refs.forEach(function (r) { if (!r.label && !inline[r.a.t + "." + r.a.c] && r.a.c) inline[r.a.t + "." + r.a.c] = r; });
  M.tables.forEach(function (t) {
    L.push("Table " + nm(t.name) + (t.colour ? " [" + t.colour + "]" : "") + (t.note ? " \"" + t.note + "\"" : ""));
    t.cols.forEach(function (c) {
      var r = inline[t.name + "." + c.name];
      L.push("  " + nm(c.name) + (c.type ? " " + c.type : "") + (c.pk ? " pk" : "") + (c.unique ? " unique" : "") + (c.nullable ? " null" : "") +
        (r ? " " + r.op + " " + nm(r.b.t) + (r.b.c ? "." + r.b.c : "") : "") + (c.note ? " \"" + c.note + "\"" : ""));
      if (r) r._done = true;
    });
    L.push("");
  });
  M.refs.forEach(function (r) {
    if (r._done) { delete r._done; return; }
    L.push("Ref " + nm(r.a.t) + (r.a.c ? "." + r.a.c : "") + " " + r.op + " " + nm(r.b.t) + (r.b.c ? "." + r.b.c : "") + (r.label ? " \"" + r.label + "\"" : ""));
  });
  if (pos) Object.keys(pos).forEach(function (k) { L.push("@pos " + k + " " + Math.round(pos[k].x) + "," + Math.round(pos[k].y)); });
  return L.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}
// Split a file's text into the definition and the saved box positions
export function splitFile(text) {
  var pos = {}, keep = [];
  String(text || "").split(/\r?\n/).forEach(function (l) {
    var m = /^\s*@pos\s+(.+?)\s+(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/i.exec(l);
    if (m) pos[unq(m[1]).toUpperCase()] = { x: +m[2], y: +m[3] }; else keep.push(l);
  });
  return { text: keep.join("\n").replace(/\s+$/, "") + "\n", pos: pos };
}
export function fileText(text, pos) {
  var L = [String(text || "").replace(/\s+$/, ""), "", "# Box positions (ERD Builder)"];
  Object.keys(pos || {}).forEach(function (k) { L.push("@pos " + k + " " + Math.round(pos[k].x) + "," + Math.round(pos[k].y)); });
  return L.join("\n") + "\n";
}
// Set or replace the Title line
export function setTitle(text, title) {
  var lines = String(text || "").split("\n"), i = -1, seenTable = false;
  for (var k = 0; k < lines.length && i < 0; k++) {
    var l = lines[k];
    if (/^table\s/i.test(l)) seenTable = true;
    if (/^title\s*:/i.test(l) || (!seenTable && /^title(\s|$)/i.test(l))) i = k;
  }
  title = String(title || "").trim();
  if (i >= 0) { if (title) lines[i] = "Title " + title; else { lines.splice(i, 1); if (lines[i] === "") lines.splice(i, 1); } }
  else if (title) lines.unshift("Title " + title, "");
  return lines.join("\n");
}

// ---------- imports ----------
// CREATE TABLE statements (SQL Server style, also most others)
export function fromCreateTable(sql) {
  var src = String(sql || "").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/--[^\n]*/g, " ");
  var M = { title: "", tables: [], refs: [] }, byName = {}, re = /create\s+table\s+((?:\[[^\]]+\]|"[^"]+"|[\w#$@]+)(?:\s*\.\s*(?:\[[^\]]+\]|"[^"]+"|[\w#$@]+))*)\s*\(/gi, m;
  function last(n) { var p = n.split(/\s*\.\s*/).map(unq); return p.length > 1 && /^dbo$/i.test(p[p.length - 2]) ? p[p.length - 1] : p.slice(-2).join(".").replace(/^\./, ""); }
  while ((m = re.exec(src))) {
    var start = re.lastIndex, d = 1, i = start;
    while (i < src.length && d > 0) { if (src[i] === "(") d++; else if (src[i] === ")") d--; i++; }
    var body = src.slice(start, i - 1), tname = last(m[1]);
    var t = { name: tname, colour: "", note: "", cols: [] }; M.tables.push(t); byName[tname.toUpperCase()] = t;
    // split on top-level commas
    var parts = [], dd = 0, buf = "";
    for (var k = 0; k < body.length; k++) { var ch = body[k]; if (ch === "(") dd++; if (ch === ")") dd--; if (ch === "," && dd === 0) { parts.push(buf); buf = ""; } else buf += ch; }
    parts.push(buf);
    parts.forEach(function (p) {
      p = p.trim(); if (!p) return;
      var pm;
      if ((pm = /^(?:constraint\s+\S+\s+)?primary\s+key(?:\s+(?:clustered|nonclustered))?\s*\(([^)]*)\)/i.exec(p))) {
        pm[1].split(",").forEach(function (c) { var cc = colOf(t, unq(c.replace(/\s+(asc|desc)\s*$/i, ""))); if (cc) cc.pk = true; }); return;
      }
      if ((pm = /^(?:constraint\s+\S+\s+)?foreign\s+key\s*\(([^)]*)\)\s*references\s+([^\s(]+)\s*\(([^)]*)\)/i.exec(p))) {
        var fc = pm[1].split(",").map(function (x) { return unq(x.trim()); }), tc = pm[3].split(",").map(function (x) { return unq(x.trim()); });
        fc.forEach(function (c, ix) { M.refs.push({ a: { t: tname, c: c }, b: { t: last(pm[2]), c: tc[ix] || tc[0] }, op: ">", label: "" }); }); return;
      }
      if (/^(constraint|unique|index|check|period)\b/i.test(p)) {
        var um = /^(?:constraint\s+\S+\s+)?unique(?:\s+(?:clustered|nonclustered))?\s*\(([^)]*)\)/i.exec(p);
        if (um && um[1].split(",").length === 1) { var uc = colOf(t, unq(um[1].trim())); if (uc) uc.unique = true; }
        return;
      }
      var cm = /^(\[[^\]]+\]|"[^"]+"|\S+)\s+(.*)$/s.exec(p); if (!cm) return;
      var rest = cm[2].replace(/\s+/g, " "), type = (/^(\[?[\w]+\]?(?:\s*\([^)]*\))?)/.exec(rest) || ["", ""])[1].replace(/[\[\]]/g, "");
      var col = { name: unq(cm[1]), type: type.toLowerCase(), pk: /primary key/i.test(rest), fk: false, nullable: !/not null/i.test(rest) && !/primary key/i.test(rest) && /\bnull\b/i.test(rest), unique: /\bunique\b/i.test(rest), note: "" };
      t.cols.push(col);
      var rm = /references\s+([^\s(]+)\s*\(([^)]*)\)/i.exec(rest);
      if (rm) M.refs.push({ a: { t: tname, c: col.name }, b: { t: last(rm[1]), c: unq(rm[2].trim()) }, op: ">", label: "" });
    });
  }
  // ALTER TABLE x ADD [CONSTRAINT n] FOREIGN KEY (a) REFERENCES y (b)
  var ar = /alter\s+table\s+(\S+)\s+(?:with\s+(?:no)?check\s+)?add\s+(?:constraint\s+\S+\s+)?foreign\s+key\s*\(([^)]*)\)\s*references\s+([^\s(]+)\s*\(([^)]*)\)/gi;
  while ((m = ar.exec(src))) {
    var fa = m[2].split(",").map(function (x) { return unq(x.trim()); }), ta = m[4].split(",").map(function (x) { return unq(x.trim()); });
    fa.forEach(function (c, ix) { M.refs.push({ a: { t: last(m[1]), c: c }, b: { t: last(m[3]), c: ta[ix] || ta[0] }, op: ">", label: "" }); });
  }
  var ap = /alter\s+table\s+(\S+)\s+add\s+(?:constraint\s+\S+\s+)?primary\s+key(?:\s+(?:clustered|nonclustered))?\s*\(([^)]*)\)/gi;
  while ((m = ap.exec(src))) { var pt = byName[last(m[1]).toUpperCase()]; if (pt) m[2].split(",").forEach(function (c) { var cc = colOf(pt, unq(c.trim())); if (cc) cc.pk = true; }); }
  return M.tables.length ? toText(M) : "";
}

// Mermaid erDiagram
var MCARD = { "||": "1", "|o": "0", "o|": "0", "}|": "M", "|{": "M", "}o": "M", "o{": "M" };
export function fromMermaid(text) {
  var M = { title: "", tables: [], refs: [] }, by = {}, cur = null;
  function tab(n) { n = unq(n); var k = n.toUpperCase(); if (!by[k]) { by[k] = { name: n, colour: "", note: "", cols: [] }; M.tables.push(by[k]); } return by[k]; }
  var lines = String(text || "").split(/\r?\n/);
  if (!lines.some(function (l) { return /^\s*erDiagram\b/.test(l); })) return "";
  lines.forEach(function (l) {
    var s = l.replace(/%%.*$/, "").trim(), m;
    if (!s || /^erDiagram\b/.test(s)) return;
    if ((m = /^title\s*:?\s*(.+)$/i.exec(s))) { M.title = m[1]; return; }
    if (cur) {
      if (s === "}") { cur = null; return; }
      var c = /^(\S+)\s+(\S+)((?:\s+(?:PK|FK|UK)\s*,?)*)\s*(?:"([^"]*)")?\s*$/.exec(s);
      if (c) cur.cols.push({ name: c[2], type: c[1], pk: /PK/.test(c[3]), fk: /FK/.test(c[3]), unique: /UK/.test(c[3]), nullable: false, note: c[4] || "" });
      return;
    }
    if ((m = /^("?[^"{\s]+"?)\s*\{$/.exec(s))) { cur = tab(m[1]); return; }
    if ((m = /^(\S+)\s+([|}][|o])(--|\.\.)([|o][|o{])\s+(\S+)\s*(?::\s*(.*))?$/.exec(s))) {
      var A = tab(m[1]), B = tab(m[5]), l1 = MCARD[m[2]] || "1", r1 = MCARD[m[4]] || "1";
      var op = l1 === "M" && r1 === "M" ? "<>" : l1 === "M" ? ">" : r1 === "M" ? "<" : "-";
      M.refs.push({ a: { t: A.name, c: null }, b: { t: B.name, c: null }, op: op, label: (m[6] || "").replace(/^"|"$/g, "") });
    }
  });
  // Mermaid links are table to table; point them at a matching column where one exists
  M.refs.forEach(function (r) {
    var many = r.op === "<" ? r.b : r.a, one = r.op === "<" ? r.a : r.b;
    var oneT = by[one.t.toUpperCase()], manyT = by[many.t.toUpperCase()];
    var pk = oneT.cols.filter(function (c) { return c.pk; })[0];
    if (!pk) return;
    one.c = pk.name;
    var stem = oneT.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    var fk = manyT.cols.filter(function (c) { return c.fk && c.name.toLowerCase().replace(/[^a-z0-9]/g, "").indexOf(stem) >= 0; })[0]
      || manyT.cols.filter(function (c) { return !c.pk && c.name.toLowerCase().replace(/[^a-z0-9]/g, "") === (stem + pk.name).toLowerCase().replace(/[^a-z0-9]/g, ""); })[0]
      || manyT.cols.filter(function (c) { return c.fk; })[0]
      || manyT.cols.filter(function (c) { return !c.pk && c.name.toUpperCase() === pk.name.toUpperCase(); })[0];
    if (fk) many.c = fk.name;
  });
  return M.tables.length ? toText(M) : "";
}

// Tables from the Schema Map tool (stored in this browser)
export function schemaMapTables() {
  try {
    var s = JSON.parse(localStorage.getItem("bitk.schemamap.v1") || "null"); if (!s || !s.text) return null;
    var tables = {}, order = [];
    function key(sch, t) { return (sch || "dbo") + "." + t; }
    s.text.split(/\r?\n/).forEach(function (line) {
      if (!line.trim()) return;
      var c = (line.indexOf("\t") >= 0 ? line.split("\t") : line.split(",")).map(function (x) { x = x.trim(); return x === "NULL" ? "" : x; });
      var kind = (c[0] || "").toUpperCase(), k = key(c[1], c[2]);
      if (kind === "C" && c.length >= 4) {
        if (!tables[k]) { tables[k] = { key: k, name: (c[1] && c[1] !== "dbo" ? c[1] + "." : "") + c[2], cols: [], pk: {}, fks: [] }; order.push(k); }
        tables[k].cols.push({ name: c[3], type: c[4] || "", nullable: (c[5] || "").toUpperCase() === "YES", ord: +c[9] || 0 });
      } else if (kind === "P") { (tables[k] = tables[k] || { key: k, name: c[2], cols: [], pk: {}, fks: [] }).pk[c[3].toUpperCase()] = 1; }
      else if (kind === "F") { (tables[k] = tables[k] || { key: k, name: c[2], cols: [], pk: {}, fks: [] }).fks.push({ col: c[3], to: key(c[6], c[7]), toCol: c[8] }); }
    });
    var list = order.map(function (k) { var t = tables[k]; t.cols.sort(function (a, b) { return a.ord - b.ord; }); return t; });
    list.sort(function (a, b) { return a.name.localeCompare(b.name); });
    return { db: s.db || "", tables: list, byKey: tables };
  } catch (e) { return null; }
}
// Text for the chosen Schema Map tables, with links between any of them
export function fromSchemaMap(SM, keys, keyOnly) {
  var pick = {}, M = { title: "", tables: [], refs: [] };
  keys.forEach(function (k) { pick[k] = 1; });
  keys.forEach(function (k) {
    var t = SM.byKey[k]; if (!t) return;
    var linked = {};
    t.fks.forEach(function (f) { if (pick[f.to]) linked[f.col.toUpperCase()] = 1; });
    var cols = t.cols.filter(function (c) { return !keyOnly || t.pk[c.name.toUpperCase()] || linked[c.name.toUpperCase()]; });
    M.tables.push({ name: t.name, colour: "", note: "", cols: cols.map(function (c) { return { name: c.name, type: c.type.toLowerCase(), pk: !!t.pk[c.name.toUpperCase()], nullable: c.nullable, unique: false, note: "" }; }) });
    t.fks.forEach(function (f) { if (pick[f.to]) M.refs.push({ a: { t: t.name, c: f.col }, b: { t: SM.byKey[f.to].name, c: f.toCol }, op: ">", label: "" }); });
  });
  return toText(M);
}

// ---------- exports ----------
export function toMermaid(M) {
  var id = function (s) { return String(s).replace(/[^A-Za-z0-9_]/g, "_"); };
  var L = ["erDiagram"];
  if (M.title) L.unshift("---", "title: " + M.title, "---");
  M.tables.forEach(function (t) {
    L.push("    " + id(t.name) + " {");
    t.cols.forEach(function (c) {
      var k = [c.pk ? "PK" : "", c.fk ? "FK" : "", c.unique && !c.pk ? "UK" : ""].filter(Boolean).join(", ");
      L.push("        " + (id((c.type || "col").replace(/\(.*$/, "")) || "col") + " " + id(c.name) + (k ? " " + k : "") + (c.note ? " \"" + c.note.replace(/"/g, "'") + "\"" : ""));
    });
    L.push("    }");
  });
  var END = { ">": ["}o", "||"], "<": ["||", "o{"], "-": ["||", "||"], "<>": ["}o", "o{"], "~": ["|o", "o|"] };
  M.refs.forEach(function (r) {
    var e = END[r.op];
    var lab = r.label || (r.a.c && r.b.c ? r.a.c + (r.a.c === r.b.c ? "" : " = " + r.b.c) : OPNAME[r.op]);
    L.push("    " + id(r.a.t) + " " + e[0] + (r.op === "~" ? ".." : "--") + e[1] + " " + id(r.b.t) + " : \"" + lab.replace(/"/g, "'") + "\"");
  });
  return L.join("\n");
}
function qn(s) { return s.split(".").map(function (p) { return "[" + p.replace(/]/g, "]]") + "]"; }).join("."); }
export function toSql(M) {
  var L = ["-- " + (M.title || "ERD") + ": tables drawn in the ERD Builder", "-- Check types and names before running.", ""];
  M.tables.forEach(function (t) {
    var pk = t.cols.filter(function (c) { return c.pk; }), rows = t.cols.map(function (c) {
      return "    " + qn(c.name) + " " + (c.type || "nvarchar(100)") + (c.nullable && !c.pk ? " NULL" : " NOT NULL") + (c.unique && !c.pk ? " UNIQUE" : "");
    });
    if (pk.length) rows.push("    CONSTRAINT " + qn("PK_" + t.name.replace(/\W/g, "_")) + " PRIMARY KEY (" + pk.map(function (c) { return qn(c.name); }).join(", ") + ")");
    L.push("CREATE TABLE " + qn(t.name) + " (", rows.join(",\n"), ");", "");
  });
  M.refs.forEach(function (r) {
    if (!r.a.c || !r.b.c || r.op === "~" || r.op === "<>") return;
    var from = r.op === "<" ? r.b : r.a, to = r.op === "<" ? r.a : r.b;
    L.push("ALTER TABLE " + qn(from.t) + " ADD CONSTRAINT " + qn("FK_" + from.t.replace(/\W/g, "_") + "_" + from.c) + " FOREIGN KEY (" + qn(from.c) + ") REFERENCES " + qn(to.t) + " (" + qn(to.c) + ");");
  });
  return L.join("\n").trim() + "\n";
}

// ---------- layout ----------
var HH = 32, RH = 20, PAD = 8, GAP = 70;
export function boxSize(t, showTypes) {
  var w = Math.max(160, t.name.length * 7.8 + 34);
  t.cols.forEach(function (c) { w = Math.max(w, (c.name.length + (showTypes && c.type ? c.type.length + 3 : 0)) * 6.9 + 52); });
  return { w: Math.min(380, Math.ceil(w / 10) * 10), h: HH + Math.max(1, t.cols.length) * RH + PAD };
}
// Place any table without a position. all=true re-arranges everything.
export function arrange(M, pos, showTypes, all) {
  var out = {}, missing = [];
  M.tables.forEach(function (t) { var k = t.name.toUpperCase(); if (!all && pos[k]) out[k] = pos[k]; else missing.push(t); });
  if (!missing.length) return out;
  // layer by links: tables on the "one" side go left
  var adj = {}, deg = {};
  M.tables.forEach(function (t) { adj[t.name] = []; deg[t.name] = 0; });
  M.refs.forEach(function (r) { adj[r.a.t].push(r.b.t); adj[r.b.t].push(r.a.t); deg[r.a.t]++; deg[r.b.t]++; });
  var order = missing.slice().sort(function (a, b) { return deg[b.name] - deg[a.name]; }), depth = {}, cols = [];
  order.forEach(function (t) {
    if (depth[t.name] !== undefined) return;
    depth[t.name] = 0; var q = [t.name];
    while (q.length) { var k = q.shift(); adj[k].forEach(function (o) { if (depth[o] === undefined && missing.some(function (m) { return m.name === o; })) { depth[o] = depth[k] + 1; q.push(o); } }); }
  });
  missing.forEach(function (t) { (cols[depth[t.name]] = cols[depth[t.name]] || []).push(t); });
  // start new boxes to the right of anything already placed
  var x0 = 20;
  Object.keys(out).forEach(function (k) { var t = M.tables.filter(function (tt) { return tt.name.toUpperCase() === k; })[0]; if (t) x0 = Math.max(x0, out[k].x + boxSize(t, showTypes).w + GAP); });
  var x = all ? 20 : x0;
  cols.forEach(function (list) {
    if (!list) return;
    var y = 20, wmax = 0;
    list.forEach(function (t) { var s = boxSize(t, showTypes); out[t.name.toUpperCase()] = { x: x, y: y }; y += s.h + 30; wmax = Math.max(wmax, s.w); });
    x += wmax + GAP + 30;
  });
  return out;
}

// ---------- drawing ----------
export function buildSvg(M, pos, opt) {
  opt = opt || {};
  var ns = "http://www.w3.org/2000/svg", box = {}, maxX = 200, maxY = 120, minX = 0, minY = 0;
  function mk(tag, at, txt) { var e = document.createElementNS(ns, tag); for (var k in at) if (at[k] !== undefined && at[k] !== "") e.setAttribute(k, at[k]); if (txt !== undefined) e.textContent = txt; return e; }
  M.tables.forEach(function (t) {
    var p = pos[t.name.toUpperCase()] || { x: 20, y: 20 }, s = boxSize(t, opt.showTypes);
    box[t.name] = { x: p.x, y: p.y, w: s.w, h: s.h, t: t };
    maxX = Math.max(maxX, p.x + s.w + 30); maxY = Math.max(maxY, p.y + s.h + 30);
    minX = Math.min(minX, p.x - 20); minY = Math.min(minY, p.y - 20);
  });
  var W = maxX - minX, H = maxY - minY;
  var svg = mk("svg", { viewBox: minX + " " + minY + " " + W + " " + H, "font-family": "var(--ui)", "font-size": "12" });
  if (opt.fit) { svg.setAttribute("width", "100%"); svg.style.maxWidth = W + "px"; svg.style.height = "auto"; }
  else { svg.setAttribute("width", W); svg.setAttribute("height", H); }
  var bg = mk("rect", { "class": "bg", x: minX, y: minY, width: W, height: H, fill: "transparent" });
  svg.appendChild(bg);
  var edges = mk("g", {}), nodes = mk("g", {}), labels = mk("g", {});
  svg.appendChild(edges); svg.appendChild(nodes); svg.appendChild(labels);
  function rowY(b, c) {
    if (c) for (var i = 0; i < b.t.cols.length; i++) if (b.t.cols[i].name === c) return b.y + HH + i * RH + RH / 2 + 2;
    return b.y + HH / 2;
  }
  // end marks: "1" bar, "M" crow's foot, "" nothing. x,y is the box edge, dir points away from the box
  function end(g, x, y, dir, kind, col) {
    if (kind === "1") { g.appendChild(mk("path", { d: "M" + (x + dir * 9) + "," + (y - 7) + "V" + (y + 7), stroke: col, "stroke-width": 2, fill: "none" })); }
    else if (kind === "M") { g.appendChild(mk("path", { d: "M" + x + "," + (y - 8) + "L" + (x + dir * 13) + "," + y + "L" + x + "," + (y + 8) + "M" + x + "," + y + "H" + (x + dir * 13), stroke: col, "stroke-width": 2, fill: "none" })); }
  }
  var ENDS = { ">": ["M", "1"], "<": ["1", "M"], "-": ["1", "1"], "<>": ["M", "M"], "~": ["", ""] };
  var sel = opt.sel ? String(opt.sel).toUpperCase() : "";
  M.refs.forEach(function (r, ri) {
    var A = box[r.a.t], B = box[r.b.t]; if (!A || !B) return;
    var ya = rowY(A, r.a.c), yb = rowY(B, r.b.c), xa, xb, da, db, d;
    if (A === B) { // self link: loop on the right
      xa = A.x + A.w; xb = xa; da = 1; db = 1;
      d = "M" + xa + "," + ya + " h30 V" + yb + " h-30";
    } else {
      if (B.x >= A.x + A.w + 20) { xa = A.x + A.w; xb = B.x; da = 1; db = -1; }
      else if (A.x >= B.x + B.w + 20) { xa = A.x; xb = B.x + B.w; da = -1; db = 1; }
      else { xa = A.x + A.w; xb = B.x + B.w; da = 1; db = 1; }
      var bend = da === db ? Math.max(xa, xb) + 40 : 0;
      d = da === db ? "M" + xa + "," + ya + " C" + bend + "," + ya + " " + bend + "," + yb + " " + xb + "," + yb
        : "M" + xa + "," + ya + " C" + ((xa + xb) / 2) + "," + ya + " " + ((xa + xb) / 2) + "," + yb + " " + xb + "," + yb;
    }
    var on = sel && (r.a.t.toUpperCase() === sel || r.b.t.toUpperCase() === sel);
    var col = on ? "var(--accent)" : "var(--muted)";
    var g = mk("g", { "class": "rel" + (on ? " on" : "") });
    g.appendChild(mk("path", { d: d, fill: "none", stroke: col, "stroke-width": on ? 2.4 : 1.6, "stroke-dasharray": r.op === "~" ? "6,4" : "" }));
    end(g, xa, ya, da, ENDS[r.op][0], col); end(g, xb, yb, db, ENDS[r.op][1], col);
    g.appendChild(mk("title", {}, r.a.t + "." + (r.a.c || "") + " " + r.op + " " + r.b.t + "." + (r.b.c || "") + " (" + OPNAME[r.op] + ")" + (r.label ? ": " + r.label : "")));
    edges.appendChild(g);
    if (r.label) {
      var lx = A === B ? xa + 30 : (xa + xb) / 2 + (da === db ? Math.max(xa, xb) - (xa + xb) / 2 + 30 : 0), ly = (ya + yb) / 2, lw = r.label.length * 6.4 + 14;
      var lg = mk("g", {});
      lg.appendChild(mk("rect", { x: lx - lw / 2, y: ly - 10, width: lw, height: 20, rx: 4, fill: "var(--bg)", stroke: col }));
      lg.appendChild(mk("text", { x: lx, y: ly + 4, "text-anchor": "middle", fill: "var(--text)", "font-size": "11" }, r.label));
      labels.appendChild(lg);
    }
  });
  M.tables.forEach(function (t) {
    var b = box[t.name], k = t.name.toUpperCase(), g = mk("g", { "class": "tbl" + (sel === k ? " sel" : ""), "data-key": k });
    var hc = t.colour ? COLOURS[t.colour] : "";
    g.appendChild(mk("rect", { "class": "box", x: b.x, y: b.y, width: b.w, height: b.h, rx: 6, fill: "var(--panel)", stroke: sel === k ? "var(--accent)" : "var(--border)", "stroke-width": sel === k ? 2.5 : 1.5 }));
    g.appendChild(mk("path", { d: "M" + b.x + "," + (b.y + HH) + "V" + (b.y + 6) + "a6,6 0 0 1 6,-6H" + (b.x + b.w - 6) + "a6,6 0 0 1 6,6V" + (b.y + HH) + "Z", fill: hc || "var(--tint)" }));
    g.appendChild(mk("line", { x1: b.x, y1: b.y + HH, x2: b.x + b.w, y2: b.y + HH, stroke: "var(--border)" }));
    g.appendChild(mk("text", { x: b.x + 12, y: b.y + 21, "font-weight": "700", "font-size": "13.5", fill: hc ? "#ffffff" : "var(--text)" }, t.name));
    t.cols.forEach(function (c, i) {
      var y = b.y + HH + i * RH;
      if (i % 2 === 1) g.appendChild(mk("rect", { x: b.x + 1.5, y: y + 2, width: b.w - 3, height: RH, fill: "var(--tint)", opacity: "0.45" }));
      var tag = c.pk ? "PK" : c.fk ? "FK" : c.unique ? "UQ" : "";
      if (tag) g.appendChild(mk("text", { x: b.x + 10, y: y + 16, "font-size": "9.5", "font-weight": "700", fill: c.pk ? "var(--accent)" : "var(--muted)" }, tag));
      g.appendChild(mk("text", { x: b.x + 34, y: y + 16, "font-family": "var(--mono)", "font-size": "11.5", "font-weight": c.pk ? "700" : "400", fill: "var(--text)", "text-decoration": c.pk ? "underline" : "" }, c.name + (c.nullable ? "?" : "")));
      if (opt.showTypes && c.type) g.appendChild(mk("text", { x: b.x + b.w - 10, y: y + 16, "text-anchor": "end", "font-family": "var(--mono)", "font-size": "10.5", fill: "var(--muted)" }, c.type));
      if (c.note) { var hit = mk("rect", { x: b.x + 2, y: y + 2, width: b.w - 4, height: RH, fill: "transparent" }); hit.appendChild(mk("title", {}, c.name + ": " + c.note)); g.appendChild(hit); }
    });
    if (!t.cols.length) g.appendChild(mk("text", { x: b.x + 12, y: b.y + HH + 15, fill: "var(--muted)", "font-size": "11", "font-style": "italic" }, "no columns"));
    g.appendChild(mk("title", {}, t.name + (t.note ? ": " + t.note : "") + " (drag to move)"));
    nodes.appendChild(g);
  });
  return svg;
}

export var SAMPLE = [
  "Title Course bookings (example)",
  "",
  "# A made-up example. Change it or press Clear and start your own.",
  "Table STUDENTS [blue] \"One row per student\"",
  "  STUDENT_ID int pk",
  "  FORENAME nvarchar(60)",
  "  SURNAME nvarchar(60)",
  "  DATE_OF_BIRTH date null",
  "",
  "Table COURSES [green]",
  "  COURSE_ID int pk",
  "  CODE varchar(20) unique",
  "  TITLE nvarchar(200)",
  "  DEPT_ID int > DEPARTMENTS.DEPT_ID",
  "",
  "Table BOOKINGS",
  "  BOOKING_ID int pk",
  "  STUDENT_ID int > STUDENTS.STUDENT_ID",
  "  COURSE_ID int > COURSES.COURSE_ID",
  "  BOOKED_ON date",
  "  STATUS char(1) \"A = active, W = withdrawn\"",
  "",
  "Table DEPARTMENTS [orange]",
  "  DEPT_ID int pk",
  "  NAME nvarchar(100)",
  "",
  "Table TUTORS",
  "  TUTOR_ID int pk",
  "  NAME nvarchar(100)",
  "",
  "Ref COURSES.COURSE_ID <> TUTORS.TUTOR_ID \"teaches\""
].join("\n") + "\n";
