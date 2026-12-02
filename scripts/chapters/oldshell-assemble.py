"""Assemble an older-shell page (P2, P4): the app script becomes its evidence data, the shared evidence-tips.js and the
page's app source. python3 oldshell-assemble.py base.html ID evidence.json app.js out.html"""
import sys
base, pid, data, app, out = sys.argv[1:6]
s = open(base).read()
tag = '<script id="%s-app">' % pid
i = s.index(tag) + len(tag); j = s.index('</script>', i)
here = __file__.rsplit('/', 1)[0]
body = ('\nwindow.%sEV = %s;\nwindow.E = window.E || {};\n' % (pid.upper(), open(data).read().strip())
        + open(here + '/evidence-tips.js').read() + '\n' + open(app).read())
assert '</script' not in body
s = s[:i] + body + s[j:]
open(out, 'w').write(s); print(out, len(s))
