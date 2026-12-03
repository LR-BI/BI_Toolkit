// Excel column widths <-> cm / inches / pixels, using the workbook default font's max digit width.
export const FONTS = [
  'Aptos', 'Arial', 'Arial Black', 'Arial Narrow', 'Bahnschrift', 'Book Antiqua', 'Bookman Old Style',
  'Calibri', 'Calibri Light', 'Cambria', 'Candara', 'Century', 'Century Gothic', 'Comic Sans MS',
  'Consolas', 'Constantia', 'Corbel', 'Courier New', 'Ebrima', 'Franklin Gothic Medium', 'Gabriola',
  'Gadugi', 'Garamond', 'Georgia', 'Impact', 'Ink Free', 'Leelawadee UI', 'Lucida Console',
  'Lucida Sans Unicode', 'Malgun Gothic', 'Microsoft Himalaya', 'Microsoft JhengHei', 'Microsoft New Tai Lue',
  'Microsoft PhagsPa', 'Microsoft Sans Serif', 'Microsoft Tai Le', 'Microsoft YaHei', 'Microsoft Yi Baiti',
  'MingLiU-ExtB', 'Mongolian Baiti', 'MS Gothic', 'MS PGothic', 'MV Boli', 'Myanmar Text', 'Nirmala UI',
  'Palatino Linotype', 'Segoe Print', 'Segoe Script', 'Segoe UI', 'Segoe UI Light', 'Segoe UI Semibold',
  'Segoe UI Historic', 'Segoe UI Symbol', 'SimSun', 'Sitka Text', 'Sylfaen', 'Tahoma', 'Times New Roman',
  'Trebuchet MS', 'Verdana', 'Yu Gothic',
];
export const DPIS = [[96, '96 (100%)'], [120, '120 (125%)'], [144, '144 (150%)']];

let ctx;
const c2d = () => (ctx = ctx || document.createElement('canvas').getContext('2d'));
const q = (name) => '"' + name.replace(/"/g, '') + '"';

export function installed(name) {
  const c = c2d(), test = 'mmmmmmmmmmlli0123456789WQ';
  return ['monospace', 'serif', 'sans-serif'].some((b) => {
    c.font = '72px ' + b;
    const base = c.measureText(test).width;
    c.font = '72px ' + q(name) + ', ' + b;
    return c.measureText(test).width !== base;
  });
}
export function measuredMdw(font, pt, dpi) {
  if (!(pt > 0)) return null;
  const c = c2d();
  c.font = (pt * dpi) / 72 + 'px ' + q(font) + ', sans-serif';
  let max = 0;
  for (let d = 0; d <= 9; d++) max = Math.max(max, c.measureText(String(d)).width);
  return Math.max(1, Math.round(max));
}
export const pad = (m) => 2 * Math.ceil(m / 4) + 1;
export const toPx = (w, m) => (w < 1 ? Math.round(w * (m + pad(m))) : Math.round(w * m) + pad(m));
export function pxToWidth(p, m) {
  const pd = pad(m), w = p >= m + pd ? (p - pd) / m : p / (m + pd);
  return (Math.round(w * 100) / 100).toFixed(2);
}
export const exportWidth = (p, dpi) => pxToWidth(Math.round((p * 96) / dpi), 7);
export function conv(w, m, dpi) {
  const p = toPx(w, m);
  return { px: p, cm: (p / dpi) * 2.54, inch: p / dpi, pt: (p / dpi) * 72 };
}
export function heightFromPt(pt, dpi) {
  const p = Math.round((pt * dpi) / 72);
  return { px: p, pt: (p * 72) / dpi, cm: (p / dpi) * 2.54, inch: p / dpi };
}
export function calibrate(w, p) {
  let best = null;
  for (let m = 2; m <= 200; m++) {
    const diff = Math.abs(toPx(w, m) - p);
    if (best === null || diff < best.diff) best = { m, diff };
  }
  return best;
}
export const items = (text) => String(text || '').split(/[\n,\t;]+/).map((s) => s.trim()).filter(Boolean);
