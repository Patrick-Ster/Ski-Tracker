// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Route planner over the ski area: pistes (downhill only), lifts (bottom → top) and short walks
// between them. Pure TypeScript, tested in scripts/route-test.ts.
//
// Direction: OpenStreetMap draws downhill pistes in the skiing direction and lifts from the
// valley to the top station. We have no elevation model, so we rely on that, and only turn a
// piste around when it clearly starts at a lift's bottom and ends at a lift's top.
// Walking up a piste is possible but slow, so a route only does that when nothing else works,
// and the steps then say so.
import type { Difficulty, OsmArea, OsmHut, OsmLift, OsmPiste } from './pistes';

type LL = [number, number];

/** Pistes, lifts and huts of several stored areas, without doubles. */
export function mergeAreas(areas: OsmArea[]): OsmArea {
  const pistes = new Map<string, OsmPiste>();
  const sig = new Set<string>();
  const lineSig = (l: LL[]) => `${l.length}|${l[0]}|${l[l.length - 1]}`;
  const lifts = new Map<string, OsmLift>();
  const huts = new Map<string, OsmHut>();
  for (const a of areas) {
    for (const p of a.pistes) {
      const lines = p.lines.filter((l) => l.length > 1 && !sig.has(`${p.key}#${lineSig(l)}`));
      lines.forEach((l) => sig.add(`${p.key}#${lineSig(l)}`));
      const cur = pistes.get(p.key);
      if (cur) cur.lines.push(...lines);
      else pistes.set(p.key, { ...p, lines: [...lines], areas: [...p.areas] });
    }
    for (const l of a.lifts) if (!lifts.has(l.key)) lifts.set(l.key, l);
    for (const h of a.huts ?? []) huts.set(`${h.name}|${h.lat.toFixed(4)}|${h.lon.toFixed(4)}`, h);
  }
  return { pistes: [...pistes.values()].filter((p) => p.lines.length || p.areas.length), lifts: [...lifts.values()], huts: [...huts.values()] };
}

// --- levels ----------------------------------------------------------------------------------
export type RouteLevel = 'easy' | 'intermediate' | 'advanced';
const RANK: Record<Difficulty, number> = { novice: 0, easy: 1, unknown: 1, intermediate: 2, advanced: 3, expert: 3, freeride: 9, extreme: 9 };
const MAX: Record<RouteLevel, number> = { easy: 1, intermediate: 2, advanced: 3 };
/** Average skiing speed (m/s) for time estimates, by difficulty. */
const SKI_SPEED: Record<number, number> = { 0: 5, 1: 6, 2: 7, 3: 7 };
const LIFT_SPEED: Record<string, number> = {
  cable_car: 8, gondola: 5, mixed_lift: 5, funicular: 6, chair_lift: 2.5, drag_lift: 2.5, 't-bar': 2.5, 'j-bar': 2.5, platter: 2.5, rope_tow: 2, magic_carpet: 0.8,
};
export const LIFT_WAIT = 120; // s, rough wait + boarding per lift
/** Cabin lifts that also take skiers down (the way home in the evening). Chairs and drag lifts do not. */
const DOWN_LIFTS = new Set(['cable_car', 'gondola', 'funicular', 'mixed_lift']);
const DOWN_EXTRA = 60; // s: skiing down is preferred when it is about as fast
const WALK = 1.0; // m/s on snow in ski boots
const CLIMB = 0.3; // m/s walking up a piste
const SWITCH = 15; // s extra per walk between two ways

// --- graph -----------------------------------------------------------------------------------
type WayKind = 'piste' | 'lift';
export type Way = { kind: WayKind; key: string; name: string; diff: Difficulty | null; type?: string };
export type EdgeKind = 'piste' | 'lift' | 'walk' | 'climb';
type Edge = { to: number; cost: number; dist: number; way: number; kind: EdgeKind; rank: number; /** a lift ridden downhill */ down?: boolean };
export type Graph = {
  lat: number[];
  lon: number[];
  adj: Edge[][];
  ways: Way[];
  /** piste key → node ids where a run of that piste starts; lift key → bottom node */
  starts: Map<string, number[]>;
  grid: Map<string, number[]>;
  /** how many lifts/pistes were left out as closed */
  closed?: number;
};

const M_LAT = 111320;
function dist(aLat: number, aLon: number, bLat: number, bLon: number) {
  const x = (bLon - aLon) * M_LAT * Math.cos(((aLat + bLat) / 2) * (Math.PI / 180));
  const y = (bLat - aLat) * M_LAT;
  return Math.sqrt(x * x + y * y);
}
const CELL = 0.0006; // ~65 m north–south
const cellKey = (lat: number, lon: number) => `${Math.floor(lat / CELL)},${Math.floor(lon / CELL)}`;

/** Splits long straight pieces so every ~40 m there is a node to switch at. */
function densify(line: LL[], step = 40): LL[] {
  const out: LL[] = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const d = dist(a[0], a[1], b[0], b[1]);
    const n = Math.floor(d / step);
    for (let k = 1; k <= n; k++) {
      const f = k / (n + 1);
      out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
    }
    out.push(b);
  }
  return out;
}

/** `closed`: lift and piste keys to leave out (closed today), so routes go around them. */
export function buildGraph(area: OsmArea, closed?: ReadonlySet<string>): Graph {
  const lat: number[] = [];
  const lon: number[] = [];
  const adj: Edge[][] = [];
  const nodeWay: number[] = [];
  const ways: Way[] = [];
  const ids = new Map<string, number>();
  const grid = new Map<string, number[]>();
  const starts = new Map<string, number[]>();
  const node = (p: LL, way: number, share = true): number => {
    const k = `${p[0].toFixed(6)},${p[1].toFixed(6)}`;
    if (share) {
      const hit = ids.get(k);
      if (hit != null) return hit;
    }
    const id = lat.length;
    lat.push(p[0]);
    lon.push(p[1]);
    adj.push([]);
    nodeWay.push(way);
    if (share) ids.set(k, id);
    const c = cellKey(p[0], p[1]);
    const g = grid.get(c);
    if (g) g.push(id);
    else grid.set(c, [id]);
    return id;
  };
  const add = (a: number, b: number, e: Omit<Edge, 'to'>) => adj[a].push({ to: b, ...e });

  // lifts first: their ends tell which way pistes run
  const liftEnds: { bottom: LL; top: LL }[] = [];
  for (const l of area.lifts) {
    const line = l.lines[0];
    if (!line || line.length < 2 || closed?.has(l.key)) continue;
    const w = ways.push({ kind: 'lift', key: l.key, name: l.name, diff: null, type: l.type }) - 1;
    const b = line[0];
    const tp = line[line.length - 1];
    liftEnds.push({ bottom: b, top: tp });
    const nb = node(b, w, false);
    const nt = node(tp, w, false);
    let len = 0;
    for (let i = 1; i < line.length; i++) len += dist(line[i - 1][0], line[i - 1][1], line[i][0], line[i][1]);
    add(nb, nt, { cost: LIFT_WAIT + len / (LIFT_SPEED[l.type] ?? 3), dist: len, way: w, kind: 'lift', rank: 0 });
    if (DOWN_LIFTS.has(l.type)) add(nt, nb, { cost: LIFT_WAIT + DOWN_EXTRA + len / (LIFT_SPEED[l.type] ?? 3), dist: len, way: w, kind: 'lift', rank: 0, down: true });
    starts.set(l.key, [nb]);
  }
  const nearEnd = (p: LL, which: 'bottom' | 'top') => liftEnds.some((e) => dist(p[0], p[1], e[which][0], e[which][1]) < 80);

  for (const p of area.pistes) {
    const rank = RANK[p.diff] ?? 1;
    if (rank >= 9 || closed?.has(p.key)) continue; // freeride/extreme: off-piste; closed: not today
    const w = ways.push({ kind: 'piste', key: p.key, name: p.name, diff: p.diff }) - 1;
    const firsts: number[] = [];
    const lasts = new Set<number>();
    for (const raw of p.lines) {
      if (raw.length < 2) continue;
      let line = raw;
      const s = raw[0];
      const e = raw[raw.length - 1];
      // drawn uphill: starts at a lift bottom and ends at a lift top
      if (nearEnd(s, 'bottom') && nearEnd(e, 'top') && !nearEnd(s, 'top') && !nearEnd(e, 'bottom')) line = [...raw].reverse();
      const pts = densify(line);
      let prev = node(pts[0], w);
      firsts.push(prev);
      for (let i = 1; i < pts.length; i++) {
        const cur = node(pts[i], w);
        if (cur === prev) continue;
        const d = dist(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
        add(prev, cur, { cost: d / SKI_SPEED[Math.min(rank, 3)], dist: d, way: w, kind: 'piste', rank });
        add(cur, prev, { cost: d / CLIMB, dist: d, way: w, kind: 'climb', rank });
        prev = cur;
      }
      lasts.add(prev);
    }
    // where a run of this piste really begins (not where one of its own pieces ends)
    const real = firsts.filter((f) => !lasts.has(f));
    starts.set(p.key, real.length ? real : firsts);
  }

  // short walks between different ways (lift stations get a wider radius)
  for (let i = 0; i < lat.length; i++) {
    const isLift = ways[nodeWay[i]].kind === 'lift';
    const r = isLift ? 90 : 35;
    const cands: { j: number; d: number }[] = [];
    const cy = Math.floor(lat[i] / CELL);
    const cx = Math.floor(lon[i] / CELL);
    const span = isLift ? 2 : 1;
    for (let y = cy - span; y <= cy + span; y++)
      for (let x = cx - span; x <= cx + span; x++)
        for (const j of grid.get(`${y},${x}`) ?? []) {
          if (j === i || nodeWay[j] === nodeWay[i]) continue;
          const d = dist(lat[i], lon[i], lat[j], lon[j]);
          const rj = ways[nodeWay[j]].kind === 'lift' ? 90 : 35;
          if (d <= Math.max(r, rj)) cands.push({ j, d });
        }
    // a few nearest per other way is plenty
    const best = new Map<number, { j: number; d: number }>();
    for (const c of cands) {
      const k = nodeWay[c.j];
      const b = best.get(k);
      if (!b || c.d < b.d) best.set(k, c);
    }
    for (const c of best.values()) {
      if (adj[i].some((e) => e.to === c.j)) continue;
      add(i, c.j, { cost: c.d / WALK + SWITCH, dist: c.d, way: -1, kind: 'walk', rank: 0 });
      add(c.j, i, { cost: c.d / WALK + SWITCH, dist: c.d, way: -1, kind: 'walk', rank: 0 });
    }
  }
  return { lat, lon, adj, ways, starts, grid, ...(closed?.size ? { closed: closed.size } : {}) };
}

/** Nodes within `r` m of a point (at least the nearest one, if any within 3 km). */
export function nodesNear(g: Graph, p: { lat: number; lon: number }, r: number): { id: number; d: number }[] {
  const out: { id: number; d: number }[] = [];
  const span = Math.ceil(r / 60) + 1;
  const cy = Math.floor(p.lat / CELL);
  const cx = Math.floor(p.lon / CELL);
  for (let y = cy - span; y <= cy + span; y++)
    for (let x = cx - span; x <= cx + span; x++)
      for (const j of g.grid.get(`${y},${x}`) ?? []) {
        const d = dist(p.lat, p.lon, g.lat[j], g.lon[j]);
        if (d <= r) out.push({ id: j, d });
      }
  if (out.length) return out;
  let best: { id: number; d: number } | null = null;
  for (let j = 0; j < g.lat.length; j++) {
    const d = dist(p.lat, p.lon, g.lat[j], g.lon[j]);
    if (d < 3000 && (!best || d < best.d)) best = { id: j, d };
  }
  return best ? [best] : [];
}

/**
 * Why there is no route, in words: the stored map does not reach the target, or it does but you cannot get there from
 * here (e.g. a lift that only goes up, a closed lift, a piste above your level). Used when planRoute returns null.
 */
export function explainNoRoute(g: Graph, from: { lat: number; lon: number }, target: Target, level: RouteLevel, label: string): string {
  const max = MAX[level];
  const goalPt = target.kind === 'point' ? target : (() => {
    const id = g.starts.get(target.key)?.[0];
    return id != null ? { lat: g.lat[id], lon: g.lon[id] } : null;
  })();
  if (!goalPt) return `${label} staat niet in de opgeslagen kaart. Download het hele gebied.`;
  let goalM = Infinity;
  for (let j = 0; j < g.lat.length; j++) goalM = Math.min(goalM, dist(goalPt.lat, goalPt.lon, g.lat[j], g.lon[j]));
  const closedNote = g.closed ? ` Je hebt ${g.closed} ${g.closed === 1 ? 'lift of piste' : 'liften of pistes'} als dicht gemeld; zet die weer open als dat niet klopt (Pistekaart → Open / dicht vandaag).` : '';
  if (goalM > 800)
    return `${label} ligt ${goalM > 1e6 ? 'ver' : `${Math.round(goalM / 100) / 10} km`} van de dichtstbijzijnde piste of lift in de opgeslagen kaart. Download het hele gebied (Instellingen → Pistes offline).${closedNote}`;
  // everything reachable from here, then how close that gets to the goal
  const seen = new Uint8Array(g.lat.length);
  const stack: number[] = [];
  for (const s of nodesNear(g, from, 200)) if (!seen[s.id]) (seen[s.id] = 1), stack.push(s.id);
  if (!stack.length) return 'Je staat te ver van de pistes en liften in de opgeslagen kaart.';
  let reached = 0;
  let near = { d: Infinity, id: -1 };
  while (stack.length) {
    const u = stack.pop()!;
    reached++;
    const d = dist(goalPt.lat, goalPt.lon, g.lat[u], g.lon[u]);
    if (d < near.d) near = { d, id: u };
    for (const e of g.adj[u]) if (e.rank <= max && !seen[e.to]) (seen[e.to] = 1), stack.push(e.to);
  }
  const way = g.adj[near.id]?.find((e) => e.way >= 0);
  const at = way ? g.ways[way.way]?.name : '';
  return `Vanaf hier kom je tot ${Math.round(near.d / 10) * 10} m van ${label}${at ? ` (bij ${at})` : ''}. Waarschijnlijk ontbreekt daar een piste of lift in de kaart, of een lift is dicht gemeld${level !== 'advanced' ? ', of een piste is te moeilijk voor je niveau' : ''}.${closedNote}`;
}

// --- search ----------------------------------------------------------------------------------
export type Leg = { kind: EdgeKind; name: string; diff: Difficulty | null; liftType?: string; /** a lift ridden downhill */ down?: boolean; dist: number; time: number; pts: LL[]; way?: number; /** graph node per point (-1: not a node) */ nodes: number[] };
export type Route = { legs: Leg[]; time: number; dist: number; lifts: number; climb: number; path: LL[] };
export type Target = { kind: 'piste' | 'lift'; key: string } | { kind: 'point'; lat: number; lon: number; r?: number };

class Heap {
  private a: [number, number][] = [];
  get size() {
    return this.a.length;
  }
  push(c: number, v: number) {
    const a = this.a;
    a.push([c, v]);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop(): [number, number] {
    const a = this.a;
    const top = a[0];
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

/** Fastest route from a position to a target, skiing nothing harder than `level`. Null when unreachable. */
export function planRoute(g: Graph, from: { lat: number; lon: number }, target: Target, level: RouteLevel): Route | null {
  const max = MAX[level];
  const goal = new Set<number>();
  if (target.kind === 'point') for (const n of nodesNear(g, target, target.r ?? 120)) goal.add(n.id);
  else for (const id of g.starts.get(target.key) ?? []) goal.add(id);
  if (!goal.size) return null;

  const n = g.lat.length;
  const cost = new Float64Array(n).fill(Infinity);
  const prevNode = new Int32Array(n).fill(-1);
  const prevEdge: (Edge | null)[] = new Array(n).fill(null);
  const startWalk = new Float64Array(n).fill(-1);
  const h = new Heap();
  for (const s of nodesNear(g, from, 200)) {
    const c = s.d / WALK;
    if (c < cost[s.id]) {
      cost[s.id] = c;
      startWalk[s.id] = s.d;
      h.push(c, s.id);
    }
  }
  let end = -1;
  while (h.size) {
    const [c, u] = h.pop();
    if (c > cost[u]) continue;
    if (goal.has(u)) {
      end = u;
      break;
    }
    for (const e of g.adj[u]) {
      if (e.rank > max) continue;
      const nc = c + e.cost;
      if (nc < cost[e.to]) {
        cost[e.to] = nc;
        prevNode[e.to] = u;
        prevEdge[e.to] = e;
        startWalk[e.to] = -1;
        h.push(nc, e.to);
      }
    }
  }
  if (end < 0) return null;

  // walk back, then group edges into legs
  const edges: { from: number; e: Edge }[] = [];
  let v = end;
  while (prevNode[v] >= 0) {
    edges.push({ from: prevNode[v], e: prevEdge[v]! });
    v = prevNode[v];
  }
  edges.reverse();
  const legs: Leg[] = [];
  const first = v;
  if (startWalk[first] > 40) legs.push({ kind: 'walk', name: '', diff: null, dist: startWalk[first], time: startWalk[first] / WALK, pts: [[from.lat, from.lon], [g.lat[first], g.lon[first]]], nodes: [-1, first] });
  for (const { from: a, e } of edges) {
    const w = e.way >= 0 ? g.ways[e.way] : null;
    const name = w?.name ?? '';
    const last = legs[legs.length - 1];
    const same =
      last &&
      e.kind !== 'lift' &&
      last.kind === e.kind &&
      (e.kind === 'walk' || last.way === e.way || (name !== '' && last.name === name && last.diff === (w?.diff ?? null)));
    if (same) {
      last.dist += e.dist;
      last.time += e.cost;
      last.pts.push([g.lat[e.to], g.lon[e.to]]);
      last.nodes.push(e.to);
    } else
      legs.push({
        kind: e.kind,
        name,
        diff: w?.diff ?? null,
        liftType: w?.type,
        ...(e.down ? { down: true } : {}),
        dist: e.dist,
        time: e.cost,
        pts: [[g.lat[a], g.lon[a]], [g.lat[e.to], g.lon[e.to]]],
        nodes: [a, e.to],
        way: e.way,
      });
  }
  // tiny walks between two pistes are just crossing over; fold them into the next leg
  const clean: Leg[] = [];
  for (let i = 0; i < legs.length; i++) {
    const l = legs[i];
    if (l.kind === 'walk' && l.dist < 30 && i > 0 && i < legs.length - 1) {
      const nx = legs[i + 1];
      nx.pts = [...l.pts, ...nx.pts];
      nx.nodes = [...l.nodes, ...nx.nodes];
      nx.time += l.time;
      continue;
    }
    const prev = clean[clean.length - 1];
    if (prev && l.kind === 'piste' && prev.kind === 'piste' && prev.name === l.name && prev.diff === l.diff) {
      prev.dist += l.dist;
      prev.time += l.time;
      prev.pts.push(...l.pts);
      prev.nodes.push(...l.nodes);
      continue;
    }
    clean.push(l);
  }
  // a few metres from the lift station to the goal: not a step worth showing
  if (clean.length && clean[clean.length - 1].kind === 'walk' && clean[clean.length - 1].dist < 40) clean.pop();
  const path: LL[] = [];
  for (const l of clean) path.push(...l.pts);
  return {
    legs: clean,
    time: clean.reduce((s, l) => s + l.time, 0),
    dist: clean.reduce((s, l) => s + l.dist, 0),
    lifts: clean.filter((l) => l.kind === 'lift').length,
    climb: clean.filter((l) => l.kind === 'climb').reduce((s, l) => s + l.dist, 0),
    path,
  };
}
