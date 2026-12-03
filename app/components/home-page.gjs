// Home: search box that also takes files and pasted SQL, the tool groups, and the penguin rain.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { service } from '@ember/service';
import { on } from '@ember/modifier';
import { fn } from '@ember/helper';
import { htmlSafe } from '@ember/template';
import { modifier } from 'ember-modifier';
import { ROOT, categories, href, store, svgIcon, tools } from 'bi-toolkit/lib/site';
import { startRain } from 'bi-toolkit/lib/penguin-rain';

const TARGET = {
  plan: 'plan-reader',
  wf: 'workflow-viewer',
  sql: 'sql-checker',
  rdl: 'rdl-inspector',
  flow: 'flowchart',
  project: 'project-planner',
};

// What tool does this file / text belong to?
export function detect(name, text) {
  name = (name || '').toLowerCase();
  const t = String(text || '').slice(0, 4000);
  if (/\.sqlplan$/.test(name) || /<ShowPlanXML/i.test(t)) return 'plan';
  if (/\.rdlc?$/.test(name) || /<Report\b[^>]*reportdefinition/i.test(t)) return 'rdl';
  if (
    /\.(xoml|xaml|rules)$/.test(name) ||
    /<(SequentialWorkflowActivity|StateMachineWorkflowActivity|RuleDefinitions|Activity)\b/.test(t) ||
    /schemas\.microsoft\.com\/(winfx\/2006\/xaml\/workflow|netfx\/2009\/xaml\/activities)/.test(t)
  )
    return 'wf';
  if (/\.project\.json$/.test(name) || /"bitkProject"\s*:\s*1/.test(t)) return 'project';
  if (/\.flow\.json$/.test(name) || /^\s*\{\s*"bitkFlow"/.test(t)) return 'flow';
  if (/^\s*\{/.test(t) && /"nodes"\s*:/.test(t) && /"(source|edges)"\s*:/.test(t)) return 'flow';
  if (
    /\.sql$/.test(name) ||
    /^\s*(--|\/\*|SELECT\b|WITH\b|UPDATE\b|INSERT\b|DELETE\b|DECLARE\b|MERGE\b|CREATE\b|ALTER\b|EXEC\b|IF\b|SET\b|USE\b)/i.test(t)
  )
    return 'sql';
  return null;
}
function decode(buf) {
  const b = new Uint8Array(buf);
  let enc = 'utf-8';
  if (b[0] === 0xff && b[1] === 0xfe) enc = 'utf-16le';
  else if (b[0] === 0xfe && b[1] === 0xff) enc = 'utf-16be';
  else if (b.length > 1 && b[0] === 0x3c && b[1] === 0x00) enc = 'utf-16le';
  return new TextDecoder(enc).decode(b);
}

export default class HomePage extends Component {
  @service router;
  @tracked q = '';
  @tracked msg = '';
  @tracked over = false;
  @tracked closed = (() => {
    try {
      return JSON.parse(store.get('bitk.home.closed', '{}')) || {};
    } catch {
      return {};
    }
  })();

  root = ROOT;

  get groups() {
    const q = this.q.trim().toLowerCase();
    const out = [];
    categories().forEach((c, ci) => {
      const list = tools()
        .filter((t) => t.cat === c)
        .filter(
          (t) =>
            !q ||
            (t.name + ' ' + t.desc + ' ' + t.cat + ' ' + (t.tags || []).join(' ')).toLowerCase().includes(q),
        )
        .map((t) => {
          const svg = svgIcon(t.svg, 22);
          return {
            t,
            name: t.name,
            desc: t.desc,
            cat: t.cat,
            href: href(t),
            cls: 'ic c' + ((ci % 4) + 1),
            icon: htmlSafe(svg),
            txt: svg ? '' : t.icon,
          };
        });
      if (list.length) out.push({ key: c, name: c, items: list, open: !this.closed[c] });
    });
    if (q) {
      const all = out.flatMap((g) => g.items);
      return all.length ? [{ key: null, name: 'Matching tools', items: all, open: true }] : [];
    }
    return out;
  }
  get count() {
    return this.groups.reduce((n, g) => n + g.items.length, 0);
  }
  get head() {
    const n = this.count;
    return this.q.trim() ? n + ' matching tool' + (n === 1 ? '' : 's') : 'All tools';
  }
  plural = (n) => n + ' tool' + (n === 1 ? '' : 's');

  rain = modifier(() => startRain());
  drops = modifier(() => {
    const over = (e) => {
      e.preventDefault();
      this.over = true;
    };
    const leave = (e) => {
      e.preventDefault();
      if (e.type === 'drop' || e.target === document.documentElement) this.over = false;
    };
    const drop = (e) => this.readFiles(e.dataTransfer.files);
    ['dragenter', 'dragover'].forEach((ev) => document.addEventListener(ev, over));
    ['dragleave', 'drop'].forEach((ev) => document.addEventListener(ev, leave));
    document.addEventListener('drop', drop);
    return () => {
      ['dragenter', 'dragover'].forEach((ev) => document.removeEventListener(ev, over));
      ['dragleave', 'drop'].forEach((ev) => document.removeEventListener(ev, leave));
      document.removeEventListener('drop', drop);
    };
  });

  open(h) {
    if (/\/tools\/([^/]+)\/$/.test(h)) this.router.transitionTo('tool', /\/tools\/([^/]+)\/$/.exec(h)[1]);
    else window.location.href = h;
  }
  go(kind, files) {
    if (!kind) {
      this.msg = 'No tool for that yet. Supported: .sqlplan, .rdl, .xoml, .xaml, .rules, .sql, .flow.json or pasted SQL.';
      return;
    }
    if (!window.BITK || !window.BITK.give({ tool: kind, files })) {
      this.msg = "Couldn't pass that on; open the tool and load it there.";
      return;
    }
    const t = tools().find((x) => x.path === 'tools/' + TARGET[kind] + '/index.html');
    this.open(t ? href(t) : ROOT + 'tools/' + TARGET[kind] + '/index.html');
  }
  readFiles(list) {
    list = Array.from(list || []);
    if (!list.length) return;
    const out = [];
    let left = list.length;
    this.msg = 'Reading ' + list.length + ' file' + (list.length > 1 ? 's' : '') + '…';
    list.forEach((f, i) => {
      const r = new FileReader();
      r.onload = () => {
        out[i] = { name: f.name, text: decode(r.result) };
        if (--left) return;
        const kinds = out.map((o) => detect(o.name, o.text));
        const kind = kinds.filter(Boolean)[0] || null;
        if (kinds.some((k) => k && k !== kind)) {
          this.msg = 'Those files belong to different tools; drop them one tool at a time.';
          return;
        }
        this.go(kind, out);
      };
      r.readAsArrayBuffer(f);
    });
  }

  input = (e) => (this.q = e.target.value);
  keys = (e) => {
    if (e.key !== 'Enter') return;
    const v = this.q.trim();
    if (!v) return;
    const first = this.groups[0]?.items[0];
    if (first) return this.open(first.href);
    this.go(detect('', v) || 'sql', [{ name: 'pasted.sql', text: v }]);
  };
  paste = (e) => {
    const t = (e.clipboardData || window.clipboardData).getData('text');
    if (t && (t.length > 80 || /\n/.test(t))) {
      const k = detect('', t);
      if (k) {
        e.preventDefault();
        this.go(k, [{ name: k === 'sql' ? 'pasted.sql' : 'pasted', text: t }]);
      }
    }
  };
  choose = () => document.getElementById('homefile').click();
  picked = (e) => this.readFiles(e.target.files);
  fromClipboard = () => {
    const box = document.getElementById('homebox');
    if (!navigator.clipboard || !navigator.clipboard.readText) {
      this.msg = 'Your browser blocked clipboard access; press Ctrl+V in the box instead.';
      box.focus();
      return;
    }
    navigator.clipboard
      .readText()
      .then((t) => {
        const k = detect('', t);
        if (k) this.go(k, [{ name: k === 'sql' ? 'pasted.sql' : 'pasted', text: t }]);
        else {
          this.q = t.slice(0, 200);
          box.value = this.q;
        }
      })
      .catch(() => {
        this.msg = 'Clipboard access was blocked; press Ctrl+V in the box instead.';
        box.focus();
      });
  };
  lucky = () => {
    const all = tools();
    this.open(href(all[Math.floor(Math.random() * all.length)]));
  };
  toggled = (key, e) => {
    if (!key) return;
    // a group opening because it was just drawn open is not a change; only save real changes
    if (e.target.open === !this.closed[key]) return;
    const c = { ...this.closed };
    if (e.target.open) delete c[key];
    else c[key] = 1;
    this.closed = c;
    store.set('bitk.home.closed', JSON.stringify(c));
  };
  setAll = (open) => {
    const c = {};
    if (!open) categories().forEach((k) => (c[k] = 1));
    this.closed = c;
    store.set('bitk.home.closed', JSON.stringify(c));
  };
  tile = (item, e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    if (/\/tools\/([^/]+)\/$/.test(item.href)) {
      e.preventDefault();
      this.open(item.href);
      window.scrollTo(0, 0);
    }
  };

  <template>
    <section class="home-hero" {{this.rain}} {{this.drops}}>
      <div class="in">
        <div class="wordmark-wrap"><div class="wordmark">BI Toolkit</div></div>
        <div class="omni {{if this.over 'over'}}" id="omni">
          <input id="homebox" type="search" placeholder="Drop a file, search for a tool, paste in SQL" aria-label="Search tools, or paste text" autocomplete="off" value={{this.q}} {{on "input" this.input}} {{on "keydown" this.keys}} {{on "paste" this.paste}} />
          <div class="acts">
            <button type="button" {{on "click" this.choose}}>Choose a file</button>
            <button type="button" {{on "click" this.fromClipboard}}>Paste from clipboard</button>
            <button type="button" {{on "click" this.lucky}}>I'm feeling lucky</button>
          </div>
        </div>
        <input type="file" id="homefile" multiple hidden {{on "change" this.picked}} />
        <div class="omni-msg"><span>{{this.msg}}</span><span>.sqlplan · .rdl · .xoml · .xaml · .rules · .sql · .flow.json · React Flow JSON</span></div>
      </div>
    </section>
    <main>
      <details class="howto"><summary>How to use</summary>
        <ol>
          <li>Pick a tool from the list on the left or the tiles below. Click a group's heading to open or close it; the page remembers. Ctrl+K jumps to search.</li>
          <li>Or drop a file on the box above: a <code>.sqlplan</code> opens in the plan reader, an <code>.rdl</code> in the SSRS Report Inspector, <code>.xoml</code>/<code>.xaml</code>/<code>.rules</code> in the workflow viewer, <code>.sql</code> in the SQL Checker. Pasting a query does the same.</li>
          <li>Each tool has its own "How to use" box like this one; open it when you need it. The theme button at the top right switches between light, dark and auto.</li>
        </ol>
      </details>
      <div class="tagline">Small tools for SQL Server, EBS, ILR and SSRS work.</div>
      <div class="small-print">No logins, no tracking, nothing uploaded. Everything runs in your browser, so it's safe for live data.</div>

      <div class="bandbar">
        <span class="lbl">{{this.head}}</span>
        {{#unless this.q}}
          <button type="button" {{on "click" (fn this.setAll true)}}>Open all</button>
          <button type="button" {{on "click" (fn this.setAll false)}}>Close all</button>
        {{/unless}}
      </div>
      <div id="grid">
        {{#each this.groups key="name" as |g|}}
          <details class="band" data-cat={{g.key}} open={{g.open}} {{on "toggle" (fn this.toggled g.key)}}>
            <summary class="bh"><span class="chev" aria-hidden="true">&#9654;</span><span class="nm">{{g.name}}</span><span class="n">{{this.plural g.items.length}}</span></summary>
            <div class="tools">
              {{#each g.items key="name" as |t|}}
                <a class="tool" href={{t.href}} {{on "click" (fn this.tile t)}}>
                  <span class={{t.cls}} aria-hidden="true">{{#if t.txt}}{{t.txt}}{{else}}{{t.icon}}{{/if}}</span>
                  <div class="t">{{t.name}}</div>
                  <div class="d">{{t.desc}}</div>
                  {{#if this.q}}<div class="k">{{t.cat}}</div>{{/if}}
                </a>
              {{/each}}
            </div>
          </details>
        {{/each}}
      </div>
      {{#unless this.count}}<p class="empty">No tools match. Press Enter to check it as SQL instead.</p>{{/unless}}
    </main>
  </template>
}
