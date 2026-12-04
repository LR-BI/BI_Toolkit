// Query ERD, built from Canon UI kit parts. Logic and drawing in app/lib/query-erd.js.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { fn } from '@ember/helper';
import { on } from '@ember/modifier';
import { modifier } from 'ember-modifier';
import { htmlSafe } from '@ember/template';
import CanonRows from 'delphicanon/components/canon-rows';
import CanonRow from 'delphicanon/components/canon-row';
import CanonSwitch from 'delphicanon/components/canon-switch';
import CanonTextArea from 'delphicanon/components/canon-text-area';
import CanonMenuCell from 'delphicanon/components/canon-menu-cell';
import CanonTextCell from 'delphicanon/components/canon-text-cell';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonButton from 'delphicanon/components/canon-button';
import ToolPage from '../tool-page';
import Remount from '../remount';
import { buildSvg, fanOut, mermaid, parse, SAMPLE, schemaKeys, scopeIndexFor, titleFromSql, toErdText, traceOutput } from 'bi-toolkit/lib/query-erd';
import { loadScript } from 'bi-toolkit/lib/site';

const SEV = { error: ['bad', 'error'], warn: ['warnb', 'warning'], info: ['infob', 'tip'] };
const ORDER = { error: 0, warn: 1, info: 2 };

// Flatten a trace tree into indented rows.
function flat(t, top, d, out) {
  if (t.out) {
    const ex = t.out.expr && t.out.expr.toUpperCase() !== t.out.name.toUpperCase() && !/\.\s*$/.test(t.out.expr) ? '= ' + t.out.expr : '';
    const empty = t.kids.length ? '' : /COUNT\s*\(\s*\*\s*\)/i.test(t.out.expr) ? 'Row count: comes from the rows, not one column.' : 'No columns: a constant or a function with no column inputs.';
    out.push({ d, src: t.out.name, via: top ? '' : 'in ' + t.scopeLabel, ex, note: empty });
  } else {
    const from = (t.table && t.kind === 'table') || t.kind === 'temp' || t.kind === 'function' ? 'from ' + t.table + (t.kind !== 'table' ? ' (' + t.kind + ')' : '') : '';
    out.push({ d, src: t.text, via: from, link: t.via ? 'via ' + t.via + ' ↗' : '', child: t.childScope, note: t.note ? '(' + t.note + ')' : '' });
  }
  t.kids.forEach((k) => flat(k, false, d + 1, out));
  return out;
}

export default class QueryErd extends Component {
  @tracked sql = '';
  @tracked gen = 0;
  @tracked P = null;
  @tracked err = '';
  @tracked si = 0;
  @tracked showAll = true;
  @tracked fit = true;
  @tracked sel = null; // {type:'out', i} | {type:'col', key, col} | {type:'node', key}
  @tracked copied = false;
  @tracked titleIn = '';
  timer = null;

  constructor() {
    super(...arguments);
    const hand = window.BITK && window.BITK.take();
    if (hand && hand.tool === 'erd' && hand.files && hand.files[0]) this.load(hand.files[0].text);
  }

  get K() {
    void this.P;
    return schemaKeys();
  }
  get schemaNote() {
    const K = this.K;
    return K
      ? 'Using primary keys from your Schema Map (' + K.tables + ' tables' + (K.db ? ', ' + K.db : '') + ') to check for joins that can multiply rows.'
      : 'Tip: load a database in the Schema Map tool and this page will also flag joins that can multiply rows.';
  }
  get scopes() {
    return this.P ? this.P.scopes : [];
  }
  get sc() {
    const sc = this.scopes[this.si];
    if (sc) fanOut(sc, this.K);
    return sc;
  }
  get scopeNames() {
    return this.scopes.map((s) => s.label + ' (' + s.nodes.length + ' table' + (s.nodes.length === 1 ? '' : 's') + ')');
  }
  get stats() {
    const sc = this.sc, types = {};
    sc.joins.forEach((j) => {
      if (j.type !== 'FROM') types[j.type] = (types[j.type] || 0) + 1;
    });
    return [
      ['Tables', sc.nodes.length],
      ['Joins', sc.edges.length],
      ['Join types', Object.keys(types).map((k) => types[k] + ' ' + k).join(', ') || '-'],
      ['Parts of query', this.scopes.length],
    ].map(([k, v]) => ({ k, v }));
  }
  get svg() {
    return buildSvg(this.sc, { showAll: this.showAll, fit: this.fit });
  }
  get finds() {
    const sc = this.sc, all = sc.flags.slice();
    sc.joins.forEach((j) => j.notes.forEach((n) => all.push({ sev: n.sev, t: (j.type === 'FROM' ? '' : 'Join #' + j.n + ' (' + j.node.alias + '): ') + n.t })));
    return all.sort((a, b) => ORDER[a.sev] - ORDER[b.sev]).map((f) => ({ cls: SEV[f.sev][0], sev: SEV[f.sev][1], t: f.t }));
  }
  get joins() {
    return this.sc.joins.map((j) => ({
      n: j.n,
      type: j.type === 'FROM' ? 'FROM' : j.type === 'comma' ? ', (comma)' : j.type,
      table: j.node.name + (j.node.kind !== 'table' ? ' [' + j.node.kind + ']' : '') + (j.node.hints ? ' WITH (' + j.node.hints + ')' : ''),
      alias: j.node.alias,
      on: j.onTxt || '',
      notes: j.notes.map((n) => n.t).join(' '),
    }));
  }
  // tracing
  get users() {
    const s = this.sel, sc = this.sc;
    if (!s || s.type !== 'col') return [];
    const C = s.col.toUpperCase(), u = [];
    sc.outputs.forEach((o, i) => {
      if (o.refs.some((r) => r.key === s.key && r.col.toUpperCase() === C) || (o.star && (o.star === 'ALL' || o.star === s.key))) u.push(i);
    });
    return u;
  }
  get outs() {
    const s = this.sel, u = this.users;
    return this.sc.outputs.map((o, i) => ({ i, name: o.name, expr: o.expr, cls: s && s.type === 'out' && s.i === i ? 'on' : u.includes(i) ? 'used' : '' }));
  }
  get trace() {
    const s = this.sel, sc = this.sc;
    if (s && s.type === 'out' && sc.outputs[s.i]) return { tree: this.tree, rows: flat(this.tree, true, 0, []) };
    if (s && s.type === 'col') {
      const node = sc.byAlias[s.key], u = this.users;
      return {
        rows: [
          { d: 0, src: node.alias + '.' + s.col, via: '(' + node.name + ')' },
          { d: 0, plain: u.length ? 'Used by output column' + (u.length > 1 ? 's' : '') + ': ' + u.map((i) => sc.outputs[i].name).join(', ') : "Not used in the output; it's only used in joins or filters." },
        ],
      };
    }
    return null;
  }
  get tree() {
    return traceOutput(this.scopes, this.si, this.sc.outputs[this.sel.i], 0, null);
  }
  get hl() {
    const s = this.sel;
    if (!s) return [];
    if (s.type === 'col') return [{ key: s.key, col: s.col }];
    if (s.type === 'out' && this.sc.outputs[s.i]) return this.tree.kids.filter((k) => k.key).map((k) => ({ key: k.key, col: k.col }));
    return [];
  }

  // actions
  load(text) {
    this.sql = text;
    this.gen++;
    this.run();
  }
  run() {
    const src = this.sql;
    this.err = '';
    if (!src.trim()) {
      this.P = null;
      return;
    }
    let P;
    try {
      P = parse(src);
    } catch (e) {
      this.err = "Couldn't read this query: " + e.message;
      return;
    }
    // keep the picked part and output column across edits
    const old = this.sc, oldOut = this.sel && this.sel.type === 'out' && old && old.outputs[this.sel.i];
    this.P = P;
    if (!P.scopes.length) {
      this.err = 'No FROM clause found.';
      return;
    }
    const keep = old ? P.scopes.findIndex((s) => s.label === old.label) : -1;
    this.si = keep >= 0 ? keep : this.si < P.scopes.length ? this.si : 0;
    const oi = oldOut ? this.scopes[this.si].outputs.findIndex((o) => o.name.toUpperCase() === oldOut.name.toUpperCase()) : -1;
    this.sel = oi >= 0 ? { type: 'out', i: oi } : null;
  }
  typed = (v) => {
    this.sql = v;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.run(), 250);
  };
  sample = () => this.load(SAMPLE);
  pick = (i) => {
    this.si = i;
    this.sel = null;
  };
  setAll = (v) => (this.showAll = v);
  setFit = (v) => (this.fit = v);
  pickOut = (i) => (this.sel = { type: 'out', i });
  openScope = (i) => this.pick(i);
  canvasClick = (e) => {
    const hit = e.target.closest('.rowhit');
    if (hit) {
      this.sel = { type: 'col', key: hit.getAttribute('data-key'), col: hit.getAttribute('data-col') };
      return;
    }
    const g = e.target.closest('.node');
    if (!g) return;
    const n = this.sc.byAlias[g.getAttribute('data-key')];
    const i = n && (n.kind === 'cte' || n.kind === 'derived') ? scopeIndexFor(this.scopes, n) : -1;
    if (i >= 0) this.pick(i);
    else this.sel = { type: 'node', key: g.getAttribute('data-key') };
  };
  // Put the built SVG in the page and mark the picked box and traced columns.
  canvas = modifier((el, [svg, hl, sel]) => {
    el.replaceChildren(svg);
    hl.forEach((p) => {
      const n = svg.querySelector('.node[data-key="' + p.key + '"]');
      if (n) n.classList.add('hl');
      const r = svg.querySelector('.rowbg[data-key="' + p.key + '"][data-col="' + String(p.col).toUpperCase() + '"]');
      if (r) r.classList.add('hl');
    });
    if (sel && sel.type === 'node') {
      const n = svg.querySelector('.node[data-key="' + sel.key + '"]');
      if (n) n.classList.add('sel');
    }
  });
  // Title for downloads: typed in, or read from the query's notes block / "-- Title:" comment
  get detected() {
    return titleFromSql(this.sql);
  }
  get title() {
    return this.titleIn.trim() || this.detected;
  }
  get titleNote() {
    return this.detected && !this.titleIn.trim() ? 'From the query' : 'Shown on downloads';
  }
  setTitle = (v) => (this.titleIn = v);
  get name() {
    const sc = this.sc, part = sc && sc.label !== 'Main query' ? ' - ' + sc.label : '';
    return (this.title || 'Query ERD') + part;
  }
  exp = (kind) =>
    loadScript('assets/export.js').then(() => {
      const g = document.querySelector('.erd-canvas svg');
      if (g) window.BITK_EXPORT[kind](g, this.name, { heading: this.title ? this.name : '' });
    });
  toBuilder = () => {
    if (this.sc && window.BITK && window.BITK.give({ tool: 'erd-builder', files: [{ name: 'query.erd.txt', text: toErdText(this.sc, this.K, this.name) }] })) window.open('../erd-builder/', '_blank');
  };
  copyMermaid = () => navigator.clipboard && navigator.clipboard.writeText(mermaid(this.sc));
  toChecker = () => {
    if (this.sql.trim() && window.BITK && window.BITK.give({ tool: 'sql', files: [{ name: 'query.sql', text: this.sql }] })) window.open('../sql-checker/', '_blank');
  };
  indent = (d) => htmlSafe('margin-left:' + d * 18 + 'px');

  <template>
    <ToolPage @title="Query ERD" @steps={{9}}>
      <:lead>Paste a query and see how its tables join: a diagram of every table and alias, the join type and the columns each join uses, plus warnings for accidental cross joins, disconnected tables, LEFT JOINs undone by WHERE, and (with your Schema Map loaded) joins that can multiply rows.</:lead>
      <:howto>
        <ol>
          <li>Paste a query. The diagram updates as you type.</li>
          <li>Wide diagrams shrink to fit the page; switch off <strong>Fit to width</strong> to see them full size and scroll around.</li>
          <li>Each box is a table (or CTE, derived table or APPLY) with its alias, the join columns in bold and the other columns the query uses. Lines show joins: solid for INNER, dashed for LEFT/RIGHT/FULL, dotted for joins written in WHERE, orange for APPLY.</li>
          <li>Queries with CTEs or subqueries have several parts: pick one under <strong>Part of query</strong>. Click a CTE box to jump to it.</li>
          <li><strong>SVG / PDF / PNG</strong> save the diagram you can see, with the <strong>Title</strong> printed at the top. If the query has a notes block (from the SQL Notes Block tool) or a <code>-- Title: …</code> comment, its title is used unless you type one. Exports always use light colours so they print well.</li>
          <li><strong>Trace a column</strong>: click any output column to follow it back through CTEs and subqueries to the table it really comes from (the path lights up in the diagram). Click a column inside a box to see which outputs use it.</li>
          <li><strong>What to look at</strong> lists problems; the <strong>Joins</strong> table lists every join in order with its full ON condition.</li>
          <li>If you've loaded a database in the <strong>Schema Map</strong> tool, its primary keys are used here to flag joins that don't use the whole key and so can return several rows per row.</li>
          <li><strong>Copy Mermaid</strong> gives you the diagram as text for docs or GitHub. <strong>Open in ERD Builder</strong> copies this part of the query into the ERD Builder, where you can move boxes, add tables and notes, and mark how tables relate.</li>
        </ol>
        <p>Try <strong>Load sample</strong> first. Nothing is sent anywhere.</p>
      </:howto>
      <:default>
        <div class="side rev2">
          <div class="frame">
            <CanonHeading @text="Query" />
            <Remount @key={{this.gen}}>
              <CanonTextArea @value={{this.sql}} @height={{260}} @placeholder="SELECT … FROM PEOPLE p JOIN PEOPLE_UNITS pu ON pu.PERSON_CODE = p.PERSON_CODE …" @onChange={{this.typed}} data-test-sql />
            </Remount>
          </div>
          <div class="frame">
            <CanonHeading @text="Options" />
            <CanonRows>
              {{#if this.scopes.length}}
                <CanonRow @title="Part of query" @form="flush"><CanonMenuCell @items={{this.scopeNames}} @selected={{this.si}} @label="Part of query" @onChange={{this.pick}} /></CanonRow>
              {{/if}}
              <CanonRow @title="Title" @detail={{this.titleNote}} @form="flush"><CanonTextCell @value={{this.titleIn}} @placeholder={{if this.detected this.detected "e.g. Learner aims report"}} @onChange={{this.setTitle}} data-test-title /></CanonRow>
              <CanonRow @title="Show non-join columns"><CanonSwitch @on={{this.showAll}} @onChange={{this.setAll}} /></CanonRow>
              <CanonRow @title="Fit to width"><CanonSwitch @on={{this.fit}} @onChange={{this.setFit}} /></CanonRow>
            </CanonRows>
            <div class="acts2 even">
              <CanonButton @kind="primary" @text="Load sample" @onClick={{this.sample}} />
              <CanonButton @text="Open in SQL Checker" @onClick={{this.toChecker}} />
              <CanonButton @text="Copy Mermaid" @flashesCopied={{true}} @onClick={{this.copyMermaid}} />
              <CanonButton @text="Open in ERD Builder" @onClick={{this.toBuilder}} />
              <CanonButton @text="Download SVG" @onClick={{fn this.exp "svg"}} />
              <CanonButton @text="Download PDF" @onClick={{fn this.exp "pdf"}} />
              <CanonButton @text="Download PNG" @onClick={{fn this.exp "png"}} />
            </div>
            <p class="empty-note">{{this.schemaNote}}</p>
          </div>
        </div>

        {{#if this.err}}<div class="warn block" data-test-err>{{this.err}}</div>{{/if}}

        {{#if this.sc}}
          <div class="erd-stats block" data-test-stats>
            {{#each this.stats as |s|}}<div><span>{{s.k}}</span><strong>{{s.v}}</strong></div>{{/each}}
          </div>

          <div class="frame block">
            <CanonHeading @text="Diagram" />
            <div class="erd-legend"><span>INNER JOIN</span><span class="l-left">LEFT / RIGHT / FULL</span><span class="l-where">Joined in WHERE</span><span class="l-apply">APPLY</span></div>
            {{! template-lint-disable no-invalid-interactive }}
            <div class="erd-canvas pan" data-test-canvas {{on "click" this.canvasClick}} {{this.canvas this.svg this.hl this.sel}}></div>
          </div>

          {{#if this.sc.outputs.length}}
            <div class="frame block">
              <CanonHeading @text="Trace a column" />
              <p class="empty-note">Click an output column to see where it comes from; the tables and columns it uses light up in the diagram. Or click a column inside a box to see which outputs use it.</p>
              <div class="erd-chips" data-test-outs>
                {{#each this.outs as |o|}}<button type="button" class={{o.cls}} title={{o.expr}} {{on "click" (fn this.pickOut o.i)}}>{{o.name}}</button>{{/each}}
              </div>
              {{#if this.trace}}
                <div class="erd-trace" data-test-trace>
                  {{#each this.trace.rows as |r|}}
                    <div class="tr" style={{this.indent r.d}}>
                      {{#if r.plain}}{{r.plain}}{{else}}
                        <span class="src">{{r.src}}</span>
                        {{#if r.via}}<span class="via">{{r.via}}</span>{{/if}}
                        {{#if r.link}}<button type="button" class="linkish" title="Open that part of the query" {{on "click" (fn this.openScope r.child)}}>{{r.link}}</button>{{/if}}
                        {{#if r.note}}<span class="via">{{r.note}}</span>{{/if}}
                        {{#if r.ex}}<div class="ex2">{{r.ex}}</div>{{/if}}
                      {{/if}}
                    </div>
                  {{/each}}
                </div>
              {{/if}}
            </div>
          {{/if}}

          <div class="block">
            <CanonHeading @text="What to look at" />
            {{#each this.finds as |f|}}
              <div class="frame ex {{f.cls}}" data-test-find><div class="loc"><span><span class="badge {{f.cls}}">{{f.sev}}</span></span></div><div class="msg">{{f.t}}</div></div>
            {{else}}
              <div class="empty-note">No join problems found in this part of the query.</div>
            {{/each}}
          </div>

          <div class="frame block">
            <CanonHeading @text="Joins" />
            <div class="tablewrap">
              <table data-test-joins>
                <thead><tr><th>#</th><th>Join</th><th>Table</th><th>Alias</th><th>On</th><th>Notes</th></tr></thead>
                <tbody>
                  {{#each this.joins as |j|}}
                    <tr><td>{{j.n}}</td><td><span class="badge info">{{j.type}}</span></td><td>{{j.table}}</td><td>{{j.alias}}</td><td class="mono">{{j.on}}</td><td>{{j.notes}}</td></tr>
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
