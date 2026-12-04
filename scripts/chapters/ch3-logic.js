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
const WEEK0 = Date.parse("2026-10-26T12:00:00Z"), DAYN = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
/* No dates on screen: a day name this week, then "Next week", "In 2 weeks"; overdue reads Overdue. */
const when = iso => { const t = Date.parse(iso + "T12:00:00Z"), w = Math.floor((t - WEEK0) / (7 * 864e5)); return t < Date.parse(D.T) - 864e5 ? "Overdue" : w <= 0 ? DAYN[new Date(t).getUTCDay()] : w === 1 ? "Next week" : `In ${w} weeks`; };
const days = v => v == null ? "Not calculated" : v.toFixed(1) + " days";
const NEXT = "https://tg-retail-demo-mcp.onrender.com/p/p28";
/* Period switch (2 December 2026): This quarter, Previous quarter (29 March to 27 June), Compare, All trading. Store sales,
   sell-through, fill rate, short-shipped and sales after restock follow the period; stock, stores at zero stock and orders
   still to ship are the current position. Compare marks rates only (rate of sale, sell-through, fill rate). */
const PERIODS = [["q", "This quarter"], ["prev", "Previous quarter"], ["cmp", "Compare"], ["all", "All trading"]];
const V = {per:"q"};
const cmp = () => V.per === "cmp";
const P = () => V.per === "cmp" || V.per === "hol" ? "q" : V.per;
const HOLP = ["hol", "Holiday peak"]; /* Northfield only: opens the Holiday peak view on current figures */
const pctP = v => v == null ? "No previous quarter" : v.toFixed(1) + "%";
function mark(cur, prev){ if (cur == null || prev == null) return ""; const d = cur - prev; return Math.abs(d) < 0.5 ? "Same" : d > 0 ? "Better" : "Worse"; }
const cmpLine = (cur, prev, f) => `${f(cur)} · previous ${prev == null ? "none" : f(prev)}${mark(cur, prev) ? " · " + mark(cur, prev) : ""}`.replace("previous none", "no previous quarter");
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

const SIDES = [{id:"northfield", person:"Jordan Ellis", company:"Northfield Retailer", label:"Store sales and replenishment", aviator:"northfield"},
  {id:"ashby", person:"Priya Raman", company:"Ashby Supplier", label:"Store sales and replenishment", aviator:"ashby"}];
E.init({docTitle:"Store sales and replenishment", start:2 * 1440 + 600, days:["Mon","Tue","Wed","Thu","Fri","Sat","Sun"], sides:SIDES});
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

const DCX = () => P() === "q" ? DC : D.DCP[P()];
const SPX = sku => P() === "q" ? null : D.SP[P()].items[sku];
const salesP = () => P() === "q" ? salesNow : D.SP[P()].dollars;
const perLine = () => ({q:"Last week", prev:"Average week · previous quarter", all:"Average week · all trading"})[P()];
const AF = () => D.AFTER[P()];
function tiles(){
  const t = [["Sales at retail", M(salesP()), "", "sec:items", cmp() ? `Last week · previous quarter's average week ${M(D.SP.prev.dollars)}` : P() === "q" ? `Last week · ${sgn(ROS.chg)} on the week before` : perLine()]];
  const dc = DCX();
  if (ash()) t.push(["Fill rate", pct(dc.all.fill), "", "sec:dc", cmp() ? `Previous quarter ${pctP(D.DCP.prev.all.fill)}${mark(DC.all.fill, D.DCP.prev.all.fill) ? " · " + mark(DC.all.fill, D.DCP.prev.all.fill) : ""}` : "Cases received against ordered · DC 2 and DC 4"], ["Still to ship", M(OU.v), "", "sec:outs", `${n0(OU.n)} orders · ${n0(OU.cases)} cases`]);
  else t.push(["Sell-through", pct(ST.st_all), "", "sec:health", "Last 4 weeks · Ashby's band 40% to 80%"]);
  t.push(["Sales after restock", M(AF().v), "", "sec:after", cmp() ? `${n0(AF().n)} restocks · previous quarter ${M(D.AFTER.prev.v)}` : `${n0(AF().n)} restocks after zero stock · at retail`]);
  if (!ash()) t.push(["Stock above 12 weeks", M(ST.over_v), "", "sec:over", `At retail · ${n0(ST.over_n)} store items`]);
  return t;
}
/* 3 December 2026 (owner): the heading covers all 40 stores, then where to act. One takeaway per side:
   Northfield, add stock where items sell out; Ashby, ship what is selling out first. */
const ZERO = () => LOW.filter(x => x.state === "Zero stock");
function title(){
  const w = `Ashby's items sold ${M0(salesNow)} across ${n0(ROS.stores)} ${ash() ? "Northfield " : ""}stores last week`;
  if (ash()) return `${w}; ${n0(ZERO().length)} store items are at zero stock and ${M0(OU.v)} of DC orders is still to ship`;
  return `${w}; ${n0(ZERO().length)} store items are at zero stock`;
}

/* ---------- list ---------- */
const runOut = x => x.zero_reports === 1 ? "1 week" : x.zero_reports + " weeks";
const status = x => x.state === "Zero stock" ? `No stock for ${runOut(x)}${x.before != null ? ` · sold ${n0(Math.round(x.before))} a week before it ran out` : ""}` : `${days(x.dos)} of supply · sells ${n0(Math.round(x.rate))} a week`;
const lowLine = status;
function groups(){
  const views = [{id:"sec:items", title:"Sales and stock by item", line:`${WORST.name} first · zero stock in ${n0(WORST.zero)} stores`}].concat(ash() ? [{id:"sec:outs", title:"Still to ship", line:`${M(OU.v)} · ${n0(OU.n)} orders`}] : []).concat([
    {id:"sec:dc", title:"Replenishment by DC", line:`Fill rate ${pct(DCX().all.fill)} · ${n0(DCX().all.short)} cases short`},
    {id:"sec:health", title:"Stock health", line:`${n0(ST.bands["Below 40%"])} store items below 40% sell-through`},
    {id:"sec:over", title:"Stock above 12 weeks", line:`${M(ST.over_v)} at retail · ${n0(ST.over_n)} store items`},
    {id:"sec:after", title:"Sales after restock", line:`${M(AF().v)} · ${n0(AF().n)} restocks after zero stock`}].concat(ash() ? [] : [
    {id:"sec:peak", title:"Holiday peak", line:`Last year's holiday weeks against today's stock · ${esc(D.HOL.rows[0].name.toLowerCase())} first`}]).concat([
    {id:"sec:new", title:"New items", line:"Bowl set and tablecloth against their categories"}]));
  return [{label:"", rows:views.map(r => ({...r, text:r.title + " " + r.line}))},
    {label:"Zero stock by item", count:ZG().length, rows:ZG().map(g => ({id:"zi:" + g.sku, title:g.item,
      text:`${g.item} ${g.rows.map(x => "Store " + x.store).join(" ")}`, line:`Zero stock in ${n0(g.rows.length)} ${g.rows.length === 1 ? "store" : "stores"} · ${g.rows.map(x => x.store).join(", ")}`,
      chip:g.rows.some(x => x.zero_reports > 1) ? [runOut(g.rows.reduce((a, x) => x.zero_reports > a.zero_reports ? x : a)) + " at zero", "amber"] : null}))}];
}

/* Store items at zero stock grouped by item, most stores first (3 December 2026). */
const ZG = () => { const m = {}; LOW.forEach(x => { (m[x.sku] = m[x.sku] || {sku:x.sku, item:x.item, cat:x.cat, rows:[]}).rows.push(x); });
  return Object.values(m).sort((a, b) => b.rows.length - a.rows.length || Math.max(...b.rows.map(x => x.zero_reports)) - Math.max(...a.rows.map(x => x.zero_reports))); };

/* ---------- records ---------- */
const td = (v, r) => `<td${r ? ' class="num"' : ""}>${v}</td>`;
/* Numeric headers sit over their numbers (3 December 2026): a header takes the num class when its column's first cell has it. */
const alignHeads = html => { const t = document.createElement("template"); t.innerHTML = html;
  t.content.querySelectorAll("table").forEach(tb => { const r = tb.querySelector("tbody tr"); if (!r) return;
    const c = [...r.children]; tb.querySelectorAll("thead th").forEach((th, k) => { if (c[k] && c[k].classList.contains("num")) th.classList.add("num"); }); });
  return t.innerHTML; };
const tbl = (key, head, rows, n) => alignHeads(E.cap(key, head, rows, n));
(() => { const st = document.createElement("style"); st.textContent = `table.ow th.num{text-align:right}
.wkt{margin:var(--space-3) 0 var(--space-2);color:var(--text-heading);font-weight:var(--ui-fw-medium)}
.wkr{display:grid;grid-template-columns:1fr 1fr;gap:var(--space-4);margin-bottom:var(--space-3)}
.wkc{margin:0;padding:var(--space-3);border:1px solid var(--border-default);border-radius:var(--radius-md, 8px)}
.wkc figcaption{display:flex;justify-content:space-between;align-items:baseline;font-size:var(--ui-fs-small);color:var(--text-muted)}
.wkc figcaption b{color:var(--text-heading);font-size:var(--ui-fs-body)}
.wkb{display:flex;align-items:flex-end;gap:2px;height:72px;margin-top:var(--space-2)}
.wkcol{flex:1;height:100%;display:flex;align-items:flex-end;cursor:default}
.wkcol i{display:block;width:100%;background:var(--color-primary);opacity:.45;border-radius:4px 4px 0 0}
.wkcol i.on{opacity:1}.wkcol:hover i{opacity:.8}
.wkx{display:flex;gap:2px;margin-top:var(--space-1);font-size:var(--ui-fs-small);color:var(--text-muted)}.wkx span{flex:1;white-space:nowrap}.wkx span:last-child{text-align:right}`; document.head.appendChild(st); })();
const bar = (label, v, max, sub) => `<div class="stg"><div class="stl"><b>${esc(label)}</b><span>${sub}</span></div><div class="stb"><i style="width:${max ? Math.max(2, 100 * v / max) : 0}%"></i></div></div>`;
const DOS_RULE = `Days of supply: reported stock ÷ the store's average weekly sales over its last 4 reports × 7. Low stock: under ${D.low_days} days. Only store items selling at least 1 unit a week are listed.`;

function lowRec(x){
  const id = `${x.store}-${x.sku}`, is114 = id === "114-ASH-BWL-4";
  const W = D.weeks, lab = W.map((w, k) => k === W.length - 1 ? "Last week" : W.length - 1 - k === 1 ? "1 week earlier" : `${W.length - 1 - k} weeks earlier`);
  const keep = W.map((w, k) => x.trend[k] != null); /* only the weeks the store reported the item (3 December 2026) */
  const tr = `<table class="ow"><thead><tr><th>Week</th>${lab.filter((l, k) => keep[k]).map(l => `<th class="num">${esc(l)}</th>`).join("")}</tr></thead><tbody>`
    + [["Sold", 0], ["Reported stock", 1], ["Received", 2]].map(([n, k]) => `<tr>${td(n)}${x.trend.filter((t, j) => keep[j]).map(t => td(t[k] == null ? "0" : n0(t[k]), 1)).join("")}</tr>`).join("") + `</tbody></table>`;
  const it = DC.item_all[x.sku];
  const dc = !it ? "No DC orders this quarter" : it.short ? `${n0(it.short)} cases received short · fill rate ${pct(it.fill)} · ${n0(it.pending)} cases ordered, not yet shipped` : `Orders shipped in full · ${n0(it.pending)} cases ordered, not yet shipped`;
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

/* Weekly sales at retail and store items at zero stock, last 5 reports: two single-series panels on one row, never a
   dual axis; each column carries its value on hover and the latest is labelled (3 December 2026). */
function weekly(){
  const wk = D.WK || [], n = wk.length; if (!n) return "";
  const lab = k => k === n - 1 ? "Last week" : `${n - 1 - k} wk earlier`;
  const panel = (name, vals, fmt, max) => `<figure class="wkc" aria-label="${esc(name)} by week"><figcaption><span>${esc(name)}</span><b>${fmt(vals[n - 1])}</b></figcaption><div class="wkb">`
    + vals.map((v, k) => `<div class="wkcol" title="${esc(lab(k))} · ${fmt(v)}"><i style="height:${max ? Math.max(v ? 4 : 0, 100 * v / max) : 0}%"${k === n - 1 ? ' class="on"' : ""}></i></div>`).join("")
    + `</div><div class="wkx">${vals.map((v, k) => `<span>${k === 0 || k === n - 1 ? esc(lab(k)) : ""}</span>`).join("")}</div></figure>`;
  const d = wk.map(w => w.dollars), z = wk.map(w => w.zero), up = d[0] ? 100 * (d[n - 1] - d[0]) / d[0] : 0;
  return `<p class="wkt">Sales up ${up.toFixed(0)}% in ${n} weeks while store items at zero stock rose from ${n0(z[0])} to ${n0(z[n - 1])}.</p><div class="wkr">`
    + panel("Sales at retail", d, M0, Math.max(...d)) + panel("Store items at zero stock", z, n0, Math.max(10, ...z)) + `</div>`;
}
function record(id){
  id = id || "";
  if (id.startsWith("zi:")) { const g = ZG().find(r => "zi:" + r.sku === id); if (!g) return {title:"", body:""};
    const it = DC.item_all[g.sku], one = ITEMS.find(i => i.sku === g.sku) || {};
    const dc = !it ? "No DC orders this quarter" : it.short ? `${n0(it.short)} cases received short · ${n0(it.pending)} cases ordered, not yet shipped` : `Orders shipped in full · ${n0(it.pending)} cases ordered, not yet shipped`;
    const ref = g.sku === "ASH-BWL-4" && g.rows.some(x => x.store === "114") ? REF.find(d => d.type === "861") : null;
    return {title:g.item, chip:[`Zero stock in ${n0(g.rows.length)} ${g.rows.length === 1 ? "store" : "stores"}`, "amber"], meta:`${esc(g.cat)} · last week's store activity reports · ${n0(ROS.stores)} stores`,
      body:`<div class="fr"><div class="v"><b>${n0(g.rows.length)} of ${n0(ROS.stores)} stores at zero stock</b>${one.hi ? ` · ${one.hi.wos.toFixed(1)} weeks of supply across the other stores` : ""}</div><div class="tags">${E.ev("zi-" + g.sku, g.item + " · zero stock", g.rows.flatMap(x => (x.ev || []).map(d => ["852", d[0], d[1], "Northfield Retailer", "Ashby Supplier"])), "")}</div></div>`
        + tbl("zi-" + g.sku, ["Store", "Weeks at zero stock", "Sold a week before"], g.rows.map(x => `<tr>${td("Store " + esc(x.store))}${td(n0(x.zero_reports), 1)}${td(x.before != null ? n0(Math.round(x.before)) : "Not reported", 1)}</tr>`))
        + `<span class="lab" style="margin-top:var(--space-4)">DC supply</span><div class="fr"><div class="v">${dc}</div><div class="tags">${E.ev("zdc-" + g.sku, "DC orders · " + g.item, OU.rows.filter(o => o.sku === g.sku).map(o => ["850", o.po, null, "Northfield Retailer", "Ashby Supplier"]), "No DC order for this item is open.")}</div></div>`
        + (ash() ? `<div class="fr"><div class="v"><b>Ashby stock</b> · ${stockOf(g.sku)}</div><div class="tags">${E.tag(SRC.inv)}</div></div>` : "")
        + (ref ? `<div class="fr"><div class="v">Store 114's refill received after this report · 4 cases</div><div class="tags">${E.tag("Receiving advice · EDI 861", ref.ref)}</div></div>` : "")
        + `<p class="meta" style="margin-top:var(--space-2)">${ash() ? "Ship open DC orders for this item first." : "Northfield decides every store order in its own system."}</p>`
        + E.details("d:zi-" + g.sku, src(["stores", "orders"].concat(ash() ? ["inv"] : []), DOS_RULE))}; }
  if (id.startsWith("low:")) { const x = LOW.find(r => "low:" + r.store + "-" + r.sku === id); return x ? lowRec(x) : {title:"", body:""}; }
  const k = id.replace(/^sec:/, "");
  if (k === "items") {
    const inv = REF.find(d => d.type === "810");
    const nx = ash() ? `<span class="lab" style="margin-top:var(--space-4)">Store 114's refill</span><div class="fr"><div class="v">Shipped, received and invoiced · ${inv ? M(inv.total) : ""} open on 30-day terms</div><div class="tags">${REF.map(d => E.tag(DOCN[d.type][0] + " · " + DOCN[d.type][1], d.ref)).join("")}</div></div>` : "";
    return {title:"Sales and stock by item", chip:[`${n0(ITEMS.filter(i => i.zero).length)} of ${n0(ITEMS.length)} items at zero stock in a store`, "amber"], meta:`Last week's store activity report · ${ROS.stores} stores · worst item first`,
      body:`<div class="fr"><div class="v"><b>${M(salesP())}</b> sold at retail · ${P() === "q" && !cmp() ? `last week · ${sgn(ROS.chg)} on the week before` : cmp() ? `last week · previous quarter's average week ${M(D.SP.prev.dollars)}` : perLine().toLowerCase()}</div><div class="tags">${P() === "q" ? ev852("items", "Sales and stock by item") : E.ev("items-" + P(), "Sales and stock by item", D.SP[P()].ev.map(d => [d[0], d[1], d[2], "Northfield Retailer", "Ashby Supplier"]), "")}</div></div>`
        + (P() === "q" && !cmp() ? weekly() : "")
        + tbl("items", ["Item", "Sales at retail", "Rate of sale"].concat(P() === "q" && !cmp() ? ["Change"] : []).concat(["Sell-through", "Weeks of supply", "Stores at zero stock"]), ITEMS.map(i => { const p = SPX(i.sku), pv = D.SP.prev.items[i.sku];
          const rate = cmp() ? cmpLine(i.now.d_ps, pv.d_ps, M) : M(p ? p.d_ps : i.now.d_ps), sell = cmp() ? cmpLine(i.hi.st, pv.st, pct) : pct(p ? p.st : i.hi.st);
          return `<tr>${td(esc(i.name))}${td(M(p ? p.dollars : i.now.dollars), 1)}${td(rate, 1)}${P() === "q" && !cmp() ? td(sgn(i.chg), 1) : ""}${td(sell, 1)}${td(i.hi.wos.toFixed(1), 1)}${td(n0(i.zero), 1)}</tr>`; }))
        + (P() !== "q" ? "" : `<span class="lab" style="margin-top:var(--space-4)">By category</span>` + tbl("cat", ["Category", "Items", "Sales at retail", "Per store per week", "Change"], D.cats.slice().sort((a, b) => b.dollars - a.dollars).map(c => `<tr>${td(esc(c.cat))}${td(n0(c.items), 1)}${td(M(c.dollars), 1)}${td(M(c.d_ps), 1)}${td(sgn(c.chg), 1)}</tr>`)))
        + nx + `<a class="nextch" href="${NEXT}">Next: VMI refill</a>`
        + E.details("d:items", src(["stores", "retail"], "Rate of sale: units sold last week ÷ stores carrying the item, at Northfield's retail price. Sell-through: units sold over the last 4 reports ÷ (units sold + reported stock). Weeks of supply: reported stock ÷ last week's units sold. Worst item first: most stores at zero stock, then fewest weeks of supply."))}; }
  if (k === "dc") { const X = DCX(), PV = D.DCP.prev;
    const fillC = (cur, prev) => cmp() ? cmpLine(cur, prev, pctP) : pct(cur);
    return {title:"Replenishment by DC", chip:[`${n0(X.all.short_orders)} orders received short`, X.all.short_orders ? "amber" : ""], meta:`${({q:"This quarter", prev:"Previous quarter", all:"All trading"})[P()]} · ${n0(X.all.orders)} orders into DC 2 and DC 4`,
      body:X.dcs.map(d => bar(d.dc, d.fill || 0, 100, `Fill rate ${fillC(d.fill, (PV.dcs.find(x => x.dc === d.dc) || {}).fill)} · ${n0(d.short)} cases short · ${M(d.short_v)} at cost`)).join("")
        + tbl("dcs", ["DC", "Orders", "Ordered", "Acknowledged", "Shipped", "Received", "Order to receipt"], X.dcs.map(d => `<tr>${td(esc(d.dc))}${td(n0(d.orders), 1)}${td(n0(d.ordered), 1)}${td(n0(d.accepted), 1)}${td(n0(d.shipped), 1)}${td(n0(d.received), 1)}${td(days(d.cycle), 1)}</tr>`))
        + `<span class="lab" style="margin-top:var(--space-4)">By item and DC</span>`
        + tbl("dci", ["Item", "DC", "Ordered", "Shipped", "Fill rate", "Cases short"], X.items.map(i => `<tr>${td(esc(i.name))}${td(esc(i.dc))}${td(n0(i.ordered), 1)}${td(n0(i.shipped), 1)}${td(fillC(i.fill, (PV.items.find(x => x.sku === i.sku && x.dc === i.dc) || {}).fill), 1)}${td(n0(i.short), 1)}</tr>`))
        + (X.ev_short && X.ev_short.length ? `<div class="fr"><div class="v">Orders received short</div><div class="tags">${E.ev("dc-" + P(), "Orders received short", X.ev_short.map(d => [d[0], d[1], d[2]]), "")}</div></div>` : "")
        + E.details("d:dc", src(["orders"], "Fill rate: cases on Northfield's receiving advice against cases ordered, on orders received. Order to receipt: median days from the purchase order to Northfield's first receiving advice. Northfield orders Ashby's goods into its DCs, so fill rate is measured by DC, not by store."))}; }
  if (k === "after") { const A = AF();
    return {title:"Sales after restock", chip:[`${n0(A.n)} restocks`, ""], meta:`${({q:"This quarter", prev:"Previous quarter", all:"All trading"})[P()]} · stores that reported zero stock, then received stock`,
      body:`<div class="fr"><div class="v"><b>${M(A.v)}</b> sold at retail after restock · ${n0(A.units)} units${cmp() ? ` · previous quarter ${M(D.AFTER.prev.v)} · ${n0(D.AFTER.prev.units)} units` : ""}</div><div class="tags">${E.ev("after-" + P(), "Sales after restock", [...new Map(A.rows.flatMap(r => r.ev).map(d => [d[0], d])).values()].map(d => ["852", d[0], d[1], "Northfield Retailer", "Ashby Supplier"]), "")}</div></div>`
        + (A.n ? tbl("after", ["Store", "Item", "Zero stock for", "Received", "Sold since", "At retail"], A.rows.map(r => `<tr>${td("Store " + esc(r.store))}${td(esc(r.item))}${td(r.zero_weeks === 1 ? "1 week" : n0(r.zero_weeks) + " weeks")}${td(n0(r.received), 1)}${td(n0(r.units), 1)}${td(M(r.v), 1)}</tr>`)) : `<p class="meta">No restock after zero stock in this period.</p>`)
        + E.details("d:after", src(["stores", "retail"], "Sales after restock: units a store sold in the report in which it received stock after reporting zero stock and in up to 3 reports after it, at Northfield's retail price. Read from store activity reports; not an estimate of sales the store would have made."))}; }
  if (k === "peak" && !ash()) { const H = D.HOL;
    return {title:"Holiday peak", chip:[`${n0(H.rows.filter(h => h.cover != null && h.cover < 2).length)} items under 2 holiday weeks of stock`, "amber"], meta:`Last year's ${n0(H.weeks)} holiday weeks · Northfield's store activity reports`,
      body:`<div class="fr"><div class="v">Last year's holiday sales against today's stock and supply · fewest weeks covered first</div><div class="tags">${E.ev("peak", "Last year's holiday weeks", H.ev.map(d => [d[0], d[1], d[2], "Northfield Retailer", "Ashby Supplier"]), "")}</div></div>`
        + tbl("peak", ["Item", "Holiday week last year", "Last week", "Stock in stores", "Holiday weeks covered", "Ordered, not shipped", "Shipped, not received"], H.rows.map(h => `<tr>${td(esc(h.name))}${td(n0(h.hol_u) + " units · " + M0(h.hol_v), 1)}${td(n0(h.now_u) + " units", 1)}${td(n0(h.oh), 1)}${td(h.cover == null ? "Not calculated" : h.cover.toFixed(1), 1)}${td(n0(h.ordered), 1)}${td(n0(h.transit), 1)}</tr>`))
        + E.details("d:peak", src(["stores", "orders"], "Holiday week last year: average weekly units sold across Northfield's stores in last year's holiday weeks. Holiday weeks covered: units in store stock ÷ that weekly average. Ordered, not shipped and shipped, not received: units on this quarter's DC orders. Read from actual store activity reports."))}; }
  if (k === "outs") {
    return {title:"Still to ship", chip:[`${n0(OU.n)} orders`, ""], meta:"Northfield's DC orders with no ship notice yet · by requested delivery",
      body:tbl("outs", ["Due", "DC", "Item", "Cases", "Value", "Acknowledged"], OU.rows.map(o => `<tr>${td(esc(when(o.due)))}${td(esc(o.dc))}${td(esc(o.item))}${td(n0(o.cases), 1)}${td(M(o.v), 1)}${td(o.acked ? "Yes" : "No")}</tr>`))
        + `<div class="fr"><div class="v">Orders still to ship</div><div class="tags">${E.ev("outs", "Orders still to ship", (OU.ev || []).map(d => [d[0], d[1], d[2]]), "")}</div></div>`
        + E.details("d:outs", src(["orders", "inv"], "An order is still to ship until Ashby's ship notice is sent. Value at Northfield's order price."))}; }
  if (k === "health") { const b = ST.bands;
    return {title:"Stock health", chip:[`${n0(ST.bands["Below 40%"])} below 40% sell-through`, ""], meta:"Sell-through over the last 4 reports and weeks of supply at the latest rate",
      body:`<div class="fr"><div class="v">Store items by sell-through band · last 4 store activity reports</div><div class="tags">${ev852("health", "Stock health")}</div></div>` + `<div class="days">${[["Below 40%", b["Below 40%"]], ["40% to 80%", b["40% to 80%"]], ["Above 80%", b["Above 80%"]], ["Zero stock", b["Zero stock"]]].map(x => `<div><span>${x[0]}</span><b>${n0(x[1])}</b></div>`).join("")}</div>`
        + `<span class="lab" style="margin-top:var(--space-4)">By item</span>` + tbl("hit", ["Item", "Sell-through", "Weeks of supply", "Reported stock at retail", "Stores to act on"].concat(ash() && s846 ? ["Ashby stock"] : []), ST.by_item.map(i => `<tr>${td(esc(i.name))}${td(pct(i.st), 1)}${td(i.wos.toFixed(1), 1)}${td(M(i.oh_v), 1)}${td(n0(i.low), 1)}${ash() && s846 ? td(stockOf(i.sku), 1) : ""}</tr>`))
        + E.details("d:health", src(["stores", "retail"].concat(ash() && s846 ? ["inv", "rules"] : ash() ? ["rules"] : []), "Sell-through: units sold over the last 4 reports ÷ (units sold + reported stock). Ashby's band is 40% to 80%. Weeks of supply: reported stock ÷ the 4-report average. Above 12 weeks: units beyond 12 weeks of supply, at retail. Transfer to: stores of the same item at zero stock or under 2 weeks of supply; a transfer leaves 8 weeks at the sending store. Northfield decides every transfer."))}; }
  if (k === "over") {
    return {title:"Stock above 12 weeks", chip:[`${n0(ST.over_n)} store items`, ST.over_n ? "amber" : ""], meta:"Reported stock beyond 12 weeks of supply at the latest rate · at retail",
      body:`<div class="fr"><div class="v"><b>${M(ST.over_v)}</b> at retail above 12 weeks of supply</div><div class="tags">${ev852("over", "Stock above 12 weeks")}</div></div>`
        + tbl("over", ["Store", "Item", "Weeks of supply", "Above 12 weeks at retail", "Transfer to"], ST.over.map(o => `<tr>${td("Store " + esc(o.store))}${td(esc(o.item))}${td(o.wos.toFixed(1), 1)}${td(M(o.over_v), 1)}${td(o.to.length ? o.to.map(s => "Store " + s).join(", ") : "No store short")}</tr>`))
        + E.details("d:over", src(["stores", "retail"], "Above 12 weeks: units beyond 12 weeks of supply at the 4-report average, at retail. Transfer to: stores of the same item at zero stock or under 2 weeks of supply; a transfer leaves 8 weeks at the sending store. Northfield decides every transfer."))}; }
  if (k === "new") {
    const row = (w, a, c) => `<tr>${td(esc(w))}${td(n0(a.selling) + " · " + n0(a.not) + " not selling", 1)}${td(M(a.d_ps), 1)}${td(M(c.d_ps), 1)}${td(pct(a.stocked), 1)}${td(pct(c.stocked), 1)}</tr>`;
    const wk = ["Week 1", "Week 2", "Week 3"];
    const head = ["Week in Wholesale", "Stores selling", "Rate per selling store", "Category average", "Stores with stock", "Category with stock"];
    return {title:"New items against their categories", chip:["3 weeks in stores", ""], meta:"Bowl set against tableware · tablecloth against kitchen linens · at retail",
      body:`<div class="fr"><div class="v">Weekly store activity since each item's first Wholesale delivery</div><div class="tags">${ev852("new", "New items")}</div></div><span class="lab">Stoneware bowl set of 4</span>` + tbl("nb", head, D.track.map((t, i) => row(wk[i] || t.w, t.BWL, t.Tableware)), 6)
        + `<span class="lab" style="margin-top:var(--space-4)">Linen tablecloth</span>` + tbl("nt", head, D.track.map((t, i) => row(wk[i] || t.w, t.TBC, t["Kitchen linens"])), 6)
        + E.details("d:new", src(["stores", "retail"], `Week 1 is the first store activity report after the first Wholesale delivery. Rate per selling store: units sold at retail ÷ stores with a sale. Category average: the category's established item. Stores not selling: Northfield's ${ROS.stores} stores less those with a sale.`))}; }
  return {title:"", body:""};
}

E.page = {
  head:() => ({title:title(), event:`Last week's store activity reports from ${n0(ROS.stores)} stores are in.`, goal:ash() ? "Demand is outrunning store stock: ship what's selling out first." : "Demand is outrunning store stock: add stock where items sell out.",
    figs:tiles().map(t => [t[0], t[1], t[2], t[3], t[4]]), period:{options:ash() ? PERIODS : PERIODS.concat([HOLP]), value:V.per}}),
  setPeriod:v => { V.per = v; if (v === "hol") S.sel.northfield = "sec:peak"; else if (S.sel.northfield === "sec:peak" && V.was === "hol") S.sel.northfield = OPEN; V.was = v; },
  groups, record,
  rules:() => (ash() ? [{src:"Ashby's replenishment rules", text:"More than 12 weeks of supply is overstock; a transfer leaves 8 weeks at the sending store."},
      {src:"Ashby's replenishment rules", text:"Sell-through target: 40% to 80% over 4 weeks."}] : [])
    .concat([{src:"Trading Grid", text:`Low stock: under ${D.low_days} days of supply at the store's rate of sale.`},
      {src:"Trading Grid", text:"Fill rate: cases on Northfield's receiving advice against cases ordered, measured by DC."},
      {src:"Trading Grid", text:"Sell-through: units sold over the last 4 reports ÷ (units sold + reported stock)."}]),
  questions:() => ash() ? ["Which items will run out first in Northfield's stores?", "Which outstanding orders should Ashby ship first?"] : ["Which items sell fastest against their stock?", "Which stores report zero stock of Ashby's items, and for how long?"],
  onSwitch:id => { if (id === "ashby" && V.per === "hol") V.per = "q"; S.sel[id] = S.sel[id] || OPEN; }
};
S.sel.ashby = OPEN; S.sel.northfield = OPEN;
/* #holiday-peak opens Northfield on the Holiday peak period (overview link, 3 December 2026). */
if (/^#(holiday-peak|peak)$/.test(location.hash)) { V.per = V.was = "hol"; S.sel.northfield = "sec:peak"; }
E.tips({
  "Sales at retail":"Units sold last week × Northfield's retail price, from Northfield's store activity reports. Source · EDI 852",
  "Sell-through":"Units sold over the last 4 weekly reports ÷ (units sold + reported stock). Ashby's healthy band is 40% to 80%. Source · EDI 852",
  "Rate of sale":"Units sold per store per week, valued at Northfield's retail price. Source · EDI 852",
  "Weeks of supply":"By item: reported stock ÷ units sold last week. By store: reported stock ÷ the store's average over its last 4 reports. Source · EDI 852",
  "Stores at zero stock":"Stores whose latest report shows no stock of the item while it sold at least 1 unit a week before. Source · EDI 852",
  "Reported stock":"Stock on hand the store reported at the end of the week. Not proof of what is on the shelf. Source · EDI 852",
  "Fill rate":"Cases on Northfield's receiving advice ÷ cases ordered, on orders received, measured by DC. Source · EDI 850, 861",
  "Received short":"Cases ordered but not on Northfield's receiving advice, valued at Northfield's order price. Source · EDI 850, 861",
  "Still to ship":"Northfield's DC orders with no ship notice yet, at the order price. Source · EDI 850",
  "Stock above 12 weeks":"Reported stock beyond 12 weeks of supply at the current rate of sale, at retail. Ashby's overstock rule.",
  "Order to receipt":"Median days from Northfield's purchase order to its first receiving advice. Source · EDI 850, 861",
  "Acknowledged":"Cases Ashby accepted on its order acknowledgment. Source · EDI 855",
  "Received":"Cases on Northfield's receiving advice. Source · EDI 861",
  "Ordered":"Cases on Northfield's purchase orders. Source · EDI 850",
  "Stores selling":"Stores with at least one sale of the item that week, out of Northfield's 40. Source · EDI 852",
  "DC supply":"How Ashby's DC orders for this item shipped: cases short and cases ordered but not yet shipped. Source · EDI 850, 856",
  "Store activity":"What the store sold, reported in stock and received each week. Source · EDI 852",
  "Sales after restock":"Units a store sold, at retail, in the restock report and up to 3 reports after it, following a report of zero stock. Source · EDI 852",
  "Sold since":"Units sold in the restock report and up to 3 reports after it. Source · EDI 852",
  "Zero stock for":"Consecutive weekly reports showing no stock before the restock. Source · EDI 852",
  "Holiday week last year":"Average weekly units sold across Northfield's stores in last year's holiday weeks. Source · EDI 852",
  "Holiday weeks covered":"Units in store stock ÷ last year's average holiday week. Source · EDI 852",
  "Ordered, not shipped":"Units on this quarter's DC orders with no ship notice yet. Source · EDI 850",
  "Shipped, not received":"Units on Ashby's ship notices not yet on Northfield's receiving advice. Source · EDI 856, 861",
  "Stock in stores":"Units in stock at the latest store activity report. Source · EDI 852",
  "Sales and stock by item":"Each Ashby item's sales, rate of sale, sell-through and stores at zero stock, worst item first. Source · EDI 852",
  "Replenishment by DC":"Cases Northfield's DCs ordered, received and still awaited from Ashby, by DC. Source · EDI 850, 855, 856, 861",
  "Stock health":"Store items grouped by sell-through over the last 4 weekly reports. Source · EDI 852",
  "Holiday peak":"Last year's holiday weeks against today's store stock and DC supply, by item. Northfield only. Source · EDI 852, 850, 856",
  "New items":"The bowl set and tablecloth against their category's established item since their first Wholesale delivery. Source · EDI 852",
  "Stores to act on":"Store items at zero stock or under the low-stock threshold, longest first. Source · EDI 852",
  "By category":"Sales at retail by Northfield category for Ashby's items. Source · EDI 852",
  "By item":"Sell-through and weeks of supply for each Ashby item. Source · EDI 852",
  "Item":"Ashby's item as Northfield's stores report it. Source · EDI 852",
  "Change":"Sales at retail last week against the week before. Source · EDI 852",
  "Category":"Northfield's merchandise category for the item. Source · Northfield's item list",
  "Items":"Ashby items in the category. Source · Northfield's item list",
  "Per store per week":"Sales at retail per store per week in the category. Source · EDI 852",
  "Store":"Northfield store number from the store activity report. Source · EDI 852",
  "Due":"Northfield's requested delivery day for the order. Source · EDI 850",
  "DC":"The Northfield distribution centre the order ships to. Source · EDI 850",
  "Cases":"Cases ordered. Source · EDI 850",
  "Value":"Order value at Northfield's order price. Source · EDI 850",
  "Above 12 weeks at retail":"Retail value of the units beyond 12 weeks of supply. Source · EDI 852",
  "Transfer to":"Stores of the same item at zero stock or under 2 weeks of supply. Northfield decides every transfer. Source · EDI 852",
  "Reported stock at retail":"Reported store stock valued at Northfield's retail price. Source · EDI 852",
  "Week in Wholesale":"Weeks since the item's first Wholesale delivery to stores. Source · EDI 852",
  "Rate per selling store":"Units sold at retail ÷ stores with a sale that week. Source · EDI 852",
  "Category average":"The same rate for the category's established item. Source · EDI 852",
  "Stores with stock":"Share of Northfield's stores reporting stock of the item. Source · EDI 852",
  "Category with stock":"The same share for the category's established item. Source · EDI 852",
  "At retail":"Units sold since the restock, at Northfield's retail price. Source · EDI 852",
  "Orders":"Northfield's DC orders in the period. Source · EDI 850",
  "Shipped":"Cases on Ashby's ship notices. Source · EDI 856",
  "Last week":"The latest weekly store activity report. Source · EDI 852",
  "Week":"Each weekly store activity report, latest on the right. Source · EDI 852",
  "weeks earlier":"An earlier weekly store activity report. Source · EDI 852",
  "week earlier":"The weekly store activity report before last week's. Source · EDI 852",
  "Ashby stock":"Cases available at Ashby's warehouses on its latest inventory advice. Source · EDI 846",
  "Stoneware bowl set of 4":"Ashby's item ASH-BWL-4, new to Northfield's stores this quarter. Source · Northfield's item list",
  "Linen tablecloth":"Ashby's item ASH-TBC-1, new to Northfield's stores this quarter. Source · Northfield's item list"
});
E.start();
setTimeout(() => { const r = document.querySelector('#list [aria-current="true"]'); if (r) r.scrollIntoView({block:"nearest"}); }, 0);
})();
