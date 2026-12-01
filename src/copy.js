// Writing rules from copy-rules.json: one source for the Aviator prompt, the Aviator answer check and the page lint
// (scripts/copy-lint.mjs). Reads the file once. A rule has an id, a severity (error or warn), the contexts it applies to
// (aviator, pages) and one test: stems, phrases, patterns, glyphs, exact_labels, max_count, max_sentence_words or
// max_total_words.
import { readFileSync } from 'node:fs';

let LOADED;
export const loadRules = () => (LOADED ||= JSON.parse(readFileSync(new URL('../copy-rules.json', import.meta.url), 'utf8')));

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const words = (s) => (s.match(/\S+/g) || []).length;
const sentences = (text) => text.split(/(?<=[.!?])\s+(?=[A-Z“"'(·])|\s·\s/).map((s) => s.trim()).filter(Boolean);
const fill = (rule, match) => rule.message.replace('{match}', match);

/** Hits of one text against the rules of a context. Each hit: { id, severity, match, message }. */
export function lintText(text, { context = 'pages', severity = null, rules = loadRules().rules } = {}) {
  const t = String(text || ''); const out = [];
  if (!t.trim()) return out;
  const hit = (rule, match) => out.push({ id: rule.id, severity: rule.severity, match, message: fill(rule, match) });
  const isSentence = words(t) >= 4;
  for (const rule of rules) {
    if (!rule.applies.includes(context) || (severity && rule.severity !== severity)) continue;
    if (rule.only_sentences && !isSentence) continue;
    const flags = rule.case_sensitive ? 'g' : 'gi';
    if (rule.stems) { const m = t.match(new RegExp(`\\b(?:${rule.stems.map(esc).join('|')})\\w*`, flags)); if (m) hit(rule, m[0]); }
    if (rule.phrases) { const m = t.match(new RegExp(`(?:${rule.phrases.map(esc).join('|')})`, flags)); if (m) hit(rule, m[0]); }
    if (rule.patterns) for (const p of rule.patterns) { const m = t.match(new RegExp(p, flags)); if (m) { hit(rule, m[0]); break; } }
    if (rule.glyphs) { const g = rule.glyphs.find((x) => t.includes(x)); if (g) hit(rule, g); }
    if (rule.exact_labels && rule.exact_labels.some((x) => t.trim().toLowerCase() === x.toLowerCase())) hit(rule, t.trim());
    if (rule.max_count) { const n = t.split(rule.max_count.char).length - 1; if (n > rule.max_count.max) hit(rule, `${n}`); }
    if (rule.max_sentence_words) { const long = sentences(t).find((s) => words(s) > rule.max_sentence_words); if (long) hit(rule, `${words(long)}`); }
    if (rule.max_total_words && words(t) > rule.max_total_words) hit(rule, `${words(t)}`);
  }
  return out;
}

/** The reasons an Aviator answer goes back to the model: error rules only, in the shape checkAnswer returns. */
export const answerReasons = (text) => lintText(text, { context: 'aviator', severity: 'error' }).map((h) => ({ id: `copy_${h.id}`, text: `${h.message} Rewrite the answer.` }));

/** The prompt lines that carry the same rules, so the prompt and the check cannot disagree. */
export function promptBlock() {
  const p = loadRules().prompt;
  return `Never use these words: ${p.banned_words.join(', ')}. Never write a marketing phrase, a filler phrase ("let's take a closer look") or a contrast construction ("it's not just X, it's Y"); state the fact. Use at most one em dash. Spell with ${p.spellings}. Never write a tick or "Done" as an outcome: name what happened.`;
}
