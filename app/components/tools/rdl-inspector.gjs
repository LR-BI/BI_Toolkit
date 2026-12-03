// SSRS Report Inspector, built from Canon UI kit parts.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { fn } from '@ember/helper';
import { on } from '@ember/modifier';
import { modifier } from 'ember-modifier';
import CanonTextArea from 'delphicanon/components/canon-text-area';
import CanonTextCell from 'delphicanon/components/canon-text-cell';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonTiles from 'delphicanon/components/canon-tiles';
import CanonButton from 'delphicanon/components/canon-button';
import CanonDropZone from 'delphicanon/components/canon-drop-zone';
import CanonCodeBlock from 'delphicanon/components/canon-code-block';
import { Folder } from 'delphicanon/lib/control-icons';
import ToolPage from '../tool-page';
import { decode, f2, parse, SAMPLE } from 'bi-toolkit/lib/rdl-inspector';
import { loadScript, ROOT } from 'bi-toolkit/lib/site';

const SEV = { error: 'bad', warn: 'warn', info: 'info' };
const cell = (v) => (v === undefined || v === null ? '' : String(v));

export default class RdlInspector extends Component {
  @tracked R = null;
  @tracked raw = '';
  @tracked rawName = '';
  @tracked err = '';
  @tracked pasteOpen = false;
  @tracked pasted = '';
  @tracked filter = '';

  folder = Folder;

  boot = modifier(() => {
    loadScript('assets/ssrs-expr.js').then(() => {
      const hand = window.BITK && window.BITK.take();
      if (hand && hand.tool === 'rdl' && hand.files && hand.files[0]) this.show(hand.files[0].text, hand.files[0].name);
      else if (this.raw) this.show(this.raw, this.rawName);
    });
  });

  show(text, name) {
    this.err = '';
    this.raw = text;
    this.rawName = name || 'report.rdl';
    try {
      this.R = parse(text);
    } catch (e) {
      this.err = e.message;
      this.R = null;
    }
  }

  get tiles() {
    const R = this.R, s0 = R.sections[0], t = [
      { label: 'Datasets', value: String(R.dsets.length) },
      { label: 'Parameters', value: String(R.params.length) },
      { label: 'Data regions', value: String(R.regions.length) },
      { label: 'Expressions', value: String(R.exprs.length) },
    ];
    if (s0) t.push({ label: 'Page', value: f2(s0.pageW) + ' × ' + f2(s0.pageH) + ' cm' + (s0.pageW > s0.pageH ? ' (landscape)' : '') });
    if (R.version) t.push({ label: 'RDL version', value: R.version });
    return t;
  }
  get finds() {
    return this.R.F.map((f) => ({ ...f, cls: SEV[f.sev], label: f.sev === 'info' ? 'tip' : f.sev }));
  }
  get pages() {
    return this.R.sections.map((s) => {
      const scale = 200 / Math.max(s.pageW, s.contentW + s.ml + s.mr, s.pageH * 0.75), over = s.over > 0.005;
      const r = (x, y, w, h) => ({ x, y, w: Math.max(0, w), h: Math.max(0, h) });
      return {
        n: s.n, multi: this.R.sections.length > 1, over,
        W: Math.max(s.pageW, s.contentW + s.ml + s.mr) * scale + 20,
        H: s.pageH * scale * 0.6 + 20,
        page: r(10, 10, s.pageW * scale, s.pageH * scale * 0.6),
        usable: r(10 + s.ml * scale, 10 + s.mt * scale * 0.6, (s.pageW - s.ml - s.mr) * scale, (s.pageH - s.mt - s.mb) * scale * 0.6),
        body: r(10 + s.ml * scale, 10 + s.mt * scale * 0.6, s.contentW * scale, Math.min(s.bodyH || 5, s.pageH - s.mt - s.mb) * scale * 0.6),
        rows: [
          { k: 'Page', v: f2(s.pageW) + ' × ' + f2(s.pageH) + ' cm' },
          { k: 'Margins L / R / T / B', v: [s.ml, s.mr, s.mt, s.mb].map(f2).join(' / ') + ' cm' },
          { k: 'Usable width', v: f2(s.pageW - s.ml - s.mr) + ' cm' },
          { k: 'Body width', v: f2(s.bodyW) + ' cm' + (s.itemsRight > (s.bodyW || 0) ? ' (items reach ' + f2(s.itemsRight) + ' cm)' : '') },
          { k: 'Fits?', v: over ? 'No, ' + f2(s.over) + ' cm too wide' : 'Yes, ' + f2(-s.over) + ' cm to spare', bad: over },
        ],
      };
    });
  }
  get dsets() {
    const R = this.R;
    return R.dsets.map((d) => {
      const src = R.sources.find((s) => s.name === d.source);
      return {
        d,
        badges: [d.type && d.type !== 'Text' ? d.type : '', d.shared ? 'shared: ' + d.shared : '', d.filters ? d.filters + ' filter' + (d.filters > 1 ? 's' : '') : ''].filter(Boolean),
        src: 'Data source: ' + (d.source || '-') + (src ? (src.shared ? ' → ' + src.shared : src.conn ? ' → ' + src.conn : '') : ''),
        sql: d.sql ? d.sql.trim() : '',
        canCheck: d.sql && !/StoredProcedure/i.test(d.type) && d.sql.trim()[0] !== '=',
        qp: d.qparams.map((q) => q.name + ' = ' + q.value),
        fieldInfo: d.fields.length + ' fields' + (d.unused && d.unused.length ? ' · ' + d.unused.length + ' unused (struck through)' : ''),
        fields: d.fields.map((f) => ({
          text: f.name + (f.col && f.col !== f.name ? ' ← ' + f.col : '') + (f.calc ? ' = ' + f.calc : ''),
          cls: (d.unused && d.unused.includes(f) ? 'unused' : '') + (f.calc ? ' calc' : ''),
          type: f.type,
        })),
      };
    });
  }
  get params() {
    return this.R.params.map((p) => [p.name, p.type, p.prompt, [p.multi ? 'multi-value' : '', p.hidden ? 'hidden' : '', p.nullable ? 'allow null' : '', p.blank ? 'allow blank' : ''].filter(Boolean).join(', '), p.def, p.valid, p.used ? p.used + '×' : '-'].map(cell));
  }
  get regions() {
    return this.R.regions.map((g) => [g.name, g.type, g.ds || '-', g.width ? f2(g.width) + ' cm' + (g.colW && Math.abs(g.colW - g.width) > 0.05 ? ' (columns ' + f2(g.colW) + ')' : '') : '', g.groups.filter(Boolean).join(', '), g.hidden ? 'yes' : ''].map(cell));
  }
  get exprs() {
    const q = this.filter.trim().toLowerCase();
    const list = this.R.exprs.filter((e) => !q || (e.text + ' ' + e.where + ' ' + e.prop).toLowerCase().includes(q));
    return { count: list.length + ' of ' + this.R.exprs.length, rows: list.slice(0, 3000).map((e) => ({ where: e.where + (e.region && !e.where.includes(e.region) ? ' (in ' + e.region + ')' : ''), prop: e.prop, text: e.text })) };
  }
  get subs() {
    return this.R.subreports.map((s) => [s.name, s.report, String(s.params)]);
  }
  get images() {
    return this.R.images.map((i) => [i.name, i.kb + ' KB']);
  }
  get sources() {
    return this.R.sources.map((s) => [s.name, s.shared, s.provider, s.conn].map(cell));
  }
  get code() {
    return this.R.code.trim();
  }

  files = (files) => {
    const f = files[0];
    if (f) f.arrayBuffer().then((b) => this.show(decode(b), f.name));
  };
  sample = () => this.show(SAMPLE, 'ExampleReport.rdl');
  togglePaste = () => (this.pasteOpen = !this.pasteOpen);
  setPasted = (v) => (this.pasted = v);
  openPasted = () => this.show(this.pasted, 'pasted.rdl');
  setFilter = (v) => (this.filter = v);
  jump = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  copySql = (sql) => navigator.clipboard && navigator.clipboard.writeText(sql);
  checkSql = (d) => {
    if (window.BITK && window.BITK.give({ tool: 'sql', files: [{ name: d.name + '.sql', text: d.sql }] })) window.open(ROOT + 'tools/sql-checker/index.html', '_blank');
  };
  toProject = () => {
    if (this.raw && window.BITK && window.BITK.give({ tool: 'rdlsets', files: [{ name: this.rawName, text: this.raw }] })) window.open(ROOT + 'tools/rdl-datasets/', '_blank');
  };
  exprCheck = () => {
    if (this.raw && window.BITK && window.BITK.give({ tool: 'expr', files: [{ name: this.rawName, text: this.raw }] })) window.open(ROOT + 'tools/ssrs-expressions/', '_blank');
  };

  <template>
    <ToolPage @title="SSRS Report Inspector" @steps={{5}} {{this.boot}}>
      <:lead>Open an <code>.rdl</code> report to see its datasets, SQL, parameters and every expression in one place, with checks for the usual problems: unknown or unused fields, self-referencing LookupSet, blank pages from oversized bodies, and more.</:lead>
      <:howto>
        <ol>
          <li>Drop an <code>.rdl</code> file below (from your Visual Studio / Report Builder project, or downloaded from the report server). You can also paste the XML.</li>
          <li>Start with <strong>What to look at</strong>; problems that break or slow the report come first. Click one to jump to the related section.</li>
          <li><strong>Page layout</strong> draws the page, margins and body to scale, so you can see why an export spills onto extra pages.</li>
          <li>Each <strong>dataset</strong> shows its SQL, query parameters and fields; unused fields are struck through. <strong>Check SQL</strong> opens that query in the SQL Checker in a new tab.</li>
          <li><strong>Expressions</strong> lists every expression with where it lives (e.g. Tablix1 › Textbox12). Use the filter to find all uses of a field or parameter.</li>
        </ol>
        <p>Try <strong>Load sample</strong> first. Nothing is uploaded.</p>
      </:howto>
      <:default>
        <div class="frame">
          <CanonDropZone @prompt="Drop an .rdl file here" @icon={{this.folder}} @accept=".rdl,.rdlc,.xml" @paste={{false}} @onFiles={{this.files}} />
          <div class="acts2 even">
            <CanonButton @text="Load sample" @onClick={{this.sample}} />
            <CanonButton @text={{if this.pasteOpen "Hide paste box" "Paste XML instead"}} @onClick={{this.togglePaste}} />
          </div>
          {{#if this.pasteOpen}}
            <CanonTextArea @value={{this.pasted}} @height={{160}} @placeholder="Paste the report XML" @onChange={{this.setPasted}} />
            <CanonButton @kind="primary" @text="Open" @onClick={{this.openPasted}} />
          {{/if}}
          {{#if this.err}}<div class="warn">{{this.err}}</div>{{/if}}
        </div>

        {{#if this.R}}
          <div class="frame block" data-test-res>
            <CanonTiles @items={{this.tiles}} class="tiles-tone" />
            <div class="acts2 even">
              <CanonButton @text="Send datasets to a project…" @onClick={{this.toProject}} />
              <CanonButton @text="Check every expression in detail" @onClick={{this.exprCheck}} />
            </div>
          </div>

          <h2>What to look at</h2>
          {{#each this.finds as |f|}}
            {{! template-lint-disable no-invalid-interactive }}
            <div class="frame ex {{f.cls}}b" data-test-find {{on "click" (fn this.jump f.jump)}}>
              <div><span class="badge {{f.cls}}">{{f.label}}</span> <strong>{{f.title}}</strong></div>
              <div class="msg">{{f.msg}}</div>
              {{#if f.fix}}<pre>{{f.fix}}</pre>{{/if}}
            </div>
          {{else}}
            <div class="empty-note">Nothing stands out.</div>
          {{/each}}

          <h2 id="sec-page">Page layout</h2>
          {{#each this.pages as |s|}}
            <div class="frame pagebox">
              <svg width={{s.W}} height={{s.H}} aria-hidden="true">
                <rect x={{s.page.x}} y={{s.page.y}} width={{s.page.w}} height={{s.page.h}} fill="var(--bg)" stroke="var(--muted)" />
                <rect x={{s.usable.x}} y={{s.usable.y}} width={{s.usable.w}} height={{s.usable.h}} fill="var(--panel)" stroke="var(--rule)" stroke-dasharray="4,3" />
                <rect x={{s.body.x}} y={{s.body.y}} width={{s.body.w}} height={{s.body.h}} fill={{if s.over "rgba(163,45,45,.25)" "rgba(118,93,229,.25)"}} stroke={{if s.over "var(--danger)" "var(--accent-2)"}} />
              </svg>
              <div>
                {{#if s.multi}}<div class="muted">Section {{s.n}}</div>{{/if}}
                <table class="kv">{{#each s.rows as |r|}}<tr><td>{{r.k}}</td><td class={{if r.bad "baddish"}}>{{r.v}}</td></tr>{{/each}}</table>
              </div>
            </div>
          {{/each}}

          <h2 id="sec-ds">Datasets</h2>
          {{#each this.dsets as |x|}}
            <div class="frame dsbox">
              <div class="dshead"><strong>{{x.d.name}}</strong>{{#each x.badges as |b|}}<span class="badge info">{{b}}</span>{{/each}}</div>
              <div class="empty-note">{{x.src}}</div>
              {{#if x.sql}}
                <CanonCodeBlock @code={{x.sql}} @language="sql" @maxHeight={{360}} />
                {{#if x.canCheck}}<CanonButton @text="Check SQL" @onClick={{fn this.checkSql x.d}} />{{/if}}
              {{/if}}
              {{#if x.qp.length}}<div class="empty-note">Query parameters</div><div class="fl">{{#each x.qp as |q|}}<span>{{q}}</span>{{/each}}</div>{{/if}}
              <div class="empty-note">{{x.fieldInfo}}</div>
              <div class="fl">{{#each x.fields as |f|}}<span class={{f.cls}} title={{f.type}}>{{f.text}}</span>{{/each}}</div>
            </div>
          {{else}}<div class="empty-note">No datasets.</div>{{/each}}

          <h2 id="sec-params">Parameters</h2>
          {{#if this.params.length}}
            <div class="tablewrap frame"><table><thead><tr><th>Name</th><th>Type</th><th>Prompt</th><th>Options</th><th>Default</th><th>Available values</th><th>Used in expressions</th></tr></thead>
              <tbody>{{#each this.params as |r|}}<tr>{{#each r as |c|}}<td>{{c}}</td>{{/each}}</tr>{{/each}}</tbody></table></div>
          {{else}}<div class="empty-note">No parameters.</div>{{/if}}

          <h2 id="sec-regions">Data regions</h2>
          {{#if this.regions.length}}
            <div class="tablewrap frame"><table><thead><tr><th>Name</th><th>Type</th><th>Dataset</th><th>Width</th><th>Groups</th><th>Hidden</th></tr></thead>
              <tbody>{{#each this.regions as |r|}}<tr>{{#each r as |c|}}<td>{{c}}</td>{{/each}}</tr>{{/each}}</tbody></table></div>
          {{else}}<div class="empty-note">No data regions.</div>{{/if}}

          <h2 id="sec-expr">Expressions</h2>
          <div class="frame">
            <div class="filterbar"><CanonTextCell type="search" @value={{this.filter}} @placeholder="Filter, e.g. Fields!SURNAME or LookupSet" @onChange={{this.setFilter}} data-test-filter /><span class="muted" data-test-ecount>{{this.exprs.count}}</span></div>
            <div class="tablewrap"><table><thead><tr><th>Where</th><th>Property</th><th>Expression</th></tr></thead>
              <tbody>{{#each this.exprs.rows as |e|}}<tr><td>{{e.where}}</td><td>{{e.prop}}</td><td class="mono codecell">{{e.text}}</td></tr>{{/each}}</tbody></table></div>
          </div>

          {{#if this.subs.length}}
            <h2>Subreports</h2>
            <div class="tablewrap frame"><table><thead><tr><th>Name</th><th>Report</th><th>Parameters passed</th></tr></thead><tbody>{{#each this.subs as |r|}}<tr>{{#each r as |c|}}<td>{{c}}</td>{{/each}}</tr>{{/each}}</tbody></table></div>
          {{/if}}
          {{#if this.images.length}}
            <h2>Embedded images</h2>
            <div class="tablewrap frame"><table><thead><tr><th>Name</th><th>Size</th></tr></thead><tbody>{{#each this.images as |r|}}<tr>{{#each r as |c|}}<td>{{c}}</td>{{/each}}</tr>{{/each}}</tbody></table></div>
          {{/if}}
          {{#if this.code}}<h2>Custom code</h2><CanonCodeBlock @code={{this.code}} @language="vb" />{{/if}}
          {{#if this.sources.length}}
            <h2>Data sources</h2>
            <div class="tablewrap frame"><table><thead><tr><th>Name</th><th>Shared reference</th><th>Provider</th><th>Connection</th></tr></thead><tbody>{{#each this.sources as |r|}}<tr>{{#each r as |c|}}<td>{{c}}</td>{{/each}}</tr>{{/each}}</tbody></table></div>
          {{/if}}
        {{/if}}
      </:default>
    </ToolPage>
  </template>
}
