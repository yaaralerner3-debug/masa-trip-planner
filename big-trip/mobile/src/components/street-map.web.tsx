import type { Satellite } from './satellite';
import type { SpotKind } from '@/engine/spots';
import { Note } from './ui';

export function StreetMap(_: Omit<Parameters<typeof Satellite>[0], 'small'> & { own?: 'all' | SpotKind[] }) { return <Note>{'\n\n\n\n\n\n\n\n'}מפת הרחובות מופיעה רק באייפון.</Note>; }
