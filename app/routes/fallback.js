import Route from '@ember/routing/route';
import { service } from '@ember/service';

export default class FallbackRoute extends Route {
  @service router;
  beforeModel(transition) {
    const path = String(transition.to.params.path || '');
    const m = /^tools\/([^/]+)(\/(index\.html)?)?$/.exec(path);
    if (m) return this.router.replaceWith('tool', m[1]);
    if (/^about(\/(index\.html)?)?$/.test(path)) return this.router.replaceWith('about');
    if (/^changelog(\/(index\.html)?)?$/.test(path)) return this.router.replaceWith('changelog');
    return this.router.replaceWith('index');
  }
}
