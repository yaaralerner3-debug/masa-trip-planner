// Before a Mac is started: are the keys there, does Apple accept them, and are the app's identifiers registered.
// The log is public, so nothing personal is printed.
import { createPrivateKey, sign } from 'node:crypto';
import { appendFileSync, readFileSync } from 'node:fs';
import { pem, shape } from './key.mjs';

const app = JSON.parse(readFileSync(new URL('../../app.json', import.meta.url), 'utf8')).expo;
const names = ['APPLE_KEY_ID', 'APPLE_ISSUER_ID', 'APPLE_KEY', 'APPLE_TEAM_ID', 'TRIP_URL', 'TRIP_KEY'];
const env = Object.fromEntries(names.map((n) => [n, (process.env[n] ?? '').trim()]));
const out = (ready) => { if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `ready=${ready}\n`); };
const missing = names.filter((n) => !env[n]);
if (missing.length) { console.log(`::notice::Still missing: ${missing.join(', ')}`); out(false); process.exit(0); }

const b64 = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
export function token(now = Math.floor(Date.now() / 1000)) {
  const head = `${b64({ alg: 'ES256', kid: env.APPLE_KEY_ID, typ: 'JWT' })}.${b64({ iss: env.APPLE_ISSUER_ID, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`;
  return `${head}.${sign('sha256', Buffer.from(head), { key: createPrivateKey(env.APPLE_KEY), dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
}
let jwt;
try { env.APPLE_KEY = pem(env.APPLE_KEY) ?? ''; jwt = token(); } catch { console.log(`::error::APPLE_KEY is not the text of the key file. Saved: ${shape(process.env.APPLE_KEY)}`); process.exit(1); }
async function api(path, body) {
  const r = await fetch(`https://api.appstoreconnect.apple.com/v1/${path}`, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${jwt}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { console.log(`::error::Apple answered ${r.status} for ${path.split('?')[0]}: ${(j.errors ?? []).map((e) => e.code).join(', ')}`); process.exit(1); }
  return j;
}
const main = app.ios.bundleIdentifier, widget = app.plugins.find((p) => p[0] === 'expo-widgets')[1].bundleIdentifier;
const have = new Set((await api(`bundleIds?filter[identifier]=${main}&limit=200`)).data.map((x) => x.attributes.identifier));
for (const [id, name] of [[main, 'Mizracha'], [widget, 'Mizracha widget']]) {
  if (have.has(id)) { console.log(`${id}: registered`); continue; }
  await api('bundleIds', { data: { type: 'bundleIds', attributes: { identifier: id, name, platform: 'IOS' } } });
  console.log(`${id}: registered now`);
}
const record = (await api(`apps?filter[bundleId]=${main}`)).data.length > 0;
console.log(record ? 'The app exists in App Store Connect.' : '::notice::The keys work. The app still has to be created in App Store Connect.');
out(record);
