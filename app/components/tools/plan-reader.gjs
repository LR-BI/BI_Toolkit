// Query Plan Reader, built from Canon UI kit parts.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { fn } from '@ember/helper';
import { on } from '@ember/modifier';
import { htmlSafe } from '@ember/template';
import { modifier } from 'ember-modifier';
import CanonTextArea from 'delphicanon/components/canon-text-area';
import CanonMenuCell from 'delphicanon/components/canon-menu-cell';
import CanonRows from 'delphicanon/components/canon-rows';
import CanonRow from 'delphicanon/components/canon-row';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonTiles from 'delphicanon/components/canon-tiles';
import CanonButton from 'delphicanon/components/canon-button';
import CanonDropZone from 'delphicanon/components/canon-drop-zone';
import CanonCodeBlock from 'delphicanon/components/canon-code-block';
import { Folder } from 'delphicanon/lib/control-icons';
import ToolPage from '../tool-page';
import { attrs, clean, createIndex, execsOf, findings, fmt, fmtCost, label, objName, parsePlan, SAMPLE } from 'bi-toolkit/lib/plan-reader';
import { decode } from 'bi-toolkit/lib/rdl-inspector';

export default class PlanReader extends Component {
  @tracked plan = null;
  @tracked si = 0;
  @tracked err = '';
  @tracked pasteOpen = false;
  @tracked pasted = '';
  @tracked open = null; // operator id with its details showing

  folder = Folder;

  boot = modifier(() => {
    const hand = window.BITK && window.BITK.take();
    if (hand && hand.tool === 'plan' && hand.files && hand.files[0]) this.show(hand.files[0].text);
  });

  show(text) {
    this.err = '';
    try {
      const p = parsePlan(text);
      let best = 0;
      p.stmts.forEach((s, i) => {
        if (s.cost > p.stmts[best].cost) best = i;
      });
      this.plan = p;
      this.si = best;
      this.open = null;
    } catch (e) {
      this.err = e.message;
      this.plan = null;
    }
  }
  get st() {
    return this.plan && this.plan.stmts[this.si];
  }
  get stmtNames() {
    return this.plan.stmts.map((s, i) => i + 1 + '. ' + (s.type || '') + ' · cost ' + fmtCost(s.cost) + ' · ' + s.text.replace(/\s+/g, ' ').trim().slice(0, 80));
  }
  // findings() also sets flags on the operators, so work it out before the tree
  get F() {
    const st = this.st;
    st.ops.forEach((o) => {
      o.flags = [];
      delete o._spill;
      delete o.estOff;
      delete o.estRatio;
    });
    return findings(st);
  }
  get tiles() {
    const st = this.st, t = [
      { label: 'Plan', value: st.actual ? 'Actual' : 'Estimated only' },
      { label: 'Estimated cost', value: fmtCost(st.cost) },
    ];
    if (st.elapsed !== undefined && st.elapsed !== null) t.push({ label: 'Elapsed / CPU', value: fmt(st.elapsed) + ' / ' + fmt(st.cpu) + ' ms' });
    if (st.dop) t.push({ label: 'Parallel threads', value: String(st.dop) });
    if (st.grant) t.push({ label: 'Memory used / granted', value: fmt(st.used) + ' / ' + fmt(st.grant) + ' KB' });
    return t;
  }
  get finds() {
    return this.F.map((f) => ({ ...f, cls: f.sev === 'warn' ? 'warn' : 'info', label: f.sev === 'warn' ? 'check' : 'note', node: f.op ? 'Node ' + f.op.id + (objName(f.op) ? ' · ' + objName(f.op) : '') : '' }));
  }
  get missing() {
    return this.st.missing.slice().sort((a, b) => (b.impact || 0) - (a.impact || 0)).map(createIndex);
  }
  get tree() {
    void this.F; // flags
    const st = this.st, maxPct = Math.max(...st.ops.map((o) => o.pct).concat([1])), out = [];
    const add = (o) => {
      out.push({
        o, id: o.id, open: this.open === o.id,
        pad: htmlSafe('padding-left:' + (6 + o.depth * 16) + 'px'),
        name: (o.depth ? '└ ' : '') + label(o) + (o.parallel ? ' ∥' : ''),
        obj: objName(o),
        bar: htmlSafe('width:' + Math.max(1, (o.pct / maxPct) * 60) + 'px'),
        pct: Math.round(o.pct) + '%',
        est: fmt(o.estTotal), act: o.actual ? fmt(o.actRows) : '', off: o.estOff, runs: fmt(execsOf(o)),
        flags: o.flags.filter((f, i, a) => a.indexOf(f) === i).slice(0, 3).map((f) => (f.length > 28 ? f.slice(0, 27) + '…' : f)),
        details: this.open === o.id ? this.details(o) : null,
      });
      o.children.forEach(add);
    };
    add(st.root);
    return out;
  }
  details(o) {
    const L = [], row = (k, v) => {
      if (v !== null && v !== undefined && v !== '') L.push({ k, v: String(v) });
    };
    row('Node', o.id);
    row('Operator', label(o));
    if (o.obj) row('Object', [clean(o.obj.db), clean(o.obj.schema), clean(o.obj.table)].filter(Boolean).join('.') + (o.obj.index ? ' · index ' + clean(o.obj.index) : '') + (o.obj.alias ? ' · alias ' + clean(o.obj.alias) : ''));
    row('Own cost', fmtCost(o.own) + ' (' + o.pct.toFixed(1) + '%)');
    row('Subtree cost', fmtCost(o.sub));
    row('Estimated rows', fmt(o.estRows) + ' per run × ' + fmt(o.estExecs) + ' runs = ' + fmt(o.estTotal));
    if (o.actual) {
      row('Actual rows', fmt(o.actRows) + ' over ' + fmt(o.actExecs) + ' runs');
      if (o.actRead !== null) row('Rows read', fmt(o.actRead));
      if (o.logicalReads) row('Logical reads', fmt(o.logicalReads));
    }
    if (o.estRead) row('Estimated rows read', fmt(o.estRead));
    if (o.tableCard) row('Table rows', fmt(o.tableCard));
    if (o.seeks.length) row('Seek', o.seeks.join('  ·  '));
    if (o.preds.length) row('Filter (residual)', o.preds.join('  ·  '));
    if (o.udfs.length) row('Scalar functions', o.udfs.join(', '));
    if (o.remote && o.remote.query) row('Remote query', o.remote.query);
    if (o.out.length) row('Output columns', o.out.join(', '));
    o.warnings.forEach((w) => row('Warning', w.localName + (w.attributes.length ? ' (' + attrs(w) + ')' : '')));
    return L;
  }

  files = (files) => {
    const f = files[0];
    if (f) f.arrayBuffer().then((b) => this.show(decode(b)));
  };
  sample = () => this.show(SAMPLE);
  togglePaste = () => (this.pasteOpen = !this.pasteOpen);
  setPasted = (v) => (this.pasted = v);
  readPasted = () => this.show(this.pasted);
  setStmt = (i) => {
    this.si = i;
    this.open = null;
  };
  toggle = (id) => (this.open = this.open === id ? null : id);
  findClick = (f) => {
    if (f.op) {
      this.open = f.op.id;
      requestAnimationFrame(() => document.getElementById('n' + f.op.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    } else if (f.jump) document.getElementById(f.jump)?.scrollIntoView({ behavior: 'smooth' });
  };

  <template>
    <ToolPage @title="Query Plan Reader" @steps={{5}} {{this.boot}}>
      <:lead>Drop in an execution plan from SSMS to see where the time goes: costly steps, scans, key lookups, bad estimates, row fan-out, spills, per-row functions and missing indexes. Nothing leaves your browser.</:lead>
      <:howto>
        <ol>
          <li>In SSMS press <strong>Ctrl+M</strong> (Include Actual Execution Plan) and run the query. Actual plans are far more useful than estimated ones because they have real row counts.</li>
          <li>In the Execution plan tab, right-click the plan &gt; <strong>Save Execution Plan As…</strong>, then drop the <code>.sqlplan</code> file below. Or choose <em>Show Execution Plan XML…</em> and paste it.</li>
          <li>Work down <strong>What to look at</strong> from the top; the biggest problems come first. Click one to jump to that step in the tree.</li>
          <li>In the <strong>Operator tree</strong>, click any row for its details. Red actual rows mean the estimate was badly wrong there.</li>
          <li>Fix one thing, run again with Ctrl+M, and compare.</li>
        </ol>
        <p>You need SHOWPLAN permission on the database, not server rights. Over a linked server, only a Remote step shows; the other server's work isn't in the plan.</p>
      </:howto>
      <:default>
        <div class="frame">
          <CanonDropZone @prompt="Drop a .sqlplan file here" @icon={{this.folder}} @accept=".sqlplan,.xml,text/xml" @paste={{false}} @onFiles={{this.files}} />
          <div class="acts2 even">
            <CanonButton @text="Try a sample plan" @onClick={{this.sample}} />
            <CanonButton @text={{if this.pasteOpen "Hide paste box" "Paste XML instead"}} @onClick={{this.togglePaste}} />
          </div>
          {{#if this.pasteOpen}}
            <CanonTextArea @value={{this.pasted}} @height={{160}} @placeholder="Paste plan XML (starts with <ShowPlanXML ...)" @onChange={{this.setPasted}} />
            <CanonButton @kind="primary" @text="Read plan" @onClick={{this.readPasted}} />
          {{/if}}
          {{#if this.err}}<div class="warn">{{this.err}}</div>{{/if}}
        </div>

        {{#if this.st}}
          <div class="frame block" data-test-res>
            {{#if (gt2 this.plan.stmts.length)}}
              <CanonRows><CanonRow @title="Statement" @form="flush"><CanonMenuCell @items={{this.stmtNames}} @selected={{this.si}} @label="Statement" @onChange={{this.setStmt}} /></CanonRow></CanonRows>
            {{/if}}
            <CanonTiles @items={{this.tiles}} class="tiles-tone" />
            <details class="block"><summary>Query text</summary><CanonCodeBlock @code={{this.st.text}} @language="sql" @maxHeight={{360}} /></details>
          </div>

          <h2>What to look at</h2>
          {{#unless this.st.actual}}<div class="warn">This is an estimated plan, so there are no real row counts. Run with Ctrl+M (Include Actual Execution Plan) for much better advice.</div>{{/unless}}
          {{#each this.finds as |f|}}
            {{! template-lint-disable no-invalid-interactive }}
            <div class="frame ex {{f.cls}}b" data-test-find {{on "click" (fn this.findClick f)}}>
              <div class="loc"><span><span class="badge {{f.cls}}">{{f.label}}</span> <strong>{{f.title}}</strong></span><span>{{f.node}}</span></div>
              {{#if f.msg}}<div class="msg pre">{{f.msg}}</div>{{/if}}
              {{#if f.fix}}<pre>{{f.fix}}</pre>{{/if}}
            </div>
          {{else}}<div class="empty-note">Nothing stands out.</div>{{/each}}

          {{#if this.missing.length}}
            <h2>Missing index suggestions</h2>
            <div class="empty-note">SQL Server's own suggestions for this query. Check them against existing indexes and other queries before creating anything; they're often close to an index that already exists.</div>
            {{#each this.missing as |m|}}<CanonCodeBlock @code={{m}} @language="sql" />{{/each}}
          {{/if}}

          <h2>Operator tree</h2>
          <div class="empty-note">Cost is SQL Server's estimate, even in an actual plan. Rows are totals across all executions. Click a row for details.</div>
          <div class="tablewrap frame">
            <table class="tree" data-test-tree>
              <thead><tr><th>Operator</th><th>Cost</th><th class="num">Est rows</th><th class="num">Actual rows</th><th class="num">Runs</th><th>Flags</th></tr></thead>
              <tbody>
                {{#each this.tree as |r|}}
                  <tr class="op {{if r.open 'hl'}}" id="n{{r.id}}" {{on "click" (fn this.toggle r.id)}}>
                    <td style={{r.pad}}><div class="opname">{{r.name}}</div>{{#if r.obj}}<div class="obj">{{r.obj}}</div>{{/if}}</td>
                    <td class="nowrap"><span class="costbar" style={{r.bar}}></span>{{r.pct}}</td>
                    <td class="num">{{r.est}}</td>
                    <td class="num {{if r.off 'off'}}">{{r.act}}</td>
                    <td class="num">{{r.runs}}</td>
                    <td>{{#each r.flags as |f|}}<span class="flag">{{f}}</span>{{/each}}</td>
                  </tr>
                  {{#if r.details}}
                    <tr class="det"><td colspan="6"><div class="kvgrid">{{#each r.details as |d|}}<div>{{d.k}}</div><div>{{d.v}}</div>{{/each}}</div></td></tr>
                  {{/if}}
                {{/each}}
              </tbody>
            </table>
          </div>
        {{/if}}
      </:default>
    </ToolPage>
  </template>
}

function gt2(n) {
  return n > 1;
}
