// Academic Year & ILR Dates, built from Canon UI kit parts.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import CanonRows from 'delphicanon/components/canon-rows';
import CanonRow from 'delphicanon/components/canon-row';
import CanonSwitch from 'delphicanon/components/canon-switch';
import CanonTextCell from 'delphicanon/components/canon-text-cell';
import CanonMenuCell from 'delphicanon/components/canon-menu-cell';
import CanonHeading from 'delphicanon/components/canon-heading';
import CanonTiles from 'delphicanon/components/canon-tiles';
import CanonButton from 'delphicanon/components/canon-button';
import CanonCodeBlock from 'delphicanon/components/canon-code-block';
import ToolPage from '../tool-page';
import {
  academicYear, ayStart, fundingAge, hybridEndYear, label, parse, returnsTable, todayIso, SQL_AGE, SQL_AY, SQL_HEY,
} from 'bi-toolkit/lib/fe-dates';

const CUR = ayStart(parse(todayIso()));
const YEARS = Array.from({ length: 9 }, (_, i) => CUR + 2 - i);

export default class FeDates extends Component {
  @tracked d = todayIso();
  @tracked dob = '';
  @tracked ageYear = CUR;
  @tracked ageAt = '';
  @tracked ped = '';
  @tracked aed = '';
  @tracked ach = '';
  @tracked repYear = CUR;
  @tracked fm36 = true;

  years = YEARS.map((y) => label(y) + ' (' + y + ' to ' + (y + 1) + ')');
  returns = returnsTable();
  sqlAy = SQL_AY;
  sqlAge = SQL_AGE;
  sqlHey = SQL_HEY;

  get ay() {
    return academicYear(this.d);
  }
  get ayTiles() {
    const a = this.ay;
    return [
      { label: 'Academic year', value: a ? a.label : '-' },
      { label: 'CALOCC', value: a ? a.calocc : '-' },
      { label: 'Runs', value: a ? a.range : '-' },
      { label: 'ILR period (month)', value: a ? a.period : '-' },
      { label: 'Week of year', value: a ? a.week : '-' },
    ];
  }
  get dErr() {
    return this.d && !this.ay ? 'Enter a valid date' : '';
  }
  get age() {
    return fundingAge(this.dob, this.ageYear, this.ageAt);
  }
  get ageTiles() {
    const a = this.age;
    return [
      { label: 'Age on 31 August', value: a.aug || '-' },
      { label: '16 to 19 band', value: a.band || '-' },
      { label: 'Age on chosen date', value: a.at || '-' },
    ];
  }
  get hey() {
    return hybridEndYear(this.ped, this.aed, this.ach, this.repYear, this.fm36);
  }
  get heyTiles() {
    return [{ label: 'Hybrid end year', value: this.hey.year || '-' }];
  }
  get ageYearIndex() {
    return YEARS.indexOf(this.ageYear);
  }
  get repYearIndex() {
    return YEARS.indexOf(this.repYear);
  }

  setD = (v) => (this.d = v);
  today = () => (this.d = todayIso());
  setDob = (v) => (this.dob = v);
  setAgeYear = (i) => (this.ageYear = YEARS[i]);
  setAgeAt = (v) => (this.ageAt = v);
  setPed = (v) => (this.ped = v);
  setAed = (v) => (this.aed = v);
  setAch = (v) => (this.ach = v);
  setRep = (i) => (this.repYear = YEARS[i]);
  setFm36 = (v) => (this.fm36 = v);

  <template>
    <ToolPage @title="Academic Year & ILR Dates" @steps={{5}}>
      <:lead>Turns a date into an academic year, ILR period and return. Also works out funding age and QAR hybrid end year, and gives the matching T-SQL.</:lead>
      <:howto>
        <ol>
          <li><strong>Date to academic year:</strong> pick a date (or click Today) to get the academic year, CALOCC, ILR period and which return collects it.</li>
          <li><strong>Funding age:</strong> enter a date of birth and pick the academic year to get age on 31 August and the 16 to 18 band. Add a date to get age on that day, e.g. an apprenticeship start.</li>
          <li><strong>QAR hybrid end year:</strong> enter planned end, actual end and (for FM36 standards) achievement date. It shows the year the aim counts in and why.</li>
          <li>Each section has T-SQL underneath that does the same thing. Click the copy icon and swap in your column names.</li>
          <li>The returns table highlights the next ILR deadline. Close dates are only loaded for 2026 to 2027.</li>
        </ol>
      </:howto>
      <:default>
        <div class="frame">
          <CanonHeading @text="Date to academic year" />
          <CanonRows>
            <CanonRow @title="Date" @detail={{this.dErr}} @form="flush"><CanonTextCell type="date" @value={{this.d}} @onChange={{this.setD}} data-test-d /></CanonRow>
          </CanonRows>
          <CanonButton @text="Today" @onClick={{this.today}} />
          <CanonTiles @items={{this.ayTiles}} class="tiles-tone" data-test-ay />
          {{#if this.ay}}<div class="empty-note">{{this.ay.ret}}</div>{{/if}}
          <CanonCodeBlock @code={{this.sqlAy}} @language="sql" />
        </div>

        <div class="frame block">
          <CanonHeading @text="Funding age" />
          <CanonRows>
            <CanonRow @title="Date of birth" @detail={{this.age.err}} @form="flush"><CanonTextCell type="date" @value={{this.dob}} @onChange={{this.setDob}} data-test-dob /></CanonRow>
            <CanonRow @title="Academic year" @form="flush"><CanonMenuCell @items={{this.years}} @selected={{this.ageYearIndex}} @label="Academic year" @onChange={{this.setAgeYear}} /></CanonRow>
            <CanonRow @title="Or age on a date" @detail="e.g. apprenticeship start" @form="flush"><CanonTextCell type="date" @value={{this.ageAt}} @onChange={{this.setAgeAt}} /></CanonRow>
          </CanonRows>
          <CanonTiles @items={{this.ageTiles}} class="tiles-tone" data-test-age />
          <div class="empty-note">16 to 19 funding and bursary use age on 31 August at the start of the academic year: 16 or over but under 19. Apprenticeships use age at the start date.</div>
          <CanonCodeBlock @code={{this.sqlAge}} @language="sql" />
        </div>

        <div class="frame block">
          <CanonHeading @text="QAR hybrid end year" />
          <CanonRows>
            <CanonRow @title="Planned end date" @detail={{this.hey.err}} @form="flush"><CanonTextCell type="date" @value={{this.ped}} @onChange={{this.setPed}} data-test-ped /></CanonRow>
            <CanonRow @title="Actual end date" @form="flush"><CanonTextCell type="date" @value={{this.aed}} @onChange={{this.setAed}} /></CanonRow>
            <CanonRow @title="Achievement date" @detail="Apprenticeship standards (FM36) only" @form="flush"><CanonTextCell type="date" @value={{this.ach}} disabled={{if this.fm36 false true}} @onChange={{this.setAch}} /></CanonRow>
            <CanonRow @title="Reporting year" @form="flush"><CanonMenuCell @items={{this.years}} @selected={{this.repYearIndex}} @label="Reporting year" @onChange={{this.setRep}} /></CanonRow>
            <CanonRow @title="Apprenticeship standard (FM36)" @detail="So achievement date counts"><CanonSwitch @on={{this.fm36}} @onChange={{this.setFm36}} /></CanonRow>
          </CanonRows>
          <CanonTiles @items={{this.heyTiles}} class="tiles-tone" data-test-hey />
          {{#if this.hey.why}}<div class="empty-note">{{this.hey.why}}</div>{{/if}}
          <CanonCodeBlock @code={{this.sqlHey}} @language="sql" />
        </div>

        <div class="frame block">
          <CanonHeading @text="ILR returns 2026 to 2027" />
          <div class="empty-note">Collection closes 6pm on the date shown. From the <a href="https://guidance.submit-learner-data.service.gov.uk/26-27/data-collection-timetable">DfE data collection timetable</a>; check there before relying on a date.</div>
          <div class="tablewrap">
            <table>
              <thead><tr><th>Return</th><th>Covers</th><th>Closes</th><th>Reference date</th></tr></thead>
              <tbody>
                {{#each this.returns as |r|}}
                  <tr class={{if r.now "now"}}><td>{{r.name}}</td><td>{{r.covers}}</td><td>{{r.closes}}</td><td>{{r.ref}}</td></tr>
                {{/each}}
              </tbody>
            </table>
          </div>
        </div>

        <details>
          <summary>Rules used</summary>
          <p><strong>Academic year:</strong> 1 August to 31 July. A date in August 2026 to July 2027 is <code>26/27</code>.</p>
          <p><strong>CALOCC:</strong> last two digits of the academic year's end year, the same 2-digit code EBS uses. 26/27 is 27.</p>
          <p><strong>ILR period:</strong> August is period 1, July is period 12. R13 and R14 are the year-end returns, after July, with a reference date of 31 July.</p>
          <p><strong>Age:</strong> whole years. A 29 February birthday counts from 1 March in non-leap years.</p>
          <p><strong>Hybrid end year:</strong> the latest of the planned end year, actual end year, achievement year (apprenticeship standards on FM36 only) and reporting year. So a withdrawal counts in the year of its planned end date if that is later than the withdrawal.</p>
        </details>
      </:default>
    </ToolPage>
  </template>
}
