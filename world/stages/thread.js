// Item thread (alignment plan, 1 December 2026): the two items P4 brings from Marketplace into Wholesale run through
// the five chapters. This stage adds, beside every existing stream and outside P10's tuning count (P10 is retired):
//   1. Northfield's weekly Wholesale orders for the stoneware bowl set and the linen tablecloth from 5 October, each
//      acknowledged, shipped, received, invoiced and paid 30 days after its invoice (chapters 2 and 5).
//   2. Store activity reports (EDI 852) for five more Ashby items across Northfield's 40 stores, the same six weeks as the
//      trail runner's, so availability and sell-through read by category (chapter 3). Store 114 runs out of the bowl set
//      in the 18 to 24 October week.
//   3. Store 114's bowl-set refill: order, acknowledgment, ship notice, invoice and receipt. The invoice is sent on
//      27 October with 30-day terms, so it is clean and still unpaid at chapter 4's moment (25 November 09:00).
//   4. Northfield's supplier onboarding pipeline: eight suppliers in programme setup and Northfield's time-in-stage targets
//      (chapter 1, Northfield's side). The targets are invented, marked as such.
import { rng, et, addH, addD, etDay } from '../lib.js';
import { D, iso } from '../log.js';
import { ITEM } from '../ref.js';

const NEW = ['ASH-BWL-4', 'ASH-TBC-1'];
// Store activity items and their category. The trail runner (footwear) already has its own reports (anchors, records).
const RANGE = [['ASH-MUG-12', 'Tableware', 'EA', '614141000128'], ['ASH-BWL-4', 'Tableware', 'EA', '614141000234'],
  ['ASH-NAP-4', 'Kitchen linens', 'EA', '614141000135'], ['ASH-TBC-1', 'Kitchen linens', 'EA', '614141000241'], ['ASH-HNY-340', 'Pantry', 'EA', '614141000142']];
export const CATEGORY = Object.fromEntries([...RANGE.map(([s, c]) => [s, c]), ['ASH-TRL-09', 'Footwear']]);
const WEEKS = [['2026-09-20', '2026-09-26', '2026-09-27'], ['2026-09-27', '2026-10-03', '2026-10-04'], ['2026-10-04', '2026-10-10', '2026-10-11'],
  ['2026-10-11', '2026-10-17', '2026-10-18'], ['2026-10-18', '2026-10-24', '2026-10-25'], ['2026-10-25', '2026-10-31', '2026-11-01']];
const STORES = [...Array.from({ length: 24 }, (_, i) => 101 + i), ...Array.from({ length: 16 }, (_, i) => 201 + i)];

export default {
  id: 'thread',
  docs: {},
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
      const invAt = addH(dep, 1); const total = Math.round(lines.reduce((a, l) => a + l.qty * l.price, 0) * 100) / 100;
      D.invoice(L, O, invAt, { ref: `INV-${n}` });
      D.receipt(L, O, et(etDay(addD(dep, 1)), '08:10'), { ref: `RCV-DC2-${n}`, asnRef: `ASN-${n}`, qty: Object.fromEntries(lines.map((l) => [l.line, l.qty])) });
      const payAt = et(etDay(addD(invAt, 30)), '08:05');
      if (payAt <= et('2027-01-09', '00:00')) pays.push({ at: payAt, item: { invoice: `INV-${n}`, po, paid: total, invoice_amount: total, adjustments: [] } });
    }
    pays.forEach((p, i) => D.remit(L, 'ASHBY', p.at, `PMT-THR-${String(i + 1).padStart(2, '0')}`, [p.item]));

    // ---------- 2. Store activity for the range, six weekly reports ----------
    const avg = {}; for (const [sku] of RANGE) for (const s of STORES) avg[sku + s] = Math.round(U(8, 30));
    const oh = {}; for (const [sku] of RANGE) for (const s of STORES) oh[sku + s] = Math.round(avg[sku + s] * U(2.6, 5));
    oh['ASH-BWL-4114'] = 140; // 30 a week for four weeks leaves 20; the 18 to 24 October week sells them and ends empty
    // A few stores carry too much of one item (low sell-through), so the bands are not empty.
    const slow = { 'ASH-NAP-4': [209, 122], 'ASH-HNY-340': [213], 'ASH-TBC-1': [106] };
    WEEKS.forEach(([from, to, sent], w) => {
      const items = RANGE.map(([sku, , uom, upc]) => ({ upc, sku, uom, stores: STORES.map((s) => {
        const k = sku + s; const isSlow = (slow[sku] || []).includes(s); let sold = isSlow ? Math.max(1, Math.round(avg[k] * 0.2)) : Math.max(2, Math.round(avg[k] + U(-3, 3)));
        const open = oh[k]; let received = isSlow ? 0 : Math.round(sold / 6) * 6;
        if (sku === 'ASH-BWL-4' && s === 114) { avg[k] = 30; if (w < 4) { sold = 30 + (w % 2); received = 0; } if (w === 4) { sold = open; received = 0; } if (w === 5) { received = 24; sold = 12; } }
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
  },
};
