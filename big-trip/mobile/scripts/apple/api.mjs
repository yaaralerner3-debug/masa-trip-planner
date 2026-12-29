// The App Store Connect API with the team key. The log is public: print codes, never values.
import { createPrivateKey, sign } from 'node:crypto';
import { pem } from './key.mjs';

const b64 = (x) => Buffer.from(JSON.stringify(x)).toString('base64url');
export const clean = (n) => (process.env[n] ?? '').trim();
function token() {
  const now = Math.floor(Date.now() / 1000), head = `${b64({ alg: 'ES256', kid: clean('APPLE_KEY_ID'), typ: 'JWT' })}.${b64({ iss: clean('APPLE_ISSUER_ID'), iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`;
  return `${head}.${sign('sha256', Buffer.from(head), { key: createPrivateKey(pem(process.env.APPLE_KEY) ?? ''), dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
}
export class AppleError extends Error { constructor(status, path, errors) { super(`Apple answered ${status} for ${path.split('?')[0]}: ${errors.map((e) => `${e.code} (${e.detail ?? e.title})`).join(', ')}`); this.status = status; } }
export async function api(path, { method = 'GET', body } = {}) {
  const r = await fetch(`https://api.appstoreconnect.apple.com/v1/${path}`, { method, headers: { authorization: `Bearer ${token()}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const j = r.status === 204 ? {} : await r.json().catch(() => ({}));
  if (!r.ok) throw new AppleError(r.status, path, j.errors ?? []);
  return j;
}
