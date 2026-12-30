import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Text } from 'react-native-svg';
import { place } from '@/engine/catalog';
import { fit, project } from '@/engine/map-view';
import { fonts, ROUTE, useColors } from '@/theme';
import { shapesIn } from './land';

/** The route as one drawn line over soft land: real positions, one colour for each country. */
export function RouteSketch({ ids, width, height, label, numbered, names, dotsOnly }: { ids: string[]; width: number; height: number; label: string; numbered?: boolean; /** Places that are not a route: no line between them. */ dotsOnly?: boolean; /** Name each stop, and draw the way as a dashed line. */ names?: boolean }) {
  const c = useColors();
  const { view, dots, line, shapes } = useMemo(() => {
    const at = ids.map((id) => place(id)!), v = fit(at.map((p) => p.at), { w: width, h: height }, 1.5), pt = at.map((p) => { const [x, y] = project(p.at); return [(x - v.x) * v.k, (y - v.y) * v.k] as const; }), lands = [...new Set(at.map((p) => p.country))];
    let d = '';
    pt.forEach((q, i) => { if (!i) { d = `M${q[0]} ${q[1]}`; return; } const o = pt[i - 1], dx = q[0] - o[0], dy = q[1] - o[1], b = i % 2 ? 0.16 : -0.16; d += `Q${(q[0] + o[0]) / 2 - dy * b} ${(q[1] + o[1]) / 2 + dx * b} ${q[0]} ${q[1]}`; });
    return { view: v, line: d, dots: pt.map((q, i) => ({ q, color: ROUTE[lands.indexOf(at[i].country) % ROUTE.length] })), shapes: shapesIn(v, width, height) };
  }, [ids, width, height]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width, height, backgroundColor: c.sea, direction: 'ltr', overflow: 'hidden' }}>
      <Svg width={width} height={height}>
        <G transform={`scale(${view.k}) translate(${-view.x} ${-view.y})`}>{shapes.map((o, i) => <Path key={i} d={o.d} fill={c.land} stroke={c.coast} strokeWidth={0.8 / view.k} strokeLinejoin="round" />)}</G>
        <Path d={dotsOnly ? '' : line} fill="none" stroke={c.good} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={names ? '7 6' : undefined} />
        {dots.map((o, i) => <Circle key={i} cx={o.q[0]} cy={o.q[1]} r={numbered ? 9 : 4.5} fill={o.color} stroke="#fff" strokeWidth={1.5} />)}
        {names ? dots.map((o, i) => {
          const right = o.q[0] < width / 2, at = { x: o.q[0] + (right ? 13 : -13), y: o.q[1] + 4, fontSize: 13, fontFamily: fonts.bold, textAnchor: right ? ('start' as const) : ('end' as const) }, name = place(ids[i])!.name.replace(/ \(.*/, '');
          // Drawn twice: a soft edge first, so the name stays readable over the line.
          return <G key={`t${i}`}><Text {...at} fill={c.card} stroke={c.card} strokeWidth={4}>{name}</Text><Text {...at} fill={c.ink}>{name}</Text></G>;
        }) : null}
        {numbered ? dots.map((o, i) => <Text key={`n${i}`} x={o.q[0]} y={o.q[1] + 3.5} fill="#fff" fontSize={10} fontWeight="bold" textAnchor="middle">{i + 1}</Text>) : null}
      </Svg>
    </View>
  );
}
