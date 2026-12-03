// SQL Notes Block, built from Canon UI kit parts.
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
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonButton from 'delphicanon/components/canon-button';
import CanonCodeBlock from 'delphicanon/components/canon-code-block';
import ToolPage from '../tool-page';
import Remount from '../remount';
import { analyse, build, EX1, EX2, fmtToday, readBlock } from 'bi-toolkit/lib/sql-notes';
import { findQuery, saveQuery } from 'bi-toolkit/lib/planner-store';
import { copyText } from 'bi-toolkit/lib/copy';
import { ROOT, store } from 'bi-toolkit/lib/site';

const PREF = 'bitk.sqlnotes.v1';
const DFMTS = ['dd/mm/yy', 'dd/mm/yyyy', 'yyyy-mm-dd'];
const lines = (s) => String(s || '').split('\n');

export default class SqlNotes extends Component {
  pref = (() => {
    try {
      return JSON.parse(store.get(PREF, '{}')) || {};
    } catch {
      return {};
    }
  })();
  @tracked sql = '';
  @tracked gen = 0;
  @tracked titleTyped = null; // null = take it from the block
  @tracked notesTyped = null;
  @tracked histTyped = null;
  @tracked who = this.pref.who || '';
  @tracked dfmt = this.pref.dfmt || 'dd/mm/yy';
  @tracked date = fmtToday(this.pref.dfmt || 'dd/mm/yy');
  @tracked width = this.pref.width || '150';
  @tracked indent = this.pref.indent || '52';
  @tracked entry = '';
  @tracked logOn = {};
  @tracked noteOn = {};
  @tracked blockOnly = false;
  @tracked origin = null;
  @tracked saved = '';

  dfmts = DFMTS;

  boot = modifier(() => {
    const hand = window.BITK && window.BITK.take();
    if (hand && (hand.tool === 'notes' || hand.tool === 'sql') && hand.files && hand.files[0]) {
      this.origin = hand.from && hand.from.project ? hand.from : null;
      const text = hand.files[0].text;
      this.loadSql(text);
      if (this.origin && this.origin.name && !readBlock(text)) this.titleTyped = this.origin.name;
    }
  });

  get existing() {
    return readBlock(this.sql);
  }
  get analysis() {
    const ex = this.existing;
    return analyse(ex ? ex.rest : this.sql);
  }
  get title() {
    return this.titleTyped !== null ? this.titleTyped : this.existing ? this.existing.title : '';
  }
  get histText() {
    return this.histTyped !== null ? this.histTyped : this.existing ? this.existing.log.join('\n') : '';
  }
  get notesText() {
    return this.notesTyped !== null ? this.notesTyped : this.existing ? this.existing.notes.join('\n') : '';
  }
  get found() {
    const ex = this.existing;
    if (!ex) return '';
    return 'Found an existing notes block' + (ex.title ? ' (' + ex.title + ')' : '') + ': ' + ex.log.length + ' history line' + (ex.log.length === 1 ? '' : 's') + ', ' + ex.notes.length + ' note' + (ex.notes.length === 1 ? '' : 's') + '. Your new entry is added to its history.';
  }
  get logS() {
    const ex = this.existing;
    let s = this.analysis.log.filter((x) => !ex || !ex.log.some((l) => l.includes(x.t)));
    if (ex && ex.log.length) s = s.filter((x) => !/^Created\./.test(x.t));
    return s.map((x, i) => ({ ...x, i, on: !!this.logOn[x.t] }));
  }
  get noteS() {
    const cur = this.notesText;
    return this.analysis.notes.filter((x) => !cur.includes(x.t)).map((x, i) => ({ ...x, i, on: !!this.noteOn[x.t] }));
  }
  get out() {
    const add = [];
    if (this.entry.trim()) add.push(this.entry.trim());
    this.logS.filter((x) => x.on).forEach((x) => add.push(x.t));
    const notes = lines(this.notesText).map((l) => l.replace(/\s+$/, '')).filter((l) => l.trim());
    this.noteS.filter((x) => x.on).forEach((x) => notes.push(x.t));
    return build({
      sql: this.sql, existing: this.existing, title: this.title, who: this.who, date: this.date,
      hist: lines(this.histText).map((l) => l.trim()).filter(Boolean), add, notes,
      width: this.width, indent: this.indent, blockOnly: this.blockOnly,
    });
  }
  get entryHint() {
    return this.existing ? 'What changed today?' : 'e.g. Created. One row per learner aim on the listed Z-code aims';
  }
  get dfmtIndex() {
    return DFMTS.indexOf(this.dfmt);
  }
  get target() {
    return this.origin ? findQuery(this.origin) : null;
  }
  get backLabel() {
    return this.saved || (this.target ? 'Save back to ' + this.target.p.name : '');
  }

  savePref() {
    store.set(PREF, JSON.stringify({ who: this.who.trim(), width: String(this.width).trim(), indent: String(this.indent).trim(), dfmt: this.dfmt }));
  }
  loadSql(text) {
    this.sql = text;
    this.histTyped = null;
    this.logOn = {};
    this.noteOn = {};
    this.gen++;
  }
  setSql = (v) => {
    this.sql = v;
    this.histTyped = null;
    this.gen++;
  };
  setTitle = (v) => (this.titleTyped = v);
  setWho = (v) => { this.who = v; this.savePref(); };
  setDate = (v) => (this.date = v);
  setEntry = (v) => (this.entry = v);
  setHist = (v) => (this.histTyped = v);
  setNotes = (v) => (this.notesTyped = v);
  setWidth = (v) => { this.width = v; this.savePref(); };
  setIndent = (v) => { this.indent = v; this.savePref(); };
  setDfmt = (i) => {
    this.dfmt = DFMTS[i];
    this.date = fmtToday(this.dfmt);
    this.savePref();
  };
  setBlockOnly = (v) => (this.blockOnly = v);
  tickLog = (t, v) => (this.logOn = { ...this.logOn, [t]: v });
  tickNote = (t, v) => (this.noteOn = { ...this.noteOn, [t]: v });
  tickAll = () => {
    const o = {};
    this.logS.forEach((x) => (o[x.t] = true));
    this.logOn = o;
  };
  example(sql, title, entry) {
    this.titleTyped = title || null;
    this.notesTyped = null;
    this.entry = entry;
    this.loadSql(sql);
  }
  ex1 = () => this.example(EX1, 'BI_DemoAttendanceByCourse', 'Created. One row per learner per course with session and present counts for @CALOCC / @DEPT');
  ex2 = () => this.example(EX2, '', 'Added VERIFIERS join so the special arrangement shows on the clash list');
  copy = () => copyText(this.out);
  download = () => {
    const t = (this.title.trim() || 'query').replace(/[\\/:*?"<>|]+/g, '-');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([this.out], { type: 'text/plain' }));
    a.download = t + '.sql';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  toChecker = () => {
    const t = this.blockOnly ? this.sql : this.out;
    if (t.trim() && window.BITK && window.BITK.give({ tool: 'sql', files: [{ name: 'query.sql', text: t }], from: this.origin || undefined }))
      window.open(ROOT + 'tools/sql-checker/index.html', '_blank');
  };
  saveBack = () => {
    if (this.blockOnly) {
      this.saved = "Switch off 'Block only' first";
      setTimeout(() => (this.saved = ''), 2000);
      return;
    }
    const text = this.out, desc = this.existing === null && this.entry.trim() ? this.entry.trim().replace(/^Created\.\s*/, '') : '';
    if (!saveQuery(this.origin, text, desc)) {
      this.saved = "Couldn't save: browser storage is full";
      return;
    }
    this.entry = '';
    this.loadSql(text);
    this.saved = 'Saved ✓';
    setTimeout(() => (this.saved = ''), 1500);
  };

  <template>
    <ToolPage @title="SQL Notes Block" @steps={{6}} {{this.boot}}>
      <:lead>Adds the standard notes block to the top of a query: title, a dated change log (<code>LR - … | dd/mm/yy</code>) and open notes. It suggests lines from the SQL itself, and if the query already has a block it adds to that block's history instead of starting again.</:lead>
      <:howto>
        <ol>
          <li>Not sure what it does? Try <strong>Example: new query</strong> or <strong>Example: update a block</strong> (made-up queries, no real data).</li>
          <li>Paste the query on the left (or open it here from the SQL Checker or a project's SQL tab).</li>
          <li>Give it a <strong>title</strong> (the report or dataset name). If the query already has a block, the title, history and notes are read from it.</li>
          <li>Write what changed in <strong>New entry</strong>, or switch on suggested lines. Suggestions are drafts worked out from the SQL; edit them so they say what matters.</li>
          <li>Add any <strong>notes</strong>: reminders and open questions, e.g. "Remove DECLARE when used in SSRS dataset".</li>
          <li>Copy the result, download it, or <strong>Save back</strong> to the project it came from. Initials, date format, width and indent are remembered.</li>
        </ol>
      </:howto>
      <:default>
        <div class="two">
          <div>
            <div class="frame">
              <CanonHeading @text="Query" />
              <Remount @key={{this.gen}}><CanonTextArea @value={{this.sql}} @height={{300}} @placeholder="--DECLARE @CALOCC nvarchar(2) = '27';&#10;&#10;SELECT ..." @onChange={{this.setSql}} data-test-sql /></Remount>
              <div class="acts2 even">
                <CanonButton @text="Example: new query" @onClick={{this.ex1}} />
                <CanonButton @text="Example: update a block" @onClick={{this.ex2}} />
              </div>
              {{#if this.found}}<div class="empty-note tint" data-test-found>{{this.found}}</div>{{/if}}
              <CanonRows>
                <CanonRow @title="Title" @detail="Report / dataset name" @form="flush"><Remount @key={{this.gen}}><CanonTextCell @value={{this.title}} @placeholder="BI_ReportName" @onChange={{this.setTitle}} data-test-title /></Remount></CanonRow>
                <CanonRow @title="Initials" @form="flush"><CanonTextCell @value={{this.who}} @placeholder="e.g. AB" @onChange={{this.setWho}} /></CanonRow>
                <CanonRow @title="Date" @form="flush"><CanonTextCell @value={{this.date}} @onChange={{this.setDate}} /></CanonRow>
                <CanonRow @title="New entry for the change log" @form="stacked"><Remount @key={{this.gen}}><CanonTextCell @value={{this.entry}} @placeholder={{this.entryHint}} @onChange={{this.setEntry}} data-test-entry /></Remount></CanonRow>
              </CanonRows>
            </div>

            {{#if this.existing.log.length}}
              <div class="frame block">
                <CanonHeading @text="Existing history (edit if needed)" />
                <Remount @key={{this.gen}}><CanonTextArea @value={{this.histText}} @height={{90}} aria-label="Existing history" @onChange={{this.setHist}} /></Remount>
              </div>
            {{/if}}

            <div class="frame block">
              <CanonHeading @text="Suggested change-log lines" />
              {{#if this.logS.length}}
                <CanonRows>
                  {{#each this.logS as |s|}}
                    <CanonRow @title={{s.t}} @detail={{s.why}}><CanonSwitch @on={{s.on}} @onChange={{fn this.tickLog s.t}} /></CanonRow>
                  {{/each}}
                </CanonRows>
                <CanonButton @text="Switch all on" @onClick={{this.tickAll}} />
              {{else}}<div class="empty-note">Nothing to suggest.</div>{{/if}}
            </div>

            <div class="frame block">
              <CanonHeading @text="Notes / open questions (one per line)" />
              <Remount @key={{this.gen}}><CanonTextArea @value={{this.notesText}} @height={{90}} @onChange={{this.setNotes}} /></Remount>
              {{#if this.noteS.length}}
                <CanonRows>
                  {{#each this.noteS as |s|}}
                    <CanonRow @title={{s.t}} @detail={{s.why}}><CanonSwitch @on={{s.on}} @onChange={{fn this.tickNote s.t}} /></CanonRow>
                  {{/each}}
                </CanonRows>
              {{/if}}
            </div>

            <details class="block">
              <summary>Layout</summary>
              <div class="frame">
                <CanonRows>
                  <CanonRow @title="Line width" @form="flush"><CanonTextCell @value={{this.width}} @onChange={{this.setWidth}} /></CanonRow>
                  <CanonRow @title="Title indent" @form="flush"><CanonTextCell @value={{this.indent}} @onChange={{this.setIndent}} /></CanonRow>
                  <CanonRow @title="Date format" @form="flush"><CanonMenuCell @items={{this.dfmts}} @selected={{this.dfmtIndex}} @label="Date format" @onChange={{this.setDfmt}} /></CanonRow>
                </CanonRows>
              </div>
            </details>
          </div>

          <div class="frame sticky">
            <CanonHeading @text="Query with notes block" />
            <div class="acts2 even">
              <CanonButton @kind="primary" @text="Copy" @flashesCopied={{true}} @onClick={{this.copy}} />
              <CanonButton @text="Download .sql" @onClick={{this.download}} />
            </div>
            <div class="acts2 even">
              <CanonButton @text="Check in SQL Checker" @onClick={{this.toChecker}} />
              {{#if this.backLabel}}<CanonButton @text={{this.backLabel}} @onClick={{this.saveBack}} />{{/if}}
            </div>
            <CanonRows><CanonRow @title="Block only"><CanonSwitch @on={{this.blockOnly}} @onChange={{this.setBlockOnly}} /></CanonRow></CanonRows>
            <CanonCodeBlock @code={{this.out}} @language="sql" @maxHeight={{900}} data-test-out />
          </div>
        </div>
      </:default>
    </ToolPage>
  </template>
}
