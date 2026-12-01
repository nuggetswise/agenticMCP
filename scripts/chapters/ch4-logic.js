
/* P27 Early cash on a clean invoice. Values from the shared demo world (repo branch step4-bucket4, Kanmon agreement KN-1) at
   P27's moment, Wednesday 25 November 2026 09:00 ET: Ashby's unpaid Northfield invoices, each read against Northfield's
   receiving advice and application advice; Northfield's later remittances (820) for the payment days and amounts.
   Clean: Northfield's receiving advice covers every order item in full, no application advice rejects the invoice, not held.
   Kanmon terms (decided 24 November): 100% advance; fee 1.5% per 30 days, prorated by day until Northfield's payment;
   repaid from that payment. Day 0 is Wednesday 25 November; days count to the payment day. */
(function(){
"use strict";
const {esc, money, $} = E, S = E.S, n0 = E.int;
const D = window.P27D, C = D.C, N = D.N, NEXT = "https://tg-retail-demo-mcp.onrender.com/p/p7", MAXD = Math.max(...C.map(r => r.dd)), BY = Object.fromEntries([...C, ...N].map(r => [r.n, r]));
const DAYS = ["Wed","Thu","Fri","Sat","Sun","Mon","Tue"];
E.init({docTitle:"Early Cash", start:9 * 60, days:DAYS, sides:[{id:"ashby", person:"Priya Raman", company:"Ashby Supplier", label:"Receivables", aviator:"ashby"}]});
document.head.insertAdjacentHTML("beforeend", `<style id="p27-style">.p27box{margin-top:var(--space-3);background:var(--surface-subtle);border-radius:var(--radius-md);padding:var(--space-3)}.p27box.amber{background:var(--ot-warn-tint)}.p27box .th{display:flex;align-items:center;justify-content:space-between;gap:var(--space-2)}.p27box .tt{font-size:var(--ui-fs-card-title);font-weight:var(--ui-fw-semibold);color:var(--text-heading)}.p27box table.ow th{background:transparent}.p27box .reason{margin:var(--space-2) 0 0}.bulk .lnk{margin-left:var(--space-2)}#rech:focus:not(:focus-visible){outline:none}</style>`);
const fee = (v, d) => Math.round(v * 0.015 * Math.max(0, d) / 30 * 100) / 100;
const sum = (rows, f) => Math.round(rows.reduce((t, r) => t + f(r), 0) * 100) / 100;
S.picked = new Set();
const picked = () => C.filter(r => S.picked.has(r.n));
let FUND = null, PAID = false;
const funded = () => FUND ? FUND.rows : [];

/* ---------- documents (readable form) ---------- */
const W = E.W = {docs:{}};
function docs(r){
  W.docs["810-" + r.n] = {name:"Invoice", ref:r.n, iface:"EDI 810", from:"Ashby Supplier", to:"Northfield Retailer", kv:[["Value", money(r.v)], ["Order items", String(r.it)], ["Cases", n0(r.cs)], ["Payment terms", "30 days from the invoice"], ["Sent", `${r.age} days before this check`]]};
  W.docs["861-" + r.n] = {name:"Receiving advice", ref:"PO " + r.po, iface:"EDI 861", from:"Northfield Retailer", to:"Ashby Supplier", kv:[["Received", r.why ? r.why : "Every order item in full"]]};
  if (r.pd != null) W.docs["820-" + r.n] = {name:"Remittance", ref:"Invoice " + r.n, iface:"EDI 820", from:"Northfield Retailer", to:"Ashby Supplier", kv:[["Paid", money(r.pv)], ["Paid on", `Day ${r.pd} after funding`]]};
}
[...C, ...N].forEach(docs);
W.docs.kanmon = {name:"Advance confirmation", ref:"", iface:"Kanmon · API", from:"Kanmon", to:"Trading Grid", kv:[]};

/* ---------- history ---------- */
E.hist(9 * 60, `Clean-invoice check · ${C.length} clean, ${N.length} not`, "Rule · Trading Grid · Intelligence", "");

/* ---------- views ---------- */
const st = r => r.why ? ["Not clean", "red"] : PAID && FUND && FUND.set.has(r.n) ? (r.pd == null ? ["Not paid", "amber"] : r.pv < r.v - 0.004 ? ["Short-paid", "amber"] : ["Repaid to Kanmon", "brand"]) : FUND && FUND.set.has(r.n) ? ["Funded", "brand"] : ["Clean", ""];
const LAST = () => Math.max(...funded().filter(r => r.pd != null).map(r => r.pd), 0);
const dueNow = r => PAID && FUND && FUND.set.has(r.n) ? (r.pd != null ? `paid day ${r.pd}` : `overdue ${LAST() - r.dd} days`) : due(r.dd);
const items = k => `${k} order ${k === 1 ? "item" : "items"}`;
const due = d => d === 1 ? "due tomorrow" : `due in ${d} days`;
function rowSub(r){ if (r.why) return r.why; const s = st(r)[0];
  if (s === "Repaid to Kanmon") return `Repaid · fee ${money(fee(r.v, r.pd))}`;
  if (s === "Funded") return `Advanced ${money(r.v)} · fee ${money(fee(r.v, r.dd))} if paid when due`;
  if (s === "Not paid") return "Northfield has not paid · advance open, fee still running";
  if (s === "Short-paid") return `Northfield paid ${money(r.pv)} · ${money(r.v - r.pv)} still owed to Kanmon`;
  return `Received in full · fee ${money(fee(r.v, r.dd))} if funded`; }

function reqRec(){
  const P = picked(), pv = sum(P, r => r.v), pf = sum(P, r => fee(r.v, r.dd));
  if (!FUND) {
    const facts = E.facts("Funding request", [
      {v:`<b>Selected</b> · ${P.length} of ${C.length} clean invoices · ${money(pv)}`, tags:[]},
      {v:`<b>Advance today</b> · ${money(pv)} · 100% of each invoice`, tags:[["Kanmon · API", null]]},
      {v:`<b>Fee</b> · ${money(pf)} if Northfield pays each invoice when due · 1.5% per 30 days, by day`, tags:[]},
      {v:"<b>Repaid from</b> · Northfield's payments, as each one arrives", tags:[["EDI 820", null]]}]);
    const card = P.length ? `<div class="p27box amber"><div class="th"><span class="tt">Request funding</span></div>${E.nowAfter([["Request funding", `${P.length} ${P.length === 1 ? "invoice" : "invoices"} waiting for payment`, `${money(pv)} advanced to Ashby`, "Kanmon", "API"]])}<p class="reason"><b>Reason.</b> Each selected invoice is clean: Northfield's receiving advice covers every order item and no application advice rejects it.</p></div>` : "";
    return {title:"Funding request", chip:P.length ? ["Ready for review","amber"] : ["Nothing selected",""], meta:`Kanmon · 100% advance · repaid from Northfield's payments`,
      body:facts + card + E.details("d:req", rules().map(x => `<p>${esc(x.text)} <span class="k">· ${esc(x.src)}</span></p>`).join("") + E.who3([["Recommended by","Rule · Ashby agreement"],["Authorised by","Priya Raman, on Request funding"],["Carried out by","Trading Grid and Kanmon"]])),
      action:{says:P.length ? `Sends ${P.length} ${P.length === 1 ? "invoice" : "invoices"}, ${money(pv)}, to Kanmon by API for a 100% advance to Ashby. Nothing goes to Northfield; its payments repay Kanmon.` : "Sends the selected clean invoices to Kanmon by API for a 100% advance to Ashby.", buttons:[{id:"fund", label:"Request funding", busyLabel:"Requesting", locked:!P.length}, ...(P.length || FUND ? [] : [{id:"all", label:"Select all clean", primary:false}])], nod:"If nobody requests funding, Ashby waits for Northfield to pay each invoice on its terms."}};
  }
  const F = funded(), fv = sum(F, r => r.v);
  if (!PAID) return {title:"Funding request", chip:["Advanced by Kanmon","brand"], meta:`${F.length} invoices · ${money(fv)} · repaid from Northfield's payments`,
    body:E.facts("Advance", [{v:`<b>Advanced by Kanmon</b> · ${money(fv)} against ${F.length} invoices`, tags:[["Kanmon · API","kanmon"]]}, {v:`<b>Fee</b> · ${money(sum(F, r => fee(r.v, r.dd)))} if Northfield pays each invoice when due`, tags:[]}, {v:`<b>Repayment</b> · Northfield pays the last of them in ${Math.max(...F.map(r => r.dd))} days`, tags:[]}])
      + E.details("d:req2", E.who3([["Recommended by","Rule · Ashby agreement"],["Authorised by","Priya Raman"],["Carried out by","Trading Grid and Kanmon"]])),
    action:{says:"Northfield's remittances reach Trading Grid as each invoice is paid; Trading Grid passes each payment to Kanmon by API.", buttons:[{id:"next", label:"Next: Northfield's payments", primary:false}], nod:"Kanmon's advance stays open until Northfield pays."}};
  const paid = F.filter(r => r.pd != null), open = F.filter(r => r.pd == null), shortp = paid.filter(r => r.pv < r.v - 0.004);
  const rep = sum(paid, r => r.pv), ff = sum(paid, r => fee(r.v, r.pd)), gap = sum(shortp, r => r.v - r.pv);
  const avg = paid.length ? Math.round(paid.reduce((t, r) => t + r.pd, 0) / paid.length) : 0;
  return {title:"Funding request", chip:["Repaid from Northfield's payments","brand"], meta:`${F.length} invoices · ${money(fv)} advanced`,
    banner:[`Northfield's payments repaid ${paid.length} of ${F.length} invoices to Kanmon`, `${money(rep)} repaid · fee ${money(ff)}, ${avg} days on average`].concat(shortp.length ? [`Short-paid: ${shortp.length} invoice, ${money(gap)} below its value · difference still owed to Kanmon`] : []).concat(open.length ? [`Not yet paid by Northfield: ${open.length} invoices, ${money(sum(open, r => r.v))} · advance open, fee still running`] : []).concat([`<a class="nextch" href="${NEXT}">Next: Prove the value</a>`]),
    body:E.facts("Repayment", [{v:`<b>Repaid</b> · ${money(rep)} from Northfield's payments`, tags:[["EDI 820", null],["Kanmon · API", null]]}, {v:`<b>Fee</b> · ${money(ff)} · 1.5% per 30 days, by day to each payment`, tags:[]}]),
    action:null};
}
function invRec(n){
  const r = BY[n]; const s = st(r);
  const facts = E.facts(r.why ? "What is wrong" : "Records", [
    {v:`<b>Invoice</b> · ${money(r.v)} · ${items(r.it)} · ${n0(r.cs)} cases · ${dueNow(r)}`, tags:[["EDI 810","810-" + r.n]]},
    {v:`<b>Receiving advice</b> · ${r.why ? (/No receiving/.test(r.why) ? '<span class="st-amber">Missing</span>' : `<span class="st-red">${esc(r.why)}</span>`) : "every order item received in full"}`, tags:/No receiving/.test(r.why || "") ? [] : [["EDI 861","861-" + r.n]]},
    {v:`<b>Application advice</b> · ${r.why && !/receiv/i.test(r.why) ? `<span class="st-red">${esc(r.why)}</span>` : "none"}`, tags:[]},
    ...(r.why ? [] : FUND && FUND.set.has(r.n) ? [{v:`<b>Funded</b> · ${money(r.v)} advanced by Kanmon`, tags:[["Kanmon · API","kanmon"]]}] : [{v:`<b>If funded</b> · ${money(r.v)} today · fee ${money(fee(r.v, r.dd))} if Northfield pays when due`, tags:[]}]),
    ...(PAID && r.pd == null && FUND && FUND.set.has(r.n) ? [{v:"<b>Northfield's payment</b> · <span class=\"st-amber\">not received</span> · advance open", tags:[]}] : []),
    ...(PAID && r.pd != null && FUND && FUND.set.has(r.n) ? [{v:`<b>Northfield's payment</b> · ${money(r.pv)} · day ${r.pd}${r.pv < r.v - 0.004 ? ` · <span class="st-amber">${money(r.v - r.pv)} short</span>` : ""}`, tags:[["EDI 820","820-" + r.n]]}] : [])]);
  const own = r.why ? `<div class="p27box"><div class="th"><span class="tt">${/No receiving/.test(r.why) ? "Clean once Northfield's receiving advice arrives" : "Not clean: billed above what Northfield received"}</span></div><p class="reason">${/No receiving/.test(r.why) ? "Owner · Northfield's DC · no receiving advice yet" : "Owner · Ashby billing · fixed by a corrected invoice from the Supplier ERP"}</p></div>` : "";
  return {title:"Invoice " + r.n, chip:s, meta:`${money(r.v)} · ${dueNow(r)}`, body:facts + own + E.details("d:" + n, `<div class="fr"><div class="v">Clean-invoice test</div><div class="tags">${E.tag("Source · Trading Grid · Intelligence")}</div></div>` + E.who3([["Tested by","Rule · Trading Grid · Intelligence"],["Records","Invoice, receiving advice, application advice"]])), action:null};
}
function rules(){ return [
  {src:"Trading Grid · Intelligence", text:"Clean: Northfield's receiving advice covers every order item in full, no application advice rejects the invoice, and it is not held."},
  {src:"Ashby agreement", text:"Kanmon advances 100% of a clean invoice. The fee is 1.5% per 30 days, by day until Northfield's payment; Northfield's payment repays the advance and fee."},
  {src:"Supplier ERP", text:"Payment terms: Northfield pays 30 days from the invoice."}]; }

/* ---------- actions ---------- */
let lastAct = 0;
function act(aid){
  const now = Date.now(); if (now - lastAct < 450) return null; lastAct = now;
  if (aid === "all") { if (FUND) return null; C.forEach(r => S.picked.add(r.n)); S.sel.ashby = "req"; E.say(`${C.length} clean invoices selected`); return "x"; }
  if (aid === "none") { if (FUND) return null; S.picked.clear(); E.say("Selection cleared"); return "x"; }
  if (aid === "fund") { const P = picked(); if (FUND || !P.length) return null;
    return E.wait(700).then(() => { const pv = sum(P, r => r.v);
      FUND = {rows:P.slice(), set:new Set(P.map(r => r.n)), at:S.clock + 5};
      W.docs.kanmon.kv = [["Advanced to Ashby", money(pv)], ["Invoices", String(P.length)], ["Terms", "100% · 1.5% per 30 days, by day · repaid from Northfield's payments"]];
      E.hist(S.clock + 2, `Funding request sent to Kanmon · ${P.length} invoices · ${money(pv)}`, "Rule · Priya Raman · Trading Grid", "");
      E.hist(S.clock + 5, `Advance confirmed by Kanmon · ${money(pv)}`, "Kanmon", "kanmon");
      S.clock += 5; S.sel.ashby = "req";
      E.event(`Kanmon advanced ${money(pv)} against ${P.length} clean invoices.`, true); E.say("Funding requested"); return "x"; }); }
  if (aid === "next") { if (!FUND || PAID) return null;
    return E.wait(700).then(() => { const F = funded(), paid = F.filter(r => r.pd != null); const last = paid.length ? Math.max(...paid.map(r => r.pd)) : 0;
      PAID = true; S.clock = last * 1440 + 8 * 60;
      E.hist(S.clock, `Northfield remittances · ${paid.length} funded invoices paid · ${money(sum(paid, r => r.pv))}`, "Northfield", "");
      E.hist(S.clock, `Payments passed to Kanmon · ${paid.length} of ${F.length} invoices repaid`, "Trading Grid", "");
      E.event(`${last} days after funding: Northfield's payments repaid ${paid.length} of ${F.length} funded invoices.`, true); E.say("Northfield's payments arrived"); return "banner"; }); }
  return null;
}

/* ---------- page ---------- */
S.sel = {ashby:D.open};
S.tile = {ashby:"clean"};
E.renderBulk = () => { const el = $("#bulk"); if (!el) return; const P = picked();
  el.innerHTML = FUND ? `<span>${FUND.rows.length} invoices funded</span>` : P.length ? `<span>${P.length} selected · ${money(sum(P, r => r.v))}</span><button class="lnk" type="button" data-act="none">Clear</button>` : `<span>${C.length} clean invoices</span><button class="lnk" type="button" data-act="all">Select all clean</button>`;
  if (S.started) { E.renderHead(); if (S.sel.ashby === "req") E.renderRec(); } };
E.page = {
  head:() => { const P = picked();
    if (PAID) { const F = funded(), paid = F.filter(r => r.pd != null);
      return {title:`Northfield's payments repaid ${money(sum(paid, r => r.pv))} of Kanmon's ${money(sum(F, r => r.v))} advance; fees ${money(sum(paid, r => fee(r.v, r.pd)))}`, event:"", goal:"Ashby had the cash on the day it asked.",
        figs:[["Advanced", money(sum(F, r => r.v)), "", "tile:adv", `${F.length} ${F.length === 1 ? "invoice" : "invoices"}`, E.tileOn("adv")], ["Repaid", money(sum(paid, r => r.pv)), "", "tile:rep", `${paid.length} ${paid.length === 1 ? "invoice" : "invoices"}`, E.tileOn("rep")], ["Fee", money(sum(paid, r => fee(r.v, r.pd))), "", "tile:fee", "1.5% per 30 days, by day", E.tileOn("fee")]]}; }
    if (FUND) { const F = funded();
      return {title:`Kanmon advanced ${money(sum(F, r => r.v))} against ${F.length} clean invoices; Northfield's payments repay it`, event:"", goal:`Ashby has the cash today, not in ${MAXD} days.`,
        figs:[["Advanced today", money(sum(F, r => r.v)), "", "tile:adv", `${F.length} ${F.length === 1 ? "invoice" : "invoices"}`, E.tileOn("adv")], ["Fee if paid when due", money(sum(F, r => fee(r.v, r.dd))), "warn", "tile:fee", "1.5% per 30 days, by day", E.tileOn("fee")], ["Not clean", money(sum(N, r => r.v)), "warn", "tile:nc", `${N.length} ${N.length === 1 ? "invoice" : "invoices"}`, E.tileOn("nc")]]}; }
    return {title:`${money(sum(C, r => r.v))} in clean Northfield invoices waits up to ${MAXD} days for payment`,
      event:"Store 114's refill invoice is clean and unpaid.", goal:`Ashby gets cash for clean invoices today, not in ${MAXD} days.`,
      figs:[["Can be funded", money(sum(C, r => r.v)), "", "tile:clean", `${C.length} ${C.length === 1 ? "invoice" : "invoices"}`, E.tileOn("clean")], ["Selected", money(sum(P, r => r.v)), "", "tile:sel", `${P.length} ${P.length === 1 ? "invoice" : "invoices"}`, E.tileOn("sel")], ["Fee if all funded", money(sum(C, r => fee(r.v, r.dd))), "warn", "tile:fee", "1.5% per 30 days, by day", E.tileOn("fee")], ["Not clean", money(sum(N, r => r.v)), "warn", "tile:nc", `${N.length} ${N.length === 1 ? "invoice" : "invoices"}`, E.tileOn("nc")]]}; },
  sortLabel:() => "Longest until due first",
  groups:() => [
    {label:"Funding", count:"", rows:[{id:"req", title:"Funding request", text:"Funding request Kanmon", line:FUND ? `${FUND.rows.length} invoices · ${money(sum(funded(), r => r.v))}` : `${picked().length} selected · ${money(sum(picked(), r => r.v))}`, sub:"100% advance, repaid from Northfield's payments"}]},
    ...(PAID ? [["Short-paid", r => st(r)[0] === "Short-paid"], ["Not paid", r => st(r)[0] === "Not paid"], ["Repaid to Kanmon", r => st(r)[0] === "Repaid to Kanmon"]] : [[FUND ? "Funded" : "Clean · can be funded", () => true]]).flatMap(([label, f]) => { const rs = C.filter(f).sort((a, b) => (b.n === D.open) - (a.n === D.open) || b.dd - a.dd || b.v - a.v);
      const row = r => ({id:r.n, pick:!FUND, title:"Invoice " + r.n, text:"Invoice " + r.n + " " + r.v, line:`${money(r.v)} · ${dueNow(r)}`, sub:rowSub(r), chip:PAID && st(r)[1] === "amber" ? st(r) : null});
      return rs.length > 5 ? [{label, count:String(rs.length), rows:rs.slice(0, 5).map(row)}, {label:FUND ? "More funded invoices" : "More clean invoices", count:String(rs.length - 5), fold:true, rows:rs.slice(5).map(row)}] : [{label, count:String(rs.length), rows:rs.map(row)}]; }),
    {label:"Not clean", count:String(N.length), rows:N.map(r => ({id:r.n, title:"Invoice " + r.n, text:"Invoice " + r.n + " " + r.why, line:`${money(r.v)} · ${due(r.dd)}`, sub:r.why, chip:["Not clean", /receiving advice/i.test(r.why) ? "amber" : "red"]}))}],
  record:id => id === "req" || !id ? reqRec() : invRec(id),
  inTile:(k, id) => { if (id === "req") return true; const r = BY[id], inC = C.includes(r), inN = N.includes(r);
    if (k === "nc") return inN; if (k === "clean") return inC; if (k === "sel") return inC && S.picked.has(id);
    if (k === "adv") return !!(FUND && FUND.set.has(id)); if (k === "rep") return !!(FUND && FUND.set.has(id) && r.pd != null);
    if (k === "fee") return FUND ? FUND.set.has(id) : inC; return true; },
  rules:id => rules().map(x => ({...x, found:id === "req" ? (/^Clean/.test(x.text) ? `${C.length} clean, ${N.length} not` : FUND ? `${FUND.rows.length} invoices funded` : `${picked().length} selected`) : (BY[id] && BY[id].why) || "Clean"})),
  questions:() => ["Which invoices can't be funded, and why?", "What will funding the clean invoices cost?"],
  act
};
/* Aviator's card pressed on the hosted copy records the same request as the page's own button */
(() => { const f0 = window.fetch; if (!f0) return;
  window.fetch = function(url){ const p = f0.apply(this, arguments);
    if (typeof url === "string" && /\/aviator\/[^/]+\/cards\//.test(url)) p.then(r => r.clone().json()).then(j => {
      const card = j && j.card; if (!j || !j.ok || !card || card.action !== "request_funding" || card.state !== "Approved" || FUND || !picked().length) return;
      const r = act("fund"); if (r && r.then) r.then(() => E.render("x")); }).catch(() => {});
    return p; };
})();
E.start();
E.event("Store 114's refill invoice is clean and unpaid.", true);
})();
