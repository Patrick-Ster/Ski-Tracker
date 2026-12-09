// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Per-day summaries (cached in SQLite), seasons and personal records.
import { analyse, DayStats, hasTerrain } from './analysis';
import { getDb, getPoints, listSessions, Session } from './db';

const SUMMARY_VERSION = 6; // bump when the analysis changes, so cached summaries are recomputed (3: sea-level altitude, barometer; 4: metHours; 5: terrain heights; 6: moving average speed)

export type DaySummary = { id: number; start: number; end: number | null; name: string | null; stats: DayStats };

function ensureTable() {
  getDb().execSync(
    'CREATE TABLE IF NOT EXISTS summaries (session_id INTEGER PRIMARY KEY, version INTEGER NOT NULL, json TEXT NOT NULL)',
  );
}

export function invalidateSummary(sessionId: number): void {
  ensureTable();
  getDb().runSync('DELETE FROM summaries WHERE session_id = ?', sessionId);
}

export function getSummary(s: Session): DaySummary {
  ensureTable();
  const d = getDb();
  const row = d.getFirstSync<{ version: number; json: string }>('SELECT version, json FROM summaries WHERE session_id = ?', s.id);
  if (row && row.version === SUMMARY_VERSION) {
    const stats = JSON.parse(row.json) as DayStats;
    // computed before the terrain tiles were on the phone: redo once they are
    const p = stats.terrain ? null : d.getFirstSync<{ lat: number; lon: number }>('SELECT lat, lon FROM points WHERE session_id = ? ORDER BY t LIMIT 1', s.id);
    if (!p || !hasTerrain(p.lat, p.lon)) return { id: s.id, start: s.start, end: s.end, name: s.name, stats };
  }
  const stats = analyse(getPoints(s.id)).stats;
  // Only cache finished days; a running day changes all the time.
  if (s.end != null)
    d.runSync('INSERT OR REPLACE INTO summaries (session_id, version, json) VALUES (?, ?, ?)', s.id, SUMMARY_VERSION, JSON.stringify(stats));
  return { id: s.id, start: s.start, end: s.end, name: s.name, stats };
}

/** Ski season label: July–June, e.g. "2026/27". */
export function seasonOf(t: number): string {
  const d = new Date(t);
  const y = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1;
  return `${y}/${String((y + 1) % 100).padStart(2, '0')}`;
}

export type SeasonTotals = {
  season: string;
  days: number;
  runs: number;
  descent: number;
  skiDistance: number;
  totalDistance: number;
  runTime: number;
  liftWait: number;
  maxSpeed: number;
  metHours: number;
};

export type RecordItem = { key: string; label: string; value: number; unit: string; dayId: number; dayStart: number };

const RECORD_DEFS: { key: string; label: string; unit: string; get: (s: DayStats) => number }[] = [
  { key: 'maxSpeed', label: 'Topsnelheid', unit: 'km/u', get: (s) => s.maxSpeed * 3.6 },
  { key: 'descent', label: 'Meeste hoogtemeters op een dag', unit: 'm', get: (s) => s.descent },
  { key: 'runs', label: 'Meeste afdalingen op een dag', unit: '', get: (s) => s.runs },
  { key: 'skiDistance', label: 'Langste skiafstand op een dag', unit: 'km', get: (s) => s.skiDistance / 1000 },
  { key: 'longestRun', label: 'Langste afdaling', unit: 'km', get: (s) => s.longestRun / 1000 },
  { key: 'biggestDrop', label: 'Grootste drop in één afdaling', unit: 'm', get: (s) => s.biggestDrop },
  { key: 'maxAlt', label: 'Hoogste punt', unit: 'm', get: (s) => s.maxAlt ?? 0 },
];

export function allSummaries(): DaySummary[] {
  return listSessions()
    .filter((s) => s.end != null)
    .map(getSummary)
    .filter((d) => d.stats.runs > 0 || d.stats.totalDistance > 500);
}

export function seasonTotals(days: DaySummary[]): SeasonTotals[] {
  const by = new Map<string, SeasonTotals>();
  for (const d of days) {
    const key = seasonOf(d.start);
    const t =
      by.get(key) ??
      { season: key, days: 0, runs: 0, descent: 0, skiDistance: 0, totalDistance: 0, runTime: 0, liftWait: 0, maxSpeed: 0, metHours: 0 };
    t.days++;
    t.runs += d.stats.runs;
    t.descent += d.stats.descent;
    t.skiDistance += d.stats.skiDistance;
    t.totalDistance += d.stats.totalDistance;
    t.runTime += d.stats.runTime;
    t.liftWait += d.stats.liftWait ?? 0;
    t.maxSpeed = Math.max(t.maxSpeed, d.stats.maxSpeed);
    t.metHours += d.stats.metHours ?? 0;
    by.set(key, t);
  }
  return [...by.values()].sort((a, b) => b.season.localeCompare(a.season));
}

export function records(days: DaySummary[]): RecordItem[] {
  return RECORD_DEFS.map((def) => {
    let best: DaySummary | null = null;
    for (const d of days) if (!best || def.get(d.stats) > def.get(best.stats)) best = d;
    return best && def.get(best.stats) > 0
      ? { key: def.key, label: def.label, unit: def.unit, value: def.get(best.stats), dayId: best.id, dayStart: best.start }
      : null;
  }).filter((r): r is RecordItem => r != null);
}

/** Records that this day set (compared with all earlier days). Empty for the very first day. */
export function newRecordsFor(dayId: number): RecordItem[] {
  const days = allSummaries();
  const day = days.find((d) => d.id === dayId);
  const earlier = days.filter((d) => d.id !== dayId && day && d.start < day.start);
  if (!day || earlier.length === 0) return [];
  return RECORD_DEFS.filter((def) => def.get(day.stats) > Math.max(0, ...earlier.map((e) => def.get(e.stats)))).map((def) => ({
    key: def.key,
    label: def.label,
    unit: def.unit,
    value: def.get(day.stats),
    dayId: day.id,
    dayStart: day.start,
  }));
}
