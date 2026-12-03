/* One fold per use case (owner decision, 2 December 2026): #uc-<id> and #present open a full-screen slide that holds the
   whole use case at 1440x860; arrows step through the story, Escape returns to the page with that card open. */
(function(){
"use strict";
const C=JSON.parse(document.getElementById('content').textContent);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const AREA=Object.fromEntries(C.areas.map(a=>[a.key,a]));
const ORDER=C.areas.flatMap(a=>C.cards.filter(c=>c.area===a.key));
const SIDE={ret:'Retailer',sup:'Supplier'};
const KIND={gap:'Today',rule:'',per:'',res:''};
const el=document.createElement('div');el.id='slide';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.hidden=true;document.body.appendChild(el);
let cur=-1,back=null;
/* Full screen only where the browser allows it (the hosted page); claude.ai's frame refuses it, so the control stays hidden there */
const FS=!!(document.fullscreenEnabled&&el.requestFullscreen);
document.addEventListener('fullscreenchange',()=>{if(cur>=0)render(cur);});
const PHONE=()=>matchMedia('(max-width:600px)').matches;
function split(why){const m=String(why||'').split(/\s*Source:\s*/);return [m[0],m[1]||''];}
function render(i){const c=ORDER[i],a=AREA[c.area],w=split(c.why),sup=c.found.supporting&&c.found.supporting!=='None';
 el.setAttribute('aria-label',c.title);
 el.innerHTML='<div class="sl">'+
  '<header class="slh"><div><p class="sle">'+esc(a.name)+(c.note?' · '+esc(c.note):'')+'</p><p class="slq">'+esc(a.question)+'</p></div>'+
  '<div class="slc"><span>'+(i+1)+' of '+ORDER.length+'</span>'+(FS?'<button class="slb" type="button" data-sl="fs">'+(document.fullscreenElement?'Exit full screen':'Full screen')+'</button>':'')+'<button class="slb" type="button" data-sl="close">Close</button></div></header>'+
  '<div class="slm"><section class="sll"><h2>'+esc(c.title)+'</h2><p class="slp">'+esc(c.problem)+'</p>'+
   '<div class="slw"><span class="slk">Why it matters</span><p>'+esc(w[0])+'</p>'+(w[1]?'<p class="sls">Source: '+esc(w[1])+'</p>':'')+'</div>'+
   '<div class="slr"><span class="slk">With Trading Grid</span><p>'+esc(c.result)+'</p></div>'+(c.scope?'<p class="slsc">'+esc(c.scope)+'</p>':'')+'</section>'+
  '<button class="sldt" type="button" data-sl="det" aria-expanded="false" aria-controls="sld">Details</button><div class="sld" id="sld"><section class="slx"><div class="slf"><div'+(sup?'':' class="wide"')+'><span class="slk">Primary foundation</span><b>'+esc(c.found.primary)+'</b></div>'+(sup?'<div><span class="slk">Supporting</span><b>'+esc(c.found.supporting)+'</b></div>':'')+'<div class="wide"><span class="slk">Retail increment</span><p>'+esc(c.found.increment)+'</p></div></div>'+
   '<div class="sla"><span class="slk">Ask Aviator</span>'+c.questions.slice(0,2).map(q=>'<p>'+esc(q)+'</p>').join('')+'</div>'+
   (c.lines||[]).map(l=>'<p class="slv">'+esc(l)+'</p>').join('')+(c.checks?'<p class="slv"><b>Checks</b> '+esc(c.checks)+'</p>':'')+'<p class="slv">'+esc(c.views||('Views for '+c.side.map(s=>SIDE[s]).join(' and ')))+'</p></section>'+
  '<ol class="slflow">'+c.viz.map(v=>'<li class="k-'+v[2]+'"><span>'+esc(v[0])+'</span>'+esc(v[1])+'</li>').join('')+'</ol></div></div>'+
  (c.inproto?'<p class="slip"><b>In the prototype</b> '+esc(c.inproto)+'</p>':'')+'<footer class="slt"><button class="slb" type="button" data-sl="prev"'+(i?'':' disabled')+'>Previous</button>'+
   (c.url?'<a class="slo" href="'+esc(c.url)+'">Open prototype</a>':'<span class="slo off">Works on every prototype</span>')+
   '<button class="slb" type="button" data-sl="next"'+(i<ORDER.length-1?'':' disabled')+'>Next</button></footer></div>';}
function open(i,push){if(i<0||i>=ORDER.length)return;if(cur<0)back=document.activeElement;cur=i;el.classList.remove('sldopen');render(i);el.hidden=false;document.documentElement.classList.add('sl-on');
 const h='#uc-'+ORDER[i].id;if(location.hash!==h)history.replaceState(null,'',h);const f=el.querySelector('.slo:not(.off), .slb[data-sl=next]');if(f)f.focus({preventScroll:true});}
function close(){if(cur<0)return;if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});const id=ORDER[cur].id;cur=-1;el.hidden=true;document.documentElement.classList.remove('sl-on');document.body.classList.remove('presenting');
 history.replaceState(null,'',location.pathname+location.search);const card=document.getElementById('uc-'+id);
 if(card){card.hidden=false;card.classList.add('open');const b=card.querySelector('.uh');if(b){b.setAttribute('aria-expanded','true');card.scrollIntoView({block:'start'});b.focus({preventScroll:true});}}}
function route(){const h=location.hash.slice(1);if(h==='present'){open(0);return true;}
 if(h.startsWith('uc-')){const i=ORDER.findIndex(c=>'uc-'+c.id===h);if(i>=0){open(i);return true;}}if(cur>=0&&!h)close();return false;}
el.addEventListener('click',e=>{const b=e.target.closest('[data-sl]');if(!b)return;const k=b.dataset.sl;if(k==='close')close();else if(k==='prev')open(cur-1);else if(k==='next')open(cur+1);else if(k==='det'){const on=el.classList.toggle('sldopen');b.setAttribute('aria-expanded',String(on));}else if(k==='fs'){if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else el.requestFullscreen().catch(()=>{});}});
document.addEventListener('keydown',e=>{if(cur<0)return;
 if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();return;}
 if(['ArrowRight','PageDown',' '].includes(e.key)&&!e.target.closest('a,button')||e.key==='ArrowRight'||e.key==='PageDown'){e.preventDefault();e.stopImmediatePropagation();open(Math.min(ORDER.length-1,cur+1));return;}
 if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();e.stopImmediatePropagation();open(Math.max(0,cur-1));}
 if(e.key==='Tab'){const f=[...el.querySelectorAll('a,button:not([disabled])')];if(!f.length)return;const a=f[0],z=f[f.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus();}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus();}}},true);
window.addEventListener('hashchange',e=>{route();},true);
/* Present buttons and the card's own control open the slide */
document.addEventListener('click',e=>{const a=e.target.closest('a[href="#present"]');if(a){e.preventDefault();e.stopImmediatePropagation();open(0);}},true);
document.querySelectorAll('.uc').forEach(u=>{const id=u.id.slice(3);const i=ORDER.findIndex(c=>c.id===id);if(i<0)return;
 const b=document.createElement('button');b.type='button';b.className='uslide';b.textContent='Present';b.addEventListener('click',()=>open(i));
 const o=u.querySelector('.uo');(o||u.querySelector('.uh')).insertAdjacentElement('afterend',b);});
/* Phone: the filters collapse behind one Filter button */
(function(){const bar=document.querySelector('.bar');if(!bar)return;const w=bar.querySelector('.wrap');
 const t=document.createElement('button');t.type='button';t.className='fbtn';t.textContent='Filter';t.setAttribute('aria-expanded','false');t.setAttribute('aria-controls','fpanel');
 w.id='fpanel';bar.insertBefore(t,w);t.addEventListener('click',()=>{const on=bar.classList.toggle('fopen');t.setAttribute('aria-expanded',String(on));});})();
window.TGSLIDE={route,open,close};
route();
})();
