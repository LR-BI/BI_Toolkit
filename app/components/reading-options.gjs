// "Aa" button: font and spacing choices for readability (dyslexia etc.); saved in this browser.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { on } from '@ember/modifier';
import { fn } from '@ember/helper';
import { modifier } from 'ember-modifier';
import { store } from 'bi-toolkit/lib/site';

const FONTS = [
  ['', 'Condensed', 'Default. Fits the most on screen', 'condensed'],
  ['wide', 'Open Sans', 'The same font at full width', 'wide'],
  ['atkinson', 'Atkinson Hyperlegible', 'Letters designed not to be mixed up', 'atkinson'],
  ['lexend', 'Lexend', 'Wide letter shapes for easier reading', 'lexend'],
  ['dyslexic', 'OpenDyslexic', 'Weighted letters for dyslexia', 'dyslexic'],
  ['system', 'System font', "Your computer's own font", 'system'],
];
const SPACES = [
  ['', 'Normal'],
  ['wide', 'Wider'],
  ['widest', 'Widest'],
];

function attr(k) {
  return document.documentElement.getAttribute(k) || '';
}

export default class ReadingOptions extends Component {
  @tracked shown = false;
  @tracked font = attr('data-font');
  @tracked space = attr('data-space');

  get fonts() {
    return FONTS.map(([v, n, d, k]) => ({ v, n, d, k, on: this.font === v }));
  }
  get spaces() {
    return SPACES.map(([v, n]) => ({ v, n, on: this.space === v }));
  }

  set(k, storeKey, v) {
    const r = document.documentElement;
    if (v) r.setAttribute(k, v);
    else r.removeAttribute(k);
    store.set(storeKey, v || null);
    window.dispatchEvent(new Event('resize'));
  }
  pickFont = (v) => {
    this.font = v;
    this.set('data-font', 'bitk.font', v);
  };
  pickSpace = (v) => {
    this.space = v;
    this.set('data-space', 'bitk.space', v);
  };
  toggle = (e) => {
    e.stopPropagation();
    this.shown = !this.shown;
  };
  stop = (e) => e.stopPropagation();
  outside = modifier((el) => {
    const click = () => (this.shown = false);
    const key = (e) => {
      if (e.key === 'Escape' && this.shown) this.shown = false;
    };
    document.addEventListener('click', click);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('click', click);
      document.removeEventListener('keydown', key);
    };
  });

  <template>
    <div class="readopt" {{this.outside}}>
      <button type="button" class="iconbtn" aria-label="Reading options" aria-expanded={{if this.shown "true" "false"}} title="Reading options: font and spacing" {{on "click" this.toggle}}><span class="aa">Aa</span></button>
      {{#if this.shown}}
        {{! template-lint-disable no-invalid-interactive }}
        <div class="ro-pop" role="dialog" aria-label="Reading options" {{on "click" this.stop}}>
          <div class="ro-h">Font</div>
          <div class="ro-fonts">
            {{#each this.fonts as |f|}}
              <button type="button" class="ro-f {{if f.on 'on'}}" data-f={{f.k}} aria-pressed={{if f.on "true" "false"}} {{on "click" (fn this.pickFont f.v)}}>
                <span class="n">{{f.n}}</span><span class="d">{{f.d}}</span>
              </button>
            {{/each}}
          </div>
          <div class="ro-h">Letter and line spacing</div>
          <div class="ro-sp">
            {{#each this.spaces as |s|}}
              <button type="button" class={{if s.on "on"}} aria-pressed={{if s.on "true" "false"}} {{on "click" (fn this.pickSpace s.v)}}>{{s.n}}</button>
            {{/each}}
          </div>
          <div class="ro-note">Saved in this browser for every tool. Ctrl + and Ctrl − change the text size.</div>
        </div>
      {{/if}}
    </div>
  </template>
}
