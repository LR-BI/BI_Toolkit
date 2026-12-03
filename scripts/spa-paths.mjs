// After `vite build`: give every rebuilt tool its own copy of the app's index.html at
// dist/tools/<id>/index.html (replacing the old page), so tools.lwr.fyi/tools/<id>/ keeps working
// on GitHub Pages, and add 404.html so any other unknown link still boots the app.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const site = readFileSync('app/lib/site.js', 'utf8');
const m = /PORTED = new Set\(\[([^\]]*)\]\)/.exec(site);
const ids = m ? [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]) : [];
const html = readFileSync('dist/index.html', 'utf8');
for (const id of ids) {
  mkdirSync(`dist/tools/${id}`, { recursive: true });
  writeFileSync(`dist/tools/${id}/index.html`, html);
}
mkdirSync('dist/about', { recursive: true });
writeFileSync('dist/about/index.html', html);
writeFileSync('dist/404.html', html);
console.log(`spa-paths: ${ids.length} rebuilt tool page(s): ${ids.join(', ')}`);
