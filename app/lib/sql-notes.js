// SQL Notes Block: reads and writes the standard notes block at the top of a query,
// and suggests change-log lines and notes from the SQL. Ported from the original page.
/* eslint-disable no-useless-escape */
var NOUN = { LEARNER_AIMS: "learner aim", PEOPLE: "person", PEOPLE_UNITS: "enrolment", UNIT_INSTANCE_OCCURRENCES: "course occurrence", UNIT_INSTANCES: "course",
    EXAM_ENTRIES: "exam entry", REGISTER_EVENT_DETAILS: "register event detail", REGISTER_EVENTS: "register event", REGISTER_MARKS: "register mark", STAFF: "staff member",
    VERIFIERS: "verifier code", ADDRESSES: "address", ORGANISATIONS: "organisation", PEOPLE_UNITS_SPECIAL: "enrolment", FES_LEARNER_DESTINATIONS: "destination" };
var STYLE = { "1": "mm/dd/yy", "101": "mm/dd/yyyy", "3": "dd/mm/yy", "103": "dd/mm/yyyy", "4": "dd.mm.yy", "104": "dd.mm.yyyy", "6": "dd mon yy", "106": "dd mon yyyy",
    "8": "hh:mi:ss", "108": "hh:mi:ss", "112": "yyyymmdd", "120": "yyyy-mm-dd hh:mi:ss", "23": "yyyy-mm-dd", "126": "ISO 8601" };

var BLOCK = /\/\*\s*={10,}[^\n]*\n([\s\S]*?)\n\s*={10,}\s*\*\/[ \t]*\n?/;
function readBlock(sql) {
    var m = BLOCK.exec(sql); if (!m) return null;
    var lines = m[1].split("\n"), title = "", log = [], notes = [], seenTitle = false;
    lines.forEach(function (l) {
      var t = l.trim(); if (!t) return;
      if (!seenTitle) { title = t; seenTitle = true; return; }
      var e = /^([A-Za-z]{1,4})\s+-\s+(.*?)\s*\|\s*([\d\/.\-]{6,10})$/.exec(t);
      if (e) log.push(t); else notes.push(t);
    });
    return { title: title, log: log, notes: notes, rest: sql.slice(0, m.index) + sql.slice(m.index + m[0].length) };
  }

  // ---------- look at the SQL ----------
function strip(sql) { // remove comments and string contents, keep length-ish structure
    return sql.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/--[^\n]*/g, " ").replace(/'(?:[^']|'')*'/g, "'S'");
  }
function topLevel(s) { // text with bracketed parts blanked, to see the outer query
    var out = "", d = 0; for (var i = 0; i < s.length; i++) { var c = s[i]; if (c === "(") { d++; out += d === 1 ? "(" : " "; continue; } if (c === ")") { d = Math.max(0, d - 1); out += d === 0 ? ")" : " "; continue; } out += d ? " " : c; } return out;
  }
function outerSelect(s) { // last top-level SELECT ... (handles WITH cte AS (...) SELECT)
    var t = topLevel(s), re = /\bSELECT\b/gi, m, last = -1; while ((m = re.exec(t))) last = m.index; return last >= 0 ? { all: s.slice(last), top: t.slice(last) } : { all: s, top: t };
  }
function shortName(n) { return n.replace(/[\[\]]/g, "").split(".").pop().toUpperCase(); }
function list(a) { return a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
function analyse(raw) {
    var s = strip(raw), o = outerSelect(s), top = o.top, log = [], notes = [];
    var params = []; (raw.match(/@[A-Za-z_]\w*/g) || []).forEach(function (p) { if (p.indexOf("@@") !== 0 && params.indexOf(p) < 0) params.push(p); });
    // main table of the outer query
    var fm = /\bFROM\s+([\w.\[\]#@]+)(?:\s+(?:AS\s+)?(\w+))?/i.exec(top), main = fm ? shortName(fm[1]) : "";
    var cte = {}; (s.match(/(?:\bWITH|,)\s*(\w+)\s+AS\s*\(/gi) || []).forEach(function (x) { cte[/(\w+)\s+AS/i.exec(x)[1].toUpperCase()] = 1; });
    if (cte[main]) { var inner = /\bFROM\s+([\w.\[\]#]+)/i.exec(s); if (inner) main = shortName(inner[1]); }
    var grouped = /\bGROUP\s+BY\b/i.test(top), noun = NOUN[main] || (main ? main.toLowerCase().replace(/_/g, " ") + " row" : "row");
    var filt = []; (top.match(/\b(\w+\.)?(\w+)\s*=\s*'S'/g) || []).forEach(function () {});
    var wm = /\bWHERE\b([\s\S]*?)(?:\bGROUP\s+BY\b|\bORDER\s+BY\b|\bHAVING\b|$)/i.exec(s.slice(s.toUpperCase().lastIndexOf("WHERE") >= 0 ? 0 : 0));
    var lits = []; (raw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/--[^\n]*/g, "").match(/\b(?:\w+\.)?(\w+)\s*=\s*'([^']{1,20})'/g) || []).forEach(function (x) { var mm = /(\w+)\s*=\s*'([^']*)'/.exec(x); var t = mm[1].toUpperCase() + " = '" + mm[2] + "'"; if (lits.indexOf(t) < 0) lits.push(t); });
    log.push({ t: "Created. One row per " + (grouped ? noun + " (grouped)" : noun) + (params.length ? " for " + params.join(", ") : "") + (lits.length ? ", " + lits.slice(0, 3).join(", ") + " only" : ""), why: "Grain worked out from FROM " + (main || "?") + (grouped ? " + GROUP BY" : "") + "; reword to what one row really is" });
    // joins (whole query)
    var joins = { INNER: [], LEFT: [], CROSS: [], APPLY: [] }, jre = /\b(INNER\s+JOIN|LEFT\s+(?:OUTER\s+)?JOIN|RIGHT\s+(?:OUTER\s+)?JOIN|FULL\s+(?:OUTER\s+)?JOIN|CROSS\s+JOIN|JOIN|CROSS\s+APPLY|OUTER\s+APPLY)\s+([\w.\[\]#@]+|\()/gi, j;
    while ((j = jre.exec(s))) {
      var k = j[1].toUpperCase().replace(/\s+/g, " "), tbl = j[2] === "(" ? "subquery" : shortName(j[2]);
      var key = /APPLY/.test(k) ? "APPLY" : /^CROSS JOIN/.test(k) ? "CROSS" : /^(LEFT|RIGHT|FULL)/.test(k) ? "LEFT" : "INNER";
      if (joins[key].indexOf(tbl) < 0) joins[key].push(tbl);
    }
    if (joins.INNER.length) log.push({ t: "INNER JOIN to " + list(joins.INNER) + (joins.INNER.length === 1 && joins.INNER[0] === "PEOPLE" ? " for name" : "") + ": rows without a match are excluded", why: "Inner joins drop rows" });
    if (joins.LEFT.length) log.push({ t: "LEFT JOIN to " + list(joins.LEFT) + " keeps rows without a match (columns NULL)", why: "Outer joins" });
    if (joins.CROSS.length) log.push({ t: "CROSS JOIN to " + list(joins.CROSS) + " (expected to return one row)", why: "Cross join multiplies rows unless it returns one row" });
    if (joins.APPLY.length) log.push({ t: (joins.APPLY.length > 1 ? "APPLYs" : "APPLY") + " to " + list(joins.APPLY), why: "APPLY" });
    // aggregates
    var aggs = []; (top.match(/\b(MIN|MAX|SUM|COUNT|AVG|STRING_AGG)\s*\(/gi) || []).forEach(function (a) { a = a.replace(/\s*\($/, "").toUpperCase() + "()"; if (aggs.indexOf(a) < 0) aggs.push(a); });
    if (grouped && aggs.length) log.push({ t: list(aggs) + " with GROUP BY collapses multiple entries to one row per group", why: "Aggregation in the outer query" });
    // date formats
    var cf = raw.match(/CONVERT\s*\(\s*N?VARCHAR\s*\(\s*\d+\s*\)\s*,\s*[^,]+,\s*(\d+)\s*\)(\s*AS\s+\[?(\w+)\]?)?/gi) || [];
    cf.forEach(function (c) { var mm = /,\s*(\d+)\s*\)(?:\s*AS\s+\[?(\w+)\]?)?$/i.exec(c), st = STYLE[mm[1]]; if (st) log.push({ t: (mm[2] || "Date") + " as " + st, why: "CONVERT style " + mm[1] }); });
    // EBS packages / functions
    var pk = []; (s.match(/\b([A-Z][\w]*_PKG)\.\w+\s*\(/gi) || []).forEach(function (x) { var n = x.split(".")[0].toUpperCase(); if (pk.indexOf(n) < 0) pk.push(n); });
    if (pk.length) log.push({ t: "Uses " + list(pk) + " functions", why: "Package calls" });
    // order
    var ob = /\bORDER\s+BY\s+([\s\S]+?)(?:;|\bOPTION\b|$)/i.exec(top);
    if (ob) log.push({ t: "Ordered by " + ob[1].replace(/\s+/g, " ").trim().replace(/;$/, ""), why: "ORDER BY" });

    // ---- notes ----
    var declares = raw.match(/^\s*(--\s*)?DECLARE\s+@\w+[^\n]*/gim) || [];
    if (declares.length) notes.push({ t: declares.some(function (d) { return !/^\s*--/.test(d); }) ? "Comment out / remove DECLARE when used in SSRS dataset" : "Remove DECLARE when used in SSRS dataset", why: "Has DECLARE lines" });
    declares.forEach(function (d) {
      var mm = /DECLARE\s+(@\w+)\s+(n?varchar|n?char)/i.exec(d); if (!mm) return;
      var p = mm[1], re = new RegExp(p.replace("@", "@") + "\\s*[+\\-*/]\\s*(\\d+)", "i"), hit = re.exec(strip(raw));
      if (hit) notes.push({ t: p + " is " + mm[2].toLowerCase() + ", but " + hit[0].replace(/^@\w+\s*/, "") + " implicitly converts it to int. Fine for numeric values, but fails on non-numeric input. CAST explicitly?", why: "Text parameter used in arithmetic" });
    });
    var ins = raw.replace(/\/\*[\s\S]*?\*\//g, "").match(/(?:\w+\.)?(\w+)\s+IN\s*\(\s*'[^)]*\)/gi) || [];
    ins.forEach(function (x) { var n = (x.match(/'/g) || []).length / 2; if (n >= 5) notes.push({ t: /^(?:\w+\.)?(\w+)/.exec(x)[1].toUpperCase() + " list hardcoded (" + n + " codes). Move to a lookup table / VERIFIERS if it changes each year?", why: "Long IN list" }); });
    if (/\bVERIFIERS\b/i.test(s) && !/DOMAIN/i.test(s)) notes.push({ t: "VERIFIERS joined without a domain filter. Check codes don't clash across domains?", why: "VERIFIERS has codes for many domains" });
    if (/\bSELECT\s+(\w+\.)?\*/i.test(s)) notes.push({ t: "Uses SELECT *. List the columns so the SSRS dataset doesn't break if the table changes?", why: "SELECT *" });
    if (/\bNOLOCK\b/i.test(s)) notes.push({ t: "NOLOCK hints can read uncommitted or duplicated rows. OK for this report?", why: "NOLOCK" });
    if (/\bDISTINCT\b/i.test(top)) notes.push({ t: "DISTINCT used. Check it isn't hiding duplicate rows from a join?", why: "DISTINCT" });
    if (/\bGETDATE\s*\(\)/i.test(s)) notes.push({ t: "Uses GETDATE(), so results change day to day. Parameterise the date if the report needs re-running for a past date?", why: "GETDATE()" });
    return { log: log, notes: notes, params: params };
  }

var EX1 = [
    "--DECLARE @CALOCC nvarchar(2) = '27';",
    "--DECLARE @DEPT   nvarchar(10) = 'CREATIVE';",
    "",
    "SELECT",
    "    p.PERSON_CODE,",
    "    p.FORENAME,",
    "    p.SURNAME,",
    "    uio.FES_UINS_INSTANCE_CODE AS COURSE_CODE,",
    "    COUNT(rm.ID)                AS SESSIONS,",
    "    SUM(CASE WHEN rm.ATTENDANCE_CODE IN ('/', 'L') THEN 1 ELSE 0 END) AS PRESENT,",
    "    CONVERT(VARCHAR(10), MAX(rm.SESSION_DATE), 103) AS LAST_SESSION",
    "FROM PEOPLE_UNITS pu",
    "INNER JOIN PEOPLE p ON p.PERSON_CODE = pu.PERSON_CODE",
    "INNER JOIN UNIT_INSTANCE_OCCURRENCES uio ON uio.UIO_ID = pu.UIO_ID",
    "LEFT JOIN REGISTER_MARKS rm ON rm.PEOPLE_UNIT_ID = pu.ID",
    "WHERE pu.CALOCC_OCCURRENCE_CODE LIKE '%' + @CALOCC",
    "  AND uio.OWNING_ORGANISATION = @DEPT",
    "  AND pu.PROGRESS_STATUS = 'A'",
    "  AND uio.FES_UINS_INSTANCE_CODE IN ('DEMO01', 'DEMO02', 'DEMO03', 'DEMO04', 'DEMO05', 'DEMO06')",
    "GROUP BY p.PERSON_CODE, p.FORENAME, p.SURNAME, uio.FES_UINS_INSTANCE_CODE",
    "ORDER BY p.SURNAME, p.FORENAME;"
  ].join("\n");
var EX2 = [
    "/*" + "=".repeat(148),
    " ".repeat(52) + "BI_DemoExamClashes",
    "",
    "LR - Created. One row per learner with two or more exams starting at the same time on @EXAM_DATE | 03/10/26",
    "LR - INNER JOIN to PEOPLE for name; confirmed entries only | 03/10/26",
    "",
    "Remove DECLARE when used in SSRS dataset",
    "",
    "=".repeat(150) + "*/",
    "",
    "--DECLARE @EXAM_DATE DATE = '2027-06-14';",
    "",
    "SELECT",
    "    p.PERSON_CODE,",
    "    p.SURNAME,",
    "    p.FORENAME,",
    "    ee.START_TIME,",
    "    COUNT(*) AS EXAMS_AT_ONCE,",
    "    STRING_AGG(ee.EXAM_CODE, ', ') AS EXAM_CODES",
    "FROM EXAM_ENTRIES ee",
    "INNER JOIN PEOPLE p ON p.PERSON_CODE = ee.PERSON_CODE",
    "INNER JOIN VERIFIERS v ON v.LOW_VALUE = ee.SPCL_REASON",
    "WHERE ee.CONFIRMED = 'Y'",
    "  AND ee.EXAM_DATE = @EXAM_DATE",
    "GROUP BY p.PERSON_CODE, p.SURNAME, p.FORENAME, ee.START_TIME",
    "HAVING COUNT(*) > 1",
    "ORDER BY ee.START_TIME, p.SURNAME;"
  ].join("\n");

export { readBlock, analyse, EX1, EX2 };

export function fmtToday(f) {
var d = new Date(), dd = ("0" + d.getDate()).slice(-2), mm = ("0" + (d.getMonth() + 1)).slice(-2), y = String(d.getFullYear());
  return f === "dd/mm/yyyy" ? dd + "/" + mm + "/" + y : f === "yyyy-mm-dd" ? y + "-" + mm + "-" + dd : dd + "/" + mm + "/" + y.slice(2);
}

// o: { sql, existing, title, who, date, hist (lines), add (entries), notes (lines), width, indent, blockOnly }
export function build(o) {
var W = Math.max(40, Math.min(300, parseInt(o.width, 10) || 150)), IND = Math.max(0, Math.min(120, parseInt(o.indent, 10) || 0));
var who = (o.who || "").trim() || "XX", date = (o.date || "").trim();
var body = o.existing ? o.existing.rest : o.sql;
var hist = o.hist.slice();
  o.add.forEach(function (t) { hist.push(who + " - " + t + " | " + date); });
var L = ["/*" + "=".repeat(W - 2), " ".repeat(IND) + ((o.title || "").trim() || "BI_ReportName"), ""];
  hist.forEach(function (h) { L.push(h); });
  if (hist.length) L.push("");
  o.notes.forEach(function (n) { L.push(n); });
  if (o.notes.length) L.push("");
  L.push("=".repeat(W) + "*/");
var blk = L.join("\n");
  return o.blockOnly ? blk : blk + "\n\n" + body.replace(/^\s*\n/, "").replace(/^\s+(?=\S)/, function (m) { return m.indexOf("\n") >= 0 ? "" : m; });
}
