
/* P2 Programme readiness. Both sides. Values: the shared demo world at 41c34a0 for Ashby's Wholesale programme with
   Northfield (invitation and agreement, Drop-ship approval version 1 with 12 setup values, Priya's Wholesale entries,
   catalogue upload, 3PL tests at Groveport warehouse, Northfield tests, submission, approval, activation).
   t = minutes from midnight ET on Monday, the page's first day. Nothing changes without a click. */
(function(){
"use strict";
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const $ = s => document.querySelector(s);
const RM = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const pad = n => String(n).padStart(2, "0");
const T = (d, h, m) => d * 1440 + h * 60 + m;
const DAY = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
const hm = t => { const d = ((t % 1440) + 1440) % 1440; return pad(Math.floor(d / 60)) + ":" + pad(d % 60); };
const when = t => DAY[((Math.floor(t / 1440) % 7) + 7) % 7] + " " + hm(t);
const wait = ms => new Promise(r => setTimeout(r, RM() ? 0 : ms));

/* ---------- the programme and its records ---------- */
/* Drop-ship approval, version 1: 12 setup values and their Wholesale class (reuse rule). */
const SETUP = [
  {f:"Company", w:"Ashby Supplier", c:"Reusable"},
  {f:"Contact", w:"Priya Raman", c:"Reusable"},
  {f:"Contact email", w:"priya@ashby.example", c:"Reusable"},
  {f:"Supplier GLN", w:"0614141002085", c:"Reusable", mono:true},
  {f:"Item reference", w:"ASH-MUG-12", c:"Reusable", mono:true},
  {f:"Fulfilment origin", w:"Ashby's 3PL warehouse, parcels", c:"Different for Wholesale", d:"Ashby's 3PL warehouse, cases"},
  {f:"Returns contact", w:"returns@ashby.example", c:"Not applicable", d:"No consumer returns"},
  {f:"Returns address", w:"Ashby's 3PL warehouse", c:"Not applicable", d:"No consumer returns"},
  {f:"Ship methods", w:"Ground, Two-day", c:"Not applicable", d:"Northfield routes freight"},
  {f:"Labels", w:"Parcel labels, printed by the 3PL warehouse", c:"Missing", d:"GS1-128 carton labels, printed by the 3PL warehouse", edit:true},
  {f:"Freight", w:"Northfield's parcel carrier account", c:"Missing", d:"Collect, routing request to Northfield", edit:true},
  {f:"DC appointment", w:null, c:"Missing", d:"DC 2 dock window 06:00 to 14:00", edit:true}];
const CLS = {"Reusable":"brand","Different for Wholesale":"amber","Missing":"amber","Not applicable":""};
const T3 = [
  {route:"Trading Grid", tag:"Warehouse shipping order · EDI 940", test:"Warehouse shipping order", at:T(1,11,20), fr:"Ashby Supplier", to:"Ashby's 3PL warehouse", by:"Ashby · EDI 940"},
  {route:"Trading Grid", tag:"Warehouse shipping advice · EDI 945", test:"Warehouse shipping advice with an SSCC per carton", at:T(1,11,40), fr:"Ashby's 3PL warehouse", to:"Ashby Supplier", by:"Ashby's 3PL warehouse · EDI 945"}];
const TN = [
  {tag:"Purchase order · EDI 850", test:"Purchase order to a test sales order in the Supplier ERP", at:T(1,13,0), fr:"Northfield Retailer", to:"Ashby Supplier", by:"Northfield · EDI 850"},
  {tag:"Order acknowledgment · EDI 855", test:"Order acknowledgment inside 24 hours", at:T(1,13,20), fr:"Ashby Supplier", to:"Northfield Retailer", by:"Ashby · EDI 855"},
  {tag:"Ship notice · EDI 856", test:"Ship notice with an SSCC on every carton", at:T(1,13,40), fr:"Ashby Supplier", to:"Northfield Retailer", by:"Ashby · EDI 856"},
  {tag:"Inventory advice · EDI 846", test:"ASH-MUG-12 · 108 cases available at the 3PL warehouse", at:T(1,14,0), fr:"Ashby Supplier", to:"Northfield Retailer", by:"Ashby · EDI 846"},
  {tag:"Invoice · EDI 810", test:"Invoice with Northfield's PO number", at:T(1,14,20), fr:"Ashby Supplier", to:"Northfield Retailer", by:"Ashby · EDI 810"}];
const DOCS = {
  inv:  {name:"Programme invitation", iface:"API", from:"Northfield Retailer", to:"Ashby Supplier", kv:[["Programme","Wholesale"],["Invited by","Jordan Ellis · Northfield Retailer"],["Existing programme","Drop-ship · live, unchanged"],["Draft from","Drop-ship approval"],["Requirements","Northfield's Wholesale requirements"]]},
  whl:  {name:"Drop-ship approval", iface:"Trading Grid", from:"Northfield Retailer", to:"Ashby Supplier", kv:[["Version","1"],["Approved by","Jordan Ellis"],["Setup values","12"],["Reuse","Same supplier and retailer, Wholesale draft only"]]},
  attr: {name:"Catalogue upload", iface:"Item records", from:"Ashby Supplier", to:"Northfield Retailer", kv:[["Uploaded by","Priya Raman"],["Items","2 · new to Northfield"],["Checked against","GS1 length, check digit and company prefix · quantities in cases"],["Result","2 of 2 compliant"]]},
  sub:  {name:"Wholesale submission", iface:"Trading Grid", from:"Ashby Supplier", to:"Northfield Retailer", kv:[["Submitted by","Priya Raman"],["Setup","12 of 12 values"],["Catalogue","2 of 2 items compliant"],["3PL tests","2 of 2 passed"],["Northfield tests","5 of 5 passed"]]}};
const RULES = [
  {id:"reuse", src:"Trading Grid", text:"Reuse: same supplier and retailer, Wholesale draft only; each Drop-ship value is classified against Northfield's Wholesale requirements."},
  {id:"GS1-1", src:"GS1", text:"Every item number has the GS1 length and check digit: 14 digits for a case GTIN."},
  {id:"GS1-2", src:"GS1", text:"Every item number carries the company prefix of the company that assigned it."},
  {id:"NF-4.14", src:"Northfield guide", text:"Quantities are in cases (CA)."},
  {id:"NF-4.1", src:"Northfield guide", text:"GS1-128 label on every carton; an SSCC is not reused within 18 months."},
  {id:"NF-3.2", src:"Northfield guide", text:"Collect freight: routing request by 11:00 DC local time, two business days before the ready date."},
  {id:"NF-1.4", src:"Northfield guide", text:"Send the order acknowledgment within 24 hours of the purchase order."},
  {id:"NF-4.3", src:"Northfield guide", text:"SSCC on every carton, reported in the ship notice."},
  {id:"NF-4.10", src:"Northfield guide", text:"The invoice's PO reference is the Northfield PO number."},
  {id:"appr", src:"Trading Grid", text:"Wholesale is approved only in Trading Grid, on the setup as submitted."},
  {id:"lapse", src:"Trading Grid", text:"A change to a submitted value lapses the approval; submission and activation recheck the setup."}];

/* st: 0 invitation · 1 setup · 2 catalogue upload · 3 3PL tests · 4 Northfield tests · 5 submit · 6 approve · 7 activate · 8 active */
const F = {st:0, side:"ashby", clock:T(0,9,0), busy:false, work:null, hist:[], vals:{}, cur:"inv", fresh:{}, emph:null};
SETUP.forEach((s, i) => { if (s.edit) F.vals[i] = s.d; });
const H = (t, text, by, doc) => F.hist.push({t, text, by, doc});
H(T(0,9,0), "Wholesale invitation · draft from the Drop-ship approval", "Rule · Jordan Ellis · Trading Grid", "inv");
H(T(0,9,0), "Drop-ship values classified for Wholesale · 5 reusable, 1 different, 3 missing, 3 not applicable", "Rule · Trading Grid", "whl");

/* ---------- shell ---------- */
document.body.insertAdjacentHTML("afterbegin", `
<div class="top" role="banner">
  <div class="mark"><i aria-hidden="true"></i>Trading Grid<span style="font-weight:500"> · Catalogue</span></div>
  <div class="ws" id="ws"></div>
  <div class="sp"></div>
  <div class="clock" id="clock" aria-label="Business clock"></div>
  <button class="tb" id="bHist" type="button">History</button>
  <button class="tb" id="bRules" type="button">Rules</button>
  <div class="acct"><button class="acctb" id="acctb" type="button" aria-haspopup="menu" aria-expanded="false"><span id="acctN"></span><span class="co" id="acctC"></span><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4.5l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>
    <div class="menu" id="menu" role="menu" aria-label="Account">
      <button type="button" role="menuitemradio" data-side="ashby" aria-checked="true"><span class="n">Priya Raman</span><span class="c">Ashby Supplier · Order operations</span></button>
      <button type="button" role="menuitemradio" data-side="northfield" aria-checked="false"><span class="n">Jordan Ellis</span><span class="c">Northfield Retailer · Supplier operations</span></button></div></div>
</div>
<div class="app">
  <div class="head"><div class="tx"><h1 id="title"></h1><p class="ev"><span id="evline"></span><span class="goal" id="goal"></span></p></div></div>
  <div class="split">
    <section class="pane" aria-label="Supplier readiness">
      <div class="ph"><div class="h"><span class="lab">Supplier readiness</span><span id="cnt"></span></div><div class="readbar" id="readbar"><i></i></div></div>
      <div class="list" id="list"></div>
    </section>
    <section class="pane det" aria-label="Wholesale programme" id="det"></section>
  </div>
</div>
<div class="scrim" id="scrim"></div>
<aside class="drawer" id="drawer" role="dialog" aria-modal="true" aria-labelledby="dtitle"><header><h3 id="dtitle"></h3><button class="tb" id="dclose" type="button">Close</button></header><div class="db" id="dbody"></div></aside>
<button class="avb" id="avb" type="button" aria-expanded="false" aria-controls="avp"><span class="avi" aria-hidden="true"></span>Aviator</button>
<aside class="avp" id="avp" role="dialog" aria-label="Aviator"><header><b class="avh"><span class="avi" aria-hidden="true"></span>Aviator</b><button class="tb" id="avclose" type="button">Close</button></header><div class="ab" id="avbody"></div></aside>
<div class="sr" aria-live="polite" id="live"></div>`);
const say = t => { const l = $("#live"); l.textContent = ""; setTimeout(() => { l.textContent = t; }, 30); };
const NF = () => F.side === "northfield";
const missing = () => F.st >= 2 ? 0 : 3;

/* ---------- evidence drawers and tooltips (shared evidence-tips.js, older shell) ---------- */
const P2EV = window.P2EV || {};
const asOf = () => new Date(Date.parse("2026-10-12T04:00:00Z") + F.clock * 60000).toISOString();
E.openDrawer = (t, h) => openDrawer(t, h);
E.TIPSEL = ".drow .nm, .drow .chip, .ow .chip, .ph .lab, .wrong > .lab, p.lab";
E.GLOSSEL = ".r3, .says, .vals, .kv dd, .cb, .ow td";
Object.assign(E.EV_NAMES, {agree:["Programme agreement","Trading Grid"], cls:["Setup classification","Trading Grid"], setup:["Setup entry","Trading Grid"],
  upl:["Catalogue upload","CSV"], corr:["Catalogue correction","Item records"], sub:["Wholesale submission","Trading Grid"], appr:["Wholesale approval","Trading Grid"], act:["Wholesale activation","Trading Grid"]});
/* A record shows once the step that makes it has happened on the page. */
const SHOWN = {agree:() => F.st >= 1, cls:() => F.st >= 1, setup:() => F.st >= 2, upl:() => F.st >= 3 || F.cat >= 1, corr:() => F.st >= 3,
  "940":() => F.st >= 4, "945":() => F.st >= 4, "850":() => F.st >= 5, "855":() => F.st >= 5, "856":() => F.st >= 5, "846":() => F.st >= 5, "810":() => F.st >= 5,
  sub:() => F.st >= 6, appr:() => F.st >= 7, act:() => F.st >= 8};
const evb = (key, title, src, note) => { E.EVNOW = asOf();
  const rows = (P2EV[key] || []).filter(r => (SHOWN[r[0]] || (() => true))()); return E.ev("p2" + key, title, rows, note, src); };
const CATSRC = "Trading Grid · Catalogue", HUB = "Trading Grid · Partner Hub";
const NOINV = "Northfield's invitation record is not linked; the agreement records Ashby's acceptance.";

/* ---------- header ---------- */
function head(){
  const ash = ["Northfield invited Ashby to Wholesale; 3 of 12 setup values are missing.",
    "Northfield invited Ashby to Wholesale; 3 of 12 setup values are missing.",
    "Ashby's Wholesale setup is complete; its catalogue is not uploaded.",
    "Ashby's 2 items meet Northfield's catalogue rules; the 3PL tests have not run.",
    "Ashby's 3PL warehouse passed every test; Northfield's tests have not run.",
    "Ashby's Wholesale setup passed every test and is not yet submitted.",
    "Ashby submitted Wholesale; approval waits on Jordan Ellis.",
    "Northfield approved Ashby's Wholesale setup; activation waits on Jordan Ellis.",
    "Wholesale is active for Ashby; Drop-ship stays live, unchanged."][F.st];
  const nf = F.st < 6 ? "Ashby has not submitted its Wholesale setup; approval opens on submission."
    : ["Ashby submitted Wholesale for approval: 12 of 12 values, every test passed.",
       "Wholesale is approved for Ashby; it is not yet active.",
       "Wholesale is active for Ashby; Drop-ship stays live, unchanged."][F.st - 6];
  $("#title").textContent = NF() ? nf : (F.st === 2 && F.cat === 1 ? "The napkin's GTIN in Ashby's catalogue file fails the GS1 check digit." : ash);
  $("#evline").textContent = NF() ? (F.st < 6 ? "Wholesale invitation sent to Ashby Supplier." : "Ashby's Wholesale submission arrived.") : "Northfield's Wholesale invitation arrived.";
  $("#goal").textContent = " · Add Wholesale from Ashby's approved Drop-ship setup, on one approval record.";
  $("#clock").textContent = when(F.clock) + " ET";
  $("#ws").textContent = NF() ? "Northfield Retailer · Supplier operations" : "Ashby Supplier · Order operations";
  $("#acctN").textContent = NF() ? "Jordan Ellis" : "Priya Raman";
  $("#acctC").textContent = NF() ? "· Northfield Retailer" : "· Ashby Supplier";
  document.querySelectorAll("#menu [data-side]").forEach(b => b.setAttribute("aria-checked", b.dataset.side === F.side));
}

/* ---------- list: the readiness record ---------- */
function rows(){
  const r = [];
  r.push({k:"inv", n:"Programme invitation", v:"Wholesale · Drop-ship live", tag:"Programme invitation · API", chip:F.st >= 1 ? ["Accepted","brand"] : ["Not accepted","amber"]});
  if (!NF() || F.st >= 6) {
    r.push({k:"setup", n:"Setup", v:F.st >= 2 ? "12 of 12 values" : "5 reusable · 1 different · 3 missing · 3 not applicable", tag:"Drop-ship approval", chip:F.st >= 2 ? ["Confirmed","brand"] : ["3 missing","amber"]});
    r.push({k:"attr", n:"Catalogue", v:F.st >= 3 ? "2 of 2 items compliant" : F.cat === 1 ? "1 of 2 items fails" : "Not uploaded", tag:"Catalogue upload · Item records", chip:F.st >= 3 ? ["Compliant","brand"] : F.cat === 1 ? ["GTIN fails","red"] : null});
    r.push({k:"t3", n:"3PL tests", v:F.st >= 4 ? "2 of 2 passed" : "2 test documents", tag:"Trade testing", chip:F.st >= 4 ? ["Passed","brand"] : null});
    r.push({k:"tn", n:"Northfield tests", v:F.st >= 5 ? "5 of 5 passed" : "5 test documents", tag:"Trade testing", chip:F.st >= 5 ? ["Passed","brand"] : null});
  }
  r.push({k:"sub", n:"Submission", v:F.st >= 6 ? "Submitted by Priya Raman" : "Not submitted", tag:"Trading Grid", chip:F.st >= 6 ? ["Submitted","brand"] : null});
  r.push({k:"appr", n:"Approval", v:F.st >= 7 ? "Approved by Jordan Ellis" : F.st === 6 ? "Awaiting Jordan Ellis" : "Opens on submission", tag:"Trading Grid", chip:F.st >= 7 ? ["Approved","brand"] : F.st === 6 ? ["Awaiting Jordan Ellis","amber"] : null});
  r.push({k:"act", n:"Activation", v:F.st >= 8 ? "Activated by Jordan Ellis" : F.st === 7 ? "Awaiting Jordan Ellis" : "After approval", tag:"Trading Grid", chip:F.st >= 8 ? ["Active","brand"] : F.st === 7 ? ["Awaiting Jordan Ellis","amber"] : null});
  return r;
}
function renderList(){
  const r = rows(), ready = r.filter(x => x.chip && x.chip[1] === "brand").length;
  $("#cnt").textContent = `${ready} of ${r.length} ready`;
  $("#list").innerHTML = r.map(x => `<button class="drow${F.fresh[x.k] ? " enter" : ""}" type="button" data-area="${x.k}" aria-current="${F.cur === x.k}"><div class="r1"><span class="nm">${esc(x.n)}</span>${x.chip ? `<span class="chip ${x.chip[1]}">${esc(x.chip[0])}</span>` : ""}</div><div class="r2">${esc(x.v)}</div><div class="r3">${esc(x.tag)}</div></button>`).join("");
  F.fresh = {};
}

/* ---------- detail ---------- */
const tag = (txt, doc) => doc ? `<button class="tag" type="button" data-doc="${doc}">${esc(txt)}</button>` : `<span class="tag" style="text-decoration:none;cursor:default">${esc(txt)}</span>`;
const wr = (v, tags) => `<div class="wr"><div class="v">${v}</div><div class="tags">${tags || ""}</div></div>`;
const detBtn = (key, html) => { const on = !!F[key]; return `<div class="det"><button class="lnk" type="button" data-det="${key}" aria-expanded="${on}">${on ? "Hide details" : "Details"}</button>${on ? `<div class="dbody">${html}</div>` : ""}</div>`; };
const ruleList = ids => ids.map(i => { const r = RULES.find(x => x.id === i); return `<p>${esc(r.text)} <span class="k">· ${esc(r.src)}</span></p>`; }).join("");
const who = line => `<p class="k" style="margin-top:var(--space-2)">Who does what</p><p>${esc(line)}</p>`;
const btnAttr = () => F.busy ? 'aria-disabled="true"' : "";
const working = t => `<div class="readbar"><i></i></div><p class="cb" role="status">${esc(t)}</p>`;

function setupTable(all){
  const conf = F.st >= 2, open = all || F.showCarried;
  const idx = SETUP.map((s, i) => i).filter(i => open || SETUP[i].edit || SETUP[i].c === "Different for Wholesale");
  const more = all ? "" : `<button class="lnk" type="button" data-carried="1" aria-expanded="${!!open}" style="margin-top:var(--space-2)">${open ? "Hide carried values" : "Show 8 carried values"}</button>`;
  return `<div class="tw"><table class="ow"><thead><tr><th>Setup value</th><th>Drop-ship</th><th>Wholesale</th><th>Class</th></tr></thead><tbody>${idx.map(i => { const s = SETUP[i];
    const dv = s.c === "Reusable" ? esc(s.w) : s.edit ? (conf || NF() ? `<b>${esc(F.vals[i])}</b>` : `<input class="qty" style="width:100%;min-width:180px" type="text" data-val="${i}" value="${esc(F.vals[i])}" aria-label="${esc(s.f)}">`) : esc(s.d);
    const wv = s.w == null ? '' : (s.mono ? `<span class="mono">${esc(s.w)}</span>` : esc(s.w));
    return `<tr><td>${esc(s.f)}</td><td>${wv}</td><td>${s.c === "Reusable" && s.mono ? `<span class="mono">${esc(s.w)}</span>` : dv}</td><td><span class="chip ${conf && s.c === "Missing" ? "brand" : CLS[s.c]}">${esc(s.c === "Missing" ? (conf ? "Entered" : "Missing for Wholesale") : s.c)}</span></td></tr>`; }).join("")}</tbody></table></div>${more}`;
}
function testTable(list, done, routes){
  if (routes) return `<p class="lab" style="margin:var(--space-3) 0 0">Trading Grid route</p>` + oneTable(list, done, 0, list.length);
  return oneTable(list, done, 0, list.length);
}
function oneTable(list, done, a, z){
  return `<div class="tw"><table class="ow"><thead><tr><th>Test</th><th>Document</th><th>Result</th></tr></thead><tbody>${list.slice(a, z).map((t, j) => { const i = a + j;
    const shown = done || (F.work && F.work.n > i);
    return `<tr${F.work && F.work.n === i + 1 ? ' class="enter"' : ""}><td>${esc(t.test)}</td><td><button class="tag" type="button" data-test="${list === T3 ? "t3" : "tn"}:${i}">${esc(t.tag)}</button></td><td>${shown ? '<span class="chip brand">Passed</span>' : '<span class="st-muted">Not run</span>'}</td></tr>`; }).join("")}</tbody></table></div>`;
}
const CAT = [{gtin:"10614141000125", name:"Stoneware mug 12 oz", uom:"Case (CA) of 12", sku:"ASH-MUG-12"},{gtin:"10614141000132", name:"Linen napkin 4-pack", uom:"Case (CA) of 24", sku:"ASH-NAP-4"}];
const BADG = "10614141000133";
const gtinOk = g => /^\d{14}$/.test(g) && (10 - [...g.slice(0, 13)].reverse().reduce((t, c, i) => t + (+c) * (i % 2 ? 1 : 3), 0) % 10) % 10 === +g[13] && g.startsWith("10614141");
function catTable(done){
  const found = !done && F.cat === 1;
  if (!done && !found) return `<div class="tw"><table class="ow"><thead><tr><th>GTIN (UPC)</th><th>Product name</th><th>UOM</th></tr></thead><tbody><tr><td colspan="3"><span class="st-muted">No items uploaded</span></td></tr></tbody></table></div>`;
  return `<div class="tw"><table class="ow"><thead><tr><th>GTIN (UPC)</th><th>Product name</th><th>UOM</th><th>Catalogue rules</th></tr></thead><tbody>${CAT.map((c, i) => { const bad = found && i === 1;
    const g = bad ? (NF() ? `<span class="mono">${BADG}</span>` : `<input class="qty mono" id="gtin" style="width:100%;min-width:170px" type="text" inputmode="numeric" value="${esc(F.gtin == null ? BADG : F.gtin)}" aria-label="GTIN for ${esc(c.name)}">`) : `<span class="mono">${c.gtin}</span>`;
    return `<tr><td>${g}</td><td>${esc(c.name)}<div class="cb">${c.sku}</div></td><td>${esc(c.uom)}</td><td>${bad ? '<span class="chip red">Check digit fails</span>' : '<span class="chip brand">Compliant</span>'}</td></tr>`; }).join("")}</tbody></table></div>${F.catErr ? `<p class="warn" role="alert">${esc(F.catErr)}</p>` : ""}`;
}
function summary(){
  return wr(`<b>Setup</b> · 12 of 12 values`, tag("Drop-ship approval", "whl") + evb("setup", "Setup", CATSRC))
    + wr(`<b>Catalogue</b> · 2 of 2 items compliant`, tag("Catalogue upload · Item records", "attr") + evb("cat", "Catalogue", CATSRC))
    + wr(`<b>3PL tests</b> · 2 of 2 passed`, `<button class="tag" type="button" data-area="t3">Trade testing</button>` + evb("t3", "3PL tests"))
    + wr(`<b>Northfield tests</b> · 5 of 5 passed`, `<button class="tag" type="button" data-area="tn">Trade testing</button>` + evb("tn", "Northfield tests"));
}
function facts(){
  if (NF() && F.st < 6) return wr(`<b>Wholesale invitation</b> · sent to Ashby Supplier · ${F.st >= 1 ? "accepted by Priya Raman" : "not yet accepted"}`, tag("Programme invitation · API", "inv") + evb("inv", "Wholesale invitation", HUB, F.st >= 1 ? null : NOINV))
    + wr(`<b>Ashby's setup</b> · not submitted`, "");
  if (F.st === 0) return wr(`<b>Wholesale invitation</b> · from Jordan Ellis · draft from the Drop-ship approval`, tag("Programme invitation · API", "inv") + evb("inv", "Wholesale invitation", HUB, NOINV))
    + wr(`<b>Drop-ship</b> · live, unchanged`, tag("Drop-ship approval", "whl"));
  if (F.st === 1) return wr(`<b>Drop-ship approval</b> · 12 setup values classified for Wholesale`, tag("Drop-ship approval", "whl") + evb("setup", "Setup", CATSRC));
  if (F.st === 2) return wr(`<b>Setup</b> · 12 of 12 values confirmed by Priya Raman`, tag("Drop-ship approval", "whl") + evb("setup", "Setup", CATSRC)) + wr(`<b>Catalogue</b> · ${F.cat === 1 ? "file uploaded by Priya Raman · 2 items" : "not uploaded"}`, tag("Catalogue upload · Item records") + (F.cat === 1 ? evb("cat", "Catalogue", CATSRC) : ""));
  if (F.st === 3) return wr(`<b>Catalogue</b> · 2 of 2 items compliant`, tag("Catalogue upload · Item records", "attr") + evb("cat", "Catalogue", CATSRC)) + wr(`<b>Fulfilment origin</b> · Ashby's 3PL warehouse`, tag("Drop-ship approval", "whl"));
  if (F.st === 4) return wr(`<b>3PL tests</b> · 2 of 2 passed`, `<button class="tag" type="button" data-area="t3">Trade testing</button>` + evb("t3", "3PL tests"));
  return summary();
}
function card(){
  const nf = NF();
  if (nf && F.st < 6) return `<div class="act"><div class="th"><span class="tt">Ashby's Wholesale setup</span><span class="chip">Not submitted</span></div><p class="vals">Draft held by Ashby</p>${detBtn("dn0", ruleList(["appr"]))}</div>`;
  if (F.st === 0) return `<div class="act"><div class="th"><span class="tt">Accept the Wholesale invitation</span><span class="chip live">Ready</span></div>
    <p class="vals">Wholesale · invited by Jordan Ellis · Drop-ship live, unchanged</p>
    ${detBtn("d0", ruleList(["reuse","appr"]) + who("Person · Priya Raman · Trading Grid"))}</div>`;
  if (F.st === 1) return `<div class="act amber"><div class="th"><span class="tt">Confirm Ashby's Wholesale setup</span><span class="chip amber">3 missing</span></div>${setupTable()}
    <p class="vals">${evb("setup", "Setup", CATSRC)}</p>
    <p class="reason"><b>Reason.</b> The reuse rule carries 5 Drop-ship values, changes the fulfilment origin and drops 3 parcel values; Wholesale needs carton labels, freight routing and a DC appointment.</p>
    ${detBtn("d1", ruleList(["reuse","NF-4.1","NF-3.2"]) + who("Rule · Priya Raman · Trading Grid"))}</div>`;
  if (F.st === 2 && F.cat === 1) return `<div class="act red"><div class="th"><span class="tt">Correct the napkin's GTIN</span><span class="chip red">1 of 2 items fails</span></div>${catTable(false)}
    <p class="vals">${evb("cat", "Catalogue", CATSRC)}</p>
    <p class="reason"><b>Reason.</b> ${BADG} ends in 3; its GS1 check digit is 2.</p>
    ${detBtn("d2b", ruleList(["GS1-1","GS1-2","NF-4.14"]) + who("Rule · Priya Raman · Item records"))}</div>`;
  if (F.st === 2) return `<div class="act"><div class="th"><span class="tt">Upload Ashby's Wholesale catalogue</span><span class="chip">Not uploaded</span></div>${catTable(false)}${F.work && F.work.k === "attr" ? working("Checking the uploaded items against Northfield's catalogue rules") : ""}
    ${detBtn("d2", ruleList(["GS1-1","GS1-2","NF-4.14"]) + who("Rule · Priya Raman · Item records"))}</div>`;
  if (F.st === 3) return `<div class="act"><div class="th"><span class="tt">Run 3PL tests · Trade testing</span><span class="chip">Not run</span></div>${testTable(T3, false, true)}${F.work && F.work.k === "t3" ? working("Testing with Ashby's 3PL warehouse") : ""}
    ${detBtn("d3", `<p>Trading Grid carries the warehouse shipping order and advice by EDI. <span class="k">· Trade testing</span></p>` + ruleList(["NF-4.1","NF-4.3"]) + who("Rule · Priya Raman · Trading Grid"))}</div>`;
  if (F.st === 4) return `<div class="act"><div class="th"><span class="tt">Run Northfield tests · Trade testing</span><span class="chip">Not run</span></div>${testTable(TN, false, false)}${F.work && F.work.k === "tn" ? working("Testing with Northfield") : ""}
    ${detBtn("d4", ruleList(["NF-1.4","NF-4.3","NF-4.10"]) + who("Rule · Priya Raman · Trading Grid"))}</div>`;
  if (F.st === 5) return `<div class="act"><div class="th"><span class="tt">Submit Wholesale for approval</span><span class="chip live">Ready to submit</span></div>
    <p class="vals">12 of 12 values · 2 of 2 items compliant · 3PL tests 2 of 2 · Northfield tests 5 of 5</p>
    ${detBtn("d5", ruleList(["appr","lapse"]) + who("Person · Priya Raman · Trading Grid"))}</div>`;
  if (F.st === 6) return nf ? `<div class="act amber"><div class="th"><span class="tt">Approve Ashby's Wholesale setup</span><span class="chip amber">Ready for review</span></div>
    <p class="vals">Unchanged since submission · 12 of 12 values · every test passed · ${evb("sub", "Wholesale submission", HUB)}</p>
    <p class="reason"><b>Reason.</b> Ashby's setup names every value Northfield's Wholesale requirements need, its 2 items are compliant and both test suites passed.</p>
    ${detBtn("dn6", ruleList(["NF-4.1","NF-3.2","appr","lapse"]) + `<p class="k" style="margin-top:var(--space-2)">Records read</p><p>${tag("Wholesale submission","sub")}</p>` + who("Rule · Jordan Ellis · Trading Grid"))}</div>`
    : `<div class="act"><div class="th"><span class="tt">Wholesale submitted</span><span class="chip brand">Submitted</span></div><p class="vals">12 of 12 values · every test passed · sent to Jordan Ellis · ${evb("sub", "Wholesale submission", HUB)}</p>${detBtn("d6", ruleList(["appr","lapse"]))}</div>`;
  if (F.st === 7) return nf ? `<div class="act"><div class="th"><span class="tt">Activate Wholesale for Ashby</span><span class="chip brand">Approved</span></div>
    <p class="vals">Approved by Jordan Ellis · setup unchanged since approval · Drop-ship live · ${evb("appr", "Wholesale approval", HUB)}</p>
    ${detBtn("dn7", ruleList(["lapse"]) + who("Person · Jordan Ellis · Trading Grid"))}</div>`
    : `<div class="act"><div class="th"><span class="tt">Wholesale approved by Jordan Ellis</span><span class="chip amber">Awaiting activation</span></div><p class="vals">Approved on the setup as submitted · ${evb("appr", "Wholesale approval", HUB)}</p>${detBtn("d7", ruleList(["appr","lapse"]))}</div>`;
  return "";
}
function banner(){
  if (F.st !== 8) return "";
  return `<div class="bnr enter"><div class="bt">Wholesale activated by Jordan Ellis</div><p>Approved and activated in Trading Grid on the setup Ashby submitted. ${evb("act", "Wholesale activation", HUB)}</p><p>Drop-ship stays live, unchanged. Remaining: Ashby's first Wholesale order.</p><a class="nextch" href="https://tg-retail-demo-mcp.onrender.com/p/p22">Next: Trading view</a></div>`;
}
function chipHead(){
  if (NF() && F.st < 6) return ["Not submitted",""];
  if (F.st === 2 && F.cat === 1) return ["1 GTIN fails","red"];
  return [["Invitation received","live"],["3 missing","amber"],["Setup confirmed","live"],["Not tested","live"],["3PL tests passed","live"],["Ready to submit","live"],[NF() ? "Ready for review" : "Awaiting Jordan Ellis","amber"],[NF() ? "Ready to activate" : "Awaiting activation", NF() ? "live" : "amber"],["Active","brand"]][F.st];
}
function actionBar(){
  const nf = NF();
  const bar = (id, label, line, cb) => `<div class="ab2"><button class="btn" type="button" id="${id}" ${btnAttr()}>${label}</button><div class="says"><div>${line}</div>${cb ? `<div class="cb">${cb}</div>` : ""}</div></div>`;
  const note = t => `<div class="ab2"><p class="says">${t}</p></div>`;
  if (nf) {
    if (F.st < 6) return note("Nothing to approve yet.");
    if (F.st === 6) return bar("bAppr", "Approve Wholesale", "Records Northfield's approval of Ashby's Wholesale setup as submitted. Activation stays a separate step.", "Without approval, Ashby cannot trade Wholesale with Northfield.");
    if (F.st === 7) return bar("bAct", "Activate Wholesale", "Activates Wholesale for Ashby Supplier at Northfield. Drop-ship stays live, unchanged.", "Without activation, Wholesale stays approved and inactive.");
    return note("Wholesale is active for Ashby Supplier.");
  }
  if (F.st === 0) return bar("bAcc", "Accept invitation", "Records Ashby's Wholesale agreement with Northfield. Drop-ship stays live, unchanged.", "Without acceptance, the invitation stays open.");
  if (F.st === 1) return bar("bSet", "Confirm setup", "Saves the 12 setup values to Ashby's Wholesale draft. Nothing goes to Northfield until you submit.", "Without confirmation, the draft stays at 3 missing values.");
  if (F.st === 2 && F.cat === 1) return bar("bFix", "Save and check", "Saves the GTIN to Ashby's Wholesale catalogue in Item records and checks every item again.", "Without a fix, the napkin cannot be submitted for Wholesale.");
  if (F.st === 2) return bar("bAttr", "Upload file", "Uploads Ashby's items to its Wholesale catalogue for Northfield in Item records and checks each against Northfield's catalogue rules.", "Without the catalogue, the setup cannot be submitted.");
  if (F.st === 3) return bar("bT3", "Run 3PL tests", "Sends a test warehouse shipping order to Ashby's 3PL warehouse, which answers with a warehouse shipping advice.", "Without the tests, the setup cannot be submitted.");
  if (F.st === 4) return bar("bTN", "Run Northfield tests", "Receives a test purchase order from Northfield as a test sales order in the Supplier ERP, then sends the order acknowledgment, ship notice, inventory advice and invoice back.", "Without the tests, the setup cannot be submitted.");
  if (F.st === 5) return bar("bSub", "Submit for approval", "Sends Ashby's Wholesale setup, catalogue and test results to Jordan Ellis at Northfield.", "Without a submission, Northfield cannot approve Wholesale.");
  if (F.st === 6) return note("Northfield approves and activates Wholesale in Trading Grid.");
  if (F.st === 7) return note("Activation follows in Trading Grid.");
  return note("Wholesale is active with Northfield.");
}
function meta(){ const base = "Northfield Retailer · Drop-ship live · ";
  if (F.st >= 8) return base + "activated by Jordan Ellis"; if (F.st === 7) return base + "approved by Jordan Ellis"; if (F.st === 6) return base + "submitted by Priya Raman";
  return NF() ? base + "not submitted" : base + "draft from the Drop-ship approval"; }
function paneBody(){
  const v = F.cur && F.cur !== NEXT[F.st] ? areaView(F.cur) : null;
  if (!v) return `${banner()}<div class="wrong" style="margin-top:0"><span class="lab">Records</span>${facts()}</div>${card()}`;
  const cur = rows().find(x => x.k === NEXT[F.st]);
  return `<div class="wrong enter" style="margin-top:0"><span class="lab">${esc(v[0])}</span>${v[1]}</div><button class="lnk" type="button" data-area="${NEXT[F.st]}">Back to ${esc(cur ? cur.n : "current step")}</button>`;
}
function renderDet(){
  const c = chipHead();
  $("#det").innerHTML = `<div class="dh"><div class="rh"><h2 id="rech" tabindex="-1">Wholesale · Ashby Supplier</h2><span class="chip ${c[1]}">${esc(c[0])}</span>${F.st === 1 && !NF() ? '<span class="rt">Carton labels and freight routing</span>' : ""}</div><div class="meta">${esc(meta())}</div></div>
  <div class="db2">${paneBody()}</div>${actionBar()}`;
}
function render(){ head(); renderList(); renderDet(); if ($("#avp").classList.contains("on")) mountAv(); }

/* ---------- drawer ---------- */
let from = null;
function openDrawer(title, html){ from = document.activeElement; $("#dtitle").textContent = title; $("#dbody").innerHTML = html; $("#drawer").classList.add("on"); $("#scrim").classList.add("on"); $("#dclose").focus(); }
function closeDrawer(){ if (!$("#drawer").classList.contains("on")) return; $("#drawer").classList.remove("on"); $("#scrim").classList.remove("on"); if (from && document.body.contains(from)) from.focus(); }
const kv = rows => `<dl class="kv">${rows.map(r => `<dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd>`).join("")}</dl>`;
function openDoc(k){ const d = DOCS[k]; if (!d) return; openDrawer(d.name, kv([["Document", d.name],["Interface", d.iface],["From", d.from],["To", d.to]].concat(d.kv))); }
function areaView(k){
  const A = (t, h) => [t, h], D = k => { const d = DOCS[k]; return d ? A(d.name, kv([["Document", d.name],["Interface", d.iface],["From", d.from],["To", d.to]].concat(d.kv))) : null; };
  const P = h => `<p class="vals">${h}</p>`;
  if (k === "inv") { const d = D("inv"); return [d[0], d[1] + P(evb("inv", "Wholesale invitation", HUB, F.st >= 1 ? null : NOINV))]; }
  if (k === "setup") return A("Setup", kv([["Source","Drop-ship approval, version 1"],["Reuse","Same supplier and retailer, Wholesale draft only"]]) + setupTable(false) + P(evb("setup", "Setup", CATSRC)));
  if (k === "attr") return A("Catalogue", (F.st >= 3 ? kv(DOCS.attr.kv) : "") + catTable(F.st >= 3) + (F.st >= 3 || F.cat ? P(evb("cat", "Catalogue", CATSRC)) : ""));
  if (k === "t3") return A("3PL tests", testTable(T3, F.st >= 4, true) + (F.st >= 4 ? P(evb("t3", "3PL tests")) : ""));
  if (k === "tn") return A("Northfield tests", testTable(TN, F.st >= 5, false) + (F.st >= 5 ? P(evb("tn", "Northfield tests")) : ""));
  if (k === "sub") { if (F.st < 6) return A("Submission", kv([["State","Not submitted"]])); const d = D("sub"); return [d[0], d[1] + P(evb("sub", "Wholesale submission", HUB))]; }
  if (k === "appr") return A("Approval", kv([["Owner","Jordan Ellis · Northfield"],["Where","Trading Grid"],["State", F.st >= 7 ? "Approved by Jordan Ellis" : F.st === 6 ? "Awaiting Jordan Ellis" : "Opens on submission"]]) + (F.st >= 7 ? `<p class="vals">${evb("appr", "Wholesale approval", HUB)}</p>` : ""));
  if (k === "act") return A("Activation", kv([["Owner","Jordan Ellis · Northfield"],["State", F.st >= 8 ? "Active" : F.st === 7 ? "Awaiting Jordan Ellis" : "After approval"],["Drop-ship","Live, unchanged"]]) + (F.st >= 8 ? `<p class="vals">${evb("act", "Wholesale activation", HUB)}</p>` : ""));
}
function openHistory(){ const items = F.hist.filter(h => h.t <= F.clock && (!NF() || !/^Ashby draft|^Setup|^Catalogue|^3PL|^Northfield test/.test(h.text) || F.st >= 6)).sort((a, b) => b.t - a.t); openDrawer("History", `<ul class="hi">${items.map(h => `<li><span class="tm">${esc(when(h.t))}</span><span>${h.doc ? `<button class="tag" style="font-size:var(--ui-fs-body);color:var(--text-heading)" type="button" data-doc="${h.doc}">${esc(h.text)}</button>` : esc(h.text)}<br><span class="by">${esc(h.by)}</span></span></li>`).join("")}</ul>`); }
function openRules(){
  const cat = F.st >= 3 ? "2 of 2 items compliant" : "Not checked", t5 = F.st >= 5 ? "Passed in Northfield's tests" : "Tested in Northfield's tests";
  const here = {reuse: "5 reusable, 1 different, 3 missing, 3 not applicable", "GS1-1": cat, "GS1-2": cat, "NF-4.14": cat,
    "NF-4.1": F.st >= 2 ? "Carton labels named" : "Labels missing", "NF-3.2": F.st >= 2 ? "Freight routing named" : "Freight missing",
    "NF-1.4": t5, "NF-4.3": F.st >= 5 ? "Passed in both test suites" : "Tested in both suites", "NF-4.10": t5, appr: F.st >= 7 ? "Approved by Jordan Ellis in Trading Grid" : "Not approved", lapse: F.st >= 6 ? "Setup unchanged since submission" : "Not submitted"};
  openDrawer("Rules for Wholesale", RULES.map(r => `<div class="rl"><div class="s">${esc(r.src)}</div><div>${esc(r.text)}</div><div class="f">Here: ${esc(here[r.id])}</div></div>`).join(""));
}

/* ---------- Aviator ---------- */
const C = window.TG_AVIATOR;
C.side = () => F.side;
C.asOf = () => new Date(Date.parse("2026-10-12T04:00:00Z") + F.clock * 60000).toISOString();
C.context = () => "Wholesale programme, Ashby Supplier at Northfield Retailer";
const AVQ = {ashby:["Which Drop-ship setup values carry over to Wholesale?", "Which items are not ready for Wholesale?"],
  northfield:["Has Ashby's setup changed since it was submitted?", "Which tests has Ashby passed?"]};
function mountAv(){ C.mount($("#avbody"), {questions: s => AVQ[s] || AVQ[F.side], side: () => F.side}); }
function toggleAv(on){ const p = $("#avp"), b = $("#avb"); on = on == null ? !p.classList.contains("on") : on; if (on) mountAv(); p.classList.toggle("on", on); b.setAttribute("aria-expanded", on); if (on) $("#avclose").focus(); else b.focus(); }

/* ---------- clicks: each one moves the story ---------- */
async function run(fn){ if (F.busy || Date.now() < (F.lockUntil || 0)) return; F.busy = true; renderDet(); try { await fn(); } finally { F.busy = false; F.work = null; F.lockUntil = Date.now() + 500; render(); const b = document.querySelector("#det .ab2 .btn:not([aria-disabled])"); if (b) b.focus({preventScroll:true}); else $("#rech").focus({preventScroll:true}); } }
const NEXT = ["inv","setup","attr","t3","tn","sub","appr","act","act"];
const fresh = (...ks) => { ks.forEach(k => { F.fresh[k] = 1; }); F.cur = NEXT[F.st]; };
const accept = () => run(async () => {
  F.st = 1; fresh("inv");
  H(T(0,9,0), "Wholesale invitation accepted · agreement recorded with Northfield", "Person · Priya Raman · Trading Grid", "inv");
  say("Invitation accepted. 3 setup values are missing for Wholesale.");
});
const confirmSetup = () => {
  const empty = SETUP.map((s, i) => s.edit && !String(F.vals[i] || "").trim() ? s.f : null).filter(Boolean);
  if (empty.length) { say("Enter " + empty.join(", ").toLowerCase() + " to confirm the setup."); const i = document.querySelector(`[data-val="${SETUP.findIndex(s => s.f === empty[0])}"]`); if (i) i.focus(); return; }
  return confirmRun();
};
const confirmRun = () => run(async () => {
  F.st = 2; F.clock = T(0,9,0); fresh("setup");
  H(T(0,9,0), "Setup confirmed · 12 of 12 values · 3 entered by Priya Raman", "Rule · Priya Raman · Trading Grid");
  say("Setup confirmed: 12 of 12 values.");
});
const checkAttr = () => run(async () => {
  F.work = {k:"attr"}; renderDet(); await wait(900);
  F.cat = 1; fresh("attr");
  H(T(0,9,0), "Catalogue file uploaded · 2 new items · napkin GTIN fails the GS1 check digit", "Rule · Priya Raman · Item records", "attr");
  say("Catalogue uploaded: 1 of 2 items fails the GS1 check digit.");
});
const fixCat = () => {
  const g = String(F.gtin == null ? BADG : F.gtin).trim();
  if (!gtinOk(g)) { F.catErr = /^\d{14}$/.test(g) ? (g.startsWith("10614141") ? "Check digit still fails." : "Outside Ashby's prefix 0614141.") : "Enter 14 digits."; renderDet(); const i = $("#gtin"); if (i) i.focus(); say(F.catErr); return; }
  return run(async () => {
    F.catErr = null; F.work = {k:"attr"}; renderDet(); await wait(700);
    F.clock = T(0,9,10); F.st = 3; F.cat = 2; fresh("attr");
    H(T(0,9,10), "Napkin GTIN corrected to " + g + " · 2 of 2 items compliant", "Rule · Priya Raman · Item records", "attr");
    say("Catalogue compliant: 2 of 2 items.");
  });
};
async function tests(list, k){
  for (let i = 0; i < list.length; i++) { F.work = {k, n:i + 1}; F.clock = list[i].at; head(); renderDet(); await wait(260); }
}
const run3 = () => run(async () => {
  F.work = {k:"t3", n:0}; renderDet(); await wait(300);
  await tests(T3, "t3");
  T3.forEach(t => H(t.at, "3PL test passed · " + t.test, t.by));
  F.st = 4; fresh("t3");
  say("3PL tests passed: 2 of 2.");
});
const runN = () => run(async () => {
  F.work = {k:"tn", n:0}; renderDet(); await wait(300);
  await tests(TN, "tn");
  TN.forEach(t => H(t.at, "Northfield test passed · " + t.test, t.by));
  F.st = 5; fresh("tn");
  say("Northfield tests passed: 5 of 5.");
});
const submit = () => run(async () => {
  F.clock = T(2,11,0); F.st = 6; fresh("sub");
  H(T(2,11,0), "Wholesale submitted to Northfield for approval · setup, catalogue and tests", "Person · Priya Raman · Trading Grid", "sub");
  say("Submitted to Northfield. Awaiting Jordan Ellis.");
});
const approve = () => run(async () => {
  F.clock = T(3,10,0); F.st = 7; fresh("appr");
  H(T(3,10,0), "Wholesale approved for Ashby Supplier on the setup as submitted", "Rule · Jordan Ellis · Trading Grid");
  say("Wholesale approved by Jordan Ellis.");
});
const activate = () => run(async () => {
  F.clock = T(3,16,0); F.st = 8; fresh("act");
  H(T(3,16,0), "Wholesale activated for Ashby Supplier · Drop-ship live, unchanged", "Person · Jordan Ellis · Trading Grid");
  say("Wholesale activated by Jordan Ellis.");
});

function menu(on){ const mn = $("#menu"), b = $("#acctb"); mn.classList.toggle("on", on); b.setAttribute("aria-expanded", on); if (on) mn.querySelector('[aria-checked="true"]').focus(); }
function switchSide(s){ if (F.busy || s === F.side) return; F.side = s; F.cur = NEXT[F.st]; render(); say(s === "northfield" ? "Jordan Ellis, Northfield Retailer" : "Priya Raman, Ashby Supplier"); }
document.body.addEventListener("click", e => {
  const t = e.target.closest("button"); if (!t) { if (!e.target.closest(".acct")) menu(false); return; }
  if (t.closest("#avbody")) return;
  if (t.id === "acctb") { menu(!$("#menu").classList.contains("on")); return; }
  if (t.closest("#menu")) { menu(false); switchSide(t.dataset.side); $("#acctb").focus(); return; }
  menu(false);
  if (t.getAttribute("aria-disabled") === "true") return;
  if (t.dataset.area) { closeDrawer(); F.cur = t.dataset.area; renderList(); renderDet(); $("#rech").focus({preventScroll:true}); return; }
  if (t.dataset.doc) { openDoc(t.dataset.doc); return; }
  if (t.dataset.test) { const [k, i] = t.dataset.test.split(":"), x = (k === "t3" ? T3 : TN)[+i], done = k === "t3" ? F.st >= 4 : F.st >= 5;
    openDrawer("Trade testing", kv([["Test", x.test],["Interface", x.tag],["From", x.fr],["To", x.to],["Result", done ? "Passed" : "Not run"]])); return; }
  if (t.dataset.carried) { F.showCarried = !F.showCarried; renderDet(); const b = document.querySelector("[data-carried]"); if (b) b.focus(); return; }
  if (t.dataset.det) { F[t.dataset.det] = !F[t.dataset.det]; renderDet(); const b = document.querySelector(`[data-det='${t.dataset.det}']`); if (b) b.focus(); return; }
  const map = {bAcc:accept, bSet:confirmSetup, bAttr:checkAttr, bFix:fixCat, bT3:run3, bTN:runN, bSub:submit, bAppr:approve, bAct:activate};
  if (map[t.id]) { map[t.id](); return; }
  if (t.id === "bHist") { openHistory(); return; }
  if (t.id === "bRules") { openRules(); return; }
  if (t.id === "dclose") { closeDrawer(); return; }
  if (t.id === "avb") { toggleAv(); return; }
  if (t.id === "avclose") { toggleAv(false); return; }
});
document.body.addEventListener("input", e => { if (e.target.id === "gtin") F.gtin = e.target.value; const i = e.target.dataset && e.target.dataset.val; if (i != null) F.vals[i] = e.target.value; });
$("#scrim").addEventListener("click", closeDrawer);
document.addEventListener("keydown", e => { if (e.key === "Escape") { if ($("#menu").classList.contains("on")) { menu(false); $("#acctb").focus(); } else if ($("#avp").classList.contains("on")) toggleAv(false); else closeDrawer(); } });

/* ---------- tooltips: every metric label and concept, with its definition and source ---------- */
const HUBS = " Source · Trading Grid · Partner Hub", CATS = " Source · Trading Grid · Catalogue", TT = " Source · Trading Grid · Trade testing";
E.tips({
  "Supplier readiness": "Each step the supplier completes before the retailer can approve a new programme." + HUBS,
  "Programme invitation": "The retailer's offer to trade with the supplier in a new programme." + HUBS,
  "Setup": "The supplier's setup values for the programme, carried from its approved first programme where they apply." + CATS,
  "Catalogue": "The supplier's items for the programme, checked against the retailer's catalogue rules." + CATS,
  "3PL tests": "Test exchanges between the supplier and its 3PL warehouse on the Trading Grid route." + TT,
  "Northfield tests": "Test documents exchanged with the retailer before live trading." + TT,
  "Submission": "The supplier's setup, catalogue and test results sent for the retailer's approval." + HUBS,
  "Approval": "The retailer's decision on the setup as submitted. A change to a submitted value cancels it." + HUBS,
  "Activation": "Turns on trading in the programme after approval, so purchase orders can flow." + HUBS,
  "Setup value": "One field the retailer's programme requires, such as labels or freight." + CATS,
  "Drop-ship": "The value approved for Ashby's live Drop-ship programme." + CATS,
  "Wholesale": "The value Ashby's Wholesale setup will carry." + CATS,
  "Class": "How the reuse rule treats the Drop-ship value for Wholesale: reusable, different, missing or not applicable. Source · Trading Grid · reuse rule",
  "Reusable": "The Drop-ship value meets the Wholesale requirement as it is. Source · Trading Grid · reuse rule",
  "Different for Wholesale": "Wholesale needs a different value for this field. Source · Trading Grid · reuse rule",
  "Missing for Wholesale": "Wholesale requires a value Drop-ship never needed. Source · Trading Grid · reuse rule",
  "Not applicable": "Wholesale does not use this field. Source · Trading Grid · reuse rule",
  "Entered": "The supplier entered the missing value for Wholesale." + CATS,
  "GTIN (UPC)": "The item's Global Trade Item Number from the uploaded file." + CATS,
  "Product name": "The item name from the uploaded file." + CATS,
  "UOM": "Unit of measure the retailer orders in; Northfield orders in cases (CA). Source · Northfield guide",
  "Catalogue rules": "GS1 length, check digit and company prefix, and quantities in cases." + CATS,
  "Compliant": "The item passes every catalogue rule." + CATS,
  "Check digit fails": "The GTIN's last digit does not match the GS1 check digit calculation." + CATS,
  "Test": "What the test exchange proves." + TT,
  "Document": "The business document exchanged in the test. Source · Trading Grid · Insights",
  "Result": "Passed or not run, from the test record." + TT,
  "Passed": "The test document was exchanged and met every rule it was tested against." + TT,
  "Confirmed": "The supplier confirmed all setup values." + CATS,
  "Records": "The documents and records behind the current step." + " Source · Trading Grid · Insights",
  "Trading Grid route": "Test documents that travel through Trading Grid between Ashby and its 3PL warehouse." + TT,
  "Fulfilment origin": "Where Wholesale orders ship from." + CATS,
  "Wholesale invitation": "The retailer's offer to trade with the supplier in its Wholesale programme." + HUBS});

render();
setTimeout(() => $("#readbar").classList.add("gone"), RM() ? 0 : 950);
})();
