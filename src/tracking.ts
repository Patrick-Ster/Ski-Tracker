// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Background GPS tracking. Imported from index.ts so the task is defined at module scope,
// also when Android starts the JS runtime headless for a location update.
import { t } from './i18n';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Barometer } from 'expo-sensors';
import { decideHotel, Hotel, HotelState } from './hotel';
import { invalidateSummary } from './season';
import { addPoints, endSession, getActiveSessionId, getPointsSince, getSession, getSetting, setSetting, startSession } from './db';
import type { Point } from './analysis';
import { cancelMorning, showDayReport, uvCheck, onNewPoints, requestNotificationPermission, scheduleMorning, settingOn, show } from './notify';
import { decideMode, GPS_INTERVAL, GpsMode } from './gpsMode';
import { DEFAULT_THEME, THEMES, ThemeId } from './theme';
import { ensureTerrainAround } from './dem';
import { ensureAreaAround } from './osm';
import { captureWeather } from './weather';

export const LOCATION_TASK = 'ski-location-task';

// --- barometer (only on phones that have one) ----------------------------------------
let baro: { hPa: number; at: number } | null = null;
let baroSub: { remove: () => void } | null = null;
let baroChecked = false;

async function ensureBarometer() {
  if (baroSub || baroChecked) return;
  baroChecked = true;
  try {
    if (!(await Barometer.isAvailableAsync())) return;
    Barometer.setUpdateInterval(1000);
    baroSub = Barometer.addListener(({ pressure }) => {
      if (pressure > 300 && pressure < 1100) baro = { hPa: pressure, at: Date.now() };
    });
  } catch {
    baroSub = null;
  }
}

function stopBarometer() {
  baroSub?.remove();
  baroSub = null;
  baroChecked = false;
  baro = null;
}

export async function hasBarometer(): Promise<boolean> {
  return Barometer.isAvailableAsync().catch(() => false);
}

// --- adaptive GPS rate ------------------------------------------------------------------
const currentMode = (): GpsMode => (getSetting('gpsMode') as GpsMode | null) ?? 'active';

function locationOptions(mode: GpsMode): Location.LocationTaskOptions {
  return {
    accuracy: mode === 'active' ? Location.Accuracy.BestForNavigation : Location.Accuracy.High,
    timeInterval: GPS_INTERVAL[mode],
    distanceInterval: 0,
    pausesUpdatesAutomatically: false,
    activityType: Location.LocationActivityType.Fitness,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: t('SkiTracker neemt op'),
      notificationBody: t('Je dag wordt bijgehouden. Open de app om te stoppen.'),
      notificationColor: THEMES[(getSetting('theme') as ThemeId | null) ?? DEFAULT_THEME]?.c.rec ?? '#D7262E',
      killServiceOnDestroy: false,
    },
  };
}

async function startUpdates(mode: GpsMode = 'active') {
  setSetting('gpsMode', mode);
  setSetting('gpsModeAt', String(Date.now()));
  await Location.startLocationUpdatesAsync(LOCATION_TASK, locationOptions(mode));
}

/** Switches the GPS rate when the battery saver is on. Safety net: if the first fix after a switch
 *  comes more than 3 minutes late, Android probably refused to keep the foreground service; then
 *  the saver turns itself off and asks to open the app (which restores the service). */
async function adaptRate(sessionId: number, pts: Point[]) {
  const now = pts[pts.length - 1].t;
  const pending = getSetting('gpsCheckPending');
  if (pending) {
    setSetting('gpsCheckPending', '');
    if (pts[0].t - Number(pending) > 180000) {
      setSetting('gpsSaver', '0');
      await startUpdates('active');
      await show('Accubesparing uitgezet', 'Android hield de GPS niet actief na het wisselen. Open de app even, dan neemt hij weer volledig op.');
      return;
    }
  }
  if (!settingOn('gpsSaver', false)) {
    if (currentMode() !== 'active') await startUpdates('active');
    return;
  }
  const cur = currentMode();
  const next = decideMode(getPointsSince(sessionId, now - 240000), now, cur, Number(getSetting('gpsModeAt') ?? 0));
  if (next === cur) return;
  await startUpdates(next);
  setSetting('gpsCheckPending', String(now));
}

/** Stops the recording when you are back at your hotel in the afternoon (setting 'hotel'). */
async function checkHotel(sessionId: number, pts: Point[]): Promise<boolean> {
  const raw = getSetting('hotel');
  if (!raw || getSetting('autoStopHotel') === '0') return false;
  const hotel = JSON.parse(raw) as Hotel;
  const key = `hotelState:${sessionId}`;
  const prev: HotelState = JSON.parse(getSetting(key) ?? '{"away":false,"since":null}');
  const res = decideHotel(prev, pts, hotel, getSession(sessionId)?.start ?? 0);
  setSetting(key, JSON.stringify(res.state));
  if (!res.stop) return false;
  await stopTracking();
  invalidateSummary(sessionId);
  await show('Opname gestopt bij je hotel', 'Je skidag is opgeslagen. Open de app voor je cijfers.');
  return true;
}

let terrainAt: { lat: number; lon: number } | null = null;

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(LOCATION_TASK, async ({ data, error }) => {
  if (error || !data) return;
  const sessionId = getActiveSessionId();
  if (sessionId == null) return;
  await ensureBarometer();
  const pressure = baro && Date.now() - baro.at < 10000 ? baro.hPa : null;
  const pts: Point[] = data.locations.map((l) => ({
    t: l.timestamp,
    lat: l.coords.latitude,
    lon: l.coords.longitude,
    alt: l.coords.altitude,
    acc: l.coords.accuracy,
    spd: l.coords.speed,
    prs: pressure,
  }));
  // Android can hand over a cached fix from before Start (minutes old); keep only points from this session.
  const since = getSession(sessionId)?.start ?? 0;
  const fresh = pts.filter((p) => p.t >= since - 5000 && p.t <= Date.now() + 60000);
  if (fresh.length === 0) return;
  try {
    addPoints(sessionId, fresh);
    await onNewPoints(sessionId, fresh);
  } catch {
    // never let a storage or notification error kill the location service
  }
  // weather hours of the day (at most every 30 min), so the day's weather can be shown afterwards
  captureWeather(fresh[fresh.length - 1].lat, fresh[fresh.length - 1].lon, { get: getSetting, set: setSetting });
  // UV index once per day, with a sunscreen reminder
  uvCheck(fresh[fresh.length - 1].lat, fresh[fresh.length - 1].lon).catch(() => undefined);
  // pistes and lifts around you, for names and the piste map (once per area; retries after a failure)
  ensureAreaAround(fresh[fresh.length - 1].lat, fresh[fresh.length - 1].lon).catch(() => undefined);
  // terrain tiles for exact heights: once per ~5 km moved (cheap when already on the phone)
  const p0 = fresh[fresh.length - 1];
  if (!terrainAt || Math.abs(terrainAt.lat - p0.lat) > 0.04 || Math.abs(terrainAt.lon - p0.lon) > 0.06) {
    terrainAt = { lat: p0.lat, lon: p0.lon };
    ensureTerrainAround(p0.lat, p0.lon).catch(() => {
      terrainAt = null;
    });
  }
  try {
    if (await checkHotel(sessionId, fresh)) return;
  } catch {
    // keep recording
  }
  try {
    await adaptRate(sessionId, fresh);
  } catch {
    // keep recording at the current rate
  }
});

export type PermissionResult = { ok: boolean; background: boolean; message?: string };

export async function requestPermissions(): Promise<PermissionResult> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted')
    return { ok: false, background: false, message: 'Locatietoestemming is nodig om te kunnen tracken.' };
  // A foreground service started from the app keeps working with "while in use";
  // "always" is a safety net for when Android restarts the service, and needed for auto-start.
  await requestNotificationPermission();
  const bg = await Location.requestBackgroundPermissionsAsync().catch(() => ({ status: 'denied' }));
  return { ok: true, background: bg.status === 'granted' };
}

export async function isTracking(): Promise<boolean> {
  return Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false);
}

export async function startTracking(): Promise<void> {
  if (getActiveSessionId() == null) startSession();
  cancelMorning().catch(() => {});
  setSetting('gpsCheckPending', '');
  await startUpdates('active');
}

/** After an app restart: if a session is active but the service is gone, start it again. */
export async function resumeIfNeeded(): Promise<void> {
  if (getActiveSessionId() != null && !(await isTracking())) {
    const fg = await Location.getForegroundPermissionsAsync();
    if (fg.status === 'granted') await startUpdates('active');
  }
}

export async function stopTracking(): Promise<void> {
  if (await isTracking()) await Location.stopLocationUpdatesAsync(LOCATION_TASK);
  stopBarometer();
  setSetting('gpsMode', 'active');
  const id = getActiveSessionId();
  endSession();
  // a real ski day (1+ hour, enough points): remind tomorrow morning, in case auto-start misses
  const sess = id != null ? getSession(id) : null;
  if (sess && sess.end != null && sess.end - sess.start > 3600000 && sess.points > 200) {
    scheduleMorning(sess.sport === 'snowboard' ? 'snowboard' : 'ski').catch(() => {});
    showDayReport(sess.id).catch(() => {});
  }
}

export function gpsModeNow(): GpsMode {
  return currentMode();
}
