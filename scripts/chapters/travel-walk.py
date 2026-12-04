"""Cold-viewer walk of the Intelligence overview and its prototypes (4 December 2026).

For each viewport and each view (Retailer, Supplier) it opens the overview with that view, checks the View for pill, every
Data Platform box on the spine (opens its use case, Close returns to the spine), then opens every run the overview lists for
that view and checks: the page opens as that company, the run bar and its Next control are on screen and not covered, the
moment of truth is visible, Next opens Aviator with the run's question first, Close on Aviator and on the run bar returns,
an evidence drawer and Details open and close back to their control, All use cases carries the view, History and Rules are
gone, and no console error. Any failure fails the walk.

  python3 travel-walk.py https://tg-retail-demo-mcp.onrender.com out/        # the hosted copy
  LOCAL=/path/to/pages python3 travel-walk.py https://tg-retail-demo-mcp.onrender.com out/   # serve pages from a folder

With LOCAL, requests for /p/<id> are answered from <LOCAL>/<id>.html and Aviator's calls are refused, so the walk proves
the pages before a deploy; page events posted to /events are captured and listed.
"""
import asyncio, json, os, pathlib, sys
from playwright.async_api import async_playwright

BASE = sys.argv[1].rstrip('/')
OUT = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else 'walk-out'); OUT.mkdir(parents=True, exist_ok=True)
LOCAL = os.environ.get('LOCAL')
VIEWPORTS = [(1280, 720), (1440, 860)]
CFG = json.loads((pathlib.Path(__file__).parent / 'travel-config.json').read_text())
RUNS = {r: (pid, d) for pid, c in CFG.items() for r, d in c['runs'].items()}
MOMENTS = {  # the approved moment of truth per run, as the page shows it
    'suppliers-below-target': ['12 of 14 below the 95% target'],
    'orders-at-risk': ['$447,149.90'],
    'score-by-retailer': ['On time, in full 91.0%'],
    'stores-at-zero-stock': ['Zero stock in 3 stores'],
    'what-to-ship-first': ['$37,542.00'],
    'invoices-to-finance': ['$445,611.60'],
    'invoices-not-eligible': ['No receiving advice yet', 'Billed 60 cases'],
}
ROLE_SIDE = {'retailer': 'northfield', 'supplier': 'ashby'}
# What a live answer must say to reach the run's moment of truth (any one of `any`), and what it must never say. A refusal
# ("Not in the records", "not calculated") or a figure the page contradicts fails the run, so a reply alone never passes.
ANSWER = {
    'suppliers-below-target': {'any': ['Calder', '12 of 14', 'below the 95%'], 'never': ['Not in the records', 'not calculated', "isn't calculated"]},
    'orders-at-risk': {'any': ['acknowledg'], 'never': ['Not in the records']},
    'score-by-retailer': {'any': ['91.0%', '91%'], 'never': ['Not in the records', 'not calculated', "isn't calculated"]},
    'stores-at-zero-stock': {'any': ['zero stock'], 'never': ['Not in the records']},
    'what-to-ship-first': {'any': ['still to ship', '$37,542'], 'never': ['Not in the records', 'No order needs']},
    'invoices-to-finance': {'any': ['$445,611.60', '319'], 'never': ['Not in the records', 'fee']},
    'invoices-not-eligible': {'any': ['Three', 'three', '3 of'], 'never': ['Not in the records', 'fee', 'Four', 'four']},
}

results, events = [], []

def check(name, ok, detail=''):
    results.append({'check': name, 'ok': bool(ok), 'detail': detail})
    print(('PASS ' if ok else 'FAIL ') + name + (f' · {detail}' if detail else ''), flush=True)

async def on_screen(pg, sel):
    return await pg.evaluate("""s => { const e = document.querySelector(s); if (!e || !e.offsetParent) return 'missing';
      const r = e.getBoundingClientRect(); if (r.bottom > innerHeight || r.right > innerWidth || r.top < 0 || r.left < 0) return 'off screen';
      const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t && (t === e || e.contains(t)) ? 'ok' : 'covered'; }""", sel)

async def new_page(b, w, h):
    pg = await b.new_page(viewport={'width': w, 'height': h})
    errs = []
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and not (LOCAL and 'ERR_FAILED' in m.text) else None)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    if LOCAL:
        async def route(r):
            u = r.request.url
            if u.startswith(BASE + '/p/'):
                pid = u[len(BASE) + 3:].split('?')[0].split('#')[0]
                f = pathlib.Path(LOCAL) / f'{pid}.html'
                return await (r.fulfill(path=str(f), content_type='text/html') if f.exists() else r.fulfill(status=404, body='No such page'))
            if u.startswith(BASE + '/events'):
                try: events.append(json.loads(r.request.post_data or '{}'))
                except Exception: pass
                return await r.fulfill(status=204, body='')
            if u.startswith('data:'): return await r.continue_()
            return await r.abort()
        await pg.route('**/*', route)
    return pg, errs

async def walk_overview(b, w, h, role):
    tag = f'{w}x{h} {role}'
    pg, errs = await new_page(b, w, h)
    await pg.goto(f'{BASE}/p/intelligence?side={role}'); await pg.wait_for_timeout(2500)
    pressed = await pg.evaluate("(document.querySelector('#f-side .chip[aria-pressed=\"true\"]')||{}).innerText")
    check(f'{tag} · overview opens in the chosen view', pressed == role.capitalize(), pressed)
    check(f'{tag} · View for pill visible without a menu', await on_screen(pg, '#f-side') in ('ok', 'off screen'), await on_screen(pg, '#f-side'))
    for box in await pg.evaluate("[...document.querySelectorAll('#spine a[href^=\"#uc-\"]')].map(a => a.getAttribute('href'))"):
        a = pg.locator(f'#spine a[href="{box}"]').first
        await a.scroll_into_view_if_needed(); y0 = await pg.evaluate('scrollY')
        await a.click(); await pg.wait_for_timeout(600)
        opened = await pg.evaluate("document.documentElement.classList.contains('sl-on')")
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(700)
        y1 = await pg.evaluate('scrollY')
        check(f'{tag} · spine box {box} opens and Close returns to the spine', opened and abs(y1 - y0) < 40, f'{y0} -> {y1}')
    runs = await pg.evaluate("[...document.querySelectorAll('.tvruns:not([hidden]) a.tvrun')].map(a => a.getAttribute('href'))")
    want = sorted(r for r, (pid, d) in RUNS.items() if CFG[pid]['roles'].get(d['side']) == role)
    got = sorted(u.split('run=')[1].split('&')[0].split('#')[0] for u in runs)
    check(f'{tag} · overview lists every run for this view, and only those', got == want, ', '.join(got))
    check(f'{tag} · overview console clean', not errs, '; '.join(errs[:2]))
    await pg.close()
    return runs

async def walk_run(b, w, h, role, url):
    run = url.split('run=')[1].split('&')[0].split('#')[0]; pid, d = RUNS[run]
    tag = f'{w}x{h} {role} · {d["name"]}'
    pg, errs = await new_page(b, w, h)
    await pg.goto(url); await pg.wait_for_timeout(2500)
    side = await pg.evaluate('E.S.side')
    check(f'{tag} · opens as the {role}', side == ROLE_SIDE[role], side)
    check(f'{tag} · Retailer | Supplier pill on screen', await on_screen(pg, '#tvr') == 'ok', await on_screen(pg, '#tvr'))
    if len(CFG[pid]['roles']) == 1:
        check(f'{tag} · the other company shows disabled on the pill', await pg.evaluate("document.querySelectorAll('#tvr button:disabled').length === 1"))
    await pg.locator('#acct, #acctb').first.click(); await pg.wait_for_timeout(300)
    check(f'{tag} · account menu does not open (the pill is the only switch)', not await pg.evaluate("!!document.querySelector('#menu.on')"))
    check(f'{tag} · History and Rules gone', not await pg.evaluate("!!(document.querySelector('#bHist')||document.querySelector('#bRules'))"))
    check(f'{tag} · run bar Next on screen and not covered', await on_screen(pg, '#tvs [data-tvs="next"]') == 'ok', await on_screen(pg, '#tvs [data-tvs="next"]'))
    for m in MOMENTS[run]:
        vis = await pg.get_by_text(m, exact=False).first.is_visible() if await pg.get_by_text(m, exact=False).count() else False
        check(f'{tag} · moment of truth visible: "{m}"', vis)
    allu = await pg.evaluate("(document.querySelector('#tgAll')||{}).href||''")
    check(f'{tag} · All use cases returns with the view', f'side={role}' in allu, allu.replace(BASE, ''))
    ev = pg.locator('button:visible', has_text='Evidence ·').first
    if await ev.count():
        await ev.click(); await pg.wait_for_timeout(400)
        opened = await pg.evaluate("document.querySelector('#drawer').classList.contains('on')")
        await pg.locator('#dclose').click(); await pg.wait_for_timeout(300)
        closed = not await pg.evaluate("document.querySelector('#drawer').classList.contains('on')")
        back = await pg.evaluate("(document.activeElement && document.activeElement.innerText || '').startsWith('Evidence')")
        check(f'{tag} · evidence drawer opens and Close returns to its control', opened and closed and back)
    det = pg.locator('#rec button[data-det]:visible', has_text='Details').first
    if await det.count():
        await det.click(); await pg.wait_for_timeout(300)
        shown = await pg.locator('#rec button[data-det]:visible', has_text='Hide details').count()
        if shown: await pg.locator('#rec button[data-det]:visible', has_text='Hide details').first.click(); await pg.wait_for_timeout(300)
        check(f'{tag} · Details opens and hides in place', shown > 0)
    await pg.locator('#tvs [data-tvs="next"]').click(); await pg.wait_for_timeout(1200)
    av_open = await pg.evaluate("document.querySelector('#avp').classList.contains('on')")
    sug = await pg.evaluate("[...document.querySelectorAll('#avc-sug button')].map(b => b.innerText.trim())")
    qs = sug or await pg.evaluate('E.page.questions()')
    check(f'{tag} · Next opens Aviator with the run question first', av_open and qs and qs[0] == d['q'] and len(qs) == 2, ' | '.join(qs))
    check(f'{tag} · run bar shows the last step', '2 of 2' in (await pg.evaluate("(document.querySelector('#tvs')||{}).innerText||''")))
    if os.environ.get('ASK') and (w, h) == VIEWPORTS[-1] and sug:
        # Ask the run's question live once per run (1440 only), and keep the answer for the report.
        await pg.locator('#avc-sug button').first.click()
        ans = ''
        for _ in range(60):
            await pg.wait_for_timeout(1000)
            busy = await pg.evaluate("(document.querySelector('#avc-log')||{}).getAttribute && document.querySelector('#avc-log').getAttribute('aria-busy')")
            ans = await pg.evaluate("(document.querySelector('#avc-log')||{}).innerText||''")
            if busy != 'true' and ans.strip(): break
        exp = ANSWER.get(run, {'any': [''], 'never': []})
        good = bool(ans.strip()) and "couldn't answer" not in ans and any(t in ans for t in exp['any']) and not any(t in ans for t in exp['never'])
        check(f'{tag} · Aviator answers the run question live and reaches the moment of truth', good, ans.strip().replace('\n', ' ')[:1200])
    await pg.screenshot(path=str(OUT / f'{w}x{h}-{role}-{run}.png'))
    await pg.locator('#avclose').click(); await pg.wait_for_timeout(300)
    check(f'{tag} · Aviator Close returns', not await pg.evaluate("document.querySelector('#avp').classList.contains('on')"))
    await pg.locator('#tvs [data-tvs="close"]').click(); await pg.wait_for_timeout(200)
    check(f'{tag} · run bar Close', not await pg.evaluate("!!document.querySelector('#tvs')"))
    if len(CFG[pid]['roles']) > 1:
        other = [s for s in CFG[pid]['roles'] if s != side][0]
        await pg.locator(f'#tvr [data-tvr="{other}"]').click(); await pg.wait_for_timeout(500)
        now = await pg.evaluate('E.S.side'); allu = await pg.evaluate("(document.querySelector('#tgAll')||{}).href||''")
        check(f'{tag} · pill switches company and All use cases follows', now == other and f'side={CFG[pid]["roles"][other]}' in allu, now)
    check(f'{tag} · console clean', not errs, '; '.join(errs[:2]))
    await pg.close()

async def walk_pill_only(b, w, h, pid):
    # The other two-company prototypes: the pill switches company and the account menu no longer does.
    tag = f'{w}x{h} {pid}'
    pg, errs = await new_page(b, w, h)
    await pg.goto(f'{BASE}/p/{pid}'); await pg.wait_for_timeout(2500)
    check(f'{tag} · Retailer | Supplier pill on screen', await on_screen(pg, '#tvr') == 'ok', await on_screen(pg, '#tvr'))
    await pg.locator('#acct, #acctb').first.click(); await pg.wait_for_timeout(300)
    check(f'{tag} · account menu does not open', not await pg.evaluate("!!document.querySelector('#menu.on')"))
    cur = await pg.evaluate("document.querySelector('#tvr [aria-pressed=\"true\"]').dataset.tvr")
    other = await pg.evaluate("[...document.querySelectorAll('#tvr [data-tvr]')].map(b => b.dataset.tvr).find(s => s !== document.querySelector('#tvr [aria-pressed=\"true\"]').dataset.tvr)")
    await pg.locator(f'#tvr [data-tvr="{other}"]').click(); await pg.wait_for_timeout(700)
    now = await pg.evaluate("document.querySelector('#menu [data-side][aria-checked=\"true\"]').dataset.side")
    check(f'{tag} · pill switches company', now == other, f'{cur} -> {now}')
    check(f'{tag} · console clean', not errs, '; '.join(errs[:2]))
    await pg.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for w, h in VIEWPORTS:
            for pid in ('p2', 'p4', 'p28'):
                await walk_pill_only(b, w, h, pid)
            for role in ('retailer', 'supplier'):
                for url in await walk_overview(b, w, h, role):
                    await walk_run(b, w, h, role, url)
        await b.close()
    fails = [r for r in results if not r['ok']]
    kinds = sorted({e.get('kind') for e in events})
    summary = {'base': BASE, 'local_pages': LOCAL, 'checks': len(results), 'failed': len(fails), 'events_captured': len(events), 'event_kinds': kinds, 'failures': fails}
    (OUT / 'walk.json').write_text(json.dumps({'summary': summary, 'results': results, 'events': events}, indent=1))
    print(json.dumps(summary, indent=1))
    sys.exit(1 if fails else 0)

asyncio.run(main())
