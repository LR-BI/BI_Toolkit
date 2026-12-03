// "How to use" boxes always start closed; open them when needed.
// (Older versions remembered the state, so clear any saved values.)
// On tool pages the box sits as a card to the right of the title and intro.
(function () {
  try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf("bitk.howto.") === 0) localStorage.removeItem(k); }); } catch (e) {}
  var h = document.querySelector("main > h1");
  if (!h) return;
  var lead = h.nextElementSibling && h.nextElementSibling.matches("p.lead") ? h.nextElementSibling : null;
  var box = (lead || h).nextElementSibling;
  if (!box || !box.matches("details.howto")) return;
  var head = document.createElement("div"); head.className = "pagehead";
  var txt = document.createElement("div"); txt.className = "ph-text";
  h.parentNode.insertBefore(head, h);
  txt.appendChild(h); if (lead) txt.appendChild(lead);
  var slot = document.createElement("div"); slot.className = "hc-slot";
  head.appendChild(txt); head.appendChild(slot); slot.appendChild(box);
  box.classList.add("howto-card");
  var sum = box.querySelector("summary");
  var n = box.querySelectorAll(":scope > ol > li").length;
  if (sum && n && !sum.querySelector(".hc-n")) {
    var s = document.createElement("span"); s.className = "hc-n"; s.textContent = n + " steps";
    sum.appendChild(s);
  }
  // Close the open card on Escape or a click elsewhere
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && box.open) box.open = false; });
  document.addEventListener("click", function (e) { if (box.open && !box.contains(e.target)) box.open = false; });
})();
