// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Local notifications: "you forgot to stop" reminder and (optional, off by default) a short message after each run.
import { morningTitle, Sport } from './sport';
import { LOCALE, t } from './i18n';
import type { PisteRecord } from './pisteRecords';
import { uvPlan, uvToday } from './uv';
import { dayReport } from './report';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { analyse } from './analysis';
import { getPoints, getPointsSince, getSession, getSetting, setSetting } from './db';
import type { Point } from './analysis';
import { nextMorning } from './stations';

const CHANNEL = 'skitracker-info';

export async function setupNotifications(): Promise<void> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android')
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Skidag',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  if (Platform.OS === 'android')
    await Notifications.setNotificationChannelAsync(NAV_CHANNEL, {
      name: 'Navigatie',
      importance: Notifications.AndroidImportance.LOW, // no sound, no pop-up: the app vibrates itself
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
}

const NAV_CHANNEL = 'skitracker-nav';
/** Ongoing notification with the next navigation step (lock screen, pulled-down shade). */
export async function showNavStep(title: string, body: string): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    identifier: 'nav-step',
    content: { title: t(title), body: t(body), sticky: true, autoDismiss: false, ...(Platform.OS === 'android' ? { channelId: NAV_CHANNEL } : {}) },
    trigger: null,
  }).catch(() => null);
}
export async function clearNavStep(): Promise<void> {
  await Notifications.dismissNotificationAsync('nav-step').catch(() => {});
}

export async function requestNotificationPermission(): Promise<boolean> {
  const res = await Notifications.requestPermissionsAsync().catch(() => null);
  return !!res?.granted;
}

export async function show(title: string, body: string) {
  await Notifications.scheduleNotificationAsync({
    content: { title: t(title), body: t(body), ...(Platform.OS === 'android' ? { channelId: CHANNEL } : {}) },
    trigger: null,
  }).catch(() => {});
}

export type SettingKey = 'stopReminder' | 'notifyRuns' | 'gpsSaver' | 'autoStart' | 'sunMode' | 'autoDark' | 'morningReminder' | 'uvReminder';
export const settingOn = (key: SettingKey, def: boolean) => {
  const v = getSetting(key);
  return v == null ? def : v === '1';
};

const STILL_MINUTES = 60;
const MOVING = 1.5; // m/s

/** Called from the background location task with each batch of new points. */
export async function onNewPoints(sessionId: number, pts: Point[]): Promise<void> {
  if (pts.length === 0) return;
  const now = pts[pts.length - 1].t;
  const key = (k: string) => `${k}:${sessionId}`;

  // --- forgot to stop -------------------------------------------------------
  if (pts.some((p) => (p.spd ?? 0) > MOVING)) setSetting(key('lastMoving'), String(now));
  if (settingOn('stopReminder', true) && getSetting(key('reminded')) == null) {
    const lastMoving = Number(getSetting(key('lastMoving')) ?? now);
    const session = getSession(sessionId);
    const hour = new Date(now).getHours();
    const stillLong = now - lastMoving > STILL_MINUTES * 60000 && hour >= 15;
    const veryLong = session ? now - session.start > 13 * 3600000 : false;
    if (stillLong || veryLong) {
      setSetting(key('reminded'), String(now));
      await show('SkiTracker neemt nog op', 'Je staat al een tijd stil. Open de app om je skidag af te sluiten.');
    }
  }

  // --- optional: short message after each run (default off) -------------------
  if (!settingOn('notifyRuns', false)) return;
  const lastCheck = Number(getSetting(key('runCheck')) ?? 0);
  if (now - lastCheck < 45000) return;
  setSetting(key('runCheck'), String(now));
  const recent = analyse(getPointsSince(sessionId, now - 2 * 3600000));
  const lastIdx = recent.points.length - 1;
  const done = recent.segments.filter(
    (s, i) => s.kind === 'run' && (i < recent.segments.length - 1 || s.end < lastIdx - 15),
  );
  const notified = Number(getSetting(key('runNotified')) ?? 0);
  const fresh = done.filter((s) => s.startTime > notified);
  if (fresh.length === 0) return;
  const run = fresh[fresh.length - 1];
  const count = Number(getSetting(key('runCount')) ?? 0) + fresh.length;
  setSetting(key('runCount'), String(count));
  setSetting(key('runNotified'), String(run.startTime));
  const kmh = (run.maxSpeed * 3.6).toLocaleString(LOCALE(), { maximumFractionDigits: 1 });
  await show(`Afdaling ${count}`, `Top ${kmh} km/u · ${Math.round(run.vertical)} m omlaag · ${Math.round(run.duration / 60)} min`);
}

// --- morning reminder: after a ski day, 08:30 next morning "tap to start" (backup for auto-start) ---
export async function scheduleMorning(sport: Sport = 'ski'): Promise<void> {
  await cancelMorning();
  if (!settingOn('morningReminder', true)) return;
  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title: t(morningTitle(sport)),
      body: t('Tik hier om de opname te starten.'),
      data: { action: 'start' },
      ...(Platform.OS === 'android' ? { channelId: CHANNEL } : {}),
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: nextMorning(new Date()) },
  }).catch(() => null);
  if (id) setSetting('morningId', id);
}

export async function cancelMorning(): Promise<void> {
  const id = getSetting('morningId');
  if (!id) return;
  setSetting('morningId', '');
  await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
  await Notifications.dismissNotificationAsync(id).catch(() => {});
}

/** Once per ski day (first fixes with internet): UV warning now and a sunscreen reminder at 12:30. */
let uvBusy = false;
export async function uvCheck(lat: number, lon: number): Promise<void> {
  if (uvBusy || !settingOn('uvReminder', true)) return;
  const today = new Date().toDateString();
  if (getSetting('uvDay') === today) return;
  uvBusy = true;
  try {
    const uv = await uvToday(lat, lon, { get: getSetting, set: setSetting });
    if (!uv) return;
    setSetting('uvDay', today);
    setSetting('uvToday', JSON.stringify({ day: today, ...uv }));
    const plan = uvPlan(uv, new Date());
    if (plan.now) await show(plan.now.title, plan.now.body);
    if (plan.later)
      await Notifications.scheduleNotificationAsync({
        content: { title: t('Zonnebrand'), body: t(plan.laterBody), ...(Platform.OS === 'android' ? { channelId: CHANNEL } : {}) },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: plan.later },
      }).catch(() => null);
  } catch {
    // offline: next batch of points tries again
  } finally {
    uvBusy = false;
  }
}

/** After a real ski day: a notification with the key numbers; a tap opens the day. */
export async function showDayReport(sessionId: number): Promise<void> {
  // the pistes of this day are matched a moment after stopping; wait for that (max 10 s) to find records
  let records: PisteRecord[] = [];
  try {
    const osm = await import('./osm');
    await Promise.race([osm.backfillPistes(), new Promise((res) => setTimeout(res, 10000))]);
    records = osm.recordsOfDay(sessionId);
  } catch {
    records = [];
  }
  const r = dayReport(analyse(getPoints(sessionId)), records);
  if (!r) return;
  await Notifications.scheduleNotificationAsync({
    content: { title: t(r.title), body: t(r.body), data: { action: 'open', id: sessionId }, ...(Platform.OS === 'android' ? { channelId: CHANNEL } : {}) },
    trigger: null,
  }).catch(() => null);
}
