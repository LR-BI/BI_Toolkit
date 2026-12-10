import { pageTitle } from 'ember-page-title';
import Password from '../components/tools/password';
import ListToSql from '../components/tools/list-to-sql';

import DigitChecker from '../components/tools/learner-digit-checker';
import FeDates from '../components/tools/fe-dates';
import ResultDiff from '../components/tools/result-diff';
import SsrsExpressions from '../components/tools/ssrs-expressions';
import SqlNotes from '../components/tools/sql-notes';
import OntrackHelper from '../components/tools/ontrack-helper';
import SafeChange from '../components/tools/safe-change';
import EbsFixer from '../components/tools/ebs-fixer';
import ExcelToSsrs from '../components/tools/excel-to-ssrs';
import RdlDatasets from '../components/tools/rdl-datasets';
import RdlInspector from '../components/tools/rdl-inspector';
import PlanReader from '../components/tools/plan-reader';
import SchemaMap from '../components/tools/schema-map';
import SqlChecker from '../components/tools/sql-checker';
import OntrackBuilder from '../components/tools/ontrack-builder';
import QueryErd from '../components/tools/query-erd';
import WorkflowViewer from '../components/tools/workflow-viewer';
import Flowchart from '../components/tools/flowchart';
import ProjectPlanner from '../components/tools/project-planner';
import ErdBuilder from '../components/tools/erd-builder';
import PrevisBuilder from '../components/tools/previs-builder';
// One entry per rebuilt tool (also add its id to PORTED in app/lib/site.js)
const TOOLS = {
  'erd-builder': ErdBuilder,
  'previs-builder': PrevisBuilder,
  'project-planner': ProjectPlanner,
  'flowchart': Flowchart,
  'workflow-viewer': WorkflowViewer,
  'query-erd': QueryErd,
  'ontrack-builder': OntrackBuilder,
  'sql-checker': SqlChecker,
  'schema-map': SchemaMap,
  'plan-reader': PlanReader,
  'rdl-inspector': RdlInspector,
  'rdl-datasets': RdlDatasets,
  'excel-to-ssrs': ExcelToSsrs,
  'ebs-fixer': EbsFixer,
  'safe-change': SafeChange,
  'ontrack-helper': OntrackHelper,
  'sql-notes': SqlNotes,
  'ssrs-expressions': SsrsExpressions,
  'result-diff': ResultDiff,
  'fe-dates': FeDates,
  'learner-digit-checker': DigitChecker,
  password: Password,
  'list-to-sql': ListToSql,
};
const pick = (id) => TOOLS[id];

<template>
  {{pageTitle @model.tool.name " · BI Toolkit"}}
  {{#let (pick @model.id) as |Tool|}}
    {{#if Tool}}<Tool />{{/if}}
  {{/let}}
</template>
