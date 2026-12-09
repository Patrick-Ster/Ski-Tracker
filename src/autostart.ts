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
import { allAreas } from './osm';
import { pickStations, shouldStart, Station } from './stations';

export const GEOFENCE_TASK = 'ski-geofence-task';
const PAD = 0.02; // must match the padding in osm.ts
// auto-start only 7:00–15:59 (see shouldStart)

type Region = Location.LocationRegion & { identifier: string };

/** One circular region per known ski area (the runs/lifts of earlier days, without padding). */
export function knownRegions(): Region[] {
  const rows = getDb().getAllSync<{ id: number; s: number; w: number; n: number; e: number }>(
    // only areas of real ski days: a downloaded 10 km box would also cover the hotel
    'SELECT id, s, w, n, e FROM osm_areas WHERE name IS NULL ORDER BY fetched DESC LIMIT 20',
  );
  return rows.map((r) => {
    const s = r.s + PAD, w = r.w + PAD, n = r.n - PAD, e = r.e - PAD;
    const c = { lat: (s + n) / 2, lon: (w + e) / 2 };
    const radius = Math.min(15000, Math.max(1500, haversine(c, { lat: n, lon: e }) + 500));
    return { identifier: `area-${r.id}`, latitude: c.lat, longitude: c.lon, radius: Math.round(radius), notifyOnEnter: true, notifyOnExit: false };
  });
}

/** Small circles around lift valley stations (see src/stations.ts for why). */
export function stationList(): Station[] {
  const lifts = new Map<string, { key: string; bottom: [number, number] }>();
  for (const a of allAreas())
    for (const l of a.area.lifts) {
      const line = l.lines[0];
      if (line?.length && !lifts.has(l.key)) lifts.set(l.key, { key: l.key, bottom: line[0] });
    }
  const db = getDb();
  const first = new Map(
    db
      .getAllSync<{ k: string; n: number }>(
        `SELECT piste_key AS k, COUNT(*) AS n FROM run_piste r WHERE kind = 'lift'
         AND start_t = (SELECT MIN(start_t) FROM run_piste x WHERE x.session_id = r.session_id AND x.kind = 'lift') GROUP BY piste_key`,
      )
      .map((r) => [r.k, r.n]),
  );
  const used = new Map(
    db.getAllSync<{ k: string; n: number }>("SELECT piste_key AS k, COUNT(*) AS n FROM run_piste WHERE kind = 'lift' GROUP BY piste_key").map((r) => [r.k, r.n]),
  );
  let anchor: [number, number] | null = null;
  try {
    const h = getSetting('hotel');
    if (h) {
      const x = JSON.parse(h) as { lat: number; lon: number };
      anchor = [x.lat, x.lon];
    }
  } catch {
    // no hotel
  }
  if (!anchor) {
    const last = listSessions().find((x) => x.points > 10);
    const p = last ? db.getFirstSync<{ lat: number; lon: number }>('SELECT lat, lon FROM points WHERE session_id = ? ORDER BY t LIMIT 1', last.id) : null;
    if (p) anchor = [p.lat, p.lon];
  }
  return pickStations([...lifts.values()], first, used, anchor, 60);
}
const stationRegions = (): Region[] =>
  stationList().map((s) => ({ identifier: s.id, latitude: s.lat, longitude: s.lon, radius: 150, notifyOnEnter: true, notifyOnExit: true }));

const today = () => new Date().toDateString();

TaskManager.defineTask<{ eventType: Location.GeofencingEventType; region: Location.LocationRegion }>(GEOFENCE_TASK, async ({ data, error }) => {
  if (error || !data) return;
  try {
    const ok = shouldStart({
      id: data.region?.identifier ?? '',
      event: data.eventType === Location.GeofencingEventType.Enter ? 'enter' : 'exit',
      hour: new Date().getHours(),
      autoStart: settingOn('autoStart', true),
      recording: getActiveSessionId() != null,
      startedToday: getSetting('autoStartDay') === today(),
      skiedToday: listSessions().some((s) => new Date(s.start).toDateString() === today()), // already skied (and stopped) today
    });
    if (!ok) return;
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
  const regions = [...knownRegions(), ...stationRegions()]; // Android allows 100 per app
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
