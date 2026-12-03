// List to SQL, built from Canon UI kit parts.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { fn } from '@ember/helper';
import CanonRows from 'delphicanon/components/canon-rows';
import CanonRow from 'delphicanon/components/canon-row';
import CanonSwitch from 'delphicanon/components/canon-switch';
import CanonTextArea from 'delphicanon/components/canon-text-area';
import CanonTextCell from 'delphicanon/components/canon-text-cell';
import CanonSegmented from 'delphicanon/components/canon-segmented';
import CanonMenuCell from 'delphicanon/components/canon-menu-cell';
import CanonNumberField from 'delphicanon/components/canon-number-field';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonCodeBlock from 'delphicanon/components/canon-code-block';
import ToolPage from '../tool-page';
import { convert, DEFAULTS, FORMATS, QUOTES, SPLITS } from 'bi-toolkit/lib/list-to-sql';

const SWITCHES = [
  ['trim', 'Trim spaces'],
  ['dedupe', 'Remove duplicates'],
  ['blanks', 'Remove blanks'],
  ['header', 'First row is a header'],
  ['upper', 'UPPER case'],
  ['sort', 'Sort'],
];

export default class ListToSqlTool extends Component {
  @tracked raw = '';
  @tracked o = { ...DEFAULTS };

  formats = FORMATS.map((f) => f[1]);
  splits = SPLITS.map((f) => f[1]);
  quotes = QUOTES.map((f) => f[1]);

  get result() {
    return convert(this.raw, this.o);
  }
  get fmtIndex() {
    return FORMATS.findIndex((f) => f[0] === this.o.fmt);
  }
  get splitIndex() {
    return SPLITS.findIndex((f) => f[0] === this.o.split);
  }
  get quoteIndex() {
    return QUOTES.findIndex((f) => f[0] === this.o.quote);
  }
  get switches() {
    return SWITCHES.map(([k, t]) => ({ k, t, on: this.o[k] }));
  }
  set(k, v) {
    this.o = { ...this.o, [k]: v };
  }
  setRaw = (v) => (this.raw = v);
  setOpt = (k, v) => this.set(k, v);
  setFmt = (i) => this.set('fmt', FORMATS[i][0]);
  setSplit = (i) => this.set('split', SPLITS[i][0]);
  setQuote = (i) => this.set('quote', QUOTES[i][0]);

  <template>
    <ToolPage @title="List to SQL" @steps={{5}}>
      <:lead>Paste a column of values from Excel, an email or a query result and get it back as an IN list, a VALUES table or a temp table, ready to paste into SSMS.</:lead>
      <:howto>
        <ol>
          <li>Paste your values on the left: one per line, or separated by commas or tabs. A header row can be skipped.</li>
          <li>Pick the output: <strong>IN list</strong>, <strong>VALUES table</strong>, <strong>Temp table</strong>, <strong>CTE</strong> or a plain <strong>comma list</strong>. Type a column name to get a full <code>WHERE</code> line.</li>
          <li>Blanks and duplicates are removed and spaces trimmed by default. Numbers are left unquoted unless you pick <strong>Always quote</strong>. Single quotes inside values are escaped for you.</li>
          <li>For long lists, <strong>Chunk size</strong> splits the output into batches (1,000 rows is the most a single INSERT … VALUES allows).</li>
          <li>Click <strong>Copy</strong> and paste into SSMS.</li>
        </ol>
      </:howto>
      <:default>
        <div class="two">
          <div class="frame">
            <CanonHeading @text="Values" />
            <CanonTextArea @value={{this.raw}} @height={{320}} @placeholder="L0012345&#10;L0012346&#10;L0012347" @onChange={{this.setRaw}} />
            <CanonRows>
              {{#each this.switches as |s|}}
                <CanonRow @title={{s.t}}><CanonSwitch @on={{s.on}} @onChange={{fn this.setOpt s.k}} /></CanonRow>
              {{/each}}
              <CanonRow @title="Split on" @form="flush"><CanonMenuCell @items={{this.splits}} @selected={{this.splitIndex}} @label="Split on" @onChange={{this.setSplit}} /></CanonRow>
              <CanonRow @title="Column" @detail="If tab separated" @form="flush"><CanonNumberField @value={{this.o.colno}} @min={{1}} @max={{100}} @label="Column" @onChange={{fn this.setOpt "colno"}} /></CanonRow>
            </CanonRows>
            <div class="stats canon-status-row" data-test-stats>{{this.result.stats}}</div>
          </div>
          <div class="frame">
            <CanonHeading @text="Output" />
            <CanonSegmented @items={{this.formats}} @selected={{this.fmtIndex}} @columns={{3}} @onChange={{this.setFmt}} />
            <CanonRows>
              <CanonRow @title="Column name" @detail="Optional, e.g. p.PERSON_CODE" @form="flush"><CanonTextCell @value={{this.o.col}} @placeholder="p.PERSON_CODE" @onChange={{fn this.setOpt "col"}} /></CanonRow>
              <CanonRow @title="Quoting" @form="flush"><CanonMenuCell @items={{this.quotes}} @selected={{this.quoteIndex}} @label="Quoting" @onChange={{this.setQuote}} /></CanonRow>
              <CanonRow @title="N'' (Unicode)"><CanonSwitch @on={{this.o.nprefix}} @onChange={{fn this.setOpt "nprefix"}} /></CanonRow>
              <CanonRow @title="Chunk size" @detail="0 = off" @form="flush"><CanonNumberField @value={{this.o.chunk}} @min={{0}} @max={{100000}} @step={{100}} @label="Chunk size" @onChange={{fn this.setOpt "chunk"}} /></CanonRow>
            </CanonRows>
            <CanonCodeBlock @code={{this.result.out}} @language="sql" @maxHeight={{520}} data-test-out />
          </div>
        </div>
      </:default>
    </ToolPage>
  </template>
}
