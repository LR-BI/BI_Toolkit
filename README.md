# BI Toolkit

Small browser-only tools for SQL Server, EBS, ILR and SSRS work: https://tools.lwr.fyi

Nothing is uploaded: every tool runs in your browser. The only network use is the optional
GitHub save in the Project Planner and Report Datasets tools.

## How the site is built (the `ember` branch)

The site is moving to an [Ember](https://emberjs.com) app that uses the
[Canon UI kit](https://github.com/1612elphi/delphicanon) (0BSD) in the BI Toolkit purple.
Tools move over one at a time; until a tool is rebuilt, its original page is served unchanged from `public/tools/<id>/`.

| Where | What |
|---|---|
| `app/components/tools/` | Rebuilt tools (one `.gjs` file each) |
| `app/lib/site.js` | `PORTED`: the list of rebuilt tools |
| `app/lib/` | Tool logic as plain functions |
| `app/components/site-shell.gjs` | Sidebar, page bar, penguin tab, theme, reading options |
| `public/` | Shared CSS, fonts, `tools.js` (tool list, changelog) and the not-yet-rebuilt tool pages |
| `scripts/spa-paths.mjs` | After the build, puts a copy of the app at `tools/<id>/` for each rebuilt tool |
| `.github/workflows/deploy.yml` | Builds and publishes on every push to `main` |

### Run it on your PC
```bash
npm install
npm start          # http://localhost:4200
npm run build      # the site, in dist/
```

### Rebuild a tool
1. Move its logic into `app/lib/<tool>.js` and build the screen in `app/components/tools/<tool>.gjs` from Canon parts.
2. Add it to `TOOLS` in `app/templates/tool.gjs` and to `PORTED` in `app/lib/site.js`.
3. Delete `public/tools/<tool>/index.html` (keep any `.js` libraries other tools still load).

## How the tools are built

- Most tools are Ember components in `app/components/tools/`, with their logic in `app/lib/`.
- Workflow Viewer: the reader and drawing are `app/lib/workflow-viewer.js`; the controls are Ember.
- A few helper scripts stay in `public/tools/<id>/` because tools load them at run time
  (`ebs-fixer/fixer.js`, `sql-checker/validate.js`, `ontrack-builder/runtime.js`, `project-planner/uafx.js`).
- Flowchart Builder: the canvas engine is `app/lib/flowchart.js` (drawing, dragging, layout, storage,
  the Project Planner render frame); the toolbar, settings panel and dialogs are Ember in
  `app/components/tools/flowchart.gjs`.
- Project Planner: the engine is `app/lib/project-planner.js` (storage, folder and GitHub saving,
  Markdown, the tab views); the toolbar, project list, header, tabs and edit forms are Ember in
  `app/components/tools/project-planner.gjs`.
