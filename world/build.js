// Builds the world: generate the event log, write X12 files, read them back, and derive every database row from the read.
// Nothing from the generator reaches the database except the X12 text and the non-EDI events.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generate } from './generate.js';
import { readDocuments } from './x12.js';
import * as ref from './ref.js';
import { etDay } from './lib.js';
import { STAGES, STAGE_BY_TYPE } from './stages/index.js';
import { locationRows, otherItems, ruleRows, itemRows, typedFromEvents, documentLinks } from './typed.js';
import { SCHEMA as FINDINGS_SCHEMA, buildFindingLog } from '../src/findings.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const BUILD = join(ROOT, 'build');
export const MAIN_DB = join(BUILD, 'tg.db');
export const ASHBY_DB = join(BUILD, 'ashby.db');
export const NORTHFIELD_DB = join(BUILD, 'northfield.db');
export const X12_DIR = join(BUILD, 'x12');

/** The story calendar: each prototype is a moment on the one timeline, seen by one person. It mirrors the "Story calendar"
 *  table in the Shared context of the prototype build prompts: the same rows in the same order (the supply chain stages,
 *  not the dates), each with its stage, opening time, anchor and who sees it. `seq` is the row's place in that table. */
export const STAGE = { req: 'Partner requirements', ful: 'Fulfillment', sell: 'Sell-through and replenishment', inv: 'Invoice and payment', ded: 'Deductions and recovery', perf: 'Performance' };
const PRIYA = 'Priya Raman', JORDAN = 'Jordan Ellis', BOTH = 'Priya Raman, then Jordan Ellis';
// 23 November 2026 (rebuild plan, decisions of 23 November): P5 opens at 17:21 ET on 8 December, with Kinross's damage
// scan (17:21) already on the page; P23 opens at 15:30 ET on 2 November, with order change 3 (13:05) and the Supplier ERP
// stock read (15:30) already there. The rules still raise P5's findings at 17:12 (world/p5-physical.js, branch_at).
// 24 November 2026 (rebuild plan Step 4, Bucket 4): P27 opens at 09:00 ET on Wednesday 25 November, after P14, with Ashby's
// unpaid Northfield invoices already read as clean or not (Kanmon agreement KN-1).
// P24 merges into P8 (decided 23 November): P8 opens at 17:30 ET on 9 December, the moment P24 used, and P24's row retires.
// 26 November 2026 (round plan): P24 is its own page again, at P8's moment, Northfield only. P4 opens at 10:00 ET on
// 27 September on Ashby's side, at Jordan's invitation; Ashby accepts (10:20) and sends its catalogue (10:30), and the GS1 check
// runs on arrival (10:35), so P4 precedes P2 (owner decisions, 26 and 27 November). P15 is named "Rule changes and their cost".
export const CALENDAR = () => [
  { id: 'P2', stage: STAGE.req, week: 3, moment: 'Wholesale readiness from Drop-ship, with a new catalogue upload', seen_by: PRIYA, prototype: 'P2 Programme Readiness', as_of: '2026-10-12T13:00:00.000Z', anchor: 'Drop-ship programme' },
  { id: 'P4', stage: STAGE.req, week: 1, moment: 'Wholesale invitation arrives; Ashby sends its catalogue, the GS1 check runs on arrival, and Northfield approves, activates and sends the first Wholesale order', seen_by: 'Priya Raman, then Jordan Ellis', prototype: 'P4 Marketplace to Wholesale', as_of: '2026-09-27T14:00:00.000Z', anchor: 'Wholesale programme' },
  { id: 'P21', stage: STAGE.req, week: 8, moment: 'Each company sets its own rules and sees the effect of a change before it applies', seen_by: BOTH, prototype: 'P21 Admin and rules', as_of: '2026-11-17T16:00:00.000Z', anchor: "Both companies' rules" },
  { id: 'P15', stage: STAGE.req, week: 14, moment: 'A draft rule replayed against the quarter before publishing', seen_by: JORDAN, prototype: 'P15 Rule changes and their cost', as_of: '2026-12-28T16:00:00.000Z', anchor: 'NFD-1' },
  { id: 'P23', stage: STAGE.ful, week: 6, moment: 'Northfield changes an order twice before it ships; order change 3 arrives', seen_by: PRIYA, prototype: 'P23 Order change before shipment', as_of: '2026-11-02T20:30:00.000Z', anchor: 'NR-450118' },
  { id: 'P13', stage: STAGE.ful, week: 8, moment: 'Silent order watch', seen_by: PRIYA, prototype: 'P13 Silent order watch', as_of: '2026-11-18T14:00:00.000Z', anchor: 'NR-46210 to NR-46231' },
  { id: 'P5', stage: STAGE.ful, week: 11, moment: 'Five fulfilment risks before departure', seen_by: PRIYA, prototype: 'P5 Shipment Watch', as_of: '2026-12-08T22:21:00.000Z', anchor: 'NR-460207 to NR-460288' },
  { id: 'P11', stage: STAGE.ful, week: 10, moment: 'A live ship notice held in NetSuite and corrected before it leaves', seen_by: PRIYA, prototype: 'P11 NetSuite Chargeback Avoidance', as_of: '2026-11-30T15:25:00.000Z', anchor: 'ASN-78260' },
  { id: 'P25', stage: STAGE.ful, week: 16, moment: 'A ship notice with three item numbers Northfield cannot match, checked before release', seen_by: PRIYA, prototype: 'P25 Catalogue data mismatch', as_of: '2027-01-13T19:05:00.000Z', anchor: 'NR-47300' },
  { id: 'P26', stage: STAGE.ful, week: 17, moment: 'A honey ship notice held for cartons with no lot, and one recalled lot traced to the DCs that received it', seen_by: BOTH, prototype: 'P26 Lot data and recall reach', as_of: '2027-01-18T15:13:00.000Z', anchor: 'NR-47400' },
  { id: 'P9', stage: STAGE.sell, week: 5, moment: 'Store activity becomes a refill order', seen_by: PRIYA, prototype: 'P9 Shelf Recovery', as_of: '2026-10-26T12:07:00.000Z', anchor: 'Store 114, NR-451207' },
  { id: 'P14', stage: STAGE.inv, week: 7, moment: 'An invoice that does not match its order and receipt', seen_by: JORDAN, prototype: 'P14 Invoice Variance', as_of: '2026-11-10T14:00:00.000Z', anchor: 'INV-7731' },
  { id: 'P27', stage: STAGE.inv, week: 9, moment: 'Early cash on a clean invoice: Ashby funds clean Northfield invoices through Kanmon', seen_by: PRIYA, prototype: 'P27 Early cash on a clean invoice', as_of: '2026-11-25T14:00:00.000Z', anchor: '314 clean invoices' },
  { id: 'P8', stage: STAGE.inv, week: 11, moment: 'Open-order value from purchase order to payment, with the orders in transit at risk of missing their window', seen_by: JORDAN, prototype: 'P8 Money in Motion', as_of: '2026-12-09T22:30:00.000Z', anchor: 'NR-450118 and 358 other orders' },
  { id: 'P24', stage: STAGE.ful, week: 11, moment: 'Inbound orders at risk of missing their window, each with its cause and owner', seen_by: JORDAN, prototype: 'P24 Inbound order risk', as_of: '2026-12-09T22:30:00.000Z', anchor: 'Orders in transit at risk' },
  { id: 'P6', stage: STAGE.ded, week: 10, moment: 'Deductions and an invoice exception', seen_by: BOTH, prototype: 'P6 Charge Resolution', as_of: '2026-12-01T14:00:00.000Z', anchor: 'DC-40877 on NR-450118' },
  { id: 'P20', stage: STAGE.ded, week: 15, moment: 'A remittance takes five promotion deductions', seen_by: BOTH, prototype: 'P20 Promotion deductions', as_of: '2027-01-06T14:00:00.000Z', anchor: 'PMT-990168' },
  { id: 'P7', stage: STAGE.perf, week: 14, moment: 'On-time, in-full 91.8%, calculated by Trading Grid', seen_by: BOTH, prototype: 'P7 Performance Improvement', as_of: '2026-12-28T14:00:00.000Z', anchor: '104 failing order items' },
  { id: 'P22', stage: STAGE.perf, week: 15, moment: 'What happened to the quarter’s findings', seen_by: BOTH, prototype: 'P22 Finding Outcomes', as_of: '2027-01-09T22:00:00.000Z', anchor: 'NR-46215' },
].map((m, i) => ({ seq: i + 1, ...m }));

/** The schema: the core tables, then each stage's own. */
export const SCHEMA = () => [readFileSync(join(ROOT, 'world', 'schema.sql'), 'utf8'), ...STAGES.map((s) => s.schema || ''), FINDINGS_SCHEMA].join('\n');

function insert(db, table, rows) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  const st = db.prepare(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`);
  for (const r of rows) st.run(...cols.map((c) => { const v = r[c]; if (v === undefined || v === null) return null; if (typeof v === 'boolean') return v ? 1 : 0; if (typeof v === 'object') return JSON.stringify(v); return v; }));
}

/** Writes interchanges to build/x12/<Eastern day>/<sender>_<receiver>.edi and returns the file list. */
export function writeX12(out) {
  if (existsSync(X12_DIR)) rmSync(X12_DIR, { recursive: true });
  const files = new Map();
  for (const x of out) {
    const f = join(etDay(new Date(x.at)), `${ref.PARTY[x.from].isa}_${ref.PARTY[x.to].isa}.edi`);
    (files.get(f) || files.set(f, []).get(f)).push(x.text);
  }
  for (const [f, parts] of files) { mkdirSync(dirname(join(X12_DIR, f)), { recursive: true }); writeFileSync(join(X12_DIR, f), parts.join('')); }
  return [...files.keys()].sort();
}

const fieldName = (seg, elem) => (seg ? `${seg}${elem ? String(elem).padStart(2, '0') : ''}` : null);
function syntaxCause(d) {
  const e = d.elem_errors[0], s = d.seg_errors[0];
  if (e && e.code === '5' && e.ref === '324') return { cause: 'PO reference longer than 22 characters', rule: 'NF-4.10', field: fieldName(s?.seg, e.pos), sent: e.bad, allowed: '22 characters, the Northfield PO number', code: 'AK4:5' };
  if (e && e.code === '5') return { cause: ref.SYNTAX['AK4:5'], rule: null, field: fieldName(s?.seg, e.pos), sent: e.bad, allowed: 'X12 004010 element length', code: 'AK4:5' };
  if (e && e.code === '8') return { cause: ref.SYNTAX['AK4:8'], rule: null, field: fieldName(s?.seg, e.pos), sent: e.bad, allowed: 'A valid CCYYMMDD date', code: 'AK4:8' };
  if (s && s.code === '3') return { cause: ref.SYNTAX['AK3:3'], rule: null, field: s.seg, sent: null, allowed: `The ${s.seg} segment is mandatory`, code: 'AK3:3' };
  if (d.set_code === '4') return { cause: ref.SYNTAX['AK5:4'], rule: null, field: 'SE01', sent: null, allowed: 'The number of segments in the transaction set', code: 'AK5:4' };
  return { cause: 'Rejected for syntax', rule: null, field: null, sent: null, allowed: 'X12 004010 syntax', code: 'AK5' };
}

/** Reads the X12 files and derives the tables. */
export /** Advices moved in time keep their errors' numbers: the time each was first reported at, and how many errors it then held. */
const ERROR_NUMBERED_AT = { '824:AA-INV-7731': '2026-11-08T15:20:00.000Z' };
const ERRORS_FIRST_REPORTED = { '824:AA-INV-7731': 1 };
function derive(files, events) {
  const docs = [];
  for (const f of files) {
    const text = readFileSync(join(X12_DIR, f), 'utf8');
    const raws = text.split(/(?=ISA\*)/).filter(Boolean);
    const read = readDocuments(text, f);
    if (read.length !== raws.length) throw new Error(`${f}: ${raws.length} interchanges but ${read.length} transaction sets`);
    read.forEach((d, i) => { d.raw = raws[i]; d.test = /\*0\*T\*>~/.test(raws[i]); docs.push(d); });
  }
  docs.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  const T = { documents: [], orders: [], order_lines: [], order_changes: [], shipments: [], shipment_lines: [], cartons: [], receipts: [], invoices: [], invoice_lines: [], remittance_items: [], adjustments: [], errors: [], warehouse_orders: [], store_activity: [], carton_lots: [], receipt_lots: [] };
  const idCount = new Map(); const byCtl = new Map(); const byRef = new Map();
  for (const d of docs) {
    d.sender = ref.partyByIsa[d.isa_sender].id; d.receiver = ref.partyByIsa[d.isa_receiver].id;
    const others = [d.sender, d.receiver].filter((x) => x !== 'NORTHFIELD' && x !== 'KINROSS' && x !== 'LAKELINE' && x !== 'MARKETPLACE' && x !== 'TRADINGGRID');
    d.partner = [d.sender, d.receiver].includes('TRADINGGRID') ? 'TRADINGGRID' : [d.sender, d.receiver].includes('MARKETPLACE') ? 'MARKETPLACE' : [d.sender, d.receiver].includes('KINROSS') ? 'KINROSS' : [d.sender, d.receiver].includes('LAKELINE') ? 'LAKELINE' : 'NORTHFIELD'; d.supplier = others[0] || 'ASHBY';
    // A 997 has no reference of its own in X12: it is named by its sender and interchange control number.
    if (d.type === '997') d.ref = `FA-${d.sender === 'NORTHFIELD' ? (d.receiver === 'ASHBY' ? 'N' : `N${d.receiver.slice(3)}-`) : d.sender === 'ASHBY' ? (d.receiver === 'KINROSS' ? 'AK' : d.receiver === 'LAKELINE' ? 'AL' : d.receiver === 'MARKETPLACE' ? 'AM' : d.receiver === 'TRADINGGRID' ? 'AT' : 'A') : d.sender === 'MARKETPLACE' ? 'M' : d.sender === 'TRADINGGRID' ? 'T' : d.sender === 'KINROSS' ? 'K' : d.sender === 'LAKELINE' ? 'L' : `S${d.sender.slice(3)}-`}${d.isa_ctl > 600000000 ? `S${d.isa_ctl - 600000000}` : d.isa_ctl > 500000000 ? d.isa_ctl - 500000000 : `H${d.isa_ctl}`}`;
    const base = `${d.type}:${d.ref}`; const n = (idCount.get(base) || 0) + 1; idCount.set(base, n); d.doc_id = n === 1 ? base : `${base}#${n}`;
    byCtl.set(`${d.sender}>${d.receiver}:${d.type}:${d.gs_ctl}`, d);
    if (d.type !== '997' && d.type !== '824') (byRef.get(`${d.type}:${d.ref}:${d.sender}`) || byRef.set(`${d.type}:${d.ref}:${d.sender}`, []).get(`${d.type}:${d.ref}:${d.sender}`)).push(d);
    d.status = d.type === '997' ? 'Delivered' : 'Sent'; d.answers = null;
  }
  // A document whose PO reference is malformed still belongs to its order: link it by the PO number it starts with.
  const known = new Set(docs.filter((d) => d.type === '850').map((d) => d.po));
  for (const d of docs) if (d.po && !known.has(d.po) && ['856', '810'].includes(d.type)) { const m = d.po.match(/^NR-\d+/); if (m && known.has(m[0])) d.po = m[0]; }
  // Acknowledgments and rejections.
  let errSeq = 0; const errs = [];
  for (const d of docs) {
    if (d.type === '997') {
      const t = byCtl.get(`${d.receiver}>${d.sender}:${d.set_id}:${d.group_ctl}`);
      if (!t) throw new Error(`997 ${d.ref} answers no document`);
      d.answers = t.doc_id; d.po = t.po || null;
      if (d.result === 'A') { if (t.status === 'Sent') t.status = 'Delivered'; }
      else { t.status = 'Rejected'; t.rejected = true; const c = syntaxCause(d); errs.push({ t, by: d, channel: 'Technical acknowledgment (997)', code: c.code, cause: c.cause, field: c.field, sent_value: c.sent, allowed: c.allowed, rule_id: c.rule }); }
    } else if (d.type === '824') {
      const t = byCtl.get(`${d.receiver}>${d.sender}:${d.answers_set}:${d.answers_gs}`);
      if (!t) throw new Error(`824 ${d.ref} answers no document`);
      d.answers = t.doc_id; d.po = t.po || null;
      if (d.action === 'TR') { t.status = 'Rejected'; t.rejected = true; } else { t.status = 'Held by Northfield'; t.held = true; }
      for (const e of d.errors) errs.push({ t, by: d, channel: 'Application advice (824)', code: e.code, cause: e.cause, field: fieldName(e.seg, e.elem), sent_value: e.bad, allowed: e.allowed, rule_id: ref.TED[e.code]?.rule || null });
    }
  }
  // Error numbers follow the order the errors were first reported in. An advice moved in time keeps its place, and an error
  // added to an existing advice takes a number after every other, so no existing error is renumbered (18 November 2026).
  { const at = (x) => ERROR_NUMBERED_AT[x.by.doc_id] || x.by.at; const seen = new Map(); for (const x of errs) { const n = (seen.get(x.by.doc_id) || 0) + 1; seen.set(x.by.doc_id, n); x._late = n > (ERRORS_FIRST_REPORTED[x.by.doc_id] ?? Infinity); }
    const order = new Map(errs.map((x, i) => [x, i])); errs.sort((a, b) => (a._late !== b._late ? a._late - b._late : at(a) < at(b) ? -1 : at(a) > at(b) ? 1 : order.get(a) - order.get(b))); }
  // Corrections: a later accepted document with the same reference, or an invoice that replaces a held one.
  for (const x of errs) {
    const t = x.t; const same = byRef.get(`${t.type}:${t.ref}:${t.sender}`) || [];
    let fix = same.find((o) => o.at > t.at && !o.rejected && !o.held);
    if (!fix && t.type === '810') fix = docs.find((o) => o.type === '810' && o.replaces === t.ref && !o.rejected);
    if (fix) { t.status = t.held ? `Held, then replaced by ${fix.ref}` : 'Corrected and resent'; fix.answers = t.doc_id; }
    // A replacing invoice corrects a quantity error only on a line whose quantity it changed: a line it bills as before stays open.
    if (fix && t.type === '810' && x.code === 'QTY') { const ln = Number((String(x.allowed).match(/line (\d+)/) || [])[1]); const l = (fix.lines || []).find((y) => y.line === ln); if (l && String(l.qty) === String(x.sent_value)) fix = null; }
    // That line closes when a later remittance deducts it as a shortage: the receiving advice stands and Northfield's
    // accounts payable settles the line by deduction (18 November 2026: INV-7731 line 2, deduction DM-55102 on
    // remittance PMT-990412, case DC-40877). The error is closed, not corrected: Ashby sent no corrected line.
    let closedBy = null;
    if (!fix && t.type === '810' && x.code === 'QTY') {
      const ln = Number((String(x.allowed).match(/line (\d+)/) || [])[1]); const repl = docs.find((o) => o.type === '810' && o.replaces === t.ref && !o.rejected);
      const names = (a) => a.amount < 0 && /shortage/i.test(a.note || '') && new RegExp(`PO ${t.po} line ${ln}\\b`).test(a.note || '');
      closedBy = docs.find((o) => o.type === '820' && o.at > t.at && (o.items || []).some((i) => (i.invoice === t.ref || (repl && i.invoice === repl.ref)) && (i.adjustments || []).some(names))) || null;
    }
    T.errors.push({ error_id: `E${String(++errSeq).padStart(5, '0')}`, doc_id: t.doc_id, reported_by: x.by.doc_id, channel: x.channel, code: x.code, cause: x.cause, field: x.field, sent_value: x.sent_value, allowed: x.allowed, rule_id: x.rule_id, status: fix ? 'Corrected' : closedBy ? 'Closed by deduction' : 'Open', corrected_by: fix ? fix.doc_id : closedBy ? closedBy.doc_id : null, _fixAt: fix ? fix.at : closedBy ? closedBy.at : null });
  }
  // Order changes: an earlier change is superseded by a later one.
  const lastChange = new Map(); for (const d of docs) if (d.type === '860' && !d.rejected) lastChange.set(d.po, d.seq);
  for (const d of docs) if (d.type === '860' && !d.rejected && d.seq < lastChange.get(d.po)) d.status = 'Superseded';

  const order = new Map(); const lineKey = (po, line) => `${po}|${line}`; const line = new Map();
  const shipByRef = new Map(); const moreByGln = Object.fromEntries(ref.moreLocations.map((l) => [l.gln, l.id])); // store ship-tos on the VMI store orders (3 December 2026)
  const loc = (gln) => ref.locByGln[gln]?.id || moreByGln[gln] || gln;
  const ctx = { docs, byCtl, byRef, loc, T, events };
  for (const d of docs) {
    const body = { ...d }; for (const k of ['raw', 'cartons', 'source', 'sender', 'receiver', 'partner', 'supplier', 'doc_id', 'status', 'answers', 'rejected', 'held', 'isa_sender', 'isa_receiver', 'test']) delete body[k];
    if (d.type === '856') body.cartons_listed = d.cartons.length;
    T.documents.push({ doc_id: d.doc_id, reference: d.ref, po: d.po || null, doc_type: d.type, name: ref.docNames[d.type], sender_id: d.sender, receiver_id: d.receiver, supplier_id: d.supplier, partner_id: d.partner, sent_at: d.at, isa_ctl: d.isa_ctl, gs_ctl: d.gs_ctl, st_ctl: d.st_ctl, status: d.status, answers_doc_id: d.answers, test: d.test ? 1 : 0, file: d.source, body, raw: d.raw });
    if (d.rejected || d.test) continue;
    if (d.type === '850') {
      const stream = d.partner === 'MARKETPLACE' ? 'marketplace' : d.programme === 'STORE' ? 'store' : d.programme === 'DSD' ? 'buyer' : /^NR-\d{5}$/.test(d.po) ? 'replenishment' : 'buyer';
      const o = { po: d.po, supplier_id: d.supplier, retailer_id: d.partner === 'MARKETPLACE' ? 'MARKETPLACE' : 'NORTHFIELD', programme: { WHSL: 'Wholesale', STORE: 'Wholesale, store order', DSD: 'Direct store delivery' }[d.programme] || d.programme, stream, ship_to: loc(d.parties.ST.gln), received_at: d.at, requested_delivery: d.requested_delivery, order_value: Math.round(d.lines.reduce((a, l) => a + l.qty * l.price, 0) * 100) / 100, accepted_value: null };
      order.set(d.po, o); T.orders.push(o);
      for (const l of d.lines) { const r = { po: d.po, line: l.line, sku: l.sku, northfield_item: l.nf_item || null, qty_original: l.qty, qty_ordered: l.qty, qty_accepted: null, price: l.price, uom: l.uom, delivery_date: d.requested_delivery, price_original: l.price }; line.set(lineKey(d.po, l.line), r); T.order_lines.push(r); }
    } else if (d.type === '860') {
      for (const c of d.changes) { T.order_changes.push({ po: d.po, seq: d.seq, sent_at: d.at, line: c.line, code: c.code, qty: c.qty, delivery_date: c.date || null, state: d.status === 'Superseded' ? 'Superseded' : 'Latest', price: c.price ?? null }); const r = line.get(lineKey(d.po, c.line)); if (r) { r.qty_ordered = c.qty; if (c.date) r.delivery_date = c.date; if (c.code === 'PC' && c.price) r.price = c.price; } }
    } else if (d.type === '855' || d.type === '865') {
      for (const l of d.lines) { const r = line.get(lineKey(d.po, l.line)); if (r) { r.qty_accepted = l.qty; if (l.date) r.delivery_date = l.date; } }
    } else if (d.type === '856') {
      const prev = shipByRef.get(d.ref);
      if (prev) { for (const k of ['shipments', 'shipment_lines', 'cartons', 'carton_lots']) T[k] = T[k].filter((r) => r.shipment_id !== d.ref); }
      const s = { shipment_id: d.ref, po: d.po, doc_id: d.doc_id, sent_at: d.at, shipped_at: d.shipped_at, delivery_date: d.delivery_date, cartons: d.carton_count, ship_from: loc(d.parties.SF.gln), ship_to: loc(d.parties.ST.gln), bol: d.bol, seal: d.seal, complete: d.complete ? 1 : 0 };
      shipByRef.set(d.ref, s); T.shipments.push(s);
      for (const l of d.lines) T.shipment_lines.push({ shipment_id: d.ref, po: d.po, line: l.line, sku: l.sku, qty: l.qty, uom: l.uom });
      for (const c of d.cartons) T.cartons.push({ sscc: c.sscc, shipment_id: d.ref, po: d.po, line: c.line, sku: c.sku, qty: c.qty, received: 1 });
      // Lot and best-before date as each carton carries them on the ship notice (P26).
      for (const c of d.cartons) if (c.lot) T.carton_lots.push({ sscc: c.sscc, shipment_id: d.ref, po: d.po, line: c.line, sku: c.sku, qty: c.qty, lot: c.lot, best_before: c.best_before || null });
    } else if (d.type === '861') {
      const missing = new Set();
      for (const l of d.lines) { T.receipts.push({ receipt: d.ref, po: d.po, shipment_id: d.asn_ref, received_at: d.received_at, location: loc(d.parties.ST.gln), line: l.line, qty: l.qty, short: l.short }); l.not_scanned.forEach((x) => missing.add(x));
        if (l.lot) T.receipt_lots.push({ receipt: d.ref, po: d.po, shipment_id: d.asn_ref, received_at: d.received_at, location: loc(d.parties.ST.gln), line: l.line, sku: l.sku, qty: l.qty, lot: l.lot, best_before: l.best_before || null }); }
      if (missing.size) for (const c of T.cartons) if (c.shipment_id === d.asn_ref && missing.has(c.sscc)) c.received = 0;
    } else if (d.type === '810') {
      T.invoices.push({ invoice: d.ref, po: d.po, doc_id: d.doc_id, sent_at: d.at, total: d.total, status: d.status, replaces: d.replaces, terms_days: d.terms_days });
      for (const l of d.lines) T.invoice_lines.push({ invoice: d.ref, po: d.po, line: l.line, qty: l.qty, price: l.price });
    } else if (d.type === '820') {
      for (const i of d.items) { T.remittance_items.push({ payment: d.ref, paid_at: d.at, payee_id: d.receiver, invoice: i.invoice, po: i.po || null, paid: i.paid, invoice_amount: i.invoice_amount }); for (const a of i.adjustments) { const po = (a.note || '').match(/PO (NR-\d+)/)?.[1] || i.po || null; T.adjustments.push({ payment: d.ref, paid_at: d.at, payee_id: d.receiver, invoice: i.invoice, po, amount: a.amount, reason: a.reason, reference: a.ref, note: a.note }); } }
    } else if (d.type === '940') {
      T.warehouse_orders.push({ ref: d.ref, po: d.po, site: loc(d.parties.WH.gln), sent_at: d.at, advice_at: null, shipped_at: null });
    } else if (d.type === '945') {
      const w = T.warehouse_orders.find((x) => x.po === d.po); if (w && !w.advice_at) { w.advice_at = d.at; w.shipped_at = d.shipped_at; } // the first 945 answers the order (26 November 2026: PO 450118 has one per shipment)
    } else if (d.type === '852') {
      for (const it of d.items) for (const s of it.stores) T.store_activity.push({ period_start: d.period_start, period_end: d.period_end, sent_at: d.at, sku: it.sku, store: s.store, sold: s.sold, on_hand: s.on_hand, received: s.received ?? null, transfer_in: s.received == null ? null : s.transfer_in || 0, transfer_out: s.received == null ? null : s.transfer_out || 0 });
    } else if (STAGE_BY_TYPE[d.type]) STAGE_BY_TYPE[d.type].derive(d, T, ctx);
  }
  for (const st of STAGES) if (st.finish) st.finish(T, ctx);
  for (const o of T.orders) { const ls = T.order_lines.filter((l) => l.po === o.po); if (ls.every((l) => l.qty_accepted != null)) o.accepted_value = Math.round(ls.reduce((a, l) => a + l.qty_accepted * l.price, 0) * 100) / 100; }
  for (const i of T.invoices) { const d = docs.find((x) => x.doc_id === i.doc_id); i.status = d.status; }
  T.documents.forEach((r, i) => { r.status = docs[i].status; r.answers_doc_id = docs[i].answers; });
  T.errors.forEach((e) => delete e._fixAt);
  T.events = events.map((e, i) => ({ id: e.id ?? i + 1, at: e.at, kind: e.kind, po: e.po || null, system: e.system, party: e.party, channel: e.channel, data: e.data }));
  T.document_links = documentLinks(docs, ctx);
  Object.assign(T, typedFromEvents(T.events));
  return T;
}

export function buildWorld({ quiet = false } = {}) {
  mkdirSync(BUILD, { recursive: true });
  for (const f of [MAIN_DB, ASHBY_DB, NORTHFIELD_DB]) if (existsSync(f)) rmSync(f);
  const tuning = existsSync(join(ROOT, 'world', 'tuning.json')) ? JSON.parse(readFileSync(join(ROOT, 'world', 'tuning.json'), 'utf8')) : null;
  const g = generate(tuning);
  if (!tuning || tuning.nPre !== g.nPre || tuning.jitter !== g.jitter) writeFileSync(join(ROOT, 'world', 'tuning.json'), JSON.stringify({ nPre: g.nPre, jitter: g.jitter }) + '\n');
  const files = writeX12(g.out);
  const sorted = [...g.L.events].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  // Event ids: existing records keep the ids they always had; records added by a stage take ids from a separate range.
  // Records added on 17 November 2026 (stage `records`) take a third range, so no earlier stage record is renumbered either.
  // Records added on 18 November 2026 (`batch: 2`) take a fourth range: some are dated before records the third range already holds.
  // A withdrawn record keeps its place in the numbering and is not stored.
  const events = [...sorted.filter((e) => !e.stage).map((e, i) => ({ ...e, id: i + 1 })), ...sorted.filter((e) => e.stage && e.stage !== 'records' && e.stage !== 'compliance' && e.stage !== 'item-accuracy' && e.stage !== 'lot-trace' && e.stage !== 'disputes-week' && e.stage !== 'shelf-history' && e.stage !== 'september-trade').map((e, i) => ({ ...e, id: 1000001 + i })),
    ...sorted.filter((e) => e.stage === 'records' && e.batch !== 2).map((e, i) => ({ ...e, id: 2000001 + i })), ...sorted.filter((e) => e.stage === 'records' && e.batch === 2).map((e, i) => ({ ...e, id: 3000001 + i })),
    // Records added on 20 November 2026 (stage `compliance`, Northfield's January chargeback batch) take a fifth range.
    ...sorted.filter((e) => e.stage === 'compliance').map((e, i) => ({ ...e, id: 4000001 + i })),
    // Records added on 20 November 2026 (stage `item-accuracy`, P25) take a sixth range.
    ...sorted.filter((e) => e.stage === 'item-accuracy').map((e, i) => ({ ...e, id: 5000001 + i })),
    // Records added on 20 November 2026 (stage `lot-trace`, P26) take a seventh range.
    ...sorted.filter((e) => e.stage === 'lot-trace').map((e, i) => ({ ...e, id: 6000001 + i })),
    // Records added on 23 November 2026 (stage `disputes-week`, P6's other disputes) take an eighth range.
    ...sorted.filter((e) => e.stage === 'disputes-week').map((e, i) => ({ ...e, id: 7000001 + i })),
    // Records added on 2 December 2026 (stage `shelf-history`, Shelf recovery history and VMI refill) take a ninth range.
    ...sorted.filter((e) => e.stage === 'shelf-history').map((e, i) => ({ ...e, id: 8000001 + i })),
    // Records added on 3 December 2026 (stage `september-trade`, Ashby's September trade and its short payments) take a tenth range.
    ...sorted.filter((e) => e.stage === 'september-trade').map((e, i) => ({ ...e, id: 9000001 + i }))].filter((e) => !e.retired);
  const T = derive(files, events);
  const db = new DatabaseSync(MAIN_DB);
  db.exec(SCHEMA());
  // Declared keys are enforced on the main database at commit: the build fails if any reference has no row to point at.
  db.exec('BEGIN'); db.exec('PRAGMA defer_foreign_keys = ON');
  insert(db, 'parties', ref.parties.map((p) => ({ id: p.id, name: p.name, kind: p.kind, gln: p.gln, isa: p.isa })));
  insert(db, 'people', ref.people); insert(db, 'locations', locationRows()); insert(db, 'items', [...ref.items, ...otherItems(T)]);
  const rr = ruleRows(ref.rules); insert(db, 'rule_sets', rr.rule_sets); insert(db, 'rule_versions', rr.rule_versions);
  const ir = itemRows(); insert(db, 'item_versions', ir.item_versions); insert(db, 'item_prices', ir.item_prices);
  for (const st of STAGES) for (const [t, rows] of Object.entries(st.masters ? st.masters() : {})) insert(db, t, rows);
  insert(db, 'rules', ref.rules.map((r) => ({ id: r.id, owner: r.owner, implements: r.implements, params: r.params ? JSON.stringify(r.params) : null, rule_set: r.rule_set, topic: r.topic, doc_type: r.doc_type, statement: r.statement, window_hours: r.window_hours, limit_value: r.limit_value, charge_code: r.charge_code, charge: r.charge, source: r.source, basis: r.basis, public_sources: r.public_sources })));
  insert(db, 'calendar', CALENDAR());
  for (const [t, rows] of Object.entries(T)) insert(db, t, rows);
  insert(db, 'connections', [{ id: 'ashby-assistant', company_id: 'ASHBY', user_name: 'Priya Raman', scopes: JSON.stringify(['orders', 'documents', 'errors', 'rules', 'deductions']), read_only: 1, configured_by: 'Priya Raman', configured_at: '2026-11-17T15:00:00.000Z' },
    { id: 'northfield-assistant', company_id: 'NORTHFIELD', user_name: 'Jordan Ellis', scopes: JSON.stringify(['suppliers', 'documents', 'errors', 'rules', 'deductions', 'payables', 'rule_drafts']), read_only: 1, configured_by: 'Jordan Ellis', configured_at: '2026-11-17T15:00:00.000Z' }]);
  // Northfield's private records: the claims reviewer's notes on decided charges, and two draft rules not yet published.
  const dec = T.events.filter((e) => e.kind === 'case.decision');
  insert(db, 'review_notes', dec.map((e) => { const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; return { case_id: d.case, charge: d.charge, at: new Date(Date.parse(e.at) - 3600000).toISOString(), author: 'Jordan Ellis',
    note: d.reviewer_note ? d.reviewer_note : d.decision === 'Waived' ? 'Load scan time is before the seal time on the bill of lading; seal intact at DC 2. Waive the shortage. Receipt stays as recorded until receiving revises it.' : 'Ship notice still differs from the receiving advice on record. No revised receiving advice. Uphold.' }; }));
  const IN_FORCE_FROM = '2027-01-04T05:00:00.000Z'; // Monday 4 January 2027, 00:00 Eastern (D72)
  insert(db, 'draft_rules', [
    { id: 'NFD-1', in_force_from: null, created_at: '2026-11-10T15:00:00.000Z', author: 'Jordan Ellis', statement: 'Send the ship notice within 30 minutes of departure', check_kind: 'ship_notice_minutes', value: 30, charge: 7.5, state: 'Draft', charge_basis: 'per carton, $50 minimum per order', basis: 'Northfield' }, // 24 November 2026: keeps NF-4.2's charge (DSW's published schedule), not a flat $150
    { id: 'NFD-2', created_at: '2026-11-10T15:30:00.000Z', author: 'Jordan Ellis', statement: 'Invoice line prices within 0.25% of the purchase order price', check_kind: 'price_tolerance_pct', value: 0.25, charge: 100, state: 'Draft', charge_basis: 'per document', basis: 'Northfield' },
    // Change list 4 (owner decision, 16 November 2026): two real retailers' published chargeback rules as Northfield rules. Neither retailer
    // is named (R04). D72: they are published and go into force on IN_FORCE_FROM, after the quarter's last shipment, so no shipment in the
    // demo is charged under them and every charge already in the world stands.
    // is named (R04). Values as published; a charge the source leaves open stays null ("to set"). Drafts change nothing until published.
    ...[['NFD-3', 'Supplier’s functional acknowledgment (997) to an order within 48 hours', 'supplier_997_hours', 48, 100, 'per document', 'retailer guide A'],
      ['NFD-4', 'Ship-to on the ship notice matches the order: $75 below an order-value threshold, $150 at or above it (threshold to set; replayed at $150)', 'ship_to_mismatch', 0, 150, 'per document', 'retailer guide A'],
      ['NFD-5', 'Every item on the ship notice is on the order and Northfield’s item list: $75 or $150 by order value (replayed at $150)', 'item_not_on_order', 0, 150, 'per document', 'retailer guide A'],
      ['NFD-6', 'Shipped quantity at or above 105% of the quantity ordered: 10% of the cost of the units over', 'over_shipment_pct', 105, 10, 'percent of over-shipped value', 'retailer guide A; charge from marketplace retailer B'],
      ['NFD-7', 'Under-shipment of 3% or more against the order (tiers to set)', 'under_shipment_pct', 3, null, 'tiered, to set', 'retailer guide A'],
      ['NFD-8', 'Shipped more than 10 business days after the order’s ship-not-after date: $500 per ship notice (waits for ship windows on orders)', 'ship_not_after_days', 10, 500, 'per document', 'retailer guide A'],
      ['NFD-9', 'Shipped more than 7 days before the order’s ship-not-before date (charge to set; waits for ship windows on orders)', 'ship_not_before_days', 7, null, 'per document', 'retailer guide A'],
      ['NFD-10', 'Ship notice unit of measure equals the order’s: $300 per ship notice', 'uom_mismatch', 0, 300, 'per document', 'retailer guide A'],
      ['NFD-11', 'No ship notice reuses a shipment identifier: $150', 'duplicate_shipment_id', 0, 150, 'per document', 'retailer guide A'],
      ['NFD-12', 'No carton over 63.5 cm on any side: $25 per carton', 'carton_over_cm', 63.5, 25, 'per carton', 'marketplace retailer B'],
      ['NFD-13', 'No carton holds a unit over 23 kg: $25 per carton', 'unit_over_kg', 23, 25, 'per carton', 'marketplace retailer B'],
      ['NFD-14', 'Carton contents match the ship notice: $2.60 per unit that differs', 'carton_contents_units', 0, 2.6, 'per unit', 'marketplace retailer B'],
      ['NFD-15', 'Ship notice accurate and complete: 2% of the order’s cost when it fails (low end of the published 2 to 6%)', 'ship_notice_accuracy_pct', 2, 2, 'percent of order value', 'marketplace retailer B']]
      .map(([id, statement, check_kind, value, charge, charge_basis, src]) => ({ id, created_at: '2026-11-16T17:00:00.000Z', author: 'Jordan Ellis', statement, check_kind, value, charge, state: 'Scheduled', in_force_from: IN_FORCE_FROM, charge_basis, basis: `Adapted from ${src} (owner-supplied)` }))]);
  const fk = db.prepare('PRAGMA foreign_key_check').all();
  if (fk.length) { const by = {}; for (const r of fk) { const k = `${r.table}→${r.parent}`; by[k] = (by[k] || 0) + 1; } db.exec('ROLLBACK'); throw new Error(`Declared keys without a row to point at: ${JSON.stringify(by)}`); }
  db.exec('COMMIT');
  // P22: the finding log, replayed from the finished world (src/findings.js), before each company's copy is cut.
  const log = buildFindingLog(db); db.close();
  buildAshbyView(); buildNorthfieldView();
  const facts = { tuning: { nPre: g.nPre, jitter: g.jitter }, history: g.W.history, anchor: g.W.anchor, slots: g.W.slots, claimCases: g.W.claimCases, files: files.length, documents: T.documents.length, events: T.events.length };
  writeFileSync(join(BUILD, 'facts.json'), JSON.stringify(facts, null, 1));
  if (!quiet) console.log(`World built: ${T.documents.length} transaction sets in ${files.length} X12 files, ${T.events.length} other records, ${T.orders.length} orders, ${log.findings} findings (${log.Ashby} Ashby, ${log.Northfield} Northfield)`);
  return facts;
}

/** A copy holding only what Ashby may read, for read-only SQL. */
function buildAshbyView() {
  const db = new DatabaseSync(ASHBY_DB, { enableForeignKeyConstraints: false }); // a scoped copy: a reference may point at a row this company may not see
  db.exec(SCHEMA());
  db.exec(`ATTACH DATABASE '${MAIN_DB.replace(/'/g, "''")}' AS m`);
  const own = "(SELECT po FROM m.orders WHERE supplier_id = 'ASHBY')";
  db.exec(`BEGIN;
    INSERT INTO parties SELECT * FROM m.parties WHERE id IN ('NORTHFIELD','ASHBY','KINROSS','LAKELINE');
    INSERT INTO people SELECT * FROM m.people; INSERT INTO locations SELECT * FROM m.locations WHERE party_id IN ('NORTHFIELD','ASHBY','KINROSS','LAKELINE');
    INSERT INTO items SELECT * FROM m.items WHERE supplier_id = 'ASHBY'; INSERT INTO rules SELECT * FROM m.rules; INSERT INTO calendar SELECT * FROM m.calendar;
    INSERT INTO documents SELECT * FROM m.documents WHERE supplier_id = 'ASHBY';
    INSERT INTO orders SELECT * FROM m.orders WHERE supplier_id = 'ASHBY';
    INSERT INTO order_lines SELECT * FROM m.order_lines WHERE po IN ${own}; INSERT INTO order_changes SELECT * FROM m.order_changes WHERE po IN ${own};
    INSERT INTO shipments SELECT * FROM m.shipments WHERE po IN ${own}; INSERT INTO shipment_lines SELECT * FROM m.shipment_lines WHERE po IN ${own};
    INSERT INTO cartons SELECT * FROM m.cartons WHERE po IN ${own}; INSERT INTO receipts SELECT * FROM m.receipts WHERE po IN ${own};
    INSERT INTO invoices SELECT * FROM m.invoices WHERE po IN ${own}; INSERT INTO invoice_lines SELECT * FROM m.invoice_lines WHERE po IN ${own};
    INSERT INTO remittance_items SELECT * FROM m.remittance_items WHERE payee_id = 'ASHBY'; INSERT INTO adjustments SELECT * FROM m.adjustments WHERE payee_id = 'ASHBY';
    INSERT INTO errors SELECT e.* FROM m.errors e JOIN m.documents d ON d.doc_id = e.doc_id WHERE d.supplier_id = 'ASHBY';
    INSERT INTO warehouse_orders SELECT * FROM m.warehouse_orders; INSERT INTO store_activity SELECT * FROM m.store_activity;
    INSERT INTO events SELECT * FROM m.events WHERE (po IS NULL OR po IN ${own} OR po NOT LIKE 'NR-%') AND system <> 'Northfield quality records';
    INSERT INTO rule_sets SELECT * FROM m.rule_sets; INSERT INTO rule_versions SELECT * FROM m.rule_versions;
    INSERT INTO item_versions SELECT * FROM m.item_versions WHERE sku IN (SELECT sku FROM items); INSERT INTO item_prices SELECT * FROM m.item_prices WHERE sku IN (SELECT sku FROM items);
    INSERT INTO document_links SELECT * FROM m.document_links WHERE doc_id IN (SELECT doc_id FROM documents) AND prev_doc_id IN (SELECT doc_id FROM documents);
    INSERT INTO shipment_plans SELECT * FROM m.shipment_plans WHERE event_id IN (SELECT id FROM events); INSERT INTO warehouse_scans SELECT * FROM m.warehouse_scans WHERE event_id IN (SELECT id FROM events);
    INSERT INTO carrier_events SELECT * FROM m.carrier_events WHERE event_id IN (SELECT id FROM events);
    INSERT INTO findings SELECT * FROM m.findings WHERE side = 'Ashby'; INSERT INTO finding_actions SELECT * FROM m.finding_actions WHERE finding_id IN (SELECT finding_id FROM findings);
    INSERT INTO findings_caught SELECT * FROM m.findings_caught WHERE finding_id IN (SELECT finding_id FROM findings);
    ${STAGES.flatMap((st) => st.views?.ashby || []).join(';\n')}${STAGES.some((st) => st.views?.ashby?.length) ? ';' : ''}
    COMMIT;`);
  db.exec('DETACH DATABASE m'); db.exec('DROP TABLE connections; DROP TABLE access_log; DROP TABLE proposals; DROP TABLE review_notes; DROP TABLE draft_rules; DROP TABLE rule_replays; DROP TABLE agent_changes;'); db.exec('VACUUM'); db.close();
}

/** A copy holding only what Northfield may read, for read-only SQL: every supplier's exchanged documents and the
 * records they carry, Northfield's own systems, the deduction cases, and evidence a supplier shared into a case.
 * Ashby's ERP, warehouse, carrier and agent records, the 940 and 945, Ashby's exchanges with its carrier (204, 214, 210
 * and their 997s, T1.15) and Ashby's policies are left out. */
function buildNorthfieldView() {
  const db = new DatabaseSync(NORTHFIELD_DB, { enableForeignKeyConstraints: false }); // a scoped copy, as above
  db.exec(SCHEMA());
  db.exec(`ATTACH DATABASE '${MAIN_DB.replace(/'/g, "''")}' AS m`);
  db.exec(`BEGIN;
    INSERT INTO parties SELECT * FROM m.parties WHERE kind IN ('Retailer','Supplier');
    INSERT INTO people SELECT * FROM m.people; INSERT INTO locations SELECT * FROM m.locations; INSERT INTO items SELECT * FROM m.items;
    INSERT INTO rules SELECT * FROM m.rules WHERE owner NOT LIKE 'Ashby%'; INSERT INTO calendar SELECT * FROM m.calendar;
    INSERT INTO documents SELECT * FROM m.documents WHERE doc_type NOT IN ('940','945') AND partner_id NOT IN ('LAKELINE','TRADINGGRID');
    -- On collect freight Northfield routes the load and Lakeline is its carrier (NF-3.3, freight_terms tendered_by NORTHFIELD),
    -- so Lakeline's shipment status (214) on a routed load is Northfield's record too (P19 ship notice chase, owner 16 Nov).
    INSERT INTO documents SELECT * FROM m.documents WHERE doc_type = '214' AND partner_id = 'LAKELINE' AND po IN (SELECT po FROM m.routing_requests);
    INSERT INTO orders SELECT * FROM m.orders; INSERT INTO order_lines SELECT * FROM m.order_lines; INSERT INTO order_changes SELECT * FROM m.order_changes;
    INSERT INTO shipments SELECT * FROM m.shipments; INSERT INTO shipment_lines SELECT * FROM m.shipment_lines; INSERT INTO cartons SELECT * FROM m.cartons;
    INSERT INTO receipts SELECT * FROM m.receipts; INSERT INTO invoices SELECT * FROM m.invoices; INSERT INTO invoice_lines SELECT * FROM m.invoice_lines;
    INSERT INTO remittance_items SELECT * FROM m.remittance_items; INSERT INTO adjustments SELECT * FROM m.adjustments;
    INSERT INTO errors SELECT * FROM m.errors; INSERT INTO store_activity SELECT * FROM m.store_activity;
    INSERT INTO events SELECT * FROM m.events WHERE party = 'NORTHFIELD' OR system = 'Northfield deduction case' OR json_extract(data, '$.in_case') IS NOT NULL
      OR (kind IN ('carrier.pickup_missed', 'carrier.arrived_at_pickup') AND po IN (SELECT po FROM m.routing_requests));
    INSERT INTO review_notes SELECT * FROM m.review_notes; INSERT INTO draft_rules SELECT * FROM m.draft_rules;
    INSERT INTO rule_versions SELECT * FROM m.rule_versions WHERE rule_id IN (SELECT id FROM rules); INSERT INTO rule_sets SELECT * FROM m.rule_sets WHERE id IN (SELECT rule_set FROM rule_versions);
    INSERT INTO item_versions SELECT * FROM m.item_versions; INSERT INTO item_prices SELECT * FROM m.item_prices;
    INSERT INTO document_links SELECT * FROM m.document_links WHERE doc_id IN (SELECT doc_id FROM documents) AND prev_doc_id IN (SELECT doc_id FROM documents);
    INSERT INTO shipment_plans SELECT * FROM m.shipment_plans WHERE event_id IN (SELECT id FROM events); INSERT INTO warehouse_scans SELECT * FROM m.warehouse_scans WHERE event_id IN (SELECT id FROM events);
    INSERT INTO carrier_events SELECT * FROM m.carrier_events WHERE event_id IN (SELECT id FROM events);
    INSERT INTO findings SELECT * FROM m.findings WHERE side = 'Northfield'; INSERT INTO finding_actions SELECT * FROM m.finding_actions WHERE finding_id IN (SELECT finding_id FROM findings);
    ${STAGES.flatMap((st) => st.views?.northfield || []).join(';\n')}${STAGES.some((st) => st.views?.northfield?.length) ? ';' : ''}
    COMMIT;`);
  db.exec('DETACH DATABASE m'); db.exec('DROP TABLE connections; DROP TABLE access_log; DROP TABLE proposals; DROP TABLE warehouse_orders; DROP TABLE rule_replays; DROP TABLE agent_changes;'); db.exec('VACUUM'); db.close();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) buildWorld();
void readdirSync;
