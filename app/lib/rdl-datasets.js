// Report Datasets to Project: read SSRS reports and turn their datasets into stored SQL.
/* eslint-disable no-useless-escape */
function kids(el, name) { var a = []; for (var c = el ? el.firstElementChild : null; c; c = c.nextElementSibling) if (!name || c.localName === name) a.push(c); return a; }
function kid(el, name) { return kids(el, name)[0] || null; }
function txt(el, name) { var k = name ? kid(el, name) : el; return k ? k.textContent : ""; }
function parse(text, file) {
  text = String(text || "").replace(/^﻿/, "").trim();
  var doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error(file + ": not valid XML.");
  var rep = doc.documentElement;
  if (rep.localName !== "Report") throw new Error(file + ": doesn't look like an SSRS report (no <Report> root).");
  var r = { raw: text, file: file, name: file.replace(/\.(rdlc?|xml)$/i, ""), sources: {}, params: {}, dsets: [] };
  kids(kid(rep, "DataSources"), "DataSource").forEach(function (d) { r.sources[d.getAttribute("Name")] = txt(d, "DataSourceReference") || (kid(d, "ConnectionProperties") ? "embedded connection" : ""); });
  kids(kid(rep, "ReportParameters"), "ReportParameter").forEach(function (p) {
    var dv = kid(p, "DefaultValue"), vals = dv ? kids(kid(dv, "Values"), "Value").map(function (v) { return v.textContent; }) : [];
    r.params[p.getAttribute("Name").toLowerCase()] = { name: p.getAttribute("Name"), type: txt(p, "DataType") || "String", multi: /true/i.test(txt(p, "MultiValue")), prompt: txt(p, "Prompt"), def: vals, fromDs: dv && kid(dv, "DataSetReference") ? txt(kid(dv, "DataSetReference"), "DataSetName") : "" };
  });
  kids(kid(rep, "DataSets"), "DataSet").forEach(function (d) {
    var q = kid(d, "Query"), sd = kid(d, "SharedDataSet"), qp = [];
    kids(kid(q || sd, "QueryParameters"), "QueryParameter").forEach(function (p) { qp.push({ name: p.getAttribute("Name"), value: txt(p, "Value") }); });
    var src = q ? txt(q, "DataSourceName") : "";
    r.dsets.push({ name: d.getAttribute("Name"), type: q ? (txt(q, "CommandType") || "Text") : "Shared", sql: q ? txt(q, "CommandText") : "", shared: sd ? txt(sd, "SharedDataSetReference") : "",
      source: src, sourceRef: r.sources[src] || "", qparams: qp, fields: kids(kid(d, "Fields"), "Field").length, pick: !!(q && txt(q, "CommandText").trim()), qname: r.name + " · " + d.getAttribute("Name") });
  });
  return r;
}

var SQLTYPE = { Integer: "int", Float: "decimal(18, 4)", Boolean: "bit", DateTime: "date", String: "nvarchar(255)" };
function lit(v, type) {
  if (v == null || v === "") return "NULL";
  if (/^=/.test(v)) return "NULL /* report default is an expression: " + v.replace(/\*\//g, "* /") + " */";
  if (type === "Integer" || type === "Float") return /^-?\d+(\.\d+)?$/.test(v) ? v : "NULL";
  if (type === "Boolean") return /^true$/i.test(v) ? "1" : "0";
  return "'" + String(v).replace(/'/g, "''") + "'";
}
function paramFor(r, qpname, value) {
  var m = /^=\s*Parameters!(\w+)\.Value/i.exec(value || "");
  return m ? r.params[m[1].toLowerCase()] : null;
}
function buildSql(r, d, o) {
  var L = [], used = {};
  if (o.header) L.push("-- From report " + r.file + ", dataset " + d.name + (d.source ? " (data source " + d.source + (d.sourceRef ? ": " + d.sourceRef : "") + ")" : ""));   // no date, so re-importing an unchanged report changes nothing
  if (o.declares && d.qparams.length) {
    d.qparams.forEach(function (qp) {
      var nm = qp.name.charAt(0) === "@" ? qp.name : "@" + qp.name;
      if (used[nm.toLowerCase()]) return; used[nm.toLowerCase()] = 1;
      var rp = paramFor(r, qp.name, qp.value), type = rp ? rp.type : "String";
      var val = rp ? (rp.multi ? lit(rp.def[0], type) : lit(rp.def[0], type)) : (/^=/.test(qp.value) ? "NULL /* " + qp.value.replace(/\*\//g, "* /") + " */" : lit(qp.value, "String"));
      var note = rp ? " -- report parameter " + rp.name + (rp.prompt ? " (" + rp.prompt + ")" : "") + (rp.multi ? "; multi-value: the report passes a list, so test with IN (...)" : "") + (rp.fromDs ? "; default comes from dataset " + rp.fromDs : "") : " -- " + (qp.value || "");
      L.push("--DECLARE " + nm + " " + (SQLTYPE[type] || "nvarchar(255)") + " = " + val + ";" + note);
    });
  }
  if (L.length) L.push("");
  if (/^StoredProcedure$/i.test(d.type)) {
    L.push("EXEC " + d.sql.trim() + (d.qparams.length ? "\n    " + d.qparams.map(function (qp) { var nm = qp.name.charAt(0) === "@" ? qp.name : "@" + qp.name; return nm + " = " + nm; }).join(",\n    ") : "") + ";");
  } else L.push(d.sql.replace(/\s+$/, ""));
  return L.join("\n") + "\n";
}
// the body without our header comment, to tell "same as stored" apart from "changed"
function core(s) { return String(s || "").split("\n").filter(function (l) { return !/^-- (From report |Imported .* Report Datasets to Project)/.test(l); }).join("\n").trim(); }


export function fname(s) { return String(s || "").replace(/[\\/:*?"<>|#%]+/g, "-").replace(/\s+/g, " ").trim() || "query"; }
// cfg: { folder, layout }
export function repoPath(cfg, r, d) {
var f = (cfg.folder || "").replace(/^\/+|\/+$/g, ""), base = f ? f + "/" : "";
return cfg.layout === "dir" ? base + fname(r.name) + "/" + fname(d.name) + ".sql" : base + fname(r.name) + " - " + fname(d.name) + ".sql";
}
export function rdlPath(cfg, r) {
var f = (cfg.folder || "").replace(/^\/+|\/+$/g, ""), base = f ? f + "/" : "";
return cfg.layout === "dir" ? base + fname(r.name) + "/" + fname(r.file) : base + fname(r.file);
}
export function existing(p, r, d) {
if (!p) return null; var key = r.file + "#" + d.name;
return (p.queries || []).filter(function (q) { return q.src === key; })[0] || (p.queries || []).filter(function (q) { return q.name === d.qname; })[0] || null;
}
export function slug(s) { return String(s || "query").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "query"; }
export function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
var NS = 'xmlns="http://schemas.microsoft.com/sqlserver/reporting/2016/01/reportdefinition" xmlns:rd="http://schemas.microsoft.com/SQLServer/reporting/reportdesigner"';
var SAMPLE = '<?xml version="1.0" encoding="utf-8"?><Report ' + NS + '>' +
  '<DataSources><DataSource Name="Students"><DataSourceReference>/Data Sources/ExampleDB</DataSourceReference></DataSource></DataSources><DataSets>' +
  '<DataSet Name="Attendance"><Query><DataSourceName>Students</DataSourceName><CommandText>SELECT s.STUDENT_ID, s.LAST_NAME, c.COURSE_CODE, a.PCT_ATTENDED\nFROM EXAMPLE_STUDENTS s\nJOIN EXAMPLE_ENROLMENTS c ON c.STUDENT_ID = s.STUDENT_ID\nLEFT JOIN EXAMPLE_ATTENDANCE a ON a.ENROLMENT_ID = c.ID\nWHERE c.ACADEMIC_YEAR = @Year\n  AND c.CAMPUS IN (@Campus)\n  AND a.PCT_ATTENDED &lt; @Below</CommandText>' +
  '<QueryParameters><QueryParameter Name="@Year"><Value>=Parameters!Year.Value</Value></QueryParameter><QueryParameter Name="@Campus"><Value>=Parameters!Campus.Value</Value></QueryParameter><QueryParameter Name="@Below"><Value>=Parameters!Below.Value</Value></QueryParameter></QueryParameters></Query>' +
  '<Fields><Field Name="STUDENT_ID"><DataField>STUDENT_ID</DataField></Field><Field Name="LAST_NAME"><DataField>LAST_NAME</DataField></Field><Field Name="COURSE_CODE"><DataField>COURSE_CODE</DataField></Field><Field Name="PCT_ATTENDED"><DataField>PCT_ATTENDED</DataField></Field></Fields></DataSet>' +
  '<DataSet Name="CampusList"><Query><DataSourceName>Students</DataSourceName><CommandText>SELECT CAMPUS_CODE, CAMPUS_NAME FROM EXAMPLE_CAMPUSES ORDER BY CAMPUS_NAME</CommandText></Query><Fields><Field Name="CAMPUS_CODE"><DataField>CAMPUS_CODE</DataField></Field></Fields></DataSet>' +
  '<DataSet Name="Summary"><Query><DataSourceName>Students</DataSourceName><CommandType>StoredProcedure</CommandType><CommandText>dbo.rpt_ExampleAttendanceSummary</CommandText><QueryParameters><QueryParameter Name="@Year"><Value>=Parameters!Year.Value</Value></QueryParameter></QueryParameters></Query><Fields><Field Name="TOTAL"><DataField>TOTAL</DataField></Field></Fields></DataSet>' +
  '<DataSet Name="Terms"><SharedDataSet><SharedDataSetReference>/Shared Datasets/ExampleTerms</SharedDataSetReference></SharedDataSet><Fields><Field Name="TERM"><DataField>TERM</DataField></Field></Fields></DataSet>' +
  '</DataSets><ReportParameters>' +
  '<ReportParameter Name="Year"><DataType>String</DataType><DefaultValue><Values><Value>2026/27</Value></Values></DefaultValue><Prompt>Academic year</Prompt></ReportParameter>' +
  '<ReportParameter Name="Campus"><DataType>String</DataType><MultiValue>true</MultiValue><DefaultValue><DataSetReference><DataSetName>CampusList</DataSetName><ValueField>CAMPUS_CODE</ValueField></DataSetReference></DefaultValue><Prompt>Campus</Prompt></ReportParameter>' +
  '<ReportParameter Name="Below"><DataType>Integer</DataType><DefaultValue><Values><Value>85</Value></Values></DefaultValue><Prompt>Attendance below (%)</Prompt></ReportParameter>' +
  '</ReportParameters><ReportSections><ReportSection><Body><Height>1in</Height></Body><Width>6in</Width><Page /></ReportSection></ReportSections></Report>';

export { parse, buildSql, core, SAMPLE };
