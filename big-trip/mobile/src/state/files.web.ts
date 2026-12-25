import type { DocumentEntry } from './model';

/** Stand-in for checking the screens in a browser: files stay in memory only. */
const kept = new Map<string, string>();
const toBase64 = async (uri: string) => {
  const bytes = new Uint8Array(await (await fetch(uri)).arrayBuffer());
  let s = '';
  bytes.forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s);
};
export async function keepFile(d: DocumentEntry, uri: string) { kept.set(d.id, await toBase64(uri)); }
export const fileUri = (d: DocumentEntry) => (kept.has(d.id) ? `data:${d.type};base64,${kept.get(d.id)}` : null);
export function dropFile(d: DocumentEntry) { kept.delete(d.id); }
export const readBase64 = async (d: DocumentEntry) => kept.get(d.id) ?? null;
export async function writeBase64(d: DocumentEntry, data: string) { kept.set(d.id, data); }
export async function openFile(_: DocumentEntry) {}
export const readText = async (uri: string) => (await fetch(uri)).text();
export async function writeShared(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  return url;
}
export function dropShared(uri: string) { URL.revokeObjectURL(uri); }
