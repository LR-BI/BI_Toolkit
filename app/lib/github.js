// GitHub contents API: the only network use in the toolkit, and only when the user asks to save.
export function b64(s) {
  const b = new TextEncoder().encode(s);
  let out = '';
  for (let i = 0; i < b.length; i += 0x8000) out += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(out);
}
export function unb64(s) {
  const bin = atob(String(s).replace(/\s/g, '')), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(u);
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// cfg: { owner, repo, branch, token }
export async function gh(cfg, method, path, body) {
  const r = await fetch('https://api.github.com/repos/' + encodeURIComponent(cfg.owner) + '/' + encodeURIComponent(cfg.repo) + path, {
    method, cache: 'no-store', body: body ? JSON.stringify(body) : undefined,
    headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', Authorization: 'Bearer ' + cfg.token },
  });
  if (r.status === 404 && method === 'GET') return null;
  if (!r.ok) {
    let t = '';
    try {
      t = (await r.json()).message;
    } catch {
      /* no body */
    }
    if (r.status === 401) t = 'the token was refused (expired or revoked?)';
    else if (r.status === 403) t = "the token can't write to " + cfg.owner + '/' + cfg.repo + '. It needs Contents: Read and write on this repo';
    else if (r.status === 404) t = "repo or branch not found, or the token can't see this repo";
    else if (!t && r.status >= 500) t = 'GitHub had a server error';
    throw new Error(r.status + ' ' + (t || r.statusText));
  }
  return r.json();
}
// Create or update one file. Skips unchanged files; retries GitHub hiccups (5xx, 409, 422) with backoff.
export async function put(cfg, path, text, msg) {
  const enc = path.split('/').map(encodeURIComponent).join('/');
  for (let a = 1; ; a++) {
    try {
      const cur = await gh(cfg, 'GET', '/contents/' + enc + '?ref=' + encodeURIComponent(cfg.branch));
      if (cur && cur.content && unb64(cur.content) === text) return { state: 'same' };
      const body = { message: msg, content: b64(text), branch: cfg.branch };
      if (cur && cur.sha) body.sha = cur.sha;
      const res = await gh(cfg, 'PUT', '/contents/' + enc, body);
      await wait(250);
      return { state: cur ? 'updated' : 'added', url: res && res.content && res.content.html_url };
    } catch (e) {
      const st = parseInt(e.message, 10);
      if (a < 4 && (st >= 500 || st === 409 || st === 422 || isNaN(st))) {
        await wait(1000 * Math.pow(2, a - 1));
        continue;
      }
      throw e;
    }
  }
}
