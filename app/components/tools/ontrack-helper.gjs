// Ontrack Field Helper, built from Canon UI kit parts.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { fn } from '@ember/helper';
import { on } from '@ember/modifier';
import CanonRows from 'delphicanon/components/canon-rows';
import CanonRow from 'delphicanon/components/canon-row';
import CanonSwitch from 'delphicanon/components/canon-switch';
import CanonTextArea from 'delphicanon/components/canon-text-area';
import CanonTextCell from 'delphicanon/components/canon-text-cell';
import CanonNumberField from 'delphicanon/components/canon-number-field';
import CanonSegmented from 'delphicanon/components/canon-segmented';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonCodeBlock from 'delphicanon/components/canon-code-block';
import ToolPage from '../tool-page';
import { code as buildCode, rowsFor, SNIPS } from 'bi-toolkit/lib/ontrack-helper';
import { copyText } from 'bi-toolkit/lib/copy';

export default class OntrackHelper extends Component {
  @tracked dl = 'PersonDetails';
  @tracked row = 0;
  @tracked fieldsText = 'EMPLOYMENT_STATUS\nDATE_OF_BIRTH';
  @tracked val = '10';
  @tracked grid = '#MyGrid';
  @tracked vanilla = false;
  @tracked snip = 'helpers';
  @tracked copied = '';

  snips = SNIPS.map((s) => s[1]);

  get cfg() {
    return {
      dl: this.dl.trim() || 'PersonDetails',
      row: Math.max(0, parseInt(this.row, 10) || 0),
      fields: this.fieldsText.split(/[\s,]+/).map((f) => f.trim().toUpperCase()).filter(Boolean),
      val: this.val,
      grid: this.grid.trim() || '#MyGrid',
      vanilla: this.vanilla,
    };
  }
  get fieldTables() {
    const c = this.cfg;
    return c.fields.map((f) => ({ f, rows: rowsFor(c, f).map(([k, v]) => ({ k, v, on: this.copied === v })) }));
  }
  get result() {
    return buildCode(this.cfg, this.snip);
  }
  get snipIndex() {
    return SNIPS.findIndex((s) => s[0] === this.snip);
  }

  setDl = (v) => (this.dl = v);
  setRow = (v) => (this.row = v);
  setFields = (v) => (this.fieldsText = v);
  setVal = (v) => (this.val = v);
  setGrid = (v) => (this.grid = v);
  setVanilla = (v) => (this.vanilla = v);
  setSnip = (i) => (this.snip = SNIPS[i][0]);
  copyCell = (v) => {
    copyText(v);
    this.copied = v;
    setTimeout(() => (this.copied = ''), 700);
  };

  <template>
    <ToolPage @title="Ontrack Field Helper" @steps={{5}}>
      <:lead>Type an EBS field name and get the selectors for its input, its hidden twin and its read-only display, plus ready-made jQuery snippets for Screen Designer CustomHTML controls.</:lead>
      <:howto>
        <ol>
          <li>Enter the <strong>DataLink</strong> name (e.g. <code>PersonDetails</code>), the row (usually 0) and one or more field names, one per line.</li>
          <li><strong>Selectors</strong> shows how to reach each field: the visible input, the hidden <code>.OriginalItem.Value</code> twin, and the <code>…_DISP</code> span used when the field is read-only. Click one to copy it.</li>
          <li>Pick a <strong>snippet</strong>: read or set a value, wait for a field to appear, re-run after each ajax refresh, default a blank field, show/hide another field, or style grid cells. Your fields are filled in for you.</li>
          <li>Copy it into a CustomHTML control inside <code>{{"<script>…</script>"}}</code>. The helpers block at the top is only needed once per screen.</li>
          <li>Screens differ, so check the selector in F12 (Console: <code>$('…').length</code> should be 1) before relying on it.</li>
        </ol>
      </:howto>
      <:default>
        <div class="side">
          <div class="frame sticky">
            <CanonHeading @text="Fields" />
            <CanonRows>
              <CanonRow @title="DataLink" @form="flush"><CanonTextCell @value={{this.dl}} @onChange={{this.setDl}} /></CanonRow>
              <CanonRow @title="Row" @detail="Data[n]" @form="flush"><CanonNumberField @value={{this.row}} @min={{0}} @max={{999}} @label="Row" @onChange={{this.setRow}} /></CanonRow>
              <CanonRow @title="Field names" @detail="One per line" @form="stacked"><CanonTextArea @value={{this.fieldsText}} @height={{110}} @onChange={{this.setFields}} data-test-fields /></CanonRow>
              <CanonRow @title="Value" @detail="For set / default / show-hide" @form="flush"><CanonTextCell @value={{this.val}} @onChange={{this.setVal}} /></CanonRow>
              <CanonRow @title="Grid selector" @detail="Grid snippet" @form="flush"><CanonTextCell @value={{this.grid}} @onChange={{this.setGrid}} /></CanonRow>
              <CanonRow @title="Plain JavaScript" @detail="No jQuery"><CanonSwitch @on={{this.vanilla}} @onChange={{this.setVanilla}} /></CanonRow>
            </CanonRows>
          </div>
          <div>
            <div class="frame">
              <CanonHeading @text="Selectors" />
              {{#each this.fieldTables as |t|}}
                <div class="fieldhead">{{t.f}}</div>
                <table class="sel" data-test-sel>
                  {{#each t.rows as |r|}}
                    <tr><td>{{r.k}}</td><td class="copycell {{if r.on 'on'}}" title="Click to copy" {{on "click" (fn this.copyCell r.v)}}>{{r.v}}</td></tr>
                  {{/each}}
                </table>
              {{else}}
                <div class="empty-note">Add a field name.</div>
              {{/each}}
            </div>
            <div class="frame block">
              <CanonHeading @text="Snippets" />
              <CanonSegmented @items={{this.snips}} @selected={{this.snipIndex}} @columns={{4}} @onChange={{this.setSnip}} />
              <div class="empty-note">{{this.result.note}}</div>
              <CanonCodeBlock @code={{this.result.code}} @language="javascript" @maxHeight={{700}} data-test-code />
            </div>
          </div>
        </div>
      </:default>
    </ToolPage>
  </template>
}
