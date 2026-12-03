// Random Password Generator: word + word + number + symbol, e.g. TealWombat482!
// The two word lists and the number range are picked from dropdowns (app/lib/password-words.js).
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import CanonButton from 'delphicanon/components/canon-button';
import CanonRows from 'delphicanon/components/canon-rows';
import CanonRow from 'delphicanon/components/canon-row';
import CanonSwitch from 'delphicanon/components/canon-switch';
import CanonTextCell from 'delphicanon/components/canon-text-cell';
import CanonSegmented from 'delphicanon/components/canon-segmented';
import CanonNumberField from 'delphicanon/components/canon-number-field';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonMenuCell from 'delphicanon/components/canon-menu-cell';
import ToolPage from '../tool-page';
import { FIRST, SECOND, MIX, NUMBERS } from 'bi-toolkit/lib/password-words';
import { store } from 'bi-toolkit/lib/site';

// UK QWERTY symbols
export const SAFE = '!$%^&*()-_=+#@?';
export const FULL = '!"£$%^&*()-_=+[]{};:\'@#~,./<>?\\|`¬';

// Unbiased secure random int in [0, n)
export function rand(n) {
  const buf = new Uint32Array(1),
    limit = Math.floor(0x100000000 / n) * n;
  do crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % n;
}
const pick = (a) => a[rand(a.length)];
export function symList(s) {
  return [...new Set(Array.from(s).filter((c) => c.trim()))];
}
const ALL = [...new Set(SECOND.flatMap((x) => x[2]))];
export function words(first, second) {
  const a = (FIRST.find((x) => x[0] === first) || FIRST[0])[2];
  const b = second === MIX[0] ? ALL : (SECOND.find((x) => x[0] === second) || SECOND[0])[2];
  return [a, b];
}
// opt: { first, second, max } from the dropdowns
export function make(syms, useSym, opt = {}) {
  const s = symList(syms), [a, b] = words(opt.first, opt.second);
  return pick(a) + pick(b) + (rand(opt.max || 1000) + 1) + (useSym && s.length ? pick(s) : '');
}
const PREF = 'bitk.password.v1';
function loadPref() {
  try {
    return JSON.parse(store.get(PREF, '{}')) || {};
  } catch {
    return {};
  }
}
const fmt = (n) => (n >= 1e9 ? (n / 1e9).toFixed(1) + ' billion' : n >= 1e6 ? (n / 1e6).toFixed(1) + ' million' : Math.round(n).toLocaleString('en-GB'));

export default class PasswordTool extends Component {
  pref = loadPref();
  @tracked first = FIRST.some((x) => x[0] === this.pref.first) ? this.pref.first : 'colours';
  @tracked second = this.pref.second === MIX[0] || SECOND.some((x) => x[0] === this.pref.second) ? this.pref.second : 'animals';
  @tracked max = NUMBERS.some((x) => x[0] === this.pref.max) ? this.pref.max : 1000;
  @tracked useSym = true;
  @tracked syms = SAFE;
  @tracked pw = make(SAFE, true, this.opt);
  get opt() {
    return { first: this.first, second: this.second, max: this.max };
  }
  // dropdown lists and current positions
  firstNames = FIRST.map((x) => x[1]);
  secondKeys = [...SECOND.map((x) => x[0]), MIX[0]];
  secondNames = [...SECOND.map((x) => x[1]), MIX[1]];
  numberNames = NUMBERS.map((x) => x[1]);
  get firstIdx() {
    return FIRST.findIndex((x) => x[0] === this.first);
  }
  get secondIdx() {
    return this.secondKeys.indexOf(this.second);
  }
  get numberIdx() {
    return NUMBERS.findIndex((x) => x[0] === this.max);
  }
  get counts() {
    const [a, b] = words(this.first, this.second), n = symList(this.syms).length;
    const base = a.length * b.length * this.max;
    return { a: a.length, b: b.length, base: fmt(base), all: this.useSym && n ? fmt(base * n) : '', n };
  }
  get example() {
    const [a, b] = words(this.first, this.second);
    return a[0] + b[0] + (this.max > 99 ? '482' : '48') + '!';
  }
  savePref() {
    store.set(PREF, JSON.stringify(this.opt));
  }
  setFirst = (i) => {
    this.first = FIRST[i][0];
    this.savePref();
    this.again();
  };
  setSecond = (i) => {
    this.second = this.secondKeys[i];
    this.savePref();
    this.again();
  };
  setMax = (i) => {
    this.max = NUMBERS[i][0];
    this.savePref();
    this.again();
  };
  @tracked n = 10;
  @tracked list = [];

  get setIndex() {
    return this.syms === SAFE ? 0 : this.syms === FULL ? 1 : null;
  }
  get symInfo() {
    const n = symList(this.syms).length;
    return this.useSym ? (n ? n + ' symbols in the list' : 'List is empty, so no symbol will be added') : 'No symbol';
  }
  get rows() {
    return this.list.map((p, i) => ({ i: i + 1, p }));
  }
  copy(text) {
    if (navigator.clipboard) navigator.clipboard.writeText(text);
  }

  again = () => (this.pw = make(this.syms, this.useSym, this.opt));
  setUse = (on) => {
    this.useSym = on;
    this.again();
  };
  setSyms = (v) => (this.syms = v);
  pickSet = (i) => {
    this.syms = i === 0 ? SAFE : FULL;
    this.again();
  };
  copyOne = () => this.copy(this.pw);
  setN = (v) => (this.n = v);
  batch = () => {
    const n = Math.max(1, Math.min(500, Math.round(this.n) || 1));
    this.list = Array.from({ length: n }, () => make(this.syms, this.useSym, this.opt));
  };
  copyAll = () => {
    if (this.list.length) this.copy(this.list.join('\n'));
  };

  <template>
    <ToolPage @title="Random Password Generator" @steps={{5}}>
      <:lead>Easy-to-read passwords made of two words, a number and a symbol, e.g. <code>TealWombat482!</code> or <code>BraveSpanner57#</code>. Pick the word lists below.</:lead>
      <:howto>
        <ol>
          <li>A password is ready when the page opens. Click <strong>New password</strong> for another, and <strong>Copy</strong> to copy it.</li>
          <li>Under <strong>Words</strong>, choose the lists the two words come from (colours, friendly words or weather, then animals, hand tools, vehicles, fruit and veg, birds, space, instruments, sports or a mix of all) and how big the number can be. Your choices are remembered in this browser.</li>
          <li>The symbol at the end comes from the <strong>Safe set</strong> by default. Use <strong>Full UK set</strong> for every keyboard symbol, edit the list by hand, or switch off <strong>Add a symbol</strong>.</li>
          <li>Need several? Set <strong>How many</strong> under Batch, click <strong>Generate</strong>, then <strong>Copy all</strong>. They paste into Excel one per row.</li>
          <li>These are meant for first logins that must be changed, not for long-term use.</li>
        </ol>
      </:howto>
      <:default>
        <div class="two">
          <div class="frame">
            <CanonHeading @text="Suggested random password" />
            <div class="readout" data-test-pw>{{this.pw}}</div>
            <div class="acts2">
              <CanonButton @kind="primary" @text="New password" @onClick={{this.again}} />
              <CanonButton @text="Copy" @flashesCopied={{true}} @onClick={{this.copyOne}} />
            </div>
          </div>
          <div class="frame">
            <CanonHeading @text="Symbol" />
            <CanonRows>
              <CanonRow @title="Add a symbol" @detail={{this.symInfo}}>
                <CanonSwitch @on={{this.useSym}} @onChange={{this.setUse}} />
              </CanonRow>
              <CanonRow @title="Symbol set" @form="flush">
                <CanonSegmented @items={{this.sets}} @selected={{this.setIndex}} @onChange={{this.pickSet}} />
              </CanonRow>
              <CanonRow @title="Symbols to pick from (UK QWERTY)" @form="stacked">
                <CanonTextCell @value={{this.syms}} @onChange={{this.setSyms}} />
              </CanonRow>
            </CanonRows>
          </div>
        </div>

        <div class="frame block">
          <CanonHeading @text="Words" />
          <CanonRows>
            <CanonRow @title="First word" @detail="{{this.counts.a}} words" @form="flush">
              <CanonMenuCell @items={{this.firstNames}} @selected={{this.firstIdx}} @label="First word" @onChange={{this.setFirst}} data-test-first />
            </CanonRow>
            <CanonRow @title="Second word" @detail="{{this.counts.b}} words" @form="flush">
              <CanonMenuCell @items={{this.secondNames}} @selected={{this.secondIdx}} @label="Second word" @onChange={{this.setSecond}} data-test-second />
            </CanonRow>
            <CanonRow @title="Number" @detail="e.g. {{this.example}}" @form="flush">
              <CanonMenuCell @items={{this.numberNames}} @selected={{this.numberIdx}} @label="Number" @onChange={{this.setMax}} data-test-number />
            </CanonRow>
          </CanonRows>
          <p class="empty-note" data-test-combos>About {{this.counts.base}} combinations{{#if this.counts.all}}, or {{this.counts.all}} with a symbol from the list{{/if}}.</p>
        </div>

        <div class="frame block">
          <CanonHeading @text="Batch" />
          <CanonRows>
            <CanonRow @title="How many" @detail="1 to 500" @form="flush">
              <CanonNumberField @value={{this.n}} @min={{1}} @max={{500}} @step={{1}} @label="How many" @onChange={{this.setN}} />
            </CanonRow>
          </CanonRows>
          <div class="acts2">
            <CanonButton @kind="primary" @text="Generate" @onClick={{this.batch}} />
            <CanonButton @text="Copy all" @flashesCopied={{true}} @disabled={{if this.list.length false true}} @onClick={{this.copyAll}} />
          </div>
          {{#if this.list.length}}
            <table id="list">
              <thead><tr><th>#</th><th>Password</th></tr></thead>
              <tbody>
                {{#each this.rows as |r|}}<tr><td class="num">{{r.i}}</td><td style="font-family:var(--mono)">{{r.p}}</td></tr>{{/each}}
              </tbody>
            </table>
          {{/if}}
        </div>

        <details>
          <summary>How it works</summary>
          <p>Picks one word from each chosen list, a number in the chosen range and, if on, one symbol from the list, using the browser's secure random generator (<code>crypto.getRandomValues</code>). Nothing is sent anywhere.</p>
          <p>The safe set skips keys that often break things or confuse users: <code>£ ¬</code> (not plain ASCII), quotes, backslash, backtick, <code>| &lt; &gt;</code>. The full set is every symbol on a UK keyboard.</p>
          <p>With these settings that's about {{this.counts.base}} combinations without a symbol{{#if this.counts.all}} and {{this.counts.all}} with one{{/if}} (shown under Words). Fine for a first-login password the user must change; too weak for anything long-lived.</p>
        </details>
      </:default>
    </ToolPage>
  </template>

  sets = ['Safe set', 'Full UK set'];
}
