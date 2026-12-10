// Shared site data and helpers for the Ember app.
// Tool list, categories, icons, version and changelog come from public/assets/tools.js
// (loaded in index.html), so the Ember pages and the not-yet-ported pages share one list.
import config from 'bi-toolkit/config/environment';

export const ROOT = config.rootURL;

// Tools rebuilt in Ember. Every other tool is still the plain page in public/tools/<id>/.
export const PORTED = new Set(['password', 'list-to-sql', 'learner-digit-checker', 'fe-dates', 'result-diff', 'ssrs-expressions', 'sql-notes', 'ontrack-helper', 'safe-change', 'ebs-fixer', 'excel-to-ssrs', 'rdl-datasets', 'rdl-inspector', 'plan-reader', 'schema-map', 'sql-checker', 'ontrack-builder', 'query-erd', 'workflow-viewer', 'flowchart', 'project-planner', 'erd-builder', 'previs-builder']);

export function tools() {
  return window.TOOLS || [];
}
export function categories() {
  const cats = (window.CATEGORIES || []).slice();
  tools().forEach((t) => {
    if (!cats.includes(t.cat)) cats.push(t.cat);
  });
  return cats;
}
export function toolId(t) {
  const m = /^tools\/([^/]+)\//.exec(t.path);
  return m ? m[1] : t.path;
}
export function toolById(id) {
  return tools().find((t) => toolId(t) === id) || null;
}
export function href(t) {
  return PORTED.has(toolId(t)) ? ROOT + 'tools/' + toolId(t) + '/' : ROOT + t.path;
}
export function svgIcon(key, size) {
  const paths = (window.TOOL_ICONS || {})[key];
  if (!paths) return '';
  return (
    '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size +
    '" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
    paths + '</svg>'
  );
}
export function version() {
  return window.BITK_VERSION || '';
}

// Load a plain script from public/ once (the tool libraries such as fixer.js)
const loaded = {};
export function loadScript(path) {
  if (!loaded[path])
    loaded[path] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      const b = document.querySelector('meta[name="bitk-build"]');
      s.src = ROOT + path + (b ? '?v=' + b.content : '');
      s.onload = resolve;
      s.onerror = () => reject(new Error('Could not load ' + path));
      document.head.appendChild(s);
    });
  return loaded[path];
}

// Stored in this browser only; ignores storage errors (private mode etc.)
export const store = {
  get(k, d = null) {
    try {
      const v = localStorage.getItem(k);
      return v === null ? d : v;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      if (v === null || v === '') localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch {
      /* ignore */
    }
  },
};
