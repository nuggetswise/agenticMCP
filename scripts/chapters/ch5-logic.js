/* Chapter 5 · Prove the value. P7 rebuilt as Retail value measurement (continuation prompt, 1 December 2026).
   Read only. Values computed by scripts/chapters/ch5-gen.py from the demo world after the quarter closes (Monday 28 December
   09:00 ET). The relationship: Ashby Supplier and Northfield Retailer. The change measured: the Wholesale programme that brought
   the stoneware bowl set and linen tablecloth from Marketplace (chapter 1). Baseline: the closed quarter, existing items. With
   change: this quarter. Exceptions are credited to Trading Grid · Intelligence. No store sell-through, no OpenText revenue. */
(function(){
"use strict";
const {$, esc} = E, S = E.S;
const D = CH5;
const M = E.money, n0 = E.int;
const SRC = {
  orders:"Purchase orders, acknowledgments, ship notices and invoices · EDI 850, 855, 856, 810",
  partners:"Partner master data",
  intel:"Trading Grid · Intelligence"};
const src = (k, extra) => `<div style="display:flex;flex-wrap:wrap;align-items:baseline;gap:var(--space-1) var(--space-3)"><span class="lab" style="margin:0">Source</span>${[].concat(k).map(x => E.tag(SRC[x])).join("")}</div>${extra ? `<p style="margin:var(--space-2) 0 0">${extra}</p>` : ""}`;
const SIDES = [{id:"ashby", person:"Priya Raman", company:"Ashby Supplier", label:"Value measurement", aviator:"ashby"},
  {id:"northfield", person:"Jordan Ellis", company:"Northfield Retailer", label:"Value measurement", aviator:"northfield"}];
E.init({docTitle:"Retail value measurement", start:9 * 60, days:["Mon","Tue","Wed","Thu","Fri","Sat","Sun"], sides:SIDES});
E.W = {docs:{}};
$("#sort").hidden = true;
S.hist.push({t:9 * 60, text:"Quarter closed · measures read for Ashby Supplier and Northfield Retailer", roles:"Rule · Trading Grid · Trading Grid", sides:"ashby,northfield"});

const R = Object.fromEntries(D.rows.map(r => [r.k, r]));
const fmt = (r, v) => v == null ? "Not calculated" : r.unit === "money" ? M(v) : r.unit === "pct" ? v.toFixed(1) + "%" : r.unit === "hours" ? v.toFixed(1) + " hours" : r.unit === "rate" ? v.toFixed(1) : n0(v);
const dif = r => r.diff == null ? "" : (r.diff > 0 ? "+" : r.diff < 0 ? "−" : "") + fmt(r, Math.abs(r.diff));
const better = D.rows.filter(r => r.verdict === "Better").length, worse = D.rows.filter(r => r.verdict === "Worse").length;
const VTONE = {Better:"brand", Worse:"red", Same:""};
const INFO = {
  partners:["partners", `Companies that exchanged documents with Ashby in each period. This quarter: ${D.now.partner_ids.length} · ${D.now.partner_ids.map(p => ({NORTHFIELD:"Northfield Retailer", KINROSS:"Ashby's 3PL warehouse", LAKELINE:"Northfield's carrier", MARKETPLACE:"Marketplace platform"})[p] || p).join(", ")}.`],
  progs:["orders", `Programmes on Ashby's Northfield orders. Closed quarter: ${D.base.programmes.join(", ")}. This quarter: ${D.now.programmes.join(", ")}.`],
  edoc:["orders", `Orders with an acknowledgment, a ship notice and an invoice through Trading Grid: ${n0(D.base.edoc_n)} of ${n0(D.base.orders)} in the closed quarter, ${n0(D.now.edoc_n)} of ${n0(D.now.orders)} this quarter.`],
  o2s:["orders", "Median hours from the purchase order to the first ship notice."],
  o2i:["orders", "Median hours from the purchase order to the first invoice."],
  exc:["intel", `Exceptions Trading Grid · Intelligence raised on Ashby's Northfield orders: ${n0(D.base.exc)} in the closed quarter, ${n0(D.now.exc)} this quarter, per 100 orders.`],
  value:["orders", "Order value on every Ashby purchase order from Northfield in the period, existing and new items."],
  newv:["orders", "Order value on the stoneware bowl set and linen tablecloth. Both entered Wholesale this quarter."]};

const tiles = () => [
  ["New items' order value", M(R.newv.now), "", "m:newv", "Added by the Wholesale programme", ["sum", "m:newv"].includes(S.sel[S.side] || "sum")],
  ["Order value through Trading Grid", M(R.value.now), "", "m:value", `${dif(R.value)} on the closed quarter`],
  ["Sent electronically", fmt(R.edoc, R.edoc.now), "", "m:edoc", `Closed quarter ${fmt(R.edoc, R.edoc.base)}`]];
const title = () => `The Wholesale programme added ${M(R.newv.now)} in new-item orders; ${better} of ${D.rows.length} measures improved on the closed quarter`;

const td = (v, r) => `<td${r ? ' class="num"' : ""}>${v}</td>`;
function summary(){
  return {title:"Wholesale programme against the closed quarter", chip:[`${better} better · ${worse} worse`, ""], meta:"Ashby Supplier and Northfield Retailer · baseline: closed quarter, existing items · with change: this quarter",
    banner:[`Net impact: ${M(R.newv.now)} in new-item orders through Trading Grid`, `${better} of ${D.rows.length} measures better, ${worse} worse. Owners: Ashby sales and Northfield merchandising.`],
    body:`<table class="ow"><thead><tr><th>Measure</th><th>Baseline</th><th>With change</th><th>Difference</th><th>Verdict</th></tr></thead><tbody>${D.rows.map(r => `<tr>${td(`<button class="lnk" type="button" data-sel="m:${r.k}">${esc(r.label)}</button>`)}${td(fmt(r, r.base), 1)}${td(fmt(r, r.now), 1)}${td(dif(r), 1)}${td(E.chip(r.verdict, VTONE[r.verdict]))}</tr>`).join("")}</tbody></table>`
      + E.details("d:sum", src(["orders", "partners", "intel"], "Order value through Trading Grid covers every Ashby order, so its difference includes growth beyond the new items; the new items' own value is the last row. Verdict: better or worse for the relationship by each measure's direction."))};
}
function measure(k){
  const r = R[k], inf = INFO[k];
  return {title:r.label, chip:[r.verdict, VTONE[r.verdict]], meta:"Ashby Supplier and Northfield Retailer · closed quarter against this quarter",
    body:`<div class="days"><div><span>Baseline</span><b>${fmt(r, r.base)}</b></div><div><span>With change</span><b>${fmt(r, r.now)}</b></div><div><span>Difference</span><b>${dif(r) || "None"}</b></div></div>`
      + E.details("d:" + k, src(inf[0], inf[1]))};
}
E.page = {
  head:() => ({title:title(), event:"The quarter closed.", goal:"Did moving the new items into Wholesale pay off?", figs:tiles()}),
  groups:() => [{label:"", rows:[{id:"sum", title:"Summary", line:`${better} better · ${worse} worse · ${M(R.newv.now)} net impact`, text:"Summary"}]},
    {label:"Measures", count:D.rows.length, rows:D.rows.map(r => ({id:"m:" + r.k, title:r.label, text:r.label, line:`${fmt(r, r.base)} → ${fmt(r, r.now)}`, chip:r.verdict === "Worse" ? ["Worse", "red"] : null}))}],
  record:id => !id || id === "sum" ? summary() : measure(id.slice(2)),
  rules:() => [{src:"Trading Grid", text:"Baseline: the closed quarter. With change: this quarter, read after it closes."},
    {src:"Trading Grid · Intelligence", text:"Exceptions: the findings Intelligence raised on the relationship's orders."},
    {src:"Trading Grid", text:"Sent electronically: an order with an acknowledgment, a ship notice and an invoice through Trading Grid."}],
  questions:() => S.side === "ashby" ? ["Did the Wholesale programme pay off for Ashby?", "Which measures got worse, and why?"] : ["What did the Wholesale programme add for Northfield?", "Why did exceptions fall this quarter?"],
  onSwitch:id => { S.sel[id] = S.sel[id] || "sum"; }
};
S.sel.ashby = "sum"; S.sel.northfield = "sum";
E.start();
})();
