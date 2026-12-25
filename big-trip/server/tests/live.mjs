// Checks the real server with made-up data, as two invited phones and one stranger, and erases everything it made.
// node --env-file=mobile/.env.local server/tests/live.mjs
const U = process.env.EXPO_PUBLIC_TRIP_URL, K = process.env.EXPO_PUBLIC_TRIP_KEY;
let bad = 0;
const ok = (n, v, more = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : more); };
const send = async (path, { token, body, method = 'POST' } = {}) => { const r = await fetch(U + path, { method, headers: { apikey: K, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }), t = await r.text(); let b = null; try { b = t ? JSON.parse(t) : null; } catch { b = t; } return { s: r.status, b }; };
const enter = async () => { const r = await send('/auth/v1/signup', { body: {} }); if (!r.b?.access_token) { console.log('FAIL no anonymous sign-in', r.s, r.b?.error_code ?? r.b?.msg); process.exit(1); } return r.b.access_token; };
const rpc = (token, n, body = {}) => send(`/rest/v1/rpc/${n}`, { token, body }), read = (token, t = 'trips') => send(`/rest/v1/${t}?select=*`, { token, method: 'GET' });
const users = [];
try {
  for (let i = 0; i < 3; i++) users.push(await enter());
  const [a, b, c] = users, made = await rpc(a, 'create_trip', { p_doc: { test: 1 } }), trip = made.b;
  ok('creates a trip', made.s === 200, JSON.stringify(made)); if (made.s !== 200) throw new Error('stop');
  const code = (await rpc(a, 'invite', { p_trip: trip })).b;
  ok('makes a code', /^[A-Z2-9]{12}$/.test(code));
  ok('stranger sees nothing', (await read(c)).b?.length === 0);
  ok('stranger cannot save', (await rpc(c, 'save_trip', { p_trip: trip, p_rev: 1, p_doc: {} })).s === 403);
  ok('nobody can list codes', (await read(c, 'invites')).s >= 400);
  ok('nobody can write directly', (await send(`/rest/v1/trips?id=eq.${trip}`, { token: a, method: 'PATCH', body: { doc: {} } })).s >= 400);
  ok('without signing in nothing opens', (await read(undefined)).s >= 400 && (await rpc(undefined, 'join_trip', { p_code: code })).s >= 400);
  ok('the invited phone joins', (await rpc(b, 'join_trip', { p_code: code })).b === trip);
  ok('and sees the trip', (await read(b)).b?.[0]?.doc?.test === 1);
  ok('the code works once', (await rpc(c, 'join_trip', { p_code: code })).b === null);
  ok('saves', (await rpc(b, 'save_trip', { p_trip: trip, p_rev: 1, p_doc: { test: 2 } })).b === 2);
  ok('an old version does not overwrite', (await rpc(a, 'save_trip', { p_trip: trip, p_rev: 1, p_doc: { test: 3 } })).b === null && (await read(a)).b?.[0]?.doc?.test === 2);
} catch (e) { bad++; console.log('stopped', e.message); } finally { for (const u of users) { const r = await rpc(u, 'forget_me'); ok('cleaned up', r.s < 300, JSON.stringify(r)); } }
process.exit(bad ? 1 : 0);
