// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Turn-by-turn guidance like a car/bike navigator: maneuvers along the route ("Neem nu piste 5,
// Saslong, rood", "Over 200 meter rechts aanhouden", "Neem lift Ciampinoi"), forks inside a piste
// where you must keep left/right to stay on it, and when to announce what.
// Pure, tested in scripts/guidance-test.ts.
import type { Difficulty } from './pistes';
import { DIFF_WORD } from './pistes';
import type { Graph, Leg } from './route';
import type { Track } from './tour';

type LL = [number, number];
export type Turn = 'straight' | 'slight-left' | 'left' | 'sharp-left' | 'slight-right' | 'right' | 'sharp-right';
export type Maneuver = {
  at: number; // m along the route
  leg: number; // leg it starts (or the leg the fork is in)
  kind: 'start' | 'piste' | 'lift' | 'walk' | 'climb' | 'fork' | 'stop' | 'arrive';
  turn: Turn | null;
  angle: number; // degrees, negative = left (for the arrow)
  title: string; // shown big: "Piste 5 Saslong"
  hint: string; // shown small: "rechts aanhouden · rood"
  now: string; // spoken when you are there
  pre: string | null; // spoken in advance; {d} = distance in metres
};

/** "5 Saslong" → "piste 5, Saslong"; "Saslong" → "de Saslong"; "" → "de verbindingspiste". */
export function spokenPiste(name: string): string {
  const n = name.trim();
  if (!n) return 'de verbindingspiste';
  const m = /^([0-9]+[a-zA-Z]?|[A-Z]?[0-9]+)\s+(.+)$/.exec(n);
  if (m) return `piste ${m[1]}, ${m[2]}`;
  if (/^[0-9]+[a-zA-Z]?$/.test(n)) return `piste ${n}`;
  return /^(piste|pista)\b/i.test(n) ? n : `de ${n}`;
}
/** Shown big: "Piste 5 · Saslong". */
export function shownPiste(name: string): string {
  const n = name.trim();
  if (!n) return 'Verbindingspiste';
  const m = /^([0-9]+[a-zA-Z]?|[A-Z]?[0-9]+)\s+(.+)$/.exec(n);
  if (m) return `Piste ${m[1]} · ${m[2]}`;
  if (/^[0-9]+[a-zA-Z]?$/.test(n)) return `Piste ${n}`;
  return n;
}
const spokenLift = (name: string) => (/lift|bahn|baan|gondel|cabin|seggiovia|cabinovia|funivia|sessel/i.test(name) ? `de ${name}` : `lift ${name}`);

const R = Math.PI / 180;
function bearing(a: LL, b: LL) {
  const y = Math.sin((b[1] - a[1]) * R) * Math.cos(b[0] * R);
  const x = Math.cos(a[0] * R) * Math.sin(b[0] * R) - Math.sin(a[0] * R) * Math.cos(b[0] * R) * Math.cos((b[1] - a[1]) * R);
  return Math.atan2(y, x) / R;
}
const norm = (d: number) => ((d + 540) % 360) - 180;
export function turnOf(delta: number): Turn {
  const a = Math.abs(delta);
  const side = delta < 0 ? 'left' : 'right';
  if (a < 25) return 'straight';
  if (a < 60) return `slight-${side}` as Turn;
  if (a < 135) return side as Turn;
  return `sharp-${side}` as Turn;
}
export const TURN_WORD: Record<Turn, string> = {
  straight: 'rechtdoor',
  'slight-left': 'links aanhouden',
  left: 'linksaf',
  'sharp-left': 'scherp linksaf',
  'slight-right': 'rechts aanhouden',
  right: 'rechtsaf',
  'sharp-right': 'scherp rechtsaf',
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Point `along` metres into the track. */
export function pointAt(tr: Track, along: number): LL {
  const a = Math.max(0, Math.min(tr.total, along));
  let k = 0;
  while (k < tr.pts.length - 2 && tr.cum[k + 1] < a) k++;
  const span = tr.cum[k + 1] - tr.cum[k];
  const f = span > 0 ? (a - tr.cum[k]) / span : 0;
  const p = tr.pts[k];
  const q = tr.pts[Math.min(k + 1, tr.pts.length - 1)];
  return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
}
/** Turn at `at`: the direction 40 m before compared with 40 m after. */
function deltaAt(tr: Track, at: number, back = 40, ahead = 40): number {
  const a = pointAt(tr, at - back);
  const b = pointAt(tr, at);
  const c = pointAt(tr, at + ahead);
  if ((a[0] === b[0] && a[1] === b[1]) || (b[0] === c[0] && b[1] === c[1])) return 0;
  return norm(bearing(b, c) - bearing(a, b));
}
const dw = (d: Difficulty | null) => (d && DIFF_WORD[d] ? DIFF_WORD[d] : '');

/** Along-the-route position of every point of every leg (same rules as trackOf). */
function alongs(legs: Leg[]): number[][] {
  const out: number[][] = [];
  let acc = 0;
  let last: LL | null = null;
  for (const l of legs) {
    const a: number[] = [];
    for (const p of l.pts) {
      if (last) {
        const x = (p[1] - last[1]) * 111320 * Math.cos(((p[0] + last[0]) / 2) * R);
        const y = (p[0] - last[0]) * 111320;
        acc += Math.sqrt(x * x + y * y);
      }
      a.push(acc);
      last = p;
    }
    out.push(a);
  }
  return out;
}

/**
 * Maneuvers for a planned route. With the graph, also forks inside a piste: a spot where another
 * piste branches off downhill and you must keep left or right to stay on yours.
 */
export function buildManeuvers(
  legs: (Leg & { stop?: number })[],
  tr: Track,
  g?: Graph | null,
  stopLabels: string[] = [],
): Maneuver[] {
  const out: Maneuver[] = [];
  if (!legs.length) return out;
  const al = alongs(legs);
  const startAt = (i: number) => al[i][0];
  const shortWalk = (k: number) => legs[k]?.kind === 'walk' && legs[k].dist < 60 && k < legs.length - 1;
  legs.forEach((l, i) => {
    // a short walk (lift exit to the piste) is part of the next step: announce that at the walk's start
    const hop = shortWalk(i - 1) ? i - 1 : i;
    const at = startAt(hop);
    const prev = legs[hop - 1];
    const next = legs[i + 1];
    const delta = hop === 0 ? 0 : deltaAt(tr, at, 40, 40 + (hop < i ? legs[hop].dist : 0));
    const turn = hop === 0 || prev?.kind === 'walk' ? null : turnOf(delta);
    const turnTxt = turn && turn !== 'straight' ? TURN_WORD[turn] : '';
    if (l.kind === 'piste') {
      const sp = spokenPiste(l.name);
      const d = dw(l.diff);
      const afterLift = prev?.kind === 'lift';
      const now =
        hop === 0
          ? `Ga naar beneden over ${sp}${d ? `, ${d}` : ''}.`
          : afterLift
            ? `Na de lift ${turnTxt ? `${turnTxt} ` : ''}naar ${sp}${d ? `, ${d}` : ''}.`
            : `${turnTxt ? `${cap(turnTxt)}. ` : ''}Neem nu ${sp}${d ? `, ${d}` : ''}.`;
      out.push({
        at,
        leg: i,
        kind: hop === 0 ? 'start' : 'piste',
        turn,
        angle: delta,
        title: shownPiste(l.name),
        hint: [turnTxt, d].filter(Boolean).join(' · ') || 'naar beneden',
        now,
        pre: hop === 0 ? null : afterLift ? `Straks bij het uitstappen ${turnTxt ? `${turnTxt} ` : ''}naar ${sp}.` : `Over {d} meter ${turnTxt || 'verder'} naar ${sp}.`,
      });
    } else if (l.kind === 'lift') {
      out.push({
        at,
        leg: i,
        kind: 'lift',
        turn: null,
        angle: 0,
        title: l.name,
        hint: l.down ? 'lift omlaag' : 'lift omhoog',
        now: `Neem nu ${spokenLift(l.name)}${l.down ? ' naar beneden' : ''}.`,
        pre: hop === 0 ? null : `Over {d} meter: ${spokenLift(l.name)}${l.down ? ' naar beneden' : ''}.`,
      });
    } else if (l.kind === 'walk' && shortWalk(i)) {
      // folded into the next step
    } else if (l.kind === 'walk') {
      const to = next ? (next.kind === 'lift' ? spokenLift(next.name) : spokenPiste(next.name)) : 'je bestemming';
      const m = Math.max(10, Math.round(l.dist / 10) * 10);
      out.push({
        at,
        leg: i,
        kind: 'walk',
        turn,
        angle: delta,
        title: `Lopen naar ${next ? (next.kind === 'lift' ? next.name : shownPiste(next.name)) : 'bestemming'}`,
        hint: `${m} m lopen`,
        now: `Loop ${m} meter naar ${to}.`,
        pre: null,
      });
    } else {
      const m = Math.round(l.dist / 10) * 10;
      out.push({
        at,
        leg: i,
        kind: 'climb',
        turn,
        angle: delta,
        title: `Omhoog lopen${l.name ? ` langs ${l.name}` : ''}`,
        hint: `${m} m klimmen`,
        now: `Let op: loop ${m} meter omhoog.`,
        pre: null,
      });
    }
    // reached a stop (not the last one)
    if (next && l.stop != null && next.stop != null && next.stop !== l.stop) {
      const label = stopLabels[l.stop] ?? `stop ${l.stop + 1}`;
      out.push({ at: al[i][al[i].length - 1] - 1, leg: i, kind: 'stop', turn: null, angle: 0, title: label, hint: `stop ${l.stop + 1} bereikt`, now: `Stop ${l.stop + 1} bereikt: ${label}.`, pre: null });
    }
    // forks inside this piste
    if (g && l.kind === 'piste' && l.nodes.length > 2) {
      let lastFork = -1e9;
      for (let k = 1; k < l.nodes.length - 1; k++) {
        const n = l.nodes[k];
        const nxt = l.nodes[k + 1];
        const a = al[i][k];
        if (n < 0 || a - at < 80 || al[i][al[i].length - 1] - a < 80 || a - lastFork < 150) continue;
        const ours = g.adj[n].find((e) => e.to === nxt);
        const other = g.adj[n].find((e) => e.kind === 'piste' && e.to !== nxt && e.way !== ours?.way && g.ways[e.way]?.name !== l.name);
        if (!ours || !other) continue;
        const here: LL = [g.lat[n], g.lon[n]];
        const bOurs = bearing(here, [g.lat[nxt], g.lon[nxt]]);
        const bOther = bearing(here, [g.lat[other.to], g.lon[other.to]]);
        const rel = norm(bOurs - bOther); // < 0: ours is to the left of the branch
        if (Math.abs(rel) < 8) continue;
        const keep = rel < 0 ? 'links aanhouden' : 'rechts aanhouden';
        const sp = spokenPiste(l.name);
        lastFork = a;
        out.push({
          at: a,
          leg: i,
          kind: 'fork',
          turn: rel < 0 ? 'slight-left' : 'slight-right',
          angle: rel < 0 ? -35 : 35,
          title: shownPiste(l.name),
          hint: `${keep} · niet naar ${shownPiste(g.ways[other.way]?.name ?? '')}`,
          now: `${cap(keep)}, blijf op ${sp}.`,
          pre: `Over {d} meter ${keep} voor ${sp}.`,
        });
      }
    }
  });
  const last = legs[legs.length - 1];
  const end = al[legs.length - 1][al[legs.length - 1].length - 1];
  const label = stopLabels[last.stop ?? stopLabels.length - 1] ?? 'je bestemming';
  out.push({ at: end, leg: legs.length - 1, kind: 'arrive', turn: null, angle: 0, title: label, hint: 'bestemming', now: `Je bent er: ${label}.`, pre: null });
  return out.sort((a, b) => a.at - b.at);
}

const PRE: Record<Maneuver['kind'], number> = { start: 0, piste: 200, lift: 200, walk: 0, climb: 0, fork: 120, stop: 0, arrive: 0 };
const NOW = 35;

/**
 * What to say now, given how far along you are. `said` keeps what was already said
 * ("<index>:pre" / "<index>:now"). Only looks at the next few maneuvers.
 */
export function announcements(ms: Maneuver[], along: number, said: Set<string>): string[] {
  const out: string[] = [];
  let looked = 0;
  for (let i = 0; i < ms.length && looked < 3; i++) {
    const m = ms[i];
    const d = m.at - along;
    if (d < -60) {
      said.add(`${i}:now`);
      continue;
    }
    looked++;
    if (!said.has(`${i}:now`) && d <= (m.kind === 'start' ? 1e9 : m.kind === 'arrive' ? 40 : NOW)) {
      said.add(`${i}:now`);
      said.add(`${i}:pre`);
      out.push(m.now);
      continue;
    }
    const pre = PRE[m.kind];
    if (m.pre && pre && !said.has(`${i}:pre`) && d <= pre && d > NOW + 40) {
      said.add(`${i}:pre`);
      out.push(m.pre.replace('{d}', String(Math.max(50, Math.round(d / 50) * 50))));
    }
  }
  return out;
}

/** The next maneuver ahead (for the big banner) and the distance to it. */
export function nextManeuver(ms: Maneuver[], along: number): { m: Maneuver; d: number; i: number } | null {
  for (let i = 0; i < ms.length; i++) {
    const d = ms[i].at - along;
    if (d > -15 && (ms[i].kind !== 'start' || d > -15)) return { m: ms[i], d: Math.max(0, d), i };
  }
  return null;
}
