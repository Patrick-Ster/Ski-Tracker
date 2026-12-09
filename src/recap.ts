// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Season recap helpers (pure): season window, "season is over", collage photo pick, favourite hut.

/** Start and end (ms) of a season label like "2026/27": 1 July – 1 July. */
export function seasonRange(season: string): [number, number] {
  const y = Number(season.slice(0, 4));
  return [new Date(y, 6, 1).getTime(), new Date(y + 1, 6, 1).getTime()];
}

/** The season feels over: last ski day more than 14 days ago, or it is May–October. */
export function seasonOver(lastDayEnd: number, now = Date.now()): boolean {
  const m = new Date(now).getMonth();
  return now - lastDayEnd > 14 * 86400000 || (m >= 4 && m <= 9);
}

/**
 * Pick up to `max` photos for a collage: spread over the days (round robin),
 * and within a day spread over the time (first, last, middle, ...).
 */
export function pickCollage<P extends { t: number }>(perDay: P[][], max = 12): P[] {
  const spread = perDay.map((ps) => {
    const s = [...ps].sort((a, b) => a.t - b.t);
    const out: P[] = [];
    const used = new Set<number>();
    // order: middle, then quarters, then the rest
    const order = [0.5, 0.15, 0.85, 0.33, 0.67];
    for (const f of order) {
      const i = Math.min(s.length - 1, Math.round(f * (s.length - 1)));
      if (s.length && !used.has(i)) {
        used.add(i);
        out.push(s[i]);
      }
    }
    for (let i = 0; i < s.length; i++) if (!used.has(i)) out.push(s[i]);
    return out;
  });
  const res: P[] = [];
  for (let round = 0; res.length < max; round++) {
    let any = false;
    for (const d of spread) {
      if (round < d.length) {
        any = true;
        res.push(d[round]);
        if (res.length >= max) break;
      }
    }
    if (!any) break;
  }
  return res.sort((a, b) => a.t - b.t);
}

/** The hut where you spent most time over all breaks. */
export function favouriteHut(breaks: { start: number; end: number; hut: { name: string } | null }[]): { name: string; minutes: number; visits: number } | null {
  const by = new Map<string, { minutes: number; visits: number }>();
  for (const b of breaks) {
    if (!b.hut?.name) continue;
    const x = by.get(b.hut.name) ?? { minutes: 0, visits: 0 };
    x.minutes += (b.end - b.start) / 60000;
    x.visits++;
    by.set(b.hut.name, x);
  }
  let best: { name: string; minutes: number; visits: number } | null = null;
  for (const [name, x] of by) if (!best || x.minutes > best.minutes) best = { name, ...x };
  return best;
}
