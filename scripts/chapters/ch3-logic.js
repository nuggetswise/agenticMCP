/* Chapter 3 · Keep shelves full. P9 rebuilt on the data rule (2 December 2026). Read only.
   Store analytics from Northfield's store activity reports (EDI 852) and Ashby's inventory advice (EDI 846); replenishment
   performance from Trading Grid's own documents (EDI 850, 855, 856, 861) at DC level only. No lost sales, shelf cause or
   on-shelf availability. Values computed by scripts/chapters/ch3-gen.py at Wednesday 28 October 10:00 ET, after Store 114's
   refill was received. Northfield opens as its sales director; Ashby as its account manager for Northfield.
   Round 2 (2 December 2026): both sides land on item sell-through (sales against stock by item, worst item first), then stores
   and DC replenishment; store records read as a plain status and trend; Store 114's refill sits in History; Next to Early cash
   on Ashby's side only. Every finding opens its source documents (Trading Grid · Insights); every metric carries a tooltip. */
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
E.EVNOW = D.T;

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
const OPEN = "sec:items";
const zeroOf = sku => LOW.filter(x => x.sku === sku && x.state === "Zero stock").length;
const ITEMS = D.items.map(i => ({...i, zero:zeroOf(i.sku), hi:ST.by_item.find(b => b.sku === i.sku)})).sort((a, b) => b.zero - a.zero || (a.hi.wos - b.hi.wos));
const WORST = ITEMS[0];
const salesNow = D.items.reduce((t, i) => t + i.now.dollars, 0);
const ev852 = (key, title) => E.ev(key, title, (D.ev852 || []).map(d => [d[0], d[1], d[2], "Northfield Retailer", "Ashby Supplier"]), "");
const s846 = D.s846 && D.s846.length ? D.s846 : null;
const stockOf = sku => { const x = s846 && s846.find(r => r.sku === sku); return x ? n0(x.qty) + " cases" : "Not reported"; };

function tiles(){
  const t = [["Sales at retail", M(salesNow), "", "sec:items", `Last week · ${sgn(ROS.chg)} on the week before`]];
  if (ash()) t.push(["Fill rate", pct(DC.all.fill), "", "sec:dc", "Cases shipped against ordered · DC 2 and DC 4"], ["Still to ship", M(OU.v), "", "sec:outs", `${n0(OU.n)} orders · ${n0(OU.cases)} cases`]);
  else t.push(["Sell-through", pct(ST.st_all), "", "sec:health", "Last 4 weeks · Ashby's band 40% to 80%"]);
  t.push(["Short-shipped", M(DC.all.short_v), "", "sec:dc", `${n0(DC.all.short)} cases · ${n0(DC.all.short_orders)} orders · at cost`]);
  if (!ash()) t.push(["Stock above 12 weeks", M(ST.over_v), "", "sec:health", `At retail · ${n0(ST.over_n)} store items`]);
  return t;
}
function title(){
  const w = `The ${WORST.name.toLowerCase()} reports zero stock in ${n0(WORST.zero)} ${ash() ? "Northfield " : ""}stores`;
  if (ash()) return `${w}; ${M0(OU.v)} of Northfield's DC orders is still to ship`;
  return `${w}; Ashby's items sold ${M0(salesNow)} at retail last week`;
}

/* ---------- list ---------- */
const runOut = x => x.zero_reports === 1 ? "1 week" : x.zero_reports + " weeks";
const status = x => x.state === "Zero stock" ? `No stock for ${runOut(x)}${x.before != null ? ` · sold ${n0(Math.round(x.before))} a week before it ran out` : ""}` : `${days(x.dos)} of supply · sells ${n0(Math.round(x.rate))} a week`;
const lowLine = status;
function groups(){
  const views = [{id:"sec:items", title:"Sales and stock by item", line:`${WORST.name} first · zero stock in ${n0(WORST.zero)} stores`}].concat(ash() ? [{id:"sec:outs", title:"Still to ship", line:`${M(OU.v)} · ${n0(OU.n)} orders`}] : []).concat([
    {id:"sec:dc", title:"Replenishment by DC", line:`Fill rate ${pct(DC.all.fill)} · ${n0(DC.all.short)} cases short`},
    {id:"sec:health", title:"Stock health", line:`${n0(ST.bands["Below 40%"])} store items below 40% sell-through · ${M0(ST.over_v)} above 12 weeks`},
    {id:"sec:new", title:"New items", line:"Bowl set and tablecloth against their categories"}]);
  return [{label:"", rows:views.map(r => ({...r, text:r.title + " " + r.line}))},
    {label:"Stores to act on", count:LOW.length, rows:LOW.map(x => { const id = `${x.store}-${x.sku}`;
      return {id:"low:" + id, title:`Store ${x.store} · ${x.item}`, text:`Store ${x.store} ${x.item} ${x.state}`, line:lowLine(x),
        chip:x.zero_reports > 1 ? [runOut(x) + " at zero", "amber"] : null}; })}];
}

/* ---------- records ---------- */
const td = (v, r) => `<td${r ? ' class="num"' : ""}>${v}</td>`;
const tbl = (key, head, rows, n) => E.cap(key, head, rows, n);
const bar = (label, v, max, sub) => `<div class="stg"><div class="stl"><b>${esc(label)}</b><span>${sub}</span></div><div class="stb"><i style="width:${max ? Math.max(2, 100 * v / max) : 0}%"></i></div></div>`;
const DOS_RULE = `Days of supply: reported stock ÷ the store's average weekly sales over its last 4 reports × 7. Low stock: under ${D.low_days} days. Only store items selling at least 1 unit a week are listed.`;

function lowRec(x){
  const id = `${x.store}-${x.sku}`, is114 = id === "114-ASH-BWL-4";
  const W = D.weeks, lab = W.map((w, k) => k === W.length - 1 ? "Last week" : W.length - 1 - k === 1 ? "1 week earlier" : `${W.length - 1 - k} weeks earlier`);
  const tr = `<table class="ow"><thead><tr><th>Week</th>${lab.map(l => `<th class="num">${esc(l)}</th>`).join("")}</tr></thead><tbody>`
    + [["Sold", 0], ["Reported stock", 1], ["Received", 2]].map(([n, k]) => `<tr>${td(n)}${x.trend.map(t => td(t == null || t[k] == null ? "Not reported" : n0(t[k]), 1)).join("")}</tr>`).join("") + `</tbody></table>`;
  const it = DC.item_all[x.sku];
  const dc = !it ? "No DC orders this quarter" : it.short ? `${n0(it.short)} cases short-shipped · fill rate ${pct(it.fill)} · ${n0(it.pending)} cases ordered, not yet shipped` : `Orders shipped in full · ${n0(it.pending)} cases ordered, not yet shipped`;
  const rf = is114 ? REF.find(d => d.type === "861") : null;
  let body = `<div class="fr"><div class="v"><b>${esc(status(x))}</b></div><div class="tags">${E.ev("st-" + id, `Store ${x.store} · ${x.item}`, (x.ev || []).map(d => ["852", d[0], d[1], "Northfield Retailer", "Ashby Supplier"]), "")}</div></div>`
    + `<span class="lab" style="margin-top:var(--space-4)">Store activity · ${esc(x.item.toLowerCase())}</span>` + tr
    + `<span class="lab" style="margin-top:var(--space-4)">DC supply · ${esc(x.item.toLowerCase())}</span>`
    + `<div class="fr"><div class="v">${dc}</div><div class="tags">${E.ev("dci-" + id, "DC orders · " + x.item, OU.rows.filter(o => o.sku === x.sku).map(o => ["850", o.po, null, "Northfield Retailer", "Ashby Supplier"]).concat(it && it.short ? (DC.ev_short || []).map(d => [d[0], d[1], d[2]]) : []), "No DC order for this item is open or short-shipped.")}</div></div>`
    + (ash() ? `<div class="fr"><div class="v"><b>Ashby stock</b> · ${stockOf(x.sku)}</div><div class="tags">${E.tag(SRC.inv)}</div></div>` : "")
    + (rf ? `<div class="fr"><div class="v">Refill received after this report · 4 cases</div><div class="tags">${E.tag("Receiving advice · EDI 861", rf.ref)}</div></div>` : "")
    + `<p class="meta" style="margin-top:var(--space-2)">Northfield decides every store order in its own system.</p>`
    + E.details("d:" + id, src(["stores", "orders"].concat(ash() ? ["inv"] : []), DOS_RULE));
  return {title:`Store ${x.store} · ${x.item}`, chip:[x.state, "amber"], meta:`${esc(x.cat)} · store activity reports, last ${W.length} weeks`, body};
}

function record(id){
  id = id || "";
  if (id.startsWith("low:")) { const x = LOW.find(r => "low:" + r.store + "-" + r.sku === id); return x ? lowRec(x) : {title:"", body:""}; }
  const k = id.replace(/^sec:/, "");
  if (k === "items") {
    const inv = REF.find(d => d.type === "810");
    const nx = ash() ? `<span class="lab" style="margin-top:var(--space-4)">Store 114's refill</span><div class="fr"><div class="v">Shipped, received and invoiced · ${inv ? M(inv.total) : ""} open on 30-day terms</div><div class="tags">${REF.map(d => E.tag(DOCN[d.type][0] + " · " + DOCN[d.type][1], d.ref)).join("")}</div></div><a class="nextch" href="${NEXT}">Next: Get paid sooner</a>` : "";
    return {title:"Sales and stock by item", chip:[`${n0(ITEMS.filter(i => i.zero).length)} of ${n0(ITEMS.length)} items at zero stock in a store`, "amber"], meta:`Last week's store activity report · ${ROS.stores} stores · worst item first`,
      body:`<div class="fr"><div class="v"><b>${M(salesNow)}</b> sold at retail last week · ${sgn(ROS.chg)} on the week before</div><div class="tags">${ev852("items", "Sales and stock by item")}</div></div>`
        + tbl("items", ["Item", "Sales at retail", "Rate of sale", "Change", "Sell-through", "Weeks of supply", "Stores at zero stock"], ITEMS.map(i => `<tr>${td(esc(i.name))}${td(M(i.now.dollars), 1)}${td(M(i.now.d_ps), 1)}${td(sgn(i.chg), 1)}${td(pct(i.hi.st), 1)}${td(i.hi.wos.toFixed(1), 1)}${td(n0(i.zero), 1)}</tr>`))
        + `<span class="lab" style="margin-top:var(--space-4)">By category</span>` + tbl("cat", ["Category", "Items", "Sales at retail", "Per store per week", "Change"], D.cats.slice().sort((a, b) => b.dollars - a.dollars).map(c => `<tr>${td(esc(c.cat))}${td(n0(c.items), 1)}${td(M(c.dollars), 1)}${td(M(c.d_ps), 1)}${td(sgn(c.chg), 1)}</tr>`))
        + nx
        + E.details("d:items", src(["stores", "retail"], "Rate of sale: units sold last week ÷ stores carrying the item, at Northfield's retail price. Sell-through: units sold over the last 4 reports ÷ (units sold + reported stock). Weeks of supply: reported stock ÷ the 4-report weekly average. Worst item first: most stores at zero stock, then fewest weeks of supply."))}; }
  if (k === "dc") {
    return {title:"Replenishment by DC", chip:[`${n0(DC.all.short_orders)} orders shipped short`, DC.all.short_orders ? "amber" : ""], meta:`This quarter · ${n0(DC.all.orders)} orders into DC 2 and DC 4`,
      body:DC.dcs.map(d => bar(d.dc, d.fill || 0, 100, `Fill rate ${pct(d.fill)} · ${n0(d.short)} cases short · ${M(d.short_v)} at cost`)).join("")
        + tbl("dcs", ["DC", "Orders", "Ordered", "Acknowledged", "Shipped", "Received", "Order to receipt"], DC.dcs.map(d => `<tr>${td(esc(d.dc))}${td(n0(d.orders), 1)}${td(n0(d.ordered), 1)}${td(n0(d.accepted), 1)}${td(n0(d.shipped), 1)}${td(n0(d.received), 1)}${td(days(d.cycle), 1)}</tr>`))
        + `<span class="lab" style="margin-top:var(--space-4)">By item and DC</span>`
        + tbl("dci", ["Item", "DC", "Ordered", "Shipped", "Fill rate", "Cases short"], DC.items.map(i => `<tr>${td(esc(i.name))}${td(esc(i.dc))}${td(n0(i.ordered), 1)}${td(n0(i.shipped), 1)}${td(pct(i.fill), 1)}${td(n0(i.short), 1)}</tr>`))
        + `<div class="fr"><div class="v">Short-shipped orders</div><div class="tags">${E.ev("dc", "Short-shipped orders", (DC.ev_short || []).map(d => [d[0], d[1], d[2]]), "")}</div></div>`
        + E.details("d:dc", src(["orders"], "Fill rate: cases on Ashby's ship notices against cases ordered, on orders with a ship notice. Order to receipt: median days from the purchase order to Northfield's first receiving advice. Northfield orders Ashby's goods into its DCs, so fill rate is measured by DC, not by store."))}; }
  if (k === "outs") {
    return {title:"Still to ship", chip:[`${n0(OU.n)} orders`, ""], meta:"Northfield's DC orders with no ship notice yet · by requested delivery",
      body:tbl("outs", ["Due", "Order", "DC", "Item", "Cases", "Value", "Acknowledged"], OU.rows.map(o => `<tr>${td(esc(o.due.slice(5).replace("-", "/")))}${td("PO " + esc(o.po.slice(3)))}${td(esc(o.dc))}${td(esc(o.item))}${td(n0(o.cases), 1)}${td(M(o.v), 1)}${td(o.acked ? "Yes" : "No")}</tr>`))
        + `<div class="fr"><div class="v">Orders still to ship</div><div class="tags">${E.ev("outs", "Orders still to ship", (OU.ev || []).map(d => [d[0], d[1], d[2]]), "")}</div></div>`
        + E.details("d:outs", src(["orders", "inv"], "An order is still to ship until Ashby's ship notice is sent. Value at Northfield's order price."))}; }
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
  head:() => ({title:title(), event:"Store 114's refill arrived.", goal:ash() ? "Which items run out first, and which orders Ashby ships first." : "Which items sell against their stock, and where to act first.",
    figs:tiles().map(t => [t[0], t[1], t[2], t[3], t[4]])}),
  groups, record,
  rules:() => (ash() ? [{src:"Ashby's replenishment rules", text:"More than 12 weeks of supply is overstock; a transfer leaves 8 weeks at the sending store."},
      {src:"Ashby's replenishment rules", text:"Sell-through target: 40% to 80% over 4 weeks."}] : [])
    .concat([{src:"Trading Grid", text:`Low stock: under ${D.low_days} days of supply at the store's rate of sale.`},
      {src:"Trading Grid", text:"Fill rate: cases on the supplier's ship notices against cases ordered, measured by DC."},
      {src:"Trading Grid", text:"Sell-through: units sold over the last 4 reports ÷ (units sold + reported stock)."}]),
  questions:() => ash() ? ["Which items will run out first in Northfield's stores?", "Which outstanding orders should Ashby ship first?"] : ["Which items sell fastest against their stock?", "Which stores report zero stock of Ashby's items, and for how long?"],
  onSwitch:id => { S.sel[id] = S.sel[id] || OPEN; }
};
S.sel.ashby = OPEN; S.sel.northfield = OPEN;
E.tips({
  "Sales at retail":"Units sold last week × Northfield's retail price, from Northfield's store activity reports. Source · EDI 852",
  "Sell-through":"Units sold over the last 4 weekly reports ÷ (units sold + reported stock). Ashby's healthy band is 40% to 80%. Source · EDI 852",
  "Rate of sale":"Units sold per store per week, valued at Northfield's retail price. Source · EDI 852",
  "Weeks of supply":"Reported stock ÷ average weekly sales over the last 4 reports. Source · EDI 852",
  "Stores at zero stock":"Stores whose latest report shows no stock of the item while it sold at least 1 unit a week before. Source · EDI 852",
  "Reported stock":"Stock on hand the store reported at the end of the week. Not proof of what is on the shelf. Source · EDI 852",
  "Fill rate":"Cases on Ashby's ship notices ÷ cases ordered, on orders with a ship notice, measured by DC. Source · EDI 850, 856",
  "Short-shipped":"Cases ordered but not on the ship notice, valued at Northfield's order price. Source · EDI 850, 856",
  "Still to ship":"Northfield's DC orders with no ship notice yet, at the order price. Source · EDI 850",
  "Stock above 12 weeks":"Reported stock beyond 12 weeks of supply at the current rate of sale, at retail. Ashby's overstock rule.",
  "Order to receipt":"Median days from Northfield's purchase order to its first receiving advice. Source · EDI 850, 861",
  "Acknowledged":"Cases Ashby accepted on its order acknowledgment. Source · EDI 855",
  "Received":"Cases on Northfield's receiving advice. Source · EDI 861",
  "Ordered":"Cases on Northfield's purchase orders. Source · EDI 850",
  "Stores selling":"Stores with at least one sale of the item that week, out of Northfield's 40. Source · EDI 852",
  "DC supply":"How Ashby's DC orders for this item shipped: cases short and cases ordered but not yet shipped. Source · EDI 850, 856",
  "Store activity":"What the store sold, reported in stock and received each week. Source · EDI 852"
});
E.start();
setTimeout(() => { const r = document.querySelector('#list [aria-current="true"]'); if (r) r.scrollIntoView({block:"nearest"}); }, 0);
})();
