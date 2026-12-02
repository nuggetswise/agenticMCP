/* Chapter 3 · Keep shelves full. P9 rebuilt on the data rule (2 December 2026). Read only.
   Store analytics from Northfield's store activity reports (EDI 852) and Ashby's inventory advice (EDI 846); replenishment
   performance from Trading Grid's own documents (EDI 850, 855, 856, 861) at DC level only. No lost sales, shelf cause or
   on-shelf availability. Values computed by scripts/chapters/ch3-gen.py at Wednesday 28 October 10:00 ET, after Store 114's
   refill was received. Northfield opens as its sales director; Ashby as its account manager for Northfield. */
(function(){
"use strict";
const {$, esc} = E, S = E.S;
const D = CH3;
const M = E.money, n0 = E.int;
const M0 = v => "$" + Math.round(v).toLocaleString("en-US");
const pct = v => v == null ? "Not calculated" : v.toFixed(1) + "%";
const sgn = v => v == null ? "New" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(1) + "%";
const days = v => v == null ? "Not calculated" : v.toFixed(1) + " days";
const NEXT = "https://tg-retail-demo-mcp.onrender.com/p/p27";
/* Minutes from Monday 26 October 00:00 ET (04:00 UTC); the page opens Wednesday 10:00. */
const T0 = Date.parse("2026-10-26T04:00:00.000Z"), mins = iso => Math.round((Date.parse(iso) - T0) / 60000);
const SRC = {
  stores:"Northfield's store activity reports · EDI 852",
  retail:"Northfield catalogue record · retail price",
  orders:"Purchase orders, acknowledgments, ship notices, receiving advice · EDI 850, 855, 856, 861",
  refill:"Purchase order, acknowledgment, ship notice, invoice, receiving advice · EDI 850, 855, 856, 810, 861",
  inv:"Ashby's inventory advice · EDI 846",
  rules:"Ashby's replenishment rules"};
const src = (k, extra) => `<div style="display:flex;flex-wrap:wrap;align-items:baseline;gap:var(--space-1) var(--space-3)"><span class="lab" style="margin:0">Source</span>${[].concat(k).map(x => E.tag(SRC[x])).join("")}</div>${extra ? `<p style="margin:var(--space-2) 0 0">${extra}</p>` : ""}`;

const SIDES = [{id:"northfield", person:"Jordan Ellis", company:"Northfield Retailer", label:"Store sales", aviator:"northfield"},
  {id:"ashby", person:"Priya Raman", company:"Ashby Supplier", label:"Store sales", aviator:"ashby"}];
E.init({docTitle:"Keep shelves full", start:2 * 1440 + 600, days:["Mon","Tue","Wed","Thu","Fri","Sat","Sun"], sides:SIDES});
$("#sort").hidden = true;
const ash = () => S.side === "ashby";

/* ---------- documents on Store 114's refill ---------- */
const DOCN = {"850":["Purchase order", "EDI 850"], "855":["Order acknowledgment", "EDI 855"], "856":["Ship notice", "EDI 856"], "810":["Invoice", "EDI 810"], "861":["Receiving advice", "EDI 861"]};
const PARTY = {ASHBY:"Ashby Supplier", NORTHFIELD:"Northfield Retailer"};
E.W = {docs:{}};
const REF = D.refill.filter(d => DOCN[d.type]);
REF.forEach(d => { E.W.docs[d.ref] = {name:DOCN[d.type][0], ref:d.ref, iface:DOCN[d.type][1], from:PARTY[d.from], to:PARTY[d.to], at:mins(d.at),
  kv:[["Order", "PO 451208"], ["Item", "Stoneware bowl set of 4"], ["Ship to", "Store 114"]].concat(d.qty != null ? [["Quantity", n0(d.qty) + " cases of 6"]] : []).concat(d.total != null ? [["Amount", M(d.total)]] : [])}; });
const docLine = {"850":"Purchase order · 4 cases from Northfield", "855":"Order acknowledgment · 4 cases accepted", "856":"Ship notice · 4 cases to Store 114", "810":"Invoice · $288.00, 30-day terms", "861":"Receiving advice · 4 cases at Store 114"};
S.hist.push({t:mins("2026-10-26T12:07:00.000Z"), text:`Store activity report read · ${D.ROS.stores} stores`, roles:"Rule · Trading Grid · Trading Grid", sides:"ashby,northfield"});
REF.forEach(d => S.hist.push({t:mins(d.at), text:docLine[d.type] || DOCN[d.type][0], doc:d.ref, roles:d.type === "850" ? "Person · Northfield buyer · Trading Grid" : "System · " + PARTY[d.from] + " · Trading Grid", sides:"ashby,northfield"}));

/* ---------- figures ---------- */
const ST = D.STOCK, ROS = D.ROS, DC = D.DC, OU = D.OUTS, LOW = D.low;
const OPEN = "low:114-ASH-BWL-4";
const s846 = D.s846 && D.s846.length ? D.s846 : null;
const stockOf = sku => { const x = s846 && s846.find(r => r.sku === sku); return x ? n0(x.qty) + " cases" : "Not reported"; };

function tiles(){
  const t = [
    ["Fill rate", pct(DC.all.fill), "", "sec:dc", `Cases shipped against ordered · DC 2 and DC 4`],
    ["Short-shipped", M(DC.all.short_v), "", "sec:dc", `${n0(DC.all.short)} cases · ${n0(DC.all.short_orders)} orders · at cost`]];
  if (ash()) t.push(["Still to ship", M(OU.v), "", "sec:outs", `${n0(OU.n)} orders · ${n0(OU.cases)} cases`]);
  t.push(["Rate of sale", M(ROS.d_ps), "", "sec:ros", `Per store per week · ${sgn(ROS.chg)} on last week`]);
  if (!ash()) t.push(["Stock above 12 weeks", M(ST.over_v), "", "sec:health", `At retail · ${n0(ST.over_n)} store items`]);
  return t;
}
function title(){
  if (ash()) return `Ashby shipped ${pct(DC.all.fill)} of the cases Northfield ordered into its DCs; ${M0(OU.v)} is still to ship`;
  return `${n0(ST.zero_n)} store items report zero stock of Ashby's items; Ashby shipped ${pct(DC.all.fill)} of the cases ordered into Northfield's DCs`;
}

/* ---------- list ---------- */
const lowLine = x => (x.state === "Zero stock" ? "Zero stock" : `${days(x.dos)} of supply`) + ` · sells ${n0(Math.round(x.rate))} a week`;
function groups(){
  const views = (ash() ? [{id:"sec:outs", title:"Still to ship", line:`${M(OU.v)} · ${n0(OU.n)} orders`}] : []).concat([
    {id:"sec:dc", title:"Replenishment by DC", line:`Fill rate ${pct(DC.all.fill)} · ${n0(DC.all.short)} cases short`},
    {id:"sec:ros", title:"Rate of sale", line:`${M(ROS.d_ps)} per store per week · ${sgn(ROS.chg)}`},
    {id:"sec:health", title:"Stock health", line:`${n0(ST.bands["Below 40%"])} store items below 40% sell-through · ${M0(ST.over_v)} above 12 weeks`},
    {id:"sec:new", title:"New items", line:"Bowl set and tablecloth against their categories"}]);
  return [{label:"", rows:views.map(r => ({...r, text:r.title + " " + r.line}))},
    {label:"Stores to act on", count:LOW.length, rows:LOW.map(x => { const id = `${x.store}-${x.sku}`;
      return {id:"low:" + id, title:`Store ${x.store} · ${x.item}`, text:`Store ${x.store} ${x.item} ${x.state}`, line:lowLine(x),
        chip:id === "114-ASH-BWL-4" ? ["Refill received", ""] : x.zero_reports > 1 ? [x.zero_reports + " reports", "amber"] : null}; })}];
}

/* ---------- records ---------- */
const td = (v, r) => `<td${r ? ' class="num"' : ""}>${v}</td>`;
const tbl = (key, head, rows, n) => E.cap(key, head, rows, n);
const bar = (label, v, max, sub) => `<div class="stg"><div class="stl"><b>${esc(label)}</b><span>${sub}</span></div><div class="stb"><i style="width:${max ? Math.max(2, 100 * v / max) : 0}%"></i></div></div>`;
const DOS_RULE = `Days of supply: reported stock ÷ the store's average weekly sales over its last 4 reports × 7. Low stock: under ${D.low_days} days. Only store items selling at least 1 unit a week are listed.`;

function lowRec(x){
  const id = `${x.store}-${x.sku}`, is114 = id === "114-ASH-BWL-4";
  const cmp = `<table class="ow"><thead><tr><th>Report</th><th>Sold</th><th>Reported stock</th><th>Received</th></tr></thead><tbody>`
    + `<tr>${td("Latest week")}${td(n0(x.now[0]), 1)}${td(n0(x.now[1]), 1)}${td(x.now[2] == null ? "Not reported" : n0(x.now[2]), 1)}</tr>`
    + (x.prev ? `<tr>${td("Week before")}${td(n0(x.prev[0]), 1)}${td(n0(x.prev[1]), 1)}${td(x.prev[2] == null ? "Not reported" : n0(x.prev[2]), 1)}</tr>` : "") + `</tbody></table>`;
  const it = DC.item_all[x.sku];
  let body = `<span class="lab">Store activity · ${esc(x.item.toLowerCase())}</span>` + cmp
    + `<div class="fr"><div class="v"><b>${x.state === "Zero stock" ? "Zero stock" : days(x.dos) + " of supply"}</b> · sells ${n0(Math.round(x.rate))} units a week${x.zero_reports > 1 ? ` · zero in ${x.zero_reports} reports` : ""}</div></div>`
    + `<span class="lab" style="margin-top:var(--space-4)">DC replenishment · ${esc(x.item.toLowerCase())}</span>`
    + (it ? `<div class="fr"><div class="v"><b>Fill rate ${pct(it.fill)}</b> · ${n0(it.short)} cases short into DC 2 and DC 4 · ${n0(it.pending)} cases still to ship</div></div>` : `<div class="fr"><div class="v">No DC orders this quarter</div></div>`)
    + (ash() ? `<div class="fr"><div class="v"><b>Ashby stock</b> · ${stockOf(x.sku)}</div><div class="tags">${E.tag(SRC.inv)}</div></div>` : "");
  let banner = null;
  if (is114) {
    body += `<span class="lab" style="margin-top:var(--space-4)">Refill</span>`
      + REF.map(d => `<div class="fr"><div class="v">${esc(docLine[d.type] || DOCN[d.type][0])}</div><div class="tags">${E.tag(DOCN[d.type][0] + " · " + DOCN[d.type][1], d.ref)}</div></div>`).join("");
    const inv = REF.find(d => d.type === "810");
    banner = ["Store 114's refill received", `Receiving advice · 4 cases at Store 114. Invoice ${inv ? M(inv.total) : ""} open on 30-day terms.`, `<a class="nextch" href="${NEXT}">Next: Get paid sooner</a>`];
  }
  body += `<p class="meta" style="margin-top:var(--space-2)">Northfield decides every store order in its own system.</p>`;
  body += E.details("d:" + id, src(["stores", "orders"].concat(is114 ? ["refill"] : []).concat(ash() ? ["inv"] : []), DOS_RULE));
  return {title:`Store ${x.store} · ${x.item}: ${x.state === "Zero stock" ? "zero stock" : days(x.dos) + " of supply"}`,
    chip:is114 ? ["Refill received", ""] : [x.state, "amber"], meta:`${esc(x.cat)} · latest store activity report against the week before`, banner, body};
}

function record(id){
  id = id || "";
  if (id.startsWith("low:")) { const x = LOW.find(r => "low:" + r.store + "-" + r.sku === id); return x ? lowRec(x) : {title:"", body:""}; }
  const k = id.replace(/^sec:/, "");
  if (k === "dc") {
    return {title:"Replenishment by DC", chip:[`${n0(DC.all.short_orders)} orders shipped short`, DC.all.short_orders ? "amber" : ""], meta:`This quarter · ${n0(DC.all.orders)} orders into DC 2 and DC 4`,
      body:DC.dcs.map(d => bar(d.dc, d.fill || 0, 100, `Fill rate ${pct(d.fill)} · ${n0(d.short)} cases short · ${M(d.short_v)} at cost`)).join("")
        + tbl("dcs", ["DC", "Orders", "Ordered", "Acknowledged", "Shipped", "Received", "Order to receipt"], DC.dcs.map(d => `<tr>${td(esc(d.dc))}${td(n0(d.orders), 1)}${td(n0(d.ordered), 1)}${td(n0(d.accepted), 1)}${td(n0(d.shipped), 1)}${td(n0(d.received), 1)}${td(days(d.cycle), 1)}</tr>`))
        + `<span class="lab" style="margin-top:var(--space-4)">By item and DC</span>`
        + tbl("dci", ["Item", "DC", "Ordered", "Shipped", "Fill rate", "Cases short"], DC.items.map(i => `<tr>${td(esc(i.name))}${td(esc(i.dc))}${td(n0(i.ordered), 1)}${td(n0(i.shipped), 1)}${td(pct(i.fill), 1)}${td(n0(i.short), 1)}</tr>`))
        + E.details("d:dc", src(["orders"], "Fill rate: cases on Ashby's ship notices against cases ordered, on orders with a ship notice. Order to receipt: median days from the purchase order to Northfield's first receiving advice. Northfield orders Ashby's goods into its DCs, so fill rate is measured by DC, not by store."))}; }
  if (k === "outs") {
    return {title:"Still to ship", chip:[`${n0(OU.n)} orders`, ""], meta:"Northfield's DC orders with no ship notice yet · by requested delivery",
      body:tbl("outs", ["Due", "Order", "DC", "Item", "Cases", "Value", "Acknowledged"], OU.rows.map(o => `<tr>${td(esc(o.due.slice(5).replace("-", "/")))}${td("PO " + esc(o.po.slice(3)))}${td(esc(o.dc))}${td(esc(o.item))}${td(n0(o.cases), 1)}${td(M(o.v), 1)}${td(o.acked ? "Yes" : "No")}</tr>`))
        + E.details("d:outs", src(["orders", "inv"], "An order is still to ship until Ashby's ship notice is sent. Value at Northfield's order price."))}; }
  if (k === "ros") { const its = D.items.slice().sort((a, b) => b.now.d_ps - a.now.d_ps), mx = its[0].now.d_ps;
    return {title:"Rate of sale", chip:[sgn(ROS.chg) + " on the week before", ""], meta:`${n0(ROS.units)} units sold across ${ROS.stores} stores · at retail`,
      body:its.map(i => bar(i.name, i.now.d_ps, mx, `${M(i.now.d_ps)} · ${i.now.u_ps.toFixed(1)} units per store per week · ${sgn(i.chg)}`)).join("")
        + `<span class="lab" style="margin-top:var(--space-4)">By category</span>` + tbl("cat", ["Category", "Items", "Sales at retail", "Per store per week", "Change"], D.cats.slice().sort((a, b) => b.dollars - a.dollars).map(c => `<tr>${td(esc(c.cat))}${td(n0(c.items), 1)}${td(M(c.dollars), 1)}${td(M(c.d_ps), 1)}${td(sgn(c.chg), 1)}</tr>`))
        + E.details("d:ros", src(["stores", "retail"], "Rate of sale: units sold in the latest report ÷ the stores carrying the item, valued at Northfield's retail price. Change: against the report before."))}; }
  if (k === "health") { const b = ST.bands;
    return {title:"Stock health", chip:[`${n0(ST.over_n)} above 12 weeks`, ST.over_n ? "amber" : ""], meta:"Sell-through over the last 4 reports and weeks of supply at the latest rate",
      body:`<div class="days">${[["Below 40%", b["Below 40%"]], ["40% to 80%", b["40% to 80%"]], ["Above 80%", b["Above 80%"]], ["Zero stock", b["Zero stock"]]].map(x => `<div><span>${x[0]}</span><b>${n0(x[1])}</b></div>`).join("")}</div>`
        + `<span class="lab" style="margin-top:var(--space-4)">By item</span>` + tbl("hit", ["Item", "Sell-through", "Weeks of supply", "Reported stock at retail", "Stores to act on"].concat(ash() && s846 ? ["Ashby stock"] : []), ST.by_item.map(i => `<tr>${td(esc(i.name))}${td(pct(i.st), 1)}${td(i.wos.toFixed(1), 1)}${td(M(i.oh_v), 1)}${td(n0(i.low), 1)}${ash() && s846 ? td(stockOf(i.sku), 1) : ""}</tr>`))
        + `<span class="lab" style="margin-top:var(--space-4)">Stock above 12 weeks</span>` + tbl("over", ["Store", "Item", "Weeks of supply", "Above 12 weeks at retail", "Transfer to"], ST.over.map(o => `<tr>${td("Store " + esc(o.store))}${td(esc(o.item))}${td(o.wos.toFixed(1), 1)}${td(M(o.over_v), 1)}${td(o.to.length ? o.to.map(s => "Store " + s).join(", ") : "No store short")}</tr>`))
        + E.details("d:health", src(["stores", "retail"].concat(ash() && s846 ? ["inv", "rules"] : ash() ? ["rules"] : []), "Sell-through: units sold over the last 4 reports ÷ (units sold + reported stock). Ashby's band is 40% to 80%. Weeks of supply: reported stock ÷ the 4-report average. Above 12 weeks: units beyond 12 weeks of supply, at retail. Transfer to: stores of the same item at zero stock or under 2 weeks of supply; a transfer leaves 8 weeks at the sending store. Northfield decides every transfer."))}; }
  if (k === "new") {
    const row = (w, a, c) => `<tr>${td(esc(w))}${td(n0(a.selling) + " · " + n0(a.not) + " not selling", 1)}${td(M(a.d_ps), 1)}${td(M(c.d_ps), 1)}${td(pct(a.stocked), 1)}${td(pct(c.stocked), 1)}</tr>`;
    const wk = ["Week 1", "Week 2", "Week 3"];
    const head = ["Week in Wholesale", "Stores selling", "Rate per selling store", "Category average", "Stores with stock", "Category with stock"];
    return {title:"New items against their categories", chip:["3 weeks in stores", ""], meta:"Bowl set against tableware · tablecloth against kitchen linens · at retail",
      body:`<span class="lab">Stoneware bowl set of 4</span>` + tbl("nb", head, D.track.map((t, i) => row(wk[i] || t.w, t.BWL, t.Tableware)), 6)
        + `<span class="lab" style="margin-top:var(--space-4)">Linen tablecloth</span>` + tbl("nt", head, D.track.map((t, i) => row(wk[i] || t.w, t.TBC, t["Kitchen linens"])), 6)
        + E.details("d:new", src(["stores", "retail"], `Week 1 is the first store activity report after the first Wholesale delivery. Rate per selling store: units sold at retail ÷ stores with a sale. Category average: the category's established item. Stores not selling: Northfield's ${ROS.stores} stores less those with a sale.`))}; }
  return {title:"", body:""};
}

E.page = {
  head:() => ({title:title(), event:"Store 114's refill arrived.", goal:ash() ? "Which outstanding quantities Ashby ships first for Northfield." : "Which stores need attention, and whether DC replenishment keeps pace.",
    figs:tiles().map(t => [t[0], t[1], t[2], t[3], t[4]])}),
  groups, record,
  rules:() => (ash() ? [{src:"Ashby's replenishment rules", text:"More than 12 weeks of supply is overstock; a transfer leaves 8 weeks at the sending store."},
      {src:"Ashby's replenishment rules", text:"Sell-through target: 40% to 80% over 4 weeks."}] : [])
    .concat([{src:"Trading Grid", text:`Low stock: under ${D.low_days} days of supply at the store's rate of sale.`},
      {src:"Trading Grid", text:"Fill rate: cases on the supplier's ship notices against cases ordered, measured by DC."}]),
  questions:() => ash() ? ["Which outstanding orders should Ashby ship first?", "Why did Ashby ship short into DC 4?"] : ["Which stores report zero stock of Ashby's items, and for how long?", "Is DC replenishment keeping pace with store sales?"],
  onSwitch:id => { S.sel[id] = S.sel[id] || OPEN; }
};
S.sel.ashby = OPEN; S.sel.northfield = OPEN;
E.start();
setTimeout(() => { const r = document.querySelector('#list [aria-current="true"]'); if (r) r.scrollIntoView({block:"nearest"}); }, 0);
})();
