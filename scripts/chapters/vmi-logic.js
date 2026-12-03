/* VMI refill (P28, chapter 3), read only, Thursday 29 October 10:00 ET (continuation prompt, 2 December 2026).
   Northfield's store activity reports (EDI 852) and Ashby's inventory advice (EDI 846) feed one recommendation per store
   item: rate of sale × 4 weeks, minus store stock and open orders, rounded up to the case pack. Ashby proposes; Northfield
   accepts, adjusts or rejects; both show as records. Northfield's purchase order (EDI 850) follows from its own system and
   acceptance never creates it. Store 114's accepted proposal sits in History. No lost sales or shelf cause.
   Values computed by scripts/chapters/vmi-gen.py. Every figure opens its source documents (Trading Grid · Insights). */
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
  rule:"Refill rule · rate of sale × 4 weeks, less store stock and open orders, in case packs",
  orders:"Purchase orders · EDI 850"};
const src = (k, extra) => `<div style="display:flex;flex-wrap:wrap;align-items:baseline;gap:var(--space-1) var(--space-3)"><span class="lab" style="margin:0">Source</span>${[].concat(k).map(x => E.tag(SRC[x])).join("")}</div>${extra ? `<p style="margin:var(--space-2) 0 0">${extra}</p>` : ""}`;
const SIDES = [{id:"northfield", person:"Jordan Ellis", company:"Northfield Retailer", label:"VMI refill", aviator:"northfield"},
  {id:"ashby", person:"Priya Raman", company:"Ashby Supplier", label:"VMI refill", aviator:"ashby"}];
E.init({docTitle:"VMI refill", start:3 * 1440 + 600, days:["Mon","Tue","Wed","Thu","Fri","Sat","Sun"], sides:SIDES});
$("#sort").hidden = true;
const ash = () => S.side === "ashby";
E.EVNOW = D.T;
E.W = {docs:{}};

/* ---------- records ---------- */
const R = D.rec, NAME = sku => (R.find(r => r.sku === sku) || {}).item || sku;
const by = st => R.filter(r => r.state === st);
const val = (rs, f) => Math.round(rs.reduce((t, r) => t + f(r), 0) * 100) / 100;
const PROP = R.filter(r => r.state !== "Not proposed"), WAIT = by("Awaiting decision"), ACC = by("Accepted"), ADJ = by("Adjusted"), REJ = by("Rejected"), NOTP = by("Not proposed");
const cv = r => (r.dcases ?? r.cases) * D.price[r.sku];
const PARTY = {ASHBY:"Ashby Supplier", NORTHFIELD:"Northfield Retailer"};
const evRep = [["852", D.rep[0], D.rep[1], "Northfield Retailer", "Ashby Supplier"]];
const evProp = rs => evRep.concat(rs.flatMap(r => [["Refill proposal", `Store ${r.store} · ${r.item}`, r.pat, "Ashby Supplier", "Northfield Retailer"]].concat(r.dat ? [["Refill decision", `${r.state} · Store ${r.store} · ${r.item}`, r.dat, "Northfield Retailer", "Ashby Supplier"]] : [])));
const H = D.h114;
if (H.proposal) S.hist.push({t:mins(H.proposal.at), text:"Refill proposal · Store 114 · bowl set · 4 cases", roles:"Rule · Priya Raman · Trading Grid", sides:"ashby,northfield"});
if (H.decision) S.hist.push({t:mins(H.decision.at), text:"Refill proposal accepted · Store 114 · 4 cases", roles:"Person · Jordan Ellis · Trading Grid", sides:"ashby,northfield"});
const DOCN = {"850":"Purchase order · 4 cases to Store 114", "855":"Order acknowledgment · 4 cases", "856":"Ship notice · 4 cases to Store 114", "810":"Invoice · $288.00", "861":"Receiving advice · 4 cases at Store 114"};
H.docs.forEach(d => S.hist.push({t:mins(d[2]), text:DOCN[d[0]], roles:d[0] === "850" ? "Person · Northfield buyer · Northfield's system" : "System · " + (d[0] === "861" ? "Northfield Retailer" : "Ashby Supplier") + " · Trading Grid", sides:"ashby,northfield"}));
if (PROP.length) S.hist.push({t:mins(PROP[0].pat), text:`Refill proposals · ${n0(PROP.length)} store items`, roles:"Rule · Priya Raman · Trading Grid", sides:"ashby,northfield"});
const decided = PROP.filter(r => r.dat);
if (decided.length) S.hist.push({t:mins(decided[decided.length - 1].dat), text:`Northfield decided ${n0(decided.length)} proposals`, roles:"Person · Jordan Ellis · Trading Grid", sides:"ashby,northfield"});

/* ---------- header ---------- */
const OPEN = ash() ? "sec:acc" : "sec:wait";
function tiles(){
  return [["Awaiting decision", M(val(WAIT, cv)), "", "sec:wait", `${n0(WAIT.length)} proposals · ${n0(val(WAIT, r => r.cases))} cases`],
    ["Accepted", M(val(ACC.concat(ADJ), cv)), "", "sec:acc", `${n0(ACC.length + ADJ.length)} proposals · purchase order not yet received`],
  ].concat(REJ.length ? [["Rejected", M(val(REJ, r => r.cases * D.price[r.sku])), "", "sec:rej", `${n0(REJ.length)} proposals`]] : []).concat([
    ["Recommended, not proposed", M(val(NOTP, cv)), "", "sec:rec", `${n0(NOTP.length)} store items under 4 weeks of supply`]]);
}
const title = () => ash()
  ? `Northfield accepted ${n0(ACC.length + ADJ.length)} of ${n0(PROP.length)} refill proposals; ${M(val(ACC.concat(ADJ), cv))} waits on its purchase orders`
  : `${n0(PROP.length)} store items are under 1 week of supply; ${n0(WAIT.length)} refill proposals worth ${M(val(WAIT, cv))} await Northfield's decision`;

/* ---------- list ---------- */
function groups(){
  const views = [
    {id:"sec:wait", title:"Awaiting decision", line:`${n0(WAIT.length)} proposals · ${M(val(WAIT, cv))}`},
    {id:"sec:acc", title:"Accepted and adjusted", line:`${n0(ACC.length)} accepted · ${n0(ADJ.length)} adjusted · ${M(val(ACC.concat(ADJ), cv))}`},
  ].concat(REJ.length ? [{id:"sec:rej", title:"Rejected", line:`${n0(REJ.length)} proposals`}] : []).concat([
    {id:"sec:rec", title:"Recommended, not proposed", line:`${n0(NOTP.length)} store items · 1 to 4 weeks of supply`},
    {id:"sec:114", title:"Store 114's refill", line:"Accepted · ordered, shipped, received and invoiced"}]);
  return [{label:"", rows:views.map(r => ({...r, text:r.title + " " + r.line}))}];
}

/* ---------- views ---------- */
const td = (v, r) => `<td${r ? ' class="num"' : ""}>${v}</td>`;
const wos = v => v == null ? "Not calculated" : v.toFixed(1);
const HEAD = ["Store", "Item", "Rate of sale", "Store stock", "Weeks of supply", "Proposed"];
const unit = (sku, n) => sku === "ASH-TRL-09" ? (n === 1 ? "pair" : "pairs") : (n === 1 ? "case" : "cases");
const row = (r, extra) => `<tr>${td("Store " + esc(r.store))}${td(esc(r.item))}${td(n0(r.rate) + " a week", 1)}${td(n0(r.oh), 1)}${td(wos(r.wos), 1)}${td(n0(r.cases) + " " + unit(r.sku, r.cases) + " · " + M(r.cases * D.price[r.sku]), 1)}${extra || ""}</tr>`;
const RULE = "Recommended quantity: rate of sale × 4 weeks, minus store stock and open orders, rounded up to the case pack. Rate of sale: average weekly units sold in this quarter's store activity reports. Ashby proposes for store items under 1 week of supply; Northfield accepts, adjusts or rejects in Trading Grid, and its own system sends the purchase order.";
function view(rs, key, head, cells){
  return E.cap(key, head, rs.map(cells));
}
function record(id){
  const k = (id || "").replace(/^sec:/, "");
  if (k === "wait") return {title:"Awaiting decision", chip:[`${n0(WAIT.length)} proposals`, WAIT.length ? "amber" : ""], meta:`Proposed by Ashby · Northfield accepts, adjusts or rejects · worst first`,
    body:`<div class="fr"><div class="v"><b>${M(val(WAIT, cv))}</b> · ${n0(val(WAIT, r => r.cases))} cases proposed</div><div class="tags">${E.ev("wait", "Awaiting decision", evProp(WAIT), "")}</div></div>`
      + view(WAIT, "wait", HEAD, r => row(r)) + `<p class="meta" style="margin-top:var(--space-2)">Northfield's own system sends the purchase order after acceptance.</p>`
      + E.details("d:wait", src(["stores", "rule"], RULE))};
  if (k === "acc") { const rs = ACC.concat(ADJ);
    return {title:"Accepted and adjusted", chip:[`${n0(rs.length)} proposals`, ""], meta:"Northfield's decisions · purchase order not yet received",
      body:`<div class="fr"><div class="v"><b>${M(val(rs, cv))}</b> · ${n0(val(rs, r => r.dcases))} cases accepted</div><div class="tags">${E.ev("acc", "Accepted and adjusted", evProp(rs), "")}</div></div>`
        + view(rs, "acc", HEAD.concat(["Decision", "Purchase order"]), r => row(r, td(r.state === "Adjusted" ? `Adjusted to ${n0(r.dcases)} ${unit(r.sku, r.dcases)} · ${esc((r.reason || "").replace(/^./, c => c.toLowerCase()))}` : "Accepted") + td("Not yet received")))
        + (ash() ? `<a class="nextch" href="${NEXT}">Next: Early cash on a clean invoice</a>` : "")
        + E.details("d:acc", src(["stores", "rule", "orders"], RULE))}; }
  if (k === "rej") return {title:"Rejected", chip:[`${n0(REJ.length)} proposals`, ""], meta:"Northfield's decisions with its reason",
    body:`<div class="fr"><div class="v"><b>${n0(REJ.length)}</b> proposals rejected · ${n0(val(REJ, r => r.cases))} cases</div><div class="tags">${E.ev("rej", "Rejected", evProp(REJ), "")}</div></div>`
      + view(REJ, "rej", HEAD.concat(["Reason"]), r => row(r, td(esc(r.reason || "Not given"))))
      + E.details("d:rej", src(["stores", "rule"], RULE))};
  if (k === "rec") return {title:"Recommended, not proposed", chip:[`${n0(NOTP.length)} store items`, ""], meta:"Under 4 weeks of supply at the latest store activity report",
    body:`<div class="fr"><div class="v"><b>${M(val(NOTP, cv))}</b> · ${n0(val(NOTP, r => r.cases))} cases recommended</div><div class="tags">${E.ev("rec", "Recommended, not proposed", evRep, "")}</div></div>`
      + view(NOTP, "rec", ["Store", "Item", "Rate of sale", "Store stock", "Weeks of supply", "Recommended"], r => row(r))
      + (ash() ? `<span class="lab" style="margin-top:var(--space-4)">Ashby stock</span>` + E.cap("s846", ["Item", "Available"], Object.entries(D.s846).filter(([, v]) => v).map(([s, v]) => `<tr>${td(esc(NAME(s)))}${td(n0(v) + " cases", 1)}</tr>`)) + `<div class="tags">${E.ev("s846", "Ashby's inventory advice", D.ev846.map(d => [d[0], d[1], d[2], "Ashby Supplier", "Northfield Retailer"]), "")}</div>` : "")
      + E.details("d:rec", src(["stores", "rule"].concat(ash() ? ["inv"] : []), RULE))};
  if (k === "114") { const P = H.proposal || {}, Dd = H.decision || {};
    return {title:"Store 114's refill", chip:["Accepted", ""], meta:"Stoneware bowl set of 4 · the store reported zero stock",
      body:E.facts("Proposal and order", [
        {v:`<b>Proposal</b> · ${n0(P.cases)} cases · rate of sale ${n0(P.rate)} a week · store stock ${n0(P.on_hand)}`, tags:[]},
        {v:`<b>Decision</b> · ${esc(Dd.decision || "")} by Northfield · ${n0(Dd.cases)} cases`, tags:[]},
        {v:"<b>Purchase order</b> · sent from Northfield's system after the decision", tags:[["Purchase order · EDI 850", null]]}])
        + `<div class="fr"><div class="v">Ordered, shipped, received and invoiced</div><div class="tags">${E.ev("h114", "Store 114's refill", [["Refill proposal", "Store 114 · bowl set", P.at, "Ashby Supplier", "Northfield Retailer"], ["Refill decision", "Accepted · Store 114 · bowl set", Dd.at, "Northfield Retailer", "Ashby Supplier"]].concat(H.docs.map(d => [d[0], d[1], d[2]])), "")}</div></div>`
        + (ash() ? `<a class="nextch" href="${NEXT}">Next: Early cash on a clean invoice</a>` : "")
        + E.details("d:114", src(["stores", "rule", "orders"], RULE))}; }
  return {title:"", body:""};
}

E.page = {
  head:() => ({title:title(), event:"Ashby's refill proposals arrived.", goal:ash() ? "Which proposals Northfield accepted, and what still waits." : "Which store refills to accept, adjust or reject.",
    figs:tiles().map(t => [t[0], t[1], t[2], t[3], t[4]])}),
  groups, record,
  rules:() => [{src:"Trading Grid", text:"Recommended quantity: rate of sale × 4 weeks, minus store stock and open orders, rounded up to the case pack."},
    {src:"Ashby's replenishment rules", text:"Propose a refill for a store item under 1 week of supply."},
    {src:"Northfield's buying guide", text:"Northfield accepts, adjusts or rejects each proposal; its own system sends the purchase order."}],
  questions:() => ash() ? ["Which refill proposals is Northfield still deciding?", "Which stores rejected a refill, and why?"] : ["Which stores will run out of Ashby's items first?", "Which refill proposals should I accept first?"],
  onSwitch:id => { S.sel[id] = S.sel[id] || (id === "ashby" ? "sec:acc" : "sec:wait"); }
};
S.sel.northfield = "sec:wait"; S.sel.ashby = "sec:acc";
E.tips({
  "Awaiting decision":"Ashby's refill proposals Northfield has not yet accepted, adjusted or rejected, at Ashby's case price.",
  "Accepted":"Proposals Northfield accepted or adjusted. Northfield's own system sends the purchase order. Source · EDI 850",
  "Rejected":"Proposals Northfield rejected, with its reason.",
  "Recommended, not proposed":"Store items under 4 weeks of supply at the latest store activity report that Ashby has not proposed. Source · EDI 852",
  "Rate of sale":"Average weekly units sold this quarter at the store. Source · EDI 852",
  "Store stock":"Units on hand at the latest store activity report. Source · EDI 852",
  "Weeks of supply":"Store stock ÷ rate of sale. Source · EDI 852",
  "Proposed":"Cases Ashby proposed: rate of sale × 4 weeks, less store stock and open orders, rounded up to the case pack.",
  "Recommended":"Cases the refill rule recommends: rate of sale × 4 weeks, less store stock and open orders, rounded up to the case pack.",
  "Decision":"Northfield's decision on the proposal, recorded in Trading Grid.",
  "Purchase order":"Northfield's purchase order for the refill, sent from its own system. Source · EDI 850",
  "Available":"Cases available at Ashby's warehouses on its latest inventory advice. Source · EDI 846",
  "Store":"Northfield store number from the store activity report. Source · EDI 852",
  "Item":"Ashby's item as Northfield's stores report it. Source · EDI 852",
  "Accepted and adjusted":"Proposals Northfield accepted as proposed or adjusted, with the cases accepted. Source · Trading Grid · Supplier Hub",
  "Store 114's refill":"The accepted refill for Store 114 and the purchase order, ship notice, receiving advice and invoice that followed. Source · EDI 850, 856, 861, 810",
  "Proposal and order":"The refill proposal, Northfield's decision and the documents that followed it. Source · Trading Grid · Supplier Hub",
  "Ashby stock":"Cases available at Ashby's warehouses on its latest inventory advice. Source · EDI 846"
});
E.start();
})();
