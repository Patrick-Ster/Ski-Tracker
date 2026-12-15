// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Day report shown as a notification when a ski day is stopped (pure text part).
import { LOCALE } from './i18n';
import type { Analysis } from './analysis';
import type { PisteRecord } from './pisteRecords';

const nl1 = (n: number) => n.toLocaleString(LOCALE(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const int = (n: number) => Math.round(n).toLocaleString(LOCALE());

/** Title and body, or null for a day without runs. */
export function dayReport(a: Analysis, records: PisteRecord[] = []): { title: string; body: string } | null {
  const s = a.stats;
  if (s.runs === 0) return null;
  const runs = a.segments.filter((x) => x.kind === 'run');
  const fastest = runs.reduce((m, r) => (r.maxSpeed > m.maxSpeed ? r : m), runs[0]);
  const fi = runs.indexOf(fastest) + 1;
  const rec = records.length
    ? `🏆 Record op ${records
        .slice(0, 2)
        .map((r) => `${r.name} (${nl1(r.avg * 3.6)} km/u, +${nl1((r.avg - r.prev) * 3.6)})`)
        .join(' en ')}${records.length > 2 ? ` en ${records.length - 2} meer` : ''}`
    : '';
  const parts = [
    rec,
    `${nl1(s.maxSpeed * 3.6)} km/u top (afdaling ${fi})`,
    `${nl1(s.skiDistance / 1000)} km geskied`,
    `${s.lifts} liften`,
    s.longestRun > 0 ? `langste afdaling ${nl1(s.longestRun / 1000)} km` : '',
    s.liftWait > 60 ? `${Math.round(s.liftWait / 60)} min in de rij` : '',
  ].filter(Boolean);
  return {
    title: `Skidag klaar: ${s.runs} ${s.runs === 1 ? 'afdaling' : 'afdalingen'} · ${int(s.descent)} m${records.length ? ` · 🏆 ${records.length}` : ''}`,
    body: `${parts.join(' · ')}. Tik voor je dag.`,
  };
}
