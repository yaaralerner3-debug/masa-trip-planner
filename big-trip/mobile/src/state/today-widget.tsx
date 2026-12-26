import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import { widgetDays, type WidgetDay } from '../engine/widget';
import { palettes } from '../theme';
import { getState } from './store';

type Look = { ink: string; soft: string; good: string; card: string };
type Props = WidgetDay & { light: Look; dark: Look };

/** Drawn by iOS outside the app: nothing from this file can be used inside, only the props and the native parts. */
const TodayWidget = (props: Props, env: WidgetEnvironment) => {
  'widget';
  const c = env.colorScheme === 'dark' ? props.dark : props.light, family = env.widgetFamily, lock = family === 'accessoryRectangular', small = family === 'systemSmall';
  const room = lock ? 1 : small ? 2 : family === 'systemLarge' ? 7 : 3, all = props.lines || [], lines = all.slice(0, room), more = all.length - lines.length;
  const icon = { move: 'arrow.triangle.swap', book: 'ticket', do: 'mappin' } as const;
  const wide = frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' });
  if (lock) return (
    <VStack alignment="leading" spacing={1} modifiers={[wide, containerBackground('#00000000', 'widget'), widgetURL('thebigtrip://calendar')]}>
      <Text modifiers={[font({ weight: 'bold', size: 15 }), lineLimit(1), minimumScaleFactor(0.8)]}>{props.place}</Text>
      <Text modifiers={[font({ size: 13 }), lineLimit(2)]}>{lines.length ? lines[0].text : props.sub}</Text>
    </VStack>
  );
  return (
    <VStack alignment="leading" spacing={small ? 3 : 5} modifiers={[wide, containerBackground(c.card, 'widget'), widgetURL('thebigtrip://calendar')]}>
      <Text modifiers={[font({ size: 12, weight: 'medium', design: 'rounded' }), foregroundStyle(c.good), lineLimit(1)]}>{props.date}</Text>
      <Text modifiers={[font({ size: small ? 19 : 23, weight: 'bold', design: 'rounded' }), foregroundStyle(c.ink), lineLimit(1), minimumScaleFactor(0.7)]}>{props.place}</Text>
      <Text modifiers={[font({ size: 12, design: 'rounded' }), foregroundStyle(c.soft), lineLimit(2)]}>{props.sub}</Text>
      {family === 'systemLarge' ? null : <Spacer minLength={2} />}
      {lines.map((l, i) => (
        <HStack key={i} spacing={6}>
          <Image systemName={icon[l.kind]} size={12} color={c.good} />
          <Text modifiers={[font({ size: small ? 13 : 15, weight: l.kind === 'do' ? 'regular' : 'semibold', design: 'rounded' }), foregroundStyle(c.ink), lineLimit(1)]}>{l.text}</Text>
        </HStack>
      ))}
      {more > 0 ? <Text modifiers={[font({ size: 12, design: 'rounded' }), foregroundStyle(c.soft)]}>{'ועוד ' + more}</Text> : null}
    </VStack>
  );
};

const look = ({ ink, soft, good, card }: Look): Look => ({ ink, soft, good, card }), widget = createWidget<Props>('TodayWidget', TodayWidget);
let shown = '';
/** Hands the coming days to iOS, only when something in them changed. The trip itself stays in the app. */
export function refreshWidget() {
  try {
    const days = widgetDays(getState(), new Date()), text = JSON.stringify(days.map((d) => d.day));
    if (text === shown) return;
    widget.updateTimeline(days.map(({ date, day }) => ({ date, props: { ...day, light: look(palettes.light), dark: look(palettes.dark) } })));
    shown = text;
  } catch { /* a widget never stops the app */ }
}
