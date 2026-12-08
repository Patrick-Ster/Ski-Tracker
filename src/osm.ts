// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Loads piste/lift data from OpenStreetMap (Overpass API) once per area and keeps it in SQLite,
// so names, colours and the piste layer on the map also work offline afterwards.
// Stores the matched runs per piste in run_piste, for comparisons across days.
// Data © OpenStreetMap contributors, ODbL 1.0.
import { analyse, Analysis } from './analysis';
import { getDb, getPoints, getSetting, listSessions, setSetting } from './db';
import { matchDay, OsmArea, overpassQuery, parseOverpass, SegMatch, skiBbox } from './pistes';

/** Bump when matching changes, so stored matches are redone. */
export const PISTE_VERSION = 1;
const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const PAD = 0.02; // ~2 km around the ski area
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

async function fetchArea(b: [number, number, number, number]): Promise<OsmArea> {
  const q = overpassQuery(b);
  let last: unknown = null;
  for (const url of ENDPOINTS) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 100_000);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'SkiTracker/1 (personal Android app)' },
        body: `data=${encodeURIComponent(q)}`,
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return parseOverpass(await res.json());
    } catch (e) {
      last = e;
    }
  }
  throw last ?? new Error('Overpass niet bereikbaar');
}

export type AreaResult = { area: OsmArea | null; status: 'ok' | 'cached' | 'none' | 'offline' | 'too-big' };

/** Area for this day: from the cache, or downloaded (when allowed). */
export async function areaFor(a: Analysis, allowNetwork: boolean): Promise<AreaResult> {
  const b = skiBbox(a);
  if (!b) return { area: null, status: 'none' };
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
  return { area, status: 'ok' };
}

/** Saves the matches of a finished day, for the per-piste history. */
export function saveMatches(sessionId: number, a: Analysis, m: Map<number, SegMatch>): void {
  const d = getDb();
  d.withTransactionSync(() => {
    d.runSync('DELETE FROM run_piste WHERE session_id = ?', sessionId);
    for (const s of a.segments) {
      const p = m.get(s.startTime)?.primary;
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
