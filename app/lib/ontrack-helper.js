// Ontrack Field Helper: selectors and jQuery / plain JS snippets for EBS Screen Designer fields.
// c: { dl, row, fields: [..], val, grid, vanilla }
function q(s) { return "'" + String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "'"; }

export   function selectors(c, f) {
  var tail = "DataLinks[" + c.dl + "].Data[" + c.row + "].Items[" + f + "]";
  return {
    name: "DataModel." + tail + ".Value",
    input: '[name$="' + tail + '.Value"]:not([type="hidden"])',
    twin: '[name$="' + tail + '.OriginalItem.Value"]',
    disp: '[id*="_Items_' + f + '__Value_"][id$="_DISP"]'
  };
}

var HELP_JQ = [
  "// ---- EBS field helpers (paste once per screen) ----",
  "function ebsTail(dl, row, field) { return 'DataLinks[' + dl + '].Data[' + row + '].Items[' + field + ']'; }",
  "// Visible input for a field (empty jQuery object if the field is read-only)",
  "function ebsInput(field, dl, row) {",
  "  return $('[name$=\"' + ebsTail(dl || 'DL', row || 0, field) + '.Value\"]').not('[type=\"hidden\"]');",
  "}",
  "// Read-only display span (used instead of an input when the field is locked)",
  "function ebsDisplay(field) { return $('[id*=\"_Items_' + field + '__Value_\"][id$=\"_DISP\"]'); }",
  "// Value whether the field is editable or read-only",
  "function ebsGet(field, dl, row) {",
  "  var $i = ebsInput(field, dl, row);",
  "  return String($i.length ? $i.val() : ebsDisplay(field).text()).trim();",
  "}",
  "// Set a value and fire change so EBS picks it up",
  "function ebsSet(field, value, dl, row) {",
  "  var $i = ebsInput(field, dl, row);",
  "  $i.val(value).each(function () {   // real events, so EBS and jQuery handlers both see it",
  "    this.dispatchEvent(new Event('input', { bubbles: true }));",
  "    this.dispatchEvent(new Event('change', { bubbles: true }));",
  "  });",
  "  return $i.length > 0;",
  "}",
  "// Run fn once the selector exists (screens render after page load)",
  "function ebsWhenReady(selector, fn, timeoutMs) {",
  "  if ($(selector).length) { fn(); return; }",
  "  var obs = new MutationObserver(function () {",
  "    if ($(selector).length) { obs.disconnect(); fn(); }",
  "  });",
  "  obs.observe(document.body, { childList: true, subtree: true });",
  "  setTimeout(function () { obs.disconnect(); }, timeoutMs || 15000);",
  "}"
];
var HELP_JS = [
  "// ---- EBS field helpers (paste once per screen, no jQuery) ----",
  "function ebsTail(dl, row, field) { return 'DataLinks[' + dl + '].Data[' + row + '].Items[' + field + ']'; }",
  "function ebsInput(field, dl, row) {",
  "  return document.querySelector('[name$=\"' + ebsTail(dl || 'DL', row || 0, field) + '.Value\"]:not([type=\"hidden\"])');",
  "}",
  "function ebsDisplay(field) { return document.querySelector('[id*=\"_Items_' + field + '__Value_\"][id$=\"_DISP\"]'); }",
  "function ebsGet(field, dl, row) {",
  "  var i = ebsInput(field, dl, row);",
  "  if (i) return i.value.trim();",
  "  var d = ebsDisplay(field); return d ? d.textContent.trim() : '';",
  "}",
  "function ebsSet(field, value, dl, row) {",
  "  var i = ebsInput(field, dl, row); if (!i) return false;",
  "  i.value = value;",
  "  i.dispatchEvent(new Event('input', { bubbles: true }));",
  "  i.dispatchEvent(new Event('change', { bubbles: true }));",
  "  return true;",
  "}",
  "function ebsWhenReady(selector, fn, timeoutMs) {",
  "  if (document.querySelector(selector)) { fn(); return; }",
  "  var obs = new MutationObserver(function () {",
  "    if (document.querySelector(selector)) { obs.disconnect(); fn(); }",
  "  });",
  "  obs.observe(document.body, { childList: true, subtree: true });",
  "  setTimeout(function () { obs.disconnect(); }, timeoutMs || 15000);",
  "}"
];

export function code(c, snip) {
  var f = c.fields[0] || "FIELD", f2 = c.fields[1] || "OTHER_FIELD", dl = q(c.dl), row = c.row, V = c.vanilla;
  var s = selectors(c, f), notes = {
    helpers: "Defines ebsInput, ebsDisplay, ebsGet, ebsSet and ebsWhenReady. The other snippets use these.",
    get: "Reads each field whether it's an editable input or locked as read-only text.",
    set: "Sets the value and fires real input and change events so EBS treats it as edited. Does nothing if the field is read-only.",
    ready: "Screens build their inputs after the page loads, so wait for the field before touching it.",
    ajax: "Grids and panels redraw after ajax calls and lose your changes; this re-applies them after each call.",
    "default": "Fills in the value only when the field is blank, e.g. a default employment status for 16-18 full-time learners. Add your own condition.",
    toggle: "Shows or hides the second field based on the first field's value. Adjust the wrapper (.closest) to match the screen's layout.",
    grid: "Colours grid cells by their text, and re-applies whenever the grid redraws. Set the grid selector and the column index."
  };
  var L = [];
  if (snip === "helpers") return { note: notes[snip], code: (V ? HELP_JS : HELP_JQ).join("\n").replace(/'DL'/g, dl) };
  var ready = '[name$="DataLinks[' + c.dl + '].Data[' + row + '].Items[' + f + '].Value"], ' + s.disp;
  if (snip === "get") {
    c.fields.forEach(function (x) { L.push("var " + x.toLowerCase().replace(/[^a-z0-9]+/g, "_") + " = ebsGet('" + x + "', " + dl + ", " + row + ");"); });
    L.push("console.log(" + c.fields.map(function (x) { return x.toLowerCase().replace(/[^a-z0-9]+/g, "_"); }).join(", ") + ");");
  } else if (snip === "set") {
    L.push("ebsWhenReady('" + ready + "', function () {");
    L.push("  ebsSet('" + f + "', " + q(c.val) + ", " + dl + ", " + row + ");");
    L.push("});");
  } else if (snip === "ready") {
    L.push("ebsWhenReady('" + ready + "', function () {");
    L.push("  // " + f + " is on the page now");
    L.push("  var v = ebsGet('" + f + "', " + dl + ", " + row + ");");
    L.push("  console.log('" + f + " =', v);");
    L.push("});");
  } else if (snip === "ajax") {
    L.push("function applyTweaks() {");
    L.push("  // your changes here, e.g.:");
    L.push("  var v = ebsGet('" + f + "', " + dl + ", " + row + ");");
    L.push("}");
    if (V) {
      L.push("// No jQuery: watch for redraws instead of ajax events");
      L.push("var tweakTimer;");
      L.push("new MutationObserver(function () { clearTimeout(tweakTimer); tweakTimer = setTimeout(applyTweaks, 100); })");
      L.push("  .observe(document.body, { childList: true, subtree: true });");
    } else {
      L.push("$(document).ajaxComplete(function () { setTimeout(applyTweaks, 50); });");
    }
    L.push("applyTweaks();");
  } else if (snip === "default") {
    L.push("ebsWhenReady('" + ready + "', function () {");
    L.push("  if (ebsGet('" + f + "', " + dl + ", " + row + ") === '') {");
    L.push("    // add a condition here if the default only applies to some learners, e.g.");
    L.push("    // var age = ...; if (age < 16 || age > 18) return;");
    L.push("    ebsSet('" + f + "', " + q(c.val) + ", " + dl + ", " + row + ");");
    L.push("  }");
    L.push("});");
  } else if (snip === "toggle") {
    var t2 = selectors(c, f2);
    L.push("function toggle" + f2.replace(/[^A-Za-z0-9]/g, "") + "() {");
    L.push("  var show = ebsGet('" + f + "', " + dl + ", " + row + ") === " + q(c.val) + ";");
    if (V) {
      L.push("  var el = document.querySelector('" + t2.input + "') || document.querySelector('" + t2.disp + "');");
      L.push("  var wrap = el && el.closest('.form-group, .control-group, tr');   // adjust to the screen's layout");
      L.push("  if (wrap) wrap.style.display = show ? '' : 'none';");
      L.push("}");
      L.push("ebsWhenReady('" + ready + "', function () {");
      L.push("  toggle" + f2.replace(/[^A-Za-z0-9]/g, "") + "();");
      L.push("  var i = ebsInput('" + f + "', " + dl + ", " + row + "); if (i) i.addEventListener('change', toggle" + f2.replace(/[^A-Za-z0-9]/g, "") + ");");
      L.push("});");
    } else {
      L.push("  var $el = $('" + t2.input + "').add('" + t2.disp + "');");
      L.push("  $el.closest('.form-group, .control-group, tr').toggle(show);   // adjust to the screen's layout");
      L.push("}");
      L.push("ebsWhenReady('" + ready + "', function () {");
      L.push("  toggle" + f2.replace(/[^A-Za-z0-9]/g, "") + "();");
      L.push("  $(document).on('change', '" + s.input + "', toggle" + f2.replace(/[^A-Za-z0-9]/g, "") + ");");
      L.push("});");
    }
  } else if (snip === "grid") {
    var g = c.grid;
    L.push("// Colour cells in column COL (0 = first) by their text");
    L.push("var GRID = " + q(g) + ", COL = 0;");
    L.push("var RULES = { 'Withdrawn': '#f8dcdc', 'At risk': '#faeeda', 'Complete': '#d8f3e3' };");
    L.push("function styleGrid() {");
    if (V) {
      L.push("  document.querySelectorAll(GRID + ' tbody tr').forEach(function (tr) {");
      L.push("    var td = tr.children[COL]; if (!td) return;");
      L.push("    var colour = RULES[td.textContent.trim()];");
      L.push("    td.style.backgroundColor = colour || '';");
      L.push("  });");
    } else {
      L.push("  $(GRID).find('tbody tr').each(function () {");
      L.push("    var $td = $(this).children().eq(COL);");
      L.push("    var colour = RULES[$td.text().trim()];");
      L.push("    $td.css('background-color', colour || '');");
      L.push("  });");
    }
    L.push("}");
    L.push("// Grids redraw on paging/sorting/ajax, so watch and re-apply");
    L.push("var gridTimer;");
    L.push("new MutationObserver(function () { clearTimeout(gridTimer); gridTimer = setTimeout(styleGrid, 50); })");
    L.push("  .observe(document.body, { childList: true, subtree: true });");
    L.push("styleGrid();");
  }
  return { note: notes[snip], code: "// Needs the Helpers snippet on the same screen\n" + L.join("\n") };
}


export function rowsFor(c, f) {
var s = selectors(c, f), w = (x) => (c.vanilla ? "document.querySelector('" + x + "')" : "$('" + x + "')");
return [
  ["Input name", s.name],
  ["Visible input", w(s.input)],
  ["Hidden twin", w(s.twin)],
  ["Read-only text", w(s.disp)],
  ["Check in F12", "$('" + s.input + "').length + ' input, ' + $('" + s.disp + "').length + ' display'"],
];
}
export const SNIPS = [["helpers", "Helpers"], ["get", "Read value"], ["set", "Set value"], ["ready", "Wait for field"], ["ajax", "After ajax refresh"], ["default", "Default if blank"], ["toggle", "Show / hide a field"], ["grid", "Style grid cells"]];
