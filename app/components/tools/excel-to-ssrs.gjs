// Excel to SSRS Width Converter, built from Canon UI kit parts.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { htmlSafe } from '@ember/template';
import { modifier } from 'ember-modifier';
import CanonRows from 'delphicanon/components/canon-rows';
import CanonRow from 'delphicanon/components/canon-row';
import CanonTextArea from 'delphicanon/components/canon-text-area';
import CanonTextCell from 'delphicanon/components/canon-text-cell';
import CanonMenuCell from 'delphicanon/components/canon-menu-cell';
import CanonSegmented from 'delphicanon/components/canon-segmented';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonTiles from 'delphicanon/components/canon-tiles';
import CanonButton from 'delphicanon/components/canon-button';
import ToolPage from '../tool-page';
import { calibrate, conv, DPIS, exportWidth, FONTS, heightFromPt, installed, items, measuredMdw, pad, pxToWidth } from 'bi-toolkit/lib/excel-widths';
import { copyText } from 'bi-toolkit/lib/copy';

const FONT_LIST = FONTS.concat(['Other (type a name)…']);
const num = (v) => parseFloat(v);

export default class ExcelToSsrs extends Component {
  @tracked fontIdx = FONTS.indexOf('Calibri');
  @tracked custom = '';
  @tracked size = '11';
  @tracked dpiIdx = 0;
  @tracked override = '';
  @tracked w = '8.43';
  @tracked batch = '';
  @tracked rcm = '';
  @tracked rh = '15';
  @tracked rhcm = '';
  @tracked hBatch = '';
  @tracked cW = '';
  @tracked cP = '';
  @tracked calMsg = '';
  @tracked fontsReady = 0;

  fonts = FONT_LIST;
  dpis = DPIS.map((d) => d[1]);

  ready = modifier(() => {
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => this.fontsReady++);
  });

  get isCustom() {
    return this.fontIdx === FONTS.length;
  }
  get font() {
    return this.isCustom ? this.custom.trim() || 'Calibri' : FONTS[this.fontIdx];
  }
  get dpi() {
    return DPIS[this.dpiIdx][0];
  }
  get mdw() {
    void this.fontsReady;
    const ov = parseInt(this.override, 10);
    return ov > 0 ? ov : measuredMdw(this.font, num(this.size), this.dpi);
  }
  get fontWarn() {
    void this.fontsReady;
    return installed(this.font) ? '' : this.font + " doesn't appear to be installed on this machine, so the browser is substituting another font. Results will be wrong unless you set a character width override or calibrate.";
  }
  get sampleStyle() {
    return htmlSafe('font-family:"' + this.font.replace(/"/g, '') + '", sans-serif');
  }
  get mdwInfo() {
    const m = this.mdw;
    return m ? 'Max digit width: ' + m + 'px' + (parseInt(this.override, 10) > 0 ? ' (override)' : ' (measured)') + ' · padding: ' + pad(m) + 'px' : '';
  }
  get single() {
    const v = num(this.w);
    if (isNaN(v) || v < 0 || v > 255 || !this.mdw) return null;
    const r = conv(v, this.mdw, this.dpi);
    return { ...r, cmT: r.cm.toFixed(2) + 'cm', inT: r.inch.toFixed(2) + 'in', ptT: r.pt.toFixed(1) + 'pt', ex: exportWidth(r.px, this.dpi), v };
  }
  get singleTiles() {
    const s = this.single;
    return [
      { label: 'Centimetres', value: s ? s.cmT : '-' },
      { label: 'Inches', value: s ? s.inT : '-' },
      { label: 'Pixels', value: s ? String(s.px) : '-' },
      { label: 'Points', value: s ? s.ptT : '-' },
      { label: 'Width shown in SSRS export', value: s ? s.ex : '-' },
    ];
  }
  get batchRows() {
    return items(this.batch).map((s, i) => {
      const v = num(s);
      if (isNaN(v) || v < 0) return { n: i + 1, raw: s, bad: true };
      const r = conv(v, this.mdw, this.dpi);
      return { n: i + 1, raw: v, px: r.px, cm: r.cm.toFixed(2), inch: r.inch.toFixed(2), ex: exportWidth(r.px, this.dpi), cmv: r.cm };
    });
  }
  get batchTotal() {
    const ok = this.batchRows.filter((r) => !r.bad);
    return ok.length ? 'Total width: ' + ok.reduce((a, r) => a + r.cmv, 0).toFixed(2) + 'cm across ' + ok.length + ' columns' : '';
  }
  get reverse() {
    const cm = num(this.rcm);
    if (!(cm > 0) || !this.mdw) return '-';
    const p = Math.round((cm / 2.54) * this.dpi);
    return pxToWidth(p, this.mdw) + ' (' + p + 'px) · shows as ' + exportWidth(p, this.dpi) + ' in SSRS export';
  }
  get height() {
    if (this.rhcm !== '') {
      const cm = num(this.rhcm);
      if (isNaN(cm) || cm < 0) return { err: 'Enter a height in cm of 0 or more' };
      const pt = (cm / 2.54) * 72;
      if (pt > 409) return { err: "Excel's maximum row height is 409pt (14.43cm)" };
      return heightFromPt(pt, this.dpi);
    }
    const v = num(this.rh);
    if (isNaN(v) || v < 0 || v > 409) return { err: 'Enter a row height between 0 and 409pt' };
    return heightFromPt(v, this.dpi);
  }
  get heightTiles() {
    const h = this.height, ok = !h.err;
    return [
      { label: 'Centimetres', value: ok ? h.cm.toFixed(2) + 'cm' : '-' },
      { label: 'Inches', value: ok ? h.inch.toFixed(2) + 'in' : '-' },
      { label: 'Pixels', value: ok ? String(h.px) : '-' },
      { label: 'Excel row height', value: ok ? Math.round(h.pt * 100) / 100 + 'pt' : '-' },
    ];
  }
  get hRows() {
    return items(this.hBatch).map((s, i) => {
      const v = num(s);
      if (isNaN(v) || v < 0 || v > 409) return { n: i + 1, raw: s, bad: true };
      const h = heightFromPt(v, this.dpi);
      return { n: i + 1, raw: v, px: h.px, cm: h.cm.toFixed(2), inch: h.inch.toFixed(2) };
    });
  }
  get wErr() {
    return this.single ? '' : 'Enter a width between 0 and 255';
  }

  setFont = (i) => (this.fontIdx = i);
  setCustom = (v) => (this.custom = v);
  setSize = (v) => (this.size = v);
  setDpi = (i) => (this.dpiIdx = i);
  setOverride = (v) => (this.override = v);
  setW = (v) => (this.w = v);
  setBatch = (v) => (this.batch = v);
  setRcm = (v) => (this.rcm = v);
  setRh = (v) => {
    this.rh = v;
    this.rhcm = '';
  };
  setRhcm = (v) => (this.rhcm = v);
  setHBatch = (v) => (this.hBatch = v);
  setCW = (v) => (this.cW = v);
  setCP = (v) => (this.cP = v);
  copyCm = () => this.single && copyText(this.single.cmT);
  copyIn = () => this.single && copyText(this.single.inT);
  copyHCm = () => !this.height.err && copyText(this.height.cm.toFixed(2) + 'cm');
  copyBatch = () => copyText(this.batchRows.filter((r) => !r.bad).map((r) => r.cm + 'cm').join('\n'));
  doCal = () => {
    const w = num(this.cW), p = parseInt(this.cP, 10);
    if (!(w >= 1) || !(p > 0)) {
      this.calMsg = 'Enter an Excel width of 1 or more and the pixel figure Excel shows';
      return;
    }
    const best = calibrate(w, p);
    this.override = String(best.m);
    this.calMsg = best.diff === 0 ? 'Character width set to ' + best.m + 'px (exact match).' : 'Closest character width is ' + best.m + 'px (' + best.diff + 'px off). Set as override.';
  };

  <template>
    <ToolPage @title="Excel to SSRS Width Converter" @steps={{6}} {{this.ready}}>
      <:lead>Converts an Excel column width (in characters) to cm, inches and pixels for SSRS / Report Builder / Visual Studio, based on the workbook's default font.</:lead>
      <:howto>
        <ol>
          <li>Set <strong>Workbook default font</strong> to your Excel template's default font (Home &gt; Cell Styles &gt; right-click Normal &gt; Modify). Usually Calibri 11 or Aptos 11.</li>
          <li>In Excel, right-click a column &gt; Column Width, and type that number into <strong>Excel column width</strong>.</li>
          <li>Copy the <strong>cm</strong> figure into the Width property of the matching SSRS column or textbox.</li>
          <li>For a whole template, paste all the widths into <strong>Batch convert</strong> and use <strong>Copy cm list</strong>.</li>
          <li>Row heights work the same way in <strong>Row height</strong>.</li>
          <li>If results are a pixel out, use <strong>Calibrate</strong> with the width and pixels Excel shows when you drag a column border.</li>
        </ol>
      </:howto>
      <:default>
        <div class="two">
          <div class="frame">
            <CanonHeading @text="Workbook default font" />
            <CanonRows>
              <CanonRow @title="Font" @form="flush"><CanonMenuCell @items={{this.fonts}} @selected={{this.fontIdx}} @label="Font" @onChange={{this.setFont}} /></CanonRow>
              {{#if this.isCustom}}<CanonRow @title="Custom font name" @form="flush"><CanonTextCell @value={{this.custom}} @placeholder="Font name as shown in Excel" @onChange={{this.setCustom}} /></CanonRow>{{/if}}
              <CanonRow @title="Size (pt)" @form="flush"><CanonTextCell @value={{this.size}} inputmode="decimal" @onChange={{this.setSize}} /></CanonRow>
              <CanonRow @title="Screen DPI" @form="flush"><CanonSegmented @items={{this.dpis}} @selected={{this.dpiIdx}} @onChange={{this.setDpi}} /></CanonRow>
              <CanonRow @title="Char width override (px)" @detail="Blank = measure it" @form="flush"><CanonTextCell @value={{this.override}} @placeholder="auto" inputmode="numeric" @onChange={{this.setOverride}} /></CanonRow>
            </CanonRows>
            <div class="empty-note" style={{this.sampleStyle}}>Sample: 0123456789 The quick brown fox ({{this.font}})</div>
            {{#if this.fontWarn}}<div class="warn">{{this.fontWarn}}</div>{{/if}}
            <div class="empty-note" data-test-mdw>{{this.mdwInfo}}</div>
          </div>
          <div class="frame">
            <CanonHeading @text="Convert a width" />
            <CanonRows>
              <CanonRow @title="Excel column width" @detail={{this.wErr}} @form="flush"><CanonTextCell @value={{this.w}} inputmode="decimal" @onChange={{this.setW}} data-test-w /></CanonRow>
            </CanonRows>
            <CanonTiles @items={{this.singleTiles}} class="tiles-tone" data-test-single />
            <div class="acts2 even">
              <CanonButton @kind="primary" @text="Copy cm" @flashesCopied={{true}} @onClick={{this.copyCm}} />
              <CanonButton @text="Copy inches" @flashesCopied={{true}} @onClick={{this.copyIn}} />
            </div>
            {{#if this.single}}
              <div class="empty-note"><strong>Why the exported width shows a different number.</strong> Excel measures a column in characters of the workbook's <em>default</em> font, and workbooks exported from SSRS always use Calibri 11. So a column that shows as {{this.single.v}} in your template ({{this.font}} {{this.size}}pt default) shows as {{this.single.ex}} in the export. Both are {{this.single.px}}px wide, so only the number Excel displays changes. To make the export <em>look</em> like the template, use the cm figure (the usual choice).</div>
            {{/if}}
          </div>
        </div>

        <div class="two block">
          <div class="frame">
            <CanonHeading @text="Batch convert widths" />
            <CanonTextArea @value={{this.batch}} @height={{120}} @placeholder="4.51&#10;12&#10;8.43" @onChange={{this.setBatch}} data-test-batch />
            <CanonButton @text="Copy cm list" @flashesCopied={{true}} @onClick={{this.copyBatch}} />
            {{#if this.batchTotal}}<div class="empty-note">{{this.batchTotal}}</div>{{/if}}
            {{#if this.batchRows.length}}
              <div class="tablewrap">
                <table data-test-btable>
                  <thead><tr><th>#</th><th class="num">Excel width</th><th class="num">px</th><th class="num">cm</th><th class="num">in</th><th class="num">Shows in export</th></tr></thead>
                  <tbody>
                    {{#each this.batchRows as |r|}}
                      {{#if r.bad}}<tr><td>{{r.n}}</td><td class="num">{{r.raw}}</td><td colspan="4" class="baddish">Not a valid width</td></tr>
                      {{else}}<tr><td>{{r.n}}</td><td class="num">{{r.raw}}</td><td class="num">{{r.px}}</td><td class="num">{{r.cm}}</td><td class="num">{{r.inch}}</td><td class="num">{{r.ex}}</td></tr>{{/if}}
                    {{/each}}
                  </tbody>
                </table>
              </div>
            {{/if}}
          </div>
          <div>
            <div class="frame">
              <CanonHeading @text="Reverse: cm to Excel width" />
              <CanonRows>
                <CanonRow @title="Width in cm" @form="flush"><CanonTextCell @value={{this.rcm}} inputmode="decimal" @onChange={{this.setRcm}} data-test-rcm /></CanonRow>
              </CanonRows>
              <div class="readout small" data-test-rout>{{this.reverse}}</div>
            </div>
            <div class="frame block">
              <CanonHeading @text="Calibrate against Excel" />
              <div class="empty-note">In Excel, drag a column border: the tooltip shows <code>Width: 12.00 (89 pixels)</code>. Enter both numbers to work out the character width and use it as the override.</div>
              <CanonRows>
                <CanonRow @title="Excel width" @form="flush"><CanonTextCell @value={{this.cW}} inputmode="decimal" @onChange={{this.setCW}} /></CanonRow>
                <CanonRow @title="Pixels shown" @form="flush"><CanonTextCell @value={{this.cP}} inputmode="numeric" @onChange={{this.setCP}} /></CanonRow>
              </CanonRows>
              <CanonButton @kind="primary" @text="Calibrate" @onClick={{this.doCal}} />
              {{#if this.calMsg}}<div class="empty-note">{{this.calMsg}}</div>{{/if}}
            </div>
          </div>
        </div>

        <div class="two block">
          <div class="frame">
            <CanonHeading @text="Row height" />
            <div class="empty-note">Row heights are in points, so the default font doesn't change the conversion. Excel snaps heights to whole pixels: steps of 0.75pt at 96 DPI.</div>
            <CanonRows>
              <CanonRow @title="Excel row height (pt)" @detail={{this.height.err}} @form="flush"><CanonTextCell @value={{this.rh}} inputmode="decimal" @onChange={{this.setRh}} /></CanonRow>
              <CanonRow @title="or height in cm" @form="flush"><CanonTextCell @value={{this.rhcm}} inputmode="decimal" @onChange={{this.setRhcm}} /></CanonRow>
            </CanonRows>
            <CanonTiles @items={{this.heightTiles}} class="tiles-tone" data-test-height />
            <CanonButton @text="Copy cm" @flashesCopied={{true}} @onClick={{this.copyHCm}} />
            <div class="empty-note"><strong>Fitting text in SSRS rows.</strong> Each textbox has 2pt of padding top and bottom by default. One line of text needs about 1.2 × the font size plus 4pt (Arial 12 is roughly 18.5pt, or 0.65cm). With CanGrow on, rows grow to fit wrapped text.</div>
          </div>
          <div class="frame">
            <CanonHeading @text="Batch row heights (pt)" />
            <CanonTextArea @value={{this.hBatch}} @height={{120}} @placeholder="15&#10;30&#10;45.75" @onChange={{this.setHBatch}} />
            {{#if this.hRows.length}}
              <div class="tablewrap">
                <table>
                  <thead><tr><th>#</th><th class="num">pt</th><th class="num">px</th><th class="num">cm</th><th class="num">in</th></tr></thead>
                  <tbody>
                    {{#each this.hRows as |r|}}
                      {{#if r.bad}}<tr><td>{{r.n}}</td><td class="num">{{r.raw}}</td><td colspan="3" class="baddish">Not a valid height</td></tr>
                      {{else}}<tr><td>{{r.n}}</td><td class="num">{{r.raw}}</td><td class="num">{{r.px}}</td><td class="num">{{r.cm}}</td><td class="num">{{r.inch}}</td></tr>{{/if}}
                    {{/each}}
                  </tbody>
                </table>
              </div>
            {{/if}}
          </div>
        </div>

        <details>
          <summary>How it works</summary>
          <p>Excel stores column widths as a number of characters of the default font's widest digit (the "maximum digit width", or MDW), plus padding:</p>
          <p><code>padding = 2 × ceil(MDW / 4) + 1</code><br /><code>pixels = round(width × MDW) + padding</code> (widths of 1 or more)<br /><code>pixels = round(width × (MDW + padding))</code> (widths under 1)<br /><code>cm = pixels ÷ DPI × 2.54</code></p>
          <p>MDW is measured in your browser by drawing the digits 0 to 9 in the chosen font. The font has to be installed on this machine; if it isn't you'll see a warning. Browser text can differ from Excel's by a pixel, so calibrate for exact work. Calibri 11 at 96 DPI has an MDW of 7px, so 8.43 converts to 64px (1.69cm).</p>
        </details>
      </:default>
    </ToolPage>
  </template>
}
