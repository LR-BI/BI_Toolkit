// SQL Checker, built from Canon UI kit parts.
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
import CanonMenuCell from 'delphicanon/components/canon-menu-cell';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonButton from 'delphicanon/components/canon-button';
import ToolPage from '../tool-page';
import Remount from '../remount';
import { analyse, lineInfo, loadSchema, SAMPLE, STEPS } from 'bi-toolkit/lib/sql-checker';
import { projectList, readProjects, writeProjects } from 'bi-toolkit/lib/planner-store';
import { slug, uid } from 'bi-toolkit/lib/rdl-datasets';
import { loadScript, ROOT, store } from 'bi-toolkit/lib/site';

const STORE = 'bitk.sqlchecker.v1';
const SEVLABEL = { error: 'error', warn: 'warning', info: 'tip' };
const SEVCLS = { error: 'bad', warn: 'warn', info: 'info' };

export default class SqlChecker extends Component {
  pref = (() => {
    try {
      return JSON.parse(store.get(STORE, 'null')) || {};
    } catch {
      return {};
    }
  })();
  @tracked ready = !!window.SQLValidate;
  @tracked sql = '';
  @tracked gen = 0;
  @tracked showInfo = this.pref.info !== false;
  @tracked ebs = this.pref.ebs !== false;
  @tracked banned = typeof this.pref.banned === 'string' ? this.pref.banned : 'OUTER APPLY\nSTRING_AGG';
  @tracked origin = null;
  @tracked flash = '';
  @tracked dlg = null; // save-to-project form

  boot = modifier(() => {
    loadScript('tools/sql-checker/validate.js').then(() => {
      this.ready = true;
      const hand = window.BITK && window.BITK.take();
      if (hand && hand.tool === 'sql' && hand.files && hand.files[0]) {
        this.origin = hand.from && hand.from.project ? hand.from : null;
        this.sql = hand.files[0].text;
        this.gen++;
      }
    });
  });

  savePref() {
    store.set(STORE, JSON.stringify({ banned: this.banned, ebs: this.ebs, info: this.showInfo }));
  }
  get schema() {
    return loadSchema();
  }
  get result() {
    void this.ready;
    const src = this.sql;
    if (!src.trim()) return null;
    try {
      return { F: analyse(src, { ebs: this.ebs, banned: this.banned.split(/\r?\n/).map((s) => s.trim()).filter(Boolean), schema: this.schema }) };
    } catch (e) {
      return { err: "Couldn't read this query: " + e.message };
    }
  }
  get pills() {
    const F = this.result.F, c = { error: 0, warn: 0, info: 0 };
    F.forEach((f) => c[f.sev]++);
    const out = [];
    [['error', 'errors', 'bad'], ['warn', 'warnings', 'warn'], ['info', 'tips', 'info']].forEach(([k, w, cls]) => {
      if (c[k]) out.push({ cls, text: c[k] + ' ' + (c[k] === 1 ? w.replace(/s$/, '') : w) });
    });
    if (!F.length) out.push({ cls: 'ok', text: 'Nothing found' });
    return out;
  }
  get steps() {
    const F = this.result.F, schema = this.schema;
    return STEPS.map((st, n) => {
      const on = !(st[0] === 'schema' && !schema) && !(st[0] === 'ebs' && !this.ebs);
      const mine = F.filter((f) => f.step === st[0]);
      const worst = mine.some((f) => f.sev === 'error') ? 'error' : mine.some((f) => f.sev === 'warn') ? 'warn' : mine.length ? 'info' : 'ok';
      return {
        key: st[0], n: n + 1, name: st[1], cls: on ? worst : 'off', click: on && mine.length > 0,
        mark: !on ? '–' : worst === 'ok' ? '✓' : String(mine.length),
        title: st[2] + (st[0] === 'schema' && !schema ? ' (load a database in Schema Map to turn this on)' : st[0] === 'schema' ? ' · ' + schema.count + ' tables' + (schema.db ? ' in ' + schema.db : '') : ''),
      };
    });
  }
  get finds() {
    const src = this.sql;
    return this.result.F.filter((f) => this.showInfo || f.sev !== 'info').map((f) => {
      const li = lineInfo(src, f.s), line = src.slice(li.ls, li.le), a = f.s - li.ls, b = Math.min(f.e, li.le) - li.ls;
      const st = STEPS.find((x) => x[0] === f.step);
      return { f, step: f.step || '', sev: SEVLABEL[f.sev], cls: SEVCLS[f.sev], line: 'Line ' + li.line, lineNo: li.line, stepName: st ? st[1] : '', pre: line.slice(0, a), mark: line.slice(a, b), post: line.slice(b) };
    });
  }
  get target() {
    if (!this.origin) return null;
    const p = readProjects().projects[this.origin.project], q = p && (p.queries || []).find((x) => x.id === this.origin.query);
    return q ? { p, q } : null;
  }

  setSql = (v) => (this.sql = v);
  setShowInfo = (v) => {
    this.showInfo = v;
    this.savePref();
  };
  setEbs = (v) => {
    this.ebs = v;
    this.savePref();
  };
  setBanned = (v) => {
    this.banned = v;
    this.savePref();
  };
  sample = () => {
    this.sql = SAMPLE;
    this.gen++;
  };
  clear = () => {
    this.sql = '';
    this.gen++;
  };
  handTo(tool, path) {
    const q = this.sql;
    if (q.trim() && window.BITK && window.BITK.give({ tool, files: [{ name: 'query.sql', text: q }], from: this.origin || undefined })) window.open(ROOT + path, '_blank');
  }
  toErd = () => this.handTo('erd', 'tools/query-erd/index.html');
  toFix = () => this.handTo('ebsfix', 'tools/ebs-fixer/');
  toNotes = () => this.handTo('notes', 'tools/sql-notes/');
  jumpStep = (s) => {
    if (s.click) document.querySelector('.ember-tool [data-step="' + s.key + '"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  select = (x) => {
    const ta = document.querySelector('.ember-tool [data-test-sql]');
    if (!ta) return;
    ta.focus();
    ta.setSelectionRange(x.f.s, x.f.e);
    const lh = parseFloat(getComputedStyle(ta).lineHeight) || 19;
    ta.scrollTop = Math.max(0, (x.lineNo - 4) * lh);
    ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  // ---- save to the Project Planner ----
  save(pid, qid, name, desc) {
    const ps = readProjects(), p = ps.projects[pid];
    if (!p) return null;
    p.queries = p.queries || [];
    const now = new Date().toISOString(), text = this.sql;
    let q = qid && p.queries.find((x) => x.id === qid);
    if (q) {
      q.hist = q.hist || [];
      if (q.sql && q.sql !== text) {
        q.hist.push({ at: q.updated || now, sql: q.sql });
        if (q.hist.length > 30) q.hist.splice(0, q.hist.length - 30);
      }
    } else {
      q = { id: uid('q'), db: '', tags: '', desc: '', created: now, hist: [] };
      q.file = slug(name) + '-' + q.id.slice(-4);
      p.queries.push(q);
    }
    q.sql = text;
    if (name) q.name = name;
    if (desc) q.desc = desc;
    q.updated = now;
    p.updated = now;
    return writeProjects(ps) ? { p, q } : null;
  }
  saveBack = () => {
    if (!this.sql.trim() || !this.target) return;
    this.flash = this.save(this.origin.project, this.origin.query) ? 'Saved ✓' : "Couldn't save: browser storage is full";
    setTimeout(() => (this.flash = ''), 1500);
  };
  openDlg = () => {
    if (!this.sql.trim()) return (this.flash = 'Paste a query first.');
    const list = projectList();
    if (!list.length) return (this.flash = 'No projects yet. Create one in the Project Planner first.');
    const ps = readProjects();
    const pid = this.origin && ps.projects[this.origin.project] ? this.origin.project : ps.cur && ps.projects[ps.cur] ? ps.cur : list[0].id;
    this.dlg = { pid, qid: '', name: (this.origin && this.origin.name) || '', desc: '' };
    this.pickProjectId(pid);
  };
  get dlgView() {
    const list = projectList(), d = this.dlg, p = list.find((x) => x.id === d.pid) || list[0], qs = (p && p.queries) || [];
    return {
      projects: list.map((x) => x.name), pi: list.indexOf(p),
      queries: ['A new query'].concat(qs.map((q) => 'Replace: ' + q.name)), qi: d.qid ? qs.findIndex((q) => q.id === d.qid) + 1 : 0,
    };
  }
  pickProjectId(pid) {
    const p = readProjects().projects[pid], qs = (p && p.queries) || [];
    const qid = this.origin && this.origin.project === pid && qs.some((q) => q.id === this.origin.query) ? this.origin.query : '';
    const cur = qs.find((q) => q.id === qid);
    this.dlg = { ...this.dlg, pid, qid, name: cur ? cur.name : this.dlg.name, desc: cur ? cur.desc || '' : this.dlg.desc };
  }
  dlgProject = (i) => this.pickProjectId(projectList()[i].id);
  dlgQuery = (i) => {
    const p = readProjects().projects[this.dlg.pid], q = i ? p.queries[i - 1] : null;
    this.dlg = { ...this.dlg, qid: q ? q.id : '', name: q ? q.name : this.dlg.name, desc: q ? q.desc || '' : this.dlg.desc };
  };
  dlgSet = (k, v) => (this.dlg = { ...this.dlg, [k]: v });
  dlgCancel = () => (this.dlg = null);
  dlgSave = () => {
    const d = this.dlg, r = this.save(d.pid, d.qid, d.name.trim() || 'Untitled query', d.desc.trim());
    this.dlg = null;
    if (r) {
      this.origin = { project: r.p.id, query: r.q.id, name: r.q.name };
      this.flash = 'Saved to ' + r.p.name + ' ✓';
      setTimeout(() => (this.flash = ''), 2000);
    }
  };

  <template>
    <ToolPage @title="SQL Checker" @steps={{8}} {{this.boot}}>
      <:lead>Paste a T-SQL query and it runs through seven steps: structure, names, query shape, logic, performance, your schema and the EBS validator. It catches syntax slips SQL Server would reject, as well as logic bugs that run but give wrong answers. Checks run in your browser as you type.</:lead>
      <:howto>
        <ol>
          <li>Paste a query into the box. Checks run as you type.</li>
          <li><strong>Save to project…</strong> keeps the query in a project in the Project Planner (its SQL tab). If you opened the query from a project, <strong>Save back</strong> updates it there.</li>
          <li>The row of numbered steps shows what was checked: ✓ means that step passed, a number means it found something (click it to jump there).</li>
          <li>Results are <strong>errors</strong> (SQL Server will reject it, or it's almost always wrong), <strong>warnings</strong> (often wrong, check them) and <strong>tips</strong> (performance or style). Switch off <strong>Show tips</strong> to hide tips.</li>
          <li>Load your database in the Schema Map tool to switch on step 6: it then checks that every table and column exists, suggests the right name for typos, and spots text compared with number columns.</li>
          <li>Click a result to highlight that spot in your query. Most results show a suggested fix underneath.</li>
          <li>For EBS Central screens, keep <strong>EBS mode</strong> on. When the validator rejects something new, add it to the list and it will be flagged from then on.</li>
          <li>It checks without connecting to a database, so treat each hit as a question to check rather than a certain bug.</li>
        </ol>
        <p>Click <strong>Load sample</strong> to see each kind of result.</p>
      </:howto>
      <:default>
        <div class="side wide-side rev2">
          <div class="frame">
            <CanonHeading @text="Query" />
            <Remount @key={{this.gen}}><CanonTextArea @value={{this.sql}} @height={{380}} @placeholder="Paste a query here" @onChange={{this.setSql}} data-test-sql /></Remount>
            <div class="acts2 even">
              <CanonButton @text="Load sample" @onClick={{this.sample}} />
              <CanonButton @text="Clear" @onClick={{this.clear}} />
            </div>
          </div>
          <div class="frame">
            <CanonHeading @text="Next steps" />
            {{#if this.target}}<CanonButton @kind="primary" @text={{if this.flash this.flash (concat2 "Save back to " this.target.p.name)}} @onClick={{this.saveBack}} />{{/if}}
            <div class="acts2 even">
              <CanonButton @text="Save to project…" @onClick={{this.openDlg}} />
              <CanonButton @text="Show joins (Query ERD)" @onClick={{this.toErd}} />
              <CanonButton @text="Notes block" @onClick={{this.toNotes}} />
              <CanonButton @text="Fix for EBS" @onClick={{this.toFix}} data-test-fix />
            </div>
            {{#if this.flash}}{{#unless this.target}}<div class="empty-note tint">{{this.flash}}</div>{{/unless}}{{/if}}
            {{#if this.dlg}}
              {{#let this.dlgView as |v|}}
                <div class="dlgbox" data-test-dlg>
                  <CanonHeading @text="Save to a project" />
                  <CanonRows>
                    <CanonRow @title="Project" @form="flush"><CanonMenuCell @items={{v.projects}} @selected={{v.pi}} @label="Project" @onChange={{this.dlgProject}} /></CanonRow>
                    <CanonRow @title="Save as" @form="flush"><CanonMenuCell @items={{v.queries}} @selected={{v.qi}} @label="Save as" @onChange={{this.dlgQuery}} /></CanonRow>
                    <CanonRow @title="Name" @form="flush"><Remount @key={{this.dlg.qid}}><CanonTextCell @value={{this.dlg.name}} @placeholder="e.g. Learners with no attendance" @onChange={{fn this.dlgSet "name"}} /></Remount></CanonRow>
                    <CanonRow @title="Description" @form="flush"><Remount @key={{this.dlg.qid}}><CanonTextCell @value={{this.dlg.desc}} @onChange={{fn this.dlgSet "desc"}} /></Remount></CanonRow>
                  </CanonRows>
                  <div class="acts2 even">
                    <CanonButton @kind="primary" @text="Save" @onClick={{this.dlgSave}} />
                    <CanonButton @text="Cancel" @onClick={{this.dlgCancel}} />
                  </div>
                </div>
              {{/let}}
            {{/if}}
            <CanonHeading @text="Options" />
            <CanonRows>
              <CanonRow @title="Show tips"><CanonSwitch @on={{this.showInfo}} @onChange={{this.setShowInfo}} /></CanonRow>
              <CanonRow @title="EBS mode"><CanonSwitch @on={{this.ebs}} @onChange={{this.setEbs}} /></CanonRow>
              {{#if this.ebs}}
                <CanonRow @title="EBS validator rejects" @detail="One per line, saved in this browser" @form="stacked"><CanonTextArea @value={{this.banned}} @height={{80}} @onChange={{this.setBanned}} /></CanonRow>
              {{/if}}
            </CanonRows>
          </div>
        </div>

        {{#if this.result}}
          {{#if this.result.err}}
            <div class="warn block">{{this.result.err}}</div>
          {{else}}
            <div class="steps block" data-test-steps>
              {{#each this.steps as |s|}}
                <button type="button" class="step {{s.cls}}" title={{s.title}} disabled={{if s.click false true}} {{on "click" (fn this.jumpStep s)}}><span class="n">{{s.n}}</span><span>{{s.name}}</span><span class="mk">{{s.mark}}</span></button>
              {{/each}}
            </div>
            <div class="summary" data-test-summary>{{#each this.pills as |p|}}<span class="badge {{p.cls}}">{{p.text}}</span>{{/each}}</div>
            {{#each this.finds as |x|}}
              {{! template-lint-disable no-invalid-interactive }}
              <div class="frame ex {{x.cls}}b" data-step={{x.step}} data-test-find {{on "click" (fn this.select x)}}>
                <div class="loc"><span><span class="badge {{x.cls}}">{{x.sev}}</span> <span class="muted">{{x.line}}</span> <strong>{{x.f.title}}</strong></span><span class="stepname">{{x.stepName}}</span></div>
                <div class="msg">{{x.f.msg}}</div>
                <div class="code">{{x.pre}}<mark>{{x.mark}}</mark>{{x.post}}</div>
                {{#if x.f.fix}}<pre>{{x.f.fix}}</pre>{{/if}}
              </div>
            {{/each}}
          {{/if}}
        {{/if}}

        <details class="block">
          <summary>What it checks</summary>
          <div class="tablewrap frame">
            <table class="rules">
              <tbody>
                <tr><td>1 Structure</td><td>Unclosed quotes, comments, <code>[</code> and brackets; extra or missing commas; <code>BEGIN</code>/<code>END</code>, <code>CASE</code>/<code>END</code>, <code>TRY</code>/<code>CATCH</code> pairs; <code>GROUP</code>/<code>ORDER</code> without <code>BY</code>; empty <code>IN ()</code>; a condition missing after <code>AND</code>, <code>WHERE</code> or <code>=</code>; common keyword typos; <code>WITH</code> needing a <code>;</code> before it.</td></tr>
                <tr><td>2 Names</td><td>Aliases that don't exist, a table name used after it's been aliased, the same alias twice, undeclared or unused variables (SSRS parameters are recognised), unused CTEs, SELECT aliases used in <code>WHERE</code>/<code>GROUP BY</code>.</td></tr>
                <tr><td>3 Query shape</td><td>Columns missing from <code>GROUP BY</code>, aggregates mixed with plain columns, aggregates or <code>ROW_NUMBER()</code> in <code>WHERE</code>/<code>ON</code>, nested aggregates, <code>JOIN</code> without <code>ON</code>, <code>ON</code> after <code>APPLY</code>/<code>CROSS JOIN</code>, <code>UNION</code> column counts, <code>ORDER BY</code> in subqueries, views or before <code>UNION</code>, unnamed or duplicate columns, <code>INSERT</code> column/value counts, CTE column lists, multi-column subqueries.</td></tr>
                <tr><td>4 Logic</td><td><code>ON</code> conditions that don't mention the joined table, a column compared with itself, <code>x = 1 AND x = 2</code>, <code>= NULL</code>, <code>NOT IN (..., NULL)</code>, <code>NOT IN (SELECT …)</code>, <code>LEFT JOIN</code> tables filtered in <code>WHERE</code>, <code>AND</code>/<code>OR</code> without brackets, <code>EXISTS</code> that never refers to the outer query, integer division, <code>TOP</code> with no <code>ORDER BY</code>, ambiguous date strings, <code>DATEDIFF(YEAR)</code> as an age, <code>UPDATE</code>/<code>DELETE</code> without <code>WHERE</code>, <code>LIKE</code> with no wildcard.</td></tr>
                <tr><td>5 Performance</td><td>Functions on columns in <code>WHERE</code>/<code>ON</code>, leading <code>%</code> in <code>LIKE</code>, <code>SELECT *</code>, <code>DISTINCT</code>, <code>UNION</code> without <code>ALL</code>, <code>NOLOCK</code>, comma joins, <code>BETWEEN</code> with date-only ends.</td></tr>
                <tr><td>6 Schema</td><td>With Schema Map loaded: unknown tables, unknown columns (with a "did you mean"), text compared with number columns and numbers compared with text columns.</td></tr>
                <tr><td>7 EBS</td><td>Anything on your rejects list, e.g. <code>OUTER APPLY</code>, <code>STRING_AGG</code>, with a rewrite that the validator accepts.</td></tr>
              </tbody>
            </table>
          </div>
          <p class="muted">It reads the query the way SQL Server would but without a database connection, so it can miss things and can flag something you meant to do. Treat each hit as a question to check.</p>
        </details>
      </:default>
    </ToolPage>
  </template>
}

function concat2(a, b) {
  return a + b;
}
