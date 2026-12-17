/**
 * The travellers' own photos. Compressed in the browser (max 1600px JPEG) and kept in IndexedDB,
 * which holds far more than localStorage. Nothing is uploaded anywhere.
 */
import { useEffect, useState } from 'react';

const DB = 'trip-planner-photos', STORE = 'photos';
let dbp: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((res, rej) => {
    const req = fn(d.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}
export const putPhoto = (id: string, blob: Blob) => tx('readwrite', (s) => s.put(blob, id));
export const getPhoto = (id: string) => tx<Blob | undefined>('readonly', (s) => s.get(id));
export const deletePhoto = (id: string) => tx('readwrite', (s) => s.delete(id));
export const hasPhoto = async (id: string) => !!(await tx<IDBValidKey | undefined>('readonly', (s) => s.getKey(id)));

export async function compress(file: File, max = 1600, quality = 0.82): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('compress failed'))), 'image/jpeg', quality));
}

export const blobToDataUrl = (b: Blob) => new Promise<string>((res, rej) => {
  const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = () => rej(r.error); r.readAsDataURL(b);
});
export const dataUrlToBlob = async (u: string) => (await fetch(u)).blob();

const urls = new Map<string, string>();
export function usePhotoUrl(id: string): string | null {
  const [u, setU] = useState<string | null>(urls.get(id) ?? null);
  useEffect(() => {
    if (urls.has(id)) { setU(urls.get(id)!); return; }
    let on = true;
    getPhoto(id).then((b) => { if (!b || !on) return; const x = URL.createObjectURL(b); urls.set(id, x); setU(x); }).catch(() => {});
    return () => { on = false; };
  }, [id]);
  return u;
}
