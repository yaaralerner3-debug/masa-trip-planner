import * as Clipboard from 'expo-clipboard';
import type { Place } from '@/engine/catalog';
import { brief, consultLink } from '@/engine/consult';
import { today } from '@/engine/dates';
import { currentPerson, getState } from '@/state/store';
import { openUrl } from './open';

/** Copies the question with the details of the trip, and opens Claude. The copy is there because Claude does not promise to fill the text by itself. */
export async function consult(question: string, about?: Place) {
  const s = getState(), text = brief(question, s, currentPerson(s), today(), about);
  await Clipboard.setStringAsync(text).catch(() => false);
  await openUrl(consultLink(text));
}
