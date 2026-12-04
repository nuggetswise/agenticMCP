// Page events from the hosted pages (4 December 2026): where cold viewers of the Intelligence overview and its prototypes
// stop. A page posts one event per viewer action: role chosen, run started, run finished, Aviator asked. Only allow-listed
// fields are kept; nothing identifies a person (the session id is random per browser tab). Events live in memory (the last
// MAX) and each one is also written to the server log as one `page_event` JSON line, so Render's logs keep them across
// restarts. GET /events/summary reports counts per page, run and role, and the last event of each session.

export const KINDS = ['role_chosen', 'run_started', 'run_finished', 'aviator_asked'];
const MAX = 5000;
const ID = /^[a-z0-9-]{1,40}$/;
const ROLES = ['retailer', 'supplier', 'both'];

const store = [];

/** Checks and trims one posted event; returns null when it is not a page event. */
export function clean(body, now = new Date()) {
  if (!body || typeof body !== 'object') return null;
  const kind = String(body.kind || ''); if (!KINDS.includes(kind)) return null;
  const page = String(body.page || '').toLowerCase(); if (!ID.test(page)) return null;
  const session = String(body.session || ''); if (!/^[a-z0-9]{8,32}$/.test(session)) return null;
  const e = { at: now.toISOString(), kind, page, session };
  const role = String(body.role || '').toLowerCase(); if (ROLES.includes(role)) e.role = role;
  const run = String(body.run || '').toLowerCase(); if (run && ID.test(run)) e.run = run;
  const step = Number(body.step); if (Number.isInteger(step) && step >= 0 && step < 20) e.step = step;
  if (kind === 'aviator_asked') e.suggested = body.suggested === true;
  return e;
}

export function record(e) { store.push(e); if (store.length > MAX) store.splice(0, store.length - MAX); console.log('page_event ' + JSON.stringify(e)); }

export function summary() {
  const count = (key) => store.reduce((m, e) => { const k = key(e); if (k) m[k] = (m[k] || 0) + 1; return m; }, {});
  const last = new Map(); for (const e of store) last.set(e.session, e);
  const runs = {};
  for (const e of store) if (e.run && (e.kind === 'run_started' || e.kind === 'run_finished')) {
    const r = runs[e.run] || (runs[e.run] = { page: e.page, started: 0, finished: 0 }); if (e.kind === 'run_started') r.started += 1; else r.finished += 1;
  }
  return {
    since: store.length ? store[0].at : null, events: store.length, sessions: last.size,
    by_kind: count((e) => e.kind), by_page: count((e) => e.page), roles_chosen: count((e) => (e.kind === 'role_chosen' ? e.role : null)),
    runs, aviator_asked: count((e) => (e.kind === 'aviator_asked' ? e.page : null)),
    where_sessions_stop: [...last.values()].reduce((m, e) => { const k = [e.page, e.kind, e.run || '', e.step != null ? 'step ' + e.step : ''].filter(Boolean).join(' · '); m[k] = (m[k] || 0) + 1; return m; }, {}),
  };
}

export function reset() { store.length = 0; }
