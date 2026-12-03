// Schema Map: tables, keys and links from INFORMATION_SCHEMA output, plus guessed links,
// join paths and Mermaid export. buildModel() returns everything for one pasted result.
/* eslint-disable no-useless-escape */
var GENERIC = { id: 1, code: 1, name: 1, key: 1, ref: 1, guid: 1, uid: 1, no: 1, number: 1, value: 1, type: 1, description: 1, status: 1 };


function qn(s) { return "[" + s.replace(/]/g, "]]") + "]"; }
export function prefixFor(srv, db) {
srv = (srv || "").trim(); db = (db || "").trim();
if (srv && db) return qn(srv) + "." + qn(db) + ".";
if (db) return qn(db) + ".";
return "";
}
export function sqlMain(p) {
var I = p + "INFORMATION_SCHEMA.";
return "-- Schema Map: columns (C), primary keys (P), foreign keys (F)\n" +
"SELECT 'C' AS Kind, c.TABLE_SCHEMA, c.TABLE_NAME, c.COLUMN_NAME,\n" +
"       CAST(c.DATA_TYPE + COALESCE('(' + CASE WHEN c.CHARACTER_MAXIMUM_LENGTH = -1 THEN 'max'\n" +
"            ELSE CAST(c.CHARACTER_MAXIMUM_LENGTH AS varchar(10)) END + ')', '') AS nvarchar(200)) AS Info,\n" +
"       CAST(c.IS_NULLABLE AS nvarchar(3)) AS IsNullable,\n" +
"       CAST(NULL AS nvarchar(128)) AS RefSchema, CAST(NULL AS nvarchar(128)) AS RefTable,\n" +
"       CAST(NULL AS nvarchar(128)) AS RefColumn, CAST(c.ORDINAL_POSITION AS bigint) AS Num\n" +
"FROM " + I + "COLUMNS c\n" +
"JOIN " + I + "TABLES t ON t.TABLE_SCHEMA = c.TABLE_SCHEMA AND t.TABLE_NAME = c.TABLE_NAME\n" +
"                     AND t.TABLE_TYPE = 'BASE TABLE'\n" +
"UNION ALL\n" +
"SELECT 'P', k.TABLE_SCHEMA, k.TABLE_NAME, k.COLUMN_NAME, NULL, NULL, NULL, NULL, NULL, k.ORDINAL_POSITION\n" +
"FROM " + I + "TABLE_CONSTRAINTS tc\n" +
"JOIN " + I + "KEY_COLUMN_USAGE k ON k.CONSTRAINT_SCHEMA = tc.CONSTRAINT_SCHEMA\n" +
"                               AND k.CONSTRAINT_NAME = tc.CONSTRAINT_NAME\n" +
"WHERE tc.CONSTRAINT_TYPE = 'PRIMARY KEY'\n" +
"UNION ALL\n" +
"SELECT 'F', f.TABLE_SCHEMA, f.TABLE_NAME, f.COLUMN_NAME, rc.CONSTRAINT_NAME, NULL,\n" +
"       u.TABLE_SCHEMA, u.TABLE_NAME, u.COLUMN_NAME, f.ORDINAL_POSITION\n" +
"FROM " + I + "REFERENTIAL_CONSTRAINTS rc\n" +
"JOIN " + I + "KEY_COLUMN_USAGE f ON f.CONSTRAINT_SCHEMA = rc.CONSTRAINT_SCHEMA\n" +
"                               AND f.CONSTRAINT_NAME = rc.CONSTRAINT_NAME\n" +
"JOIN " + I + "KEY_COLUMN_USAGE u ON u.CONSTRAINT_SCHEMA = rc.UNIQUE_CONSTRAINT_SCHEMA\n" +
"                               AND u.CONSTRAINT_NAME = rc.UNIQUE_CONSTRAINT_NAME\n" +
"                               AND u.ORDINAL_POSITION = f.ORDINAL_POSITION\n" +
"ORDER BY 1, 2, 3, 10;";
}
export function sqlRows(p) {
return "-- Row counts (R). Uses catalog views, not DMVs.\n" +
"SELECT 'R' AS Kind, s.name, t.name, NULL, NULL, NULL, NULL, NULL, NULL, SUM(p.rows)\n" +
"FROM " + p + "sys.tables t\n" +
"JOIN " + p + "sys.schemas s ON s.schema_id = t.schema_id\n" +
"JOIN " + p + "sys.partitions p ON p.object_id = t.object_id AND p.index_id IN (0, 1)\n" +
"GROUP BY s.name, t.name;";
}

// Everything below works on one loaded schema, held in S
export function buildModel(text, useInf, pfx) {
var S = { tables: {}, edges: [], prefix: pfx || "" };

// ---------- Parse ----------
function key(schema, table) { return (schema || "dbo") + "." + table; }
function show(k) { var t = S.tables[k]; return t ? (t.schema === "dbo" ? t.name : t.schema + "." + t.name) : k; }
function norm(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
function singular(s) { return /ies$/.test(s) ? s.slice(0, -3) + "y" : /(ss|us)$/.test(s) ? s : /s$/.test(s) ? s.slice(0, -1) : s; }
function baseType(t) { return String(t || "").toLowerCase().replace(/\(.*$/, "").replace(/^n?(var)?char$/, "char").replace(/^(tiny|small|big)?int$/, "int"); }

function parse(text) {
  var tables = {}, pks = [], fks = [], rows = [];
  text.split(/\r?\n/).forEach(function (line) {
    if (!line.trim()) return;
    var c = line.indexOf("\t") >= 0 ? line.split("\t") : line.split(",");
    c = c.map(function (x) { x = x.trim(); return x === "NULL" ? "" : x; });
    var kind = (c[0] || "").toUpperCase();
    if (kind === "C" && c.length >= 4) {
      var k = key(c[1], c[2]);
      if (!tables[k]) tables[k] = { schema: c[1] || "dbo", name: c[2], cols: [], pk: [], rows: null };
      tables[k].cols.push({ name: c[3], type: c[4] || "", nullable: (c[5] || "").toUpperCase() === "YES", ord: +c[9] || tables[k].cols.length + 1 });
    } else if (kind === "P") pks.push(c);
    else if (kind === "F") fks.push(c);
    else if (kind === "R") rows.push(c);
  });
  pks.forEach(function (c) { var t = tables[key(c[1], c[2])]; if (t && t.pk.indexOf(c[3]) < 0) t.pk.push(c[3]); });
  rows.forEach(function (c) { var t = tables[key(c[1], c[2])]; if (t) t.rows = +c[9] || 0; });
  Object.keys(tables).forEach(function (k) { tables[k].cols.sort(function (a, b) { return a.ord - b.ord; }); });

  var edges = [], byCon = {};
  fks.forEach(function (c) {
    var from = key(c[1], c[2]), to = key(c[6], c[7]);
    if (!tables[from] || !tables[to]) return;
    var ck = from + "|" + (c[4] || c[3]) + "|" + to;
    if (!byCon[ck]) { byCon[ck] = { from: from, to: to, pairs: [], kind: "declared", note: c[4] || "" }; edges.push(byCon[ck]); }
    byCon[ck].pairs.push([c[3], c[8]]);
  });
  return { tables: tables, edges: edges };
}

function colOf(t, name) { for (var i = 0; i < t.cols.length; i++) if (t.cols[i].name === name) return t.cols[i]; return null; }

// Key used as a link target: declared single-column PK, else ID / <Table>ID
function targetKey(t) {
  if (t.pk.length === 1) return t.pk[0];
  if (t.pk.length > 1) return null;
  var n = norm(t.name), sg = singular(n);
  for (var i = 0; i < t.cols.length; i++) {
    var c = norm(t.cols[i].name);
    if (c === "id" || c === n + "id" || c === sg + "id") return t.cols[i].name;
  }
  return null;
}

function infer(tables, declared) {
  var have = {};
  declared.forEach(function (e) { e.pairs.forEach(function (p) { have[e.from + "." + p[0]] = 1; }); });
  var targets = [];
  Object.keys(tables).forEach(function (k) {
    var t = tables[k], pk = targetKey(t);
    if (pk) targets.push({ k: k, pk: pk, npk: norm(pk), n: norm(t.name), sg: singular(norm(t.name)), type: baseType((colOf(t, pk) || {}).type) });
  });
  var out = [];
  Object.keys(tables).forEach(function (k) {
    var t = tables[k], own = targetKey(t);
    t.cols.forEach(function (col) {
      if (have[k + "." + col.name] || col.name === own) return;
      var nc = norm(col.name);
      targets.forEach(function (g) {
        if (g.k === k) return;
        var hit = false;
        if (!GENERIC[g.npk] && nc === g.npk) hit = true;
        else if (GENERIC[g.npk]) {
          ["id", "code", "key", "ref", "no"].forEach(function (suf) {
            if (g.npk === suf && (nc === g.n + suf || nc === g.sg + suf)) hit = true;
          });
        }
        if (!hit) return;
        var same = baseType(col.type) === g.type;
        out.push({ from: k, to: g.k, pairs: [[col.name, g.pk]], kind: "inferred", note: same ? "guess" : "guess, types differ", weak: !same });
      });
    });
  });
  return out;
}

var r = parse(text);
S.tables = r.tables;
S.declared = r.edges;
S.inferred = infer(r.tables, r.edges);
S.edges = S.declared.concat(useInf ? S.inferred : []);
Object.keys(S.tables).forEach(function (k) { S.tables[k].links = 0; });
S.edges.forEach(function (e) { S.tables[e.from].links++; if (e.to !== e.from) S.tables[e.to].links++; });
function byName(s) {
  s = String(s || "").trim().toLowerCase();
  var ks = Object.keys(S.tables);
  for (var i = 0; i < ks.length; i++) if (show(ks[i]).toLowerCase() === s || ks[i].toLowerCase() === s) return ks[i];
  return null;
}
function mid(k) { return show(k).replace(/[^A-Za-z0-9_]/g, "_"); }
function mermaid(k, out, inc) {
  var set = {}; set[k] = 1;
  out.forEach(function (e) { set[e.to] = 1; }); inc.forEach(function (e) { set[e.from] = 1; });
  var lines = ["erDiagram"];
  Object.keys(set).forEach(function (tk) {
    var t = S.tables[tk], cols = t.cols;
    if (tk !== k) {
      var need = {};
      out.concat(inc).forEach(function (e) { e.pairs.forEach(function (p) { if (e.from === tk) need[p[0]] = 1; if (e.to === tk) need[p[1]] = 1; }); });
      cols = cols.filter(function (c) { return need[c.name] || t.pk.indexOf(c.name) >= 0; });
    }
    lines.push("    " + mid(tk) + " {");
    cols.forEach(function (c) {
      var ty = (baseType(c.type) || "col").replace(/[^A-Za-z0-9_]/g, "_");
      lines.push("        " + ty + " " + c.name.replace(/[^A-Za-z0-9_]/g, "_") + (t.pk.indexOf(c.name) >= 0 ? " PK" : ""));
    });
    lines.push("    }");
  });
  out.concat(inc).forEach(function (e) {
    lines.push("    " + mid(e.to) + " ||--o{ " + mid(e.from) + ' : "' + e.pairs.map(function (p) { return p[0]; }).join(", ") + (e.kind === "inferred" ? " (guess)" : "") + '"');
  });
  return lines.join("\n");
}

function findPath(a, b) {
  var adj = {};
  S.edges.forEach(function (e) {
    if (e.from === e.to) return;
    var w = e.kind === "declared" ? 1 : e.weak ? 3 : 1.5;
    (adj[e.from] = adj[e.from] || []).push({ to: e.to, e: e, w: w });
    (adj[e.to] = adj[e.to] || []).push({ to: e.from, e: e, w: w });
  });
  var dist = {}, prev = {}, done = {}; dist[a] = 0;
  while (true) {
    var u = null;
    for (var n in dist) if (!done[n] && (u === null || dist[n] < dist[u])) u = n;
    if (u === null || u === b) break;
    done[u] = 1;
    (adj[u] || []).forEach(function (x) {
      var nd = dist[u] + x.w;
      if (dist[x.to] === undefined || nd < dist[x.to]) { dist[x.to] = nd; prev[x.to] = { from: u, e: x.e }; }
    });
  }
  if (dist[b] === undefined) return null;
  var steps = [], cur = b;
  while (cur !== a) { steps.unshift({ from: prev[cur].from, to: cur, e: prev[cur].e }); cur = prev[cur].from; }
  return steps;
}
function alias(k, used) {
  var n = S.tables[k].name, caps = n.match(/[A-Z]/g), base = (caps && caps.length > 1 ? caps.join("") : n.slice(0, 3)).toLowerCase().replace(/[^a-z]/g, "") || "t";
  var a = base, i = 2; while (used[a]) a = base + i++;
  used[a] = 1; return a;
}
function fq(k) { var t = S.tables[k]; return S.prefix + qn(t.schema) + "." + qn(t.name); }


return { S: S, show: show, byName: byName, targetKey: targetKey, mermaid: mermaid, findPath: findPath, alias: alias, fq: fq, qn: qn };
}

// ---------- Demo ----------
var DEMO = [
  "C\tdbo\tStudent\tStudentID\tint\tNO\t\t\t\t1", "C\tdbo\tStudent\tForename\tvarchar(50)\tNO\t\t\t\t2", "C\tdbo\tStudent\tSurname\tvarchar(50)\tNO\t\t\t\t3", "C\tdbo\tStudent\tDOB\tdate\tYES\t\t\t\t4", "C\tdbo\tStudent\tTutorGroupID\tint\tYES\t\t\t\t5",
  "C\tdbo\tTutorGroup\tID\tint\tNO\t\t\t\t1", "C\tdbo\tTutorGroup\tName\tvarchar(30)\tNO\t\t\t\t2", "C\tdbo\tTutorGroup\tStaffID\tint\tYES\t\t\t\t3",
  "C\tdbo\tStaff\tStaffID\tint\tNO\t\t\t\t1", "C\tdbo\tStaff\tName\tvarchar(80)\tNO\t\t\t\t2",
  "C\tdbo\tCourses\tID\tint\tNO\t\t\t\t1", "C\tdbo\tCourses\tTitle\tvarchar(100)\tNO\t\t\t\t2", "C\tdbo\tCourses\tLevel\ttinyint\tYES\t\t\t\t3",
  "C\tdbo\tEnrolment\tEnrolmentID\tint\tNO\t\t\t\t1", "C\tdbo\tEnrolment\tStudentID\tint\tNO\t\t\t\t2", "C\tdbo\tEnrolment\tCourseID\tint\tNO\t\t\t\t3", "C\tdbo\tEnrolment\tStartDate\tdate\tNO\t\t\t\t4",
  "C\tdbo\tTarget\tTargetID\tint\tNO\t\t\t\t1", "C\tdbo\tTarget\tEnrolmentID\tint\tNO\t\t\t\t2", "C\tdbo\tTarget\tGrade\tvarchar(5)\tYES\t\t\t\t3", "C\tdbo\tTarget\tSetByStaffID\tint\tYES\t\t\t\t4",
  "C\tdbo\tAttendance\tStudentID\tvarchar(20)\tNO\t\t\t\t1", "C\tdbo\tAttendance\tSessionDate\tdate\tNO\t\t\t\t2", "C\tdbo\tAttendance\tMark\tchar(1)\tYES\t\t\t\t3",
  "P\tdbo\tStudent\tStudentID\t\t\t\t\t\t1", "P\tdbo\tStaff\tStaffID\t\t\t\t\t\t1", "P\tdbo\tCourses\tID\t\t\t\t\t\t1", "P\tdbo\tEnrolment\tEnrolmentID\t\t\t\t\t\t1", "P\tdbo\tTarget\tTargetID\t\t\t\t\t\t1",
  "F\tdbo\tEnrolment\tStudentID\tFK_Enrolment_Student\t\tdbo\tStudent\tStudentID\t1",
  "F\tdbo\tTarget\tEnrolmentID\tFK_Target_Enrolment\t\tdbo\tEnrolment\tEnrolmentID\t1",
  "R\tdbo\tStudent\t\t\t\t\t\t\t5200", "R\tdbo\tEnrolment\t\t\t\t\t\t\t18450", "R\tdbo\tAttendance\t\t\t\t\t\t\t912000", "R\tdbo\tCourses\t\t\t\t\t\t\t640",
  "R\tdbo\tTarget\t\t\t\t\t\t\t30100", "R\tdbo\tStaff\t\t\t\t\t\t\t410", "R\tdbo\tTutorGroup\t\t\t\t\t\t\t220"
].join("\n");

export { DEMO };
