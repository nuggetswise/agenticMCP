"""Rendered-text frames for the contract test (2 December 2026). The contract reads dates and rule wording from the screen
when TEXTS is set (TEXTS/<ID>/*.txt); without it, it reads the page source, where data and code carry dates no screen shows.
usage: python3 frames.py pages/p9.html out/P9 [steps]   then   TEXTS=out npm run contract
Walks both sides: every period, every list row, and the action bar's button up to `steps` times (workflow pages)."""
import sys, asyncio, os
from playwright.async_api import async_playwright
f, out = sys.argv[1], sys.argv[2]; steps = int(sys.argv[3]) if len(sys.argv) > 3 else 0
os.makedirs(out, exist_ok=True); n = [0]
TXT = "[...['#title','#ev','#evline','#goal','#figs','#list','#rec','#det','.bnr','#tabs','#ectabs']].map(s=>{const e=document.querySelector(s);return e?e.innerText:''}).join('\\n')"
async def dump(pg, tag):
    n[0] += 1; t = await pg.evaluate(TXT)
    open(os.path.join(out, f'{n[0]:04d}.txt'), 'w').write(f'{tag}\n---\n{t}\n')
async def rows(pg, tag):
    k = await pg.evaluate("document.querySelectorAll('#list .row, #list .drow').length")
    for i in range(k):
        await pg.locator('#list .row, #list .drow').nth(i).click(); await pg.wait_for_timeout(120); await dump(pg, f'{tag} row {i}')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); pg = await b.new_page(viewport={'width': 1440, 'height': 860})
        await pg.route('**/*', lambda r: r.abort() if r.request.url.startswith('http') else r.continue_())
        await pg.goto('file://' + os.path.abspath(f)); await pg.wait_for_timeout(2200)
        sides = await pg.evaluate("[...document.querySelectorAll('#menu [data-side]')].map(b=>b.dataset.side)") or ['-']
        for s in range(steps + 1):
            for si, side in enumerate(sides):
                if side != '-':
                    await pg.click('#acct, #acctb'); await pg.click(f'#menu [data-side="{side}"]'); await pg.wait_for_timeout(500)
                tabs = await pg.evaluate("[...document.querySelectorAll('#tabs [data-tab]')].map(b=>b.dataset.tab)") or ['-']
                for t in tabs:
                    if t != '-': await pg.click(f'#tabs [data-tab="{t}"]'); await pg.wait_for_timeout(200)
                    pers = await pg.evaluate("[...document.querySelectorAll('[data-period]')].map(b=>b.dataset.period)") or ['-']
                    for per in pers:
                        if per != '-': await pg.click(f'[data-period="{per}"]'); await pg.wait_for_timeout(150)
                        await rows(pg, f'step {s} {side} {t} {per}')
                    if pers != ['-']: await pg.click(f'[data-period="{pers[0]}"]')
            if s == steps: break
            btn = None
            for side in sides:
                if side != '-':
                    await pg.click('#acct, #acctb'); await pg.click(f'#menu [data-side="{side}"]'); await pg.wait_for_timeout(400)
                btn = await pg.query_selector('.ab2 button:not([disabled]), .actbar button.btn:not([disabled])')
                if btn and await btn.is_visible(): break
                btn = None
            if not btn: break
            await btn.click(); await pg.wait_for_timeout(5500)
        print(out, n[0], 'frames'); await b.close()
asyncio.run(main())
