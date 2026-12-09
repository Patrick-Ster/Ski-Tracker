// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Which lift valley stations get a small auto-start geofence. Pure, tested in scripts/autostart-test.ts.
//
// Why: the big geofence around a ski area usually contains the hotel, so in the morning you never
// "enter" it and nothing starts. A ~150 m circle around the station you walk to does get entered
// (and left, when the gondola goes up).

type LL = [number, number];
export type LiftIn = { key: string; bottom: LL };
export type Station = { id: string; lat: number; lon: number; why: 'first' | 'used' | 'near' };

function dist(a: LL, b: LL) {
  const x = (b[1] - a[1]) * 111320 * Math.cos(((a[0] + b[0]) / 2) * (Math.PI / 180));
  const y = (b[0] - a[0]) * 111320;
  return Math.sqrt(x * x + y * y);
}

/**
 * Lifts you took first in the morning come first, then other lifts you used, then the stations
 * nearest to `anchor` (hotel, or where your last day started) within `withinM`.
 * Stations closer than 150 m to one already chosen are skipped (one lift station, several lifts).
 */
export function pickStations(
  lifts: LiftIn[],
  firstUse: Map<string, number>,
  used: Map<string, number>,
  anchor: LL | null,
  max = 60,
  withinM = 15000,
): Station[] {
  const ranked = lifts
    .map((l) => ({
      l,
      group: firstUse.has(l.key) ? 0 : used.has(l.key) ? 1 : 2,
      n: (firstUse.get(l.key) ?? 0) * 100 + (used.get(l.key) ?? 0),
      d: anchor ? dist(anchor, l.bottom) : 0,
    }))
    .filter((x) => x.group < 2 || !anchor || x.d <= withinM)
    .filter((x) => x.group < 2 || anchor) // without an anchor, only lifts you used
    .sort((a, b) => a.group - b.group || (a.group < 2 ? b.n - a.n : 0) || a.d - b.d);
  const out: Station[] = [];
  for (const x of ranked) {
    if (out.length >= max) break;
    if (out.some((s) => dist([s.lat, s.lon], x.l.bottom) < 150)) continue;
    out.push({ id: `lift-${x.l.key}`, lat: x.l.bottom[0], lon: x.l.bottom[1], why: x.group === 0 ? 'first' : x.group === 1 ? 'used' : 'near' });
  }
  return out;
}

/** Should a geofence event start the recording? Station fences count on enter and exit, area fences on enter. */
export function shouldStart(o: {
  id: string;
  event: 'enter' | 'exit';
  hour: number;
  autoStart: boolean;
  recording: boolean;
  startedToday: boolean;
  skiedToday: boolean;
}): boolean {
  if (!o.autoStart || o.recording || o.startedToday || o.skiedToday) return false;
  if (o.hour < 7 || o.hour > 15) return false;
  if (o.id.startsWith('lift-')) return true;
  return o.event === 'enter';
}

/** Next morning 08:30 (local) after `now`. */
export function nextMorning(now: Date): Date {
  const d = new Date(now);
  if (d.getHours() >= 8) d.setDate(d.getDate() + 1);
  d.setHours(8, 30, 0, 0);
  return d;
}
