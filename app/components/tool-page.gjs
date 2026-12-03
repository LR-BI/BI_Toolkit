// Page header for a rebuilt tool: title and intro on the left, the "How to use" card on the right.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { on } from '@ember/modifier';
import { modifier } from 'ember-modifier';

export default class ToolPage extends Component {
  @tracked open = false;
  toggle = (e) => (this.open = e.target.open);
  outside = modifier((el) => {
    const click = (e) => {
      if (this.open && !el.contains(e.target)) this.open = false;
    };
    const key = (e) => {
      if (e.key === 'Escape') this.open = false;
    };
    document.addEventListener('click', click);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('click', click);
      document.removeEventListener('keydown', key);
    };
  });
  <template>
    <main class="ember-tool" ...attributes>
      <div class="pagehead">
        <div class="ph-text">
          <h1>{{@title}}</h1>
          <p class="lead">{{yield to="lead"}}</p>
        </div>
        {{#if (has-block "howto")}}
          <div class="hc-slot" {{this.outside}}>
            <details class="howto howto-card" open={{this.open}} {{on "toggle" this.toggle}}>
              <summary>How to use{{#if @steps}}<span class="hc-n">{{@steps}} steps</span>{{/if}}</summary>
              {{yield to="howto"}}
            </details>
          </div>
        {{/if}}
      </div>
      {{yield}}
    </main>
  </template>
}
