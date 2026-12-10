// Previs Builder: quick screen mock-ups from parts, in the toolkit's flat look (four colour schemes) or a plain wireframe. Engine in app/lib/previs.js.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { fn } from '@ember/helper';
import { on } from '@ember/modifier';
import { modifier } from 'ember-modifier';
import CanonRows from 'delphicanon/components/canon-rows';
import CanonRow from 'delphicanon/components/canon-row';
import CanonTextArea from 'delphicanon/components/canon-text-area';
import CanonTextCell from 'delphicanon/components/canon-text-cell';
import CanonMenuCell from 'delphicanon/components/canon-menu-cell';
import CanonSegmented from 'delphicanon/components/canon-segmented';
import CanonSwitch from 'delphicanon/components/canon-switch';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonButton from 'delphicanon/components/canon-button';
import ToolPage from '../tool-page';
import Remount from '../remount';
import {
  PARTS, PALETTES, LAYOUTS, areasFor, newPart, newScreen, newBoard, uid, boardHtml, aiPrompt, htmlFromReply, titleFromHtml,
  sealed, SANDBOX, readStore, writeStore, readProjects, attachBoard, attachHtml, syncLinked, sample,
} from 'bi-toolkit/lib/previs';
import { loadScript } from 'bi-toolkit/lib/site';

const TYPES = Object.keys(PARTS);
const LOOKS = [['toolkit', 'Toolkit'], ['wire', 'Wireframe']];
const PREVIEW_W = 1450;
const isEq = (a, b) => a === b;

function clone(x) {
  return JSON.parse(JSON.stringify(x));
}
function dl(text, name, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(text instanceof Blob ? text : new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 1000);
}
function fileName(s) {
  return (String(s || 'previs').replace(/[\\/:*?"<>|]+/g, '-').trim() || 'previs').slice(0, 80);
}

export default class PrevisBuilder extends Component {
  @tracked rev = 0; // bumped on every change; getters read it
  @tracked gen = 0; // remounts text cells when a different board/screen loads
  @tracked screenId = null;
  @tracked open = null; // part being edited
  @tracked whole = false;
  @tracked addType = 0;
  @tracked addArea = 1;
  @tracked dlg = null; // 'project' | 'ai' | 'paste'
  @tracked projIdx = 0;
  @tracked projMsg = '';
  @tracked pasted = '';
  @tracked pasteErr = '';
  @tracked useProject = false;
  @tracked sure = '';
  store = null;
  boardId = null;
  board = null;
  saveT = null;
  dragId = null;

  constructor() {
    super(...arguments);
    this.store = readStore();
    const hand = window.BITK && window.BITK.take();
    if (hand && hand.tool === 'previs-builder' && hand.board) {
      const id = uid('pb');
      this.store.boards[id] = { updated: Date.now(), board: hand.board };
      this.store.cur = id;
    }
    if (!this.store.cur || !this.store.boards[this.store.cur]) {
      const ids = Object.keys(this.store.boards);
      if (ids.length) this.store.cur = ids[0];
      else {
        const id = uid('pb');
        this.store.boards[id] = { updated: Date.now(), board: sample() };
        this.store.cur = id;
      }
    }
    this.pick(this.store.cur);
  }
  willDestroy() {
    super.willDestroy(...arguments);
    clearTimeout(this.saveT);
  }

  // ---------- storage ----------
  pick(id) {
    this.boardId = id;
    this.board = this.store.boards[id].board;
    this.store.cur = id;
    this.screenId = this.board.screens[0] && this.board.screens[0].id;
    this.open = null;
    this.gen++;
    this.rev++;
    writeStore(this.store);
  }
  changed(now) {
    this.rev++;
    clearTimeout(this.saveT);
    const go = () => {
      this.store.boards[this.boardId] = { updated: Date.now(), board: this.board };
      if (!writeStore(this.store)) alert("Couldn't save: this browser's storage is full.");
      syncLinked(this.boardId, this.board);
    };
    if (now) go();
    else this.saveT = setTimeout(go, 400);
  }

  // ---------- boards ----------
  get boardIds() {
    void this.rev;
    return Object.keys(this.store.boards).sort((a, b) => (this.store.boards[b].updated || 0) - (this.store.boards[a].updated || 0));
  }
  get boardNames() {
    return this.boardIds.map((k) => this.store.boards[k].board.title || 'Untitled');
  }
  get boardIndex() {
    return this.boardIds.indexOf(this.boardId);
  }
  pickBoard = (i) => this.pick(this.boardIds[i]);
  addBoard = (b) => {
    const id = uid('pb');
    this.store.boards[id] = { updated: Date.now(), board: b };
    this.pick(id);
  };
  newBoard = () => this.addBoard(newBoard('New previs'));
  copyBoard = () => this.addBoard(Object.assign(clone(this.board), { title: this.board.title + ' (copy)' }));
  example = () => this.addBoard(sample());
  delBoard = () => {
    if (this.sure !== 'board') {
      this.sure = 'board';
      setTimeout(() => (this.sure = ''), 4000);
      return;
    }
    this.sure = '';
    delete this.store.boards[this.boardId];
    const ids = Object.keys(this.store.boards);
    if (!ids.length) {
      const id = uid('pb');
      this.store.boards[id] = { updated: Date.now(), board: newBoard('New previs') };
      ids.push(id);
    }
    this.pick(ids[0]);
  };
  get title() {
    void this.rev;
    return this.board.title;
  }
  setTitle = (v) => {
    this.board.title = v;
    this.changed();
  };
  get lookIdx() {
    void this.rev;
    return this.board.look === 'wire' ? 1 : 0;
  }
  get lookNames() {
    return LOOKS.map((l) => l[1]);
  }
  setLook = (i) => {
    this.board.look = LOOKS[i][0];
    this.changed();
  };
  get palNames() {
    return Object.keys(PALETTES).map((k) => PALETTES[k].name);
  }
  get palIdx() {
    void this.rev;
    return Math.max(0, Object.keys(PALETTES).indexOf(this.board.palette || 'aurora'));
  }
  get isToolkit() {
    void this.rev;
    return this.board.look !== 'wire';
  }
  setPal = (i) => {
    this.board.palette = Object.keys(PALETTES)[i];
    this.changed();
  };
  setAbout = (v) => {
    this.board.about = v;
    this.changed();
  };

  // ---------- screens ----------
  get screen() {
    void this.rev;
    return this.board.screens.find((s) => s.id === this.screenId) || this.board.screens[0];
  }
  get screens() {
    void this.rev;
    return this.board.screens.map((s, i) => ({ id: s.id, name: s.name || 'Screen ' + (i + 1), on: s === this.screen }));
  }
  pickScreen = (id) => {
    this.screenId = id;
    this.open = null;
    this.gen++;
  };
  addScreen = () => {
    const s = newScreen('Screen ' + (this.board.screens.length + 1));
    this.board.screens.push(s);
    this.pickScreen(s.id);
    this.changed();
  };
  copyScreen = () => {
    const s = clone(this.screen);
    s.id = uid('s');
    s.name += ' (copy)';
    s.blocks.forEach((b) => (b.id = uid('b')));
    this.board.screens.splice(this.board.screens.indexOf(this.screen) + 1, 0, s);
    this.pickScreen(s.id);
    this.changed();
  };
  moveScreen = (d) => {
    const a = this.board.screens, i = a.indexOf(this.screen), j = i + d;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
    this.changed();
  };
  delScreen = () => {
    if (this.board.screens.length < 2) return;
    if (this.sure !== 'screen') {
      this.sure = 'screen';
      setTimeout(() => (this.sure = ''), 4000);
      return;
    }
    this.sure = '';
    const a = this.board.screens, i = a.indexOf(this.screen);
    a.splice(i, 1);
    this.pickScreen(a[Math.max(0, i - 1)].id);
    this.changed();
  };
  get canDelScreen() {
    void this.rev;
    return this.board.screens.length > 1;
  }
  setScreenName = (v) => {
    this.screen.name = v;
    this.changed();
  };
  setScreenNotes = (v) => {
    this.screen.notes = v;
    this.changed();
  };
  get layoutNames() {
    return LAYOUTS.map((l) => l[1]);
  }
  get layoutIdx() {
    void this.rev;
    return Math.max(0, LAYOUTS.findIndex((l) => l[0] === this.screen.layout));
  }
  setLayout = (i) => {
    const s = this.screen, n = LAYOUTS[i][0].split(':').length;
    s.layout = LAYOUTS[i][0];
    s.blocks.forEach((b) => {
      if (b.area !== 'top' && +b.area > n) b.area = String(n);
    });
    this.changed();
  };

  // ---------- parts ----------
  get areas() {
    void this.rev;
    return areasFor(this.screen.layout);
  }
  get parts() {
    void this.rev;
    const areas = this.areas;
    // shown grouped in the order they appear on the screen: top strip, then each column
    return areas.flatMap(([a, aname]) =>
      this.screen.blocks
        .filter((b) => String(b.area) === a)
        .map((b) => ({
          id: b.id,
          name: PARTS[b.type].name,
          area: aname,
          summary: this.summary(b),
          open: this.open === b.id,
          areaIdx: areas.findIndex((x) => x[0] === String(b.area)),
          fields: PARTS[b.type].fields.map(([k, label, kind, ph]) => ({ k, label, kind, ph, v: b[k] == null ? '' : String(b[k]), id: b.id + '-' + k })),
        })),
    );
  }
  summary(b) {
    const f = PARTS[b.type].fields.find(([k]) => b[k] !== '' && b[k] != null && typeof b[k] === 'string');
    return f ? String(b[f[0]]).split('\n')[0].slice(0, 48) : '';
  }
  get areaNames() {
    return this.areas.map((a) => a[1]);
  }
  get typeNames() {
    return TYPES.map((t) => PARTS[t].name);
  }
  setAddType = (i) => (this.addType = i);
  setAddArea = (i) => (this.addArea = i);
  addPart = () => {
    const a = this.areas[Math.min(this.addArea, this.areas.length - 1)][0];
    const b = newPart(TYPES[this.addType], a);
    this.screen.blocks.push(b);
    this.open = b.id;
    this.changed();
  };
  block(id) {
    return this.screen.blocks.find((b) => b.id === id);
  }
  toggle = (id) => (this.open = this.open === id ? null : id);
  setArea = (id, i) => {
    this.block(id).area = this.areas[i][0];
    this.changed();
  };
  setField = (id, k, kind, e) => {
    const v = e.target.value;
    this.block(id)[k] = kind === 'num' ? (v === '' ? '' : +v || 0) : v;
    this.changed();
  };
  movePart = (id, d) => {
    // move within the same area, past the next part in that area
    const all = this.screen.blocks, b = this.block(id), same = all.filter((x) => x.area === b.area), k = same.indexOf(b) + d;
    if (k < 0 || k >= same.length) return;
    const other = same[k], i = all.indexOf(b), j = all.indexOf(other);
    [all[i], all[j]] = [all[j], all[i]];
    this.changed();
  };
  delPart = (id) => {
    const all = this.screen.blocks;
    all.splice(all.indexOf(this.block(id)), 1);
    if (this.open === id) this.open = null;
    this.changed();
  };
  dupPart = (id) => {
    const all = this.screen.blocks, b = clone(this.block(id));
    b.id = uid('b');
    all.splice(all.indexOf(this.block(id)) + 1, 0, b);
    this.open = b.id;
    this.changed();
  };
  // drag a part's handle onto another part to drop it there (it joins that part's area)
  dragStart = (id, e) => {
    this.dragId = id;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  };
  dragOver = (e) => {
    if (this.dragId) {
      e.preventDefault();
      e.currentTarget.classList.add('over');
    }
  };
  dragLeave = (e) => e.currentTarget.classList.remove('over');
  drop = (id, e) => {
    e.preventDefault();
    e.currentTarget.classList.remove('over');
    const from = this.dragId;
    this.dragId = null;
    if (!from || from === id) return;
    const all = this.screen.blocks, b = this.block(from), t = this.block(id);
    all.splice(all.indexOf(b), 1);
    b.area = t.area;
    all.splice(all.indexOf(t), 0, b);
    this.changed();
  };
  dragEnd = () => (this.dragId = null);

  // ---------- preview ----------
  get html() {
    void this.rev;
    return boardHtml(this.board, this.whole ? {} : { only: this.screen.id });
  }
  setWhole = (v) => (this.whole = v);
  // Our own HTML (escaped, no scripts) in a frame that allows same-origin but no scripts, so clicks on a part can open it here
  preview = modifier((el, [html, open]) => {
    const f = el.querySelector('iframe');
    const fit = () => {
      const s = el.clientWidth / PREVIEW_W;
      f.style.transform = `scale(${s})`;
      const h = f.contentDocument && f.contentDocument.documentElement ? f.contentDocument.documentElement.scrollHeight : 900;
      f.style.height = h + 'px';
      el.style.height = Math.ceil(h * s) + 'px';
    };
    const onload = () => {
      fit();
      const d = f.contentDocument;
      if (!d) return;
      d.addEventListener('click', (e) => {
        const p = e.target.closest && e.target.closest('[data-part]');
        const s = e.target.closest && e.target.closest('[data-screen]');
        if (s && s.getAttribute('data-screen') !== this.screenId) this.pickScreen(s.getAttribute('data-screen'));
        if (p) {
          this.open = p.getAttribute('data-part');
          requestAnimationFrame(() => {
            const row = document.querySelector(`[data-row="${this.open}"]`);
            if (row) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          });
        }
      });
      if (open) {
        const sel = d.querySelector(`[data-part="${open}"]`);
        if (sel) sel.style.outline = '2px dashed #e07b00';
      }
    };
    f.addEventListener('load', onload, { once: true });
    f.srcdoc = html;
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  });

  // ---------- exports ----------
  get base() {
    void this.rev;
    return fileName(this.board.title);
  }
  dlHtml = () => dl(boardHtml(this.board), this.base + '.html', 'text/html');
  copyHtml = () => navigator.clipboard && navigator.clipboard.writeText(boardHtml(this.board));
  dlJson = () => dl(JSON.stringify({ bitkPrevis: 1, board: this.board }, null, 1), this.base + '.previs.json', 'application/json');
  openJson = () => document.getElementById('pvOpen').click();
  fileChosen = (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    f.text().then((t) => {
      try {
        const j = JSON.parse(t), b = j.board || j;
        if (!b || !Array.isArray(b.screens)) throw new Error('no screens');
        this.addBoard(b);
      } catch {
        // an HTML file: offer to store it in a project
        if (/<(html|body|div)[\s>]/i.test(t)) {
          this.pasted = t;
          this.pasteErr = '';
          this.dlg = 'paste';
        } else alert(f.name + " isn't a previs saved from this tool or an HTML file.");
      }
    });
  };
  // PNG: draw the page into an SVG <foreignObject>, then onto a canvas
  dlPng = async () => {
    const page = new DOMParser().parseFromString(boardHtml(this.board), 'text/html');
    const style = page.querySelector('style').textContent;
    const body = new XMLSerializer().serializeToString(page.querySelector('.pv'));
    const probe = document.createElement('iframe');
    probe.style.cssText = `position:absolute;left:-20000px;top:0;width:${PREVIEW_W}px;height:100px;border:0`;
    probe.setAttribute('sandbox', 'allow-same-origin');
    document.body.appendChild(probe);
    probe.srcdoc = boardHtml(this.board);
    await new Promise((r) => probe.addEventListener('load', r, { once: true }));
    const h = probe.contentDocument.documentElement.scrollHeight;
    const bg = getComputedStyle(probe.contentDocument.body).backgroundColor;
    probe.remove();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PREVIEW_W}" height="${h}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="background:${bg}"><style>${style.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</style>${body}</div></foreignObject></svg>`;
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    const c = document.createElement('canvas'), k = 2;
    c.width = PREVIEW_W * k;
    c.height = h * k;
    const g = c.getContext('2d');
    g.scale(k, k);
    g.drawImage(img, 0, 0);
    c.toBlob((b) => dl(b, this.base + '.png'), 'image/png');
  };

  // ---------- projects ----------
  get projects() {
    void this.dlg;
    const ps = readProjects();
    if (!ps) return [];
    return Object.keys(ps.projects)
      .map((k) => ps.projects[k])
      .sort((a, b) => (b.updated || '').localeCompare(a.updated || ''))
      .map((p) => ({ id: p.id, name: p.name, linked: (p.previs || []).some((e) => e.boardId === this.boardId) }));
  }
  get projectNames() {
    return this.projects.map((p) => p.name + (p.linked ? ' (already has this previs)' : ''));
  }
  setProj = (i) => (this.projIdx = i);
  openProjectDlg = () => {
    this.projIdx = 0;
    this.projMsg = '';
    this.dlg = 'project';
  };
  saveToProject = () => {
    const p = this.projects[this.projIdx];
    if (!p) return;
    this.changed(true);
    const r = attachBoard(p.id, this.boardId, this.board);
    this.projMsg = r ? 'Saved to ' + r.name + '. It updates there as you keep editing.' : "Couldn't save (browser storage full?).";
  };
  openPlanner = () => {
    const ps = readProjects(), p = this.projects[this.projIdx];
    if (ps && p) {
      ps.cur = p.id;
      try {
        localStorage.setItem('bitk.projects.v1', JSON.stringify(ps));
      } catch {
        /* ignore */
      }
    }
    window.open('../project-planner/', '_blank');
  };

  // ---------- AI prompt + paste back ----------
  setUseProject = (v) => (this.useProject = v);
  get prompt() {
    void this.rev;
    let extra = '';
    if (this.useProject) {
      const ps = readProjects(), p = this.projects[this.projIdx] && ps && ps.projects[this.projects[this.projIdx].id];
      if (p) extra = 'Project: ' + p.name + (p.summary ? '\n' + p.summary : '');
    }
    return aiPrompt(this.board, extra);
  }
  openAi = () => {
    this.projIdx = 0;
    this.dlg = 'ai';
  };
  copyPrompt = () => navigator.clipboard && navigator.clipboard.writeText(this.prompt);
  openPaste = () => {
    this.pasted = '';
    this.pasteErr = '';
    this.projMsg = '';
    this.dlg = 'paste';
  };
  setPasted = (v) => {
    this.pasted = v;
    this.pasteErr = '';
  };
  get pastedHtml() {
    return htmlFromReply(this.pasted);
  }
  get pastedTitle() {
    return titleFromHtml(this.pastedHtml, this.board.title);
  }
  get sealedPaste() {
    return sealed(this.pastedHtml);
  }
  dlPasted = () => {
    const h = this.pastedHtml;
    if (!h) return (this.pasteErr = "Couldn't find any HTML in what you pasted.");
    dl(h, fileName(this.pastedTitle) + '.html', 'text/html');
  };
  savePasted = () => {
    const h = this.pastedHtml, p = this.projects[this.projIdx];
    if (!h) return (this.pasteErr = "Couldn't find any HTML in what you pasted.");
    if (!p) return (this.pasteErr = 'Make a project in the Project Planner first.');
    attachHtml(p.id, this.pastedTitle, h).then((r) => (this.projMsg = r ? 'Saved to ' + r.name + '.' : "Couldn't save."));
  };
  close = () => (this.dlg = null);
  stop = (e) => e.stopPropagation();
  // Esc closes the open window
  escape = modifier(() => {
    const k = (e) => {
      if (e.key === 'Escape') this.close();
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  });
  isDlg = (d) => this.dlg === d;
  sandbox = SANDBOX;
  isSure = (k) => this.sure === k;

  <template>
    <ToolPage @title="Previs Builder" @steps={{8}}>
      <:lead>Sketch screens before you build them: add parts like a calendar, a table or a form, fill them in, and see a clean mock-up or a plain wireframe as you go. Save it with a project, download it, or ask an AI chat to make a richer one from your draft.</:lead>
      <:howto>
        <ol>
          <li>A <strong>board</strong> holds one or more <strong>screens</strong>, each with a label (e.g. "Staff: Book a room", "Facilities: Booking requests"). Pick the <strong>Toolkit</strong> look (in Aurora, Antarctica, Galápagos or Aotearoa colours) or a plain <strong>Wireframe</strong> for the whole board.</li>
          <li>Each screen has a <strong>top strip</strong> (header, title, steps) and 1–3 <strong>columns</strong>. Choose the layout, then add parts to the top strip or a column.</li>
          <li>Click a part to fill it in. Lists are one item per line; tables use <code>|</code> between cells, <code>[x]</code> for a ticked box and <code>!</code> to highlight a cell. <code>Room G12 // Ground floor</code> shows two lines in one cell.</li>
          <li>Drag a part by its handle (⋮⋮) onto another part to move it there, or use the arrows. Click anything in the preview to jump to it.</li>
          <li><strong>Notes</strong> under each screen are for explaining the route you're proposing (tables, who uses it, what happens next).</li>
          <li><strong>Save to project</strong> keeps the board in a Project Planner project (Previs tab). It updates there as you keep editing.</li>
          <li><strong>AI prompt</strong> turns your draft into a prompt for Claude, ChatGPT or Copilot asking for a richer one-file mock-up. Paste the answer into <strong>Paste HTML</strong> to preview it safely and store it with a project.</li>
          <li>Use made-up names and IDs only. Everything stays in this browser until you download it or save it to a project.</li>
        </ol>
      </:howto>
      <:default>
        <div class="pvb">
          <div class="pvb-ed">
            <div class="frame">
              <CanonHeading @text="Board" />
              <CanonRows>
                <CanonRow @title="Previs" @form="flush"><CanonMenuCell @items={{this.boardNames}} @selected={{this.boardIndex}} @label="Previs board" @onChange={{this.pickBoard}} /></CanonRow>
                <CanonRow @title="Title" @form="flush"><Remount @key={{this.gen}}><CanonTextCell @value={{this.title}} @onChange={{this.setTitle}} data-test-pvtitle /></Remount></CanonRow>
                <CanonRow @title="Look" @form="flush"><CanonSegmented @items={{this.lookNames}} @selected={{this.lookIdx}} @onChange={{this.setLook}} /></CanonRow>
                {{#if this.isToolkit}}<CanonRow @title="Colours" @form="flush"><CanonMenuCell @items={{this.palNames}} @selected={{this.palIdx}} @label="Colours" @onChange={{this.setPal}} /></CanonRow>{{/if}}
              </CanonRows>
              <Remount @key={{this.gen}}><CanonTextArea @value={{this.board.about}} @height={{64}} @placeholder="What this previs is for (shown at the top)" @onChange={{this.setAbout}} /></Remount>
              <div class="acts2 even">
                <CanonButton @text="New" @onClick={{this.newBoard}} />
                <CanonButton @text="Copy" @onClick={{this.copyBoard}} />
                <CanonButton @text="Example" @onClick={{this.example}} />
                <CanonButton @text={{if (this.isSure "board") "Click again" "Delete"}} @kind={{if (this.isSure "board") "primary" "secondary"}} @onClick={{this.delBoard}} />
              </div>
            </div>

            <div class="frame">
              <CanonHeading @text="Screens" />
              <div class="pv-chips" role="group" aria-label="Screens">
                {{#each this.screens key="id" as |s|}}
                  <button type="button" aria-pressed={{if s.on "true" "false"}} class={{if s.on "on"}} {{on "click" (fn this.pickScreen s.id)}}>{{s.name}}</button>
                {{/each}}
                <button type="button" class="add" {{on "click" this.addScreen}} data-test-addscreen>+ Screen</button>
              </div>
              <CanonRows>
                <CanonRow @title="Label" @form="flush"><Remount @key={{this.gen}}><CanonTextCell @value={{this.screen.name}} @onChange={{this.setScreenName}} /></Remount></CanonRow>
                <CanonRow @title="Layout" @form="flush"><CanonMenuCell @items={{this.layoutNames}} @selected={{this.layoutIdx}} @label="Layout" @onChange={{this.setLayout}} /></CanonRow>
              </CanonRows>
              <Remount @key={{this.gen}}><CanonTextArea @value={{this.screen.notes}} @height={{64}} @placeholder="Notes under this screen: the route, tables used, who does what" @onChange={{this.setScreenNotes}} /></Remount>
              <div class="acts2 even">
                <CanonButton @text="◀ Move" @onClick={{fn this.moveScreen -1}} />
                <CanonButton @text="Move ▶" @onClick={{fn this.moveScreen 1}} />
                <CanonButton @text="Copy screen" @onClick={{this.copyScreen}} />
                <CanonButton @text={{if (this.isSure "screen") "Click again" "Delete"}} @disabled={{if this.canDelScreen false true}} @onClick={{this.delScreen}} />
              </div>
            </div>

            <div class="frame">
              <CanonHeading @text="Parts on this screen" />
              <div class="pv-parts" data-test-parts>
                {{#each this.parts key="id" as |p|}}
                  <div class="pv-part {{if p.open 'open'}}" data-row={{p.id}} {{on "dragover" this.dragOver}} {{on "dragleave" this.dragLeave}} {{on "drop" (fn this.drop p.id)}}>
                    <div class="pv-ph">
                      <span class="grip" draggable="true" title="Drag onto another part to move it" aria-hidden="true" {{on "dragstart" (fn this.dragStart p.id)}} {{on "dragend" this.dragEnd}}>⋮⋮</span>
                      <button type="button" class="nm" aria-expanded={{if p.open "true" "false"}} {{on "click" (fn this.toggle p.id)}}><b>{{p.name}}</b> <span>{{p.area}}{{if p.summary " · "}}{{p.summary}}</span></button>
                      <button type="button" class="ic" title="Move up" aria-label="Move {{p.name}} up" {{on "click" (fn this.movePart p.id -1)}}>↑</button>
                      <button type="button" class="ic" title="Move down" aria-label="Move {{p.name}} down" {{on "click" (fn this.movePart p.id 1)}}>↓</button>
                      <button type="button" class="ic" title="Copy" aria-label="Copy {{p.name}}" {{on "click" (fn this.dupPart p.id)}}>⧉</button>
                      <button type="button" class="ic" title="Remove" aria-label="Remove {{p.name}}" {{on "click" (fn this.delPart p.id)}}>✕</button>
                    </div>
                    {{#if p.open}}
                      <div class="pv-pf">
                        <label class="fld"><span>Where</span><CanonMenuCell @items={{this.areaNames}} @selected={{p.areaIdx}} @label="Where" @onChange={{fn this.setArea p.id}} /></label>
                        {{#each p.fields key="k" as |f|}}
                          <label class="fld" for={{f.id}}><span>{{f.label}}</span>
                            {{#if (isEq f.kind "lines")}}
                              <textarea id={{f.id}} rows="4" placeholder={{f.ph}} spellcheck="false" {{on "input" (fn this.setField p.id f.k f.kind)}}>{{f.v}}</textarea>
                            {{else}}
                              <input id={{f.id}} type={{if (isEq f.kind "num") "number" "text"}} value={{f.v}} placeholder={{f.ph}} {{on "input" (fn this.setField p.id f.k f.kind)}} />
                            {{/if}}
                          </label>
                        {{/each}}
                      </div>
                    {{/if}}
                  </div>
                {{else}}
                  <p class="empty-note">No parts yet. Add one below.</p>
                {{/each}}
              </div>
              <CanonRows>
                <CanonRow @title="Add" @form="flush"><CanonMenuCell @items={{this.typeNames}} @selected={{this.addType}} @label="Part to add" @onChange={{this.setAddType}} /></CanonRow>
                <CanonRow @title="To" @form="flush"><CanonMenuCell @items={{this.areaNames}} @selected={{this.addArea}} @label="Where to add it" @onChange={{this.setAddArea}} /></CanonRow>
              </CanonRows>
              <div class="acts2"><CanonButton @kind="primary" @text="Add part" @onClick={{this.addPart}} data-test-addpart /></div>
            </div>
          </div>

          <div class="pvb-pv">
            <div class="frame">
              <CanonHeading @text={{if this.whole "Whole board" "This screen"}} />
              <CanonRows><CanonRow @title="Show the whole board"><CanonSwitch @on={{this.whole}} @onChange={{this.setWhole}} /></CanonRow></CanonRows>
              <div class="pv-prev" data-test-preview {{this.preview this.html this.open}}><iframe title="Preview" sandbox="allow-same-origin" width="1450"></iframe></div>
              <div class="acts2 even">
                <CanonButton @kind="primary" @text="Save to project…" @onClick={{this.openProjectDlg}} />
                <CanonButton @text="AI prompt…" @onClick={{this.openAi}} />
                <CanonButton @text="Paste HTML…" @onClick={{this.openPaste}} />
                <CanonButton @text="Download HTML" @onClick={{this.dlHtml}} />
                <CanonButton @text="Download PNG" @onClick={{this.dlPng}} />
                <CanonButton @text="Copy HTML" @flashesCopied={{true}} @onClick={{this.copyHtml}} />
                <CanonButton @text="Save file" @onClick={{this.dlJson}} />
                <CanonButton @text="Open file" @onClick={{this.openJson}} />
              </div>
              <input type="file" id="pvOpen" accept=".json,.html,.htm" hidden aria-label="Open a previs file" {{on "change" this.fileChosen}} />
            </div>
          </div>
        </div>

        {{#if this.dlg}}
          {{! template-lint-disable no-invalid-interactive }}
          <div class="fc-modal" role="dialog" aria-modal="true" {{this.escape}} {{on "click" this.close}}>
            <div class="frame fc-dbox pv-dbox" {{on "click" this.stop}}><button type="button" class="dlg-x" aria-label="Close" title="Close (Esc)" {{on "click" this.close}}>✕</button>
              {{#if (this.isDlg "project")}}
                <CanonHeading @text="Save to a project" />
                {{#if this.projects.length}}
                  <CanonRows><CanonRow @title="Project" @form="flush"><CanonMenuCell @items={{this.projectNames}} @selected={{this.projIdx}} @label="Project" @onChange={{this.setProj}} /></CanonRow></CanonRows>
                  <p class="hint">It shows in the project's <strong>Previs</strong> tab and keeps updating there while you edit it here.</p>
                  {{#if this.projMsg}}<p class="ok">{{this.projMsg}}</p>{{/if}}
                  <div class="acts2 even">
                    <CanonButton @text="Close" @onClick={{this.close}} />
                    {{#if this.projMsg}}<CanonButton @text="Open the Project Planner" @onClick={{this.openPlanner}} />{{/if}}
                    <CanonButton @kind="primary" @text="Save" @onClick={{this.saveToProject}} />
                  </div>
                {{else}}
                  <p class="hint">No projects in this browser yet. Make one in the <a href="../project-planner/">Project Planner</a> first.</p>
                  <div class="acts2 even"><CanonButton @text="Close" @onClick={{this.close}} /></div>
                {{/if}}
              {{else if (this.isDlg "ai")}}
                <CanonHeading @text="AI prompt" />
                <p class="hint">Copy this into Claude, ChatGPT, Copilot or Gemini. It describes your draft and asks for a single self-contained HTML file. Then use <strong>Paste HTML</strong> to bring the answer back. Don't add real learner or staff details.</p>
                {{#if this.projects.length}}
                  <CanonRows>
                    <CanonRow @title="Add the project's summary"><CanonSwitch @on={{this.useProject}} @onChange={{this.setUseProject}} /></CanonRow>
                    {{#if this.useProject}}<CanonRow @title="Project" @form="flush"><CanonMenuCell @items={{this.projectNames}} @selected={{this.projIdx}} @label="Project" @onChange={{this.setProj}} /></CanonRow>{{/if}}
                  </CanonRows>
                {{/if}}
                <pre class="pv-prompt" data-test-prompt>{{this.prompt}}</pre>
                <div class="acts2 even">
                  <CanonButton @text="Close" @onClick={{this.close}} />
                  <CanonButton @text="Paste the answer…" @onClick={{this.openPaste}} />
                  <CanonButton @kind="primary" @text="Copy prompt" @flashesCopied={{true}} @onClick={{this.copyPrompt}} />
                </div>
              {{else}}
                <CanonHeading @text="Paste HTML" />
                <p class="hint">Paste an AI chat's answer (the HTML, with or without the chat around it) or any previs HTML file. It's shown in a sealed frame: it can't reach the internet or read anything in this toolkit.</p>
                <CanonTextArea @value={{this.pasted}} @height={{120}} @placeholder="<!DOCTYPE html>…" @onChange={{this.setPasted}} spellcheck="false" data-test-paste />
                {{#if this.pastedHtml}}
                  <div class="pv-sealed"><iframe title="Pasted previs" sandbox={{this.sandbox}} srcdoc={{this.sealedPaste}} data-test-sealed></iframe></div>
                  {{#if this.projects.length}}
                    <CanonRows><CanonRow @title="Save to project" @form="flush"><CanonMenuCell @items={{this.projectNames}} @selected={{this.projIdx}} @label="Project" @onChange={{this.setProj}} /></CanonRow></CanonRows>
                  {{/if}}
                {{/if}}
                {{#if this.pasteErr}}<div class="warn">{{this.pasteErr}}</div>{{/if}}
                {{#if this.projMsg}}<p class="ok">{{this.projMsg}}</p>{{/if}}
                <div class="acts2 even">
                  <CanonButton @text="Close" @onClick={{this.close}} />
                  <CanonButton @text="Download .html" @onClick={{this.dlPasted}} />
                  <CanonButton @kind="primary" @text="Save to project" @onClick={{this.savePasted}} />
                </div>
              {{/if}}
            </div>
          </div>
        {{/if}}
      </:default>
    </ToolPage>
  </template>
}

