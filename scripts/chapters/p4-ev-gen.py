"""Evidence for Marketplace to Wholesale (P4): the records behind each figure, read from build/tg.db.
Rows: [type, reference, ISO time, from, to]. The page filters rows to its business clock and side.
OUT=path python3 scripts/chapters/p4-ev-gen.py"""
import sqlite3, json, os
c = sqlite3.connect(os.environ.get('TG_DB', 'build/tg.db')); c.row_factory = sqlite3.Row
q = lambda s, *a: [dict(r) for r in c.execute(s, a)]
ev = lambda where, *a: [dict(e, d=json.loads(e['data'])) for e in q("select id, at, kind, data from events where " + where + " order by at", *a)]
NM = {'ASHBY': 'Ashby Supplier', 'NORTHFIELD': 'Northfield Retailer', 'MARKETPLACE': 'Northfield Marketplace platform'}
doc = lambda ref, t=None: [[t or d['doc_type'], d['reference'], d['sent_at'], NM.get(d['sender_id'], d['sender_id']), NM.get(d['receiver_id'], d['receiver_id'])] for d in q("select * from documents where reference=?", ref)]
inv = [['inv', 'Wholesale invitation', e['at'], 'Northfield Retailer', 'Ashby Supplier'] for e in ev("kind='programme.invited' and at<'2026-09-28'")]
acc = [['acc', 'Wholesale acceptance', e['at'], 'Ashby Supplier', 'Northfield Retailer'] for e in ev("kind='programme.accepted' and at<'2026-09-28'")]
sub = [['sub', e['d']['message'] + ' · ' + e['d']['sku'], e['at'], 'Ashby Supplier', 'Northfield Retailer'] for e in ev("kind='catalogue.item_submitted' and data like '%TGS-ASH-WHL-1%'")]
gs1 = [['gs1', 'GS1 check · ' + e['d']['sku'], e['at'], 'Trading Grid', 'Northfield Retailer'] for e in ev("kind='catalogue.item_conflict' and at<'2026-09-28'")]
dec = [['dec', e['d']['message'], e['at'], 'Northfield Retailer', 'Ashby Supplier'] for e in ev("kind='catalogue.decision' and data like '%TGS-ASH-WHL-1%'")]
appr = [['appr', e['d'].get('record', 'Wholesale approval'), e['at'], 'Northfield Retailer', 'Ashby Supplier'] for e in ev("kind='programme.approved' and at<'2026-09-28'")]
act = [['act', 'Wholesale activation', e['at'], 'Northfield Retailer', 'Ashby Supplier'] for e in ev("kind='programme.activated' and at<'2026-09-28'")]
erp = [['erp', 'Stock reading · ' + e['d']['sku'], e['at'], 'Supplier ERP', 'Trading Grid'] for e in ev("kind='erp.inventory_read' and at between '2026-09-28T11:00' and '2026-09-28T13:00'")]
pipe = [['stage', e['d']['supplier'] + ' · ' + e['d']['stage'], e['at'], 'Northfield supplier programme', 'Trading Grid'] for e in ev("kind='onboarding.stage'")]
out = {
  'inv': inv + acc,
  'sync': sub + gs1,
  'appr': appr + dec,
  'act': act,
  'po': doc('NR-449510') + doc('ACK-449510'),
  'stock': doc('IA-ASH-WH1-20260928') + doc('IA-MKT-20260928', 'mstock'),
  'erp': erp,
  'mkt': doc('MKT-20931', 'mord') + doc('ACK-MKT-20931', 'macc') + doc('ASN-MKT-20931', 'mtrk'),
  'pipe': pipe + [['stage', 'Ashby Supplier · Invitation', inv[0][2], 'Northfield supplier programme', 'Trading Grid']],
}
s = json.dumps(out, separators=(',', ':'))
open(os.environ.get('OUT', '/dev/stdout'), 'w').write(s)
