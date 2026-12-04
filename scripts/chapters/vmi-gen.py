"""VMI refill (P28, chapter 3), read-only, Thursday 29 October 10:00 ET (continuation prompt, decisions of 2 December 2026).
Northfield's store activity reports (EDI 852) and Ashby's inventory advice (EDI 846) feed one recommendation per store item:
rate of sale x 4 weeks, minus store stock and open orders, rounded up to the case pack. Ashby proposes; Northfield accepts,
adjusts or rejects (events vmi.proposal and vmi.decision, world/stages/shelf-history.js). A proposal never creates an order:
Northfield's purchase order (EDI 850) follows from its own system. Store 114's accepted proposal is history.
OUT=path python3 scripts/chapters/vmi-gen.py"""
import sqlite3, json, os, math
c = sqlite3.connect(os.environ.get('TG_DB', 'build/tg.db')); c.row_factory = sqlite3.Row
q = lambda s, *a: [dict(r) for r in c.execute(s, a)]
T = '2026-10-29T14:00:00.000Z'
Q0 = '2026-09-27T04:00:00.000Z'
UNITS = {'ASH-MUG-12': 12, 'ASH-BWL-4': 6, 'ASH-NAP-4': 24, 'ASH-TBC-1': 6, 'ASH-HNY-340': 12, 'ASH-TRL-09': 1}
SKUS = list(UNITS)
desc = {r['sku']: r['description'] for r in q("select sku, description from items")}
price = {r['sku']: r['case_price'] for r in q("select sku, case_price from items")} if 'case_price' in [x[1] for x in c.execute("pragma table_info(items)")] else {}
if not price:
    for r in q("select ol.sku, max(ol.price) p from order_lines ol join orders o using(po) where o.supplier_id='ASHBY' group by ol.sku"): price[r['sku']] = r['p']
r2 = lambda x: round(x, 2)
rows = q("select period_end w, sku, store, sold, on_hand, sent_at from store_activity where sent_at>? and sent_at<=? and sku in (%s)" % ','.join('?' * len(SKUS)), Q0, T, *SKUS)
L = max(r['w'] for r in rows)
rep = q("select reference, sent_at from documents where doc_type='852' and sent_at>? and sent_at<=? order by sent_at desc limit 1", Q0, T)[0]
by = {}
for r in rows: by.setdefault((r['sku'], r['store']), []).append(r)
# Open orders to the store: store orders with no receiving advice yet (DC orders are not counted against a store).
VMI_POS = {r['po'] for r in q("select po from events where kind in ('vmi.order_created', 'vmi.decision') and po is not null")}
open_ = {}
for r in q("""select o.po, o.ship_to, l.sku, sum(l.qty_ordered) qty from orders o join order_lines l using(po) where o.supplier_id='ASHBY' and o.ship_to like 'STORE%'
             and o.received_at<=? and not exists (select 1 from receipts x where x.po=o.po and x.received_at<=?) group by 1, 2, 3""", T, T):
    if r['po'] in VMI_POS: continue  # the refill's own order is not counted against itself
    open_[(r['sku'], r['ship_to'].replace('STORE', ''))] = r['qty'] * UNITS.get(r['sku'], 1)
ev = lambda kind: [dict(e, **json.loads(e['data'])) for e in q("select id, at, po, data from events where kind=? and at<=? order by at", kind, T)]
props = {(p['sku'], p['store']): p for p in ev('vmi.proposal')}
decs = {(d['sku'], d['store']): d for d in ev('vmi.decision')}
# 3 December 2026 (owner: make it real VMI). The VMI agreement of 1 October; Ashby's refills inside it go as orders, and
# Northfield's system creates the purchase order (vmi.order, vmi.order_created); Northfield reviews only the exceptions.
AGR = (ev('vmi.agreement') or [{}])[-1]
autos = {(o['sku'], o['store']): o for o in ev('vmi.order')}
made = {(o['sku'], o['store']): o for o in ev('vmi.order_created')}
def docs_of(po):
    return [[d['doc_type'], d['reference'], d['sent_at']] for d in q("select doc_type, reference, sent_at from documents where po=? and sent_at<=? and doc_type in ('850','855') order by sent_at", po, T)] if po else []
REC = []
for (sku, store), rs in by.items():
    last = [r for r in rs if r['w'] == L]
    if not last: continue
    oh = last[0]['on_hand']; sold = [r['sold'] for r in rs if r['sold'] > 0]
    rate = round(sum(sold) / len(sold)) if sold else 0
    need = rate * 4 - oh - open_.get((sku, store), 0)
    if need <= 0: continue
    if store == '114' and sku in ('ASH-BWL-4', 'ASH-TRL-09'): continue  # refilled by Northfield's own store orders on 26 October (History)
    cases = math.ceil(need / UNITS[sku]); a = autos.get((sku, store)); p = props.get((sku, store)); d = decs.get((sku, store))
    if a:
        po = (made.get((sku, store)) or {}).get('po')
        REC.append({'store': store, 'sku': sku, 'item': desc[sku], 'rate': rate, 'oh': oh, 'open': open_.get((sku, store), 0), 'wos': r2(oh / rate) if rate else None,
                    'cases': a['cases'], 'v': r2(a['cases'] * price[sku]), 'state': 'Sent as order', 'dcases': a['cases'], 'reason': None, 'review': None,
                    'pat': a['at'], 'dat': None, 'po': po, 'docs': docs_of(po)})
        continue
    REC.append({'store': store, 'sku': sku, 'item': desc[sku], 'rate': rate, 'oh': oh, 'open': open_.get((sku, store), 0), 'wos': r2(oh / rate) if rate else None,
                'cases': p['cases'] if p else cases, 'v': r2((p['cases'] if p else cases) * price[sku]),
                'state': (d['decision'] if d else 'Awaiting decision') if p else 'Not proposed', 'dcases': d['cases'] if d else None, 'reason': d.get('reason') if d else None,
                'review': p.get('review') if p else None, 'pat': p['at'] if p else None, 'dat': d['at'] if d else None, 'po': d.get('po') if d else None, 'docs': docs_of(d.get('po')) if d else []})
REC.sort(key=lambda x: (x['wos'] if x['wos'] is not None else 0, -x['v']))
# Store 114's accepted proposal and the order that followed it (history).
H114 = {'proposal': props.get(('ASH-BWL-4', '114')), 'decision': decs.get(('ASH-BWL-4', '114')),
        'docs': [[d['doc_type'], d['reference'], d['sent_at']] for d in q("select doc_type, reference, sent_at from documents where po='NR-451208' and sent_at<=? and doc_type in ('850','855','856','810','861') order by sent_at", T)]}
# Ashby's stock: available cases at its warehouses from its latest inventory advice to Northfield (EDI 846).
last846 = {}
for d in q("select reference, sent_at, body from documents where doc_type='846' and sender_id='ASHBY' and receiver_id='NORTHFIELD' and sent_at<=? order by sent_at", T):
    b = json.loads(d['body']); wh = (b.get('parties', {}).get('WH') or {}).get('name')
    for it in b.get('items', []):
        av = [x['qty'] for x in it.get('readings', []) if x.get('code') == '33']
        if av: last846[(wh, it['sku'])] = (av[-1], d['reference'], d['sent_at'])
S846 = {s: sum(v[0] for (w, k), v in last846.items() if k == s) for s in SKUS}
EV846 = sorted({(v[1], v[2]) for v in last846.values()}, key=lambda x: x[1])[-2:]
out = {'AGR': {k: AGR.get(k) for k in ('at', 'trigger_weeks', 'order_up_to_weeks', 'review_new_item_weeks', 'review_over_value', 'new_items')}, 'T': T, 'L': L, 'rep': [rep['reference'], rep['sent_at']], 'rec': REC, 'h114': H114, 's846': S846, 'ev846': [['846', r, a] for r, a in EV846],
       'price': price, 'units': UNITS}
json.dump(out, open(os.environ.get('OUT', 'vmi-data.json'), 'w'), separators=(',', ':'))
from collections import Counter
print(len(REC), Counter(x['state'] for x in REC), {k: r2(sum(x['v'] for x in REC if x['state'] == k)) for k in set(x['state'] for x in REC)}, 'L', L, 'S846', S846, 'h114', bool(H114['proposal']), len(H114['docs']))
