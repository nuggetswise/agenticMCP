import re
import sqlite3, json, datetime as dt
c=sqlite3.connect('' + __import__('os').environ.get('TG_DB','build/tg.db') + ''); c.row_factory=sqlite3.Row
q=lambda s,*a:[dict(r) for r in c.execute(s,a)]
T='2026-10-26T12:07:00.000Z'            # Monday 26 October 08:07 ET, the store report's moment
PER={'q':('2026-09-27T04:00:00.000Z',T),'prev':('2026-03-29T04:00:00.000Z','2026-06-28T04:00:00.000Z'),'all':('2026-01-01T00:00:00.000Z',T)}
names={r['id']:r['name'] for r in q("select id,name from parties")}
orders=q("select * from orders where received_at<=? and retailer_id='NORTHFIELD' and stream!='marketplace'",T)
po_set={o['po'] for o in orders}
def first(sql,*a):
    r=q(sql,*a); return r[0] if r else None
lines={}; 
for l in q("select po,line,sku,qty_ordered,price from order_lines"): lines.setdefault(l['po'],[]).append(l)
ack={r['po']:r for r in q("select o.po, sum(min(coalesce(l.qty_accepted,l.qty_ordered),l.qty_ordered)*l.price) acc, sum(l.qty_ordered*l.price) ord from order_lines l join orders o on o.po=l.po group by o.po")}
docs={}
for d in q("select doc_type, po, sent_at from documents where sent_at<=? and doc_type in ('855','856','861','810','820') and po is not null",T):
    docs.setdefault(d['po'],{}).setdefault(d['doc_type'],d['sent_at'])
ship={}
for s in q("select po, min(shipped_at) sh, min(sent_at) st from shipments where sent_at<=? group by po",T): ship[s['po']]=s
rcv={}
for r in q("select po, min(received_at) at, sum(qty) qty, sum(short) short from receipts where received_at<=? group by po",T): rcv[r['po']]=r
inv={}
for i in q("select po, invoice, sent_at, total, terms_days from invoices where sent_at<=? and replaces is null",T): inv.setdefault(i['po'],i)
paid={}
for p in q("select po, sum(paid) paid, sum(invoice_amount) amt, min(paid_at) at from remittance_items where paid_at<=? group by po",T): paid[p['po']]=p
def stage(po):
    if po in paid: return 'Paid'
    if po in inv: return 'Invoiced'
    if po in rcv: return 'Received'
    if po in ship: return 'Shipped'
    if po in ack and po in docs and '855' in docs[po]: return 'Acknowledged'
    return 'Ordered'
STG=['Ordered','Acknowledged','Shipped','Received','Invoiced']
open_=[]
for o in orders:
    s=stage(o['po'])
    if s!='Paid': open_.append({**o,'stage':s})
def money(x): return round(x or 0,2)
stages=[{'s':s,'n':sum(1 for o in open_ if o['stage']==s),'v':money(sum(o['order_value'] for o in open_ if o['stage']==s))} for s in STG]
unfilled=money(sum(ack[o['po']]['ord']-ack[o['po']]['acc'] for o in open_ if o['stage']=='Acknowledged' and o['po'] in ack))
tday=dt.datetime(2026,10,26); wk_end=tday+dt.timedelta(days=6-((tday.weekday()+1)%7))
due=[]
for o in open_:
    if o['stage']=='Invoiced':
        i=inv[o['po']]; d=dt.datetime.fromisoformat(i['sent_at'][:10])+dt.timedelta(days=i['terms_days'] or 30)
        if tday<=d<=wk_end: due.append({'po':o['po'],'sup':names[o['supplier_id']],'v':money(i['total']),'due':d.strftime('%a')})
intransit=[o for o in open_ if o['stage']=='Shipped']
# on time in full, per supplier, over a period (receipts in period)
def otif(lo,hi,sup=None):
    rows=q("select o.po,o.supplier_id,o.requested_delivery req,min(r.received_at) at,sum(r.qty) rq,sum(r.short) sh from orders o join receipts r on r.po=o.po where r.received_at>? and r.received_at<=? and o.stream!='marketplace' group by o.po",lo,hi)
    out={}
    for r in rows:
        if sup and r['supplier_id']!=sup: continue
        ordq=sum(l['qty_ordered'] for l in lines.get(r['po'],[]))
        ontime=r['at'][:10]<=(r['req'] or '9999'); full=(r['rq'] or 0)>=ordq
        x=out.setdefault(r['supplier_id'],[0,0,0,0,0]); x[0]+=1; x[1]+= (ontime and full); x[2]+=ordq; x[3]+=min(r['rq'] or 0,ordq); x[4]+=(not full)
    return out
TARGET=95.0
def svc(per):
    lo,hi=PER[per]; o=otif(lo,hi); tot=[sum(v[i] for v in o.values()) for i in range(5)]
    sup=[{'id':k,'n':names[k],'orders':v[0],'otif':round(100*v[1]/v[0],1) if v[0] else None,'fill':round(100*v[3]/v[2],1) if v[2] else None} for k,v in o.items()]
    return {'otif':round(100*tot[1]/tot[0],1) if tot[0] else None,'orders':tot[0],'sup':sup}
openv={}
for o in open_: openv.setdefault(o['supplier_id'],[0,0]); openv[o['supplier_id']][0]+=1; openv[o['supplier_id']][1]+=o['order_value']
S={'per':{k:svc(k) for k in PER}}
suppliers=sorted([{'id':k,'n':names[k],'open':v[0],'v':money(v[1])} for k,v in openv.items()],key=lambda x:-x['v'])
coming={}
for o in intransit: coming.setdefault(o['requested_delivery'],[0,0]); coming[o['requested_delivery']][0]+=1; coming[o['requested_delivery']][1]+=o['order_value']
NF={'open_n':len(open_),'open_v':money(sum(o['order_value'] for o in open_)),'transit_n':len(intransit),'transit_v':money(sum(o['order_value'] for o in intransit)),
 'stages':stages,'unfilled':unfilled,'due':sorted(due,key=lambda x:-x['v']),'suppliers':suppliers,'coming':sorted([[k,v[0],money(v[1])] for k,v in coming.items()]),'target':TARGET,'svc':S['per']}
# Ashby
def ashby(per):
    lo,hi=PER[per]
    ol=q("select o.po, sum(l.qty_ordered) ordq from orders o join order_lines l on l.po=o.po where o.supplier_id='ASHBY' and o.stream!='marketplace' and o.received_at>? and o.received_at<=? group by o.po",lo,hi)
    sh={r['po']:r['q'] for r in q("select sl.po, sum(sl.qty) q from shipment_lines sl join shipments s on s.shipment_id=sl.shipment_id where s.sent_at<=? group by sl.po",hi)}
    shipped=[o for o in ol if o['po'] in sh]; oq=sum(o['ordq'] for o in shipped); sq=sum(min(sh[o['po']],o['ordq']) for o in shipped)
    short=sum(1 for o in shipped if sh[o['po']]<o['ordq'])
    ot=otif(lo,hi,'ASHBY').get('ASHBY',[0,0,0,0,0])
    ded=q("select a.amount, a.reason, a.reference, a.paid_at from adjustments a where a.payee_id='ASHBY' and a.paid_at>? and a.paid_at<=? and a.amount<0",lo,hi)
    ps=q("select invoice, po, paid, invoice_amount, paid_at from remittance_items where payee_id='ASHBY' and paid_at>? and paid_at<=? and paid<invoice_amount-0.005",lo,hi)
    held=q("select d.reference, e.* from errors e join documents d on d.doc_id=e.doc_id where d.doc_type='810' and d.sender_id='ASHBY' and e.at>? and e.at<=?",lo,hi) if 0 else []
    # 2 December 2026 (owner decision): one fill rate on both sides, on Northfield's receiving advice (EDI 861): cases received
    # against cases ordered, on orders received in the period. The same figure Northfield's scorecard shows for Ashby.
    return {'fill':round(100*ot[3]/ot[2],1) if ot[2] else None,'cases_o':ot[2],'cases_s':ot[3],'short_orders':ot[4],'otif':round(100*ot[1]/ot[0],1) if ot[0] else None,'otif_n':ot[0],
            'ded':money(-sum(d['amount'] for d in ded)),'ded_n':len(ded),'paid_short':money(sum(p['invoice_amount']-p['paid'] for p in ps)),'paid_short_n':len(ps),
            'ps_rows':[short_row(p) for p in sorted(ps,key=lambda p:p['paid_at'],reverse=True)]}
# 3 December 2026 (owner decision: Ashby's Trading view is a cash view with real short payments): each short payment with the
# deduction Northfield took and where its case stands at the page's moment.
def short_row(p):
    adj=q("select amount, note from adjustments where payee_id='ASHBY' and invoice=? and amount<0",p['invoice'])
    note=(adj[0]['note'] if adj else '') or ''
    m=re.search(r'(\d+) carton',note); cause=('Shortage at receipt, %s carton%s'%(m.group(1),'' if m.group(1)=='1' else 's')) if note.startswith('SH01') and m else ('Shortage at receipt' if note.startswith('SH01') else 'Compliance charge')
    cs=re.search(r'case (DC-\d+)',note); state='No case'
    if cs:
        evs=q("select kind, data from events where kind like 'case.%' and json_extract(data,'$.case')=? and at<=? order by at",cs.group(1),T)
        last=evs[-1] if evs else None
        if last: state={'case.opened':'Case open','case.dispute':'Disputed, awaiting Northfield','case.accepted':'Accepted by Ashby'}.get(last['kind'], json.loads(last['data']).get('decision','Decided'))
    return {'short':money(p['invoice_amount']-p['paid']),'inv':money(p['invoice_amount']),'cause':cause,'state':state}
# Invoices held: Ashby invoices Northfield rejected (application advice, action TR: the whole invoice) or held in part
# (action TE: the held value it states), by the advice's date. Open at T while no corrected invoice has followed.
import re as _re
HOLDS=[]
for r in q("select a.sent_at at, a.body ab, i.reference inv, i.po, i.body ib from documents a join documents i on i.doc_id=a.answers_doc_id where a.doc_type='824' and i.doc_type='810' and i.sender_id='ASHBY' and a.sent_at<=?",T):
    ab=json.loads(r['ab']); ib=json.loads(r['ib'])
    if ab.get('action')=='TE': v=sum(float(x.replace(',','')) for e in ab.get('errors',[]) for x in _re.findall(r'held value \$([\d,.]+)',e.get('allowed') or ''))
    else: v=ib.get('total') or 0
    fix=first("select min(sent_at) at from documents where doc_type='810' and sender_id='ASHBY' and sent_at>? and (reference=? or reference=?) and sent_at<=?",r['at'],r['inv'],r['inv']+'C',T)
    cause=(ab.get('errors') or [{}])[0].get('cause')
    HOLDS.append({'at':r['at'],'inv':r['inv'],'po':r['po'],'v':money(v),'cause':cause,'open':not (fix and fix['at'])})
def held(per):
    lo,hi=PER[per]; h=[x for x in HOLDS if lo<x['at']<=hi]
    return {'held':money(sum(x['v'] for x in h)),'held_n':len(h)}
A={k:{**ashby(k),**held(k)} for k in PER}
# Ashby incoming cash by due date (unpaid invoices)
cash={}
for i in q("select i.invoice,i.po,i.sent_at,i.total,i.terms_days from invoices i join orders o on o.po=i.po where o.supplier_id='ASHBY' and i.sent_at<=? and i.replaces is null",T):
    if i['po'] in paid: continue
    d=(dt.datetime.fromisoformat(i['sent_at'][:10])+dt.timedelta(days=i['terms_days'] or 30)).strftime('%Y-%m-%d')
    cash.setdefault(d,[0,0]); cash[d][0]+=1; cash[d][1]+=i['total']
ASH={'per':A,'holds':sorted(HOLDS,key=lambda x:x['at'],reverse=True),'cash':sorted([[k,v[0],money(v[1])] for k,v in cash.items()])}
# availability from the latest store report (852) at T
lat=first("select max(period_end) p from store_activity where sent_at<=?",T)['p']
emp=sorted(q("select store, sku, sold, on_hand from store_activity where period_end=? and on_hand=0",lat),key=lambda e:(not(e['store']=='114' and e['sku']=='ASH-BWL-4'),int(e['store']),e['sku']))
items={r['sku']:r['description'] for r in q("select sku,description from items")}
AV={'week_end':lat,'stores':first("select count(distinct store) n from store_activity where period_end=?",lat)['n'],'empty':[{'store':e['store'],'item':items[e['sku']],'sku':e['sku']} for e in emp]}

# ---- Supplier scorecard (2 December 2026): per supplier and period, invoices held and deductions taken as rates ----
inv_all=q("select i.invoice, i.po, i.sent_at, i.total, o.supplier_id sup from invoices i join orders o on o.po=i.po where o.retailer_id='NORTHFIELD' and o.stream!='marketplace' and i.replaces is null")
holds_all=[]
for r in q("select a.sent_at at, a.body ab, i.reference inv, i.po, i.sender_id sup, i.body ib from documents a join documents i on i.doc_id=a.answers_doc_id where a.doc_type='824' and i.doc_type='810'"):
    ab=json.loads(r['ab']); ib=json.loads(r['ib'])
    v=sum(float(x.replace(',','')) for e in ab.get('errors',[]) for x in _re.findall(r'held value \$([\d,.]+)',e.get('allowed') or '')) if ab.get('action')=='TE' else (ib.get('total') or 0)
    holds_all.append({'at':r['at'],'sup':r['sup'],'v':v})
ded_all=q("select payee_id sup, amount, paid_at from adjustments where amount<0")
def card(per):
    lo,hi=PER[per]; base={x['id']:x for x in svc(per)['sup']}
    out={}
    for k in set(base)|{i['sup'] for i in inv_all if lo<i['sent_at']<=hi}:
        if k not in names: continue
        iv=[i for i in inv_all if i['sup']==k and lo<i['sent_at']<=hi]
        hd=[h for h in holds_all if h['sup']==k and lo<h['at']<=hi]
        dd=[d for d in ded_all if d['sup']==k and lo<d['paid_at']<=hi]
        b=base.get(k,{})
        out[k]={'n':names[k],'orders':b.get('orders',0),'otif':b.get('otif'),'fill':b.get('fill'),'inv_n':len(iv),'inv_v':money(sum(i['total'] for i in iv)),
          'held_n':len(hd),'held_v':money(sum(h['v'] for h in hd)),'ded_n':len(dd),'ded_v':money(-sum(d['amount'] for d in dd))}
    rows=list(out.values())
    tot={x:sum(r[x] for r in rows) for x in ('orders','inv_n','inv_v','held_n','held_v','ded_n','ded_v')}
    tot['otif']=svc(per)['otif']
    fo=sum(v[2] for v in otif(lo,hi).values()); fr=sum(v[3] for v in otif(lo,hi).values()); tot['fill']=round(100*fr/fo,1) if fo else None
    return {'sup':sorted(rows,key=lambda r:r['n']),'tot':tot}
NF['card']={k:card(k) for k in PER}
# ---- Inbound order risk at the page's moment: orders due this week with no ship notice; carrier delivery exceptions ----
wk_lo=tday.strftime('%Y-%m-%d'); wk_hi=wk_end.strftime('%Y-%m-%d')
risk=q("""select o.po, o.supplier_id sup, o.order_value v, o.requested_delivery req, o.ship_to from orders o where o.retailer_id='NORTHFIELD' and o.stream!='marketplace'
 and o.received_at<=? and o.requested_delivery>=? and o.requested_delivery<=? and not exists(select 1 from shipments s where s.po=o.po and s.sent_at<=?) order by o.requested_delivery, o.order_value desc""",T,wk_lo,wk_hi,T)
locs={r['id']:r['name'] for r in q("select id,name from locations")}
NF['risk']={'noasn':[{'po':r['po'],'sup':names[r['sup']],'v':money(r['v']),'req':r['req'],'to':locs.get(r['ship_to'],r['ship_to'])} for r in risk],
  'carrier':[{'po':r['po'],'at':r['at'],'ex':r['exceptions']} for r in q("select po, at, exceptions from carrier_events where at<=? and exceptions not in ('None','') and kind='delivery_receipt'",T)],
  'week':[wk_lo,wk_hi]}
# ---- Inbound order risk, all orders due this week (3 December 2026): no acknowledgment, short, change not acknowledged, stock short ----
dueall=q("""select o.po, o.supplier_id sup, o.order_value v, o.requested_delivery req, o.ship_to from orders o where o.retailer_id='NORTHFIELD' and o.stream!='marketplace'
 and o.received_at<=? and o.requested_delivery>=? and o.requested_delivery<=? order by o.requested_delivery, o.order_value desc""",T,wk_lo,wk_hi)
def hasdoc(po,t): return bool(q("select 1 from documents where po=? and doc_type=? and sent_at<=? and test=0",po,t,T))
NF['risk']['due_n']=len(dueall); NF['risk']['due_v']=money(sum(r['v'] for r in dueall))
NF['risk']['noack']=[{'po':r['po'],'sup':names[r['sup']],'v':money(r['v']),'req':r['req'],'to':locs.get(r['ship_to'],r['ship_to'])} for r in dueall if not hasdoc(r['po'],'855')]
short=[]
for r in dueall:
    ls=q("select line, qty_ordered, qty_accepted, price from order_lines where po=?",r['po'])
    if hasdoc(r['po'],'855'):
        g=[(l['qty_ordered']-l['qty_accepted'],l['price']) for l in ls if l['qty_accepted'] is not None and l['qty_accepted']<l['qty_ordered']]
        if g: short.append({'po':r['po'],'sup':names[r['sup']],'k':'ack','ov':money(r['v']),'cs':sum(x for x,_ in g),'v':money(sum(x*p for x,p in g)),'req':r['req']})
    if hasdoc(r['po'],'856'):
        g=[]
        for l in ls:
            sq=q("select coalesce(sum(sl.qty),0) q from shipment_lines sl join shipments s on s.shipment_id=sl.shipment_id where sl.po=? and sl.line=? and s.sent_at<=?",r['po'],l['line'],T)[0]['q']
            if sq<l['qty_ordered']: g.append((l['qty_ordered']-sq,l['price']))
        if g: short.append({'po':r['po'],'sup':names[r['sup']],'k':'ship','ov':money(r['v']),'cs':sum(x for x,_ in g),'v':money(sum(x*p for x,p in g)),'req':r['req']})
NF['risk']['short']=short
CHG={'DI':'Item removed','QD':'Quantity reduced','QI':'Quantity increased','PC':'Price changed','RS':'Item reinstated'}
chg=[]
# Order changes reach past this week: any open order still to be delivered whose latest change has no change acknowledgment
chgpos=q("""select o.po, o.supplier_id sup, o.order_value v, o.requested_delivery req, o.ship_to from orders o where o.retailer_id='NORTHFIELD' and o.stream!='marketplace'
 and o.received_at<=? and o.requested_delivery>=? and exists(select 1 from order_changes x where x.po=o.po and x.sent_at<=?) order by o.requested_delivery""",T,wk_lo,T)
for r in chgpos:
    cs=q("select code, line, sent_at from order_changes where po=? and sent_at<=? and state='Latest'",r['po'],T)
    if cs and not hasdoc(r['po'],'865'):
        lv=q("select sum(qty_ordered*price) v from order_lines where po=?",r['po'])[0]['v'] or 0
        chg.append({'po':r['po'],'sup':names[r['sup']],'v':money(r['v']),'now':money(lv),'req':r['req'],'to':locs.get(r['ship_to'],r['ship_to']),'what':', '.join(sorted({CHG.get(x['code'],'Order changed') for x in cs})),'n':len(cs)})
NF['risk']['chg']=chg
# Supplier stock short: Ashby's latest inventory advice to Northfield (EDI 846) against its open, unshipped orders due this week
iadocs=q("select doc_id, reference, sent_at, body from documents where doc_type='846' and sender_id='ASHBY' and receiver_id='NORTHFIELD' and sent_at<=? order by sent_at desc",T)
last=iadocs[0]['sent_at'][:10] if iadocs else None
ia=[d for d in iadocs if d['sent_at'][:10]==last]
avail={}
for d in ia:
    for it in json.loads(d['body'])['items']:
        v=[x['qty'] for x in it['readings'] if x['code']=='33']
        avail[it['sku']]=avail.get(it['sku'],0)+(v[0] if v else 0)
need=q("""select l.sku, i.description d, sum(l.qty_ordered) q, max(l.price) p, count(distinct o.po) n from order_lines l join orders o on o.po=l.po join items i on i.sku=l.sku
 where o.supplier_id='ASHBY' and o.retailer_id='NORTHFIELD' and o.stream!='marketplace' and o.received_at<=? and o.requested_delivery>=? and o.requested_delivery<=?
 and not exists(select 1 from documents x where x.po=o.po and x.doc_type='856' and x.sent_at<=?) group by l.sku order by l.sku""",T,wk_lo,wk_hi,T)
NF['risk']['stock']=[{'item':r['d'],'sup':'Ashby Supplier','open':r['q'],'avail':avail.get(r['sku'],0),'cs':r['q']-avail.get(r['sku'],0),'v':money((r['q']-avail.get(r['sku'],0))*r['p']),'n':r['n']} for r in need if r['q']>avail.get(r['sku'],0)]
# ---- Ashby: open value with Northfield at T ----
ao=[o for o in open_ if o['supplier_id']=='ASHBY']
ASH['open']={'n':len(ao),'v':money(sum(o['order_value'] for o in ao)),'stages':[{'s':s,'n':sum(1 for o in ao if o['stage']==s),'v':money(sum(o['order_value'] for o in ao if o['stage']==s))} for s in STG]}
ASH['inv']={k:{'n':len([i for i in inv_all if i['sup']=='ASHBY' and PER[k][0]<i['sent_at']<=PER[k][1]]),'v':money(sum(i['total'] for i in inv_all if i['sup']=='ASHBY' and PER[k][0]<i['sent_at']<=PER[k][1]))} for k in PER}
out={'T':T,'NF':NF,'ASH':ASH}

# ---- Evidence rows: [type, reference, sent, from, to] for each figure (Source · Trading Grid · Insights) ----
DOCS={}
for d in q("select doc_type t, reference r, po, sent_at at, sender_id a, receiver_id b from documents where test=0 and sent_at<=? and doc_type in ('850','855','856','860','861','810','820','824')",T):
    DOCS.setdefault(d['po'],[]).append(d)
def evrow(d): return [d['t'],d['r'],d['at'],names.get(d['a'],d['a']),names.get(d['b'],d['b'])]
def latest(po):
    ds=[d for d in DOCS.get(po,[]) if d['t'] in ('850','855','856','861','810')]
    return evrow(max(ds,key=lambda d:d['at'])) if ds else None
def bytype(pos,t,lo=None,hi=None):
    out=[]
    for po in pos:
        for d in DOCS.get(po,[]):
            if d['t']==t and (lo is None or lo<d['at']<=hi): out.append(evrow(d))
    return sorted(out,key=lambda r:r[2],reverse=True)
EV={}
EV['money']=[r for r in (latest(o['po']) for o in open_) if r]
EV['due']=bytype([x['po'] for x in due],'810')
EV['transit']=bytype([o['po'] for o in intransit],'856')
EV['risk']=bytype([r['po'] for r in risk],'850')
EV['noack']=bytype([r['po'] for r in NF['risk']['noack']],'850')
EV['short']=sorted(bytype([x['po'] for x in short if x['k']=='ack'],'855')+bytype([x['po'] for x in short if x['k']=='ship'],'856'),key=lambda r:r[2],reverse=True)
for x in short: EV['sh:'+x['po']+x['k']]=bytype([x['po']],'855' if x['k']=='ack' else '856')
EV['chg']=bytype([x['po'] for x in chg],'860')
EV['stock']=[[ '846',d['reference'],d['sent_at'],'Ashby Supplier','Northfield Retailer'] for d in ia]
for k,(lo,hi) in PER.items():
    pos=[o['po'] for o in q("select po from orders where retailer_id='NORTHFIELD' and stream!='marketplace'")]
    EV['svc:'+k]=bytype(pos,'861',lo,hi)
    hp=[d for d in q("select a.doc_type t, a.reference r, a.sent_at at, a.sender_id a, a.receiver_id b from documents a join documents i on i.doc_id=a.answers_doc_id where a.doc_type='824' and i.doc_type='810' and a.sent_at>? and a.sent_at<=?",lo,hi)]
    EV['held:'+k]=[evrow(d) for d in hp]
    EV['ded:'+k]=[evrow(d) for d in q("select distinct d.doc_type t, d.reference r, d.sent_at at, d.sender_id a, d.receiver_id b from adjustments x join documents d on d.reference=x.payment and d.doc_type='820' where x.amount<0 and x.paid_at>? and x.paid_at<=?",lo,hi)]
    EV['aheld:'+k]=[evrow(d) for d in q("select a.doc_type t, a.reference r, a.sent_at at, a.sender_id a, a.receiver_id b from documents a join documents i on i.doc_id=a.answers_doc_id where a.doc_type='824' and i.doc_type='810' and i.sender_id='ASHBY' and a.sent_at>? and a.sent_at<=?",lo,hi)]
    EV['aded:'+k]=[evrow(d) for d in q("select distinct d.doc_type t, d.reference r, d.sent_at at, d.sender_id a, d.receiver_id b from adjustments x join documents d on d.reference=x.payment and d.doc_type='820' where x.payee_id='ASHBY' and x.amount<0 and x.paid_at>? and x.paid_at<=?",lo,hi)]
    EV['ashort:'+k]=[evrow(d) for d in q("select distinct d.doc_type t, d.reference r, d.sent_at at, d.sender_id a, d.receiver_id b from remittance_items x join documents d on d.reference=x.payment and d.doc_type='820' where x.payee_id='ASHBY' and x.paid<x.invoice_amount-0.005 and x.paid_at>? and x.paid_at<=?",lo,hi)]
    apos=[o['po'] for o in q("select po from orders where supplier_id='ASHBY' and retailer_id='NORTHFIELD' and stream!='marketplace'")]
    EV['aperf:'+k]=bytype(apos,'856',lo,hi)+bytype(apos,'861',lo,hi)
EV['cash']=[evrow(d) for d in q("select d.doc_type t, d.reference r, d.sent_at at, d.sender_id a, d.receiver_id b from invoices i join documents d on d.doc_id=i.doc_id join orders o on o.po=i.po where o.supplier_id='ASHBY' and i.sent_at<=? and i.replaces is null and not exists(select 1 from remittance_items x where x.invoice=i.invoice and x.paid_at<=?)",T,T)]
EV['aopen']=[r for r in (latest(o['po']) for o in ao) if r]
# Evidence, compacted without loss (2 December 2026): each document row is stored once in D, with its two parties as
# indexes into P; every list in K holds indexes into D. The page logic expands it back to the same rows.
_rows=sorted({tuple(r) for L in EV.values() for r in L})
_P=sorted({x for r in _rows for x in r[3:]}); _pi={p:i for i,p in enumerate(_P)}; _di={r:i for i,r in enumerate(_rows)}
out['EVX']={'P':_P,'D':[[r[0],r[1],r[2],_pi[r[3]],_pi[r[4]]] for r in _rows],'K':{k:[_di[tuple(r)] for r in L] for k,L in EV.items()}}

#out={'T':T,'NF':NF,'ASH':ASH}  # store availability left the Trading view (data rule, 2 December 2026)
json.dump(out,open(__import__('os').environ.get('OUT','ch2-data.json'),'w'),separators=(',',':'))
#print(json.dumps({'open':[NF['open_n'],NF['open_v']],'transit':[NF['transit_n'],NF['transit_v']],'stages':stages,'unfilled':unfilled,'due':len(due),'svc_q':S['per']['q']['otif'],'svc_prev':S['per']['prev']['otif'],'nsup':len(suppliers),'watch':[s for s in S['per']['q']['sup'] if s['otif'] is not None and s['otif']<TARGET][:5],'A':A},indent=0)[:3000])
