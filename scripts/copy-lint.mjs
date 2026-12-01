// Copy lint for the prototype pages: reads the visible text of pages/*.html and reports where it breaks the writing rules in
// copy-rules.json (banned words, filler, contrast constructions, em dashes, codes inside sentences, spelling, terms,
// sentence length). It only reports: the build chat owns pages/, so a page is fixed there.
// The pages are JavaScript apps, so the lint renders each one in Chromium, reads what is on screen, clicks through its
// buttons and tabs and reads each state. --static reads the HTML text only (fast, but most pages hold almost none).
// Usage: npm run copy -- [<page id> ...] [--static] [--errors] [--json] [--clicks=<n>]
//   exit code 1 only when a rule marked error is hit; warnings are listed unless --errors is given.
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { lintText } from '../src/copy.js';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'pages');
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…' };
const decode = (s) => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e.toLowerCase()] ?? m));
const BLOCK = /<\/?(?:p|div|li|ul|ol|h[1-6]|tr|td|th|table|section|article|header|footer|main|nav|button|label|figcaption|caption|dt|dd|br|summary|details|option|select|span|a|b|i|em|strong|small|code|text|tspan|title)\b[^>]*>/gi;

/** Visible text blocks of a page: text nodes joined where only inline tags separate them, plus aria-label, title, placeholder and alt. */
export function visibleText(html) {
  const body = html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, ' ');
  const attrs = [...body.matchAll(/\b(?:aria-label|title|placeholder|alt)\s*=\s*"([^"]{2,})"/gi)].map((m) => m[1]);
  const blocks = body.replace(/<(?:\/?)(?:span|a|b|i|em|strong|small|code|tspan)\b[^>]*>/gi, '').replace(BLOCK, '\n').replace(/<[^>]+>/g, '\n').split('\n');
  return [...new Set([...blocks, ...attrs].map((t) => decode(t).replace(/\s+/g, ' ').trim()).filter((t) => t.length >= 2))];
}

export function lintPage(id, html) {
  const out = [];
  for (const text of visibleText(html)) for (const h of lintText(text, { context: 'pages' })) out.push({ page: id, ...h, text });
  return out;
}


async function loadChromium() {
  const req = createRequire(import.meta.url);
  for (const spec of ['playwright', process.env.PLAYWRIGHT, '/opt/npm-tools/node_modules/playwright/index.js', '/opt/node22/lib/node_modules/playwright/index.js']) { if (!spec) continue; try { const m = req(spec); if (m.chromium) return m.chromium; } catch { /* try the next */ } }
  throw new Error('Playwright is not installed. Set PLAYWRIGHT to its index.js, or use --static.');
}
const CLICKABLE = 'button, [role=tab], summary, [role=button]';
const SKIP_CLICK = /^(?:close|dismiss|cancel)$/i;

/** Text blocks of a rendered page: the first view, then the view after each click on a button or tab (state accumulates). */
export async function renderedText(browser, id, { clicks = 40, wait = 250 } = {}) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const seen = new Set(); const take = async () => { const t = await page.evaluate(() => [document.body.innerText, ...[...document.querySelectorAll('[aria-label],[title],[placeholder]')].map((e) => e.getAttribute('aria-label') || e.getAttribute('title') || e.getAttribute('placeholder'))].join('\n')); for (const l of t.split('\n')) { const x = l.replace(/\s+/g, ' ').trim(); if (x.length >= 2) seen.add(x); } };
  try {
    await page.goto(`file://${join(DIR, `${id}.html`)}`); await page.waitForTimeout(1200); await take();
    const done = new Set();
    for (let n = 0; n < clicks; n++) {
      const labels = await page.evaluate((sel) => [...document.querySelectorAll(sel)].map((e, i) => ({ i, t: (e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 60), v: !!(e.offsetWidth || e.offsetHeight) })).filter((x) => x.v && x.t), CLICKABLE);
      const next = labels.find((x) => !done.has(x.t) && !SKIP_CLICK.test(x.t)); if (!next) break; done.add(next.t);
      try { await page.locator(CLICKABLE).nth(next.i).click({ timeout: 1500 }); await page.waitForTimeout(wait); await take(); } catch { /* not clickable now */ }
    }
  } finally { await page.close(); }
  return [...seen];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2); const flags = new Set(args.filter((a) => a.startsWith('--'))); const ids = args.filter((a) => !a.startsWith('--'));
  const clicks = Number((args.find((a) => a.startsWith('--clicks=')) || '').split('=')[1]) || 40;
  const browser = flags.has('--static') ? null : await (await loadChromium()).launch();
  const files = readdirSync(DIR).filter((f) => /^p\d+\.html$/.test(f)).map((f) => f.replace('.html', '')).filter((id) => !ids.length || ids.includes(id));
  let errors = 0, warns = 0; const all = [];
  for (const id of files) {
    const texts = browser ? await renderedText(browser, id, { clicks }) : visibleText(readFileSync(join(DIR, `${id}.html`), 'utf8'));
    const hits = texts.flatMap((text) => lintText(text, { context: 'pages' }).map((h) => ({ page: id, ...h, text }))).filter((h) => !(flags.has('--errors') && h.severity !== 'error'));
    all.push(...hits); errors += hits.filter((h) => h.severity === 'error').length; warns += hits.filter((h) => h.severity === 'warn').length;
    if (!flags.has('--json')) { console.log(`${hits.some((h) => h.severity === 'error') ? 'FAIL' : hits.length ? 'WARN' : 'PASS'} ${id}`); for (const h of hits) console.log(`  ${h.severity.toUpperCase()} ${h.id}: ${h.message}\n    "${h.text.slice(0, 160)}${h.text.length > 160 ? '…' : ''}"`); }
  }
  if (browser) await browser.close();
  if (flags.has('--json')) console.log(JSON.stringify(all, null, 1));
  else console.log(`${files.length} page(s) checked, ${errors} error(s), ${warns} warning(s)`);
  process.exit(errors ? 1 : 0);
}
