// September trade (owner decision, 3 December 2026: "Cash view, with real short pays"). Invented for the demo.
// Ashby's replenishment orders from Northfield received 23 August to 13 September 2026, the weeks before this quarter:
// acknowledged, shipped, received at DC 2 or DC 4, invoiced, and paid 30 days after each invoice, so Northfield's remittances
// (EDI 820) to Ashby arrive between late September and mid-October, before the Trading view's moment (Monday 26 October).
// Four receipts are short; Northfield withholds each shortage on the remittance that pays its invoice (charge SH01) and opens a
// deduction case seven days after receipt. Two cases are accepted, one is disputed and upheld, one is disputed and still open at
// 26 October (upheld on 3 November). Every remittance lands before 18 October, outside P10's 30-day document window.
// Documents take their own control range (450,000,000 up; acknowledgments 470,000,000 up) and events their own id range.
import { rng, et, addH, addD, etDay } from '../lib.js';
import { D } from '../log.js';
import { ITEM } from '../ref.js';

const CORE = ['ASH-MUG-12', 'ASH-NAP-4', 'ASH-HNY-340'];
const money = (n) => Math.round(n * 100) / 100;
// Orders with a short receipt, by index, with cartons short and how the case ends.
const SHORT = {
  6: { cartons: 2, end: 'accepted' },
  11: { cartons: 3, end: 'upheld' },
  15: { cartons: 2, end: 'accepted' },
  19: { cartons: 2, end: 'open' },
};

export default {
  id: 'september-trade',
  docs: {},
  generate(L, { W }) {
    const R = rng(20260823); const U = (a, b) => a + (b - a) * R();
    const START = et('2026-08-23', '08:00'), LAST = et('2026-09-13', '18:00'); const N = 24;
    const payDays = new Map(); const pay = (at, item) => { const k = etDay(at); (payDays.get(k) || payDays.set(k, []).get(k)).push(item); };
    const ev = (at, kind, po, system, party, channel, data) => L.event({ at, kind, po, system, party, channel, data });
    let caseNo = 43001, dmNo = 43501;
    for (let i = 0; i < N; i++) {
      const r = new Date(START.getTime() + (i + 0.5) * (LAST - START) / N + U(-3, 3) * 3600000);
      const n = 439001 + i; const po = `NR-${n}`;
      const skus = [...CORE].sort(() => R() - 0.5).slice(0, 1 + Math.floor(R() * 3)).sort();
      const lines = skus.map((sku, j) => ({ line: j + 1, sku, qty: 6 + Math.floor(R() * 16), price: ITEM[sku].case_price }));
      const s = SHORT[i]; if (s) lines[0].qty = Math.max(lines[0].qty, 10);
      const shipTo = R() < 0.3 ? 'DC4' : 'DC2';
      const O = { po, supplier: 'ASHBY', shipTo, site: 'ASH-WH1', lines, requested: etDay(addD(r, 3)), poDate: r.toISOString(), stream: 'replenishment' };
      D.po(L, O, r); D.ack(L, O, addH(r, U(0.8, 6)));
      const dep = et(etDay(addD(r, 2)), '15:00');
      const ship = Object.fromEntries(lines.map((l) => [l.line, l.qty])); const cartons = [];
      let k = 0; for (const l of lines) for (let q = 0; q < l.qty; q++) cartons.push({ sscc: W.sscc(60000 + i * 60 + k++), line: l.line, qty: 1 });
      const asnRef = `ASN-${n}`, invRef = `INV-${n}`, shipId = `SHP-${n}`;
      const tag = s ? { in_case: `DC-${caseNo}` } : {};
      if (s) {
        ev(addH(dep, -0.3), 'carrier.bill_of_lading', po, 'Lakeline Freight', 'LAKELINE', 'Portal API, image', { bol: `BOL-${n}`, seal: `SL-${n}43`, ...tag });
        ev(dep, 'wms.departure_scan', po, 'Supplier ERP', 'ASHBY', 'API', { shipment: shipId, carrier: 'Lakeline Freight' });
      }
      D.asn(L, O, addH(dep, U(0.1, 0.6)), { ref: asnRef, shippedAt: dep, deliveryDate: etDay(addD(dep, 1)), cartons, qty: ship });
      const invAt = addH(dep, U(0.5, 2)); D.invoice(L, O, invAt, { ref: invRef, qty: ship });
      const rcvAt = et(etDay(addD(dep, 1)), `0${7 + Math.floor(R() * 3)}:${String(Math.floor(R() * 6) * 10).padStart(2, '0')}`);
      const qty = { ...ship }, sh = {}, ns = {};
      if (s) {
        ev(addH(rcvAt, -0.6), 'carrier.delivery_receipt', po, 'Lakeline Freight', 'LAKELINE', 'Portal API, image', { shipment: shipId, delivered: cartons.length, exceptions: 'None', seal: 'Intact', ...tag });
        qty[1] = ship[1] - s.cartons; sh[1] = s.cartons; ns[1] = cartons.filter((x) => x.line === 1).slice(-s.cartons).map((x) => x.sscc);
      }
      D.receipt(L, O, rcvAt, { ref: `RCV-${n}`, asnRef, qty, short: sh, notScanned: ns });
      const total = money(lines.reduce((a, l) => a + l.qty * l.price, 0));
      const item = { invoice: invRef, po, paid: total, invoice_amount: total, adjustments: [] };
      if (s) {
        const c = { case: `DC-${caseNo++}`, dm: `DM-${dmNo++}`, amount: money(s.cartons * (lines[0].price + 50)) };
        item.paid = money(total - c.amount);
        item.adjustments = [{ amount: -c.amount, reason: '04', ref: c.dm, note: `SH01 shortage, PO ${po} line 1, ${s.cartons} cartons, case ${c.case}` }];
        const base = { case: c.case, charge: 'SH01', amount: c.amount };
        const nf = (at, kind, party, data) => ev(at, kind, po, 'Northfield deduction case', party, 'API', data);
        const opened = addD(rcvAt, 7);
        nf(opened, 'case.opened', 'NORTHFIELD', { ...base, line: 1, cartons: s.cartons, deduction: c.dm, evidence_state: 'none' });
        const act = addD(opened, U(3, 6));
        if (s.end === 'accepted') nf(act, 'case.accepted', 'ASHBY', { ...base, approved_by: 'Priya Raman', reason: 'Written off; no load scan or load tally exists' });
        else {
          // Disputed on 19 or 21 October, after the remittance withheld the amount.
          const disputeAt = s.end === 'upheld' ? et('2026-10-19', '10:20') : et('2026-10-21', '14:05');
          nf(disputeAt, 'case.dispute', 'ASHBY', { ...base, approved_by: 'Priya Raman', evidence: ['Bill of lading with seal', 'Proof of delivery'] });
          const decideAt = s.end === 'upheld' ? et('2026-10-23', '11:40') : et('2026-11-03', '09:15');
          nf(decideAt, 'case.decision', 'NORTHFIELD', { ...base, decision: 'Upheld', decided_by: 'Jordan Ellis', reason: 'No load scan or load tally by SSCC in the case; the receiving count stands (NF-7.4, NF-5.3)' });
        }
      }
      pay(addD(invAt, 30), item);
    }
    let pm = 1; for (const k of [...payDays.keys()].sort()) D.remit(L, 'ASHBY', et(k, '08:00'), `PMT-SEP-${String(pm++).padStart(2, '0')}`, payDays.get(k).sort((a, b) => b.paid - a.paid));
  },
};
