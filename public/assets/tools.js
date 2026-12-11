// Line icons for each tool (24x24, drawn with the current text colour).
window.TOOL_ICONS = {
  "sql-checker": '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M8.5 14.5l2.5 2.5 4.5-5"/>',
  "plan-reader": '<path d="M3.5 17a8.5 8.5 0 0 1 17 0"/><path d="M12 17l4.5-6"/><circle cx="12" cy="17" r="1.6"/><path d="M3 21h18"/>',
  "schema-map": '<ellipse cx="12" cy="5.5" rx="8" ry="2.8"/><path d="M4 5.5v13c0 1.6 3.6 2.8 8 2.8s8-1.2 8-2.8v-13"/><path d="M4 12c0 1.6 3.6 2.8 8 2.8s8-1.2 8-2.8"/>',
  "query-erd": '<rect x="2.5" y="3" width="8" height="7" rx="1.5"/><rect x="13.5" y="14" width="8" height="7" rx="1.5"/><path d="M2.5 6.5h8M13.5 17.5h8"/><path d="M10.5 6.5h3a2 2 0 0 1 2 2V14"/>',
  "result-diff": '<path d="M7 3v14"/><path d="M3 13l4 4 4-4"/><path d="M17 21V7"/><path d="M13 11l4-4 4 4"/>',
  "list-to-sql": '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" stroke-width="3"/>',
  "fe-dates": '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01" stroke-width="2.6"/>',
  "workflow-viewer": '<rect x="3" y="3" width="6" height="6" rx="1.2"/><rect x="15" y="3" width="6" height="6" rx="1.2"/><rect x="15" y="15" width="6" height="6" rx="1.2"/><path d="M9 6h6M6 9v6a3 3 0 0 0 3 3h6"/>',
  "learner-digit-checker": '<path d="M5 9h14M4 15h14M10 3L8 21M16 3l-2 18"/>',
  "ontrack-helper": '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M7 9.5v5"/><path d="M5.8 9.5h2.4M5.8 14.5h2.4"/>',
  "rdl-inspector": '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4.5"/><path d="M14 3v6h6v2.5"/><circle cx="16" cy="16.5" r="3.2"/><path d="M18.4 18.9L21 21.5"/>',
  "ssrs-expressions": '<path d="M8.5 20c2 0 2.6-1.4 3-3.8l1.6-8.4c.4-2.4 1-3.8 3-3.8"/><path d="M8 10.5h7"/><path d="M15.5 13.5l5 5.5M20.5 13.5l-5 5.5"/>',
  "excel-to-ssrs": '<rect x="2" y="7" width="20" height="10" rx="1.5"/><path d="M6 7v3.5M10 7v5M14 7v3.5M18 7v5"/>',
  "erd-builder": '<rect x="2.5" y="3" width="8.5" height="8" rx="1.2"/><path d="M2.5 6h8.5"/><rect x="13" y="13" width="8.5" height="8" rx="1.2"/><path d="M13 16h8.5"/><path d="M11 8h2.5a1.5 1.5 0 0 1 1.5 1.5V13"/><path d="M13 11.2l2 1.8 2-1.8"/>',
  "previs-builder": '<rect x="2.5" y="3.5" width="19" height="17" rx="1.5"/><path d="M2.5 7.5h19"/><rect x="5" y="10" width="5" height="7.5" rx=".5"/><path d="M12.5 10.5h6.5M12.5 13.5h6.5M12.5 16.5h4"/>',
  "flowchart": '<rect x="7" y="2" width="10" height="5" rx="2.5"/><path d="M12 7v2.5"/><path d="M12 9.5l5 3.5-5 3.5-5-3.5z"/><path d="M17 13h2.5V19H14.5"/><rect x="5" y="17" width="9.5" height="4.5" rx="1"/>',
  "project-planner": '<rect x="4" y="3.5" width="16" height="18" rx="2"/><path d="M9 3.5V2h6v1.5"/><path d="M8 9.5l1.5 1.5L12 8.5M8 15l1.5 1.5L12 14"/><path d="M14 10h3M14 15.5h3"/>',
  "sql-notes": '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M8 12.5h8M8 16h5"/>',
  "ebs-fixer": '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
  "safe-change": '<path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  "ontrack-builder": '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/><path d="M7 13h5M7 16h8"/><path d="M16 12.5l1.5 1.5-1.5 1.5"/>',
  "rdl-datasets": '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5"/><path d="M14 3v5h5"/><path d="M14 3l5 5v4"/><path d="M15 19h6M18 16l3 3-3 3"/><path d="M8 12h5M8 16h3"/>',
  "password": '<circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3L20 3"/><path d="M17 6l3 3M14.5 8.5l2.5 2.5"/>'
};
// Tool list. Add one entry per tool; the hub builds itself from this.
// cat: category heading on the hub. icon: 1-3 letters for the tile.
window.CATEGORIES = ["SQL Server", "EBS & ILR", "Reporting", "Diagrams", "Planning", "Admin"];
window.TOOLS = [
  { cat: "SQL Server", icon: "SQL", name: "SQL Checker", path: "tools/sql-checker/index.html", svg: "sql-checker",
    desc: "Seven-step check of a T-SQL query: syntax slips SQL Server rejects, unknown aliases, GROUP BY mistakes, join and NULL traps, and (with Schema Map) missing tables and columns.",
    tags: ["SQL", "EBS", "lint"] },
  { cat: "SQL Server", icon: "FX", name: "EBS Validator Fixer", path: "tools/ebs-fixer/index.html", svg: "ebs-fixer",
    desc: "Rewrite what EBS Central's validator rejects: OUTER/CROSS APPLY into scalar subqueries or joins, STRING_AGG into STUFF(FOR XML PATH).",
    tags: ["validator", "ebs central", "outer apply", "cross apply", "string_agg", "rewrite", "configurable screen"] },
  { cat: "SQL Server", icon: "SC", name: "Safe Change Script", path: "tools/safe-change/index.html", svg: "safe-change",
    desc: "Build a safe UPDATE / DELETE / INSERT for live data: preview, backup table, transaction, row-count check, dry run by default, log and undo script.",
    tags: ["update", "delete", "insert", "backup", "rollback", "transaction", "undo", "permissions", "live data"] },
  { cat: "SQL Server", icon: "NB", name: "SQL Notes Block", path: "tools/sql-notes/index.html", svg: "sql-notes",
    desc: "Add the standard header block to a query: title, dated change log (initials - ... | dd/mm/yy) and open notes, with lines suggested from the SQL.",
    tags: ["notes", "header", "comment", "change log", "documentation", "block"] },
  { cat: "SQL Server", icon: "QP", name: "Query Plan Reader", path: "tools/plan-reader/index.html", svg: "plan-reader",
    desc: "Drop in a .sqlplan: costly steps, scans, key lookups, bad estimates, fan-out, spills, per-row functions, missing indexes.",
    tags: ["SQL", "performance", "execution plan"] },
  { cat: "SQL Server", icon: "ERD", name: "Schema Map", path: "tools/schema-map/index.html", svg: "schema-map",
    desc: "ERD for a database with no docs: browse tables and links, get JOIN SQL between any two tables.",
    tags: ["SQL", "4CAST", "ERD"] },
  { cat: "SQL Server", icon: "JN", name: "Query ERD", path: "tools/query-erd/index.html", svg: "query-erd",
    desc: "Paste a query to see its tables, aliases and joins as a diagram, with warnings for cross joins, unlinked tables, undone LEFT JOINs and row fan-out.",
    tags: ["SQL", "joins", "ERD", "relationships", "diagram"] },
  { cat: "SQL Server", icon: "DIF", name: "Result Set Diff", path: "tools/result-diff/index.html", svg: "result-diff",
    desc: "Paste query results before and after a change: rows added, removed and changed, with the changed cells highlighted.",
    tags: ["SQL", "compare", "diff", "testing"] },
  { cat: "SQL Server", icon: "IN", name: "List to SQL", path: "tools/list-to-sql/index.html", svg: "list-to-sql",
    desc: "Paste a column of values and get an IN list, VALUES table, temp table or CTE, deduplicated and quoted.",
    tags: ["SQL", "IN list", "excel", "values"] },
  { cat: "EBS & ILR", icon: "AY", name: "Academic Year & ILR Dates", path: "tools/fe-dates/index.html", svg: "fe-dates",
    desc: "Academic year, CALOCC, ILR period, funding age, QAR hybrid end year and return dates, with T-SQL.",
    tags: ["ILR", "SQL", "CALOCC", "QAR"] },
  { cat: "EBS & ILR", icon: "WF", name: "Workflow Viewer", path: "tools/workflow-viewer/index.html", svg: "workflow-viewer",
    desc: "Open EBS workflow .xoml / .xaml files as a readable diagram, outline and property list, with rule conditions.",
    tags: ["EBS", "workflow", "xoml", "xaml"] },
  { cat: "EBS & ILR", icon: "#", name: "Learner Digit Checker", path: "tools/learner-digit-checker/index.html", svg: "learner-digit-checker",
    desc: "Check ULN check digits, NI numbers, postcodes and UKPRNs against ILR rules, with a cleaned-up list.",
    tags: ["ILR", "ULN", "NINO", "postcode", "UKPRN", "data quality"] },
  { cat: "EBS & ILR", icon: "OB", name: "Ontrack Page Builder", path: "tools/ontrack-builder/index.html", svg: "ontrack-builder",
    desc: "Build a Screen Designer CustomHTML script from rules: defaults, show/hide, required, locks, ULN/NI checks, grid colours, banners, buttons and after-save steps. Includes F12 helpers and a test plan.",
    tags: ["ontrack", "screen designer", "customhtml", "javascript", "default", "validation", "show hide", "16-18", "age"] },
  { cat: "EBS & ILR", icon: "OT", name: "Ontrack Field Helper", path: "tools/ontrack-helper/index.html", svg: "ontrack-helper",
    desc: "Field name to jQuery selectors (input, hidden twin, read-only text) and ready-made Screen Designer snippets.",
    tags: ["EBS", "Ontrack", "Screen Designer", "jQuery", "javascript"] },
  { cat: "Reporting", icon: "RDL", name: "SSRS Report Inspector", path: "tools/rdl-inspector/index.html", svg: "rdl-inspector",
    desc: "Open an .rdl: datasets and SQL, parameters, every expression, page fit, unknown/unused fields and self-referencing LookupSet.",
    tags: ["SSRS", "rdl", "report", "LookupSet"] },
  { cat: "Reporting", icon: "RP", name: "Report Datasets to Project", path: "tools/rdl-datasets/index.html", svg: "rdl-datasets",
    desc: "Upload .rdl reports and copy their dataset queries into a Project Planner project or straight into any GitHub repo, with report parameters as DECLARE lines.",
    tags: ["rdl", "ssrs", "dataset", "github", "project", "sql store", "import", "report"] },
  { cat: "Reporting", icon: "EXP", name: "SSRS Expression Checker", path: "tools/ssrs-expressions/index.html", svg: "ssrs-expressions",
    desc: "Check SSRS expressions (or every expression in an .rdl) for VB mistakes: IIf traps, = Nothing, + on text, mm vs MM, LookupSet, scope and more.",
    tags: ["SSRS", "expression", "VB", "IIf", "rdl"] },
  { cat: "Reporting", icon: "XL", name: "Excel to SSRS Width Converter", path: "tools/excel-to-ssrs/index.html", svg: "excel-to-ssrs",
    desc: "Excel column widths and row heights to cm / in / px for SSRS, based on the workbook's default font.",
    tags: ["SSRS", "Excel"] },
  { cat: "Diagrams", icon: "ER", name: "ERD Builder", path: "tools/erd-builder/index.html", svg: "erd-builder",
    desc: "Build your own ERD from a short list of tables, columns and links, then drag boxes into place. Import CREATE TABLE, Mermaid or Schema Map tables; export SVG, PDF, PNG, Mermaid or SQL.",
    tags: ["ERD", "entity relationship", "diagram", "tables", "schema", "data model", "crow's foot", "mermaid", "create table"] },
  { cat: "Diagrams", icon: "PV", name: "Previs Builder", path: "tools/previs-builder/index.html", svg: "previs-builder",
    desc: "Sketch screens before you build them: add a calendar, table, form or buttons and see a clean mock-up in one of four colour schemes, or a wireframe. Save it with a project, download HTML or PNG, or get an AI prompt for a richer one.",
    tags: ["previs", "mock-up", "mockup", "wireframe", "screen", "design", "prototype", "ui", "layout"] },
  { cat: "Diagrams", icon: "FC", name: "Flowchart Builder", path: "tools/flowchart/index.html", svg: "flowchart",
    desc: "Draw process maps with swimlanes, decisions and connectors, or build one from a list of steps. Export to SVG, PDF, PNG or Mermaid.",
    tags: ["flowchart", "process", "visio", "diagram", "swimlane", "map"] },
  { cat: "Planning", icon: "PP", name: "Project Planner", path: "tools/project-planner/index.html", svg: "project-planner",
    desc: "Plan projects with tasks, a Kanban board, notes & decisions, a risks/issues log, SQL, Markdown docs such as execution notes, screenshots and screen mock-ups. Import plans from Markdown; save to a folder or GitHub.",
    tags: ["project", "plan", "tasks", "kanban", "raid", "risks", "issues", "decisions", "github", "uafx", "screen designer", "screens", "docs", "markdown", "execution notes", "runbook", "previs", "mock-up", "images", "screenshots"] },
  { cat: "Admin", icon: "PW", name: "Random Password Generator", path: "tools/password/index.html", svg: "password",
    desc: "Easy-to-read word + word + number + symbol passwords (pick colours, animals, tools, vehicles and more), one at a time or in a batch.",
    tags: ["accounts", "password"] }
];

// ---- Version and changelog (newest first). Bump BITK_VERSION and add an entry for each release. ----
window.BITK_VERSION = "2.5.1";
window.CHANGELOG = [
  { v: "2.5.1", date: "11 Dec 2026", title: "Previs: new tab and Edit HTML", items: [
    "Project Planner Previs: open any previs full size in a new tab. It stays sealed there: no internet, no access to anything stored in the toolkit",
    "Edit HTML for pasted and uploaded previs, with a live preview as you type; the version before your last save is kept so you can put it back"
  ] },
  { v: "2.5.0", date: "11 Dec 2026", title: "Project images", items: [
    "New: Images tab in the Project Planner for screenshots. Paste one with Ctrl+V, drop image files or upload them; search, view large with next / previous, name and caption them",
    "Docs can show the project's images: Insert image in the Docs editor, or Copy for Docs on the Images tab",
    "Images save with the project as images/* in your folder and on GitHub, and are fetched back from there on another computer",
    "Project Planner tabs regrouped: SQL, Docs, Images, Diagrams, Previs and Screens now sit under one Files tab with its own row, so the main tabs fit on screen; the Overview lists the project's files with links",
    "Close (✕) button on pop-up windows, and Esc closes them in every tool",
    "GitHub settings no longer fill in an owner for you"
  ] },
  { v: "2.4.0", date: "10 Dec 2026", title: "Previs Builder", items: [
    "New: Previs Builder. Sketch screens before you build them from parts (header, title, steps, tabs, calendar, table, form, buttons, info card, number tiles, list, note, placeholder) in a clean flat look, in Aurora, Antarctica, Galápagos or Aotearoa colours, or a plain wireframe",
    "Boards hold several labelled screens, each with a top strip and 1–3 columns and notes for explaining the route. Drag parts to move them; click the preview to jump to a part",
    "Download as HTML, PNG or a .previs.json file; AI prompt turns your draft into a prompt for a richer one-file mock-up, and Paste HTML brings the answer back",
    "Project Planner: new Previs tab. Add boards from the builder (they stay linked), or upload / paste HTML mock-ups. Saved with the project as previs/*.html",
    "Uploaded and pasted mock-ups open in a sealed frame that can't reach the internet or anything stored in this toolkit",
    "Project Planner: status words like In progress or Complete are matched to the list groups, and any other status gets its own group, so imported projects always show"
  ] },
  { v: "2.3.0", date: "4 Dec 2026", title: "Project docs", items: [
    "New: Docs tab in the Project Planner. Keep execution notes, runbooks, how-tos and meeting notes as Markdown with the project, with search, tags, a live preview and history",
    "Start a doc from a template (Execution notes, Runbook, Meeting notes or blank); Add timestamp logs the date and time as you work through steps",
    "Docs save with the project as pages/*.md in your project folder and on GitHub; .md files edited or added in the folder come back with Reload from folder",
    "Markdown previews in the Planner now show numbered lists and ``` code blocks",
    "Fix: typing in Project Planner forms kept losing the cursor after each letter",
    "Fix: long text in boxes across all tools can be scrolled again"
  ] },
  { v: "2.2.0", date: "4 Dec 2026", title: "Themes", items: [
    "New themes, each named after a place penguins live: Aurora (the original purple), Antarctica (sea ice and glacier blue), Galápagos (lava and sunset) and Aotearoa (fern, tussock and earth)",
    "Pick one under Aa › Theme in the top bar. Each has a light and a dark version, and the moon button still switches between them",
    "The sidebar logo, tab icon, home page title, tool icons and falling penguins follow the theme",
    "The Changelog page moved into the app, so it follows your theme and reading options too",
    "Every page checked for text contrast in all four schemes, light and dark",
    "Release fix: the tool list and site styles are now fetched fresh after each release, so a new tool can't send you back to the home page"
  ] },
  { v: "2.1.0", date: "4 Dec 2026", title: "ERD Builder", items: [
    "New: ERD Builder. Write tables, columns and links as short text, drag the boxes into place, colour tables and add notes. Crow's foot ends show many to one, one to one and many to many",
    "ERD Builder imports CREATE TABLE scripts (with primary and foreign keys), Mermaid erDiagram text and tables from your Schema Map; exports SVG, PDF, PNG, Mermaid and CREATE TABLE SQL, and saves to a file you can share",
    "Query ERD: new Title option. It's printed at the top of SVG, PDF and PNG downloads and used as the file name. Left blank, it's read from the query's notes block or a \"-- Title:\" comment",
    "Query ERD: Open in ERD Builder copies the diagram over so you can rearrange it, add tables and mark how tables relate"
  ] },
  { v: "2.0.0", date: "3 Dec 2026", title: "Rebuilt in Ember", items: [
    "The whole site is rebuilt as one Ember app using the Canon UI kit (delphicanon), so every tool shares the same controls, switches, menus and dialogs",
    "Same addresses, same tools and your saved data carries over: projects, flowcharts, Ontrack pages and settings stay in this browser as before",
    "Query ERD: options, trace, findings and joins rebuilt with kit parts; the diagram and column tracing work as before",
    "Flowchart Builder: new kit toolbar, menus, settings panel and dialogs around the same canvas; the first example chart is now saved straight away so it can be linked to a project",
    "Project Planner: kit toolbar, project list, header, tabs and edit boxes (task, sub-tasks, note, risk, project, Markdown import); tab views, folder and GitHub saving work as before",
    "Workflow Viewer: kit file drop, samples, paste box, outline, details and find; switched-off activities now show dashed and italic instead of faded, so they're easier to read",
    "Ontrack Page Builder, SSRS tools, SQL tools and the rest rebuilt as kit pages; typing in a box no longer loses your place",
    "New About page (click \"Developed by LR\"): who made the toolkit, plus buttons to report a problem or suggest a tool on GitHub",
    "New logo and favicon: a simple penguin that stays clear at every size",
    "Random Password Generator: pick the word lists (colours, friendly words or weather, then animals, hand tools, vehicles, fruit and veg, birds, space, instruments, sports or a mix) and the number range",
    "Home page: the falling penguins now come down in columns, so they never overlap",
    "Sidebar widens to fit tool names in every reading font, and the penguin tab stays on its edge",
    "Example data is all made up, so the tools are safe to share outside the college",
    "Every switch, box and dropdown now has a name for screen readers; text contrast checked on every page in light and dark",
    "Fixed: the kit's controls turned green and gold when the computer was in dark mode",
    "Still no outside requests: tools run in your browser, and only GitHub saves (opt-in) leave it",
    "Behind the scenes: the site is now built with a GitHub Action when main changes"
  ] },
  { v: "1.3.4", date: "2 Dec 2026", title: "Flush restyle", items: [
    "New look across the site: square corners, thin divider lines, joined button strips and a condensed font",
    "Same purple palette in light and dark; the font is stored with the site, so still no outside requests",
    "\"How to use\" is now a card to the right of each tool's title; it opens over the page and closes on Esc or a click elsewhere",
    "Penguin tab: when scrolled down it takes you back to the top; at the top it folds the sidebar to an icon rail (click again to open it). Remembered between visits",
    "Every tool's button rows now use the same flush toolbar strip, matching the Flowchart Builder toolbar",
    "Reading options (Aa in the top bar): choose Condensed, Open Sans, Atkinson Hyperlegible, Lexend, OpenDyslexic or your system font, and wider letter and line spacing. Fonts are stored with the site",
    "Fix: the home page penguin background no longer smears into solid blocks when the browser is zoomed out",
    "Tools now fill the full width of the window (no more narrow centre column on wide screens or when zoomed out)",
    "Tools follow the Canon UI kit patterns (from delphitools): 44px controls, switches for on/off options, borderless text areas, segmented tabs, heading bands, tiles, drop zones and dialogs"
  ] },
  { v: "1.3.3", date: "2 Dec 2026", title: "Flowchart Builder toolbar and styles", items: [
    "New toolbar: File, Align and Export menus, undo/redo, duplicate/delete, grid and snap toggles, zoom and a shortcuts help",
    "Keys can explain colours, shapes and line styles (+ Colour, + Shape, + Line, Match everything); several keys per diagram",
    "New shapes: preparation, manual input, manual step, delay, off-page link and free text; shapes grouped in the palette",
    "Shape border colour and weight, text size; arrow colour, thickness and dotted lines; more fill colours"
  ] },
  { v: "1.3.2", date: "2 Dec 2026", title: "Flowchart key", items: [
    "Flowchart Builder: new Key shape that explains what each colour means; it starts from the colours used and stays out of the flow, Tidy and Mermaid"
  ] },
  { v: "1.3.1", date: "2 Dec 2026", title: "Sub-tasks", items: [
    "Project Planner: tasks can have sub-tasks. Open them with ▸ in the task list or in the task's edit box; tasks and board cards show ☑ done/total",
    "When every sub-task is ticked you can mark the task done in one click; sub-tasks go to and from Markdown as indented checkboxes"
  ] },
  { v: "1.3.0", date: "30 Nov 2026", title: "Report datasets to projects", items: [
    "New: Report Datasets to Project: upload .rdl files, pick datasets, and copy their SQL into a project's SQL store (new, update or unchanged shown first)",
    "Report parameters become commented DECLARE lines; stored procedure datasets become an EXEC",
    "One click opens the project and saves it to GitHub; SSRS Report Inspector has a Send datasets to a project button",
    "Or commit the .sql files (and optionally the .rdl) straight into any GitHub repo and folder; unchanged files are skipped"
  ] },
  { v: "1.2.1", date: "25 Nov 2026", title: "Fix: GitHub save errors", items: [
    "Project Planner retries a GitHub save when GitHub answers with a server error (500), and says which file failed if it still can't"
  ] },
  { v: "1.2.0", date: "25 Nov 2026", title: "Screens in projects", items: [
    "Project Planner: new Screens tab for Screen Designer exports (.uafx): page versions, DataLinks, layout, custom HTML and notes",
    "Checks each screen for validator problems, hard-coded dates, expander columns, writeback tables and access groups",
    "Send a DataLink to the SQL store, SQL Checker or EBS Validator Fixer; screens save as screens/*.uafx to a folder or GitHub",
    "Example project has a made-up screen to show what it reads (no real screens in the site)"
  ] },
  { v: "1.1.2", date: "25 Nov 2026", title: "Fix: delete diagram", items: [
    "Flowchart Builder: Delete this diagram works (it used to come straight back)"
  ] },
  { v: "1.1.1", date: "25 Nov 2026", title: "Flowchart import", items: [
    "Flowchart Builder opens React Flow JSON (nodes + edges), by Open file, paste into From text, or drop on the home page"
  ] },
  { v: "1.1.0", date: "25 Nov 2026", title: "Big update", items: [
    "New: Project Planner: tasks, board, notes, risks & issues, forecast, SQL store and diagrams; save to a folder or GitHub",
    "New: Flowchart Builder: swimlanes, decisions, build from text, export SVG/PDF/PNG/Mermaid",
    "New: SQL Notes Block, EBS Validator Fixer, Safe Change Script, Ontrack Page Builder",
    "SQL Checker runs seven steps; Query ERD exports and traces columns",
    "Home page: tool groups open and close, falling penguin background",
    "Moved to tools.lwr.fyi with the penguin icon; contrast and scrollbar fixes"
  ] },
  { v: "1.0.0", date: "Nov 2026", title: "First version", items: [
    "One site for the toolkit: 14 tools for SQL Server, EBS/ILR and SSRS, with search and light/dark themes"
  ] }
];
