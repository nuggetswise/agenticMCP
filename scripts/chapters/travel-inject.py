"""Adds or replaces the travel block (travel.css, the page's travel-config.json entry, travel.js) at the end of a built
prototype page. Idempotent: run again after any change to those files. Usage: python3 travel-inject.py page.html <id>"""
import json, re, sys, pathlib
here = pathlib.Path(__file__).parent
page, pid = sys.argv[1], sys.argv[2]
s = open(page, encoding='utf-8').read()
cfg = json.loads((here / 'travel-config.json').read_text())[pid]
css = (here / 'travel.css').read_text()
js = (here / 'travel.js').read_text()
block = ('<style id="tg-travel-css">' + css + '</style>\n<script id="tg-travel">window.TG_TRAVEL_CFG = '
         + json.dumps(cfg, ensure_ascii=False) + ';\n' + js + '</script>\n')
s = re.sub(r'<style id="tg-travel-css">.*?</style>\n<script id="tg-travel">.*?</script>\n', '', s, flags=re.S)
i = s.rfind('</body>')
s = s[:i] + block + s[i:] if i >= 0 else s + block
open(page, 'w', encoding='utf-8').write(s)
print(page, 'travel block', len(block), 'bytes')
