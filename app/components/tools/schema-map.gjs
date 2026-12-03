// Schema Map, built from Canon UI kit parts.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { fn } from '@ember/helper';
import { on } from '@ember/modifier';
import CanonRows from 'delphicanon/components/canon-rows';
import CanonRow from 'delphicanon/components/canon-row';
import CanonSwitch from 'delphicanon/components/canon-switch';
import CanonTextArea from 'delphicanon/components/canon-text-area';
import CanonTextCell from 'delphicanon/components/canon-text-cell';
import CanonSegmented from 'delphicanon/components/canon-segmented';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonButton from 'delphicanon/components/canon-button';
import CanonCodeBlock from 'delphicanon/components/canon-code-block';
import ToolPage from '../tool-page';
import Remount from '../remount';
import { buildModel, DEMO, prefixFor, sqlMain, sqlRows } from 'bi-toolkit/lib/schema-map';
import { store } from 'bi-toolkit/lib/site';

const STORE = 'bitk.schemamap.v1';
const SORTS = [['name', 'Name'], ['links', 'Most links'], ['rows', 'Most rows']];
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

export default class SchemaMap extends Component {
  saved = (() => {
    try {
      return JSON.parse(store.get(STORE, 'null'));
    } catch {
      return null;
    }
  })();
  @tracked srv = this.saved ? this.saved.srv || '' : '4CAST';
  @tracked db = this.saved ? this.saved.db || '' : '';
  @tracked text = this.saved && this.saved.text ? this.saved.text : '';
  @tracked loaded = this.saved && this.saved.text ? this.saved.text : '';
  @tracked restored = !!(this.saved && this.saved.text);
  @tracked useInf = true;
  @tracked q = '';
  @tracked sort = 'name';
  @tracked sel = null;
  @tracked from = '';
  @tracked to = '';
  @tracked pathRes = null;
  @tracked gen = 0;
  @tracked info = '';

  sorts = SORTS.map((s) => s[1]);

  get prefix() {
    return prefixFor(this.srv, this.db);
  }
  get srvErr() {
    return this.srv.trim() && !this.db.trim() ? 'Add the database name to finish the query.' : '';
  }
  get sqlMain() {
    return sqlMain(this.prefix);
  }
  get sqlRows() {
    return sqlRows(this.prefix);
  }
  get M() {
    if (!this.loaded) return null;
    const M = buildModel(this.loaded, this.useInf, this.prefix);
    return Object.keys(M.S.tables).length ? M : null;
  }
  get loadInfo() {
    if (this.info) return this.info;
    const M = this.M;
    if (!this.loaded) return '';
    if (!M) return 'No column rows found. Check you pasted the grid from the first query.';
    let cols = 0;
    Object.keys(M.S.tables).forEach((k) => (cols += M.S.tables[k].cols.length));
    return Object.keys(M.S.tables).length + ' tables, ' + cols + ' columns, ' + M.S.declared.length + ' declared foreign keys, ' + M.S.inferred.length + ' guessed links.' + (this.restored ? ' (restored from last visit)' : '');
  }
  get list() {
    const M = this.M, q = this.q.trim().toLowerCase(), T = M.S.tables;
    const ks = Object.keys(T).filter((k) => !q || M.show(k).toLowerCase().includes(q) || T[k].cols.some((c) => c.name.toLowerCase().includes(q)));
    ks.sort((a, b) => {
      const A = T[a], B = T[b];
      if (this.sort === 'links' && B.links !== A.links) return B.links - A.links;
      if (this.sort === 'rows' && (B.rows || 0) !== (A.rows || 0)) return (B.rows || 0) - (A.rows || 0);
      return M.show(a).localeCompare(M.show(b));
    });
    return {
      count: ks.length + ' of ' + Object.keys(T).length + ' tables' + (ks.length > 500 ? ' (first 500 shown)' : ''),
      items: ks.slice(0, 500).map((k) => {
        const t = T[k], bits = [t.cols.length + ' cols', t.links + ' links'];
        if (t.rows !== null) bits.push(t.rows.toLocaleString() + ' rows');
        let hit = '';
        if (q && !M.show(k).toLowerCase().includes(q)) {
          const hits = t.cols.filter((c) => c.name.toLowerCase().includes(q)).map((c) => c.name);
          hit = ' · ' + hits.slice(0, 3).join(', ') + (hits.length > 3 ? '…' : '');
        }
        return { k, name: M.show(k), sub: bits.join(' · '), hit, on: k === this.sel };
      }),
    };
  }
  get detail() {
    const M = this.M, k = this.sel;
    if (!M || !k || !M.S.tables[k]) return null;
    const t = M.S.tables[k], S = M.S, show = M.show;
    const out = S.edges.filter((e) => e.from === k), inc = S.edges.filter((e) => e.to === k && e.from !== k);
    const tk = M.targetKey(t);
    const CW = 240, NW = 220, GAP = 70, RH = 18, HH = 28, MAXC = 30, MAXN = 25;
    const colsShown = t.cols.slice(0, MAXC), cx = NW + GAP, W = cx + CW + GAP + NW;
    const cH = HH + colsShown.length * RH + (t.cols.length > MAXC ? RH : 0) + 6;
    const nbH = (e) => HH + Math.min(e.pairs.length, 3) * 16 + 6;
    const L = out.slice(0, MAXN), R = inc.slice(0, MAXN);
    const H = Math.max(cH, L.reduce((a, e) => a + nbH(e) + 10, 0), R.reduce((a, e) => a + nbH(e) + 10, 0)) + 20;
    const colY = (name) => {
      const i = colsShown.findIndex((c) => c.name === name);
      return i >= 0 ? 10 + HH + i * RH + RH / 2 : 10 + HH / 2;
    };
    const curve = (x1, y1, x2, y2) => {
      const mx = (x1 + x2) / 2;
      return 'M' + x1 + ',' + y1 + ' C' + mx + ',' + y1 + ' ' + mx + ',' + y2 + ' ' + x2 + ',' + y2;
    };
    const boxes = [], links = [];
    const side = (list, x, isLeft) => {
      let y = 10;
      list.forEach((e) => {
        const other = isLeft ? e.to : e.from, h = nbH(e);
        boxes.push({
          k: other, x, y, w: NW, h, title: cut(show(other), 30), tx: x + 10, ty: y + 18, ly: y + HH - 4, lx2: x + NW,
          tip: show(other) + (e.kind === 'inferred' ? ' (' + e.note + ')' : ' (declared FK)'),
          lines: e.pairs.slice(0, 3).map((p, i) => ({ x: x + 10, y: y + HH + 12 + i * 16, t: cut(isLeft ? p[1] : p[0], 32) })),
        });
        const ny = y + HH / 2, cy = colY(isLeft ? e.pairs[0][0] : e.pairs[0][1]);
        links.push({ d: isLeft ? curve(cx, cy, x + NW, ny) : curve(cx + CW, cy, x, ny), inf: e.kind === 'inferred' });
        y += h + 10;
      });
    };
    side(L, 0, true);
    side(R, cx + CW + GAP, false);
    const linked = {};
    out.forEach((e) => e.pairs.forEach((p) => (linked[p[0]] = 1)));
    inc.forEach((e) => e.pairs.forEach((p) => (linked[p[1]] = 1)));
    const center = {
      x: cx, y: 10, w: CW, h: cH, title: cut(show(k), 30), tx: cx + 10, ty: 28, ly: 10 + HH - 4, lx2: cx + CW,
      cols: colsShown.map((c, i) => {
        const pk = t.pk.includes(c.name), y = 10 + HH + i * RH + 13;
        return { y, x: cx + 10, xr: cx + CW - 8, name: (pk ? '🔑 ' : '') + cut(c.name, 22), type: cut(c.type, 14), strong: linked[c.name] || pk, pk };
      }),
      more: t.cols.length > MAXC ? { y: 10 + HH + MAXC * RH + 13, x: cx + 10, t: '+ ' + (t.cols.length - MAXC) + ' more columns' } : null,
    };
    const colRows = t.cols.map((c) => {
      const lk = [];
      out.forEach((e) => e.pairs.forEach((p) => p[0] === c.name && lk.push({ arrow: '→', k: e.to, text: show(e.to) + '.' + p[1], badge: e.kind === 'declared' ? 'FK' : e.note, dec: e.kind === 'declared' })));
      inc.forEach((e) => e.pairs.forEach((p) => p[1] === c.name && lk.push({ arrow: '←', k: e.from, text: show(e.from) + '.' + p[0], badge: e.kind === 'declared' ? 'FK' : e.note, dec: e.kind === 'declared' })));
      return { name: c.name, pk: t.pk.includes(c.name), type: c.type, nul: c.nullable ? 'yes' : '', links: lk };
    });
    return {
      name: show(k),
      stats: t.cols.length + ' columns' + (t.rows !== null ? ' · ' + t.rows.toLocaleString() + ' rows' : '') + ' · key: ' + (t.pk.length ? t.pk.join(', ') : tk ? tk + ' (guessed, no PK declared)' : 'none found'),
      W, H, viewBox: '0 0 ' + W + ' ' + H, boxes, links, center, colRows,
      capped: out.length > MAXN || inc.length > MAXN ? 'Diagram shows the first ' + MAXN + ' links each side. All links are in the table below.' : '',
      mermaid: M.mermaid(k, out, inc),
    };
  }
  get sortIndex() {
    return SORTS.findIndex((s) => s[0] === this.sort);
  }

  setSrv = (v) => (this.srv = v);
  setDb = (v) => (this.db = v);
  setText = (v) => (this.text = v);
  load = () => {
    this.info = '';
    this.restored = false;
    this.loaded = this.text;
    if (this.M) {
      store.set(STORE, JSON.stringify({ text: this.text, srv: this.srv, db: this.db }));
      if (!this.M.S.tables[this.sel]) this.sel = null;
    }
  };
  demo = () => {
    this.text = DEMO;
    this.gen++;
    this.load();
    this.select('dbo.Enrolment');
  };
  clear = () => {
    store.set(STORE, null);
    this.text = '';
    this.loaded = '';
    this.sel = null;
    this.gen++;
    this.info = 'Cleared.';
  };
  setUseInf = (v) => (this.useInf = v);
  setQ = (v) => (this.q = v);
  setSort = (i) => (this.sort = SORTS[i][0]);
  select = (k) => {
    this.sel = k;
    if (this.M) this.from = this.M.show(k);
  };
  setFrom = (v) => (this.from = v);
  setTo = (v) => (this.to = v);
  findPath = () => {
    const M = this.M, a = M.byName(this.from), b = M.byName(this.to);
    if (!a || !b) return (this.pathRes = { err: 'Pick two tables from the list' });
    if (a === b) return (this.pathRes = { err: 'Pick two different tables' });
    const steps = M.findPath(a, b);
    if (!steps) return (this.pathRes = { err: 'No route found between these tables' + (this.useInf ? '' : '. Try turning on guessed links.') });
    const used = {}, al = {};
    al[a] = M.alias(a, used);
    const sql = ['SELECT TOP 100', '    ' + al[a] + '.*', 'FROM ' + M.fq(a) + ' ' + al[a]];
    const lines = steps.map((s) => {
      al[s.to] = M.alias(s.to, used);
      const on = s.e.pairs.map((p) => al[s.e.to] + '.' + M.qn(p[1]) + ' = ' + al[s.e.from] + '.' + M.qn(p[0])).join('\n   AND ');
      sql.push('JOIN ' + M.fq(s.to) + ' ' + al[s.to] + (s.e.kind === 'inferred' ? '  -- guessed link, check it' + (s.e.weak ? '; types differ' : '') : ''));
      sql.push('    ON ' + on);
      return M.show(s.from) + ' → ' + M.show(s.to) + ' on ' + s.e.pairs.map((p) => p[0] + ' = ' + p[1]).join(' and ') + (s.e.kind === 'inferred' ? '  (' + s.e.note + ')' : '  (FK)');
    });
    this.pathRes = { lines, sql: sql.join('\n') + ';' };
  };

  <template>
    <ToolPage @title="Schema Map" @steps={{5}}>
      <:lead>An ERD for a database that doesn't have one. Run one query, paste the results, then browse tables, see how they link and get JOIN SQL between any two. Nothing leaves your browser.</:lead>
      <:howto>
        <ol>
          <li>Enter the linked server and database name. Copy the query under <strong>1</strong> and run it in SSMS. Optionally run the row-count query too.</li>
          <li>Click the results grid, press Ctrl+A then Ctrl+C, paste under <strong>2</strong> and click <strong>Load</strong>. It's saved in this browser for next time.</li>
          <li>Pick a table on the left. Search finds tables <em>and</em> columns, so typing a column name shows every table that has it.</li>
          <li>The diagram shows what the table links to (left) and what links to it (right). Click a box to move to that table. Dashed lines are guesses from column names.</li>
          <li>Under <strong>Join path</strong>, pick two tables to get the route between them and ready-made JOIN SQL. Check any guessed join against the data.</li>
        </ol>
        <p>Try it first with <strong>Try with demo data</strong>.</p>
      </:howto>
      <:default>
        <div class="two">
          <div class="frame">
            <CanonHeading @text="1. Run this query" />
            <CanonRows>
              <CanonRow @title="Linked server" @detail="Blank if connected directly" @form="flush"><CanonTextCell @value={{this.srv}} @onChange={{this.setSrv}} /></CanonRow>
              <CanonRow @title="Database" @detail={{this.srvErr}} @form="flush"><CanonTextCell @value={{this.db}} @placeholder="database name" @onChange={{this.setDb}} /></CanonRow>
            </CanonRows>
            <CanonCodeBlock @code={{this.sqlMain}} @language="sql" @maxHeight={{300}} />
            <div class="empty-note">Optional: adds row counts so you can spot the busy tables. Paste its results into the same box.</div>
            <CanonCodeBlock @code={{this.sqlRows}} @language="sql" />
            <div class="empty-note">In SSMS: Results to Grid, click the grid, Ctrl+A, then Ctrl+C. If the linked server rejects four-part names, connect to that database directly and clear the linked server box.</div>
          </div>
          <div class="frame">
            <CanonHeading @text="2. Paste the results" />
            <Remount @key={{this.gen}}><CanonTextArea @value={{this.text}} @height={{200}} @placeholder="Paste the grid here (tab separated, headers optional)" @onChange={{this.setText}} /></Remount>
            <CanonButton @kind="primary" @text="Load" @onClick={{this.load}} />
            <div class="acts2 even">
              <CanonButton @text="Try with demo data" @onClick={{this.demo}} />
              <CanonButton @text="Clear saved" @onClick={{this.clear}} />
            </div>
            <CanonRows><CanonRow @title="Guess links from column names"><CanonSwitch @on={{this.useInf}} @onChange={{this.setUseInf}} /></CanonRow></CanonRows>
            {{#if this.loadInfo}}<div class="empty-note" data-test-info>{{this.loadInfo}}</div>{{/if}}
          </div>
        </div>

        {{#if this.M}}
          <h2>3. Explore</h2>
          <div class="side">
            <div class="frame">
              <CanonTextCell type="search" @value={{this.q}} @placeholder="Search tables or columns" @onChange={{this.setQ}} data-test-q />
              <CanonSegmented @items={{this.sorts}} @selected={{this.sortIndex}} @onChange={{this.setSort}} />
              <div class="tlist" data-test-list>
                {{#each this.list.items key="k" as |t|}}
                  <button type="button" class={{if t.on "sel"}} {{on "click" (fn this.select t.k)}}>{{t.name}}<span class="sub">{{t.sub}}<span class="hit">{{t.hit}}</span></span></button>
                {{/each}}
              </div>
              <div class="empty-note">{{this.list.count}}</div>
            </div>
            <div>
              {{#if this.detail}}
                {{#let this.detail as |d|}}
                  <div class="frame" data-test-detail>
                    <CanonHeading @text={{d.name}} />
                    <div class="empty-note">{{d.stats}}</div>
                    <div class="legend"><span>Declared FK</span><span class="inf">Guessed link</span><em>Left: tables this one points to. Right: tables pointing here. Click a box to move.</em></div>
                    <div class="diagram">
                      <svg viewBox={{d.viewBox}} width="100%" style="max-width:{{d.W}}px;height:auto" font-size="12" aria-hidden="true">
                        {{#each d.links as |l|}}<path d={{l.d}} fill="none" stroke={{if l.inf "var(--muted)" "var(--accent)"}} stroke-width="1.5" stroke-dasharray={{if l.inf "5,4"}} />{{/each}}
                        {{#each d.boxes as |b|}}
                          <g class="nb" {{on "click" (fn this.select b.k)}}>
                            <title>{{b.tip}}</title>
                            <rect class="box" x={{b.x}} y={{b.y}} width={{b.w}} height={{b.h}} fill="var(--panel)" stroke="var(--rule)" />
                            <text x={{b.tx}} y={{b.ty}} font-weight="600" fill="var(--text)">{{b.title}}</text>
                            <line x1={{b.x}} y1={{b.ly}} x2={{b.lx2}} y2={{b.ly}} stroke="var(--rule)" />
                            {{#each b.lines as |t|}}<text x={{t.x}} y={{t.y}} fill="var(--muted)">{{t.t}}</text>{{/each}}
                          </g>
                        {{/each}}
                        <g>
                          <rect x={{d.center.x}} y={{d.center.y}} width={{d.center.w}} height={{d.center.h}} fill="var(--panel)" stroke="var(--accent)" stroke-width="2" />
                          <text x={{d.center.tx}} y={{d.center.ty}} font-weight="600" fill="var(--text)">{{d.center.title}}</text>
                          <line x1={{d.center.x}} y1={{d.center.ly}} x2={{d.center.lx2}} y2={{d.center.ly}} stroke="var(--rule)" />
                          {{#each d.center.cols as |c|}}
                            <text x={{c.x}} y={{c.y}} fill={{if c.strong "var(--text)" "var(--muted)"}} font-weight={{if c.pk "600" "400"}}>{{c.name}}</text>
                            <text x={{c.xr}} y={{c.y}} fill="var(--muted)" text-anchor="end" font-size="11">{{c.type}}</text>
                          {{/each}}
                          {{#if d.center.more}}<text x={{d.center.more.x}} y={{d.center.more.y}} fill="var(--muted)">{{d.center.more.t}}</text>{{/if}}
                        </g>
                      </svg>
                    </div>
                    {{#if d.capped}}<div class="empty-note">{{d.capped}}</div>{{/if}}
                    <div class="tablewrap">
                      <table>
                        <thead><tr><th>Column</th><th>Type</th><th>Null</th><th>Links</th></tr></thead>
                        <tbody>
                          {{#each d.colRows as |c|}}
                            <tr><td>{{c.name}}{{#if c.pk}} <span class="badge info">PK</span>{{/if}}</td><td class="mono">{{c.type}}</td><td>{{c.nul}}</td>
                              <td>{{#each c.links as |l|}}<div>{{l.arrow}} <a href="#" class="tlink" {{on "click" (fn this.goLink l.k)}}>{{l.text}}</a> <span class="badge {{if l.dec 'info' 'same'}}">{{l.badge}}</span></div>{{/each}}</td></tr>
                          {{/each}}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  <div class="frame block">
                    <CanonHeading @text="Mermaid export" />
                    <div class="empty-note">This table and its neighbours as a Mermaid erDiagram, for docs, wikis or GitHub.</div>
                    <CanonCodeBlock @code={{d.mermaid}} @language="mermaid" @maxHeight={{360}} />
                  </div>
                {{/let}}
              {{else}}
                <div class="frame"><div class="empty-note">Pick a table.</div></div>
              {{/if}}
            </div>
          </div>

          <h2>Join path</h2>
          <div class="frame">
            <div class="empty-note">Shortest route between two tables. Declared foreign keys are preferred over guessed links.</div>
            <CanonRows>
              <CanonRow @title="From" @form="flush"><CanonTextCell @value={{this.from}} list="tnames" @onChange={{this.setFrom}} data-test-from /></CanonRow>
              <CanonRow @title="To" @form="flush"><CanonTextCell @value={{this.to}} list="tnames" @onChange={{this.setTo}} data-test-to /></CanonRow>
            </CanonRows>
            <datalist id="tnames">{{#each this.list.items as |t|}}<option value={{t.name}}></option>{{/each}}</datalist>
            <CanonButton @kind="primary" @text="Find path" @onClick={{this.findPath}} />
            {{#if this.pathRes.err}}<div class="warn">{{this.pathRes.err}}</div>{{/if}}
            {{#if this.pathRes.lines}}
              <ol class="path" data-test-path>{{#each this.pathRes.lines as |l|}}<li>{{l}}</li>{{/each}}</ol>
              <CanonCodeBlock @code={{this.pathRes.sql}} @language="sql" />
            {{/if}}
          </div>
        {{/if}}

        <details>
          <summary>How links are guessed</summary>
          <p>Many vendor databases declare no foreign keys, so the tool also guesses. A column links to another table when:</p>
          <p>1. Its name matches that table's single-column primary key, e.g. <code>Enrolments.StudentID</code> to <code>Students.StudentID</code>. Generic key names like <code>ID</code> or <code>Code</code> don't count on their own.<br />
            2. Or the target key is generic (<code>ID</code>) and the column is the table name plus ID, e.g. <code>CourseID</code> or <code>Course_ID</code> to <code>Courses.ID</code>.</p>
          <p>Tables with no primary key use a column called <code>ID</code> or <code>&lt;Table&gt;ID</code> as their key. Guessed links are dashed and marked "guess"; matching data types make a guess stronger. Always check a guessed join against the data.</p>
        </details>
      </:default>
    </ToolPage>
  </template>

  goLink = (k, e) => {
    e.preventDefault();
    this.select(k);
  };
}
