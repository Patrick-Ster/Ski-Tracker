// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Auto-start: geofences around ski areas where you skied before (the cached OpenStreetMap areas).
// When you arrive there in the morning, recording starts by itself and a notification says so.
// Android allows starting the location service from a geofence event. Imported from index.ts.
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { haversine } from './analysis';
import { getActiveSessionId, getDb, getSetting, listSessions, setSetting } from './db';
import { settingOn, show } from './notify';
import { startTracking } from './tracking';

export const GEOFENCE_TASK = 'ski-geofence-task';
const PAD = 0.02; // must match the padding in osm.ts
const FIRST_HOUR = 7;
const LAST_HOUR = 15; // no auto-start from 16:00

type Region = Location.LocationRegion & { identifier: string };

/** One circular region per known ski area (the runs/lifts of earlier days, without padding). */
export function knownRegions(): Region[] {
  const rows = getDb().getAllSync<{ id: number; s: number; w: number; n: number; e: number }>(
    // only areas of real ski days: a downloaded 10 km box would also cover the hotel
    'SELECT id, s, w, n, e FROM osm_areas WHERE name IS NULL ORDER BY fetched DESC LIMIT 90',
  );
  return rows.map((r) => {
    const s = r.s + PAD, w = r.w + PAD, n = r.n - PAD, e = r.e - PAD;
    const c = { lat: (s + n) / 2, lon: (w + e) / 2 };
    const radius = Math.min(15000, Math.max(1500, haversine(c, { lat: n, lon: e }) + 500));
    return { identifier: `area-${r.id}`, latitude: c.lat, longitude: c.lon, radius: Math.round(radius), notifyOnEnter: true, notifyOnExit: false };
  });
}

const today = () => new Date().toDateString();

TaskManager.defineTask<{ eventType: Location.GeofencingEventType; region: Location.LocationRegion }>(GEOFENCE_TASK, async ({ data, error }) => {
  if (error || !data || data.eventType !== Location.GeofencingEventType.Enter) return;
  try {
    if (!settingOn('autoStart', true)) return;
    if (getActiveSessionId() != null) return;
    const hour = new Date().getHours();
    if (hour < FIRST_HOUR || hour > LAST_HOUR) return;
    if (getSetting('autoStartDay') === today()) return;
    if (listSessions().some((s) => new Date(s.start).toDateString() === today())) return; // already skied (and stopped) today
    setSetting('autoStartDay', today());
    try {
      await startTracking();
      await show('Opname automatisch gestart', 'Je bent in een skigebied waar je eerder was. Stoppen of verwijderen kan in de app.');
    } catch {
      await show('Skigebied herkend', 'Opnemen lukte niet automatisch. Open de app en tik op Start.');
    }
  } catch {
    // never crash the headless task
  }
});

/** Registers the geofences when auto-start is on (and needs "always" location permission). */
export async function syncGeofences(): Promise<'on' | 'off' | 'no-areas' | 'no-permission'> {
  const started = await Location.hasStartedGeofencingAsync(GEOFENCE_TASK).catch(() => false);
  const regions = knownRegions();
  const want = settingOn('autoStart', true) && regions.length > 0;
  if (!want) {
    if (started) await Location.stopGeofencingAsync(GEOFENCE_TASK).catch(() => {});
    setSetting('geofenceHash', '');
    return regions.length ? 'off' : 'no-areas';
  }
  const bg = await Location.getBackgroundPermissionsAsync().catch(() => null);
  if (bg?.status !== 'granted') return 'no-permission';
  const hash = JSON.stringify(regions.map((r) => [r.identifier, r.latitude.toFixed(4), r.longitude.toFixed(4), r.radius]));
  // registering again triggers an "enter" for regions you are in, so only do it when something changed
  if (!started || getSetting('geofenceHash') !== hash) {
    await Location.startGeofencingAsync(GEOFENCE_TASK, regions);
    setSetting('geofenceHash', hash);
  }
  return 'on';
}
