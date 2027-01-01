import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { placeSaved, readBackup, readSpots, writeBackup, type Files, type ReadResult } from '../engine/backup';
import { today } from '../engine/dates';
import { dropFile, dropShared, readBase64, readText, writeBase64, writeShared } from './files';
import { filesOf, type AppState } from './model';
import { planAll } from './notifications';
import { getState, update } from './store';

/** Words only, with the documents, or with the diary photos too. */
export type BackupKind = 'words' | 'documents' | 'all';
/** Opens the share sheet with one backup file. With documents, the file holds the passport too. */
export async function shareBackup(kind: BackupKind) {
  const s = getState(), files: Files = {}, people = s.people.map((p) => ({ ...p, documents: kind === 'words' ? [] : p.documents, diary: kind === 'all' ? p.diary : p.diary.map((d) => ({ ...d, photos: [] })) }));
  for (const d of people.flatMap(filesOf)) { const b = await readBase64(d); if (b) files[d.id] = b; }
  const state: AppState = { ...s, people };
  const uri = await writeShared(`the-big-trip-${today()}.json`, writeBackup(state, files));
  try { if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/json', UTI: 'public.json' }); } finally { setTimeout(() => dropShared(uri), 60000); }
}

export async function chooseBackup(): Promise<ReadResult | { spots: number } | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'public.json', 'text/plain'], copyToCacheDirectory: true });
  if (r.canceled) return null;
  const uri = r.assets[0].uri;
  try {
    const raw = await readText(uri), at = readSpots(raw);
    if (!at) return readBackup(raw);
    update((s) => ({ ...s, people: placeSaved(s.people, at) }));
    return { spots: getState().people.flatMap((p) => p.saved).filter((x) => x.at).length };
  } catch { return { ok: false }; } finally { dropShared(uri); }
}

/** Writes the new files first and only then swaps, so a failure in the middle keeps what was there. */
export async function restore(r: Extract<ReadResult, { ok: true }>) {
  const old = getState().people.flatMap(filesOf), fresh = r.state.people.flatMap(filesOf);
  for (const d of fresh) await writeBase64(d, r.files[d.id]);
  update(() => ({ ...r.state, started: true }));
  const keep = new Set(fresh.map((d) => d.id));
  old.filter((d) => !keep.has(d.id)).forEach(dropFile);
  await planAll();
}
