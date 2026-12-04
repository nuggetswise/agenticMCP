// Shelf recovery history and VMI refill (continuation prompt, decisions of 2 December 2026). Invented for the demo.
//   1. Previous-quarter store activity reports (EDI 852): six Ashby items across Northfield's 40 stores, 13 weekly reports for
//      29 March to 27 June 2026. The mug, napkins and honey sell what that quarter's DC orders brought in (history.js); the
//      bowl set, tablecloth and trail runner sell at this quarter's store rates (owner decision, 2 December: history for all six).
//   2. Previous-quarter orders for the bowl set, tablecloth and trail runner: one DC 2 order a week, acknowledged, shipped,
//      received in full, invoiced and paid 30 days later, so their store sales trace to supply.
//   3. Last year's holiday weeks (22 November to 26 December 2025): store activity reports at each item's current weekly rate of
//      sale times a per-item uplift between 1.5 and 2.5. Actual store reports, no forecast (Peak readiness, Northfield only).
//   4. VMI refill (P28, Thursday 29 October): the VMI agreement of 1 October, Ashby's refills for the store items under one week
//      of supply at the store activity report of 25 October, sent as orders inside the agreement (Northfield's system creates the
//      purchase order, EDI 850; Ashby acknowledges, EDI 855), and the exceptions Northfield reviews. Store 114's bowl-set refill,
//      a new item, is the reviewed refill shown in History.
// Documents take their own control range (400,000,000 up; acknowledgments 420,000,000 up) and events their own id range, so
// nothing already in the world is renumbered.
import { rng, et, addH, addD, etDay } from '../lib.js';
import { D } from '../log.js';
import { ITEM } from '../ref.js';

const SKUS = ['ASH-MUG-12', 'ASH-BWL-4', 'ASH-NAP-4', 'ASH-TBC-1', 'ASH-HNY-340', 'ASH-TRL-09'];
const UPC = { 'ASH-MUG-12': '614141000128', 'ASH-BWL-4': '614141000234', 'ASH-NAP-4': '614141000135', 'ASH-TBC-1': '614141000241', 'ASH-HNY-340': '614141000142', 'ASH-TRL-09': '614141000166' };
export const UNITS = { 'ASH-MUG-12': 12, 'ASH-BWL-4': 6, 'ASH-NAP-4': 24, 'ASH-TBC-1': 6, 'ASH-HNY-340': 12, 'ASH-TRL-09': 1 };
const CORE = ['ASH-MUG-12', 'ASH-NAP-4', 'ASH-HNY-340'];
const TRACE = ['ASH-BWL-4', 'ASH-TBC-1', 'ASH-TRL-09'];
export const UPLIFT = { 'ASH-MUG-12': 2.2, 'ASH-BWL-4': 2.4, 'ASH-NAP-4': 1.8, 'ASH-TBC-1': 2.5, 'ASH-HNY-340': 1.6, 'ASH-TRL-09': 1.5 };
const STORES = [...Array.from({ length: 24 }, (_, i) => 101 + i), ...Array.from({ length: 16 }, (_, i) => 201 + i)];
const ymd = (d) => d.toISOString().slice(0, 10);
const day = (s, n) => ymd(new Date(Date.parse(s + 'T12:00:00Z') + n * 86400000));
// Sunday-to-Saturday weeks from a Sunday, each report sent the next Sunday at 06:12 ET.
const weeks = (sun, n) => Array.from({ length: n }, (_, i) => [day(sun, 7 * i), day(sun, 7 * i + 6), day(sun, 7 * i + 7)]);
export const PREV_WEEKS = weeks('2026-03-29', 13);
export const HOLIDAY_WEEKS = weeks('2025-11-23', 5);

function report(L, [from, to, sent], items) {
  return L.doc({ type: '852', from: 'NORTHFIELD', to: 'ASHBY', at: et(sent, '06:12'), period_start: from, period_end: to, buyer_name: 'Northfield Retailer', buyer_gln: '0614141000050', vendor_name: 'Ashby Supplier', vendor_gln: '0614141002085', items });
}

export default {
  id: 'shelf-history',
  docs: {},
  generate(L, { W }) {
    const R = rng(20261202); const U = (a, b) => a + (b - a) * R();
    // This quarter's store rates, read from the store activity reports already in the log (to 25 October).
    const cur = {}; const last = {};
    for (const d of L.docs) if (d.type === '852' && d.at >= '2026-09-27' && d.at <= '2026-10-25T23:59:59Z') for (const it of d.items) for (const s of it.stores) {
      const k = it.sku + '|' + s.store; (cur[k] ||= []).push(s.sold);
      if (!last[k] || last[k].at < d.at) last[k] = { at: d.at, sold: s.sold, on_hand: s.on_hand, period_end: d.period_end };
    }
    const rate = (sku, s) => { const v = (cur[sku + '|' + s] || []).filter((x) => x > 0); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 10; };

    // ---------- 1 and 2. Previous quarter ----------
    // Units each store sells a week: the core items from what the quarter's DC orders delivered, the others at this quarter's rate.
    const histCases = {}; for (const d of L.docs) if (d.hist && d.type === '850' && d.to === 'ASHBY') for (const l of d.lines) if (CORE.includes(l.sku)) histCases[l.sku] = (histCases[l.sku] || 0) + l.qty;
    const weight = {}; for (const sku of SKUS) { const w = STORES.map(() => U(0.6, 1.4)); const sw = w.reduce((a, b) => a + b, 0); STORES.forEach((s, i) => { weight[sku + s] = w[i] / sw; }); }
    const weekly = (sku, s) => CORE.includes(sku) ? histCases[sku] * UNITS[sku] / PREV_WEEKS.length * weight[sku + s] : rate(sku, s) * weight[sku + s] * STORES.length;
    // A few store items run to zero stock for a week and are restocked the week after, so the quarter has restocks too.
    const PREV_GAPS = { 'ASH-MUG-12|112': 5, 'ASH-NAP-4|207': 8, 'ASH-HNY-340|119': 3, 'ASH-BWL-4|114': 9, 'ASH-TBC-1|203': 6, 'ASH-TRL-09|121': 10 };
    const oh = {}; const tracedUnits = {};
    PREV_WEEKS.forEach((wk, w) => {
      report(L, wk, SKUS.map((sku) => ({ upc: UPC[sku], sku, uom: 'EA', stores: STORES.map((s) => {
        const k = sku + s; const r = weekly(sku, s); const gap = PREV_GAPS[sku + '|' + s];
        let open = oh[k] ?? Math.round(r * U(2.5, 3.5)); let sold = Math.max(1, Math.round(r * U(0.85, 1.15)));
        let received = Math.max(0, Math.round(r * U(0.9, 1.1)));
        if (gap === w) { received = 0; sold = open; } else if (gap === w - 1) { received = Math.round(r * 2); sold = Math.round(sold * 0.9); }
        sold = Math.min(sold, open + received); const end = open + received - sold; oh[k] = end;
        tracedUnits[sku + '|' + w] = (tracedUnits[sku + '|' + w] || 0) + received;
        return { store: String(s), sold, on_hand: end, received, transfer_in: 0, transfer_out: 0 };
      }) })));
    });
    // One DC 2 order a week for the three traced items, sized to what the stores received that week (cases rounded up).
    const pays = [];
    PREV_WEEKS.slice(0, 12).forEach((wk, w) => {
      const d0 = et(day(wk[0], 1), '09:00'); const n = 438001 + w; const po = `NR-${n}`;
      const lines = TRACE.map((sku, i) => ({ line: i + 1, sku, qty: Math.ceil(tracedUnits[sku + '|' + (w + 1)] / UNITS[sku]), price: ITEM[sku].case_price, uom: sku === 'ASH-TRL-09' ? 'PR' : 'CA' }));
      const O = { po, supplier: 'ASHBY', shipTo: 'DC2', site: 'ASH-WH1', stream: 'replenishment', requested: etDay(addD(d0, 4)), poDate: d0.toISOString(), lines };
      D.po(L, O, d0); D.ack(L, O, addH(d0, U(0.6, 3)));
      const dep = et(etDay(addD(d0, 2)), '15:00');
      D.asn(L, O, addH(dep, U(0.1, 0.6)), { ref: `ASN-${n}`, shippedAt: dep, deliveryDate: etDay(addD(dep, 1)), cartons: lines.map((l) => ({ sscc: W.sscc(9000 + (n % 1000) * 3 + l.line), line: l.line, qty: l.qty })) });
      const invAt = addH(dep, 1); D.invoice(L, O, invAt, { ref: `INV-${n}` });
      D.receipt(L, O, et(etDay(addD(dep, 1)), '08:10'), { ref: `RCV-DC2-${n}`, asnRef: `ASN-${n}`, qty: Object.fromEntries(lines.map((l) => [l.line, l.qty])) });
      const total = Math.round(lines.reduce((a, l) => a + l.qty * l.price, 0) * 100) / 100;
      pays.push({ at: et(etDay(addD(invAt, 30)), '08:05'), item: { invoice: `INV-${n}`, po, paid: total, invoice_amount: total, adjustments: [] } });
    });
    pays.forEach((p, i) => D.remit(L, 'ASHBY', p.at, `PMT-PRQ-${String(i + 1).padStart(2, '0')}`, [p.item]));

    // ---------- 3. Last year's holiday weeks ----------
    HOLIDAY_WEEKS.forEach((wk, w) => {
      const shape = [0.9, 1.0, 1.05, 1.15, 0.9][w];
      report(L, wk, SKUS.map((sku) => ({ upc: UPC[sku], sku, uom: 'EA', stores: STORES.map((s) => {
        const sold = Math.max(1, Math.round(rate(sku, s) * UPLIFT[sku] * shape * U(0.9, 1.1)));
        return { store: String(s), sold, on_hand: Math.round(sold * U(1.2, 2.4)), received: Math.round(sold * U(0.9, 1.2)), transfer_in: 0, transfer_out: 0 };
      }) })));
    });

    // ---------- 4. VMI refill proposals and Northfield's decisions ----------
    // Recommended quantity (Supplier Hub VMI rule): rate of sale x 4 weeks, minus store stock and open orders, rounded up to the
    // case pack. Ashby proposes for store items under one week of supply; Northfield accepts, adjusts or rejects.
    L.event({ at: et('2026-10-26', '08:30'), kind: 'vmi.proposal', po: null, system: 'Trading Grid', party: 'ASHBY', channel: 'API', data: { store: '114', sku: 'ASH-BWL-4', rate: 30, on_hand: 0, open: 0, cases: 4, units: 24, by: 'Priya Raman', rule: 'Rate of sale x 4 weeks, less store stock and open orders, in case packs', report_period_end: '2026-10-24' } });
    L.event({ at: et('2026-10-26', '10:10'), kind: 'vmi.decision', po: 'NR-451208', system: 'Trading Grid', party: 'NORTHFIELD', channel: 'API', data: { store: '114', sku: 'ASH-BWL-4', decision: 'Accepted', cases: 4, by: 'Jordan Ellis' } });
    const props = [];
    for (const [k, v] of Object.entries(last)) {
      const [sku, store] = k.split('|'); // Store 114's bowl set and trail runner were refilled by Northfield's own orders (26 October), so they are not proposed again.
      if (v.period_end !== '2026-10-24' || (store === '114' && (sku === 'ASH-BWL-4' || sku === 'ASH-TRL-09'))) continue;
      const r = Math.round(rate(sku, store)); const need = r * 4 - v.on_hand;
      if (need <= 0 || v.on_hand >= r) continue;
      props.push({ store, sku, rate: r, on_hand: v.on_hand, open: 0, cases: Math.ceil(need / UNITS[sku]), units: Math.ceil(need / UNITS[sku]) * UNITS[sku] });
    }
    props.sort((a, b) => a.on_hand / a.rate - b.on_hand / b.rate || a.store.localeCompare(b.store) || a.sku.localeCompare(b.sku));
    // VMI agreement (owner decision, 3 December 2026: "make it real VMI"). Northfield and Ashby agreed the terms on 1 October:
    // Ashby refills any store item under 1 week of supply, up to 4 weeks, in case packs. Inside the terms Ashby decides and the
    // refill goes as an order: Northfield's system creates the purchase order (EDI 850) from it, with no buyer step, and Ashby
    // acknowledges (EDI 855). Northfield reviews only exceptions: an item in its first 8 weeks in stores, or a refill over $600.
    const TERMS = { trigger_weeks: 1, order_up_to_weeks: 4, unit: 'case pack', review_new_item_weeks: 8, review_over_value: 600, new_items: ['ASH-BWL-4', 'ASH-TBC-1'] };
    L.event({ at: et('2026-10-01', '09:00'), kind: 'vmi.agreement', po: null, system: 'Trading Grid', party: 'NORTHFIELD', channel: 'API', data: { ...TERMS, retailer: 'Northfield Retailer', supplier: 'Ashby Supplier', agreed_by: ['Jordan Ellis', 'Priya Raman'] } });
    let poN = 452101; const later = [];
    const order = (p, cases, at) => {
      const po = `NR-${poN++}`;
      const O = { po, supplier: 'ASHBY', shipTo: `STORE${p.store}`, site: 'ASH-WH1', programme: 'STORE', requested: '2026-10-31', poDate: at.toISOString(), stream: 'store', lines: [{ line: 1, sku: p.sku, qty: cases, price: ITEM[p.sku].case_price, uom: 'CA' }] };
      D.po(L, O, addH(at, 0.33)); D.ack(L, O, addH(at, 1));
      return po;
    };
    props.forEach((p, i) => {
      const at = addH(et('2026-10-28', '15:00'), i * 0.05);
      const value = p.cases * ITEM[p.sku].case_price;
      const why = TERMS.new_items.includes(p.sku) ? (value > TERMS.review_over_value ? 'New item and over $600' : 'New item, first 8 weeks in stores') : value > TERMS.review_over_value ? 'Over $600' : null;
      const base = { ...p, value, by: 'Priya Raman', rule: 'Under 1 week of supply: refill to 4 weeks, less store stock and open orders, in case packs', report_period_end: '2026-10-24' };
      if (!why) { // inside the agreement: Ashby's refill goes as an order
        L.event({ at, kind: 'vmi.order', po: null, system: 'Trading Grid', party: 'ASHBY', channel: 'API', data: base });
        const po = order(p, p.cases, at);
        L.event({ at: addH(at, 0.33), kind: 'vmi.order_created', po, system: "Northfield's system", party: 'NORTHFIELD', channel: 'EDI', data: { store: p.store, sku: p.sku, cases: p.cases } });
        return;
      }
      L.event({ at, kind: 'vmi.proposal', po: null, system: 'Trading Grid', party: 'ASHBY', channel: 'API', data: { ...base, review: why } });
      // Northfield reviews the exceptions on Thursday morning: it accepts the larger bowl-set refill, trims the tablecloth by a case
      // for shelf capacity, and leaves the last one open at the page's moment.
      const k = props.filter((x, j) => j < i && (TERMS.new_items.includes(x.sku) || x.cases * ITEM[x.sku].case_price > TERMS.review_over_value)).length;
      if (k >= 2) return;
      later.push({ p, k });
    });
    // Reviewed exceptions after every Wednesday refill, so control numbers keep rising with time.
    later.forEach(({ p, k }) => {
      const dAt = addH(et('2026-10-29', '08:00'), k * 0.1);
      const adjust = p.sku === 'ASH-TBC-1' && p.cases > 1;
      const cases = adjust ? p.cases - 1 : p.cases;
      const po = order(p, cases, dAt);
      L.event({ at: dAt, kind: 'vmi.decision', po, system: 'Trading Grid', party: 'NORTHFIELD', channel: 'API', data: { store: p.store, sku: p.sku, decision: adjust ? 'Adjusted' : 'Accepted', cases, by: 'Jordan Ellis', ...(adjust ? { reason: 'Shelf capacity' } : {}) } });
    });
  },
};
