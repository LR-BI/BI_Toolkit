// Penguin-shaped tab cut into the sidebar edge, with the page name written down it.
// Click: scrolled down -> back to the top; at the top -> fold or open the sidebar.
import Component from '@glimmer/component';
import { modifier } from 'ember-modifier';

const NS = 'http://www.w3.org/2000/svg';
function mk(tag, at) {
  const e = document.createElementNS(NS, tag);
  for (const k in at) e.setAttribute(k, at[k]);
  return e;
}
function build(label) {
  const cv = document.createElement('canvas').getContext('2d');
  cv.font = '600 14px ' + getComputedStyle(document.body).fontFamily;
  const len = Math.ceil(cv.measureText(label).width) + 10,
    W = 58,
    B = Math.max(30, len - 40),
    H = 140 + B;
  const d =
    'M' + (W + 1) + ',-14 Q' + (W + 1) + ',2 ' + (W - 8) + ',3 ' +
    'C' + (W - 18) + ',2 24,3 19,9 C15,13 14,18 14,21 ' +
    'L1,27 L15,31 ' +
    'C16,36 18,40 21,43 ' +
    'C9,52 4,68 4,86 L4,' + (86 + B) + ' ' +
    'C4,' + (106 + B) + ' 9,' + (118 + B) + ' 18,' + (124 + B) + ' ' +
    'L3,' + (130 + B) + ' L30,' + (130 + B) + ' ' +
    'C38,' + (131 + B) + ' 46,' + (131 + B) + ' ' + (W - 6) + ',' + (133 + B) + ' Q' + (W + 1) + ',' + (134 + B) + ' ' + (W + 1) + ',' + (H + 12) + ' Z';
  const belly =
    'M21,46 C12,56 9,70 9,86 L9,' + (86 + B) + ' C9,' + (102 + B) + ' 13,' + (113 + B) + ' 21,' + (120 + B) +
    ' C29,' + (110 + B) + ' 33,' + (98 + B) + ' 33,' + (86 + B) + ' L33,86 C33,68 29,54 21,46 Z';
  const svg = mk('svg', { width: W + 1, height: H, 'aria-hidden': 'true' });
  svg.appendChild(mk('path', { class: 'body', d }));
  svg.appendChild(mk('path', { class: 'outline', d: d.replace(/ Z$/, '') }));
  svg.appendChild(mk('path', { class: 'belly', d: belly }));
  svg.appendChild(mk('path', { class: 'flipper', d: 'M' + (W - 10) + ',58 C' + (W - 4) + ',' + (78 + B / 3) + ' ' + (W - 6) + ',' + (96 + B / 2) + ' ' + (W - 16) + ',' + (112 + B / 2) }));
  svg.appendChild(mk('path', { class: 'beak', d: 'M15,21 L1,27 L15,31 Z' }));
  svg.appendChild(mk('circle', { class: 'eyering', cx: 27, cy: 18, r: 5 }));
  svg.appendChild(mk('circle', { class: 'eye', cx: 26, cy: 18, r: 2.6 }));
  svg.appendChild(mk('path', { class: 'feet', d: 'M18,' + (124 + B) + ' L3,' + (130 + B) + ' L30,' + (130 + B) + ' Z' }));
  const tx = mk('text', { class: 'lbl', x: 0, y: 0, 'text-anchor': 'middle', 'dominant-baseline': 'central', transform: 'translate(21,' + (83 + B / 2) + ') rotate(90)' });
  tx.textContent = label;
  svg.appendChild(tx);
  return { svg, W, H };
}

export default class PenguinTab extends Component {
  tab = modifier((el, [label]) => {
    const { svg, W, H } = build(label);
    el.replaceChildren(svg);
    const side = document.querySelector('.sidebar');
    if (side) side.style.setProperty('--tabh', H + 30 + 'px');
    const place = () => {
      const s = document.querySelector('.sidebar');
      if (s) el.style.left = s.getBoundingClientRect().right - W + 'px';
    };
    const tip = () => {
      el.title =
        window.scrollY > 40
          ? label + ': back to top'
          : label + ': ' + (document.body.classList.contains('side-mini') ? 'open the sidebar' : 'fold the sidebar');
    };
    const follow = () => {
      const t0 = performance.now();
      const f = () => {
        place();
        if (performance.now() - t0 < 320) requestAnimationFrame(f);
      };
      f();
    };
    const click = () => {
      if (window.scrollY > 40) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      this.args.onFold?.();
      requestAnimationFrame(() => {
        follow();
        tip();
      });
    };
    place();
    tip();
    // stay on the sidebar's edge whenever its width changes (font, spacing, fold)
    const ro = window.ResizeObserver && side ? new ResizeObserver(place) : null;
    if (ro) ro.observe(side);
    el.addEventListener('click', click);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', tip, { passive: true });
    return () => {
      if (ro) ro.disconnect();
      el.removeEventListener('click', click);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', tip);
    };
  });
  // after the sidebar width changes (fold, font)
  follow = modifier((el, [mini]) => {
    void mini;
    const W = 58,
      t0 = performance.now();
    const f = () => {
      const s = document.querySelector('.sidebar');
      if (s) el.style.left = s.getBoundingClientRect().right - W + 'px';
      if (performance.now() - t0 < 320) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });

  <template>
    <div class="penguin-tab" {{this.tab @label}} {{this.follow @mini}}></div>
  </template>
}
