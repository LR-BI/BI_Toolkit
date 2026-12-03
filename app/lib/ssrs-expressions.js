// SSRS Expression Checker helpers. The checks themselves are in public/assets/ssrs-expr.js
// (window.SSRSLint), shared with the SSRS Report Inspector.
export function list(text) {
  return String(text || '').split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean);
}
export function manualCtx(area, fields, datasets, params) {
  const ctx = { area };
  const f = list(fields), d = list(datasets), p = list(params);
  if (f.length) { ctx.fields = {}; f.forEach((x) => (ctx.fields[x.toLowerCase()] = 1)); }
  if (d.length) { ctx.datasets = {}; d.forEach((x) => (ctx.datasets[x.toLowerCase()] = 1)); }
  if (p.length) { ctx.params = {}; p.forEach((x) => (ctx.params[x.replace(/\*$/, '').toLowerCase()] = { multi: /\*$/.test(x) })); }
  return ctx;
}
export function splitExprs(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n'), out = [];
  let cur = null;
  lines.forEach((l) => {
    if (/^\s*=/.test(l)) { if (cur !== null) out.push(cur); cur = l; }
    else if (cur !== null) cur += '\n' + l;
    else if (l.trim()) cur = l;
  });
  if (cur !== null) out.push(cur);
  return out.map((s) => s.trim()).filter(Boolean);
}
const kid = (el, n) => { for (let c = el && el.firstElementChild; c; c = c.nextElementSibling) if (c.localName === n) return c; return null; };
export function readRdl(name, text) {
  text = String(text || '').replace(/^﻿/, '').replace(/^\s*<\?xml[^>]*\?>/, '').trim();
  const doc = new DOMParser().parseFromString(text, 'application/xml'), rep = doc.documentElement;
  if (doc.getElementsByTagName('parsererror').length || rep.localName !== 'Report') return { err: "That doesn't look like an SSRS report." };
  const ctx = { fields: {}, datasets: {}, params: {}, groups: {} };
  const each = (t, f) => Array.prototype.forEach.call(rep.getElementsByTagNameNS('*', t), f);
  each('DataSet', (d) => (ctx.datasets[d.getAttribute('Name').toLowerCase()] = 1));
  each('Field', (f) => { if (f.getAttribute('Name')) ctx.fields[f.getAttribute('Name').toLowerCase()] = 1; });
  each('ReportParameter', (p) => { const mv = kid(p, 'MultiValue'); ctx.params[p.getAttribute('Name').toLowerCase()] = { multi: !!(mv && /true/i.test(mv.textContent)) }; });
  ['Group', 'Tablix', 'Chart', 'GaugePanel', 'Map'].forEach((t) => each(t, (g) => { if (g.getAttribute('Name')) ctx.groups[g.getAttribute('Name').toLowerCase()] = 1; }));
  const items = [], w = doc.createTreeWalker(rep, NodeFilter.SHOW_ELEMENT);
  for (let n = w.currentNode; n; n = w.nextNode()) {
    if (n.firstElementChild || n.localName === 'ImageData' || n.localName === 'Code') continue;
    const v = n.textContent;
    if (!v || v.trim()[0] !== '=') continue;
    const p = [];
    let area = 'body';
    for (let a = n; a && a !== rep; a = a.parentElement) {
      if (a.getAttribute && a.getAttribute('Name')) p.unshift(a.getAttribute('Name'));
      if (a.localName === 'PageHeader' || a.localName === 'PageFooter') area = 'header';
      if (a.localName === 'DataSet' || a.localName === 'ReportParameter') area = 'data';
    }
    const prop = n.localName === 'Value' && n.parentElement ? n.parentElement.localName : n.localName;
    items.push({ where: (p.join(' › ') || 'Report') + ' · ' + prop, area, text: v.trim() });
  }
  return {
    name, ctx, items,
    summary: name + ': ' + items.length + ' expressions, ' + Object.keys(ctx.fields).length + ' fields, ' + Object.keys(ctx.datasets).length + ' datasets, ' + Object.keys(ctx.params).length + ' parameters. Paste into the box to go back to checking your own.',
  };
}
// Split an expression into plain and highlighted pieces for the findings
export function segments(code, F) {
  const marks = F.filter((f) => f.e > f.s && !(f.s === 0 && f.e >= code.length)).sort((a, b) => a.s - b.s);
  const out = [];
  let pos = 0;
  marks.forEach((f) => {
    if (f.s < pos) return;
    if (f.s > pos) out.push({ text: code.slice(pos, f.s) });
    out.push({ text: code.slice(f.s, f.e), mark: true, error: f.sev === 'error', title: f.title });
    pos = f.e;
  });
  if (pos < code.length) out.push({ text: code.slice(pos) });
  return out;
}
export function decode(buf) {
  const b = new Uint8Array(buf);
  let enc = 'utf-8';
  if (b[0] === 0xff && b[1] === 0xfe) enc = 'utf-16le';
  else if (b[0] === 0xfe && b[1] === 0xff) enc = 'utf-16be';
  else if (b.length > 1 && b[0] === 0x3c && b[1] === 0x00) enc = 'utf-16le';
  return new TextDecoder(enc).decode(b);
}
export const SAMPLE = [
  '=Fields!FORENAME.Value + " " + Fields!SURNAME.Value',
  '=IIf(Fields!PLANNED_HOURS.Value = 0, 0, Fields!ATTENDED.Value / Fields!PLANNED_HOURS.Value)',
  '=IIf(IsNothing(Fields!START_DATE.Value), "", Format(Fields!START_DATE.Value, "dd/mm/yyyy"))',
  '=IIf(Fields!ATT_PCT.Value < 0.8, "Red", "")',
  '=IIf(Fields!STATUS.Value = Nothing, "Unknown", Fields!STATUS.Value)',
  '=IIf(Fields!ATT_PCT.Value < 0.5, "Red", IIf(Fields!ATT_PCT.Value < 0.8, "Orange", IIf(Fields!ATT_PCT.Value < 0.95, "Gold", "Green")))',
  '="Campus: " & Parameters!Campus.Value',
  '=LookupSet(Fields!PERSON_CODE.Value, Fields!PERSON_CODE.Value, Fields!COURSE.Value, "Courses")',
  '=Switch(Fields!STATUS.Value = "A", "Active", Fields!STATUS.Value = "W", "Withdrawn")',
  "=IIf(Fields!STATUS.Value == 'A', 1, 0)",
  '=Format(Fields!END_DATE.Value, "DD/MM/YYYY")',
  '=Globals!PageNumber & " of " & Globals!TotalPages',
  '=Fields!FORENAME.Value & " " & Fields!SURNAME.Value',
].join('\n');
