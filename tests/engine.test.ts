import { destPoint, legOptions, pickOption } from '../src/engine/transport';
import { describe, it, expect } from 'vitest';
import { validateData, DEST, PLACES, ALL } from '../src/data';
import { buildPlans, stayDays } from '../src/engine/optimizer';
import { EMPTY, DEFAULT_PROFILE } from '../src/store';
import type { AppState } from '../src/types';
import { diffDays } from '../src/engine/geo';

const st = (over: Partial<AppState> = {}): AppState => ({ ...EMPTY, profile: { ...DEFAULT_PROFILE, onboarded: true }, ...over });

describe('data', () => {
  it('is internally consistent', () => { expect(validateData()).toEqual([]); });
  it('every place has sane fields', () => {
    for (const d of PLACES) {
      expect(d.activities.length, d.id).toBeGreaterThan(0);
      expect(Math.abs(d.lat) <= 90 && Math.abs(d.lng) <= 180, d.id).toBe(true);
      expect(d.cost[0] <= d.cost[1] && d.cost[1] <= d.cost[2], d.id).toBe(true);
    }
  });
});

describe('stay days follow chosen activities', () => {
  it('more activities → more days, within min/max', () => {
    const d = DEST['chiang-mai'];
    const few = stayDays(d, [d.activities[0].id], DEFAULT_PROFILE).days;
    const many = stayDays(d, d.activities.map((a) => a.id), DEFAULT_PROFILE).days;
    expect(many).toBeGreaterThanOrEqual(few);
    expect(many).toBeLessThanOrEqual(d.stay.max);
    expect(few).toBeGreaterThanOrEqual(d.stay.min);
  });
});

describe('optimizer', () => {
  const choices = { 'chiang-mai': 'like', 'annapurna-circuit': 'must', 'kathmandu': 'like', 'luang-prabang': 'like', 'hanoi': 'like', 'pai': 'maybe', 'el-nido': 'like', 'bangkok': 'like' } as const;
  const plans = buildPlans(st({ choices: { ...choices } }));
  it('returns at least 3 alternatives', () => { expect(plans.length).toBeGreaterThanOrEqual(3); });
  it('every liked place is either scheduled or explained', () => {
    for (const p of plans) {
      for (const id of Object.keys(choices).filter((k) => choices[k as keyof typeof choices] !== 'maybe')) {
        const inRoute = p.stops.some((s) => s.id === id || s.dayTrips.includes(id));
        const ex = p.excluded.find((x) => x.id === id);
        expect(inRoute || (ex && ex.reasons.length && ex.needs.length), `${p.key}:${id}`).toBeTruthy();
      }
      expect(p.stops.some((s) => s.id === 'annapurna-circuit'), 'must').toBe(true);
      expect(p.legs.length).toBe(p.stops.length + 1);
      expect(p.maybes.find((m) => m.id === 'pai')?.addDays).toBeGreaterThan(0);
      for (const s of p.stops) { expect(s.whyDates.length).toBeGreaterThan(10); expect(s.whyDays.length).toBeGreaterThan(10); }
    }
  });
  it('keeps country blocks contiguous in the balanced plan', () => {
    const cs = plans[0].stops.map((s) => DEST[s.id].country);
    const switches = cs.filter((c, i) => i && c !== cs[i - 1]).length;
    expect(switches).toBeLessThanOrEqual(new Set(cs).size + 1);
  });
  it('respects a locked start date', () => {
    const p = buildPlans(st({ choices: { ...choices }, locks: { 'luang-prabang': { start: '2027-03-20', days: 3 } } }))[0];
    const u = p.stops.find((s) => s.id === 'luang-prabang')!;
    expect(Math.abs(diffDays(u.arrive, '2027-03-20'))).toBeLessThanOrEqual(1);
    expect(u.days).toBe(3);
  });
  it('drops places when the trip is too short and explains', () => {
    const p = buildPlans(st({ choices: { ...choices }, profile: { ...DEFAULT_PROFILE, tripDays: 20, onboarded: true } }))[0];
    expect(p.excluded.length).toBeGreaterThan(0);
    expect(p.totalDays).toBeLessThanOrEqual(26);
  });
  it('a liked country brings its core destinations', () => {
    const p = buildPlans(st({ choices: { vietnam: 'like' } }))[0];
    expect(p.stops.length).toBeGreaterThanOrEqual(2);
  });
});

import { flowCheck } from '../src/engine/flow';
import { EMPTY } from '../src/store';
describe('country flow check', () => {
  it('orders marked Vietnam places, gives days, legs and a verdict', () => {
    const s = { ...EMPTY, profile: { ...EMPTY.profile, startDate: '2027-02-01', tripDays: 40, onboarded: true },
      choices: { hanoi: 'like', 'ha-giang-loop': 'must', 'ninh-binh': 'like', 'hoi-an': 'like', 'da-lat': 'like' } } as const;
    const f = flowCheck(s as never, 'vietnam')!;
    expect(f.stops.length).toBe(5);
    expect(f.legs.length).toBe(4);
    expect(f.stops.every((x) => x.days >= 1)).toBe(true);
    expect(['smooth', 'ok', 'bumpy']).toContain(f.verdict);
    // geographic order: Hanoi area stops are adjacent, not split by the south
    const idx = (id: string) => f.stops.findIndex((x) => x.id === id);
    expect(Math.abs(idx('hanoi') - idx('ninh-binh'))).toBe(1);
    expect(flowCheck({ ...s, choices: {} } as never, 'vietnam')).toBeNull();
  });
});

describe('island transport', () => {
  it('Koh Phangan ↔ Koh Tao is a direct ferry, never a bus', () => {
    const opts = legOptions(destPoint(DEST['koh-phangan']), destPoint(DEST['koh-tao']), 'budget');
    expect(opts.some((o) => o.mode === 'bus')).toBe(false);
    const best = pickOption(opts, 3);
    expect(best.mode).toBe('boat');
    expect(best.hours).toBeLessThan(2.5);
  });
  it('no bus between two separate sea islands', () => {
    const opts = legOptions(destPoint(DEST['koh-tao']), destPoint(DEST['koh-rong']), 'budget');
    expect(opts.some((o) => o.mode === 'bus')).toBe(false);
  });
});

describe('cost consistency', () => {
  it('flow check uses the same per-person day cost the cards show', async () => {
    const { personDayCost } = await import('../src/data');
    const s: AppState = { ...EMPTY, profile: { ...DEFAULT_PROFILE, party: 'couple', comfort: 'mix' }, choices: { vietnam: 'like', hanoi: 'like', 'hoi-an': 'like' } };
    const fc = flowCheck(s, 'vietnam')!;
    for (const st of fc.stops) expect(st.cost).toBe(personDayCost(DEST[st.id], s.profile) * st.days);
  });
});

describe('mizrahnik links', () => {
  it('links (never copies) covered countries and skips the rest', async () => {
    const { mizrahnikLinks } = await import('../src/services/sources');
    expect(mizrahnikLinks('vietnam').map((l) => l.url)).toContain('https://mizrahnik.co.il/plan-vietnam/');
    expect(mizrahnikLinks('australia')).toEqual([]);
  });
});

import { placeAppLinks, TRAVEL_APPS } from '../src/services/apps';
import { DEST as D2 } from '../src/data';
describe('travel apps', () => {
  it('lists the 12 requested apps', () => { expect(TRAVEL_APPS.length).toBe(12); });
  it('Bangkok-area place gets Windy, XE THB, Thai offline language and Grab', () => {
    const th = Object.values(D2).find((d) => d.country === 'thailand' && d.kind !== 'country')!;
    const l = placeAppLinks(th, 'Thailand');
    expect(l.some((x) => x.url.includes('windy.com/?rain,'))).toBe(true);
    expect(l.some((x) => x.url.includes('To=THB'))).toBe(true);
    expect(l.some((x) => x.url.includes('tl=th'))).toBe(true);
    expect(l.some((x) => x.app === 'grab')).toBe(true);
  });
  it('Laos has no Grab link', () => {
    expect(placeAppLinks(D2['laos'], 'Laos').some((x) => x.app === 'grab')).toBe(false);
  });
});

import { prune } from '../src/store';
describe('removed regions', () => {
  it('only Asia and Oceania remain, and saved picks of removed places are dropped', () => {
    expect(new Set(PLACES.map((d) => d.region))).toEqual(new Set(['sea', 'sas', 'ea', 'ca', 'oc'].filter((r) => PLACES.some((d) => d.region === r))));
    expect(PLACES.some((d) => (d.region as string) === 'sa' || (d.region as string) === 'eu')).toBe(false);
    const p = prune({ ...EMPTY, choices: { cusco: 'like', hanoi: 'like' }, locks: { 'machu-picchu': { start: '2027-01-01' } as never } });
    expect(Object.keys(p.choices)).toEqual(['hanoi']);
    expect(Object.keys(p.locks)).toEqual([]);
  });
});

describe('landing', () => {
  it('landing in Bangkok makes Bangkok the first stop', () => {
    const start = DEFAULT_PROFILE.startDate;
    const p = buildPlans(st({ choices: { bangkok: 'must', 'chiang-mai': 'like', hanoi: 'like', 'el-nido': 'like' }, locks: { bangkok: { start } as never }, profile: { ...DEFAULT_PROFILE, landing: 'bangkok', onboarded: true } }))[0];
    expect(p.stops[0].id).toBe('bangkok');
  });
});

import { tripStatus, bookingChecklist, readiness, expenseSummary, toICS } from '../src/engine/trip';
import { mergeItems } from '../src/services/share';
import type { TripItem } from '../src/types';
describe('my trip log', () => {
  const start = '2027-01-10';
  const state = st({ choices: { bangkok: 'must', 'chiang-mai': 'like', hanoi: 'like' }, profile: { ...DEFAULT_PROFILE, startDate: start, onboarded: true } });
  const plan = buildPlans(state)[0];
  it('status before, during and after the trip', () => {
    expect(tripStatus(plan, start, '2027-01-01')).toMatchObject({ phase: 'before', daysTo: 9 });
    const d = tripStatus(plan, start, plan.stops[1].arrive);
    expect(d.phase).toBe('during'); expect(d.current?.id).toBe(plan.stops[1].id);
    expect(tripStatus(plan, start, '2030-01-01').phase).toBe('after');
  });
  it('booking checklist and readiness', () => {
    const c = bookingChecklist(plan, state);
    expect(c.some((x) => x.cat === 'flight')).toBe(true);
    expect(c.filter((x) => x.cat === 'stay').length).toBe(plan.stops.length);
    const items: TripItem[] = [{ id: '1', kind: 'booking', key: c[0].key, title: '', status: 'booked', by: 'a', updatedAt: 1 }];
    const r = readiness(c, items);
    expect(r.done).toBe(1); expect(r.pct).toBe(Math.round(100 / c.length));
  });
  it('expenses split equally per currency', () => {
    const e = (id: string, amount: number, paidBy: string): TripItem => ({ id, kind: 'expense', date: start, amount, currency: 'THB', cat: 'food', title: '', paidBy, by: paidBy, updatedAt: 1 });
    const s = expenseSummary([e('1', 300, 'יערה'), e('2', 100, 'זיו')], ['יערה', 'זיו']);
    expect(s.byCur.THB.total).toBe(400);
    expect(s.balances.THB.find((b) => b.name === 'יערה')!.balance).toBe(100);
    expect(s.balances.THB.find((b) => b.name === 'זיו')!.balance).toBe(-100);
  });
  it('merge keeps the newest version and deletions', () => {
    const a: TripItem = { id: 'x', kind: 'event', date: start, title: 'old', by: 'a', updatedAt: 1 };
    const b: TripItem = { ...a, title: 'new', updatedAt: 2 };
    expect((mergeItems([a], [b])[0] as { title: string }).title).toBe('new');
    expect(mergeItems([b], [{ ...a, deleted: true, updatedAt: 3 }])[0].deleted).toBe(true);
    expect(mergeItems([b], [a])).toEqual([b]);
  });
  it('calendar file has the stops', () => {
    const ics = toICS(plan, []);
    expect(ics.startsWith('BEGIN:VCALENDAR')).toBe(true);
    expect((ics.match(/BEGIN:VEVENT/g) ?? []).length).toBe(plan.stops.length);
  });
});

import { buildQuery, parse } from '../src/services/nearby';
describe('nearby (OpenStreetMap)', () => {
  it('builds a bounded query for chosen categories only', () => {
    const q = buildQuery(['atm', 'laundry'], 13.7563, 100.5018, 3);
    expect(q).toContain('around:3000,13.75630,100.50180');
    expect(q).toContain('"amenity"="atm"'); expect(q).toContain('laundry');
    expect(q).not.toContain('restaurant');
  });
  it('parses OSM elements, sorts by distance, skips unknown kinds', () => {
    const from = { lat: 13.75, lng: 100.5 };
    const r = parse({ elements: [
      { type: 'node', id: 1, lat: 13.76, lon: 100.5, tags: { amenity: 'pharmacy', name: 'Far' } },
      { type: 'way', id: 2, center: { lat: 13.751, lon: 100.5 }, tags: { shop: 'laundry' } },
      { type: 'node', id: 3, lat: 13.75, lon: 100.5, tags: { amenity: 'bench' } },
    ] }, from);
    expect(r.map((x) => x.cat)).toEqual(['laundry', 'pharmacy']);
    expect(r[0].name).toContain('ללא שם');
    expect(r[1].osm).toBe('https://www.openstreetmap.org/node/1');
    expect(r[1].km).toBeGreaterThan(1);
  });
});

import { allRecs, filterRecs, routeIds, fullMoons, eventsBetween, searchPlaces } from '../src/engine/recs';
import { EVENTS } from '../src/data/events';
describe('recommendations and events', () => {
  const recs = allRecs();
  it('every rec points at a real place and country', () => {
    expect(recs.length).toBeGreaterThan(300);
    for (const r of recs) { expect(DEST[r.destId]).toBeTruthy(); expect(DEST[r.country]?.kind).toBe('country'); }
    expect(new Set(recs.map((r) => r.id)).size).toBe(recs.length);
  });
  it('route scope keeps only route places; filters combine', () => {
    const route = new Set(['bangkok']);
    const f = filterRecs(recs, { scope: 'route', kinds: [], tags: [], q: '' }, route);
    expect(f.length).toBeGreaterThan(0); expect(f.every((r) => r.destId === 'bangkok')).toBe(true);
    const th = filterRecs(recs, { scope: 'thailand', kinds: ['do'], tags: ['food'], q: '' }, route);
    expect(th.every((r) => r.country === 'thailand' && r.kind === 'do' && r.tags.includes('food'))).toBe(true);
  });
  it('routeIds adds day trips based in a stop', () => {
    const base = PLACES.find((d) => d.base);
    if (base) expect(routeIds({ stops: [{ id: base.base! }] } as never).has(base.id)).toBe(true);
  });
  it('full moons are about a synodic month apart and match a known date', () => {
    const m = fullMoons('2026-01-01', '2026-12-31');
    expect(m.length).toBeGreaterThanOrEqual(12);
    // Known full moon: 3 Jan 2026 (UTC). Mean-month estimate may be a day off.
    expect(Math.abs(Date.parse(m[0]) - Date.parse('2026-01-03')) / 864e5).toBeLessThanOrEqual(1);
  });
  it('events: fixed dates exact, lunar ones month only, all ids/places valid', () => {
    for (const e of EVENTS) { expect(DEST[e.country]?.kind).toBe('country'); if (e.place) expect(DEST[e.place]).toBeTruthy(); }
    const h = eventsBetween('2027-04-01', '2027-07-31', new Set(['chiang-mai']));
    const song = h.find((x) => x.ev.id === 'songkran')!;
    expect(song).toMatchObject({ from: '2027-04-13', to: '2027-04-15', certainty: 'fixed', onRoute: true });
    expect(h.find((x) => x.ev.id === 'naadam')?.from).toBe('2027-07-11');
    const holi = eventsBetween('2027-02-15', '2027-03-20', new Set()).find((x) => x.ev.id === 'holi')!;
    expect(holi.certainty).toBe('month'); expect(holi.from).toBeUndefined();
    expect(h.filter((x) => x.ev.id.startsWith('full-moon-party')).length).toBe(4);
  });
  it('place search finds Hebrew and English', () => {
    expect(searchPlaces('בנגק')[0].id).toBe('bangkok');
    expect(searchPlaces('hanoi')[0].id).toBe('hanoi');
    expect(searchPlaces('x')).toEqual([]);
  });
});

import { EVENT_PHOTOS } from '../src/data/eventPhotos';
import { MOON_EVENTS } from '../src/data/events';
describe('event photos', () => {
  it('every event has a real Commons photo with credit', () => {
    for (const e of [...EVENTS, ...MOON_EVENTS]) {
      const p = EVENT_PHOTOS[e.id];
      expect(p, e.id).toBeTruthy();
      expect(p.url).toMatch(/^https:\/\/(thumb|upload)\.wikimedia\.org\//);
      expect(p.page).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(p.author.length).toBeGreaterThan(1); expect(p.license.length).toBeGreaterThan(1);
    }
  });
});

import { occurrences, dueNow, upcoming, remindersICS, localKey } from '../src/engine/reminders';
import { pick, dareOptions, dares, pickCard } from '../src/engine/tod';
import { TRUTHS, DARES } from '../src/data/truthDare';
import type { Reminder } from '../src/types';
describe('reminders', () => {
  const R = (x: Partial<Reminder>): Reminder => ({ id: 'r', kind: 'custom', title: 't', repeat: 'once', date: '2027-02-01', time: '12:00', on: true, createdAt: 0, ...x });
  it('daily, weekly, monthly, yearly with lead days', () => {
    expect(occurrences(R({ repeat: 'daily' }), '2027-02-03T00:00', '2027-02-05T23:59', null).map((o) => o.key)).toEqual(['2027-02-03T12:00', '2027-02-04T12:00', '2027-02-05T12:00']);
    // 1 Feb 2027 is a Monday; weekly on Friday (5)
    expect(occurrences(R({ repeat: 'weekly', weekdays: [5] }), '2027-02-01T00:00', '2027-02-14T23:59', null).map((o) => o.key)).toEqual(['2027-02-05T12:00', '2027-02-12T12:00']);
    expect(occurrences(R({ repeat: 'monthly', date: '2027-01-31' }), '2027-02-01T00:00', '2027-03-31T23:59', null).map((o) => o.key)).toEqual(['2027-02-28T12:00', '2027-03-31T12:00']);
    const b = occurrences(R({ kind: 'birthday', repeat: 'yearly', date: '1965-03-10', time: '09:00', leadDays: 3 }), '2027-03-01T00:00', '2027-03-31T23:59', null);
    expect(b).toEqual([{ key: '2027-03-07T09:00', lead: 3 }, { key: '2027-03-10T09:00' }]);
  });
  it('before leaving each stop follows the plan', () => {
    const plan = { stops: [{ id: 'a', arrive: '2027-02-01', leave: '2027-02-05' }, { id: 'b', arrive: '2027-02-05', leave: '2027-02-09' }, { id: 'c', arrive: '2027-02-09', leave: '2027-02-12' }] } as never;
    expect(occurrences(R({ repeat: 'beforeLeave', time: '17:00' }), '2027-01-01T00:00', '2027-12-31T00:00', plan).map((o) => o.key)).toEqual(['2027-02-04T17:00', '2027-02-08T17:00']);
  });
  it('due now: latest missed occurrence, respects done, snooze and off', () => {
    const now = new Date(2027, 1, 3, 12, 30);
    const r = R({ repeat: 'daily' });
    expect(dueNow([r], now, null)[0].occ.key).toBe('2027-02-03T12:00');
    expect(dueNow([{ ...r, doneUntil: '2027-02-03T12:00' }], now, null)).toEqual([]);
    expect(dueNow([{ ...r, snoozeUntil: now.getTime() + 1000 }], now, null)).toEqual([]);
    expect(dueNow([{ ...r, on: false }], now, null)).toEqual([]);
    expect(dueNow([R({ date: '2027-02-04' })], now, null)).toEqual([]);
    expect(upcoming([R({ date: '2027-02-04' })], now, null)[0].occ.key).toBe('2027-02-04T12:00');
    expect(localKey(now)).toBe('2027-02-03T12:30');
  });
  it('calendar file: repeating events with alarms, floating time', () => {
    const ics = remindersICS([R({ kind: 'birthday', repeat: 'yearly', date: '1965-03-10', time: '09:00', leadDays: 3, title: 'יום הולדת, אמא' }), R({ id: 'w', repeat: 'weekly', weekdays: [5] }), R({ id: 'x', on: false })], null);
    expect(ics).toContain('RRULE:FREQ=YEARLY'); expect(ics).toContain('TRIGGER:-P3D'); expect(ics).toContain('DTSTART:19650310T090000');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=FR'); expect(ics).toContain('DTSTART:20270205T120000');
    expect(ics).toContain('יום הולדת\\, אמא');
    expect((ics.match(/BEGIN:VEVENT/g) ?? []).length).toBe(2);
  });
});
describe('truth or dare', () => {
  it('same pick all day, "another" changes it, place and language filled', () => {
    const bkk = DEST['bangkok'];
    const a = pick('dare', '2027-02-03', 0, bkk, false);
    expect(pick('dare', '2027-02-03', 0, bkk, false)).toBe(a);
    expect(pick('dare', '2027-02-03', 1, bkk, false)).not.toBe(a);
    for (let n = 0; n < 40; n++) { const t = pick('dare', '2027-02-03', n, bkk, false); expect(t).not.toMatch(/\{|\}/); }
    expect(DARES.some((d) => d.text.includes('{lang}'))).toBe(true);
    expect(dareOptions(bkk, false).some((t) => t.includes('ארוחה לבד'))).toBe(false);
    expect(dareOptions(bkk, true).some((t) => t.includes('ארוחה לבד'))).toBe(true);
    expect(dareOptions(DEST['koh-phangan'], false).some((t) => t.includes('בים'))).toBe(true);
    expect(TRUTHS.length).toBeGreaterThan(20);
  });
  it('bigger missions: sizes, 7-Eleven only where it exists, trek without phone with a safety note', () => {
    const bkk = DEST['bangkok'], ktm = DEST['kathmandu'];
    const seven = (d: typeof bkk | null, route: string[] = []) => dares(d, false, 'day', route).some((x) => x.text.includes('סבן אילבן'));
    expect(seven(bkk)).toBe(true);
    expect(seven(ktm)).toBe(false);
    expect(seven(null, ['nepal'])).toBe(false);
    expect(seven(null, ['nepal', 'japan'])).toBe(true);
    const trek = dares(bkk, false, 'multi').find((x) => x.text.includes('בלי טלפון'));
    expect(trek?.safety).toMatch(/חירום/);
    expect(dares(bkk, false, 'multi').every((x) => x.size === 'multi')).toBe(true);
    expect(dares(bkk, false, 'quick').every((x) => !x.size || x.size === 'quick')).toBe(true);
    const c = pickCard('dare', '2027-02-03', 0, bkk, false, 'day');
    expect(c.size).toBe('day'); expect(c.text).not.toMatch(/\{|\}/);
    expect(TRUTHS[0]).toContain('לעומת החיים בבית');
  });
});

import { routeTags, fromTemplate, totals } from '../src/engine/gear';
import { GEAR } from '../src/data/gear';
import { SOS } from '../src/data/emergency';
describe('gear and emergency', () => {
  it('suggests gear by route, never duplicates, totals by bag', () => {
    const plan = { stops: [{ id: 'bangkok' }, { id: 'koh-phangan' }, { id: 'kathmandu' }] } as never;
    const tags = routeTags(plan);
    expect(tags.beach).toBeTruthy(); expect(tags.cold).toBeTruthy();
    let n = 0; const id = () => String(n++);
    const base = fromTemplate([], [], id);
    expect(base.every((g) => GEAR.find((t) => t.id === g.tpl)!.tag === 'base')).toBe(true);
    const more = fromTemplate(['trek'], base, id);
    expect(more.length).toBeGreaterThan(0);
    expect(more.every((g) => GEAR.find((t) => t.id === g.tpl)!.tag === 'trek')).toBe(true);
    expect(fromTemplate(['trek'], [...base, ...more], id)).toEqual([]);
    const t = totals([{ id: 'a', name: 'x', cat: 'misc', bag: 'day', rec: 2, qty: 2, grams: 250, have: false, packed: true }]);
    expect(t.kg.day).toBe(0.5); expect(t.packed).toBe(1); expect(t.toBuy).toBe(1);
  });
  it('every country in the app has emergency numbers', () => {
    const countries = Object.values(DEST).filter((d) => d.kind === 'country').map((d) => d.id);
    for (const c of countries) { expect(SOS[c], c).toBeTruthy(); expect(SOS[c].police).toMatch(/^\d+$/); expect(SOS[c].ambulance).toMatch(/^\d+$/); }
  });
});

import { stopOn, byDay, photoBook, journalText } from '../src/engine/journal';
describe('trip journal', () => {
  const plan = { stops: [{ id: 'bangkok', arrive: '2027-02-01', leave: '2027-02-05' }, { id: 'chiang-mai', arrive: '2027-02-05', leave: '2027-02-10' }] } as never;
  const E = (x: object) => ({ id: Math.random().toString(), at: 0, date: '2027-02-02', type: 'note', text: '', ...x }) as never;
  it('knows where you were on a date and groups by day', () => {
    expect(stopOn(plan, '2027-02-01')).toBe('bangkok'); expect(stopOn(plan, '2027-02-05')).toBe('chiang-mai'); expect(stopOn(plan, '2027-02-10')).toBe('chiang-mai'); expect(stopOn(plan, '2027-03-01')).toBeUndefined();
    const d = byDay([E({ date: '2027-02-02', place: 'bangkok' }), E({ date: '2027-02-06' }), E({ date: '2027-02-02', at: 5 })], '2027-02-01');
    expect(d.map((x) => [x.date, x.n, x.entries.length])).toEqual([['2027-02-06', 6, 1], ['2027-02-02', 2, 2]]);
    expect(d[1].place).toBe('bangkok');
  });
  it('photo book: one page per place in trip order, own words and photos, favourites first', () => {
    const s = { me: { id: 'me', name: '' }, reviews: [{ id: 'r', destId: 'bangkok', authorId: 'me', author: '', rating: 5, text: '', photos: ['p9'], at: 0, updatedAt: 0 }, { id: 'r2', destId: 'bangkok', authorId: 'friend', author: '', rating: 1, text: '', photos: ['x'], at: 0, updatedAt: 0 }],
      journal: [E({ date: '2027-02-06', place: 'chiang-mai', photos: ['p3'], text: 'הרים' }), E({ date: '2027-02-02', place: 'bangkok', photos: ['p1'], text: 'שוק' }), E({ date: '2027-02-03', place: 'bangkok', photos: ['p2'], fav: true }), E({ type: 'dare', place: 'bangkok', text: 'עשיתי' })] } as never;
    const b = photoBook(s, plan);
    expect(b.map((p) => p.place)).toEqual(['bangkok', 'chiang-mai']);
    expect(b[0].photos).toEqual(['p2', 'p1', 'p9']);
    expect(b[0].quotes.map((q) => q.text)).toEqual(['שוק']);
    expect(b[0].rating).toBe(5);
    expect(journalText(s.journal, '2027-02-01')).toContain('יום 2');
  });
});

import { readFileSync } from 'node:fs';
import { parseList, importPlaces, findArea, coordsFromLinks, mapsLink } from '../src/engine/myPlaces';
describe('my saved places', () => {
  const text = readFileSync(new URL('./fixtures/saved-sample.txt', import.meta.url), 'utf8');
  it('reads the exported list: countries, types, addresses, unsure, no address, sources', () => {
    const p = parseList(text);
    expect(p.length).toBe(10);
    expect(p[0]).toMatchObject({ name: 'White Temple', type: 'sight', countryHe: 'תאילנד', where: 'Chiang Rai', sources: 1 });
    expect(p.find((x) => x.name === 'May Cream Cafe')).toMatchObject({ type: 'cafe', noAddress: true, desc: 'בית קפה בצורת גביע גלידה.' });
    expect(p.find((x) => x.name.startsWith('Windy'))?.unsure).toBe(true);
    expect(p.find((x) => x.name === 'Ha Long Bay')?.sources).toBe(3);
  });
  it('places them by area, flags wrong addresses, merges duplicates', () => {
    let n = 0;
    const { list, res } = importPlaces([], parseList(text), () => String(n++));
    expect(res.merged).toBe(1); // the White Temple twice (same address)
    const by = (name: string) => list.find((x) => x.name.startsWith(name))!;
    expect(by('White Temple')).toMatchObject({ dest: 'chiang-rai', precision: 'dest', dupes: 1, sources: 2 });
    expect(by('Bangkok Grand')).toMatchObject({ dest: 'bangkok' });
    expect(by('Ma Doo Bua')).toMatchObject({ areaHe: 'פוקט', precision: 'area' });
    expect(by('Windy')).toMatchObject({ areaHe: 'טה שואה', precision: 'area', unsure: true });
    expect(by('Ramen')).toMatchObject({ dest: 'tokyo' });
    expect(by('Ha Long')).toMatchObject({ dest: 'ha-long-bay', suspicious: 'הכתובת בארה״ב' });
    expect(by('Jellyfish')).toMatchObject({ country: 'palau', precision: 'area' });
    expect(by('הרצל')).toMatchObject({ precision: 'none', country: undefined });
    expect(by('May Cream')).toMatchObject({ country: 'thailand', precision: 'country' });
    // importing again doesn't duplicate
    const again = importPlaces(list, parseList(text), () => String(n++));
    expect(again.list.length).toBe(list.length); expect(again.res.added.length).toBe(0);
  });
  it('one place per line and Google Maps links', () => {
    const p = parseList('Wat Arun Bangkok\nhttps://www.google.com/maps/place/Lalitta+Cafe/@19.87,99.79,17z');
    expect(p.map((x) => x.name)).toEqual(['Wat Arun Bangkok', 'Lalitta Cafe']);
    expect(coordsFromLinks(p[1].links)).toEqual([19.87, 99.79]);
    expect(findArea('Wat Arun Bangkok')?.dest).toBe('bangkok');
    const { list } = importPlaces([], p, () => 'x' + Math.random());
    expect(list[1]).toMatchObject({ lat: 19.87, precision: 'dest' });
    expect(mapsLink(list[0])).toContain('query=Wat%20Arun%20Bangkok');
  });
});

describe('GetYourGuide partner links', () => {
  it('adds the partner id and campaign and encodes the query', async () => {
    const { gygUrl } = await import('../src/services/sources');
    const u = new URL(gygUrl('Chiang Rai & more'));
    expect(u.hostname).toBe('www.getyourguide.com');
    expect(u.searchParams.get('q')).toBe('Chiang Rai & more');
    expect(u.searchParams.get('partner_id')).toBe('RRN7O6C');
    expect(u.searchParams.get('cmp')).toBe('masa-app');
  });
});

describe('ready-made route: day by day energy', () => {
  it('rates journeys, never gives more than two tiring days in a row, and numbers days', async () => {
    const { journey, numbered, travelEnergy } = await import('../src/engine/itinerary');
    expect(travelEnergy(1)).toBe('low'); expect(travelEnergy(5)).toBe('mid'); expect(travelEnergy(12)).toBe('high');
    const trek = ALL.find((d) => d.kind === 'trek')!;
    const city = ALL.find((d) => d.kind === 'city')!;
    const leg = (from: string, to: string, h: number) => ({ from, to, km: 100, chosen: { mode: 'bus' as const, hours: h, price: 10, operators: [], bookUrl: '' }, alternatives: [] });
    const plan = {
      key: 'x', name: 'x', tagline: '', totalDays: 9, travelHours: 9, cost: { stay: 0, transport: 0, total: 0 }, seasonScore: 80, flights: 0, excluded: [], maybes: [], warnings: [],
      stops: [
        { id: city.id, arrive: '2027-02-01', leave: '2027-02-03', days: 2, cost: 0, season: 'best', why: [], whyDates: '', whyDays: '', dayTrips: [] },
        { id: trek.id, arrive: '2027-02-03', leave: '2027-02-10', days: 7, cost: 0, season: 'best', why: [], whyDates: '', whyDays: '', dayTrips: [] },
      ],
      legs: [leg('home', city.id, 1), leg(city.id, trek.id, 9)],
    } as never;
    const out = numbered(journey(plan));
    expect(out.total).toBe(9);
    expect(out.rows[0].days[0].travel).toBe(true);
    expect(out.rows[1].days[0].energy).toBe('high');          // 9 hours on the road
    expect(out.longestHighRun).toBeLessThanOrEqual(2);       // a rest day is inserted
    expect(out.counts.low + out.counts.mid + out.counts.high).toBe(9);
    expect(out.rows[1].days[0].date).toBe('2027-02-03');
  });
});

import { buildLayerQuery, classify, parseLayers, lookupLinks } from '../src/services/mapLayers';
describe('map layers (OpenStreetMap)', () => {
  it('builds a bbox query for the chosen layers only', () => {
    const q = buildLayerQuery(['hostel'], { south: 1, west: 2, north: 3, east: 4 });
    expect(q).toContain('["tourism"="hostel"]');
    expect(q).toContain('(1.00000,2.00000,3.00000,4.00000)');
    expect(q).not.toContain('nightclub');
  });
  it('classifies tags into layers', () => {
    expect(classify({ tourism: 'hostel' })).toEqual(['hostel']);
    expect(classify({ name: 'Chabad House Pai', amenity: 'place_of_worship', religion: 'jewish' })).toContain('chabad');
    expect(classify({ amenity: 'restaurant', cuisine: 'israeli;hummus' })).toContain('israeli');
    expect(classify({ amenity: 'bar' })).toEqual([]);
    expect(classify({ leisure: 'nature_reserve', name: 'x' })).toEqual(['reserve']);
  });
  it('drops unnamed places except trailheads, and uses the center of ways', () => {
    const r = parseLayers({ elements: [
      { type: 'node', id: 1, lat: 1, lon: 2, tags: { tourism: 'hostel' } },
      { type: 'way', id: 2, center: { lat: 3, lon: 4 }, tags: { tourism: 'hostel', name: 'Nice Hostel' } },
      { type: 'node', id: 3, lat: 5, lon: 6, tags: { highway: 'trailhead' } },
    ] }, ['hostel', 'trek']);
    expect(r.map((p) => p.name)).toEqual(['Nice Hostel', 'נקודת התחלה של מסלול']);
    expect(r[0].lat).toBe(3);
  });
});

describe('lookup links', () => {
  it('lodging gets booking and review links, other layers only Google Maps', () => {
    const h = lookupLinks({ name: 'Nice Hostel', lat: 1, lng: 2, layer: 'hostel' }).map((l) => l.he);
    expect(h).toEqual(['ביקורות ב־Google Maps', 'Booking', 'Agoda', 'Hostelworld']);
    expect(lookupLinks({ name: 'Wat', lat: 1, lng: 2, layer: 'chabad' })).toHaveLength(1);
  });
});

describe('personality questionnaire', () => {
  it('ratings move the ranking: a 5 pulls a beach place up, a 0 pushes it down', async () => {
    const { rankDeck } = await import('../src/engine/discover');
    const beaches = PLACES.filter((d) => d.interests.includes('beach') && !d.interests.includes('trekking'));
    const treks = PLACES.filter((d) => d.interests.includes('trekking') && !d.interests.includes('beach'));
    const pool = [...beaches.slice(0, 5), ...treks.slice(0, 5)];
    const pos = (s: AppState) => { const r = rankDeck(s, pool); return beaches.slice(0, 5).reduce((a, d) => a + r.indexOf(d), 0); };
    const love = st({ persona: { ratings: { beach: 5, trekking: 0 }, step: 0, skipped: [], done: true } });
    const hate = st({ persona: { ratings: { beach: 0, trekking: 5 }, step: 0, skipped: [], done: true } });
    expect(pos(love)).toBeLessThan(pos(hate));
  });
  it('without a questionnaire the ranking is unchanged', async () => {
    const { rankDeck } = await import('../src/engine/discover');
    const { interestWeight } = await import('../src/engine/persona');
    const s = st();
    expect(interestWeight(s, s.profile.interests[0])).toBe(1.2);
    expect(rankDeck(s).length).toBe(ALL.length);
  });
  it('notes come only from real fields', async () => {
    const { personaNotes, lovedInterests } = await import('../src/engine/persona');
    const diving = PLACES.find((d) => d.interests.includes('diving'))!;
    const notes = personaNotes(diving, { ratings: { diving: 5 }, swim: 'no', step: 0, skipped: [], done: true });
    expect(notes.some((n) => n.tone === 'warn')).toBe(true);
    expect(notes.some((n) => n.tone === 'ok')).toBe(true);
    expect(personaNotes(diving, undefined)).toEqual([]);
    expect(lovedInterests({ ratings: { surf: 4, food: 3, city: 5 }, step: 0, skipped: [], done: false }).sort()).toEqual(['city', 'surf']);
  });
});
