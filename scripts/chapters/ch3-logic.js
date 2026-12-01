/* Chapter 3 · Keep shelves full. P9 rebuilt as merchandising analytics (continuation prompt, 1 December 2026).
   Read only. Values computed by scripts/chapters/ch3-gen.py from the demo world at Wednesday 28 October 10:00 ET, after
   Store 114's refill was received: Northfield's store activity report for the week to 24 October, read against the week to
   17 October, valued at Northfield's retail price. Ashby's side adds its replenishment rules and its own stock; Northfield's
   side shows the same figures for Ashby's items without them. */
(function(){
"use strict";
const {$, esc} = E, S = E.S;
const D = CH3;
const M = E.money, n0 = E.int;
const M0 = v => "$" + Math.round(v).toLocaleString("en-US");
const pct = v => v == null ? "Not calculated" : v.toFixed(1) + "%";
const sgn = v => v == null ? "New" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(1) + "%";
const NEXT = "https://tg-retail-demo-mcp.onrender.com/p/p27";
/* Minutes from Monday 26 October 00:00 ET (04:00 UTC); the page opens Wednesday 10:00. */
const T0 = Date.parse("2026-10-26T04:00:00.000Z"), mins = iso => Math.round((Date.parse(iso) - T0) / 60000);
const SRC = {
  stores:"Northfield's store activity reports · EDI 852",
  retail:"Northfield catalogue record · retail price",
  orders:"Purchase order, acknowledgment, ship notice, invoice, receiving advice · EDI 850, 855, 856, 810, 861",
  inv:"Ashby's inventory advice · EDI 846",
  rules:"Ashby's replenishment rules"};
const src = (k, extra) => `<div style="display:flex;flex-wrap:wrap;align-items:baseline;gap:var(--space-1) var(--space-3)"><span class="lab" style="margin:0">Source</span>${[].concat(k).map(x => E.tag(SRC[x])).join("")}</div>${extra ? `<p style="margin:var(--space-2) 0 0">${extra}</p>` : ""}`;

const SIDES = [{id:"ashby", person:"Priya Raman", company:"Ashby Supplier", label:"Store sales", aviator:"ashby"},
  {id:"northfield", person:"Jordan Ellis", company:"Northfield Retailer", label:"Store sales", aviator:"northfield"}];
E.init({docTitle:"Keep shelves full", start:2 * 1440 + 600, days:["Mon","Tue","Wed","Thu","Fri","Sat","Sun"], sides:SIDES});
$("#sort").hidden = true;
const ash = () => S.side === "ashby";

/* ---------- documents on Store 114's refill ---------- */
const DOCN = {"850":["Purchase order", "EDI 850"], "855":["Order acknowledgment", "EDI 855"], "856":["Ship notice", "EDI 856"], "810":["Invoice", "EDI 810"], "861":["Receiving advice", "EDI 861"], "997":["Technical acknowledgment", "EDI 997"]};
const PARTY = {ASHBY:"Ashby Supplier", NORTHFIELD:"Northfield Retailer"};
E.W = {docs:{}};
const REF = D.refill.filter(d => DOCN[d.type] && d.type !== "997");
REF.forEach(d => { E.W.docs[d.ref] = {name:DOCN[d.type][0], ref:d.ref, iface:DOCN[d.type][1], from:PARTY[d.from], to:PARTY[d.to], at:mins(d.at),
  kv:[["Order", "PO 451208"], ["Item", "Stoneware bowl set of 4"], ["Ship to", "Store 114"]].concat(d.qty != null ? [["Quantity", n0(d.qty) + " cases of 6"]] : []).concat(d.total != null ? [["Amount", M(d.total)]] : [])}; });
const docLine = {"850":"Purchase order · 4 cases from Northfield", "855":"Order acknowledgment · 4 cases accepted", "856":"Ship notice · 4 cases to Store 114", "810":"Invoice · $288.00, 30-day terms", "861":"Receiving advice · 4 cases at Store 114"};
const rec = D.rec[0];
if (rec) S.hist.push({t:mins(rec.at), text:"Empty shelf at Store 114 · new order recommended, 24 bowl sets", roles:"Rule · Priya Raman · Trading Grid", sides:"ashby"});
S.hist.push({t:mins("2026-10-26T12:07:00.000Z"), text:"Store activity report read · 40 stores", roles:"Rule · Trading Grid · Trading Grid", sides:"ashby,northfield"});
REF.forEach(d => S.hist.push({t:mins(d.at), text:docLine[d.type] || DOCN[d.type][0], doc:d.ref, roles:d.type === "850" ? "Person · Northfield buyer · Trading Grid" : "System · " + PARTY[d.from] + " · Trading Grid", sides:"ashby,northfield"}));

/* ---------- figures ---------- */
const G = D.gaps, LOST = D.LOST, AV = D.AVAIL, ST = D.STOCK, ROS = D.ROS;
const OPEN = "gap:114-ASH-BWL-4";
const g114 = G.find(g => "gap:" + g.id === OPEN);
const itemBy = Object.fromEntries(D.items.map(i => [i.sku, i]));
const low = D.items.filter(i => i.instock < D.target);

function tiles(){
  return [
    ["Rate of sale", M(ROS.d_ps), "", "sec:ros", `Per store per week · ${sgn(ROS.chg)} on last week`],
    ["In stock", pct(AV.instock), AV.instock < D.target ? "warn" : "", "sec:avail", `Target ${D.target}% · ${n0(AV.zero)} empty shelves`],
    ["Lost sales", M(LOST.total), "", "sec:lost", `At retail · ${n0(LOST.n)} shelves in ${n0(LOST.stores)} stores`, S.sel[S.side] === "sec:lost" || (S.sel[S.side] || "").startsWith("gap:")],
    ["Stock above 12 weeks", M(ST.over_v), "", "sec:health", `At retail · ${n0(ST.over_n)} store items`]];
}
function title(){ return `Empty shelves cost Ashby's items ${M0(LOST.total)} in sales at retail last week; ${low.length ? low.map(i => i.name.toLowerCase()).join(" and ") + (low.length > 1 ? " are" : " is") + " below the " + D.target + "% in-stock target" : "every item is in stock above target"}`; }

/* ---------- list ---------- */
const gapLine = g => `${M(g.lost)} lost · ${g.cause === "Supply" ? "empty" : "stock on hand, not selling"}`;
function groups(){
  return [
    {label:"", rows:[
      {id:"sec:ros", title:"Rate of sale", line:`${M(ROS.d_ps)} per store per week · ${sgn(ROS.chg)}`},
      {id:"sec:avail", title:"Availability", line:`In stock ${pct(AV.instock)} against ${D.target}%`},
      {id:"sec:lost", title:"Lost sales by cause", line:`Supply ${M0(LOST.supply)} · shelf ${M0(LOST.shelf)}`},
      {id:"sec:health", title:"Stock health", line:`${n0(ST.bands["Below 40%"])} store items below 40% sell-through · ${M0(ST.over_v)} above 12 weeks`},
      {id:"sec:new", title:"New items", line:"Bowl set and tablecloth against their categories"}].map(r => ({...r, text:r.title + " " + r.line}))},
    {label:"Empty shelves", count:G.length, rows:G.map(g => ({id:"gap:" + g.id, title:`Store ${g.store} · ${g.item}`, text:`Store ${g.store} ${g.item} ${g.cause}`, line:gapLine(g),
      chip:g.cause === "Shelf" ? ["Shelf", "amber"] : g.reports > 1 ? [g.reports + " reports", "red"] : null}))}];
}

/* ---------- records ---------- */
const td = (v, r) => `<td${r ? ' class="num"' : ""}>${v}</td>`;
const tbl = (key, head, rows, n) => E.cap(key, head, rows, n);
const bar = (label, v, max, sub, tone) => `<div class="stg"><div class="stl"><b>${esc(label)}</b><span>${sub}</span></div><div class="stb"><i style="width:${max ? Math.max(2, 100 * v / max) : 0}%${tone ? ";background:var(--" + tone + ")" : ""}"></i></div></div>`;
const LOST_RULE = `Lost sales at retail = rate of sale × days at zero × retail price. Rate of sale: the store's average units a week over its last 4 reports that ended with stock and sales. Days at zero, estimated from the weekly report: 7 × (1 − units sold ÷ rate of sale) for the week a shelf ran empty, 7 for each later report at zero. A shelf gap (stock on hand, sales under 25% of the rate) loses the rate less what sold.`;
const s846 = D.s846 && D.s846.length ? D.s846 : null;

function gapRec(g){
  const st = (s, o) => s + o ? (100 * s / (s + o)).toFixed(0) + "%" : "Not calculated";
  const cmp = `<table class="ow"><thead><tr><th>Report</th><th>Sold</th><th>On hand</th><th>Received</th><th>Sell-through</th></tr></thead><tbody>`
    + `<tr>${td("Latest week")}${td(n0(g.now[0]), 1)}${td(n0(g.now[1]), 1)}${td(n0(g.now[2]), 1)}${td(st(g.now[0], g.now[1]), 1)}</tr>`
    + (g.prev ? `<tr>${td("Week before")}${td(n0(g.prev[0]), 1)}${td(n0(g.prev[1]), 1)}${td(n0(g.prev[2]), 1)}${td(st(g.prev[0], g.prev[1]), 1)}</tr>` : "")
    + `<tr>${td("Change")}${td(g.prev ? sgn(g.prev[0] ? 100 * (g.now[0] - g.prev[0]) / g.prev[0] : null) : "New", 1)}${td(g.prev ? n0(g.now[1] - g.prev[1]) : "", 1)}${td("")}${td("")}</tr></tbody></table>`;
  const cause = g.cause === "Supply"
    ? `<div class="fr"><div class="v"><b>Supply</b> · the shelf ended the week empty${g.reports > 1 ? ` and stayed empty for ${g.reports} reports` : ""} · fixed by ${esc(g.owner)}</div></div>`
    : `<div class="fr"><div class="v"><b>Shelf</b> · ${n0(g.now[1])} on hand but ${n0(g.now[0])} sold against ${n0(g.rate)} a week · fixed by ${esc(g.owner)}</div></div>`;
  const lost = `<div class="fr"><div class="v"><b>${M(g.lost)} lost at retail</b> · ${n0(Math.round(g.units))} units · ${g.days.toFixed(1)} days at zero · rate of sale ${n0(g.rate)} a week</div></div>`;
  let body = `<span class="lab">Store activity · ${esc(g.item.toLowerCase())}</span>` + cmp + `<span class="lab" style="margin-top:var(--space-4)">Cause and cost</span>` + cause + lost;
  let banner = null;
  if (g.id === "114-ASH-BWL-4") {
    const r = ash() && rec ? `<div class="fr"><div class="v"><b>New order recommended</b> · 24 bowl sets (4 cases) for Store 114</div><div class="tags">${E.tag("Ashby's replenishment rules")}</div></div>` : "";
    body += `<span class="lab" style="margin-top:var(--space-4)">Refill</span>` + r
      + REF.map(d => `<div class="fr"><div class="v">${esc(docLine[d.type] || DOCN[d.type][0])}</div><div class="tags">${E.tag(DOCN[d.type][0] + " · " + DOCN[d.type][1], d.ref)}</div></div>`).join("")
      + `<p class="meta" style="margin-top:var(--space-2)">Northfield decides every store order in its own system.</p>`;
    const inv = REF.find(d => d.type === "810");
    banner = ["Store 114's shelf is refilled", `Receiving advice · 4 cases at Store 114. Invoice ${inv ? M(inv.total) : ""} open on 30-day terms.`, `<a class="nextch" href="${NEXT}">Next: Get paid sooner</a>`];
  } else if (g.cause === "Supply" && ash()) {
    body += `<div class="fr"><div class="v"><b>Empty shelf</b> · no order from Northfield for this store</div><div class="tags">${E.tag("Ashby's replenishment rules")}</div></div>`;
  }
  body += E.details("d:" + g.id, src(["stores", "retail"].concat(g.id === "114-ASH-BWL-4" ? ["orders"] : []), LOST_RULE));
  return {title:`Store ${g.store} · ${g.item}: ${M(g.lost)} in lost sales`, chip:g.id === "114-ASH-BWL-4" ? ["Refill received", ""] : g.cause === "Shelf" ? ["Shelf gap", "amber"] : ["Empty", "red"],
    meta:`${esc(g.cat)} · latest store activity report against the week before`, banner, body};
}

function record(id){
  id = id || "";
  if (id.startsWith("gap:")) { const g = G.find(x => "gap:" + x.id === id); return g ? gapRec(g) : {title:"", body:""}; }
  const k = id.replace(/^sec:/, "");
  if (k === "ros") { const its = D.items.slice().sort((a, b) => b.now.d_ps - a.now.d_ps), mx = its[0].now.d_ps;
    return {title:"Rate of sale", chip:[sgn(ROS.chg) + " on the week before", ""], meta:`${n0(ROS.units)} units sold across 40 stores · at retail`,
      body:its.map(i => bar(i.name, i.now.d_ps, mx, `${M(i.now.d_ps)} · ${i.now.u_ps.toFixed(1)} units per store per week · ${sgn(i.chg)}`)).join("")
        + `<span class="lab" style="margin-top:var(--space-4)">By category</span>` + tbl("cat", ["Category", "Items", "Sales at retail", "Per store per week", "Change"], D.cats.slice().sort((a, b) => b.dollars - a.dollars).map(c => `<tr>${td(esc(c.cat))}${td(n0(c.items), 1)}${td(M(c.dollars), 1)}${td(M(c.d_ps), 1)}${td(sgn(c.chg), 1)}</tr>`))
        + E.details("d:ros", src(["stores", "retail"], "Rate of sale: units sold in the latest report divided by the stores carrying the item, valued at Northfield's retail price. Change: against the report before."))}; }
  if (k === "avail") {
    return {title:"Availability", chip:[low.length ? `${low.length} below target` : "On target", low.length ? "amber" : ""], meta:`In stock: store items that ended the week with stock · target ${D.target}%`,
      body:D.items.slice().sort((a, b) => a.instock - b.instock).map(i => bar(i.name, i.instock, 100, `${pct(i.instock)} · ${n0(Math.round(i.ranged * (100 - i.instock) / 100))} of ${n0(i.ranged)} stores empty${i.instock < D.target ? " · below target" : ""}`, i.instock < D.target ? "ot-warn-bar" : "")).join("")
        + `<span class="lab" style="margin-top:var(--space-4)">By category</span>` + tbl("acat", ["Category", "In stock", "Target"], D.cats.map(c => `<tr>${td(esc(c.cat))}${td(pct(c.instock), 1)}${td(D.target + "%", 1)}</tr>`))
        + E.details("d:avail", src(["stores"], `In stock: ${n0(AV.rows - AV.zero)} of ${n0(AV.rows)} store items ended the latest week with stock, ${pct(AV.instock_prev)} the week before. The ${D.target}% target is Northfield's.`))}; }
  if (k === "lost") {
    return {title:"Lost sales by cause", chip:[`${n0(G.length)} shelves`, "amber"], meta:"Latest report · at retail · shelves empty more than one report first",
      body:`<div class="fr"><div class="v"><b>Supply ${M(LOST.supply)}</b> · shelf ended the week empty · ${esc("Northfield replenishment")}</div></div><div class="fr"><div class="v"><b>Shelf ${M(LOST.shelf)}</b> · stock on hand, not selling · Northfield store team</div></div>`
        + tbl("gaps", ["Store", "Item", "Cause", "Reports at zero", "Lost at retail"], G.map(g => `<tr>${td("Store " + esc(g.store))}${td(esc(g.item))}${td(g.cause)}${td(g.cause === "Supply" ? n0(g.reports) : "", 1)}${td(M(g.lost), 1)}</tr>`))
        + E.details("d:lost", src(["stores", "retail"], LOST_RULE))}; }
  if (k === "health") { const b = ST.bands;
    return {title:"Stock health", chip:[`${n0(ST.over_n)} above 12 weeks`, ST.over_n ? "amber" : ""], meta:"Sell-through over the last 4 reports and weeks of supply at the latest rate",
      body:`<div class="days">${[["Below 40%", b["Below 40%"]], ["40% to 80%", b["40% to 80%"]], ["Above 80%", b["Above 80%"]], ["Empty", b["Empty"]]].map(x => `<div><span>${x[0]}</span><b>${n0(x[1])}</b></div>`).join("")}</div>`
        + `<span class="lab" style="margin-top:var(--space-4)">By item</span>` + tbl("hit", ["Item", "Sell-through", "Weeks of supply", "On hand at retail"].concat(ash() && s846 ? ["Ashby stock"] : []), ST.by_item.map(i => `<tr>${td(esc(i.name))}${td(pct(i.st), 1)}${td(i.wos.toFixed(1), 1)}${td(M(i.oh_v), 1)}${ash() && s846 ? td((s846.find(x => x.sku === i.sku) ? n0(s846.find(x => x.sku === i.sku).qty) + " cases" : "Not reported"), 1) : ""}</tr>`), 6)
        + `<span class="lab" style="margin-top:var(--space-4)">Stock above 12 weeks</span>` + tbl("over", ["Store", "Item", "Weeks of supply", "Above 12 weeks at retail", "Transfer to"], ST.over.map(o => `<tr>${td("Store " + esc(o.store))}${td(esc(o.item))}${td(o.wos.toFixed(1), 1)}${td(M(o.over_v), 1)}${td(o.to.length ? o.to.map(s => "Store " + s).join(", ") : "No store short")}</tr>`))
        + E.details("d:health", src(["stores", "retail"].concat(ash() && s846 ? ["inv", "rules"] : ash() ? ["rules"] : []), "Sell-through: units sold over the last 4 reports ÷ (units sold + on hand). Ashby's band is 40% to 80%. Weeks of supply: on hand ÷ the 4-report average. Above 12 weeks: units beyond 12 weeks of supply, at retail. Transfer to: stores of the same item that are empty or under 2 weeks of supply; a transfer leaves 8 weeks at the sending store. Northfield decides every transfer."))}; }
  if (k === "new") {
    const row = (w, a, c) => `<tr>${td(esc(w))}${td(n0(a.selling) + " · " + n0(a.not) + " not selling", 1)}${td(M(a.d_ps), 1)}${td(M(c.d_ps), 1)}${td(pct(a.instock), 1)}${td(pct(c.instock), 1)}</tr>`;
    const wk = ["Week 1", "Week 2", "Week 3"];
    const head = ["Week in Wholesale", "Stores selling", "Rate per selling store", "Category average", "In stock", "Category in stock"];
    return {title:"New items against their categories", chip:["3 weeks in stores", ""], meta:"Bowl set against tableware · tablecloth against kitchen linens · at retail",
      body:`<span class="lab">Stoneware bowl set of 4</span>` + tbl("nb", head, D.track.map((t, i) => row(wk[i] || t.w, t.BWL, t.Tableware)), 6)
        + `<span class="lab" style="margin-top:var(--space-4)">Linen tablecloth</span>` + tbl("nt", head, D.track.map((t, i) => row(wk[i] || t.w, t.TBC, t["Kitchen linens"])), 6)
        + E.details("d:new", src(["stores", "retail"], "Week 1 is the first store activity report after the first Wholesale delivery. Rate per selling store: units sold at retail ÷ stores with a sale. Category average: the category's established item. Stores not selling: Northfield's 40 stores less those with a sale."))}; }
  return {title:"", body:""};
}

E.page = {
  head:() => ({title:title(), event:"Store 114's refill arrived.", goal:ash() ? "What sells, which shelves are empty, and who refills them." : "How Ashby's items sell in Northfield's stores, and where sales are lost.",
    figs:tiles().map(t => [t[0], t[1], t[2], t[3], t[4], t[5]])}),
  groups, record,
  rules:() => (ash() ? [{src:"Ashby's replenishment rules", text:"An empty shelf with a weekly average of at least 1 unit gets a new order recommendation."},
      {src:"Ashby's replenishment rules", text:"More than 12 weeks of supply is overstock; a transfer leaves 8 weeks at the sending store."},
      {src:"Ashby's replenishment rules", text:"Sell-through target: 40% to 80% over 4 weeks."}] : [])
    .concat([{src:"Northfield guide", text:`In-stock target: ${D.target}% of store items.`},
      {src:"Trading Grid", text:"Lost sales: rate of sale × days at zero × retail price, estimated from the weekly store activity report."},
      {src:"Trading Grid", text:"Supply gap: the week ended at zero on hand. Shelf gap: stock on hand, sales under 25% of the rate of sale."}]),
  questions:() => ash() ? ["Why did Store 114 run out of the bowl set?", "Which stores hold too much stock, and where could it go?"] : ["Which empty shelves cost the most sales?", "How are the bowl set and tablecloth selling against their categories?"],
  onSwitch:id => { S.sel[id] = S.sel[id] || OPEN; }
};
S.sel.ashby = OPEN; S.sel.northfield = OPEN;
E.start();
setTimeout(() => { const r = document.querySelector('#list [aria-current="true"]'); if (r) r.scrollIntoView({block:"nearest"}); }, 0);
})();
