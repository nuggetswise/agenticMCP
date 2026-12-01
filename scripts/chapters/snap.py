import sys, asyncio
from playwright.async_api import async_playwright
async def main(files):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for f in files:
            pg = await b.new_page(viewport={'width':1440,'height':860})
            errs=[]
            pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
            await pg.route('**/*', lambda r: r.abort() if not r.request.url.startswith('file:') and not r.request.url.startswith('data:') else r.continue_())
            await pg.goto('file://'+f); await pg.wait_for_timeout(2500)
            txt = await pg.evaluate("document.body.innerText")
            btns = await pg.evaluate("[...document.querySelectorAll('button')].filter(b=>b.offsetParent).map(b=>(b.innerText||b.getAttribute('aria-label')||'').trim().replace(/\\s+/g,' ')).filter(Boolean)")
            await pg.screenshot(path=f.replace('.html','.png'))
            print('=====',f,'errors:',errs[:3]); print(txt[:2200]); print('BUTTONS:',btns[:60])
        await b.close()
asyncio.run(main(sys.argv[1:]))
