import { describe, expect, it } from 'vitest';
import { conflicts, routeAdvice } from './advice';
import type { Route } from './route';
import type { Booking } from '../state/model';

const route = (...stops: [string, number][]): Route => ({ start: null, way: {}, stops: stops.map(([id, days]) => ({ id, days })) });

describe('route advice', () => {
  it('is quiet about a sensible route', () => expect(routeAdvice(route(['bangkok', 3], ['chiang-mai', 4]))).toEqual([]));
  it('suggests a longer or shorter stay by the recommended range', () => {
    expect(routeAdvice(route(['tokyo', 1])).join()).toContain('להאריך');
    expect(routeAdvice(route(['paro', 30])).join()).toContain('לקצר');
  });
  it('notices going back and forth', () => expect(routeAdvice(route(['bangkok', 3], ['tokyo', 5], ['chiang-mai', 4])).join()).toContain('הלוך ושוב'));
  it('does not complain about a place that does not exist', () => expect(routeAdvice(route(['atlantis', 3]))).toEqual([]));
});

const b = (id: string, more: Partial<Booking>): Booking => ({ id, kind: 'stay', name: id, date: '2027-03-01', note: '', ...more });
describe('booking conflicts', () => {
  it('finds two beds on the same night', () => expect(conflicts([b('א', { until: '2027-03-04' }), b('ב', { date: '2027-03-03', until: '2027-03-05' })])).toHaveLength(1));
  it('lets you check in the day you check out', () => expect(conflicts([b('א', { until: '2027-03-03' }), b('ב', { date: '2027-03-03' })])).toEqual([]));
  it('finds two rides on the same day', () => expect(conflicts([b('א', { kind: 'fly' }), b('ב', { kind: 'land' })])).toHaveLength(1));
  it('notices leaving before the bed is even booked to end', () => expect(conflicts([b('א', { until: '2027-03-05' }), b('ב', { kind: 'fly', date: '2027-03-03' })])).toHaveLength(1));
});
