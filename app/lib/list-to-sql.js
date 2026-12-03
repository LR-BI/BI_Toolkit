// List to SQL: turns pasted values into an IN list, VALUES table, temp table, CTE or comma list.
// Pure function so it can be tested on its own.
export const FORMATS = [
  ['in', 'IN list'],
  ['values', 'VALUES table'],
  ['temp', 'Temp table'],
  ['cte', 'CTE'],
  ['csv', 'Comma list'],
  ['lines', 'One per line'],
];
export const SPLITS = [
  ['auto', 'Auto'],
  ['line', 'New lines'],
  ['comma', 'Commas'],
  ['tab', 'Tabs'],
  ['space', 'Spaces'],
];
export const QUOTES = [
  ['auto', 'Auto (numbers unquoted)'],
  ['always', 'Always quote'],
  ['never', 'Never quote'],
];
export const DEFAULTS = {
  fmt: 'in', split: 'auto', colno: 1, trim: true, dedupe: true, blanks: true,
  header: false, upper: false, sort: false, col: '', quote: 'auto', nprefix: false, chunk: 0,
};

function values(raw, o) {
  let mode = o.split;
  const col = Math.max(1, parseInt(o.colno, 10) || 1) - 1;
  const lines = raw.split(/\r?\n/);
  const hasTabs = /\t/.test(raw);
  let items;
  if (mode === 'auto')
    mode = hasTabs && lines.length > 1 ? 'tabcol'
      : lines.filter((l) => l.trim()).length > 1 ? 'line'
      : /,/.test(raw) ? 'comma' : /\t/.test(raw) ? 'tab' : 'space';
  if (mode === 'tabcol') items = lines.map((l) => l.split('\t')[col] || '');
  else if (mode === 'line') items = lines;
  else if (mode === 'comma') items = raw.split(/[,\r\n]+/);
  else if (mode === 'tab') items = raw.split(/[\t\r\n]+/);
  else items = raw.split(/\s+/);
  if (o.header) items = items.slice(1);
  let blanks = 0, dups = 0;
  items = items.map((v) => {
    v = v.replace(/^"(.*)"$/, '$1');
    if (o.trim) v = v.trim();
    if (o.upper) v = v.toUpperCase();
    return v;
  });
  if (o.blanks) items = items.filter((v) => (v.trim() === '' ? (blanks++, false) : true));
  if (o.dedupe) {
    const seen = new Set();
    items = items.filter((v) => (seen.has(v) ? (dups++, false) : (seen.add(v), true)));
  }
  if (o.sort) {
    const allNum = items.every((v) => /^-?\d+(\.\d+)?$/.test(v));
    items.sort(allNum ? (a, b) => a - b : (a, b) => a.localeCompare(b));
  }
  return { items, blanks, dups };
}

export function convert(raw, opts) {
  const o = { ...DEFAULTS, ...opts };
  const { items, blanks, dups } = values(raw || '', o);
  const allNum = items.length > 0 && items.every((v) => /^-?\d+(\.\d+)?$/.test(v) && !/^0\d/.test(v));
  const lit = (v) => (o.quote === 'never' || (o.quote === 'auto' && allNum) ? v : (o.nprefix ? "N'" : "'") + v.replace(/'/g, "''") + "'");
  const L = items.map(lit);
  const n = parseInt(o.chunk, 10) || 0;
  const cs = n <= 0 || L.length <= n ? [L] : Array.from({ length: Math.ceil(L.length / n) }, (_, i) => L.slice(i * n, i * n + n));
  const col = String(o.col || '').trim();
  const name = col ? col.split('.').pop().replace(/[[\]]/g, '') : 'v';
  const wrapList = (list, per) => {
    const rows = [];
    for (let i = 0; i < list.length; i += per) rows.push(list.slice(i, i + per).join(', '));
    return rows.join(',\n    ');
  };
  let out;
  if (!items.length) out = '-- Paste some values on the left';
  else if (o.fmt === 'in') {
    out = cs.map((c) => (col ? col + ' IN (\n    ' : 'IN (\n    ') + wrapList(c, 10) + '\n)').join(col ? '\n OR ' : '\n-- next chunk\n');
    if (col) out = 'WHERE ' + out;
  } else if (o.fmt === 'values') {
    out = cs.map((c) => 'SELECT ' + name + '\nFROM (VALUES\n    ' + c.map((x) => '(' + x + ')').join(',\n    ') + '\n) AS v(' + name + ')').join('\nUNION ALL\n');
  } else if (o.fmt === 'temp') {
    const type = allNum
      ? items.every((v) => /^-?\d+$/.test(v)) ? 'bigint' : 'decimal(18,4)'
      : (o.nprefix ? 'nvarchar(' : 'varchar(') + Math.max(1, Math.min(4000, items.reduce((m, v) => Math.max(m, v.length), 1))) + ')';
    const batches = [];
    for (let i = 0; i < L.length; i += 1000) batches.push(L.slice(i, i + 1000));
    out = 'DROP TABLE IF EXISTS #list;\nCREATE TABLE #list (' + name + ' ' + type + ' NOT NULL PRIMARY KEY);\n\n' +
      batches.map((b) => 'INSERT INTO #list (' + name + ') VALUES\n    ' + b.map((x) => '(' + x + ')').join(',\n    ') + ';').join('\n\n') +
      '\n\n-- e.g. WHERE ' + (col || 'x.Col') + ' IN (SELECT ' + name + ' FROM #list)';
    if (!o.dedupe) out = out.replace(' NOT NULL PRIMARY KEY', ' NOT NULL');
  } else if (o.fmt === 'cte') {
    out = 'WITH list AS (\n    SELECT ' + name + '\n    FROM (VALUES\n        ' + L.map((x) => '(' + x + ')').join(',\n        ') + '\n    ) AS v(' + name + ')\n)\nSELECT *\nFROM list;';
  } else if (o.fmt === 'csv') {
    out = cs.map((c) => wrapList(c, 10).replace(/\n {4}/g, '\n')).join('\n\n');
  } else out = L.join('\n');

  let s = items.length.toLocaleString() + ' value' + (items.length === 1 ? '' : 's');
  if (dups) s += ' · ' + dups.toLocaleString() + ' duplicate' + (dups === 1 ? '' : 's') + ' removed';
  if (blanks) s += ' · ' + blanks + ' blank' + (blanks === 1 ? '' : 's') + ' removed';
  if (items.length) s += ' · ' + (allNum ? 'all numbers' : 'text') + ' · longest ' + items.reduce((m, v) => Math.max(m, v.length), 0) + ' chars';
  if (o.fmt === 'in' && items.length > 2000) s += ' · long IN lists get slow; a temp table is faster';
  return { out, stats: s, count: items.length };
}
