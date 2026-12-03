// Learner Digit Checker: ULN, NI number, postcode and UKPRN checks against the ILR rules.
export const LABEL = { uln: 'ULN', ni: 'NI number', pc: 'Postcode', ukprn: 'UKPRN', '?': 'Unknown' };
export const STATUS = { ok: 'valid', fix: 'fixable', bad: 'invalid', special: 'special', empty: 'blank' };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function guess(v) {
  const s = v.replace(/\s+/g, '').toUpperCase();
  if (/^\d{10}$/.test(s)) return 'uln';
  if (/^\d{8}$/.test(s)) return 'ukprn';
  if (/^[A-Z]{2}\d{6}[A-Z]?$/.test(s) || /^\d{2}[A-Z]\d{5}$/.test(s)) return 'ni';
  if (/^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(s)) return 'pc';
  if (/^\d+$/.test(s)) return s.length > 8 ? 'uln' : 'ukprn';
  return '?';
}
export function uln(v) {
  const s = v.replace(/\s+/g, '');
  if (!/^\d+$/.test(s)) return { st: 'bad', why: 'Must be digits only' };
  if (s.length !== 10) return { st: 'bad', why: 'Must be 10 digits (has ' + s.length + ')' };
  if (s === '9999999999') return { st: 'special', why: "ILR placeholder for a ULN that isn't known yet; only allowed in limited cases", clean: s };
  if (s[0] === '0') return { st: 'bad', why: "Can't start with 0" };
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += +s[i] * (10 - i);
  const r = sum % 11;
  if (r === 0) return { st: 'bad', why: 'Fails the check digit (remainder 0 is never valid)' };
  if (10 - r !== +s[9]) return { st: 'bad', why: 'Fails the check digit; probably a typo somewhere in the number' };
  return { st: s !== v ? 'fix' : 'ok', why: s !== v ? 'Remove spaces' : '', clean: s };
}
export function ni(v) {
  const s = v.replace(/[\s-]+/g, '').toUpperCase();
  if (/^\d{2}[A-Z]\d{5}$/.test(s)) return { st: 'bad', why: 'This is a Temporary Reference Number, not an NI number' };
  const m = /^([A-Z])([A-Z])(\d{6})([A-Z]?)$/.exec(s);
  if (!m) return { st: 'bad', why: 'Should be 2 letters, 6 digits, then A–D' };
  const [, a, b] = m, why = [];
  if ('DFIQUV'.includes(a)) why.push(a + ' is never the first letter');
  if ('DFIQUVO'.includes(b)) why.push(b + ' is never the second letter');
  if (['BG', 'GB', 'KN', 'NK', 'NT', 'TN', 'ZZ'].includes(a + b)) why.push('prefix ' + a + b + " isn't used");
  if (m[4] && !'ABCD'.includes(m[4])) why.push('last letter must be A, B, C or D');
  if (why.length) return { st: 'bad', why: cap(why.join('; ')) };
  if (!m[4]) return { st: 'fix', why: 'No suffix letter (A–D) on the end', clean: s };
  return { st: s !== v ? 'fix' : 'ok', why: s !== v ? 'Upper case, no spaces' : '', clean: s };
}
const INWARD = 'ABDEFGHJLNPQRSTUWXYZ';
export function pc(v) {
  const s = v.toUpperCase().replace(/\s+/g, '');
  if (s.length < 5 || s.length > 7) return { st: 'bad', why: 'Wrong length for a postcode' };
  const out = s.slice(0, -3), inw = s.slice(-3), clean = out + ' ' + inw;
  if (clean === 'ZZ99 9ZZ')
    return { st: clean === v ? 'special' : 'fix', why: 'ILR value for an unknown postcode' + (clean === v ? '' : ' (format it as ZZ99 9ZZ)'), clean };
  const why = [];
  if (!/^[A-Z]{1,2}(\d{1,2}|\d[A-Z])$/.test(out)) why.push('first part should be 1–2 letters then 1–2 digits (or a digit and a letter)');
  if (!/^\d[A-Z]{2}$/.test(inw)) why.push('second part should be a digit then 2 letters');
  else if (!INWARD.includes(inw[1]) || !INWARD.includes(inw[2])) why.push("second part can't use C, I, K, M, O or V");
  if (why.length) return { st: 'bad', why: cap(why.join('; ')) };
  return { st: clean !== v ? 'fix' : 'ok', why: clean !== v ? 'Upper case with one space before the last 3 characters' : '', clean };
}
export function ukprn(v) {
  const s = v.replace(/\s+/g, '');
  if (!/^\d{8}$/.test(s)) return { st: 'bad', why: 'Must be 8 digits' };
  if (+s < 10000000) return { st: 'bad', why: 'Must be between 10000000 and 99999999' };
  return { st: s !== v ? 'fix' : 'ok', why: s !== v ? 'Remove spaces' : '', clean: s };
}
const CHECK = { uln, ni, pc, ukprn };

// Split pasted text into lines; when tab separated, return the column names too
export function parse(text, header, col) {
  let lines = String(text || '').replace(/\r/g, '').split('\n');
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  const tabbed = lines.some((l) => l.includes('\t'));
  let columns = [];
  if (tabbed) {
    const first = lines[0].split('\t');
    columns = first.map((h, i) => (header ? h || 'Column ' + (i + 1) : 'Column ' + (i + 1) + (h ? ' (' + h + ')' : '')));
    const ci = col < first.length ? col : 0;
    lines = lines.map((l) => l.split('\t')[ci] || '');
  }
  if (header) lines = lines.slice(1);
  return { lines, columns };
}
export function check(lines, force = 'auto') {
  return lines.map((raw, i) => {
    const v = raw.trim();
    if (!v || v.toUpperCase() === 'NULL') return { n: i + 1, v: raw, t: '', st: 'empty', why: 'Blank', clean: '' };
    const t = force === 'auto' ? guess(v) : force;
    if (t === '?') return { n: i + 1, v, t: '?', st: 'bad', why: "Doesn't look like a ULN, NI number, postcode or UKPRN", clean: v };
    const r = CHECK[t](v);
    return { n: i + 1, v, t, st: r.st, why: r.why, clean: r.clean !== undefined ? r.clean : v };
  });
}
export const SAMPLE = ['1111111129', '1111111128', '11111 11129', '1234567890', '9999999999', 'AB123456C', 'ab 12 34 56 c', 'QQ123456C', 'AB123456', 'GB123456A', 'SW1A 1AA', 'sw1a1aa', 'SW1A 1CI', 'ZZ99 9ZZ', '10001234', '01234567', 'not an id'].join('\n');
