// Report Datasets to Project, built from Canon UI kit parts.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { fn } from '@ember/helper';
import { on } from '@ember/modifier';
import { modifier } from 'ember-modifier';
import CanonRows from 'delphicanon/components/canon-rows';
import CanonRow from 'delphicanon/components/canon-row';
import CanonSwitch from 'delphicanon/components/canon-switch';
import CanonTextCell from 'delphicanon/components/canon-text-cell';
import CanonMenuCell from 'delphicanon/components/canon-menu-cell';
import CanonSegmented from 'delphicanon/components/canon-segmented';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonButton from 'delphicanon/components/canon-button';
import CanonDropZone from 'delphicanon/components/canon-drop-zone';
import CanonCodeBlock from 'delphicanon/components/canon-code-block';
import { Folder } from 'delphicanon/lib/control-icons';
import ToolPage from '../tool-page';
import { buildSql, core, existing, parse, rdlPath, repoPath, SAMPLE, slug, uid } from 'bi-toolkit/lib/rdl-datasets';
import { plannerGh, projectList, readProjects, writeProjects } from 'bi-toolkit/lib/planner-store';
import { put } from 'bi-toolkit/lib/github';
import { ROOT, store } from 'bi-toolkit/lib/site';

const RSTORE = 'bitk.rdlsets.repos', RTOK = 'bitk.rdlsets.token';
const LAYOUTS = [['dir', 'A folder per report: Report/Dataset.sql'], ['flat', 'One folder: Report - Dataset.sql']];
const recent = () => {
  try {
    return JSON.parse(store.get(RSTORE, '[]')) || [];
  } catch {
    return [];
  }
};

export default class RdlDatasets extends Component {
  @tracked reports = [];
  @tracked ver = 0; // bumped after changing a dataset in place
  @tracked sel = null;
  @tracked err = '';
  @tracked dest = 'proj';
  @tracked projId = null;
  @tracked newName = '';
  @tracked opts = { declares: true, header: true };
  @tracked tags = 'report';
  @tracked done = null;
  @tracked busy = '';
  @tracked repo = { owner: '', repo: '', branch: '', folder: '', layout: 'dir', rdl: false, token: '', remember: false, msg: '' };
  @tracked storeVer = 0;

  folder = Folder;
  dests = ['A project', 'Any GitHub repo'];
  layouts = LAYOUTS.map((l) => l[1]);

  boot = modifier(() => {
    const hand = window.BITK && window.BITK.take();
    if (hand && hand.tool === 'rdlsets' && hand.files) hand.files.forEach((f) => this.addText(f.text, f.name));
    const L = recent(), g = plannerGh(), x = L[0] || (g.repo ? { owner: g.owner, repo: g.repo, branch: g.branch } : null);
    const t = store.get(RTOK, '');
    this.repo = { ...this.repo, ...(x ? { owner: x.owner || '', repo: x.repo || '', branch: x.branch || '', folder: x.folder || '', layout: x.layout || 'dir' } : {}), token: t || '', remember: !!t };
    const onStore = (e) => {
      if (e.key === 'bitk.projects.v1') this.storeVer++;
    };
    window.addEventListener('storage', onStore);
    return () => window.removeEventListener('storage', onStore);
  });

  get projects() {
    void this.storeVer;
    return projectList();
  }
  get projOptions() {
    return this.projects.map((p) => p.name + (p.ghAt ? ' · on GitHub' : '')).concat(['+ New project…']);
  }
  get projIndex() {
    const list = this.projects, ps = readProjects();
    let id = this.projId;
    if (id === null) id = ps.cur && ps.projects[ps.cur] ? ps.cur : list.length ? list[0].id : '__new';
    const i = list.findIndex((p) => p.id === id);
    return i < 0 ? list.length : i;
  }
  get isNew() {
    return this.projIndex === this.projects.length;
  }
  get target() {
    void this.storeVer;
    return this.isNew ? null : readProjects().projects[this.projects[this.projIndex].id] || null;
  }
  get toRepo() {
    return this.dest === 'repo';
  }
  status(r, d) {
    if (!d.sql.trim()) return d.type === 'Shared' ? ['skip', 'shared: no SQL'] : ['skip', 'no SQL'];
    if (this.toRepo) return ['new', '→ ' + repoPath(this.repo, r, d).split('/').slice(-2).join('/')];
    const ex = existing(this.target, r, d);
    if (!ex) return ['new', 'new'];
    return core(ex.sql) === core(buildSql(r, d, this.opts)) ? ['same', 'same as stored'] : ['upd', 'updates ' + ex.name];
  }
  get view() {
    void this.ver;
    return this.reports.map((r, ri) => ({
      ri,
      file: r.file,
      info: r.dsets.length + ' datasets · ' + Object.keys(r.params).length + ' parameters',
      sets: r.dsets.map((d, di) => {
        const s = this.status(r, d);
        return {
          ri, di, d, name: d.name, qname: d.qname, pick: d.pick && s[0] !== 'skip', skip: s[0] === 'skip', st: s[0], stText: s[1],
          on: this.sel && this.sel[0] === ri && this.sel[1] === di,
          sub: [d.type === 'Text' ? 'query' : d.type === 'Shared' ? 'shared dataset ' + d.shared : 'stored procedure', d.source ? 'source ' + d.source : '', d.qparams.length ? d.qparams.length + ' parameter' + (d.qparams.length === 1 ? '' : 's') : '', d.fields + ' fields'].filter(Boolean).join(' · '),
        };
      }),
    }));
  }
  get count() {
    const n = this.reports.reduce((a, r) => a + r.dsets.length, 0);
    return this.reports.length ? this.reports.length + ' report' + (this.reports.length === 1 ? '' : 's') + ', ' + n + ' datasets' : '';
  }
  get summary() {
    let n = 0, nu = 0;
    this.view.forEach((r) => r.sets.forEach((s) => {
      if (s.pick) {
        n++;
        if (s.st === 'upd') nu++;
      }
    }));
    return { n, text: n ? n + ' selected' + (nu ? ', ' + nu + ' will update existing queries' : '') : 'nothing selected' };
  }
  get preview() {
    void this.ver;
    const r = this.sel && this.reports[this.sel[0]], d = r && r.dsets[this.sel[1]];
    if (!d) return { title: 'Preview', sql: 'Click a dataset to see the SQL as it will be stored.' };
    return { title: 'Preview: ' + d.qname, sql: d.sql.trim() ? buildSql(r, d, this.opts) : 'This is a shared dataset (' + d.shared + "). Its SQL lives on the report server, not in the report, so there's nothing to import." };
  }
  get recentList() {
    const g = plannerGh();
    return ['Choose…'].concat(recent().map((x) => x.owner + '/' + x.repo + (x.folder ? ' › ' + x.folder : '') + ' (' + (x.branch || 'main') + ')'), g.repo ? ['Project Planner repo: ' + g.owner + '/' + g.repo] : []);
  }
  get layoutIndex() {
    return LAYOUTS.findIndex((l) => l[0] === this.repo.layout);
  }

  addText(text, name) {
    this.err = '';
    try {
      const r = parse(text, name);
      this.reports = this.reports.filter((x) => x.file !== r.file).concat([r]);
      if (!this.sel) this.sel = [this.reports.length - 1, 0];
    } catch (e) {
      this.err = e.message;
    }
  }
  files = (files) => Array.from(files).forEach((f) => f.text().then((t) => this.addText(t, f.name)));
  sample = () => this.addText(SAMPLE, 'ExampleAttendance.rdl');
  clear = () => {
    this.reports = [];
    this.sel = null;
    this.done = null;
  };
  pickAll = (ri, on) => {
    this.reports[ri].dsets.forEach((d) => {
      if (d.sql.trim()) d.pick = on;
    });
    this.ver++;
  };
  remove = (ri) => {
    this.reports = this.reports.filter((_, i) => i !== ri);
    this.sel = null;
  };
  select = (s) => (this.sel = [s.ri, s.di]);
  setPick = (s, v) => {
    s.d.pick = v;
    this.ver++;
  };
  setName = (s, v) => {
    s.d.qname = v.trim() || s.d.name;
    this.ver++;
  };
  stop = (e) => e.stopPropagation();
  setDest = (i) => (this.dest = i ? 'repo' : 'proj');
  setProj = (i) => (this.projId = i < this.projects.length ? this.projects[i].id : '__new');
  setNewName = (v) => (this.newName = v);
  setOpt = (k, v) => (this.opts = { ...this.opts, [k]: v });
  setTags = (v) => (this.tags = v);
  setRepo = (k, v) => (this.repo = { ...this.repo, [k]: v });
  setLayout = (i) => this.setRepo('layout', LAYOUTS[i][0]);
  pickRecent = (i) => {
    if (!i) return;
    const L = recent(), g = plannerGh();
    const x = i <= L.length ? L[i - 1] : { owner: g.owner, repo: g.repo, branch: g.branch, folder: '' };
    this.repo = { ...this.repo, owner: x.owner || '', repo: x.repo || '', branch: x.branch || '', folder: x.folder || '', layout: x.layout || this.repo.layout };
  };

  go = () => (this.toRepo ? this.commit() : this.importToProject());
  importToProject() {
    const ps = readProjects(), now = new Date().toISOString();
    let p;
    if (this.isNew) {
      const nm = this.newName.trim();
      if (!nm) {
        this.done = { bad: true, text: 'Give the new project a name.' };
        return;
      }
      p = { bitkProject: 1, id: uid('p'), name: nm, status: 'Planning', owner: '', start: now.slice(0, 10), due: '', summary: 'SQL from SSRS reports: ' + this.reports.map((r) => r.file).join(', '), folder: '', tasks: [], notes: [], raid: [], queries: [], created: now, updated: now };
      ps.projects[p.id] = p;
    } else p = ps.projects[this.projects[this.projIndex].id];
    if (!p) return;
    p.queries = p.queries || [];
    let added = 0, updated = 0, same = 0;
    this.reports.forEach((r) => r.dsets.forEach((d) => {
      if (!d.pick || !d.sql.trim()) return;
      const text = buildSql(r, d, this.opts);
      let q = existing(p, r, d);
      if (q) {
        if (core(q.sql) === core(text)) {
          same++;
          q.src = r.file + '#' + d.name;
          return;
        }
        q.hist = q.hist || [];
        if (q.sql) q.hist.push({ at: q.updated || now, sql: q.sql });
        if (q.hist.length > 30) q.hist.splice(0, q.hist.length - 30);
        q.sql = text;
        q.updated = now;
        q.src = r.file + '#' + d.name;
        updated++;
      } else {
        q = { id: uid('q'), name: d.qname, db: d.source || '', tags: this.tags.trim(), desc: 'Dataset ' + d.name + ' in report ' + r.file + (d.fields ? ' (' + d.fields + ' fields)' : ''), sql: text, src: r.file + '#' + d.name, created: now, updated: now, hist: [] };
        q.file = slug(q.name) + '-' + q.id.slice(-4);
        p.queries.push(q);
        added++;
      }
    }));
    p.updated = now;
    ps.cur = p.id;
    if (!writeProjects(ps)) {
      this.done = { bad: true, text: "Couldn't save: browser storage is full." };
      return;
    }
    this.projId = p.id;
    this.storeVer++;
    this.done = { project: p.id, text: p.name + ': ' + [added ? added + ' added' : '', updated ? updated + ' updated (old versions kept in history)' : '', same ? same + ' already the same' : ''].filter(Boolean).join(', ') + '.' };
  }
  openProject = (gh) => {
    if (window.BITK && window.BITK.give({ tool: 'project-open', project: this.done.project, tab: 'sql', ghsave: gh })) window.open(ROOT + 'tools/project-planner/index.html', '_blank');
  };
  async commit() {
    const R = this.repo, cfg = { owner: R.owner.trim(), repo: R.repo.trim(), branch: R.branch.trim() || 'main', folder: R.folder.trim().replace(/^\/+|\/+$/g, ''), layout: R.layout, token: R.token.trim() || plannerGh().token || '' };
    if (!cfg.owner || !cfg.repo) {
      this.done = { bad: true, text: 'Fill in the owner and repo.' };
      return;
    }
    if (!cfg.token) {
      this.done = { bad: true, text: 'Add a GitHub token (fine-grained, Contents: Read and write on ' + cfg.repo + ').' };
      return;
    }
    store.set(RTOK, R.remember && R.token.trim() ? R.token.trim() : null);
    const L = recent().filter((x) => !(x.owner === cfg.owner && x.repo === cfg.repo && (x.folder || '') === cfg.folder && (x.branch || 'main') === cfg.branch));
    L.unshift({ owner: cfg.owner, repo: cfg.repo, branch: cfg.branch, folder: cfg.folder, layout: cfg.layout });
    store.set(RSTORE, JSON.stringify(L.slice(0, 8)));
    const jobs = [], msg = R.msg.trim() || 'Add SQL from report datasets';
    this.reports.forEach((r) => {
      let any = false;
      r.dsets.forEach((d) => {
        if (d.pick && d.sql.trim()) {
          any = true;
          jobs.push({ path: repoPath(cfg, r, d), text: buildSql(r, d, this.opts) });
        }
      });
      if (any && R.rdl) jobs.push({ path: rdlPath(cfg, r), text: r.raw });
    });
    if (!jobs.length) return;
    const out = [];
    this.done = null;
    for (let i = 0; i < jobs.length; i++) {
      this.busy = 'Committing ' + (i + 1) + ' of ' + jobs.length + ' to ' + cfg.owner + '/' + cfg.repo + '…';
      try {
        const res = await put(cfg, jobs[i].path, jobs[i].text, msg);
        out.push({ path: jobs[i].path, state: res.state, url: res.url });
      } catch (e) {
        out.push({ path: jobs[i].path, state: 'failed', err: e.message, bad: true });
        if (/^(401|403|404)/.test(e.message)) {
          for (let k = i + 1; k < jobs.length; k++) out.push({ path: jobs[k].path, state: 'not sent' });
          break;
        }
      }
    }
    this.busy = '';
    const n = (s) => out.filter((x) => x.state === s).length;
    this.done = {
      text: cfg.owner + '/' + cfg.repo + ': ' + [n('added') ? n('added') + ' added' : '', n('updated') ? n('updated') + ' updated' : '', n('same') ? n('same') + ' unchanged' : '', n('failed') ? n('failed') + ' failed' : '', n('not sent') ? n('not sent') + ' not sent' : ''].filter(Boolean).join(', ') + '.',
      web: 'https://github.com/' + encodeURIComponent(cfg.owner) + '/' + encodeURIComponent(cfg.repo) + '/tree/' + encodeURIComponent(cfg.branch) + (cfg.folder ? '/' + cfg.folder.split('/').map(encodeURIComponent).join('/') : ''),
      files: out.map((x) => ({ ...x, line: x.path + ' · ' + x.state + (x.err ? ': ' + x.err : '') })),
    };
  }

  <template>
    <ToolPage @title="Report Datasets to Project" @steps={{5}} {{this.boot}}>
      <:lead>Upload one or more SSRS reports (<code>.rdl</code>) and copy their dataset queries into a project's SQL store in the Project Planner, ready to save to that project's GitHub repo, or commit them as <code>.sql</code> files straight into any GitHub repo you choose. Report parameters become commented <code>DECLARE</code> lines so each query runs in SSMS.</:lead>
      <:howto>
        <ol>
          <li>Drop the <code>.rdl</code> files below (or use <strong>Load sample</strong>). Nothing is uploaded anywhere.</li>
          <li>Switch on the datasets to bring across and adjust their names. Each shows whether it's <strong>new</strong>, will <strong>update</strong> a query already in the project (the old version goes into that query's history), or is the <strong>same</strong> as what's there.</li>
          <li>Pick the project, or make a new one. A project not listed? Open it from GitHub in the Project Planner first, then come back.</li>
          <li><strong>Import</strong>, then <strong>Open project and save to GitHub</strong>. That uses the Project Planner's GitHub settings; if they aren't set yet it asks for them.</li>
          <li>Or choose <strong>Any GitHub repo</strong> to commit the <code>.sql</code> files straight into a repo and folder of your choice, with or without the <code>.rdl</code>. Unchanged files are skipped. Repos you use are remembered (never the token, unless you switch on remembering it).</li>
        </ol>
        <p>Shared datasets have no SQL in the report, so they're listed but can't be imported. Stored procedure datasets become an <code>EXEC</code> with their parameters.</p>
      </:howto>
      <:default>
        <div class="frame">
          <CanonDropZone @prompt="Drop .rdl files here" @icon={{this.folder}} @accept=".rdl,.rdlc,.xml" @multiple={{true}} @paste={{false}} @onFiles={{this.files}} />
          <div class="acts2 even">
            <CanonButton @text="Load sample" @onClick={{this.sample}} />
            <CanonButton @text="Clear" @onClick={{this.clear}} />
          </div>
          {{#if this.count}}<div class="empty-note" data-test-count>{{this.count}}</div>{{/if}}
          {{#if this.err}}<div class="warn">{{this.err}}</div>{{/if}}
        </div>

        {{#if this.reports.length}}
          <div class="side wide-side rev block">
            <div>
              {{#each this.view as |r|}}
                <div class="frame rep">
                  <div class="rephead"><strong>{{r.file}}</strong><span class="muted">{{r.info}}</span>
                    <CanonButton @text="All" @onClick={{fn this.pickAll r.ri true}} />
                    <CanonButton @text="None" @onClick={{fn this.pickAll r.ri false}} />
                    <CanonButton @text="Remove" @onClick={{fn this.remove r.ri}} />
                  </div>
                  {{#each r.sets as |s|}}
                    {{! template-lint-disable no-invalid-interactive }}
                    <div class="dsr {{if s.on 'on'}}" data-test-ds {{on "click" (fn this.select s)}}>
                      <span {{on "click" this.stop}}><CanonSwitch @on={{s.pick}} @disabled={{s.skip}} aria-label="Include {{s.name}}" @onChange={{fn this.setPick s}} /></span>
                      <span class="nm">{{s.name}}</span><span class="badge {{s.st}}">{{s.stText}}</span>
                      <span class="sub">{{s.sub}}</span>
                      {{#unless s.skip}}<span class="qn" {{on "click" this.stop}}><CanonTextCell @value={{s.qname}} aria-label="Saved name for {{s.name}}" @onChange={{fn this.setName s}} /></span>{{/unless}}
                    </div>
                  {{/each}}
                </div>
              {{/each}}
            </div>
            <div class="sticky">
              <div class="frame">
                <CanonHeading @text="Send to" />
                <CanonSegmented @items={{this.dests}} @selected={{if this.toRepo 1 0}} @onChange={{this.setDest}} />
                <CanonRows>
                  {{#if this.toRepo}}
                    <CanonRow @title="Recent repos" @form="flush"><CanonMenuCell @items={{this.recentList}} @selected={{0}} @label="Recent repos" @onChange={{this.pickRecent}} /></CanonRow>
                    <CanonRow @title="Owner" @form="flush"><CanonTextCell @value={{this.repo.owner}} @placeholder="your GitHub username" @onChange={{fn this.setRepo "owner"}} /></CanonRow>
                    <CanonRow @title="Repo" @form="flush"><CanonTextCell @value={{this.repo.repo}} @placeholder="SSRS-Reports" @onChange={{fn this.setRepo "repo"}} /></CanonRow>
                    <CanonRow @title="Branch" @form="flush"><CanonTextCell @value={{this.repo.branch}} @placeholder="main" @onChange={{fn this.setRepo "branch"}} /></CanonRow>
                    <CanonRow @title="Folder" @form="flush"><CanonTextCell @value={{this.repo.folder}} @placeholder="sql/reports" @onChange={{fn this.setRepo "folder"}} /></CanonRow>
                    <CanonRow @title="Files" @form="flush"><CanonMenuCell @items={{this.layouts}} @selected={{this.layoutIndex}} @label="Files" @onChange={{this.setLayout}} /></CanonRow>
                    <CanonRow @title="Also commit the .rdl file"><CanonSwitch @on={{this.repo.rdl}} @onChange={{fn this.setRepo "rdl"}} /></CanonRow>
                    <CanonRow @title="Token" @detail="Fine-grained, Contents: Read and write. Blank = Project Planner token" @form="flush"><CanonTextCell type="password" autocomplete="off" @value={{this.repo.token}} @onChange={{fn this.setRepo "token"}} /></CanonRow>
                    <CanonRow @title="Remember this token in this browser"><CanonSwitch @on={{this.repo.remember}} @onChange={{fn this.setRepo "remember"}} /></CanonRow>
                    <CanonRow @title="Commit message" @form="flush"><CanonTextCell @value={{this.repo.msg}} @placeholder="Add SQL from report datasets" @onChange={{fn this.setRepo "msg"}} /></CanonRow>
                  {{else}}
                    <CanonRow @title="Project" @form="flush"><CanonMenuCell @items={{this.projOptions}} @selected={{this.projIndex}} @label="Project" @onChange={{this.setProj}} data-test-proj /></CanonRow>
                    {{#if this.isNew}}<CanonRow @title="New project name" @form="flush"><CanonTextCell @value={{this.newName}} @placeholder="e.g. Attendance reports" @onChange={{this.setNewName}} data-test-newname /></CanonRow>{{/if}}
                    <CanonRow @title="Tags" @form="flush"><CanonTextCell @value={{this.tags}} @onChange={{this.setTags}} /></CanonRow>
                  {{/if}}
                  <CanonRow @title="Report parameters as commented DECLARE lines"><CanonSwitch @on={{this.opts.declares}} @onChange={{fn this.setOpt "declares"}} /></CanonRow>
                  <CanonRow @title="Comment saying which report and dataset"><CanonSwitch @on={{this.opts.header}} @onChange={{fn this.setOpt "header"}} /></CanonRow>
                </CanonRows>
                <CanonButton @kind="primary" @text={{if this.toRepo "Commit to GitHub" "Import"}} @disabled={{if this.summary.n false true}} @onClick={{this.go}} data-test-go />
                <div class="empty-note">{{this.summary.text}}{{#if this.toRepo}}. Only this step talks to GitHub: the files go from your browser straight to api.github.com with your token.{{/if}}</div>
                {{#if this.busy}}<div class="empty-note tint">{{this.busy}}</div>{{/if}}
                {{#if this.done}}
                  <div class="empty-note {{if this.done.bad 'baddish' 'tint'}}" data-test-done>{{this.done.text}}{{#if this.done.web}} <a href={{this.done.web}} target="_blank" rel="noopener noreferrer">Open on GitHub ↗</a>{{/if}}</div>
                  {{#if this.done.project}}
                    <div class="acts2 even">
                      <CanonButton @kind="primary" @text="Open project and save to GitHub" @onClick={{fn this.openProject true}} />
                      <CanonButton @text="Open project" @onClick={{fn this.openProject false}} />
                    </div>
                  {{/if}}
                  {{#if this.done.files}}<ul class="warns plain">{{#each this.done.files as |f|}}<li class={{if f.bad "bad"}}>{{#if f.url}}<a href={{f.url}} target="_blank" rel="noopener noreferrer">{{f.line}}</a>{{else}}{{f.line}}{{/if}}</li>{{/each}}</ul>{{/if}}
                {{/if}}
              </div>
              <div class="frame block">
                <CanonHeading @text={{this.preview.title}} />
                <CanonCodeBlock @code={{this.preview.sql}} @language="sql" @maxHeight={{460}} data-test-prev />
              </div>
            </div>
          </div>
        {{/if}}
      </:default>
    </ToolPage>
  </template>
}
