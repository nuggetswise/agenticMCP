"""Chapter 3 · Keep shelves full (P9 rebuilt as merchandising analytics, 1 December 2026).
Computes every figure from build/tg.db at Wednesday 28 October 10:00 ET, after Store 114's refill was received.
The latest store activity report read at that moment is the week to 24 October; it is read against the week to 17 October.
OUT=path python3 scripts/chapters/ch3-gen.py"""
import sqlite3, json, os, statistics as st
c = sqlite3.connect(os.environ.get('TG_DB', 'build/tg.db')); c.row_factory = sqlite3.Row
q = lambda s, *a: [dict(r) for r in c.execute(s, a)]
T = '2026-10-28T14:00:00.000Z'
TARGET = 95.0          # in-stock target, % of store-item weeks (invented, alignment plan 1 December 2026)
SHELF_PCT = 0.25       # shelf gap: stock on hand, sales under 25% of the store's rate of sale
WOS_MAX = 12           # Ashby's rule: more than 12 weeks of supply is overstock
KEEP = 8               # Ashby's rule: a transfer leaves 8 weeks of supply at the sending store
CAT = {'ASH-MUG-12': 'Tableware', 'ASH-BWL-4': 'Tableware', 'ASH-NAP-4': 'Kitchen linens', 'ASH-TBC-1': 'Kitchen linens', 'ASH-HNY-340': 'Pantry', 'ASH-TRL-09': 'Footwear'}
NEW = ['ASH-BWL-4', 'ASH-TBC-1']
SKUS = list(CAT)
desc = {r['sku']: r['description'] for r in q("select sku, description from items")}
retail = {r['sku']: r['amount'] for r in q("select sku, amount from item_prices where price_list='Northfield retail'")}
assert set(retail) >= set(SKUS), retail
weeks = [r['period_end'] for r in q("select distinct period_end from store_activity where sent_at<=? order by period_end", T)]
L, P = weeks[-1], weeks[-2]
rows = q("select period_end w, sku, store, sold, on_hand, received from store_activity where sent_at<=? and sku in (%s)" % ','.join('?' * len(SKUS)), T, *SKUS)
R = {}
for r in rows: R.setdefault((r['sku'], r['store']), {})[r['w']] = r
r2 = lambda x: round(x, 2)

def rate(sku, store, before):
    """Units a week: the mean of up to 4 earlier reports that ended with stock and some sales."""
    h = R[(sku, store)]; ws = [w for w in weeks if w < before and w in h and h[w]['on_hand'] > 0 and h[w]['sold'] > 0][-4:]
    return st.mean(h[w]['sold'] for w in ws) if ws else None

def gap(sku, store, w):
    h = R[(sku, store)]; r = h.get(w)
    if not r: return None
    rt = rate(sku, store, w)
    if not rt: return None
    if r['on_hand'] == 0:
        # weeks at zero: consecutive reports ending at zero up to w
        n = 0
        for x in reversed([x for x in weeks if x <= w]):
            if x in h and h[x]['on_hand'] == 0: n += 1
            else: break
        days = 7.0 if r['sold'] == 0 else max(0.0, 7 * (1 - r['sold'] / rt))
        return {'cause': 'Supply', 'reports': n, 'rate': r2(rt), 'days': round(days, 1), 'units': round(rt / 7 * days, 1)}
    if r['sold'] < SHELF_PCT * rt:
        return {'cause': 'Shelf', 'reports': 1, 'rate': r2(rt), 'days': 7.0, 'units': round(rt - r['sold'], 1)}
    return None

# ---------- 1. Rate of sale ----------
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
    cats.append({'cat': cat, 'items': len(ss), 'units': sum(i['now']['units'] for i in ss), 'dollars': r2(d), 'prev': r2(dp), 'd_ps': r2(d / 40), 'chg': r2(100 * (d - dp) / dp) if dp else None})
tot_now = sum(i['now']['dollars'] for i in items); tot_prev = sum(i['prev']['dollars'] for i in items)
ROS = {'d_ps': r2(tot_now / 40), 'd_ps_prev': r2(tot_prev / 40), 'chg': r2(100 * (tot_now - tot_prev) / tot_prev), 'units': sum(i['now']['units'] for i in items)}

# ---------- 2. Availability and lost sales ----------
def instock(sku, w):
    rs = [R[k][w] for k in R if k[0] == sku and w in R[k]]
    return (sum(1 for x in rs if x['on_hand'] > 0), len(rs))
for i in items:
    a, n = instock(i['sku'], L); b, m = instock(i['sku'], P)
    i['instock'] = r2(100 * a / n); i['instock_prev'] = r2(100 * b / m) if m else None; i['ranged'] = n
for ct in cats:
    a = sum(instock(s, L)[0] for s in SKUS if CAT[s] == ct['cat']); n = sum(instock(s, L)[1] for s in SKUS if CAT[s] == ct['cat'])
    ct['instock'] = r2(100 * a / n)
a = sum(instock(s, L)[0] for s in SKUS); n = sum(instock(s, L)[1] for s in SKUS); ap = sum(instock(s, P)[0] for s in SKUS); np_ = sum(instock(s, P)[1] for s in SKUS)
AVAIL = {'instock': r2(100 * a / n), 'instock_prev': r2(100 * ap / np_), 'rows': n, 'zero': n - a, 'target': TARGET}
gaps = []
for (sku, store), h in R.items():
    g = gap(sku, store, L)
    if not g: continue
    cur, prv = h[L], h.get(P)
    gaps.append({'id': f'{store}-{sku}', 'store': store, 'sku': sku, 'item': desc[sku], 'cat': CAT[sku], **g, 'lost': r2(g['units'] * retail[sku]),
                 'now': [cur['sold'], cur['on_hand'], cur['received']], 'prev': [prv['sold'], prv['on_hand'], prv['received']] if prv else None,
                 'owner': 'Northfield replenishment' if g['cause'] == 'Supply' else 'Northfield store team'})
gaps.sort(key=lambda x: (-(x['reports'] > 1), -x['lost']))
LOST = {'total': r2(sum(g['lost'] for g in gaps)), 'supply': r2(sum(g['lost'] for g in gaps if g['cause'] == 'Supply')), 'shelf': r2(sum(g['lost'] for g in gaps if g['cause'] == 'Shelf')),
        'n': len(gaps), 'stores': len({g['store'] for g in gaps})}

# ---------- 3. Stock health ----------
health = []
for (sku, store), h in R.items():
    if L not in h: continue
    last4 = [h[w] for w in weeks[-4:] if w in h]
    sold4 = sum(x['sold'] for x in last4); oh = h[L]['on_hand']
    rt = st.mean(x['sold'] for x in last4) if last4 else 0
    stt = r2(100 * sold4 / (sold4 + oh)) if sold4 + oh else None
    wos = r2(oh / rt) if rt else None
    band = 'Empty' if oh == 0 else ('Below 40%' if stt < 40 else 'Above 80%' if stt > 80 else '40% to 80%')
    over = max(0, oh - WOS_MAX * rt) if wos and wos > WOS_MAX else 0
    health.append({'store': store, 'sku': sku, 'item': desc[sku], 'oh': oh, 'st': stt, 'wos': wos, 'band': band, 'rate': r2(rt),
                   'over_u': round(over), 'over_v': r2(over * retail[sku]), 'xfer': round(max(0, oh - KEEP * rt)) if over else 0})
bands = {b: sum(1 for x in health if x['band'] == b) for b in ['Below 40%', '40% to 80%', 'Above 80%', 'Empty']}
over = sorted([x for x in health if x['over_u']], key=lambda x: -x['over_v'])
# transfer candidates: each overstocked store-item to the stores of the same item that are empty or under 2 weeks of supply
for o in over:
    o['to'] = [x['store'] for x in sorted([x for x in health if x['sku'] == o['sku'] and (x['oh'] == 0 or (x['wos'] is not None and x['wos'] < 2))], key=lambda x: (x['oh'], x['wos'] or 0))][:3]
STOCK = {'bands': bands, 'over_v': r2(sum(o['over_v'] for o in over)), 'over_n': len(over), 'over': over,
         'by_item': [{'sku': s, 'name': desc[s], 'st': r2(100 * sum(sum(R[k][w]['sold'] for w in weeks[-4:] if w in R[k]) for k in R if k[0] == s) / max(1, sum(sum(R[k][w]['sold'] for w in weeks[-4:] if w in R[k]) + R[k][L]['on_hand'] for k in R if k[0] == s and L in R[k]))),
                      'wos': r2(sum(R[k][L]['on_hand'] for k in R if k[0] == s and L in R[k]) / max(1, ros(s, L)['units'])), 'oh': sum(R[k][L]['on_hand'] for k in R if k[0] == s and L in R[k]),
                      'oh_v': r2(retail[s] * sum(R[k][L]['on_hand'] for k in R if k[0] == s and L in R[k]))} for s in SKUS],
         'rows': sorted(health, key=lambda x: (x['wos'] is None, -(x['wos'] or 0)))}

# ---------- 4. New-item tracker ----------
track = []
for w in [x for x in weeks if x >= '2026-10-10']:
    row = {'w': w}
    for grp, ss in [('BWL', ['ASH-BWL-4']), ('TBC', ['ASH-TBC-1']), ('Tableware', ['ASH-MUG-12']), ('Kitchen linens', ['ASH-NAP-4'])]:
        rs = [R[k][w] for k in R if k[0] in ss and w in R[k]]
        selling = sum(1 for x in rs if x['sold'] > 0); u = sum(x['sold'] for x in rs)
        row[grp] = {'ranged': len(rs) // len(ss), 'selling': selling // len(ss), 'not': 40 - selling // len(ss), 'u_ps': r2(u / max(1, selling)), 'd_ps': r2(u * retail[ss[0]] / max(1, selling)),
                    'instock': r2(100 * sum(1 for x in rs if x['on_hand'] > 0) / len(rs)) if rs else None}
    track.append(row)

# ---------- Store 114's refill (NR-451208) and Ashby's stock ----------
docs = q("select doc_type, reference, sent_at, sender_id, receiver_id, body from documents where po='NR-451208' and sent_at<=? order by sent_at", T)
REFILL = []
for d in docs:
    b = json.loads(d['body'] or '{}')
    REFILL.append({'type': d['doc_type'], 'ref': d['reference'], 'at': d['sent_at'], 'from': d['sender_id'], 'to': d['receiver_id'],
                   'qty': sum(l.get('qty', 0) for l in b.get('lines', [])) if b.get('lines') else None, 'total': b.get('total')})
rec = q("select at, data from events where kind='rule.recommendation' and data like '%ASH-BWL-4%' and at<=?", T)
# Ashby's inventory advice (EDI 846) to Northfield: the latest per warehouse at T, quantity available (code 33), in cases.
last = {}
for d in q("select reference, sent_at, body from documents where doc_type='846' and sender_id='ASHBY' and receiver_id='NORTHFIELD' and sent_at<=? order by sent_at", T):
    b = json.loads(d['body']); wh = (b.get('parties', {}).get('WH') or {}).get('name')
    for it in b.get('items', []):
        av = [x['qty'] for x in it.get('readings', []) if x.get('code') == '33']
        if av: last[(wh, it['sku'])] = av[-1]
STOCK846 = [{'sku': s, 'qty': sum(v for (w, k), v in last.items() if k == s)} for s in SKUS if any(k == s for (w, k) in last)]
out = {'T': T, 'L': L, 'P': P, 'weeks': weeks, 'target': TARGET, 'items': items, 'cats': cats, 'ROS': ROS, 'AVAIL': AVAIL, 'gaps': gaps, 'LOST': LOST, 'STOCK': STOCK, 'track': track,
       'refill': REFILL, 'rec': [{'at': r['at'], **json.loads(r['data'])} for r in rec], 's846': STOCK846}
json.dump(out, open(os.environ.get('OUT', 'ch3-data.json'), 'w'))
print(json.dumps({'ROS': ROS, 'AVAIL': AVAIL, 'LOST': LOST, 'bands': bands, 'over': [(o['store'], o['sku'], o['wos'], o['over_v'], o['to']) for o in over],
                  'gaps': [(g['store'], g['sku'], g['cause'], g['reports'], g['lost']) for g in gaps], 'track': track, 'refill': REFILL, 'n846': len(STOCK846)}, indent=0)[:6000])
