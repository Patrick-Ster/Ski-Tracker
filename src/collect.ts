// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// "Pistes verzamelen": which pistes and lifts of a ski area you have done.
// Stored OSM areas close together form one region; pistes are counted by key (name + difficulty),
// so the same piste in overlapping areas counts once. Pistes without a name are left out of the
// percentage (they are mostly short connections). Pure, tested in scripts/round6-test.ts.
import type { Difficulty, OsmArea, OsmLift, OsmPiste } from './pistes';

export type AreaIn = { id: number; name: string | null; lat: number; lon: number; area: OsmArea };
export type Region = {
  key: string;
  name: string | null; // name of a downloaded area in it, if any
  lat: number;
  lon: number;
  pistes: OsmPiste[]; // named, one per key
  lifts: OsmLift[];
  areaIds: number[];
};
export type DiffCount = { diff: Difficulty; total: number; done: number };
export type RegionStats = { total: number; done: number; pct: number; byDiff: DiffCount[]; lifts: number; liftsDone: number };

const R = 6371;
function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = Math.PI / 180;
  const x = (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r);
  const y = (b.lat - a.lat) * r;
  return Math.sqrt(x * x + y * y) * R;
}

/** Joins areas whose centres lie within `joinKm` into regions. Newest/largest first as given. */
export function buildRegions(areas: AreaIn[], joinKm = 25): Region[] {
  const groups: AreaIn[][] = [];
  for (const a of areas) {
    const g = groups.find((x) => x.some((y) => km(y, a) <= joinKm));
    if (g) g.push(a);
    else groups.push([a]);
  }
  return groups.map((g) => {
    const pistes = new Map<string, OsmPiste>();
    const lifts = new Map<string, OsmLift>();
    for (const a of g) {
      for (const p of a.area.pistes) if (p.name && !pistes.has(p.key)) pistes.set(p.key, p);
      for (const l of a.area.lifts) if (!lifts.has(l.key)) lifts.set(l.key, l);
    }
    const lat = g.reduce((s, a) => s + a.lat, 0) / g.length;
    const lon = g.reduce((s, a) => s + a.lon, 0) / g.length;
    return {
      key: `region:${Math.min(...g.map((a) => a.id))}`,
      name: g.find((a) => a.name)?.name ?? null,
      lat,
      lon,
      pistes: [...pistes.values()],
      lifts: [...lifts.values()],
      areaIds: g.map((a) => a.id),
    };
  });
}

const ORDER: Difficulty[] = ['novice', 'easy', 'intermediate', 'advanced', 'expert', 'freeride', 'extreme'];

export function regionStats(r: Region, runs: Map<string, number>, lifts: Map<string, number>): RegionStats {
  const byDiff = new Map<Difficulty, DiffCount>();
  let done = 0;
  for (const p of r.pistes) {
    const c = byDiff.get(p.diff) ?? { diff: p.diff, total: 0, done: 0 };
    c.total++;
    if (runs.has(p.key)) {
      c.done++;
      done++;
    }
    byDiff.set(p.diff, c);
  }
  const liftsDone = r.lifts.filter((l) => lifts.has(l.key)).length;
  return {
    total: r.pistes.length,
    done,
    pct: r.pistes.length ? Math.round((done / r.pistes.length) * 100) : 0,
    byDiff: [...byDiff.values()].sort((a, b) => ORDER.indexOf(a.diff) - ORDER.indexOf(b.diff)),
    lifts: r.lifts.length,
    liftsDone,
  };
}

/** Name to show: downloaded area name, else "bij <most ridden piste>", else coordinates. */
export function regionName(r: Region, runs: Map<string, number>): string {
  if (r.name) return r.name;
  let best: OsmPiste | null = null;
  for (const p of r.pistes) if (runs.has(p.key) && (!best || runs.get(p.key)! > runs.get(best.key)!)) best = p;
  return best ? `Gebied bij ${best.name}` : `Gebied rond ${r.lat.toFixed(2)}, ${r.lon.toFixed(2)}`;
}
