// Ontrack Page Builder, built from Canon UI kit parts.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { fn } from '@ember/helper';
import { modifier } from 'ember-modifier';
import CanonRows from 'delphicanon/components/canon-rows';
import CanonRow from 'delphicanon/components/canon-row';
import CanonSwitch from 'delphicanon/components/canon-switch';
import CanonTextArea from 'delphicanon/components/canon-text-area';
import CanonTextCell from 'delphicanon/components/canon-text-cell';
import CanonMenuCell from 'delphicanon/components/canon-menu-cell';
import CanonSegmented from 'delphicanon/components/canon-segmented';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonButton from 'delphicanon/components/canon-button';
import CanonCodeBlock from 'delphicanon/components/canon-code-block';
import ToolPage from '../tool-page';
import Remount from '../remount';
import { blank, examplePage, makeGen, NOVAL, OPS, TYPES, uid } from 'bi-toolkit/lib/ontrack-builder';
import { loadScript, store } from 'bi-toolkit/lib/site';

const STORE = 'bitk.ontrackpb.v1';
const TABS = [['script', 'Script'], ['lister', 'F12 field lister'], ['ajax', 'F12 save watcher'], ['plan', 'Test plan'], ['gotchas', 'Checklist']];
const DATEFMTS = [['dmy', 'dd/mm/yyyy'], ['iso', 'yyyy-mm-dd'], ['mon', 'dd-Mon-yyyy']];
const CFG_TEXT = [['name', 'Page name', ''], ['dl', 'Main DataLink', 'e.g. PersonDetails'], ['row', 'Row (Data[n])', '0'], ['saveWords', 'Save words (button text)', 'save'], ['saveSel', '…or Save button selector', 'optional, e.g. #btnSave'], ['box', 'Field row selector', 'optional, e.g. .form-group'], ['btnClass', 'Button CSS class', 'e.g. btn btn-primary']];

function loadStore() {
  let st = null;
  try {
    st = JSON.parse(store.get(STORE, 'null'));
  } catch {
    st = null;
  }
  if (!st || !st.pages || !Object.keys(st.pages).length) {
    const p = blank('My first page');
    st = { cur: p.id, pages: { [p.id]: p } };
  }
  if (!st.pages[st.cur]) st.cur = Object.keys(st.pages)[0];
  return st;
}
const download = (name, text, type) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

export default class OntrackBuilder extends Component {
  @tracked st = loadStore();
  @tracked ver = 0; // any edit
  @tracked sver = 0; // structure changed: redraw the editor cells
  @tracked tab = 'script';
  @tracked compact = false;
  @tracked ready = !!window.OTB_RUNTIME;
  @tracked msg = '';

  tabs = TABS.map((t) => t[1]);
  datefmts = DATEFMTS.map((d) => d[1]);
  addTypes = Object.keys(TYPES).map((k) => ({ k, name: TYPES[k].name, tip: TYPES[k].tip }));

  boot = modifier(() => {
    loadScript('tools/ontrack-builder/runtime.js').then(() => (this.ready = true));
    const onStore = (e) => {
      if (e.key === STORE) {
        this.st = loadStore();
        this.sver++;
      }
    };
    window.addEventListener('storage', onStore);
    return () => window.removeEventListener('storage', onStore);
  });

  get page() {
    return this.st.pages[this.st.cur];
  }
  get gen() {
    void this.ver;
    return makeGen(this.page, { compact: this.compact });
  }
  get editKey() {
    return this.st.cur + ':' + this.sver;
  }
  save(structural) {
    this.page.updated = Date.now();
    store.set(STORE, JSON.stringify(this.st));
    this.ver++;
    if (structural) this.sver++;
  }
  get pages() {
    return Object.keys(this.st.pages).map((k) => ({ k, name: this.st.pages[k].cfg.name }));
  }
  get pageIndex() {
    return this.pages.findIndex((p) => p.k === this.st.cur);
  }
  get cfgRows() {
    void this.ver;
    const c = this.page.cfg;
    return CFG_TEXT.map(([k, t, ph]) => ({ k, t, ph, v: c[k] == null ? '' : String(c[k]) }));
  }
  get dateIndex() {
    void this.ver;
    return DATEFMTS.findIndex((d) => d[0] === this.page.cfg.datefmt);
  }
  get fieldList() {
    return this.gen.knownFields();
  }
  get rules() {
    void this.ver;
    const g = this.gen;
    return this.page.rules.map((r, i) => {
      const T = TYPES[r.t];
      return {
        r, i, n: i + 1, name: T.name, on: !r.off, sum: g.describe(r), cond: T.cond,
        controls: T.f.map((f) => {
          const [k, label, kind, opts, wide] = f, v = r[k] == null ? '' : r[k];
          return {
            k, label, kind, wide: wide === 'wide' || kind === 'code',
            isCk: kind === 'ck', isSel: kind === 'sel', isArea: kind === 'code' || kind === 'fields', isText: kind === 'text' || kind === 'field', isField: kind === 'field',
            v, on: !!v, items: opts ? opts.map((o) => o[1]) : null, sel: opts ? Math.max(0, opts.findIndex((o) => o[0] === v)) : 0, opts,
          };
        }),
        anyIdx: r.any ? 1 : 0,
        manyConds: (r.when || []).length > 1,
        noCond: r.t === 'showhide' ? 'add a condition' : 'always (no conditions)',
        conds: (r.when || []).map((c, j) => ({ c, j, opIdx: Math.max(0, OPS.findIndex((o) => o[0] === c.op)), noVal: !!NOVAL[c.op], ph: c.op === 'age' ? '16-18' : c.op === 'in' || c.op === 'notin' ? 'a,b,c' : 'value' })),
      };
    });
  }
  opNames = OPS.map((o) => o[1]);
  get out() {
    void this.ready;
    const g = this.gen;
    if (this.tab === 'script') return this.ready ? g.script() : '// Loading…';
    return this.tab === 'lister' ? g.LISTER : this.tab === 'ajax' ? g.WATCH : this.tab === 'plan' ? g.plan() : g.gotchas();
  }
  get size() {
    return this.tab === 'script' ? Math.round((this.out.length / 1024) * 10) / 10 + ' KB' : '';
  }
  get notes() {
    return this.tab === 'script' ? this.gen.issues().map((x) => ({ cls: x[0] === 'bad' ? 'bad' : '', t: x[1] })) : [];
  }
  get tabIndex() {
    return TABS.findIndex((t) => t[0] === this.tab);
  }

  // page settings
  setCfg = (k, v) => {
    this.page.cfg[k] = k === 'row' ? parseInt(v, 10) || 0 : v;
    this.save(false);
  };
  setDate = (i) => this.setCfg('datefmt', DATEFMTS[i][0]);
  setDebug = (v) => this.setCfg('debug', v);
  pickPage = (i) => {
    this.st.cur = this.pages[i].k;
    this.save(true);
  };
  addPage(p) {
    this.st.pages[p.id] = p;
    this.st.cur = p.id;
    this.save(true);
  }
  newPage = () => {
    const p = blank();
    p.cfg.dl = this.page.cfg.dl;
    this.addPage(p);
  };
  dupPage = () => {
    const p = JSON.parse(JSON.stringify(this.page));
    p.id = uid();
    p.cfg.name += ' (copy)';
    this.addPage(p);
  };
  delPage = () => {
    if (!window.confirm('Delete "' + this.page.cfg.name + '" from this browser?')) return;
    delete this.st.pages[this.st.cur];
    store.set(STORE, JSON.stringify(this.st));
    this.st = loadStore();
    this.save(true);
  };
  example = () => this.addPage(examplePage());
  // rules
  addRule = (t) => {
    const r = { t, ...(TYPES[t].init || {}) };
    if (t === 'showhide') r.when = [{ f: '', op: 'is', v: '' }];
    this.page.rules.push(r);
    this.save(true);
  };
  setRule = (r, k, v) => {
    r[k] = v;
    this.save(false);
  };
  setRuleSel = (r, c, i) => this.setRule(r, c.k, c.opts[i][0]);
  setOn = (r, v) => {
    r.off = !v;
    this.save(false);
  };
  ruleAct = (x, act) => {
    const R = this.page.rules, i = x.i;
    if (act === 'del') R.splice(i, 1);
    else if (act === 'dup') R.splice(i + 1, 0, JSON.parse(JSON.stringify(x.r)));
    else {
      const j = i + (act === 'up' ? -1 : 1);
      if (j < 0 || j >= R.length) return;
      R.splice(j, 0, R.splice(i, 1)[0]);
    }
    this.save(true);
  };
  setAny = (r, i) => this.setRule(r, 'any', i === 1);
  addCond = (r) => {
    r.when = r.when || [];
    r.when.push({ f: '', op: 'is', v: '' });
    this.save(true);
  };
  delCond = (r, j) => {
    r.when.splice(j, 1);
    this.save(true);
  };
  setCond = (c, k, v) => {
    c.c[k] = v;
    this.save(false);
  };
  setCondOp = (c, i) => {
    c.c.op = OPS[i][0];
    this.save(true);
  };
  // output
  setTab = (i) => (this.tab = TABS[i][0]);
  setCompact = (v) => (this.compact = v);
  copy = () => navigator.clipboard && navigator.clipboard.writeText(this.out);
  dl = () => {
    const n = this.gen.slug(this.page.cfg.name), t = this.tab;
    download(t === 'script' ? n + '.html' : t === 'lister' ? 'ontrack-field-lister.js' : t === 'ajax' ? 'ontrack-save-watcher.js' : n + '-' + t + '.txt', this.out);
  };
  exportJson = () => download(this.gen.slug(this.page.cfg.name) + '.ontrack.json', JSON.stringify({ bitkOntrackPage: 1, cfg: this.page.cfg, rules: this.page.rules }, null, 2), 'application/json');
  importJson = () => document.getElementById('otbImport').click();
  imported = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    f.text().then((t) => {
      try {
        const o = JSON.parse(t);
        if (!o.cfg || !Array.isArray(o.rules)) throw new Error('bad');
        this.addPage({ id: uid(), cfg: Object.assign(blank().cfg, o.cfg), rules: o.rules.filter((r) => TYPES[r.t]), updated: Date.now() });
        this.msg = '';
      } catch {
        this.msg = "That file isn't an Ontrack Page Builder export.";
      }
    });
    e.target.value = '';
  };

  <template>
    <ToolPage @title="Ontrack Page Builder" @steps={{6}} {{this.boot}}>
      <:lead>Pick what a Screen Designer page should do: defaults, show/hide, required fields, locks, format checks, grid colours, banners, buttons and after-save steps. It writes one <code>{{"<script>"}}</code> for a CustomHTML control, plus a test plan. No jQuery needed, and it re-runs itself after every ajax refresh.</:lead>
      <:howto>
        <ol>
          <li>On the live screen press <strong>F12</strong>, open <strong>Console</strong>, and paste the <strong>F12 field lister</strong> (tab on the right). It prints every field with its DataLink and copies the names. Paste them into <strong>Fields on this screen</strong>.</li>
          <li>Set the <strong>DataLink</strong> most fields use. For a field from another DataLink, write <code>DataLink.FIELD</code> (e.g. <code>PersonDetails.DATE_OF_BIRTH</code>).</li>
          <li>Add rules. Each can have conditions (<em>when MODE is FT and DATE_OF_BIRTH age at 31 Aug is 16-18</em>). Ages use 31 August of the current academic year, as the ILR does.</li>
          <li>Formulas use <code>{FIELD}</code> for a field's value, plus <code>age()</code>, <code>today()</code>, <code>date()</code>, <code>num()</code>: e.g. <code>num({HOURS_PER_WEEK}) * 36</code>.</li>
          <li>Copy the <strong>Script</strong> into one CustomHTML control on the page (anywhere; banners and buttons placed "at the script" appear where that control is).</li>
          <li>Work through the <strong>Test plan</strong> on the test system, with <strong>Debug</strong> on so F12 shows what each rule did. Switch it off for live.</li>
        </ol>
        <p>Required fields and format checks stop the Save button and show what's wrong. That's a convenience, not security: back it up with a table constraint or workflow check if it really matters.</p>
      </:howto>
      <:default>
        <div class="side wide-side">
          <div>
            <Remount @key={{this.editKey}}>
              <div class="frame">
                <CanonHeading @text="Page" />
                <CanonRows>
                  <CanonRow @title="Saved pages" @detail="In this browser" @form="flush"><CanonMenuCell @items={{this.pagesNames}} @selected={{this.pageIndex}} @label="Saved pages" @onChange={{this.pickPage}} /></CanonRow>
                </CanonRows>
                <div class="acts3">
                  <CanonButton @text="New" @onClick={{this.newPage}} />
                  <CanonButton @text="Copy" @onClick={{this.dupPage}} />
                  <CanonButton @text="Delete" @onClick={{this.delPage}} />
                </div>
                <CanonRows>
                  {{#each this.cfgRows key="k" as |c|}}
                    <CanonRow @title={{c.t}} @form="flush"><CanonTextCell @value={{c.v}} @placeholder={{c.ph}} @onChange={{fn this.setCfg c.k}} /></CanonRow>
                  {{/each}}
                  <CanonRow @title="Date format the screen uses" @form="flush"><CanonSegmented @items={{this.datefmts}} @selected={{this.dateIndex}} @onChange={{this.setDate}} /></CanonRow>
                  <CanonRow @title="Debug" @detail="Log what each rule does to the F12 Console"><CanonSwitch @on={{this.page.cfg.debug}} @onChange={{this.setDebug}} /></CanonRow>
                  <CanonRow @title="Fields on this screen" @detail="Paste from the field lister; one per line" @form="stacked"><CanonTextArea @value={{this.page.cfg.fields}} @height={{100}} @placeholder="DATE_OF_BIRTH&#10;MODE_OF_ATTENDANCE&#10;EMPLOYMENT_STATUS" @onChange={{fn this.setCfg "fields"}} /></CanonRow>
                </CanonRows>
              </div>

              <div class="frame block">
                <CanonHeading @text="Rules" />
                <CanonButton @text="Load example" @onClick={{this.example}} />
                {{#each this.rules key="i" as |x|}}
                  <div class="rule {{unless x.on 'off'}}" data-test-rule>
                    <div class="rulehead">
                      <strong>{{x.n}}. {{x.name}}{{unless x.on " (off)"}}</strong>
                      <CanonSwitch @on={{x.on}} aria-label="Rule {{x.n}} on" @onChange={{fn this.setOn x.r}} />
                      <CanonButton @text="↑" @onClick={{fn this.ruleAct x "up"}} />
                      <CanonButton @text="↓" @onClick={{fn this.ruleAct x "down"}} />
                      <CanonButton @text="Copy" @onClick={{fn this.ruleAct x "dup"}} />
                      <CanonButton @text="Delete" @onClick={{fn this.ruleAct x "del"}} />
                    </div>
                    <div class="empty-note" data-test-sum>{{x.sum}}</div>
                    <CanonRows>
                      {{#each x.controls key="k" as |c|}}
                        {{#if c.isCk}}
                          <CanonRow @title={{c.label}}><CanonSwitch @on={{c.on}} @onChange={{fn this.setRule x.r c.k}} /></CanonRow>
                        {{else if c.isSel}}
                          <CanonRow @title={{c.label}} @form="flush"><CanonMenuCell @items={{c.items}} @selected={{c.sel}} @label={{c.label}} @onChange={{fn this.setRuleSel x.r c}} /></CanonRow>
                        {{else if c.isArea}}
                          <CanonRow @title={{c.label}} @form="stacked"><CanonTextArea @value={{c.v}} @height={{70}} @onChange={{fn this.setRule x.r c.k}} /></CanonRow>
                        {{else}}
                          <CanonRow @title={{c.label}} @form={{if c.wide "stacked" "flush"}}><CanonTextCell @value={{c.v}} list={{if c.isField "otbFields"}} @onChange={{fn this.setRule x.r c.k}} /></CanonRow>
                        {{/if}}
                      {{/each}}
                    </CanonRows>
                    {{#if x.cond}}
                      <div class="conds">
                        <div class="condhead"><strong>When</strong>
                          {{#if x.manyConds}}<CanonSegmented @items={{this.anyAll}} @selected={{x.anyIdx}} @onChange={{fn this.setAny x.r}} />{{/if}}
                          {{#unless x.conds.length}}<span class="muted">{{x.noCond}}</span>{{/unless}}
                          <CanonButton @text="+ condition" @onClick={{fn this.addCond x.r}} />
                        </div>
                        {{#each x.conds key="j" as |c|}}
                          <div class="cond">
                            <CanonTextCell @value={{c.c.f}} @placeholder="FIELD" list="otbFields" @onChange={{fn this.setCond c "f"}} />
                            <CanonMenuCell @items={{this.opNames}} @selected={{c.opIdx}} @label="Test" @onChange={{fn this.setCondOp c}} />
                            <CanonTextCell @value={{c.c.v}} @placeholder={{c.ph}} disabled={{c.noVal}} @onChange={{fn this.setCond c "v"}} />
                            <CanonButton @text="Remove" @onClick={{fn this.delCond x.r c.j}} />
                          </div>
                        {{/each}}
                      </div>
                    {{/if}}
                  </div>
                {{else}}
                  <div class="empty-note">No rules yet. Add one below, or Load example.</div>
                {{/each}}
                <div class="empty-note">Add a rule:</div>
                <div class="addgrid">
                  {{#each this.addTypes as |t|}}
                    <button type="button" class="addbtn" {{onClick (fn this.addRule t.k)}}>{{t.name}}<small>{{t.tip}}</small></button>
                  {{/each}}
                </div>
              </div>
            </Remount>
            <div class="acts2 even block">
              <CanonButton @text="Export page (.json)" @onClick={{this.exportJson}} />
              <CanonButton @text="Import .json" @onClick={{this.importJson}} />
            </div>
            <input type="file" id="otbImport" accept=".json,application/json" hidden {{onChange this.imported}} />
            {{#if this.msg}}<div class="warn">{{this.msg}}</div>{{/if}}
            <datalist id="otbFields">{{#each this.fieldList as |f|}}<option value={{f}}></option>{{/each}}</datalist>
          </div>

          <div class="frame sticky">
            <CanonSegmented @items={{this.tabs}} @selected={{this.tabIndex}} @columns={{3}} @onChange={{this.setTab}} />
            <div class="acts2 even">
              <CanonButton @kind="primary" @text="Copy" @flashesCopied={{true}} @onClick={{this.copy}} />
              <CanonButton @text="Download" @onClick={{this.dl}} />
            </div>
            {{#if (isScript this.tab)}}
              <CanonRows><CanonRow @title="Compact" @detail={{this.size}}><CanonSwitch @on={{this.compact}} @onChange={{this.setCompact}} /></CanonRow></CanonRows>
            {{/if}}
            <CanonCodeBlock @code={{this.out}} @language={{if (isScript this.tab) "html" "text"}} @maxHeight={{900}} data-test-out />
            {{#if this.notes.length}}<ul class="warns plain" data-test-notes>{{#each this.notes as |n|}}<li class={{n.cls}}>{{n.t}}</li>{{/each}}</ul>{{/if}}
          </div>
        </div>
      </:default>
    </ToolPage>
  </template>

  anyAll = ['all of these', 'any of these'];
  get pagesNames() {
    void this.ver;
    return this.pages.map((p) => p.name);
  }
}

import { modifier as mod } from 'ember-modifier';
const onClick = mod((el, [f]) => {
  el.addEventListener('click', f);
  return () => el.removeEventListener('click', f);
});
const onChange = mod((el, [f]) => {
  el.addEventListener('change', f);
  return () => el.removeEventListener('change', f);
});
function isScript(t) {
  return t === 'script';
}
