"""Chapter 5 · Prove the value (P7 rebuilt as Retail value measurement, 1 December 2026).
The relationship: Ashby Supplier and Northfield Retailer. The intervention: P4's Wholesale programme for the two new items.
Baseline: the closed quarter (29 March to 27 June), existing items. With change: this quarter (27 September to 26 December),
read after it closes (Monday 28 December 09:00 ET). Six measures from the alignment plan; exceptions credited to
Trading Grid · Intelligence. No store sell-through, no OpenText revenue.
OUT=path python3 scripts/chapters/ch5-gen.py"""
import sqlite3, json, os, statistics as st, datetime as dt
c = sqlite3.connect(os.environ.get('TG_DB', 'build/tg.db')); c.row_factory = sqlite3.Row
q = lambda s, *a: [dict(r) for r in c.execute(s, a)]
T = '2026-12-28T14:00:00.000Z'
PER = {'base': ('2026-03-29T04:00:00.000Z', '2026-06-28T04:00:00.000Z'), 'now': ('2026-09-27T04:00:00.000Z', '2026-12-27T05:00:00.000Z')}
NEW = ('ASH-BWL-4', 'ASH-TBC-1')
H = lambda a, b: (dt.datetime.fromisoformat(b.replace('Z', '+00:00')) - dt.datetime.fromisoformat(a.replace('Z', '+00:00'))).total_seconds() / 3600

def measure(k):
    lo, hi = PER[k]
    orders = q("select * from orders where supplier_id='ASHBY' and retailer_id='NORTHFIELD' and received_at>? and received_at<=?", lo, hi)
    pos = [o['po'] for o in orders]
    docs = {}
    for d in q("select po, doc_type, min(sent_at) at from documents where po in (%s) and doc_type in ('850','855','856','810') and sent_at<=? group by po, doc_type" % ','.join('?' * len(pos)), *pos, T):
        docs.setdefault(d['po'], {})[d['doc_type']] = d['at']
    # ship notices and invoices are keyed by their own reference; join through the tables
    for s in q("select po, min(sent_at) at from shipments where po in (%s) and sent_at<=? group by po" % ','.join('?' * len(pos)), *pos, T): docs.setdefault(s['po'], {})['856'] = s['at']
    for i in q("select po, min(sent_at) at from invoices where po in (%s) and sent_at<=? group by po" % ','.join('?' * len(pos)), *pos, T): docs.setdefault(i['po'], {})['810'] = i['at']
    n = len(orders)
    full = [o for o in orders if all(t in docs.get(o['po'], {}) for t in ('855', '856', '810'))]
    PN = {'marketplace': 'Marketplace', 'store': 'Store orders'}
    progs = sorted({PN.get(o['stream'], 'Wholesale') for o in orders})
    cps = {r['p'] for r in q("select case when sender_id='ASHBY' then receiver_id else sender_id end p from documents where (sender_id='ASHBY' or receiver_id='ASHBY') and sent_at>? and sent_at<=?", lo, hi)} - {'TRADINGGRID'}
    sh = [H(o['received_at'], docs[o['po']]['856']) for o in orders if '856' in docs.get(o['po'], {})]
    iv = [H(o['received_at'], docs[o['po']]['810']) for o in orders if '810' in docs.get(o['po'], {})]
    fnd = q("select count(*) n from findings where side='Ashby' and raised_at>? and raised_at<=?", lo, hi)[0]['n']
    new_v = q("select coalesce(sum(l.qty_ordered*l.price),0) v from order_lines l join orders o on o.po=l.po where o.supplier_id='ASHBY' and o.received_at>? and o.received_at<=? and l.sku in (?,?)", lo, hi, *NEW)[0]['v']
    return {'orders': n, 'programmes': progs, 'partners': len(cps), 'partner_ids': sorted(cps),
            'edoc': round(100 * len(full) / n, 1) if n else None, 'edoc_n': len(full),
            'o2s': round(st.median(sh), 1) if sh else None, 'o2s_n': len(sh), 'o2i': round(st.median(iv), 1) if iv else None, 'o2i_n': len(iv),
            'exc': fnd, 'exc_100': round(100 * fnd / n, 1) if n else None,
            'value': round(sum(o['order_value'] or 0 for o in orders), 2), 'new_value': round(new_v, 2)}

B, A = measure('base'), measure('now')
def row(key, label, b, a, unit, better):
    if b is None or a is None: d, v = None, 'Not calculated'
    else:
        d = round(a - b, 2)
        v = 'Same' if abs(d) < 1e-9 else ('Better' if (d > 0) == (better == 'up') else 'Worse')
    return {'k': key, 'label': label, 'base': b, 'now': a, 'diff': d, 'unit': unit, 'verdict': v}
ROWS = [
    row('partners', 'Trading partners connected', B['partners'], A['partners'], 'count', 'up'),
    row('progs', 'Programmes connected', len(B['programmes']), len(A['programmes']), 'count', 'up'),
    row('edoc', 'Orders with acknowledgment, ship notice and invoice sent electronically', B['edoc'], A['edoc'], 'pct', 'up'),
    row('o2s', 'Order to ship notice, median', B['o2s'], A['o2s'], 'hours', 'down'),
    row('o2i', 'Order to invoice, median', B['o2i'], A['o2i'], 'hours', 'down'),
    row('exc', 'Exceptions per 100 orders', B['exc_100'], A['exc_100'], 'rate', 'down'),
    row('value', 'Order value through Trading Grid', B['value'], A['value'], 'money', 'up'),
    row('newv', 'Order value of the new items', B['new_value'], A['new_value'], 'money', 'up')]
out = {'T': T, 'base': B, 'now': A, 'rows': ROWS, 'net': round(A['value'] - B['value'], 2), 'new_value': A['new_value']}
json.dump(out, open(os.environ.get('OUT', 'ch5-data.json'), 'w'))
print(json.dumps(out, indent=0)[:3000])
