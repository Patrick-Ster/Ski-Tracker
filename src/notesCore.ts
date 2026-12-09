// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Pure part of day notes (no database), so it can be tested in Node.

export const SNOW = ['Poeder', 'Vers geprepareerd', 'Griffig', 'Hard', 'IJzig', 'Pap', 'Weinig sneeuw'] as const;
export type DayNote = { stars: number; snow: string[]; who: string; text: string };
export const EMPTY_NOTE: DayNote = { stars: 0, snow: [], who: '', text: '' };

export type NoteSummary = { rated: number; avg: number; best: { id: number; stars: number } | null; snow: [string, number][]; buddies: [string, number][] };

/** Season view of notes (pure). */
export function summarizeNotes(items: { id: number; note: DayNote }[]): NoteSummary {
  const rated = items.filter((x) => x.note.stars > 0);
  const avg = rated.length ? rated.reduce((n, x) => n + x.note.stars, 0) / rated.length : 0;
  const best = rated.reduce<{ id: number; stars: number } | null>((m, x) => (!m || x.note.stars > m.stars ? { id: x.id, stars: x.note.stars } : m), null);
  const count = (keys: string[]) => {
    const m = new Map<string, number>();
    for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  const buddies = items.flatMap((x) =>
    x.note.who
      .split(/[,&+]| en /)
      .map((w) => w.trim())
      .filter(Boolean)
      .map((w) => w[0].toUpperCase() + w.slice(1)),
  );
  return { rated: rated.length, avg, best, snow: count(items.flatMap((x) => x.note.snow)), buddies: count(buddies) };
}
