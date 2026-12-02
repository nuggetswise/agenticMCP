"""Chapter 4 · Get paid sooner (P27). Ashby's unpaid Northfield invoices at Wednesday 25 November 09:00 ET, each tested
clean or not by Trading Grid · Intelligence's invoice match: Northfield's receiving advice covers every invoiced order item in
full, and no application advice holds or rejects the invoice. Payment day and amount come from Northfield's later
remittances. Output matches the page's P27D shape: C clean, N not clean.
OUT=path python3 scripts/chapters/ch4-gen.py"""
import sqlite3, json, os, datetime as dt
c = sqlite3.connect(os.environ.get('TG_DB', 'build/tg.db')); c.row_factory = sqlite3.Row
q = lambda s, *a: [dict(r) for r in c.execute(s, a)]
T = '2026-11-25T14:00:00.000Z'
DAY0 = dt.date(2026, 11, 25)
d_ = lambda iso: dt.date.fromisoformat(iso[:10])
inv = q("""select i.invoice, i.po, i.sent_at, i.total, i.terms_days from invoices i join orders o on o.po=i.po
           where o.supplier_id='ASHBY' and o.retailer_id='NORTHFIELD' and i.sent_at<=? and i.replaces is null""", T)
# a corrected invoice resent under the same number replaces the rejected one; keep the latest accepted copy per number
byn = {}
for i in inv: byn[i['invoice']] = i
paid_by_T = {r['invoice'] for r in q("select invoice from remittance_items where paid_at<=?", T)}
replaced = {r['replaces'] for r in q("select replaces from invoices where replaces is not null and sent_at<=?", T)}
later = {}
for r in q("select invoice, paid_at, paid from remittance_items where paid_at>? order by paid_at", T): later.setdefault(r['invoice'], r)
lines = {}
for l in q("select invoice, po, line, qty from invoice_lines"): lines.setdefault(l['invoice'], []).append(l)
rcv = {}
for r in q("select po, line, sum(qty) qty, min(received_at) at from receipts where received_at<=? group by po, line", T): rcv[(r['po'], r['line'])] = r['qty']
rej = {}  # open application advice per invoice number at T
for r in q("""select i.reference inv, a.sent_at at, a.body ab from documents a join documents i on i.doc_id=a.answers_doc_id
              where a.doc_type='824' and i.doc_type='810' and i.sender_id='ASHBY' and a.sent_at<=?""", T):
    fix = q("select min(sent_at) at from documents where doc_type='810' and sender_id='ASHBY' and sent_at>? and reference in (?, ?) and sent_at<=?", r['at'], r['inv'], r['inv'] + 'C', T)
    if not (fix and fix[0]['at']): rej[r['inv']] = json.loads(r['ab'])
C, N = [], []
for n, i in byn.items():
    if n in paid_by_T or n in replaced: continue
    ls = lines.get(n, [])
    due = d_(i['sent_at']) + dt.timedelta(days=i['terms_days'] or 30)
    row = {'n': n.replace('INV-', ''), 'po': i['po'].replace('NR-', ''), 'v': round(i['total'], 2), 'it': len(ls), 'cs': sum(l['qty'] for l in ls),
           'dd': (due - DAY0).days, 'age': (DAY0 - d_(i['sent_at'])).days}
    why = None
    if n in rej: why = (rej[n].get('errors') or [{}])[0].get('cause') or 'Held by Northfield'
    else:
        got = [(l, rcv.get((l['po'], l['line']))) for l in ls]
        if any(g is None for _, g in got): why = 'No receiving advice yet'
        else:
            shorts = [(l, g) for l, g in got if g < l['qty']]
            if shorts:
                l, g = shorts[0]
                why = (f"Billed {l['qty']} cases on order item {l['line']}; Northfield received {g}" if len(ls) > 1 else f"Billed {l['qty']} cases; Northfield received {g}")
    if why: row['why'] = why; N.append(row)
    else:
        p = later.get(n)
        if p: row['pd'] = (d_(p['paid_at']) - DAY0).days; row['pv'] = round(p['paid'], 2)
        C.append(row)
# Evidence (plan, 2 December 2026): the documents behind each invoice's test, as Trading Grid carried them by T.
def ev(n, po):
    ds = q("""select doc_type t, reference r, sent_at a from documents where sent_at<=? and (
               (doc_type='810' and reference in (?, ?)) or (doc_type in ('861','824') and po=?)) order by sent_at""", T, n, n + 'C', po)
    return [[d['t'], d['r'], d['a']] for d in ds]
for r in C + N: r['ev'] = ev('INV-' + r['n'], 'NR-' + r['po'])
C.sort(key=lambda r: (r['n'] != '451208', -r['dd'], -r['v']))
N.sort(key=lambda r: r['dd'])
K = [{'kind': e['kind'], 'at': e['at'], **json.loads(e['data'])} for e in q("select kind, at, data from events where kind in ('financing.application','financing.decision') and at<=? order by at", T)]
# Period figures (2 December 2026): Northfield's days to pay Ashby's invoices, from invoice to remittance, by the quarter the
# payment fell in. Funding has no previous quarter: Ashby's Kanmon agreement starts 2 November.
PER = {'q': ('2026-09-27T04:00:00.000Z', T), 'prev': ('2026-03-29T04:00:00.000Z', '2026-06-28T04:00:00.000Z')}
sent = {}
for r in q("select i.invoice, min(i.sent_at) at from invoices i join orders o on o.po=i.po where o.supplier_id='ASHBY' and o.retailer_id='NORTHFIELD' group by i.invoice"): sent[r['invoice']] = r['at']
def dtp(lo, hi):
    ds = [(dt.datetime.fromisoformat(r['paid_at'][:19]) - dt.datetime.fromisoformat(sent[r['invoice']][:19])).days for r in q("select invoice, min(paid_at) paid_at from remittance_items where payee_id='ASHBY' and paid_at>? and paid_at<=? group by invoice", lo, hi) if r['invoice'] in sent]
    return {'n': len(ds), 'days': round(sum(ds) / len(ds), 1) if ds else None}
PERX = {k: dtp(*v) for k, v in PER.items()}
PERX['all'] = dtp(PER['prev'][0], T)
out = {'C': C, 'N': N, 'T': T, 'open': '451208', 'K': K, 'PER': PERX}
json.dump(out, open(os.environ.get('OUT', 'ch4-data.json'), 'w'))
print(len(C), len(N), round(sum(r['v'] for r in C), 2), [r for r in C if r['n'] == '451208'], N[:8], sum(1 for r in C if 'pd' not in r))
