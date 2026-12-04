/* Travel without the presenter (4 December 2026, owner decisions). Runs after the page logic, on either prototype shell
   (the shared shell with window.E, or the older shell of Programme readiness and Marketplace to Wholesale).
   - A highlighted Retailer | Supplier pill in the top bar on every page; it is the only company switch. On a page one company
     uses, the other side shows disabled. The account menu keeps the person and company name and no longer opens.
   - ?side=retailer|supplier opens the page as that company; All use cases carries it back.
   - #supplier-scorecard and #retailer-scorecard open the Trading view's scorecard tab for that company.
   - ?run=<id> opens a named run: the page lands on the run's view, and a one-line bar at bottom left offers Next: Ask Aviator,
     which opens Aviator with the run's question first. Nothing advances without the viewer's click. (Shared shell only.)
   - dropHistoryRules removes History and Rules from the top bar (the Intelligence prototypes).
   - Aviator's two questions follow the open tab where the page config names them. (Shared shell only.)
   - On the hosted copy only, the page posts role chosen, run started, run finished and Aviator asked to /events.
   Config: window.TG_TRAVEL_CFG = {page, roles:{sideId:'retailer'|'supplier'}, dropHistoryRules, hashTabs:{hash:[sideId, selector]},
   questions:{'sideId:tabId':[q1, q2]}, runs:{id:{name, side, open:[selector...], q}}, tabsClearTile}. */
(function () {
  "use strict";
  var C = window.TG_TRAVEL_CFG; if (!C) return;
  var E = window.E && window.E.cfg && window.E.S ? window.E : null;
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var LIVE = location.host === "tg-retail-demo-mcp.onrender.com";
  var Q = new URLSearchParams(location.search);
  var ROLE = C.roles, SIDE = {};
  Object.keys(ROLE).forEach(function (k) { SIDE[ROLE[k]] = k; });

  var side = function () {
    var b = document.querySelector('#menu [data-side][aria-checked="true"]');
    return b ? b.dataset.side : (E ? E.S.side : Object.keys(ROLE)[0]);
  };
  var sid = (function () {
    var make = function () { return Math.random().toString(36).slice(2, 12) + Date.now().toString(36); };
    try { var v = sessionStorage.getItem("tg-view"); if (!v) { v = make(); sessionStorage.setItem("tg-view", v); } return v; } catch (e) { return make(); }
  })();
  var send = function (kind, extra) {
    if (!LIVE) return;
    var b = { kind: kind, page: C.page, session: sid, role: ROLE[side()] };
    Object.keys(extra || {}).forEach(function (k) { b[k] = extra[k]; });
    try {
      var body = JSON.stringify(b);
      if (!(navigator.sendBeacon && navigator.sendBeacon("/events", new Blob([body], { type: "text/plain" }))))
        fetch("/events", { method: "POST", body: body, headers: { "content-type": "text/plain" }, keepalive: true }).catch(function () {});
    } catch (e) { /* events never affect the page */ }
  };

  if (C.dropHistoryRules) ["#bHist", "#bRules"].forEach(function (s) { var b = $(s); if (b) b.remove(); });

  /* The account menu shows who is signed in; the pill is the only company switch. */
  var acctSel = "#acct, #acctb";
  document.documentElement.classList.add("tv-onepill");
  document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest(acctSel)) { e.stopPropagation(); e.preventDefault(); } }, true);
  document.addEventListener("keydown", function (e) { if (e.target.closest && e.target.closest(acctSel) && /^(Enter| |ArrowDown|ArrowUp)$/.test(e.key)) { e.stopPropagation(); e.preventDefault(); } }, true);
  var lockAcct = function () {
    var a = document.querySelector(acctSel); if (!a) return;
    a.setAttribute("aria-haspopup", "false"); a.removeAttribute("aria-expanded"); a.setAttribute("tabindex", "-1");
    var m = $("#menu"); if (m) m.classList.remove("on");
  };

  /* Retailer | Supplier pill */
  var pill = document.createElement("div");
  pill.className = "tvr"; pill.id = "tvr"; pill.setAttribute("role", "group"); pill.setAttribute("aria-label", "View for");
  pill.innerHTML = ["retailer", "supplier"].map(function (r) {
    var id = SIDE[r], w = r === "retailer" ? "Retailer" : "Supplier";
    return id ? '<button type="button" data-tvr="' + esc(id) + '" aria-pressed="false">' + w + "</button>"
              : '<button type="button" disabled aria-disabled="true" aria-pressed="false">' + w + "</button>";
  }).join("");
  var acctBox = document.querySelector(".acct");
  if (acctBox && acctBox.parentNode) acctBox.parentNode.insertBefore(pill, acctBox);
  var switchTo = function (id) {
    if (!id || id === side()) return false;
    var item = document.querySelector('#menu [data-side="' + id + '"]');
    if (item) item.click(); else if (E) E.switchSide(id);
    return side() === id;
  };
  var withSide = function (href) {
    try { var u = new URL(href, location.href); if (ROLE[side()]) u.searchParams.set("side", ROLE[side()]); return u.toString(); } catch (e) { return href; }
  };
  var sync = function () {
    var s = side();
    pill.querySelectorAll("[data-tvr]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.tvr === s)); });
    var a = $("#tgAll"); if (a) a.href = withSide(a.getAttribute("href"));
    lockAcct();
  };
  pill.addEventListener("click", function (e) {
    var b = e.target.closest("[data-tvr]"); if (!b) return; e.stopPropagation();
    if (switchTo(b.dataset.tvr)) send("role_chosen");
    sync(); var nb = pill.querySelector('[data-tvr="' + b.dataset.tvr + '"]'); if (nb) nb.focus();
  });
  var m0 = $("#menu");
  if (m0) new MutationObserver(sync).observe(m0, { subtree: true, attributes: true, attributeFilter: ["aria-checked"] });
  var switchQuiet = function (id) {
    if (!switchTo(id)) return;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  };

  /* Aviator's questions follow the open tab; a run at its last step puts its question first. Always two. */
  var run = null;
  if (E) {
    var activeTab = function () { var t = document.querySelector('[role="tab"][aria-selected="true"]'); return t ? (t.dataset.tab || t.dataset.ectab || "") : ""; };
    var q0 = E.page.questions;
    E.page.questions = function () {
      var key = side() + ":" + activeTab();
      var list = (C.questions && C.questions[key] ? C.questions[key] : q0()).slice();
      if (run && run.at === 1 && run.def.q && side() === run.def.side) {
        var i = list.indexOf(run.def.q);
        if (i > 0) { list.splice(i, 1); list.unshift(run.def.q); } else if (i < 0) list = [run.def.q, list[0]];
      }
      return list.slice(0, 2);
    };
  }
  /* A suggested question submits Aviator's form too: count one question per 1.5 seconds. */
  var lastAsk = 0, asked = function (suggested) { var t = Date.now(); if (t - lastAsk < 1500) return; lastAsk = t; send("aviator_asked", { suggested: suggested }); };
  document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("#avc-sug button")) asked(true); }, true);
  document.addEventListener("submit", function (e) { if (e.target && e.target.id === "avc-form") asked(false); }, true);

  /* A tab that filters the list clears a headline tile's filter first, so the tab never opens empty (Early cash's Not eligible). */
  if (E && C.tabsClearTile) document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest(C.tabsClearTile) && E.S.tile) E.S.tile[side()] = null;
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
    if (b.dataset.tvs === "next" && E) {
      switchQuiet(run.def.side);
      run.at = 1; drawBar(); E.toggleAv(true); send("run_finished", { run: run.id, step: 2 });
    }
  });
  var startRun = function (id) {
    var def = E && C.runs && C.runs[id]; if (!def) return;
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
