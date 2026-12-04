"""Chapter 3 · Keep shelves full (P9, rebuilt on the data rule, 2 December 2026).
Store analytics come from Northfield's store activity reports (EDI 852) and inventory advice (EDI 846): rate of sale,
reported stock, days of supply, stock health and new-item tracking, by item and store. Replenishment performance comes
from Trading Grid's own documents (EDI 850, 855, 856, 861) at DC level only: Northfield orders Ashby's goods into DC 2
and DC 4, so no store-level fill rate is calculated from DC orders. No lost sales, shelf cause or on-shelf availability:
those need store execution data Trading Grid does not carry.
Every figure is read from build/tg.db at Wednesday 28 October 10:00 ET, after Store 114's refill was received.
OUT=path python3 scripts/chapters/ch3-gen.py"""
import sqlite3, json, os, statistics as st
c = sqlite3.connect(os.environ.get('TG_DB', 'build/tg.db')); c.row_factory = sqlite3.Row
q = lambda s, *a: [dict(r) for r in c.execute(s, a)]
T = '2026-10-28T14:00:00.000Z'
Q0 = '2026-09-27T04:00:00.000Z'      # this quarter opens Sunday 27 September
LOW_DAYS = 7         # Trading Grid rule: under 7 days of supply at the store's rate of sale is low stock
WOS_MAX = 12         # Ashby's rule: more than 12 weeks of supply is overstock
KEEP = 8             # Ashby's rule: a transfer leaves 8 weeks of supply at the sending store
CAT = {'ASH-MUG-12': 'Tableware', 'ASH-BWL-4': 'Tableware', 'ASH-NAP-4': 'Kitchen linens', 'ASH-TBC-1': 'Kitchen linens', 'ASH-HNY-340': 'Pantry', 'ASH-TRL-09': 'Footwear'}
NEW = ['ASH-BWL-4', 'ASH-TBC-1']
SKUS = list(CAT)
desc = {r['sku']: r['description'] for r in q("select sku, description from items")}
retail = {r['sku']: r['amount'] for r in q("select sku, amount from item_prices where price_list='Northfield retail'")}
assert set(retail) >= set(SKUS), retail
r2 = lambda x: round(x, 2)

# ---------- store activity (852) ----------
# This quarter's reports only: the world also holds the previous quarter's and last year's holiday weeks (2 December 2026).
weeks = [r['period_end'] for r in q("select distinct period_end from store_activity where sent_at>? and sent_at<=? order by period_end", Q0, T)]
L, P = weeks[-1], weeks[-2]
rows = q("select period_end w, sku, store, sold, on_hand, received, sent_at from store_activity where sent_at>? and sent_at<=? and sku in (%s)" % ','.join('?' * len(SKUS)), Q0, T, *SKUS)
# Evidence: the store activity report (EDI 852) each row came from, matched on its send time.
DOC852 = {r['sent_at']: [r['doc_id'], r['reference'], r['sent_at']] for r in q("select doc_id, reference, sent_at from documents where doc_type='852' and sent_at<=?", T)}
REP852 = {}  # (sku, week) -> [ref, sent_at]
for r in rows:
    d = DOC852.get(r['sent_at'])
    if d: REP852[(r['sku'], r['w'])] = [d[1], d[2]]
R = {}
for r in rows: R.setdefault((r['sku'], r['store']), {})[r['w']] = r
nstores = len({k[1] for k in R})

def ros(sku, w):
    rs = [R[k][w] for k in R if k[0] == sku and w in R[k]]
    n = len(rs); u = sum(x['sold'] for x in rs)
    return {'stores': n, 'units': u, 'u_ps': r2(u / n) if n else 0, 'd_ps': r2(u * retail[sku] / n) if n else 0, 'dollars': r2(u * retail[sku])}
items = []
for s in SKUS:
    a, b = ros(s, L), ros(s, P)
    items.append({'sku': s, 'name': desc[s], 'cat': CAT[s], 'retail': retail[s], 'new': s in NEW, 'now': a, 'prev': b,
                  'chg': r2(100 * (a['d_ps'] - b['d_ps']) / b['d_ps']) if b['d_ps'] else None})
cats = []
for cat in dict.fromkeys(CAT.values()):
    ss = [i for i in items if i['cat'] == cat]
    d, dp = sum(i['now']['dollars'] for i in ss), sum(i['prev']['dollars'] for i in ss)
    cats.append({'cat': cat, 'items': len(ss), 'units': sum(i['now']['units'] for i in ss), 'dollars': r2(d), 'prev': r2(dp), 'd_ps': r2(d / nstores), 'chg': r2(100 * (d - dp) / dp) if dp else None})
tot_now = sum(i['now']['dollars'] for i in items); tot_prev = sum(i['prev']['dollars'] for i in items)
ROS = {'d_ps': r2(tot_now / nstores), 'd_ps_prev': r2(tot_prev / nstores), 'chg': r2(100 * (tot_now - tot_prev) / tot_prev), 'units': sum(i['now']['units'] for i in items), 'stores': nstores}

# Stock by store and item: reported stock at the latest report, rate of sale over the last 4 reports, days of supply.
health, low = [], []
for (sku, store), h in R.items():
    if L not in h: continue
    last4 = [h[w] for w in weeks[-4:] if w in h]
    sold4 = sum(x['sold'] for x in last4); oh = h[L]['on_hand']
    rt = st.mean(x['sold'] for x in last4) if last4 else 0
    stt = r2(100 * sold4 / (sold4 + oh)) if sold4 + oh else None
    wos = r2(oh / rt) if rt else None
    dos = r2(7 * oh / rt) if rt else None
    band = 'Zero stock' if oh == 0 else ('Below 40%' if stt < 40 else 'Above 80%' if stt > 80 else '40% to 80%')
    over = max(0, oh - WOS_MAX * rt) if wos and wos > WOS_MAX else 0
    row = {'store': store, 'sku': sku, 'item': desc[sku], 'cat': CAT[sku], 'oh': oh, 'st': stt, 'wos': wos, 'dos': dos, 'band': band, 'rate': r2(rt),
           'over_u': round(over), 'over_v': r2(over * retail[sku]), 'xfer': round(max(0, oh - KEEP * rt)) if over else 0,
           'now': [h[L]['sold'], oh, h[L]['received']], 'prev': [h[P]['sold'], h[P]['on_hand'], h[P]['received']] if P in h else None}
    health.append(row)
    if rt >= 1 and (oh == 0 or dos < LOW_DAYS):
        before = [h[w]['sold'] for w in weeks if w in h and h[w]['on_hand'] > 0][-4:]
        row['before'] = r2(st.mean(before)) if before else None
        row['trend'] = [[h[w]['sold'], h[w]['on_hand'], h[w]['received']] if w in h else None for w in weeks]
        row['ev'] = [REP852[(sku, w)] for w in weeks if (sku, w) in REP852]
        zeros = 0
        for w in reversed(weeks):
            if w in h and h[w]['on_hand'] == 0: zeros += 1
            else: break
        low.append({**row, 'state': 'Zero stock' if oh == 0 else 'Low stock', 'zero_reports': zeros})
low.sort(key=lambda x: (-x['zero_reports'], x['dos'] if x['dos'] is not None else 0, -x['rate']))
bands = {b: sum(1 for x in health if x['band'] == b) for b in ['Below 40%', '40% to 80%', 'Above 80%', 'Zero stock']}
over = sorted([x for x in health if x['over_u']], key=lambda x: -x['over_v'])
for o in over:
    o['to'] = [x['store'] for x in sorted([x for x in health if x['sku'] == o['sku'] and (x['oh'] == 0 or (x['wos'] is not None and x['wos'] < 2))], key=lambda x: (x['oh'], x['wos'] or 0))][:3]
def by_item(s):
    ks = [k for k in R if k[0] == s and L in R[k]]
    sold4 = sum(sum(R[k][w]['sold'] for w in weeks[-4:] if w in R[k]) for k in ks); oh = sum(R[k][L]['on_hand'] for k in ks)
    return {'sku': s, 'name': desc[s], 'st': r2(100 * sold4 / max(1, sold4 + oh)), 'wos': r2(oh / max(1, ros(s, L)['units'])), 'oh': oh, 'oh_v': r2(retail[s] * oh),
            'low': sum(1 for x in low if x['sku'] == s)}
tot_sold4 = sum(sum(R[k][w]['sold'] for w in weeks[-4:] if w in R[k]) for k in R)
tot_oh = sum(R[k][L]['on_hand'] for k in R if L in R[k])
STOCK = {'st_all': r2(100 * tot_sold4 / max(1, tot_sold4 + tot_oh)), 'bands': bands, 'over_v': r2(sum(o['over_v'] for o in over)), 'over_n': len(over), 'over': over, 'by_item': [by_item(s) for s in SKUS],
         'low_n': len(low), 'zero_n': sum(1 for x in low if x['state'] == 'Zero stock'), 'low_stores': len({x['store'] for x in low}), 'rows': len(health)}

# New-item tracker: the bowl set and tablecloth against their category's established item.
track = []
for w in [x for x in weeks if x >= '2026-10-10']:
    row = {'w': w}
    for grp, ss in [('BWL', ['ASH-BWL-4']), ('TBC', ['ASH-TBC-1']), ('Tableware', ['ASH-MUG-12']), ('Kitchen linens', ['ASH-NAP-4'])]:
        rs = [R[k][w] for k in R if k[0] in ss and w in R[k]]
        selling = sum(1 for x in rs if x['sold'] > 0); u = sum(x['sold'] for x in rs)
        row[grp] = {'ranged': len(rs), 'selling': selling, 'not': nstores - selling, 'u_ps': r2(u / max(1, selling)), 'd_ps': r2(u * retail[ss[0]] / max(1, selling)),
                    'stocked': r2(100 * sum(1 for x in rs if x['on_hand'] > 0) / len(rs)) if rs else None}
    track.append(row)

# ---------- DC replenishment (850, 855, 856, 861), by period ----------
PERIOD = {'q': (Q0, T), 'prev': ('2026-03-29T04:00:00.000Z', '2026-06-28T04:00:00.000Z'), 'all': ('2026-03-29T04:00:00.000Z', T)}
OL = {}
for l in q("select po, line, sku, qty_ordered, price from order_lines"): OL.setdefault(l['po'], []).append(l)
ack = {}
for r in q("""select l.po, l.line, coalesce(l.qty_accepted, l.qty_ordered) qa from order_lines l
              where exists (select 1 from documents d where d.po=l.po and d.doc_type='855' and d.sent_at<=?)""", T): ack[(r['po'], r['line'])] = r['qa']
shp = {}
for r in q("select sl.po, sl.line, sum(sl.qty) q from shipment_lines sl join shipments s on s.shipment_id=sl.shipment_id where s.sent_at<=? group by sl.po, sl.line", T): shp[(r['po'], r['line'])] = r['q']
rcv, rcv_at = {}, {}
for r in q("select po, line, sum(qty) q, min(received_at) at from receipts where received_at<=? group by po, line", T):
    rcv[(r['po'], r['line'])] = r['q']; rcv_at[r['po']] = min(rcv_at.get(r['po'], r['at']), r['at'])
DCN = {'DC2': 'DC 2', 'DC4': 'DC 4'}
def out(a):
    return {'orders': len(a['orders']), 'ordered': a['ordered'], 'accepted': a['accepted'], 'shipped': a['shipped'], 'received': a['received'],
            'fill': r2(100 * (a['ord_shipped'] - a['short']) / a['ord_shipped']) if a['ord_shipped'] else None, 'short': a['short'], 'short_v': r2(a['short_v']),
            'short_orders': len(a['short_orders']), 'pending': a['ordered'] - a['ord_shipped'], 'cycle': r2(st.median(a['cycle'])) if a['cycle'] else None}
def dc_period(lo, hi):
    orders = q("""select o.po, o.ship_to dc, o.received_at, o.requested_delivery from orders o where o.supplier_id='ASHBY' and o.retailer_id='NORTHFIELD'
              and o.stream in ('replenishment','buyer') and o.ship_to in ('DC2','DC4') and o.received_at>? and o.received_at<=?""", lo, hi)
    agg = {}; outstanding = []
    for o in orders:
        shipped_po = any((o['po'], l['line']) in shp for l in OL.get(o['po'], []))
        # 2 December 2026 (owner decision): fill rate on Northfield's receiving advice (EDI 861), as on the Trading view.
        received_po = any((o['po'], l['line']) in rcv for l in OL.get(o['po'], []))
        for l in OL.get(o['po'], []):
            k = (o['po'], l['line']); oq = l['qty_ordered']; aq = ack.get(k); sq = shp.get(k, 0); rq = rcv.get(k, 0)
            for key in [(o['dc'], None), (o['dc'], l['sku']), ('ALL', None), ('ALL', l['sku'])]:
                a = agg.setdefault(key, {'orders': set(), 'ordered': 0, 'accepted': 0, 'shipped': 0, 'received': 0, 'ord_shipped': 0, 'short': 0, 'short_v': 0.0, 'short_orders': set(), 'cycle': []})
                a['orders'].add(o['po']); a['ordered'] += oq; a['accepted'] += aq or 0; a['shipped'] += sq; a['received'] += rq
                if received_po:
                    a['ord_shipped'] += oq; gap = max(0, oq - rq); a['short'] += gap; a['short_v'] += gap * l['price']
                    if gap: a['short_orders'].add(o['po'])
            if not shipped_po:
                outstanding.append({'po': o['po'], 'dc': DCN[o['dc']], 'sku': l['sku'], 'item': desc.get(l['sku'], l['sku']), 'cases': oq, 'v': r2(oq * l['price']),
                                    'due': o['requested_delivery'], 'acked': aq is not None})
    for o in orders:
        if o['po'] in rcv_at:
            days = (__import__('datetime').datetime.fromisoformat(rcv_at[o['po']][:19]) - __import__('datetime').datetime.fromisoformat(o['received_at'][:19])).total_seconds() / 86400
            for key in [(o['dc'], None), ('ALL', None)]: agg[key]['cycle'].append(days)
    R_ = {'all': out(agg[('ALL', None)]), 'dcs': [{'dc': DCN[d], **out(agg[(d, None)])} for d in ['DC2', 'DC4'] if (d, None) in agg],
          'items': [{'sku': s, 'name': desc[s], 'dc': DCN[d] if d != 'ALL' else 'Both', **out(agg[(d, s)])} for (d, s) in agg if s and d != 'ALL'],
          'item_all': {s: out(agg[('ALL', s)]) for (d, s) in agg if s and d == 'ALL'}, '_short': sorted(agg[('ALL', None)]['short_orders'])}
    R_['items'].sort(key=lambda x: (-x['short'], x['name']))
    return R_, outstanding
DC, outstanding = dc_period(*PERIOD['q'])
DCP = {p: dc_period(*PERIOD[p])[0] for p in ('prev', 'all')}
def docs_of(po, types):
    return [[d['doc_type'], d['reference'], d['sent_at']] for d in q("select doc_type, reference, sent_at from documents where po=? and sent_at<=? and doc_type in (%s) order by sent_at" % ','.join('?' * len(types)), po, T, *types)]
for X in [DC] + list(DCP.values()): X['ev_short'] = [d for po in X.pop('_short') for d in docs_of(po, ['850', '861'])]
outstanding.sort(key=lambda x: (x['due'], -x['v']))
OUTS_EV = [d for po in sorted({x['po'] for x in outstanding}) for d in docs_of(po, ['850', '855'])]
OUTS = {'ev': OUTS_EV, 'n': len({x['po'] for x in outstanding}), 'cases': sum(x['cases'] for x in outstanding), 'v': r2(sum(x['v'] for x in outstanding)), 'rows': outstanding}

# ---------- Store 114's refill (NR-451208) and Ashby's stock ----------
docs = q("select doc_type, reference, sent_at, sender_id, receiver_id, body from documents where po='NR-451208' and sent_at<=? order by sent_at", T)
REFILL = []
for d in docs:
    b = json.loads(d['body'] or '{}')
    REFILL.append({'type': d['doc_type'], 'ref': d['reference'], 'at': d['sent_at'], 'from': d['sender_id'], 'to': d['receiver_id'],
                   'qty': sum(l.get('qty', 0) for l in b.get('lines', [])) if b.get('lines') else None, 'total': b.get('total')})
last = {}
for d in q("select reference, sent_at, body from documents where doc_type='846' and sender_id='ASHBY' and receiver_id='NORTHFIELD' and sent_at<=? order by sent_at", T):
    b = json.loads(d['body']); wh = (b.get('parties', {}).get('WH') or {}).get('name')
    for it in b.get('items', []):
        av = [x['qty'] for x in it.get('readings', []) if x.get('code') == '33']
        if av: last[(wh, it['sku'])] = av[-1]
STOCK846 = [{'sku': s, 'qty': sum(v for (w, k), v in last.items() if k == s)} for s in SKUS if any(k == s for (w, k) in last)]
s114 = R.get(('ASH-BWL-4', '114'), {})
REF114 = {'weeks': [[w, s114[w]['sold'], s114[w]['on_hand'], s114[w]['received']] for w in weeks if w in s114]}
EV846 = [['846', d['reference'], d['sent_at']] for d in q("select reference, sent_at from documents where doc_type='846' and sender_id='ASHBY' and receiver_id='NORTHFIELD' and sent_at<=? order by sent_at desc limit 2", T)]
EV852L = [[ '852', d[1], d[2]] for d in DOC852.values() if d[1].endswith(L.replace('-', ''))]
# ---------- Previous quarter, all trading, actual sales after restock, holiday peak (2 December 2026) ----------
def reports(lo, hi):
    rs = q("select period_end w, sku, store, sold, on_hand, received, sent_at from store_activity where sent_at>? and sent_at<=? and sku in (%s)" % ','.join('?' * len(SKUS)), lo, hi, *SKUS)
    by = {}
    for r in rs: by.setdefault((r['sku'], r['store']), {})[r['w']] = r
    return sorted({r['w'] for r in rs}), by, rs
def ev852_of(lo, hi):
    return [['852', d['reference'], d['sent_at']] for d in q("select reference, sent_at from documents where doc_type='852' and sent_at>? and sent_at<=? order by sent_at desc", lo, hi)]
def store_period(lo, hi):
    W, B, _ = reports(lo, hi); n = len({k[1] for k in B}); out = {'weeks': len(W), 'items': {}, 'ev': ev852_of(lo, hi)}
    tot = 0
    for sku in SKUS:
        ks = [k for k in B if k[0] == sku]
        u = sum(x['sold'] for k in ks for x in B[k].values()); nw = max(1, len(W))
        s4 = sum(B[k][w]['sold'] for k in ks for w in W[-4:] if w in B[k]); oh = sum(B[k][W[-1]]['on_hand'] for k in ks if W and W[-1] in B[k])
        out['items'][sku] = {'dollars': r2(u * retail[sku] / nw), 'units': round(u / nw), 'd_ps': r2(u * retail[sku] / nw / max(1, len(ks))), 'st': r2(100 * s4 / max(1, s4 + oh))}
        tot += u * retail[sku] / nw
    out['dollars'] = r2(tot); out['stores'] = n
    return out
SP = {'prev': store_period(*PERIOD['prev']), 'all': store_period(PERIOD['all'][0], T)}

def restocks(lo, hi):
    W, B, _ = reports(lo, hi); out = []
    for (sku, store), h in B.items():
        ws = [w for w in W if w in h]
        for i, w in enumerate(ws):
            if h[w]['on_hand'] != 0 or (i + 1 < len(ws) and h[ws[i + 1]]['on_hand'] == 0): continue
            j = next((k for k in range(i + 1, len(ws)) if (h[ws[k]]['received'] or 0) > 0), None)
            if j is None: continue
            end = min(j + 3, next((k for k in range(j, len(ws)) if h[ws[k]]['on_hand'] == 0), len(ws) - 1))  # the restock week and up to 3 after
            units = sum(h[ws[k]]['sold'] for k in range(j, end + 1))
            zw = 0
            for k in range(i, -1, -1):
                if h[ws[k]]['on_hand'] == 0: zw += 1
                else: break
            out.append({'store': store, 'sku': sku, 'item': desc[sku], 'zero_weeks': zw, 'received': h[ws[j]]['received'], 'weeks_after': end - j + 1,
                        'units': units, 'v': r2(units * retail[sku]), 'ev': [REP852.get((sku, ws[k])) or None for k in range(i, end + 1)]})
    out.sort(key=lambda x: -x['v'])
    return {'n': len(out), 'units': sum(x['units'] for x in out), 'v': r2(sum(x['v'] for x in out)), 'rows': out}
# Evidence for previous-quarter rows: the store activity report sent for that week.
for r in q("select d.reference, d.sent_at, a.sku, a.period_end from documents d join (select distinct sku, period_end, sent_at from store_activity) a on a.sent_at=d.sent_at where d.doc_type='852'"):
    REP852.setdefault((r['sku'], r['period_end']), [r['reference'], r['sent_at']])
AFTER = {'q': restocks(Q0, T), 'prev': restocks(*PERIOD['prev'])}
_rows = sorted(AFTER['q']['rows'] + AFTER['prev']['rows'], key=lambda x: -x['v'])
AFTER['all'] = {'n': len(_rows), 'units': sum(x['units'] for x in _rows), 'v': r2(sum(x['v'] for x in _rows)), 'rows': _rows}
for v in AFTER.values():
    for x in v['rows']: x['ev'] = [e for e in x['ev'] if e]

# Holiday peak (Northfield only): last year's holiday weeks from Northfield's store reports, against today's sales, stock and supply.
HW, HB, _ = reports('2025-11-01T00:00:00.000Z', '2026-01-05T00:00:00.000Z')
in_transit = {}
for o in q("""select o.po from orders o where o.supplier_id='ASHBY' and o.retailer_id='NORTHFIELD' and o.ship_to in ('DC2','DC4') and o.received_at>? and o.received_at<=?""", Q0, T):
    for l in OL.get(o['po'], []):
        k = (o['po'], l['line']); d = shp.get(k, 0) - rcv.get(k, 0)
        if d > 0: in_transit[l['sku']] = in_transit.get(l['sku'], 0) + d
UNIT = {'ASH-MUG-12': 12, 'ASH-BWL-4': 6, 'ASH-NAP-4': 24, 'ASH-TBC-1': 6, 'ASH-HNY-340': 12, 'ASH-TRL-09': 1}
HOL = []
for sku in SKUS:
    ks = [k for k in HB if k[0] == sku]
    hu = sum(x['sold'] for k in ks for x in HB[k].values()) / max(1, len(HW))
    now = next(i for i in items if i['sku'] == sku)['now']['units']
    oh = sum(R[k][L]['on_hand'] for k in R if k[0] == sku and L in R[k])
    ordered = sum(x['cases'] for x in outstanding if x['sku'] == sku) * UNIT[sku]
    HOL.append({'sku': sku, 'name': desc[sku], 'hol_u': round(hu), 'hol_v': r2(hu * retail[sku]), 'now_u': now, 'x': r2(hu / now) if now else None, 'oh': oh,
                'cover': r2(oh / hu) if hu else None, 'ordered': ordered, 'transit': in_transit.get(sku, 0) * UNIT[sku]})
HOL.sort(key=lambda x: x['cover'] if x['cover'] is not None else 99)
HOLX = {'weeks': len(HW), 'ev': ev852_of('2025-11-01T00:00:00.000Z', '2026-01-05T00:00:00.000Z'), 'rows': HOL}

# 3 December 2026 (owner: analytics on both sides): sales at retail and store items at zero stock for each reported week.
WK = [{'w': w, 'dollars': r2(sum(ros(s, w)['dollars'] for s in SKUS)), 'zero': sum(1 for k in R if w in R[k] and R[k][w]['on_hand'] == 0)} for w in weeks]
out_ = {'WK': WK, 'ev846': EV846, 'ev852': EV852L, 'T': T, 'L': L, 'P': P, 'weeks': weeks, 'low_days': LOW_DAYS, 'items': items, 'cats': cats, 'ROS': ROS, 'STOCK': STOCK, 'low': low, 'track': track,
        'DC': DC, 'OUTS': OUTS, 'refill': REFILL, 'r114': REF114, 's846': STOCK846, 'DCP': DCP, 'SP': SP, 'AFTER': AFTER, 'HOL': HOLX}
json.dump(out_, open(os.environ.get('OUT', 'ch3-data.json'), 'w'), separators=(',', ':'))
print('AFTER', {k: (v['n'], v['units'], v['v']) for k, v in AFTER.items()}, 'SP', {k: v['dollars'] for k, v in SP.items()}, 'DCP', {k: v['all']['fill'] for k, v in DCP.items()})
print('HOL', [(h['name'], h['hol_u'], h['now_u'], h['cover']) for h in HOL])
print(json.dumps({'ROS': ROS, 'low': [(x['store'], x['sku'], x['state'], x['dos'], x['zero_reports']) for x in low][:12], 'low_n': len(low), 'bands': bands,
                  'DC_all': DC['all'], 'DCs': DC['dcs'], 'OUTS': {k: v for k, v in OUTS.items() if k != 'rows'}, 'refill': [(r['type'], r['at']) for r in REFILL], 'r114': REF114, 'n846': len(STOCK846)}, indent=0)[:5000])
