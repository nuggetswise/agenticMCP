
/* Chapter 2 · See the relationship. Trading view (P22) with Money in Motion's retailer view folded in (alignment plan,
   1 December 2026). Read only. Values computed from the demo world (main fcd44d0) at Monday 26 October 08:07 ET, the moment
   Northfield's weekly store activity report is read, by work/ch2/gen.py. Deduction figures are credited to
   Trading Grid · Intelligence as their source; every other figure names the documents it is built from. */
(function(){
"use strict";
const {$, esc} = E, S = E.S;
const D = CH2;
const M = E.money, n0 = E.int;
const pct = v => v == null ? "Not calculated" : v.toFixed(1) + "%";
const PERIODS = [["q", "This quarter"], ["closed", "Closed period"], ["all", "All trading"]];
const V = {per:"q"};
const perName = () => PERIODS.find(p => p[0] === V.per)[1].toLowerCase();
const perPhrase = () => ({q:"this quarter", closed:"in the closed period", all:"across all trading"})[V.per];
const NEXT = "https://tg-retail-demo-mcp.onrender.com/p/p9";
const SRC = {
  orders:"Purchase orders, acknowledgments, ship notices, receiving advice, invoices and remittances · EDI 850, 855, 856, 861, 810, 820",
  partners:"Partner master data",
  insights:"Source · Trading Grid · Insights",
  stores:"Northfield's store activity reports · EDI 852",
  intel:"Trading Grid · Intelligence"};
const src = (k, extra) => `<div style="display:flex;flex-wrap:wrap;align-items:baseline;gap:var(--space-1) var(--space-3)"><span class="lab" style="margin:0">Source</span>${[].concat(k).map(x => E.tag(SRC[x])).join("")}</div>${extra ? `<p style="margin:var(--space-2) 0 0">${extra}</p>` : ""}`;

const SIDES = [{id:"northfield", person:"Jordan Ellis", company:"Northfield Retailer", label:"Trading view", aviator:"northfield"},
  {id:"ashby", person:"Priya Raman", company:"Ashby Supplier", label:"Trading view", aviator:"ashby"}];
E.init({docTitle:"Trading view", start:8 * 60 + 7, days:["Mon","Tue","Wed","Thu","Fri","Sat","Sun"], sides:SIDES});
E.W = {docs:{}};
$("#sort").hidden = true;
S.hist.push({t:8 * 60 + 7, text:"Store activity report read · 40 stores · week to Saturday", roles:"Rule · Trading Grid · Trading Grid", sides:"northfield,ashby"});

const NF = D.NF, ASH = D.ASH;
const nextLink = () => `<a class="nextch" href="${NEXT}">Next: Keep shelves full</a>`;
const svc = () => NF.svc[V.per];
const MIN = 3; /* fewer received orders than this are too few to rate */
const big = v => v >= 1e6 ? "$" + (v / 1e6).toFixed(1) + "M" : M(v);
const watch = () => svc().sup.filter(s => s.otif != null && s.orders >= MIN && s.otif < NF.target).sort((a, b) => a.otif - b.otif);
const ranked = () => svc().sup.filter(s => s.otif != null && s.orders >= MIN).sort((a, b) => b.otif - a.otif);
const A = () => ASH.per[V.per];
const dueV = NF.due.reduce((a, x) => a + x.v, 0);
const cashV = ASH.cash.reduce((a, x) => a + x[2], 0), cashN = ASH.cash.reduce((a, x) => a + x[1], 0);
const PER_LO = {q:"2026-09-27T04:00:00.000Z", closed:"2026-03-29T04:00:00.000Z", all:"2026-01-01T00:00:00.000Z"}, PER_HI = {closed:"2026-06-28T04:00:00.000Z"};
const holds = () => ASH.holds.filter(h => h.at > PER_LO[V.per] && (!PER_HI[V.per] || h.at <= PER_HI[V.per]));
const heldNow = () => ASH.holds.filter(h => h.open);

/* ---------- sections and tiles ---------- */
const nf = () => S.side === "northfield";
function sections(){
  return nf() ? [
    {id:"money", t:"Open value by stage", line:`${M(NF.open_v)} across ${n0(NF.open_n)} orders`},
    {id:"due", t:"Due this week", line:`${M(dueV)} · ${n0(NF.due.length)} invoices`},
    {id:"transit", t:"In transit", line:`${M(NF.transit_v)} · ${n0(NF.transit_n)} orders`},
    {id:"svc", t:"Suppliers by service", line:`${watch().length} of ${ranked().length} below the ${NF.target}% target`}]
  : [
    {id:"perf", t:"Fill rate and on time, in full", line:`Fill rate ${pct(A().fill)} · on time, in full ${pct(A().otif)}`},
    {id:"cash", t:"Cash coming in", line:`${M(cashV)} · ${n0(cashN)} invoices unpaid`},
    {id:"held", t:"Invoices held", line:A().held ? `${M(A().held)} · ${n0(A().held_n)} invoices${heldNow().length ? ` · ${n0(heldNow().length)} still held` : ""}` : "None " + perPhrase()},
    {id:"ded", t:"Deductions taken", line:A().ded ? `${M(A().ded)} · ${n0(A().ded_n)} deductions` : "None " + perPhrase()},
    {id:"short", t:"Paid short", line:A().paid_short ? `${M(A().paid_short)} · ${n0(A().paid_short_n)} invoices` : "None " + perPhrase()}];
}
function tiles(){
  if (nf()) return [
    ["Open orders", M(NF.open_v), "", "money", `${n0(NF.open_n)} orders · ${n0(NF.suppliers.length)} suppliers`],
    ["Due this week", M(dueV), "", "due", `${n0(NF.due.length)} invoices`],
    ["In transit", M(NF.transit_v), "", "transit", `${n0(NF.transit_n)} orders`],
    ["On time, in full", pct(svc().otif), svc().otif < NF.target ? "warn" : "", "svc", `Target ${NF.target}% · ${perName()}`]];
  return [
    ["Fill rate", pct(A().fill), "", "perf", `${n0(A().short_orders)} orders shipped short · ${perName()}`],
    ["Cash coming in", M(cashV), "", "cash", `${n0(cashN)} unpaid invoices`],
    ["Deductions taken", A().ded ? M(A().ded) : "$0.00", "", "ded", `${n0(A().ded_n)} deductions · ${perName()}`],
    ["Paid short", A().paid_short ? M(A().paid_short) : "$0.00", "", "short", `${n0(A().paid_short_n)} invoices · ${perName()}`]];
}
function title(){
  if (nf()) return `${big(NF.open_v)} is open across ${n0(NF.suppliers.length)} suppliers; on time, in full is ${pct(svc().otif)} against a ${NF.target}% target`;
  return `Ashby filled ${pct(A().fill)} of Northfield's cases ${perPhrase()}; ${M(cashV)} is still to be paid`;
}

/* ---------- records ---------- */
const bar = (label, n, v, max, sub) => `<div class="stg"><div class="stl"><b>${esc(label)}</b><span>${n0(n)} orders · ${M(v)}</span></div><div class="stb"><i style="width:${max ? Math.max(2, 100 * v / max) : 0}%"></i></div>${sub ? `<div class="sts">${sub}</div>` : ""}</div>`;
const tbl = (key, head, rows) => E.cap(key, head, rows);
const td = (v, r) => `<td${r ? ' class="num"' : ""}>${v}</td>`;
function record(id){
  const k = (id || "").replace(/^sec:/, "");
  if (k === "money") { const mx = Math.max(...NF.stages.map(s => s.v));
    return {title:"Open value by stage", chip:["Quarter to date", ""], meta:`Northfield · ${n0(NF.suppliers.length)} suppliers · as of Monday 08:07`,
      body:NF.stages.map(s => bar(s.s, s.n, s.v, mx, s.s === "Acknowledged" && NF.unfilled ? `${M(NF.unfilled)} unfilled at acknowledgment` : "")).join("")
        + `<span class="lab" style="margin-top:var(--space-4)">Suppliers by open value</span>` + tbl("sup", ["Supplier", "Open orders", "Open value"], NF.suppliers.map(s => `<tr>${td(esc(s.n))}${td(n0(s.open), 1)}${td(M(s.v), 1)}</tr>`))
        + E.details("d:money", src(["insights", "orders", "partners"], "Paid orders leave the view. A stage is the latest document Trading Grid carried for the order."))}; }
  if (k === "due") { const days = {}; NF.due.forEach(x => { days[x.due] = (days[x.due] || 0) + x.v; });
    return {title:"Due this week", chip:[`${n0(NF.due.length)} invoices`, ""], meta:"Northfield accounts payable schedules each payment in its own system",
      body:`<div class="days">${Object.entries(days).map(([d, v]) => `<div><span>${esc(d)}</span><b>${M(v)}</b></div>`).join("")}</div>`
        + tbl("due", ["Order", "Supplier", "Amount", "Due"], NF.due.map(x => `<tr>${td("PO " + esc(x.po.slice(3)))}${td(esc(x.sup))}${td(M(x.v), 1)}${td(esc(x.due))}</tr>`))
        + E.details("d:due", src(["insights", "orders"], "Due date: invoice date plus the supplier's payment terms."))}; }
  if (k === "transit") return {title:"In transit", chip:[`${n0(NF.transit_n)} orders`, ""], meta:"Shipped, not yet received · by requested delivery date",
      body:tbl("tr", ["Requested delivery", "Orders", "Value"], NF.coming.map(c => `<tr>${td(esc(c[0].slice(5).replace("-", "/")))}${td(n0(c[1]), 1)}${td(M(c[2]), 1)}</tr>`))
        + E.details("d:tr", src(["insights", "orders"]))};
  if (k === "svc") { const w = watch();
    return {title:"Suppliers by service", chip:[w.length ? `${w.length} below target` : "All on target", w.length ? "amber" : ""], meta:`On time, in full against Northfield's ${NF.target}% target · ${perName()}`,
      body:(w.length ? `<span class="lab">Watchlist · below ${NF.target}%</span>` + tbl("w", ["Supplier", "On time, in full", "Fill rate", "Orders received"], w.map(s => `<tr>${td(esc(s.n))}${td(pct(s.otif), 1)}${td(pct(s.fill), 1)}${td(n0(s.orders), 1)}</tr>`)) : "")
        + `<span class="lab" style="margin-top:var(--space-4)">All suppliers</span>` + tbl("r", ["Supplier", "On time, in full", "Fill rate", "Orders received"], ranked().map(s => `<tr>${td(esc(s.n))}${td(pct(s.otif), 1)}${td(pct(s.fill), 1)}${td(n0(s.orders), 1)}</tr>`))
        + nextLink() + E.details("d:svc", src(["orders", "partners"], "On time: received on or before the requested delivery date. In full: cases received cover cases ordered. Target from Northfield's supplier guide. Suppliers with fewer than 3 orders received are not rated."))}; }
  if (k === "perf") { const a = A();
    return {title:"Fill rate and on time, in full", chip:[perName(), ""], meta:"Ashby's orders from Northfield",
      body:`<div class="fr"><div class="v"><b>Fill rate ${pct(a.fill)}</b> · ${n0(a.cases_s)} of ${n0(a.cases_o)} cases shipped</div></div><div class="fr"><div class="v"><b>On time, in full ${pct(a.otif)}</b> · ${n0(a.otif_n)} orders received by Northfield · target ${NF.target}%</div></div>`
        + E.details("d:perf", src("orders", "Fill rate: cases on Ashby's ship notices against cases ordered. On time, in full: from Northfield's receiving advice."))}; }
  if (k === "cash") return {title:"Cash coming in", chip:[`${n0(cashN)} invoices`, ""], meta:"Unpaid Ashby invoices by due date",
      body:tbl("cash", ["Due", "Invoices", "Amount"], ASH.cash.map(c => `<tr>${td(esc(c[0].slice(5).replace("-", "/")))}${td(n0(c[1]), 1)}${td(M(c[2]), 1)}</tr>`)) + E.details("d:cash", src("orders", "Due date: invoice date plus Northfield's 30-day terms."))};
  if (k === "held") { const h = holds();
    return {title:"Invoices held", chip:[heldNow().length ? `${n0(heldNow().length)} still held` : perName(), heldNow().length ? "amber" : ""], meta:"Ashby invoices Northfield rejected or held for a mismatch",
      body:`<div class="fr"><div class="v"><b>${M(A().held)}</b> · ${n0(A().held_n)} invoices ${perPhrase()}</div><div class="tags">${E.tag("Source · Trading Grid · Intelligence")}</div></div>`
        + (h.length ? tbl("held", ["Order", "Cause", "Held value", "State"], h.map(x => `<tr>${td("PO " + esc(x.po.slice(3)))}${td(esc(x.cause))}${td(M(x.v), 1)}${td(x.open ? "Held" : "Corrected and resent")}</tr>`)) : "")
        + E.details("d:held", src(["intel", "orders"], "Built from Northfield's application advice (EDI 824) on each invoice. A rejected invoice is held whole; a held part is the value the advice states. Held until Ashby's corrected invoice arrives."))}; }
  if (k === "ded") return {title:"Deductions taken", chip:[perName(), ""], meta:"Taken by Northfield on its remittances",
      body:`<div class="fr"><div class="v"><b>${M(A().ded)}</b> · ${n0(A().ded_n)} deductions</div><div class="tags">${E.tag("Source · Trading Grid · Intelligence")}</div></div>` + E.details("d:ded", src(["intel"], "Causes, disputes and repayments are worked in Trading Grid · Intelligence."))};
  if (k === "short") return {title:"Paid short", chip:[perName(), ""], meta:"Remittances that paid less than the invoice",
      body:`<div class="fr"><div class="v"><b>${M(A().paid_short)}</b> · ${n0(A().paid_short_n)} invoices</div></div>` + nextLink() + E.details("d:short", src(["orders", "intel"], "Each gap traces to a deduction case in Trading Grid · Intelligence."))};
  return {title:"", body:""};
}

E.tips({
  "Open orders":"Value of Northfield's purchase orders not yet paid, at the stage of the latest document Trading Grid carried. Source · EDI 850 to 820",
  "Open value by stage":"Each open order sits at the stage of its latest document: ordered, acknowledged, shipped, received or invoiced. Source · Trading Grid · Insights",
  "Due this week":"Invoices whose due date (invoice date plus payment terms) falls this week. Source · EDI 810",
  "In transit":"Orders with a ship notice and no receiving advice yet. Source · EDI 856, 861",
  "On time, in full":"Orders received on or before the requested delivery date with every case ordered. Target from Northfield's supplier guide. Source · EDI 850, 861",
  "Fill rate":"Cases on the supplier's ship notices ÷ cases ordered. Source · EDI 850, 856",
  "Cash coming in":"Ashby's unpaid Northfield invoices, by due date. Source · EDI 810",
  "Deductions taken":"Amounts Northfield deducted on its remittances. Source · Trading Grid · Intelligence",
  "Paid short":"Remittances that paid less than the invoice. Source · EDI 820",
  "Invoices held":"Ashby invoices Northfield rejected or held with an application advice. Source · Trading Grid · Intelligence",
  "Suppliers by open value":"Each supplier's open orders and their value. Source · EDI 850",
  "Watchlist":"Suppliers with at least 3 orders received whose on time, in full rate is below target."
});
E.page = {
  head:() => ({title:title(), event:"Northfield's store activity report arrived.", goal:nf() ? "What is open, what is late, and which supplier fixes it." : "What Northfield owes Ashby and how Ashby is serving it.",
    figs:tiles().map(t => [t[0], t[1], t[2], "sec:" + t[3], t[4]]), period:{options:PERIODS, value:V.per}}),
  setPeriod:v => { V.per = v; },
  groups:() => [{label:"", count:"", rows:sections().map(x => ({id:"sec:" + x.id, title:x.t, text:x.t + " " + x.line, line:x.line}))}],
  record,
  rules:() => [{src:"Trading Grid", text:"A stage is the latest document Trading Grid carried for the order; paid orders leave the view."},
    {src:"Northfield guide", text:`On time, in full target: ${NF.target}% of orders.`},
    {src:"Trading Grid", text:"Fill rate: cases shipped on the supplier's ship notices against cases ordered."}],
  questions:() => nf() ? ["Which suppliers are below the on-time, in-full target, and why?", "What falls due this week, and from which suppliers?"] : ["Why did Ashby ship short this quarter?", "Which invoices has Northfield held, and why?"],
  onSwitch:id => { S.sel[id] = S.sel[id] || "sec:" + (id === "northfield" ? "money" : "perf"); }
};
S.sel.northfield = "sec:money"; S.sel.ashby = "sec:perf";
E.start();
})();
