// Result Set Diff, built from Canon UI kit parts.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { fn } from '@ember/helper';
import CanonRows from 'delphicanon/components/canon-rows';
import CanonRow from 'delphicanon/components/canon-row';
import CanonSwitch from 'delphicanon/components/canon-switch';
import CanonTextArea from 'delphicanon/components/canon-text-area';
import CanonSegmented from 'delphicanon/components/canon-segmented';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonTiles from 'delphicanon/components/canon-tiles';
import CanonButton from 'delphicanon/components/canon-button';
import ToolPage from '../tool-page';
import Remount from '../remount';
import { diff, KIND, MAXROWS, rowsFor, SAMPLE_A, SAMPLE_B, show } from 'bi-toolkit/lib/result-diff';
import { copyText } from 'bi-toolkit/lib/copy';

const OPTS = [['header', 'First row is headers'], ['trim', 'Trim spaces'], ['icase', 'Ignore case'], ['nulls', 'NULL = blank'], ['nums', '1.0 = 1']];

export default class ResultDiff extends Component {
  @tracked a = '';
  @tracked b = '';
  @tracked o = { header: true, trim: true, icase: false, nulls: true, nums: true };
  @tracked keys = null; // null = suggest
  @tracked tab = 'chg';
  @tracked gen = 0; // bumps to reset the text areas (sample, swap)

  get R() {
    return diff(this.a, this.b, { ...this.o, autoKey: this.keys === null }, this.keys);
  }
  get opts() {
    return OPTS.map(([k, t]) => ({ k, t, on: this.o[k] }));
  }
  get keyList() {
    const R = this.R;
    return (R.common || []).map((c) => ({ c, on: R.keys ? R.keys.includes(c) : false }));
  }
  get tiles() {
    const R = this.R, n = (v) => v.toLocaleString(), t = [
      { label: 'Before rows', value: n(R.A.rows.length) },
      { label: 'After rows', value: n(R.B.rows.length) },
      { label: 'Unchanged', value: n(R.same) },
    ];
    if (R.keys.length) t.push({ label: 'Changed', value: n(R.chg.length) });
    t.push({ label: 'Added', value: n(R.add.length) }, { label: 'Removed', value: n(R.del.length) });
    return t;
  }
  get colChanges() {
    const c = this.R.colCount;
    return Object.keys(c).sort((x, y) => c[y] - c[x]).map((k) => k + ' × ' + c[k].toLocaleString());
  }
  get warning() {
    const R = this.R, w = [];
    if (R.dupA || R.dupB)
      w.push("The key isn't unique: " + (R.dupA ? R.dupA + ' duplicate key(s) in Before' : '') + (R.dupA && R.dupB ? ', ' : '') + (R.dupB ? R.dupB + ' in After' : '') + '. Only the first row per key is compared; add another key column.');
    if (R.onlyA.length) w.push('Only in Before: ' + R.onlyA.join(', ') + ' (not compared).');
    if (R.onlyB.length) w.push('Only in After: ' + R.onlyB.join(', ') + ' (not compared).');
    return w.join(' ');
  }
  get tabDefs() {
    const R = this.R;
    return R.keys.length
      ? [['chg', 'Changed', R.chg.length], ['add', 'Added', R.add.length], ['del', 'Removed', R.del.length], ['all', 'All differences', R.chg.length + R.add.length + R.del.length]]
      : [['add', 'Added', R.add.length], ['del', 'Removed', R.del.length], ['all', 'All differences', R.add.length + R.del.length]];
  }
  get curTab() {
    const d = this.tabDefs;
    return d.some((x) => x[0] === this.tab) ? this.tab : d[0][0];
  }
  get tabLabels() {
    return this.tabDefs.map((x) => x[1] + ' (' + x[2].toLocaleString() + ')');
  }
  get tabIndex() {
    return this.tabDefs.findIndex((x) => x[0] === this.curTab);
  }
  get head() {
    const R = this.R;
    return R.common.map((c) => c + (R.keys.includes(c) ? ' 🔑' : ''));
  }
  get all() {
    return rowsFor(this.R, this.curTab);
  }
  get rows() {
    const R = this.R;
    return this.all.slice(0, MAXROWS).map((x) => ({
      k: x.k,
      tag: KIND[x.k],
      cells: R.common.map((c, j) => {
        if (x.k === 'chg' && x.d.includes(j)) return { chg: true, old: show(x.a[R.ia[j]]), v: show(x.b[R.ib[j]]) };
        return { v: show(x.k === 'del' ? x.a[R.ia[j]] : x.b[R.ib[j]]) };
      }),
    }));
  }
  get shown() {
    const n = this.all.length;
    return n > MAXROWS ? 'Showing the first ' + MAXROWS.toLocaleString() + ' of ' + n.toLocaleString() + ' rows. Copy gets them all.' : '';
  }

  setA = (v) => (this.a = v);
  setB = (v) => (this.b = v);
  setOpt = (k, v) => (this.o = { ...this.o, [k]: v });
  toggleKey = (c, on) => {
    const cur = this.R.keys.slice();
    this.keys = this.R.common.filter((x) => (x === c ? on : cur.includes(x)));
  };
  setTab = (i) => (this.tab = this.tabDefs[i][0]);
  sample = () => {
    this.a = SAMPLE_A;
    this.b = SAMPLE_B;
    this.keys = null;
    this.gen++;
  };
  swap = () => {
    [this.a, this.b] = [this.b, this.a];
    this.gen++;
  };
  copyKeys = () => {
    const R = this.R, cols = R.keys.length ? R.keys : R.common.slice(0, 1);
    copyText(this.all.map((x) => { const r = x.b || x.a, idx = x.b ? R.ib : R.ia; return cols.map((c) => show(r[idx[R.common.indexOf(c)]])).join('\t'); }).join('\n'));
  };
  copyRows = () => {
    const R = this.R, lines = [['change'].concat(R.common).join('\t')];
    this.all.forEach((x) => { const r = x.b || x.a, idx = x.b ? R.ib : R.ia; lines.push([KIND[x.k]].concat(R.common.map((c, j) => show(r[idx[j]]))).join('\t')); });
    copyText(lines.join('\n'));
  };

  <template>
    <ToolPage @title="Result Set Diff" @steps={{5}}>
      <:lead>Paste the results of a query before and after a change and see exactly which rows were added, removed or changed, and in which columns.</:lead>
      <:howto>
        <ol>
          <li>Run the old query in SSMS, right-click the results grid &gt; <strong>Copy with Headers</strong>, and paste into <strong>Before</strong>. Do the same with the new query into <strong>After</strong>. CSV from Excel works too.</li>
          <li>Switch on the <strong>key column(s)</strong> that identify a row, e.g. PERSON_CODE, or PERSON_CODE + UIO_ID. The tool suggests a column that's unique in both.</li>
          <li>Read the summary, then use the tabs to see <strong>Changed</strong> rows (old value struck through, new value next to it), <strong>Added</strong> rows and <strong>Removed</strong> rows.</li>
          <li>With no key on, whole rows are compared, so you only get added and removed.</li>
          <li><strong>Copy keys</strong> gives you the keys of the rows on the current tab, to paste into List to SQL or a WHERE clause.</li>
        </ol>
        <p>Try <strong>Load sample</strong> first.</p>
      </:howto>
      <:default>
          <div class="two">
            <div class="frame">
              <CanonHeading @text="Before" />
              <Remount @key={{this.gen}}><CanonTextArea @value={{this.a}} @height={{220}} @placeholder="Paste results with headers" @onChange={{this.setA}} data-test-a /></Remount>
            </div>
            <div class="frame">
              <CanonHeading @text="After" />
              <Remount @key={{this.gen}}><CanonTextArea @value={{this.b}} @height={{220}} @placeholder="Paste results with headers" @onChange={{this.setB}} data-test-b /></Remount>
            </div>
          </div>
        <div class="two block">
          <div class="frame">
            <CanonHeading @text="Compare" />
            <CanonRows>
              {{#each this.opts as |s|}}
                <CanonRow @title={{s.t}}><CanonSwitch @on={{s.on}} @onChange={{fn this.setOpt s.k}} /></CanonRow>
              {{/each}}
            </CanonRows>
            <div class="acts2">
              <CanonButton @text="Load sample" @onClick={{this.sample}} />
              <CanonButton @text="Swap" @onClick={{this.swap}} />
            </div>
          </div>
          <div class="frame">
            <CanonHeading @text="Key column(s)" />
            {{#if this.keyList.length}}
              <CanonRows>
                {{#each this.keyList as |k|}}
                  <CanonRow @title={{k.c}}><CanonSwitch @on={{k.on}} @onChange={{fn this.toggleKey k.c}} /></CanonRow>
                {{/each}}
              </CanonRows>
            {{else}}
              <div class="empty-note">{{if this.R.err this.R.err "Paste both result sets first."}}</div>
            {{/if}}
          </div>
        </div>

        {{#if this.R.ready}}
          <div class="frame block" data-test-results>
            <CanonHeading @text="Differences" />
            <CanonTiles @items={{this.tiles}} class="tiles-tone" />
            {{#if this.colChanges.length}}
              <div class="empty-note">Columns that changed: {{#each this.colChanges as |c|}}<span class="chip">{{c}}</span>{{/each}}</div>
            {{/if}}
            {{#if this.warning}}<div class="warn">{{this.warning}}</div>{{/if}}
            <CanonSegmented @items={{this.tabLabels}} @selected={{this.tabIndex}} @onChange={{this.setTab}} />
            <div class="acts2">
              <CanonButton @text="Copy keys" @flashesCopied={{true}} @onClick={{this.copyKeys}} />
              <CanonButton @text="Copy rows (tab separated)" @flashesCopied={{true}} @onClick={{this.copyRows}} />
            </div>
            {{#if this.shown}}<div class="empty-note">{{this.shown}}</div>{{/if}}
            <div class="tablewrap diff">
              <table>
                <thead><tr><th></th>{{#each this.head as |h|}}<th>{{h}}</th>{{/each}}</tr></thead>
                <tbody>
                  {{#each this.rows as |r|}}
                    <tr class={{r.k}}>
                      <td><span class="badge {{r.k}}">{{r.tag}}</span></td>
                      {{#each r.cells as |c|}}
                        {{#if c.chg}}<td class="chg"><span class="old">{{c.old}}</span>{{c.v}}</td>{{else}}<td>{{c.v}}</td>{{/if}}
                      {{/each}}
                    </tr>
                  {{/each}}
                </tbody>
              </table>
            </div>
          </div>
        {{/if}}
      </:default>
    </ToolPage>
  </template>
}
