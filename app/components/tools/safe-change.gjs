// Safe Change Script, built from Canon UI kit parts.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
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
import { bakTable, changeScript, checklist, list, newStamp, setupScript, shortName, undoScript, warnings } from 'bi-toolkit/lib/safe-change';
import { copyText } from 'bi-toolkit/lib/copy';
import { store } from 'bi-toolkit/lib/site';

const PREF = 'bitk.safechange.v1';
const OPS = ['UPDATE', 'DELETE', 'INSERT'];
const TABS = [['run', 'Change script'], ['undo', 'Undo'], ['setup', 'Log table setup'], ['check', 'Checklist']];
const BLANK = { tbl: '', keys: '', set: '', joins: '', where: '', cols: '', src: '', allCols: '', exp: '', reason: '', title: '' };

export default class SafeChange extends Component {
  pref = (() => {
    try {
      return JSON.parse(store.get(PREF, '{}')) || {};
    } catch {
      return {};
    }
  })();
  @tracked op = 'UPDATE';
  @tracked tab = 'run';
  @tracked stamp = newStamp();
  @tracked f = { ...BLANK, db: this.pref.db || '', bak: this.pref.bak || 'dbo.BAK_', log: this.pref.log || 'dbo.BI_CHANGE_LOG', who: this.pref.who || '' };
  @tracked skipEx = true;
  @tracked hdr = true;
  @tracked gen = 0;

  ops = OPS;
  tabs = TABS.map((t) => t[1]);

  get c() {
    const f = this.f;
    return {
      op: this.op, db: f.db.trim(), tbl: f.tbl.trim(), keys: list(f.keys),
      set: f.set.split('\n').map((l) => l.trim().replace(/,$/, '')).filter(Boolean),
      joins: f.joins.trim(), where: f.where.trim().replace(/^WHERE\s+/i, ''), cols: list(f.cols), src: f.src.trim().replace(/;\s*$/, ''),
      skipEx: this.skipEx, allCols: list(f.allCols), exp: String(f.exp).trim() === '' ? null : parseInt(f.exp, 10), reason: f.reason.trim(),
      bak: f.bak.trim() || 'dbo.BAK_', log: f.log.trim() || 'dbo.BI_CHANGE_LOG', title: f.title.trim(), who: f.who.trim() || 'XX', hdr: this.hdr, stamp: this.stamp,
    };
  }
  get warns() {
    return warnings(this.c).map(([k, t]) => ({ bad: k === 'bad', t }));
  }
  get out() {
    const c = this.c;
    return this.tab === 'run' ? changeScript(c) : this.tab === 'undo' ? undoScript(c) : this.tab === 'setup' ? setupScript(c) : checklist(c);
  }
  get bakName() {
    return this.tab === 'setup' || this.tab === 'check' ? '' : 'Backup table: ' + bakTable(this.c);
  }
  get isUpdate() {
    return this.op === 'UPDATE';
  }
  get isInsert() {
    return this.op === 'INSERT';
  }
  get isDelete() {
    return this.op === 'DELETE';
  }
  get opIndex() {
    return OPS.indexOf(this.op);
  }
  get tabIndex() {
    return TABS.findIndex((t) => t[0] === this.tab);
  }

  set = (k, v) => {
    this.f = { ...this.f, [k]: v };
    if (['bak', 'log', 'who', 'db'].includes(k)) store.set(PREF, JSON.stringify({ bak: this.f.bak, log: this.f.log, who: this.f.who, db: this.f.db }));
  };
  setDb = (v) => this.set('db', v);
  setTbl = (v) => this.set('tbl', v);
  setKeys = (v) => this.set('keys', v);
  setSet = (v) => this.set('set', v);
  setJoins = (v) => this.set('joins', v);
  setWhere = (v) => this.set('where', v);
  setCols = (v) => this.set('cols', v);
  setSrc = (v) => this.set('src', v);
  setAllCols = (v) => this.set('allCols', v);
  setExp = (v) => this.set('exp', v);
  setReason = (v) => this.set('reason', v);
  setBak = (v) => this.set('bak', v);
  setLog = (v) => this.set('log', v);
  setTitle = (v) => this.set('title', v);
  setWho = (v) => this.set('who', v);
  setSkipEx = (v) => (this.skipEx = v);
  setHdr = (v) => (this.hdr = v);
  setOp = (i) => (this.op = OPS[i]);
  setTab = (i) => (this.tab = TABS[i][0]);
  example = () => {
    this.op = 'INSERT';
    this.f = {
      ...this.f, db: 'EBS_DEMO', tbl: 'dbo.ROLES', keys: 'GROUP_ID, ROLE_ID', cols: 'GROUP_ID, ROLE_ID', exp: '',
      src: '-- every role a template user has, given to group 500 instead\nSELECT DISTINCT 500 AS GROUP_ID, r.ROLE_ID\nFROM dbo.ROLES r\nWHERE r.PERSON_CODE = 900001   -- template user (example)',
      reason: 'Move a template user\'s roles to group 500 (example)', title: 'Template roles to group 500',
    };
    this.skipEx = true;
    this.stamp = newStamp();
    this.gen++;
  };
  reset = () => {
    this.f = { ...this.f, ...BLANK };
    this.op = 'UPDATE';
    this.stamp = newStamp();
    this.gen++;
  };
  copy = () => copyText(this.out);
  download = () => {
    const c = this.c, tab = this.tab, a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([this.out], { type: 'text/plain' }));
    a.download = (tab === 'setup' ? 'setup-' + shortName(c.log) : (tab === 'undo' ? 'UNDO-' : '') + c.op + '-' + shortName(c.tbl || 'table') + '-' + c.stamp) + (tab === 'check' ? '.txt' : '.sql');
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  <template>
    <ToolPage @title="Safe Change Script" @steps={{6}}>
      <:lead>Builds a script for changing live data safely: preview the rows, back them up to a <code>BAK_</code> table, make the change inside a transaction, check the row count, and log the run. It's a <strong>dry run until you set <code>@Commit = 1</code></strong>. You also get an undo script.</:lead>
      <:howto>
        <ol>
          <li>Pick <strong>UPDATE</strong>, <strong>DELETE</strong> or <strong>INSERT</strong>, the table, and the <strong>key columns</strong> that identify a row (e.g. <code>PERSON_CODE, ROLE_ID</code>). The target table is always aliased <code>t</code>.</li>
          <li>Say which rows (<code>WHERE</code>, plus any joins) and what changes. For INSERT, write a SELECT that returns the new rows.</li>
          <li>Run the script's preview first (select it in SSMS and press F5 on just that part), count the rows, and put that number in <strong>Expected rows</strong>.</li>
          <li>Run the whole script: it's a <strong>dry run</strong>. It does everything, checks the count, then rolls back and prints what would have happened.</li>
          <li>Happy? Change <code>@Commit</code> to 1 and run again. The backup table and the <strong>Undo</strong> script let you put it back.</li>
          <li>First time only: run <strong>Log table setup</strong> once to create the log table.</li>
        </ol>
      </:howto>
      <:default>
        <div class="side wide-side">
          <div>
            <Remount @key={{this.gen}}>
              <div class="frame">
                <CanonSegmented @items={{this.ops}} @selected={{this.opIndex}} @onChange={{this.setOp}} data-test-ops />
                <CanonRows>
                  <CanonRow @title="Database" @detail="Optional" @form="flush"><CanonTextCell @value={{this.f.db}} @placeholder="e.g. EBS_DEMO" @onChange={{this.setDb}} /></CanonRow>
                  <CanonRow @title="Table" @form="flush"><CanonTextCell @value={{this.f.tbl}} @placeholder="dbo.ROLES" @onChange={{this.setTbl}} data-test-tbl /></CanonRow>
                  <CanonRow @title="Key columns" @detail="Identify one row" @form="flush"><CanonTextCell @value={{this.f.keys}} @placeholder="ID  or  PERSON_CODE, ROLE_ID" @onChange={{this.setKeys}} data-test-keys /></CanonRow>
                </CanonRows>
              </div>
              {{#if this.isUpdate}}
                <div class="frame block">
                  <CanonHeading @text="Change: one COLUMN = new value per line" />
                  <CanonTextArea @value={{this.f.set}} @height={{80}} @placeholder="GROUP_ID = 500&#10;UPDATED_DATE = GETDATE()" @onChange={{this.setSet}} data-test-set />
                </div>
              {{/if}}
              {{#unless this.isInsert}}
                <div class="frame block">
                  <CanonHeading @text="Joins (optional; the table is t)" />
                  <CanonTextArea @value={{this.f.joins}} @height={{64}} @placeholder="INNER JOIN dbo.PEOPLE p ON p.PERSON_CODE = t.PERSON_CODE" @onChange={{this.setJoins}} />
                  <CanonHeading @text="Which rows: WHERE …" />
                  <CanonTextArea @value={{this.f.where}} @height={{64}} @placeholder="t.ROLE_ID = 42 AND p.AVAILABILITY_CODE = 'U'" @onChange={{this.setWhere}} data-test-where />
                </div>
              {{/unless}}
              {{#if this.isInsert}}
                <div class="frame block">
                  <CanonRows>
                    <CanonRow @title="Columns to insert" @form="flush"><CanonTextCell @value={{this.f.cols}} @placeholder="GROUP_ID, ROLE_ID" @onChange={{this.setCols}} /></CanonRow>
                  </CanonRows>
                  <CanonHeading @text="New rows: a SELECT returning those columns, in that order" />
                  <CanonTextArea @value={{this.f.src}} @height={{120}} @placeholder="SELECT 500 AS GROUP_ID, r.ROLE_ID&#10;FROM dbo.ROLES r&#10;WHERE r.PERSON_CODE = 12345" @onChange={{this.setSrc}} />
                  <CanonRows><CanonRow @title="Skip rows that already exist" @detail="Matching the key columns"><CanonSwitch @on={{this.skipEx}} @onChange={{this.setSkipEx}} /></CanonRow></CanonRows>
                </div>
              {{/if}}
              {{#if this.isDelete}}
                <div class="frame block">
                  <CanonRows>
                    <CanonRow @title="All the table's columns" @detail="Optional; makes the undo exact" @form="stacked"><CanonTextCell @value={{this.f.allCols}} @placeholder="leave blank to undo with SELECT *" @onChange={{this.setAllCols}} /></CanonRow>
                  </CanonRows>
                </div>
              {{/if}}
              <div class="frame block">
                <CanonRows>
                  <CanonRow @title="Expected rows" @detail="From the preview" @form="flush"><CanonTextCell @value={{this.f.exp}} @placeholder="e.g. 42" @onChange={{this.setExp}} data-test-exp /></CanonRow>
                  <CanonRow @title="Reason / ticket" @form="stacked"><CanonTextCell @value={{this.f.reason}} @placeholder="e.g. Ticket 1234: tidy group roles" @onChange={{this.setReason}} /></CanonRow>
                </CanonRows>
              </div>
              <details class="block">
                <summary>Backup, log and header</summary>
                <div class="frame">
                  <CanonRows>
                    <CanonRow @title="Backup schema / prefix" @form="flush"><CanonTextCell @value={{this.f.bak}} @onChange={{this.setBak}} /></CanonRow>
                    <CanonRow @title="Log table" @form="flush"><CanonTextCell @value={{this.f.log}} @onChange={{this.setLog}} /></CanonRow>
                    <CanonRow @title="Title for notes block" @form="flush"><CanonTextCell @value={{this.f.title}} @placeholder="e.g. Template roles to group 500" @onChange={{this.setTitle}} /></CanonRow>
                    <CanonRow @title="Initials" @form="flush"><CanonTextCell @value={{this.f.who}} @placeholder="e.g. AB" @onChange={{this.setWho}} /></CanonRow>
                    <CanonRow @title="Add a notes block at the top"><CanonSwitch @on={{this.hdr}} @onChange={{this.setHdr}} /></CanonRow>
                  </CanonRows>
                </div>
              </details>
            </Remount>
            {{#if this.warns.length}}
              <ul class="warns" data-test-warns>{{#each this.warns as |w|}}<li class={{if w.bad "bad"}}>{{w.t}}</li>{{/each}}</ul>
            {{/if}}
            <div class="acts2 even block">
              <CanonButton @text="Load example (roles to a group)" @onClick={{this.example}} />
              <CanonButton @text="Start again" @onClick={{this.reset}} />
            </div>
          </div>
          <div class="frame sticky">
            <CanonSegmented @items={{this.tabs}} @selected={{this.tabIndex}} @onChange={{this.setTab}} />
            <div class="acts2 even">
              <CanonButton @kind="primary" @text="Copy" @flashesCopied={{true}} @onClick={{this.copy}} />
              <CanonButton @text="Download .sql" @onClick={{this.download}} />
            </div>
            {{#if this.bakName}}<div class="empty-note mono" data-test-bak>{{this.bakName}}</div>{{/if}}
            <CanonCodeBlock @code={{this.out}} @language="sql" @maxHeight={{1100}} data-test-out />
          </div>
        </div>
      </:default>
    </ToolPage>
  </template>
}
