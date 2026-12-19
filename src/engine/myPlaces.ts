// "המקומות שלי": read a saved-places list (the text export with country sections, or one place per
// line, or Google Maps links), place each one approximately on the map by the area it is in, and
// merge duplicates. Nothing is looked up online: a pin is the centre of the city/area, not the address.
import type { MyPlace, MyPlaceType } from '../types';
import { ALL, COUNTRIES, DEST } from '../data';
import { AREAS, EXTRA_COUNTRIES } from '../data/areas';

const TYPES: [string, MyPlaceType][] = [['אטרקציה', 'sight'], ['טבע', 'nature'], ['בית קפה', 'cafe'], ['מסעדה', 'food'], ['חנות', 'shop'], ['מלון', 'stay'], ['אחר', 'other']];
export const MYTYPE_HE: Record<MyPlaceType, string> = { sight: '🏛️ אטרקציה', nature: '🌿 טבע', cafe: '☕ בית קפה', food: '🍜 מסעדה', shop: '🛍️ חנות', stay: '🛏️ לינה', other: '📍 אחר' };

export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const COUNTRY_BY_HE: Record<string, string> = { ...Object.fromEntries(COUNTRIES.map((c) => [c.he, c.id])), ...EXTRA_COUNTRIES };

// Addresses that point somewhere else than the section they're in (geocoding slips in the list).
const FOREIGN: [RegExp, string][] = [
  [/\b[A-Z]{2},? \d{5}\b|\b(WI|MA|ME|NH|CA|NY|TX),\s|\bMaine\b|New Hampshire/, 'הכתובת בארה״ב'],
  [/\bPH-\d|Philippines|Antipolo/, 'הכתובת בפיליפינים'],
  [/County Waterford|Ireland/, 'הכתובת באירלנד'],
  [/Türkiye|Turkey|Aydın|Kuşadası/, 'הכתובת בטורקיה'],
  [/,\s*TAS\b|Tasmania/, 'הכתובת בטסמניה'],
  [/Kalimantan/, 'הכתובת בקלימנטן, רחוק מבאלי'],
  [/^London, United Kingdom/, 'השם נקלט כ"לונדון"'],
];

interface Hit { he: string; c: string; dest?: string; lat?: number; lng?: number; len: number }
let index: { n: string; hit: Omit<Hit, 'len'> }[] | null = null;
function idx() {
  if (index) return index;
  index = [];
  for (const d of ALL) if (d.kind !== 'country') {
    const n = norm(d.en); if (n.length >= 3) index.push({ n, hit: { he: d.he, c: d.country, dest: d.id } });
  }
  for (const a of AREAS) for (const k of a.k) index.push({ n: norm(k), hit: { he: a.he, c: a.c, dest: a.dest, lat: a.lat, lng: a.lng } });
  return index;
}

/** The best-matching area for some text, preferring the expected country. Longest name wins. */
export function findArea(text: string, country?: string): Hit | null {
  const t = ' ' + norm(text) + ' ';
  let best: Hit | null = null;
  for (const { n, hit } of idx()) {
    if (country && hit.c !== country) continue;
    if (!t.includes(' ' + n + ' ') && !(n.length > 5 && t.includes(n))) continue;
    if (!best || n.length > best.len) best = { ...hit, len: n.length };
  }
  return best;
}

export interface Parsed { name: string; type: MyPlaceType; countryHe: string; where?: string; address?: string; desc?: string; unsure?: boolean; noAddress?: boolean; links: string[]; sources: number }

const isEnd = (l: string) => /^(פתיחה במפה|סרטון מקור)/.test(l);
const typeOf = (l: string): [MyPlaceType, string] | null => {
  for (const [he, t] of TYPES) if (l === he || l.startsWith(he + ' · ')) return [t, l.slice(he.length).replace(/^ · /, '')];
  return null;
};

/** Parse the list. Understands the exported format; falls back to "one place per line". */
export function parseList(text: string): Parsed[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out: Parsed[] = [];
  let country = '';
  let block: string[] = [];
  const header = /^(.+?) \(\d+ · /;
  const structured = lines.some((l) => header.test(l)) && lines.some(isEnd);
  if (!structured) {
    for (const l of lines) {
      const url = l.match(/https?:\/\/\S+/)?.[0];
      const name = l.replace(/https?:\/\/\S+/g, '').replace(/^[-•*\d.)\s]+/, '').trim();
      if (name || url) out.push({ name: name || decodeMapName(url!) || 'מקום', type: 'other', countryHe: '', links: url ? [url] : [], sources: 0 });
    }
    return out;
  }
  for (const l of lines) {
    const h = l.match(header);
    if (h) { country = h[1]; block = []; continue; }
    if (!country) continue;
    if (!isEnd(l)) { block.push(l); continue; }
    // end of a place
    const [name, second, ...rest] = block;
    block = [];
    if (!name || !second) continue;
    const t = typeOf(second);
    const p: Parsed = { name, type: t?.[0] ?? 'other', countryHe: country, where: t?.[1] || undefined, links: [...l.matchAll(/https?:\/\/\S+/g)].map((m) => m[0]), sources: (l.match(/סרטון מקור/g) ?? []).length };
    const body = t ? rest : [second, ...rest];
    const addr = body.shift();
    if (addr?.startsWith('כתובת לא אומתה')) p.noAddress = true; else p.address = addr;
    const desc: string[] = [];
    for (const b of body) { if (b.startsWith('זיהוי סביר')) p.unsure = true; else desc.push(b); }
    p.desc = desc.join(' ') || undefined;
    out.push(p);
  }
  return out;
}

function decodeMapName(url: string): string {
  const m = url.match(/\/place\/([^/@?]+)/) ?? url.match(/[?&]q(?:uery)?=([^&]+)/);
  return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
}
/** Coordinates written in a Google Maps link, if any (…/@lat,lng… or ?q=lat,lng). */
export function coordsFromLinks(links: string[]): [number, number] | null {
  for (const u of links) {
    const m = u.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) ?? u.match(/[?&](?:q|query|ll)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
    if (m) return [+m[1], +m[2]];
  }
  return null;
}

export function toPlace(p: Parsed, id: () => string): MyPlace {
  const country = COUNTRY_BY_HE[p.countryHe];
  const text = [p.where, p.address, p.name].filter(Boolean).join(' · ');
  const hit = country || !p.countryHe ? findArea(text, country) : null;
  const exact = coordsFromLinks(p.links);
  const suspicious = FOREIGN.find(([re]) => re.test(p.address ?? '') || (re.source.startsWith('^London') && re.test(p.name)))?.[1];
  const c = country ?? hit?.c;
  const d = hit?.dest ? DEST[hit.dest] : undefined;
  const cd = c ? DEST[c] : undefined;
  const place: MyPlace = {
    id: id(), key: norm(p.name) + '|' + (hit?.he ?? p.where ?? p.countryHe), name: p.name, type: p.type, countryHe: p.countryHe || (c ? DEST[c]?.he ?? '' : ''), country: c,
    areaHe: hit?.he, dest: hit?.dest, address: p.address, desc: p.desc, unsure: p.unsure, noAddress: p.noAddress, suspicious: exact ? undefined : suspicious,
    links: p.links, sources: p.sources, at: Date.now(), precision: 'none',
  };
  if (exact) { [place.lat, place.lng] = exact; place.precision = 'dest'; }
  else if (d) { place.lat = d.lat; place.lng = d.lng; place.precision = 'dest'; }
  else if (hit?.lat != null) { place.lat = hit.lat; place.lng = hit.lng; place.precision = 'area'; }
  else if (cd) { place.lat = cd.lat; place.lng = cd.lng; place.precision = 'country'; }
  if (exact) place.precision = 'dest';
  return place;
}

export interface ImportResult { added: MyPlace[]; merged: number; updated: number; total: number }
/** Merge a new list into what is saved: duplicates (same name in the same area) become one place. */
export function importPlaces(existing: MyPlace[], parsed: Parsed[], id: () => string): { list: MyPlace[]; res: ImportResult } {
  const out = [...existing];
  const orig = new Set(existing.map((p) => p.id));
  const addrKey = (p: MyPlace) => (p.address && norm(p.address).length > 20 ? p.type + '|' + norm(p.address) : '');
  let merged = 0, updated = 0;
  const addedIds = new Set<string>();
  for (const raw of parsed) {
    const p = toPlace(raw, id);
    // the same place: same name in the same area, or same type at the very same address
    const i = out.findIndex((o) => o.key === p.key || (!!addrKey(p) && addrKey(o) === addrKey(p)));
    if (i < 0) { out.push(p); addedIds.add(p.id); continue; }
    const o = out[i];
    if (orig.has(o.id)) { updated++; out[i] = { ...o, links: [...new Set([...o.links, ...p.links])] }; continue; }
    merged++;
    out[i] = { ...o, links: [...new Set([...o.links, ...p.links])], sources: o.sources + p.sources, dupes: (o.dupes ?? 0) + 1, unsure: o.unsure && p.unsure,
      desc: o.desc && p.desc && !o.desc.includes(p.desc) ? `${o.desc} · ${p.desc}` : o.desc ?? p.desc };
  }
  const added = out.filter((p) => addedIds.has(p.id));
  return { list: out, res: { added, merged, updated, total: parsed.length } };
}

export const mapsLink = (p: MyPlace) => p.links.find((u) => /google\.[^/]+\/maps|maps\.app\.goo|goo\.gl\/maps/.test(u))
  ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([p.name, p.address].filter(Boolean).join(', '))}`;
