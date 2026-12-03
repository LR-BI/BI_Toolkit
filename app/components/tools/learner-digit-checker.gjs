// Learner Digit Checker, built from Canon UI kit parts.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import CanonRows from 'delphicanon/components/canon-rows';
import CanonRow from 'delphicanon/components/canon-row';
import CanonSwitch from 'delphicanon/components/canon-switch';
import CanonTextArea from 'delphicanon/components/canon-text-area';
import CanonSegmented from 'delphicanon/components/canon-segmented';
import CanonMenuCell from 'delphicanon/components/canon-menu-cell';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonTiles from 'delphicanon/components/canon-tiles';
import CanonButton from 'delphicanon/components/canon-button';
import ToolPage from '../tool-page';
import Remount from '../remount';
import { check, LABEL, parse, SAMPLE, STATUS } from 'bi-toolkit/lib/digits';
import { copyText } from 'bi-toolkit/lib/copy';

const TYPES = [['auto', 'Auto'], ['uln', 'ULN'], ['ni', 'NI number'], ['pc', 'Postcode'], ['ukprn', 'UKPRN']];
const TABS = [['all', 'All'], ['problems', 'Problems'], ['bad', 'Invalid'], ['fix', 'Fixable'], ['ok', 'Valid']];

export default class DigitChecker extends Component {
  @tracked text = '';
  @tracked type = 'auto';
  @tracked header = false;
  @tracked col = 0;
  @tracked tab = 'all';
  @tracked gen = 0;

  types = TYPES.map((t) => t[1]);
  tabs = TABS.map((t) => t[1]);

  get parsed() {
    return parse(this.text, this.header, this.col);
  }
  get results() {
    return check(this.parsed.lines, this.type);
  }
  get tiles() {
    const r = this.results, cnt = { ok: 0, fix: 0, bad: 0, special: 0, empty: 0 }, types = {};
    r.forEach((x) => {
      cnt[x.st]++;
      if (x.t) types[x.t] = (types[x.t] || 0) + 1;
    });
    const n = (v) => v.toLocaleString();
    const t = [
      { label: 'Checked', value: n(r.length) },
      { label: 'Valid', value: n(cnt.ok), level: r.length ? cnt.ok / r.length : 0 },
      { label: 'Fixable', value: n(cnt.fix) },
      { label: 'Invalid', value: n(cnt.bad) },
    ];
    if (cnt.special) t.push({ label: 'Special', value: n(cnt.special) });
    if (cnt.empty) t.push({ label: 'Blank', value: n(cnt.empty) });
    t.push({ label: 'Types', value: Object.keys(types).map((k) => LABEL[k] + ' ' + types[k]).join(' · ') || '-' });
    return t;
  }
  get rows() {
    const tab = this.tab;
    return this.results
      .filter((r) => tab === 'all' || (tab === 'problems' ? ['bad', 'fix', 'special'].includes(r.st) : r.st === tab))
      .slice(0, 5000)
      .map((r) => ({ ...r, type: LABEL[r.t] || '', status: STATUS[r.st], cls: r.st === 'empty' ? 'special' : r.st, cleaned: r.st === 'fix' || r.st === 'special' ? r.clean : '' }));
  }
  get typeIndex() {
    return TYPES.findIndex((t) => t[0] === this.type);
  }
  get tabIndex() {
    return TABS.findIndex((t) => t[0] === this.tab);
  }

  setText = (v) => (this.text = v);
  setType = (i) => (this.type = TYPES[i][0]);
  setHeader = (v) => (this.header = v);
  setCol = (i) => (this.col = i);
  setTab = (i) => (this.tab = TABS[i][0]);
  sample = () => {
    this.text = SAMPLE;
    this.gen++;
  };
  copyBad = () => {
    const rows = [['Row', 'Value', 'Type', 'Result', 'Why', 'Cleaned'].join('\t')];
    this.results.filter((r) => r.st !== 'ok' && r.st !== 'empty').forEach((r) => rows.push([r.n, r.v, LABEL[r.t] || '', r.st, r.why, r.clean].join('\t')));
    copyText(rows.join('\n'));
  };
  copyClean = () => copyText(this.results.map((r) => (r.st === 'empty' ? '' : r.st === 'bad' ? r.v : r.clean)).join('\n'));

  <template>
    <ToolPage @title="Learner Digit Checker" @steps={{4}}>
      <:lead>Check a list of ULNs, National Insurance numbers, postcodes and UKPRNs against the ILR rules: format, check digit and the special "unknown" values, with a cleaned-up version where it can be fixed.</:lead>
      <:howto>
        <ol>
          <li>Paste values, one per line. A column copied from SSMS or Excel works; if you paste several columns, pick which one to check.</li>
          <li>Leave <strong>Type</strong> on <strong>Auto</strong> to work out each value's type, or pick one to check everything as that type.</li>
          <li>Results are <strong>valid</strong>, <strong>fixable</strong> (right value, wrong format; the fixed version is shown), <strong>invalid</strong>, or <strong>special</strong> (ILR placeholders like <code>ZZ99 9ZZ</code> or <code>9999999999</code>).</li>
          <li><strong>Copy problems</strong> copies the non-valid rows with reasons. <strong>Copy cleaned list</strong> copies every value in its original order, fixed where possible.</li>
        </ol>
        <p>These are format checks only. A postcode can be correctly formatted but not exist, and a ULN can pass its check digit but belong to someone else.</p>
      </:howto>
      <:default>
        <div class="frame">
          <CanonHeading @text="Values" />
          <Remount @key={{this.gen}}><CanonTextArea @value={{this.text}} @height={{200}} @placeholder="1111111129&#10;ab 12 34 56 c&#10;sw1a 1aa&#10;10001234" @onChange={{this.setText}} /></Remount>
          <CanonRows>
            <CanonRow @title="Type" @form="flush"><CanonSegmented @items={{this.types}} @selected={{this.typeIndex}} @onChange={{this.setType}} /></CanonRow>
            {{#if this.parsed.columns.length}}
              <CanonRow @title="Column" @form="flush"><CanonMenuCell @items={{this.parsed.columns}} @selected={{this.col}} @label="Column" @onChange={{this.setCol}} /></CanonRow>
            {{/if}}
            <CanonRow @title="First row is a header"><CanonSwitch @on={{this.header}} @onChange={{this.setHeader}} /></CanonRow>
          </CanonRows>
          <CanonButton @text="Load sample" @onClick={{this.sample}} />
        </div>

        {{#if this.results.length}}
          <div class="frame block" data-test-results>
            <CanonHeading @text="Results" />
            <CanonTiles @items={{this.tiles}} class="tiles-tone" />
            <CanonSegmented @items={{this.tabs}} @selected={{this.tabIndex}} @onChange={{this.setTab}} />
            <div class="acts2">
              <CanonButton @text="Copy problems" @flashesCopied={{true}} @onClick={{this.copyBad}} />
              <CanonButton @text="Copy cleaned list" @flashesCopied={{true}} @onClick={{this.copyClean}} />
            </div>
            <div class="tablewrap">
              <table>
                <thead><tr><th>#</th><th>Value</th><th>Type</th><th>Result</th><th>Why</th><th>Cleaned</th></tr></thead>
                <tbody>
                  {{#each this.rows as |r|}}
                    <tr><td class="num">{{r.n}}</td><td class="mono nowrap">{{r.v}}</td><td>{{r.type}}</td><td><span class="badge {{r.cls}}">{{r.status}}</span></td><td>{{r.why}}</td><td class="mono nowrap">{{r.cleaned}}</td></tr>
                  {{/each}}
                </tbody>
              </table>
            </div>
          </div>
        {{/if}}

        <details>
          <summary>Rules used</summary>
          <p><strong>ULN:</strong> 10 digits. Multiply the first nine digits by 10, 9, 8 … 2 and add them up; take the remainder after dividing by 11. A remainder of 0 is invalid; otherwise 10 minus the remainder must equal the 10th digit (ILR rule ULN_04). <code>9999999999</code> is the ILR placeholder for "not known".</p>
          <p><strong>NI number:</strong> 2 letters, 6 digits, then A, B, C or D. D, F, I, Q, U and V are never used as either prefix letter, O is never the second letter, and the prefixes BG, GB, KN, NK, NT, TN and ZZ aren't used (HMRC NIM39110).</p>
          <p><strong>Postcode:</strong> upper case, 1–2 letters then 1–2 digits (or a digit and a letter), a space, then a digit and two letters that aren't C, I, K, M, O or V. <code>ZZ99 9ZZ</code> is the ILR value for an unknown postcode.</p>
          <p><strong>UKPRN:</strong> 8 digits, 10000000 to 99999999.</p>
        </details>
      </:default>
    </ToolPage>
  </template>
}
