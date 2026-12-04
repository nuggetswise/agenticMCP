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
- Travel without the presenter (4 December 2026): `travel.js` and `travel.css` add the Retailer | Supplier pill (the only company switch: the account menu no longer opens; on a one-company page the other side shows disabled; on p2, p4, p28 as well as the Intelligence pages), `?side=`, the scorecard hashes, named runs (`?run=`), tab-aware Aviator questions and page events to the Intelligence prototypes; History and Rules leave the top bar on the Intelligence pages (`dropHistoryRules`). `travel-config.json` holds each page's roles, runs and questions. `python3 travel-inject.py page.html <id>` adds or replaces the block in a built page (p22, p9, p27). `travel-overview.js`, `travel-overview.css` and `travel-overview-inject.py page.html` do the same for the Intelligence overview (View for raised, runs per use case, spine boxes return on Close, solid sources band). `travel-walk.py <base> <out>` walks every run on both views at 1280×720 and 1440×860 and fails on a dead end, a hidden required control, a console error or a missed moment of truth; `LOCAL=<pages dir>` serves the pages from a folder, `ASK=1` asks each run's Aviator question live once.
- Page events: `src/events.js`, `POST /events` and `GET /events/summary` on the server.
