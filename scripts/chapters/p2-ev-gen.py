"""Evidence for Programme readiness (P2): the records behind each figure, read from build/tg.db.
Rows: [type, reference, ISO time, from, to]. OUT=path python3 scripts/chapters/p2-ev-gen.py"""
import sqlite3, json, os
c = sqlite3.connect(os.environ.get('TG_DB', 'build/tg.db')); c.row_factory = sqlite3.Row
import re
clean = lambda t: re.sub(r'\s*\(Kinross.s [^)]*\)', '', t).replace('Kinross Groveport', 'the Groveport warehouse')
ev = lambda kind, extra='': [dict(dict(r), d=json.loads(r['data'])) for r in c.execute(
    "select id, at, kind, channel, data from events where kind=? and at between '2026-10-11' and '2026-10-16' " + extra + " order by at", (kind,))]
A, N, W = 'Ashby Supplier', 'Northfield Retailer', "Ashby's 3PL warehouse"
agreed = ev('programme.agreed')
out = {
  'inv': [['agree', 'Wholesale agreement', e['at'], A, N] for e in agreed],
  'setup': [['cls', e['d']['draft_from'], e['at'], 'Trading Grid', A] for e in agreed]
         + [['setup', 'Wholesale setup · 3 values entered', e['at'], A, 'Trading Grid'] for e in ev('programme.setup_entered')],
  'cat': [['upl', e['d']['file'], e['at'], A, N] for e in ev('catalogue.uploaded')]
       + [['corr', 'GTIN correction · ' + e['d']['sku'], e['at'], A, N] for e in ev('catalogue.corrected')],
  't3': [[e['channel'].split()[-1], 'Test · ' + clean(e['d']['test']), e['at'], A if e['channel'].endswith('940') else W, W if e['channel'].endswith('940') else A] for e in ev('programme.test', "and data like '%3PL tests%'")],
  'tn': [[e['channel'].split()[-1], 'Test · ' + clean(e['d']['test']), e['at'], N if e['channel'].endswith('850') else A, A if e['channel'].endswith('850') else N] for e in ev('programme.test', "and data like '%Northfield tests%'")],
  'sub': [['sub', 'Wholesale submission', e['at'], A, N] for e in ev('programme.submitted')],
  'appr': [['appr', 'Wholesale approval', e['at'], N, A] for e in ev('programme.approved')],
  'act': [['act', 'Wholesale activation', e['at'], N, A] for e in ev('programme.activated')],
}
open(os.environ.get('OUT', '/dev/stdout'), 'w').write(json.dumps(out, separators=(',', ':')))
