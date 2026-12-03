// EBS Validator Fixer, built from Canon UI kit parts. The rewriting itself is in
// public/tools/ebs-fixer/fixer.js (window.EBSFix).
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { concat, fn } from '@ember/helper';
import { modifier } from 'ember-modifier';
import CanonRows from 'delphicanon/components/canon-rows';
import CanonRow from 'delphicanon/components/canon-row';
import CanonTextArea from 'delphicanon/components/canon-text-area';
import CanonSegmented from 'delphicanon/components/canon-segmented';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonButton from 'delphicanon/components/canon-button';
import CanonCodeBlock from 'delphicanon/components/canon-code-block';
import ToolPage from '../tool-page';
import Remount from '../remount';
import { findQuery, saveQuery } from 'bi-toolkit/lib/planner-store';
import { copyText } from 'bi-toolkit/lib/copy';
import { loadScript, ROOT } from 'bi-toolkit/lib/site';

const SAMPLE = [
  "--DECLARE @CALOCC nvarchar(2) = '27';",
  '',
  'SELECT p.PERSON_CODE,',
  '       p.SURNAME,',
  '       iv.INTERVIEW_DATE,',
  '       iv.OUTCOME,',
  '       ex.EXAM_COUNT,',
  "       (SELECT STRING_AGG(ee.EXAM_CODE, ', ') WITHIN GROUP (ORDER BY ee.EXAM_CODE)",
  '          FROM EXAM_ENTRIES ee WHERE ee.PERSON_CODE = p.PERSON_CODE) AS EXAM_CODES',
  'FROM PEOPLE p',
  'INNER JOIN PEOPLE_UNITS pu ON pu.PERSON_CODE = p.PERSON_CODE',
  'OUTER APPLY (SELECT TOP 1 i.INTERVIEW_DATE, i.OUTCOME',
  '             FROM INTERVIEWS i',
  "             WHERE i.PERSON_CODE = p.PERSON_CODE AND i.CANCELLED = 'N'",
  '             ORDER BY i.INTERVIEW_DATE DESC) iv',
  'CROSS APPLY (SELECT COUNT(*) AS EXAM_COUNT FROM EXAM_ENTRIES e2 WHERE e2.PERSON_CODE = p.PERSON_CODE) ex',
  "WHERE pu.CALOCC_OCCURRENCE_CODE LIKE '%' + @CALOCC",
  'ORDER BY p.SURNAME;',
].join('\n');
const METHODS = ['Scalar subqueries', 'Join'];

export default class EbsFixer extends Component {
  @tracked ready = !!window.EBSFix;
  @tracked sql = '';
  @tracked methods = {};
  @tracked gen = 0;
  @tracked origin = null;
  @tracked saved = '';

  methodNames = METHODS;
  diffHref = ROOT + 'tools/result-diff/';

  boot = modifier(() => {
    loadScript('tools/ebs-fixer/fixer.js').then(() => {
      this.ready = true;
      const hand = window.BITK && window.BITK.take();
      if (hand && (hand.tool === 'ebsfix' || hand.tool === 'sql') && hand.files && hand.files[0]) {
        this.origin = hand.from && hand.from.project ? hand.from : null;
        this.sql = hand.files[0].text;
        this.gen++;
      }
    });
  });

  get found() {
    if (!this.ready || !this.sql.trim()) return [];
    return window.EBSFix.analyse(this.sql).map((f) => ({
      ...f,
      choose: f.kind === 'apply' && f.fixable,
      note: f.kind === 'apply' ? (f.fixable ? '' : 'Applies a function: rewrite by hand') : '→ STUFF(… FOR XML PATH)',
      sel: this.methods[f.id] === 'join' ? 1 : 0,
    }));
  }
  get result() {
    if (!this.ready || !this.sql.trim()) return { sql: '', changes: [], problems: [] };
    return window.EBSFix.fix(this.sql, { methods: this.methods });
  }
  get target() {
    return this.origin ? findQuery(this.origin) : null;
  }
  get backLabel() {
    return this.saved || (this.target ? 'Save back to ' + this.target.p.name : '');
  }

  setSql = (v) => (this.sql = v);
  setMethod = (id, i) => (this.methods = { ...this.methods, [id]: i === 1 ? 'join' : 'scalar' });
  sample = () => {
    this.sql = SAMPLE;
    this.methods = {};
    this.gen++;
  };
  clear = () => {
    this.sql = '';
    this.methods = {};
    this.gen++;
  };
  copy = () => copyText(this.result.sql);
  download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([this.result.sql], { type: 'text/plain' }));
    a.download = 'query-ebs.sql';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  toChecker = () => {
    const v = this.result.sql;
    if (v.trim() && window.BITK && window.BITK.give({ tool: 'sql', files: [{ name: 'query.sql', text: v }], from: this.origin || undefined }))
      window.open(ROOT + 'tools/sql-checker/index.html', '_blank');
  };
  saveBack = () => {
    this.saved = saveQuery(this.origin, this.result.sql, '') ? 'Saved ✓' : "Couldn't save: browser storage is full";
    setTimeout(() => (this.saved = ''), 1500);
  };

  <template>
    <ToolPage @title="EBS Validator Fixer" @steps={{4}} {{this.boot}}>
      <:lead>Rewrites what EBS Central's query validator rejects, so a query can go into a configurable screen: <code>OUTER APPLY</code> / <code>CROSS APPLY</code> and <code>STRING_AGG</code>. The rewritten query returns the same columns, with the same names.</:lead>
      <:howto>
        <ol>
          <li>Paste the query on the left, or use <strong>Fix for EBS</strong> in the SQL Checker or a project's SQL tab.</li>
          <li>Each APPLY is listed with a method:
            <ul>
              <li><strong>Scalar subqueries</strong> (default): each column becomes <code>(SELECT TOP 1 col FROM … WHERE …)</code>. Simple and closest to the original; a CROSS APPLY also gets an <code>EXISTS</code> so rows without a match still drop out.</li>
              <li><strong>Join</strong>: the APPLY becomes a <code>LEFT</code>/<code>INNER JOIN</code> to a derived table, using <code>ROW_NUMBER()</code> to pick the TOP row. Faster when the APPLY returns several columns or the result is large.</li>
            </ul>
            An APPLY that can return several rows (no TOP 1) always uses the join method.</li>
          <li><code>STRING_AGG(x, ', ')</code> becomes <code>STUFF((SELECT ', ' + x … FOR XML PATH(''), TYPE).value(…), 1, 2, '')</code>, which works on any SQL Server version and handles <code>&amp;</code> and <code>&lt;</code> correctly.</li>
          <li>Read the notes under the result, then <strong>Check in SQL Checker</strong>. Before going live, run both versions and compare them in <a href={{this.diffHref}}>Result Set Diff</a>.</li>
        </ol>
      </:howto>
      <:default>
        <div class="two">
          <div>
            <div class="frame">
              <CanonHeading @text="Query" />
              <Remount @key={{this.gen}}><CanonTextArea @value={{this.sql}} @height={{420}} @placeholder="Paste a query that uses OUTER APPLY, CROSS APPLY or STRING_AGG" @onChange={{this.setSql}} data-test-sql /></Remount>
              <div class="acts2 even">
                <CanonButton @text="Load example" @onClick={{this.sample}} />
                <CanonButton @text="Clear" @onClick={{this.clear}} />
              </div>
            </div>
            <div class="frame block" data-test-found>
              <CanonHeading @text={{if this.found.length (concat "Found " this.found.length) "Found"}} />
              {{#if this.found.length}}
                <CanonRows>
                  {{#each this.found as |f|}}
                    <CanonRow @title={{f.title}} @detail={{concat "Line " f.line}} @form={{if f.choose "flush"}}>
                      {{#if f.choose}}
                        <CanonSegmented @items={{this.methodNames}} @selected={{f.sel}} @onChange={{fn this.setMethod f.id}} />
                      {{else}}
                        <span class="rownote">{{f.note}}</span>
                      {{/if}}
                    </CanonRow>
                  {{/each}}
                </CanonRows>
              {{else}}
                <div class="empty-note">{{if this.sql "No OUTER APPLY, CROSS APPLY or STRING_AGG found. Nothing to rewrite." "Nothing to check yet."}}</div>
              {{/if}}
            </div>
          </div>
          <div class="frame sticky">
            <CanonHeading @text="Rewritten for EBS" />
            <div class="acts2 even">
              <CanonButton @kind="primary" @text="Copy" @flashesCopied={{true}} @onClick={{this.copy}} />
              <CanonButton @text="Download .sql" @onClick={{this.download}} />
            </div>
            <div class="acts2 even">
              <CanonButton @text="Check in SQL Checker" @onClick={{this.toChecker}} />
              {{#if this.backLabel}}<CanonButton @text={{this.backLabel}} @onClick={{this.saveBack}} />{{/if}}
            </div>
            <CanonCodeBlock @code={{this.result.sql}} @language="sql" @maxHeight={{900}} data-test-out />
            {{#if this.result.changes.length}}
              <ul class="warns plain" data-test-msgs>
                {{#each this.result.changes as |c|}}<li>{{c}}</li>{{/each}}
                {{#each this.result.problems as |c|}}<li class="bad">{{c}}</li>{{/each}}
                <li>Compare row counts and a few rows with the original before using it (<a href={{this.diffHref}}>Result Set Diff</a>).</li>
              </ul>
            {{else if this.result.problems.length}}
              <ul class="warns">{{#each this.result.problems as |c|}}<li class="bad">{{c}}</li>{{/each}}</ul>
            {{/if}}
          </div>
        </div>
      </:default>
    </ToolPage>
  </template>
}
