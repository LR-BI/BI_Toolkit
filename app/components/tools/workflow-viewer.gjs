// Workflow Viewer. The reader and drawing are app/lib/workflow-viewer.js; the controls are Canon parts.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { fn } from '@ember/helper';
import { on } from '@ember/modifier';
import { modifier } from 'ember-modifier';
import CanonRows from 'delphicanon/components/canon-rows';
import CanonRow from 'delphicanon/components/canon-row';
import CanonSwitch from 'delphicanon/components/canon-switch';
import CanonTextArea from 'delphicanon/components/canon-text-area';
import CanonTextCell from 'delphicanon/components/canon-text-cell';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonButton from 'delphicanon/components/canon-button';
import ToolPage from '../tool-page';
import { mount } from 'bi-toolkit/lib/workflow-viewer';

export default class WorkflowViewer extends Component {
  @tracked ui = null;
  @tracked fit = true;
  @tracked pasteOpen = false;
  @tracked pasteText = '';
  @tracked over = false;
  E = null;

  boot = modifier(() => {
    const m = mount({ ui: (s) => (this.ui = s) });
    this.E = m.api;
    this.ui = this.E.state();
    return () => m.off();
  });
  choose = () => document.getElementById('wfFile').click();
  chosen = (e) => {
    this.E.files(e.target.files);
    e.target.value = '';
  };
  dragOver = (e) => {
    e.preventDefault();
    this.over = true;
  };
  dragLeave = (e) => {
    e.preventDefault();
    this.over = false;
  };
  dropped = (e) => {
    e.preventDefault();
    this.over = false;
    this.E.files(e.dataTransfer.files);
  };
  sample = (k) => this.E.sample(k);
  togglePaste = () => (this.pasteOpen = !this.pasteOpen);
  setPaste = (v) => (this.pasteText = v);
  openPaste = () => this.pasteText.trim() && this.E.paste(this.pasteText);
  pick = (i) => this.E.pick(i);
  find = (v) => this.E.find(v);
  findKey = (e) => {
    if (e.key === 'Enter') this.E.next();
  };
  setFit = (v) => {
    this.fit = v;
    this.E.fit(v);
  };
  expand = () => this.E.expand();
  collapse = () => this.E.collapse();
  copyOutline = () => navigator.clipboard && navigator.clipboard.writeText(this.E.outline());
  get hidden() {
    return !this.ui || !this.ui.has;
  }

  <template>
    <ToolPage @title="Workflow Viewer" @steps={{6}} class="wf-tool">
      <:lead>Open Windows Workflow files (<code>.xoml</code> from WF3, <code>.xaml</code> from WF4) as a readable diagram, outline and property list. Add the matching <code>.rules</code> file and conditions show as real expressions.</:lead>
      <:howto>
<ol>
      <li>Drop one or more files below: the workflow (<code>.xoml</code> or <code>.xaml</code>) and, for WF3, its <code>.rules</code> file if there is one. You can also paste the XML.</li>
      <li>The <strong>diagram</strong> reads top to bottom. Side-by-side columns are branches (if/else, parallel, listen); dashed boxes group what's inside a sequence, loop or state. Custom (non-Microsoft) activities have a purple left edge; disabled ones are faded.</li>
      <li>Click anything in the diagram or the <strong>outline</strong> to see all its properties in <strong>Details</strong>, including bound values and conditions.</li>
      <li>Big workflows shrink to fit the page; switch off <strong>Fit to width</strong> to see them full size and drag the diagram to move around.</li>
      <li>Use <strong>Find</strong> to highlight activities by name, type or any property value (e.g. a field name or rule name). Press Enter to step through matches.</li>
      <li>Below the diagram: activity types used, methods and rules referenced (missing rules flagged), and <strong>Copy outline</strong> for documentation.</li>
    </ol>
    <p>Try <strong>Sample WF3</strong> or <strong>Sample WF4</strong> first. Files never leave your browser.</p>
      </:howto>
      <:default>
        <div class="side rev2">
          <div class="frame">
            <CanonHeading @text="Files" />
            {{! template-lint-disable no-invalid-interactive }}
            <div class="wf-drop {{if this.over 'over'}}" data-test-drop {{on "dragenter" this.dragOver}} {{on "dragover" this.dragOver}} {{on "dragleave" this.dragLeave}} {{on "drop" this.dropped}}>
              Drop <code>.xoml</code>, <code>.xaml</code> or <code>.rules</code> files here, or
              <CanonButton @text="Choose files" @onClick={{this.choose}} />
              <input type="file" id="wfFile" multiple accept=".xoml,.xaml,.rules,.xml,text/xml" hidden {{on "change" this.chosen}} />
            </div>
            {{#if this.pasteOpen}}
              <CanonTextArea @value={{this.pasteText}} @height={{200}} @placeholder="Paste workflow or rules XML" @onChange={{this.setPaste}} data-test-paste />
              <CanonButton @kind="primary" @text="Open pasted XML" @onClick={{this.openPaste}} />
            {{/if}}
          </div>
          <div class="frame">
            <CanonHeading @text="Try it" />
            <div class="acts2 even">
              <CanonButton @kind="primary" @text="Sample WF3 (.xoml + .rules)" @onClick={{fn this.sample 3}} />
              <CanonButton @text="Sample WF4 (.xaml flowchart)" @onClick={{fn this.sample 4}} />
              <CanonButton @text={{if this.pasteOpen "Hide paste box" "Paste XML instead"}} @onClick={{this.togglePaste}} />
            </div>
          </div>
        </div>
        {{#if this.ui.err}}<div class="warn block" data-test-err>{{this.ui.err}}</div>{{/if}}

        <section class="block" hidden={{this.hidden}} data-test-res {{this.boot}}>
          <div class="wf-files" data-test-files>
            {{#each this.ui.files as |f|}}
              <button type="button" class={{if f.on "on"}} disabled={{if f.wf false true}} {{on "click" (fn this.pick f.i)}}>{{f.name}}</button>
            {{/each}}
          </div>
          {{#if this.ui.cards.length}}
            <div class="erd-stats block" data-test-stats>{{#each this.ui.cards as |c|}}<div><span>{{c.k}}</span><strong>{{c.v}}</strong></div>{{/each}}</div>
          {{/if}}
          <div class="wf-layout block">
            <div class="wf-side">
              <div class="frame">
                <CanonHeading @text="Outline" />
                <div class="acts2 even">
                  <CanonButton @text="Expand all" @onClick={{this.expand}} />
                  <CanonButton @text="Collapse" @onClick={{this.collapse}} />
                </div>
                <div class="outline" id="outline"></div>
              </div>
              <div class="frame">
                <CanonHeading @text="Details" />
                <div class="detail" id="detail"><span class="meta">Click an activity.</span></div>
              </div>
            </div>
            <div class="frame">
              <CanonHeading @text="Diagram" />
              {{! template-lint-disable no-invalid-interactive }}
              <div class="wf-find" {{on "keydown" this.findKey}}>
                <CanonTextCell @value="" @placeholder="Find activity, type or value… (Enter steps through)" @onChange={{this.find}} data-test-find />
                <span class="info" data-test-findinfo>{{this.ui.findInfo}}</span>
              </div>
              <CanonRows>
                <CanonRow @title="Fit to width"><CanonSwitch @on={{this.fit}} @onChange={{this.setFit}} /></CanonRow>
              </CanonRows>
              <CanonButton @text="Copy outline" @flashesCopied={{true}} @onClick={{this.copyOutline}} />
              <div class="canvas pan" id="canvasBox"><div class="wf" id="diagram" data-test-diagram></div></div>
            </div>
          </div>
          <div class="frame block">
            <CanonHeading @text="Activity types" />
            <div class="wf-lists"><ul class="typelist" id="types"></ul></div>
          </div>
          <div class="frame block">
            <CanonHeading @text="References" />
            <div class="wf-lists"><div id="refs"></div><div id="rulesets"></div></div>
          </div>
        </section>
      </:default>
    </ToolPage>
  </template>
}
