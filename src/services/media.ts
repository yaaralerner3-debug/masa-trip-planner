import { COVER_PHOTOS } from '../data/covers';
/**
 * Real, licensed media from Wikimedia (Wikipedia + Commons). Everything is fetched live in the
 * browser (CORS via origin=*) and shown with author + license attribution.
 * No images are invented or AI-generated.
 */
import type { Destination } from '../types';

export interface Media {
  url: string; thumb: string; page: string; title: string; author: string; license: string;
  kind: 'image' | 'video'; mime: string;
}

const cache = new Map<string, Promise<Media[]>>();
const UA = { 'Api-User-Agent': 'TripPlannerPrototype/1.0 (personal trip planning)' };

function strip(html?: string) {
  if (!html) return '';
  const div = document.createElement('div');
  div.innerHTML = html;
  return (div.textContent ?? '').trim().slice(0, 80);
}

async function api(host: string, params: Record<string, string>): Promise<any> {
  const q = new URLSearchParams({ format: 'json', origin: '*', ...params });
  const r = await fetch(`https://${host}/w/api.php?${q}`, { headers: UA });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

function toMedia(pages: any): Media[] {
  const out: Media[] = [];
  for (const pg of Object.values<any>(pages ?? {})) {
    const ii = pg.imageinfo?.[0];
    if (!ii) continue;
    const mime: string = ii.mime ?? '';
    const isVideo = mime.startsWith('video/');
    const isImg = mime === 'image/jpeg' || mime === 'image/png' || mime === 'image/webp';
    if (!isVideo && !isImg) continue;
    if (isImg && (ii.width < 500 || ii.height < 300)) continue; // icons, maps, logos
    const md = ii.extmetadata ?? {};
    const title: string = pg.title ?? '';
    if (/map|flag|logo|coat of arms|locator|diagram|icon|symbol|seal/i.test(title)) continue;
    out.push({
      url: ii.url, thumb: ii.thumburl ?? ii.url, page: ii.descriptionurl, title: title.replace(/^File:/, '').replace(/\.[a-z0-9]+$/i, ''),
      author: strip(md.Artist?.value) || 'Wikimedia Commons', license: strip(md.LicenseShortName?.value) || 'ראו בדף הקובץ',
      kind: isVideo ? 'video' : 'image', mime,
    });
  }
  return out;
}

const IIPROP = { prop: 'imageinfo', iiprop: 'url|mime|size|extmetadata', iiurlwidth: '960', iiextmetadatafilter: 'Artist|LicenseShortName' };

/** Landmark / landscape photos: images used in the Wikipedia article. */
export function articleImages(d: Destination): Promise<Media[]> {
  const key = 'a:' + d.wiki;
  if (!cache.has(key)) {
    cache.set(key, api('en.wikipedia.org', { action: 'query', generator: 'images', titles: d.wiki, gimlimit: '40', redirects: '1', ...IIPROP })
      .then((j) => toMedia(j.query?.pages).filter((m) => m.kind === 'image').slice(0, 14))
      .catch(() => []));
  }
  return cache.get(key)!;
}

/** "Ground truth" photos — buses, hostels, markets, trails, crowds: what travelling there actually looks like. */
export function experienceImages(d: Destination): Promise<Media[]> {
  const q = d.commonsQuery ?? d.en;
  const terms = d.kind === 'trek' ? ['trail', 'trekkers', 'camp', 'lodge'] : d.kind === 'island' || d.kind === 'beach'
    ? ['boat', 'street', 'beach people', 'hostel'] : ['street', 'market', 'bus', 'people', 'hostel'];
  const key = 'e:' + q;
  if (!cache.has(key)) {
    cache.set(key, Promise.all(terms.map((t) =>
      api('commons.wikimedia.org', { action: 'query', generator: 'search', gsrsearch: `filetype:bitmap ${q} ${t}`, gsrnamespace: '6', gsrlimit: '6', ...IIPROP })
        .then((j) => toMedia(j.query?.pages)).catch(() => [] as Media[]),
    )).then((lists) => dedupe(lists.flat()).slice(0, 18)));
  }
  return cache.get(key)!;
}

/** Freely-licensed videos on Wikimedia Commons. */
export function videos(d: Destination): Promise<Media[]> {
  const q = d.commonsQuery ?? d.en;
  const key = 'v:' + q;
  if (!cache.has(key)) {
    cache.set(key, api('commons.wikimedia.org', { action: 'query', generator: 'search', gsrsearch: `filetype:video ${q}`, gsrnamespace: '6', gsrlimit: '8', ...IIPROP, iiurlwidth: '640' })
      .then((j) => toMedia(j.query?.pages).filter((m) => m.kind === 'video')).catch(() => []));
  }
  return cache.get(key)!;
}

/** Single lead image for the swipe card (fast path: page summary). */
const leadCache = new Map<string, Promise<Media | null>>();
export function leadImage(d: Destination): Promise<Media | null> {
  if (!leadCache.has(d.wiki)) {
    leadCache.set(d.wiki, fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(d.wiki.replace(/ /g, '_'))}`, { headers: UA })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j?.originalimage ? ({
        url: j.originalimage.source, thumb: j.thumbnail?.source?.replace(/\/\d+px-/, '/960px-') ?? j.originalimage.source,
        page: j.content_urls?.desktop?.page ?? '', title: j.title, author: 'Wikipedia', license: 'ראו בדף הקובץ', kind: 'image', mime: 'image/jpeg',
      } as Media) : null)
      .catch(() => null));
  }
  return leadCache.get(d.wiki)!;
}

const isPhoto = (m: Media | null) => !!m && !/\.svg|flag_of|map|locator|orthographic|emblem|coat_of_arms/i.test(m.url);

/** Landscape photo for cards: the place's cover article first, then its own article; never a flag, map or emblem. */
export async function coverImage(d: Destination): Promise<Media | null> {
  const fixed = COVER_PHOTOS[d.id];
  if (fixed) return { url: fixed.url, thumb: fixed.url, page: fixed.page, title: d.en, author: fixed.author, license: fixed.license, kind: 'image', mime: 'image/jpeg' };
  if (d.cover) { const m = await leadImage({ ...d, wiki: d.cover }); if (isPhoto(m)) return m; }
  const m = await leadImage(d);
  return isPhoto(m) ? m : null;
}

function dedupe(ms: Media[]) {
  const seen = new Set<string>();
  return ms.filter((m) => (seen.has(m.url) ? false : (seen.add(m.url), true)));
}

export const youtubeSearch = (d: Destination, he = false) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(he ? `${d.he} טיול תרמילאים` : `${d.en} backpacking travel vlog`)}`;
