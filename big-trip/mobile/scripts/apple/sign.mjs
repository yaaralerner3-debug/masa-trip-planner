// Everything needed to sign for TestFlight, made for one run and taken back at the end.
//   prepare <dir>   a distribution certificate and the two profiles
//   cleanup <dir>   removes exactly what prepare made
//   rehearse        both, to know it works before a Mac is started
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { api } from './api.mjs';

const app = JSON.parse(readFileSync(new URL('../../app.json', import.meta.url), 'utf8')).expo;
const widget = app.plugins.find((p) => p[0] === 'expo-widgets')[1];
export const GROUP = widget.groupIdentifier;
const APPS = [{ id: app.ios.bundleIdentifier, needs: ['APP_GROUPS', 'PUSH_NOTIFICATIONS'] }, { id: widget.bundleIdentifier, needs: ['APP_GROUPS'] }];
const state = (dir) => join(dir, 'made.json');
const save = (dir, made) => writeFileSync(state(dir), JSON.stringify(made));

async function prepare(dir) {
  mkdirSync(dir, { recursive: true });
  const made = { profiles: [], certificate: null, names: {} };
  save(dir, made);
  execFileSync('openssl', ['req', '-new', '-newkey', 'rsa:2048', '-nodes', '-keyout', join(dir, 'dist.key'), '-out', join(dir, 'dist.csr'), '-subj', '/CN=mizrachuli ci'], { stdio: 'ignore' });
  const cert = (await api('certificates', { method: 'POST', body: { data: { type: 'certificates', attributes: { certificateType: 'DISTRIBUTION', csrContent: readFileSync(join(dir, 'dist.csr'), 'utf8') } } } })).data;
  made.certificate = cert.id;
  save(dir, made);
  writeFileSync(join(dir, 'dist.cer'), Buffer.from(cert.attributes.certificateContent, 'base64'));
  console.log('certificate made');
  const missing = [];
  for (const a of APPS) {
    const found = (await api(`bundleIds?filter[identifier]=${a.id}&limit=200`)).data.find((x) => x.attributes.identifier === a.id);
    if (!found) throw new Error(`${a.id} is not registered`);
    const have = (await api(`bundleIds/${found.id}/bundleIdCapabilities`)).data.map((x) => x.attributes.capabilityType);
    for (const c of a.needs.filter((c) => !have.includes(c))) {
      await api('bundleIdCapabilities', { method: 'POST', body: { data: { type: 'bundleIdCapabilities', attributes: { capabilityType: c }, relationships: { bundleId: { data: { type: 'bundleIds', id: found.id } } } } } });
      console.log(`${a.id}: ${c} switched on`);
    }
    const name = `mizrachuli ci ${a.id} ${Date.now()}`;
    const p = (await api('profiles', { method: 'POST', body: { data: { type: 'profiles', attributes: { name, profileType: 'IOS_APP_STORE' }, relationships: { bundleId: { data: { type: 'bundleIds', id: found.id } }, certificates: { data: [{ type: 'certificates', id: cert.id }] } } } } })).data;
    made.profiles.push(p.id);
    made.names[a.id] = name;
    save(dir, made);
    const file = Buffer.from(p.attributes.profileContent, 'base64');
    writeFileSync(join(dir, `${p.attributes.uuid}.mobileprovision`), file);
    const ok = file.toString('latin1').includes(`<string>${GROUP}</string>`);
    console.log(`${a.id}: profile made, shared group ${ok ? 'included' : 'MISSING'}`);
    if (!ok) missing.push(a.id);
    // Only the group names, which are public in app.json: enough to tell an empty list from another group.
    const inside = file.toString('latin1').match(/<key>com\.apple\.security\.application-groups<\/key>\s*(<array\/>|<array>[\s\S]*?<\/array>)/);
    console.log(`${a.id}: groups in the profile: ${inside ? inside[1].replace(/\s+/g, '') : 'no entry at all'}`);
  }
  return missing;
}
async function cleanup(dir) {
  let made;
  try { made = JSON.parse(readFileSync(state(dir), 'utf8')); } catch { return; }
  for (const [path, id] of [...made.profiles.map((id) => ['profiles', id]), ...(made.certificate ? [['certificates', made.certificate]] : [])]) {
    try { await api(`${path}/${id}`, { method: 'DELETE' }); } catch (e) { console.log(`::warning::${e.message}`); }
  }
  console.log('temporary certificate and profiles removed');
}

const [what, dir = mkdtempSync(join(tmpdir(), 'sign-'))] = process.argv.slice(2);
try {
  if (what === 'cleanup') await cleanup(dir);
  else {
    let missing;
    try { missing = await prepare(dir); } finally { if (what === 'rehearse') await cleanup(dir); }
    if (missing.length) { console.log(`::error::The shared group ${GROUP} is not attached to: ${missing.join(', ')}`); process.exit(2); }
    if (what === 'prepare') writeFileSync(join(dir, 'names.json'), readFileSync(state(dir)));
  }
} catch (e) { console.log(`::error::${e.message}`); process.exit(1); }
