// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Import of GPX and KML files (e.g. exported from Ski Tracks) into ski days.
// Pure TypeScript, regex-based (React Native has no DOMParser), testable in Node.
import type { Point } from './analysis';
import { geoidHeight } from './geoid';

export type ImportedDay = { start: number; end: number; name: string | null; points: Point[] };
export type ImportResult = { days: ImportedDay[]; format: 'gpx' | 'kml'; warning?: string };

const num = (s: string | undefined | null) => {
  if (s == null) return null;
  const v = parseFloat(s.trim());
  return Number.isFinite(v) ? v : null;
};
const tag = (xml: string, name: string) => {
  const m = new RegExp(`<(?:[\\w-]+:)?${name}\\b[^>]*>([\\s\\S]*?)</(?:[\\w-]+:)?${name}>`, 'i').exec(xml);
  return m ? m[1] : null;
};
const attr = (head: string, name: string) => {
  const m = new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, 'i').exec(head);
  return m ? m[1] : null;
};
const unescapeXml = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();

/** Files store height above sea level; the app stores raw GPS height (above the WGS84 ellipsoid). */
function toEllipsoid(pts: Point[]): Point[] {
  const ref = pts.find((p) => p.alt != null);
  if (!ref) return pts;
  const n = geoidHeight(ref.lat, ref.lon);
  return pts.map((p) => (p.alt != null ? { ...p, alt: p.alt + n } : p));
}

function parseGpx(xml: string): { points: Point[]; name: string | null } {
  const name = tag(tag(xml, 'trk') ?? xml, 'name');
  const points: Point[] = [];
  const re = /<(?:\w+:)?(trkpt|rtept)\b([^>]*?)(\/>|>([\s\S]*?)<\/(?:\w+:)?\1>)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    const lat = num(attr(m[2], 'lat'));
    const lon = num(attr(m[2], 'lon'));
    const body = m[4] ?? '';
    const time = tag(body, 'time');
    const t = time ? Date.parse(time.trim()) : NaN;
    if (lat == null || lon == null || !Number.isFinite(t)) continue;
    const spd = num(tag(body, 'speed'));
    points.push({ t, lat, lon, alt: num(tag(body, 'ele')), acc: null, spd: spd != null && spd >= 0 ? spd : null });
  }
  return { points, name: name ? unescapeXml(name) : null };
}

function parseKml(xml: string): { points: Point[]; name: string | null; interpolated: boolean } {
  const docName = tag(tag(xml, 'Document') ?? xml, 'name');
  const points: Point[] = [];
  let interpolated = false;
  // 1. gx:Track: <when> and <gx:coord> pairs, one point each
  const trackRe = /<gx:Track\b[^>]*>([\s\S]*?)<\/gx:Track>/gi;
  let m: RegExpExecArray | null;
  while ((m = trackRe.exec(xml))) {
    const whens = [...m[1].matchAll(/<when>([^<]+)<\/when>/gi)].map((x) => Date.parse(x[1].trim()));
    const coords = [...m[1].matchAll(/<gx:coord>([^<]+)<\/gx:coord>/gi)].map((x) => x[1].trim().split(/\s+/).map(Number));
    for (let i = 0; i < Math.min(whens.length, coords.length); i++) {
      const [lon, lat, alt] = coords[i];
      if (!Number.isFinite(whens[i]) || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      points.push({ t: whens[i], lat, lon, alt: Number.isFinite(alt) ? alt : null, acc: null, spd: null });
    }
  }
  if (points.length) return { points, name: docName ? unescapeXml(docName) : null, interpolated };
  // 2. Placemarks with a LineString and a TimeSpan: times spread evenly over the points
  const pmRe = /<Placemark\b[^>]*>([\s\S]*?)<\/Placemark>/gi;
  while ((m = pmRe.exec(xml))) {
    const span = tag(m[1], 'TimeSpan');
    const coordsText = tag(tag(m[1], 'LineString') ?? '', 'coordinates');
    if (!span || !coordsText) continue;
    const begin = Date.parse((tag(span, 'begin') ?? '').trim());
    const end = Date.parse((tag(span, 'end') ?? '').trim());
    if (!Number.isFinite(begin) || !Number.isFinite(end) || end <= begin) continue;
    const coords = coordsText
      .trim()
      .split(/\s+/)
      .map((c) => c.split(',').map(Number))
      .filter((c) => Number.isFinite(c[0]) && Number.isFinite(c[1]));
    coords.forEach(([lon, lat, alt], i) => {
      points.push({
        t: Math.round(begin + ((end - begin) * i) / Math.max(1, coords.length - 1)),
        lat,
        lon,
        alt: Number.isFinite(alt) ? alt : null,
        acc: null,
        spd: null,
      });
    });
    interpolated = true;
  }
  return { points, name: docName ? unescapeXml(docName) : null, interpolated };
}

/** One day per calendar day (local time); a night in between always splits. */
function splitDays(points: Point[], name: string | null): ImportedDay[] {
  const sorted = [...points].sort((a, b) => a.t - b.t).filter((p, i, arr) => i === 0 || p.t > arr[i - 1].t);
  const days: ImportedDay[] = [];
  let cur: Point[] = [];
  const flush = () => {
    if (cur.length >= 10) days.push({ start: cur[0].t, end: cur[cur.length - 1].t, name: null, points: cur });
    cur = [];
  };
  for (const p of sorted) {
    const prev = cur[cur.length - 1];
    if (prev && (new Date(prev.t).toDateString() !== new Date(p.t).toDateString() || p.t - prev.t > 6 * 3600000)) flush();
    cur.push(p);
  }
  flush();
  if (name) days.forEach((d, i) => (d.name = days.length > 1 ? `${name} (${i + 1})` : name));
  return days;
}

export function parseTrackFile(text: string): ImportResult {
  const head = text.slice(0, 2000).toLowerCase();
  if (head.includes('<gpx')) {
    const { points, name } = parseGpx(text);
    if (!points.length) throw new Error('Geen punten met tijd gevonden in dit GPX-bestand.');
    return { format: 'gpx', days: splitDays(toEllipsoid(points), name) };
  }
  if (head.includes('<kml')) {
    const { points, name, interpolated } = parseKml(text);
    if (!points.length)
      throw new Error('Dit KML-bestand bevat geen tijden (alleen een lijn). Exporteer bij voorkeur als GPX.');
    return {
      format: 'kml',
      days: splitDays(toEllipsoid(points), name),
      warning: interpolated ? 'KML zonder tijd per punt: tijden zijn verdeeld over elk stuk. Snelheden zijn daardoor minder precies.' : undefined,
    };
  }
  throw new Error('Onbekend bestand: kies een .gpx of .kml.');
}
