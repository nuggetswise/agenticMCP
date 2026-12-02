// Item thread (alignment plan, 1 December 2026): the two items P4 brings from Marketplace into Wholesale run through
// the five chapters. This stage adds, beside every existing stream and outside P10's tuning count (P10 is retired):
//   1. Northfield's weekly Wholesale orders for the stoneware bowl set and the linen tablecloth from 5 October, each
//      acknowledged, shipped, received, invoiced and paid 30 days after its invoice (chapters 2 and 5).
//   2. Store activity reports (EDI 852) for five more Ashby items across Northfield's 40 stores, the same six weeks as the
//      trail runner's, so availability and sell-through read by category (chapter 3). Store 114 runs out of the bowl set
//      in the 18 to 24 October week.
//   3. Store 114's bowl-set refill: order, acknowledgment, ship notice, invoice and receipt. The invoice is sent on
//      27 October with 30-day terms, so it is clean and still unpaid at chapter 4's moment (25 November 09:00).
//   2a (1 December, chapter 3 decisions): the bowl set and tablecloth reach stores only after the first Wholesale delivery
//      (2 October): their reports start the week to 10 October, with 14, 28 and then all 40 stores ranged. Supply gaps (the
//      week ended at zero on hand, two of them over two reports) and shelf gaps (stock on hand, sales under 25% of rate) are
//      set on named stores. Northfield retail prices: 2x unit cost ending .99, invented (alignment plan, 1 December 2026).
//   1a. Two weekly invoices are rejected by Northfield (application advice, EDI 824) and corrected: NR-453002's (quantity not in
//      cases, corrected 28 October) and NR-453003's (total differs from the lines, corrected the next day).
//   4. Northfield's supplier onboarding pipeline: eight suppliers in programme setup and Northfield's time-in-stage targets
//      (chapter 1, Northfield's side). The targets are invented, marked as such.
import { rng, et, addH, addD, etDay } from '../lib.js';
import { D, iso } from '../log.js';
import { ITEM, TED } from '../ref.js';

const NEW = ['ASH-BWL-4', 'ASH-TBC-1'];
// Store activity items and their category. The trail runner (footwear) already has its own reports (anchors, records).
const RANGE = [['ASH-MUG-12', 'Tableware', 'EA', '614141000128'], ['ASH-BWL-4', 'Tableware', 'EA', '614141000234'],
  ['ASH-NAP-4', 'Kitchen linens', 'EA', '614141000135'], ['ASH-TBC-1', 'Kitchen linens', 'EA', '614141000241'], ['ASH-HNY-340', 'Pantry', 'EA', '614141000142']];
export const CATEGORY = Object.fromEntries([...RANGE.map(([s, c]) => [s, c]), ['ASH-TRL-09', 'Footwear']]);
const WEEKS = [['2026-09-20', '2026-09-26', '2026-09-27'], ['2026-09-27', '2026-10-03', '2026-10-04'], ['2026-10-04', '2026-10-10', '2026-10-11'],
  ['2026-10-11', '2026-10-17', '2026-10-18'], ['2026-10-18', '2026-10-24', '2026-10-25'], ['2026-10-25', '2026-10-31', '2026-11-01']];
const STORES = [...Array.from({ length: 24 }, (_, i) => 101 + i), ...Array.from({ length: 16 }, (_, i) => 201 + i)];

const UNITS = { 'ASH-MUG-12': 12, 'ASH-BWL-4': 6, 'ASH-NAP-4': 24, 'ASH-TBC-1': 6, 'ASH-HNY-340': 12, 'ASH-TRL-09': 1 };
export const RETAIL = Object.fromEntries(Object.entries(UNITS).map(([sku, u]) => [sku, Math.round(ITEM[sku].case_price / u * 2) - 0.01]));

export default {
  id: 'thread',
  docs: {},
  masters: () => ({ item_prices: Object.entries(RETAIL).map(([sku, amount]) => ({ sku, price_list: 'Northfield retail', uom: 'EA', amount, valid_from: '2026-09-27', valid_to: null, source: 'Northfield catalogue record (invented, alignment plan 1 December 2026)' })) }),
  generate(L, { W }) {
    const R = rng(20261201); const U = (a, b) => a + (b - a) * R();
    // ---------- 1. Weekly Wholesale orders for the two new items, DC 2, from Monday 5 October ----------
    const pays = [];
    for (let w = 0; w < 11; w++) {
      const d0 = addD(et('2026-10-05', '09:00'), 7 * w); const n = 453001 + w; const po = `NR-${n}`;
      const lines = NEW.map((sku, i) => ({ line: i + 1, sku, qty: Math.round(U(30, 60)), price: ITEM[sku].case_price, uom: 'CA' }));
      const O = { po, supplier: 'ASHBY', shipTo: 'DC2', site: 'ASH-WH1', stream: 'replenishment', requested: etDay(addD(d0, 4)), poDate: iso(d0), lines };
      D.po(L, O, d0); D.ack(L, O, addH(d0, U(0.6, 3)));
      const dep = et(etDay(addD(d0, 2)), '15:00');
      L.event({ at: dep, kind: 'wms.departure_scan', po, system: 'Supplier ERP', party: 'ASHBY', channel: 'API', data: { shipment: `SHP-${n}`, carrier: 'Lakeline Freight' } });
      D.asn(L, O, addH(dep, U(0.1, 0.6)), { ref: `ASN-${n}`, shippedAt: dep, deliveryDate: etDay(addD(dep, 1)), cartons: lines.map((l) => ({ sscc: W.sscc(6000 + n % 1000 * 2 + l.line), line: l.line, qty: l.qty })) });
      let invAt = addH(dep, 1); const total = Math.round(lines.reduce((a, l) => a + l.qty * l.price, 0) * 100) / 100; let invRef = `INV-${n}`;
      if (w === 1) { // billed in eaches, not cases, on order item 2: rejected, corrected on 28 October
        const bad = D.invoice(L, O, invAt, { ref: invRef, items: { 2: { uom: 'EA' } } });
        D.advice(L, bad, addH(invAt, 2), { action: 'TR', errors: [{ code: 'UOM', cause: TED.UOM.cause, seg: 'IT1', elem: 3, bad: 'EA', allowed: 'CA, cases as ordered' }] });
        invAt = et('2026-10-28', '10:00'); D.invoice(L, O, invAt, { ref: invRef });
      } else if (w === 2) { // total differs from the lines: rejected, corrected the next day
        const bad = D.invoice(L, O, invAt, { ref: invRef }); bad.total = Math.round((bad.total + 36) * 100) / 100;
        D.advice(L, bad, addH(invAt, 1.5), { action: 'TR', errors: [{ code: 'TOT', cause: TED.TOT.cause, seg: 'TDS', elem: 1, bad: String(Math.round(bad.total * 100)), allowed: 'The sum of the line amounts' }] });
        invAt = addD(invAt, 1); D.invoice(L, O, invAt, { ref: invRef });
      } else D.invoice(L, O, invAt, { ref: invRef });
      D.receipt(L, O, et(etDay(addD(dep, 1)), '08:10'), { ref: `RCV-DC2-${n}`, asnRef: `ASN-${n}`, qty: Object.fromEntries(lines.map((l) => [l.line, l.qty])) });
      const payAt = et(etDay(addD(invAt, 30)), '08:05');
      if (payAt <= et('2027-01-09', '00:00')) pays.push({ at: payAt, item: { invoice: invRef, po, paid: total, invoice_amount: total, adjustments: [] } });
    }
    pays.forEach((p, i) => D.remit(L, 'ASHBY', p.at, `PMT-THR-${String(i + 1).padStart(2, '0')}`, [p.item]));

    // ---------- 2. Store activity for the range, six weekly reports ----------
    const avg = {}; for (const [sku] of RANGE) for (const s of STORES) avg[sku + s] = Math.round(U(8, 30));
    const oh = {}; for (const [sku] of RANGE) for (const s of STORES) oh[sku + s] = Math.round(avg[sku + s] * U(2.6, 5));
    // A few stores carry too much of one item (low sell-through), so the bands are not empty.
    const slow = { 'ASH-NAP-4': [209, 122], 'ASH-HNY-340': [213], 'ASH-TBC-1': [106] };
    // New items: ranged in 14 stores the week to 10 October, 28 the week to 17 October, all 40 the week to 24 October.
    const online = {}; STORES.forEach((s, i) => { online[s] = i % 3 === 0 ? 2 : i % 3 === 1 ? 3 : 4; }); online[114] = 2; online[106] = 2;
    // Supply gaps: [sku, store, first report index at zero, reports at zero]. Shelf gaps: [sku, store] in the week to 24 October.
    // 2 December 2026 (owner decision): Store 107's mug, Store 118's napkins and Store 105's honey run out a week earlier, so their
    // restocks and the sales after them reach the store activity report of 25 October (Shelf recovery, actual sales after restock).
    const SUPPLY = [['ASH-MUG-12', 107, 3, 1], ['ASH-MUG-12', 203, 4, 1], ['ASH-NAP-4', 118, 3, 1], ['ASH-NAP-4', 211, 4, 1], ['ASH-HNY-340', 105, 2, 2], ['ASH-TBC-1', 210, 3, 2], ['ASH-BWL-4', 216, 4, 1], ['ASH-BWL-4', 204, 4, 1]];
    const SHELF = [['ASH-MUG-12', 120], ['ASH-HNY-340', 215], ['ASH-NAP-4', 102], ['ASH-BWL-4', 201]];
    const gap = Object.fromEntries(SUPPLY.map(([sku, s, w0, n]) => [sku + s, [w0, n]])); const shelf = new Set(SHELF.map(([sku, s]) => sku + s));
    for (const [sku, s, w0] of SUPPLY) if (!NEW.includes(sku)) oh[sku + s] = Math.round(avg[sku + s] * (w0 + 0.4)); // runs out during week w0
    WEEKS.forEach(([from, to, sent], w) => {
      const items = RANGE.map(([sku, , uom, upc]) => ({ upc, sku, uom, stores: STORES.filter((s) => !NEW.includes(sku) || w >= online[s]).map((s) => {
        const k = sku + s; const isSlow = (slow[sku] || []).includes(s); const g = gap[k];
        const first = NEW.includes(sku) && w === online[s];
        let sold = isSlow ? Math.max(1, Math.round(avg[k] * 0.2)) : Math.max(2, Math.round(avg[k] + U(-3, 3)));
        let open = first ? 0 : oh[k]; let received = isSlow ? 0 : Math.round(sold / 6) * 6;
        if (first) { received = isSlow ? Math.round(avg[k] * 4 / 6) * 6 : Math.round(avg[k] * 2.6 / 6) * 6; sold = Math.round(sold * 0.7); }
        if (g) { const [w0, n] = g; if (NEW.includes(sku) && first) received = Math.round(avg[k] * (w0 - w + 0.4)); else if (w < w0 + n && !first) received = 0; if (w > w0 && w < w0 + n) sold = 0; if (w === w0 + n) received = Math.round(avg[k] * 2 / 6) * 6; }
        if (shelf.has(k) && w === 4) { sold = Math.round(avg[k] * 0.15); received = 0; }
        if (sku === 'ASH-BWL-4' && s === 114) { avg[k] = 30; if (w === 2) { received = 72; sold = 30; } if (w === 3) { received = 0; sold = 31; } if (w === 4) { received = 0; sold = open; } if (w === 5) { received = 24; sold = 12; } }
        sold = Math.min(sold, open + received); const end = open + received - sold; oh[k] = end;
        return { store: String(s), sold, on_hand: end, received, transfer_in: 0, transfer_out: 0 };
      }) }));
      L.doc({ type: '852', from: 'NORTHFIELD', to: 'ASHBY', at: et(sent, '06:12'), period_start: from, period_end: to, buyer_name: 'Northfield Retailer', buyer_gln: '0614141000050', vendor_name: 'Ashby Supplier', vendor_gln: '0614141002085', items });
    });

    // ---------- 3. Store 114's bowl-set refill (24 sets, 4 cases of 6) ----------
    {
      const po = 'NR-451208'; const O = { po, supplier: 'ASHBY', shipTo: 'STORE114', site: 'ASH-WH1', programme: 'STORE', requested: '2026-10-28', poDate: iso(et('2026-10-26', '10:25')), stream: 'store', lines: [{ line: 1, sku: 'ASH-BWL-4', qty: 4, price: ITEM['ASH-BWL-4'].case_price, uom: 'CA' }] };
      L.event({ at: et('2026-10-26', '08:07'), kind: 'rule.recommendation', po: null, system: 'Trading Grid', party: 'ASHBY', channel: 'API', data: { found_by: 'Ashby replenishment rule AP-6.1', acting_for: 'Priya Raman', store: 114, sku: 'ASH-BWL-4', finding: 'Empty shelf', recommend: 'New order', units: 24, cases: 4 } });
      D.po(L, O, et('2026-10-26', '10:25')); D.ack(L, O, et('2026-10-26', '10:55'));
      const dep = et('2026-10-27', '16:00');
      L.event({ at: dep, kind: 'wms.departure_scan', po, system: 'Supplier ERP', party: 'ASHBY', channel: 'API', data: { shipment: 'SHP-451208-1', carrier: 'Lakeline Freight' } });
      D.asn(L, O, et('2026-10-27', '16:05'), { ref: 'ASN-451208-1', shippedAt: dep, deliveryDate: '2026-10-28', cartons: [{ sscc: W.sscc(472), line: 1, qty: 4 }], lines: [{ line: 1, sku: 'ASH-BWL-4', qty: 4, uom: 'CA' }] });
      D.invoice(L, O, et('2026-10-27', '17:00'), { ref: 'INV-451208' });
      D.receipt(L, O, et('2026-10-28', '09:10'), { ref: 'RCV-S114-51208', asnRef: 'ASN-451208-1', qty: { 1: 4 } });
      D.remit(L, 'ASHBY', et('2026-11-26', '08:05'), 'PMT-THR-S114', [{ invoice: 'INV-451208', po, paid: 288, invoice_amount: 288, adjustments: [] }]);
    }

    // ---------- 4. Northfield's supplier onboarding pipeline (P4, Northfield's side) ----------
    const targets = { Invitation: 5, Catalogue: 10, Setup: 14, Approval: 3, Activation: 2, 'First order': 7 };
    L.event({ at: et('2026-09-20', '09:00'), kind: 'onboarding.targets', po: null, system: 'Northfield supplier programme', party: 'NORTHFIELD', channel: 'API', data: { days_in_stage: targets, basis: 'Invented (alignment plan, 1 December 2026)' } });
    const pipe = [['Harbor Linen Co', 'Catalogue', '2026-09-14', 'Kitchen linens'], ['Westfield Glass', 'Setup', '2026-09-08', 'Tableware'], ['Orchard Pantry', 'Invitation', '2026-09-24', 'Pantry'],
      ['Ridge Footwear', 'Setup', '2026-09-19', 'Footwear'], ['Lumen Candle Co', 'Approval', '2026-09-21', 'Home'], ['Bayside Ceramics', 'Catalogue', '2026-09-10', 'Tableware'],
      ['Cobalt Cookware', 'First order', '2026-09-23', 'Kitchen'], ['Meadow Honey Farms', 'Setup', '2026-09-24', 'Pantry']];
    for (const [supplier, stage, since, category] of pipe) L.event({ at: et(since, '09:00'), kind: 'onboarding.stage', po: null, system: 'Northfield supplier programme', party: 'NORTHFIELD', channel: 'API', data: { supplier, programme: 'Wholesale', stage, category, blocked: supplier === 'Westfield Glass' ? 'Carrier labels missing' : null } });
    // 5. Early cash (plan, 2 December 2026): Ashby's financing application to Kanmon, filled by Trading Grid from records it holds
    //    and sent with Priya Raman's consent, and Kanmon's decision with the limit and terms. Kanmon decides credit; Trading Grid
    //    never does. No fee is recorded here: OpenText does not charge for funding or quote Kanmon's charge. Invented values.
    L.event({ at: et('2026-11-23', '10:00'), kind: 'financing.application', po: null, system: 'Trading Grid', party: 'ASHBY', channel: 'API', data: { to: 'Kanmon', by: 'Priya Raman', consent: 'Trading history with Northfield shared with Kanmon', filled_from: ['Partner master data: legal name', 'Trading history with Northfield: invoices, days to pay, deductions, paid short'], basis: 'Invented (plan, 2 December 2026)' } });
    L.event({ at: et('2026-11-24', '10:00'), kind: 'financing.decision', po: null, system: 'Kanmon', party: 'ASHBY', channel: 'API', data: { decision: 'Approved', limit: 500000, advance: '100% of a clean invoice', repaid_from: "Northfield's payments", agreement: 'AGR-ASHBY-KANMON', basis: 'Invented (plan, 2 December 2026)' } });
  },
};
