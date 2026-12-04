/* Numeric headers sit over their numbers on every table (4 December 2026): a header right-aligns when the first cell under it
   is right-aligned. Runs on every render, so any table on any view is covered. */
(() => { const fix = () => document.querySelectorAll("table").forEach(tb => { const r = tb.querySelector("tbody tr"); if (!r) return; const c = [...r.children];
    tb.querySelectorAll("thead th").forEach((th, k) => { const td = c[k]; if (!td) return; const a = getComputedStyle(td).textAlign; if ((a === "right" || a === "end") && getComputedStyle(th).textAlign !== a) th.style.textAlign = "right"; }); });
  const go = () => { fix(); new MutationObserver(() => { clearTimeout(go.t); go.t = setTimeout(fix, 0); }).observe(document.body, {childList:true, subtree:true}); };
  if (document.body) go(); else document.addEventListener("DOMContentLoaded", go); })();
/* Hidden tooltips take no space (3 December 2026): an invisible tooltip box near the pane's edge made the right pane
   scroll sideways and down on every screen size. The box now exists only while it shows. Under 1400px the page name
   beside All use cases hides so the account button fits a projector (3 December 2026). */
(() => { const st = document.createElement("style"); st.textContent = ".tipd::after{display:none}.tipd:hover::after,.tipd:focus-visible::after,.fig:focus-visible .tipd::after,button:focus-visible .tipd::after{display:block}@media (max-width:1399px){.top .ws{display:none}}"; document.head.appendChild(st); })();

/* Evidence drawers and tooltips (plan, 2 December 2026), shared by the chapter pages.
   Every business finding opens the documents behind it, credited to Trading Grid · Insights as the transaction-evidence
   source; where no source record is linked the drawer says so. Every metric label and concept carries a tooltip with its
   definition and source, on hover and keyboard focus. Loaded after the shell (E) and before the page logic. */
(function(){
"use strict";
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
document.head.insertAdjacentHTML("beforeend", `<style id="evtip-style">
.tipd{text-decoration:underline dotted var(--border-strong);text-underline-offset:3px;cursor:help;position:relative}
.tipd::after{content:attr(data-tip);position:absolute;left:0;top:calc(100% + var(--space-1));z-index:70;width:max-content;max-width:320px;padding:var(--space-2) var(--space-3);background:var(--surface-dark);color:var(--text-on-dark);font-size:var(--ui-fs-small);font-weight:400;line-height:1.45;text-transform:none;letter-spacing:0;white-space:normal;text-align:left;border-radius:var(--radius-md);box-shadow:var(--shadow-md);opacity:0;pointer-events:none;transition:opacity var(--ui-dur-fast) var(--ui-ease)}
.tipd:hover::after,.tipd:focus-visible::after,.fig:focus-visible .tipd::after,button:focus-visible .tipd::after{opacity:1}
.tipd.r::after{left:auto;right:0}
th .tipd::after{top:calc(100% + var(--space-1))}
.evt{width:100%;border-collapse:collapse;margin-top:var(--space-2)}.evt th,.evt td{text-align:left;padding:var(--space-2);border-bottom:1px solid var(--border-default);font-size:var(--ui-fs-small);vertical-align:top}.evt th{color:var(--text-muted);font-weight:var(--ui-fw-semibold)}
.evt .mono{font-family:var(--font-mono, "JetBrains Mono", monospace)}
@media (prefers-reduced-motion:reduce){.tipd::after{transition:none}}
html,body{overflow-x:clip}
@media (max-width:1180px){#ws,#tgAll{display:none}.top{gap:var(--space-3)}}
@media (max-width:1000px){.top .clock{display:none}#acctName{max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:inline-block;vertical-align:middle}}
</style>`);

/* ---------- evidence ---------- */
E.EV = {};
E.EV_NAMES = {"850":["Purchase order","EDI 850"],"855":["Order acknowledgment","EDI 855"],"856":["Ship notice","EDI 856"],"861":["Receiving advice","EDI 861"],
  "810":["Invoice","EDI 810"],"820":["Remittance","EDI 820"],"824":["Application advice","EDI 824"],"846":["Inventory advice","EDI 846"],"852":["Store activity report","EDI 852"],
  "kanmon":["Kanmon record","Kanmon · API"],"832":["Catalogue","EDI 832"],"940":["Warehouse shipping order","EDI 940"],"945":["Warehouse shipping advice","EDI 945"]};
/* rows: [type, reference, ISO time, from, to] ; returns the button that opens the drawer */
/* src (optional): the product credited in the drawer head; Trading Grid · Insights when omitted. */
E.ev = (key, title, rows, note, src) => {
  rows = rows || [];
  E.EV[key] = {title, rows, note, src};
  const n = rows.length;
  return `<button class="tag" type="button" data-ev="${esc(key)}">${n ? `Evidence · ${n} ${n === 1 ? "document" : "documents"}` : "Evidence · source record not linked"}</button>`;
};
const rel = iso => {
  const T = E.EVNOW ? Date.parse(E.EVNOW) : Date.now(), t = Date.parse(iso);
  const d = new Date(t - (t < Date.parse("2026-11-01T06:00:00Z") ? 4 : 5) * 3600000), days = Math.round((T - t) / 86400000);
  const hm = String(d.getUTCHours()).padStart(2, "0") + ":" + String(d.getUTCMinutes()).padStart(2, "0");
  if (days <= 6) return ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][d.getUTCDay()] + " " + hm + " ET";
  return days + " days earlier";
};
function evHTML(x){
  const head = `<p class="meta" style="margin:0 0 var(--space-2)">Source · ${esc(x.src || "Trading Grid · Insights")} · newest first</p>`;
  if (!x.rows.length) return head + `<p><b>Source record not linked</b></p>${x.note ? `<p class="meta">${esc(x.note)}</p>` : ""}`;
  const all = x.rows.slice().sort((a, b) => String(b[2] || "").localeCompare(String(a[2] || ""))), rows = x.more ? all : all.slice(0, 10);
  return head + `<table class="evt"><thead><tr><th>Document</th><th>Reference</th><th>Interface</th><th>Sent</th></tr></thead><tbody>${rows.map(r => {
    const nm = E.EV_NAMES[r[0]] || [r[0], ""];
    return `<tr><td>${esc(nm[0])}${r[3] ? `<br><span class="meta">${esc(r[3])}${r[4] ? " to " + esc(r[4]) : ""}</span>` : ""}</td><td class="mono">${esc(r[1])}</td><td>${esc(nm[1])}</td><td>${r[2] ? esc(rel(r[2])) : ""}</td></tr>`; }).join("")}</tbody></table>`
    + (all.length > rows.length ? `<p style="margin-top:var(--space-2)"><button class="lnk" type="button" data-evmore="1">Show all ${all.length}</button></p>` : "")
    + (x.note ? `<p class="meta" style="margin-top:var(--space-2)">${esc(x.note)}</p>` : "");
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-ev]"); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const x = E.EV[b.dataset.ev]; if (x) { x.more = false; E.EVOPEN = x; E.openDrawer("Evidence · " + x.title, evHTML(x), true); }
}, true);
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-evmore]"); if (!b || !E.EVOPEN) return;
  e.preventDefault(); E.EVOPEN.more = true; const body = document.getElementById("dbody"); if (body) body.innerHTML = evHTML(E.EVOPEN);
}, true);

/* ---------- tooltips ---------- */
E.TIPS = {};
const norm = s => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");
function tipFor(text){
  const t = norm(text); let best = null;
  for (const k of Object.keys(E.TIPS)) { const nk = norm(k); if ((t === nk || t.startsWith(nk + " ·") || t.startsWith(nk + " ") || t.endsWith(" " + nk)) && (!best || nk.length > norm(best).length)) best = k; }
  return best ? E.TIPS[best] : null;
}
function decorate(){
  document.querySelectorAll("#figs .fig > span:first-child, #rec th, #rec .lab, #rec dt, .ow th, #list .row .po, #rec .stl b, #rec .stg .sts, #rec .days span" + (E.TIPSEL ? ", " + E.TIPSEL : "")).forEach(el => {
    if (el.dataset.tipDone === "1" || el.querySelector(".tipd")) return;
    const tip = tipFor(el.textContent); el.dataset.tipDone = "1"; if (!tip) return;
    const inButton = !!el.closest("button");
    const span = document.createElement("span"); span.className = "tipd"; span.dataset.tip = tip; span.textContent = el.textContent;
    span.setAttribute("aria-description", tip); if (!inButton) span.tabIndex = 0;
    const side = () => span.classList.toggle("r", span.getBoundingClientRect().left > window.innerWidth * 0.55);
    span.addEventListener("mouseenter", side); span.addEventListener("focus", side); (inButton ? el.closest("button") : span).addEventListener("focus", side);
    el.textContent = ""; el.appendChild(span);
  });
  /* list group labels keep their count: only the label text takes the tooltip */
  document.querySelectorAll("#list .gl").forEach(el => {
    if (el.dataset.tipDone === "1") return; el.dataset.tipDone = "1";
    const n = [...el.childNodes].find(c => c.nodeType === 3 && c.textContent.trim()); if (!n) return;
    const tip = tipFor(n.textContent); if (!tip) return;
    const span = document.createElement("span"); span.className = "tipd"; span.dataset.tip = tip; span.setAttribute("aria-description", tip); span.tabIndex = 0; span.textContent = n.textContent;
    el.replaceChild(span, n);
  });
}
/* X12 glossary (continuation prompt): every X12 document name and interface tag carries its tooltip, word for word. */
E.X12 = {"850":"Purchase order: items, price and delivery date ordered.","855":"Order acknowledgment: each order item confirmed, changed or rejected.",
  "856":"Ship notice: what shipped and how, before it arrives.","861":"Receiving advice: what actually arrived.","810":"Invoice: the bill for what shipped.",
  "820":"Remittance: what was paid, and any amount taken off.","824":"Application advice: a document rejected or flagged with errors.","846":"Inventory advice: stock on hand by location.",
  "852":"Store activity report: units sold and on hand by store.","753":"Routing request: asks how to ship a collect-freight load.","754":"Routing instructions: carrier and pickup for that load.",
  "214":"Shipment status: pickup, transit and delivery events.","997":"Technical acknowledgment: received and readable, not accepted.",
  "832":"Catalogue: items, identifiers and prices offered.","940":"Warehouse shipping order: what the 3PL warehouse is to ship.","945":"Warehouse shipping advice: what the 3PL warehouse shipped."};
function glossary(){
  document.querySelectorAll(".tag, .evt td, .iface" + (E.GLOSSEL ? ", " + E.GLOSSEL : "")).forEach(el => {
    if (el.dataset.x12Done === "1") return; el.dataset.x12Done = "1";
    const m = el.textContent.match(/EDI ((?:\d{3}(?:, )?)+)/); if (!m) return;
    const codes = m[1].split(/, /).filter(c => E.X12[c]); if (!codes.length) return;
    el.setAttribute("title", codes.map(c => "EDI " + c + " · " + E.X12[c]).join("\n"));
    const host = el.matches("button") ? null : el.closest("button");
    if (host) host.setAttribute("aria-description", el.getAttribute("title"));
    else if (!el.matches("button")) { el.tabIndex = 0; el.setAttribute("aria-description", el.getAttribute("title")); }
  });
}
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; decorate(); glossary(); }); })
  .observe(document.body, {childList:true, subtree:true});
E.tips = map => { Object.assign(E.TIPS, map); decorate(); };
})();
