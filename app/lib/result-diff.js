// Result Set Diff: compare two pasted result sets by key column(s).
export const DEFAULTS = { header: true, trim: true, icase: false, nulls: true, nums: true };
export const MAXROWS = 2000;

function csv(t) {
  const out = [];
  let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"') {
        if (t[i + 1] === '"') { f += '"'; i++; } else q = false;
      } else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); out.push(row); row = []; f = ''; }
    else f += c;
  }
  row.push(f);
  out.push(row);
  return out;
}
export function parse(text, header) {
  text = String(text || '').replace(/\r/g, '');
  const lines = text.split('\n');
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  if (!lines.length) return null;
  const rows = lines[0].includes('\t') ? lines.map((l) => l.split('\t')) : csv(lines.join('\n'));
  let head;
  if (header) head = rows.shift().map((h, i) => h.trim() || 'Col' + (i + 1));
  else {
    const w = rows.reduce((m, r) => Math.max(m, r.length), 0);
    head = Array.from({ length: w }, (_, i) => 'Col' + (i + 1));
  }
  const seen = {};
  head = head.map((h) => {
    let k = h, n = 2;
    while (seen[k]) k = h + '_' + n++;
    seen[k] = 1;
    return k;
  });
  return { head, rows };
}
export function normaliser(o) {
  return (v) => {
    v = v === undefined ? '' : String(v);
    if (o.trim) v = v.trim();
    if (o.nulls && v.toUpperCase() === 'NULL') v = '';
    if (o.icase) v = v.toLowerCase();
    if (o.nums && /^-?\d+(\.\d+)?$/.test(v)) v = String(parseFloat(v));
    return v;
  };
}
function uniq(rows, i, norm) {
  const s = {};
  for (const r of rows) {
    const v = norm(r[i]);
    if (v === '' || s[v]) return false;
    s[v] = 1;
  }
  return rows.length > 0;
}
export function guessKeys(A, B, cols, norm) {
  for (const c of cols)
    if (uniq(A.rows, A.head.indexOf(c), norm) && uniq(B.rows, B.head.indexOf(c), norm) && /id|code|ref|no$|number|uln|key/i.test(c)) return [c];
  for (const c of cols) if (uniq(A.rows, A.head.indexOf(c), norm) && uniq(B.rows, B.head.indexOf(c), norm)) return [c];
  return [];
}

// keys: null = suggest one
export function diff(aText, bText, opts, keys) {
  const o = { ...DEFAULTS, ...opts }, norm = normaliser(o);
  const A = parse(aText, o.header), B = parse(bText, o.header);
  if (!A || !B) return { ready: false };
  const common = A.head.filter((h) => B.head.includes(h));
  if (!common.length) return { ready: false, common, err: 'The two result sets have no column names in common. Check the header rows.' };
  keys = (keys || []).filter((c) => common.includes(c));
  if (!keys.length && opts.autoKey !== false) keys = guessKeys(A, B, common, norm);
  const ia = common.map((c) => A.head.indexOf(c)), ib = common.map((c) => B.head.indexOf(c));
  const ki = keys.map((c) => common.indexOf(c));
  const keyOf = (row, idx) => ki.map((k) => norm(row[idx[k]])).join('\u0001');
  const rowKey = (row, idx) => idx.map((i) => norm(row[i])).join('\u0001');
  const res = {
    ready: true, A, B, common, keys, ia, ib, chg: [], add: [], del: [], same: 0, dupA: 0, dupB: 0, colCount: {},
    onlyA: A.head.filter((h) => !B.head.includes(h)), onlyB: B.head.filter((h) => !A.head.includes(h)),
  };
  if (keys.length) {
    const mapA = new Map(), mapB = new Map();
    A.rows.forEach((r) => { const k = keyOf(r, ia); if (mapA.has(k)) res.dupA++; else mapA.set(k, r); });
    B.rows.forEach((r) => { const k = keyOf(r, ib); if (mapB.has(k)) res.dupB++; else mapB.set(k, r); });
    mapA.forEach((ra, k) => {
      const rb = mapB.get(k);
      if (!rb) return res.del.push(ra);
      const d = [];
      common.forEach((c, j) => {
        if (norm(ra[ia[j]]) !== norm(rb[ib[j]])) { d.push(j); res.colCount[c] = (res.colCount[c] || 0) + 1; }
      });
      if (d.length) res.chg.push({ a: ra, b: rb, d });
      else res.same++;
    });
    mapB.forEach((rb, k) => { if (!mapA.has(k)) res.add.push(rb); });
  } else {
    const cnt = new Map();
    A.rows.forEach((r) => { const k = rowKey(r, ia); const e = cnt.get(k) || { n: 0, rows: [] }; e.n++; e.rows.push(r); cnt.set(k, e); });
    B.rows.forEach((r) => { const k = rowKey(r, ib); const e = cnt.get(k); if (e && e.n > 0) { e.n--; e.rows.pop(); res.same++; } else res.add.push(r); });
    cnt.forEach((e) => e.rows.forEach((r) => res.del.push(r)));
  }
  return res;
}
export function rowsFor(R, tab) {
  const out = [];
  if (tab === 'chg' || tab === 'all') R.chg.forEach((x) => out.push({ k: 'chg', a: x.a, b: x.b, d: x.d }));
  if (tab === 'add' || tab === 'all') R.add.forEach((r) => out.push({ k: 'add', b: r }));
  if (tab === 'del' || tab === 'all') R.del.forEach((r) => out.push({ k: 'del', a: r }));
  return out;
}
export const show = (v) => (v === undefined ? '' : v);
export const KIND = { chg: 'changed', add: 'added', del: 'removed' };
export const SAMPLE_A = 'PERSON_CODE\tSURNAME\tCOURSE\tSTATUS\tATTENDANCE\n1001\tSmith\tLEVEL3 IT\tActive\t92.5\n1002\tPatel\tLEVEL2 CARE\tActive\t88\n1003\tJones\tLEVEL3 IT\tActive\t71.0\n1004\tBrown\tESOL E3\tWithdrawn\t40\n1005\tTaylor\tLEVEL1 CONSTR\tActive\t95\n1006\tKhan\tLEVEL2 CARE\tActive\tNULL';
export const SAMPLE_B = 'PERSON_CODE\tSURNAME\tCOURSE\tSTATUS\tATTENDANCE\n1001\tSmith\tLEVEL3 IT\tActive\t92.5\n1002\tPatel\tLEVEL2 CARE\tCompleted\t88\n1003\tJones\tLEVEL3 IT\tActive\t71\n1005\tTaylor\tLEVEL1 CONSTR\tActive\t96.5\n1006\tKhan\tLEVEL2 CARE\tActive\t\n1007\tEvans\tLEVEL3 IT\tActive\t100\n1008\tWilson\tESOL E3\tActive\t83';
