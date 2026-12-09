// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Piste records: a run that beats your best average speed on that piste. Pure, so it can be tested in Node.
// Average speed is the fair measure: runs on one piste do not always start or end at the same spot.

export type RunRow = { session_id: number; start_t: number; distance: number; avg_speed: number };
export type PisteRecord = { key: string; name: string; avg: number; prev: number; times: number; start_t: number };

/** Runs shorter than this are fragments (a piste crossed, a short cut), not a run of that piste. */
export const MIN_RECORD_DISTANCE = 250;

/**
 * mine: the runs of this day matched to a piste. history(key): every run on that piste (all days, including this one).
 * A record needs at least one earlier run on another day to beat; the first time on a piste is never a record.
 */
export function findRecords(
  sessionId: number,
  mine: { key: string; name: string; run: RunRow }[],
  history: (key: string) => RunRow[],
): PisteRecord[] {
  const best = new Map<string, { name: string; run: RunRow }>();
  for (const m of mine) {
    if (m.run.distance < MIN_RECORD_DISTANCE) continue;
    const cur = best.get(m.key);
    if (!cur || m.run.avg_speed > cur.run.avg_speed) best.set(m.key, { name: m.name, run: m.run });
  }
  const out: PisteRecord[] = [];
  for (const [key, b] of best) {
    const all = history(key).filter((r) => r.distance >= MIN_RECORD_DISTANCE);
    const before = all.filter((r) => r.session_id !== sessionId);
    if (!before.length) continue;
    const prev = Math.max(...before.map((r) => r.avg_speed));
    if (b.run.avg_speed > prev) out.push({ key, name: b.name, avg: b.run.avg_speed, prev, times: all.length, start_t: b.run.start_t });
  }
  return out.sort((a, c) => c.avg - c.prev - (a.avg - a.prev));
}
