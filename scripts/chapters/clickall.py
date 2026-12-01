import sys, asyncio
from playwright.async_api import async_playwright
async def main(f,out):
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); pg=await b.new_page(viewport={'width':1440,'height':860})
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.route('**/*', lambda r: r.abort() if r.request.url.startswith('http') else r.continue_())
        await pg.goto('file://'+f); await pg.wait_for_timeout(1500); await pg.screenshot(path=out+'-nf.png')
        rows=await pg.query_selector_all('#list .row')
        for i in range(len(rows)):
            rows=await pg.query_selector_all('#list .row'); await rows[i].click(); await pg.wait_for_timeout(300)
        await pg.screenshot(path=out+'-nf-last.png')
        for per in ['closed','all','q']:
            await pg.click(f'[data-period="{per}"]'); await pg.wait_for_timeout(300)
        await pg.click('#acct'); await pg.click('#menu [data-side="ashby"]'); await pg.wait_for_timeout(800); await pg.screenshot(path=out+'-ash.png')
        print(await pg.evaluate("document.querySelector('#title').textContent"))
        rows=await pg.query_selector_all('#list .row')
        for i in range(len(rows)):
            rows=await pg.query_selector_all('#list .row'); await rows[i].click(); await pg.wait_for_timeout(300)
        await pg.click('[data-period="closed"]'); await pg.wait_for_timeout(300)
        print(await pg.evaluate("document.querySelector('#title').textContent"))
        top=await pg.evaluate("document.querySelector('.split').getBoundingClientRect().top")
        print('split top',top,'errors',errs[:4]); await b.close()
asyncio.run(main(sys.argv[1],sys.argv[2]))
