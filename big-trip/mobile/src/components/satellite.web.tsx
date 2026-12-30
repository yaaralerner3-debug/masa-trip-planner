import type { Pin } from './pin';
import { Note } from './ui';

export const hasSatellite = true;
export function Satellite(_: { list: Pin[]; line: Pin[]; focus?: Pin; small?: 'still' | 'move' }) { return <Note>{'\n\n\n\n\n\n\n\n'}מפת הלוויין מופיעה רק באייפון.</Note>; }
