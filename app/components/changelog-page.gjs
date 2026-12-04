// Changelog: every release, newest first. The list lives in public/assets/tools.js (CHANGELOG).
import Component from '@glimmer/component';
import ToolPage from './tool-page';
import { version } from 'bi-toolkit/lib/site';

export default class ChangelogPage extends Component {
  get ver() {
    return version();
  }
  get releases() {
    return (window.CHANGELOG || []).map((r, i) => ({
      ...r,
      id: 'v' + r.v,
      cur: i === 0,
      items: r.items.map((t) => ({ t, isNew: /^New: /.test(t) })),
    }));
  }

  <template>
    <ToolPage @title="Changelog">
      <:lead>You're on version {{this.ver}}</:lead>
      <:default>
        <p class="meta">Click a version to open or close it.</p>
        <div class="clog" data-test-clog>
          {{#each this.releases as |r|}}
            <details class="rel {{if r.cur 'cur'}}" id={{r.id}} open={{r.cur}}>
              <summary><span class="v">v{{r.v}}</span><span>{{r.title}}</span><span class="dt">{{r.date}}</span></summary>
              <ul>
                {{#each r.items as |x|}}<li class={{if x.isNew "new"}}>{{x.t}}</li>{{/each}}
              </ul>
            </details>
          {{/each}}
        </div>
      </:default>
    </ToolPage>
  </template>
}
