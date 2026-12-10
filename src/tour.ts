// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Tours: a route over several stops planned in advance, and following it while you ski
// (which step you are on, how far to go, off the route or not). Pure, tested in scripts/tour-test.ts.
import { explainNoRoute, Graph, Leg, planRoute, RouteLevel, Target } from './route';

type LL = [number, number];
export type TourStop = { label: string; target: Target };
export type Tour = {
  id: string;
  name: string;
  region: string | null;
  level: RouteLevel;
  /** fixed start (e.g. the hotel); null = wherever you are */
  start: { lat: number; lon: number; label: string } | null;
  stops: TourStop[];
  created: number;
};
export type TourLeg = Leg & { stop: number };
export type TourPlan = { legs: TourLeg[]; time: number; dist: number; lifts: number; climb: number; failedAt: number | null; /** in words, why the stop at failedAt cannot be reached */ why?: string };

/** Where a stop is (for chaining: the next part starts here when the route to it is empty). */
function targetPoint(g: Graph, t: Target): LL | null {
  if (t.kind === 'point') return [t.lat, t.lon];
  const n = g.starts.get(t.key)?.[0];
  return n != null ? [g.lat[n], g.lon[n]] : null;
}

/** Plans from `from` through every stop in order. Stops at the first stop it cannot reach (failedAt). */
export function planTour(g: Graph, from: { lat: number; lon: number }, stops: TourStop[], level: RouteLevel): TourPlan {
  const legs: TourLeg[] = [];
  let at = from;
  let failedAt: number | null = null;
  let why: string | undefined;
  for (let i = 0; i < stops.length; i++) {
    const r = planRoute(g, at, stops[i].target, level);
    if (!r) {
      failedAt = i;
      why = explainNoRoute(g, at, stops[i].target, level, stops[i].label);
      break;
    }
    for (const l of r.legs) legs.push({ ...l, stop: i });
    const end = r.path.length ? r.path[r.path.length - 1] : targetPoint(g, stops[i].target);
    if (end) at = { lat: end[0], lon: end[1] };
  }
  return {
    legs,
    time: legs.reduce((s, l) => s + l.time, 0),
    dist: legs.reduce((s, l) => s + l.dist, 0),
    lifts: legs.filter((l) => l.kind === 'lift').length,
    climb: legs.filter((l) => l.kind === 'climb').reduce((s, l) => s + l.dist, 0),
    failedAt,
    ...(why ? { why } : {}),
  };
}

// --- following the route ---------------------------------------------------------------------
const M = 111320;
/** The route as one line: points, distance from the start, and which leg each piece belongs to. */
export type Track = { pts: LL[]; cum: number[]; leg: number[]; legEnd: number[]; total: number };

export function trackOf(legs: Leg[]): Track {
  const pts: LL[] = [];
  const leg: number[] = [];
  legs.forEach((l, i) =>
    l.pts.forEach((p) => {
      const last = pts[pts.length - 1];
      if (last && last[0] === p[0] && last[1] === p[1]) return;
      pts.push(p);
      leg.push(i);
    }),
  );
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
  const legEnd = legs.map((_, i) => {
    let e = 0;
    leg.forEach((x, k) => {
      if (x === i) e = cum[k];
    });
    return e;
  });
  return { pts, cum, leg, legEnd, total: cum[cum.length - 1] ?? 0 };
}

function dist(a: LL, b: LL) {
  const x = (b[1] - a[1]) * M * Math.cos(((a[0] + b[0]) / 2) * (Math.PI / 180));
  const y = (b[0] - a[0]) * M;
  return Math.sqrt(x * x + y * y);
}

/** Closest spot on piece k (from pts[k] to pts[k+1]): distance to it and how far along the route it is. */
function onPiece(tr: Track, k: number, p: LL): { d: number; along: number } {
  const a = tr.pts[k];
  const b = tr.pts[k + 1];
  const kx = M * Math.cos((p[0] * Math.PI) / 180);
  const bx = (b[1] - a[1]) * kx;
  const by = (b[0] - a[0]) * M;
  const px = (p[1] - a[1]) * kx;
  const py = (p[0] - a[0]) * M;
  const L2 = bx * bx + by * by;
  const f = L2 > 0 ? Math.max(0, Math.min(1, (px * bx + py * by) / L2)) : 0;
  const dx = px - f * bx;
  const dy = py - f * by;
  return { d: Math.sqrt(dx * dx + dy * dy), along: tr.cum[k] + f * (tr.cum[k + 1] - tr.cum[k]) };
}

export type NavState = { along: number; offSince: number | null };
export type NavInfo = {
  state: NavState;
  leg: number; // index of the current leg
  legLeft: number; // m to the end of the current leg
  left: number; // m to the end
  timeLeft: number; // s, estimate
  off: boolean; // further than the tolerance from the route
  offFor: number; // s off the route
  done: boolean;
  offBy: number; // m
};

/**
 * Where you are on the route. Only looks a bit back and ahead of where you were, so a route that
 * passes the same spot twice (up a lift, down a piste next to it) does not jump.
 */
export function follow(tr: Track, legs: Leg[], st: NavState, pos: { lat: number; lon: number; acc?: number; t: number }): NavInfo {
  const p: LL = [pos.lat, pos.lon];
  let best: { d: number; along: number } | null = null;
  let bestScore = Infinity;
  const from = st.along - 150;
  const to = st.along + 2500;
  for (let k = 0; k < tr.pts.length - 1; k++) {
    if (tr.cum[k + 1] < from || tr.cum[k] > to) continue;
    const x = onPiece(tr, k, p);
    // prefer moving forward: a small bonus for spots ahead
    const score = x.d - (x.along >= st.along ? 5 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = x;
    }
  }
  const legAt = (along: number) => {
    let k = 0;
    while (k < tr.pts.length - 2 && tr.cum[k + 1] <= along) k++;
    return tr.leg[k + 1] ?? tr.leg[k] ?? 0;
  };
  const curLeg = legAt(st.along);
  const tol = Math.max(legs[curLeg]?.kind === 'lift' ? 150 : 70, Math.min(pos.acc ?? 0, 60) + 40);
  let along = st.along;
  let off = true;
  const offBy = best?.d ?? Infinity;
  if (best && best.d <= tol) {
    off = false;
    along = Math.max(st.along - 150, best.along);
  }
  const offSince = off ? st.offSince ?? pos.t : null;
  const leg = legAt(along);
  const legLeft = Math.max(0, (tr.legEnd[leg] ?? tr.total) - along);
  let timeLeft = 0;
  legs.forEach((l, i) => {
    if (i > leg) timeLeft += l.time;
    if (i === leg) timeLeft += l.dist > 0 ? (l.time * legLeft) / l.dist : 0;
  });
  return {
    state: { along, offSince },
    leg,
    legLeft,
    left: Math.max(0, tr.total - along),
    timeLeft,
    off,
    offFor: offSince != null ? (pos.t - offSince) / 1000 : 0,
    done: tr.total - along < 40,
    offBy: Number.isFinite(offBy) ? offBy : 0,
  };
}

/** Stops still to go once you are on leg `leg` (to re-plan from where you are). */
export function stopsLeft(legs: TourLeg[], leg: number, stops: TourStop[]): TourStop[] {
  const cur = legs[leg]?.stop ?? 0;
  return stops.slice(cur);
}

export const newTourId = () => `t${Date.now().toString(36)}`;
