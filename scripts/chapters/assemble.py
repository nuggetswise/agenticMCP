"""Assemble a chapter page on the shared prototype shell: replace the data script (`const NAME = ...;`) and the logic
script that follows it. python3 assemble.py base.html NAME data.json logic.js out.html [asOf] [context]"""
import sys, re, os
base, name, data, logic, out = sys.argv[1:6]
s = open(base).read()
m = re.search(r'<script>\s*(?:const|window\.)' + name + r' = ', s) or re.search(r'<script>\s*const [A-Z0-9_]+ = \{', s)
ds = s.index('>', m.start()) + 1; de = s.index('</script>', ds)
pre = 'window.' if s[ds:ds+40].lstrip().startswith('window.') else 'const '
s = s[:ds] + pre + name + ' = ' + open(data).read().strip() + ';' + s[de:]
de = s.index('</script>', ds)
ls = s.index('<script>', de) + len('<script>'); le = s.index('</script>', ls)
s = s[:ls] + '\n' + open(logic).read() + '\n' + s[le:]
def swap(s, sid, body):
    i = s.index('<script id="%s">' % sid) + len('<script id="%s">' % sid); j = s.index('</script>', i)
    return s[:i] + body + s[j:]
if os.environ.get('AV_CONFIG'): s = swap(s, 'avc-config', os.environ['AV_CONFIG'])
if os.environ.get('AV_MOMENT'): s = swap(s, 'avc-moment', open(os.environ['AV_MOMENT']).read())
if os.environ.get('ALLUC'):
    k = s.rindex('<script>'); e = s.index('</script>', k); s = s[:k + 8] + open(os.environ['ALLUC']).read() + s[e:]
open(out, 'w').write(s)
print(out, len(s))
