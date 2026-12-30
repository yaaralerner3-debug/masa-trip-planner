import * as Notifications from 'expo-notifications';
import { planEntry } from '../engine/entry';
import { movesOf, planCancels, planMoves } from '../engine/moves';
import { changes, idOf, planNotifications } from '../engine/reminders';
import { getState } from './store';

Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });

export async function allowed(ask: boolean): Promise<boolean> {
  const now = await Notifications.getPermissionsAsync();
  if (now.granted || !ask || !now.canAskAgain) return now.granted;
  return (await Notifications.requestPermissionsAsync()).granted;
}

let last: Promise<void> = Promise.resolve();
/** Brings what waits in the phone up to date, one run at a time. The phone rings by itself, with no reception and no server. */
export const planAll = () => (last = last.catch(() => {}).then(async () => {
  if (!(await allowed(false))) return;
  const s = getState(), now = new Date(), moves = [...planEntry(s.route, s.people, now), ...planMoves(movesOf(s.route, s.bookings), s.people, now), ...planCancels(s.bookings, now)];
  const wanted = [...moves, ...planNotifications(s.people.flatMap((p) => p.reminders), now).slice(0, 60 - moves.length)];
  const { drop, add } = changes((await Notifications.getAllScheduledNotificationsAsync()).map((n) => n.identifier), wanted);
  for (const id of drop) await Notifications.cancelScheduledNotificationAsync(id);
  for (const n of add)
    await Notifications.scheduleNotificationAsync({ identifier: idOf(n), content: { title: n.title, body: n.body, data: { reminder: n.reminder } }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.at } });
}));
