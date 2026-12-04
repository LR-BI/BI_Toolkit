// "Aa" button: colour scheme, plus font and spacing choices for readability (dyslexia etc.); saved in this browser.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { on } from '@ember/modifier';
import { fn } from '@ember/helper';
import { modifier } from 'ember-modifier';
import { htmlSafe } from '@ember/template';
import { store } from 'bi-toolkit/lib/site';

// Colour schemes, named after places penguins live (styles in public/assets/palettes.css)
const PALETTES = [
  ['', 'Aurora', 'Southern lights purple. The original', ['#c8bfff', '#9e89ff', '#765de5', '#522fb6', '#2e176d']],
  ['antarctica', 'Antarctica', 'Sea ice and glacier blue', ['#ecf4f5', '#dde7e9', '#b2cfd0', '#94c8c8', '#1d5d64']],
  ['galapagos', 'Galápagos', 'Lava, sunset and volcanic rock', ['#e45900', '#e20018', '#a40040', '#a3000a', '#10060a']],
  ['aotearoa', 'Aotearoa', 'New Zealand fern, tussock and earth', ['#e6e1c5', '#bfd2c2', '#ccc9ae', '#2f5700', '#714f00']],
];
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
  @tracked palette = attr('data-palette');

  get palettes() {
    return PALETTES.map(([v, n, d, c]) => ({ v, n, d, on: this.palette === v, sw: c.map((x) => htmlSafe('background:' + x)) }));
  }
  pickPalette = (v) => {
    this.palette = v;
    this.set('data-palette', 'bitk.palette', v);
  };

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
      <button type="button" class="iconbtn" aria-label="Colours and reading options" aria-expanded={{if this.shown "true" "false"}} title="Colours, font and spacing" {{on "click" this.toggle}}><span class="aa">Aa</span></button>
      {{#if this.shown}}
        {{! template-lint-disable no-invalid-interactive }}
        <div class="ro-pop" role="dialog" aria-label="Colours and reading options" {{on "click" this.stop}}>
          <div class="ro-h">Colours</div>
          <div class="ro-pal" data-test-palettes>
            {{#each this.palettes as |p|}}
              <button type="button" class={{if p.on "on"}} aria-pressed={{if p.on "true" "false"}} {{on "click" (fn this.pickPalette p.v)}}>
                <span class="sw" aria-hidden="true">{{#each p.sw as |c|}}<i style={{c}}></i>{{/each}}</span>
                <span class="n">{{p.n}}</span><span class="d">{{p.d}}</span>
              </button>
            {{/each}}
          </div>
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
          <div class="ro-note">Saved in this browser for every tool. Light or dark comes from the moon button. Ctrl + and Ctrl − change the text size.</div>
        </div>
      {{/if}}
    </div>
  </template>
}
