// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
import { initI18n } from './i18n';
import * as SQLite from 'expo-sqlite';
import type { Point } from './analysis';

export type Session = {
  id: number;
  name: string | null;
  start: number;
  end: number | null;
  points: number;
  /** 'snowboard' or null (= ski) */
  sport: string | null;
};

let db: SQLite.SQLiteDatabase | null = null;

export function getDb(): SQLite.SQLiteDatabase {
  if (db) return db;
  db = SQLite.openDatabaseSync('skitracker.db');
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      start INTEGER NOT NULL,
      end INTEGER
    );
    CREATE TABLE IF NOT EXISTS points (
      session_id INTEGER NOT NULL,
      t INTEGER NOT NULL,
      lat REAL NOT NULL,
      lon REAL NOT NULL,
      alt REAL,
      acc REAL,
      spd REAL
    );
    CREATE INDEX IF NOT EXISTS points_session ON points(session_id, t);
    CREATE TABLE IF NOT EXISTS state (key TEXT PRIMARY KEY, value TEXT);
    CREATE TABLE IF NOT EXISTS summaries (session_id INTEGER PRIMARY KEY, version INTEGER NOT NULL, json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS osm_areas (id INTEGER PRIMARY KEY AUTOINCREMENT, s REAL, w REAL, n REAL, e REAL, fetched INTEGER, json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS run_piste (
      session_id INTEGER NOT NULL,
      start_t INTEGER NOT NULL,
      kind TEXT NOT NULL,
      piste_key TEXT NOT NULL,
      name TEXT NOT NULL,
      diff TEXT,
      duration REAL, distance REAL, vertical REAL, max_speed REAL, avg_speed REAL, wait REAL,
      PRIMARY KEY (session_id, start_t)
    );
    CREATE INDEX IF NOT EXISTS run_piste_key ON run_piste(piste_key);
    -- every piste/lift a run or lift went over (also the minor parts), for 'pistes verzamelen'
    CREATE TABLE IF NOT EXISTS piste_done (session_id INTEGER NOT NULL, kind TEXT NOT NULL, piste_key TEXT NOT NULL, PRIMARY KEY (session_id, kind, piste_key));
  `);
  // air pressure (barometer), added in round 3
  const cols = db.getAllSync<{ name: string }>('PRAGMA table_info(points)');
  if (!cols.some((c) => c.name === 'prs')) db.execSync('ALTER TABLE points ADD COLUMN prs REAL');
  const scols = db.getAllSync<{ name: string }>('PRAGMA table_info(sessions)');
  if (!scols.some((c) => c.name === 'sport')) db.execSync('ALTER TABLE sessions ADD COLUMN sport TEXT');
  const acols = db.getAllSync<{ name: string }>('PRAGMA table_info(osm_areas)');
  if (!acols.some((c) => c.name === 'name')) db.execSync('ALTER TABLE osm_areas ADD COLUMN name TEXT');
  // One-time reset (build 25): stored piste areas are removed once, so the automatic download during a
  // recording can be tested. Matches already saved per day (run_piste) stay.
  const wiped = db.getFirstSync<{ value: string }>("SELECT value FROM state WHERE key = 'migration:osmWipe1'");
  if (!wiped) {
    db.execSync("DELETE FROM osm_areas; INSERT OR REPLACE INTO state (key, value) VALUES ('migration:osmWipe1', '1');");
  }
  return db;
}

export function getActiveSessionId(): number | null {
  const row = getDb().getFirstSync<{ value: string }>("SELECT value FROM state WHERE key = 'active'");
  return row ? Number(row.value) : null;
}

/** Latest finished recording that started on the same calendar day as `now`, or null. */
export function sameDaySession(now = Date.now()): number | null {
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  const row = getDb().getFirstSync<{ id: number }>(
    'SELECT id FROM sessions WHERE start >= ? AND start <= ? AND end IS NOT NULL ORDER BY start DESC LIMIT 1',
    day.getTime(),
    now,
  );
  return row?.id ?? null;
}

/** Starts recording. On a day that already has a recording, that one continues (one day = one recording). */
export function startSession(): number {
  const d = getDb();
  const again = sameDaySession();
  if (again != null) {
    d.runSync('UPDATE sessions SET end = NULL WHERE id = ?', again);
    d.runSync('DELETE FROM summaries WHERE session_id = ?', again);
    d.runSync("INSERT OR REPLACE INTO state (key, value) VALUES ('active', ?)", String(again));
    return again;
  }
  const res = d.runSync('INSERT INTO sessions (start, sport) VALUES (?, ?)', Date.now(), getSetting('sportDefault') === 'snowboard' ? 'snowboard' : null);
  const id = Number(res.lastInsertRowId);
  d.runSync("INSERT OR REPLACE INTO state (key, value) VALUES ('active', ?)", String(id));
  return id;
}

export function endSession(): void {
  const d = getDb();
  const id = getActiveSessionId();
  if (id != null) d.runSync('UPDATE sessions SET end = ? WHERE id = ?', Date.now(), id);
  d.runSync("DELETE FROM state WHERE key = 'active'");
}

export function addPoints(sessionId: number, pts: Point[]): void {
  const d = getDb();
  d.withTransactionSync(() => {
    for (const p of pts)
      d.runSync(
        'INSERT INTO points (session_id, t, lat, lon, alt, acc, spd, prs) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        sessionId,
        p.t,
        p.lat,
        p.lon,
        p.alt,
        p.acc,
        p.spd,
        p.prs ?? null,
      );
  });
}

export function listSessions(): Session[] {
  return getDb().getAllSync<Session>(
    `SELECT s.id, s.name, s.start, s.end, s.sport, (SELECT COUNT(*) FROM points p WHERE p.session_id = s.id) AS points
     FROM sessions s ORDER BY s.start DESC`,
  );
}

export function getSession(id: number): Session | null {
  return (
    getDb().getFirstSync<Session>(
      `SELECT s.id, s.name, s.start, s.end, s.sport, (SELECT COUNT(*) FROM points p WHERE p.session_id = s.id) AS points
       FROM sessions s WHERE s.id = ?`,
      id,
    ) ?? null
  );
}

export function getPoints(sessionId: number): Point[] {
  return getDb().getAllSync<Point>(
    // skip stale cached fixes Android delivered right after Start (older builds stored them)
    'SELECT t, lat, lon, alt, acc, spd, prs FROM points WHERE session_id = ? AND t >= (SELECT start FROM sessions WHERE id = ?) - 5000 ORDER BY t',
    sessionId,
    sessionId,
  );
}

export function getPointsSince(sessionId: number, since: number): Point[] {
  return getDb().getAllSync<Point>(
    'SELECT t, lat, lon, alt, acc, spd, prs FROM points WHERE session_id = ? AND t >= ? ORDER BY t',
    sessionId,
    since,
  );
}

/** Other recordings that started on the same calendar day as this one. */
export function sameDayOthers(id: number): Session[] {
  const s = getSession(id);
  if (!s) return [];
  const day = new Date(s.start);
  day.setHours(0, 0, 0, 0);
  return listSessions().filter((x) => x.id !== id && x.start >= day.getTime() && x.start < day.getTime() + 86400000);
}

/** Merges recordings into the earliest one (points moved, per-day caches dropped). Returns its id. */
export function mergeSessions(ids: number[]): number {
  const d = getDb();
  const ss = ids.map(getSession).filter((x): x is Session => !!x).sort((a, b) => a.start - b.start);
  if (ss.length < 2) return ss[0]?.id ?? ids[0];
  const keep = ss[0];
  const active = getActiveSessionId();
  const anyOpen = ss.some((x) => x.end == null);
  const end = anyOpen ? null : Math.max(...ss.map((x) => x.end ?? 0));
  d.withTransactionSync(() => {
    for (const o of ss) {
      d.runSync('DELETE FROM summaries WHERE session_id = ?', o.id);
      d.runSync('DELETE FROM run_piste WHERE session_id = ?', o.id);
      d.runSync('DELETE FROM piste_done WHERE session_id = ?', o.id);
      d.runSync('DELETE FROM state WHERE key = ?', `setting:pisteDone:${o.id}`);
      if (o.id === keep.id) continue;
      d.runSync('UPDATE points SET session_id = ? WHERE session_id = ?', keep.id, o.id);
      d.runSync('DELETE FROM sessions WHERE id = ?', o.id);
    }
    d.runSync('UPDATE sessions SET end = ?, name = COALESCE(name, ?) WHERE id = ?', end, ss.find((x) => x.name)?.name ?? null, keep.id);
    if (active != null && ss.some((x) => x.id === active)) d.runSync("INSERT OR REPLACE INTO state (key, value) VALUES ('active', ?)", String(keep.id));
  });
  return keep.id;
}

/** 'ski' or 'snowboard' for one day (ski is stored as null). */
export function setSessionSport(id: number, sport: 'ski' | 'snowboard'): void {
  getDb().runSync('UPDATE sessions SET sport = ? WHERE id = ?', sport === 'snowboard' ? 'snowboard' : null, id);
}

export function renameSession(id: number, name: string): void {
  getDb().runSync('UPDATE sessions SET name = ? WHERE id = ?', name.trim() || null, id);
}

export function deleteSession(id: number): void {
  const d = getDb();
  d.withTransactionSync(() => {
    d.runSync('DELETE FROM points WHERE session_id = ?', id);
    d.runSync('DELETE FROM sessions WHERE id = ?', id);
    d.runSync('DELETE FROM summaries WHERE session_id = ?', id);
    d.runSync('DELETE FROM run_piste WHERE session_id = ?', id);
    d.runSync('DELETE FROM piste_done WHERE session_id = ?', id);
    d.runSync('DELETE FROM state WHERE key = ?', `setting:pisteDone:${id}`);
    d.runSync('DELETE FROM state WHERE key = ?', `setting:weather:${id}`);
    d.runSync('DELETE FROM state WHERE key = ?', `setting:note:${id}`);
    d.runSync('DELETE FROM state WHERE key = ?', `setting:dayphotos:${id}`);
  });
}

/** Removes everything the app stored: days, points, settings, caches. */
export function wipeAll(): void {
  const d = getDb();
  d.withTransactionSync(() => {
    for (const t of ['points', 'sessions', 'summaries', 'osm_areas', 'run_piste', 'piste_done', 'state']) d.runSync(`DELETE FROM ${t}`);
  });
}

export function getSetting(key: string): string | null {
  const row = getDb().getFirstSync<{ value: string }>('SELECT value FROM state WHERE key = ?', `setting:${key}`);
  return row?.value ?? null;
}

export function setSetting(key: string, value: string): void {
  getDb().runSync('INSERT OR REPLACE INTO state (key, value) VALUES (?, ?)', `setting:${key}`, value);
}

/** Insert a whole day (used by restore and imports). Returns the new session id. */
export function insertSession(start: number, end: number | null, name: string | null, pts: Point[], sport: string | null = null): number {
  const d = getDb();
  let id = 0;
  d.withTransactionSync(() => {
    id = Number(d.runSync('INSERT INTO sessions (start, end, name, sport) VALUES (?, ?, ?, ?)', start, end, name, sport === 'snowboard' ? 'snowboard' : null).lastInsertRowId);
    for (const p of pts)
      d.runSync(
        'INSERT INTO points (session_id, t, lat, lon, alt, acc, spd, prs) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        id, p.t, p.lat, p.lon, p.alt, p.acc, p.spd, p.prs ?? null,
      );
  });
  return id;
}

export function sessionExistsAt(start: number): boolean {
  return getDb().getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM sessions WHERE start = ?', start)!.n > 0;
}

/** True when a day already covers part of this time span (to skip duplicate imports). */
export function sessionOverlaps(start: number, end: number): boolean {
  return (
    getDb().getFirstSync<{ n: number }>(
      'SELECT COUNT(*) AS n FROM sessions WHERE start <= ? AND COALESCE(end, start) >= ?',
      end,
      start,
    )!.n > 0
  );
}

// UI language reads its setting from here (lazily, on first use)
initI18n(getSetting);
