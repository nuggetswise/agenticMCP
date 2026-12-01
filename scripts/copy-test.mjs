// Unit checks for the writing rules in copy-rules.json (src/copy.js): one failing and one passing sample per rule class,
// the Aviator answer reasons, and the prompt block. No server, no model.
import { lintText, answerReasons, promptBlock, loadRules } from '../src/copy.js';
let pass = 0, fail = 0; const ok = (n, c, d = '') => { if (c) pass++; else { fail++; console.log(`FAIL ${n} ${d}`); } };
const ids = (t, context = 'pages') => lintText(t, { context }).map((h) => h.id);
const has = (t, id, context) => ids(t, context).includes(id);

ok('banned word and its inflections', has('We leverage the data.', 'banned_word') && has('This streamlines work and empowers teams.', 'banned_word') && has('A seamlessly robust flow', 'banned_word'));
ok('plain sentence passes', !ids('Invoice 7731 is held on 2 order items.').length);
ok('banned phrase', has('Certainly, here is the answer.', 'banned_phrase') && has('Dive into the report.', 'banned_phrase') && !has('The ship notice left on time.', 'banned_phrase'));
ok('contrast construction', has("It's not just a report. It's a plan.", 'contrast') && has('This is more than just a list.', 'contrast') && has('Not only fast but also exact.', 'contrast') && !has('The report lists three suppliers.', 'contrast'));
ok('em dash: one passes, two fail', !has('One dash — here.', 'em_dash') && has('One — two — three.', 'em_dash') && has('One — two — three.', 'em_dash', 'aviator'));
ok('tick glyph and done label', has('Sent ✓', 'status_label') && has('Done', 'status_label') && !has('Waived by Jordan Ellis', 'status_label'));
ok('sentence length (25 words)', has(Array(27).fill('word').join(' ') + '.', 'sentence_length') && !has('Short sentence here.', 'sentence_length') && has('One short sentence. ' + Array(27).fill('word').join(' ') + '.', 'sentence_length') && !has('Held · 2 order items · Every held order item settled by its own record', 'sentence_length'));
ok('role names and codes only warn on pages', has('Kinross scanned the load.', 'role_name') && has('The matching rule NF-7.8 held it.', 'reference_code_in_sentence') && !has('NF-7.8', 'reference_code_in_sentence'));
ok('spelling and terms', has('The program runs in the center.', 'spelling') && has('Supplier vendor list', 'term') && has('Wholesale readiness', 'term') && !has('Programme centre fulfilment catalogue', 'spelling'));

// Aviator answers: only error rules go back to the model, as { id, text }.
ok('answer reasons: error rule returns a reason', answerReasons('It is not just late, it’s lost.').length === 1 && answerReasons('We leverage this.')[0].id === 'copy_banned_word');
ok('answer reasons: warn rules do not go back', answerReasons(Array(30).fill('word').join(' ') + '.').length === 0 && answerReasons('Kinross scanned it.').length === 0);
ok('answer reasons: a clean answer passes', answerReasons('Invoice 7731 is held because order item 1 was billed 300 and shipped 270. Northfield decides next.').length === 0);

// Every rule is well formed.
const rules = loadRules().rules;
ok('every rule has id, severity, applies, message', rules.every((r) => r.id && ['error', 'warn'].includes(r.severity) && r.applies?.length && r.message));
ok('every rule has a test', rules.every((r) => r.stems || r.phrases || r.patterns || r.glyphs || r.exact_labels || r.max_count || r.max_sentence_words || r.max_total_words));
ok('every pattern compiles', rules.every((r) => (r.patterns || []).every((p) => { try { new RegExp(p, 'i'); return true; } catch { return false; } })));

// The prompt block carries the same banned words as the rule.
const block = promptBlock(); const banned = loadRules().rules.find((r) => r.id === 'banned_word').stems;
ok('prompt block names every banned word the lint stems cover', loadRules().prompt.banned_words.every((w) => block.includes(w)) && banned.every((s) => loadRules().prompt.banned_words.some((w) => w.startsWith(s))));
ok('prompt block carries the em dash, spelling and tick rules', /one em dash/.test(block) && /programme/.test(block) && /tick/.test(block));

console.log(`${pass} copy rule checks passed, ${fail} failed`); process.exit(fail ? 1 : 0);
