// SSRS Report Inspector: parse an .rdl and find the usual problems. Needs window.SSRSLint
// (public/assets/ssrs-expr.js) loaded first for the detailed expression checks.
/* eslint-disable no-useless-escape */
// ---------- XML helpers (namespace-agnostic) ----------
function kids(el, name) { var a = []; for (var c = el ? el.firstElementChild : null; c; c = c.nextElementSibling) if (!name || c.localName === name) a.push(c); return a; }
function kid(el, name) { return kids(el, name)[0] || null; }
function txt(el, name) { var k = name ? kid(el, name) : el; return k ? k.textContent : ""; }
function all(el, name) { return Array.prototype.slice.call(el.getElementsByTagNameNS("*", name)); }
function path(el, upto) {
  var p = [];
  for (var e = el; e && e !== upto; e = e.parentElement) if (e.getAttribute && e.getAttribute("Name") && e.localName !== "Report") p.unshift(e.getAttribute("Name"));
  return p.join(" › ");
}
function toCm(s) {
  var m = /^\s*([\d.]+)\s*(in|cm|mm|pt|pc)?\s*$/i.exec(s || ""); if (!m) return null;
  var v = parseFloat(m[1]), u = (m[2] || "in").toLowerCase();
  return u === "in" ? v * 2.54 : u === "cm" ? v : u === "mm" ? v / 10 : u === "pt" ? v / 72 * 2.54 : v / 6 * 2.54;
}
function f2(n) { return n === null || n === undefined ? "?" : (Math.round(n * 100) / 100).toFixed(2); }
function decode(buf) {
  var b = new Uint8Array(buf), enc = "utf-8";
  if (b[0] === 0xFF && b[1] === 0xFE) enc = "utf-16le"; else if (b[0] === 0xFE && b[1] === 0xFF) enc = "utf-16be";
  else if (b.length > 1 && b[0] === 0x3C && b[1] === 0x00) enc = "utf-16le";
  return new TextDecoder(enc).decode(b);
}

// Split a function's argument list at top-level commas
function callArgs(s, openIdx) {
  var depth = 0, args = [], cur = "", q = false;
  for (var i = openIdx + 1; i < s.length; i++) {
    var c = s[i];
    if (q) { cur += c; if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } continue; }
    if (c === '"') { q = true; cur += c; continue; }
    if (c === "(") depth++;
    if (c === ")") { if (depth === 0) { args.push(cur.trim()); return args; } depth--; }
    if (c === "," && depth === 0) { args.push(cur.trim()); cur = ""; continue; }
    cur += c;
  }
  return args;
}
function unq(s) { var m = /^"(.*)"$/.exec((s || "").trim()); return m ? m[1] : null; }

// ---------- Parse ----------
function parse(text) {
  text = String(text || "").replace(/^﻿/, "").replace(/^\s*<\?xml[^>]*\?>/, "").trim();
  var doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("That isn't valid XML.");
  var rep = doc.documentElement;
  if (rep.localName !== "Report") throw new Error("That doesn't look like an SSRS report (no <Report> root).");
  var r = { ns: rep.namespaceURI || "", sources: [], dsets: [], params: [], exprs: [], regions: [], sections: [], subreports: [], images: [], code: "", F: [] };
  var ver = /reportdefinition/.test(r.ns) ? (r.ns.match(/\/(\d{4})\/\d{2}\//) || [])[1] : "";
  r.version = ver;

  kids(kid(rep, "DataSources"), "DataSource").forEach(function (d) {
    var cp = kid(d, "ConnectionProperties");
    r.sources.push({ name: d.getAttribute("Name"), shared: txt(d, "DataSourceReference"), provider: cp ? txt(cp, "DataProvider") : "", conn: cp ? txt(cp, "ConnectString") : "" });
  });
  kids(kid(rep, "DataSets"), "DataSet").forEach(function (d) {
    var q = kid(d, "Query"), sd = kid(d, "SharedDataSet");
    var ds = { name: d.getAttribute("Name"), el: d, source: q ? txt(q, "DataSourceName") : "", type: q ? (txt(q, "CommandType") || "Text") : "", sql: q ? txt(q, "CommandText") : "", shared: sd ? txt(sd, "SharedDataSetReference") : "", qparams: [], fields: [], filters: kids(kid(d, "Filters"), "Filter").length };
    kids(kid(q || sd, "QueryParameters"), "QueryParameter").forEach(function (p) { ds.qparams.push({ name: p.getAttribute("Name"), value: txt(p, "Value") }); });
    kids(kid(d, "Fields"), "Field").forEach(function (f) { ds.fields.push({ name: f.getAttribute("Name"), col: txt(f, "DataField"), calc: txt(f, "Value"), type: (kids(f).filter(function (x) { return x.localName === "TypeName"; })[0] || {}).textContent || "" }); });
    r.dsets.push(ds);
  });
  kids(kid(rep, "ReportParameters"), "ReportParameter").forEach(function (p) {
    var dv = kid(p, "DefaultValue"), vv = kid(p, "ValidValues");
    r.params.push({ name: p.getAttribute("Name"), type: txt(p, "DataType") || "String", prompt: txt(p, "Prompt"), multi: /true/i.test(txt(p, "MultiValue")), hidden: /true/i.test(txt(p, "Hidden")),
      nullable: /true/i.test(txt(p, "Nullable")), blank: /true/i.test(txt(p, "AllowBlank")),
      def: dv ? (kid(dv, "DataSetReference") ? "from " + txt(kid(dv, "DataSetReference"), "DataSetName") : kids(kid(dv, "Values"), "Value").map(function (v) { return v.textContent; }).join(", ")) : "",
      valid: vv ? (kid(vv, "DataSetReference") ? "from " + txt(kid(vv, "DataSetReference"), "DataSetName") : kids(kid(vv, "ParameterValues"), "ParameterValue").length + " fixed values") : "" });
  });
  r.code = txt(rep, "Code");

  // Sections (2010+: ReportSections/ReportSection; 2008: Body/Width/Page under Report)
  var secs = kid(rep, "ReportSections") ? kids(kid(rep, "ReportSections"), "ReportSection") : [rep];
  secs.forEach(function (s, i) {
    var page = kid(s, "Page") || kid(rep, "Page") || s, body = kid(s, "Body");
    var sec = { n: i + 1, bodyW: toCm(txt(s, "Width")), bodyH: body ? toCm(txt(body, "Height")) : null,
      pageW: toCm(txt(page, "PageWidth")) || 21.59, pageH: toCm(txt(page, "PageHeight")) || 27.94,
      ml: toCm(txt(page, "LeftMargin")) || 0, mr: toCm(txt(page, "RightMargin")) || 0, mt: toCm(txt(page, "TopMargin")) || 0, mb: toCm(txt(page, "BottomMargin")) || 0,
      defaults: !txt(page, "PageWidth"), cols: +txt(page, "Columns") || 1, itemsRight: 0, widest: "" };
    if (body) kids(kid(body, "ReportItems")).forEach(function (it) {
      var right = (toCm(txt(it, "Left")) || 0) + (toCm(txt(it, "Width")) || 0);
      if (right > sec.itemsRight) { sec.itemsRight = right; sec.widest = it.getAttribute("Name"); }
    });
    r.sections.push(sec);
  });

  // Data regions
  ["Tablix", "Chart", "GaugePanel", "Map", "CustomReportItem", "DataBar", "Sparkline"].forEach(function (t) {
    all(rep, t).forEach(function (el) {
      var w = 0; all(el, "TablixColumn").forEach(function (c) { if (c.parentElement && c.parentElement.parentElement && c.parentElement.parentElement.parentElement === el) w += toCm(txt(c, "Width")) || 0; });
      r.regions.push({ type: t, name: el.getAttribute("Name"), ds: txt(el, "DataSetName"), el: el, width: toCm(txt(el, "Width")), colW: w,
        groups: all(el, "Group").map(function (g) { return g.getAttribute("Name"); }), hidden: /true/i.test(txt(kid(el, "Visibility"), "Hidden")) });
    });
  });
  all(rep, "Subreport").forEach(function (s) { r.subreports.push({ name: s.getAttribute("Name"), report: txt(s, "ReportName"), params: kids(kid(s, "Parameters"), "Parameter").length }); });
  all(rep, "EmbeddedImage").forEach(function (im) { r.images.push({ name: im.getAttribute("Name"), kb: Math.round(txt(im, "ImageData").length * 0.75 / 1024) }); });

  // Expressions: any element whose text begins with "="
  var walker = doc.createTreeWalker(rep, NodeFilter.SHOW_ELEMENT);
  for (var n = walker.currentNode; n; n = walker.nextNode()) {
    if (n.firstElementChild) continue;
    var v = n.textContent; if (!v || v.trim()[0] !== "=") continue;
    if (n.localName === "ImageData" || n.localName === "Code") continue;
    var region = null;
    var inDs = false, area = "body";
    for (var a = n.parentElement; a; a = a.parentElement) { if (a.localName === "DataSet" || a.localName === "ReportParameter") inDs = true; if (a.localName === "PageHeader" || a.localName === "PageFooter") area = "header"; if (!region && kid(a, "DataSetName") && /^(Tablix|Chart|GaugePanel|Map|CustomReportItem|DataBar|Sparkline)$/.test(a.localName)) region = a; }
    var where = path(n, rep) || (n.parentElement ? n.parentElement.localName : "");
    r.exprs.push({ el: n, prop: n.localName === "Value" && n.parentElement ? n.parentElement.localName + "." + n.localName : n.localName, where: where, text: v.trim(), region: region ? region.getAttribute("Name") : "", regionDs: region ? txt(region, "DataSetName") : "", inDs: inDs, area: inDs ? "" : area });
  }
  analyse(r);
  return r;
}

// ---------- Checks ----------
function analyse(r) {
  var F = r.F;
  function add(sev, title, msg, jump, fix) { F.push({ sev: sev, title: title, msg: msg, jump: jump, fix: fix || "" }); }
  var dsByName = {}; r.dsets.forEach(function (d) { dsByName[d.name.toLowerCase()] = d; d.used = {}; });
  var allFields = {}; r.dsets.forEach(function (d) { d.fields.forEach(function (f) { (allFields[f.name.toLowerCase()] = allFields[f.name.toLowerCase()] || []).push(d.name); }); });
  var paramNames = {}; r.params.forEach(function (p) { paramNames[p.name.toLowerCase()] = p; p.used = 0; });
  var dsUsed = {};
  r.regions.forEach(function (g) { if (g.ds) dsUsed[g.ds.toLowerCase()] = 1; });
  r.params.forEach(function (p) { var m = /^from (.+)$/.exec(p.def); if (m) dsUsed[m[1].toLowerCase()] = 1; m = /^from (.+)$/.exec(p.valid); if (m) dsUsed[m[1].toLowerCase()] = 1; });

  var unknownF = {}, unknownP = {}, wrongDs = {}, selfLookup = [], iifDiv = [], lookups = 0, unscoped = {};
  r.exprs.forEach(function (e) {
    var t = e.text, m, re = /Fields!(\w+)\.(\w+)/g;
    while ((m = re.exec(t))) {
      var fn = m[1].toLowerCase();
      if (!allFields[fn]) { (unknownF[m[1]] = unknownF[m[1]] || []).push(e.where); continue; }
      allFields[fn].forEach(function (d) { dsByName[d.toLowerCase()].used[fn] = 1; });
      // Scoped to a dataset by a later string argument? Otherwise should be in the region's dataset
      var rest = t.slice(m.index), scoped = /^Fields!\w+\.\w+\s*\)?\s*,\s*"(\w+)"/.exec(rest);
      var inScopeDs = scoped ? scoped[1] : e.regionDs;
      if (!scoped && !e.regionDs && !e.inDs && !/Lookup/i.test(t) && r.dsets.length > 1) unscoped[m[1]] = e.where;
      if (inScopeDs && dsByName[inScopeDs.toLowerCase()] && !dsByName[inScopeDs.toLowerCase()].fields.some(function (f) { return f.name.toLowerCase() === fn; }) && !/Lookup/i.test(t)) {
        wrongDs[m[1] + "|" + inScopeDs] = { f: m[1], ds: inScopeDs, has: allFields[fn].join(", "), where: e.where };
      }
    }
    re = /Parameters!(\w+)/g;
    while ((m = re.exec(t))) { var p = paramNames[m[1].toLowerCase()]; if (p) p.used++; else (unknownP[m[1]] = unknownP[m[1]] || []).push(e.where); }
    re = /"(\w+)"/g; while ((m = re.exec(t))) if (dsByName[m[1].toLowerCase()]) dsUsed[m[1].toLowerCase()] = 1;
    re = /\b(LookupSet|MultiLookup|Lookup)\s*\(/gi;
    while ((m = re.exec(t))) {
      lookups++;
      var args = callArgs(t, m.index + m[0].length - 1), target = unq(args[3]);
      if (target) dsUsed[target.toLowerCase()] = 1;
      if (target && e.regionDs && target.toLowerCase() === e.regionDs.toLowerCase())
        selfLookup.push({ fn: m[1], where: e.where, ds: target });
    }
    if (/\bIIf\s*\(/i.test(t) && /[^\/]\/[^\/]/.test(t.replace(/"[^"]*"/g, ""))) iifDiv.push(e.where);
  });

  Object.keys(unknownF).forEach(function (f) { add("error", "Unknown field: " + f, "No dataset has a field called " + f + ". The textbox will show #Error or be blank. Used in: " + uniq(unknownF[f]).join(", ") + ". Check the spelling, or refresh the dataset's fields.", "sec-expr"); });
  Object.keys(unknownP).forEach(function (p) { add("error", "Unknown parameter: " + p, "There's no report parameter called " + p + ". Used in: " + uniq(unknownP[p]).join(", ") + ".", "sec-params"); });
  Object.keys(wrongDs).forEach(function (k) { var w = wrongDs[k]; add("warn", "Field " + w.f + " used outside its dataset", w.where + " is in a region bound to " + w.ds + ", but " + w.f + " belongs to " + w.has + ". It will pick up the wrong row or error. Scope it, e.g. First(Fields!" + w.f + ".Value, \"" + w.has.split(", ")[0] + "\"), or use Lookup.", "sec-expr"); });
  Object.keys(unscoped).forEach(function (f) { add("error", "Field " + f + " used outside a table without a dataset", unscoped[f] + " is in the report body, not in a table, so SSRS doesn't know which dataset or row to use. The report won't deploy. Wrap it in an aggregate with the dataset name.", "sec-expr", "=First(Fields!" + f + ".Value, \"" + (allFields[f.toLowerCase()] || ["DataSetName"])[0] + "\")"); });
  selfLookup.forEach(function (s) { add("warn", s.fn + " back into its own dataset", s.where + " calls " + s.fn + " on " + s.ds + ", the same dataset the table is built from. This repeats work for every row and is a common cause of duplicated or slow rows. It's usually better to do it in the SQL (a window function or a join).", "sec-expr", "-- e.g. bring the related values into the main query instead:\nSTRING_AGG(x.Value, ', ') WITHIN GROUP (ORDER BY x.Value) OVER (PARTITION BY x.Key)  -- or a correlated FOR XML PATH subquery"); });
  if (iifDiv.length) add("info", "IIf with division", "IIf evaluates both branches, so IIf(x = 0, 0, a / x) can still give #Error when x is 0. Use a / IIf(x = 0, 1, x) inside, or a custom code function. In: " + uniq(iifDiv).slice(0, 6).join(", ") + (iifDiv.length > 6 ? "…" : ""), "sec-expr", "=IIf(Fields!Den.Value = 0, 0, Fields!Num.Value / IIf(Fields!Den.Value = 0, 1, Fields!Den.Value))");

  // Page fit
  r.sections.forEach(function (s) {
    var contentW = Math.max(s.bodyW || 0, s.itemsRight || 0);
    s.contentW = contentW;
    var usable = s.pageW - s.ml - s.mr, over = contentW * s.cols - usable;
    s.over = over;
    if (over > 0.005) add("warn", "Body is wider than the page" + (r.sections.length > 1 ? " (section " + s.n + ")" : ""),
      "Body " + f2(contentW) + " cm + margins " + f2(s.ml + s.mr) + " cm = " + f2(contentW + s.ml + s.mr) + " cm, but the page is " + f2(s.pageW) + " cm wide. PDF, Word and print exports will spill onto extra (often blank) pages. Reduce the body width by " + f2(over) + " cm" + (s.itemsRight > (s.bodyW || 0) ? " (the widest item is " + s.widest + ")" : "") + ", or the margins.", "sec-page");
    if (s.defaults) add("info", "Page size not set", "The report uses the default page size (US Letter, 8.5 × 11 in). For A4 set PageWidth 21cm and PageHeight 29.7cm.", "sec-page");
  });

  // Stored procedure + multi-value parameter
  r.dsets.forEach(function (d) {
    if (!/StoredProcedure/i.test(d.type)) return;
    d.qparams.forEach(function (qp) {
      var m = /Parameters!(\w+)\.Value\s*$/.exec(qp.value || ""); if (!m) return;
      var p = paramNames[m[1].toLowerCase()];
      if (p && p.multi) add("warn", "Multi-value parameter into a stored procedure", d.name + " passes " + p.name + " (multi-value) to " + d.sql + ". The procedure receives it as one comma-separated string, so IN (@" + p.name + ") won't match. Split it in the procedure, or pass =Join(Parameters!" + p.name + ".Value, \",\").", "sec-ds", "WHERE x.Col IN (SELECT value FROM STRING_SPLIT(@" + p.name + ", ','))");
    });
  });
  // Query parameter mapping
  r.dsets.forEach(function (d) {
    if (!/StoredProcedure/i.test(d.type) && d.sql && d.sql.trim()[0] !== "=") {
      var used = {}, m, re = /@(\w+)/g; while ((m = re.exec(d.sql))) used[m[1].toLowerCase()] = 1;
      var declared = {}; re = /DECLARE\s+@(\w+)/gi; while ((m = re.exec(d.sql))) declared[m[1].toLowerCase()] = 1;
      var mapped = {}; d.qparams.forEach(function (qp) { mapped[qp.name.replace(/^@/, "").toLowerCase()] = 1; });
      var missing = Object.keys(used).filter(function (k) { return !mapped[k] && !declared[k]; });
      if (missing.length) add("warn", "Query parameter not mapped in " + d.name, "The SQL uses @" + missing.join(", @") + " but the dataset has no matching query parameter, so it will prompt or fail.", "sec-ds");
    }
    if (d.sql && d.sql.trim()[0] === "=") add("info", d.name + " builds its SQL with an expression", "The query text is an expression, so it can't be checked here and is easy to break. Fine if you need dynamic SQL.", "sec-ds");
  });
  // Unused things
  r.dsets.forEach(function (d) {
    d.unused = d.fields.filter(function (f) { return !d.used[f.name.toLowerCase()]; });
    if (!dsUsed[d.name.toLowerCase()]) add("info", "Dataset not used: " + d.name, "Nothing in the report refers to " + d.name + ", but it still runs every time the report opens. Remove it if it isn't needed.", "sec-ds");
    else if (d.unused.length >= 3 && d.unused.length >= d.fields.length / 3) add("info", d.unused.length + " unused fields in " + d.name, "These columns are fetched but never shown or used: " + d.unused.map(function (f) { return f.name; }).slice(0, 12).join(", ") + (d.unused.length > 12 ? "…" : "") + ". Dropping them from the query makes it lighter.", "sec-ds");
  });
  r.params.forEach(function (p) {
    var inQ = r.dsets.some(function (d) { return d.qparams.some(function (q) { return new RegExp("Parameters!" + p.name + "\\b", "i").test(q.value); }) || new RegExp("Parameters!" + p.name + "\\b", "i").test(d.sql); });
    if (!p.used && !inQ) add("info", "Parameter not used: " + p.name, "Users are asked for " + p.name + " but nothing uses it.", "sec-params");
  });
  // Expression checks (shared with the SSRS Expression Checker); unknown fields/params are already reported above
  var SSRSLint = window.SSRSLint;
  if (SSRSLint) {
    var ctx = { fields: {}, datasets: dsByName, params: {}, groups: {} };
    Object.keys(allFields).forEach(function (k) { ctx.fields[k] = 1; });
    r.params.forEach(function (p) { ctx.params[p.name.toLowerCase()] = { multi: p.multi }; });
    r.regions.forEach(function (g) { ctx.groups[g.name.toLowerCase()] = 1; g.groups.forEach(function (n) { if (n) ctx.groups[n.toLowerCase()] = 1; }); });
    var byId = {};
    r.exprs.forEach(function (e) {
      SSRSLint.lint(e.text, Object.assign({}, ctx, { area: e.area, data: e.inDs })).forEach(function (f) {
        if (/^(unknownfield|unknownparam|iifdiv|lookupunknown)$/.test(f.id)) return;
        if (f.id === "lookupsetjoin" && selfLookup.length) return;
        var g = byId[f.id] || (byId[f.id] = { sev: f.sev, title: f.title, msg: f.msg, fix: f.fix, where: [] });
        g.where.push(e.where);
      });
    });
    Object.keys(byId).forEach(function (id) {
      var g = byId[id], w = uniq(g.where);
      add(g.sev, g.title + (w.length > 1 ? " (" + w.length + " places)" : ""), g.msg + " In: " + w.slice(0, 6).join(", ") + (w.length > 6 ? "…" : ""), "sec-expr", g.fix);
    });
  }
  var bigImg = r.images.filter(function (i) { return i.kb > 150; });
  if (bigImg.length) add("info", "Large embedded images", bigImg.map(function (i) { return i.name + " (" + i.kb + " KB)"; }).join(", ") + ". Embedded images are stored inside the report and slow it down; consider a smaller logo or an external image.", "sec-regions");
  if (lookups && !selfLookup.length) add("info", lookups + " Lookup call" + (lookups > 1 ? "s" : ""), "Lookups run once per row. Fine for small datasets; on large ones joining in SQL is faster.", "sec-expr");
  F.sort(function (a, b) { var o = { error: 0, warn: 1, info: 2 }; return o[a.sev] - o[b.sev]; });
}
function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }

// ---------- Sample (made up) ----------
var NS = 'xmlns="http://schemas.microsoft.com/sqlserver/reporting/2016/01/reportdefinition" xmlns:rd="http://schemas.microsoft.com/SQLServer/reporting/reportdesigner"';
function tb(name, val, left, w) { return '<Textbox Name="' + name + '"><Paragraphs><Paragraph><TextRuns><TextRun><Value>' + val + '</Value></TextRun></TextRuns></Paragraph></Paragraphs>' + (left !== undefined ? '<Left>' + left + '</Left><Top>0cm</Top><Height>0.6cm</Height><Width>' + w + '</Width>' : '') + '</Textbox>'; }
function cell(name, val) { return '<TablixCell><CellContents>' + tb(name, val) + '</CellContents></TablixCell>'; }
var SAMPLE = '<?xml version="1.0" encoding="utf-8"?><Report ' + NS + '>' +
  '<DataSources><DataSource Name="EBS"><DataSourceReference>/Data Sources/EBS_DEMO</DataSourceReference></DataSource></DataSources>' +
  '<DataSets>' +
    '<DataSet Name="Learners"><Query><DataSourceName>EBS</DataSourceName><CommandText>SELECT p.PERSON_CODE, p.FORENAME, p.SURNAME, pu.UIO_ID, pu.STATUS, p.DATE_OF_BIRTH, p.NI_NUMBER, p.EMAIL, att.PCT\nFROM PEOPLE p\nJOIN PEOPLE_UNITS pu ON pu.PERSON_CODE = p.PERSON_CODE\nLEFT JOIN ATTENDANCE_SUMMARY att ON att.PEOPLE_UNITS_ID = pu.ID\nWHERE pu.CALOCC = @Calocc AND pu.STATUS = \'A\' OR pu.STATUS IS NULL\n  AND p.CAMPUS = @Campus</CommandText>' +
      '<QueryParameters><QueryParameter Name="@Calocc"><Value>=Parameters!Calocc.Value</Value></QueryParameter></QueryParameters></Query>' +
      '<Fields><Field Name="PERSON_CODE"><DataField>PERSON_CODE</DataField><rd:TypeName>System.Int32</rd:TypeName></Field><Field Name="FORENAME"><DataField>FORENAME</DataField></Field><Field Name="SURNAME"><DataField>SURNAME</DataField></Field><Field Name="UIO_ID"><DataField>UIO_ID</DataField></Field><Field Name="STATUS"><DataField>STATUS</DataField></Field><Field Name="DATE_OF_BIRTH"><DataField>DATE_OF_BIRTH</DataField></Field><Field Name="NI_NUMBER"><DataField>NI_NUMBER</DataField></Field><Field Name="EMAIL"><DataField>EMAIL</DataField></Field><Field Name="PCT"><DataField>PCT</DataField></Field></Fields></DataSet>' +
    '<DataSet Name="Courses"><Query><DataSourceName>EBS</DataSourceName><CommandType>StoredProcedure</CommandType><CommandText>dbo.rpt_CourseList</CommandText>' +
      '<QueryParameters><QueryParameter Name="@Campus"><Value>=Parameters!Campus.Value</Value></QueryParameter></QueryParameters></Query>' +
      '<Fields><Field Name="UIO_ID"><DataField>UIO_ID</DataField></Field><Field Name="COURSE_TITLE"><DataField>COURSE_TITLE</DataField></Field></Fields></DataSet>' +
    '<DataSet Name="OldLookup"><Query><DataSourceName>EBS</DataSourceName><CommandText>SELECT CODE, DESCRIPTION FROM VERIFIERS</CommandText></Query><Fields><Field Name="CODE"><DataField>CODE</DataField></Field></Fields></DataSet>' +
  '</DataSets>' +
  '<ReportSections><ReportSection><Body><ReportItems>' +
    '<Tablix Name="LearnerTable"><TablixBody><TablixColumns><TablixColumn><Width>4cm</Width></TablixColumn><TablixColumn><Width>6cm</Width></TablixColumn><TablixColumn><Width>9cm</Width></TablixColumn><TablixColumn><Width>4cm</Width></TablixColumn><TablixColumn><Width>4cm</Width></TablixColumn></TablixColumns>' +
      '<TablixRows><TablixRow><Height>0.6cm</Height><TablixCells>' +
        cell("txtCode", "=Fields!PERSON_CODE.Value") + cell("txtName", "=Fields!FORENAME.Value &amp; \" \" &amp; Fields!SURNAME.Value") +
        cell("txtCourses", "=Join(LookupSet(Fields!PERSON_CODE.Value, Fields!PERSON_CODE.Value, Fields!UIO_ID.Value, \"Learners\"), \", \")") +
        cell("txtCourse", "=Lookup(Fields!UIO_ID.Value, Fields!UIO_ID.Value, Fields!COURSE_TITLE.Value, \"Courses\")") +
        cell("txtAtt", "=IIf(Fields!PCT.Value = 0, 0, 100 / Fields!PCT.Value) &amp; Fields!ATTEND_FLAG.Value") +
      '</TablixCells></TablixRow></TablixRows></TablixBody>' +
      '<TablixColumnHierarchy><TablixMembers><TablixMember/><TablixMember/><TablixMember/><TablixMember/><TablixMember/></TablixMembers></TablixColumnHierarchy>' +
      '<TablixRowHierarchy><TablixMembers><TablixMember><Group Name="Details"/></TablixMember></TablixMembers></TablixRowHierarchy>' +
      '<DataSetName>Learners</DataSetName><Top>1cm</Top><Left>0cm</Left><Height>0.6cm</Height><Width>27cm</Width></Tablix>' +
    tb("txtTitle", "=\"Learner list \" &amp; Parameters!Calocc.Value &amp; \" \" &amp; Parameters!Region.Value", "0cm", "12cm") +
    tb("txtCourseTitle", "=Fields!COURSE_TITLE.Value", "13cm", "8cm") +
  '</ReportItems><Height>2cm</Height></Body><Width>27cm</Width>' +
  '<Page><PageHeight>21cm</PageHeight><PageWidth>29.7cm</PageWidth><LeftMargin>2cm</LeftMargin><RightMargin>2cm</RightMargin><TopMargin>2cm</TopMargin><BottomMargin>2cm</BottomMargin></Page></ReportSection></ReportSections>' +
  '<ReportParameters>' +
    '<ReportParameter Name="Calocc"><DataType>Integer</DataType><DefaultValue><Values><Value>27</Value></Values></DefaultValue><Prompt>Academic year (CALOCC)</Prompt></ReportParameter>' +
    '<ReportParameter Name="Campus"><DataType>String</DataType><Prompt>Campus</Prompt><MultiValue>true</MultiValue></ReportParameter>' +
    '<ReportParameter Name="ShowWithdrawn"><DataType>Boolean</DataType><DefaultValue><Values><Value>false</Value></Values></DefaultValue><Prompt>Show withdrawn?</Prompt></ReportParameter>' +
  '</ReportParameters></Report>';

// ---------- Wiring ----------

export { parse, f2, decode, SAMPLE };
