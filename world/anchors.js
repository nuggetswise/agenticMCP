// The named records every prototype stands on: one order story, the charge cases, the store refill,
// the risk queue, the trade test and programme setup. Each sits at its moment on the story calendar.
import { et, addH, addD, etDay } from './lib.js';
import { D, iso } from './log.js';
import { lotOf } from './lots.js';
import { ITEM, BUYER_FX, locations, PARTY } from './ref.js';
const LOC_WH1 = locations.find((l) => l.id === 'ASH-WH1'); const ASHBY_GLN = PARTY.ASHBY.gln; const LOC_JOL = locations.find((l) => l.id === 'KIN-JOL');
/** Supplier ERP stock read sent to Trading Grid as an 846 (round plan, 26 November 2026, EDI first): Ashby's own record. */
const erp846 = (L, at, ref, site, items) => L.doc({ type: '846', from: 'ASHBY', to: 'TRADINGGRID', at, as_of: iso(at), ref, site_name: site.name, site_gln: site.gln, client_name: 'Ashby Supplier', client_gln: ASHBY_GLN, items: items.map((x) => ({ gtin: ITEM[x.sku].gtin, waves: [], ...x })) });
import { P5 } from './p5-physical.js';

const day = (d, hm) => et(d, hm);
const ev = (L, at, kind, po, system, party, channel, data) => L.event({ at, kind, po, system, party, channel, data });
const mk = (po, lines, o) => ({ po, supplier: 'ASHBY', shipTo: 'DC2', site: 'ASH-WH1', stream: 'buyer', ...o, lines: lines.map(([sku, qty], i) => ({ line: i + 1, sku, qty, price: ITEM[sku].case_price })) });
const cartonsFor = (W, from, lines) => { const c = []; let s = from; for (const [line, n] of lines) for (let k = 0; k < n; k++) c.push({ sscc: W.sscc(s++), line, qty: 1 }); return c; };

/** A free buyer-order number just after the open order Northfield issued on or before a day offset from 8 Nov. */
function numberNear(d0, bump) { const p = [...BUYER_FX.pos].filter((x) => x.d0 <= d0).sort((a, b) => b.d0 - a.d0 || b.id.localeCompare(a.id))[0]; return `NR-${Number(p.id.slice(3)) + bump}`; }

export function anchors(L, W) {
  const A = W.anchor = {};

  // ---------- Week 1: Marketplace seller invited to Wholesale; first Wholesale order (P4) ----------
  {
    const po = A.p4 = numberNear(-41, 1); const O = mk(po, [['ASH-MUG-12', 120], ['ASH-NAP-4', 48]], { requested: '2026-10-02', poDate: iso(day('2026-09-28', '08:05')) });
    ev(L, day('2026-09-27', '10:00'), 'programme.invited', null, 'Northfield supplier programme', 'NORTHFIELD', 'API', { programme: 'Wholesale', supplier: 'Ashby Supplier', by: 'Jordan Ellis', basis: 'Marketplace demand', marketplace_state: 'Active, unchanged' });
    // Owner decision, 27 November 2026: the invitation comes first, then Ashby accepts and sends its catalogue, then the
    // GS1 check runs on the catalogue's arrival. The finding moves from 11:30 to 10:35; P4 opens at 10:00 on Ashby's side.
    ev(L, day('2026-09-27', '10:20'), 'programme.accepted', null, 'Northfield supplier programme', 'ASHBY', 'API', { programme: 'Wholesale', accepted_by: 'Priya Raman' });
    ev(L, day('2026-09-27', '10:30'), 'catalogue.sent', null, 'Trading Grid', 'ASHBY', 'API', { to: 'Northfield Retailer', programme: 'Wholesale', sent_by: 'Priya Raman', items: [{ sku: 'ASH-MUG-12', gtin: ITEM['ASH-MUG-12'].gtin }, { sku: 'ASH-NAP-4', gtin: ITEM['ASH-NAP-4'].gtin }] });
    ev(L, day('2026-09-27', '10:35'), 'catalogue.item_conflict', null, 'Trading Grid', 'ASHBY', 'API', { check: 'Check against GS1: company prefix 0614141 and the Wholesale item record', in_sync: [{ sku: 'ASH-MUG-12', gtin: ITEM['ASH-MUG-12'].gtin }], sku: 'ASH-NAP-4', marketplace_gtin: '10614142000131', wholesale_gtin: ITEM['ASH-NAP-4'].gtin, finding: 'Marketplace GTIN outside Ashby’s GS1 company prefix 0614141', resolution: 'Wholesale item setup accepted on Trading Grid; Marketplace listing unchanged' });
    // Round plan, 26 November 2026: approval and activation are separate records. Approval record version 1 carries the
    // 12 setup values P2's reuse rule classifies for Drop-ship.
    ev(L, day('2026-09-27', '14:50'), 'programme.approved', null, 'Northfield supplier programme', 'NORTHFIELD', 'API', { programme: 'Wholesale', approved_by: 'Jordan Ellis', record: 'Wholesale approval, version 1', setup: [
      { field: 'Company', value: 'Ashby Supplier', drop_ship: 'Reusable' }, { field: 'Contact', value: 'Priya Raman', drop_ship: 'Reusable' }, { field: 'Contact email', value: 'priya@ashby.example', drop_ship: 'Reusable' },
      { field: 'Supplier GLN', value: '0614141002085', drop_ship: 'Reusable' }, { field: 'Item reference', value: 'ASH-MUG-12', drop_ship: 'Reusable' },
      { field: 'Fulfilment origin', value: 'Ashby warehouse ASH-WH1 (GLN 0614141002122)', drop_ship: 'Different: Kinross Groveport, setup code EX-WH1, GLN 0614141003013' },
      { field: 'Returns contact', value: null, drop_ship: 'Missing' }, { field: 'Return-to-vendor address', value: null, drop_ship: 'Missing' }, { field: 'Ship methods', value: null, drop_ship: 'Missing' },
      { field: 'Carrier account', value: null, drop_ship: 'Missing' }, { field: 'Labels', value: null, drop_ship: 'Missing' },
      { field: 'DC appointment', value: 'DC 2 dock window 06:00 to 14:00', drop_ship: 'Not applicable: parcel orders have none' }] });
    ev(L, day('2026-09-27', '15:00'), 'programme.activated', null, 'Northfield supplier programme', 'NORTHFIELD', 'API', { programme: 'Wholesale', activated_by: 'Jordan Ellis', tests: 'Passed' });
    // MKT-20931 travels as EDI on Northfield Marketplace's own interchange (owner decision, 27 November 2026).
    { const M = mk('MKT-20931', [['ASH-MUG-12', 2]], { partner: 'MARKETPLACE', stream: 'marketplace', programme: 'MKTP', shipTo: 'MKT-CUST', requested: '2026-09-30', poDate: iso(day('2026-09-28', '07:40')) });
      D.po(L, M, day('2026-09-28', '07:40')); D.ack(L, M, day('2026-09-28', '07:55'), { ref: 'ACK-MKT-20931' });
      const mdep = day('2026-09-29', '14:00'); D.asn(L, M, addH(mdep, 0.2), { ref: 'ASN-MKT-20931', shippedAt: mdep, deliveryDate: '2026-09-30', scac: 'UPSN', status: 'CC', cartons: cartonsFor(W, 2951, [[1, 2]]) }); }
    // Round plan, 26 November 2026 (EDI first): Northfield no longer reads Ashby's ERP by API (R30). Ashby's ERP read stays
    // Ashby's own, and Ashby's inventory advice (846) reaches Northfield after the acknowledgment, with available stock only.
    ev(L, day('2026-09-28', '08:00'), 'erp.inventory_read', null, 'Supplier ERP', 'ASHBY', 'API', { sku: 'ASH-MUG-12', on_hand: 410, meaning: 'On hand' });
    ev(L, day('2026-09-28', '08:00'), 'erp.inventory_read', null, 'Supplier ERP', 'ASHBY', 'API', { sku: 'ASH-NAP-4', on_hand: 186, meaning: 'On hand', site: 'ASH-WH1', basis: 'Invented (owner, 27 November 2026)' });
    L.doc({ type: '846', from: 'ASHBY', to: 'NORTHFIELD', at: day('2026-09-28', '08:55'), as_of: iso(day('2026-09-28', '08:55')), ref: 'IA-ASH-WH1-20260928', site_name: LOC_WH1.name, site_gln: LOC_WH1.gln, client_name: 'Ashby Supplier', client_gln: ASHBY_GLN, items: [{ sku: 'ASH-MUG-12', gtin: ITEM['ASH-MUG-12'].gtin, on_hand: 290, available: 290, waves: [] }, { sku: 'ASH-NAP-4', gtin: ITEM['ASH-NAP-4'].gtin, on_hand: 138, available: 138, waves: [] }] }); // 410 less 120 and 186 less 48 reserved for NR-449510
    // The platform's offer quantity per item: Ashby's 846 to Northfield Marketplace, the same available stock (owner, 27 November).
    L.doc({ type: '846', from: 'ASHBY', to: 'MARKETPLACE', at: day('2026-09-28', '08:56'), as_of: iso(day('2026-09-28', '08:55')), ref: 'IA-MKT-20260928', site_name: LOC_WH1.name, site_gln: LOC_WH1.gln, client_name: 'Ashby Supplier', client_gln: ASHBY_GLN, items: [{ sku: 'ASH-MUG-12', gtin: ITEM['ASH-MUG-12'].gtin, on_hand: 290, available: 290, waves: [] }, { sku: 'ASH-NAP-4', gtin: ITEM['ASH-NAP-4'].gtin, on_hand: 138, available: 138, waves: [] }] });
    D.po(L, O, day('2026-09-28', '08:05')); D.ack(L, O, day('2026-09-28', '08:50'));
    const dep = day('2026-10-01', '15:00'); const c = cartonsFor(W, 2001, [[1, 120], [2, 48]]);
    ev(L, dep, 'wms.departure_scan', po, 'Supplier ERP', 'ASHBY', 'API', { shipment: `SHP-${po.slice(3)}`, carrier: 'Lakeline Freight' });
    D.asn(L, O, addH(dep, 0.2), { ref: `ASN-${po.slice(3)}`, shippedAt: dep, deliveryDate: '2026-10-02', cartons: c });
    D.invoice(L, O, addH(dep, 1), { ref: `INV-${po.slice(3)}` });
    D.receipt(L, O, day('2026-10-02', '07:30'), { ref: `RCV-DC2-${po.slice(5)}0`, asnRef: `ASN-${po.slice(3)}`, qty: { 1: 120, 2: 48 } });
    W.pay.push({ O, invRef: `INV-${po.slice(3)}`, amount: 8323.2, at: day('2026-10-31', '08:00') });
  }

  // ---------- Week 1: an emailed PDF order becomes EDI (P1) ----------
  {
    const po = A.p1 = numberNear(-41, 3); const O = mk(po, [['ASH-MUG-12', 300], ['ASH-NAP-4', 120], ['ASH-HNY-340', 80]], { requested: '2026-10-03', poDate: iso(day('2026-09-28', '09:12')) });
    ev(L, day('2026-09-28', '09:12'), 'intake.email', po, 'Trading Grid', 'NORTHFIELD', 'Email', { from: 'buying@northfield.example', attachment: 'PDF purchase order', result: 'Read, matched and approved by Priya Raman; purchase order created as EDI 850 and posted to the Supplier ERP as a sales order' });
    ev(L, day('2026-09-28', '09:40'), 'intake.duplicate', po, 'Trading Grid', 'NORTHFIELD', 'Email', { note: 'The same order emailed again; linked to the first, nothing applied twice' });
    D.po(L, O, day('2026-09-28', '09:12')); D.ack(L, O, day('2026-09-28', '10:05'));
    const dep = day('2026-10-02', '18:00'); const c = cartonsFor(W, 1001, [[1, 300], [2, 120], [3, 80]]);
    ev(L, dep, 'wms.departure_scan', po, 'Supplier ERP', 'ASHBY', 'API', { shipment: `SHP-${po.slice(3)}`, carrier: 'Lakeline Freight' });
    D.asn(L, O, addH(dep, 0.15), { ref: `ASN-${po.slice(3)}-A`, shippedAt: dep, deliveryDate: '2026-10-03', cartons: c });
    D.invoice(L, O, addH(dep, 1), { ref: 'INV-7702' });
    D.receipt(L, O, day('2026-10-03', '07:30'), { ref: `RCV-DC2-${po.slice(5)}1`, asnRef: `ASN-${po.slice(3)}-A`, qty: { 1: 300, 2: 120, 3: 80 } });
    W.pay.push({ O, invRef: 'INV-7702', amount: 24552, at: day('2026-11-02', '08:00') });
  }

  // ---------- Week 3: Wholesale readiness from Drop-ship (P2) ----------
  // Owner decision, 30 November 2026: P2 runs from Drop-ship to Wholesale. Ashby's earlier Drop-ship approval is out of
  // scope (no Drop-ship catalogue went through Trading Grid), so the catalogue is a brand-new upload checked against
  // Northfield's catalogue rules. Dates are unchanged; P4's own Wholesale entry stays as it is.
  ev(L, day('2026-10-12', '09:00'), 'programme.agreed', null, 'Northfield supplier programme', 'NORTHFIELD', 'API', { programme: 'Wholesale', supplier: 'Ashby Supplier', drop_ship_state: 'Live, unchanged', draft_from: 'Drop-ship approval, version 1', reuse_rule: 'Same supplier and retailer, Wholesale draft only: each Drop-ship value is classified against Northfield’s Wholesale requirements (Trading Grid rule)', classified: { reusable: ['Company', 'Contact', 'Contact email', 'Supplier GLN', 'Item reference'], different: ['Fulfilment origin: parcels to cases at Kinross Groveport'], not_applicable: ['Returns contact', 'Return-to-vendor address', 'Ship methods'], missing: ['Labels', 'Freight', 'DC appointment'] } });
  ev(L, day('2026-10-12', '09:00'), 'programme.setup_entered', null, 'Trading Grid', 'ASHBY', 'API', { programme: 'Wholesale', by: 'Priya Raman', values: [
    { field: 'Labels', value: 'GS1-128 carton labels, printed by Kinross' }, { field: 'Freight', value: 'Collect, routing request to Northfield (NF-3.2)' }, { field: 'DC appointment', value: 'DC 2 dock window 06:00 to 14:00' }] });
  // Owner decision, 30 November: the catalogue step opens empty; Priya uploads a file with Ashby's 2 items, and the napkin's
  // GTIN in the file fails the GS1 check digit (…133 where the check digit is 2); she corrects it and the check passes.
  ev(L, day('2026-10-12', '09:00'), 'catalogue.uploaded', null, 'Trading Grid', 'ASHBY', 'API', { programme: 'Wholesale', by: 'Priya Raman', to: 'Northfield Retailer', new_items: true, file: 'Ashby Wholesale catalogue (CSV)',
    items: [{ sku: 'ASH-MUG-12', gtin: ITEM['ASH-MUG-12'].gtin, product_name: ITEM['ASH-MUG-12'].description, uom: 'CA' }, { sku: 'ASH-NAP-4', gtin: '10614141000133', product_name: ITEM['ASH-NAP-4'].description, uom: 'CA' }],
    rules: ['GS1-1', 'GS1-2', 'NF-4.14'], result: '1 of 2 items compliant', findings: [{ sku: 'ASH-NAP-4', rule: 'GS1-1', gtin: '10614141000133', finding: 'Check digit is 2, not 3' }] });
  ev(L, day('2026-10-12', '09:10'), 'catalogue.corrected', null, 'Trading Grid', 'ASHBY', 'API', { programme: 'Wholesale', by: 'Priya Raman', sku: 'ASH-NAP-4', from: '10614141000133', to: ITEM['ASH-NAP-4'].gtin, result: '2 of 2 items compliant' });
  for (const [hm, route, test] of [['10:00', 'Pipe17 · API', 'Wholesale order'], ['10:20', 'Pipe17 · API', 'Shipment confirmation with an SSCC per carton'], ['10:40', 'Pipe17 · API', 'Inventory'], ['11:00', 'Pipe17 · API', 'Cancellation before pick'],
    ['11:20', 'Trading Grid · EDI 940', 'Warehouse shipping order'], ['11:40', 'Trading Grid · EDI 945', 'Warehouse shipping advice with an SSCC per carton']])
    ev(L, day('2026-10-13', hm), 'programme.test', null, 'Trading Grid', 'KINROSS', route.endsWith('API') ? 'API' : route.slice(-7), { programme: 'Wholesale', suite: '3PL tests at Kinross Groveport', route, test, result: 'Passed' });
  for (const [hm, set, test] of [['13:00', 'EDI 850', 'Purchase order to a test sales order in the Supplier ERP'], ['13:20', 'EDI 855', 'Order acknowledgment inside 24 hours'], ['13:40', 'EDI 856', 'Ship notice with an SSCC on every carton'],
    ['14:00', 'EDI 846', 'Inventory advice: ASH-MUG-12, 108 cases available at Kinross Groveport (Kinross’s 12:00 reading)'], ['14:20', 'EDI 810', 'Invoice with Northfield’s PO number']])
    ev(L, day('2026-10-13', hm), 'programme.test', null, 'Trading Grid', 'NORTHFIELD', set, { programme: 'Wholesale', suite: 'Northfield tests', route: `Trading Grid · ${set}`, test, result: 'Passed' });
  ev(L, day('2026-10-14', '11:00'), 'programme.submitted', null, 'Trading Grid', 'ASHBY', 'API', { programme: 'Wholesale', by: 'Priya Raman', to: 'Northfield Retailer' });
  ev(L, day('2026-10-15', '10:00'), 'programme.approved', null, 'Northfield supplier programme', 'NORTHFIELD', 'API', { programme: 'Wholesale', approved_by: 'Jordan Ellis' });
  ev(L, day('2026-10-15', '16:00'), 'programme.activated', null, 'Northfield supplier programme', 'NORTHFIELD', 'API', { programme: 'Wholesale', activated_by: 'Jordan Ellis' });

  // ---------- Weeks 4 and 5: store activity to a refill order (P9) ----------
  {
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const stores = []; for (let i = 101; i <= 124; i++) stores.push(i); for (let i = 201; i <= 216; i++) stores.push(i);
    const w1 = stores.map((n) => { if (n === 114) return { n, sold: 12, oh: 0, avg: 42 }; if (n === 207) return { n, sold: 3, oh: 48, avg: 3 }; const avg = Math.round(26 + rnd() * 24); const sold = Math.max(8, Math.round(avg + (rnd() - 0.5) * 10)); const oh = Math.round(avg * (3 + rnd() * 3.6)); return { n, sold, oh, avg }; });
    const w2 = w1.map((r) => { if (r.n === 114) return { ...r, sold: 31, oh: 9, avg: 38 }; if (r.n === 207) return { ...r, sold: 2, oh: 22 }; if (r.n === 118) return { ...r, oh: Math.max(0, r.oh + 24 - r.sold) }; return { ...r, oh: Math.max(0, r.oh - r.sold + Math.round(r.avg * 0.9)) }; });
    // 23 November 2026 (rebuild plan Step 3, P9): each report also carries units received (852 QR) and units transferred
    // between stores (852 QZ, positive in, negative out), derived from the stock balances: on hand at the end of the week
    // = on hand at its start + received + transfers in - transfers out - sold. In the 18 to 24 October week every store
    // except 114 and 207 holds its stock, so it received what it sold; 114 and 207 received nothing (their stock ran down
    // from 12 and 51, world/stages/records.js). In the 25 to 31 October week store 207's 24 pairs move to store 118 (the
    // recorded transfer recommendation) and store 114 receives NR-451207's 40 pairs.
    const PREV_W1 = { 114: 12, 207: 51 };
    // 24 November 2026 (owner decision, P9): sell-through follows SPS, units sold / units received in the week, so a store
    // that receives exactly what it sells reads 100% every week. Every store except 114, 207 and 118 now receives in whole
    // cartons of 40 pairs (0, 40 or 80 a week), chosen so its stock stays near the level it holds on 24 October. Weeks are
    // worked back from that level; units sold are unchanged. The four earlier weeks are written by world/stages/records.js
    // from W.storeWeeks.prior.
    const SWING = [2, -1, 1, -2], prior = {};
    for (const r of w1) {
      if (r.n === 114 || r.n === 207 || r.n === 118) continue;
      const sold = [0, 1, 2, 3].map((w) => r.avg + SWING[(w + r.n) % 4]).concat([r.sold]);
      const oh = [], rec = []; oh[4] = r.oh;
      for (let j = 4; j >= 0; j--) {
        let best = null;
        for (const c of [0, 40, 80]) { const before = oh[j] - c + sold[j]; const score = Math.abs(before - r.oh) + (c === 40 && (r.n + j) % 3 === 0 ? 6 : 0); if (before > 0 && (best == null || score < best.score)) best = { c, before, score }; }
        rec[j] = best.c; if (j > 0) oh[j - 1] = best.before; else prior.open = prior.open || {}, prior.open[r.n] = best.before;
      }
      prior[r.n] = [0, 1, 2, 3].map((w) => [sold[w], oh[w], rec[w]]);
      PREV_W1[r.n] = oh[3];
    }
    const flows = (prev, r, moved = {}) => { const net = r.oh - prev + r.sold; const t = moved[r.n] || 0; return { received: net - t, transfer_in: t > 0 ? t : 0, transfer_out: t < 0 ? -t : 0 }; };
    const act = (at, s, e, rows, fl) => L.doc({ type: '852', from: 'NORTHFIELD', to: 'ASHBY', at, period_start: s, period_end: e, buyer_name: 'Northfield Retailer', buyer_gln: '0614141000050', vendor_name: 'Ashby Supplier', vendor_gln: '0614141002085', items: [{ upc: '614141000166', sku: 'ASH-TRL-09', uom: 'EA', stores: rows.map((r) => ({ store: String(r.n), sold: r.sold, on_hand: r.oh, ...fl(r) })) }] });
    act(day('2026-10-25', '06:10'), '2026-10-18', '2026-10-24', w1, (r) => flows(PREV_W1[r.n] ?? r.oh, r));
    act(day('2026-11-01', '06:10'), '2026-10-25', '2026-10-31', w2, (r) => flows(w1.find((x) => x.n === r.n).oh, r, { 207: -24, 118: 24 }));
    W.storeWeeks = { w1, w2, prior };
    ev(L, day('2026-10-26', '08:05'), 'erp.inventory_read', null, 'Supplier ERP', 'ASHBY', 'EDI 846', { sku: 'ASH-TRL-09', available: 980, unit: 'Pairs', meaning: 'Available' });
    erp846(L, day('2026-10-26', '08:05'), 'IA-ERP-20261026-0805', LOC_WH1, [{ sku: 'ASH-TRL-09', on_hand: 980, available: 980 }]);
    ev(L, day('2026-10-26', '08:07'), 'rule.recommendation', null, 'Trading Grid', 'ASHBY', 'API', { found_by: 'Ashby replenishment rule AP-6.1', acting_for: 'Priya Raman', store: 114, finding: 'Empty shelf', recommend: 'New order', pairs: 40, approved_by: 'Priya Raman' });
    const po = A.p9 = 'NR-451207'; const O = { po, supplier: 'ASHBY', shipTo: 'STORE114', site: 'ASH-WH1', programme: 'STORE', requested: '2026-10-27', poDate: iso(day('2026-10-26', '10:20')), stream: 'store', lines: [{ line: 1, sku: 'ASH-TRL-09', qty: 40, price: 38, uom: 'PR' }] };
    D.po(L, O, day('2026-10-26', '10:20')); D.ack(L, O, day('2026-10-26', '10:50'));
    const dep = day('2026-10-26', '16:00');
    ev(L, dep, 'wms.departure_scan', po, 'Supplier ERP', 'ASHBY', 'API', { shipment: 'SHP-451207-1', carrier: 'Lakeline Freight' });
    D.asn(L, O, day('2026-10-26', '16:05'), { ref: 'ASN-451207-1', shippedAt: dep, deliveryDate: '2026-10-27', cartons: [{ sscc: W.sscc(471), line: 1, qty: 40 }], lines: [{ line: 1, sku: 'ASH-TRL-09', qty: 40, uom: 'PR' }] });
    D.invoice(L, O, day('2026-10-26', '17:00'), { ref: 'INV-451207' });
    D.receipt(L, O, day('2026-10-27', '09:10'), { ref: 'RCV-S114-51207', asnRef: 'ASN-451207-1', qty: { 1: 40 } });
    W.pay.push({ O, invRef: 'INV-451207', amount: 1520, at: day('2026-11-25', '08:00') });
    // Shelf Agent's other two decisions later in the quarter: goods already in transit, and a transfer.
    // 18 November 2026: store 207's finding was recorded here a week late (2 November). It is recorded once, on 26 October,
    // by the `records` stage; this record is withdrawn in place so no other record is renumbered.
    L.retireEvent(day('2026-11-02', '08:07'));
  }

  // ---------- Week 6: the order story, PO NR-450118 ----------
  {
    const po = 'NR-450118'; const O = A.story = mk(po, [['ASH-MUG-12', 300], ['ASH-NAP-4', 120], ['ASH-HNY-340', 80]], { site: 'KIN-JOL', requested: '2026-11-07', poDate: iso(day('2026-11-02', '09:12')) }); // ships from Ashby's 3PL warehouse (26 November 2026)
    D.po(L, O, day('2026-11-02', '09:12'));
    D.change(L, O, day('2026-11-02', '10:40'), 2, [{ line: 1, code: 'QD', qty: 250, qty_left: 250 }]);
    D.change(L, O, day('2026-11-02', '13:05'), 3, [{ line: 1, code: 'QI', qty: 300, qty_left: 300 }, { line: 2, code: 'RS', qty: 120, qty_left: 120, date: '2026-11-09' }]);
    ev(L, day('2026-11-02', '15:30'), 'erp.inventory_read', po, 'Supplier ERP', 'ASHBY', 'EDI 846', { sku: 'ASH-MUG-12', on_hand: 410, committed: 140, available: 270, meaning: 'On hand', site: 'KIN-JOL' });
    erp846(L, day('2026-11-02', '15:30'), 'IA-ERP-20261102-1530', LOC_JOL, [{ sku: 'ASH-MUG-12', on_hand: 410, available: 270 }]);
    ev(L, day('2026-11-02', '15:52'), 'erp.inventory_read', po, 'Supplier ERP', 'ASHBY', 'EDI 846', { sku: 'ASH-HNY-340', on_hand: 96, meaning: 'On hand', note: 'Earlier reading was 31 hours old and stale' });
    erp846(L, day('2026-11-02', '15:52'), 'IA-ERP-20261102-1552', LOC_JOL, [{ sku: 'ASH-HNY-340', on_hand: 96, available: 96 }]);
    ev(L, day('2026-11-02', '16:10'), 'approval', po, 'Trading Grid', 'ASHBY', 'API', { approved_by: 'Priya Raman', what: 'Change response: line 1 270 cases, line 2 120 cases on 9 Nov, line 3 80 cases' });
    D.changeAck(L, O, day('2026-11-02', '16:12'), 3, 'CHA-450118', [{ line: 1, code: 'IQ', qty: 270 }, { line: 2, code: 'IA', qty: 120, date: '2026-11-09' }, { line: 3, code: 'IA', qty: 80 }]);
    // 17 November 2026: no quantity rests on a phone agreement. Northfield answers the change response with order change 4
    // (line 1 at 270, 16:40) and Ashby acknowledges it (865, 16:54); both documents and their 997s are written by the
    // `records` stage (world/stages/records.js), so no existing interchange is renumbered. Priya's approval takes the place
    // of the withdrawn record, which keeps every later record's id.
    ev(L, day('2026-11-02', '16:52'), 'approval', po, 'Trading Grid', 'ASHBY', 'API', { approved_by: 'Priya Raman', what: 'Change acknowledgment to order change 4: line 1 270 cases accepted' });
    // Shipment 1: lines 1 and 3, 350 cartons. The first ship notice draft carried line 1 at 300 and was held.
    const c1 = [...cartonsFor(W, 1, [[1, 270]]), ...cartonsFor(W, 391, [[3, 80]])];
    ev(L, day('2026-11-06', '11:00'), 'tg.hold', po, 'Trading Grid', 'ASHBY', 'API', { document: 'ASN-450118-1 draft', rule: 'NF-4.5', finding: 'Line 1 ship notice 300 against 270 accepted', exposure_estimate: 150, corrected_by: 'Priya Raman', corrected_from: "Shipping advice WSA-450118-1 (945) from Ashby's 3PL warehouse at 18:12: 350 cartons, 270 on line 1 and 80 on line 3", rebuilt_at: iso(day('2026-11-06', '18:12')), release_rule: 'AP-1.3', approved_by: 'Priya Raman', approved_at: iso(day('2026-11-06', '18:18')), released_at: iso(day('2026-11-06', '18:20')) });
    const dep1 = day('2026-11-06', '18:00');
    D.whOrder(L, O, day('2026-11-06', '06:00'), 'WSO-450118', { shipDate: '2026-11-06', qty: { 1: 270, 2: 120, 3: 80 } }); // one warehouse shipping order; Kinross answers it with a 945 per shipment
    // 27 November 2026 (round plan, EDI first): the 945 is the warehouse's record of shipment 1, so its API load scan is
    // withdrawn (it keeps its place in the event numbering). The departure scan stays: it starts NF-4.2's hour, and the
    // quarter's caught missing-document finding on this ship notice rests on it.
    L.retireEvent(addH(dep1, -0.5));
    ev(L, dep1, 'wms.departure_scan', po, 'Kinross warehouse system', 'KINROSS', 'API', { shipment: 'SHP-450118-1', carrier: 'Lakeline Freight' });
    D.whAdvice(L, O, addH(dep1, 0.2), 'WSA-450118-1', { shipmentId: 'SHP-450118-1', shippedAt: dep1, ordered: { 1: 270, 2: 0, 3: 80 }, shipped: { 1: 270, 2: 0, 3: 80 }, cartons: c1.map((c) => ({ ...c, ...(c.line === 3 ? lotOf('ASH-HNY-340', iso(dep1)) || {} : {}) })), tracking: 'BOL-88190', noLedger: true });
    // 27 November 2026: the ship notice is rebuilt from the 3PL warehouse's 945 (18:12) and released at 18:20, inside
    // NF-4.2's hour after the 18:00 departure (the held draft was sent at 11:25). It keeps its control number (`numAt`); its 997 follows it.
    D.asn(L, O, day('2026-11-06', '18:20'), { ref: 'ASN-450118-1', shippedAt: dep1, deliveryDate: '2026-11-07', cartons: c1, qty: { 1: 270, 2: 0, 3: 80 }, bol: 'BOL-88190', seal: 'SL-3302871', status: 'BP' }).numAt = iso(day('2026-11-06', '11:25'));
    D.receipt(L, O, day('2026-11-07', '07:20'), { ref: 'RCV-DC2-77290', asnRef: 'ASN-450118-1', qty: { 1: 270, 3: 80 } });
    // Shipment 2: line 2, 120 cartons, sealed trailer.
    const c2 = cartonsFor(W, 271, [[2, 120]]); const dep2 = day('2026-11-08', '18:00');
    ev(L, day('2026-11-08', '14:05'), 'wms.pack_scan', po, 'Kinross warehouse system', 'KINROSS', 'API', { shipment: 'SHP-450118-2', cartons_packed: 120 });
    ev(L, day('2026-11-08', '17:21'), 'wms.load_scan', po, 'Kinross warehouse system', 'KINROSS', 'API', { shipment: 'SHP-450118-2', cartons_loaded: 120, cartons_expected: 120, by_sscc: true, includes: '006141410000003006', in_case: 'DC-40877' });
    ev(L, day('2026-11-08', '17:48'), 'carrier.bill_of_lading', po, 'Lakeline Freight', 'LAKELINE', 'Portal API, image', { bol: 'BOL-88229', trailer: 'LKL-53-0612', terms: 'Collect; loaded and counted by shipper', seal: 'SL-3302918', in_case: 'DC-40877' });
    ev(L, dep2, 'wms.departure_scan', po, 'Kinross warehouse system', 'KINROSS', 'API', { shipment: 'SHP-450118-2', carrier: 'Lakeline Freight' });
    D.whAdvice(L, O, addH(dep2, 0.05), 'WSA-450118-2', { shipmentId: 'SHP-450118-2', shippedAt: dep2, ordered: { 1: 0, 2: 120, 3: 0 }, shipped: { 1: 0, 2: 120, 3: 0 }, cartons: c2, tracking: 'BOL-88229', noLedger: true });
    D.asn(L, O, day('2026-11-08', '18:06'), { ref: 'ASN-450118-2', shippedAt: dep2, deliveryDate: '2026-11-09', cartons: c2, qty: { 1: 0, 2: 120, 3: 0 }, bol: 'BOL-88229', seal: 'SL-3302918' });
    const inv = D.invoice(L, O, day('2026-11-08', '10:00'), { ref: 'INV-7731', qty: { 1: 300, 2: 120, 3: 80 } });
    // 18 November 2026 (P14): sent on Jordan Ellis's approval at 09:04 on 10 November (was 10:20 on 8 November, as the invoice was
    // held), rejecting line 1 and line 2: by then receiving advice RCV-DC2-77355 shows 119 of line 2's 120. It keeps its control number.
    D.advice(L, inv, day('2026-11-10', '09:04'), { action: 'TE', errors: [{ code: 'QTY', cause: W.TED.QTY.cause, seg: 'IT1', elem: 2, bad: '300', allowed: '270 accepted on line 1; held value $1,620.00' },
      { code: 'QTY', cause: W.TED.QTY.cause, seg: 'IT1', elem: 2, bad: '120', allowed: '119 received on line 2; held value $38.40' }] }).numAt = iso(day('2026-11-08', '10:20'));
    ev(L, day('2026-11-09', '06:35'), 'carrier.delivery_receipt', po, 'Lakeline Freight', 'LAKELINE', 'Portal API, image', { shipment: 'SHP-450118-2', delivered: 120, exceptions: 'None', seal: 'SL-3302918 intact', in_case: 'DC-40877' });
    D.receipt(L, O, day('2026-11-09', '07:20'), { ref: 'RCV-DC2-77355', asnRef: 'ASN-450118-2', qty: { 2: 119 }, short: { 2: 1 }, notScanned: { 2: ['006141410000003006'] } });
    D.invoice(L, O, day('2026-11-10', '15:30'), { ref: 'INV-7731C', replaces: 'INV-7731', qty: { 1: 270, 2: 120, 3: 80 } });
    ev(L, day('2026-11-20', '09:00'), 'case.opened', po, 'Northfield deduction case', 'NORTHFIELD', 'API', { case: 'DC-40877', charge: 'SH01', amount: 88.4, line: 2, cartons: 1, deduction: 'DM-55102', dispute_deadline: '2027-01-30' });
    ev(L, day('2026-12-02', '10:15'), 'case.dispute', po, 'Northfield deduction case', 'ASHBY', 'API', { case: 'DC-40877', charge: 'SH01', amount: 88.4, approved_by: 'Priya Raman', evidence: ['Bill of lading with seal', 'Proof of delivery', 'Load scan by SSCC'] });
    ev(L, day('2026-12-05', '10:00'), 'case.decision', po, 'Northfield deduction case', 'NORTHFIELD', 'API', { case: 'DC-40877', charge: 'SH01', amount: 88.4, decision: 'Waived', decided_by: 'Jordan Ellis', reason: 'Load scan shows carton 006141410000003006 loaded before the seal' });
    ev(L, day('2026-12-16', '11:00'), 'case.dispute', po, 'Northfield deduction case', 'ASHBY', 'API', { case: 'DC-40877', charge: 'AS02', amount: 151, approved_by: 'Priya Raman', evidence: ['Ship notice transmission time', 'Load scan by SSCC'] });
    ev(L, day('2026-12-21', '14:00'), 'case.decision', po, 'Northfield deduction case', 'NORTHFIELD', 'API', { case: 'DC-40877', charge: 'AS02', amount: 151, decision: 'Upheld', decided_by: 'Jordan Ellis', reason: 'The receiving advice stands at 119 until revised (NF-5.5)' });
    ev(L, day('2027-01-06', '09:00'), 'erp.receivables_match', po, 'Supplier ERP', 'ASHBY', 'API', { payment: 'PMT-991204', matched_to: 'DM-55102', amount: 88.4 });
    ev(L, day('2026-11-30', '09:00'), 'scorecard.published', null, 'Northfield scorecard file', 'NORTHFIELD', 'API', { period: 'November 2026', metric: 'OTIF', official: 0.91, note: 'Counts PO NR-450118 line 2 one carton short' });
  }

  // ---------- Weeks 7 and 8: the other two charge cases (P6) ----------
  {
    const O = A.inv = mk('NR-450390', [['ASH-MUG-12', 264]], { requested: '2026-11-18', poDate: iso(day('2026-11-11', '10:00')) });
    D.po(L, O, day('2026-11-11', '10:00')); D.ack(L, O, day('2026-11-11', '13:00'), { codes: { 1: 'IQ' }, qty: { 1: 240 } });
    const dep = day('2026-11-17', '15:00');
    ev(L, dep, 'wms.departure_scan', O.po, 'Supplier ERP', 'ASHBY', 'API', { shipment: 'SHP-450390', carrier: 'Lakeline Freight' });
    D.asn(L, O, addH(dep, 0.3), { ref: 'ASN-450390', shippedAt: dep, deliveryDate: '2026-11-18', cartons: cartonsFor(W, 3001, [[1, 240]]), qty: { 1: 240 } });
    D.receipt(L, O, day('2026-11-18', '08:10'), { ref: 'RCV-DC2-77702', asnRef: 'ASN-450390', qty: { 1: 240 } });
    const inv = D.invoice(L, O, day('2026-11-18', '09:30'), { ref: 'INV-7790', qty: { 1: 264 } });
    D.advice(L, inv, day('2026-11-19', '08:15'), { action: 'TE', errors: [{ code: 'QTY', cause: W.TED.QTY.cause, seg: 'IT1', elem: 2, bad: '264', allowed: '240 accepted and received; held value $1,296.00' }] });
    D.invoice(L, O, day('2026-11-19', '14:00'), { ref: 'INV-7790C', replaces: 'INV-7790', qty: { 1: 240 } });
    W.pay.push({ O, invRef: 'INV-7790C', amount: 12960, at: day('2026-12-18', '08:00') });
  }
  {
    const O = A.car = mk('NR-450415', [['ASH-MUG-12', 60]], { requested: '2026-11-14', poDate: iso(day('2026-11-11', '15:00')) });
    D.po(L, O, day('2026-11-11', '15:00')); D.ack(L, O, day('2026-11-11', '16:30'));
    const dep = day('2026-11-13', '15:00'); const c = cartonsFor(W, 3301, [[1, 60]]);
    ev(L, addH(dep, -0.2), 'carrier.bill_of_lading', O.po, 'Lakeline Freight', 'LAKELINE', 'Portal API, image', { bol: 'BOL-88412', terms: 'Prepaid; tendered by Ashby', condition: 'Clean', in_case: 'DC-40931' });
    ev(L, dep, 'wms.departure_scan', O.po, 'Supplier ERP', 'ASHBY', 'API', { shipment: 'SHP-450415', carrier: 'Lakeline Freight' });
    D.asn(L, O, addH(dep, 0.3), { ref: 'ASN-450415', shippedAt: dep, deliveryDate: '2026-11-14', cartons: c });
    D.invoice(L, O, addH(dep, 1.2), { ref: 'INV-7768' });
    ev(L, day('2026-11-14', '07:05'), 'carrier.delivery_receipt', O.po, 'Lakeline Freight', 'LAKELINE', 'Portal API, image', { shipment: 'SHP-450415', delivered: 60, exceptions: '2 cartons crushed', in_case: 'DC-40931' });
    D.receipt(L, O, day('2026-11-14', '07:40'), { ref: 'RCV-DC2-77590', asnRef: 'ASN-450415', qty: { 1: 58 }, short: { 1: 2 }, notScanned: { 1: c.slice(-2).map((x) => x.sscc) } });
    ev(L, day('2026-11-21', '09:00'), 'case.opened', O.po, 'Northfield deduction case', 'NORTHFIELD', 'API', { case: 'DC-40931', charge: 'SH01', amount: 208, line: 1, cartons: 2, deduction: 'DM-55140', dispute_deadline: '2027-01-30' });
    ev(L, day('2026-12-02', '11:00'), 'case.accepted', O.po, 'Northfield deduction case', 'ASHBY', 'API', { case: 'DC-40931', charge: 'SH01', amount: 208, approved_by: 'Priya Raman', reason: 'Damage in transit on prepaid freight; Northfield charges the supplier (NF-10.2)' });
    ev(L, day('2026-12-03', '09:30'), 'carrier.claim_filed', O.po, 'Lakeline Freight', 'ASHBY', 'API', { claim: 'CR-2026-031', amount: 108, basis: 'Goods cost of 2 cartons' });
  }
  // Remittances that carry the charges.
  W.remit.push({ at: day('2026-12-01', '08:00'), ref: 'PMT-990412', items: [
    { invoice: 'INV-7731C', po: 'NR-450118', paid: 22843.6, invoice_amount: 22932, adjustments: [{ amount: -88.4, reason: '04', ref: 'DM-55102', note: 'SH01 shortage, PO NR-450118 line 2, 1 carton, case DC-40877' }] },
    { invoice: 'INV-7768', po: 'NR-450415', paid: 3032, invoice_amount: 3240, adjustments: [{ amount: -208, reason: '04', ref: 'DM-55140', note: 'SH01 shortage, PO NR-450415 line 1, 2 cartons, case DC-40931' }] },
  ] });
  W.compliance = [{ amount: -151, reason: '06', ref: 'CI-NF-2611-0418', note: 'AS02 ship notice does not match receipt, PO NR-450118, case DC-40877' }, { amount: -100, reason: '06', ref: 'CI-NF-2611-0418', note: 'IV01 invoice above shipped quantity, PO NR-450390, INV-7790' }];
  W.repay = { at: day('2027-01-05', '08:00'), ref: 'PMT-991204', adjustments: [{ amount: 88.4, reason: '04', ref: 'DM-55102', note: 'Waived SH01, case DC-40877' }] };

  // ---------- Week 9: trade test for a new item in NetSuite ----------
  {
    const t = (at, kind, data) => ev(L, at, kind, data.po || null, data.system || 'Trading Grid trade testing', data.party || 'ASHBY', 'API', data);
    t(day('2026-11-23', '09:00'), 'test.order', { po: 'PO-104728', system: 'Supplier ERP (NetSuite)', sales_order: 'SO-108842', item: 'AHP-8820', northfield_item: 'NF-44721', cases: 120, approved_by: 'Priya Raman' });
    t(day('2026-11-23', '10:10'), 'test.ship_notice', { po: 'PO-104728', document: 'ASN-78214', item_fulfillment: 'IF-55410', attempt: 1, pack_sent: 12, pack_required: 6, netsuite_item_pack: 12, map_field: 'Item pack quantity', result: 'Failed', rule: 'NF-4.9', exposure_estimate: 150, delivered_to_northfield: false });
    t(day('2026-11-23', '10:40'), 'test.correction', { po: 'PO-104728', record: 'NetSuite item AHP-8820', change: 'Case configuration AHP-8820-C12 to AHP-8820-C6', approved_by: 'Priya Raman' });
    t(day('2026-11-23', '10:55'), 'test.ship_notice', { po: 'PO-104728', document: 'ASN-78214', item_fulfillment: 'IF-55410', attempt: 2, pack_sent: 6, pack_required: 6, netsuite_item_pack: 6, map_field: 'Item pack quantity', result: 'Passed', delivered_to_northfield: true });
    // A second test where NetSuite is right and the map is wrong.
    t(day('2026-11-24', '09:30'), 'test.ship_notice', { po: 'PO-104731', document: 'ASN-78231', item_fulfillment: 'IF-55432', attempt: 1, item: 'AHP-8830', pack_sent: 12, pack_required: 6, netsuite_item_pack: 6, map_field: 'Purchase unit, not item pack quantity', result: 'Failed', rule: 'NF-4.9', exposure_estimate: 150, delivered_to_northfield: false });
    t(day('2026-11-24', '11:20'), 'test.correction', { po: 'PO-104731', record: 'Ship notice map', change: 'Read item pack quantity instead of purchase unit', approved_by: 'Priya Raman' });
    t(day('2026-11-24', '11:45'), 'test.ship_notice', { po: 'PO-104731', document: 'ASN-78231', item_fulfillment: 'IF-55432', attempt: 2, item: 'AHP-8830', pack_sent: 6, pack_required: 6, netsuite_item_pack: 6, map_field: 'Item pack quantity', result: 'Passed', delivered_to_northfield: true });
    t(day('2026-11-24', '15:00'), 'programme.activated', { system: 'Northfield supplier programme', party: 'NORTHFIELD', programme: 'Wholesale, item AHP-8820', approved_by: 'Jordan Ellis', tests: 'Passed' });
    t(day('2026-11-30', '10:15'), 'erp.first_live_order', { po: 'PO-104912', system: 'Supplier ERP (NetSuite)', sales_order: 'SO-108955', item_fulfillment: 'IF-55498', document: 'ASN-78260', item: 'AHP-8820', pack_sent: 6, pack_required: 6, result: 'Delivered; receiving advice matched' });
    // The first live order from NetSuite (P11): the ship notice is checked before it leaves, held on two Northfield rules,
    // corrected on the item fulfillment by the two owners, released by Priya as version 2, and received as described.
    L.aside(() => {
    const O = A.p11 = { po: 'PO-104912', supplier: 'ASHBY', shipTo: 'DC2', site: 'ASH-WH1', stream: 'buyer', requested: '2026-12-01', poDate: iso(day('2026-11-26', '09:30')), lines: [{ line: 1, sku: 'AHP-8820', qty: 48, price: ITEM['AHP-8820'].case_price }] };
    D.po(L, O, day('2026-11-26', '09:30')); D.ack(L, O, day('2026-11-26', '10:40'));
    const fix = { po: O.po, system: 'Supplier ERP (NetSuite)', item_fulfillment: 'IF-55498', document: 'ASN-78260' };
    t(day('2026-11-30', '10:20'), 'tg.hold', { ...fix, system: 'Trading Grid', version: 1, checked_by: 'API call from NetSuite before sending', sent_to_northfield: false, findings: [
      { rule: 'NF-4.3', finding: '1 of 48 cartons has no SSCC in the ship notice', owner: 'Warehouse operations', exposure_estimate: 150 },
      { rule: 'NF-4.7', finding: 'Ship-to DC 4 on the item fulfillment against DC 2 on the current PO', owner: 'Master-data operations', exposure_estimate: 150 }] });
    t(day('2026-11-30', '10:45'), 'erp.correction', { ...fix, rule: 'NF-4.3', owner: 'Warehouse operations', change: 'Carton labelled and scanned; 48 of 48 cartons carry an SSCC' });
    t(day('2026-11-30', '11:05'), 'erp.correction', { ...fix, rule: 'NF-4.7', owner: 'Master-data operations', change: 'Ship-to cross-reference corrected from DC 4 to DC 2' });
    t(day('2026-11-30', '11:20'), 'approval', { ...fix, system: 'Trading Grid', approved_by: 'Priya Raman', what: 'Release ship notice ASN-78260 version 2 after both failures were fixed', rule: 'AP-1.3', version: 2 });
    const dep = day('2026-11-30', '15:00');
    ev(L, dep, 'wms.departure_scan', O.po, 'Supplier ERP (NetSuite)', 'ASHBY', 'API', { shipment: 'IF-55498', carrier: 'Lakeline Freight' });
    D.asn(L, O, addH(dep, 0.2), { ref: 'ASN-78260', shippedAt: dep, deliveryDate: '2026-12-01', cartons: cartonsFor(W, 3501, [[1, 48]]) });
    D.invoice(L, O, addH(dep, 1), { ref: 'INV-78260' });
    D.receipt(L, O, day('2026-12-01', '07:30'), { ref: 'RCV-DC2-78260', asnRef: 'ASN-78260', qty: { 1: 48 } });
    W.pay.push({ O, invRef: 'INV-78260', amount: 3456, at: day('2026-12-30', '08:00') });
    });
  }

  // ---------- Week 11: six fulfilment risks before the truck leaves (P5), Tuesday 8 December 17:12 ----------
  {
    // Change list point F1: each lead order's acknowledgment comes late, still inside 24 hours and before the next record on the order.
    // `ackH` is the hours it took; numbering keeps the original 1.5 hours so no other document is renumbered.
    const risk = (po, lines, o) => { const O = mk(po, lines, { stream: 'risk', poDate: iso(o.recv), ...o }); D.po(L, O, o.recv); D.ack(L, O, addH(o.recv, o.ackH ?? 1.5), { ...(o.ack || {}), ...(o.ackH ? { numAt: addH(o.recv, 1.5) } : {}) }); return O; };
    const t0 = day('2026-12-08', '17:12');
    const hero = A.hero = risk('NR-460207', [['ASH-MUG-12', 400], ['ASH-NAP-4', 260]], { recv: day('2026-12-04', '09:00'), shipTo: 'DC4', site: 'KIN-GRV', ackH: 21.5, requested: '2026-12-09' });
    D.change(L, hero, day('2026-12-07', '14:00'), 1, [{ line: 1, code: 'RS', qty: 400, qty_left: 400 }, { line: 2, code: 'RS', qty: 260, qty_left: 260 }]);
    ev(L, day('2026-12-07', '14:00'), 'order.ship_to_changed', hero.po, 'Northfield ordering', 'NORTHFIELD', 'EDI', { change: 1, ship_to: 'DC 2', previous: 'DC 4', note: 'Supplier ERP sales order still shows DC 4 and the old line numbers' });
    ev(L, addH(t0, -0.4), 'wms.load_scan', hero.po, 'Kinross warehouse system', 'KINROSS', 'API', { shipment: 'SHP-460207', cartons_loaded: 659, cartons_expected: 660, by_sscc: true, missing: '006141410006005172', missing_state: 'Staged, not loaded', bol: 'BOL-91407', seal: 'SL-4471026', seals_in_minutes: 40 });
    const inv = A.riskInv = risk('NR-460219', [['ASH-MUG-12', 90], ['ASH-NAP-4', 180]], { recv: day('2026-12-05', '10:00'), site: 'KIN-GRV', ackH: 22.25, requested: '2026-12-10' });
    ev(L, addH(t0, -2), 'erp.invoice_draft', inv.po, 'Supplier ERP', 'ASHBY', 'API', { invoice: 'INV-8012', line: 2, billed: 180, to_ship: 176, to_ship_from: 'Supplier ERP allocation for the 9 December shipment', over_value: 153.6, batch_sends_in_minutes: 168 }); // 18 November 2026: the order ships on 9 December, so the draft is checked against the 176 cases allocated to ship (was "shipped")
    const route = A.riskRoute = risk('NR-460241', [['ASH-MUG-12', 220]], { recv: day('2026-12-07', '11:00'), site: 'KIN-JOL', ackH: 20.5, requested: '2026-12-11' });
    ev(L, addH(t0, -1), 'routing.request', route.po, 'Northfield transportation', 'ASHBY', 'EDI', { state: 'Missing', freight: 'Collect', cases: 220, due_in_minutes: 1068, rule: 'NF-3.2' });
    // Groveport stock (17 November 2026): 610 cases free against 640 ordered on three orders (NR-460262 300, NR-460274 300
    // as its purchase order says, NR-46620 40), 30 short: the 30 cases Northfield later cuts from NR-460262. The case that
    // replaces NR-460207's crushed carton comes from the stock Kinross holds back for damage, which the free figure leaves out.
    const alloc = A.riskAlloc = risk('NR-460262', [['ASH-MUG-12', 300]], { recv: day('2026-12-07', '15:00'), site: 'KIN-GRV', ackH: 23.0, requested: '2026-12-11' });
    ev(L, addH(t0, -0.5), 'wms.inventory', alloc.po, 'Kinross warehouse system', 'KINROSS', 'EDI 846', { sku: 'ASH-MUG-12', site: 'Kinross Groveport', available: 610, ordered_across_orders: 640, short: 30, orders: 3, order_list: [{ po: 'NR-460262', cases: 300 }, { po: 'NR-460274', cases: 300 }, { po: 'NR-46620', cases: 40 }], meaning: 'Cases free to release to orders; the 2 cases Kinross holds back for damage replacement are not counted', held_for_damage_replacement: 2, change_cutoff_in_minutes: 1248 });
    const lab = A.riskLab = risk('NR-460233', [['ASH-HNY-340', 96]], { recv: day('2026-12-06', '09:00'), site: 'KIN-JOL', ackH: 19.75, requested: '2026-12-10' });
    ev(L, addH(t0, -0.7), 'wms.label_scan', lab.po, 'Kinross warehouse system', 'KINROSS', 'API', { cartons: 96, reused_sscc: 12, first_used_on: W.anchor.p1, rule: 'NF-4.1', loading_starts_in_minutes: 1368 });
    const off = A.riskOff = risk('NR-460274', [['ASH-MUG-12', 300]], { recv: day('2026-12-08', '09:30'), site: 'KIN-GRV', ackH: 3.25, requested: '2026-12-11' });
    // 17 November 2026: the outside confirmation that stood here (270 cases agreed by phone) is withdrawn. NR-460274 reads as its purchase order says.
    L.retireEvent(day('2026-12-08', '13:10'));
    // Scout Agent's conflict record: the Supplier ERP says shipped and Kinross has not departed.
    const conf = A.riskConflict = risk('NR-460288', [['ASH-NAP-4', 140]], { recv: day('2026-12-08', '10:00'), site: 'KIN-JOL', requested: '2026-12-11' });
    ev(L, day('2026-12-10', '14:05'), 'erp.fulfilment_posted', conf.po, 'Supplier ERP', 'ASHBY', 'API', { shipment: 'SHP-460288', cartons: 140 });
    ev(L, day('2026-12-10', '14:20'), 'wms.load_scan', conf.po, 'Kinross warehouse system', 'KINROSS', 'API', { shipment: 'SHP-460288', cartons_loaded: 140, cartons_expected: 140, by_sscc: true, trailer_state: 'At door 7, not departed' });
    W.riskOrders = [hero, inv, route, alloc, lab, off, conf];
  }

  // ---------- Other evidence states for Ashby's evidence rules (Kinross shipments, withheld on PMT-990412) ----------
  W.claimCases = [
    { case: 'DC-41102', dm: 'DM-55640', evidence: 'held_by_warehouse' },   // load scan exists at Kinross, not in the case
    { case: 'DC-41118', dm: 'DM-55655', evidence: 'tally_only' },          // no load scan; Kinross has a load tally by SSCC
    { case: 'DC-41131', dm: 'DM-55671', evidence: 'none' },                // no load scan or tally anywhere
  ];
}

/** The case Kinross loads in place of NR-460207's crushed carton 006141410006005172 (serial from world/p5-physical.js). */
export const REPLACEMENT_SSCC = (W) => W.sscc(P5.next_serial);

/** Finishes the risk orders after the moment: the ideal state, each fixed with Priya's approval. */
export function finishRisks(L, W) {
  let serial = 601000;
  for (const O of W.riskOrders) {
    if (O.po === 'NR-460207') O.shipTo = 'DC2';
    const n = O.po.slice(3); const dep = O.po === 'NR-460207' ? et('2026-12-08', '18:00') : et(O.po === 'NR-460219' ? '2026-12-09' : '2026-12-10', O.po === 'NR-460288' ? '18:00' : '15:00');
    const ship = Object.fromEntries(O.lines.map((l) => [l.line, l.qty]));
    if (O.po === 'NR-460262') ship[1] = 270; if (O.po === 'NR-460219') ship[2] = 176;
    // NR-460207 (P5, round plan 26 November 2026): the crushed case is not replaced; order item 1 ships 399 of 400 and the
    // 945, ship notice, invoice and receiving advice all carry 659 cartons. Northfield raises its short-carton charge (SH01).
    const ordered = { ...ship }; if (O.po === 'NR-460207') ship[1] -= 1;
    // NR-460274 ships the 300 cases its purchase order says. The order change and change acknowledgment that carried the
    // 270 agreed by phone are withdrawn; their places in the numbering stay unused.
    if (O.po === 'NR-460274') { L.retire({ from: 'NORTHFIELD', to: O.supplier, at: et('2026-12-08', '18:20') }); L.retire({ from: O.supplier, to: 'NORTHFIELD', at: et('2026-12-08', '18:50') }); }
    if (O.po === 'NR-460262') { D.change(L, O, et('2026-12-09', '09:20'), 1, [{ line: 1, code: 'QD', qty: 270, qty_left: 270 }]); D.changeAck(L, O, et('2026-12-09', '09:50'), 1, 'CHA-460262', [{ line: 1, code: 'IA', qty: 270 }]); O.lines[0].qty = 270; }
    const cartons = []; for (const l of O.lines) for (let k = 0; k < ordered[l.line]; k++) { if (O.po === 'NR-460207' && l.line === 1 && k === 172) continue; if (k >= ship[l.line] && O.po !== 'NR-460207') continue; cartons.push({ sscc: W.sscc(serial++), line: l.line, qty: 1 }); }
    D.whOrder(L, O, addH(dep, -20), `WSO-${n}`, { shipDate: etDay(dep), qty: ship });
    L.event({ at: dep, kind: 'wms.departure_scan', po: O.po, system: 'Kinross warehouse system', party: 'KINROSS', channel: 'API', data: { shipment: `SHP-${n}`, carrier: 'Lakeline Freight' } });
    D.whAdvice(L, O, addH(dep, 0.2), `WSA-${n}`, { shipmentId: `SHP-${n}`, shippedAt: dep, ordered, shipped: ship, cartons, tracking: O.po === 'NR-460207' ? 'BOL-91407' : null });
    // NR-460207 (P5, round plan 26 November 2026): the ship notice is built from the 3PL warehouse's 945 (18:12), so it goes at
    // 18:20, inside Northfield's 1-hour deadline after the 18:00 departure; the other orders keep 6 minutes after departure.
    D.asn(L, O, addH(dep, O.po === 'NR-460207' ? 20 / 60 : 0.1), { ref: `ASN-${n}`, shippedAt: dep, deliveryDate: etDay(addD(dep, 1)), cartons, qty: ship, shipTo: 'DC2', ...(O.po === 'NR-460207' ? { bol: 'BOL-91407', seal: 'SL-4471026' } : {}) });
    D.invoice(L, O, addH(dep, 1.5), { ref: O.po === 'NR-460219' ? 'INV-8012' : `INV-${n}`, qty: ship });
    D.receipt(L, O, et(etDay(addD(dep, 1)), '08:20'), { ref: O.po === 'NR-460207' ? 'RCV-DC2-81420' : `RCV-DC2-${n}`, asnRef: `ASN-${n}`, qty: ship });
    if (O.po === 'NR-460207') L.event({ at: et(etDay(addD(dep, 1)), '08:20'), kind: 'charge.raised', po: O.po, system: 'Northfield deduction case', party: 'NORTHFIELD', channel: 'API', data: { charge: 'SH01', rule: 'SH01', amount: 104, line: 1, sku: 'ASH-MUG-12', cartons: 1, basis: 'Order item 1 shipped 399 of 400 cases: carton cost $54.00 plus $50', receiving_advice: 'RCV-DC2-81420' } });
    O.shipped = ship; O.departed = dep;
  }
}
