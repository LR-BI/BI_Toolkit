// Query Plan Reader: parse a .sqlplan and list what to look at. Ported from the original page.
/* eslint-disable no-useless-escape */
// ---------- XML helpers ----------
function kids(el, name) { var out = []; for (var c = el.firstElementChild; c; c = c.nextElementSibling) if (!name || c.localName === name) out.push(c); return out; }
function kid(el, name) { return kids(el, name)[0] || null; }
function all(el, name) { return Array.prototype.slice.call(el.getElementsByTagNameNS("*", name)); }
function num(v) { var n = parseFloat(v); return isNaN(n) ? null : n; }
function clean(s) { return String(s || "").replace(/[\[\]]/g, ""); }
function fmt(n) { if (n === null || n === undefined) return ""; return Math.round(n).toLocaleString(); }
function fmtCost(n) { return n < 0.01 ? n.toFixed(4) : n.toFixed(2); }

// ---------- Parse ----------
function parsePlan(text) {
  text = String(text || "").replace(/^\uFEFF/, "").replace(/^\s*<\?xml[^>]*\?>/, "").trim();
  var doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("That isn't valid XML.");
  var root = doc.documentElement;
  if (root.localName !== "ShowPlanXML") throw new Error("That doesn't look like an execution plan (no ShowPlanXML).");
  var stmts = all(root, "StmtSimple").filter(function (s) { return kid(s, "QueryPlan"); }).map(parseStmt);
  if (!stmts.length) throw new Error("No statements with a plan found.");
  return { build: root.getAttribute("Build") || "", stmts: stmts };
}

function parseStmt(s) {
  var qp = kid(s, "QueryPlan");
  var st = {
    text: s.getAttribute("StatementText") || "", type: s.getAttribute("StatementType") || "",
    cost: num(s.getAttribute("StatementSubTreeCost")) || 0, qp: qp,
    dop: num(qp.getAttribute("DegreeOfParallelism")), compile: num(qp.getAttribute("CompileTime")),
    ops: [], actual: false
  };
  var ts = kid(qp, "QueryTimeStats");
  if (ts) { st.cpu = num(ts.getAttribute("CpuTime")); st.elapsed = num(ts.getAttribute("ElapsedTime")); st.udfCpu = num(ts.getAttribute("UdfCpuTime")); }
  var mg = kid(qp, "MemoryGrantInfo");
  if (mg) { st.grant = num(mg.getAttribute("GrantedMemory")); st.used = num(mg.getAttribute("MaxUsedMemory")); }
  st.planWarnings = [];
  var pw = kid(qp, "Warnings");
  if (pw) kids(pw).forEach(function (w) { st.planWarnings.push(w); });
  st.missing = [];
  all(qp, "MissingIndexGroup").forEach(function (g) {
    kids(g, "MissingIndex").forEach(function (mi) {
      var m = { impact: num(g.getAttribute("Impact")), db: mi.getAttribute("Database"), schema: mi.getAttribute("Schema"), table: mi.getAttribute("Table"), eq: [], ineq: [], inc: [] };
      kids(mi, "ColumnGroup").forEach(function (cg) {
        var u = cg.getAttribute("Usage"), cols = kids(cg, "Column").map(function (c) { return c.getAttribute("Name"); });
        if (u === "EQUALITY") m.eq = cols; else if (u === "INEQUALITY") m.ineq = cols; else if (u === "INCLUDE") m.inc = cols;
      });
      st.missing.push(m);
    });
  });
  var top = kid(qp, "RelOp");
  if (top) st.root = parseOp(top, 0, st);
  if (!st.cost && st.root) st.cost = st.root.sub;
  st.ops.forEach(function (o) {
    var childSum = o.children.reduce(function (a, c) { return a + c.sub; }, 0);
    o.own = Math.max(0, o.sub - childSum);
    o.pct = st.cost ? o.own / st.cost * 100 : 0;
  });
  return st;
}

function parseOp(el, depth, st) {
  var g = function (a) { return el.getAttribute(a); };
  var rb = num(g("EstimateRebinds")) || 0, rw = num(g("EstimateRewinds")) || 0;
  var op = {
    id: g("NodeId"), phys: g("PhysicalOp") || "", logical: g("LogicalOp") || "", depth: depth,
    estRows: num(g("EstimateRows")) || 0, sub: num(g("EstimatedTotalSubtreeCost")) || 0,
    estExecs: 1 + rb + rw, estRead: num(g("EstimatedRowsRead")), tableCard: num(g("TableCardinality")),
    parallel: g("Parallel") === "1" || g("Parallel") === "true",
    children: [], warnings: [], udfs: [], out: [], preds: [], seeks: [], obj: null, lookup: false, remote: null, flags: []
  };
  op.estTotal = op.estRows * op.estExecs;
  st.ops.push(op);

  var rti = kid(el, "RunTimeInformation");
  if (rti) {
    st.actual = true; op.actual = true;
    var rows = 0, ex = 0, read = 0, lr = 0, hasRead = false;
    kids(rti, "RunTimeCountersPerThread").forEach(function (t) {
      rows += num(t.getAttribute("ActualRows")) || 0;
      ex += num(t.getAttribute("ActualExecutions")) || 0;
      if (t.getAttribute("ActualRowsRead") !== null) { hasRead = true; read += num(t.getAttribute("ActualRowsRead")) || 0; }
      lr += num(t.getAttribute("ActualLogicalReads")) || 0;
    });
    op.actRows = rows; op.actExecs = ex; op.actRead = hasRead ? read : null; op.logicalReads = lr;
  }
  var w = kid(el, "Warnings"); if (w) kids(w).forEach(function (x) { op.warnings.push(x); });
  var ol = kid(el, "OutputList"); if (ol) op.out = kids(ol, "ColumnReference").map(function (c) { return c.getAttribute("Column"); });

  (function walk(node) {
    for (var c = node.firstElementChild; c; c = c.nextElementSibling) {
      var n = c.localName;
      if (n === "RelOp") { op.children.push(parseOp(c, depth + 1, st)); continue; }
      if (n === "RunTimeInformation" || n === "Warnings" || n === "OutputList") continue;
      if (n === "Object" && !op.obj) op.obj = { db: c.getAttribute("Database"), schema: c.getAttribute("Schema"), table: c.getAttribute("Table"), index: c.getAttribute("Index"), alias: c.getAttribute("Alias"), kind: c.getAttribute("IndexKind") };
      if ((n === "IndexScan") && c.getAttribute("Lookup") === "1") op.lookup = true;
      if (n === "Predicate") { var so = c.getElementsByTagNameNS("*", "ScalarOperator")[0]; if (so && so.getAttribute("ScalarString")) op.preds.push(so.getAttribute("ScalarString")); }
      if (n === "SeekPredicates") {
        all(c, "ScalarOperator").forEach(function (so) { var s = so.getAttribute("ScalarString"); if (s) op.seeks.push(s); });
        all(c, "RangeColumns").forEach(function (rc) { kids(rc, "ColumnReference").forEach(function (cr) { op.seekCols = (op.seekCols || []).concat(cr.getAttribute("Column")); }); });
        continue;
      }
      if (n === "UserDefinedFunction") op.udfs.push(c.getAttribute("FunctionName"));
      if (n === "RemoteQuery" || n === "RemoteScan" || n === "RemoteRange" || n === "RemoteFetch" || n === "RemoteModify") {
        op.remote = { source: c.getAttribute("RemoteSource") || c.getAttribute("RemoteObject") || "", query: c.getAttribute("RemoteQuery") || "" };
      }
      walk(c);
    }
  })(el);
  if (/Lookup/.test(op.phys)) op.lookup = true;
  if (/^Remote/.test(op.phys) && !op.remote) op.remote = { source: "", query: "" };
  return op;
}

function rowsOf(o) { return o.actual ? o.actRows : o.estTotal; }
function execsOf(o) { return o.actual ? o.actExecs : o.estExecs; }
function objName(o) {
  if (!o.obj) return "";
  var t = clean(o.obj.table), a = clean(o.obj.alias), ix = clean(o.obj.index);
  return (t || "") + (a && a !== t ? " " + a : "") + (ix ? " · " + ix : "");
}
function label(o) { return o.phys + (o.logical && o.logical !== o.phys ? " (" + o.logical + ")" : ""); }

// ---------- Findings ----------
function findings(st) {
  var F = [];
  function add(sev, op, title, msg, fix, score) { F.push({ sev: sev, op: op, title: title, msg: msg, fix: fix || "", score: score || 0 }); if (op) op.flags.push(title); }
  var ops = st.ops;

  // Scalar UDFs
  var udf = {};
  ops.forEach(function (o) { o.udfs.forEach(function (n) { (udf[n] = udf[n] || []).push(o); }); });
  Object.keys(udf).forEach(function (n) {
    var o = udf[n][0], short = clean(n).split(".").pop();
    add("warn", o, "Scalar function " + short + "() in the plan",
      "Scalar functions usually run once per row and hide their cost from the plan" + (st.udfCpu ? " (here they used " + fmt(st.udfCpu) + " ms of CPU)" : "") +
      ". They also block parallelism and make row estimates guesses. If it returns the same value every time, work it out once first.",
      "DECLARE @v int = " + clean(n).split(".").slice(-2).join(".") + "();\n-- then use @v in the query instead of calling the function", 900);
  });

  // Plan-level warnings
  st.planWarnings.forEach(function (w) {
    var n = w.localName;
    if (n === "PlanAffectingConvert") {
      var issue = w.getAttribute("ConvertIssue"), ex = w.getAttribute("Expression") || "";
      add(issue === "Seek Plan" ? "warn" : "info", null, "Type conversion: " + issue,
        (issue === "Seek Plan" ? "A column is being converted to another type, which can stop an index seek. " : "A conversion may affect row estimates. ") +
        "Usually a join or filter between two different types (e.g. varchar vs nvarchar, int vs varchar). Make both sides the same type.\n" + ex, "", issue === "Seek Plan" ? 700 : 100);
    } else if (n === "NoJoinPredicate") {
      add("warn", null, "Join with no join condition", "Every row is matched to every row. Check for a missing ON condition.", "", 950);
    } else if (n === "MemoryGrantWarning") {
      add("info", null, "Memory grant: " + (w.getAttribute("GrantWarningKind") || ""), "Requested " + fmt(num(w.getAttribute("RequestedMemory"))) + " KB, granted " + fmt(num(w.getAttribute("GrantedMemory"))) + " KB, used " + fmt(num(w.getAttribute("MaxUsedMemory"))) + " KB. Bad row estimates are the usual cause.", "", 200);
    } else if (n === "UnmatchedIndexes") {
      add("info", null, "Filtered index not used", "A filtered index couldn't be used, often because the filter uses a variable or parameter.", "", 100);
    } else {
      add("info", null, "Plan warning: " + n, attrs(w), "", 100);
    }
  });

  // Estimate vs actual, per run. Only report where it first goes wrong.
  ops.forEach(function (o) {
    if (!o.actual) return;
    var est = o.estRows, act = o.actExecs ? o.actRows / o.actExecs : 0;
    var ratio = Math.max(act / Math.max(est, 1), est / Math.max(act, 1));
    if (Math.max(est, act) >= 100 && ratio >= 10) { o.estOff = act > est ? "under" : "over"; o.estRatio = ratio; }
  });
  ops.forEach(function (o) {
    if (!o.estOff) return;
    o.flags.push("estimate " + Math.round(o.estRatio) + "×");
    if (o.children.some(function (c) { return c.estOff; })) return;
    var perRun = o.actExecs > 1;
    F.push({ sev: "warn", op: o, title: "Row estimate " + (o.estOff === "under" ? "too low" : "too high") + " (" + Math.round(o.estRatio) + "×)",
      msg: "Estimated " + fmt(o.estRows) + " rows" + (perRun ? " per run" : "") + ", actually " + fmt(o.actExecs ? o.actRows / o.actExecs : 0) + ". This is where the estimate first goes wrong; the steps above inherit it (marked red in the tree). Bad estimates lead to the wrong join type, too little memory and spills. Common causes: functions or variables in the filter, table variables, out-of-date statistics, complex OR logic.",
      fix: o.preds.length ? "Filter here: " + o.preds.join("\n") : "", score: 400 + Math.min(o.estRatio, 1000) / 10, estGroup: true });
  });

  ops.forEach(function (o) {
    var rows = rowsOf(o), ex = execsOf(o);

    // Op warnings
    o.warnings.forEach(function (w) {
      var n = w.localName;
      if (n === "SpillToTempDb" || n === "SortSpillDetails" || n === "HashSpillDetails" || n === "ExchangeSpillDetails") {
        if (!o._spill) { o._spill = 1; add("warn", o, label(o) + " spilled to tempdb", "It ran out of memory and wrote to disk, which is slow. Usually caused by the row estimate being too low, so fix the estimate first.", "", 650 + o.pct); }
      } else if (n === "NoJoinPredicate") {
        add("warn", o, "Join with no join condition", "Every row is matched to every row. Check for a missing ON condition.", "", 950);
      } else if (n === "ColumnsWithNoStatistics") {
        add("info", o, "Columns with no statistics", "SQL Server is guessing row counts for some columns here.", "", 150);
      } else if (n !== "PlanAffectingConvert") {
        add("info", o, "Warning: " + n, attrs(w), "", 100);
      }
    });

    // Implicit conversions in predicates
    var allPreds = o.preds.concat(o.seeks).join(" ");
    if (/CONVERT_IMPLICIT/.test(allPreds) && !st.planWarnings.some(function (w) { return w.localName === "PlanAffectingConvert"; })) {
      add("info", o, "Implicit conversion in a predicate", "A column is converted to match the other side's type. If that's the indexed column it can stop a seek. Make the types match.", "", 300);
    }

    // Scans that filter a lot
    if (/Scan/.test(o.phys) && !/Constant|Remote/.test(o.phys) && !o.lookup) {
      var read = o.actRead !== null && o.actRead !== undefined ? o.actRead : (o.estRead || o.tableCard || null);
      if (o.preds.length && read && read >= 10000 && rows < read * 0.2) {
        add("warn", o, "Scan reads " + fmt(read) + " rows to return " + fmt(rows),
          "It reads the whole " + (o.obj ? clean(o.obj.table) : "table") + " and throws most rows away. An index on the filtered columns lets SQL Server go straight to the rows it needs.",
          "Filter: " + o.preds.join("\n"), 500 + o.pct);
      } else if (read && read >= 100000 && o.pct >= 10) {
        add("info", o, "Large scan of " + (o.obj ? clean(o.obj.table) : "a table"), fmt(read) + " rows read, " + Math.round(o.pct) + "% of the cost. Fine if you need every row; otherwise filter earlier.", "", 300 + o.pct);
      }
    }

    // Lookups
    if (o.lookup && ex >= 100) {
      add("warn", o, o.phys + " ran " + fmt(ex) + " times",
        "For each row found by the index, SQL Server goes back to the table to fetch more columns. Adding those columns to the index as INCLUDE columns removes the lookup.",
        o.out.length ? "Columns fetched: " + o.out.join(", ") + "\n-- add them as INCLUDE (...) on the index used by the seek above" : "", 450 + o.pct);
    }

    // Join fan-out
    if (o.children.length >= 2 && /Join|Apply/.test(o.logical) && !/Semi|Anti/.test(o.logical)) {
      var mins = Math.min.apply(null, o.children.map(rowsOf)), r = rows;
      if (r >= 1000 && mins > 0 && r >= mins * 1.5) {
        add("info", o, "Join multiplies rows ×" + (r / mins).toFixed(1),
          "This join outputs " + fmt(r) + " rows from a " + fmt(mins) + "-row input, so some rows match more than once (one-to-many). Expected if you want that detail; if a later DISTINCT or GROUP BY undoes it, fix the join instead.", "", 250 + (r / mins));
      }
    }

    // Remote
    if (o.remote) {
      add("info", o, "Linked server step (" + o.phys + ")", "The work on the other server isn't in this plan. " + fmt(rows) + " rows came across the link. If that's more than you need, filter on the remote side, e.g. with OPENQUERY.", o.remote.query ? "Remote query:\n" + o.remote.query : "", 350 + o.pct);
    }

    // Spools
    if (/Spool/.test(o.phys) && o.pct >= 5) {
      add("info", o, o.phys + " (" + o.logical + ")", (/Index Spool/.test(o.phys) ? "SQL Server is building a temporary index while the query runs. That usually means a real index is missing. " : "SQL Server is saving rows to a temporary work table to reuse them. ") + Math.round(o.pct) + "% of cost.", "", 300 + o.pct);
    }

    // Expensive sorts
    if (o.phys === "Sort" && o.pct >= 20) {
      add("info", o, "Sort is " + Math.round(o.pct) + "% of the cost", "Check whether the ORDER BY, DISTINCT, GROUP BY or merge join needs it. An index already in that order can remove it.", "", 200 + o.pct);
    }
  });

  // Top costly operators
  ops.slice().sort(function (a, b) { return b.own - a.own; }).slice(0, 3).forEach(function (o, i) {
    if (o.pct >= 15 && st.cost >= 1) F.push({ sev: "info", op: o, title: (i === 0 ? "Most expensive step: " : "Costly step: ") + label(o) + " " + Math.round(o.pct) + "%", msg: objName(o) ? "On " + objName(o) + "." : "", fix: "", score: 150 + o.pct });
  });

  // Missing indexes
  if (st.missing.length) F.push({ sev: "warn", op: null, title: st.missing.length + " missing index suggestion" + (st.missing.length > 1 ? "s" : ""), msg: "Best estimated gain " + Math.round(Math.max.apply(null, st.missing.map(function (m) { return m.impact || 0; }))) + "%. See the CREATE INDEX statements below.", fix: "", score: 480, jump: "mixWrap" });

  // Memory grant far bigger than used
  if (st.grant && st.used !== undefined && st.grant > 10240 && st.used * 10 < st.grant) {
    F.push({ sev: "info", op: null, title: "Memory grant much bigger than needed", msg: "Granted " + fmt(st.grant) + " KB but used " + fmt(st.used) + " KB. Usually a row estimate that's too high. Big grants make other queries wait.", fix: "", score: 150 });
  }

  // Cap estimate warnings at 5 (keep biggest)
  var estF = F.filter(function (f) { return f.estGroup; }).sort(function (a, b) { return b.score - a.score; });
  var drop = estF.slice(5);
  F = F.filter(function (f) { return drop.indexOf(f) < 0; });
  if (drop.length) F.push({ sev: "info", op: null, title: drop.length + " more places where estimates go wrong", msg: "See the Actual rows column in the tree; they're marked in red.", fix: "", score: 1 });

  F.sort(function (a, b) { return (a.sev === b.sev ? 0 : a.sev === "warn" ? -1 : 1) || b.score - a.score; });
  return F;
}
function attrs(el) { var a = []; for (var i = 0; i < el.attributes.length; i++) a.push(el.attributes[i].name + "=" + el.attributes[i].value); return a.join(", "); }

function createIndex(m) {
  var t = clean(m.table), keys = m.eq.concat(m.ineq).map(clean);
  var name = ("IX_" + t + "_" + keys.join("_")).replace(/[^A-Za-z0-9_]/g, "_").slice(0, 120);
  var s = "-- Estimated gain " + Math.round(m.impact || 0) + "%" + (m.ineq.length ? ". Equality columns first, then range (inequality) columns." : "") + "\n" +
    "CREATE NONCLUSTERED INDEX [" + name + "]\n    ON " + m.schema + "." + m.table + " (" + m.eq.concat(m.ineq).join(", ") + ")";
  if (m.inc.length) s += "\n    INCLUDE (" + m.inc.join(", ") + ")";
  return s + ";";
}

// ---------- Sample ----------
var NS = 'xmlns="http://schemas.microsoft.com/sqlserver/2004/07/showplan"';
function rti(rows, ex, read) { return '<RunTimeInformation><RunTimeCountersPerThread Thread="0" ActualRows="' + rows + '" ActualExecutions="' + ex + '"' + (read !== undefined ? ' ActualRowsRead="' + read + '"' : '') + ' ActualLogicalReads="0"/></RunTimeInformation>'; }
function cols(list) { return '<OutputList>' + list.map(function (c) { var p = c.split("."); return '<ColumnReference Table="[' + p[0] + ']" Column="' + p[1] + '"/>'; }).join("") + '</OutputList>'; }
var SAMPLE =
'<?xml version="1.0" encoding="utf-16"?>\n<ShowPlanXML ' + NS + ' Version="1.564" Build="16.0.4000.1"><BatchSequence><Batch><Statements>' +
'<StmtSimple StatementId="1" StatementType="SELECT" StatementSubTreeCost="18.4" StatementEstRows="120" StatementText="SELECT p.PERSON_CODE, p.SURNAME, pu.UIO_ID, la.AIM_TYPE&#10;FROM PEOPLE p&#10;JOIN PEOPLE_UNITS pu ON pu.PERSON_CODE = p.PERSON_CODE&#10;LEFT JOIN LEARNER_AIMS la ON la.PEOPLE_UNITS_ID = pu.ID&#10;WHERE pu.CALOCC = dbo.fn_CurrentCALOCC()&#10;  AND p.SURNAME LIKE \'S%\'&#10;ORDER BY p.SURNAME">' +
'<QueryPlan DegreeOfParallelism="1" CompileTime="14" CompileCPU="12">' +
'<Warnings><PlanAffectingConvert ConvertIssue="Seek Plan" Expression="CONVERT_IMPLICIT(nvarchar(20),[pu].[PERSON_CODE],0)=[p].[PERSON_CODE]"/></Warnings>' +
'<MemoryGrantInfo GrantedMemory="1024" MaxUsedMemory="1024" RequestedMemory="1024"/>' +
'<QueryTimeStats CpuTime="1450" ElapsedTime="1620" UdfCpuTime="610" UdfElapsedTime="640"/>' +
'<MissingIndexes><MissingIndexGroup Impact="78.4"><MissingIndex Database="[EBS_DEMO]" Schema="[dbo]" Table="[PEOPLE_UNITS]"><ColumnGroup Usage="EQUALITY"><Column Name="[CALOCC]" ColumnId="9"/></ColumnGroup><ColumnGroup Usage="INCLUDE"><Column Name="[ID]" ColumnId="1"/><Column Name="[PERSON_CODE]" ColumnId="2"/><Column Name="[UIO_ID]" ColumnId="3"/></ColumnGroup></MissingIndex></MissingIndexGroup></MissingIndexes>' +
'<RelOp NodeId="0" PhysicalOp="Sort" LogicalOp="Sort" EstimateRows="120" EstimatedTotalSubtreeCost="18.4">' + cols(["p.PERSON_CODE", "p.SURNAME", "pu.UIO_ID", "la.AIM_TYPE"]) +
'<Warnings><SpillToTempDb SpillLevel="1" SpilledThreadCount="1"/></Warnings>' + rti(9600, 1) + '<Sort Distinct="0">' +
'<RelOp NodeId="1" PhysicalOp="Hash Match" LogicalOp="Right Outer Join" EstimateRows="120" EstimatedTotalSubtreeCost="16.3">' + cols(["p.PERSON_CODE", "p.SURNAME", "pu.UIO_ID", "la.AIM_TYPE"]) + rti(9600, 1) + '<Hash>' +
  '<RelOp NodeId="2" PhysicalOp="Clustered Index Scan" LogicalOp="Clustered Index Scan" EstimateRows="250000" EstimatedRowsRead="250000" TableCardinality="250000" EstimatedTotalSubtreeCost="6.8">' + cols(["la.PEOPLE_UNITS_ID", "la.AIM_TYPE"]) + rti(250000, 1, 250000) +
    '<IndexScan Ordered="0"><Object Database="[EBS_DEMO]" Schema="[dbo]" Table="[LEARNER_AIMS]" Index="[PK_LEARNER_AIMS]" Alias="[la]" IndexKind="Clustered"/></IndexScan></RelOp>' +
  '<RelOp NodeId="3" PhysicalOp="Nested Loops" LogicalOp="Inner Join" EstimateRows="120" EstimatedTotalSubtreeCost="9.2">' + cols(["p.PERSON_CODE", "p.SURNAME", "pu.ID", "pu.UIO_ID"]) + rti(4800, 1) + '<NestedLoops Optimized="0">' +
    '<RelOp NodeId="4" PhysicalOp="Nested Loops" LogicalOp="Inner Join" EstimateRows="120" EstimatedTotalSubtreeCost="5.6">' + cols(["p.PERSON_CODE", "pu.ID", "pu.UIO_ID"]) + rti(4800, 1) + '<NestedLoops Optimized="0">' +
      '<RelOp NodeId="5" PhysicalOp="Clustered Index Scan" LogicalOp="Clustered Index Scan" EstimateRows="120" EstimatedRowsRead="900000" TableCardinality="900000" EstimatedTotalSubtreeCost="4.9">' + cols(["pu.ID", "pu.PERSON_CODE", "pu.UIO_ID"]) + rti(4800, 1, 900000) +
        '<IndexScan Ordered="0"><Object Database="[EBS_DEMO]" Schema="[dbo]" Table="[PEOPLE_UNITS]" Index="[PK_PEOPLE_UNITS]" Alias="[pu]" IndexKind="Clustered"/>' +
        '<Predicate><ScalarOperator ScalarString="[EBS_DEMO].[dbo].[PEOPLE_UNITS].[CALOCC] as [pu].[CALOCC]=[EBS_DEMO].[dbo].[fn_CurrentCALOCC]()"><Compare CompareOp="EQ"><ScalarOperator><UserDefinedFunction FunctionName="[EBS_DEMO].[dbo].[fn_CurrentCALOCC]"/></ScalarOperator></Compare></ScalarOperator></Predicate></IndexScan></RelOp>' +
      '<RelOp NodeId="6" PhysicalOp="Index Seek" LogicalOp="Index Seek" EstimateRows="1" EstimateRebinds="119" EstimateRewinds="0" EstimatedTotalSubtreeCost="0.6">' + cols(["p.PERSON_CODE"]) + rti(4800, 4800) +
        '<IndexScan Ordered="1"><Object Database="[EBS_DEMO]" Schema="[dbo]" Table="[PEOPLE]" Index="[IX_PEOPLE_PERSON_CODE]" Alias="[p]" IndexKind="NonClustered"/>' +
        '<SeekPredicates><SeekPredicateNew><SeekKeys><Prefix ScanType="EQ"><RangeColumns><ColumnReference Table="[p]" Column="PERSON_CODE"/></RangeColumns><RangeExpressions><ScalarOperator ScalarString="CONVERT_IMPLICIT(nvarchar(20),[EBS_DEMO].[dbo].[PEOPLE_UNITS].[PERSON_CODE] as [pu].[PERSON_CODE],0)"/></RangeExpressions></Prefix></SeekKeys></SeekPredicateNew></SeekPredicates></IndexScan></RelOp>' +
    '</NestedLoops></RelOp>' +
    '<RelOp NodeId="7" PhysicalOp="Key Lookup" LogicalOp="Key Lookup" EstimateRows="1" EstimateRebinds="119" EstimateRewinds="0" EstimatedTotalSubtreeCost="3.5">' + cols(["p.SURNAME", "p.FORENAME"]) + rti(4800, 4800) +
      '<IndexScan Lookup="1" Ordered="1"><Object Database="[EBS_DEMO]" Schema="[dbo]" Table="[PEOPLE]" Index="[PK_PEOPLE]" Alias="[p]" IndexKind="Clustered"/>' +
      '<Predicate><ScalarOperator ScalarString="[EBS_DEMO].[dbo].[PEOPLE].[SURNAME] as [p].[SURNAME] like N\'S%\'"/></Predicate></IndexScan></RelOp>' +
  '</NestedLoops></RelOp>' +
'</Hash></RelOp>' +
'</Sort></RelOp></QueryPlan></StmtSimple></Statements></Batch></BatchSequence></ShowPlanXML>';


export { parsePlan, findings, label, objName, fmt, fmtCost, clean, attrs, createIndex, execsOf, SAMPLE };
