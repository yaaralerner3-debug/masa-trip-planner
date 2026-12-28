import { expect, it } from 'vitest';
import { places } from './catalog';
import { stayDates, stayNote, staySearch, stayLink } from './stays';

const [a, b] = places, r = { stops: [{ id: a.id, days: 3 }, { id: b.id, days: 40 }], start: '2027-02-01', way: {} };
it('asks for the nights of the next visit', () => {
  expect(stayDates(r, a.id, '2027-01-01')).toEqual({ from: '2027-02-01', to: '2027-02-04' });
  expect(stayDates(r, b.id, '2027-01-01')).toEqual({ from: '2027-02-04', to: '2027-03-06' });
  expect(stayDates(r, a.id, '2027-02-02')).toBeNull(); expect(stayDates({ ...r, start: null }, a.id, '2027-01-01')).toBeNull(); expect(stayDates(r, 'x', '2027-01-01')).toBeNull();
});
it('adds them to a Booking link only', () => {
  const d = { from: '2027-02-01', to: '2027-02-04' }, u = 'https://www.booking.com/hotel/sg/x.html';
  expect(stayLink(u, d)).toBe(`${u}?checkin=2027-02-01&checkout=2027-02-04&group_adults=2&no_rooms=1&group_children=0`);
  expect(stayLink('https://other.com/a', d)).toBe('https://other.com/a');
  expect(new URL(staySearch('סאפה', 'Vietnam', null)).searchParams.get('ss')).toBe('סאפה, Vietnam');
});

it('says the night and the day of the price check, for old and new places', () => {
  expect(stayNote()).toContain('22.12.2026');
  expect(stayNote({ checked: '2026-12-28', night: '2027-06-10' })).toMatch(/10\.6\.2027.*28\.12\.2026/);
});
