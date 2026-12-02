"""Overview rebuild for the five-chapter story (continuation prompt, 1 December 2026).
Reads the published overview (base), merges overview-content.json into its content JSON, rewrites the
hero text and the Built on strip, sets the Product filter, and writes the page. No film (removed 1 December).
python3 overview-build.py base.html out.html"""
import sys, json, html, re, os
base, out = sys.argv[1:3]
here = os.path.dirname(os.path.abspath(__file__))
s = open(base).read()
N = json.load(open(os.path.join(here, 'overview-content.json')))
i = s.index('id="content"'); i = s.index('>', i) + 1; j = s.index('</script>', i)
C = json.loads(s[i:j])
for k in ['title', 'hero', 'areas', 'cards', 'usecases', 'close', 'footer', 'nav']: C[k] = N[k]
C['builton'] = N['builton']
for l in C.get('programmes', {}).get('links', []):
    l[1] = {'marketplace': 'marketplace-to-wholesale'}.get(l[1], l[1]); l[2] = {'marketplace-to-wholesale': 'A supplier selling on the retailer’s marketplace is invited to Wholesale. Its catalogue is checked against GS1 on arrival, before the first Wholesale order.', 'programme-readiness': 'A supplier already on Drop-ship gets ready for Wholesale. Its setup is reused, its catalogue is uploaded and checked, its 3PL tests pass, and the retailer approves on one record.'}.get(l[1], l[2])
C['programmes']['links'] = [l for l in C['programmes']['links'] if l[1] in {c['id'] for c in N['cards']}][::-1]
C['next'] = N['next']; C.pop('film', None)
s = s[:i] + json.dumps(C, ensure_ascii=False).replace('</', '<\\/') + s[j:]
e = html.escape
H = N['hero']
hero_re = re.compile(r'(<header class="hero"[\s\S]*?<h1>)[\s\S]*?(</h1><p class="lead">)[\s\S]*?(</p>)')
s = hero_re.sub(lambda m: m.group(1) + e(H["title"]) + m.group(2) + e(H["lead"]) + m.group(3), s, count=1)
s = s.replace('<a class="btn" href="#use-cases">View use cases</a>', '<a class="btn" href="#use-cases">' + e(H["buttons"][0][0]) + '</a>', 1)
k = s.index('<span class="tag">', s.index('<header class="hero"')); k = s.index('</span>', k) + len('</span>')
s = s[:k] + '<p class="bo"><span class="bol">' + e(N["builton"]["label"]) + '</span>' + " · ".join(e(x) for x in N["builton"]["items"]) + '</p>' + s[k:]
css = '''\n.bo{margin:var(--space-6) 0 0;font-size:14px;color:var(--text-muted)}.bol{font-weight:600;color:var(--text-heading);margin-right:var(--space-2)}\n'''
k = s.index('</style>'); s = s[:k] + css + s[k:]
js = r'''
/* Next ideas line, under the chapters */
(function(){const C=JSON.parse(document.getElementById('content').textContent);const g=document.getElementById('groups');if(!g||!C.next)return;g.insertAdjacentHTML('beforeend','<p class="lineb" style="margin-top:var(--space-8)"><b>'+C.next.label+'</b> · '+C.next.text.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c])+'</p>');})();
'''
k = s.rindex('</body>'); s = s[:k] + '<script>' + js + '</script>\n' + s[k:]
# Product filter: All, Catalogue, Data Platform, Intelligence, Platform
s = s.replace("[['all','All'],['Trading Grid Intelligence','Intelligence'],['Trading Grid Catalogue','Catalogue'],['Data Platform','Data Platform']]",
              "[['all','All'],['Trading Grid Catalogue','Catalogue'],['Data Platform','Data Platform'],['Trading Grid Intelligence','Intelligence'],['Trading Grid Platform','Platform']]")
assert "['Trading Grid Platform','Platform']" in s
s = re.sub(r'<title>[^<]*</title>', '<title>' + e(N['title']) + '</title>', s, count=1)
# headings that the base page writes in HTML
s = s.replace('<h2>Where trade loses money, and how it comes back</h2>', '<h2>' + e(N['usecases']['title']) + '</h2>')
s = s.replace('<p class="eyebrow">Use cases</p>', '<p class="eyebrow">' + e(N['usecases']['eyebrow']) + '</p>', 1)
s = s.replace('<h2>Start with the problem that costs you most</h2><a class="btn" href="#use-cases">Choose a use case</a>', '<h2>' + e(N['close']['title']) + '</h2><a class="btn" href="#use-cases">' + e(N['close']['button'][0]) + '</a>')

# One fold per use case (2 December 2026): slide view, Present, no Insights in the filter, Aviator card without a link
s = s.replace("(c.links?'':'<a class=\"uo\"", "(c.links||!c.url?'':'<a class=\"uo\"", 1)
s = s.replace("[['all','All'],['Trading Grid Catalogue','Catalogue'],['Trading Grid Insights','Insights'],['Data Platform','Data Platform'],['Trading Grid Intelligence','Intelligence'],['Trading Grid Platform','Platform']]",
              "[['all','All'],['Trading Grid Catalogue','Catalogue'],['Data Platform','Data Platform'],['Trading Grid Intelligence','Intelligence'],['Supplier Hub','Supplier Hub'],['Partner','Partner'],['Trading Grid Platform','Platform']]")
assert "['Supplier Hub','Supplier Hub']" in s, 'filter'
s = s.replace("if(h==='present'){startPresent();return;}", "if(h==='present'||h.startsWith('uc-')){return;}", 1)
k = s.index('</style>'); s = s[:k] + open(os.path.join(here, 'overview-slides.css')).read() + s[k:]
k = s.rindex('</body>'); s = s[:k] + '<script>' + open(os.path.join(here, 'overview-slides.js')).read() + '</script>\n' + s[k:]
open(out, 'w').write(s)
print(out, len(s))
