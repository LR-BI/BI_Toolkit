// Loaded in <head>: applies the saved theme before paint, and lets one page hand data to another tool page.
(function () {
  try { var t = localStorage.getItem("bitk.theme"); if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t); } catch (e) {}
  // Colour scheme (Aurora when not set)
  try { var pal = localStorage.getItem("bitk.palette"); if (/^(antarctica|galapagos|aotearoa)$/.test(pal || "")) document.documentElement.setAttribute("data-palette", pal); } catch (e) {}
  // Reading options (font and spacing), also before paint
  try {
    var f = localStorage.getItem("bitk.font"), sp = localStorage.getItem("bitk.space");
    if (f) document.documentElement.setAttribute("data-font", f);
    if (sp) document.documentElement.setAttribute("data-space", sp);
  } catch (e) {}
  // Tab icon in the scheme's colour (the files in assets/ stay purple for Aurora)
  var LOGO = { antarctica: "#1d5d64", galapagos: "#a3000a", aotearoa: "#2f5700" };
  function setIcon() {
    var c = LOGO[document.documentElement.getAttribute("data-palette") || ""], links = document.querySelectorAll('link[rel="icon"]');
    for (var i = 0; i < links.length; i++) {
      var l = links[i];
      if (!l.getAttribute("data-orig")) l.setAttribute("data-orig", l.getAttribute("href") + "|" + (l.getAttribute("type") || "") + "|" + (l.getAttribute("sizes") || ""));
      var o = l.getAttribute("data-orig").split("|");
      if (!c) { l.setAttribute("href", o[0]); if (o[1]) l.setAttribute("type", o[1]); if (o[2]) l.setAttribute("sizes", o[2]); continue; }
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="' + c + '"/>' +
        '<path d="M32.51 5.88c-6.12 0-10.48 5.6-10.48 14.56v6.72c-3.49 5.6-5.24 12.32-5.24 19.04 0 7.84 3.49 12.32 10.48 12.32h10.48c5.24 0 7.86-4.48 7.86-11.2 0-7.84-2.62-14.56-6.12-20.16v-5.6C39.5 12.6 38.63 5.88 32.51 5.88z" fill="#fff"/>' +
        '<path d="M38.38 14.62l10.08 3.92-10.08 3.36z" fill="#fff"/>' +
        '<path d="M22.03 30.52c-5.24 5.6-8.74 13.44-8.74 21.28 0 1.12.87 1.12 1.75 1.12 4.37-2.24 7.86-7.84 9.61-13.44z" fill="#fff" stroke="' + c + '" stroke-width="2.46" stroke-linejoin="round"/>' +
        '<circle cx="33.39" cy="14.84" r="3.14" fill="' + c + '"/></svg>';
      l.setAttribute("type", "image/svg+xml"); l.removeAttribute("sizes");
      l.setAttribute("href", "data:image/svg+xml," + encodeURIComponent(svg));
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setIcon); else setIcon();
  try { new MutationObserver(setIcon).observe(document.documentElement, { attributes: true, attributeFilter: ["data-palette"] }); } catch (e) {}

  var KEY = "bitk.handoff";
  window.BITK = {
    // Stored in this browser only, read once, and ignored after 2 minutes.
    give: function (obj) { try { obj.at = Date.now(); localStorage.setItem(KEY, JSON.stringify(obj)); return true; } catch (e) { return false; } },
    take: function () {
      try {
        var s = localStorage.getItem(KEY); if (!s) return null;
        localStorage.removeItem(KEY);
        var o = JSON.parse(s); return o && Date.now() - (o.at || 0) < 120000 ? o : null;
      } catch (e) { return null; }
    }
  };
})();
