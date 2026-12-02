// Contract test: every record number, person, company and rule a built screen shows must exist in the world.
// Screens are the hosted pages in pages/<id>.html (P5 reads pages/p5.html); SCREENS points elsewhere. Curated numbers per
// prototype live in contract/claims.json, kept by the build chat. A prototype with no page in pages/ is reported Not assessed
// and does not fail the run; exit 1 on any difference in a page that is there.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, existsSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { MAIN_DB } from '../world/build.js';
import { buyerFixture, normOrder, inFull } from '../src/score.js';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = process.env.SCREENS || join(ROOT, 'pages');
const screenOf = (id) => [join(DIR, `${id.toLowerCase()}.html`), join(DIR, `${id}.html`)].find((f) => existsSync(f)) || null;
const db = new DatabaseSync(MAIN_DB, { readOnly: true });
const CLAIMS = JSON.parse(readFileSync(join(ROOT, 'contract', 'claims.json'), 'utf8'));
const has = (sql, v) => !!db.prepare(sql).get(v);
const known = {
  po: (v) => has('SELECT 1 FROM orders WHERE po = ?', v),
  doc: (v) => has('SELECT 1 FROM documents WHERE reference = ?', v) || has('SELECT 1 FROM invoices WHERE invoice = ?', v) || has("SELECT 1 FROM events WHERE data LIKE ?", `%${v}%`),
  pay: (v) => has('SELECT 1 FROM remittance_items WHERE payment = ?', v),
  misc: (v) => has("SELECT 1 FROM events WHERE data LIKE ?", `%${v}%`) || has('SELECT 1 FROM adjustments WHERE reference = ? OR note LIKE ?', v) || has('SELECT 1 FROM documents WHERE raw LIKE ?', `%${v}%`),
  rule: (v) => has('SELECT 1 FROM rules WHERE id = ? OR charge_code = ?', v),
  // A carton on a ship notice, or one a warehouse scan names (NR-460207's crushed carton never shipped, so no ship notice lists it).
  sscc: (v) => has('SELECT 1 FROM cartons WHERE sscc = ?', v) || has("SELECT 1 FROM events WHERE kind LIKE 'wms.%' AND data LIKE ?", `%${v}%`),
};
known.misc = (v) => has("SELECT 1 FROM events WHERE data LIKE ?", `%${v}%`) || !!db.prepare('SELECT 1 FROM adjustments WHERE reference = ? OR note LIKE ?').get(v, `%${v}%`);
known.rule = (v) => !!db.prepare('SELECT 1 FROM rules WHERE id = ? OR charge_code = ?').get(v, v);
const PATTERNS = [[/\bNR-\d{5,6}\b/g, 'po'], [/\b(?:ASN|INV|RCV|ACK)-[0-9][0-9A-Z-]*\b/g, 'doc'], [/\bPMT-\d+\b/g, 'pay'], [/\b(?:DC|DM|BOL|CR|CI-NF|SL)-[0-9][0-9A-Z-]*\b/g, 'misc'], [/\bNF-\d+\.\d+\b/g, 'rule'], [/\b00?0614141\d{9,10}\b/g, 'sscc']];
const WRONG = [/Sam Whitaker/, /Maya [A-Z]\w+/, /Northfield Stores/, /Northfield Retail Group/, /Ashby Home\w*/, /Ashby Supply\b/, /ASHBYSUPPLY/, /before the truck leaves/i, /\b[A-Z][a-z]+ (?:Okafor|Nguyen|Patel|Garcia|Kim|Lopez|Brooks|Reyes|Chen|Morgan|Diaz|Shah)\b/];
// Names: only Priya Raman and Jordan Ellis may be named. Two nets: a list of common first names, and any capitalised
// pair that follows a cue such as "Awaiting" or "Approved by". Style blocks are ignored. A name outside both nets passes.
const FIRST = 'Sam|Rae|Kim|Dana|Maya|Marcus|Elena|Tom|Theo|Alex|Chris|Pat|Lee|Morgan|Taylor|Jamie|Casey|Riley|Avery|Quinn|Drew|Robin|Noah|Liam|Emma|Olivia|Ava|Mia|Zoe|Ian|Omar|Nina|Lena|Ravi|Anil|Wei|Mei|Sara|Sarah|Laura|Linda|Mark|Paul|Peter|John|James|David|Maria|Ana|Luis|Carlos|Diego|Sofia|Grace|Hannah|Ethan|Lucas|Owen|Ruth|Nora|Hugo|Felix|Jonas|Ben|Dan|Joe|Tim|Jim|Bob|Amy|Eva|Ivy|Kai|Leo|Eli|Ada|Uma|Tara|Asha|Devi|Arun|Kofi|Tariq|Layla|Yusuf|Aisha|Hana|Kenji|Yuki|Andre|Nadia|Irene|Victor|Monica|Rachel|Kevin|Brian|Eric|Greg|Jeff|Scott|Sean|Todd|Troy|Wade|Neil|Carl|Dale|Earl|Gary|Glen|Hank|Jack|Kent|Kurt|Lars|Luke|Matt|Nick|Phil|Rick|Ross|Seth|Ted|Walt|Zack|Anna|Kate|Jane|Mary|Lisa|Emily|Susan|Karen|Helen|Priya|Jordan';
const NOT_PEOPLE = /^(Northfield|Ashby|Kinross|Lakeline|Trading|Scout|Claim|Pace|Watch|Shelf|Vet|Test|Reuse|Supplier|Warehouse|Master|NetSuite|Order|Ship|Purchase|Sales|Item|Technical|Receiving|Application|Customer|Retail|Wholesale|Marketplace|Drop|Your|The|This|Its|Line|Version|Carton|Store|Week|Rule|Rules|Priya Raman|Jordan Ellis)\b/;
function otherNames(src) { const t = src.replace(/<style[\s\S]*?<\/style>/g, ' '); const out = new Set();
  for (const m of t.matchAll(new RegExp(`\\b(?:${FIRST})\\b(?:[’']s)?(?: [A-Z][a-z]{2,})?`, 'g'))) { const v = m[0].replace(/[’']s( [A-Z][a-z]{2,})?$/, ''); /* "Priya's Wholesale" is a possessive, not a second name (2 December 2026) */ if (!/^(Priya|Jordan)( Raman| Ellis)?$/.test(v) && !/^(Mark|Pat|Dale|Grace|May|Will|Bill|Ray|Dan|Jack|Ross|Kent|Glen|Earl|Ivy|Ada|Ted|Rick) (?![A-Z])/.test(m[0] + ' ') || /^(Priya|Jordan) (?!Raman|Ellis)[A-Z]/.test(v)) out.add(v); }
  for (const m of t.matchAll(/\b(?:Awaiting|Waiting for|Approved by|Accepted by|Activated by|Sent by|Confirmed by|Rejected by|Owned by|delegate|Contact|Dear|Thanks,|Regards,)\s+([A-Z][a-z]+ [A-Z][a-z]+)/g)) if (!NOT_PEOPLE.test(m[1])) out.add(m[1]);
  return [...out]; }
// Dates and rule wording (Phase 0 decisions, 12 Nov). Read from the rendered text of a headless walk when TEXTS is set
// (TEXTS/<id>/*.txt, one file per frame); otherwise from the source. The rule catalogue is the EDI Review Pack snapshot.
/* Retired pages (continuation prompt, 2 December 2026): out of the story, hosted behind a retired notice, never rebuilt. They are
   still checked and reported, but do not fail the run. */
const RETIRED = new Set(['P5', 'P6', 'P7', 'P8', 'P13', 'P14', 'P15', 'P20', 'P23', 'P24', 'P25', 'P26']);
const TEXTS = process.env.TEXTS; const PACK = JSON.parse(readFileSync(join(ROOT, 'registry', 'catalogue-pack.json'), 'utf8')).rules;
const CAT = new Map(PACK.map((r) => [r.id, r]));
const MON = 'Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?';
const DATE_RES = [new RegExp(`\\b\\d{1,2} (?:${MON})(?: 20\\d\\d)?\\b`, 'g'), new RegExp(`\\b(?:${MON}) \\d{1,2}(?:, 20\\d\\d)?\\b`, 'g'), /\b20\d\d-\d\d-\d\d\b/g, /\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)(?:day)?,? \d{1,2}\b(?!:)/g]; /* a clock time ("Monday 07:15") is the story clock, not a date (2 December 2026) */
const X12_LINE = /^[A-Z][A-Z0-9]{1,2}\*.*~$/;
function renderedText(id) { if (!TEXTS) return null; const d = join(TEXTS, id); if (!existsSync(d)) return null;
  const lines = new Set(); for (const f of readdirSync(d).filter((x) => x.endsWith('.txt'))) for (const l of readFileSync(join(d, f), 'utf8').split('\n').slice(2)) if (l.trim()) lines.add(l.trim()); return [...lines]; }
function datesIn(lines) { const out = new Set(); for (const l of lines) { if (X12_LINE.test(l)) continue; for (const re of DATE_RES) for (const m of l.matchAll(re)) out.add(m[0]); } return [...out]; }
const norm = (t) => t.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9$%.'\s]/g, ' ').replace(/\s+/g, ' ').trim();
const NUMS = (t) => (t.match(/\$[\d,]+(?:\.\d+)?|\b\d+(?:\.\d+)?%|\b\d+ (?:hours?|days?|months?|minutes?|weeks?)\b/g) || []).map((x) => x.replace(/,/g, '').replace(/\.00$/, ''));
function ruleWording(lines) { const out = []; const ID = /\b(?:NF-\d+\.\d+|AP-\d+\.\d+|AM-\d+|KX-945|TG-TOL|SP-[A-Z]{2}-\d+)\b/g;
  for (const l of lines) { if (X12_LINE.test(l)) continue; const ids = [...new Set(l.match(ID) || [])]; if (!ids.length) continue;
    for (const id of ids) { const r = CAT.get(id); if (!r) { out.push({ rule: id, problem: 'not in the catalogue', line: l.slice(0, 160) }); continue; }
      const cat = norm(`${r.statement} ${r.charge}`); const rest = norm(l.replace(ID, ' '));
      const extra = NUMS(l).filter((n) => !cat.includes(norm(n)));
      if (extra.length) out.push({ rule: id, problem: `threshold ${extra.join(', ')} not in the catalogue`, line: l.slice(0, 160) });
      const cites = ids.length > 1 || new RegExp(`\\([^)]*${id.replace('.', '\\.')}[^)]*\\)`).test(l);
      if (!cites && rest.split(' ').length >= 8 && !rest.includes(norm(r.statement)) && !norm(r.statement).includes(rest)) out.push({ rule: id, problem: 'wording differs from the catalogue', line: l.slice(0, 160), catalogue: r.statement }); } }
  return out; }
// T1.5: a raw X12 panel must be a world document's text, byte for byte. A panel is any run of X12 segments in the source
// that starts at ISA or ST; it passes when its segments are a contiguous run of one world document's segments. A panel
// assembled from page variables (concatenation or ${...}) cannot be checked against the world and fails as built on the page.
const WORLD_SEGS = db.prepare('SELECT reference, raw FROM documents').all().map((d) => ({ ref: d.reference, segs: d.raw.split('~').map((x) => x.trim()).filter(Boolean) }));
function x12Panels(src) {
  const out = []; const t = src.replace(/<style[\s\S]*?<\/style>/g, ' ');
  for (const m of t.matchAll(/(?:ISA\*00\*|ST\*\d{3}\*)/g)) {
    const end = t.slice(m.index).search(/(?:IEA\*[^~]*~|SE\*[^~]*~)/); const chunk = end < 0 ? t.slice(m.index, m.index + 600) : t.slice(m.index, m.index + end).concat(t.slice(m.index + end).match(/^[^~]*~/)[0]);
    if (out.some((p) => p.at <= m.index && m.index < p.at + p.len)) continue;
    const templated = /['"`]\s*\+|\+\s*['"`]|\$\{/.test(chunk);
    const segs = chunk.replace(/<[^>]+>/g, '').replace(/\\n/g, '\n').split('~').map((x) => x.replace(/^[\s'"`,]+|[\s'"`,]+$/g, '')).filter(Boolean);
    const set = (segs.find((x) => x.startsWith('ST*')) || '').split('*')[1] || '?';
    let match = null; if (!templated) for (const w of WORLD_SEGS) { const i = w.segs.indexOf(segs[0]); if (i >= 0 && segs.every((x, k) => w.segs[i + k] === x)) { match = w.ref; break; } }
    out.push({ at: m.index, len: chunk.length, set, first: segs[0].slice(0, 60), result: templated ? 'built on the page' : match ? `matches ${match}` : 'no world document has this text' });
  }
  return out.map(({ at, len, ...p }) => p);
}
const report = {}; let bad = 0;
for (const [id, c] of Object.entries(CLAIMS)) {
  const f = screenOf(id); if (!f) { report[id] = { screen: 'not in pages/', not_assessed: true }; continue; }
  const src = readFileSync(f, 'utf8'); const r = { unknown_records: [], wrong_names: [], numbers: [] };
  for (const [re, kind] of PATTERNS) for (const v of new Set(src.match(re) || [])) { if ((c.ignore || []).some((x) => v.startsWith(x))) continue; if (!known[kind](v)) r.unknown_records.push(v); }
  for (const re of WRONG) for (const v of new Set(src.match(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g')) || [])) if (!['Priya Raman', 'Jordan Ellis'].includes(v)) r.wrong_names.push(v);
  for (const v of otherNames(src)) if (!r.wrong_names.includes(v)) r.wrong_names.push(v);
  for (const n of c.numbers || []) { const got = n.fn ? { v: inFull(db)[n.fn] } : db.prepare(n.sql).get(); const world = String(Object.values(got || { v: null })[0]); const shown = src.includes(n.shown); if (!shown || world !== String(n.world)) r.numbers.push({ claim: n.name, on_screen: shown ? n.shown : `"${n.shown}" not on screen`, world }); }
  if (c.engine === 'money-in-motion') {
    const at = src.search(/\bFX\s*=\s*\{/); let m = null;
    if (at >= 0) { const st = src.indexOf('{', at); let d = 0, i = st, q = false; for (; i < src.length; i++) { const ch = src[i]; if (q) { if (ch === '\\') i++; else if (ch === '"') q = false; } else if (ch === '"') q = true; else if (ch === '{') d++; else if (ch === '}' && --d === 0) break; } m = [null, src.slice(st, i + 1)]; }
    if (!m) r.numbers.push({ claim: 'fixture', on_screen: 'fixture not found in source', world: '' });
    else { const fx = JSON.parse(m[1]);
      const mine = buyerFixture(db, fx.pos.map((p) => p.id), c.today); const norm = normOrder;
      // A screen built before 17 November 2026 holds the fixture without the ship notices and receiving advice added that day (world/data/buyer-shipments.json).
      const later = JSON.parse(readFileSync(join(ROOT, 'world', 'data', 'buyer-shipments.json'), 'utf8')).ev; const whole = (p) => ({ ...p, ev: [...p.ev, ...(later[p.id] || [])] });
      const diff = fx.pos.filter((p, i) => norm(p) !== norm(mine[i]) && norm(whole(p)) !== norm(mine[i])).map((p) => p.id);
      r.engine = { orders: fx.pos.length, identical_to_world: fx.pos.length - diff.length, differ: diff.slice(0, 12) }; if (diff.length) r.numbers.push({ claim: 'order records', on_screen: `${diff.length} orders differ`, world: diff.slice(0, 6).join(', ') }); }
  }
  const srcLines = src.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, '\n').split(/\n|(?<=['"`]),(?=\s*['"`\[])/).map((x) => x.trim().replace(/^[\[\('"`]+|[\]\)'"`,;]+$/g, '')).filter(Boolean);
  const lines = renderedText(id) || src.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, '\n').split('\n').map((x) => x.trim()).filter(Boolean);
  r.text_from = renderedText(id) ? 'walk frames' : 'source'; r.dates = datesIn(lines); r.rule_wording = ruleWording(lines);
  r.x12_panels = x12Panels(src);
  r.pass = !r.unknown_records.length && !r.wrong_names.length && !r.numbers.length && !r.dates.length && !r.rule_wording.length && r.x12_panels.every((x) => x.result.startsWith('matches')); r.retired = RETIRED.has(id); if (!r.pass && !r.retired) bad++; report[id] = r;
}
writeFileSync(join(ROOT, 'build', 'contract-report.json'), JSON.stringify(report, null, 1));
for (const [id, r] of Object.entries(report)) if (r.not_assessed) console.log(`NOT ASSESSED ${id} · no page in ${DIR.replace(ROOT + '/', '')}`); else console.log(`${r.pass ? 'PASS' : r.retired ? 'RETIRED, FAIL' : 'FAIL'} ${id}${r.pass ? '' : ` · unknown records ${r.unknown_records?.length ?? '-'}: ${(r.unknown_records || []).slice(0, 8).join(' ')} · names ${(r.wrong_names || []).join(', ')} · numbers ${(r.numbers || []).map((n) => `${n.claim} [${n.on_screen} vs ${n.world}]`).join('; ')} · dates ${(r.dates || []).length}: ${(r.dates || []).slice(0, 6).join(' | ')} · rule wording ${(r.rule_wording || []).length}`}`);
console.log(`${Object.values(report).filter((r) => !r.not_assessed).length} page(s) assessed, ${bad} failed`); process.exit(bad ? 1 : 0);
