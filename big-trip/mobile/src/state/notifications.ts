import * as Notifications from 'expo-notifications';
import { movesOf, planMoves } from '../engine/moves';
import { planNotifications } from '../engine/reminders';
import { getState } from './store';

Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });

export async function allowed(ask: boolean): Promise<boolean> {
  const now = await Notifications.getPermissionsAsync();
  if (now.granted || !ask || !now.canAskAgain) return now.granted;
  return (await Notifications.requestPermissionsAsync()).granted;
}

let last: Promise<void> = Promise.resolve();
/** Clears and plans again, one at a time. The phone rings by itself, with no reception and no server. */
export const planAll = () => (last = last.catch(() => {}).then(async () => {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!(await allowed(false))) return;
  const s = getState(), now = new Date(), moves = planMoves(movesOf(s.route, s.bookings), s.people, now);
  for (const n of [...moves, ...planNotifications(s.people.flatMap((p) => p.reminders), now).slice(0, 60 - moves.length)])
    await Notifications.scheduleNotificationAsync({ content: { title: n.title, body: n.body, data: { reminder: n.reminder } }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.at } });
}));
