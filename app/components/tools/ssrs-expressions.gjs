// SSRS Expression Checker, built from Canon UI kit parts.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { modifier } from 'ember-modifier';
import CanonRows from 'delphicanon/components/canon-rows';
import CanonRow from 'delphicanon/components/canon-row';
import CanonSwitch from 'delphicanon/components/canon-switch';
import CanonTextArea from 'delphicanon/components/canon-text-area';
import CanonSegmented from 'delphicanon/components/canon-segmented';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonButton from 'delphicanon/components/canon-button';
import CanonDropZone from 'delphicanon/components/canon-drop-zone';
import CanonCodeBlock from 'delphicanon/components/canon-code-block';
import { Folder } from 'delphicanon/lib/control-icons';
import ToolPage from '../tool-page';
import Remount from '../remount';
import { decode, manualCtx, readRdl, SAMPLE, segments, splitExprs } from 'bi-toolkit/lib/ssrs-expressions';
import { loadScript } from 'bi-toolkit/lib/site';

const AREAS = [['', 'Not sure'], ['body', 'Report body / table'], ['header', 'Page header / footer']];
const SEV = { error: 'bad', warn: 'warn', info: 'info' };

export default class SsrsExpressions extends Component {
  @tracked ready = !!window.SSRSLint;
  @tracked text = '';
  @tracked area = '';
  @tracked onlyBad = false;
  @tracked tips = true;
  @tracked fields = '';
  @tracked datasets = '';
  @tracked params = '';
  @tracked rdl = null;
  @tracked msg = '';
  @tracked gen = 0;

  folder = Folder;
  areas = AREAS.map((a) => a[1]);

  boot = modifier(() => {
    loadScript('assets/ssrs-expr.js').then(() => {
      this.ready = true;
      const hand = window.BITK && window.BITK.take();
      if (hand && hand.tool === 'expr' && hand.files && hand.files[0]) {
        const f = hand.files[0];
        if (/<Report\b/.test(f.text)) this.load(f.name, f.text);
        else this.setTextNow(f.text);
      }
    });
  });

  get items() {
    if (this.text.trim()) {
      const ctx = manualCtx(this.area, this.fields, this.datasets, this.params);
      return splitExprs(this.text).map((t, i) => ({ where: 'Expression ' + (i + 1), text: t, ctx }));
    }
    if (this.rdl && !this.rdl.err)
      return this.rdl.items.map((it) => ({ where: it.where, text: it.text, ctx: { ...this.rdl.ctx, area: it.area === 'data' ? '' : it.area, data: it.area === 'data' } }));
    return [];
  }
  get checked() {
    if (!this.ready) return { list: [], counts: null };
    const L = window.SSRSLint, counts = { error: 0, warn: 0, info: 0 };
    let clean = 0;
    const list = this.items.map((it) => {
      const F = L.lint(it.text, it.ctx).filter((f) => this.tips || f.sev !== 'info');
      F.forEach((f) => counts[f.sev]++);
      if (!F.length) clean++;
      const worst = F.some((f) => f.sev === 'error') ? 'bad' : F.some((f) => f.sev === 'warn') ? 'warnb' : F.length ? '' : 'ok';
      return {
        where: it.where,
        count: F.length ? F.length + ' issue' + (F.length > 1 ? 's' : '') : 'looks fine',
        cls: worst,
        bad: F.length > 0,
        segs: segments(it.text, F),
        issues: F.map((f) => ({ sev: f.sev === 'info' ? 'tip' : f.sev, cls: SEV[f.sev], title: f.title, msg: f.msg, fix: f.fix })),
        tidy: /\b(IIf|Switch|Choose)\s*\(/i.test(it.text) && it.text.length > 50 ? L.format(it.text) : '',
      };
    });
    return { list: this.onlyBad ? list.filter((x) => x.bad) : list, counts, clean, total: list.length };
  }
  get pills() {
    const c = this.checked;
    if (!c.counts) return [];
    const out = [];
    [['error', 'errors', 'bad'], ['warn', 'warnings', 'warn'], ['info', 'tips', 'info']].forEach(([k, w, cls]) => {
      if (c.counts[k]) out.push({ cls, text: c.counts[k] + ' ' + (c.counts[k] === 1 ? w.replace(/s$/, '') : w) });
    });
    out.push({ cls: 'ok', text: c.total + ' expression' + (c.total === 1 ? '' : 's') + ', ' + c.clean + ' clean' });
    return out;
  }
  get areaIndex() {
    return AREAS.findIndex((a) => a[0] === this.area);
  }

  load(name, text) {
    const r = readRdl(name, text);
    if (r.err) { this.msg = r.err; return; }
    this.rdl = r;
    this.msg = r.summary;
    this.text = '';
    this.gen++;
  }
  setTextNow(t) {
    this.text = t;
    this.gen++;
  }
  setText = (v) => {
    this.text = v;
    if (v.trim()) { this.rdl = null; this.msg = ''; }
  };
  setArea = (i) => (this.area = AREAS[i][0]);
  setOnlyBad = (v) => (this.onlyBad = v);
  setTips = (v) => (this.tips = v);
  setFields = (v) => (this.fields = v);
  setDatasets = (v) => (this.datasets = v);
  setParams = (v) => (this.params = v);
  files = (files) => {
    const f = files[0];
    if (!f) return;
    f.arrayBuffer().then((b) => this.load(f.name, decode(b)));
  };
  sample = () => {
    this.params = 'Campus*';
    this.area = 'body';
    this.setTextNow(SAMPLE);
  };
  clear = () => {
    this.rdl = null;
    this.msg = '';
    this.setTextNow('');
  };

  <template>
    <ToolPage @title="SSRS Expression Checker" @steps={{4}} {{this.boot}}>
      <:lead>Paste SSRS expressions (or drop a whole <code>.rdl</code>) to catch the VB.NET mistakes that cause #Error, blank cells and deploy failures, with a fix for each and a tidy, indented version.</:lead>
      <:howto>
        <ol>
          <li>Paste one expression, or several: each line that starts with <code>=</code> begins a new one. Checks run as you type.</li>
          <li>Or drop an <code>.rdl</code> file: every expression in the report is checked, with its location (e.g. LearnerTable › txtName) and the report's own fields, datasets and parameters used to spot typos.</li>
          <li>For pasted expressions, optionally fill in <strong>Report context</strong> (field names, datasets, multi-value parameters, and where it is) so those checks can run too.</li>
          <li>Each problem is highlighted in the expression and comes with a suggested fix. <strong>Tidy</strong> shows nested IIf / Switch expressions indented so you can read them.</li>
        </ol>
        <p>Try <strong>Load sample</strong> first. This is a pattern checker for common mistakes; it doesn't run the expression.</p>
      </:howto>
      <:default>
        <div class="two">
          <div class="frame">
            <CanonHeading @text="Expressions" />
            <Remount @key={{this.gen}}><CanonTextArea @value={{this.text}} @height={{220}} @placeholder="=IIf(Fields!PCT.Value = 0, 0, 100 / Fields!PCT.Value)" @onChange={{this.setText}} data-test-inp /></Remount>
            <div class="acts2">
              <CanonButton @text="Load sample" @onClick={{this.sample}} />
              <CanonButton @text="Clear" @onClick={{this.clear}} />
            </div>
          </div>
          <div class="frame">
            <CanonHeading @text="Or a whole report" />
            <CanonDropZone @prompt="Drop an .rdl here to check every expression in it" @icon={{this.folder}} @accept=".rdl,.rdlc,.xml" @paste={{false}} @onFiles={{this.files}} />
            {{#if this.msg}}<div class="empty-note" data-test-src>{{this.msg}}</div>{{/if}}
          </div>
        </div>
        <div class="two block">
          <div class="frame">
            <CanonHeading @text="Options" />
            <CanonRows>
              <CanonRow @title="Where is it?" @form="flush"><CanonSegmented @items={{this.areas}} @selected={{this.areaIndex}} @onChange={{this.setArea}} /></CanonRow>
              <CanonRow @title="Only show expressions with problems"><CanonSwitch @on={{this.onlyBad}} @onChange={{this.setOnlyBad}} /></CanonRow>
              <CanonRow @title="Show tips"><CanonSwitch @on={{this.tips}} @onChange={{this.setTips}} /></CanonRow>
            </CanonRows>
          </div>
          <div class="frame">
            <CanonHeading @text="Report context (optional)" />
            <CanonRows>
              <CanonRow @title="Field names" @form="stacked"><Remount @key={{this.gen}}><CanonTextArea @value={{this.fields}} @height={{64}} @placeholder="PERSON_CODE, SURNAME, …" @onChange={{this.setFields}} /></Remount></CanonRow>
              <CanonRow @title="Dataset names" @form="stacked"><Remount @key={{this.gen}}><CanonTextArea @value={{this.datasets}} @height={{64}} @placeholder="Learners, Courses" @onChange={{this.setDatasets}} /></Remount></CanonRow>
              <CanonRow @title="Parameters" @detail="Add * for multi-value" @form="stacked"><Remount @key={{this.gen}}><CanonTextArea @value={{this.params}} @height={{64}} @placeholder="Calocc, Campus*" @onChange={{this.setParams}} /></Remount></CanonRow>
            </CanonRows>
          </div>
        </div>

        {{#if this.checked.total}}
          <div class="summary block" data-test-summary>{{#each this.pills as |p|}}<span class="badge {{p.cls}}">{{p.text}}</span>{{/each}}</div>
          {{#each this.checked.list as |x|}}
            <div class="frame ex {{x.cls}}" data-test-ex>
              <div class="loc"><span>{{x.where}}</span><span>{{x.count}}</span></div>
              <div class="code">{{#each x.segs as |s|}}{{#if s.mark}}<mark class={{if s.error "error"}} title={{s.title}}>{{s.text}}</mark>{{else}}{{s.text}}{{/if}}{{/each}}</div>
              {{#each x.issues as |f|}}
                <div class="issue">
                  <div><span class="badge {{f.cls}}">{{f.sev}}</span> <strong>{{f.title}}</strong></div>
                  <div>{{f.msg}}</div>
                  {{#if f.fix}}<pre>{{f.fix}}</pre>{{/if}}
                </div>
              {{/each}}
              {{#if x.tidy}}
                <details class="fmt"><summary>Tidy</summary><CanonCodeBlock @code={{x.tidy}} @language="text" /></details>
              {{/if}}
            </div>
          {{/each}}
        {{/if}}
      </:default>
    </ToolPage>
  </template>
}
