# BI Toolkit

**Free, browser-only tools for SQL Server, Tribal EBS, ILR and SSRS work.**
Live at **[tools.lwr.fyi](https://tools.lwr.fyi)**.

Built by a data analyst in UK further education to speed up everyday MIS work: checking and
fixing queries, reading query plans, mapping reports, building Ontrack screens and keeping
projects on track. Shared in case it helps anyone doing the same job.

## Your data stays on your computer

- Every tool runs entirely in your browser. Nothing you paste, type or open is uploaded, and
  there is no tracking, analytics or login.
- Projects (with their screenshots), flowcharts, ERDs, previs boards, Ontrack pages and settings are kept in your browser's
  storage. Clearing your browser data removes them, so use each tool's export or save button to keep copies.
- The only time anything leaves your browser is when **you** choose to save to GitHub in the
  Project Planner or Report Datasets tools. Your GitHub token is only remembered if you tick
  *remember*; don't tick it on a shared computer.

Previs mock-ups you upload or paste (for example HTML an AI chat made) open in a sealed frame:
they can't reach the internet or read anything the toolkit has stored.

That makes the tools safe to use with live data. Even so, please don't paste real learner or
staff details into a GitHub issue: issues are public.

## The tools

### SQL Server
| Tool | What it does |
|---|---|
| [SQL Checker](https://tools.lwr.fyi/tools/sql-checker/) | Seven-step check of a T-SQL query: syntax slips SQL Server rejects, unknown aliases, GROUP BY mistakes, join and NULL traps, and (with Schema Map loaded) missing tables and columns. |
| [EBS Validator Fixer](https://tools.lwr.fyi/tools/ebs-fixer/) | Rewrites what the EBS Central validator rejects: OUTER/CROSS APPLY into scalar subqueries or joins, STRING_AGG into STUFF(FOR XML PATH). |
| [Safe Change Script](https://tools.lwr.fyi/tools/safe-change/) | Builds a safe UPDATE / DELETE / INSERT for live data: preview, backup table, transaction, row-count check, dry run by default, a log and an undo script. |
| [SQL Notes Block](https://tools.lwr.fyi/tools/sql-notes/) | Adds a standard header block to a query: title, dated change log and open notes, with lines suggested from the SQL. |
| [Query Plan Reader](https://tools.lwr.fyi/tools/plan-reader/) | Open a `.sqlplan` to find costly steps, scans, key lookups, bad estimates, fan-out, spills, per-row functions and missing indexes. |
| [Schema Map](https://tools.lwr.fyi/tools/schema-map/) | An ERD for a database with no documentation: browse tables and links, and get the JOIN SQL between any two tables. |
| [Query ERD](https://tools.lwr.fyi/tools/query-erd/) | Paste a query to see its tables, aliases and joins as a diagram, with warnings for cross joins, unlinked tables, undone LEFT JOINs and row fan-out. Trace any output column back to its source table. Downloads carry a title, read from the query's notes block if it has one. |
| [Result Set Diff](https://tools.lwr.fyi/tools/result-diff/) | Paste query results from before and after a change: rows added, removed and changed, with the changed cells highlighted. |
| [List to SQL](https://tools.lwr.fyi/tools/list-to-sql/) | Paste a column of values and get an IN list, VALUES table, temp table or CTE, de-duplicated and quoted. |

### EBS and ILR
| Tool | What it does |
|---|---|
| [Academic Year & ILR Dates](https://tools.lwr.fyi/tools/fe-dates/) | Academic year, CALOCC, ILR period, funding age, QAR hybrid end year and return dates, with ready-made T-SQL. |
| [Workflow Viewer](https://tools.lwr.fyi/tools/workflow-viewer/) | Opens EBS workflow `.xoml` / `.xaml` files (and their `.rules`) as a readable diagram, outline and property list, with rule conditions. |
| [Learner Digit Checker](https://tools.lwr.fyi/tools/learner-digit-checker/) | Checks ULN check digits, NI numbers, postcodes and UKPRNs against ILR rules, and gives a cleaned-up list. |
| [Ontrack Page Builder](https://tools.lwr.fyi/tools/ontrack-builder/) | Builds a Screen Designer CustomHTML script from rules: defaults, show/hide, required fields, locks, ULN/NI checks, grid colours, banners, buttons and after-save steps. Includes F12 helpers and a test plan. |
| [Ontrack Field Helper](https://tools.lwr.fyi/tools/ontrack-helper/) | Turns a field name into jQuery selectors (input, hidden twin, read-only text) and ready-made Screen Designer snippets. |

### Reporting
| Tool | What it does |
|---|---|
| [SSRS Report Inspector](https://tools.lwr.fyi/tools/rdl-inspector/) | Open an `.rdl`: datasets and their SQL, parameters, every expression, page fit, unknown or unused fields and self-referencing LookupSet. |
| [Report Datasets to Project](https://tools.lwr.fyi/tools/rdl-datasets/) | Copies the dataset queries from `.rdl` reports into a Project Planner project or a GitHub repo, with report parameters as DECLARE lines. |
| [SSRS Expression Checker](https://tools.lwr.fyi/tools/ssrs-expressions/) | Checks SSRS expressions (or every expression in an `.rdl`) for VB mistakes: IIf traps, `= Nothing`, `+` on text, `mm` vs `MM`, LookupSet, scope and more. |
| [Excel to SSRS Width Converter](https://tools.lwr.fyi/tools/excel-to-ssrs/) | Converts Excel column widths and row heights to cm / in / px for SSRS, based on the workbook's default font. |

### Diagrams, planning and admin
| Tool | What it does |
|---|---|
| [ERD Builder](https://tools.lwr.fyi/tools/erd-builder/) | Build your own entity relationship diagram from a short list of tables, columns and links, then drag the boxes into place. Imports CREATE TABLE scripts, Mermaid or Schema Map tables; exports SVG, PDF, PNG, Mermaid or CREATE TABLE SQL. |
| [Previs Builder](https://tools.lwr.fyi/tools/previs-builder/) | Sketch screens before you build them: add parts (header, steps, tabs, calendar, table, form, buttons, info cards, lists) to labelled screens and see a clean mock-up in one of four colour schemes, or a wireframe. Download HTML, PNG or a file to reopen, save it with a project, or get an AI prompt for a richer one-file mock-up. |
| [Flowchart Builder](https://tools.lwr.fyi/tools/flowchart/) | Draw process maps with swimlanes, decisions and connectors, or build one from a list of steps. Export to SVG, PDF, PNG or Mermaid. |
| [Project Planner](https://tools.lwr.fyi/tools/project-planner/) | Plan projects with tasks and sub-tasks, a Kanban board, notes and decisions, and a risks and issues log. Keep each project's SQL, Markdown docs (execution notes, runbooks), screenshots, flowcharts, previs mock-ups and Screen Designer exports with it, and draft status updates and handovers. Import plans from Markdown; save to a folder or GitHub. |
| [Random Password Generator](https://tools.lwr.fyi/tools/password/) | Easy-to-read word + word + number + symbol passwords (colours, animals, tools, vehicles and more), one at a time or in a batch. |

Every tool has a **How to use** card and a sample to try. The home page also takes a dropped file
(`.sqlplan`, `.rdl`, `.xoml`, `.xaml`, `.rules`, `.sql`, `.flow.json`) or pasted SQL and opens the right tool.
The **Aa** menu picks a theme (Aurora, Antarctica, Galápagos or Aotearoa, each named after a place penguins
live) and changes the font (including Atkinson Hyperlegible, Lexend and OpenDyslexic), size and spacing.
The moon button switches light and dark.

All examples in the tools use made-up data.

## Report a problem or suggest a tool

Open an [issue](https://github.com/LWR-LukeRobinson/BI_Toolkit/issues), or use the buttons on the site's
[About page](https://tools.lwr.fyi/about/), which fill in a short form for you. Please use
made-up examples, not real learner or staff data.

---

## For developers

The site is an [Ember](https://emberjs.com) app built with Vite, using the
[Canon UI kit](https://github.com/1612elphi/delphicanon) (0BSD) themed in the BI Toolkit purple.
It is a static site: GitHub Actions builds it and publishes it to GitHub Pages.

### Run it on your computer
Needs Node.js 22.
```bash
npm install
npm start          # development server; open the address it prints
npm run build      # the finished site, in dist/
```

### Where things are
| Where | What |
|---|---|
| `app/components/tools/` | One component (`.gjs`) per tool: the screen, built from Canon parts |
| `app/lib/` | Tool logic as plain functions (parsers, checks, SQL builders), plus `site.js` for shared helpers |
| `app/components/site-shell.gjs` | Sidebar, page bar, penguin tab, theme and reading options |
| `app/components/about-page.gjs` | The About page (bio, links, credits); `changelog-page.gjs` lists every release |
| `app/templates/tool.gjs` | Maps each tool's address to its component |
| `app/styles/app.css` | Canon colours mapped to the site palette, and shared tool styles |
| `public/assets/` | Site-wide CSS, fonts, logo, `palettes.css` (the four themes), `boot.js` (theme, reading options, tab icon, hand-offs between tools) and `tools.js` (the tool list and changelog) |
| `public/tools/<id>/` | Helper scripts some tools load at run time (`ebs-fixer/fixer.js`, `sql-checker/validate.js`, `ontrack-builder/runtime.js`, `project-planner/uafx.js`) |
| `scripts/spa-paths.mjs` | After the build, puts a copy of the app at each tool's address so links and refreshes work on GitHub Pages, and stamps the shared scripts so browsers fetch fresh copies after each release |
| `.github/workflows/deploy.yml` | Builds and publishes on every push to `main` |

The three biggest tools keep a self-contained engine with Ember controls around it:
- **Flowchart Builder:** `app/lib/flowchart.js` (canvas, shapes, dragging, layout, storage, and the frame the Project Planner uses to draw previews).
- **Project Planner:** `app/lib/project-planner.js` (storage, folder and GitHub saving, Markdown, tab views).
  A project saves as a folder: `project.json`, `README.md`, and `sql/`, `pages/`, `images/`, `diagrams/`, `previs/` and `screens/` for its files.
- **Workflow Viewer:** `app/lib/workflow-viewer.js` (file reader and drawing).

The Previs Builder's parts, two looks, AI prompt and sealed viewer are in `app/lib/previs.js`. Big uploaded
or pasted previs files, and project images, are kept in the browser's IndexedDB; projects only hold a small entry for them.

### Add a tool
1. Put its logic in `app/lib/<id>.js` and build the screen in `app/components/tools/<id>.gjs`, wrapped in `<ToolPage>`.
2. Add it to `TOOLS` in `app/templates/tool.gjs`, to `PORTED` in `app/lib/site.js`, and to the list in `public/assets/tools.js` (category, name, description, tags).
3. Use made-up example data only.

### Publishing
Every push to `main` builds and publishes the site (Settings → Pages → Source: **GitHub Actions**).
The workflow asks GitHub where the site lives, so it works with the custom domain or under `/<repo name>/`.
The version number and changelog are in `public/assets/tools.js`.

## Credits
- [Canon UI kit (delphicanon)](https://github.com/1612elphi/delphicanon) by Ruby Morgan Voigt, ported from the delphitools app (0BSD licence).
- [Ember](https://emberjs.com) and [Vite](https://vitejs.dev).
- Fonts: Open Sans, Atkinson Hyperlegible, Lexend and OpenDyslexic, all under the SIL Open Font Licence (copies in `public/assets/fonts`).

Developed by LR.
