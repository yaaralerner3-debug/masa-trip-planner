import { View } from 'react-native';
import { radius, space, useColors } from '@/theme';
import { Icon } from './icon';
import { T } from './ui';

type IconName = NonNullable<Parameters<typeof Icon>[0]['name']>;
/** What something is, in one picture and one word. The first that fits wins, the more particular before the general. */
const KINDS: [string, IconName, string][] = [
  ['diving', 'dive', 'צלילה'], ['surf', 'beach', 'גלישה'], ['beach', 'beach', 'חוף וים'], ['cooking', 'food', 'בישול'], ['food', 'food', 'אוכל'], ['motorbike', 'moto', 'אופנוע'], ['wildlife', 'paw', 'בעלי חיים'],
  ['trekking', 'trek', 'טרק והליכה'], ['spiritual', 'temple', 'מקדשים ורוח'], ['history', 'museum', 'היסטוריה'], ['courses', 'book', 'קורס'], ['party', 'party', 'לילה ומסיבות'], ['city', 'city', 'עיר'], ['culture', 'museum', 'תרבות'],
  ['relax', 'leaf', 'רגוע'], ['adventure', 'trek', 'הרפתקה'], ['nature', 'leaf', 'טבע'],
];
export const kindOf = (tags: string[] | undefined): [IconName, string] => { const k = KINDS.find(([t]) => tags?.includes(t)); return k ? [k[1], k[2]] : ['info', 'מקום']; };

export function Kind({ icon, word }: { icon: IconName; word: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: 6, backgroundColor: c.tint, borderRadius: radius.pill, paddingHorizontal: space.m, paddingVertical: 4 }}>
      <Icon name={icon} color={c.good} size={18} /><T kind="tiny" color="good">{word}</T>
    </View>
  );
}
export const KindOf = ({ tags }: { tags?: string[] }) => { const [icon, word] = kindOf(tags); return <Kind icon={icon} word={word} />; };
