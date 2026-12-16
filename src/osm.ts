// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Loads piste/lift data from OpenStreetMap (Overpass API) once per area and keeps it in SQLite,
// so names, colours and the piste layer on the map also work offline afterwards.
// Stores the matched runs per piste in run_piste, for comparisons across days.
// Data © OpenStreetMap contributors, ODbL 1.0.
import { LOCALE } from './i18n';
import { findRecords, PisteRecord } from './pisteRecords';
import { analyse, Analysis, haversine, setStationHeights } from './analysis';
import { getDb, getPoints, getSetting, listSessions, setSetting } from './db';
import type { LiftRideRow } from './liftInfo';
import { hutsQuery, matchDay, OsmArea, overpassQuery, parseHuts, parseOverpass, SegMatch, skiBbox } from './pistes';
import type { AreaIn } from './collect';
import { cachedAreaFromRelease } from './areaCache';
import { mergeAreas } from './route';
import { ensureTerrain, ensureTerrainAround } from './dem';

/** Bump when matching changes, so stored matches are redone. */
export const PISTE_VERSION = 2; // 2: also store every piste a run went over (piste_done)
const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const PAD = 0.04; // ~4 km around the ski area, so the rest of the day stays covered
const MAX_SPAN = 0.5; // degrees; larger = probably not one ski area, skip

const memo = new Map<number, OsmArea>();

type AreaRow = { id: number; json: string };

/** Cached area that covers the bbox, or null. */
export function cachedArea(b: [number, number, number, number]): OsmArea | null {
  const row = getDb().getFirstSync<AreaRow>(
    'SELECT id, json FROM osm_areas WHERE s <= ? AND w <= ? AND n >= ? AND e >= ? ORDER BY fetched DESC LIMIT 1',
    b[0], b[1], b[2], b[3],
  );
  if (!row) return null;
  let a = memo.get(row.id);
  if (!a) {
    a = JSON.parse(row.json) as OsmArea;
    memo.set(row.id, a);
  }
  return a;
}

async function overpass(q: string): Promise<{ elements?: unknown[] }> {
  let last: unknown = null;
  for (const url of ENDPOINTS) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 100_000);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'SkiTracker/1.0 (+https://github.com/Patrick-Ster/Ski-Tracker)' },
        body: `data=${encodeURIComponent(q)}`,
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`${url.split('/')[2]}: HTTP ${res.status}`);
      const json = await res.json();
      setSetting('osmError', '');
      return json;
    } catch (e) {
      last = e instanceof Error && e.name === 'AbortError' ? new Error(`${url.split('/')[2]}: te traag (timeout)`) : e;
    }
  }
  const err = last instanceof Error ? last : new Error('Overpass niet bereikbaar');
  setSetting('osmError', `${new Date().toLocaleTimeString(LOCALE(), { hour: '2-digit', minute: '2-digit' })} ${err.message}`);
  throw err;
}

/** Last download error of the piste data ('' when the last one worked). */
export function osmError(): string {
  return getSetting('osmError') ?? '';
}

/** Cached areas overlapping a box, merged; for a day that went partly outside a downloaded area. */
export function overlappingArea(b: [number, number, number, number]): OsmArea | null {
  const rows = getDb().getAllSync<{ id: number }>(
    'SELECT id FROM osm_areas WHERE s <= ? AND n >= ? AND w <= ? AND e >= ? ORDER BY fetched DESC',
    b[2], b[0], b[3], b[1],
  );
  const areas: OsmArea[] = [];
  for (const r of rows) {
    let a = memo.get(r.id);
    if (!a) {
      const row = getDb().getFirstSync<{ json: string }>('SELECT json FROM osm_areas WHERE id = ?', r.id);
      if (!row) continue;
      a = JSON.parse(row.json) as OsmArea;
      memo.set(r.id, a);
    }
    areas.push(a);
  }
  if (!areas.length) return null;
  return areas.length === 1 ? areas[0] : mergeAreas(areas);
}

let aroundBusy = false;
let aroundFailedAt = 0;
/** While recording: pistes and lifts around you are downloaded by themselves (6 km), once per area.
 *  Cheap when already there; after a failure it tries again after 5 minutes. */
export async function ensureAreaAround(lat: number, lon: number): Promise<void> {
  if (aroundBusy || Date.now() - aroundFailedAt < 5 * 60000) return;
  const b = boxAround(lat, lon, 1.5);
  if (cachedArea(b)) return;
  aroundBusy = true;
  try {
    const big = boxAround(lat, lon, 6);
    const area = await fetchArea(big);
    if (area.pistes.length + area.lifts.length === 0) {
      aroundFailedAt = Date.now() + 55 * 60000; // nothing here (village, road): ask again in an hour
      return;
    }
    const r = getDb().runSync(
      'INSERT INTO osm_areas (s, w, n, e, fetched, json) VALUES (?, ?, ?, ?, ?, ?)',
      big[0], big[1], big[2], big[3], Date.now(), JSON.stringify(area),
    );
    memo.set(Number(r.lastInsertRowId), area);
    stationIndex = null;
    await ensureTerrainAround(lat, lon, 6).catch(() => 0);
  } catch {
    aroundFailedAt = Date.now();
  } finally {
    aroundBusy = false;
  }
}

async function fetchArea(b: [number, number, number, number]): Promise<OsmArea> {
  // first the pre-built data from GitHub (all of Europe, monthly), then the public Overpass servers
  const pre = await cachedAreaFromRelease(b).catch(() => null);
  if (pre) return pre;
  return parseOverpass((await overpass(overpassQuery(b))) as Parameters<typeof parseOverpass>[0]);
}

export type AreaResult = { area: OsmArea | null; status: 'ok' | 'cached' | 'none' | 'offline' | 'too-big' };

let areaPending: Promise<AreaResult> | null = null;
/** Area for this day: from the cache, or downloaded (when allowed). Calls while a download runs share it. */
export function areaFor(a: Analysis, allowNetwork: boolean): Promise<AreaResult> {
  if (areaPending) return areaPending;
  const p = areaForInner(a, allowNetwork);
  areaPending = p;
  p.finally(() => {
    if (areaPending === p) areaPending = null;
  }).catch(() => undefined);
  return p;
}

async function areaForInner(a: Analysis, allowNetwork: boolean): Promise<AreaResult> {
  const b = skiBbox(a);
  if (!b) return { area: null, status: 'none' };
  if (allowNetwork) await ensureTerrain(b).catch(() => 0);
  const hit = cachedArea(b);
  if (hit) return { area: hit, status: 'cached' };
  if (b[2] - b[0] > MAX_SPAN || b[3] - b[1] > MAX_SPAN) return { area: null, status: 'too-big' };
  if (!allowNetwork) return { area: null, status: 'offline' };
  const big: [number, number, number, number] = [b[0] - PAD, b[1] - PAD, b[2] + PAD, b[3] + PAD];
  let area: OsmArea;
  try {
    area = await fetchArea(big);
  } catch {
    return { area: null, status: 'offline' };
  }
  const r = getDb().runSync(
    'INSERT INTO osm_areas (s, w, n, e, fetched, json) VALUES (?, ?, ?, ?, ?, ?)',
    big[0], big[1], big[2], big[3], Date.now(), JSON.stringify(area),
  );
  memo.set(Number(r.lastInsertRowId), area);
  stationIndex = null;
  return { area, status: 'ok' };
}

/** Saves the matches of a finished day, for the per-piste history. */
export function saveMatches(sessionId: number, a: Analysis, m: Map<number, SegMatch>): void {
  const d = getDb();
  d.withTransactionSync(() => {
    d.runSync('DELETE FROM run_piste WHERE session_id = ?', sessionId);
    d.runSync('DELETE FROM piste_done WHERE session_id = ?', sessionId);
    for (const s of a.segments) {
      const sm = m.get(s.startTime);
      for (const part of sm?.parts ?? [])
        if (part.share >= 0.2 || part.key === sm?.primary?.key)
          d.runSync('INSERT OR IGNORE INTO piste_done (session_id, kind, piste_key) VALUES (?, ?, ?)', sessionId, s.kind, part.key);
      const p = sm?.primary;
      if (!p) continue;
      d.runSync(
        `INSERT OR REPLACE INTO run_piste (session_id, start_t, kind, piste_key, name, diff, duration, distance, vertical, max_speed, avg_speed, wait)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        sessionId, s.startTime, s.kind, p.key, p.name, p.diff, s.duration, s.distance, s.vertical, s.maxSpeed, s.avgSpeed, s.wait ?? null,
      );
    }
  });
  setSetting(`pisteDone:${sessionId}`, String(PISTE_VERSION));
}

export type PisteRun = {
  session_id: number;
  start_t: number;
  duration: number;
  distance: number;
  vertical: number;
  max_speed: number;
  avg_speed: number;
  wait: number | null;
};

/** Every recorded run (or lift ride) on this piste/lift, oldest first. */
export function pisteHistory(key: string, kind: 'run' | 'lift' = 'run'): PisteRun[] {
  return getDb().getAllSync<PisteRun>(
    'SELECT session_id, start_t, duration, distance, vertical, max_speed, avg_speed, wait FROM run_piste WHERE piste_key = ? AND kind = ? ORDER BY start_t',
    key, kind,
  );
}

/** Piste records set in this day (see pisteRecords.ts). Needs the day's runs matched to pistes first. */
export function recordsOfDay(sessionId: number): PisteRecord[] {
  const rows = getDb().getAllSync<{ piste_key: string; name: string } & PisteRun>(
    "SELECT piste_key, name, session_id, start_t, duration, distance, vertical, max_speed, avg_speed, wait FROM run_piste WHERE session_id = ? AND kind = 'run'",
    sessionId,
  );
  return findRecords(sessionId, rows.map((r) => ({ key: r.piste_key, name: r.name, run: r })), (k) => pisteHistory(k));
}

export type PisteTotal = { piste_key: string; name: string; diff: string | null; n: number; best: number; vertical: number };

/** Pistes skied most often, over all days (for the season screen). */
export function topPistes(limit = 10): PisteTotal[] {
  return getDb().getAllSync<PisteTotal>(
    `SELECT piste_key, MAX(name) AS name, MAX(diff) AS diff, COUNT(*) AS n, MAX(max_speed) AS best, SUM(vertical) AS vertical
     FROM run_piste WHERE kind = 'run' GROUP BY piste_key ORDER BY n DESC, vertical DESC LIMIT ?`,
    limit,
  );
}

let backfilling = false;
/** Matches finished days that have not been matched yet (one by one, stops when offline). */
export async function backfillPistes(): Promise<number> {
  if (backfilling) return 0;
  backfilling = true;
  let done = 0;
  try {
    for (const s of listSessions()) {
      if (s.end == null || s.points < 10) continue;
      if (getSetting(`pisteDone:${s.id}`) === String(PISTE_VERSION)) continue;
      await new Promise((r) => setTimeout(r, 50)); // keep the UI responsive
      const a = analyse(getPoints(s.id));
      const res = await areaFor(a, true);
      if (res.status === 'offline') break;
      if (!res.area) {
        if (res.status === 'none' || res.status === 'too-big') setSetting(`pisteDone:${s.id}`, String(PISTE_VERSION));
        continue;
      }
      saveMatches(s.id, a, matchDay(a, res.area));
      done++;
    }
  } finally {
    backfilling = false;
  }
  return done;
}

// --- Download an area in advance (Settings), for offline use on the slopes --------------

/** Box of about km kilometres around a point. */
export function boxAround(lat: number, lon: number, km: number): [number, number, number, number] {
  const dLat = km / 111.32;
  const dLon = km / (111.32 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  return [lat - dLat, lon - dLon, lat + dLat, lon + dLon];
}

export type StoredArea = { id: number; name: string | null; fetched: number; bytes: number; pistes: number; lifts: number; lat: number; lon: number };

/** Downloads pistes and lifts within km of a point and keeps them. Throws when nothing is there. */
export async function downloadAround(lat: number, lon: number, km: number, name: string | null): Promise<StoredArea> {
  const b = boxAround(lat, lon, km);
  const area = await fetchArea(b);
  await ensureTerrainAround(lat, lon, km).catch(() => 0);
  if (area.pistes.length + area.lifts.length === 0) throw new Error(`Geen pistes of liften gevonden binnen ${km} km.`);
  const json = JSON.stringify(area);
  const r = getDb().runSync(
    'INSERT INTO osm_areas (s, w, n, e, fetched, json, name) VALUES (?, ?, ?, ?, ?, ?, ?)',
    b[0], b[1], b[2], b[3], Date.now(), json, name,
  );
  const id = Number(r.lastInsertRowId);
  memo.set(id, area);
  stationIndex = null;
  return { id, name, fetched: Date.now(), bytes: json.length, pistes: area.pistes.length, lifts: area.lifts.length, lat, lon };
}

/** All stored areas, newest first (also the ones loaded automatically for a ski day). */
export function storedAreas(): StoredArea[] {
  const rows = getDb().getAllSync<{ id: number; name: string | null; fetched: number; s: number; w: number; n: number; e: number; bytes: number }>(
    'SELECT id, name, fetched, s, w, n, e, length(json) AS bytes FROM osm_areas ORDER BY fetched DESC',
  );
  return rows.map((r) => {
    let a = memo.get(r.id);
    if (!a) {
      const row = getDb().getFirstSync<{ json: string }>('SELECT json FROM osm_areas WHERE id = ?', r.id);
      a = row ? (JSON.parse(row.json) as OsmArea) : { pistes: [], lifts: [] };
      memo.set(r.id, a);
    }
    return { id: r.id, name: r.name, fetched: r.fetched, bytes: r.bytes, pistes: a.pistes.length, lifts: a.lifts.length, lat: (r.s + r.n) / 2, lon: (r.w + r.e) / 2 };
  });
}

export function deleteArea(id: number): void {
  getDb().runSync('DELETE FROM osm_areas WHERE id = ?', id);
  memo.delete(id);
  stationIndex = null;
}

/** Place search (OpenStreetMap Nominatim), e.g. "St. Anton am Arlberg". */
export async function findPlace(q: string): Promise<{ lat: number; lon: number; name: string } | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=nl&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'SkiTracker/1.0 (+https://github.com/Patrick-Ster/Ski-Tracker)' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const j = (await res.json()) as { lat: string; lon: string; display_name: string }[];
  if (!j.length) return null;
  return { lat: Number(j[0].lat), lon: Number(j[0].lon), name: j[0].display_name.split(',')[0] };
}

// --- Pistes verzamelen -------------------------------------------------------------

/** All stored areas with their data, for the collection screen. */
export function allAreas(): AreaIn[] {
  const rows = getDb().getAllSync<{ id: number; name: string | null; s: number; w: number; n: number; e: number }>(
    'SELECT id, name, s, w, n, e FROM osm_areas ORDER BY fetched DESC',
  );
  return rows.map((r) => {
    let a = memo.get(r.id);
    if (!a) {
      const row = getDb().getFirstSync<{ json: string }>('SELECT json FROM osm_areas WHERE id = ?', r.id);
      a = row ? (JSON.parse(row.json) as OsmArea) : { pistes: [], lifts: [] };
      memo.set(r.id, a);
    }
    return { id: r.id, name: r.name, lat: (r.s + r.n) / 2, lon: (r.w + r.e) / 2, area: a, spanKm: (r.n - r.s) * 111.32 };
  });
}

/** On how many days each piste (kind 'run') or lift (kind 'lift') was done. */
export function doneCounts(kind: 'run' | 'lift'): Map<string, number> {
  const rows = getDb().getAllSync<{ piste_key: string; n: number }>(
    'SELECT piste_key, COUNT(*) AS n FROM piste_done WHERE kind = ? GROUP BY piste_key',
    kind,
  );
  return new Map(rows.map((r) => [r.piste_key, r.n]));
}

/** Adds huts/restaurants to areas stored before round 7 (once, when online). Returns how many were updated. */
export async function refreshHuts(): Promise<number> {
  const rows = getDb().getAllSync<{ id: number; s: number; w: number; n: number; e: number; json: string }>('SELECT id, s, w, n, e, json FROM osm_areas');
  let n = 0;
  for (const r of rows) {
    const area = JSON.parse(r.json) as OsmArea;
    if (area.huts) continue;
    let json: { elements?: unknown[] };
    try {
      json = await overpass(hutsQuery([r.s, r.w, r.n, r.e]));
    } catch {
      break; // offline: try again next start
    }
    area.huts = parseHuts(json as Parameters<typeof parseHuts>[0], area);
    getDb().runSync('UPDATE osm_areas SET json = ? WHERE id = ?', JSON.stringify(area), r.id);
    memo.set(r.id, area);
    n++;
  }
  return n;
}

export type LiftRide = { key: string; name: string; t: number; wait: number };
/** Every lift ride with a known queue time, for the wait-per-hour overview. */
export function liftRides(): LiftRide[] {
  return getDb()
    .getAllSync<{ piste_key: string; name: string; start_t: number; wait: number }>(
      "SELECT piste_key, name, start_t, wait FROM run_piste WHERE kind = 'lift' AND wait IS NOT NULL",
    )
    .map((r) => ({ key: r.piste_key, name: r.name, t: r.start_t, wait: r.wait }));
}

/** Every piste done per day (for medals). */
export function pisteDays(): { key: string; dayId: number; dayStart: number }[] {
  return getDb()
    .getAllSync<{ piste_key: string; session_id: number; start: number }>(
      "SELECT d.piste_key, d.session_id, s.start FROM piste_done d JOIN sessions s ON s.id = d.session_id WHERE d.kind = 'run'",
    )
    .map((r) => ({ key: r.piste_key, dayId: r.session_id, dayStart: r.start }));
}

/** Pistes skied most often in a time window (season recap). */
export function topPistesBetween(start: number, end: number, limit = 3): PisteTotal[] {
  return getDb().getAllSync<PisteTotal>(
    `SELECT r.piste_key, MAX(r.name) AS name, MAX(r.diff) AS diff, COUNT(*) AS n, MAX(r.max_speed) AS best, SUM(r.vertical) AS vertical
     FROM run_piste r JOIN sessions s ON s.id = r.session_id
     WHERE r.kind = 'run' AND s.start >= ? AND s.start < ?
     GROUP BY r.piste_key ORDER BY n DESC, vertical DESC LIMIT ?`,
    start, end, limit,
  );
}

export type SeasonCounts = { pistes: number; lifts: number; byDiff: Record<string, number> };
/** Different pistes and lifts done between two times (every piste a run went over counts). */
export function seasonCounts(start: number, end: number): SeasonCounts {
  const d = getDb();
  const n = (kind: 'run' | 'lift') =>
    d.getFirstSync<{ n: number }>(
      `SELECT COUNT(DISTINCT p.piste_key) AS n FROM piste_done p JOIN sessions s ON s.id = p.session_id
       WHERE p.kind = ? AND s.start >= ? AND s.start < ?`,
      kind, start, end,
    )?.n ?? 0;
  const rows = d.getAllSync<{ diff: string | null; n: number }>(
    `SELECT diff, COUNT(DISTINCT piste_key) AS n FROM run_piste r JOIN sessions s ON s.id = r.session_id
     WHERE r.kind = 'run' AND s.start >= ? AND s.start < ? GROUP BY diff`,
    start, end,
  );
  const byDiff: Record<string, number> = {};
  for (const r of rows) byDiff[r.diff ?? 'unknown'] = r.n;
  return { pistes: n('run'), lifts: n('lift'), byDiff };
}

// --- official station heights for the analysis -------------------------------------------------
let stationIndex: { lat: number; lon: number; ele: number }[] | null = null;
function stations(): { lat: number; lon: number; ele: number }[] {
  if (stationIndex) return stationIndex;
  const seen = new Set<string>();
  stationIndex = [];
  try {
    for (const a of allAreas())
      for (const st of a.area.stations ?? []) {
        const k = `${st.lat},${st.lon}`;
        if (!seen.has(k)) {
          seen.add(k);
          stationIndex.push(st);
        }
      }
  } catch {
    stationIndex = [];
  }
  return stationIndex;
}
/** Height of the nearest lift station within 100 m, or null. */
export function stationHeightAt(lat: number, lon: number): number | null {
  let best: number | null = null;
  let bd = 100;
  for (const st of stations()) {
    if (Math.abs(st.lat - lat) > 0.002 || Math.abs(st.lon - lon) > 0.003) continue;
    const d = haversine(st, { lat, lon });
    if (d < bd) {
      bd = d;
      best = st.ele;
    }
  }
  return best;
}
setStationHeights(stationHeightAt);

/** Every ride you did on one lift (run_piste rows of kind 'lift'), oldest first. */
export function liftRideRows(key: string): LiftRideRow[] {
  return getDb().getAllSync<LiftRideRow>(
    "SELECT session_id, start_t, duration, vertical, wait FROM run_piste WHERE kind = 'lift' AND piste_key = ? ORDER BY start_t",
    key,
  );
}

/** Adds lift data (capacity, ride time, year) to areas stored before it was read (once per area, when online). */
export async function refreshLiftInfo(): Promise<number> {
  const rows = getDb().getAllSync<{ id: number; s: number; w: number; n: number; e: number; json: string }>('SELECT id, s, w, n, e, json FROM osm_areas');
  let n = 0;
  for (const r of rows) {
    const area = JSON.parse(r.json) as OsmArea;
    if (area.liftInfoV) continue;
    let fresh: OsmArea;
    try {
      fresh = parseOverpass((await overpass(overpassQuery([r.s, r.w, r.n, r.e]))) as Parameters<typeof parseOverpass>[0]);
    } catch {
      break; // offline: try again next start
    }
    const byKey = new Map(fresh.lifts.map((l) => [l.key, l]));
    for (const l of area.lifts) {
      const f = byKey.get(l.key);
      if (f?.info) l.info = f.info;
      if (f?.hours && !l.hours) l.hours = f.hours;
    }
    area.liftInfoV = 1;
    getDb().runSync('UPDATE osm_areas SET json = ? WHERE id = ?', JSON.stringify(area), r.id);
    memo.set(r.id, area);
    n++;
  }
  return n;
}
