import { Directory, File, Paths } from 'expo-file-system';
import type { DocumentEntry } from './model';

/** Documents live only here, in the app's private folder on the phone. */
const folder = () => {
  const d = new Directory(Paths.document, 'documents');
  if (!d.exists) d.create({ intermediates: true });
  return d;
};
const EXTENSIONS: Record<string, string> = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/heic': 'heic', 'image/webp': 'webp' };
const fileOf = (d: DocumentEntry) => new File(folder(), `${d.id}.${EXTENSIONS[d.type] || 'jpg'}`);

export async function keepFile(d: DocumentEntry, uri: string) {
  await new File(uri).copy(fileOf(d));
}
export const fileUri = (d: DocumentEntry) => (fileOf(d).exists ? fileOf(d).uri : null);
export function dropFile(d: DocumentEntry) {
  const f = fileOf(d);
  if (f.exists) f.delete();
}
export const readBase64 = async (d: DocumentEntry) => (fileOf(d).exists ? fileOf(d).base64() : null);
export async function writeBase64(d: DocumentEntry, data: string) {
  await fileOf(d).write(data, { encoding: 'base64' });
}
export const openFile = (d: DocumentEntry) => File.preview(fileOf(d), { title: d.name, mimeType: d.type });
export const readText = (uri: string) => new File(uri).text();
/** A temporary copy for the share sheet. The previous one is erased first. */
export async function writeShared(name: string, text: string) {
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  await f.write(text);
  return f.uri;
}
export function dropShared(uri: string) {
  const f = new File(uri);
  if (f.exists) f.delete();
}
