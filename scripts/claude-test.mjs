// Reproducible test for the Claude route: the request translation, the answer translation, and the fall back to Gemini.
// A stand-in fetch plays Anthropic and Google; no key is used and nothing leaves the machine.
import { toClaude, fromClaude, callModel } from '../src/model.js';
import { modelRoutes, ask } from '../src/aviator.js';
let bad = 0; const ok = (n, c, d = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${c ? '' : '  ' + d}`); if (!c) bad++; };
const rt = { key: 'k', model: 'claude-sonnet-5-5', route: 'claude', provider: 'anthropic' };

const routes = modelRoutes({ ANTHROPIC_API_KEY: 'a', GEMINI_API_KEY: 'g', GEMINI_API_KEY_SECONDARY: 'g2' });
ok('Claude is the first route, Gemini follows', routes.map((r) => `${r.route}:${r.provider || 'gemini'}`).join() === 'claude:anthropic,primary:gemini,secondary:gemini', JSON.stringify(routes.map((r) => r.route)));
ok('with no Claude key the routes are Gemini only', modelRoutes({ GEMINI_API_KEY: 'g' }).every((r) => !r.provider));

const body = { systemInstruction: { parts: [{ text: 'sys' }] }, contents: [
  { role: 'user', parts: [{ text: 'q' }] },
  { role: 'model', parts: [{ functionCall: { name: 'get_order', args: { po: 'NR-1' } } }, { functionCall: { name: 'get_order', args: { po: 'NR-2' } } }] },
  { role: 'user', parts: [{ functionResponse: { name: 'get_order', response: { result: { a: 1 } } } }, { functionResponse: { name: 'get_order', response: { result: { a: 2 } } } }] }],
  tools: [{ functionDeclarations: [{ name: 'get_order', description: 'd', parameters: { type: 'object', properties: { po: { type: 'string' } } } }] }],
  toolConfig: { functionCallingConfig: { mode: 'AUTO' } }, generationConfig: { temperature: 0 } };
const c = toClaude(body, rt);
ok('system, tools and auto tool choice carry over', c.system === 'sys' && c.tools[0].name === 'get_order' && c.tools[0].input_schema.properties.po && c.tool_choice.type === 'auto');
ok('no temperature is sent', !('temperature' in c));
ok('two calls and two results pair by order, results in one user turn', c.messages.length === 3 && c.messages[1].content.length === 2 && c.messages[2].content.length === 2 && c.messages[2].content[0].tool_use_id === c.messages[1].content[0].id && c.messages[2].content[1].tool_use_id === c.messages[1].content[1].id, JSON.stringify(c.messages));
ok('mode NONE becomes tool_choice none, ANY is asked for in words', toClaude({ ...body, toolConfig: { functionCallingConfig: { mode: 'NONE' } } }, rt).tool_choice.type === 'none' && /must call/.test(toClaude({ ...body, toolConfig: { functionCallingConfig: { mode: 'ANY' } } }, rt).system));
ok('a JSON schema becomes closed structured output', toClaude({ contents: [{ role: 'user', parts: [{ text: 'x' }] }], generationConfig: { responseSchema: { type: 'object', properties: { a: { type: 'array', items: { type: 'object', properties: { b: { type: 'string' } } } } } } } }, rt).output_config.format.schema.properties.a.items.additionalProperties === false);

const g = fromClaude({ content: [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text: 'hi' }, { type: 'tool_use', id: 'toolu_1', name: 'get_order', input: { po: 'NR-1' } }], stop_reason: 'tool_use', usage: {} });
ok('the answer comes back in Gemini shape with the call id', g.candidates[0].content.parts[0].text === 'hi' && g.candidates[0].content.parts[1].functionCall.id === 'toolu_1');
{ const m = toClaude({ contents: [{ role: 'user', parts: [{ text: 'q' }] }, g.candidates[0].content] }, rt).messages[1].content;
  ok('the raw turn is kept off the wire and replayed without its thinking block (bound to the system prompt)', !JSON.stringify(g).includes('thinking') && m.every((b) => b.type !== 'thinking') && m.some((b) => b.type === 'tool_use' && b.id === 'toolu_1')); }

// Fall back: Claude answers 401, Gemini answers.
const calls = [];
const fakeFetch = async (url, init) => { calls.push(url); if (/anthropic/.test(url)) return new Response('{"error":{"type":"authentication_error"}}', { status: 401 }); return new Response(JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text: 'from gemini' }] } }] }), { status: 200 }); };
process.env.ANTHROPIC_API_BASE = 'https://anthropic.stand-in'; process.env.GEMINI_API_BASE = 'https://gemini.stand-in';
const r = await ask({ question: 'q', tools: [], callTool: () => ({}), side: { person: 'P', company: 'C', other: 'O' }, clock: 'now', fetchImpl: fakeFetch, wait: 1, routes: [rt, { key: 'g', model: 'gm', route: 'primary' }], maxTurns: 3, preread: [{ tool: 'x' }] });
ok('a refused Claude key falls back to Gemini', r.ok && r.answer === 'from gemini' && r.route === 'primary' && calls.length === 2 && /anthropic/.test(calls[0]), JSON.stringify(r) + calls);
const okFetch = async (url, init) => new Response(JSON.stringify({ content: [{ type: 'text', text: 'from claude' }], stop_reason: 'end_turn', usage: {} }), { status: 200 });
const r2 = await ask({ question: 'q', tools: [], callTool: () => ({}), side: { person: 'P', company: 'C', other: 'O' }, clock: 'now', fetchImpl: okFetch, routes: [rt, { key: 'g', model: 'gm', route: 'primary' }], maxTurns: 3, preread: [{ tool: 'x' }] });
ok('Claude answers first when it can', r2.ok && r2.answer === 'from claude' && r2.route === 'claude' && r2.model === 'claude-sonnet-5-5', JSON.stringify(r2));
const rr = await callModel(rt, body, { fetchImpl: async () => new Response('{}', { status: 529 }) });
ok('overloaded (529) reads as busy (503)', rr.status === 503);
process.exit(bad ? 1 : 0);
