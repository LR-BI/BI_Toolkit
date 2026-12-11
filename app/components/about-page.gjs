// About: who made the toolkit, how to report a problem or suggest a tool, privacy and credits.
// Contact goes through GitHub issues, so the site itself still sends nothing anywhere.
import Component from '@glimmer/component';
import CanonHeading from 'delphicanon/components/canon-heading';
import ToolPage from './tool-page';
import { ROOT, version } from 'bi-toolkit/lib/site';

// Edit these to change what the page says
const PROFILE = 'https://github.com/LWR-LukeRobinson';
const REPO = 'https://github.com/LWR-LukeRobinson/BI_Toolkit';

const issue = (title, body) => REPO + '/issues/new?title=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(body);

export default class AboutPage extends Component {
  root = ROOT;
  profile = PROFILE;
  repo = REPO;
  get ver() {
    return version();
  }
  get bugUrl() {
    return issue(
      'Problem: ',
      '**Which tool?**\n\n\n**What happened?**\n\n\n**What did you expect?**\n\n\n**Steps to see it** (please use made-up data, not real learner or staff details)\n1. \n\n---\nVersion ' + this.ver + ' · ' + navigator.userAgent,
    );
  }
  get ideaUrl() {
    return issue('Tool idea: ', '**What would it do?**\n\n\n**What do you do now instead?**\n\n\n**Example input and output** (made-up data only)\n\n');
  }

  <template>
    <ToolPage @title="About">
      <:lead>Who made this, how to report a problem or suggest a tool, and what the site does with your data.</:lead>
      <:default>
        <div class="about">
          <div class="frame">
            <CanonHeading @text="Developed by LR" />
            <div class="about-body" data-test-bio>
              <p>Hi, I'm Luke. I'm a data analyst working in UK further education, mostly on student records (Tribal EBS), SQL Server reporting, SSRS and Power BI.</p>
              <p>I built these tools to speed up the jobs I do every day: checking and fixing queries, reading query plans, mapping reports, building Ontrack screens and keeping projects on track. I share them in case they help other people doing the same work.</p>
              <p>Everything is free to use. If something helps you, or doesn't work the way you need, I'd like to hear about it.</p>
            </div>
            <div class="acts2 even">
              <a class="about-btn primary" href={{this.profile}} target="_blank" rel="noopener" data-test-profile>My GitHub profile ↗</a>
              <a class="about-btn" href={{this.repo}} target="_blank" rel="noopener">Source code ↗</a>
            </div>
          </div>

          <div class="frame">
            <CanonHeading @text="Report a problem or suggest a tool" />
            <div class="about-body">
              <p>Both buttons open a new issue on GitHub with a short form filled in for you. You'll need a free GitHub account. Nothing is sent until you press <strong>Submit</strong> there.</p>
              <p class="about-warn"><strong>Please don't include real learner, staff or college data</strong> in an issue: issues are public. Made-up examples are perfect.</p>
            </div>
            <div class="acts2 even">
              <a class="about-btn primary" href={{this.bugUrl}} target="_blank" rel="noopener" data-test-bug>Report a problem ↗</a>
              <a class="about-btn" href={{this.ideaUrl}} target="_blank" rel="noopener" data-test-idea>Suggest a tool ↗</a>
            </div>
          </div>

          <div class="frame">
            <CanonHeading @text="Your data" />
            <div class="about-body">
              <ul>
                <li>Every tool runs in your browser. Nothing you paste, type or open is uploaded, and there's no tracking or analytics.</li>
                <li>Projects, flowcharts, Ontrack pages and settings are kept in this browser only (local storage). Clearing your browser data removes them, so use each tool's export or save button to keep copies.</li>
                <li>The only time anything leaves your browser is when you choose to save to GitHub in the Project Planner or Report Datasets. Your token is only remembered if you tick <em>remember</em>: don't tick it on a shared computer.</li>
              </ul>
            </div>
          </div>

          <div class="frame">
            <CanonHeading @text="Credits" />
            <div class="about-body">
              <ul>
                <li>Controls from the <a href="https://github.com/1612elphi/delphicanon" target="_blank" rel="noopener">Canon UI kit (delphicanon)</a> by Ruby Morgan Voigt, ported from the delphitools app (0BSD licence).</li>
                <li>Built with <a href="https://emberjs.com" target="_blank" rel="noopener">Ember</a>.</li>
                <li>Fonts: Open Sans, Atkinson Hyperlegible, Lexend and OpenDyslexic, all under the SIL Open Font Licence (copies in <code>assets/fonts</code>).</li>
              </ul>
              <p>Version {{this.ver}} · <a href="{{this.root}}changelog/">What's new</a></p>
            </div>
          </div>
        </div>
      </:default>
    </ToolPage>
  </template>
}
