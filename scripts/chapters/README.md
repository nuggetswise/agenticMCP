# Chapter page helpers (five-chapter story, 1 December 2026)

- `ch2-gen.py`: computes chapter 2's figures (Trading view with the money view) from `build/tg.db` at Monday 26 October 08:07 ET. Run `npm run world` first. `OUT=path python3 scripts/chapters/ch2-gen.py`.
- `ch2-logic.js`: chapter 2's page logic on the shared prototype shell (`E.init`, `E.page`). The page is the published P22 HTML with its data script replaced by `const CH2 = <data>;` and its logic script by this file.
- `walk.py page.html out_prefix max_steps`: walks a prototype's click path in Chromium (clicks the action bar's button, switches side when none), screenshots each step, prints the path and console errors. `FILL=<value>` fills a visible text input before a "check" button.
- `clickall.py page.html out_prefix`: clicks every list row on both sides of an insight page and every period; prints titles, the split's top and errors.
- `snap.py pages...`: first-screen text, visible buttons and a screenshot, with every network request blocked.

Chromium: `/usr/bin/google-chrome`, Python Playwright.
- `vmi-gen.py`, `vmi-logic.js`: VMI refill (p28), read only, Thursday 29 October 10:00 ET.
- `frames.py page.html out/<ID> [steps]`: rendered-text frames for the contract test, so dates and rule wording are read from the screen, not from data. `TEXTS=out npm run contract`.
- Chapter pages: the page's logic script is `evidence-tips.js` followed by the page's `*-logic.js`; `assemble.py` replaces the data script and that logic script.
