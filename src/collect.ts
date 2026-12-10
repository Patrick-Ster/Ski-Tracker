// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// "Pistes verzamelen": which pistes and lifts of a ski area you have done.
// Stored OSM areas close together form one region; pistes are counted by key (name + difficulty),
// so the same piste in overlapping areas counts once. Pistes without a name are left out of the
// percentage (they are mostly short connections). Pure, tested in scripts/round6-test.ts.
import type { Difficulty, OsmArea, OsmHut, OsmLift, OsmPiste } from './pistes';
import type { LiftRide } from './osm';

export type AreaIn = { id: number; name: string | null; lat: number; lon: number; area: OsmArea; spanKm?: number };
export type Region = {
  key: string;
  name: string | null; // name of a downloaded area in it, if any
  full: boolean; // contains a deliberate whole-area download (named, or at least 13 km wide)
  lat: number;
  lon: number;
  pistes: OsmPiste[]; // named, one per key
  lifts: OsmLift[];
  huts: OsmHut[];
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
    const huts = new Map<string, OsmHut>();
    for (const a of g) {
      for (const h of a.area.huts ?? []) huts.set(`${h.name}|${h.lat.toFixed(3)}|${h.lon.toFixed(3)}`, h);
      for (const p of a.area.pistes) if (p.name && !pistes.has(p.key)) pistes.set(p.key, p);
      for (const l of a.area.lifts) if (!lifts.has(l.key)) lifts.set(l.key, l);
    }
    const lat = g.reduce((s, a) => s + a.lat, 0) / g.length;
    const lon = g.reduce((s, a) => s + a.lon, 0) / g.length;
    return {
      key: `region:${Math.min(...g.map((a) => a.id))}`,
      name: g.find((a) => a.name)?.name ?? null,
      full: g.some((a) => !!a.name || (a.spanKm ?? 0) >= 13),
      lat,
      lon,
      pistes: [...pistes.values()],
      lifts: [...lifts.values()],
      huts: [...huts.values()],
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

// --- nearby: pistes you have not done yet, closest first ---------------------------------
export type NearbyTodo = { piste: OsmPiste; dist: number; lift: { name: string; dist: number } | null };

const metres = (a: [number, number], b: { lat: number; lon: number }) =>
  Math.hypot((a[0] - b.lat) * 111320, (a[1] - b.lon) * 111320 * Math.cos((b.lat * Math.PI) / 180));

/**
 * The closest pistes not done yet, with a lift that brings you to them: a lift whose top
 * (last point; OSM draws lifts bottom → top) lies within 250 m of the piste.
 */
export function nearbyTodo(r: Region, runs: Map<string, number>, pos: { lat: number; lon: number }, n = 5): NearbyTodo[] {
  const todo = r.pistes.filter((p) => !runs.has(p.key));
  const res = todo.map((p) => {
    const pts = p.lines.flat().concat(p.areas.flat());
    const dist = Math.min(...pts.map((q) => metres(q, pos)));
    let lift: NearbyTodo['lift'] = null;
    for (const l of r.lifts) {
      const line = l.lines[0];
      if (!line?.length) continue;
      const top = line[line.length - 1];
      const topNear = pts.some((q) => metres(q, { lat: top[0], lon: top[1] }) <= 250);
      if (!topNear) continue;
      const d = metres(line[0], pos);
      if (!lift || d < lift.dist) lift = { name: l.name, dist: d };
    }
    return { piste: p, dist, lift };
  });
  return res.sort((a, b) => a.dist - b.dist).slice(0, n);
}

// --- queue time per lift and hour ------------------------------------------------------
export type LiftWait = { key: string; name: string; n: number; avg: number; byHour: { hour: number; avg: number; n: number }[] };

/** Average queue per lift (rides ≥ minRides) and per hour of the day (local time). Most used lifts first. */
export function liftWaits(rides: LiftRide[], minRides = 2): LiftWait[] {
  const by = new Map<string, LiftRide[]>();
  for (const r of rides) by.set(r.key, [...(by.get(r.key) ?? []), r]);
  const out: LiftWait[] = [];
  for (const [key, list] of by) {
    if (list.length < minRides) continue;
    const hours = new Map<number, number[]>();
    for (const r of list) {
      const h = new Date(r.t).getHours();
      hours.set(h, [...(hours.get(h) ?? []), r.wait]);
    }
    out.push({
      key,
      name: list[0].name,
      n: list.length,
      avg: list.reduce((a, r) => a + r.wait, 0) / list.length,
      byHour: [...hours.entries()].sort((a, b) => a[0] - b[0]).map(([hour, w]) => ({ hour, n: w.length, avg: w.reduce((a, b) => a + b, 0) / w.length })),
    });
  }
  return out.sort((a, b) => b.n - a.n);
}
