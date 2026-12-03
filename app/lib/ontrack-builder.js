// Ontrack Page Builder: rule types, descriptions and the generated script / test plan.
// makeGen(page, { compact }) works on one page. The runtime that goes into the script is
// public/tools/ontrack-builder/runtime.js (window.OTB_RUNTIME), loaded first.
/* eslint-disable no-useless-escape */
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function uid() { return Math.random().toString(36).slice(2, 8); }
function pad(n) { return ("0" + n).slice(-2); }
function today() { var d = new Date(); return pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + "/" + String(d.getFullYear()).slice(2); }

// ---------- rule types ----------
var OPS = [["is", "is"], ["not", "is not"], ["blank", "is blank"], ["filled", "is filled in"], ["in", "is one of (a,b,c)"], ["notin", "is not one of"], ["has", "contains"],
  ["gt", "is more than / after"], ["lt", "is less than / before"], ["age", "age at 31 Aug is (16-18, 19+)"], ["future", "date is in the future"], ["past", "date is in the past"]];
var NOVAL = { blank: 1, filled: 1, future: 1, past: 1 };
var TONES = [["info", "Purple (info)"], ["good", "Green (good)"], ["warn", "Amber (warning)"], ["bad", "Red (problem)"]];
var PLACES = [["top", "Where the script is"], ["field", "Under a field"]];
var TYPES = {
  "default": { name: "Default value", tip: "fill a blank field", cond: true, f: [
    ["field", "Field", "field"], ["how", "Value is", "sel", [["text", "this text / code"], ["today", "today's date"], ["copy", "copied from field"], ["formula", "a formula"]]],
    ["value", "Value / field / formula", "text", null, "wide"], ["onlyNew", "Only if nothing saved yet (skip existing records)", "ck"]],
    init: { how: "text", onlyNew: true } },
  computed: { name: "Calculated field", tip: "keep a field = formula", cond: true, f: [
    ["field", "Field to fill", "field"], ["onlyBlank", "Only when blank", "ck"], ["formula", "Formula, e.g. num({A}) * 2  or  age({DATE_OF_BIRTH})", "code", null, "wide"]] },
  showhide: { name: "Show / hide", tip: "fields depend on others", cond: true, f: [
    ["mode", "Fields are", "sel", [["show", "shown only when…"], ["hide", "hidden when…"]]], ["clear", "Clear the value when hidden", "ck"], ["fields", "Fields (comma or new line)", "fields", null, "wide"]],
    init: { mode: "show" } },
  required: { name: "Required", tip: "block Save if blank", cond: true, f: [
    ["fields", "Fields", "fields", null, "wide"], ["msg", "Message (optional, {FIELD} allowed)", "text", null, "wide"]] },
  lock: { name: "Read-only", tip: "lock fields when…", cond: true, f: [["fields", "Fields to lock", "fields", null, "wide"]] },
  validate: { name: "Format check", tip: "ULN, NI, postcode…", cond: true, f: [
    ["field", "Field", "field"], ["check", "Must be", "sel", [["uln", "a valid ULN (check digit)"], ["ni", "an NI number"], ["postcode", "a UK postcode"], ["email", "an email address"], ["phone", "a UK phone number"], ["date", "a date"], ["notfuture", "a date, not in the future"], ["range", "a number in range (arg: 1-99)"], ["maxlen", "no longer than (arg: 50)"], ["regex", "matching a regex (arg)"]]],
    ["arg", "Arg (range / length / regex)", "text"], ["msg", "Message", "text"]], init: { check: "uln" } },
  grid: { name: "Grid colours", tip: "colour cells or rows", cond: false, f: [
    ["grid", "Grid selector (from F12)", "text"], ["col", "Column heading", "text"], ["op", "When the cell", "sel", OPS], ["v", "Value", "text"],
    ["tone", "Colour", "sel", [["green", "Green"], ["amber", "Amber"], ["red", "Red"], ["purple", "Purple"], ["bold", "Bold text"]]], ["row", "Colour the whole row", "ck"]],
    init: { op: "is", tone: "amber", row: true } },
  banner: { name: "Banner", tip: "message on the page", cond: true, f: [
    ["text", "Text ({FIELD} shows a value)", "text", null, "wide"], ["tone", "Colour", "sel", TONES], ["place", "Place", "sel", PLACES], ["at", "Field (if under a field)", "field"]],
    init: { tone: "info", place: "top" } },
  button: { name: "Button", tip: "set a value, open a link…", cond: true, f: [
    ["label", "Button text", "text"], ["action", "Does", "sel", [["set", "set a field (field, value)"], ["click", "click another button (selector)"], ["url", "open a link ({FIELD} allowed)"], ["js", "run code"]]],
    ["a1", "Field / selector / link", "text"], ["a2", "Value (set) or 'same' tab (link)", "text"], ["code", "Code (run code): get('X'), set('X', 1), toast('hi')", "code", null, "wide"],
    ["place", "Place", "sel", PLACES], ["at", "Field (if under a field)", "field"]], init: { action: "set", place: "top" } },
  aftersave: { name: "After save", tip: "chain a step after ajax", cond: false, f: [
    ["url", "Ajax URL contains (F12 save watcher)", "text"], ["postOnly", "POST requests only", "ck"],
    ["action", "Then", "sel", [["message", "show a message"], ["click", "click a button (selector)"], ["reload", "reload the page"], ["goto", "go to a link"]]], ["arg", "Message / selector / link", "text"],
    ["later", "Do it after the page reloads (sessionStorage)", "ck"]], init: { postOnly: true, action: "message" } }
};


export function blank(n) { return { id: uid(), cfg: { name: n || "New page", dl: "", row: 0, datefmt: "dmy", saveWords: "save", saveSel: "", box: "", btnClass: "", debug: true, fields: "" }, rules: [], updated: Date.now() }; }

export function makeGen(page, opts) {
opts = opts || {};

// ---------- describing rules (comments, summaries, test plan) ----------
function opText(op) { for (var i = 0; i < OPS.length; i++) if (OPS[i][0] === op) return OPS[i][1].replace(/ \(.*\)$/, ""); return op; }
function condText(r) {
  if (!r.when || !r.when.length) return "";
  return " when " + r.when.map(function (c) { return (c.op === "age" ? "age of " + c.f + " at 31 Aug is " + c.v : c.f + " " + opText(c.op) + (NOVAL[c.op] ? "" : " " + (c.v === "" ? "(blank)" : "'" + c.v + "'"))); }).join(r.any ? " or " : " and ");
}
function list(s) { return String(s || "").split(/[\s,]+/).map(function (x) { return x.trim(); }).filter(Boolean); }
function btnText(r) { return r.action === "set" ? "sets " + r.a1 + " to '" + (r.a2 || "") + "'" : r.action === "click" ? "clicks " + r.a1 : r.action === "url" ? "opens " + r.a1 : "runs its code"; }
function afterText(r) { return r.action === "message" ? "shows '" + r.arg + "'" : r.action === "click" ? "clicks " + r.arg : r.action === "reload" ? "reloads the page" : "goes to " + r.arg; }
function describe(r) {
  var t = TYPES[r.t], c = condText(r);
  switch (r.t) {
    case "default": return "Default " + (r.field || "?") + " to " + (r.how === "today" ? "today's date" : r.how === "copy" ? "the value of " + r.value : r.how === "formula" ? "= " + r.value : "'" + (r.value || "") + "'") + " if blank" + (r.onlyNew ? " (new records only)" : "") + c;
    case "computed": return "Keep " + (r.field || "?") + " = " + (r.formula || "?") + (r.onlyBlank ? " (only when blank)" : "") + c;
    case "showhide": return (r.mode === "show" ? "Show " : "Hide ") + (list(r.fields).join(", ") || "?") + (r.mode === "show" ? " only" : "") + (c || " (no condition set)") + (r.clear ? "; clear when hidden" : "");
    case "required": return (list(r.fields).join(", ") || "?") + " required" + (c || " always");
    case "lock": return "Lock " + (list(r.fields).join(", ") || "?") + (c || " always");
    case "validate": return (r.field || "?") + " must be " + (t.f[1][3].filter(function (o) { return o[0] === r.check; })[0] || ["", "?"])[1].replace(/ \(arg.*\)/, "") + (r.arg ? " (" + r.arg + ")" : "") + c;
    case "grid": return "In " + (r.grid || "?") + ", colour " + (r.row ? "the row" : "the cell") + " " + (r.tone || "") + " when " + (r.col || "?") + " " + opText(r.op) + (NOVAL[r.op] ? "" : " '" + (r.v || "") + "'");
    case "banner": return "Banner: \"" + (r.text || "") + "\"" + c;
    case "button": return "Button \"" + (r.label || "?") + "\": " + btnText(r) + c;
    case "aftersave": return "After a successful ajax call to …" + (r.url || "?") + "…: " + afterText(r) + (r.later ? " (after the reload)" : "");
  }
  return t ? t.name : r.t;
}

// ---------- problems in the setup ----------
function knownFields() { return list(page.cfg.fields).map(function (x) { return x.toUpperCase(); }); }
function issues() {
  var out = [], known = knownFields(), seen = {};
  function chkF(f, i) { if (!f) return; var bare = f.split(".").pop().toUpperCase(); if (known.length && known.indexOf(f.toUpperCase()) < 0 && known.indexOf(bare) < 0 && !seen[f]) { seen[f] = 1; out.push(["warn", "Rule " + (i + 1) + ": " + f + " isn't in the fields list. Check the spelling (names are matched exactly)."]); } }
  if (!page.cfg.dl) out.push(["warn", "No main DataLink: fields will match any DataLink. Fine if names are unique on the screen."]);
  page.rules.forEach(function (r, i) {
    if (r.off) return;
    (r.when || []).forEach(function (c) { chkF(c.f, i); if (!c.f) out.push(["bad", "Rule " + (i + 1) + ": a condition has no field."]); });
    ["field", "at"].forEach(function (k) { if (r[k]) chkF(r[k], i); });
    if (r.t === "button" && r.action === "set") chkF(r.a1, i);
    list(r.fields).forEach(function (f) { chkF(f, i); });
    if ((r.t === "default" || r.t === "computed" || r.t === "validate") && !r.field) out.push(["bad", "Rule " + (i + 1) + ": pick a field."]);
    if ((r.t === "showhide" || r.t === "required" || r.t === "lock") && !list(r.fields).length) out.push(["bad", "Rule " + (i + 1) + ": add at least one field."]);
    if (r.t === "showhide" && !(r.when || []).length) out.push(["bad", "Rule " + (i + 1) + ": show/hide needs a condition."]);
    if (r.t === "validate" && !r.msg) out.push(["warn", "Rule " + (i + 1) + ": add a message so staff know what's wrong."]);
    if (r.t === "validate" && /^(range|maxlen|regex)$/.test(r.check) && !r.arg) out.push(["bad", "Rule " + (i + 1) + ": this check needs an Arg."]);
    if (r.t === "validate" && r.check === "regex" && r.arg) { try { new RegExp(r.arg); } catch (e) { out.push(["bad", "Rule " + (i + 1) + ": the regex doesn't compile."]); } }
    if ((r.t === "computed" || (r.t === "default" && r.how === "formula") || (r.t === "button" && r.action === "js"))) { var src = r.t === "button" ? r.code : r.t === "computed" ? r.formula : r.value; try { new Function("H", body(r, src)); } catch (e) { out.push(["bad", "Rule " + (i + 1) + ": the formula/code has a syntax error (" + e.message + ")."]); } }
    if (r.t === "grid" && (!r.grid || !r.col)) out.push(["bad", "Rule " + (i + 1) + ": grid needs a selector and a column heading."]);
    if (r.t === "aftersave" && !r.url) out.push(["bad", "Rule " + (i + 1) + ": add part of the save URL (use the F12 save watcher)."]);
    if (r.t === "lock") out.push(["info", "Rule " + (i + 1) + ": locking is on the page only; the field is still saved. Use Screen Designer's read-only setting if it must never change."]);
    if (r.t === "default" && r.onlyNew === false) out.push(["info", "Rule " + (i + 1) + ": defaults existing records too; it will fill old blanks the first time someone opens them."]);
  });
  return out;
}

// ---------- code generation ----------
var HELP = ["v", "get", "set", "age", "today", "date", "num", "fmt", "toast", "apply"];
function expr(src) {
  return String(src || "").replace(/\{([\w.]+)\}/g, function (m, f) { return "H.v(" + JSON.stringify(f) + ")"; })
    .replace(new RegExp("(^|[^.\\w$])(" + HELP.join("|") + ")\\s*\\(", "g"), function (m, a, b) { return a + "H." + b + "("; });
}
function body(r, src) { return r.t === "button" ? expr(src) : "return (" + (expr(src) || "''") + ");"; }
function ruleData(r) {
  var o = { t: r.t }, T = TYPES[r.t];
  T.f.forEach(function (f) { var k = f[0], val = r[k]; if (k === "code" || k === "formula") return; if (f[2] === "fields") val = list(val); if (val === undefined || val === "" || val === false) return; o[k] = val; });
  if (r.t === "default" && (r.how === "formula" || r.how === "copy" || r.how === "today")) delete o.value;
  if (T.cond && r.when && r.when.length) { o.when = r.when.filter(function (c) { return c.f; }).map(function (c) { var x = { f: c.f, op: c.op }; if (!NOVAL[c.op]) x.v = c.v || ""; return x; }); if (r.any) o.any = true; }
  if (r.off) o.off = true;
  return o;
}
function fnFor(r) {
  if (r.t === "computed") return r.formula;
  if (r.t === "default" && r.how === "formula") return r.value;
  if (r.t === "default" && r.how === "copy") return "{" + (r.value || "") + "}";
  if (r.t === "default" && r.how === "today") return "today()";
  if (r.t === "button" && r.action === "js") return r.code;
  return null;
}
function slug(s) { return String(s || "page").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 30) || "page"; }
function cfgOut() {
  var c = page.cfg, o = { id: slug(c.name), name: c.name || "Ontrack page", dl: c.dl.trim(), row: +c.row || 0, datefmt: c.datefmt || "dmy" };
  if (c.saveSel) o.saveSel = c.saveSel; else o.saveWords = c.saveWords || "save";
  if (c.box) o.box = c.box; if (c.btnClass) o.btnClass = c.btnClass; o.debug = !!c.debug;
  return o;
}
function js(o) { return JSON.stringify(o).replace(/<\//g, "<\\/").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029"); }
function compactSrc(s) {
  return s.split("\n").map(function (l) { return l.replace(/^\s+/, ""); }).filter(function (l) { return l && !/^\/\//.test(l) && !/^\/\*.*\*\/$/.test(l); }).join("\n");
}
function script() {
  var c = cfgOut(), rs = page.rules, L = [];
  var rt = window.OTB_RUNTIME.toString().replace(/^function \(CFG, RULES\) \{/, "function (CFG, RULES) {");
  if (opts.compact) rt = compactSrc(rt);
  L.push("<script>");
  L.push("/* ==== " + c.name + " · Ontrack Page Builder (BI Toolkit) · built " + today() + " ====");
  rs.forEach(function (r, i) { L.push("   " + (i + 1) + ". " + (r.off ? "[off] " : "") + describe(r).replace(/\*\//g, "* /")); });
  if (!rs.length) L.push("   (no rules yet)");
  L.push("   F12 > Console: window.bitk_" + c.id + ".get('FIELD'), .problems(), .apply()");
  L.push("   Edit by re-importing the page settings into the builder, not by hand. */");
  L.push("(function () {");
  L.push("var CFG = " + js(c) + ";");
  L.push("var RULES = [");
  rs.forEach(function (r, i) {
    var d = js(ruleData(r)), src = fnFor(r);
    if (src != null && String(src).trim()) d = d.slice(0, -1) + ", \"fn\": function (H) { " + body(r, src).replace(/<\//g, "<\\/") + " }}";
    L.push("  // " + (i + 1) + ". " + describe(r).replace(/\n/g, " "));
    L.push("  " + d + (i < rs.length - 1 ? "," : ""));
  });
  L.push("];");
  L.push("(" + rt + ")(CFG, RULES);");
  L.push("})();");
  L.push("<\/script>");
  return L.join("\n");
}
var LISTER = [
  "// BI Toolkit · Ontrack field lister: paste into F12 > Console on the screen",
  "(function () {",
  "  var rows = [], names = [];",
  "  function chain(el) { var out = []; for (var x = el.parentElement, n = 0; x && n < 4; x = x.parentElement, n++) out.push(x.tagName.toLowerCase() + (x.id ? '#' + x.id : '') + (x.className && typeof x.className === 'string' ? '.' + x.className.trim().split(/\\s+/).join('.') : '')); return out.join(' < '); }",
  "  document.querySelectorAll('[name$=\".Value\"]').forEach(function (i) {",
  "    var m = /DataLinks\\[([^\\]]+)\\]\\.Data\\[(\\d+)\\]\\.Items\\[([^\\]]+)\\]\\.Value$/.exec(i.name);",
  "    if (!m || (i.type === 'hidden' && document.querySelector('[name=\"' + i.name + '\"]:not([type=\"hidden\"])'))) return;",
  "    rows.push({ DataLink: m[1], Row: +m[2], Field: m[3], Kind: i.type === 'hidden' ? 'hidden' : (i.tagName.toLowerCase() + (i.type ? ':' + i.type : '')), Value: i.type === 'checkbox' ? i.checked : i.value, Inside: chain(i) });",
  "    if (names.indexOf(m[3]) < 0) names.push(m[3]);",
  "  });",
  "  document.querySelectorAll('[id$=\"_DISP\"]').forEach(function (s) {",
  "    var m = /_Items_(.+?)__Value_/.exec(s.id); if (!m) return;",
  "    rows.push({ DataLink: '(read-only)', Row: '', Field: m[1], Kind: 'display', Value: s.textContent.trim(), Inside: chain(s) });",
  "    if (names.indexOf(m[1]) < 0) names.push(m[1]);",
  "  });",
  "  document.querySelectorAll('table').forEach(function (t, n) {",
  "    var h = [].map.call(t.querySelectorAll('th'), function (x) { return x.textContent.trim(); }).filter(Boolean);",
  "    if (h.length) console.log('Grid ' + (n + 1) + ': ' + (t.id ? '#' + t.id : (t.closest('[id]') ? '#' + t.closest('[id]').id + ' table' : 'table')) + '  columns: ' + h.join(' | '));",
  "  });",
  "  console.table(rows);",
  "  try { copy(names.join('\\n')); console.log(names.length + ' field names copied: paste them into the builder.'); } catch (e) { console.log(names.join('\\n')); }",
  "})();"].join("\n");
var WATCH = [
  "// BI Toolkit · save watcher: paste into F12 > Console, then click Save on the screen",
  "(function () {",
  "  if (window.__bitkWatch) return console.log('Already watching.'); window.__bitkWatch = 1;",
  "  var X = XMLHttpRequest.prototype, open = X.open, send = X.send;",
  "  X.open = function (m, u) { this.__m = m; this.__u = u; return open.apply(this, arguments); };",
  "  X.send = function () { var x = this; x.addEventListener('loadend', function () {",
  "    console.log('%c' + x.__m + ' ' + x.status + '  ' + x.__u, 'color:' + (x.status >= 400 ? '#c0392b' : '#522fb6') + ';font-weight:bold');",
  "    if (x.status >= 500) console.log('  500 on save? Often a column missing from the parent grid query (add it as a hidden column).');",
  "  }); return send.apply(this, arguments); };",
  "  console.log('Watching ajax. Click Save: copy a distinctive part of the POST URL into the After save rule.');",
  "})();"].join("\n");
function plan() {
  var c = cfgOut(), L = ["Test plan: " + c.name + "  (" + today() + ")", "On the TEST system, with Debug ticked. Hard refresh (Ctrl+F5) after pasting the script.", ""];
  L.push("[ ] 0. Page loads with no red errors in F12 > Console; it logs '[" + c.name + "] ready: " + page.rules.length + " rules'.");
  page.rules.forEach(function (r, i) {
    if (r.off) return;
    var n = (i + 1) + ". ", cd = condText(r).replace(/^ when /, "");
    switch (r.t) {
      case "default":
        L.push("[ ] " + n + "Open a NEW record" + (cd ? " where " + cd : "") + ": " + r.field + " fills in by itself. Save; reopen: value kept.");
        if (cd) L.push("[ ]    Open one where that isn't true: " + r.field + " stays blank.");
        L.push("[ ]    Clear " + r.field + " by hand: it stays cleared (no refill)." + (r.onlyNew ? " Open an OLD record with it blank: not touched." : "")); break;
      case "computed": L.push("[ ] " + n + "Change the fields in the formula: " + r.field + " updates straight away. Try a blank and a non-number: no error, sensible result."); break;
      case "showhide": L.push("[ ] " + n + "Make it true that " + (cd || "…") + ": " + list(r.fields).join(", ") + (r.mode === "show" ? " show" : " hide") + " (label too). Make it false: " + (r.mode === "show" ? "hidden again" : "shown again") + "." + (r.clear ? " Hidden values are cleared; Save and check the table." : "")); break;
      case "required": L.push("[ ] " + n + (cd ? "Make it so " + cd + ", " : "") + "leave " + list(r.fields).join(", ") + " blank, click Save: NOT saved, the message lists them. Fill in: saves."); if (cd) L.push("[ ]    When that isn't true, Save works with them blank."); break;
      case "lock": L.push("[ ] " + n + (cd ? "When " + cd + ": " : "") + list(r.fields).join(", ") + " can't be changed (greyed). " + (cd ? "Otherwise editable. " : "") + "Save still works."); break;
      case "validate": L.push("[ ] " + n + "Type a wrong " + r.field + ": red outline and '" + (r.msg || "message") + "'; Save is blocked. A right one: message goes. Blank: allowed (add Required if not)."); break;
      case "grid": L.push("[ ] " + n + "Grid " + (r.row ? "rows" : "cells") + " where " + r.col + " " + opText(r.op) + (NOVAL[r.op] ? "" : " '" + (r.v || "") + "'") + " are " + r.tone + ". Page or sort the grid, and refresh it: colours re-apply."); break;
      case "banner": L.push("[ ] " + n + "Banner shows " + (cd ? "only when " + cd : "always") + (r.place === "field" ? ", under " + r.at : "") + ". Text values update when fields change."); break;
      case "button": L.push("[ ] " + n + "Button '" + r.label + "' appears" + (cd ? " only when " + cd : "") + "; clicking it " + btnText(r) + "."); break;
      case "aftersave": L.push("[ ] " + n + "Save: it " + afterText(r) + ". A failed save (e.g. a required field in EBS) does NOT trigger it."); break;
    }
  });
  L.push("", "[ ] Last: untick Debug, rebuild, paste the final script, and test once more on TEST before live.");
  return L.join("\n");
}
function gotchas() {
  var has = function (t) { return page.rules.some(function (r) { return !r.off && r.t === t; }); };
  var L = ["Before you put a Screen Designer page live", "",
    "[ ] Fields are found by the END of their input name (…Items[FIELD].Value). EBS inputs have no id, and a read-only field is a …_DISP span, which the script reads but can't set.",
    "[ ] A field set by script must be on the page as an editable input (not read-only) or it can't be filled or saved.",
    "[ ] Ajax 500 when saving or expanding a grid? Usually a column the child query needs is missing from the parent grid: add it as a hidden column.",
    "[ ] Writeback table with audit columns (CREATED_BY / CREATED_DATE …)? EBS may overwrite table defaults with blanks; set them in the query or a trigger instead.",
    "[ ] The query behind the screen must pass the EBS Central validator: no OUTER/CROSS APPLY or STRING_AGG. Use the EBS Validator Fixer (tools/ebs-fixer).",
    "[ ] One CustomHTML control per page for this script. Pasting it twice is safe (it only runs once), but two different builds would both run.",
    "[ ] Hard refresh (Ctrl+F5) after changing the script; browsers cache screens. If IIS caches the screen definition, recycle the app pool.",
    "[ ] Dropdowns drawn by a widget (Kendo etc.) may not show a value set by script until the widget refreshes. Test each one; if it doesn't show, set it with the widget's own API."];
  if (has("lock")) L.push("[ ] Read-only by script is only on screen. For real protection use Screen Designer's read-only setting or a database permission.");
  if (has("required") || has("validate")) L.push("[ ] Save is stopped by clicks on buttons whose text has '" + (page.cfg.saveSel || page.cfg.saveWords || "save") + "'. Check every save-like button on the page is caught (and nothing else is).");
  if (has("aftersave")) L.push("[ ] After-save matches the ajax URL. Use the F12 save watcher, and pick a part of the URL only the save uses.");
  if (page.rules.some(function (r) { return (r.when || []).some(function (c) { return c.op === "age"; }); })) L.push("[ ] Ages use 31 August of the current academic year (from 1 August it moves on a year). Test someone whose birthday is 1 September.");
  return L.join("\n");
}

return { describe: describe, issues: issues, script: script, plan: plan, gotchas: gotchas, knownFields: knownFields, slug: slug, LISTER: LISTER, WATCH: WATCH };
}
export function examplePage() {
  var p = blank("Learner employment status (example)");
  p.cfg.dl = "EmploymentStatus"; p.cfg.fields = "PersonDetails.DATE_OF_BIRTH\nMODE_OF_ATTENDANCE\nEMPLOYMENT_STATUS\nEMP_DATE_FROM\nLENGTH_OF_UNEMP\nHOURS_PER_WEEK\nANNUAL_HOURS\nPersonDetails.ULN\nCHECKED_BY\nCHECKED_DATE";
  var w1618 = [{ f: "PersonDetails.DATE_OF_BIRTH", op: "age", v: "16-18" }, { f: "MODE_OF_ATTENDANCE", op: "is", v: "FT" }];
  p.rules = [
    { t: "default", field: "EMPLOYMENT_STATUS", how: "text", value: "12", onlyNew: true, when: w1618 },
    { t: "default", field: "EMP_DATE_FROM", how: "today", onlyNew: true, when: [{ f: "EMPLOYMENT_STATUS", op: "filled", v: "" }] },
    { t: "showhide", mode: "show", fields: "LENGTH_OF_UNEMP", clear: true, when: [{ f: "EMPLOYMENT_STATUS", op: "in", v: "11,12" }] },
    { t: "required", fields: "EMP_DATE_FROM", msg: "Employment status needs a date from", when: [{ f: "EMPLOYMENT_STATUS", op: "filled", v: "" }] },
    { t: "computed", field: "ANNUAL_HOURS", formula: "num({HOURS_PER_WEEK}) * 36", onlyBlank: false, when: [{ f: "HOURS_PER_WEEK", op: "filled", v: "" }] },
    { t: "validate", field: "PersonDetails.ULN", check: "uln", msg: "That ULN fails its check digit: probably a typo" },
    { t: "validate", field: "EMP_DATE_FROM", check: "notfuture", msg: "Date from can't be in the future" },
    { t: "lock", fields: "EMPLOYMENT_STATUS, EMP_DATE_FROM", when: [{ f: "CHECKED_BY", op: "filled", v: "" }] },
    { t: "banner", text: "16-18 full-time learner: status filled in for you as 12. Please check it with the learner.", tone: "info", place: "top", when: w1618 },
    { t: "button", label: "Mark as checked", action: "js", code: "set('CHECKED_BY', 'Staff');\nset('CHECKED_DATE', today());\ntoast('Marked as checked: remember to Save');", place: "top", when: [{ f: "CHECKED_BY", op: "blank", v: "" }] },
    { t: "grid", grid: "#EmploymentHistoryGrid", col: "Status", op: "blank", v: "", tone: "amber", row: true },
    { t: "aftersave", url: "/Save", postOnly: true, action: "message", arg: "Employment status saved ✓", later: false }
  ];
  return p;
}


export { TYPES, OPS, NOVAL, uid };
