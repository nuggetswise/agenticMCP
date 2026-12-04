/* Travel without the presenter, Intelligence overview (4 December 2026, owner decisions). Runs after the page's own scripts.
   - The existing View for chips (Both, Supplier, Retailer) move up beside the hero's buttons as one highlighted pill. Both
     stays the default. The choice carries into every prototype link as ?side=, and ?side= on arrival selects it.
   - Each use case lists the runs for the chosen view under its title; each opens the prototype at that run (?run=).
   - A Data Platform box on the spine opens its use case, and Close returns to the spine where the viewer was.
   - On the hosted copy, choosing a view posts role_chosen to /events.
   Config: window.TG_TRAVEL_OV = {runs:{cardId:[[runId, name, 'ret'|'sup']]}, retailerHash:{cardId:[retailerHash, supplierHash]}}. */
(function () {
  "use strict";
  var C = window.TG_TRAVEL_OV; if (!C) return;
  var $ = function (s) { return document.querySelector(s); };
  var LIVE = location.host === "tg-retail-demo-mcp.onrender.com";
  var ROLE = { ret: "retailer", sup: "supplier", all: "both" }, KEY = { retailer: "ret", supplier: "sup" };
  var WORD = { ret: "Retailer", sup: "Supplier" };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var sid = (function () {
    var make = function () { return Math.random().toString(36).slice(2, 12) + Date.now().toString(36); };
    try { var v = sessionStorage.getItem("tg-view"); if (!v) { v = make(); sessionStorage.setItem("tg-view", v); } return v; } catch (e) { return make(); }
  })();
  var send = function (kind, extra) {
    if (!LIVE) return;
    var b = { kind: kind, page: "intelligence", session: sid }; Object.keys(extra || {}).forEach(function (k) { b[k] = extra[k]; });
    try { var body = JSON.stringify(b); if (!(navigator.sendBeacon && navigator.sendBeacon("/events", new Blob([body], { type: "text/plain" })))) fetch("/events", { method: "POST", body: body, headers: { "content-type": "text/plain" }, keepalive: true }).catch(function () {}); } catch (e) { /* never affects the page */ }
  };

  /* View for: raise the existing chips beside the hero buttons */
  var side = $("#f-side"), ctas = $(".hero .ctas");
  if (side && ctas) { var w = document.createElement("div"); w.className = "tvpick"; ctas.parentNode.insertBefore(w, ctas.nextSibling); w.appendChild(side); }
  var cur = function () { var b = side && side.querySelector('.chip[aria-pressed="true"]'); return b ? b.dataset.side : "all"; };

  /* Prototype links carry the view; the Trading view card opens the scorecard for the chosen company */
  var protoLinks = function () { return [].slice.call(document.querySelectorAll('a[href*="onrender.com/p/p"]')); };
  protoLinks().forEach(function (a) { a.dataset.tvBase = a.getAttribute("href"); });
  var linkFor = function (base, k, run) {
    try {
      var u = new URL(base);
      if (k === "ret" || k === "sup") u.searchParams.set("side", ROLE[k]); else u.searchParams.delete("side");
      if (run) u.searchParams.set("run", run);
      var h = (u.hash || "").replace(/^#/, ""), pair = C.scorecardHash || [];
      if (h && pair.indexOf(h) >= 0) u.hash = k === "sup" ? pair[1] : pair[0];
      return u.toString();
    } catch (e) { return base; }
  };

  /* Runs under each use case's title */
  Object.keys(C.runs || {}).forEach(function (id) {
    var art = document.getElementById("uc-" + id); if (!art) return;
    var head = art.querySelector(".uh"); if (!head) return;
    var box = document.createElement("div"); box.className = "tvruns"; box.dataset.card = id;
    head.parentNode.insertBefore(box, head.nextSibling);
  });
  var drawRuns = function () {
    var k = cur();
    document.querySelectorAll(".tvruns").forEach(function (box) {
      var id = box.dataset.card, art = document.getElementById("uc-" + id);
      var base = art && art.querySelector("a.uo, a.btn[href*='/p/p']"); base = base ? base.dataset.tvBase || base.getAttribute("href") : null;
      var rows = (C.runs[id] || []).filter(function (r) { return k === "all" || r[2] === k; });
      box.hidden = !rows.length || !base;
      box.innerHTML = rows.map(function (r) {
        return '<a class="tvrun" href="' + esc(linkFor(base, r[2], r[0])) + '" target="_blank" rel="noopener">' + esc(r[1]) +
          (k === "all" ? '<span class="tvr-tag">' + WORD[r[2]] + "</span>" : "") + "</a>";
      }).join("");
    });
    protoLinks().forEach(function (a) { if (a.dataset.tvBase) a.setAttribute("href", linkFor(a.dataset.tvBase, k)); });
  };
  if (side) side.addEventListener("click", function (e) {
    var b = e.target.closest(".chip"); if (!b) return;
    setTimeout(function () { drawRuns(); send("role_chosen", { role: ROLE[b.dataset.side] }); }, 0);
  });
  var want = KEY[String(new URLSearchParams(location.search).get("side") || "").toLowerCase()];
  if (want && side) { var b0 = side.querySelector('.chip[data-side="' + want + '"]'); if (b0) b0.click(); }
  drawRuns();
  /* The slide view rewrites links when it opens a use case: keep the view on them too. */
  var sl = new MutationObserver(function () { document.querySelectorAll('a.slo[href*="onrender.com/p/p"]').forEach(function (a) { if (!a.dataset.tvBase) a.dataset.tvBase = a.getAttribute("href"); a.setAttribute("href", linkFor(a.dataset.tvBase, cur())); }); });
  sl.observe(document.body, { childList: true, subtree: true });

  /* Spine boxes return to the spine on Close */
  var back = null;
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('#spine a[href^="#uc-"]'); if (a) back = window.scrollY;
  }, true);
  var html = document.documentElement, wasOn = html.classList.contains("sl-on");
  new MutationObserver(function () {
    var on = html.classList.contains("sl-on");
    if (wasOn && !on && back != null) { var y = back; back = null; [0, 120, 320].forEach(function (t) { setTimeout(function () { window.scrollTo({ top: y, behavior: "instant" }); }, t); }); }
    wasOn = on;
  }).observe(html, { attributes: true, attributeFilter: ["class"] });
})();
