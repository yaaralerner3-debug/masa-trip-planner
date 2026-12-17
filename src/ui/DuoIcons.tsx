import { useId } from 'react';
import type { Kind, Mode } from '../types';

/**
 * Hand-drawn duotone icon set: a gradient body with a deep-ink detail layer and a light highlight,
 * so icons read as small illustrations rather than flat glyphs.
 */
type Part = { d: string; f?: 'g' | 'ink' | 'w' | 'w5' | 'none'; s?: 'ink' | 'w' | 'g'; sw?: number };
interface Def { c: [string, string]; p: Part[] }

const INK = 'var(--icon-ink, #2a2160)';

const D: Record<string, Def> = {
  // ---------- tabs
  compass: { c: ['#8b7cf6', '#f59eb5'], p: [
    { d: 'M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19z', f: 'g' },
    { d: 'M12 5.2a6.8 6.8 0 1 1 0 13.6 6.8 6.8 0 0 1 0-13.6z', f: 'w5' },
    { d: 'M15.6 8.4l-2.2 5-5 2.2 2.2-5z', f: 'ink' },
    { d: 'M15.6 8.4l-2.2 5-2.8-2.8z', f: 'w' },
    { d: 'M12 12.9a.9.9 0 1 0 0-1.8.9.9 0 0 0 0 1.8z', f: 'g' },
  ] },
  map: { c: ['#5ec6d8', '#8b7cf6'], p: [
    { d: 'M3 6.2l5.6-2.4 6.8 2.4 5.6-2.4v14l-5.6 2.4-6.8-2.4L3 20.2z', f: 'g' },
    { d: 'M8.6 3.8v14l6.8 2.4v-14z', f: 'w5' },
    { d: 'M15.2 6.6a3 3 0 0 1 3 3c0 2.2-3 5-3 5s-3-2.8-3-5a3 3 0 0 1 3-3z', f: 'ink' },
    { d: 'M15.2 8.4a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4z', f: 'w' },
  ] },
  route: { c: ['#ff9a8b', '#8b7cf6'], p: [
    { d: 'M6 17.5c0-4 12-3 12-8', f: 'none', s: 'g', sw: 2.4 },
    { d: 'M6 13a3.2 3.2 0 0 1 3.2 3.2C9.2 18.6 6 21.5 6 21.5s-3.2-2.9-3.2-5.3A3.2 3.2 0 0 1 6 13z', f: 'g' },
    { d: 'M18 2.5a3.2 3.2 0 0 1 3.2 3.2c0 2.4-3.2 5.3-3.2 5.3s-3.2-2.9-3.2-5.3A3.2 3.2 0 0 1 18 2.5z', f: 'ink' },
    { d: 'M6 15.1a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.2zM18 4.6a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.2z', f: 'w' },
  ] },
  clips: { c: ['#f9a43c', '#d62976'], p: [
    { d: 'M7.5 2.8h9a4.7 4.7 0 0 1 4.7 4.7v9a4.7 4.7 0 0 1-4.7 4.7h-9a4.7 4.7 0 0 1-4.7-4.7v-9a4.7 4.7 0 0 1 4.7-4.7z', f: 'g' },
    { d: 'M10 8.4l6 3.6-6 3.6z', f: 'w' },
    { d: 'M17.4 5.6a1 1 0 1 1 0 2 1 1 0 0 1 0-2z', f: 'w5' },
  ] },
  backpack: { c: ['#ffb38a', '#f06292'], p: [
    { d: 'M9 5V4a3 3 0 0 1 6 0v1', f: 'none', s: 'ink', sw: 1.8 },
    { d: 'M6.5 6h11a2.5 2.5 0 0 1 2.5 2.5V19a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 19V8.5A2.5 2.5 0 0 1 6.5 6z', f: 'g' },
    { d: 'M8 13.5h8a1 1 0 0 1 1 1v4.5H7v-4.5a1 1 0 0 1 1-1z', f: 'ink' },
    { d: 'M7 10h10', f: 'none', s: 'w', sw: 1.6 },
    { d: 'M11 15.5h2', f: 'none', s: 'w', sw: 1.6 },
  ] },
  bot: { c: ['#8b7cf6', '#5ec6d8'], p: [
    { d: 'M4.5 5h15A2.5 2.5 0 0 1 22 7.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.5V18h-1A2.5 2.5 0 0 1 2 15.5v-8A2.5 2.5 0 0 1 4.5 5z', f: 'g' },
    { d: 'M8 10.2a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6zM16 10.2a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6z', f: 'w' },
    { d: 'M18.5 1l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7z', f: 'ink' },
  ] },
  sparkle: { c: ['#ffd36e', '#ff8a65'], p: [
    { d: 'M10 2l1.9 5.1L17 9l-5.1 1.9L10 16l-1.9-5.1L3 9l5.1-1.9z', f: 'g' },
    { d: 'M18 13l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z', f: 'ink' },
  ] },
  // ---------- kinds
  city: { c: ['#7f7fd5', '#86a8e7'], p: [
    { d: 'M3 21V10l5-3v14zM9 21V4l7 3v14zM17 21v-9l4 2v7z', f: 'g' },
    { d: 'M11 8.5h1.5M13.5 8.5H15M11 11.5h1.5M13.5 11.5H15M11 14.5h1.5M13.5 14.5H15M5 12h1.5M5 15h1.5', f: 'none', s: 'w', sw: 1.4 },
    { d: 'M2 21h20', f: 'none', s: 'ink', sw: 1.8 },
  ] },
  village: { c: ['#f6a96b', '#f07167'], p: [
    { d: 'M3 11l7-6 7 6', f: 'ink' },
    { d: 'M5 10.5h10V20H5z', f: 'g' },
    { d: 'M8.5 14h3v6h-3z', f: 'ink' },
    { d: 'M16 13l3-2.5 3 2.5v7h-6z', f: 'g' },
    { d: 'M2 20.5h20', f: 'none', s: 'ink', sw: 1.6 },
  ] },
  island: { c: ['#43cea2', '#185a9d'], p: [
    { d: 'M2 18c2.5 0 2.5 1.5 5 1.5S9.5 18 12 18s2.5 1.5 5 1.5 2.5-1.5 5-1.5v3.5H2z', f: 'g' },
    { d: 'M5 18c1-2.6 4-4 7-4s6 1.4 7 4z', f: 'ink' },
    { d: 'M12 15c.4-3.2 0-6.6-1.2-9', f: 'none', s: 'ink', sw: 1.6 },
    { d: 'M10.8 6c-2.6-1-5 0-6 1.8 2.3-.6 4.2 0 6-1.8zM10.8 6c1.2-2.4 4-3 6-2-2.2.8-3.8 1.6-6 2zM10.8 6c2.6-.4 5 .8 5.6 2.8-2-.9-3.7-1.6-5.6-2.8z', f: 'g' },
  ] },
  reserve: { c: ['#56ab2f', '#a8e063'], p: [
    { d: 'M12 2.5l5.5 7.5h-3l4 5.5h-13l4-5.5h-3z', f: 'g' },
    { d: 'M12 6.5l2.6 3.5H9.4z', f: 'w5' },
    { d: 'M11 15.5h2V21h-2z', f: 'ink' },
    { d: 'M3 21h18', f: 'none', s: 'ink', sw: 1.6 },
  ] },
  beach: { c: ['#f7b733', '#fc4a1a'], p: [
    { d: 'M3.5 10.5a8.5 8.5 0 0 1 17 0z', f: 'g' },
    { d: 'M9 10.5c0-4 1.3-7 3-8.3 1.7 1.3 3 4.3 3 8.3', f: 'w5' },
    { d: 'M12 10.5V20', f: 'none', s: 'ink', sw: 1.8 },
    { d: 'M2 20.5c3-1.5 6-2 10-2s7 .5 10 2v1H2z', f: 'ink' },
  ] },
  trek: { c: ['#8e54e9', '#4776e6'], p: [
    { d: 'M1.5 20.5L9 8l4 6 2.5-3.5 7 10z', f: 'g' },
    { d: 'M9 8l2.4 3.6-1.4-.6-1 1.2-1-1.4-1.3.4z', f: 'w' },
    { d: 'M9 8V2.5', f: 'none', s: 'ink', sw: 1.6 },
    { d: 'M9 2.5h4.5l-1.2 1.4 1.2 1.4H9z', f: 'ink' },
    { d: 'M6 20.5c1.5-2 3-2.5 5-3s3.5-1.5 4-3', f: 'none', s: 'w', sw: 1.3 },
  ] },
  attraction: { c: ['#ee9ca7', '#b06ab3'], p: [
    { d: 'M12 2l9 5.2H3z', f: 'ink' },
    { d: 'M4 8.5h16v2H4z', f: 'g' },
    { d: 'M5.5 11h2.5v7H5.5zM10.75 11h2.5v7h-2.5zM16 11h2.5v7H16z', f: 'g' },
    { d: 'M3 18.5h18V21H3z', f: 'ink' },
  ] },
  country: { c: ['#ff9a8b', '#ff6a88'], p: [
    { d: 'M5 3v18.5', f: 'none', s: 'ink', sw: 2 },
    { d: 'M5.5 4c3-1.6 5.5 1.4 8.5 0s4.5-.8 6 0v9c-1.5-.8-3-1.4-6 0s-5.5-1.6-8.5 0z', f: 'g' },
    { d: 'M5.5 4c3-1.6 5.5 1.4 8.5 0v4.5c-3 1.4-5.5-1.6-8.5 0z', f: 'w5' },
  ] },
  // ---------- modes
  bus: { c: ['#5ec6d8', '#2f6fdf'], p: [
    { d: 'M6 3h12a3 3 0 0 1 3 3v11H3V6a3 3 0 0 1 3-3z', f: 'g' },
    { d: 'M5 7h14v5H5z', f: 'w5' },
    { d: 'M3 15h18v2.5H3zM5.5 17.5h3v2.5h-3zM15.5 17.5h3v2.5h-3z', f: 'ink' },
    { d: 'M7 14.2h.1M17 14.2h.1', f: 'none', s: 'w', sw: 2.4 },
  ] },
  flight: { c: ['#8b7cf6', '#f59eb5'], p: [
    { d: 'M21 4.5c.8.8-.2 2.6-1.6 4L16 12l2 8.2-2 1.8-3.9-7-3.4 3.2.4 2.8-1.6 1.4-1.6-3.7L2.3 17l1.4-1.6 2.8.4L9.7 12.4 2.8 8.5l1.8-2L12.8 8.5l3.5-3.4c1.4-1.4 3.9-1.4 4.7-.6z', f: 'g' },
    { d: 'M21 4.5c.8.8-.2 2.6-1.6 4L16 12l-3.5-3.5 3.8-3.4c1.4-1.4 3.9-1.4 4.7-.6z', f: 'ink' },
  ] },
  longhaul: { c: ['#8b7cf6', '#5ec6d8'], p: [
    { d: 'M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19z', f: 'g' },
    { d: 'M3 12h18M12 2.5c2.6 2.8 3.8 6 3.8 9.5S14.6 18.7 12 21.5M12 2.5C9.4 5.3 8.2 8.5 8.2 12s1.2 6.7 3.8 9.5', f: 'none', s: 'w', sw: 1.2 },
    { d: 'M16.5 3.8l3.2.4-1.8 2.7-1-1-1.4 1.3-.4-.9 1.3-1.4z', f: 'ink' },
  ] },
  train: { c: ['#43cea2', '#0e8a7e'], p: [
    { d: 'M7 2.5h10A3 3 0 0 1 20 5.5v10A3 3 0 0 1 17 18.5H7A3 3 0 0 1 4 15.5v-10A3 3 0 0 1 7 2.5z', f: 'g' },
    { d: 'M6.5 5.5h11v5h-11z', f: 'w5' },
    { d: 'M8 14.2h.1M16 14.2h.1', f: 'none', s: 'w', sw: 2.4 },
    { d: 'M8 18.5l-2.5 3M16 18.5l2.5 3M7 21.5h10', f: 'none', s: 'ink', sw: 1.8 },
  ] },
  boat: { c: ['#5ec6d8', '#185a9d'], p: [
    { d: 'M11 2.5v11H4.5z', f: 'g' },
    { d: 'M12.5 5.5l6 8h-6z', f: 'w5' },
    { d: 'M2.5 15h19l-2.5 4.5h-14z', f: 'ink' },
    { d: 'M2 21.5c2 0 2-1 4-1s2 1 4 1 2-1 4-1 2 1 4 1 2-1 4-1', f: 'none', s: 'g', sw: 1.6 },
  ] },
  jeep: { c: ['#f6a96b', '#8a5a2b'], p: [
    { d: 'M3 10l2.5-5h9l3 5H21v6.5H3z', f: 'g' },
    { d: 'M7 6.5h3.5V10H6zM12 6.5h2.2l1.8 3.5h-4z', f: 'w5' },
    { d: 'M7 15a2.6 2.6 0 1 1 0 5.2A2.6 2.6 0 0 1 7 15zM17 15a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2z', f: 'ink' },
    { d: 'M7 16.9a.7.7 0 1 1 0 1.4.7.7 0 0 1 0-1.4zM17 16.9a.7.7 0 1 1 0 1.4.7.7 0 0 1 0-1.4z', f: 'w' },
  ] },
  // ---------- facts
  sun: { c: ['#ffd36e', '#ff8a65'], p: [
    { d: 'M12 6.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11z', f: 'g' },
    { d: 'M12 1.5v2.5M12 20v2.5M1.5 12H4M20 12h2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8', f: 'none', s: 'ink', sw: 1.6 },
    { d: 'M10 9.5a3 3 0 0 1 3.5-.6', f: 'none', s: 'w', sw: 1.4 },
  ] },
  wallet: { c: ['#43cea2', '#5ec6d8'], p: [
    { d: 'M5 5h12.5a1.5 1.5 0 0 1 0 3H5', f: 'ink' },
    { d: 'M4.5 6h14A2.5 2.5 0 0 1 21 8.5v10a2.5 2.5 0 0 1-2.5 2.5h-14A2.5 2.5 0 0 1 2 18.5v-10A2.5 2.5 0 0 1 4.5 6z', f: 'g' },
    { d: 'M15.5 11.5H21v4h-5.5a2 2 0 0 1 0-4z', f: 'ink' },
    { d: 'M16 13.5h.1', f: 'none', s: 'w', sw: 2.2 },
  ] },
  calendar: { c: ['#ff9a8b', '#8b7cf6'], p: [
    { d: 'M5 4.5h14A2.5 2.5 0 0 1 21.5 7v12a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 19V7A2.5 2.5 0 0 1 5 4.5z', f: 'g' },
    { d: 'M2.5 7A2.5 2.5 0 0 1 5 4.5h14A2.5 2.5 0 0 1 21.5 7v3h-19z', f: 'ink' },
    { d: 'M7.5 2.5v4M16.5 2.5v4', f: 'none', s: 'ink', sw: 1.8 },
    { d: 'M7 13.5h2M11 13.5h2M15 13.5h2M7 17h2M11 17h2', f: 'none', s: 'w', sw: 1.8 },
  ] },
  people: { c: ['#f59eb5', '#8b7cf6'], p: [
    { d: 'M9 3.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z', f: 'g' },
    { d: 'M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5z', f: 'g' },
    { d: 'M16.5 5a3 3 0 1 1 0 6', f: 'none', s: 'ink', sw: 1.8 },
    { d: 'M17.5 13.6c2.4.6 4 2.9 4 5.9', f: 'none', s: 'ink', sw: 1.8 },
  ] },
  shield: { c: ['#43cea2', '#2f6fdf'], p: [
    { d: 'M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5z', f: 'g' },
    { d: 'M8.3 12l2.6 2.6 4.8-5', f: 'none', s: 'w', sw: 2 },
  ] },
};

export type DuoName = keyof typeof D | Kind | Mode;

export function Duo({ name, size = 24, className, title }: { name: DuoName; size?: number; className?: string; title?: string }) {
  const uid = useId().replace(/:/g, '');
  const def = D[name] ?? D.compass;
  const g = `url(#g${uid})`;
  const fill = (f?: Part['f']) => (f === 'g' ? g : f === 'ink' ? INK : f === 'w' ? '#fff' : f === 'w5' ? 'rgba(255,255,255,.45)' : 'none');
  const stroke = (s?: Part['s']) => (s === 'g' ? g : s === 'ink' ? INK : s === 'w' ? '#fff' : undefined);
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={`duo ${className ?? ''}`} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <defs>
        <linearGradient id={`g${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={def.c[0]} /><stop offset="1" stopColor={def.c[1]} />
        </linearGradient>
      </defs>
      {def.p.map((p, i) => (
        <path key={i} d={p.d} fill={fill(p.f)} stroke={stroke(p.s)} strokeWidth={p.sw} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

/** Kind badge: icon tile + label. */
export const kindGrad: Record<Kind, [string, string]> = Object.fromEntries(
  (['country', 'city', 'village', 'island', 'reserve', 'beach', 'trek', 'attraction'] as Kind[]).map((k) => [k, D[k].c]),
) as Record<Kind, [string, string]>;
