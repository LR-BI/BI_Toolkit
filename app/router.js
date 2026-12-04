import EmberRouter from '@embroider/router';
import config from 'bi-toolkit/config/environment';

export default class Router extends EmberRouter {
  location = config.locationType;
  rootURL = config.rootURL;
}

Router.map(function () {
  this.route('tool', { path: '/tools/:id' });
  this.route('about');
  this.route('changelog');
  // Old style links such as /tools/sql-checker/index.html or /index.html
  this.route('fallback', { path: '/*path' });
});
