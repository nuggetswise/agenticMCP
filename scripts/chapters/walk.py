import sys, asyncio, json
from playwright.async_api import async_playwright
# usage: walk.py page.html out_prefix max_steps
async def main(f, out, maxs):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1440,'height':860})
        errs=[]; pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None); pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('**/*', lambda r: r.abort() if r.request.url.startswith('http') else r.continue_())
        await pg.goto('file://'+f); await pg.wait_for_timeout(2200)
        await pg.screenshot(path=f'{out}-0.png'); log=[]
        for i in range(1, maxs+1):
            title = await pg.evaluate("(document.querySelector('#title')||{}).textContent||''")
            btn = await pg.query_selector('.ab2 button:not([disabled]), .actbar button.btn:not([disabled])')
            if btn and await btn.is_visible():
                lab = (await btn.inner_text()).strip()
                import os
                if os.environ.get('FILL') and 'check' in lab.lower():
                    for inp in await pg.query_selector_all('input[type=text], input:not([type])'):
                        if await inp.is_visible(): await inp.fill(os.environ['FILL'])
                log.append(f'{i}. [{title[:110]}] click "{lab}"')
                await btn.click(); await pg.wait_for_timeout(5500)
            else:
                # switch side
                await pg.click('#acctb'); await pg.wait_for_timeout(300)
                other = await pg.query_selector('#menu [data-side][aria-checked="false"]')
                if not other: log.append(f'{i}. [{title[:110]}] no action, no switch'); break
                side = await other.get_attribute('data-side'); await other.click(); await pg.wait_for_timeout(1500)
                log.append(f'{i}. [{title[:110]}] switch to {side}')
                nb = await pg.query_selector('.ab2 button:not([disabled])')
                if not nb:
                    log.append('   no action on other side either; stop'); break
            await pg.screenshot(path=f'{out}-{i}.png')
        log.append('END title: '+(await pg.evaluate("(document.querySelector('#title')||{}).textContent||''")))
        bn = await pg.evaluate("(document.querySelector('.bnr')||{}).innerText||''"); log.append('BANNER: '+bn.replace('\n',' | '))
        print('\n'.join(log)); print('ERRORS', errs[:5])
        await b.close()
asyncio.run(main(sys.argv[1], sys.argv[2], int(sys.argv[3])))
