
/* P4 Marketplace to Wholesale. Both sides, Ashby first (owner decision, 27 November: invitation, then catalogue, then the
   check on arrival). Values: the shared demo world (Jordan's Wholesale invitation 27 Sep 10:00, Priya's acceptance 10:20,
   Ashby's catalogue 10:30, the GS1 check on its arrival 10:35, approval version 1 at 14:50, activation 15:00, NR-449510 at 08:05
   on 28 Sep, acknowledgment 08:50, Ashby's inventory advice to Northfield 08:55 and to Northfield Marketplace 08:56).
   t = minutes from midnight ET on Sunday 27 September. Nothing changes without a click. */
(function(){
"use strict";
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const $ = s => document.querySelector(s);
const RM = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const money = n => "$" + Number(n).toLocaleString("en-US", {minimumFractionDigits:2, maximumFractionDigits:2});
const pad = n => String(n).padStart(2, "0");
const T = (d, h, m) => d * 1440 + h * 60 + m;
const DAY = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const hm = t => { const d = ((t % 1440) + 1440) % 1440; return pad(Math.floor(d / 60)) + ":" + pad(d % 60); };
const when = t => DAY[((Math.floor(t / 1440) % 7) + 7) % 7] + " " + hm(t);
const wait = ms => new Promise(r => setTimeout(r, RM() ? 0 : ms));

/* ---------- the items and records ---------- */
const ITEMS = [
  {sku:"ASH-BWL-4", name:"Stoneware bowl set of 4", pack:"Case of 6", item:"448150", whl:"10614141000231", mkt:"10614141000231", price:72.00, qty:120, avail:290},
  {sku:"ASH-TBC-1", name:"Linen tablecloth", pack:"Case of 6", item:"448151", whl:"10614141000248", mkt:"10614142000223", price:64.80, qty:48, avail:138}];
const PO_VALUE = 120 * 72 + 48 * 64.80;
const GS1 = /^\d{14}$/;
const checkDigit = g => { const d = g.slice(0, 13).split("").map(Number); let s = 0; d.reverse().forEach((x, i) => { s += x * (i % 2 ? 1 : 3); }); return (10 - s % 10) % 10; };
const DOCS = {
  inv: {name:"Programme invitation", iface:"API", from:"Northfield Retailer", to:"Ashby Supplier", kv:[["Programme","Wholesale"],["Invited by","Jordan Ellis"],["Items","Stoneware bowl set of 4 · Linen tablecloth"],["Setup values","12"],["Item rules","GS1 length, check digit and company prefix · on Northfield's item list"],["Marketplace","Live, unchanged"]]},
  cat: {name:"Catalogue", iface:"Item records", from:"Ashby Supplier", to:"Northfield Retailer", kv:[["Sent by","Priya Raman"],["Programme","Wholesale"],["ASH-BWL-4","GTIN 10614141000231"],["ASH-TBC-1","GTIN 10614141000248"]]},
  appr:{name:"Wholesale approval", iface:"Trading Grid", from:"Northfield Retailer", to:"Ashby Supplier", kv:[["Version","1"],["Approved by","Jordan Ellis"],["Setup values","12"],["Item reference","ASH-BWL-4"]]},
  po:  {name:"Purchase order", iface:"EDI 850", from:"Northfield Retailer", to:"Ashby Supplier", kv:[["Purchase order","PO 449510"],["Ship to","Northfield DC 2"],["Requested delivery","Friday"],["Order item 1","ASH-BWL-4 · 120 cases at $72.00"],["Order item 2","ASH-TBC-1 · 48 cases at $64.80"],["Order value", money(PO_VALUE)]]},
  ack: {name:"Order acknowledgment", iface:"EDI 855", from:"Ashby Supplier", to:"Northfield Retailer", kv:[["Answers","PO 449510"],["Order item 1","Accepted · 120 cases"],["Order item 2","Accepted · 48 cases"]]},
  ia:  {name:"Inventory advice", iface:"EDI 846", from:"Ashby Supplier", to:"Northfield Retailer", kv:[["Site","Ashby's warehouse"],["ASH-BWL-4","290 cases available"],["ASH-TBC-1","138 cases available"]]},
  iam: {name:"Marketplace stock", iface:"API", from:"Ashby Supplier", to:"Northfield Marketplace platform", kv:[["Site","Ashby's warehouse"],["ASH-BWL-4","290 cases"],["ASH-TBC-1","138 cases"],["Source","Ashby's inventory advice"]]},
  pu:  {name:"Product update", iface:"API", from:"Ashby Supplier", to:"Northfield Marketplace platform", kv:[["Item","ASH-TBC-1 · Linen tablecloth"],["GTIN","10614141000248"],["Replaces","10614142000223"],["Checked","GS1 length, check digit and Ashby's prefix 0614141"]]},
  mac: {name:"Order acceptance", iface:"API", from:"Ashby Supplier", to:"Northfield Marketplace platform", kv:[["Answers","Marketplace order MKT-20931"],["Items","Stoneware bowl set of 4 · 2 cases accepted"]]},
  mo:  {name:"Marketplace order", iface:"API", from:"Northfield Marketplace platform", to:"Ashby Supplier", kv:[["Item","ASH-BWL-4 · Stoneware bowl set of 4"],["Quantity","2 cases"],["Order number","MKT-20931"],["Into Supplier ERP","Sales order SO-MKT-20931"]]},
  trk: {name:"Tracking", iface:"API", from:"Ashby Supplier", to:"Northfield Marketplace platform", kv:[["Answers","Marketplace order MKT-20931"],["Carrier","ASHF"],["Tracking","ASHF0000418827"]]},
  erp: {name:"Inventory advice", iface:"EDI 846", from:"Supplier ERP", to:"Trading Grid", kv:[["Site","Ashby's warehouse"],["ASH-BWL-4","410 cases on hand"],["ASH-TBC-1","186 cases on hand"]]}};
const RULES = [
  {id:"GS1-1", src:"GS1 standard", text:"Every item number has the length and check digit GS1 sets."},
  {id:"GS1-2", src:"GS1 standard", text:"Every item number carries the GS1 company prefix of the company that assigned it."},
  {id:"NF-4.11", src:"Northfield guide", text:"Every item is on Northfield's item list for the supplier."},
  {id:"appr", src:"Trading Grid", text:"Wholesale approval and activation are separate records."},
  {id:"NF-1.4", src:"Northfield guide", text:"Send the order acknowledgment within 24 hours of the purchase order."}];

/* st: 1 fix · 2 approve · 3 activate · 4 next order · 5 acknowledge · 6 stock read */
/* st -1 accept invitation · 0 send catalogue · then as below */
const F = {gmode:"cat", hop:0, mk:0, st:-1, side:"ashby", clock:T(0,10,0), busy:false, work:null, hist:[], gtin:ITEMS[1].whl, err:"", cur:null, fresh:{}};
const H = (t, text, by, doc) => F.hist.push({t, text, by, doc});
H(T(0,10,0), "Wholesale invitation sent to Ashby Supplier", "Person · Jordan Ellis · Trading Grid", "inv");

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
      <button type="button" role="menuitemradio" data-side="northfield" aria-checked="true"><span class="n">Jordan Ellis</span><span class="c">Northfield Retailer · Supplier operations</span></button>
      <button type="button" role="menuitemradio" data-side="ashby" aria-checked="false"><span class="n">Priya Raman</span><span class="c">Ashby Supplier · Order operations</span></button></div></div>
</div>
<div class="app">
  <div class="head"><div class="tx"><h1 id="title"></h1><p class="ev"><span id="evline"></span><span class="goal" id="goal"></span></p><div class="pipe" id="pipe" hidden></div></div><button class="tile" id="tile" type="button"><span class="tl">First Wholesale order</span><span class="tv">$11,750.40</span><span class="ts">PO 449510 · 168 cases</span></button></div>
  <div class="split">
    <section class="pane" aria-label="Wholesale for Ashby">
      <div class="ph"><div class="h"><span class="lab" id="listlab"></span><span id="cnt"></span></div><div class="readbar" id="readbar"><i></i></div></div>
      <div class="list" id="list"></div>
    </section>
    <section class="pane det" aria-label="Record" id="det"></section>
  </div>
</div>
<div class="scrim" id="scrim"></div>
<aside class="drawer" id="drawer" role="dialog" aria-modal="true" aria-labelledby="dtitle"><header><h3 id="dtitle"></h3><button class="tb" id="dclose" type="button">Close</button></header><div class="db" id="dbody"></div></aside>
<button class="avb" id="avb" type="button" aria-expanded="false" aria-controls="avp"><span class="avi" aria-hidden="true"></span>Aviator</button>
<aside class="avp" id="avp" role="dialog" aria-label="Aviator"><header><b class="avh"><span class="avi" aria-hidden="true"></span>Aviator</b><button class="tb" id="avclose" type="button">Close</button></header><div class="ab" id="avbody"></div></aside>
<div class="sr" aria-live="polite" id="live"></div>`);
const say = t => { const l = $("#live"); l.textContent = ""; setTimeout(() => { l.textContent = t; }, 30); };
const NF = () => F.side === "northfield";
const fixed = () => F.st >= 2;

/* ---------- evidence drawers and tooltips (shared evidence-tips.js, older shell) ---------- */
const P4EV = window.P4EV || {};
const asOf = () => new Date(Date.parse("2026-09-27T04:00:00Z") + F.clock * 60000).toISOString();
E.openDrawer = (t, h) => openDrawer(t, h);
E.TIPSEL = ".drow .nm, .drow .chip, .ow .chip, .ps .a, .tile .tl, .ph .lab, .pl b, .wrong > .lab";
E.GLOSSEL = ".r3, .says, .vals, .kv dd, .cb, .ow td, .rc";
Object.assign(E.EV_NAMES, {inv:["Programme invitation","API"], acc:["Programme acceptance","Trading Grid"], sub:["Item setup submission","Item records"],
  gs1:["GS1 check","Item records"], dec:["Item setup decision","Item records"], appr:["Wholesale approval","Trading Grid"], act:["Wholesale activation","Trading Grid"],
  mstock:["Marketplace stock","API"], erp:["Inventory advice","EDI 846"], mord:["Marketplace order","API"], macc:["Order acceptance","API"], mtrk:["Tracking","API"],
  stage:["Onboarding stage record","Partner Hub"]});
const evb = (key, title, src, note) => { E.EVNOW = asOf(); const now = Date.parse(E.EVNOW) + 60000;
  const rows = (P4EV[key] || []).filter(r => Date.parse(r[2]) <= now); return E.ev("p4" + key, title, rows, note, src); };
const CATSRC = "Trading Grid · Catalogue", HUB = "Trading Grid · Partner Hub";
const NOPU = "Product update to the Marketplace platform: source record not linked.";


/* ---------- Northfield's onboarding pipeline, read from Trading Grid Partner Hub (demo world, stage thread: eight suppliers) ---------- */
const STAGES = [["Invitation",5],["Catalogue",10],["Setup",14],["Approval",3],["Activation",2],["First order",7]];
const PIPE = [["Harbor Linen Co","Catalogue",13],["Westfield Glass","Setup",19,"Carrier labels missing"],["Orchard Pantry","Invitation",3],["Ridge Footwear","Setup",8],["Lumen Candle Co","Approval",6],["Bayside Ceramics","Catalogue",17],["Cobalt Cookware","First order",4],["Meadow Honey Farms","Setup",3]];
function ashbyStage(){ return F.st < 0 ? "Invitation" : F.st < 2 ? "Catalogue" : F.st === 2 ? "Approval" : F.st === 3 ? "Activation" : F.st <= 5 ? "First order" : null; }
function pipe(){
  const el = $("#pipe"); if (!NF()) { el.hidden = true; return; }
  const a = ashbyStage(); const all = PIPE.map(p => ({n:p[0], s:p[1], d:p[2], b:p[3]})); if (a) all.push({n:"Ashby Supplier", s:a, d:0});
  const blocked = all.filter(x => x.b).length;
  el.hidden = false;
  el.innerHTML = `<span class="pl"><b>${all.length} suppliers onboarding</b> · ${blocked} blocked<br><span class="src">Source · Trading Grid · Partner Hub</span> ${evb("pipe", "Onboarding pipeline", HUB)}</span>` + STAGES.map(([s]) => {
    const n = all.filter(x => x.s === s), cur = a === s, longest = n.length ? Math.max(...n.map(x => x.d)) : null;
    return `<div class="ps${cur ? " cur" : ""}" title="${esc(n.map(x => x.n + " · " + x.d + (x.d === 1 ? " day" : " days") + (x.b ? " · " + x.b : "")).join(", ") || "None")}"><div class="a">${esc(s)}</div><div class="b">${n.length}</div><div class="c">${longest == null ? "None" : longest === 0 ? "Entered today" : "Longest " + longest + " days"}</div></div>`;
  }).join("");
}
/* ---------- header ---------- */
function head(){
  const nf = F.st < 1 ? (F.st < 0 ? "Ashby has not accepted the Wholesale invitation for its 2 Marketplace items." : "Ashby accepted Wholesale; its catalogue has not arrived.") : [null,
    "1 of Ashby's 2 items carries a GTIN outside Ashby's prefix; Wholesale waits on Ashby's fix.",
    "Both Ashby items match Ashby's catalogue; Wholesale is not approved.",
    "Wholesale is approved for Ashby; it is not yet active.",
    "Wholesale is active for Ashby; Marketplace stays live, unchanged.",
    `Northfield's first Wholesale order, PO 449510 for ${money(PO_VALUE)}, waits on Ashby's acknowledgment.`,
    "Ashby's catalogue, orders and stock reach Northfield in both programmes on one connection."][F.st];
  const ash = F.st < 5 ? ["Northfield invited Ashby to Wholesale for 2 Marketplace items; not accepted.",
      "Ashby accepted Wholesale; its catalogue goes through the GS1 check on arrival.",
      "1 of Ashby's 2 items carries a GTIN outside Ashby's prefix; Wholesale waits on Ashby's fix.",
      "Both Ashby items are in sync in both programmes; Wholesale waits on Jordan Ellis.",
      "Northfield approved Ashby for Wholesale; activation waits on Jordan Ellis.",
      "Wholesale is active with Northfield; Marketplace stays live, unchanged."][F.st + 1]
    : F.st === 5 ? (F.anim ? `Northfield's first Wholesale order, PO 449510 for ${money(PO_VALUE)}, is arriving in the Supplier ERP.` : `Northfield's first Wholesale order, PO 449510 for ${money(PO_VALUE)}, waits on Ashby's acknowledgment.`)
    : "Ashby's catalogue, orders and stock reach Northfield in both programmes on one connection.";
  let tt = NF() ? nf : ash;
  if (F.st === 4 && F.mk) tt = F.mk === 1 ? `A Northfield Marketplace order is arriving in ${NF() ? "Ashby's system" : "the Supplier ERP"} through Trading Grid.` : `Northfield's Marketplace order reached ${NF() ? "Ashby's system" : "the Supplier ERP"}; acceptance and tracking went back to the platform.`;
  $("#title").textContent = tt; pipe();
  $("#tile").hidden = F.st < 5;
  $("#evline").textContent = F.st >= 5 ? (NF() ? "PO 449510 sent to Ashby." : "PO 449510 arrived from Northfield.") : NF() ? (F.st >= 1 ? "Ashby's catalogue arrived: 2 items." : "Wholesale invitation sent to Ashby.") : "Northfield's Wholesale invitation arrived.";
  $("#goal").textContent = " · One item record and one stock view per item, in both programmes.";
  $("#clock").textContent = when(F.clock) + " ET";
  $("#ws").textContent = NF() ? "Northfield Retailer · Supplier operations" : "Ashby Supplier · Order operations";
  $("#acctN").textContent = NF() ? "Jordan Ellis" : "Priya Raman";
  $("#acctC").textContent = NF() ? "· Northfield Retailer" : "· Ashby Supplier";
  document.querySelectorAll("#menu [data-side]").forEach(b => b.setAttribute("aria-checked", b.dataset.side === F.side));
}

/* ---------- list ---------- */
function rows(){
  const r = [];
  r.push({k:"inv", n:"Wholesale invitation", v:"From Jordan Ellis · 2 items · 12 setup values", tag:"Programme invitation · API", chip:F.st >= 0 ? ["Accepted","brand"] : ["Not accepted","amber"]});
  r.push({k:"cat", n:"Ashby's catalogue", v:"2 items · Wholesale GTINs", tag:"Item records", chip:F.st >= 1 ? ["Received","brand"] : F.st === 0 ? ["Not sent","amber"] : null});
  ITEMS.forEach((it, i) => {
    const bad = i === 1 && F.st === 1, checked = F.st >= 1;
    r.push({k:"item" + i, n:it.name, v:`${it.sku} · Marketplace GTIN ${i === 1 && !fixed() ? it.mkt : it.whl}`, tag:"Item records", chip: !checked ? ["Not checked",""] : bad ? ["Outside Ashby's prefix","red"] : ["In sync","brand"], mono:true});
  });
  r.push({k:"appr", n:"Wholesale approval", v:F.st >= 3 ? "Approved by Jordan Ellis" : "12 setup values · 2 items", tag:"Trading Grid", chip:F.st >= 3 ? ["Approved","brand"] : F.st === 2 ? ["Ready for review","amber"] : null});
  r.push({k:"act", n:"Activation", v:F.st >= 4 ? "Activated by Jordan Ellis" : "After approval", tag:"Trading Grid", chip:F.st >= 4 ? ["Active","brand"] : null});
  if (F.st >= 5) r.push({k:"po", n:"PO 449510", v:`2 order items · 168 cases · ${money(PO_VALUE)}`, tag:"Purchase order · EDI 850", chip:F.st >= 6 ? ["Acknowledged","brand"] : ["Not acknowledged","amber"]});
  if (F.st >= 6) r.push({k:"stock", n:"Ashby's stock", v:"2 items · Wholesale and Marketplace", tag:"Inventory advice · EDI 846", chip:null});
  if (F.st >= 6) r.push({k:"conn", n:"One connection", v:"Supplier ERP, Marketplace and Wholesale", tag:"Trading Grid", chip:null});
  return r;
}
function renderList(){
  const r = rows();
  { const ll = $("#listlab"), t = NF() ? "Ashby at Northfield" : "Northfield Wholesale"; if (ll.textContent !== t) { ll.textContent = t; delete ll.dataset.tipDone; } }
  $("#cnt").textContent = F.st >= 1 ? `${F.st === 1 ? 1 : 2} of 2 items in sync` : "2 items";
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
const mono = s => `<span class="mono">${esc(s)}</span>`;

function gtinTable(){
  const checked = F.st >= 1;
  return `<div class="tw"><table class="ow"><thead><tr><th>Item</th><th>Ashby's catalogue</th><th>Marketplace product</th><th>GS1 check</th></tr></thead><tbody>${ITEMS.map((it, i) => {
    const m = i === 1 && F.st === 1 ? `<span class="st-red">${mono(it.mkt)}</span>` : i === 1 && fixed() ? `<span class="strike">${mono(it.mkt)}</span>${mono(it.whl)}` : mono(it.mkt);
    const res = !checked ? '<span class="st-muted">Not checked</span>' : i === 1 && F.st === 1 ? '<span class="chip red">Outside prefix 0614141</span>' : '<span class="chip brand">In sync</span>';
    return `<tr><td>${esc(it.name)}<div class="cb">${esc(it.sku)} · ${esc(it.pack)}</div></td><td>${checked ? mono(it.whl) : '<span class="st-muted">Not received</span>'}</td><td>${m}</td><td>${res}</td></tr>`; }).join("")}</tbody></table></div>`;
}
function invTable(){
  return `<div class="tw"><table class="ow"><thead><tr><th>Item</th><th>Pack</th><th>Case price</th></tr></thead><tbody>${ITEMS.map(it => `<tr><td>${esc(it.name)}<div class="cb">${esc(it.sku)}</div></td><td>${esc(it.pack)}</td><td>${money(it.price)}</td></tr>`).join("")}</tbody></table></div>`;
}
function catTable(){
  return `<div class="tw"><table class="ow"><thead><tr><th>Item</th><th>Ashby's GTIN</th><th>GS1 company prefix</th></tr></thead><tbody>${ITEMS.map(it => `<tr><td>${esc(it.name)}<div class="cb">${esc(it.sku)}</div></td><td>${mono(it.whl)}</td><td>${mono("0614141")}</td></tr>`).join("")}</tbody></table></div>`;
}
function facts(){
  if (!NF() && F.st < 5) return wr(`<b>Wholesale invitation</b> · from Jordan Ellis · Marketplace live, unchanged`, tag("Programme invitation · API", "inv") + evb("inv", "Wholesale invitation", HUB))
    + wr(`<b>Items</b> · Stoneware bowl set of 4 · Linen tablecloth`, "");
  if (F.st <= 0) return wr(`<b>Wholesale invitation</b> · 2 items${F.st === 0 ? " · accepted by Priya Raman" : ""}`, tag("Programme invitation · API", "inv") + evb("inv", "Wholesale invitation", HUB));
  if (F.st === 1) return wr(`<b>Catalogue</b> · from Priya Raman · 2 items`, tag("Catalogue · Item records", "cat") + evb("sync", "Catalogue and GS1 check", CATSRC));
  if (F.st <= 4) return wr(`<b>Items</b> · 2 of 2 in sync · tablecloth item record updated to 10614141000248`, tag("Item records") + evb("sync", "Items in sync", CATSRC, NOPU)) + wr(`<b>Product update</b> · from Ashby to Northfield Marketplace`, tag("Product update · API", "pu")) + wr(`<b>Wholesale approval</b> · 12 setup values${F.st >= 3 ? " · approved by Jordan Ellis" : ""}`, tag("Wholesale approval", "appr") + (F.st >= 3 ? evb("appr", "Wholesale approval", HUB) : ""));
  if (F.st === 5) return wr(`<b>PO 449510</b> · 2 order items · 168 cases · ${money(PO_VALUE)} · DC 2`, tag("Purchase order · EDI 850", "po") + evb("po", "PO 449510"))
    + (NF() ? "" : wr(`<b>Supplier ERP</b> · 410 and 186 cases on hand`, tag("Inventory advice · EDI 846", "erp") + evb("erp", "Supplier ERP stock")));
  return wr(`<b>Order acknowledgment</b> · 120 and 48 cases accepted`, tag("Order acknowledgment · EDI 855", "ack") + evb("po", "PO 449510"))
    + wr(`<b>Inventory advice</b> · to Northfield Wholesale`, tag("Inventory advice · EDI 846", "ia") + evb("stock", "Ashby's stock")) + wr(`<b>Marketplace stock</b> · to Northfield Marketplace`, tag("Marketplace stock · API", "iam") + evb("stock", "Ashby's stock"));
}
function stockTable(){
  return `<div class="tw"><table class="ow"><thead><tr><th>Item</th><th>Wholesale · Inventory advice · EDI 846</th><th>Marketplace · Marketplace stock · API</th></tr></thead><tbody>${ITEMS.map(it => `<tr><td>${esc(it.name)}<div class="cb">${esc(it.sku)}</div></td><td><b>${it.avail}</b> cases</td><td><b>${it.avail}</b> cases</td></tr>`).join("")}</tbody></table></div>`;
}
function card(){
  const nf = NF();
  if (!nf && F.st === -1) return `<div class="act amber"><div class="th"><span class="tt">Northfield's Wholesale invitation</span><span class="chip amber">Not accepted</span></div>${invTable()}
    <p class="vals">12 setup values · Marketplace live, unchanged</p>
    ${detBtn("da", ruleList(["GS1-1","GS1-2","NF-4.11","appr"]) + who("Person · Priya Raman · Trading Grid"))}</div>`;
  if (!nf && F.st === 0) return `<div class="act amber"><div class="th"><span class="tt">Send Ashby's catalogue</span><span class="chip amber">Not sent</span></div>${catTable()}${F.work ? working("Checking 2 items against GS1 and Northfield's Marketplace products") : ""}
    ${detBtn("db", ruleList(["GS1-1","GS1-2","NF-4.11"]) + who("Person · Priya Raman · Item records"))}</div>`;
  if (!nf && F.st === 1) return `<div class="act red"><div class="th"><span class="tt">Correct the tablecloth's Marketplace GTIN</span><span class="chip red">1 GTIN outside prefix</span></div>${gtinTable()}
    <div class="vals" role="group" aria-label="GTIN to send"><button class="lnk" type="button" data-gt="cat" aria-pressed="${F.gmode !== "edit"}">Use catalogue GTIN · ${mono(ITEMS[1].whl)}</button> · <button class="lnk" type="button" data-gt="edit" aria-pressed="${F.gmode === "edit"}">Edit GTIN</button></div>
    ${F.gmode === "edit" ? `<p class="vals"><label for="gtin">GTIN to send</label> <input class="qty mono" style="width:180px" id="gtin" type="text" inputmode="numeric" value="${esc(F.gtin)}"></p>` : ""}${F.err ? `<p class="warn" role="alert">${esc(F.err)}</p>` : ""}${F.work ? working("Checking the GTIN against GS1, then sending the product update") : ""}
    <p class="vals">Goes to: ${tag("Item record · Item records")} ${tag("Product update · API", "pu")} · Northfield Marketplace platform</p>
    <p class="vals">${evb("sync", "Catalogue and GS1 check", CATSRC)}</p>
    <p class="reason"><b>Reason.</b> 10614142000223 carries prefix 0614142, not Ashby's 0614141; Ashby's catalogue holds 10614141000248.</p>
    ${detBtn("d1", ruleList(["GS1-2"]) + `<p>Ashby owns the item data; the corrected GTIN goes to the Marketplace platform as a product update. <span class="k">· Trading Grid</span></p>` + who("Rule · Priya Raman · Item records and Document exchange"))}</div>`;
  if (nf && F.st < 1) return `<div class="act"><div class="th"><span class="tt">Awaiting Ashby's catalogue</span><span class="chip amber">${F.st < 0 ? "Not accepted" : "Accepted"}</span></div>${gtinTable()}<p class="vals">${evb("inv", "Wholesale invitation", HUB)}</p></div>`;
  if (!nf && F.st < 5) return `${F.st >= 2 ? `<div class="wrong" style="margin-top:0">${wr("<b>Item record</b> · tablecloth GTIN updated to 10614141000248 · GS1 check passed", tag("Item records") + evb("sync", "Items in sync", CATSRC, NOPU)) + wr("<b>Product update</b> · sent to Northfield Marketplace", tag("Product update · API", "pu"))}</div>` : ""}<div class="act"><div class="th"><span class="tt">Wholesale for Ashby</span><span class="chip ${F.st >= 4 ? "brand" : "amber"}">${F.st >= 4 ? "Active" : F.st === 3 ? "Approved" : "Awaiting Jordan Ellis"}</span></div><p class="vals">2 items · Marketplace live, unchanged</p></div>`;
  if (F.st === 1) return `<div class="act amber"><div class="th"><span class="tt">Tablecloth GTIN outside Ashby's prefix</span><span class="chip amber">Awaiting Ashby</span></div>${gtinTable()}<p class="vals">${evb("sync", "Catalogue and GS1 check", CATSRC)}</p>
    <p class="reason"><b>Reason.</b> The Marketplace product carries 10614142000223; Ashby's catalogue holds 10614141000248. Ashby corrects its item data.</p></div>`;
  if (F.st === 2) return `<div class="act amber"><div class="th"><span class="tt">Approve Wholesale for Ashby</span><span class="chip amber">Ready for review</span></div>
    <p class="vals">2 items in sync · 12 setup values · Marketplace live, unchanged · ${evb("sync", "Items in sync", CATSRC, NOPU)}</p>
    <p class="reason"><b>Reason.</b> Both items match their GS1-checked Wholesale records and are on Northfield's item list.</p>
    ${detBtn("d2", ruleList(["NF-4.11","appr"]) + who("Person · Jordan Ellis · Trading Grid"))}</div>`;
  if (F.st === 3) return `<div class="act"><div class="th"><span class="tt">Activate Wholesale for Ashby</span><span class="chip brand">Approved</span></div><p class="vals">Approved by Jordan Ellis · Marketplace stays live · ${evb("appr", "Wholesale approval", HUB)}</p>${detBtn("d3", ruleList(["appr"]) + who("Person · Jordan Ellis · Trading Grid"))}</div>`;
  if (F.st === 4 && !F.mk) return `<div class="act"><div class="th"><span class="tt">Wholesale active for Ashby</span><span class="chip brand">Active</span></div><p class="vals">Activated by Jordan Ellis · Marketplace live, unchanged · ${evb("act", "Wholesale activation", HUB)}</p></div>`;
  if (F.st === 5 && !F.anim) return nf ? `<div class="act amber"><div class="th"><span class="tt">PO 449510 sent to Ashby</span><span class="chip amber">Awaiting Ashby</span></div>${orderTable(false)}<p class="vals">${evb("po", "PO 449510")}</p></div>`
    : `<div class="act amber"><div class="th"><span class="tt">Acknowledge PO 449510</span><span class="chip">24-hour rule</span></div>${orderTable(true)}
    <p class="reason"><b>Reason.</b> The Supplier ERP holds 410 and 186 cases on hand, enough for both order items in full.</p>
    ${detBtn("d5", ruleList(["NF-1.4"]) + who("Rule · Priya Raman · Trading Grid"))}</div>`;
  if (F.st === 4 || F.st === 5) return `<div class="act"><div class="th"><span class="tt">${ordHead()}</span><span class="chip ${F.mk === 1 || F.st === 5 ? "live" : "brand"}">${F.mk === 1 || F.st === 5 ? "Orders arriving" : NF() ? "In Ashby's system" : "In Supplier ERP"}</span></div><p class="vals">${F.st === 5 ? evb("po", "PO 449510") : evb("mkt", "Marketplace order")}</p>${hopsHTML()}</div>`;
  const conn = `<div class="act"><div class="th"><span class="tt">One connection</span><span class="chip brand">Both programmes</span></div><div class="tw"><table class="ow"><thead><tr><th>System</th><th>Carried by Trading Grid</th><th>Format</th></tr></thead><tbody>
    ${NF() ? "" : `<tr><td>Supplier ERP</td><td>Sales orders, order acceptance, shipment, stock</td><td>API</td></tr>`}<tr><td>Northfield Marketplace platform</td><td>Marketplace order, order acceptance, tracking, product update, Marketplace stock</td><td>API</td></tr><tr><td>Northfield Wholesale</td><td>Purchase order, order acknowledgment, inventory advice</td><td>EDI 850, 855, 846</td></tr></tbody></table></div></div>`;
  if (F.cur === "conn") return conn;
  return `${F.anim ? `<div class="act"><div class="th"><span class="tt">${ordHead()}</span><span class="chip live">Orders arriving</span></div>${hopsHTML()}</div>` : ""}
    <div class="act"><div class="th"><span class="tt">Ashby's stock in both programmes</span><span class="chip">Set by Ashby · read only</span></div>${stockTable()}<p class="vals">${evb("stock", "Ashby's stock")}</p>
    ${detBtn("d6", `<p>Ashby's inventory advice sets both columns; Trading Grid splits nothing between programmes. <span class="k">· Supplier ERP</span></p><p class="k">Records</p><p>${tag("Order acknowledgment","ack")} ${tag("Inventory advice to Northfield","ia")} ${tag("Marketplace stock","iam")}</p>`)}</div>${conn}`;
}
function ordHead(){ if (F.st >= 6) return "Both programmes on one connection"; if (F.st === 5) return "Wholesale order arriving"; return F.mk === 2 ? (NF() ? "Marketplace order in Ashby's system" : "Marketplace order in the Supplier ERP") : "Marketplace order arriving"; }
const HOPS = [
  {g:"Marketplace", from:"Marketplace platform", fd:"Order · API", tg:"Receives it and converts it to Ashby's format", to:"Supplier ERP", td:"Sales order · stoneware bowl set, 2 cases", doc:"mo", pill:"Marketplace order"},
  {g:"Marketplace", from:"Supplier ERP", fd:"Both items accepted", tg:"Converts it to the platform's order acceptance", to:"Marketplace platform", td:"Order acceptance · API", doc:"mac", pill:"Order acceptance"},
  {g:"Marketplace", from:"Supplier ERP", fd:"Shipment · carrier ASHF", tg:"Converts it to the platform's tracking update", to:"Marketplace platform", td:"Tracking · API", doc:"trk", pill:"Tracking"},
  {g:"Wholesale", from:"Northfield Wholesale", fd:"Purchase order · EDI 850", tg:"Converts it to Ashby's format", to:"Supplier ERP", td:"Sales order · 120 and 48 cases reserved", doc:"po", pill:"Purchase order"},
  {g:"Wholesale", from:"Supplier ERP", fd:"Both order items accepted · 120 and 48 cases", tg:"Converts it to EDI 855", to:"Northfield Wholesale", td:"Order acknowledgment · EDI 855", doc:"ack", pill:"Order acknowledgment"},
  {g:"Both", from:"Supplier ERP", fd:"Ashby's stock · 290 and 138 cases", tg:"Converts it once for each programme", to:"Wholesale and Marketplace", td:"Inventory advice · EDI 846 · Marketplace stock · API", doc:"ia", pill:"Ashby's stock"}];
function doneCount(){ if (F.st >= 6) return HOPS.length; if (F.st === 5) return 3 + (F.hop || 0); if (F.mk === 2) return 3; return F.mk === 1 ? (F.hop || 0) : 0; }
const ROUTES = [
  {d:"Catalogue · 2 items", from:"Supplier ERP", tg:"Item records · GS1 check", to:"Northfield", when:() => F.st >= 1, doc:"cat"},
  {d:"Product update · tablecloth GTIN", from:"Supplier ERP", tg:"Item records · Document exchange", to:"Marketplace platform · API", when:() => F.st >= 2, doc:"pu"},
  {d:"Marketplace order · stoneware bowl set, 2 cases", from:"Marketplace platform · API", tg:"Document exchange", to:"Supplier ERP · sales order", mk:0, doc:"mo"},
  {d:"Order acceptance", from:"Supplier ERP", tg:"Document exchange", to:"Marketplace platform · API", mk:1, doc:"mac"},
  {d:"Tracking", from:"Supplier ERP", tg:"Document exchange", to:"Marketplace platform · API", mk:2, doc:"trk"},
  {d:"Purchase order · PO 449510", from:"Northfield Wholesale · EDI 850", tg:"Document exchange", to:"Supplier ERP · 120 and 48 cases reserved", wh:0, doc:"po"},
  {d:"Order acknowledgment", from:"Supplier ERP", tg:"Document exchange", to:"Northfield Wholesale · EDI 855", wh:1, doc:"ack"},
  {d:"Stock · 290 and 138 cases", from:"Supplier ERP", tg:"Document exchange", to:"Wholesale · EDI 846 and Marketplace · API", wh:2, doc:"ia"}];
function routeShown(rw){
  if (rw.when) return rw.when();
  const n = doneCount();
  if (rw.mk != null) return F.st >= 5 || F.mk === 2 || (F.mk === 1 && n > rw.mk);
  if (F.st >= 6) return true;
  return F.st === 5 && (n - 3) > rw.wh && !rw.ack;
}
function routeTable(){
  /* P4's one exception to the no-route-map rule (skill section 11): sender, Trading Grid's job and receiver in their own columns, 5 rows open. */
  const sys = x => NF() ? x.replace("Supplier ERP", "Ashby's system") : x;
  const rs = ROUTES.filter(routeShown); if (!rs.length) return "";
  const show = F.routeAll ? rs : rs.slice(-5);
  const more = rs.length > 5 ? `<button class="lnk" type="button" data-routeall="1" aria-expanded="${!!F.routeAll}" style="margin-top:var(--space-2)">${F.routeAll ? "Show latest 5" : "Show all " + rs.length}</button>` : "";
  return `<div class="act"><div class="th"><span class="tt">Documents through Trading Grid</span><span class="chip brand">One connection</span></div><div class="tw"><table class="ow rt"><thead><tr><th>Document</th><th>From</th><th class="ra" aria-hidden="true"></th><th>Trading Grid</th><th class="ra" aria-hidden="true"></th><th>To</th></tr></thead><tbody>${show.map(rw => `<tr><td><b>${esc(rw.d)}</b><div class="cb">${tag("Open", rw.doc)}</div></td><td><span class="rc">${esc(sys(rw.from))}</span></td><td class="ra" aria-hidden="true">→</td><td><span class="rc tgc2">${esc(rw.tg)}</span></td><td class="ra" aria-hidden="true">→</td><td><span class="rc">${esc(sys(rw.to))}</span></td></tr>`).join("")}</tbody></table></div>${more}</div>`;
}
document.head.insertAdjacentHTML("beforeend", `<style id="p4-route">.rt td,.rt th{vertical-align:middle}.rt th.ra,.rt td.ra{width:24px;padding-left:0;padding-right:0;text-align:center;color:var(--text-muted)}.rt .rc{white-space:normal;margin:0;border-radius:var(--radius-md)}.rt td:first-child{min-width:180px}</style>`);
function hopsHTML(){
  const n = doneCount(), playing = F.mk === 1 || !!F.anim;
  const live = playing && n < HOPS.length ? `<div class="hopt"><div class="hl live"><i></i><em class="pill">${esc(HOPS[n].pill)}</em></div></div>` : "";
  return `${live}${convCard(n, playing)}`;
}
const CONV = [["Marketplace order · API","Sales order · Ashby's format"],["Order acceptance · Ashby's format","Order acceptance · API"],["Shipment · Ashby's format","Tracking · API"],["Purchase order · EDI 850","Sales order · Ashby's format"],["Order acknowledgment · Ashby's format","Order acknowledgment · EDI 855"],["Ashby's stock · Ashby's format","Inventory advice · EDI 846 · Marketplace stock · API"]];
function convCard(n, playing){
  if (!playing || n >= HOPS.length) return "";
  return `<div class="conv" aria-hidden="true"><div class="cf"><span class="k">Received</span><b>${esc(CONV[n][0])}</b></div><div class="cb2"><span class="k">Converted by Trading Grid</span><b>${esc(CONV[n][1])}</b></div></div>`;
}
function orderTable(answer){
  const nf = NF();
  return `<div class="tw"><table class="ow"><thead><tr><th>Order item</th><th>Northfield requests</th><th>${nf ? "Ashby's response" : "Your response"}</th>${nf ? "" : "<th>Supplier ERP</th>"}</tr></thead><tbody>${ITEMS.map((it, i) => `<tr><td>${i + 1} · ${esc(it.name)}<div class="cb">${esc(it.sku)} · ${money(it.price)}</div></td><td>${it.qty} cases</td><td class="af">${F.st >= 6 ? "Accepted · " + it.qty : answer ? "Accept · " + it.qty : "Not answered"}</td>${nf ? "" : `<td>${i ? 186 : 410} on hand</td>`}</tr>`).join("")}</tbody></table></div>`;
}
function banner(){
  if (F.st !== 6) return "";
  return `<div class="bnr enter"><div class="bt">Ashby trades Marketplace and Wholesale with Northfield on one connection</div><p>Order acknowledgment and inventory advice delivered to Northfield; Marketplace stock set to 290 and 138 cases.</p><p>Remaining: ship notice and invoice for PO 449510.</p><a class="nextch" href="https://tg-retail-demo-mcp.onrender.com/p/p2">Next: Programme readiness</a></div>`;
}
function chipHead(){
  if (F.st >= 5) return F.st === 5 ? (F.anim ? ["Orders arriving","live"] : NF() ? ["Awaiting Ashby","amber"] : ["Not acknowledged","amber"]) : ["Both programmes","brand"];
  if (F.st === 4 && F.mk) return F.mk === 1 ? ["Orders arriving","live"] : [NF() ? "In Ashby's system" : "In Supplier ERP","brand"];
  if (F.st < 1) return F.st < 0 ? ["Not accepted","amber"] : [NF() ? "Awaiting catalogue" : "Catalogue not sent","amber"];
  return [null,["1 GTIN outside prefix","red"],[NF() ? "Ready for review" : "Awaiting Jordan Ellis","amber"],["Approved","brand"],["Active","brand"]][F.st];
}
function actionBar(){
  const nf = NF();
  const bar = (id, label, line, cb, cls) => `<div class="ab2"><button class="${cls || "btn"}" type="button" id="${id}" ${btnAttr()}>${label}</button><div class="says"><div>${line}</div>${cb ? `<div class="cb">${cb}</div>` : ""}</div></div>`;
  const note = t => `<div class="ab2"><p class="says">${t}</p></div>`;
  if (!nf) {
    if (F.st === -1) return bar("bInv", "Accept invitation", "Records Ashby's acceptance of Wholesale with Northfield. Marketplace stays live, unchanged.", "Without acceptance, the invitation stays open.");
    if (F.st === 0) return bar("bCat", "Send catalogue", "Sends Ashby's item records for both items to Northfield. Item records checks them against GS1 on arrival.", "Without the catalogue, Northfield cannot check or approve the items.");
    if (F.st === 1) return bar("bSave", "Save and send", "Checks the GTIN against GS1, saves it in Ashby's catalogue and sends a product update to the Northfield Marketplace platform.", "Without a fix, the tablecloth's two records keep different GTINs.");
    if (F.st < 4) return note("Northfield approves and activates Wholesale.");
    if (F.st === 4) return F.mk === 0 ? bar("bMkt", "Next: Marketplace order", "Moves to Monday 07:40, when a Northfield Marketplace order for Ashby's stoneware bowl set arrives.", null, "next") : F.mk === 2 ? bar("bNext", "Next: first Wholesale order", "Moves to Monday 08:05, when Northfield's first Wholesale purchase order arrives.", null, "next") : note("Marketplace order arriving through Trading Grid.");
    if (F.st === 5) return F.anim ? note("Documents travelling through Trading Grid.") : bar("bAck", "Send acknowledgment", "Sends Ashby's order acknowledgment for PO 449510, both order items accepted at 120 and 48 cases, to Northfield, and Ashby's stock, 290 and 138 cases, to Northfield Wholesale and the Marketplace platform. The sales order in the Supplier ERP stays as it is.", "Without an acknowledgment, PO 449510 stays unanswered against Northfield's 24-hour rule.");
    return note("Next for PO 449510: ship notice and invoice.");
  }
  if (F.st < 1) return note("Awaiting Ashby's catalogue.");
  if (F.st === 0) return bar("bChk", "Check against GS1", "Checks both Marketplace products against GS1 and Ashby's Wholesale item records in Item records. Nothing is sent.", "Without a check, Ashby's Marketplace GTINs stay unchecked.");
  if (F.st === 1) return note("Awaiting Ashby's GTIN correction.");
  if (F.st === 2) return bar("bAppr", "Approve Wholesale", "Records Northfield's approval of Wholesale for Ashby's 2 items. Activation stays a separate step.", "Without approval, Ashby cannot receive Wholesale orders.");
  if (F.st === 3) return bar("bAct", "Activate Wholesale", "Activates Wholesale for Ashby Supplier. Marketplace stays live, unchanged.", "Without activation, Wholesale stays approved and inactive.");
  if (F.st === 4) return F.mk === 0 ? bar("bMkt", "Next: Marketplace order", "Moves to Monday 07:40, when a Northfield Marketplace order for Ashby's stoneware bowl set arrives.", null, "next") : F.mk === 2 ? bar("bNext", "Next: first Wholesale order", "Moves to Monday 08:05, when Northfield's first Wholesale purchase order arrives.", null, "next") : note("Marketplace order arriving through Trading Grid.");
  if (F.st === 5) return note(F.anim ? "Wholesale order arriving through Trading Grid." : "Awaiting Ashby's acknowledgment.");
  return note("Next for PO 449510: Ashby's ship notice and invoice.");
}
function recHead(){
  if (F.st >= 5) return ["Ashby at Northfield", `Marketplace and Wholesale · PO 449510 · 168 cases · ${money(PO_VALUE)}`];
  return ["Wholesale · Ashby Supplier", "Northfield Retailer · Marketplace live · " + (F.st >= 4 ? "Wholesale active" : F.st === 3 ? "approved by Jordan Ellis" : "invited by Jordan Ellis")];
}
function paneBody(){
  const v = F.cur && F.cur !== NEXT[F.st] ? areaView(F.cur) : null;
  if (!v) return `${banner()}<div class="wrong" style="margin-top:0"><span class="lab">Records</span>${facts()}</div>${card()}${routeTable()}`;
  const cur = rows().find(x => x.k === NEXT[F.st]);
  return `<div class="wrong enter" style="margin-top:0"><span class="lab">${esc(v[0])}</span>${v[1]}</div><button class="lnk" type="button" data-area="${NEXT[F.st]}">Back to ${esc(cur ? cur.n : "current step")}</button>`;
}
function renderDet(){
  const c = chipHead(), h = recHead();
  $("#det").innerHTML = `<div class="dh"><div class="rh"><h2 id="rech" tabindex="-1">${esc(h[0])}</h2><span class="chip ${c[1]}">${esc(c[0])}</span></div><div class="meta">${esc(h[1])}</div></div>
  <div class="db2">${paneBody()}</div>${actionBar()}`;
}
function render(){ head(); renderList(); renderDet(); if ($("#avp").classList.contains("on")) mountAv(); }

/* ---------- drawer ---------- */
let from = null;
function openDrawer(title, html){ from = document.activeElement; $("#dtitle").textContent = title; $("#dbody").innerHTML = html; $("#drawer").classList.add("on"); $("#scrim").classList.add("on"); $("#dclose").focus(); }
function closeDrawer(){ if (!$("#drawer").classList.contains("on")) return; $("#drawer").classList.remove("on"); $("#scrim").classList.remove("on"); if (from && document.body.contains(from)) from.focus(); }
const kv = rows => `<dl class="kv">${rows.map(r => `<dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd>`).join("")}</dl>`;
function openDoc(k){ const d = DOCS[k]; if (!d) return; if (k === "erp" && NF()) return; openDrawer(d.name, kv([["Document", d.name],["Interface", d.iface],["From", d.from],["To", d.to]].concat(d.kv))); }
function areaView(k){
  const A = (t, h) => [t, h], D = k => { const d = DOCS[k]; return d ? A(d.name, kv([["Document", d.name],["Interface", d.iface],["From", d.from],["To", d.to]].concat(d.kv))) : null; };
  if (k.startsWith("item")) { const it = ITEMS[+k.slice(4)], i = +k.slice(4);
    return A(it.name, kv([["Item", it.sku],["Northfield item", it.item],["Pack", it.pack],["Case price", money(it.price)],["Wholesale item record", it.whl],["Marketplace product", i === 1 && !fixed() ? it.mkt : it.whl],["GS1 check", F.st === 0 ? "Not checked" : i === 1 && F.st === 1 ? "Outside Ashby's prefix 0614141" : "In sync"]]) + `<p class="vals">${evb("sync", "Catalogue and GS1 check", CATSRC, F.st >= 2 ? NOPU : null)}</p>`); }
  const X = (v, ek, t, src) => v && [v[0], v[1] + `<p class="vals">${evb(ek, t, src)}</p>`];
  if (k === "inv") { const d = D("inv"); return [d[0], d[1] + invTable() + `<p class="vals">${evb("inv", "Wholesale invitation", HUB)}</p>`]; }
  if (k === "cat") return F.st >= 1 ? X(D("cat"), "sync", "Catalogue and GS1 check", CATSRC) : A("Ashby's catalogue", catTable());
  if (k === "appr") return F.st >= 3 ? X(D("appr"), "appr", "Wholesale approval", HUB) : D("appr");
  if (k === "act") return A("Activation", kv([["Owner","Jordan Ellis · Northfield"],["Where","Trading Grid"],["State", F.st >= 4 ? "Active" : "After approval"],["Marketplace","Live, unchanged"]]) + `<p class="vals">${evb("act", "Wholesale activation", HUB)}</p>`);
  if (k === "po") return X(D("po"), "po", "PO 449510");
  if (k === "stock") return A("Ashby's stock", stockTable() + `<p class="vals">${evb("stock", "Ashby's stock")}</p>`);
  if (k === "conn") return null;
}
function openHistory(){ const items = F.hist.filter(h => h.t <= F.clock && (!h.only || h.only === F.side)).sort((a, b) => b.t - a.t); openDrawer("History", `<ul class="hi">${items.map(h => `<li><span class="tm">${esc(when(h.t))}</span><span>${h.doc ? `<button class="tag" style="font-size:var(--ui-fs-body);color:var(--text-heading)" type="button" data-doc="${h.doc}">${esc(h.text)}</button>` : esc(h.text)}<br><span class="by">${esc(h.by)}</span></span></li>`).join("")}</ul>`); }
function openRules(){
  const here = {"GS1-1": F.st >= 1 ? "Both GTINs have 14 digits and a valid check digit" : "Not checked", "GS1-2": F.st <= 0 ? "Not checked" : F.st === 1 ? "The tablecloth's Marketplace GTIN carries 0614142" : "Both carry Ashby's 0614141",
    "NF-4.11": "Both items are on Northfield's list for Ashby", appr: F.st >= 4 ? "Approved, then activated" : F.st === 3 ? "Approved; not active" : "Not approved",
    "NF-1.4": F.st >= 6 ? "Acknowledged 45 minutes after the purchase order" : F.st === 5 ? "Not yet acknowledged; due within 24 hours of the purchase order" : "No order yet"};
  openDrawer("Rules", RULES.map(r => `<div class="rl"><div class="s">${esc(r.src)}</div><div>${esc(r.text)}</div><div class="f">Here: ${esc(here[r.id])}</div></div>`).join(""));
}

/* ---------- Aviator ---------- */
const C = window.TG_AVIATOR;
C.side = () => F.side;
C.asOf = () => new Date(Date.parse("2026-09-27T04:00:00Z") + F.clock * 60000).toISOString();
C.context = () => F.st >= 5 ? "PO NR-449510, Ashby Supplier's first Wholesale order" : "Ashby Supplier moving from Northfield Marketplace into Wholesale";
const AVQ = {northfield:["Which suppliers sell in both Marketplace and Wholesale?", "Why did this GTIN fail the GS1 check?"],
  ashby:["What does Northfield's first Wholesale order ask for?", "Which items did Northfield move into Wholesale?"]};
function mountAv(){ C.mount($("#avbody"), {questions: s => AVQ[s] || AVQ[F.side], side: () => F.side}); }
function toggleAv(on){ const p = $("#avp"), b = $("#avb"); on = on == null ? !p.classList.contains("on") : on; if (on) mountAv(); p.classList.toggle("on", on); b.setAttribute("aria-expanded", on); if (on) $("#avclose").focus(); else b.focus(); }

/* ---------- clicks ---------- */
const NEXT_ = ["item1","item1","appr","act","act","po","stock"];
const NEXT = new Proxy({}, {get: (o, k) => +k < 0 ? "inv" : +k === 0 ? "cat" : NEXT_[+k]});
async function run(fn){ if (F.busy || Date.now() < (F.lockUntil || 0)) return; F.busy = true; renderDet(); try { await fn(); } finally { F.busy = false; F.work = null; F.lockUntil = Date.now() + 500; F.cur = NEXT[F.st]; render(); const b = document.querySelector("#det .ab2 .btn:not([aria-disabled]), #det .ab2 .next"); if (b) b.focus({preventScroll:true}); else $("#rech").focus({preventScroll:true}); } }
const acceptInv = () => run(async () => {
  F.clock = T(0,10,20); F.st = 0; F.fresh.inv = F.fresh.cat = 1;
  H(T(0,10,20), "Wholesale invitation accepted", "Person · Priya Raman · Trading Grid", "inv");
  say("Invitation accepted.");
});
const sendCat = () => run(async () => {
  F.clock = T(0,10,30); H(T(0,10,30), "Catalogue sent to Northfield · 2 items", "Person · Priya Raman · Item records", "cat");
  F.work = 1; renderDet(); await wait(900);
  F.clock = T(0,10,35); F.st = 1; F.fresh.cat = F.fresh.item0 = F.fresh.item1 = 1;
  H(T(0,10,35), "GS1 check on arrival · stoneware bowl set in sync · linen tablecloth's Marketplace GTIN outside Ashby's prefix 0614141", "Rule · GS1 standard · Item records");
  say("Catalogue sent. GS1 check: the linen tablecloth's Marketplace GTIN on Northfield's record is outside Ashby's prefix.");
});
const save = () => {
  const v = F.gmode === "edit" ? String(F.gtin || "").replace(/\s/g, "") : ITEMS[1].whl;
  if (!GS1.test(v)) { F.err = "Enter a 14-digit GTIN."; renderDet(); const i = $("#gtin"); if (i) i.focus(); return; }
  return run(async () => {
    F.work = 1; F.err = ""; renderDet(); await wait(900);
    if (+v[13] !== checkDigit(v)) { F.err = "Check digit fails GS1: the last digit should be " + checkDigit(v) + "."; return; }
    if (!v.startsWith("10614141")) { F.err = "Still outside Ashby's prefix 0614141."; return; }
    if (v !== ITEMS[1].whl) { F.err = "Differs from the Wholesale item record, " + ITEMS[1].whl + "."; return; }
    F.clock = T(0,11,30); F.st = 2; F.fresh.item1 = 1;
    H(T(0,11,29), "Item record updated · linen tablecloth GTIN 10614141000248 · GS1 check passed", "Rule · Priya Raman · Item records");
    H(T(0,11,30), "Product update to Northfield Marketplace · linen tablecloth GTIN 10614141000248 · in sync in both programmes", "Rule · Priya Raman · Document exchange", "pu");
    say("Checked and sent: both items in sync.");
  });
};
const approve = () => run(async () => {
  F.clock = T(0,14,50); F.st = 3; F.fresh.appr = 1;
  H(T(0,14,50), "Wholesale approved for Ashby Supplier · version 1", "Person · Jordan Ellis · Trading Grid", "appr");
  say("Wholesale approved by Jordan Ellis.");
});
const activate = () => run(async () => {
  F.clock = T(0,15,0); F.st = 4; F.fresh.act = 1;
  H(T(0,15,0), "Wholesale activated for Ashby Supplier · Marketplace live, unchanged", "Person · Jordan Ellis · Trading Grid");
  say("Wholesale activated.");
});
async function play(from, count, clocks){ for (let k = 0; k < count; k++) { F.clock = clocks[k]; F.hop = k; renderDet(); head(); await wait(1500); F.hop = k + 1; renderDet(); await wait(250); } }
const nextMkt = () => run(async () => {
  F.clock = T(1,7,40); F.mk = 1; F.hop = 0; F.cur = "act"; render();
  H(T(1,7,40), "Marketplace order · stoneware bowl set, 2 cases · converted to a sales order in Supplier ERP", "Northfield Marketplace · API", "mo");
  H(T(1,7,45), "Order acceptance sent to the Marketplace platform · both items accepted", "Rule · Priya Raman · Trading Grid", "mac");
  H(T(1,7,58), "Tracking ASHF0000418827 sent to the Marketplace platform", "Rule · Priya Raman · Trading Grid", "trk");
  await play(0, 3, [T(1,7,40),T(1,7,45),T(1,7,58)]);
  F.mk = 2; F.hop = 0;
  say("Northfield's Marketplace order reached the Supplier ERP; acceptance and tracking went back to the platform.");
});
const next = () => run(async () => {
  F.clock = T(1,8,5); F.st = 5; F.hop = 0; F.anim = true; F.cur = "po"; render();
  H(T(1,8,0), "Inventory advice · 410 bowl set and 186 tablecloth cases on hand", "Inventory advice · EDI 846", "erp"); F.hist[F.hist.length - 1].only = "ashby";
  H(T(1,8,5), `Purchase order PO 449510 · 2 order items · ${money(PO_VALUE)} · converted to a sales order`, "Northfield · EDI 850", "po");
  await play(0, 1, [T(1,8,5)]);
  F.anim = false; F.fresh.po = 1;
  say("Northfield's first Wholesale order reached Ashby; Ashby's acknowledgment is next.");
});
/* Ashby's own send (skill section 11, P4 row): the acknowledgment and inventory advice reach Northfield only when Priya presses it. */
const sendAck = () => run(async () => {
  F.anim = true; F.hop = 1; renderDet(); head();
  H(T(1,8,50), "Order acknowledgment · both order items accepted · 120 and 48 cases", "Rule · Priya Raman · Trading Grid", "ack");
  H(T(1,8,55), "Inventory advice to Northfield · 290 bowl set and 138 tablecloth cases available", "Rule · Priya Raman · Trading Grid", "ia");
  H(T(1,8,56), "Marketplace stock to Northfield Marketplace · 290 and 138 cases", "Rule · Priya Raman · Trading Grid", "iam");
  for (const [k, c] of [[1, T(1,8,50)], [2, T(1,8,56)]]) { F.clock = c; F.hop = k; renderDet(); head(); await wait(1500); F.hop = k + 1; renderDet(); await wait(250); }
  F.anim = false; F.st = 6; F.fresh.po = F.fresh.stock = F.fresh.conn = 1;
  say("Acknowledgment and inventory advice delivered to Northfield; Ashby's stock reached both programmes.");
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
  if (t.dataset.gt) { F.gmode = t.dataset.gt; F.err = ""; renderDet(); if (F.gmode === "edit") { const i = $("#gtin"); if (i) i.focus(); } return; }
  if (t.dataset.det) { F[t.dataset.det] = !F[t.dataset.det]; renderDet(); const b = document.querySelector(`[data-det='${t.dataset.det}']`); if (b) b.focus(); return; }
  const map = {bInv:acceptInv, bCat:sendCat, bSave:save, bAppr:approve, bAct:activate, bMkt:nextMkt, bNext:next, bAck:sendAck};
  if (t.dataset.routeall) { F.routeAll = !F.routeAll; renderDet(); return; }
  if (map[t.id]) { map[t.id](); return; }
  if (t.id === "tile") { F.cur = "po"; renderList(); renderDet(); return; }
  if (t.id === "bHist") { openHistory(); return; }
  if (t.id === "bRules") { openRules(); return; }
  if (t.id === "dclose") { closeDrawer(); return; }
  if (t.id === "avb") { toggleAv(); return; }
  if (t.id === "avclose") { toggleAv(false); return; }
});
document.body.addEventListener("input", e => { if (e.target.id === "gtin") { F.gtin = e.target.value; if (F.err) { F.err = ""; const w = document.querySelector("#det .warn"); if (w) w.remove(); } } });
$("#scrim").addEventListener("click", closeDrawer);
document.addEventListener("keydown", e => { if (e.key === "Escape") { if ($("#menu").classList.contains("on")) { menu(false); $("#acctb").focus(); } else if ($("#avp").classList.contains("on")) toggleAv(false); else closeDrawer(); } });

/* ---------- tooltips: every metric label and concept, with its definition and source ---------- */
const HUBS = " Source · Trading Grid · Partner Hub", CATS = " Source · Trading Grid · Catalogue";
E.tips({
  "Wholesale invitation": "Northfield's offer to trade with a supplier in its Wholesale programme." + HUBS,
  "Ashby's catalogue": "Ashby's item records for Wholesale: GTIN, pack and case price for each item." + CATS,
  "Wholesale approval": "Northfield's record that the supplier's setup and items meet its Wholesale requirements. Activation is a separate step." + HUBS,
  "Activation": "Turns on trading in a programme after approval, so purchase orders can flow." + HUBS,
  "Ashby's stock": "Cases Ashby can supply for each item. Source · EDI 846",
  "One connection": "Ashby's single link to Trading Grid, carrying both programmes' documents. Source · Trading Grid",
  "Ashby at Northfield": "Ashby's records with Northfield in Marketplace and Wholesale. Source · Trading Grid",
  "Northfield Wholesale": "Ashby's records in Northfield's Wholesale programme. Source · Trading Grid",
  "Item": "The supplier's item name and item number." + CATS,
  "Marketplace product": "The GTIN on Northfield's Marketplace product record. Source · Northfield Marketplace platform",
  "GS1 check": "Checks GTIN length, check digit and company prefix against the GS1 standard." + CATS,
  "Northfield item": "Northfield's own item number for the product. Source · Northfield's item list",
  "Pack": "Units in one case." + CATS,
  "Case price": "Price per case on Northfield's Wholesale order. Source · EDI 850",
  "Ashby's GTIN": "The Global Trade Item Number Ashby assigns to the case." + CATS,
  "GS1 company prefix": "The digits GS1 assigns to a company; every GTIN it issues starts with them. Source · GS1",
  "Wholesale · Inventory advice · EDI 846": "Cases available to Northfield Wholesale. EDI 846 · Inventory advice: stock on hand by location.",
  "Marketplace · Marketplace stock · API": "Cases offered on Northfield's Marketplace, set from the same inventory advice. Source · Northfield Marketplace platform",
  "Order item": "One row of the purchase order: item, quantity and price. Source · EDI 850",
  "Northfield requests": "Cases Northfield ordered for each order item. Source · EDI 850",
  "Your response": "Ashby's answer for each order item. Source · EDI 855",
  "Ashby's response": "Ashby's answer for each order item. Source · EDI 855",
  "Supplier ERP": "Ashby's own system of record for orders and stock. Source · Supplier ERP",
  "System": "A system that sends or receives documents through Trading Grid. Source · Trading Grid",
  "Carried by Trading Grid": "Documents Trading Grid receives, converts and delivers for this system. Source · Trading Grid · Insights",
  "Format": "How the system exchanges documents: an EDI set or an API. Source · Trading Grid",
  "Document": "The business document by its trade name. Source · Trading Grid · Insights",
  "From": "The system that sends the document. Source · Trading Grid · Insights",
  "To": "The system that receives the document. Source · Trading Grid · Insights",
  "Trading Grid": "What Trading Grid does with the document on its way: checks, converts or delivers it. Source · Trading Grid · Insights",
  "Records": "The documents and records behind the current step. Source · Trading Grid · Insights",
  "Stoneware bowl set of 4": "Ashby's item ASH-BWL-4, a case of 6, moving from Marketplace into Wholesale." + CATS,
  "Linen tablecloth": "Ashby's item ASH-TBC-1, a case of 6, moving from Marketplace into Wholesale." + CATS,
  "PO 449510": "Northfield's first Wholesale purchase order to Ashby. Source · EDI 850",
  "Invitation": "Supplier invited and has not accepted." + HUBS,
  "Catalogue": "Supplier's item records submitted or in review." + HUBS,
  "Setup": "Supplier entering its programme setup values." + HUBS,
  "Approval": "Setup and items waiting on Northfield's approval." + HUBS,
  "First order": "Programme active; first purchase order awaited or open." + HUBS,
  "suppliers onboarding": "Suppliers in Northfield's Wholesale setup, from invitation to first order." + HUBS,
  "First Wholesale order": "Value of Northfield's first Wholesale purchase order to Ashby. Source · EDI 850",
  "In sync": "The catalogue GTIN and the Marketplace product GTIN match and pass the GS1 check." + CATS,
  "Outside Ashby's prefix": "The GTIN does not start with Ashby's GS1 company prefix, 0614141." + CATS,
  "Outside prefix": "The GTIN does not start with Ashby's GS1 company prefix, 0614141." + CATS});

F.cur = "inv";
render();
setTimeout(() => $("#readbar").classList.add("gone"), RM() ? 0 : 950);
})();
