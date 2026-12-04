import Route from '@ember/routing/route';
import { PORTED, ROOT, toolById } from 'bi-toolkit/lib/site';

export default class ToolRoute extends Route {
  model({ id }) {
    let tool = toolById(id);
    // A rebuilt tool missing from an old cached tool list still opens
    if (!tool && PORTED.has(id)) tool = { name: id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\bErd\b/, 'ERD'), path: 'tools/' + id + '/index.html' };
    if (!tool || !PORTED.has(id)) {
      // Not rebuilt yet: open the plain page
      window.location.replace(ROOT + (tool ? tool.path : ''));
      return new Promise(() => {});
    }
    return { id, tool };
  }
}
