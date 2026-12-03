
/* P27 Early cash on a clean invoice. Values from the shared demo world (repo branch step4-bucket4, Kanmon agreement KN-1) at
   P27's moment, Wednesday 25 November 2026 09:00 ET: Ashby's unpaid Northfield invoices, each read against Northfield's
   receiving advice and application advice; Northfield's later remittances (820) for the payment days and amounts.
   Clean: Northfield's receiving advice covers every order item in full, no application advice rejects the invoice, not held.
   Kanmon's decision (24 November): approved, limit and 100% advance, repaid from Northfield's payments. Day 0 is Wednesday
   25 November; days count to the payment day. Kanmon's layout (plan, 2 December 2026): available limit; Available for
   financing, Not eligible and All; Request financing. No fee or charge is shown: OpenText does not charge for funding and
   does not quote Kanmon's charge. Kanmon owns eligibility, underwriting, funding, servicing and credit risk. */
(function(){
"use strict";
const {esc, money, $} = E, S = E.S, n0 = E.int;
const D = window.P27D, C = D.C, N = D.N, KD = (D.K || []).find(k => k.kind === "financing.decision"), KA = (D.K || []).find(k => k.kind === "financing.application"), LIMIT = KD ? KD.limit : null, MAXD = Math.max(...C.map(r => r.dd)), BY = Object.fromEntries([...C, ...N].map(r => [r.n, r]));
const DAYS = ["Wed","Thu","Fri","Sat","Sun","Mon","Tue"];
E.init({docTitle:"Early cash on a clean invoice", start:9 * 60, days:DAYS, sides:[{id:"ashby", person:"Priya Raman", company:"Ashby Supplier", label:"Early cash", aviator:"ashby"}]});
document.head.insertAdjacentHTML("beforeend", `<style id="p27-style">.p27box{margin-top:var(--space-3);background:var(--surface-subtle);border-radius:var(--radius-md);padding:var(--space-3)}.p27box.amber{background:var(--ot-warn-tint)}.p27box .th{display:flex;align-items:center;justify-content:space-between;gap:var(--space-2)}.p27box .tt{font-size:var(--ui-fs-card-title);font-weight:var(--ui-fw-semibold);color:var(--text-heading)}.p27box table.ow th{background:transparent}.p27box .reason{margin:var(--space-2) 0 0}.bulk .lnk{margin-left:var(--space-2)}#rech:focus:not(:focus-visible){outline:none}</style>`);
E.EVNOW = D.T;
document.head.insertAdjacentHTML("beforeend", `<style id="p27-tabs">.ectabs{display:flex;gap:var(--space-1);border-bottom:1px solid var(--border-subtle);padding:0 var(--space-3)}.ectabs button{background:none;border:0;border-bottom:2px solid transparent;padding:var(--space-2) var(--space-2);font:inherit;font-size:var(--ui-fs-body);color:var(--text-muted);cursor:pointer;margin-bottom:-1px}.ectabs button[aria-selected="true"]{color:var(--text-heading);border-bottom-color:var(--brand-primary);font-weight:var(--ui-fw-semibold)}.ectabs button:focus-visible{outline:2px solid var(--focus-ring, var(--brand-primary));outline-offset:2px}</style>`);
function drawTabs(){
  let el = document.getElementById("ectabs");
  if (!el) { const list = document.getElementById("list"); if (!list) return; list.insertAdjacentHTML("beforebegin", `<div class="ectabs" id="ectabs" role="tablist" aria-label="Invoices"></div>`); el = document.getElementById("ectabs");
    el.addEventListener("click", e => { const b = e.target.closest("[data-ectab]"); if (!b) return; V.tab = b.dataset.ectab; E.render(); const f = document.querySelector(`[data-ectab="${V.tab}"]`); if (f) f.focus(); });
    el.addEventListener("keydown", e => { if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return; const ids = TABS().map(t => t[0]); let i = ids.indexOf(V.tab); i = (i + (e.key === "ArrowRight" ? 1 : ids.length - 1)) % ids.length; V.tab = ids[i]; E.render(); const f = document.querySelector(`[data-ectab="${V.tab}"]`); if (f) f.focus(); e.preventDefault(); }); }
  el.innerHTML = TABS().map(t => `<button type="button" role="tab" data-ectab="${t[0]}" aria-selected="${V.tab === t[0]}" tabindex="${V.tab === t[0] ? 0 : -1}">${esc(t[1])}</button>`).join("");
}
const V = {tab:"avail", per:"q"};
/* Period switch (2 December 2026): This quarter, Previous quarter, Compare, All trading. Only figures measured over time follow it:
   cash advanced ahead of terms (none before Ashby's Kanmon agreement of 2 November) and Northfield's days to pay. The invoice tabs
   (Available for financing, Not eligible, All) sit above the invoice list, as in Kanmon's layout. */
const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const PERIODS = [["q", "This quarter"], ["prev", "Previous quarter"], ["cmp", "Compare"], ["all", "All trading"]];
const PX = () => V.per === "cmp" ? "q" : V.per;
const dtp = p => (D.PER || {})[p] || {};
const days1 = v => v == null ? "No previous quarter" : v.toFixed(1) + " days";
function dtpLine(){
  const c = dtp(PX()), pv = dtp("prev");
  if (V.per !== "cmp") return `<b>Northfield's days to pay</b> · ${days1(c.days)} on average · ${n0(c.n || 0)} invoices paid`;
  const m = c.days == null || pv.days == null ? "" : Math.abs(c.days - pv.days) < 0.5 ? " · Same" : c.days < pv.days ? " · Better" : " · Worse";
  return `<b>Northfield's days to pay</b> · ${days1(c.days)} · previous quarter ${days1(pv.days)}${m}`;
}
const aheadLine = adv => PX() === "prev" ? "<b>Cash ahead of terms</b> · No previous quarter · Ashby's Kanmon agreement starts this quarter"
  : V.per === "cmp" ? `<b>Cash ahead of terms</b> · ${money(adv)} this quarter · No previous quarter` : `<b>Cash ahead of terms</b> · ${money(adv)} advanced by Kanmon`;
const TABS = () => [["avail", `Available for financing ${C.length}`], ["not", `Not eligible ${N.length}`], ["all", `All ${C.length + N.length}`]];
const lim = v => LIMIT == null ? "Unavailable" : money(Math.max(0, LIMIT - v));
const sum = (rows, f) => Math.round(rows.reduce((t, r) => t + f(r), 0) * 100) / 100;
S.picked = new Set();
const isF = r => !!(FUND && FUND.set.has(r.n));
const picked = () => C.filter(r => S.picked.has(r.n) && !isF(r));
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
if (KD) W.docs.kdec = {name:"Financing decision", ref:"", iface:"Kanmon · API", from:"Kanmon", to:"Ashby Supplier", kv:[["Decision", KD.decision], ["Limit", money(KD.limit)], ["Advance", KD.advance], ["Repaid from", KD.repaid_from]]};
if (KA) W.docs.kapp = {name:"Financing application", ref:"", iface:"Kanmon · API", from:"Ashby Supplier", to:"Kanmon", kv:[["Sent by", KA.by], ["Consent", KA.consent], ["Filled from", KA.filled_from.join("; ")]]};
const evInv = r => E.ev("inv-" + r.n, "Invoice " + r.n, (r.ev || []).map(d => [d[0], d[1], d[2], d[0] === "810" ? "Ashby Supplier" : "Northfield Retailer", d[0] === "810" ? "Northfield Retailer" : "Ashby Supplier"]),
  (r.ev || []).some(d => d[0] === "861") ? "" : "Northfield's receiving advice has not reached Trading Grid.");

/* ---------- history ---------- */
const minsOf = iso => Math.round((Date.parse(iso) - Date.parse("2026-11-25T05:00:00Z")) / 60000);
if (KA) E.hist(minsOf(KA.at), "Financing application sent to Kanmon · trading history shared with Priya Raman's consent", "Rule · Priya Raman · Trading Grid", "kapp");
if (KD) E.hist(minsOf(KD.at), `Kanmon approved financing · limit ${money(KD.limit)}`, "Kanmon", "kdec");
E.hist(9 * 60, `Clean-invoice check · ${C.length} available for financing, ${N.length} not eligible`, "Rule · Trading Grid · Intelligence", "");

/* ---------- views ---------- */
const st = r => r.why ? ["Not eligible", "red"] : PAID && FUND && FUND.set.has(r.n) ? (r.pd == null ? ["Not paid", "amber"] : r.pv < r.v - 0.004 ? ["Short-paid", "amber"] : ["Repaid to Kanmon", "brand"]) : FUND && FUND.set.has(r.n) ? ["Funded", "brand"] : ["Clean", ""];
const LAST = () => Math.max(...funded().filter(r => r.pd != null).map(r => r.pd), 0);
const dueNow = r => PAID && FUND && FUND.set.has(r.n) ? (r.pd != null ? `paid day ${r.pd}` : `overdue ${pl(LAST() - r.dd, "day", "days")}`) : due(r.dd);
const items = k => `${k} order ${k === 1 ? "item" : "items"}`;
const due = d => d === 1 ? "due tomorrow" : `due in ${d} days`;
function rowSub(r){ if (r.why) return r.why; const s = st(r)[0];
  if (s === "Repaid to Kanmon") return "Repaid from Northfield's payment";
  if (s === "Funded") return `Advanced ${money(r.v)} by Kanmon`;
  if (s === "Not paid") return "Northfield has not paid · advance open";
  if (s === "Short-paid") return `Northfield paid ${money(r.pv)} · ${money(r.v - r.pv)} still owed to Kanmon`;
  return "Received in full · available for financing"; }

function reqRec(){
  const P = picked(), pv = sum(P, r => r.v), fv0 = sum(funded(), r => r.v);
  const kfacts = KD ? [{v:`<b>Kanmon's decision</b> · ${esc(KD.decision)} · limit ${money(KD.limit)} · ${lim(fv0)} available`, tags:[["Kanmon · API","kdec"]]}] : [{v:"<b>Kanmon's decision</b> · Unavailable", tags:[]}];
  const over = LIMIT != null && pv > LIMIT - fv0;
  const card = P.length ? `<div class="p27box amber"><div class="th"><span class="tt">Request financing</span></div>${E.nowAfter([["Request financing", `${P.length} ${P.length === 1 ? "invoice" : "invoices"} waiting for payment`, `${money(pv)} advanced to Ashby`, "Kanmon", "API"]])}<p class="reason"><b>Reason.</b> Each selected invoice is clean: Northfield's receiving advice covers every order item and no application advice rejects it. Kanmon decides each advance.</p></div>` : "";
  const says = `Sends ${P.length} ${P.length === 1 ? "invoice" : "invoices"}, ${money(pv)}, to Kanmon by API for a 100% advance to Ashby. Nothing goes to Northfield; its payments repay Kanmon.`;
  if (!FUND) {
    const facts = E.facts("Financing request", kfacts.concat([
      {v:`<b>Selected</b> · ${P.length} of ${C.length} invoices available for financing · ${money(pv)}${over ? ' · <span class="st-amber">above the available limit</span>' : ""}`, tags:[]},
      {v:`<b>Advance</b> · ${money(pv)} · 100% of each invoice`, tags:[["Kanmon · API", null]]},
      {v:"<b>Repaid from</b> · Northfield's payments, as each one arrives", tags:[["EDI 820", null]]},
      {v:aheadLine(0), tags:[]}, {v:dtpLine(), tags:[["EDI 810", null], ["EDI 820", null]]}]))
      + `<div class="fr"><div class="v">Trading history shared with Kanmon</div><div class="tags">${E.ev("app", "Financing application", KA ? [["kanmon", "Financing application", KA.at, "Ashby Supplier", "Kanmon"]].concat(KD ? [["kanmon", "Financing decision", KD.at, "Kanmon", "Ashby Supplier"]] : []) : [], "No financing application on record.")}</div></div>`;
    return {title:"Financing request", chip:P.length ? ["Ready for review","amber"] : ["Nothing selected",""], meta:`Kanmon · ${LIMIT != null ? "limit " + money(LIMIT) + " · " : ""}100% advance · repaid from Northfield's payments`,
      body:facts + card + E.details("d:req", rules().map(x => `<p>${esc(x.text)} <span class="k">· ${esc(x.src)}</span></p>`).join("") + E.who3([["Recommended by","Rule · Ashby agreement"],["Authorised by","Priya Raman, on Request financing"],["Carried out by","Trading Grid and Kanmon"]])),
      action:{says:P.length ? says : "Sends the selected invoices to Kanmon by API for a 100% advance to Ashby.", buttons:[{id:"fund", label:"Request financing", busyLabel:"Requesting", locked:!P.length || over}, ...(P.length || FUND ? [] : [{id:"all", label:"Select all available", primary:false}])], nod:"If nobody requests financing, Ashby waits for Northfield to pay each invoice on its terms."}};
  }
  const F = funded(), fv = sum(F, r => r.v), more = C.filter(r => !isF(r)).length;
  if (!PAID) return {title:"Financing request", chip:P.length ? ["Ready for review","amber"] : ["Advanced by Kanmon","brand"], meta:`${pl(FUND.draws.length, "advance", "advances")} · ${pl(F.length, "invoice", "invoices")} · ${money(fv)} · repaid from Northfield's payments`,
    body:E.facts("Advance", [{v:`<b>Advanced by Kanmon</b> · ${money(fv)} against ${pl(F.length, "invoice", "invoices")}${FUND.draws.length > 1 ? ` · ${FUND.draws.slice(0, -1).map(d => money(d.v)).join(", ") + " and " + money(FUND.draws[FUND.draws.length - 1].v)}` : ""}`, tags:[["Kanmon · API","kanmon"]]}, {v:aheadLine(fv), tags:[]}, {v:dtpLine(), tags:[["EDI 810", null], ["EDI 820", null]]}, {v:`<b>Limit available</b> · ${lim(fv)} of ${LIMIT != null ? money(LIMIT) : "an unavailable limit"}`, tags:KD ? [["Kanmon · API","kdec"]] : []}, {v:`<b>Repayment</b> · Northfield pays the last of them in ${pl(Math.max(...F.map(r => r.dd)), "day", "days")}`, tags:[]}].concat(P.length ? [{v:`<b>Selected</b> · ${P.length} of ${pl(more, "clean invoice", "clean invoices")} not yet financed · ${money(pv)}${over ? ' · <span class="st-amber">above the available limit</span>' : ""}`, tags:[]}] : []))
      + card + E.details("d:req2", E.who3([["Recommended by","Rule · Ashby agreement"],["Authorised by","Priya Raman, on Request financing"],["Carried out by","Trading Grid and Kanmon"]])),
    action:{says:P.length ? says : "Northfield's remittances reach Trading Grid as each invoice is paid; Trading Grid passes each payment to Kanmon by API.", buttons:(P.length ? [{id:"fund", label:"Request financing", busyLabel:"Requesting", locked:over}] : []).concat([{id:"next", label:"Next: Northfield's payments", primary:false}], P.length || !more ? [] : [{id:"all", label:"Select all available", primary:false}]), nod:"Kanmon's advance stays open until Northfield pays."}};
  const paid = F.filter(r => r.pd != null), open = F.filter(r => r.pd == null), shortp = paid.filter(r => r.pv < r.v - 0.004);
  const rep = sum(paid, r => r.pv), gap = sum(shortp, r => r.v - r.pv);
  const avg = paid.length ? Math.round(paid.reduce((t, r) => t + r.pd, 0) / paid.length) : 0;
  return {title:"Financing request", chip:["Repaid from Northfield's payments","brand"], meta:`${pl(F.length, "invoice", "invoices")} · ${money(fv)} advanced`,
    banner:[`Northfield's payments repaid ${paid.length} of ${pl(F.length, "invoice", "invoices")} to Kanmon`, `${money(rep)} repaid · ${pl(avg, "day", "days")} on average`].concat(shortp.length ? [`Short-paid: ${shortp.length} invoice, ${money(gap)} below its value · difference still owed to Kanmon`] : []).concat(open.length ? [`Not yet paid by Northfield: ${open.length} invoices, ${money(sum(open, r => r.v))} · advance open`] : []),
    body:E.facts("Repayment", [{v:`<b>Repaid</b> · ${money(rep)} from Northfield's payments`, tags:[["EDI 820", null],["Kanmon · API", null]]}])
      + `<div class="fr"><div class="v">Northfield's remittances</div><div class="tags">${E.ev("rep", "Repayment", paid.map(r => ["820", "Remittance · invoice " + r.n, null, "Northfield Retailer", "Ashby Supplier"]), "")}</div></div>`,
    action:null};
}
function invRec(n){
  const r = BY[n]; const s = st(r);
  const facts = E.facts(r.why ? "What is wrong" : "Records", [
    {v:`<b>Invoice</b> · ${money(r.v)} · ${items(r.it)} · ${n0(r.cs)} cases · ${dueNow(r)}`, tags:[["EDI 810","810-" + r.n]]},
    {v:`<b>Receiving advice</b> · ${r.why ? (/No receiving/.test(r.why) ? '<span class="st-amber">Missing</span>' : `<span class="st-red">${esc(r.why)}</span>`) : "every order item received in full"}`, tags:/No receiving/.test(r.why || "") ? [] : [["EDI 861","861-" + r.n]]},
    {v:`<b>Application advice</b> · ${r.why && !/receiv/i.test(r.why) ? `<span class="st-red">${esc(r.why)}</span>` : "none"}`, tags:[]},
    ...(r.why ? [] : isF(r) ? [{v:`<b>Financed</b> · ${money(r.v)} advanced by Kanmon`, tags:[["Kanmon · API","kanmon"]]}] : [{v:`<b>Available for financing</b> · ${money(r.v)} · 100% advance`, tags:[]}]),
    ...(PAID && r.pd == null && FUND && FUND.set.has(r.n) ? [{v:"<b>Northfield's payment</b> · <span class=\"st-amber\">not received</span> · advance open", tags:[]}] : []),
    ...(PAID && r.pd != null && FUND && FUND.set.has(r.n) ? [{v:`<b>Northfield's payment</b> · ${money(r.pv)} · day ${r.pd}${r.pv < r.v - 0.004 ? ` · <span class="st-amber">${money(r.v - r.pv)} short</span>` : ""}`, tags:[["EDI 820","820-" + r.n]]}] : [])]);
  const own = r.why ? `<div class="p27box"><div class="th"><span class="tt">${/No receiving/.test(r.why) ? "Clean once Northfield's receiving advice arrives" : "Not clean: billed above what Northfield received"}</span></div><p class="reason">${/No receiving/.test(r.why) ? "Owner · Northfield's DC · no receiving advice yet" : "Owner · Ashby billing · fixed by a corrected invoice from the Supplier ERP"}</p></div>` : "";
  return {title:"Invoice " + r.n, chip:s, meta:`${money(r.v)} · ${dueNow(r)}`, body:facts + `<div class="fr"><div class="v">Documents behind this test</div><div class="tags">${evInv(r)}</div></div>` + own + E.details("d:" + n, `<div class="fr"><div class="v">Clean-invoice test</div><div class="tags">${E.tag("Source · Trading Grid · Intelligence")}</div></div>` + E.who3([["Tested by","Rule · Trading Grid · Intelligence"],["Records","Invoice, receiving advice, application advice"]])), action:null};
}
function rules(){ return [
  {src:"Trading Grid · Intelligence", text:"Clean: Northfield's receiving advice covers every order item in full, no application advice rejects the invoice, and it is not held."},
  {src:"Kanmon", text:"Kanmon decides eligibility, the limit and each advance: 100% of a clean invoice, repaid from Northfield's payment."},
  {src:"Supplier ERP", text:"Payment terms: Northfield pays 30 days from the invoice."}]; }

/* ---------- actions ---------- */
let lastAct = 0;
function act(aid){
  const now = Date.now(); if (now - lastAct < 450) return null; lastAct = now;
  if (aid === "all") { if (PAID) return null; C.filter(r => !isF(r)).forEach(r => S.picked.add(r.n)); S.sel.ashby = "req"; E.say(`${pl(picked().length, "clean invoice", "clean invoices")} selected`); return "x"; }
  if (aid === "none") { if (PAID) return null; S.picked.clear(); E.say("Selection cleared"); return "x"; }
  if (aid === "fund") { const P = picked(); if (PAID || !P.length) return null;
    if (LIMIT != null && sum(P, r => r.v) > LIMIT - sum(funded(), r => r.v)) return null;
    return E.wait(700).then(() => { const pv = sum(P, r => r.v);
      if (!FUND) FUND = {rows:[], set:new Set(), draws:[]};
      FUND.rows.push(...P); P.forEach(r => FUND.set.add(r.n)); FUND.draws.push({v:pv, n:P.length, at:S.clock + 5}); FUND.at = S.clock + 5; S.picked.clear();
      const k = "kanmon-" + FUND.draws.length, tot = sum(FUND.rows, r => r.v);
      W.docs[k] = {name:"Advance confirmation", ref:"", iface:"Kanmon · API", from:"Kanmon", to:"Trading Grid", kv:[["Advanced to Ashby", money(pv)], ["Invoices", String(P.length)], ["Terms", "100% advance · repaid from Northfield's payments"]]};
      W.docs.kanmon.kv = [["Advanced to Ashby", money(tot)], ["Advances", String(FUND.draws.length)], ["Invoices", String(FUND.rows.length)], ["Terms", "100% advance · repaid from Northfield's payments"]];
      E.hist(S.clock + 2, `Financing request sent to Kanmon · ${pl(P.length, "invoice", "invoices")} · ${money(pv)}`, "Rule · Priya Raman · Trading Grid", "");
      E.hist(S.clock + 5, `Advance confirmed by Kanmon · ${money(pv)}`, "Kanmon", k);
      S.clock += 5; S.sel.ashby = "req";
      E.event(`Kanmon advanced ${money(pv)} against ${pl(P.length, "clean invoice", "clean invoices")}.`, true); E.say("Financing requested"); return "x"; }); }
  if (aid === "next") { if (!FUND || PAID) return null;
    return E.wait(700).then(() => { const F = funded(), paid = F.filter(r => r.pd != null); const last = paid.length ? Math.max(...paid.map(r => r.pd)) : 0;
      PAID = true; S.clock = last * 1440 + 8 * 60;
      E.hist(S.clock, `Northfield remittances · ${paid.length} funded invoices paid · ${money(sum(paid, r => r.pv))}`, "Northfield", "");
      E.hist(S.clock, `Payments passed to Kanmon · ${paid.length} of ${pl(F.length, "invoice", "invoices")} repaid`, "Trading Grid", "");
      E.event(`${pl(last, "day", "days")} after financing: Northfield's payments repaid ${paid.length} of ${pl(F.length, "financed invoice", "financed invoices")}.`, true); E.say("Northfield's payments arrived"); return "banner"; }); }
  return null;
}

/* ---------- page ---------- */
S.sel = {ashby:"req"};
S.tile = {ashby:"clean"};
E.renderBulk = () => { const el = $("#bulk"); if (!el) return; const P = picked();
  const more = C.filter(r => !isF(r)).length;
  el.innerHTML = PAID || (FUND && !P.length && !more) ? `<span>${pl(FUND.rows.length, "invoice", "invoices")} financed</span>` : FUND && !P.length ? `<span>${pl(FUND.rows.length, "invoice", "invoices")} financed · ${more} more available</span><button class="lnk" type="button" data-act="all">Select all available</button>` : P.length ? `<span>${P.length} selected · ${money(sum(P, r => r.v))}</span><button class="lnk" type="button" data-act="none">Clear</button>` : `<span>${C.length} available for financing</span><button class="lnk" type="button" data-act="all">Select all available</button>`;
  if (S.started) { E.renderHead(); if (S.sel.ashby === "req") E.renderRec(); } };
E.page = {
  head:() => { const P = picked();
    if (PAID) { const F = funded(), paid = F.filter(r => r.pd != null);
      return {title:`Northfield's payments repaid ${money(sum(paid, r => r.pv))} of Kanmon's ${money(sum(F, r => r.v))} advance`, event:"", goal:"Ashby had the cash on the day it asked.",
        figs:[["Advanced", money(sum(F, r => r.v)), "", "tile:adv", `${F.length} ${F.length === 1 ? "invoice" : "invoices"}`, E.tileOn("adv")], ["Repaid", money(sum(paid, r => r.pv)), "", "tile:rep", `${paid.length} ${paid.length === 1 ? "invoice" : "invoices"}`, E.tileOn("rep")]], period:{options:PERIODS, value:V.per}}; }
    if (FUND) { const F = funded();
      return {title:`Kanmon advanced ${money(sum(F, r => r.v))} against ${pl(F.length, "clean invoice", "clean invoices")}; Northfield's payments repay it`, event:"", goal:`Ashby has the cash today, not in ${MAXD} days.`,
        figs:[["Available limit", lim(sum(F, r => r.v)), "", "tile:lim", LIMIT != null ? `Of ${money(LIMIT)} · Kanmon's decision` : "Kanmon's decision not on record", E.tileOn("lim")], ["Advanced today", money(sum(F, r => r.v)), "", "tile:adv", `${F.length} ${F.length === 1 ? "invoice" : "invoices"}${FUND.draws.length > 1 ? ` · ${pl(FUND.draws.length, "advance", "advances")}` : ""}`, E.tileOn("adv")]].concat(C.some(r => !isF(r)) ? [["Selected", money(sum(P, r => r.v)), "", "tile:sel", `${P.length} of ${C.filter(r => !isF(r)).length} not yet financed`, E.tileOn("sel")]] : [], [["Not eligible", money(sum(N, r => r.v)), "warn", "tile:nc", `${N.length} ${N.length === 1 ? "invoice" : "invoices"}`, E.tileOn("nc")]]), period:{options:PERIODS, value:V.per}}; }
    return {title:`${money(sum(C, r => r.v))} in clean Northfield invoices waits up to ${MAXD} days for payment`,
      event:"Store 114's refill invoice is clean and unpaid.", goal:`Ashby gets cash for clean invoices today, not in ${MAXD} days.`,
      figs:[["Available limit", lim(0), "", "tile:lim", LIMIT != null ? "Kanmon's decision" : "Kanmon's decision not on record", E.tileOn("lim")], ["Available for financing", money(sum(C, r => r.v)), "", "tile:clean", `${C.length} ${C.length === 1 ? "invoice" : "invoices"}`, E.tileOn("clean")], ["Selected", money(sum(P, r => r.v)), "", "tile:sel", `${P.length} ${P.length === 1 ? "invoice" : "invoices"}`, E.tileOn("sel")], ["Not eligible", money(sum(N, r => r.v)), "warn", "tile:nc", `${N.length} ${N.length === 1 ? "invoice" : "invoices"}`, E.tileOn("nc")]], period:{options:PERIODS, value:V.per}}; },
  setPeriod:v => { V.per = v; },
  sortLabel:() => "Longest until due first",
  groups:() => [
    {label:"Financing", count:"", rows:[{id:"req", title:"Financing request", text:"Financing request Kanmon", line:FUND && !picked().length ? `${pl(FUND.rows.length, "invoice", "invoices")} financed · ${money(sum(funded(), r => r.v))}` : `${FUND ? pl(FUND.rows.length, "invoice", "invoices") + " financed · " : ""}${picked().length} selected · ${money(sum(picked(), r => r.v))}`, sub:"100% advance, repaid from Northfield's payments"}]},
    ...(V.tab === "not" ? [] : PAID ? [["Short-paid", r => st(r)[0] === "Short-paid"], ["Not paid", r => st(r)[0] === "Not paid"], ["Repaid to Kanmon", r => st(r)[0] === "Repaid to Kanmon"]] : FUND ? [["Financed", r => isF(r)], ["Available for financing", r => !isF(r)]] : [["Available for financing", () => true]]).flatMap(([label, f]) => { const rs = C.filter(f).sort((a, b) => (b.n === D.open) - (a.n === D.open) || b.dd - a.dd || b.v - a.v);
      if (!rs.length) return [];
      const row = r => ({id:r.n, pick:!PAID && !isF(r), title:"Invoice " + r.n, text:"Invoice " + r.n + " " + r.v, line:`${money(r.v)} · ${dueNow(r)}`, sub:rowSub(r), chip:PAID && st(r)[1] === "amber" ? st(r) : null});
      return rs.length > 5 ? [{label, count:String(rs.length), rows:rs.slice(0, 5).map(row)}, {label:label === "Financed" ? "More financed invoices" : "More available invoices", count:String(rs.length - 5), fold:true, rows:rs.slice(5).map(row)}] : [{label, count:String(rs.length), rows:rs.map(row)}]; }),
    ...(V.tab === "avail" ? [] : [{label:"Not eligible", count:String(N.length), rows:N.map(r => ({id:r.n, title:"Invoice " + r.n, text:"Invoice " + r.n + " " + r.why, line:`${money(r.v)} · ${due(r.dd)}`, sub:r.why, chip:["Not eligible", /receiving advice/i.test(r.why) ? "amber" : "red"]}))}])],
  record:id => id === "req" || !id ? reqRec() : invRec(id),
  inTile:(k, id) => { if (id === "req") return true; const r = BY[id], inC = C.includes(r), inN = N.includes(r);
    if (k === "lim") return inC; if (k === "nc") return inN; if (k === "clean") return inC; if (k === "sel") return inC && S.picked.has(id) && !isF(r);
    if (k === "adv") return !!(FUND && FUND.set.has(id)); if (k === "rep") return !!(FUND && FUND.set.has(id) && r.pd != null);
    return true; },
  rules:id => rules().map(x => ({...x, found:id === "req" ? (/^Clean/.test(x.text) ? `${C.length} available for financing, ${N.length} not eligible` : /^Payment terms/.test(x.text) ? `Northfield pays in ${days1(dtp("q").days)} on average` : FUND ? `${pl(FUND.rows.length, "invoice", "invoices")} financed${picked().length ? ` · ${picked().length} selected` : ""}` : `${picked().length} selected`) : (BY[id] && BY[id].why) || "Clean"})),
  questions:() => ["Which invoices can't be financed, and why?", "Which invoices can be financed today?"],
  act
};
/* Aviator's card pressed on the hosted copy records the same request as the page's own button */
(() => { const f0 = window.fetch; if (!f0) return;
  window.fetch = function(url){ const p = f0.apply(this, arguments);
    if (typeof url === "string" && /\/aviator\/[^/]+\/cards\//.test(url)) p.then(r => r.clone().json()).then(j => {
      const card = j && j.card; if (!j || !j.ok || !card || card.action !== "request_funding" || card.state !== "Approved" || PAID || !picked().length) return;
      const r = act("fund"); if (r && r.then) r.then(() => E.render("x")); }).catch(() => {});
    return p; };
})();
E.tips({
  "Financing":"The financing request to Kanmon: the invoices selected, the advance and how Northfield's payments repay it. Source · Kanmon · API",
  "Available limit":"The most Kanmon will advance to Ashby at once, from Kanmon's financing decision, less what is already advanced. Source · Kanmon · API",
  "Available for financing":"Unpaid invoices that pass the clean-invoice test: Northfield's receiving advice covers every order item in full and no application advice rejects the invoice. Source · Trading Grid · Intelligence",
  "Not eligible":"Unpaid invoices that fail the clean-invoice test, each with its reason. Source · Trading Grid · Intelligence",
  "Selected":"Invoices Priya has picked for this financing request.",
  "Advanced today":"What Kanmon advanced against the financed invoices: 100% of each. Source · Kanmon · API",
  "Advanced":"What Kanmon advanced against the financed invoices. Source · Kanmon · API",
  "Repaid":"Northfield's payments passed to Kanmon against financed invoices. Source · remittance advice · EDI 820",
  "Financing request":"Ashby's request to Kanmon for a 100% advance on the selected invoices. Kanmon decides each advance.",
  "Records":"The documents the clean-invoice test read for this invoice.",
  "What is wrong":"The reason this invoice is not eligible, from Northfield's own documents."
});
{ const g0 = E.page.groups; E.page.groups = () => { drawTabs(); return g0(); }; }
E.start();
E.event("Store 114's refill invoice is clean and unpaid.", true);
})();
