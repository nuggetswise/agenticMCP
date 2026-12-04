"""Adds or replaces the overview travel block (travel-overview.css, the runs, travel-overview.js) at the end of the built
Intelligence overview, and points the Trading view card at the scorecard. Idempotent. Usage: python3 travel-overview-inject.py page.html"""
import json, re, sys, pathlib
here = pathlib.Path(__file__).parent
page = sys.argv[1]
s = open(page, encoding='utf-8').read()
cfg = json.loads((here / 'travel-config.json').read_text())
names = {r: (pid, d) for pid, c in cfg.items() for r, d in c['runs'].items()}
role = lambda pid, side: 'ret' if cfg[pid]['roles'].get(side) == 'retailer' else 'sup'
runs = {
  'see-the-relationship': ['suppliers-below-target', 'score-by-retailer'],
  'inbound-order-risk': ['orders-at-risk'],
  'keep-shelves-full': ['stores-at-zero-stock', 'what-to-ship-first'],
  'get-paid-sooner': ['invoices-to-finance', 'invoices-not-eligible'],
}
ov = {'runs': {card: [[r, names[r][1]['name'], role(names[r][0], names[r][1]['side'])] for r in rs] for card, rs in runs.items()},
      'scorecardHash': ['supplier-scorecard', 'retailer-scorecard']}
# The Trading view card opens the scorecard tab: its moment of truth is on time, in full and fill (owner, 4 December 2026).
old_url = '"id": "see-the-relationship", "area": "c2", "title": "Trading view", "side": ["ret", "sup"], "url": "https://tg-retail-demo-mcp.onrender.com/p/p22"'
new_url = old_url[:-1] + '#supplier-scorecard"'
if old_url in s: s = s.replace(old_url, new_url)
assert new_url in s, 'Trading view card url not found'
old_ip = '"inproto": "The retailer’s open orders by stage, with what falls due this week and the suppliers holding the most open value."'
new_ip = '"inproto": "Suppliers against the retailer’s on-time, in-full target, with a watchlist of those below it; the supplier sees its own rate by retailer."'
if old_ip in s: s = s.replace(old_ip, new_ip)
assert new_ip in s, 'Trading view in-the-prototype line not found'
block = ('<style id="tg-travel-ov-css">' + (here / 'travel-overview.css').read_text() + '</style>\n<script id="tg-travel-ov">window.TG_TRAVEL_OV = '
         + json.dumps(ov, ensure_ascii=False) + ';\n' + (here / 'travel-overview.js').read_text() + '</script>\n')
s = re.sub(r'<style id="tg-travel-ov-css">.*?</style>\n<script id="tg-travel-ov">.*?</script>\n', '', s, flags=re.S)
i = s.rfind('</body>')
s = s[:i] + block + s[i:] if i >= 0 else s + block
open(page, 'w', encoding='utf-8').write(s)
print(page, 'overview travel block', len(block), 'bytes')
