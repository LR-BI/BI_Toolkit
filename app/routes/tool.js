import Route from '@ember/routing/route';
import { PORTED, ROOT, toolById } from 'bi-toolkit/lib/site';

export default class ToolRoute extends Route {
  model({ id }) {
    const tool = toolById(id);
    if (!tool || !PORTED.has(id)) {
      // Not rebuilt yet: open the plain page
      window.location.replace(ROOT + (tool ? tool.path : ''));
      return new Promise(() => {});
    }
    return { id, tool };
  }
}
