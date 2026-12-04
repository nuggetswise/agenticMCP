/* Chapter 2 · See the relationship. Trading view (P22): one read-only module with tabs (continuation prompt, 2 December 2026).
   Northfield: Purchase order visibility (Money in Motion's retailer view folded in), Supplier scorecard, Inbound order risk.
   Ashby, for Northfield only: Order to cash, Retailer scorecard. Values from the demo world at Monday 26 October 08:07 ET by
   ch2-gen.py. Period switch: This quarter, Previous quarter (closed history, 29 March to 27 June), Compare, All trading;
   Compare marks rates only. Every figure opens its evidence, credited to Trading Grid · Insights; deduction and hold
   figures carry Trading Grid · Intelligence as their source. */
(function(){
"use strict";
const {$, esc} = E, S = E.S;
const D = CH2;
const M = E.money, n0 = E.int;
const pct = v => v == null ? "No previous quarter" : v.toFixed(1) + "%";
const PERIODS = [["q", "This quarter"], ["prev", "Previous quarter"], ["cmp", "Compare"], ["all", "All trading"]];
const V = {per:"q", tab:{northfield:"pov", ashby:"o2c"}};
const P = () => V.per === "cmp" ? "q" : V.per;
const cmp = () => V.per === "cmp";
const perName = () => ({q:"This quarter", prev:"Previous quarter", cmp:"This quarter", all:"All trading"})[V.per];
const perPhrase = () => ({q:"this quarter", prev:"in the previous quarter", cmp:"this quarter", all:"across all trading"})[V.per];
const NEXT = "https://tg-retail-demo-mcp.onrender.com/p/p9";
E.EVNOW = D.T;
const SRC = {
  orders:"Purchase orders, acknowledgments, ship notices, receiving advice, invoices and remittances · EDI 850, 855, 856, 861, 810, 820",
  partners:"Partner master data",
  intel:"Source · Trading Grid · Intelligence"};
const src = (k, extra) => `<div style="display:flex;flex-wrap:wrap;align-items:baseline;gap:var(--space-1) var(--space-3)"><span class="lab" style="margin:0">Source</span>${[].concat(k).map(x => E.tag(SRC[x].replace(/^Source · /, ""))).join("")}</div>${extra ? `<p style="margin:var(--space-2) 0 0">${extra}</p>` : ""}`;

const SIDES = [{id:"northfield", person:"Jordan Ellis", company:"Northfield Retailer", label:"Trading view", aviator:"northfield"},
  {id:"ashby", person:"Priya Raman", company:"Ashby Supplier", label:"Trading view", aviator:"ashby"}];
E.init({docTitle:"Trading view", start:8 * 60 + 7, days:["Mon","Tue","Wed","Thu","Fri","Sat","Sun"], sides:SIDES});
E.W = {docs:{}};
$("#sort").hidden = true;
S.hist.push({t:8 * 60 + 7, text:"Store activity report read · 40 stores · week to Saturday", roles:"Rule · Trading Grid · Trading Grid", sides:"northfield,ashby"});

/* Evidence arrives compacted (EVX: parties P, documents D, lists K of indexes into D) and expands to the same rows. */
const EV = D.EV || (x => Object.fromEntries(Object.entries(x.K).map(([k, ix]) => [k, ix.map(i => { const r = x.D[i]; return [r[0], r[1], r[2], x.P[r[3]], x.P[r[4]]]; })])))(D.EVX);
const NF = D.NF, ASH = D.ASH;
const nf = () => S.side === "northfield";
const tab = () => V.tab[S.side];
const nextLink = () => `<a class="nextch" href="${NEXT}">Next: Store sales and replenishment</a>`;
const MIN = 3; /* fewer received orders than this are too few to rate */
const big = v => v >= 1e6 ? "$" + (v / 1e6).toFixed(1) + "M" : M(v);
const day = iso => ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][new Date(iso + "T12:00:00Z").getUTCDay()];
/* No dates on screen (2 December 2026): a day name this week (Monday 26 to Sunday 1 November), then "Next week", "In 2 weeks". */
const WEEK0 = Date.parse("2026-10-26T12:00:00Z");
const when = iso => { const w = Math.floor((Date.parse(iso + "T12:00:00Z") - WEEK0) / (7 * 864e5)); return w <= 0 ? day(iso) : w === 1 ? "Next week" : `In ${w} weeks`; };
const byWhen = rows => { const o = []; rows.forEach(c => { const k = when(c[0]), x = o.find(y => y[0] === k); if (x) { x[1] += c[1]; x[2] += c[2]; } else o.push([k, c[1], c[2]]); }); return o; };
const plural = (n, one, many) => `${n0(n)} ${n === 1 ? one : many}`;
/* A supplier row opens the documents behind it: the view's evidence, narrowed to that supplier (2 December 2026). */
const evSup = (key, evKey, name) => E.ev(key + "-" + name, name, (EV[evKey] || []).filter(r => r[3] === name || r[4] === name), "");

/* ---------- period figures ---------- */
const card = p => NF.card[p || P()];
const share = (a, b) => b ? 100 * a / b : null;
/* A period with no application advice on record has no held share to compare: No previous quarter, never 0.0% (2 December 2026). */
const rates = p => { const t = card(p).tot; return {otif:t.otif, fill:t.fill, held:t.held_n ? share(t.held_n, t.inv_n) : null, ded:share(t.ded_v, t.inv_v)}; };
const A = p => ASH.per[p || P()];
const aRates = p => { const a = A(p), i = ASH.inv[p || P()]; return {fill:a.fill, otif:a.otif, held:a.held_n ? share(a.held_n, i.n) : null, ded:share(a.ded, i.v)}; };
/* Compare marks rates only: higher is better for service, lower is better for held and deducted shares. */
function mark(cur, prev, higher){
  if (cur == null || prev == null) return "";
  /* service rates: within half a point is Same; held and deducted shares are small, so within 0.05 points */
  const d = cur - prev; if (Math.abs(d) < (higher ? 0.5 : 0.05)) return "Same";
  return (d > 0) === higher ? "Better" : "Worse";
}
const markTone = m => m === "Worse" ? "warn" : "";
/* a rate cell: value, then in Compare the previous value and its mark */
function rateCell(cur, prev, higher){
  if (!cmp()) return pct(cur);
  const m = mark(cur, prev, higher);
  return `${pct(cur)} <span class="meta">· ${prev == null ? "No previous quarter" : "previous " + prev.toFixed(1) + "%"}${m ? " · " + m : ""}</span>`;
}
function rateLine(base, cur, prev, higher){
  if (!cmp()) return base;
  const m = mark(cur, prev, higher);
  return `${prev == null ? "No previous quarter" : "Previous " + prev.toFixed(1) + "%"}${m ? " · " + m : ""}`;
}
const moneyLine = (base, prevV) => cmp() ? `Previous quarter ${M(prevV)}` : base;

/* ---------- tabs ---------- */
const TABS = {
  northfield:[["pov", "Purchase order visibility"], ["card", "Supplier scorecard"], ["risk", "Inbound order risk"]],
  ashby:[["o2c", "Order to cash"], ["rsc", "Retailer scorecard"]]};
/* 3 December 2026 (owner decision): a supplier benchmarks its own measures across every retailer it trades with. Northfield's row
   is the demo world; the other two retailers are illustrative rows on this page only, not in the demo world. */
const OTHER_RETAILERS = {
  q:   [{n:"Alder & Main", fill:97.8, otif:93.4, target:97, basis:"Order lines, 2-day window", ded:1240}, {n:"Brightwater Home", fill:99.1, otif:96.2, target:95, basis:"Cases, appointment date", ded:0}],
  prev:[{n:"Alder & Main", fill:98.1, otif:95.0, target:97, basis:"Order lines, 2-day window", ded:860}, {n:"Brightwater Home", fill:98.6, otif:94.8, target:95, basis:"Cases, appointment date", ded:310}],
  all: [{n:"Alder & Main", fill:97.9, otif:94.3, target:97, basis:"Order lines, 2-day window", ded:2100}, {n:"Brightwater Home", fill:98.8, otif:95.5, target:95, basis:"Cases, appointment date", ded:310}]};
const retailerRows = () => { const a = A(), p = V.per === "cmp" ? "q" : V.per;
  return [{n:"Northfield Retailer", fill:a.fill, otif:a.otif, target:NF.target, basis:"Cases, receiving advice", ded:a.ded || 0, own:true}, ...OTHER_RETAILERS[p]]; };
const FIRST = {pov:"money", card:"svc", risk:"noack", o2c:"cash", rsc:"perf"};
document.head.insertAdjacentHTML("beforeend", `<style>
.tabs{display:flex;gap:var(--space-1);margin:0 auto 0 var(--space-5);align-self:flex-end}
.tabs button{background:none;border:0;border-bottom:2px solid transparent;padding:var(--space-1) var(--space-3);font:inherit;font-size:var(--ui-fs-body);color:var(--text-muted);cursor:pointer;margin-bottom:-1px}
.tabs button[aria-selected="true"]{color:var(--text-heading);border-bottom-color:var(--brand-primary);font-weight:var(--ui-fw-semibold)}
.tabs button:focus-visible{outline:2px solid var(--focus-ring, var(--brand-primary));outline-offset:2px}
.fig.warn em{color:var(--text-heading)}
</style>`);
$("#title").insertAdjacentHTML("afterend", `<div class="tabs" role="tablist" id="tabs" aria-label="Trading view"></div>`);
function renderTabs(){
  $("#tabs").innerHTML = TABS[S.side].map(t => `<button type="button" role="tab" data-tab="${t[0]}" aria-selected="${tab() === t[0]}" tabindex="${tab() === t[0] ? 0 : -1}">${esc(t[1])}</button>`).join("");
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-tab]"); if (!b) return;
  e.stopPropagation(); setTab(b.dataset.tab, true);
}, true);
$("#tabs").addEventListener("keydown", e => {
  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
  const ids = TABS[S.side].map(t => t[0]); let i = ids.indexOf(tab());
  i = (i + (e.key === "ArrowRight" ? 1 : ids.length - 1)) % ids.length; setTab(ids[i], true); e.preventDefault();
});
function setTab(id, focus){
  V.tab[S.side] = id; S.sel[S.side] = "sec:" + FIRST[id]; E.render(); $("#rbody").scrollTop = 0;
  if (focus) { const b = document.querySelector(`[data-tab="${id}"]`); if (b) b.focus(); }
  E.say(TABS[S.side].find(t => t[0] === id)[1]);
}
const baseHead = E.renderHead;
/* Top bar names the Data Platform module each tab shows, in the deck's terms (3 December 2026) */
const MODULE = {pov:"Inbound visibility for retailers", risk:"Inbound visibility for retailers", card:"Supplier performance", rsc:"Supplier performance", o2c:"One order-to-cash view"};
const markMod = () => { const m = document.querySelector(".mark .mod"); if (m) m.textContent = " · " + MODULE[tab()]; };
E.renderHead = () => { baseHead(); renderTabs(); markMod(); };

/* ---------- Northfield figures ---------- */
const dueV = NF.due.reduce((a, x) => a + x.v, 0);
const riskV = NF.risk.noasn.reduce((a, x) => a + x.v, 0);
/* Inbound order risk (3 December 2026): orders due this week with no acknowledgment, a shortfall or no ship notice */
const sumV = (L, f) => L.reduce((a, x) => a + (f ? x[f] : x.v), 0);
const ackV = sumV(NF.risk.noack), shortV = sumV(NF.risk.short), stockV = sumV(NF.risk.stock);
const atRisk = (() => { const m = {}; NF.risk.noack.forEach(x => m[x.po] = x.v); NF.risk.noasn.forEach(x => m[x.po] = x.v); NF.risk.short.forEach(x => m[x.po] = x.ov); return Object.values(m); })();
const shortOrders = new Set(NF.risk.short.map(x => x.po)).size;
const svcRows = p => card(p).sup.filter(s => s.otif != null && s.orders >= MIN);
const watch = () => svcRows().filter(s => s.otif < NF.target).sort((a, b) => a.otif - b.otif);
const prevSup = id => (card("prev").sup.find(s => s.n === id) || null);
/* ---------- Ashby figures ---------- */
const cashV = ASH.cash.reduce((a, x) => a + x[2], 0), cashN = ASH.cash.reduce((a, x) => a + x[1], 0);
const PER_LO = {q:"2026-09-27T04:00:00.000Z", prev:"2026-03-29T04:00:00.000Z", all:"2026-01-01T00:00:00.000Z"}, PER_HI = {prev:"2026-06-28T04:00:00.000Z"};
const holds = () => ASH.holds.filter(h => h.at > PER_LO[P()] && (!PER_HI[P()] || h.at <= PER_HI[P()]));
const heldNow = () => ASH.holds.filter(h => h.open);

/* ---------- problem line per tab ---------- */
function problem(){
  const r = rates(), w = watch();
  return ({
    pov:`${M(NF.open_v)} is open across ${n0(NF.suppliers.length)} suppliers; ${M(dueV)} falls due this week.`,
    card:`On time, in full is ${pct(r.otif)} against a ${NF.target}% target; ${w.length} of ${svcRows().length} rated suppliers are below it.`,
    risk:`${n0(atRisk.length)} of ${n0(NF.risk.due_n)} orders due this week, worth ${M(atRisk.reduce((a, v) => a + v, 0))}, have no acknowledgment, a shortfall or no ship notice.`,
    o2c:`${M(cashV)} of Ashby's Northfield invoices is unpaid; ${M(heldNow().reduce((a, h) => a + h.v, 0))} is still held${A().paid_short ? ` and ${M(A().paid_short)} was paid short ${perPhrase()}` : ""}.`,
    rsc:`On time, in full is below target at ${retailerRows().filter(r => r.otif != null && r.otif < r.target).length} of ${retailerRows().length} retailers ${perPhrase()}; Northfield: ${pct(A().otif)} against ${NF.target}%.`})[tab()];
}

/* ---------- sections and tiles ---------- */
function sections(){
  const r = rates(), a = A();
  return ({
    pov:[
      {id:"money", t:"Open value by stage", line:`${M(NF.open_v)} across ${n0(NF.open_n)} orders`},
      {id:"due", t:"Due this week", line:`${M(dueV)} · ${n0(NF.due.length)} invoices`},
      {id:"transit", t:"Coming in by delivery date", line:`${M(NF.transit_v)} in transit · ${n0(NF.transit_n)} orders`}],
    card:[
      {id:"svc", t:"Suppliers below target", line:`${watch().length} of ${svcRows().length} below the ${NF.target}% target`},
      {id:"held", t:"Invoices held", line:card().tot.held_n ? `${M(card().tot.held_v)} · ${n0(card().tot.held_n)} invoices` : "None " + perPhrase()},
      {id:"ded", t:"Deductions taken", line:card().tot.ded_n ? `${M(card().tot.ded_v)} · ${n0(card().tot.ded_n)} deductions` : "None " + perPhrase()}],
    risk:[
      {id:"noack", t:"No order acknowledgment", line:`${M(ackV)} · ${plural(NF.risk.noack.length, "order", "orders")}`},
      {id:"short", t:"Acknowledged or shipped short", line:NF.risk.short.length ? `${M(shortV)} short · ${plural(shortOrders, "order", "orders")}` : "None this week"},
      {id:"noasn", t:"Due with no ship notice", line:`${M(riskV)} · ${n0(NF.risk.noasn.length)} orders`},
      {id:"chg", t:"Order change not acknowledged", line:NF.risk.chg.length ? plural(NF.risk.chg.length, "order", "orders") + " · still to deliver" : "None open"},
      {id:"stock", t:"Supplier stock short", line:NF.risk.stock.length ? `${M(stockV)} short · ${plural(NF.risk.stock.length, "item", "items")}` : "None this week"},
      {id:"carrier", t:"Carrier delivery exceptions", line:NF.risk.carrier.length ? `${n0(NF.risk.carrier.length)} open` : "None open"},
      {id:"collect", t:"Collect pickup", line:"Unavailable · collect freight not yet started"}],
    o2c:[
      {id:"cash", t:"Cash coming in", line:`${M(cashV)} · ${n0(cashN)} invoices unpaid`},
      {id:"aopen", t:"Open orders", line:`${M(ASH.open.v)} · ${plural(ASH.open.n, "order", "orders")}`},
      {id:"held", t:"Invoices held", line:a.held ? `${M(a.held)} · ${n0(a.held_n)} invoices${heldNow().length ? ` · ${n0(heldNow().length)} still held` : ""}` : "None " + perPhrase()},
      {id:"short", t:"Paid short", line:a.paid_short ? `${M(a.paid_short)} · ${n0(a.paid_short_n)} invoices` : "None " + perPhrase()}],
    rsc:[
      {id:"perf", t:"Fill rate and on time, in full", line:`Fill rate ${pct(a.fill)} · on time, in full ${pct(a.otif)}`},
      {id:"ded", t:"Deductions taken", line:a.ded ? `${M(a.ded)} · ${n0(a.ded_n)} deductions` : "None " + perPhrase()}]})[tab()];
}
function tiles(){
  const r = rates(), rp = rates("prev"), a = A(), ar = aRates(), ap = aRates("prev"), t = card().tot, tp = card("prev").tot;
  return ({
    pov:[
      ["Open orders", M(NF.open_v), "", "money", `${n0(NF.open_n)} orders · ${n0(NF.suppliers.length)} suppliers`],
      ["Due this week", M(dueV), "", "due", `${n0(NF.due.length)} invoices`],
      ["In transit", M(NF.transit_v), "", "transit", `${n0(NF.transit_n)} orders`]],
    card:[
      ["On time, in full", pct(r.otif), r.otif < NF.target ? "warn" : "", "svc", cmp() ? rateLine("", r.otif, rp.otif, true) + ` · fill rate ${pct(r.fill)}` : `${r.otif < NF.target ? "Below" : "On"} the ${NF.target}% target · fill rate ${pct(r.fill)}`],
      ["Invoices held", M(t.held_v), "", "held", cmp() ? rateLine("", r.held, rp.held, false) + ` · ${M(tp.held_v)}` : `${n0(t.held_n)} of ${n0(t.inv_n)} invoices`],
      ["Deductions taken", M(t.ded_v), "", "ded", cmp() ? rateLine("", r.ded, rp.ded, false) + ` · ${M(tp.ded_v)}` : `${n0(t.ded_n)} deductions · ${perName().toLowerCase()}`]],
    risk:[
      ["No order acknowledgment", M(ackV), ackV ? "warn" : "", "noack", `${plural(NF.risk.noack.length, "order", "orders")} · this week`],
      ["Short of the order", M(shortV), "", "short", `${plural(shortOrders, "order", "orders")} · acknowledged or shipped short`],
      ["Due with no ship notice", M(riskV), riskV ? "warn" : "", "noasn", `${n0(NF.risk.noasn.length)} orders · this week`],
      ["Supplier stock short", M(stockV), "", "stock", NF.risk.stock.length ? `${plural(NF.risk.stock.reduce((a, x) => a + x.cs, 0), "case", "cases")} below open orders` : "None this week"]],
    o2c:[
      ["Cash coming in", M(cashV), "", "cash", `${n0(cashN)} unpaid invoices`],
      ["Open orders", M(ASH.open.v), "", "aopen", plural(ASH.open.n, "order", "orders")],
      ["Invoices held", M(a.held || 0), "", "held", cmp() ? rateLine("", ar.held, ap.held, false) + ` · ${M(A("prev").held || 0)}` : `${n0(a.held_n)} invoices · ${perName().toLowerCase()}${V.per === "q" && heldNow().length ? ` · ${M(heldNow().reduce((x, h) => x + h.v, 0))} still held` : ""}`],
      ["Paid short", M(a.paid_short || 0), "", "short", moneyLine(`${n0(a.paid_short_n)} invoices · ${perName().toLowerCase()}`, A("prev").paid_short || 0)]],
    rsc:[
      ["On time, in full", pct(a.otif), a.otif < NF.target ? "warn" : "", "perf", cmp() ? rateLine("", ar.otif, ap.otif, true) + ` · fill rate ${pct(a.fill)}` : `${a.otif < NF.target ? "Below" : "On"} Northfield's ${NF.target}% target · fill rate ${pct(a.fill)}`],
      ["Deductions taken", M(a.ded || 0), "", "ded", cmp() ? rateLine("", ar.ded, ap.ded, false) + ` · ${M(A("prev").ded || 0)}` : `${n0(a.ded_n)} deductions · ${perName().toLowerCase()}`]]})[tab()];
}

/* ---------- records ---------- */
const bar = (label, n, v, max, sub) => `<div class="stg"><div class="stl"><b>${esc(label)}</b><span>${n0(n)} orders · ${M(v)}</span></div><div class="stb"><i style="width:${max ? Math.max(2, 100 * v / max) : 0}%"></i></div>${sub ? `<div class="sts">${sub}</div>` : ""}</div>`;
const tbl = (key, head, rows) => E.cap(key, head, rows);
const td = (v, r) => `<td${r ? ' class="num"' : ""}>${v}</td>`;
/* every figure here is built from documents, so an empty list means no records in the period: no Evidence control */
const ev = (key, title, note) => (EV[key] || []).length ? `<div class="tags" style="margin:var(--space-2) 0">${E.ev(key, title, EV[key], note)}</div>` : "";
const evp = (k, title, note) => ev(k + ":" + P(), title, note);
const cmpNote = () => "";
function record(id){
  const k = (id || "").replace(/^sec:/, "");
  const tb = tab();
  /* Northfield · Purchase order visibility */
  if (tb === "pov" && k === "money") { const mx = Math.max(...NF.stages.map(s => s.v));
    return {title:"Open value by stage", chip:["Current position", ""], meta:`Northfield · ${n0(NF.suppliers.length)} suppliers · as of Monday 08:07`,
      body:NF.stages.map(s => bar(s.s, s.n, s.v, mx, s.s === "Acknowledged" && NF.unfilled ? `${M(NF.unfilled)} unfilled at acknowledgment` : "")).join("")
        + ev("money", "Open orders", "The latest document Trading Grid carried for each open order.")
        + `<span class="lab" style="margin-top:var(--space-4)">Suppliers by open value</span>` + tbl("sup", ["Supplier", "Open orders", "Open value", "Evidence"], NF.suppliers.map(s => `<tr>${td(esc(s.n))}${td(n0(s.open), 1)}${td(M(s.v), 1)}${td(evSup("sup", "money", s.n))}</tr>`))
        + E.details("d:money", src(["orders", "partners"], "Paid orders leave the view. A stage is the latest document Trading Grid carried for the order."))}; }
  if (tb === "pov" && k === "due") { const days = {}; NF.due.forEach(x => { days[x.due] = (days[x.due] || 0) + x.v; });
    return {title:"Due this week", chip:[`${n0(NF.due.length)} invoices`, ""], meta:"Northfield accounts payable schedules each payment in its own system",
      body:`<div class="days">${Object.entries(days).map(([d, v]) => `<div><span>${esc(d)}</span><b>${M(v)}</b></div>`).join("")}</div>`
        + tbl("due", ["Supplier", "Amount", "Due"], NF.due.map(x => `<tr>${td(esc(x.sup))}${td(M(x.v), 1)}${td(esc(x.due))}</tr>`))
        + ev("due", "Due this week") + E.details("d:due", src("orders", "Due date: invoice date plus the supplier's payment terms."))}; }
  if (tb === "pov" && k === "transit") return {title:"Coming in by delivery date", chip:[`${n0(NF.transit_n)} orders in transit`, ""], meta:"Shipped, not yet received · by requested delivery day",
      body:tbl("tr", ["Requested delivery", "Orders", "Value"], byWhen(NF.coming).map(c => `<tr>${td(esc(c[0]))}${td(n0(c[1]), 1)}${td(M(c[2]), 1)}</tr>`))
        + ev("transit", "In transit") + nextTab("card", "Supplier scorecard") + E.details("d:tr", src("orders", "In transit: a ship notice and no receiving advice yet."))};
  /* Northfield · Supplier scorecard */
  if (tb === "card" && k === "svc") { const w = watch();
    const row = s => { const p = prevSup(s.n);
      return `<tr>${td(esc(s.n))}${td(rateCell(s.otif, p && p.otif, true), 1)}${td(rateCell(s.fill, p && p.fill, true), 1)}${td(M(s.held_v), 1)}${td(M(s.ded_v), 1)}${td(n0(s.orders), 1)}</tr>`; };
    const head = ["Supplier", "On time, in full", "Fill rate", "Invoices held", "Deductions taken", "Orders received"];
    /* Each watchlist supplier opens the receiving advice behind its rates (2 December 2026). */
    const wrow = s => row(s).replace(/<\/tr>$/, td(E.ev("w-" + P() + "-" + s.n, s.n, (EV["svc:" + P()] || []).filter(r => r[4] === s.n || r[3] === s.n), "")) + "</tr>");
    return {title:"Suppliers below target", chip:[w.length ? `${w.length} below target` : "All on target", w.length ? "amber" : ""], meta:`On time, in full against Northfield's ${NF.target}% target · ${perName().toLowerCase()}`,
      body:cmpNote() + (w.length ? `<span class="lab">Watchlist · below ${NF.target}%</span>` + tbl("w", head.concat(["Evidence"]), w.map(wrow)) : "")
        + `<span class="lab" style="margin-top:var(--space-4)">All rated suppliers</span>` + tbl("r", head.concat(["Evidence"]), svcRows().slice().sort((a, b) => b.otif - a.otif).map(wrow))
        + evp("svc", "On time, in full")
        + E.details("d:svc", src(["orders", "partners"], "On time: received on or before the requested delivery date. In full: cases received cover cases ordered. Target from Northfield's supplier guide. Suppliers with fewer than 3 orders received are not rated."))}; }
  if (tb === "card" && k === "held") { const rows = card().sup.filter(s => s.held_n).sort((a, b) => b.held_v - a.held_v);
    return {title:"Invoices held", chip:[perName(), ""], meta:"Supplier invoices Northfield rejected or held for a mismatch",
      body:cmpNote() + `<div class="fr"><div class="v"><b>${M(card().tot.held_v)}</b> · ${n0(card().tot.held_n)} of ${n0(card().tot.inv_n)} invoices ${perPhrase()}${cmp() ? ` · share held ${rateCell(rates().held, rates("prev").held, false)}` : ""}</div><div class="tags">${E.tag(SRC.intel)}</div></div>`
        + (rows.length ? tbl("nh", ["Supplier", "Invoices held", "Held value", "Evidence"], rows.map(s => `<tr>${td(esc(s.n))}${td(n0(s.held_n), 1)}${td(M(s.held_v), 1)}${td(evSup("nh-" + P(), "held:" + P(), s.n))}</tr>`)) : "")
        + evp("held", "Invoices held") + E.details("d:nh", src(["intel", "orders"], "Built from Northfield's application advice on each invoice. A rejected invoice is held whole; a held part is the value the advice states."))}; }
  if (tb === "card" && k === "ded") { const rows = card().sup.filter(s => s.ded_n).sort((a, b) => b.ded_v - a.ded_v);
    return {title:"Deductions taken", chip:[perName(), ""], meta:"Taken by Northfield on its remittances",
      body:cmpNote() + `<div class="fr"><div class="v"><b>${M(card().tot.ded_v)}</b> · ${n0(card().tot.ded_n)} deductions ${perPhrase()}${cmp() ? ` · share of invoiced ${rateCell(rates().ded, rates("prev").ded, false)}` : ""}</div><div class="tags">${E.tag(SRC.intel)}</div></div>`
        + (rows.length ? tbl("nd", ["Supplier", "Deductions", "Amount", "Evidence"], rows.map(s => `<tr>${td(esc(s.n))}${td(n0(s.ded_n), 1)}${td(M(s.ded_v), 1)}${td(evSup("nd-" + P(), "ded:" + P(), s.n))}</tr>`)) : "")
        + evp("ded", "Deductions taken") + nextTab("risk", "Inbound order risk") + E.details("d:nd", src(["intel"], "Causes, disputes and repayments are worked in Trading Grid · Intelligence."))}; }
  /* Northfield · Inbound order risk */
  const bySup = L => { const by = {}; L.forEach(x => { by[x.sup] = by[x.sup] || [0, 0]; by[x.sup][0]++; by[x.sup][1] += x.v; });
    return `<div class="days">${Object.entries(by).sort((a, b) => b[1][1] - a[1][1]).map(([s, v]) => `<div><span>${esc(s)} · ${plural(v[0], "order", "orders")}</span><b>${M(v[1])}</b></div>`).join("")}</div>`; };
  if (tb === "risk" && k === "noack") return {title:"No order acknowledgment", chip:[plural(NF.risk.noack.length, "order", "orders"), NF.risk.noack.length ? "amber" : ""], meta:"Requested delivery this week · the supplier has not acknowledged the purchase order",
      body:bySup(NF.risk.noack)
        + tbl("nk", ["Supplier", "Value", "Requested delivery", "Ship to", "Evidence"], NF.risk.noack.map(x => `<tr>${td(esc(x.sup))}${td(M(x.v), 1)}${td(esc(day(x.req)))}${td(esc(x.to))}${td(E.ev("nk-" + x.po, "PO " + x.po.slice(3), (EV.noack || []).filter(r => r[1] === x.po), ""))}</tr>`))
        + ev("noack", "No order acknowledgment", "Each order's purchase order. No order acknowledgment has arrived for any of them.")
        + `<p class="meta">Until the supplier acknowledges, Northfield cannot see which items, quantities or dates it has confirmed.</p>`
        + E.details("d:nk", src("orders", "Due: requested delivery date falls this week. No acknowledgment: Trading Grid has carried no order acknowledgment for the order."))};
  if (tb === "risk" && k === "short") return {title:"Acknowledged or shipped short", chip:[`${M(shortV)} short`, ""], meta:"Orders due this week where the supplier confirmed or shipped fewer cases than ordered",
      body:tbl("sh", ["Supplier", "Short on", "Cases short", "Value short", "Requested delivery", "Evidence"], NF.risk.short.map(x => `<tr>${td(esc(x.sup))}${td(x.k === "ack" ? "Order acknowledgment" : "Ship notice")}${td(n0(x.cs), 1)}${td(M(x.v), 1)}${td(esc(day(x.req)))}${td(E.ev("sh-" + x.po + x.k, "PO " + x.po.slice(3), EV["sh:" + x.po + x.k] || [], ""))}</tr>`))
        + ev("short", "Acknowledged or shipped short")
        + E.details("d:sh", src("orders", "Acknowledged short: cases the supplier did not accept on its order acknowledgment. Shipped short: cases ordered and not on any ship notice so far. Value at Northfield's order price."))};
  if (tb === "risk" && k === "chg") return {title:"Order change not acknowledged", chip:[NF.risk.chg.length ? plural(NF.risk.chg.length, "order", "orders") : "None open", NF.risk.chg.length ? "amber" : ""], meta:"Orders still to deliver where Northfield sent an order change and the supplier has not acknowledged it",
      body:(NF.risk.chg.length ? tbl("cg", ["Supplier", "Change", "Value before", "Value now", "Requested delivery", "Evidence"], NF.risk.chg.map(x => `<tr>${td(esc(x.sup))}${td(esc(x.what))}${td(M(x.v), 1)}${td(M(x.now), 1)}${td(esc(day(x.req)))}${td(E.ev("cg-" + x.po, "PO " + x.po.slice(3), (EV.chg || []).filter(r => r[1].indexOf(x.po) === 0), ""))}</tr>`)) : `<div class="fr"><div class="v"><b>None open</b> · every order change has a change acknowledgment</div></div>`)
        + `<p class="meta">Without a change acknowledgment the supplier may still ship to the order as first sent.</p>`
        + E.details("d:cg", src("orders", "Order change: Northfield's order change (EDI 860). Change acknowledgment: the supplier's reply (EDI 865)."))};
  if (tb === "risk" && k === "stock") return {title:"Supplier stock short", chip:[NF.risk.stock.length ? `${M(stockV)} short` : "None this week", ""], meta:"Suppliers' latest inventory advice against their open orders due this week with no ship notice",
      body:(NF.risk.stock.length ? tbl("st", ["Item", "Supplier", "Open cases", "Available", "Cases short", "Value short"], NF.risk.stock.map(x => `<tr>${td(esc(x.item))}${td(esc(x.sup))}${td(n0(x.open), 1)}${td(n0(x.avail), 1)}${td(n0(x.cs), 1)}${td(M(x.v), 1)}</tr>`)) : `<div class="fr"><div class="v"><b>None this week</b> · advised stock covers every open order due</div></div>`)
        + (NF.risk.stock.length ? `<div class="fr"><div class="v">${NF.risk.stock.map(x => `${esc(x.item)} · on ${plural(x.n, "order", "orders")} due this week`).join(" · ")}</div></div>` : "")
        + ev("stock", "Supplier stock short", "The supplier's inventory advice for each warehouse it reports.")
        + E.details("d:st", src("orders", "Available: cases on the supplier's latest inventory advice (EDI 846), summed across its warehouses. Open cases: cases on its orders due this week with no ship notice yet. Only suppliers that send inventory advice are checked."))};
  if (tb === "risk" && k === "noasn") { const by = {}; NF.risk.noasn.forEach(x => { by[x.sup] = by[x.sup] || [0, 0]; by[x.sup][0]++; by[x.sup][1] += x.v; });
    return {title:"Due with no ship notice", chip:[`${n0(NF.risk.noasn.length)} orders`, "amber"], meta:"Requested delivery this week · no ship notice from the supplier yet",
      body:`<div class="days">${Object.entries(by).sort((a, b) => b[1][1] - a[1][1]).map(([s, v]) => `<div><span>${esc(s)} · ${plural(v[0], "order", "orders")}</span><b>${M(v[1])}</b></div>`).join("")}</div>`
        + tbl("na", ["Supplier", "Value", "Requested delivery", "Ship to", "Evidence"], NF.risk.noasn.map(x => `<tr>${td(esc(x.sup))}${td(M(x.v), 1)}${td(esc(day(x.req)))}${td(esc(x.to))}${td(E.ev("na-" + x.po, "PO " + x.po.slice(3), (EV.risk || []).filter(r => r[1] === x.po), ""))}</tr>`))
        + ev("risk", "Due with no ship notice", "Each order's purchase order. No ship notice has arrived for any of them.")
        + `<p class="meta">Receiving and buying re-plan in Northfield's own systems; the supplier sends the ship notice from its own.</p>`
        + E.details("d:na", src("orders", "Due: requested delivery date falls this week. No ship notice: Trading Grid has carried no ship notice for the order."))}; }
  if (tb === "risk" && k === "carrier") return {title:"Carrier delivery exceptions", chip:[NF.risk.carrier.length ? `${n0(NF.risk.carrier.length)} open` : "None open", ""], meta:"Delivery receipts from Northfield's carrier that report damage or shortage",
      body:(NF.risk.carrier.length ? tbl("ce", ["Supplier", "Exception"], NF.risk.carrier.map(x => `<tr>${td(esc(x.sup || ""))}${td(esc(x.ex))}</tr>`)) : `<div class="fr"><div class="v"><b>None open</b> · every delivery receipt so far reports no exception</div></div>`)
        + E.details("d:ce", src("orders", "Delivery receipts: shipment status from Northfield's carrier · EDI 214."))};
  if (tb === "risk" && k === "collect") return {title:"Collect pickup", chip:["Unavailable", ""], meta:"Loads Northfield's carrier collects from the supplier",
      body:`<div class="fr"><div class="v"><b>Unavailable</b> · collect freight has not started, so no pickup can be missed yet</div></div>` + nextLink()
        + E.details("d:co", src("orders", "Collect pickup: a missed pickup on a collect-freight load, from its routing request and instructions (EDI 753, 754) and the carrier's shipment status (EDI 214). Collect freight starts on in December."))};
  /* Ashby · Order to cash */
  if (tb === "o2c" && k === "cash") return {title:"Cash coming in", chip:[`${n0(cashN)} invoices`, ""], meta:"Unpaid Ashby invoices to Northfield, by due date",
      body:tbl("cash", ["Due", "Invoices", "Amount"], byWhen(ASH.cash).map(c => `<tr>${td(esc(c[0]))}${td(n0(c[1]), 1)}${td(M(c[2]), 1)}</tr>`))
        + ev("cash", "Cash coming in") + E.details("d:cash", src("orders", "Due date: invoice date plus Northfield's 30-day terms."))};
  if (tb === "o2c" && k === "aopen") { const mx = Math.max(...ASH.open.stages.map(s => s.v));
    return {title:"Open orders", chip:["Current position", ""], meta:"Ashby's Northfield orders not yet paid, by stage",
      body:ASH.open.stages.map(s => bar(s.s, s.n, s.v, mx)).join("") + ev("aopen", "Open orders", "The latest document Trading Grid carried for each open order.")
        + E.details("d:ao", src("orders", "A stage is the latest document Trading Grid carried for the order; paid orders leave the view."))}; }
  if (tb === "o2c" && k === "held") { const h = holds();
    return {title:"Invoices held", chip:[heldNow().length ? `${n0(heldNow().length)} still held` : perName(), heldNow().length ? "amber" : ""], meta:"Ashby invoices Northfield rejected or held for a mismatch",
      body:cmpNote() + `<div class="fr"><div class="v"><b>${M(A().held || 0)}</b> · ${n0(A().held_n)} invoices ${perPhrase()}${cmp() ? ` · share held ${rateCell(aRates().held, aRates("prev").held, false)}` : ""}</div><div class="tags">${E.tag(SRC.intel)}</div></div>`
        + (h.length ? tbl("held", ["Cause", "Held value", "State"], h.map(x => `<tr>${td(esc(String(x.cause || "").replace("line amounts", "order item amounts")))}${td(M(x.v), 1)}${td(x.open ? "Held" : "Corrected and resent")}</tr>`)) : "")
        + evp("aheld", "Invoices held") + E.details("d:held", src(["intel", "orders"], "Built from Northfield's application advice on each invoice. Held until Ashby's corrected invoice arrives."))}; }
  if (tb === "o2c" && k === "short") return {title:"Paid short", chip:[perName(), ""], meta:"Remittances that paid less than the invoice",
      body:cmpNote() + `<div class="fr"><div class="v"><b>${M(A().paid_short || 0)}</b> · ${n0(A().paid_short_n)} invoices ${perPhrase()}${cmp() ? ` · previous quarter ${M(A("prev").paid_short || 0)}` : ""}</div></div>`
        + ((A().ps_rows || []).length ? tbl("ashort-rows", ["Cause", "Invoiced", "Paid short", "Case"], A().ps_rows.map(x => `<tr>${td(esc(x.cause))}${td(M(x.inv), 1)}${td(M(x.short), 1)}${td(esc(x.state))}</tr>`)) : "")
        + evp("ashort", "Paid short") + nextTab("rsc", "Retailer scorecard") + E.details("d:short", src(["orders", "intel"], "Each gap traces to a deduction case in Trading Grid · Intelligence."))};
  /* Ashby · Retailer scorecard */
  if (tb === "rsc" && k === "perf") { const a = A(), ar = aRates(), ap = aRates("prev");
    return {title:"Fill rate and on time, in full", chip:[perName(), ""], meta:"Ashby's own measures, by retailer, against each retailer's target",
      body:cmpNote() + `<div class="fr"><div class="v"><b>Fill rate ${rateCell(ar.fill, ap.fill, true)}</b> · ${n0(a.cases_s)} of ${n0(a.cases_o)} cases received by Northfield</div></div><div class="fr"><div class="v"><b>On time, in full ${rateCell(ar.otif, ap.otif, true)}</b> · ${n0(a.otif_n)} orders received by Northfield · target ${NF.target}%</div></div>`
        + tbl("aperf-ret", ["Retailer", "Fill rate", "On time, in full", "Retailer's target", "Measured on", "Deductions taken"], retailerRows().map(r => `<tr>${td(esc(r.n))}${td(pct(r.fill), 1)}${td(r.otif != null && r.otif < r.target ? `<b>${pct(r.otif)}</b>` : pct(r.otif), 1)}${td(r.target + "%", 1)}${td(esc(r.basis))}${td(M(r.ded), 1)}</tr>`))
        + evp("aperf", "Fill rate and on time, in full") + nextLink()
        + E.details("d:perf", src("orders", "Fill rate: cases on Ashby's ship notices against cases ordered. On time, in full: from Northfield's receiving advice."))}; }
  if (tb === "rsc" && k === "ded") return {title:"Deductions taken", chip:[perName(), ""], meta:"Taken by Northfield on its remittances",
      body:cmpNote() + `<div class="fr"><div class="v"><b>${M(A().ded || 0)}</b> · ${n0(A().ded_n)} deductions ${perPhrase()}${cmp() ? ` · share of invoiced ${rateCell(aRates().ded, aRates("prev").ded, false)}` : ""}</div><div class="tags">${E.tag(SRC.intel)}</div></div>`
        + evp("aded", "Deductions taken") + E.details("d:ded", src(["intel"], "Causes, disputes and repayments are worked in Trading Grid · Intelligence."))};
  return {title:"", body:""};
}
function nextTab(id, label){ return `<p style="margin-top:var(--space-4)"><button class="lnk" type="button" data-tab="${id}">Next: ${esc(label)}</button></p>`; }

/* ---------- tooltips, X12 glossary included ---------- */
const GLOSS = {"850":"Purchase order: items, price and delivery date ordered.","855":"Order acknowledgment: each order item confirmed, changed or rejected.",
  "856":"Ship notice: what shipped and how, before it arrives.","861":"Receiving advice: what actually arrived.","810":"Invoice: the bill for what shipped.",
  "820":"Remittance: what was paid, and any amount taken off.","824":"Application advice: a document rejected or flagged with errors.","846":"Inventory report: stock on hand by location.",
  "852":"Store activity report: units sold and on hand by store.","753":"Routing request: asks how to ship a collect-freight load.","754":"Routing instructions: carrier and pickup for that load.",
  "214":"Shipment status: pickup, transit and delivery events.","997":"Technical acknowledgment: received and readable, not accepted."};
E.tips({
  "Open orders":"Value of purchase orders not yet paid, at the stage of the latest document Trading Grid carried. Source · EDI 850 to 820",
  "Open value by stage":"Each open order sits at the stage of its latest document: ordered, acknowledged, shipped, received or invoiced. Source · Trading Grid · Insights",
  "Due this week":"Invoices whose due date (invoice date plus payment terms) falls this week. Source · EDI 810",
  "In transit":"Orders with a ship notice and no receiving advice yet. Source · EDI 856, 861",
  "Requested delivery":"The delivery date on the purchase order. Source · EDI 850",
  "On time, in full":"Orders received on or before the requested delivery date with every case ordered. Target from Northfield's supplier guide. Source · EDI 850, 861",
  "Fill rate":"Cases on Northfield's receiving advice ÷ cases ordered, on orders received in the period. Both companies see the same figure. Source · EDI 850, 861",
  "Cash coming in":"Ashby's unpaid Northfield invoices, by due date. Source · EDI 810",
  "Deductions taken":"Amounts Northfield deducted on its remittances. Source · Trading Grid · Intelligence",
  "Paid short":"Remittances that paid less than the invoice. Source · EDI 820",
  "Invoices held":"Invoices Northfield rejected or held with an application advice. Source · Trading Grid · Intelligence",
  "Suppliers by open value":"Each supplier's open orders and their value. Source · EDI 850",
  "Watchlist":"Suppliers with at least 3 orders received whose on time, in full rate is below target.",
  "All rated suppliers":"Suppliers with at least 3 orders received in the period.",
  "Orders received":"Orders with receiving advice in the period. Source · EDI 861",
  "Due with no ship notice":"Orders whose requested delivery falls this week with no ship notice carried yet. Source · EDI 850, 856",
  "No order acknowledgment":"Orders due this week with no order acknowledgment from the supplier. Source · EDI 850, 855",
  "Acknowledged or shipped short":"Orders due this week confirmed or shipped with fewer cases than ordered. Source · EDI 855, 856",
  "Short of the order":"Value of cases the supplier did not confirm or has not shipped, on orders due this week. Source · EDI 855, 856",
  "Order change not acknowledged":"Orders still to deliver with an order change the supplier has not acknowledged. Source · EDI 860, 865",
  "Supplier stock short":"Cases a supplier's inventory advice shows below its open orders due this week. Source · EDI 846, 850",
  "Short on":"The document that showed fewer cases than ordered. Source · EDI 855, 856",
  "Cases short":"Cases ordered minus cases confirmed, shipped or available. Source · EDI 850, 855, 856, 846",
  "Value short":"Cases short at Northfield's order price. Source · EDI 850",
  "Change":"What Northfield's order change did. Source · EDI 860",
  "Value before":"Order value before the change. Source · EDI 850",
  "Value now":"Order value after the change. Source · EDI 860",
  "Open cases":"Cases on the supplier's orders due this week with no ship notice yet. Source · EDI 850, 856",
  "Available":"Cases available on the supplier's latest inventory advice. Source · EDI 846",
  "Item":"The supplier's item on the order. Source · EDI 850",
  "Ship to":"The Northfield location on the purchase order. Source · EDI 850",
  "Held value":"The value the application advice holds. Source · Trading Grid · Intelligence",
  "Ordered":"Open orders whose latest document is Northfield's purchase order. Source · EDI 850",
  "Acknowledged":"Open orders the supplier acknowledged, not yet shipped. Source · EDI 855",
  "Shipped":"Open orders with a ship notice and no receiving advice yet. Source · EDI 856",
  "Received":"Open orders received at Northfield, not yet invoiced. Source · EDI 861",
  "Invoiced":"Open orders invoiced and not yet paid. Source · EDI 810",
  "Unfilled at acknowledgment":"Value of cases the supplier did not accept on its order acknowledgment. Source · EDI 855",
  "Coming in by delivery date":"Orders in transit, grouped by the requested delivery day. Source · EDI 850, 856",
  "Carrier delivery exceptions":"Delivery events with an exception on Northfield's carrier's shipment status. Source · EDI 214",
  "Collect pickup":"Missed collect-freight pickups from routing instructions and shipment status. Source · EDI 754, 214",
  "Order":"The purchase order. Source · EDI 850",
  "Supplier":"The trading partner on the order. Source · partner master data",
  "Amount":"Invoice value at the supplier's invoice. Source · EDI 810",
  "Due":"Invoice date plus payment terms. Source · EDI 810",
  "Value":"Order value at Northfield's order price. Source · EDI 850",
  "Open value":"Value of the supplier's open orders. Source · EDI 850",
  "Invoices":"Invoices due in the period shown. Source · EDI 810",
  "Deductions":"Deductions Northfield took on its remittances. Source · Trading Grid · Intelligence",
  "Evidence":"The documents behind the row, as Trading Grid carried them. Source · Trading Grid · Insights",
  "Orders":"Purchase orders counted in the row. Source · EDI 850",
  "Suppliers below target":"Rated suppliers whose on time, in full rate is below Northfield's target. Source · EDI 850, 861",
  "Cause":"Why Northfield held the invoice, from its application advice. Source · Trading Grid · Intelligence",
  "State":"Held until a corrected invoice follows. Source · EDI 810, 824",
  "Open orders by stage":"Each open order sits at the stage of its latest document. Source · EDI 850, 855, 856, 861, 810",
  "Retailer scorecard":"Ashby's fill rate and on time, in full against Northfield's target. Source · EDI 850, 861"
});
/* glossary on the interface column of every evidence drawer */
new MutationObserver(() => {
  document.querySelectorAll("#dbody .evt td:nth-child(3)").forEach(c => {
    if (c.dataset.g) return; c.dataset.g = "1"; const m = c.textContent.match(/EDI (\d{3})/); if (!m || !GLOSS[m[1]]) return;
    const s = document.createElement("span"); s.className = "tipd"; s.dataset.tip = GLOSS[m[1]]; s.setAttribute("aria-description", GLOSS[m[1]]); s.tabIndex = 0; s.textContent = c.textContent; c.textContent = ""; c.appendChild(s);
  });
}).observe(document.body, {childList:true, subtree:true});

E.page = {
  head:() => ({title:"Trading view", event:"This morning's receiving advices and invoices arrived.", goal:problem(),
    figs:tiles().map(t => [t[0], t[1], t[2], "sec:" + t[3], t[4]]), period:{options:PERIODS, value:V.per}}),
  setPeriod:v => { V.per = v; },
  groups:() => [{label:"", count:"", rows:sections().map(x => ({id:"sec:" + x.id, title:x.t, text:x.t + " " + x.line, line:x.line}))}],
  record,
  rules:() => [{src:"Trading Grid", text:"A stage is the latest document Trading Grid carried for the order; paid orders leave the view."},
    {src:"Northfield guide", text:`On time, in full target: ${NF.target}% of orders.`},
    {src:"Trading Grid", text:"Fill rate: cases on Northfield's receiving advice against cases ordered, on orders received in the period."},
    {src:"Trading Grid", text:"Flag an order due this week with no ship notice."}],
  questions:() => nf() ? ["Which suppliers are below the on-time, in-full target, and why?", "What falls due this week, and from which suppliers?"] : ["Why did Northfield pay Ashby short this quarter?", "Which invoices has Northfield held, and why?"],
  onSwitch:id => { S.sel[id] = S.sel[id] || "sec:" + FIRST[V.tab[id]]; }
};
S.sel.northfield = "sec:money"; S.sel.ashby = "sec:cash";
/* #inbound-order-risk opens Northfield on the Inbound order risk tab (overview link, 3 December 2026). */
if (/^#(inbound-order-risk|risk)$/.test(location.hash)) { V.tab.northfield = "risk"; S.sel.northfield = "sec:" + FIRST.risk; }
E.start();
})();
