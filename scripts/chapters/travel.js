/* Travel without the presenter (4 December 2026, owner decisions). Runs on the prototype shell (window.E) after the page logic.
   - A visible Retailer | Supplier pill in the top bar on pages with both companies. It calls the shell's own switch, so the
     account menu keeps working and both stay in step.
   - ?side=retailer|supplier, set by the Intelligence overview, opens the page as that company. All use cases carries it back.
   - #supplier-scorecard and #retailer-scorecard open the Trading view's scorecard tab for that company.
   - ?run=<id> opens a named run from the overview: the page lands on the run's view and a one-line bar at bottom left offers
     Next: Ask Aviator, which opens Aviator with the run's question first. Nothing advances without the viewer's click.
   - History and Rules leave the top bar: no run needs them. Details keeps each view's sources and definitions.
   - Aviator's two questions follow the open tab where the page config names them.
   - On the hosted copy only, the page posts role chosen, run started, run finished and Aviator asked to /events.
   Config: window.TG_TRAVEL_CFG = {page, roles:{sideId:'retailer'|'supplier'}, hashTabs:{hash:[sideId, selector]},
   questions:{'sideId:tabId':[q1, q2]}, runs:{id:{name, side, open:[selector...], q}}}. */
(function () {
  "use strict";
  var C = window.TG_TRAVEL_CFG, E = window.E;
  if (!C || !E || !E.cfg || !E.S) return;
  var S = E.S, $ = function (s) { return document.querySelector(s); };
  var LIVE = location.host === "tg-retail-demo-mcp.onrender.com";
  var Q = new URLSearchParams(location.search);
  var ROLE = C.roles, SIDE = {};
  Object.keys(ROLE).forEach(function (k) { SIDE[ROLE[k]] = k; });
  var WORD = { retailer: "Retailer", supplier: "Supplier" };
  var esc = E.esc;

  var sid = (function () {
    var make = function () { return Math.random().toString(36).slice(2, 12) + Date.now().toString(36); };
    try { var v = sessionStorage.getItem("tg-view"); if (!v) { v = make(); sessionStorage.setItem("tg-view", v); } return v; } catch (e) { return make(); }
  })();
  var send = function (kind, extra) {
    if (!LIVE) return;
    var b = { kind: kind, page: C.page, session: sid, role: ROLE[S.side] };
    Object.keys(extra || {}).forEach(function (k) { b[k] = extra[k]; });
    try {
      var body = JSON.stringify(b);
      if (!(navigator.sendBeacon && navigator.sendBeacon("/events", new Blob([body], { type: "text/plain" }))))
        fetch("/events", { method: "POST", body: body, headers: { "content-type": "text/plain" }, keepalive: true }).catch(function () {});
    } catch (e) { /* events never affect the page */ }
  };

  /* History and Rules leave the top bar. */
  ["#bHist", "#bRules"].forEach(function (s) { var b = $(s); if (b) b.remove(); });

  /* Retailer | Supplier pill */
  var multi = E.cfg.sides.length > 1, pill = null;
  if (multi) {
    var acct = $(".acct");
    pill = document.createElement("div");
    pill.className = "tvr"; pill.id = "tvr"; pill.setAttribute("role", "group"); pill.setAttribute("aria-label", "View for");
    pill.innerHTML = E.cfg.sides.map(function (s) { return '<button type="button" data-tvr="' + esc(s.id) + '" aria-pressed="false">' + esc(WORD[ROLE[s.id]] || s.company) + "</button>"; }).join("");
    if (acct && acct.parentNode) acct.parentNode.insertBefore(pill, acct);
    pill.addEventListener("click", function (e) {
      var b = e.target.closest("[data-tvr]"); if (!b) return; e.stopPropagation();
      if (b.dataset.tvr !== S.side) E.switchSide(b.dataset.tvr);
      var nb = pill.querySelector('[data-tvr="' + b.dataset.tvr + '"]'); if (nb) nb.focus();
    });
  }
  var withSide = function (href) {
    try { var u = new URL(href, location.href); if (ROLE[S.side]) u.searchParams.set("side", ROLE[S.side]); return u.toString(); } catch (e) { return href; }
  };
  var sync = function () {
    if (pill) pill.querySelectorAll("[data-tvr]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.tvr === S.side)); });
    var a = $("#tgAll"); if (a) a.href = withSide(a.getAttribute("href"));
  };
  var quiet = false;
  var sw = E.switchSide;
  E.switchSide = function (id) {
    var before = S.side; sw(id);
    if (S.side !== before) { sync(); if (!quiet) send("role_chosen"); }
  };
  var switchQuiet = function (id) {
    if (!id || id === S.side) return;
    quiet = true; E.switchSide(id); quiet = false;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  };

  /* Aviator's questions follow the open tab; a run at its last step puts its question first. Always two. */
  var run = null;
  var activeTab = function () { var t = document.querySelector('[role="tab"][aria-selected="true"]'); return t ? (t.dataset.tab || t.dataset.ectab || "") : ""; };
  var q0 = E.page.questions;
  E.page.questions = function () {
    var key = S.side + ":" + activeTab();
    var list = (C.questions && C.questions[key] ? C.questions[key] : q0()).slice();
    if (run && run.at === 1 && run.def.q && S.side === run.def.side) {
      var i = list.indexOf(run.def.q);
      if (i > 0) { list.splice(i, 1); list.unshift(run.def.q); } else if (i < 0) list = [run.def.q, list[0]];
    }
    return list.slice(0, 2);
  };
  /* A suggested question submits Aviator's form too: count one question per 1.5 seconds. */
  var lastAsk = 0, asked = function (suggested) { var t = Date.now(); if (t - lastAsk < 1500) return; lastAsk = t; send("aviator_asked", { suggested: suggested }); };
  document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("#avc-sug button")) asked(true); }, true);
  document.addEventListener("submit", function (e) { if (e.target && e.target.id === "avc-form") asked(false); }, true);

  /* A tab that filters the list clears a headline tile's filter first, so the tab never opens empty (Early cash's Not eligible). */
  if (C.tabsClearTile) document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest(C.tabsClearTile) && S.tile) S.tile[S.side] = null;
  }, true);

  /* Runs */
  var click = function (sel) { var el = document.querySelector(sel); if (el) el.click(); return !!el; };
  var bar = null;
  var drawBar = function () {
    if (!run) { if (bar) bar.remove(); bar = null; return; }
    if (!bar) { bar = document.createElement("div"); bar.className = "tvs"; bar.id = "tvs"; bar.setAttribute("role", "region"); document.body.appendChild(bar); }
    bar.setAttribute("aria-label", run.def.name);
    bar.innerHTML = "<b>" + esc(run.def.name) + "</b><span>" + (run.at + 1) + " of 2</span>" +
      (run.at === 0 ? '<button class="btn" type="button" data-tvs="next">Next: Ask Aviator</button>' : "") +
      '<button class="tb" type="button" data-tvs="close">Close</button>';
  };
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-tvs]"); if (!b || !run) return;
    if (b.dataset.tvs === "close") { run = null; drawBar(); var f = $("#avb"); if (f) f.focus(); return; }
    if (b.dataset.tvs === "next") {
      if (run.def.side !== S.side) switchQuiet(run.def.side);
      run.at = 1; drawBar(); E.toggleAv(true); send("run_finished", { run: run.id, step: 2 });
    }
  });
  var startRun = function (id) {
    var def = C.runs && C.runs[id]; if (!def) return;
    switchQuiet(def.side);
    (def.open || []).forEach(click);
    run = { id: id, def: def, at: 0 }; drawBar();
    send("run_started", { run: id, step: 1 });
  };

  /* Arrival */
  switchQuiet(SIDE[String(Q.get("side") || "").toLowerCase()]);
  var h = (location.hash || "").replace(/^#/, "");
  if (C.hashTabs && C.hashTabs[h]) { switchQuiet(C.hashTabs[h][0]); click(C.hashTabs[h][1]); }
  if (Q.get("run")) startRun(String(Q.get("run")).toLowerCase());
  sync();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", sync);
})();
