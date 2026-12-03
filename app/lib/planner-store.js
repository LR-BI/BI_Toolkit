// Read and update queries in the Project Planner's saved projects (this browser only).
const PSTORE = 'bitk.projects.v1';
function readAll() {
  try {
    const s = JSON.parse(localStorage.getItem(PSTORE) || 'null');
    return s && s.projects ? s : null;
  } catch {
    return null;
  }
}
// origin: { project, query } from a hand-off
export function findQuery(origin) {
  const ps = origin && origin.project && readAll(), p = ps && ps.projects[origin.project];
  const q = p && (p.queries || []).find((x) => x.id === origin.query);
  return q ? { ps, p, q } : null;
}
// Save new SQL into the query, keeping the last 30 versions. Returns false if storage is full.
export function saveQuery(origin, text, desc) {
  const t = findQuery(origin);
  if (!t) return false;
  const now = new Date().toISOString();
  t.q.hist = t.q.hist || [];
  if (t.q.sql && t.q.sql !== text) {
    t.q.hist.push({ at: t.q.updated || now, sql: t.q.sql });
    if (t.q.hist.length > 30) t.q.hist.splice(0, t.q.hist.length - 30);
  }
  t.q.sql = text;
  t.q.updated = now;
  t.p.updated = now;
  if (!t.q.desc && desc) t.q.desc = desc;
  try {
    localStorage.setItem(PSTORE, JSON.stringify(t.ps));
    return true;
  } catch {
    return false;
  }
}

// Whole Project Planner store, for tools that add projects or queries
export function readProjects() {
  try {
    return JSON.parse(localStorage.getItem(PSTORE) || 'null') || { cur: null, projects: {} };
  } catch {
    return { cur: null, projects: {} };
  }
}
export function writeProjects(ps) {
  try {
    localStorage.setItem(PSTORE, JSON.stringify(ps));
    return true;
  } catch {
    return false;
  }
}
export function projectList() {
  const ps = readProjects();
  return Object.keys(ps.projects).map((k) => ps.projects[k]).sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
}
// The Project Planner's GitHub settings (repo, branch, folder, token if remembered)
export function plannerGh() {
  try {
    return JSON.parse(localStorage.getItem('bitk.projects.github') || sessionStorage.getItem('bitk.projects.github') || 'null') || {};
  } catch {
    return {};
  }
}
