// Flowchart Builder. The canvas engine is app/lib/flowchart.js; the toolbar, settings panel
// and dialogs here are Canon UI kit parts.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { fn } from '@ember/helper';
import { on } from '@ember/modifier';
import { htmlSafe } from '@ember/template';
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
import ToolPage from '../tool-page';
import Remount from '../remount';
import { mount } from 'bi-toolkit/lib/flowchart';
import { loadScript } from 'bi-toolkit/lib/site';

const P = (d) => '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
const ICONS = {
  file: P('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>'),
  undo: P('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
  redo: P('<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>'),
  dup: P('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  del: P('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  align: P('<path d="M4 4v16"/><rect x="7" y="6" width="10" height="4" rx="1"/><rect x="7" y="14" width="6" height="4" rx="1"/>'),
  tidy: P('<rect x="9" y="3" width="6" height="4" rx="1"/><rect x="3" y="17" width="6" height="4" rx="1"/><rect x="15" y="17" width="6" height="4" rx="1"/><path d="M12 7v5M6 17v-3h12v3"/>'),
  grid: P('<path d="M4 4h16v16H4zM4 10h16M4 16h16M10 4v16M16 4v16"/>'),
  snap: P('<path d="M6 3v8a6 6 0 0 0 12 0V3"/><path d="M6 7h4M14 7h4"/>'),
  zout: P('<circle cx="11" cy="11" r="7"/><path d="M8 11h6M20 20l-4-4"/>'),
  zin: P('<circle cx="11" cy="11" r="7"/><path d="M8 11h6M11 8v6M20 20l-4-4"/>'),
  fit: P('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  export: P('<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 15v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/>'),
  help: P('<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1 1-1 1.7M12 17h.01"/>'),
};
const icon = (k) => htmlSafe(ICONS[k]);
const ALIGN = [['L', 'Left edges'], ['C', 'Centres (across)'], ['R', 'Right edges'], null, ['T', 'Top edges'], ['M', 'Middles (down)'], ['B', 'Bottom edges'], null, ['H', 'Space evenly across'], ['V', 'Space evenly down'], ['W', 'Same width']].map((a) => a && { k: a[0], t: a[1] });
const LINES = [['', 'Solid'], ['1', 'Dashed'], ['dot', 'Dotted']];
const HEADS = [['', 'End'], ['both', 'Both ends'], ['none', 'None']];
const DIRS = [['TB', 'Top to bottom'], ['LR', 'Left to right']];
const isEq = (a, b) => a === b;
const swStyle = (c, dflt) => htmlSafe('background:' + (c || dflt));

export default class Flowchart extends Component {
  @tracked ui = null;
  @tracked ver = 0;
  @tracked menu = null;
  @tracked dlg = null;
  @tracked textVal = '';
  @tracked textErr = '';
  @tracked added = {};
  E = null;
  off = null;

  boot = modifier(() => {
    let dead = false;
    loadScript('assets/export.js').then(() => {
      if (dead) return;
      const m = mount({
        ui: (s) => {
          this.ui = s;
          this.ver++;
        },
      });
      this.E = m.api;
      this.off = m.off;
      if (this.E) this.ui = this.E.state();
    });
    const click = (e) => {
      if (this.menu && !e.target.closest('.fc-tb .menu')) this.menu = null;
    };
    const key = (e) => {
      if (e.key === 'Escape') {
        if (this.menu) this.menu = null;
        else if (this.dlg) this.dlg = null;
      }
    };
    document.addEventListener('click', click);
    document.addEventListener('keydown', key);
    return () => {
      dead = true;
      document.removeEventListener('click', click);
      document.removeEventListener('keydown', key);
      if (this.off) this.off();
    };
  });

  // ---------- toolbar ----------
  icons = { file: icon('file'), undo: icon('undo'), redo: icon('redo'), dup: icon('dup'), del: icon('del'), align: icon('align'), tidy: icon('tidy'), grid: icon('grid'), snap: icon('snap'), zout: icon('zout'), zin: icon('zin'), fit: icon('fit'), export: icon('export'), help: icon('help') };
  align = ALIGN;
  get docNames() {
    return this.ui ? this.ui.docs.map((d) => d.name) : [];
  }
  get docIdx() {
    return this.ui ? this.ui.docs.findIndex((d) => d.id === this.ui.cur) : 0;
  }
  get docKey() {
    return this.ui ? this.ui.docs.map((d) => d.id + d.name).join('|') + this.ui.cur : '';
  }
  get noMulti() {
    return !this.ui || this.ui.sel < 2;
  }
  toggleMenu = (m, e) => {
    e.stopPropagation();
    this.menu = this.menu === m ? null : m;
  };
  do = (f, ...a) => {
    this.menu = null;
    if (this.E) this.E[f](...a);
  };
  pickDoc = (i) => this.E.pickDoc(this.ui.docs[i].id);
  openFile = () => {
    this.menu = null;
    document.getElementById('fcOpen').click();
  };
  fileChosen = (e) => {
    const f = e.target.files[0];
    if (f) f.text().then((t) => this.E.openText(t, f.name));
    e.target.value = '';
  };
  saveFile = () => {
    this.menu = null;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([this.E.fileText()], { type: 'application/json' }));
    a.download = this.E.fileName();
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  copyMermaid = () => {
    this.menu = null;
    const t = this.E.mermaid();
    if (navigator.clipboard) navigator.clipboard.writeText(t);
  };
  // ---------- dialogs ----------
  openText = () => {
    this.menu = null;
    this.textVal = this.E.textStart();
    this.textErr = '';
    this.dlg = 'text';
  };
  setText = (v) => (this.textVal = v);
  buildText = () => {
    const err = this.E.fromText(this.textVal);
    if (err) this.textErr = err;
    else this.dlg = null;
  };
  openProj = () => {
    this.menu = null;
    if (this.E.empty()) {
      window.alert('Draw something first.');
      return;
    }
    this.added = {};
    this.dlg = 'proj';
  };
  get projects() {
    void this.added;
    return this.dlg === 'proj' ? this.E.projects().map((p) => ({ ...p, done: !!this.added[p.id] })) : [];
  }
  addTo = (p) => {
    if (this.E.addToProject(p.id)) this.added = { ...this.added, [p.id]: 1 };
  };
  openProject = (p) => this.E.openProject(p.id);
  help = () => (this.dlg = 'help');
  close = () => (this.dlg = null);
  isDlg = (d) => this.dlg === d;

  // ---------- settings panel ----------
  get insp() {
    void this.ver;
    return this.E ? this.E.inspect() : null;
  }
  get panelKey() {
    return this.ui ? this.ui.sig + ':' + this.ui.rev : '';
  }
  get info() {
    const i = this.insp, E = this.E;
    if (!i) return null;
    const out = { kind: i.kind };
    if (i.kind === 'lane') {
      Object.assign(out, { l: i.lane, name: i.lane.name, h: String(i.lane.h), first: i.idx === 0, last: i.idx === i.count - 1 });
    } else if (i.kind === 'edge') {
      const e = i.edge;
      Object.assign(out, {
        e, label: e.label || '', lines: LINES.map((x) => x[1]), lineIdx: LINES.findIndex((x) => x[0] === (e.dash === 'dot' ? 'dot' : e.dash ? '1' : '')),
        heads: HEADS.map((x) => x[1]), headIdx: Math.max(0, HEADS.findIndex((x) => x[0] === (e.arrow || ''))), thick: !!e.thick,
        colours: E.STROKES.map((c) => ({ c, name: E.STROKENAMES[c], on: (e.color || '') === c, style: swStyle(c, 'var(--muted)') })),
      });
    } else if (i.kind === 'nodes') {
      const ns = i.nodes, n = ns[0], types = Object.keys(E.TYPES).filter((k) => k !== 'legend');
      Object.assign(out, {
        ns, n, one: ns.length === 1, two: ns.length === 2, title: ns.length > 1 ? ns.length + ' shapes' : (E.TYPES[n.type] || E.TYPES.process).label,
        text: n.text || '', types: types.map((k) => E.TYPES[k].label), typeKeys: types, typeIdx: types.indexOf(n.type),
        fills: E.FILLS.map((f) => ({ c: f, name: E.FILLNAMES[f] || f || 'Default', on: (n.fill || '') === f, style: swStyle(f, 'var(--panel)'), none: !f })),
        borders: E.STROKES.map((c) => ({ c, name: E.STROKENAMES[c], on: (n.stroke || '') === c, style: swStyle(c, 'var(--accent-2)') })),
        thick: !!n.thick, bold: !!n.bold, sizes: E.SIZES.map((x) => x[1]), sizeIdx: Math.max(0, E.SIZES.findIndex((x) => x[0] === String(n.fs || ''))),
        w: String(n.w), h: String(n.h),
      });
    } else if (i.kind === 'key') {
      out.id = i.node.id;
    } else {
      const d = i.doc;
      Object.assign(out, { name: d.name, dirs: DIRS.map((x) => x[1]), dirIdx: Math.max(0, DIRS.findIndex((x) => x[0] === d.dir)), stats: d.nodes.length + ' shapes, ' + d.edges.length + ' arrows' + (d.lanes.length ? ', ' + d.lanes.length + ' lanes' : '') + '.' });
    }
    return out;
  }
  // lane
  laneName = (l, v) => this.E.live('ln' + l.id, () => (l.name = v || l.name));
  laneH = (l, v) => this.E.live('lh' + l.id, () => (l.h = Math.max(80, +v || l.h)));
  laneMove = (l, d) => this.E.moveLane(l, d);
  // edge
  edgeLabel = (e, v) => this.E.live('el' + e.id, () => (e.label = v));
  edgeLine = (e, i) => this.E.edit(() => (e.dash = LINES[i][0] === 'dot' ? 'dot' : !!LINES[i][0]));
  edgeHead = (e, i) => this.E.edit(() => (e.arrow = HEADS[i][0] || undefined));
  edgeColour = (e, c) => this.E.edit(() => (e.color = c || undefined));
  edgeThick = (e, v) => this.E.edit(() => (e.thick = v || undefined));
  reverse = (e) =>
    this.E.edit(() => {
      [e.from, e.to] = [e.to, e.from];
      [e.fs, e.ts] = [e.ts, e.fs];
    });
  autoRoute = (e) =>
    this.E.edit(() => {
      delete e.fs;
      delete e.ts;
    });
  // nodes
  nodeText = (n, v) => this.E.live('nt' + n.id, () => (n.text = v));
  each = (ns, f) => this.E.edit(() => ns.forEach(f));
  setType = (x, i) => this.each(x.ns, (n) => (n.type = x.typeKeys[i]));
  setFill = (x, c) => this.each(x.ns, (n) => (n.fill = c));
  setBorder = (x, c) => this.each(x.ns, (n) => (n.stroke = c || undefined));
  setThick = (x, v) => this.each(x.ns, (n) => (n.thick = v || undefined));
  setBold = (x, v) => this.each(x.ns, (n) => (n.bold = v));
  setSize = (x, i) =>
    this.each(x.ns, (n) => {
      const v = this.E.SIZES[i][0];
      if (v) n.fs = +v;
      else delete n.fs;
    });
  setW = (n, v) => this.E.live('nw' + n.id, () => (n.w = Math.max(40, +v || n.w)));
  setH = (n, v) => this.E.live('nh' + n.id, () => (n.h = Math.max(30, +v || n.h)));
  connect = (x) => this.E.connect(x.ns[0].id, x.ns[1].id);
  // diagram
  rename = (v) => this.E.live('dn', () => (this.E.inspect().doc.name = v || 'Untitled flowchart'));
  setDir = (i) => this.E.edit(() => (this.E.inspect().doc.dir = DIRS[i][0]));
  deleteDoc = () => {
    if (window.confirm('Delete "' + this.ui.name + '" from this browser? Save it as a file first if you want to keep it.')) this.E.deleteDoc();
  };
  keyPanel = modifier((el, [id, ver]) => {
    void ver;
    if (this.E) this.E.keyPanel(el, id);
  });

  <template>
    <ToolPage @title="Flowchart Builder" @steps={{12}} class="wide">
      <:lead>Draw process maps and flowcharts with swimlanes, then export them as SVG, PDF or PNG. Diagrams are kept in this browser and can be saved as files to share.</:lead>
      <:howto>
        <ol>
          <li><strong>Add shapes:</strong> drag one from the left onto the page, or click it to drop it in the middle. Double-click empty space to add a process step there.</li>
          <li><strong>Type:</strong> double-click a shape or arrow to edit its text. <kbd>Enter</kbd> finishes, <kbd>Shift</kbd>+<kbd>Enter</kbd> adds a new line, <kbd>Esc</kbd> cancels.</li>
          <li><strong>Connect:</strong> hover a shape and drag from one of its dots onto another shape. Drop on empty space to create and connect a new step in one go. Or select a shape and click a <strong>+</strong> to add the next step in that direction.</li>
          <li><strong>Move around:</strong> drag empty space to pan, <kbd>Ctrl</kbd> + mouse wheel to zoom, <strong>Fit</strong> to see everything. <kbd>Shift</kbd>+drag on empty space selects several shapes; <kbd>Shift</kbd>+click adds to the selection.</li>
          <li><strong>Swimlanes:</strong> click <strong>Add lane</strong> (with nothing selected). Double-click a lane's name to rename it; drag its bottom edge to resize.</li>
          <li><strong>Toolbar:</strong> <strong>File</strong> has New, Copy, Open, Save, Build from text and Add to project; <strong>Align</strong> lines up or spaces out selected shapes; the grid and magnet buttons turn the grid and snapping on or off; <strong>Export</strong> has SVG, PNG, PDF and Mermaid; <strong>?</strong> lists every shortcut.</li>
          <li><strong>Style:</strong> select a shape to change its fill, border colour, border weight and text size; select an arrow for solid, dashed or dotted, colour and thickness.</li>
          <li><strong>File › Open file</strong> also reads React Flow / xyflow JSON (<code>nodes</code> + <code>edges</code>): input/output nodes become start/end shapes, and a label starting <code>DECISION:</code> becomes a diamond. You can paste that JSON into <strong>Build from text</strong> too.</li>
          <li><strong>Build from text</strong> makes a whole chart from a list of steps (see the help inside). <strong>Tidy</strong> lays out the current chart neatly.</li>
          <li>Shortcuts: <kbd>Delete</kbd> remove, <kbd>Ctrl</kbd>+<kbd>Z</kbd>/<kbd>Y</kbd> undo/redo, <kbd>Ctrl</kbd>+<kbd>C</kbd>/<kbd>V</kbd>/<kbd>D</kbd> copy/paste/duplicate, arrow keys nudge, <kbd>Ctrl</kbd>+<kbd>A</kbd> select all.</li>
          <li>Your diagrams save automatically in this browser. Use <strong>Save file</strong> to keep a copy or send it to someone; they open it with <strong>Open file</strong>.</li>
          <li><strong>Key</strong> (under Annotate): explains what colours, shapes and line styles mean. Add rows with <strong>+ Colour</strong>, <strong>+ Shape</strong> or <strong>+ Line</strong>, or <strong>Match everything</strong> to fill it from the diagram. Keys aren't joined to the flow, Tidy leaves them alone, and they're in SVG, PDF and PNG exports.</li>
        </ol>
      </:howto>
      <:default>
        <div class="fc-tb" role="toolbar" aria-label="Flowchart tools" data-test-tb>
          <div class="grp docsel">
            {{#if this.ui}}
              <Remount @key={{this.docKey}}><CanonMenuCell @items={{this.docNames}} @selected={{this.docIdx}} @label="Diagram" @onChange={{this.pickDoc}} /></Remount>
            {{/if}}
          </div>
          <div class="grp menu">
            <button type="button" class="tb" aria-haspopup="menu" aria-expanded={{if (isEq this.menu "file") "true" "false"}} {{on "click" (fn this.toggleMenu "file")}}>{{this.icons.file}}<span>File</span><i class="car">▾</i></button>
            {{#if (isEq this.menu "file")}}
              <div class="pop" role="menu">
                <button type="button" role="menuitem" {{on "click" (fn this.do "newDoc")}}>New diagram</button>
                <button type="button" role="menuitem" {{on "click" (fn this.do "copyDoc")}}>Copy this diagram</button><hr />
                <button type="button" role="menuitem" {{on "click" this.openFile}}>Open file…<kbd>JSON / React Flow</kbd></button>
                <button type="button" role="menuitem" {{on "click" this.saveFile}}>Save file</button><hr />
                <button type="button" role="menuitem" {{on "click" this.openText}}>Build from text…</button>
                <button type="button" role="menuitem" {{on "click" this.openProj}}>Add to project…</button>
              </div>
            {{/if}}
            <input type="file" id="fcOpen" accept=".json,.flow,application/json" hidden {{on "change" this.fileChosen}} />
          </div>
          <div class="grp">
            <button type="button" class="tb" title="Undo (Ctrl+Z)" aria-label="Undo" disabled={{unless this.ui.canUndo true}} {{on "click" (fn this.do "undo")}}>{{this.icons.undo}}</button>
            <button type="button" class="tb" title="Redo (Ctrl+Y)" aria-label="Redo" disabled={{unless this.ui.canRedo true}} {{on "click" (fn this.do "redo")}}>{{this.icons.redo}}</button>
          </div>
          <div class="grp">
            <button type="button" class="tb" title="Duplicate selection (Ctrl+D)" aria-label="Duplicate selection" disabled={{unless this.ui.sel true}} {{on "click" (fn this.do "dup")}}>{{this.icons.dup}}</button>
            <button type="button" class="tb" title="Delete selection (Delete)" aria-label="Delete selection" disabled={{unless this.ui.canDel true}} {{on "click" (fn this.do "del")}}>{{this.icons.del}}</button>
          </div>
          <div class="grp menu">
            <button type="button" class="tb" title="Line up the selected shapes" aria-haspopup="menu" aria-expanded={{if (isEq this.menu "align") "true" "false"}} {{on "click" (fn this.toggleMenu "align")}}>{{this.icons.align}}<span>Align</span><i class="car">▾</i></button>
            {{#if (isEq this.menu "align")}}
              <div class="pop" role="menu">
                {{#each this.align as |a|}}
                  {{#if a}}<button type="button" role="menuitem" disabled={{this.noMulti}} {{on "click" (fn this.do "arrange" a.k)}}>{{a.t}}</button>{{else}}<hr />{{/if}}
                {{/each}}
                <p class="mh">Select two or more shapes first (Shift+click or Shift+drag).</p>
              </div>
            {{/if}}
            <button type="button" class="tb" title="Lay the chart out neatly" {{on "click" (fn this.do "tidy")}}>{{this.icons.tidy}}<span>Tidy</span></button>
          </div>
          <div class="grp">
            <button type="button" class="tb" title="Show grid" aria-label="Show grid" aria-pressed={{if this.ui.grid "true" "false"}} {{on "click" (fn this.do "toggleGrid")}}>{{this.icons.grid}}</button>
            <button type="button" class="tb" title="Snap to grid" aria-label="Snap to grid" aria-pressed={{if this.ui.snap "true" "false"}} {{on "click" (fn this.do "toggleSnap")}}>{{this.icons.snap}}</button>
          </div>
          <div class="grp">
            <button type="button" class="tb" title="Zoom out" aria-label="Zoom out" {{on "click" (fn this.do "zoom" 0.8333)}}>{{this.icons.zout}}</button>
            <span class="zoom" data-test-zoom>{{this.ui.zoom}}%</span>
            <button type="button" class="tb" title="Zoom in" aria-label="Zoom in" {{on "click" (fn this.do "zoom" 1.2)}}>{{this.icons.zin}}</button>
            <button type="button" class="tb" title="Fit the diagram on screen" {{on "click" (fn this.do "fit")}}>{{this.icons.fit}}<span>Fit</span></button>
          </div>
          <div class="grp menu">
            <button type="button" class="tb" aria-haspopup="menu" aria-expanded={{if (isEq this.menu "export") "true" "false"}} {{on "click" (fn this.toggleMenu "export")}}>{{this.icons.export}}<span>Export</span><i class="car">▾</i></button>
            {{#if (isEq this.menu "export")}}
              <div class="pop pop-r" role="menu">
                <button type="button" role="menuitem" {{on "click" (fn this.do "exportAs" "svg")}}>SVG image<kbd>for Word / web</kbd></button>
                <button type="button" role="menuitem" {{on "click" (fn this.do "exportAs" "png")}}>PNG image<kbd>for email / Teams</kbd></button>
                <button type="button" role="menuitem" {{on "click" (fn this.do "exportAs" "pdf")}}>PDF<kbd>one page A4</kbd></button><hr />
                <button type="button" role="menuitem" {{on "click" this.copyMermaid}}>Copy as Mermaid<kbd>text</kbd></button>
              </div>
            {{/if}}
            <button type="button" class="tb" title="Shortcuts and help" aria-label="Shortcuts and help" {{on "click" this.help}}>{{this.icons.help}}</button>
          </div>
        </div>

        <div class="fc-wrap" {{this.boot}}>
          <div class="fc-pal" id="pal"></div>
          <div class="fc-canvas" id="cv">
            <svg id="svg" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="var(--border)" /></pattern>
                <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--muted)" /></marker>
                <marker id="arrS" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--accent)" /></marker>
              </defs>
              <rect id="gridBg" class="noexport" x="0" y="0" width="100%" height="100%" fill="url(#grid)" />
              <g id="world"><g id="gLanes"></g><g id="gEdges"></g><g id="gNodes"></g><g id="gUi"></g></g>
            </svg>
          </div>
          <div class="fc-props" data-test-props>
            {{#if this.info}}
              <Remount @key={{this.panelKey}}>
                {{#let this.info as |x|}}
                  {{#if (isEq x.kind "lane")}}
                    <CanonHeading @text="Swimlane" />
                    <CanonRows>
                      <CanonRow @title="Name" @form="stacked"><CanonTextCell @value={{x.name}} @onChange={{fn this.laneName x.l}} /></CanonRow>
                      <CanonRow @title="Height" @form="stacked"><CanonTextCell @value={{x.h}} @onChange={{fn this.laneH x.l}} /></CanonRow>
                    </CanonRows>
                    <div class="acts3">
                      <CanonButton @text="Move up" @onClick={{fn this.laneMove x.l -1}} />
                      <CanonButton @text="Move down" @onClick={{fn this.laneMove x.l 1}} />
                      <CanonButton @text="Delete" @onClick={{fn this.do "del"}} />
                    </div>
                    <p class="hint">Moving a lane doesn't move the shapes in it; use Tidy afterwards to rearrange.</p>
                  {{else if (isEq x.kind "edge")}}
                    <CanonHeading @text="Arrow" />
                    <CanonRows>
                      <CanonRow @title="Label" @form="stacked"><CanonTextCell @value={{x.label}} @placeholder="e.g. Yes" @onChange={{fn this.edgeLabel x.e}} /></CanonRow>
                      <CanonRow @title="Line" @form="stacked"><CanonSegmented @items={{x.lines}} @selected={{x.lineIdx}} @onChange={{fn this.edgeLine x.e}} /></CanonRow>
                      <CanonRow @title="Colour" @form="stacked">
                        <div class="swatches">{{#each x.colours as |c|}}<button type="button" class="sw {{if c.on 'on'}}" title={{c.name}} aria-label={{c.name}} style={{c.style}} {{on "click" (fn this.edgeColour x.e c.c)}}></button>{{/each}}</div>
                      </CanonRow>
                      <CanonRow @title="Thick line"><CanonSwitch @on={{x.thick}} @onChange={{fn this.edgeThick x.e}} /></CanonRow>
                      <CanonRow @title="Arrow head" @form="stacked"><CanonSegmented @items={{x.heads}} @selected={{x.headIdx}} @onChange={{fn this.edgeHead x.e}} /></CanonRow>
                    </CanonRows>
                    <div class="acts3">
                      <CanonButton @text="Reverse" @onClick={{fn this.reverse x.e}} />
                      <CanonButton @text="Auto route" @onClick={{fn this.autoRoute x.e}} />
                      <CanonButton @text="Delete" @onClick={{fn this.do "del"}} />
                    </div>
                  {{else if (isEq x.kind "nodes")}}
                    <CanonHeading @text={{x.title}} />
                    <CanonRows>
                      {{#if x.one}}
                        <CanonRow @title="Text" @form="stacked"><CanonTextArea @value={{x.text}} @height={{70}} @onChange={{fn this.nodeText x.n}} /></CanonRow>
                      {{/if}}
                      <CanonRow @title="Shape" @form="flush"><CanonMenuCell @items={{x.types}} @selected={{x.typeIdx}} @label="Shape" @onChange={{fn this.setType x}} /></CanonRow>
                      <CanonRow @title="Fill" @form="stacked">
                        <div class="swatches">{{#each x.fills as |c|}}<button type="button" class="sw {{if c.on 'on'}}" title={{c.name}} aria-label={{c.name}} style={{c.style}} {{on "click" (fn this.setFill x c.c)}}>{{if c.none "∅"}}</button>{{/each}}</div>
                      </CanonRow>
                      <CanonRow @title="Border" @form="stacked">
                        <div class="swatches">{{#each x.borders as |c|}}<button type="button" class="sw {{if c.on 'on'}}" title={{c.name}} aria-label="Border {{c.name}}" style={{c.style}} {{on "click" (fn this.setBorder x c.c)}}></button>{{/each}}</div>
                      </CanonRow>
                      <CanonRow @title="Thick border"><CanonSwitch @on={{x.thick}} @onChange={{fn this.setThick x}} /></CanonRow>
                      <CanonRow @title="Text size" @form="stacked"><CanonSegmented @items={{x.sizes}} @selected={{x.sizeIdx}} @columns={{2}} @onChange={{fn this.setSize x}} /></CanonRow>
                      <CanonRow @title="Bold"><CanonSwitch @on={{x.bold}} @onChange={{fn this.setBold x}} /></CanonRow>
                      {{#if x.one}}
                        <CanonRow @title="Width" @form="flush"><CanonTextCell @value={{x.w}} @onChange={{fn this.setW x.n}} /></CanonRow>
                        <CanonRow @title="Height" @form="flush"><CanonTextCell @value={{x.h}} @onChange={{fn this.setH x.n}} /></CanonRow>
                      {{/if}}
                    </CanonRows>
                    {{#unless x.one}}
                      <div class="acts2 even">
                        <CanonButton @text="Line up left" @onClick={{fn this.do "arrange" "L"}} />
                        <CanonButton @text="Line up tops" @onClick={{fn this.do "arrange" "T"}} />
                        <CanonButton @text="Centre across" @onClick={{fn this.do "arrange" "C"}} />
                        <CanonButton @text="Middle down" @onClick={{fn this.do "arrange" "M"}} />
                        <CanonButton @text="Space across" @onClick={{fn this.do "arrange" "H"}} />
                        <CanonButton @text="Space down" @onClick={{fn this.do "arrange" "V"}} />
                        {{#if x.two}}<CanonButton @text="Connect 1 → 2" @onClick={{fn this.connect x}} />{{/if}}
                      </div>
                    {{/unless}}
                    <div class="acts2 even">
                      <CanonButton @text="Duplicate" @onClick={{fn this.do "dup"}} />
                      <CanonButton @text="Delete" @onClick={{fn this.do "del"}} />
                    </div>
                  {{else if (isEq x.kind "key")}}
                    <div class="fc-keyprops" {{this.keyPanel x.id this.ver}}></div>
                  {{else}}
                    <CanonHeading @text="Diagram" />
                    <CanonRows>
                      <CanonRow @title="Name" @form="stacked"><CanonTextCell @value={{x.name}} @onChange={{this.rename}} /></CanonRow>
                      <CanonRow @title="Tidy direction" @form="stacked"><CanonSegmented @items={{x.dirs}} @selected={{x.dirIdx}} @onChange={{this.setDir}} /></CanonRow>
                    </CanonRows>
                    <div class="acts2 even">
                      <CanonButton @text="Add lane" @onClick={{fn this.do "addLane"}} />
                      <CanonButton @text="Delete this diagram" @onClick={{this.deleteDoc}} />
                    </div>
                    <p class="hint" data-test-stats>{{x.stats}}</p>
                    <p class="hint">Click a shape to change it. Double-click empty space to add a step there.</p>
                  {{/if}}
                {{/let}}
              </Remount>
            {{/if}}
          </div>
        </div>

        {{#if this.dlg}}
          {{! template-lint-disable no-invalid-interactive }}
          <div class="fc-modal" role="dialog" aria-modal="true" {{on "click" this.close}}>
            <div class="frame fc-dbox" {{on "click" this.stop}}><button type="button" class="dlg-x" aria-label="Close" title="Close (Esc)" {{on "click" this.close}}>✕</button>
              {{#if (this.isDlg "text")}}
                <CanonHeading @text="Build from text" />
                <p class="hint">One step per line. Indent the branches under a question. This replaces the current diagram (Undo brings it back).</p>
                <CanonTextArea @value={{this.textVal}} @height={{280}} @onChange={{this.setText}} data-test-text />
                <details class="fmt">
                  <summary>How to write it</summary>
                  <pre>(Start)                      brackets = start/end
Check fees paid?             ending with ? = decision
  Yes: Enrol learner         indented lines are branches; "Yes:" labels the arrow
  No: Send reminder -&gt; Check fees paid?    -&gt; jumps to a step by name
[[Run enrolment workflow]]   double square brackets = sub-process
/Learner details/            slashes = input/output
{Enrolment form}             curly brackets = document
((A))                        double round brackets = connector circle
## Admissions                ## starts a swimlane; following steps go in it
// note                      lines starting // are ignored</pre>
                </details>
                {{#if this.textErr}}<div class="warn">{{this.textErr}}</div>{{/if}}
                <div class="acts2 even">
                  <CanonButton @text="Cancel" @onClick={{this.close}} />
                  <CanonButton @kind="primary" @text="Build diagram" @onClick={{this.buildText}} />
                </div>
              {{else if (this.isDlg "proj")}}
                <CanonHeading @text="Add to a project" />
                <p class="hint">Attaches this flowchart to a project in the <a href="../project-planner/">Project Planner</a>. It stays linked: changes you make here update the project's copy.</p>
                {{#each this.projects as |p|}}
                  <div class="fc-proj" data-test-proj>
                    <div><strong>{{p.name}}</strong> <span class="muted">{{p.status}}{{if p.linked " · already linked"}}</span></div>
                    {{#if p.done}}
                      <span class="badge ok">Added ✓</span> <a href="../project-planner/" {{on "click" (fn this.openProject p)}}>Open project</a>
                    {{else}}
                      {{#if p.linked}}<CanonButton @text="Update" @onClick={{fn this.addTo p}} />{{else}}<CanonButton @kind="primary" @text="Add" @onClick={{fn this.addTo p}} />{{/if}}
                    {{/if}}
                  </div>
                {{else}}
                  <p class="empty-note">No projects yet. Create one in the <a href="../project-planner/">Project Planner</a> first.</p>
                {{/each}}
                <div class="acts2 even"><CanonButton @text="Close" @onClick={{this.close}} /></div>
              {{else}}
                <CanonHeading @text="Shortcuts and tips" />
                <div class="tablewrap">
                  <table class="kb">
                    <tbody>
                      <tr><td>Add a shape</td><td>Drag from the left, or click it. Double-click empty space for a process step.</td></tr>
                      <tr><td>Edit text</td><td>Double-click, or select and press <kbd>Enter</kbd> / <kbd>F2</kbd>. <kbd>Shift</kbd>+<kbd>Enter</kbd> new line, <kbd>Esc</kbd> cancel.</td></tr>
                      <tr><td>Connect</td><td>Drag from a shape's dot to another shape (or to empty space to make a new step). Or select a shape and click a <b>+</b>.</td></tr>
                      <tr><td>Select several</td><td><kbd>Shift</kbd>+click, or <kbd>Shift</kbd>+drag on empty space. <kbd>Ctrl</kbd>+<kbd>A</kbd> selects all.</td></tr>
                      <tr><td>Undo / redo</td><td><kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Ctrl</kbd>+<kbd>Y</kbd></td></tr>
                      <tr><td>Copy / paste / duplicate</td><td><kbd>Ctrl</kbd>+<kbd>C</kbd> / <kbd>Ctrl</kbd>+<kbd>V</kbd> / <kbd>Ctrl</kbd>+<kbd>D</kbd></td></tr>
                      <tr><td>Delete</td><td><kbd>Delete</kbd> or <kbd>Backspace</kbd></td></tr>
                      <tr><td>Nudge</td><td>Arrow keys (hold <kbd>Shift</kbd> for 1px)</td></tr>
                      <tr><td>Zoom / pan</td><td><kbd>Ctrl</kbd>+wheel to zoom, drag empty space to pan, <b>Fit</b> to see everything</td></tr>
                      <tr><td>Keys</td><td>Add a <b>Key</b> (under Annotate) to explain colours, shapes and line styles. <b>Match everything</b> fills it from the diagram.</td></tr>
                    </tbody>
                  </table>
                </div>
                <div class="acts2 even"><CanonButton @text="Close" @onClick={{this.close}} /></div>
              {{/if}}
            </div>
          </div>
        {{/if}}
      </:default>
    </ToolPage>
  </template>

  stop = (e) => e.stopPropagation();
}
