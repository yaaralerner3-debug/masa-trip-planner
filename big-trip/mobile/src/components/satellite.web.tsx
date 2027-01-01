import type { Pin } from './pin';
import { Note } from './ui';

export const hasSatellite = true;
export function Satellite(_: { list: Pin[]; points?: { list: Pin[]; always?: boolean }; line: Pin[]; focus?: Pin; small?: 'still' | 'move'; open?: Pin[]; onOpen?: (items: Pin[]) => void; onClose?: (close: boolean) => void }) { return <Note>{'\n\n\n\n\n\n\n\n'}מפת הלוויין מופיעה רק באייפון.</Note>; }
