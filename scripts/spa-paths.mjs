// After `vite build`: give every rebuilt tool its own copy of the app's index.html at
// dist/tools/<id>/index.html (replacing the old page), so tools.lwr.fyi/tools/<id>/ keeps working
// on GitHub Pages, and add 404.html so any other unknown link still boots the app.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const site = readFileSync('app/lib/site.js', 'utf8');
const m = /PORTED = new Set\(\[([^\]]*)\]\)/.exec(site);
const ids = m ? [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]) : [];
// Stamp the shared scripts with this build, so browsers fetch the new tool list after a release
// (without it a cached tools.js could miss a new tool and send people back to the home page).
const stamp = Date.now().toString(36);
const html = readFileSync('dist/index.html', 'utf8')
  .replace(/(assets\/(?:boot\.js|tools\.js|style\.css|flush\.css|palettes\.css))"/g, `$1?v=${stamp}"`)
  .replace('<meta charset="utf-8">', `<meta charset="utf-8">\n    <meta name="bitk-build" content="${stamp}">`);
writeFileSync('dist/index.html', html);
for (const id of ids) {
  mkdirSync(`dist/tools/${id}`, { recursive: true });
  writeFileSync(`dist/tools/${id}/index.html`, html);
}
for (const page of ['about', 'changelog']) {
  mkdirSync(`dist/${page}`, { recursive: true });
  writeFileSync(`dist/${page}/index.html`, html);
}
writeFileSync('dist/404.html', html);
console.log(`spa-paths: ${ids.length} rebuilt tool page(s): ${ids.join(', ')}`);
