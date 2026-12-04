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
/* 3 December 2026 (owner): the page leads with the decision. Northfield accepts, adjusts or rejects each proposal on its
   row; counts, tiles and History follow. Analytics stay on Store sales. */
const PROP = R.filter(r => r.state !== "Not proposed");
const WAITf = () => by("Awaiting decision"), ACCf = () => by("Accepted"), ADJf = () => by("Adjusted"), REJ = () => by("Rejected");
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
  return [["Awaiting decision", M(val(WAITf(), cv)), "", "sec:wait", `${n0(WAITf().length)} ${WAITf().length === 1 ? "proposal" : "proposals"} · ${n0(val(WAITf(), r => r.cases))} cases`],
    ["Accepted", M(val(ACCf().concat(ADJf()), cv)), "", "sec:acc", `${n0(ACCf().length + ADJf().length)} ${ACCf().length + ADJf().length === 1 ? "proposal" : "proposals"} · purchase order not yet received`],
  ].concat(REJ().length ? [["Rejected", M(val(REJ(), r => r.cases * D.price[r.sku])), "", "sec:rej", `${n0(REJ().length)} ${REJ().length === 1 ? "proposal" : "proposals"}`]] : []);
}
const title = () => ash()
  ? `Northfield accepted ${n0(ACCf().length + ADJf().length)} of ${n0(PROP.length)} refill proposals; ${M(val(ACCf().concat(ADJf()), cv))} waits on its purchase orders`
  : WAITf().length ? `Ashby proposed refills for ${n0(PROP.length)} store items; ${n0(WAITf().length)} worth ${M(val(WAITf(), cv))} ${WAITf().length === 1 ? "awaits" : "await"} Northfield's decision` : `Northfield decided all ${n0(PROP.length)} of Ashby's refill proposals`;

/* ---------- list ---------- */
function groups(){
  const views = [
    {id:"sec:wait", title:"Awaiting decision", line:`${n0(WAITf().length)} ${WAITf().length === 1 ? "proposal" : "proposals"} · ${M(val(WAITf(), cv))}`},
    {id:"sec:acc", title:"Accepted and adjusted", line:`${n0(ACCf().length)} accepted · ${n0(ADJf().length)} adjusted · ${M(val(ACCf().concat(ADJf()), cv))}`},
  ].concat(REJ().length ? [{id:"sec:rej", title:"Rejected", line:`${n0(REJ().length)} ${REJ().length === 1 ? "proposal" : "proposals"}`}] : []).concat([
    {id:"sec:114", title:"Store 114's refill", line:"Accepted · ordered, shipped, received and invoiced"}]);
  return [{label:"", rows:views.map(r => ({...r, text:r.title + " " + r.line}))}];
}

/* ---------- views ---------- */
const td = (v, r) => `<td${r ? ' class="num"' : ""}>${v}</td>`;
const wos = v => v == null ? "Not calculated" : v.toFixed(1);
const HEAD = ["Store", "Item", "How the quantity is set", "Proposed"];
const UNITS = sku => (D.units || {})[sku] || 1;
const math = r => `${n0(r.rate)} a week × 4 − ${n0(r.oh)} in stock − ${n0(r.open || 0)} on order = ${n0(Math.max(0, r.rate * 4 - r.oh - (r.open || 0)))} units`;
const unit = (sku, n) => sku === "ASH-TRL-09" ? (n === 1 ? "pair" : "pairs") : (n === 1 ? "case" : "cases");
const row = (r, extra) => `<tr>${td("Store " + esc(r.store))}${td(esc(r.item))}${td(math(r))}${td(n0(r.cases) + " " + unit(r.sku, r.cases) + (UNITS(r.sku) > 1 ? " of " + n0(UNITS(r.sku)) : "") + " · " + M(r.cases * D.price[r.sku]), 1)}${extra || ""}</tr>`;
/* Decision controls on Northfield's side: Accept, Adjust (case stepper, then Confirm), Reject (with a reason). */
const V = {adj:{}, rej:{}};
const key = r => r.store + "-" + r.sku;
const decide = r => { const k = key(r);
  if (ash()) return td("Awaiting Northfield");
  if (V.rej[k]) return td(`<span class="vmb">${["Transfer from another store planned", "Item leaving this store"].map((x, i) => `<button class="tb" type="button" data-vmi="rejwhy" data-k="${k}" data-i="${i}">${x}</button>`).join("")}<button class="lnk" type="button" data-vmi="back" data-k="${k}">Back</button></span>`);
  if (V.adj[k] != null) return td(`<span class="vmb"><button class="tb" type="button" data-vmi="dn" data-k="${k}" aria-label="One case fewer">−</button><b>${n0(V.adj[k])} ${unit(r.sku, V.adj[k])}</b><button class="tb" type="button" data-vmi="up" data-k="${k}" aria-label="One case more">+</button><button class="tb pri" type="button" data-vmi="adjok" data-k="${k}">Confirm</button><button class="lnk" type="button" data-vmi="back" data-k="${k}">Back</button></span>`);
  return td(`<span class="vmb"><button class="tb pri" type="button" data-vmi="acc" data-k="${k}">Accept</button><button class="tb" type="button" data-vmi="adj" data-k="${k}">Adjust</button><button class="tb" type="button" data-vmi="rej" data-k="${k}">Reject</button></span>`); };
const CLK = {t:3 * 1440 + 600};
const logDec = (r, text) => { CLK.t += 2; r.dat = D.T; S.hist.push({t:CLK.t, text, roles:"Person · Jordan Ellis · Trading Grid", sides:"ashby,northfield"}); };
document.addEventListener("click", e => { const b = e.target.closest("[data-vmi]"); if (!b) return; const r = R.find(x => key(x) === b.dataset.k); if (!r) return; const k = b.dataset.k, a = b.dataset.vmi;
  if (a === "acc") { r.state = "Accepted"; r.dcases = r.cases; logDec(r, `Refill proposal accepted · Store ${r.store} · ${n0(r.cases)} ${unit(r.sku, r.cases)}`); }
  else if (a === "adj") V.adj[k] = r.cases;
  else if (a === "up") V.adj[k] += 1;
  else if (a === "dn") V.adj[k] = Math.max(1, V.adj[k] - 1);
  else if (a === "adjok") { const n = V.adj[k]; delete V.adj[k]; if (n === r.cases) { r.state = "Accepted"; r.dcases = n; logDec(r, `Refill proposal accepted · Store ${r.store} · ${n0(n)} ${unit(r.sku, n)}`); } else { r.state = "Adjusted"; r.dcases = n; r.reason = "Quantity changed by Northfield"; logDec(r, `Refill proposal adjusted · Store ${r.store} · ${n0(r.cases)} to ${n0(n)} ${unit(r.sku, n)}`); } }
  else if (a === "rej") V.rej[k] = 1;
  else if (a === "rejwhy") { delete V.rej[k]; r.state = "Rejected"; r.reason = ["Transfer from another store planned", "Item leaving this store"][+b.dataset.i]; logDec(r, `Refill proposal rejected · Store ${r.store} · ${r.reason.toLowerCase()}`); }
  else if (a === "back") { delete V.adj[k]; delete V.rej[k]; }
  E.render(); });
const RULE = "Recommended quantity: rate of sale × 4 weeks, minus store stock and open orders, rounded up to the case pack. Rate of sale: average weekly units sold in this quarter's store activity reports. Ashby proposes for store items under 1 week of supply; Northfield accepts, adjusts or rejects in Trading Grid, and its own system sends the purchase order.";
function view(rs, key, head, cells){
  const t = document.createElement("template"); t.innerHTML = E.cap(key, head, rs.map(cells));
  t.content.querySelectorAll("table").forEach(tb => { const r = tb.querySelector("tbody tr"); if (!r) return; const c = [...r.children]; tb.querySelectorAll("thead th").forEach((th, k) => { if (c[k] && c[k].classList.contains("num")) th.classList.add("num"); }); });
  return t.innerHTML;
}
(() => { const st = document.createElement("style"); st.textContent = "table.ow th.num{text-align:right}.vmb{display:inline-flex;flex-wrap:wrap;align-items:center;gap:var(--space-2)}.vmb .tb{min-height:32px;padding:0 var(--space-3)}.vmb .tb.pri{background:var(--color-primary);color:var(--text-on-dark);border-color:var(--color-primary)}"; document.head.appendChild(st); })();
function record(id){
  const k = (id || "").replace(/^sec:/, "");
  if (k === "wait") return {title:"Awaiting decision", chip:[`${n0(WAITf().length)} ${WAITf().length === 1 ? "proposal" : "proposals"}`, WAITf().length ? "amber" : ""], meta:`Proposed by Ashby · Northfield accepts, adjusts or rejects · worst first`,
    body:`<div class="fr"><div class="v"><b>${M(val(WAITf(), cv))}</b> · ${n0(val(WAITf(), r => r.cases))} cases proposed</div><div class="tags">${E.ev("wait", "Awaiting decision", evProp(WAITf()), "")}</div></div>`
      + (WAITf().length ? view(WAITf(), "wait", HEAD.concat(["Decision"]), r => row(r, decide(r))) : `<p class="meta">Every proposal is decided.</p>`) + `<p class="meta" style="margin-top:var(--space-2)">Northfield's own system sends the purchase order after acceptance.</p>`
      + (ash() ? `<span class="lab" style="margin-top:var(--space-4)">Ashby stock</span>` + E.cap("s846", ["Item", "Available"], Object.entries(D.s846).filter(([, v]) => v).map(([s, v]) => `<tr>${td(esc(NAME(s)))}${td(n0(v) + " cases", 1)}</tr>`)) + `<div class="tags">${E.ev("s846", "Ashby's inventory advice", D.ev846.map(d => [d[0], d[1], d[2], "Ashby Supplier", "Northfield Retailer"]), "")}</div>` : "")
      + E.details("d:wait", src(["stores", "rule"], RULE))};
  if (k === "acc") { const rs = ACCf().concat(ADJf());
    return {title:"Accepted and adjusted", chip:[`${n0(rs.length)} ${rs.length === 1 ? "proposal" : "proposals"}`, ""], meta:"Northfield's decisions · purchase order not yet received",
      body:`<div class="fr"><div class="v"><b>${M(val(rs, cv))}</b> · ${n0(val(rs, r => r.dcases))} cases accepted</div><div class="tags">${E.ev("acc", "Accepted and adjusted", evProp(rs), "")}</div></div>`
        + view(rs, "acc", HEAD.concat(["Decision", "Purchase order"]), r => row(r, td(r.state === "Adjusted" ? `Adjusted to ${n0(r.dcases)} ${unit(r.sku, r.dcases)} · ${esc((r.reason || "").replace(/^./, c => c.toLowerCase()))}` : "Accepted") + td("Not yet received")))
        + (ash() ? `<a class="nextch" href="${NEXT}">Next: Early cash on a clean invoice</a>` : "")
        + E.details("d:acc", src(["stores", "rule", "orders"], RULE))}; }
  if (k === "rej") return {title:"Rejected", chip:[`${n0(REJ().length)} ${REJ().length === 1 ? "proposal" : "proposals"}`, ""], meta:"Northfield's decisions with its reason",
    body:`<div class="fr"><div class="v"><b>${n0(REJ().length)}</b> proposals rejected · ${n0(val(REJ(), r => r.cases))} cases</div><div class="tags">${E.ev("rej", "Rejected", evProp(REJ()), "")}</div></div>`
      + view(REJ(), "rej", HEAD.concat(["Reason"]), r => row(r, td(esc(r.reason || "Not given"))))
      + E.details("d:rej", src(["stores", "rule"], RULE))};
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
/* #proposals opens Awaiting decision on either side (link from Store sales, 3 December 2026). */
if (/^#proposals$/.test(location.hash)) S.sel.ashby = "sec:wait";
E.tips({
  "Awaiting decision":"Ashby's refill proposals Northfield has not yet accepted, adjusted or rejected, at Ashby's case price.",
  "Accepted":"Proposals Northfield accepted or adjusted. Northfield's own system sends the purchase order. Source · EDI 850",
  "Rejected":"Proposals Northfield rejected, with its reason.",
  "How the quantity is set":"Rate of sale × 4 weeks, minus store stock and units already on order, rounded up to whole cases. Source · EDI 852, 850",
  "Decision":"Northfield accepts, adjusts or rejects each proposal in Trading Grid; its own system sends the purchase order. Source · Trading Grid",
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
