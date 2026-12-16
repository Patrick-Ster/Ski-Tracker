// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Piste and lift data from OpenStreetMap (via Overpass) and matching of runs/lifts to it.
// Pure TypeScript (no React Native), so it can be tested in Node.
// OSM data © OpenStreetMap contributors, ODbL 1.0.
import type { Analysis, Segment } from './analysis';

export type Difficulty = 'novice' | 'easy' | 'intermediate' | 'advanced' | 'expert' | 'freeride' | 'extreme' | 'unknown';
type LatLon = [number, number];
type BBox = [number, number, number, number]; // south, west, north, east

export type OsmPiste = { key: string; name: string; diff: Difficulty; lines: LatLon[][]; areas: LatLon[][]; bbox: BBox };
/** Technical data of a lift as tagged in OpenStreetMap (all optional: many lifts only have a name). */
export type LiftInfo = {
  cap?: number; // persons per hour
  seats?: number; // persons per cabin / chair
  dur?: number; // ride time in minutes
  since?: string; // start_date (year or date)
  heated?: boolean;
  bubble?: boolean;
  detach?: boolean; // detachable (fast) lift
  op?: string; // operator
};
export type OsmLift = { key: string; name: string; type: string; lines: LatLon[][]; bbox: BBox; /** OSM opening_hours, when tagged */ hours?: string; info?: LiftInfo };
export type OsmHut = { name: string; kind: 'hut' | 'restaurant' | 'cafe' | 'bar'; lat: number; lon: number };
/** huts: restaurants/huts on the mountain; missing in areas stored before round 7 (filled in later). */
/** Lift station with its official height (OSM `ele`), used to pin lift rides to the real station height. */
export type OsmStation = { name: string; lat: number; lon: number; ele: number };
export type OsmArea = { pistes: OsmPiste[]; lifts: OsmLift[]; huts?: OsmHut[]; stations?: OsmStation[]; /** 1 = lift data (LiftInfo) was read for this area */ liftInfoV?: number };

export type PisteShare = { key: string; name: string; diff: Difficulty | null; share: number };
/** Match for one run or lift. primary = the piste/lift that covers most of it. */
export type SegMatch = { primary: PisteShare | null; parts: PisteShare[]; coverage: number };

const DIFFS: Difficulty[] = ['novice', 'easy', 'intermediate', 'advanced', 'expert', 'freeride', 'extreme'];
export const LIFT_TYPES = new Set([
  'cable_car', 'gondola', 'mixed_lift', 'chair_lift', 'drag_lift', 't-bar', 'j-bar', 'platter', 'rope_tow', 'magic_carpet', 'funicular',
]);
export const LIFT_WORD: Record<string, string> = {
  cable_car: 'Kabelbaan',
  gondola: 'Gondel',
  mixed_lift: 'Combibaan',
  chair_lift: 'Stoeltjeslift',
  drag_lift: 'Sleeplift',
  't-bar': 'Sleeplift',
  'j-bar': 'Sleeplift',
  platter: 'Schotellift',
  rope_tow: 'Touwlift',
  magic_carpet: 'Lopende band',
  funicular: 'Kabelspoor',
};
export const DIFF_WORD: Record<Difficulty, string> = {
  novice: 'groen',
  easy: 'blauw',
  intermediate: 'rood',
  advanced: 'zwart',
  expert: 'zwart',
  freeride: 'freeride',
  extreme: 'extreem',
  unknown: '',
};

const r6 = (n: number) => Math.round(n * 1e6) / 1e6;

function bboxOf(lines: LatLon[][]): BBox {
  let s = 90, w = 180, n = -90, e = -180;
  for (const l of lines)
    for (const [la, lo] of l) {
      if (la < s) s = la;
      if (la > n) n = la;
      if (lo < w) w = lo;
      if (lo > e) e = lo;
    }
  return [s, w, n, e];
}

function displayName(tags: Record<string, string>): string {
  const name = (tags.name || tags['piste:name'] || '').trim();
  const ref = (tags.ref || tags['piste:ref'] || '').trim();
  if (ref && name) return name.includes(ref) ? name : `${ref} ${name}`;
  return name || ref;
}

type OverpassEl = {
  type: 'way' | 'relation' | 'node';
  id: number;
  lat?: number;
  lon?: number;
  tags?: Record<string, string>;
  geometry?: { lat: number; lon: number }[];
  members?: { type: string; ref: number; role: string; geometry?: { lat: number; lon: number }[] }[];
};

/** Turns an Overpass `out geom` answer into a compact area. Pistes with the same name and
 *  difficulty (OSM often splits one piste into several ways) become one piste. */
export function parseOverpass(json: { elements?: OverpassEl[] }): OsmArea {
  const els = json.elements ?? [];
  const pistes = new Map<string, OsmPiste>();
  const lifts: OsmLift[] = [];
  const inNamedRelation = new Set<number>();
  const geom = (g?: { lat: number; lon: number }[]): LatLon[] => (g ?? []).filter(Boolean).map((p) => [r6(p.lat), r6(p.lon)]);

  const addPiste = (osmKey: string, tags: Record<string, string>, lines: LatLon[][], areas: LatLon[][]) => {
    const name = displayName(tags);
    const d = tags['piste:difficulty'] as Difficulty;
    const diff: Difficulty = DIFFS.includes(d) ? d : 'unknown';
    const key = name ? `${name.toLowerCase()}|${diff}` : osmKey;
    const cur = pistes.get(key);
    if (cur) {
      cur.lines.push(...lines);
      cur.areas.push(...areas);
    } else pistes.set(key, { key, name, diff, lines, areas, bbox: [0, 0, 0, 0] });
  };

  for (const el of els) {
    if (el.type !== 'relation' || el.tags?.['piste:type'] !== 'downhill') continue;
    const lines = (el.members ?? []).filter((m) => m.type === 'way' && m.geometry?.length).map((m) => geom(m.geometry));
    if (!lines.length) continue;
    if (displayName(el.tags)) for (const m of el.members ?? []) if (m.type === 'way') inNamedRelation.add(m.ref);
    addPiste(`r${el.id}`, el.tags, lines, []);
  }
  for (const el of els) {
    if (el.type !== 'way' || !el.tags || !el.geometry?.length) continue;
    const g = geom(el.geometry);
    if (el.tags['piste:type'] === 'downhill' && !inNamedRelation.has(el.id)) {
      const closed = g.length > 3 && g[0][0] === g[g.length - 1][0] && g[0][1] === g[g.length - 1][1];
      const isArea = closed && el.tags.area === 'yes';
      addPiste(`w${el.id}`, el.tags, isArea ? [] : [g], isArea ? [g] : []);
    }
    const at = el.tags.aerialway;
    if (at && LIFT_TYPES.has(at)) {
      const info = parseLiftInfo(el.tags);
      lifts.push({ key: `w${el.id}`, name: displayName(el.tags) || LIFT_WORD[at] || 'Lift', type: at, lines: [g], bbox: bboxOf([g]), ...(el.tags.opening_hours ? { hours: el.tags.opening_hours.slice(0, 120) } : {}), ...(info ? { info } : {}) });
    }
  }
  const out = [...pistes.values()];
  for (const p of out) p.bbox = bboxOf([...p.lines, ...p.areas]);
  const area: OsmArea = { pistes: out, lifts };
  area.liftInfoV = 1;
  area.huts = parseHuts(json, area);
  area.stations = parseStations(els);
  return area;
}

const posNum = (v: string | undefined, max: number): number | undefined => {
  const n = Number((v ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 && n <= max ? n : undefined;
};
/** Capacity, seats, ride time, year and extras from the OSM tags of a lift; undefined when none are tagged. */
export function parseLiftInfo(tags: Record<string, string>): LiftInfo | undefined {
  const info: LiftInfo = {};
  const cap = posNum(tags['aerialway:capacity'], 20000);
  const seats = posNum(tags['aerialway:occupancy'], 200);
  const dur = posNum(tags['aerialway:duration'], 120);
  const since = /^\d{4}(-\d{2}(-\d{2})?)?$/.test((tags.start_date ?? '').trim()) ? tags.start_date.trim() : undefined;
  if (cap) info.cap = Math.round(cap);
  if (seats) info.seats = Math.round(seats);
  if (dur) info.dur = Math.round(dur * 10) / 10;
  if (since) info.since = since;
  if (tags['aerialway:heating'] === 'yes') info.heated = true;
  if (tags['aerialway:bubble'] === 'yes') info.bubble = true;
  if (tags['aerialway:detachable'] === 'yes') info.detach = true;
  const op = (tags.operator ?? '').trim();
  if (op) info.op = op.slice(0, 60);
  return Object.keys(info).length ? info : undefined;
}

/** "2015", "2015 m", "2.015", "2015,5" → metres; null when not a plausible height. */
export function parseEle(v: string | undefined): number | null {
  if (!v) return null;
  let t = v.trim().replace(/\s*m$/i, '');
  if (/^\d{1,2}\.\d{3}$/.test(t)) t = t.replace('.', ''); // 2.015 = thousands separator
  t = t.replace(',', '.');
  const n = Number(t);
  return Number.isFinite(n) && n > -500 && n < 9000 ? n : null;
}

/** Lift stations (node, or the centre of a station building) that have an `ele` tag. */
export function parseStations(els: OverpassEl[]): OsmStation[] {
  const out: OsmStation[] = [];
  for (const el of els) {
    if (el.tags?.aerialway !== 'station') continue;
    const ele = parseEle(el.tags.ele);
    if (ele == null) continue;
    let lat = el.lat, lon = el.lon;
    if ((lat == null || lon == null) && el.geometry?.length) {
      lat = el.geometry.reduce((n, p) => n + p.lat, 0) / el.geometry.length;
      lon = el.geometry.reduce((n, p) => n + p.lon, 0) / el.geometry.length;
    }
    if (lat == null || lon == null) continue;
    out.push({ name: displayName(el.tags) || 'Station', lat: r6(lat), lon: r6(lon), ele });
  }
  return out;
}

const HUT_KIND: Record<string, OsmHut['kind']> = { alpine_hut: 'hut', wilderness_hut: 'hut', restaurant: 'restaurant', fast_food: 'restaurant', cafe: 'cafe', bar: 'bar', pub: 'bar' };

/**
 * Mountain huts and restaurants from an Overpass answer. Alpine huts always count; restaurants,
 * cafés and bars only within 150 m of a piste or lift, so the village restaurants stay out.
 */
export function parseHuts(json: { elements?: OverpassEl[] }, area: OsmArea): OsmHut[] {
  const lines: LatLon[][] = [...area.pistes.flatMap((p) => [...p.lines, ...p.areas]), ...area.lifts.flatMap((l) => l.lines)];
  const near = (lat: number, lon: number) => {
    const kx = Math.cos((lat * Math.PI) / 180);
    const lim = 150 / 111320;
    for (const l of lines)
      for (let i = 0; i < l.length; i++) {
        const a = l[i];
        const b = l[Math.min(i + 1, l.length - 1)];
        // distance to segment a-b in a local plane (degrees, x scaled)
        const ax = (a[1] - lon) * kx, ay = a[0] - lat, bx = (b[1] - lon) * kx, by = b[0] - lat;
        const dx = bx - ax, dy = by - ay;
        const len = dx * dx + dy * dy;
        const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
        const x = ax + t * dx, y = ay + t * dy;
        if (x * x + y * y <= lim * lim) return true;
      }
    return false;
  };
  const seen = new Set<string>();
  const huts: OsmHut[] = [];
  for (const el of json.elements ?? []) {
    const tags = el.tags;
    if (!tags) continue;
    const kind = HUT_KIND[tags.tourism] ?? HUT_KIND[tags.amenity];
    const name = tags['name:nl'] || tags.name;
    if (!kind || !name) continue;
    let lat = el.lat, lon = el.lon;
    if ((lat == null || lon == null) && el.geometry?.length) {
      lat = el.geometry.reduce((a, g) => a + g.lat, 0) / el.geometry.length;
      lon = el.geometry.reduce((a, g) => a + g.lon, 0) / el.geometry.length;
    }
    if (lat == null || lon == null) continue;
    if (kind !== 'hut' && !near(lat, lon)) continue;
    const k = `${name}|${lat.toFixed(3)}|${lon.toFixed(3)}`;
    if (seen.has(k)) continue;
    seen.add(k);
    huts.push({ name, kind, lat: r6(lat), lon: r6(lon) });
  }
  return huts;
}

/** Only the huts part of the query (to add huts to areas stored before round 7). */
export function hutsQuery(b: BBox): string {
  const bb = b.map((x) => x.toFixed(5)).join(',');
  return `[out:json][timeout:60];(nwr["tourism"~"^(alpine_hut|wilderness_hut)$"](${bb});nwr["amenity"~"^(restaurant|fast_food|cafe|bar|pub)$"](${bb}););out geom;`;
}

// --- geometry in a local metric plane --------------------------------------------
type XY = [number, number];
function projector(lat0: number) {
  const ky = 111_320;
  const kx = 111_320 * Math.cos((lat0 * Math.PI) / 180);
  return (p: LatLon): XY => [p[1] * kx, p[0] * ky];
}

function distToSegment(p: XY, a: XY, b: XY): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  let u = l2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0;
  u = u < 0 ? 0 : u > 1 ? 1 : u;
  return Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dy);
}

function inPolygon(p: XY, poly: XY[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

type Cand = { key: string; name: string; diff: Difficulty | null; lines: XY[][]; areas: XY[][]; bb: [number, number, number, number] };

function distTo(p: XY, c: Cand): number {
  let best = Infinity;
  for (const poly of c.areas) {
    if (inPolygon(p, poly)) return 0;
    for (let i = 1; i < poly.length; i++) best = Math.min(best, distToSegment(p, poly[i - 1], poly[i]));
  }
  for (const l of c.lines) {
    if (l.length === 1) best = Math.min(best, Math.hypot(p[0] - l[0][0], p[1] - l[0][1]));
    for (let i = 1; i < l.length; i++) best = Math.min(best, distToSegment(p, l[i - 1], l[i]));
  }
  return best;
}

const overlaps = (b: BBox, s: number, w: number, n: number, e: number) => b[0] <= n && b[2] >= s && b[1] <= e && b[3] >= w;

/** Matches one run (against pistes) or lift (against lifts). */
export function matchSegment(a: Analysis, seg: Segment, area: OsmArea): SegMatch {
  const none: SegMatch = { primary: null, parts: [], coverage: 0 };
  const pts = a.points.slice(seg.start, seg.end + 1);
  if (pts.length < 2) return none;
  const isRun = seg.kind === 'run';
  const maxDist = isRun ? 30 : 40;
  let s = 90, w = 180, n = -90, e = -180;
  for (const p of pts) {
    s = Math.min(s, p.lat);
    n = Math.max(n, p.lat);
    w = Math.min(w, p.lon);
    e = Math.max(e, p.lon);
  }
  const padLat = maxDist / 111_320;
  const padLon = padLat / Math.cos((s * Math.PI) / 180);
  const proj = projector((s + n) / 2);
  const src = isRun ? area.pistes : area.lifts;
  const cands: Cand[] = src
    .filter((c) => overlaps(c.bbox, s - padLat, w - padLon, n + padLat, e + padLon))
    .map((c) => ({
      key: c.key,
      name: c.name,
      diff: 'diff' in c ? (c as OsmPiste).diff : null,
      lines: c.lines.map((l) => l.map(proj)),
      areas: ('areas' in c ? (c as OsmPiste).areas : []).map((l) => l.map(proj)),
      bb: [0, 0, 0, 0] as [number, number, number, number],
    }));
  for (const c of cands) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const l of [...c.lines, ...c.areas])
      for (const [x, y] of l) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    c.bb = [x0, y0, x1, y1];
  }
  if (!cands.length) return none;

  // sample at most ~400 points, label each with the nearest candidate in range
  const step = Math.max(1, Math.floor(pts.length / 400));
  const xy: XY[] = [];
  for (let i = 0; i < pts.length; i += step) xy.push(proj([pts[i].lat, pts[i].lon]));
  const raw: (number | -1)[] = xy.map((p) => {
    let bi = -1;
    let bd = maxDist;
    cands.forEach((c, ci) => {
      // cheap reject: further than the best so far from the candidate's bounding box
      if (p[0] < c.bb[0] - bd || p[0] > c.bb[2] + bd || p[1] < c.bb[1] - bd || p[1] > c.bb[3] + bd) return;
      const d = distTo(p, c);
      if (d <= bd) {
        bd = d;
        bi = ci;
      }
    });
    return bi;
  });
  // majority filter over 5 samples against flicker where pistes touch
  const lab = raw.map((_, i) => {
    const cnt = new Map<number, number>();
    for (let j = Math.max(0, i - 2); j <= Math.min(raw.length - 1, i + 2); j++) cnt.set(raw[j], (cnt.get(raw[j]) ?? 0) + 1);
    let best = raw[i];
    let bc = 0;
    cnt.forEach((v, k) => {
      if (v > bc || (v === bc && k === raw[i])) {
        bc = v;
        best = k;
      }
    });
    return best;
  });

  const dist = new Map<number, number>();
  const first = new Map<number, number>();
  let total = 0;
  for (let i = 1; i < xy.length; i++) {
    const d = Math.hypot(xy[i][0] - xy[i - 1][0], xy[i][1] - xy[i - 1][1]);
    total += d;
    if (lab[i] >= 0) {
      dist.set(lab[i], (dist.get(lab[i]) ?? 0) + d);
      if (!first.has(lab[i])) first.set(lab[i], i);
    }
  }
  if (total <= 0) return none;
  let matched = 0;
  dist.forEach((v) => (matched += v));
  const shares: (PisteShare & { first: number })[] = [...dist.entries()].map(([ci, d]) => ({
    key: cands[ci].key,
    name: cands[ci].name,
    diff: cands[ci].diff,
    share: d / total,
    first: first.get(ci) ?? 0,
  }));
  const parts = shares
    .filter((x) => x.share >= 0.15 || x.share * total >= 250)
    .sort((x, y) => x.first - y.first)
    .map(({ first: _f, ...x }) => x);
  const top = [...shares].sort((x, y) => y.share - x.share)[0];
  const primary = top && top.share >= (isRun ? 0.3 : 0.5) ? { key: top.key, name: top.name, diff: top.diff, share: top.share } : null;
  return { primary, parts, coverage: matched / total };
}

/** Matches every run and lift of the day. Keyed by the segment's start time. */
export function matchDay(a: Analysis, area: OsmArea): Map<number, SegMatch> {
  const m = new Map<number, SegMatch>();
  for (const seg of a.segments) m.set(seg.startTime, matchSegment(a, seg, area));
  return m;
}

/** Bounding box of the runs and lifts only (not the drive to the resort). Null without segments. */
export function skiBbox(a: Analysis): BBox | null {
  let s = 90, w = 180, n = -90, e = -180;
  let any = false;
  for (const seg of a.segments)
    for (let i = seg.start; i <= seg.end; i++) {
      const p = a.points[i];
      any = true;
      if (p.lat < s) s = p.lat;
      if (p.lat > n) n = p.lat;
      if (p.lon < w) w = p.lon;
      if (p.lon > e) e = p.lon;
    }
  return any ? [s, w, n, e] : null;
}

/** Label like "Hahnenkamm" or "Blauwe piste" when OSM has no name. */
export function pisteLabel(p: { name: string; diff: Difficulty | null }): string {
  if (p.name) return p.name;
  const w = p.diff ? DIFF_WORD[p.diff] : '';
  return w && w !== 'freeride' && w !== 'extreem' ? `${w[0].toUpperCase()}${w.slice(1)}e piste` : 'Piste zonder naam';
}

/** Overpass QL for all downhill pistes and lifts in a bbox. */
export function overpassQuery(b: BBox): string {
  const bb = b.map((x) => x.toFixed(5)).join(',');
  return `[out:json][timeout:90];(way["piste:type"="downhill"](${bb});relation["piste:type"="downhill"](${bb});way["aerialway"](${bb});nwr["aerialway"="station"]["ele"](${bb});nwr["tourism"~"^(alpine_hut|wilderness_hut)$"](${bb});nwr["amenity"~"^(restaurant|fast_food|cafe|bar|pub)$"](${bb}););out geom;`;
}

// --- breaks and lunch ---------------------------------------------------------------
export type Break = { start: number; end: number; lat: number; lon: number; hut: OsmHut | null; lunch: boolean };

/**
 * Breaks of 15+ minutes between two runs/lifts, with the hut you were at (within 150 m of where you
 * stood). The longest break of 25+ minutes that overlaps 11:00–15:00 is the lunch.
 */
export function findBreaks(a: { points: { t: number; lat: number; lon: number }[]; segments: { start: number; end: number; startTime: number; endTime: number }[] }, huts: OsmHut[], minMinutes = 15): Break[] {
  const out: Break[] = [];
  const segs = a.segments;
  for (let i = 1; i < segs.length; i++) {
    const s0 = segs[i - 1], s1 = segs[i];
    if (s1.startTime - s0.endTime < minMinutes * 60000) continue;
    const pts = a.points.slice(s0.end + 1, s1.start);
    if (!pts.length) pts.push(a.points[s0.end]);
    const med = (xs: number[]) => [...xs].sort((x, y) => x - y)[Math.floor(xs.length / 2)];
    const lat = med(pts.map((p) => p.lat)), lon = med(pts.map((p) => p.lon));
    let hut: OsmHut | null = null;
    let best = 150;
    for (const h of huts) {
      const d = Math.hypot((h.lat - lat) * 111320, (h.lon - lon) * 111320 * Math.cos((lat * Math.PI) / 180));
      if (d < best) {
        best = d;
        hut = h;
      }
    }
    out.push({ start: s0.endTime, end: s1.startTime, lat, lon, hut, lunch: false });
  }
  const hour = (t: number) => new Date(t).getHours() + new Date(t).getMinutes() / 60;
  const cands = out.filter((b) => b.end - b.start >= 25 * 60000 && hour(b.start) < 15 && hour(b.end) > 11);
  const lunch = cands.sort((x, y) => y.end - y.start - (x.end - x.start))[0];
  if (lunch) lunch.lunch = true;
  return out;
}
