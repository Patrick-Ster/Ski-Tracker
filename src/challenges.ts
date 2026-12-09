// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Piste challenges per ski area: "all red pistes of Seiser Alm", "all lifts", ... (pure).
import type { RegionStats } from './collect';

export type Challenge = { id: string; title: string; emoji: string; done: number; total: number; complete: boolean };

const COLOURS: { diffs: string[]; word: string; emoji: string }[] = [
  { diffs: ['novice'], word: 'groene', emoji: '🟢' },
  { diffs: ['easy'], word: 'blauwe', emoji: '🔵' },
  { diffs: ['intermediate'], word: 'rode', emoji: '🔴' },
  { diffs: ['advanced', 'expert'], word: 'zwarte', emoji: '⚫' },
];

/** Challenges of one ski area; a colour counts from 2 pistes. */
export function challengesFor(regionKey: string, name: string, s: RegionStats): Challenge[] {
  const out: Challenge[] = [];
  for (const c of COLOURS) {
    const rows = s.byDiff.filter((d) => c.diffs.includes(d.diff));
    const total = rows.reduce((n, d) => n + d.total, 0);
    const done = rows.reduce((n, d) => n + d.done, 0);
    if (total >= 2) out.push({ id: `${regionKey}:${c.word}`, title: `Alle ${c.word} pistes van ${name}`, emoji: c.emoji, done, total, complete: done >= total });
  }
  if (s.lifts >= 2) out.push({ id: `${regionKey}:lifts`, title: `Alle liften van ${name}`, emoji: '🚡', done: s.liftsDone, total: s.lifts, complete: s.liftsDone >= s.lifts });
  if (s.total >= 2) out.push({ id: `${regionKey}:all`, title: `Alle pistes van ${name}`, emoji: '🏆', done: s.done, total: s.total, complete: s.done >= s.total });
  return out;
}

/** Completed challenges not celebrated before. */
export function newlyComplete(all: Challenge[], seen: Set<string>): Challenge[] {
  return all.filter((c) => c.complete && !seen.has(c.id));
}
