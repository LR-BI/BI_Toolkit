// Project Planner. The engine (storage, Markdown, folder/GitHub saving and the tab views) is
// app/lib/project-planner.js; the toolbar, project list, header, tabs and edit forms are Canon parts.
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
import { mount } from 'bi-toolkit/lib/project-planner';
import { loadScript } from 'bi-toolkit/lib/site';

const MD_PH = '# Learner destinations report\n\n## Summary\nReplace the Excel destinations tracker with an SSRS report.\n\n## Discovery\n- [ ] Agree fields with Careers @yourname due:2026-12-01\n- [x] Find the destination tables\n\n## Build\n- [ ] Write the dataset query !high\n\n## Risks\n- Risk: Tutors enter destinations late';

export default class ProjectPlanner extends Component {
  @tracked ui = null;
  @tracked fm = null; // the edit form being shown
  vals = {}; // typed values; not tracked, so typing doesn't rebuild the form and lose focus
  @tracked subs = [];
  @tracked fmErr = '';
  @tracked mdOpen = false;
  @tracked mdText = '';
  @tracked mdInto = false;
  @tracked gen = 0;
  E = null;
  hooks = {
    ui: (s) => (this.ui = s),
    form: (spec) => this.openForm(spec),
    busy: () => !!(this.fm || this.mdOpen),
  };

  boot = modifier(() => {
    let dead = false, off = null;
    Promise.all([loadScript('tools/project-planner/uafx.js'), loadScript('assets/export.js')]).then(() => {
      if (dead) return;
      const m = mount(this.hooks);
      this.E = m.api;
      off = m.off;
      this.ui = this.E.state();
    });
    const key = (e) => {
      if (e.key === 'Escape' && (this.fm || this.mdOpen)) this.closeAll();
    };
    document.addEventListener('keydown', key);
    return () => {
      dead = true;
      document.removeEventListener('keydown', key);
      if (off) off();
    };
  });

  // ---------- toolbar ----------
  newProject = () => this.E.newProject();
  copyMd = () => navigator.clipboard && navigator.clipboard.writeText(this.E.markdown());
  exportFile = () => this.E.exportFile();
  importFile = () => document.getElementById('ppImport').click();
  imported = (e) => {
    Array.from(e.target.files).forEach((f) => f.text().then((t) => this.E.importText(t, f.name)));
    e.target.value = '';
  };
  folder = () => this.E.folder();
  gh = () => this.E.gh();
  ghOpen = () => this.E.ghOpen();
  pick = (id) => this.E.pick(id);
  setTab = (t) => this.E.tab(t);
  editProject = () => this.E.editProject();
  get noProject() {
    return !this.ui || !this.ui.head;
  }

  // ---------- Markdown import ----------
  openMd = () => {
    this.mdText = '';
    this.mdInto = false;
    this.gen++;
    this.mdOpen = true;
  };
  setMd = (v) => (this.mdText = v);
  setInto = (v) => (this.mdInto = v);
  doMd = () => {
    if (!this.mdText.trim()) return;
    this.E.importMarkdown(this.mdText, this.mdInto);
    this.closeAll();
  };
  mdPh = MD_PH;

  // ---------- edit forms (task, note, risk, project) ----------
  openForm(spec) {
    const vals = {};
    spec.fields.forEach((f) => (vals[f.k] = spec.obj[f.k] == null ? '' : String(spec.obj[f.k])));
    this.vals = vals;
    this.subs = spec.subs ? spec.subs.map((x) => ({ ...x })) : [];
    this.fmErr = '';
    this.gen++;
    this.fm = spec;
  }
  get fields() {
    const fm = this.fm;
    if (!fm) return [];
    return fm.fields.map((f) => {
      const opts = (f.o || []).map((o) => (Array.isArray(o) ? o : [o, o]));
      const v = this.vals[f.k];
      return {
        f, k: f.k, label: f.l + (f.req ? ' *' : ''), v, ph: f.ph || '', list: f.list ? 'pp-dl-' + f.k : null, listItems: f.list || [],
        isSel: f.t === 'select', isArea: f.t === 'area', isDate: f.t === 'date', isText: !f.t || f.t === 'text' || f.t === 'number',
        items: opts.map((o) => o[1]), sel: Math.max(0, opts.findIndex((o) => String(o[0]) === String(v))), opts,
      };
    });
  }
  get hasSubs() {
    return !!(this.fm && Array.isArray(this.fm.subs));
  }
  get subsDone() {
    return this.subs.filter((x) => x.done).length;
  }
  setVal = (k, v) => {
    this.vals[k] = v;
  };
  setSel = (x, i) => this.setVal(x.k, String(x.opts[i][0]));
  setDate = (k, e) => this.setVal(k, e.target.value);
  subDone = (i, e) => {
    const s = this.subs.slice();
    s[i] = { ...s[i], done: e.target.checked, doneOn: e.target.checked ? s[i].doneOn || '' : '' };
    this.subs = s;
  };
  subText = (i, e) => {
    this.subs[i].title = e.target.value;
  };
  subDel = (i) => {
    const s = this.subs.slice();
    s.splice(i, 1);
    this.subs = s;
  };
  subKey = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const v = e.target.value.trim();
    if (!v) return;
    this.subs = [...this.subs, { title: v, done: false }];
    e.target.value = '';
  };
  saveForm = () => {
    const fm = this.fm, o = {};
    for (const f of fm.fields) {
      let v = this.vals[f.k] == null ? '' : this.vals[f.k];
      if (f.req && !String(v).trim()) {
        this.fmErr = f.l + ' is needed.';
        return;
      }
      o[f.k] = f.t === 'number' ? +v : f.t === 'area' ? String(v).replace(/\s+$/, '') : String(v).trim();
    }
    const subs = this.subs;
    this.closeAll();
    fm.onSave(o, subs);
  };
  deleteForm = () => {
    const fm = this.fm;
    if (!window.confirm('Delete this?')) return;
    this.closeAll();
    fm.onDelete();
  };
  closeDlg = () => {
    const d = document.getElementById('dlg');
    if (d && d.open) d.close();
  };
  closeAll = () => {
    this.fm = null;
    this.mdOpen = false;
    if (this.hooks.onFormClose) this.hooks.onFormClose();
  };
  stop = (e) => e.stopPropagation();

  <template>
    <ToolPage @title="Project Planner" @steps={{17}} class="wide pp-tool">
      <:lead>Plan and track projects: tasks on a board, notes and decisions, and a risks &amp; issues log. Saved in this browser, and to a folder on your PC (for example inside a GitHub repo) or straight to GitHub.</:lead>
      <:howto>
        <ol>
          <li><strong>New project</strong>, or <strong>Import Markdown</strong> to paste a plan (for example one written in a Claude chat). Headings become phases, <code>- [ ] item</code> lines become tasks, and sections called <em>Risks</em>, <em>Issues</em>, <em>Decisions</em> or <em>Notes</em> go to the right place.</li>
          <li>Quick-add tasks with shortcuts: <code>Write ILR return query @yourname !high due:2026-12-01 #Build</code> (owner, priority, due date, phase).</li>
          <li><strong>Sub-tasks</strong>: click the ▸ next to a task to show or add its sub-tasks (type and press Enter), or add them in the task's edit box. The task shows how many are done (☑ 1/3). In Markdown, indent checkboxes under a task: <code>&nbsp;&nbsp;- [ ] Run through VM setup</code>.</li>
          <li><strong>Board</strong>: drag cards between To do, Doing, Blocked and Done. Click any task, note or risk to edit it.</li>
          <li><strong>Write-ups</strong> drafts a status update, project brief, closure report or README from the project: red/amber/green status with reasons, and a finish-date forecast based on how fast tasks have actually been getting done. Edit it, then copy, download or save it into the project's <code>docs</code> folder (or GitHub). <em>Copy prompt</em> wraps the project data into a prompt for Claude, ChatGPT, Copilot, Gemini or any other AI chat; tick <em>Short version</em> if a tool says it's too long.</li>
          <li><strong>Docs</strong>: Markdown pages kept with the project, such as execution notes, runbooks, how-tos and meeting notes. Start from a template (execution notes has before-you-start checks, steps, checks, roll back and outcome), write on the left, see the preview on the right. <em>Edit</em>, <em>Split</em> and <em>Read</em> switch between Markdown only, both, and the preview only. <em>Add timestamp</em> drops in the date and time for logging each step as you go. History keeps earlier versions. Saved to the folder / GitHub as <code>pages/*.md</code>; edit them there and <em>Reload from folder</em> brings the changes in.</li>
          <li><strong>Files</strong> holds everything kept with the project, one kind per tab: SQL, Docs, Images, Diagrams, Previs and Screens. The number on each shows how many there are, and Files opens where you last were. The Overview lists them too, with links straight there.</li>
          <li><strong>SQL</strong>: keep the project's queries together, with a database, tags and a description. Send one to the SQL Checker or Query ERD in a click, or use <em>Save to project</em> in the SQL Checker. History keeps earlier versions. Saved to the folder / GitHub as <code>sql/*.sql</code>; if you edit or add .sql files there (SSMS, VS Code, git pull), <em>Reload from folder</em> brings the changes in.</li>
          <li><strong>Diagrams</strong>: attach process maps from the <a href="../flowchart/">Flowchart Builder</a> (or use <em>Add to project…</em> there). They stay linked, so edits in the builder show up here; they're saved with the project as <code>diagrams/*.svg</code> and <code>.flow.json</code>, shown in the README, and included in AI prompts as Mermaid text.</li>
          <li><strong>Copy as Markdown</strong> gives you the whole project as text to paste back into a chat, email or README.</li>
          <li><strong>Save to a folder</strong> (Chrome or Edge): pick a folder once, e.g. a <code>projects</code> folder inside a GitHub repo on your PC. Every change is written there as <code>project.json</code> plus a readable <code>README.md</code>, one subfolder per project. Commit and push with GitHub Desktop or git.</li>
          <li><strong>Open from GitHub</strong> lists every project saved in your repo, including ones that are no longer in this browser (new PC, cleared history), and opens any of them. Each saved project gets a <strong>View on GitHub</strong> link in its header.</li>
          <li><strong>GitHub</strong> (optional): save straight to a repo using a personal access token. This is the only part of the toolkit that talks to the internet, and only when you click it. Use a fine-grained token limited to one repo with <em>Contents: read and write</em>.</li>
          <li>Everything also saves in this browser automatically. Use <strong>Export file</strong> for a backup or to move to another PC.</li>
          <li><strong>Images</strong>: screenshots and pictures for the project. Take a screenshot (<kbd>Win</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd>) and press <kbd>Ctrl</kbd>+<kbd>V</kbd> on the Images tab, or drop image files on it. Give each a name and caption in the viewer. <em>Copy for Docs</em> (or <em>Insert image</em> in the Docs tab) shows one in a doc, e.g. in execution notes. Saved to the folder / GitHub as <code>images/*</code>.</li>
          <li><strong>Previs</strong>: screen mock-ups for the project. Add a board from the <a href="../previs-builder/">Previs Builder</a> (it keeps updating as you edit it there), start a new one, or upload / paste an HTML mock-up such as one an AI chat made. Each opens in a sealed frame that can't reach the internet or anything in this toolkit. <em>New tab</em> shows one full size (still sealed), and <em>Edit HTML</em> lets you change a pasted or uploaded one with a live preview; the version before your last save is kept, so you can put it back. Saved to the folder / GitHub as <code>previs/*.html</code>.</li>
          <li><strong>Screens:</strong> upload Screen Designer exports (<code>.uafx</code>). You can read each page version's DataLinks (SQL) and layout, see checks (validator problems, hard-coded dates, expander columns, writeback tables, access groups), send a DataLink to the SQL store or the EBS Validator Fixer, and download the original file again.</li>
        </ol>
      </:howto>
      <:default>
        <div class="pp-tb" data-test-tb>
          <div class="pp-acts">
            <CanonButton @kind="primary" @text="New project" @onClick={{this.newProject}} />
            <CanonButton @text="Import Markdown" @onClick={{this.openMd}} />
            <CanonButton @text="Copy as Markdown" @flashesCopied={{true}} @onClick={{this.copyMd}} />
            <CanonButton @text="Export file" @onClick={{this.exportFile}} />
            <CanonButton @text="Import file" @onClick={{this.importFile}} />
            <CanonButton @text={{if this.ui this.ui.folderBtn "Save to a folder"}} @onClick={{this.folder}} />
            <CanonButton @text="GitHub…" @onClick={{this.gh}} />
            <CanonButton @text="Open from GitHub" @onClick={{this.ghOpen}} />
          </div>
          <input type="file" id="ppImport" accept=".json,application/json" multiple hidden {{on "change" this.imported}} />
          <div class="pp-sync" data-test-sync>
            {{#if this.ui.folder}}
              <span><span class="dot {{if this.ui.folder.ok (if this.ui.folder.err 'err' 'on') 'warn'}}"></span>Folder: {{this.ui.folder.name}}{{#if this.ui.folder.msg}} · {{this.ui.folder.msg}}{{/if}}</span>
            {{else if this.ui.hasFS}}
              <span><span class="dot"></span>Browser only</span>
            {{/if}}
            {{#if this.ui.gh}}
              <span><span class="dot {{if this.ui.gh.err 'err' (if this.ui.gh.msg 'on')}}"></span>GitHub: {{this.ui.gh.repo}}{{#if this.ui.gh.msg}} · {{this.ui.gh.msg}}{{/if}}</span>
            {{/if}}
          </div>
        </div>

        <div class="pp" {{this.boot}}>
          <nav class="pp-nav frame" aria-label="Projects" data-test-list>
            <CanonHeading @text="Projects" />
            <div class="tlist">
              {{#each this.ui.groups as |g|}}
                <div class="grp">{{g.name}}</div>
                {{#each g.items as |p|}}
                  <button type="button" class={{if p.on "sel"}} {{on "click" (fn this.pick p.id)}}>{{p.name}}<span class="sub">{{p.sub}}</span></button>
                {{/each}}
              {{else}}
                <div class="empty-note">No projects yet.</div>
              {{/each}}
            </div>
          </nav>
          <section class="pp-pane" id="pane">
            {{#if this.ui.head}}
              <div class="pp-head" data-test-head>
                <h2>{{this.ui.head.name}}</h2>
                <span class="badge info">{{this.ui.head.status}}</span>
                {{#if this.ui.head.owner}}<span class="badge">Owner: {{this.ui.head.owner}}</span>{{/if}}
                {{#if this.ui.head.due}}<span class="badge {{if this.ui.head.late 'bad'}}">Due {{this.ui.head.due}}</span>{{/if}}
                {{#if this.ui.head.gh}}<a class="badge" href={{this.ui.head.gh}} target="_blank" rel="noopener">GitHub ↗</a>{{/if}}
                <CanonButton @text="Edit details" @onClick={{this.editProject}} />
              </div>
              <div class="pp-tabs" role="tablist" data-test-tabs>
                {{#each this.ui.head.tabs as |t|}}
                  <button type="button" role="tab" aria-selected={{if t.on "true" "false"}} class={{if t.on "on"}} {{on "click" (fn this.setTab t.id)}}>{{t.name}}{{#if t.n}}<span class="n">{{t.n}}</span>{{/if}}</button>
                {{/each}}
              </div>
              {{#if this.ui.head.sub.length}}
                <div class="pp-subtabs" role="tablist" aria-label="Files" data-test-subtabs>
                  {{#each this.ui.head.sub as |t|}}
                    <button type="button" role="tab" aria-selected={{if t.on "true" "false"}} class="{{if t.on 'on'}} {{if t.none 'none'}}" {{on "click" (fn this.setTab t.id)}}>{{t.name}}<span class="n">{{t.n}}</span></button>
                  {{/each}}
                </div>
              {{/if}}
            {{else if this.ui}}
              <div class="empty">Start with <strong>New project</strong>, or <strong>Import Markdown</strong> to turn a plan into tasks.</div>
            {{/if}}
            <div id="tabBody" data-test-body></div>
          </section>
        </div>

        <dialog class="pp-dlg" id="dlg"><button type="button" class="dlg-x" aria-label="Close" title="Close (Esc)" {{on "click" this.closeDlg}}>✕</button><form method="dialog" id="dlgForm"></form></dialog>

        {{#if this.fm}}
          {{! template-lint-disable no-invalid-interactive }}
          <div class="fc-modal" role="dialog" aria-modal="true" aria-label={{this.fm.title}} {{on "click" this.closeAll}}>
            <div class="frame fc-dbox" data-test-form {{on "click" this.stop}}><button type="button" class="dlg-x" aria-label="Close" title="Close (Esc)" {{on "click" this.closeAll}}>✕</button>
              <CanonHeading @text={{this.fm.title}} />
              <Remount @key={{this.gen}}>
                <CanonRows>
                  {{#each this.fields key="k" as |x|}}
                    {{#if x.isSel}}
                      <CanonRow @title={{x.label}} @form="flush"><CanonMenuCell @items={{x.items}} @selected={{x.sel}} @label={{x.f.l}} @onChange={{fn this.setSel x}} /></CanonRow>
                    {{else if x.isArea}}
                      <CanonRow @title={{x.label}} @form="stacked"><CanonTextArea @value={{x.v}} @height={{110}} @placeholder={{x.ph}} @onChange={{fn this.setVal x.k}} /></CanonRow>
                    {{else if x.isDate}}
                      <CanonRow @title={{x.label}} @form="flush"><input type="date" class="pp-date" value={{x.v}} aria-label={{x.f.l}} {{on "change" (fn this.setDate x.k)}} /></CanonRow>
                    {{else}}
                      <CanonRow @title={{x.label}} @form="stacked"><CanonTextCell @value={{x.v}} @placeholder={{x.ph}} list={{x.list}} @onChange={{fn this.setVal x.k}} /></CanonRow>
                    {{/if}}
                    {{#if x.list}}<datalist id={{x.list}}>{{#each x.listItems as |o|}}<option value={{o}}></option>{{/each}}</datalist>{{/if}}
                  {{/each}}
                </CanonRows>
              </Remount>
              {{#if this.hasSubs}}
                <div class="pp-subs" data-test-subs>
                  <div class="pp-subhead">Sub-tasks{{#if this.subs.length}} ({{this.subsDone}}/{{this.subs.length}} done){{/if}}</div>
                  {{#each this.subs as |s i|}}
                    <div class="sr">
                      <input type="checkbox" checked={{s.done}} aria-label="Done" {{on "change" (fn this.subDone i)}} />
                      <input type="text" value={{s.title}} aria-label="Sub-task" {{on "input" (fn this.subText i)}} />
                      <button type="button" title="Remove" aria-label="Remove sub-task" {{on "click" (fn this.subDel i)}}>✕</button>
                    </div>
                  {{/each}}
                  <div class="sr"><input type="text" placeholder="Add a sub-task and press Enter" aria-label="New sub-task" data-test-subnew {{on "keydown" this.subKey}} /></div>
                </div>
              {{/if}}
              {{#if this.fmErr}}<div class="warn">{{this.fmErr}}</div>{{/if}}
              <div class="pp-dacts">
                {{#if this.fm.onDelete}}<CanonButton @text="Delete" @onClick={{this.deleteForm}} />{{/if}}
                <CanonButton @text="Cancel" @onClick={{this.closeAll}} />
                <CanonButton @kind="primary" @text="Save" @onClick={{this.saveForm}} />
              </div>
            </div>
          </div>
        {{/if}}

        {{#if this.mdOpen}}
          {{! template-lint-disable no-invalid-interactive }}
          <div class="fc-modal" role="dialog" aria-modal="true" aria-label="Import a Markdown plan" {{on "click" this.closeAll}}>
            <div class="frame fc-dbox" data-test-md {{on "click" this.stop}}><button type="button" class="dlg-x" aria-label="Close" title="Close (Esc)" {{on "click" this.closeAll}}>✕</button>
              <CanonHeading @text="Import a Markdown plan" />
              <p class="hint">Paste a plan, e.g. from a Claude chat. <code># Title</code> names the project; other headings become phases; <code>- [ ]</code> and bullet lines become tasks (<code>@owner !high due:YYYY-MM-DD</code> work too). Sections headed Risks, Issues, Assumptions, Dependencies, Decisions, Notes or Summary go to their own places.</p>
              <Remount @key={{this.gen}}><CanonTextArea @value={{this.mdText}} @height={{300}} @placeholder={{this.mdPh}} @onChange={{this.setMd}} /></Remount>
              <CanonRows><CanonRow @title="Add to the current project instead of creating a new one"><CanonSwitch @on={{this.mdInto}} @disabled={{this.noProject}} @onChange={{this.setInto}} /></CanonRow></CanonRows>
              <div class="pp-dacts">
                <CanonButton @text="Cancel" @onClick={{this.closeAll}} />
                <CanonButton @kind="primary" @text="Import" @onClick={{this.doMd}} />
              </div>
            </div>
          </div>
        {{/if}}
      </:default>
    </ToolPage>
  </template>
}
