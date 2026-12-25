import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { today } from '../engine/dates';
import { dropShared, keepFile } from './files';
import type { DocumentEntry } from './model';
import { newId } from './store';

const LONG_SIDE = 1600;
/** A smaller copy for the diary. The photo in the phone's own album is never touched. */
async function keepSmall(a: ImagePicker.ImagePickerAsset): Promise<DocumentEntry> {
  const work = ImageManipulator.manipulate(a.uri);
  if (Math.max(a.width, a.height) > LONG_SIDE) work.resize(a.width >= a.height ? { width: LONG_SIDE } : { height: LONG_SIDE });
  const small = await (await work.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.75 });
  const d: DocumentEntry = { id: newId(), kind: 'diary', name: 'תמונה מהיומן', type: 'image/jpeg', size: Math.round(small.width * small.height * 0.18), date: today() };
  await keepFile(d, small.uri);
  dropShared(small.uri);
  return d;
}
export async function choosePhotos(): Promise<DocumentEntry[]> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 10, quality: 1 }), out: DocumentEntry[] = [];
  if (!r.canceled) for (const a of r.assets) out.push(await keepSmall(a));
  return out;
}
/** Null when the camera is not allowed. */
export async function takePhoto(): Promise<DocumentEntry[] | null> {
  if (!(await ImagePicker.requestCameraPermissionsAsync()).granted) return null;
  const r = await ImagePicker.launchCameraAsync({ quality: 1 });
  return r.canceled ? [] : [await keepSmall(r.assets[0])];
}
