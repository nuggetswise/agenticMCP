/* VMI refill (P28, chapter 3), Thursday 29 October 10:00 ET. Rebuilt as real VMI (owner decision, 3 December 2026).
   Under the VMI agreement of 1 October Ashby refills store items under 1 week of supply up to 4 weeks (rate of sale x 4, less
   store stock and units on order, in case packs) from Northfield's store activity reports (EDI 852). Inside the terms Ashby
   decides and the refill goes as an order: Northfield's system creates the purchase order (EDI 850) with no buyer step and
   Ashby acknowledges it (EDI 855). Northfield reviews only exceptions (new items in their first 8 weeks, refills over $600)
   and accepts, adjusts or rejects them on the row. Values computed by scripts/chapters/vmi-gen.py. */
(function(){
"use strict";
const {$, esc} = E, S = E.S;
const D = CHV;
const M = E.money, n0 = E.int;
const NEXT = "https://tg-retail-demo-mcp.onrender.com/p/p27";
const T0 = Date.parse("2026-10-26T04:00:00.000Z"), mins = iso => Math.round((Date.parse(iso) - T0) / 60000);
const SRC = {
  stores:"Northfield's store activity reports · EDI 852",
  inv:"Ashby's inventory advice · EDI 846",
  rule:"VMI agreement · Northfield and Ashby, agreed 1 October",
  orders:"Purchase orders and acknowledgments · EDI 850, 855"};
const src = (k, extra) => `<div style="display:flex;flex-wrap:wrap;align-items:baseline;gap:var(--space-1) var(--space-3)"><span class="lab" style="margin:0">Source</span>${[].concat(k).map(x => E.tag(SRC[x])).join("")}</div>${extra ? `<p style="margin:var(--space-2) 0 0">${extra}</p>` : ""}`;
const SIDES = [{id:"northfield", person:"Jordan Ellis", company:"Northfield Retailer", label:"VMI refill", aviator:"northfield"},
  {id:"ashby", person:"Priya Raman", company:"Ashby Supplier", label:"VMI refill", aviator:"ashby"}];
E.init({docTitle:"VMI refill", start:3 * 1440 + 600, days:["Mon","Tue","Wed","Thu","Fri","Sat","Sun"], sides:SIDES});
$("#sort").hidden = true;
const ash = () => S.side === "ashby";
E.EVNOW = D.T;
E.W = {docs:{}};

/* ---------- records ---------- */
/* 3 December 2026 (owner: make it real VMI). Under the VMI agreement of 1 October Ashby decides each store refill inside the
   terms and it goes as an order: Northfield's system creates the purchase order (EDI 850) with no buyer step and Ashby
   acknowledges it (EDI 855). Northfield reviews only the exceptions the agreement names and decides them on the row. */
const R = D.rec, AG = D.AGR || {}, NAME = sku => (R.find(r => r.sku === sku) || {}).item || sku;
const by = st => R.filter(r => r.state === st);
const val = (rs, f) => Math.round(rs.reduce((t, r) => t + f(r), 0) * 100) / 100;
const REFILLS = R.filter(r => r.state !== "Not proposed");
const AUTO = () => by("Sent as order"), WAITf = () => by("Awaiting decision"), REV = () => R.filter(r => ["Accepted", "Adjusted", "Rejected"].includes(r.state) && r.review);
const cv = r => (r.dcases ?? r.cases) * D.price[r.sku];
const pl = (n, one, many) => `${n0(n)} ${n === 1 ? one : many}`;
const evRep = [["852", D.rep[0], D.rep[1], "Northfield Retailer", "Ashby Supplier"]];
const evOf = rs => evRep.concat(rs.flatMap(r => [[r.review ? "Refill for review" : "Refill sent as order", `Store ${r.store} · ${r.item}`, r.pat, "Ashby Supplier", "Northfield Retailer"]]
  .concat(r.dat && r.review ? [["Review decision", `${r.state} · Store ${r.store} · ${r.item}`, r.dat, "Northfield Retailer", "Ashby Supplier"]] : []).concat((r.docs || []).map(d => [d[0], d[1], d[2]]))));
const H = D.h114;
if (H.proposal) S.hist.push({t:mins(H.proposal.at), text:"Refill for review · Store 114 · bowl set, a new item · 4 cases", roles:"Rule · Priya Raman · Trading Grid", sides:"ashby,northfield"});
if (H.decision) S.hist.push({t:mins(H.decision.at), text:"Refill accepted · Store 114 · 4 cases", roles:"Person · Jordan Ellis · Trading Grid", sides:"ashby,northfield"});
const DOCN = {"850":"Purchase order · 4 cases to Store 114", "855":"Order acknowledgment · 4 cases", "856":"Ship notice · 4 cases to Store 114", "810":"Invoice · $288.00", "861":"Receiving advice · 4 cases at Store 114"};
H.docs.forEach(d => S.hist.push({t:mins(d[2]), text:DOCN[d[0]], roles:d[0] === "850" ? "System · Northfield's system" : "System · " + (d[0] === "861" ? "Northfield Retailer" : "Ashby Supplier") + " · Trading Grid", sides:"ashby,northfield"}));
if (AUTO().length) S.hist.push({t:mins(AUTO()[0].pat), text:`${pl(AUTO().length, "refill", "refills")} sent as orders inside the VMI agreement · ${pl(REFILLS.length - AUTO().length, "exception", "exceptions")} for review`, roles:"Rule · Priya Raman · Trading Grid", sides:"ashby,northfield"});
AUTO().forEach(r => (r.docs || []).filter(d => d[0] === "850").forEach(d => S.hist.push({t:mins(d[2]), text:`Purchase order created from Ashby's refill · Store ${r.store} · ${pl(r.cases, "case", "cases")}`, roles:"System · Northfield's system · Trading Grid", sides:"ashby,northfield"})));
REV().forEach(r => S.hist.push({t:mins(r.dat), text:`Exception ${r.state.toLowerCase()} · Store ${r.store} · ${pl(r.dcases, "case", "cases")}`, roles:"Person · Jordan Ellis · Trading Grid", sides:"ashby,northfield"}));

/* ---------- header ---------- */
function tiles(){
  return [["Sent inside the agreement", M(val(AUTO(), cv)), "", "sec:auto", `${pl(AUTO().length, "order", "orders")} · no buyer step`],
    ["Needs Northfield's review", M(val(WAITf(), cv)), "", "sec:wait", `${pl(WAITf().length, "exception", "exceptions")} · ${pl(val(WAITf(), r => r.cases), "case", "cases")}`],
    ["Reviewed", M(val(REV().filter(r => r.state !== "Rejected"), cv)), "", "sec:rev", `${pl(REV().length, "exception", "exceptions")} decided`]];
}
const title = () => ash()
  ? `${pl(AUTO().length, "refill", "refills")} went as orders inside the VMI agreement; ${WAITf().length ? pl(WAITf().length, "exception waits", "exceptions wait") + " on Northfield" : "every exception is decided"}`
  : `Ashby refilled ${n0(REFILLS.length)} store items under the VMI agreement; ${WAITf().length ? `${pl(WAITf().length, "exception", "exceptions")} worth ${M(val(WAITf(), cv))} ${WAITf().length === 1 ? "needs" : "need"} your review` : "every exception is decided"}`;

/* ---------- list ---------- */
function groups(){
  const views = [
    {id:"sec:wait", title:"Needs review", line:`${pl(WAITf().length, "exception", "exceptions")} · ${M(val(WAITf(), cv))}`},
    {id:"sec:auto", title:"Sent as orders", line:`${pl(AUTO().length, "refill", "refills")} inside the agreement · ${M(val(AUTO(), cv))}`},
    {id:"sec:rev", title:"Reviewed", line:`${n0(by("Accepted").filter(r => r.review).length)} accepted · ${n0(by("Adjusted").length)} adjusted · ${n0(by("Rejected").length)} rejected`},
    {id:"sec:agr", title:"VMI agreement", line:`Refill under ${n0(AG.trigger_weeks)} week of supply to ${n0(AG.order_up_to_weeks)} weeks · Ashby decides`},
    {id:"sec:114", title:"Store 114's refill", line:"Reviewed · ordered, shipped, received and invoiced"}];
  return [{label:"", rows:views.map(r => ({...r, text:r.title + " " + r.line}))}];
}

/* ---------- views ---------- */
const td = (v, r) => `<td${r ? ' class="num"' : ""}>${v}</td>`;
const HEAD = ["Store", "Item", "How the quantity is set", "Refill"];
const unit = (sku, n) => sku === "ASH-TRL-09" ? (n === 1 ? "pair" : "pairs") : (n === 1 ? "case" : "cases");
const UNITS = sku => (D.units || {})[sku] || 1;
const math = r => `${n0(r.rate)} a week × ${n0(AG.order_up_to_weeks || 4)} − ${n0(r.oh)} in stock − ${n0(r.open || 0)} on order = ${n0(Math.max(0, r.rate * (AG.order_up_to_weeks || 4) - r.oh - (r.open || 0)))} units`;
const qty = (r, n) => `${n0(n)} ${unit(r.sku, n)}${UNITS(r.sku) > 1 ? " of " + n0(UNITS(r.sku)) : ""} · ${M(n * D.price[r.sku])}`;
const row = (r, extra) => `<tr>${td("Store " + esc(r.store))}${td(esc(r.item))}${td(math(r))}${td(qty(r, r.cases), 1)}${extra || ""}</tr>`;
const V = {adj:{}, rej:{}};
const key = r => r.store + "-" + r.sku;
const REASONS = ["Transfer from another store planned", "Item leaving this store"];
const decide = r => { const k = key(r);
  if (ash()) return td("Waiting on Northfield");
  if (V.rej[k]) return td(`<span class="vmb">${REASONS.map((x, i) => `<button class="tb" type="button" data-vmi="rejwhy" data-k="${k}" data-i="${i}">${x}</button>`).join("")}<button class="lnk" type="button" data-vmi="back" data-k="${k}">Back</button></span>`);
  if (V.adj[k] != null) return td(`<span class="vmb"><button class="tb" type="button" data-vmi="dn" data-k="${k}" aria-label="One case fewer">−</button><b>${pl(V.adj[k], unit(r.sku, 1), unit(r.sku, 2))}</b><button class="tb" type="button" data-vmi="up" data-k="${k}" aria-label="One case more">+</button><button class="tb pri" type="button" data-vmi="adjok" data-k="${k}">Confirm</button><button class="lnk" type="button" data-vmi="back" data-k="${k}">Back</button></span>`);
  return td(`<span class="vmb"><button class="tb pri" type="button" data-vmi="acc" data-k="${k}">Accept</button><button class="tb" type="button" data-vmi="adj" data-k="${k}">Adjust</button><button class="tb" type="button" data-vmi="rej" data-k="${k}">Reject</button></span>`); };
const CLK = {t:3 * 1440 + 600};
const logDec = (r, text) => { CLK.t += 2; r.dat = D.T; S.hist.push({t:CLK.t, text, roles:"Person · Jordan Ellis · Trading Grid", sides:"ashby,northfield"}); };
document.addEventListener("click", e => { const b = e.target.closest("[data-vmi]"); if (!b) return; const r = R.find(x => key(x) === b.dataset.k); if (!r) return; const k = b.dataset.k, a = b.dataset.vmi;
  if (a === "acc") { r.state = "Accepted"; r.dcases = r.cases; logDec(r, `Exception accepted · Store ${r.store} · ${pl(r.cases, unit(r.sku, 1), unit(r.sku, 2))} · Northfield's system creates the purchase order`); }
  else if (a === "adj") V.adj[k] = r.cases;
  else if (a === "up") V.adj[k] += 1;
  else if (a === "dn") V.adj[k] = Math.max(1, V.adj[k] - 1);
  else if (a === "adjok") { const n = V.adj[k]; delete V.adj[k]; r.dcases = n; if (n === r.cases) { r.state = "Accepted"; logDec(r, `Exception accepted · Store ${r.store} · ${pl(n, unit(r.sku, 1), unit(r.sku, 2))}`); } else { r.state = "Adjusted"; r.reason = "Quantity changed by Northfield"; logDec(r, `Exception adjusted · Store ${r.store} · ${n0(r.cases)} to ${pl(n, unit(r.sku, 1), unit(r.sku, 2))}`); } }
  else if (a === "rej") V.rej[k] = 1;
  else if (a === "rejwhy") { delete V.rej[k]; r.state = "Rejected"; r.dcases = 0; r.reason = REASONS[+b.dataset.i]; logDec(r, `Exception rejected · Store ${r.store} · ${r.reason.toLowerCase()}`); }
  else if (a === "back") { delete V.adj[k]; delete V.rej[k]; }
  E.render(); });
const RULE = `VMI agreement, ${"1 October"}: Ashby refills a store item under ${n0(AG.trigger_weeks)} week of supply up to ${n0(AG.order_up_to_weeks)} weeks: rate of sale × ${n0(AG.order_up_to_weeks)}, minus store stock and units on order, rounded up to whole cases. Inside the terms the refill goes as an order: Northfield's system creates the purchase order and Ashby acknowledges it. Northfield reviews items in their first ${n0(AG.review_new_item_weeks)} weeks in stores and refills over ${M0(AG.review_over_value)}.`;
function M0(v){ return "$" + Math.round(v || 0).toLocaleString("en-US"); }
function view(rs, key, head, cells){
  const t = document.createElement("template"); t.innerHTML = E.cap(key, head, rs.map(cells));
  t.content.querySelectorAll("table").forEach(tb => { const r = tb.querySelector("tbody tr"); if (!r) return; const c = [...r.children]; tb.querySelectorAll("thead th").forEach((th, k) => { if (c[k] && c[k].classList.contains("num")) th.classList.add("num"); }); });
  return t.innerHTML;
}
(() => { const st = document.createElement("style"); st.textContent = "table.ow th.num{text-align:right}.vmb{display:inline-flex;flex-wrap:wrap;align-items:center;gap:var(--space-2)}.vmb .tb{min-height:32px;padding:0 var(--space-3)}.vmb .tb.pri{background:var(--color-primary);color:var(--text-on-dark);border-color:var(--color-primary)}"; document.head.appendChild(st); })();
const stockTable = () => ash() ? `<span class="lab" style="margin-top:var(--space-4)">Ashby stock</span>` + E.cap("s846", ["Item", "Available"], Object.entries(D.s846).filter(([, v]) => v).map(([s, v]) => `<tr>${td(esc(NAME(s)))}${td(n0(v) + " cases", 1)}</tr>`)) + `<div class="tags">${E.ev("s846", "Ashby's inventory advice", D.ev846.map(d => [d[0], d[1], d[2], "Ashby Supplier", "Northfield Retailer"]), "")}</div>` : "";
function record(id){
  const k = (id || "").replace(/^sec:/, "");
  if (k === "wait") return {title:"Needs review", chip:[pl(WAITf().length, "exception", "exceptions"), WAITf().length ? "amber" : ""], meta:"Refills outside the VMI agreement's terms · Northfield accepts, adjusts or rejects",
    body:`<div class="fr"><div class="v"><b>${M(val(WAITf(), cv))}</b> · ${pl(val(WAITf(), r => r.cases), "case", "cases")} for review</div><div class="tags">${E.ev("wait", "Needs review", evOf(WAITf()), "")}</div></div>`
      + (WAITf().length ? view(WAITf(), "wait", HEAD.concat(["Why it needs review", "Decision"]), r => row(r, td(esc(r.review || "")) + decide(r))) : `<p class="meta">Every exception is decided.</p>`)
      + `<p class="meta" style="margin-top:var(--space-2)">Once accepted, Northfield's system creates the purchase order, as it does for every refill inside the agreement.</p>`
      + stockTable() + E.details("d:wait", src(["stores", "rule"], RULE))};
  if (k === "auto") return {title:"Sent as orders", chip:[pl(AUTO().length, "refill", "refills"), ""], meta:"Inside the VMI agreement · Ashby decided · Northfield's system created each purchase order",
    body:`<div class="fr"><div class="v"><b>${M(val(AUTO(), cv))}</b> · ${pl(val(AUTO(), r => r.cases), "case", "cases")} · no buyer step</div><div class="tags">${E.ev("auto", "Sent as orders", evOf(AUTO()), "")}</div></div>`
      + view(AUTO(), "auto", HEAD.concat(["Order"]), r => row(r, td((r.docs || []).some(d => d[0] === "855") ? "Purchase order created · acknowledged" : "Purchase order created")))
      + (ash() ? `<a class="nextch" href="${NEXT}">Next: Early cash on a clean invoice</a>` : "")
      + E.details("d:auto", src(["stores", "rule", "orders"], RULE))};
  if (k === "rev") { const rs = REV();
    return {title:"Reviewed", chip:[pl(rs.length, "exception", "exceptions"), ""], meta:"Northfield's decisions on exceptions",
      body:`<div class="fr"><div class="v"><b>${M(val(rs.filter(r => r.state !== "Rejected"), cv))}</b> · ${pl(val(rs, r => r.dcases || 0), "case", "cases")} ordered</div><div class="tags">${E.ev("rev", "Reviewed", evOf(rs), "")}</div></div>`
        + (rs.length ? view(rs, "rev", HEAD.concat(["Why it needed review", "Decision"]), r => row(r, td(esc(r.review || "")) + td(r.state === "Adjusted" ? `Adjusted to ${pl(r.dcases, unit(r.sku, 1), unit(r.sku, 2))} · ${esc((r.reason || "").replace(/^./, c => c.toLowerCase()))}` : r.state === "Rejected" ? `Rejected · ${esc((r.reason || "").replace(/^./, c => c.toLowerCase()))}` : "Accepted"))) : `<p class="meta">No exception is decided yet.</p>`)
        + E.details("d:rev", src(["stores", "rule", "orders"], RULE))}; }
  if (k === "agr") return {title:"VMI agreement", chip:["Agreed 1 October", ""], meta:"Northfield Retailer and Ashby Supplier · store replenishment",
    body:E.facts("Terms", [
        {v:`<b>When Ashby refills</b> · a store item under ${n0(AG.trigger_weeks)} week of supply at the latest store activity report`, tags:[["Store activity report · EDI 852", null]]},
        {v:`<b>How much</b> · up to ${n0(AG.order_up_to_weeks)} weeks of supply: rate of sale × ${n0(AG.order_up_to_weeks)}, minus store stock and units on order, in whole cases`, tags:[]},
        {v:"<b>Who decides</b> · Ashby, inside the terms; the refill goes as an order", tags:[]},
        {v:"<b>The order</b> · Northfield's system creates the purchase order with no buyer step; Ashby acknowledges it", tags:[["Purchase order · EDI 850", null], ["Order acknowledgment · EDI 855", null]]},
        {v:`<b>Northfield reviews</b> · items in their first ${n0(AG.review_new_item_weeks)} weeks in stores, and refills over ${M0(AG.review_over_value)}`, tags:[]}])
      + `<div class="fr"><div class="v"><b>This week</b> · ${pl(REFILLS.length, "refill", "refills")}: ${n0(AUTO().length)} inside the terms, ${n0(REFILLS.length - AUTO().length)} for review</div></div>`
      + E.details("d:agr", src(["stores", "rule", "orders"], RULE))};
  if (k === "114") { const P = H.proposal || {}, Dd = H.decision || {};
    return {title:"Store 114's refill", chip:["Reviewed", ""], meta:"Stoneware bowl set of 4, a new item · the store reported zero stock",
      body:E.facts("Refill and order", [
        {v:`<b>Refill</b> · ${pl(P.cases, "case", "cases")} · rate of sale ${n0(P.rate)} a week · store stock ${n0(P.on_hand)} · reviewed as a new item`, tags:[]},
        {v:`<b>Decision</b> · ${esc(Dd.decision || "")} by Northfield · ${pl(Dd.cases, "case", "cases")}`, tags:[]},
        {v:"<b>Purchase order</b> · created by Northfield's system after the decision", tags:[["Purchase order · EDI 850", null]]}])
        + `<div class="fr"><div class="v">Ordered, shipped, received and invoiced</div><div class="tags">${E.ev("h114", "Store 114's refill", [["Refill for review", "Store 114 · bowl set", P.at, "Ashby Supplier", "Northfield Retailer"], ["Review decision", "Accepted · Store 114 · bowl set", Dd.at, "Northfield Retailer", "Ashby Supplier"]].concat(H.docs.map(d => [d[0], d[1], d[2]])), "")}</div></div>`
        + E.details("d:114", src(["stores", "rule", "orders"], RULE))}; }
  return {title:"", body:""};
}

E.page = {
  head:() => ({title:title(), event:"Ashby's refills from last week's store activity reports went out.", goal:ash() ? "Refill inside the agreement; Northfield reviews only exceptions." : "Review only what falls outside the VMI agreement.",
    figs:tiles().map(t => [t[0], t[1], t[2], t[3], t[4]])}),
  groups, record,
  rules:() => [{src:"VMI agreement", text:`Refill a store item under ${n0(AG.trigger_weeks)} week of supply up to ${n0(AG.order_up_to_weeks)} weeks, in whole cases.`},
    {src:"VMI agreement", text:"Inside the terms Ashby decides; Northfield's system creates the purchase order and Ashby acknowledges it."},
    {src:"VMI agreement", text:`Northfield reviews items in their first ${n0(AG.review_new_item_weeks)} weeks in stores and refills over ${M0(AG.review_over_value)}.`}],
  questions:() => ash() ? ["Which refills went as orders this week?", "Which exceptions is Northfield still reviewing?"] : ["Which refills need my review, and why?", "Which refills went as orders without a buyer step?"],
  onSwitch:id => { S.sel[id] = S.sel[id] || (id === "ashby" ? "sec:auto" : "sec:wait"); }
};
S.sel.northfield = "sec:wait"; S.sel.ashby = "sec:auto";
/* #proposals opens Needs review on either side (link from Store sales, 3 December 2026). */
if (/^#proposals$/.test(location.hash)) S.sel.ashby = "sec:wait";
E.tips({
  "Sent inside the agreement":"Ashby's refills inside the VMI agreement's terms. Each went as an order: Northfield's system created the purchase order. Source · EDI 850, 855",
  "Needs Northfield's review":"Refills outside the agreement's terms, waiting on Northfield. Source · Trading Grid · Supplier Hub",
  "Reviewed":"Exceptions Northfield accepted, adjusted or rejected. Source · Trading Grid · Supplier Hub",
  "How the quantity is set":"Rate of sale × 4 weeks, minus store stock and units already on order, rounded up to whole cases. Source · EDI 852, 850",
  "Refill":"Cases Ashby set for the store under the VMI agreement, at Ashby's case price.",
  "Why it needs review":"The agreement term that sends this refill to Northfield.",
  "Why it needed review":"The agreement term that sent this refill to Northfield.",
  "Decision":"Northfield accepts, adjusts or rejects each exception in Trading Grid; its system then creates the purchase order.",
  "Order":"The purchase order Northfield's system created from Ashby's refill, and Ashby's acknowledgment. Source · EDI 850, 855",
  "VMI agreement":"Terms Northfield and Ashby agreed for store replenishment: when Ashby refills, how much, and what Northfield reviews.",
  "Terms":"The VMI agreement's terms. Source · Trading Grid · Supplier Hub",
  "Available":"Cases available at Ashby's warehouses on its latest inventory advice. Source · EDI 846",
  "Store":"Northfield store number from the store activity report. Source · EDI 852",
  "Item":"Ashby's item as Northfield's stores report it. Source · EDI 852",
  "Sent as orders":"Refills inside the agreement that went as orders with no buyer step. Source · EDI 850, 855",
  "Needs review":"Refills outside the agreement's terms, waiting on Northfield. Source · Trading Grid · Supplier Hub",
  "Store 114's refill":"A reviewed refill for Store 114 and the purchase order, ship notice, receiving advice and invoice that followed. Source · EDI 850, 856, 861, 810",
  "Refill and order":"The refill, Northfield's review and the documents that followed. Source · Trading Grid · Supplier Hub",
  "Ashby stock":"Cases available at Ashby's warehouses on its latest inventory advice. Source · EDI 846"
});
E.start();
})();
