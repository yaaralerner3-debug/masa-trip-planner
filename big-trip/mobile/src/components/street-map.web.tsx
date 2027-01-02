import type { Satellite } from './satellite';
import { Note } from './ui';

export function StreetMap(_: Omit<Parameters<typeof Satellite>[0], 'small'>) { return <Note>{'\n\n\n\n\n\n\n\n'}מפת הרחובות מופיעה רק באייפון.</Note>; }
