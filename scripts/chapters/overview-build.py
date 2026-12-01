"""Overview rebuild for the five-chapter story (continuation prompt, 1 December 2026).
Reads the published overview (base), merges overview-content.json into its content JSON, replaces the hero with the
story film and the Built on strip, sets the Product filter, and writes the page.
python3 overview-build.py base.html stills.json out.html"""
import sys, json, html, re, os
base, stills, out = sys.argv[1:4]
here = os.path.dirname(os.path.abspath(__file__))
s = open(base).read()
N = json.load(open(os.path.join(here, 'overview-content.json')))
ST = json.load(open(stills))
i = s.index('id="content"'); i = s.index('>', i) + 1; j = s.index('</script>', i)
C = json.loads(s[i:j])
for k in ['title', 'hero', 'areas', 'cards', 'usecases', 'close', 'footer', 'nav']: C[k] = N[k]
C['builton'] = N['builton']
for l in C.get('programmes', {}).get('links', []):
    l[1] = {'marketplace': 'marketplace-to-wholesale'}.get(l[1], l[1]); l[2] = l[2].replace('both test routes pass', 'its 3PL tests pass')
C['programmes']['links'] = [l for l in C['programmes']['links'] if l[1] in {c['id'] for c in N['cards']}][::-1]
C['next'] = N['next']; C['film'] = N['film']
s = s[:i] + json.dumps(C, ensure_ascii=False).replace('</', '<\\/') + s[j:]
e = html.escape
H = N['hero']
film = N['film']
scenes = ''.join(f'<li class="fs" data-i="{k}"><a href="#uc-{x["card"]}" class="fsl"><img src="{ST[x["still"]]}" alt="{e(x["chapter"])}: {e(x["title"])}, first screen of the prototype"><span class="fcap"><b>{e(x["chapter"])} · {e(x["title"])}</b><span>{e(x["money"])}</span></span></a></li>' for k, x in enumerate(film['scenes']))
hero = f'''<header class="hero" data-step><div class="wrap hgrid"><div><p class="eyebrow">{e(H["eyebrow"])}</p><h1>{e(H["title"])}</h1><p class="lead">{e(H["lead"])}</p>
<div class="ctas"><a class="btn" href="{H["buttons"][0][1]}">{e(H["buttons"][0][0])}</a><a class="btn sec" href="{H["buttons"][1][1]}">{e(H["buttons"][1][0])}</a></div><span class="tag">{e(H["tag"])}</span>
<p class="bo"><span class="bol">{e(N["builton"]["label"])}</span>{" · ".join(e(x) for x in N["builton"]["items"])}</p></div>
<figure class="film" id="film" aria-label="{e(film["label"])}"><div class="fstage"><ol class="fscenes">{scenes}</ol>
<div class="flane" aria-hidden="true"><span class="fp a">Ashby Supplier</span><span class="fp t">Trading Grid</span><span class="fp n">Northfield Retailer</span><i class="fline"></i><b class="fdoc" id="fdoc"></b></div></div>
<figcaption class="fctl"><button type="button" class="fb" id="fprev" aria-label="Previous chapter">&#8249;</button><button type="button" class="fb fplay" id="fplay" aria-pressed="false">Play</button><button type="button" class="fb" id="fnext" aria-label="Next chapter">&#8250;</button>
<span class="fdots" role="tablist" aria-label="Chapters">{"".join(f'<button type="button" role="tab" class="fdot" data-i="{k}" aria-label="{e(x["chapter"])}"></button>' for k, x in enumerate(film["scenes"]))}</span><span class="fnow" id="fnow" aria-live="polite"></span></figcaption></figure></div></header>'''
a = s.index('<header class="hero"'); b = s.index('</header>', a) + len('</header>')
s = s[:a] + hero + s[b:]
css = '''
/* story film: one scene per chapter, a real still of its first screen, the bowl set's document crossing the lane once per scene */
.bo{margin:var(--space-6) 0 0;font-size:14px;color:var(--text-muted)}.bol{font-weight:600;color:var(--text-heading);margin-right:var(--space-2)}
.film{margin:0}.fstage{position:relative;border:1px solid var(--border-default);border-radius:var(--radius-lg);background:var(--surface-card);box-shadow:var(--shadow-md);overflow:hidden}
.fscenes{list-style:none;margin:0;padding:0;position:relative;aspect-ratio:1080/645}.fs{position:absolute;inset:0;opacity:0;transition:opacity 500ms var(--ease)}.fs.on{opacity:1;z-index:1}
.fsl{display:block;height:100%;color:inherit;text-decoration:none}.fs img{width:100%;height:100%;object-fit:cover;object-position:top left;display:block}
.fcap{position:absolute;left:var(--space-3);right:var(--space-3);bottom:var(--space-3);background:var(--surface-card);border-radius:var(--radius-md);padding:var(--space-2) var(--space-3);box-shadow:var(--shadow-sm);display:flex;flex-direction:column;gap:2px;font-size:13px;color:var(--text-body)}.fcap b{color:var(--text-heading);font-size:15px}
.flane{position:relative;height:56px;border-top:1px solid var(--border-default);background:var(--surface-subtle)}.fp{position:absolute;top:8px;font-size:12px;font-weight:600;color:var(--text-heading)}.fp.a{left:var(--space-3)}.fp.t{left:50%;transform:translateX(-50%)}.fp.n{right:var(--space-3)}
.fline{position:absolute;left:var(--space-3);right:var(--space-3);top:36px;height:2px;background:var(--border-strong)}
.fdoc{position:absolute;top:26px;left:var(--space-3);font-size:12px;font-weight:600;background:var(--ot-blue-500);color:#fff;border-radius:var(--radius-pill);padding:2px 10px;white-space:nowrap;transform:translateX(0);opacity:0}
.fdoc.go{opacity:1;transition:left 2400ms var(--ease),opacity 300ms var(--ease)}
.fctl{display:flex;align-items:center;gap:var(--space-2);margin-top:var(--space-3)}.fb{min-width:44px;height:36px;border:1px solid var(--border-default);background:var(--surface-card);border-radius:var(--radius-pill);font:inherit;font-size:14px;color:var(--text-heading);cursor:pointer}.fplay{padding:0 var(--space-4)}
.fdots{display:flex;gap:6px;margin-left:var(--space-2)}.fdot{width:28px;height:6px;border:0;border-radius:var(--radius-pill);background:var(--border-strong);cursor:pointer;padding:0}.fdot[aria-selected="true"]{background:var(--ot-blue-500)}
.fnow{font-size:13px;color:var(--text-muted);margin-left:auto}
@media (prefers-reduced-motion:reduce){.fscenes{aspect-ratio:auto;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px}.fs{position:relative;opacity:1}.flane,.fctl{display:none}}
@media print{.fscenes{aspect-ratio:auto;display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.fs{position:relative;opacity:1}.flane,.fctl{display:none}}
'''
k = s.index('</style>'); s = s[:k] + css + s[k:]
js = r'''
/* story film: about 75 seconds, 15 per chapter; plays once when started, then holds the last scene; reduced motion shows every still */
(function(){const F=document.getElementById('film');if(!F)return;const S=JSON.parse(document.getElementById('content').textContent).film.scenes;
 const sc=[...F.querySelectorAll('.fs')],dots=[...F.querySelectorAll('.fdot')],doc=document.getElementById('fdoc'),play=document.getElementById('fplay'),now=document.getElementById('fnow');
 const RM=window.matchMedia('(prefers-reduced-motion: reduce)').matches;let i=0,t=null,on=false;const DUR=15000;
 function show(n,anim){i=(n+S.length)%S.length;sc.forEach((x,k)=>x.classList.toggle('on',k===i));dots.forEach((d,k)=>d.setAttribute('aria-selected',String(k===i)));
  const x=S[i];now.textContent=x.chapter+' of 5 · '+x.title;doc.textContent=x.doc;doc.classList.remove('go');
  const L=F.querySelector('.flane'),w=L.clientWidth-doc.offsetWidth-24,A=x.from==='Ashby';doc.style.left=(A?12:12+w)+'px';
  if(anim&&!RM){void doc.offsetWidth;doc.classList.add('go');requestAnimationFrame(()=>{doc.style.left=(A?12+w:12)+'px';});}else{doc.style.opacity='1';doc.style.left=(A?12+w:12)+'px';}}
 function stop(){on=false;clearTimeout(t);play.textContent='Play';play.setAttribute('aria-pressed','false');}
 function tick(){if(!on)return;if(i===S.length-1){stop();return;}show(i+1,true);t=setTimeout(tick,DUR);}
 play.addEventListener('click',()=>{if(on){stop();return;}on=true;play.textContent='Pause';play.setAttribute('aria-pressed','true');if(i===S.length-1)show(0,true);else show(i,true);t=setTimeout(tick,DUR);});
 document.getElementById('fprev').addEventListener('click',()=>{stop();show(i-1,true);});document.getElementById('fnext').addEventListener('click',()=>{stop();show(i+1,true);});
 dots.forEach((d,k)=>d.addEventListener('click',()=>{stop();show(k,true);}));
 F.addEventListener('keydown',e=>{if(e.key==='ArrowRight'&&e.target.closest('.fctl')){e.stopPropagation();stop();show(i+1,true);}if(e.key==='ArrowLeft'&&e.target.closest('.fctl')){e.stopPropagation();stop();show(i-1,true);}});
 show(0,false);
})();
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
open(out, 'w').write(s)
print(out, len(s))
