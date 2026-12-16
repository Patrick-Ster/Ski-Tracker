// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Medals: milestones earned from your own days. Pure (computed from summaries and piste data),
// tested in scripts/design2-test.ts.
import type { DayStats } from './analysis';

export type MedalDay = { id: number; start: number; end: number | null; stats: DayStats };
export type PisteDay = { key: string; dayId: number; dayStart: number }; // one row per piste per day
export type Medal = {
  key: string;
  emoji: string;
  title: string;
  how: string; // how to earn it
  earned: { dayId: number; t: number } | null;
  progress?: string; // e.g. "3 van 5" when not earned yet
};

type Def = { key: string; emoji: string; title: string; how: string; day?: (d: MedalDay) => boolean };

const DAY_DEFS: Def[] = [
  { key: 'first', emoji: '⛷️', title: 'Eerste skidag', how: 'Neem een dag op met minstens één afdaling', day: (d) => d.stats.runs > 0 },
  { key: 'hm5k', emoji: '⛰️', title: '5.000 hoogtemeters', how: '5.000 m omlaag op één dag', day: (d) => d.stats.descent >= 5000 },
  { key: 'hm10k', emoji: '🏔️', title: '10.000 hoogtemeters', how: '10.000 m omlaag op één dag', day: (d) => d.stats.descent >= 10000 },
  { key: 'speed80', emoji: '💨', title: '80 km/u', how: 'Haal 80 km/u op een afdaling', day: (d) => d.stats.maxSpeed * 3.6 >= 80 },
  { key: 'speed100', emoji: '🚀', title: '100 km/u', how: 'Haal 100 km/u op een afdaling', day: (d) => d.stats.maxSpeed * 3.6 >= 100 },
  { key: 'runs30', emoji: '🔁', title: '30 afdalingen', how: '30 afdalingen op één dag', day: (d) => d.stats.runs >= 30 },
  { key: 'km50', emoji: '📏', title: '50 km skiën', how: '50 km op de piste op één dag', day: (d) => d.stats.skiDistance >= 50000 },
  { key: 'early', emoji: '🌅', title: 'Vroege vogel', how: 'Start je opname vóór 8:45 en ski die dag minstens één afdaling', day: (d) => d.stats.runs > 0 && minutesOfDay(d.start) < 8 * 60 + 45 },
  { key: 'late', emoji: '🌇', title: 'Tot de laatste lift', how: 'Laat je opname doorlopen tot 16:30 of later (op een dag met afdalingen)', day: (d) => d.stats.runs > 0 && d.end != null && minutesOfDay(d.end) >= 16 * 60 + 30 },
];

// --- ski area medals: bronze / silver / gold by the share of the area's pistes you have skied ---------
export const TIERS = [
  { name: 'Brons', emoji: '🥉', pct: 25 },
  { name: 'Zilver', emoji: '🥈', pct: 50 },
  { name: 'Goud', emoji: '🥇', pct: 75 },
] as const;
export const TIER_MIN_PISTES = 8; // tiny areas (a few pistes) get no medals

export type RegionTier = {
  tier: 0 | 1 | 2 | 3; // 0 = none yet
  name: string | null;
  emoji: string | null;
  /** pistes still to ski for the next tier; null at gold or for areas that are too small */
  toNext: { name: string; emoji: string; pistes: number } | null;
};

/** done/total pistes of one area → medal tier. */
export function regionTier(done: number, total: number): RegionTier {
  if (total < TIER_MIN_PISTES) return { tier: 0, name: null, emoji: null, toNext: null };
  let tier = 0;
  for (let i = 0; i < TIERS.length; i++) if (done * 100 >= TIERS[i].pct * total) tier = i + 1;
  const next = tier < 3 ? TIERS[tier] : null;
  const cur = tier ? TIERS[tier - 1] : null;
  return {
    tier: tier as RegionTier['tier'],
    name: cur?.name ?? null,
    emoji: cur?.emoji ?? null,
    toNext: next ? { name: next.name, emoji: next.emoji, pistes: Math.max(1, Math.ceil((next.pct * total) / 100) - done) } : null,
  };
}

export type RegionIn = { key: string; name: string; done: number; total: number };

const minutesOfDay = (t: number) => new Date(t).getHours() * 60 + new Date(t).getMinutes();
const dayNumber = (t: number) => {
  const d = new Date(t);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
};

export function computeMedals(days: MedalDay[], pistes: PisteDay[], bestRegionPct = 0, regions: RegionIn[] = []): Medal[] {
  const sorted = [...days].sort((a, b) => a.start - b.start);
  const out: Medal[] = [];
  for (const def of DAY_DEFS) {
    const d = sorted.find((x) => def.day!(x));
    out.push({ key: def.key, emoji: def.emoji, title: def.title, how: def.how, earned: d ? { dayId: d.id, t: d.start } : null });
  }
  // first black piste
  const black = [...pistes].filter((p) => /\|(advanced|expert)$/.test(p.key)).sort((a, b) => a.dayStart - b.dayStart)[0];
  out.push({ key: 'black', emoji: '⚫', title: 'Eerste zwarte piste', how: 'Rij een zwarte piste', earned: black ? { dayId: black.dayId, t: black.dayStart } : null });
  // number of different named pistes
  const firstSeen = new Map<string, PisteDay>();
  for (const p of [...pistes].sort((a, b) => a.dayStart - b.dayStart)) if (p.key.includes('|') && !firstSeen.has(p.key)) firstSeen.set(p.key, p);
  const seen = [...firstSeen.values()];
  for (const n of [25, 50, 100]) {
    const hit = seen[n - 1];
    out.push({
      key: `pistes${n}`,
      emoji: n === 25 ? '🗺️' : n === 50 ? '🧭' : '🏆',
      title: `${n} pistes`,
      how: `Rij ${n} verschillende pistes`,
      earned: hit ? { dayId: hit.dayId, t: hit.dayStart } : null,
      progress: hit ? undefined : `${seen.length} van ${n}`,
    });
  }
  // streak of 5 ski days in a row
  let run = 0;
  let prev = -1e9;
  let streak: MedalDay | null = null;
  for (const d of sorted.filter((x) => x.stats.runs > 0)) {
    const n = dayNumber(d.start);
    if (n === prev) continue;
    run = n === prev + 1 ? run + 1 : 1;
    prev = n;
    if (run >= 5 && !streak) streak = d;
  }
  out.push({ key: 'streak5', emoji: '🔥', title: '5 dagen op rij', how: 'Ski vijf dagen achter elkaar', earned: streak ? { dayId: streak.id, t: streak.start } : null, progress: streak ? undefined : `${Math.min(run, 4)} op rij` });
  // season total
  let acc = 0;
  let season: MedalDay | null = null;
  for (const d of sorted) {
    acc += d.stats.descent;
    if (acc >= 100000 && !season) season = d;
  }
  out.push({ key: 'hm100k', emoji: '🥇', title: '100.000 hoogtemeters', how: '100.000 m omlaag in totaal', earned: season ? { dayId: season.id, t: season.start } : null, progress: season ? undefined : `${Math.round(acc / 1000)}k van 100k` });
  // half of a ski area
  out.push({
    key: 'half',
    emoji: '🎯',
    title: 'Halve gebied',
    how: 'Rij de helft van alle pistes van een skigebied',
    earned: bestRegionPct >= 50 ? { dayId: sorted[sorted.length - 1]?.id ?? 0, t: sorted[sorted.length - 1]?.start ?? 0 } : null,
    progress: bestRegionPct >= 50 ? undefined : `${bestRegionPct}%`,
  });
  // one medal per ski area you have started on, showing the highest tier (the key changes per tier: celebrated again)
  const last = sorted[sorted.length - 1];
  for (const r of regions) {
    if (r.done <= 0 || r.total < TIER_MIN_PISTES) continue;
    const rt = regionTier(r.done, r.total);
    out.push({
      key: `area:${r.key}:${rt.tier}`,
      emoji: rt.emoji ?? '⚪',
      title: rt.name ? `${rt.name} · ${r.name}` : r.name,
      how: `Rij ${TIERS[0].pct}% (brons), ${TIERS[1].pct}% (zilver) of ${TIERS[2].pct}% (goud) van de pistes van dit gebied`,
      earned: rt.tier > 0 ? { dayId: last?.id ?? 0, t: last?.start ?? 0 } : null,
      progress: rt.toNext ? `${r.done} van ${r.total} pistes · nog ${rt.toNext.pistes} tot ${rt.toNext.name.toLowerCase()}` : `${r.done} van ${r.total} pistes`,
    });
  }
  return out;
}

/** Medals earned that are not in `seen` yet (to celebrate after a day). */
export const newMedals = (all: Medal[], seen: string[]) => all.filter((m) => m.earned && !seen.includes(m.key));
