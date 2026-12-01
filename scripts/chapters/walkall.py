"""Click every tile, list row, Details and Show all on both sides of an insight page, with every network request blocked.
Prints each record's title, chip, the split's top, prose word count and console errors; screenshots each record.
python3 walkall.py page.html out_prefix"""
import sys, asyncio, re
from playwright.async_api import async_playwright
async def main(f, out):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1440, 'height': 860})
        errs = []
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('**/*', lambda r: r.abort() if not r.request.url.startswith(('file:', 'data:')) else r.continue_())
        await pg.goto('file://' + f); await pg.wait_for_timeout(1500)
        sides = await pg.evaluate("[...document.querySelectorAll('[data-side]')].map(b=>b.dataset.side)")
        sides = list(dict.fromkeys(sides)) or [None]
        n = 0
        for sd in sides:
            if sd:
                await pg.evaluate("(s)=>E.switchSide(s)", sd); await pg.wait_for_timeout(300)
            print('#### side', sd, '| title:', await pg.inner_text('#title'))
            top = await pg.evaluate("Math.round(document.querySelector('#rec')?.getBoundingClientRect().top||document.querySelector('.split')?.getBoundingClientRect().top||0)")
            print('split top', top)
            ids = await pg.evaluate("[...document.querySelectorAll('#figs [data-sel], #list [data-sel]')].map(b=>b.dataset.sel)")
            for g in await pg.evaluate("[...document.querySelectorAll('#list [data-grp]')].map(b=>b.dataset.grp)"):
                await pg.click(f'[data-grp="{g}"]'); await pg.wait_for_timeout(100)
            ids = list(dict.fromkeys(ids + await pg.evaluate("[...document.querySelectorAll('#list [data-sel]')].map(b=>b.dataset.sel)")))
            for i in ids:
                await pg.evaluate("(i)=>E.select(i)", i); await pg.wait_for_timeout(120)
                for d in await pg.evaluate("[...document.querySelectorAll('#rbody [data-det]')].map(b=>b.dataset.det)"):
                    await pg.evaluate("(d)=>{E.S.open[d]=true}", d)
                await pg.evaluate("E.renderRec()"); await pg.wait_for_timeout(80)
                t = await pg.evaluate("(document.querySelector('#rech')||{}).textContent")
                chip = await pg.evaluate("(document.querySelector('#rhd .chip')||{}).textContent")
                prose = await pg.evaluate("[...document.querySelectorAll('#rbody p, #rbody .fr .v, #rbody .banner')].map(e=>e.innerText).join(' ')")
                rows = await pg.evaluate("Math.max(0,...[...document.querySelectorAll('#rbody table')].map(t=>t.querySelectorAll('tbody tr').length))")
                print(f'{sd} | {i} | {t} | {chip} | words {len(prose.split())} | max rows shown {rows}')
                n += 1
                if n <= 40: await pg.screenshot(path=f'{out}-{n:02d}.png')
        print('ERRORS', errs[:5])
        await b.close()
asyncio.run(main(sys.argv[1], sys.argv[2]))
