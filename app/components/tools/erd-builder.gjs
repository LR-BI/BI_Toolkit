// ERD Builder, built from Canon UI kit parts. Reading, layout and drawing in app/lib/erd-builder.js.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { fn } from '@ember/helper';
import { on } from '@ember/modifier';
import { modifier } from 'ember-modifier';
import CanonRows from 'delphicanon/components/canon-rows';
import CanonRow from 'delphicanon/components/canon-row';
import CanonSwitch from 'delphicanon/components/canon-switch';
import CanonTextArea from 'delphicanon/components/canon-text-area';
import CanonTextCell from 'delphicanon/components/canon-text-cell';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonButton from 'delphicanon/components/canon-button';
import ToolPage from '../tool-page';
import Remount from '../remount';
import { arrange, buildSvg, fileText, fromCreateTable, fromMermaid, fromSchemaMap, parseDef, SAMPLE, schemaMapTables, setTitle, splitFile, toMermaid, toSql } from 'bi-toolkit/lib/erd-builder';
import { loadScript, store } from 'bi-toolkit/lib/site';

const STORE = 'bitk.erdbuilder.v1';
const SEV = { error: ['bad', 'error'], warn: ['warnb', 'warning'], info: ['infob', 'tip'] };
const isEq = (a, b) => a === b;

function saveAs(text, name, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 1000);
}

export default class ErdBuilder extends Component {
  @tracked text = '';
  @tracked gen = 0;
  @tracked titleGen = 0;
  @tracked M = null;
  @tracked pos = {};
  @tracked showTypes = true;
  @tracked fit = true;
  @tracked sel = '';
  @tracked sure = false;
  @tracked dlg = null; // 'import' | 'schema'
  @tracked imp = '';
  @tracked impErr = '';
  @tracked filter = '';
  @tracked picked = {};
  @tracked keyOnly = true;
  cellTitle = '';
  timer = null;

  constructor() {
    super(...arguments);
    let saved = null;
    try {
      saved = JSON.parse(store.get(STORE, 'null'));
    } catch {
      saved = null;
    }
    if (saved && typeof saved.text === 'string') {
      this.text = saved.text;
      this.pos = saved.pos || {};
      if (saved.showTypes === false) this.showTypes = false;
    } else this.text = SAMPLE;
    const hand = window.BITK && window.BITK.take();
    if (hand && hand.tool === 'erd-builder' && hand.files && hand.files[0]) {
      this.text = hand.files[0].text;
      this.pos = {};
    }
    this.run();
  }
  willDestroy() {
    super.willDestroy(...arguments);
    clearTimeout(this.timer);
  }

  // ---------- reading ----------
  run() {
    const M = parseDef(this.text);
    this.M = M;
    this.pos = arrange(M, this.pos, this.showTypes, false);
    if (this.sel && !M.tables.some((t) => t.name.toUpperCase() === this.sel)) this.sel = '';
    if (M.title !== this.cellTitle) {
      this.cellTitle = M.title;
      this.titleGen++;
    }
    this.persist();
  }
  persist() {
    // only keep positions for tables that still exist
    const keep = {};
    this.M.tables.forEach((t) => {
      const k = t.name.toUpperCase();
      if (this.pos[k]) keep[k] = this.pos[k];
    });
    store.set(STORE, JSON.stringify({ text: this.text, pos: keep, showTypes: this.showTypes }));
  }
  load(text, pos) {
    this.text = text;
    this.pos = pos || {};
    this.sel = '';
    this.gen++;
    this.run();
  }
  typed = (v) => {
    this.text = v;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.run(), 250);
  };

  // ---------- what's shown ----------
  get title() {
    return this.M ? this.M.title : '';
  }
  get stats() {
    const M = this.M;
    return [
      ['Tables', M.tables.length],
      ['Columns', M.tables.reduce((n, t) => n + t.cols.length, 0)],
      ['Links', M.refs.length],
      ['Problems', M.errors.filter((e) => e.sev !== 'info').length],
    ].map(([k, v]) => ({ k, v }));
  }
  get svg() {
    return buildSvg(this.M, this.pos, { showTypes: this.showTypes, fit: this.fit, sel: this.sel });
  }
  get finds() {
    return this.M.errors.map((e) => ({ cls: SEV[e.sev][0], sev: SEV[e.sev][1], line: 'Line ' + e.line, t: e.t }));
  }
  get selInfo() {
    if (!this.sel) return null;
    const t = this.M.tables.find((x) => x.name.toUpperCase() === this.sel);
    if (!t) return null;
    const links = this.M.refs
      .filter((r) => r.a.t === t.name || r.b.t === t.name)
      .map((r) => r.a.t + (r.a.c ? '.' + r.a.c : '') + ' ' + r.op + ' ' + r.b.t + (r.b.c ? '.' + r.b.c : '') + (r.label ? ' (' + r.label + ')' : ''));
    return { name: t.name, note: t.note, cols: t.cols.length, links };
  }

  // ---------- options ----------
  setTitleCell = (v) => {
    this.cellTitle = String(v || '').trim();
    this.text = setTitle(this.text, v);
    this.gen++;
    this.run();
  };
  setTypes = (v) => {
    this.showTypes = v;
    this.persist();
  };
  setFit = (v) => (this.fit = v);
  sample = () => this.load(SAMPLE, {});
  clear = () => {
    if (!this.sure) {
      this.sure = true;
      setTimeout(() => (this.sure = false), 4000);
      return;
    }
    this.sure = false;
    this.load('', {});
  };
  addTable = () => {
    const names = new Set(this.M.tables.map((t) => t.name.toUpperCase()));
    let n = 1;
    while (names.has('NEW_TABLE' + (n > 1 ? '_' + n : ''))) n++;
    const name = 'NEW_TABLE' + (n > 1 ? '_' + n : '');
    this.text = this.text.replace(/\s*$/, '') + '\n\nTable ' + name + '\n  ID int pk\n  NAME nvarchar(100)\n';
    this.gen++;
    this.run();
    this.sel = name;
  };
  tidy = () => {
    this.pos = arrange(this.M, {}, this.showTypes, true);
    this.persist();
  };

  // ---------- canvas: drag a table to move it, click to pick it ----------
  canvas = modifier((el, [svg]) => {
    el.replaceChildren(svg);
  });
  drag = modifier((el) => {
    let d = null, raf = 0;
    const down = (e) => {
      if (e.button !== 0) return;
      const g = e.target.closest('.tbl');
      if (!g) {
        if (e.target.closest('svg')) this.sel = '';
        return;
      }
      const k = g.getAttribute('data-key'), p = this.pos[k] || { x: 20, y: 20 };
      d = { k, sx: e.clientX, sy: e.clientY, x: p.x, y: p.y, moved: false };
      e.preventDefault();
    };
    const move = (e) => {
      if (!d) return;
      const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
      if (!d.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
      d.moved = true;
      const svg = el.querySelector('svg');
      const vb = svg ? svg.viewBox.baseVal : null, w = svg ? svg.getBoundingClientRect().width : 1;
      const k = vb && w ? vb.width / w : 1;
      const nx = Math.max(20, Math.round((d.x + dx * k) / 10) * 10), ny = Math.max(20, Math.round((d.y + dy * k) / 10) * 10);
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (d) this.pos = { ...this.pos, [d.k]: { x: nx, y: ny } };
      });
    };
    const up = () => {
      if (!d) return;
      if (!d.moved) this.sel = this.sel === d.k ? '' : d.k;
      else this.persist();
      d = null;
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      cancelAnimationFrame(raf);
    };
  });

  // ---------- files and exports ----------
  get fileBase() {
    return (this.title || 'ERD').replace(/[\\/:*?"<>|]+/g, '-').trim() || 'ERD';
  }
  exp = (kind) =>
    loadScript('assets/export.js').then(() => {
      const g = document.querySelector('.eb-canvas svg');
      if (g) window.BITK_EXPORT[kind](g, this.fileBase, { heading: this.title });
    });
  copyMermaid = () => navigator.clipboard && navigator.clipboard.writeText(toMermaid(this.M));
  copySql = () => navigator.clipboard && navigator.clipboard.writeText(toSql(this.M));
  saveFile = () => saveAs(fileText(this.text, this.pos), this.fileBase + '.erd.txt', 'text/plain');
  openFile = () => document.getElementById('ebOpen').click();
  fileChosen = (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    f.text().then((t) => {
      if (/^\s*erDiagram\b/m.test(t) || /create\s+table/i.test(t)) {
        const out = /^\s*erDiagram\b/m.test(t) ? fromMermaid(t) : fromCreateTable(t);
        if (out) this.load(out, {});
        return;
      }
      const s = splitFile(t);
      this.load(s.text, s.pos);
    });
  };

  // ---------- import dialogs ----------
  openImport = () => {
    this.imp = '';
    this.impErr = '';
    this.dlg = 'import';
  };
  setImp = (v) => (this.imp = v);
  converted() {
    const t = this.imp;
    if (!t.trim()) return '';
    return /^\s*erDiagram\b/m.test(t) ? fromMermaid(t) : fromCreateTable(t);
  }
  doImport = (mode) => {
    const out = this.converted();
    if (!out) {
      this.impErr = "Couldn't find any tables. Paste CREATE TABLE statements or a Mermaid diagram that starts with erDiagram.";
      return;
    }
    this.dlg = null;
    if (mode === 'replace') this.load(out, {});
    else this.addText(out);
  };
  addText(out) {
    // keep this diagram's title, add the new tables and links underneath
    const body = this.title ? out.replace(/^Title .*\n\n?/, '') : out;
    this.load(this.text.trim() ? this.text.replace(/\s*$/, '') + '\n\n' + body : body, this.pos);
  }
  get SM() {
    void this.dlg;
    return schemaMapTables();
  }
  openSchema = () => {
    this.filter = '';
    this.picked = {};
    this.dlg = 'schema';
  };
  setFilter = (v) => (this.filter = v);
  setKeyOnly = (v) => (this.keyOnly = v);
  get smList() {
    const SM = this.SM;
    if (!SM) return [];
    const f = this.filter.trim().toUpperCase(), have = new Set(this.M.tables.map((t) => t.name.toUpperCase()));
    return SM.tables
      .filter((t) => !f || t.name.toUpperCase().includes(f) || (this.picked[t.key] && true))
      .slice(0, 300)
      .map((t) => ({ key: t.key, name: t.name, cols: t.cols.length, on: !!this.picked[t.key], have: have.has(t.name.toUpperCase()) }));
  }
  get smCount() {
    return Object.keys(this.picked).length;
  }
  get smMore() {
    const SM = this.SM, f = this.filter.trim().toUpperCase();
    if (!SM) return 0;
    const n = SM.tables.filter((t) => !f || t.name.toUpperCase().includes(f)).length;
    return n > 300 ? n - 300 : 0;
  }
  toggle = (k) => {
    const p = { ...this.picked };
    if (p[k]) delete p[k];
    else p[k] = 1;
    this.picked = p;
  };
  addLinked = () => {
    // also tick every table linked to one already ticked
    const SM = this.SM, p = { ...this.picked };
    Object.keys(this.picked).forEach((k) => {
      SM.byKey[k].fks.forEach((f) => (p[f.to] = 1));
      SM.tables.forEach((t) => t.fks.forEach((f) => f.to === k && (p[t.key] = 1)));
    });
    this.picked = p;
  };
  addSchema = () => {
    const keys = Object.keys(this.picked);
    if (!keys.length) return;
    this.dlg = null;
    this.addText(fromSchemaMap(this.SM, keys, this.keyOnly));
  };
  close = () => (this.dlg = null);
  stop = (e) => e.stopPropagation();
  // Esc closes the open window
  escape = modifier(() => {
    const k = (e) => {
      if (e.key === 'Escape') this.close();
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  });
  isDlg = (d) => this.dlg === d;

  <template>
    <ToolPage @title="ERD Builder" @steps={{8}}>
      <:lead>Build your own entity relationship diagram: list the tables, their columns and how they link, and drag the boxes where you want them. Start from scratch, from CREATE TABLE scripts, a Mermaid diagram or tables in your Schema Map. Save it as SVG, PDF, PNG, Mermaid or CREATE TABLE SQL.</:lead>
      <:howto>
        <ol>
          <li>Write the diagram in the <strong>Definition</strong> box. The picture updates as you type. Try <strong>Load sample</strong> first to see how it works.</li>
          <li><code>Table NAME</code> starts a table. Each line under it is a column: <code>NAME type</code>, then <code>pk</code>, <code>unique</code> or <code>null</code> if they apply.</li>
          <li>Link a column to another table by adding <code>&gt; TABLE.COLUMN</code> to its line, or write a separate line: <code>Ref ORDERS.CUSTOMER_ID &gt; CUSTOMERS.ID "places"</code>. Use <code>&gt;</code> many to one, <code>&lt;</code> one to many, <code>-</code> one to one, <code>&lt;&gt;</code> many to many, <code>~</code> linked without saying how.</li>
          <li>Colour a table with <code>Table NAME [blue]</code> (blue, green, orange, purple, red, teal, grey, pink). Add a note in quotes after a table or column; it shows when you hover. Lines starting <code>#</code> are ignored.</li>
          <li><strong>Drag</strong> a table to move it. Click a table to light up its links. <strong>Tidy</strong> lays everything out again.</li>
          <li><strong>Import</strong> reads CREATE TABLE scripts (with their keys) or a Mermaid erDiagram. <strong>From Schema Map</strong> adds tables you've loaded in the Schema Map tool, with the links between them.</li>
          <li>The <strong>Title</strong> is printed at the top of SVG, PDF and PNG downloads and used as the file name.</li>
          <li>Your diagram saves in this browser as you go. <strong>Save file</strong> keeps a copy (with box positions) to send to someone; they load it with <strong>Open file</strong>.</li>
        </ol>
        <p>Nothing is sent anywhere.</p>
      </:howto>
      <:default>
        <div class="side rev2">
          <div class="frame">
            <CanonHeading @text="Definition" />
            <Remount @key={{this.gen}}>
              <CanonTextArea @value={{this.text}} @height={{340}} @placeholder="Table CUSTOMERS&#10;  ID int pk&#10;  NAME nvarchar(100)" @onChange={{this.typed}} spellcheck="false" data-test-def />
            </Remount>
          </div>
          <div class="frame">
            <CanonHeading @text="Options" />
            <CanonRows>
              <CanonRow @title="Title" @detail="Shown on downloads" @form="flush"><Remount @key={{this.titleGen}}><CanonTextCell @value={{this.title}} @placeholder="e.g. Course bookings" @onChange={{this.setTitleCell}} data-test-title /></Remount></CanonRow>
              <CanonRow @title="Show column types"><CanonSwitch @on={{this.showTypes}} @onChange={{this.setTypes}} /></CanonRow>
              <CanonRow @title="Fit to width"><CanonSwitch @on={{this.fit}} @onChange={{this.setFit}} /></CanonRow>
            </CanonRows>
            <div class="acts2 even">
              <CanonButton @kind="primary" @text="Add table" @onClick={{this.addTable}} />
              <CanonButton @text="Tidy" @onClick={{this.tidy}} />
              <CanonButton @text="Import…" @onClick={{this.openImport}} />
              <CanonButton @text="From Schema Map…" @onClick={{this.openSchema}} />
              <CanonButton @text="Load sample" @onClick={{this.sample}} />
              <CanonButton @text={{if this.sure "Click again to clear" "Clear"}} @kind={{if this.sure "primary" "secondary"}} @onClick={{this.clear}} />
            </div>
          </div>
        </div>

        {{#unless this.M.tables.length}}<div class="empty-note block" data-test-empty>No tables yet. Press <strong>Add table</strong>, type in the Definition box, or use <strong>Import</strong>.</div>{{/unless}}
        <div class="erd-stats block" data-test-stats>
          {{#each this.stats as |s|}}<div><span>{{s.k}}</span><strong>{{s.v}}</strong></div>{{/each}}
        </div>

        <div class="frame block">
          <CanonHeading @text={{if this.title this.title "Diagram"}} />
          <div class="eb-legend" aria-label="Key">
            <span><svg viewBox="0 0 44 16" width="44" height="16" aria-hidden="true"><path d="M2 2L14 8L2 14M2 8H42M33 1V15" /></svg>many to one</span>
            <span><svg viewBox="0 0 44 16" width="44" height="16" aria-hidden="true"><path d="M11 1V15M2 8H42M33 1V15" /></svg>one to one</span>
            <span><svg viewBox="0 0 44 16" width="44" height="16" aria-hidden="true"><path d="M2 2L14 8L2 14M2 8H42M42 2L30 8L42 14" /></svg>many to many</span>
            <span><svg viewBox="0 0 44 16" width="44" height="16" aria-hidden="true"><path d="M2 8H42" stroke-dasharray="6,4" /></svg>linked</span>
            <span><b>PK</b> key · <b>FK</b> link · <b>?</b> can be empty</span>
          </div>
          <div class="erd-canvas eb-canvas pan" data-test-canvas {{this.drag}} {{this.canvas this.svg}}></div>
          {{#if this.selInfo}}
            <div class="eb-sel" data-test-sel>
              <strong>{{this.selInfo.name}}</strong>
              {{#if this.selInfo.note}}<span class="muted"> · {{this.selInfo.note}}</span>{{/if}}
              <span class="muted"> · {{this.selInfo.cols}} columns</span>
              {{#each this.selInfo.links as |l|}}<div class="mono">{{l}}</div>{{else}}<div class="muted">No links yet.</div>{{/each}}
            </div>
          {{/if}}
          <div class="acts2 even">
            <CanonButton @text="Download SVG" @onClick={{fn this.exp "svg"}} />
            <CanonButton @text="Download PDF" @onClick={{fn this.exp "pdf"}} />
            <CanonButton @text="Download PNG" @onClick={{fn this.exp "png"}} />
            <CanonButton @text="Copy Mermaid" @flashesCopied={{true}} @onClick={{this.copyMermaid}} />
            <CanonButton @text="Copy SQL" @flashesCopied={{true}} @onClick={{this.copySql}} />
            <CanonButton @text="Save file" @onClick={{this.saveFile}} />
            <CanonButton @text="Open file" @onClick={{this.openFile}} />
          </div>
          <input type="file" id="ebOpen" accept=".txt,.erd,.sql,.mmd,.md,text/plain" hidden aria-label="Open an ERD file" {{on "change" this.fileChosen}} />
        </div>

        <div class="block">
          <CanonHeading @text="What to look at" />
          {{#each this.finds as |f|}}
            <div class="frame ex {{f.cls}}" data-test-find><div class="loc"><span><span class="badge {{f.cls}}">{{f.sev}}</span> {{f.line}}</span></div><div class="msg">{{f.t}}</div></div>
          {{else}}
            <div class="empty-note">No problems found.</div>
          {{/each}}
        </div>

        {{#if this.dlg}}
          {{! template-lint-disable no-invalid-interactive }}
          <div class="fc-modal" role="dialog" aria-modal="true" {{this.escape}} {{on "click" this.close}}>
            <div class="frame fc-dbox" {{on "click" this.stop}}><button type="button" class="dlg-x" aria-label="Close" title="Close (Esc)" {{on "click" this.close}}>✕</button>
              {{#if (this.isDlg "import")}}
                <CanonHeading @text="Import tables" />
                <p class="hint">Paste CREATE TABLE statements (primary and foreign keys are read too, including ALTER TABLE … ADD FOREIGN KEY) or a Mermaid diagram that starts with <code>erDiagram</code>.</p>
                <CanonTextArea @value={{this.imp}} @height={{260}} @placeholder="CREATE TABLE CUSTOMERS (ID int PRIMARY KEY, NAME nvarchar(100) NOT NULL);" @onChange={{this.setImp}} spellcheck="false" data-test-imp />
                {{#if this.impErr}}<div class="warn">{{this.impErr}}</div>{{/if}}
                <div class="acts2 even">
                  <CanonButton @text="Cancel" @onClick={{this.close}} />
                  <CanonButton @text="Replace diagram" @onClick={{fn this.doImport "replace"}} />
                  <CanonButton @kind="primary" @text="Add to diagram" @onClick={{fn this.doImport "add"}} />
                </div>
              {{else}}
                <CanonHeading @text="Add tables from Schema Map" />
                {{#if this.SM}}
                  <p class="hint">Tick the tables to add from {{if this.SM.db this.SM.db "your Schema Map"}} ({{this.SM.tables.length}} tables). Links between the tables you pick come from the database's foreign keys.</p>
                  <CanonRows>
                    <CanonRow @title="Find" @form="flush"><CanonTextCell @value={{this.filter}} @placeholder="Part of a table name" @onChange={{this.setFilter}} /></CanonRow>
                    <CanonRow @title="Only key and link columns"><CanonSwitch @on={{this.keyOnly}} @onChange={{this.setKeyOnly}} /></CanonRow>
                  </CanonRows>
                  <div class="eb-pick" data-test-pick>
                    {{#each this.smList as |t|}}
                      <label class={{if t.on "on"}}><input type="checkbox" checked={{t.on}} {{on "change" (fn this.toggle t.key)}} /> <span class="mono">{{t.name}}</span> <span class="muted">{{t.cols}} cols{{if t.have " · already in diagram"}}</span></label>
                    {{else}}
                      <p class="empty-note">No tables match.</p>
                    {{/each}}
                    {{#if this.smMore}}<p class="empty-note">{{this.smMore}} more. Type part of a name to find them.</p>{{/if}}
                  </div>
                  <div class="acts2 even">
                    <CanonButton @text="Cancel" @onClick={{this.close}} />
                    <CanonButton @text="Tick linked tables" @onClick={{this.addLinked}} />
                    <CanonButton @kind="primary" @text={{if (isEq this.smCount 0) "Pick some tables" "Add tables"}} @onClick={{this.addSchema}} />
                  </div>
                {{else}}
                  <p class="hint">No database loaded. Open the <a href="../schema-map/">Schema Map</a>, load your database there, then come back.</p>
                  <div class="acts2 even"><CanonButton @text="Close" @onClick={{this.close}} /></div>
                {{/if}}
              {{/if}}
            </div>
          </div>
        {{/if}}
      </:default>
    </ToolPage>
  </template>
}
