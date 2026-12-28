// The key as Apple's file has it, also when the line breaks or the BEGIN and END lines were lost on the way.
export function pem(raw) {
  const body = String(raw ?? '').replace(/-+ *(BEGIN|END)[A-Z ]*-+/g, '').replace(/\\n/g, '').replace(/\s+/g, '');
  return /^MIG[A-Za-z0-9+/]{150,300}={0,2}$/.test(body) ? `-----BEGIN PRIVATE KEY-----\n${body.match(/.{1,64}/g).join('\n')}\n-----END PRIVATE KEY-----\n` : null;
}
/** What is saved, without showing any of it. The log is public. */
export const shape = (raw) => { const s = String(raw ?? ''); return `${s.length} characters, ${s.split('\n').length} lines, BEGIN ${/BEGIN/.test(s) ? 'yes' : 'no'}, END ${/END/.test(s) ? 'yes' : 'no'}, looks like a file name ${/AuthKey|\.p8/.test(s) ? 'yes' : 'no'}`; };
if (process.argv[2] === 'write') process.stdout.write(pem(process.env.APPLE_KEY) ?? '');
