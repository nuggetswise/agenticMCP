// One place that talks to a model provider. Every caller in the server (Aviator, the rules reader, the Scout, Match, Watch and
// runtime agents) builds its request in Gemini's shape: systemInstruction, contents with parts, functionDeclarations, toolConfig.
// A route says which provider answers it. A Gemini route is sent as it is. A Claude route (route.provider === 'anthropic') has the
// same request translated to the Messages API, and the answer translated back to Gemini's shape, so no caller reads a provider.
// Keys never leave the server.

export const geminiApi = () => (process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com/v1beta/models').replace(/\/$/, '');
// ANTHROPIC_API_BASE points a local test at a stand-in model.
export const anthropicApi = () => (process.env.ANTHROPIC_API_BASE || 'https://api.anthropic.com').replace(/\/$/, '');

const txt = (parts) => (parts || []).map((p) => p.text || '').join('');
// Structured outputs need every object closed.
const closed = (s) => { if (!s || typeof s !== 'object') return s; const o = Array.isArray(s) ? s.map(closed) : Object.fromEntries(Object.entries(s).map(([k, v]) => [k, closed(v)])); if (!Array.isArray(o) && o.type === 'object' && o.additionalProperties === undefined) o.additionalProperties = false; return o; };

/** A Gemini-shaped request as a Messages API request. */
export function toClaude(body, rt) {
  let system = txt(body.systemInstruction?.parts);
  const mode = body.toolConfig?.functionCallingConfig?.mode;
  // Forced tool choice is not accepted by the current Claude models: a required first tool call is asked for in words.
  if (mode === 'ANY') system += '\nYou must call one of your tools now, before you answer.';
  const msgs = []; const pending = []; let n = 0;
  const push = (role, content) => { if (!content.length) return; const last = msgs.at(-1); if (last && last.role === role) last.content.push(...content); else msgs.push({ role, content: [...content] }); };
  for (const c of body.contents || []) {
    const role = c.role === 'model' ? 'assistant' : 'user';
    // A turn Claude wrote is sent back as it came (its text and tool_use blocks), when this process still holds it. Thinking blocks are
    // left out: Claude binds each to the system prompt it was made under, and the forced-first-call turn changes that prompt.
    if (role === 'assistant' && c._claude) { const keep = c._claude.filter((b) => b.type !== 'thinking' && b.type !== 'redacted_thinking'); for (const b of keep) if (b.type === 'tool_use') pending.push({ id: b.id, name: b.name }); push('assistant', keep); continue; }
    const results = []; const rest = [];
    for (const p of c.parts || []) {
      if (p.functionCall) { const id = p.functionCall.id || `toolu_${String(++n).padStart(6, '0')}`; pending.push({ id, name: p.functionCall.name }); rest.push({ type: 'tool_use', id, name: p.functionCall.name, input: p.functionCall.args || {} }); }
      else if (p.functionResponse) { const f = p.functionResponse; const i = pending.findIndex((x) => (f.id ? x.id === f.id : x.name === f.name)); const id = i >= 0 ? pending.splice(i, 1)[0].id : f.id || `toolu_${String(++n).padStart(6, '0')}`; const out = f.response?.result ?? f.response ?? {};
        results.push({ type: 'tool_result', tool_use_id: id, content: typeof out === 'string' ? out : JSON.stringify(out) }); }
      else if (p.text) rest.push({ type: 'text', text: p.text });
    }
    push(role, [...results, ...rest]);
  }
  while (msgs.length && msgs[0].role !== 'user') msgs.shift();
  const decls = (body.tools || []).flatMap((t) => t.functionDeclarations || []);
  const out = { model: rt.model, max_tokens: +process.env.ANTHROPIC_MAX_TOKENS || 16000, messages: msgs };
  if (system.trim()) out.system = system;
  if (decls.length) {
    out.tools = decls.map((d) => ({ name: d.name, description: d.description || d.name, input_schema: d.parameters ? { ...d.parameters } : { type: 'object', properties: {} } }));
    out.tool_choice = mode === 'NONE' ? { type: 'none' } : { type: 'auto' };
  }
  // Low effort keeps an answer quick; ANTHROPIC_EFFORT raises it. Temperature is not sent: these models take their own.
  out.output_config = { effort: process.env.ANTHROPIC_EFFORT || 'low' };
  const schema = body.generationConfig?.responseSchema;
  if (schema) out.output_config.format = { type: 'json_schema', schema: closed(schema) };
  return out;
}

/** A Messages API answer as a Gemini-shaped one. */
export function fromClaude(j) {
  const parts = [];
  for (const b of j.content || []) {
    if (b.type === 'text' && b.text) parts.push({ text: b.text });
    else if (b.type === 'tool_use') parts.push({ functionCall: { name: b.name, args: b.input || {}, id: b.id } });
  }
  const content = { role: 'model', parts };
  Object.defineProperty(content, '_claude', { value: (j.content || []).filter((b) => b.type !== 'text' || b.text), enumerable: false });
  return { candidates: [{ content, finishReason: j.stop_reason }], usageMetadata: { promptTokenCount: j.usage?.input_tokens, candidatesTokenCount: j.usage?.output_tokens } };
}

// Claude's busy and overloaded answers are the model's busy answer (503); a key it does not accept is a 403, as Gemini's is.
const status = (s) => (s === 401 ? 403 : s === 529 || (s >= 500 && s !== 500) ? 503 : s);

/** One model call on one route, answered like fetch: `ok`, `status`, `text()`, `json()` (always Gemini-shaped). */
export async function callModel(rt, body, { fetchImpl = fetch, signal } = {}) {
  if (rt.provider !== 'anthropic') return fetchImpl(`${geminiApi()}/${rt.model}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': rt.key }, body: JSON.stringify(body), ...(signal ? { signal } : {}) });
  const r = await fetchImpl(`${anthropicApi()}/v1/messages`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': rt.key, 'anthropic-version': '2023-06-01' }, body: JSON.stringify(toClaude(body, rt)), ...(signal ? { signal } : {}) });
  const raw = await r.text();
  return { ok: r.ok, status: status(r.status), text: async () => raw, json: async () => fromClaude(JSON.parse(raw)) };
}
