// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Weather for a ski day from Open-Meteo (free, no key; data CC BY 4.0). Two points: the top and the
// bottom of the day (same place, different elevation). Cached per day in the state table.
import type { Analysis } from './analysis';

export type DayWeather = {
  v: 1;
  fetched: number;
  topAlt: number;
  bottomAlt: number;
  tempTop: { min: number; avg: number; max: number };
  tempBottom: { min: number; avg: number; max: number };
  windTop: number; // km/h, max of hourly means
  gustTop: number; // km/h
  freshSnow48h: number; // cm before the start of the day
  snowDuring: number; // cm during the ski hours
  freezingLevel: number | null; // m, average
  sky: string; // most frequent weather type during the day
  final: boolean; // false for today: may still change
};

type Hourly = {
  time: string[];
  temperature_2m: (number | null)[];
  wind_speed_10m?: (number | null)[];
  wind_gusts_10m?: (number | null)[];
  snowfall?: (number | null)[];
  weather_code?: (number | null)[];
  freezing_level_height?: (number | null)[];
};
export type OpenMeteoPoint = { utc_offset_seconds: number; hourly: Hourly };

export function skyWord(code: number): string {
  if (code === 0) return 'Zonnig';
  if (code <= 2) return 'Licht bewolkt';
  if (code === 3) return 'Bewolkt';
  if (code === 45 || code === 48) return 'Mist';
  if (code >= 51 && code <= 57) return 'Motregen';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'Regen';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'Sneeuw';
  if (code >= 95) return 'Onweer';
  return 'Wisselend';
}

const isoDay = (ms: number, offsetSec: number) => new Date(ms + offsetSec * 1000).toISOString().slice(0, 10);

/** Summary over the ski hours [start, end] (ms). Pure, testable. */
export function summarize(top: OpenMeteoPoint, bottom: OpenMeteoPoint, start: number, end: number, topAlt: number, bottomAlt: number, final: boolean): DayWeather | null {
  const epoch = (p: OpenMeteoPoint, i: number) => Date.parse(`${p.hourly.time[i]}:00Z`) - p.utc_offset_seconds * 1000;
  const during = (p: OpenMeteoPoint) => p.hourly.time.map((_, i) => i).filter((i) => epoch(p, i) >= start - 3600000 && epoch(p, i) <= end);
  const vals = (p: OpenMeteoPoint, key: keyof Hourly, idx: number[]) =>
    idx.map((i) => (p.hourly[key] as (number | null)[] | undefined)?.[i]).filter((x): x is number => x != null && Number.isFinite(x));
  const stat = (xs: number[]) => ({ min: Math.min(...xs), avg: xs.reduce((a, b) => a + b, 0) / xs.length, max: Math.max(...xs) });
  const it = during(top);
  const ib = during(bottom);
  const tt = vals(top, 'temperature_2m', it);
  const tb = vals(bottom, 'temperature_2m', ib);
  if (!tt.length || !tb.length) return null;
  const before = top.hourly.time.map((_, i) => i).filter((i) => epoch(top, i) < start && epoch(top, i) >= start - 48 * 3600000);
  const codes = vals(top, 'weather_code', it).map(skyWord);
  const count = new Map<string, number>();
  codes.forEach((c) => count.set(c, (count.get(c) ?? 0) + 1));
  const fl = vals(top, 'freezing_level_height', it);
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  return {
    v: 1,
    fetched: Date.now(),
    topAlt,
    bottomAlt,
    tempTop: stat(tt),
    tempBottom: stat(tb),
    windTop: Math.max(0, ...vals(top, 'wind_speed_10m', it)),
    gustTop: Math.max(0, ...vals(top, 'wind_gusts_10m', it)),
    freshSnow48h: sum(vals(top, 'snowfall', before)),
    snowDuring: sum(vals(top, 'snowfall', it)),
    freezingLevel: fl.length ? fl.reduce((a, b) => a + b, 0) / fl.length : null,
    sky: [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '–',
    final,
  };
}

const HOURLY = 'temperature_2m,wind_speed_10m,wind_gusts_10m,snowfall,weather_code,freezing_level_height';

/** Open-Meteo request for the day: forecast API (covers the last ~3 months), else the archive. */
export function weatherUrl(lat: number, lon: number, topAlt: number, bottomAlt: number, start: number, end: number): string {
  const ageDays = (Date.now() - start) / 86400000;
  const from = isoDay(start - 2 * 86400000, 0);
  const to = isoDay(end, 0);
  const base = ageDays > 85 ? 'https://archive-api.open-meteo.com/v1/archive' : 'https://api.open-meteo.com/v1/forecast';
  const hourly = ageDays > 85 ? HOURLY.replace(',freezing_level_height', '') : HOURLY;
  const ll = (x: number) => x.toFixed(4);
  return (
    `${base}?latitude=${ll(lat)},${ll(lat)}&longitude=${ll(lon)},${ll(lon)}` +
    `&elevation=${Math.round(topAlt)},${Math.round(bottomAlt)}&hourly=${hourly}&timezone=auto` +
    `&start_date=${from}&end_date=${to}&wind_speed_unit=kmh`
  );
}

/** Weather for this day, from the cache or Open-Meteo. Null without points or internet. */
export async function dayWeather(
  sessionId: number,
  a: Analysis,
  live: boolean,
  cache: { get: (k: string) => string | null; set: (k: string, v: string) => void },
): Promise<DayWeather | null> {
  const key = `weather:${sessionId}`;
  const old = cache.get(key);
  if (old) {
    const w = JSON.parse(old) as DayWeather;
    if (w.v === 1 && (w.final || Date.now() - w.fetched < 30 * 60000)) return w;
  }
  const s = a.stats;
  if (a.points.length < 2 || s.maxAlt == null || s.minAlt == null) return old ? (JSON.parse(old) as DayWeather) : null;
  const run = a.segments.find((x) => x.kind === 'run') ?? null;
  const p = run ? a.points[run.start] : a.points[Math.floor(a.points.length / 2)];
  const start = a.points[0].t;
  const end = a.points[a.points.length - 1].t;
  try {
    const res = await fetch(weatherUrl(p.lat, p.lon, s.maxAlt, s.minAlt, start, end));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as OpenMeteoPoint[];
    if (!Array.isArray(json) || json.length < 2) throw new Error('unexpected answer');
    const final = !live && Date.now() - end > 3 * 3600000;
    const w = summarize(json[0], json[1], start, end, s.maxAlt, s.minAlt, final);
    if (w) cache.set(key, JSON.stringify(w));
    return w;
  } catch {
    return old ? (JSON.parse(old) as DayWeather) : null;
  }
}

// --- tomorrow at the top -----------------------------------------------------------------
export type Tomorrow = { v: 1; fetched: number; date: string; w: DayWeather; cloud: number | null; visibilityKm: number | null };

/** Forecast request: yesterday until the day after tomorrow, top and bottom of the area. */
export function forecastUrl(lat: number, lon: number, topAlt: number, bottomAlt: number): string {
  const ll = (x: number) => x.toFixed(4);
  return (
    `https://api.open-meteo.com/v1/forecast?latitude=${ll(lat)},${ll(lat)}&longitude=${ll(lon)},${ll(lon)}` +
    `&elevation=${Math.round(topAlt)},${Math.round(bottomAlt)}&hourly=${HOURLY},cloud_cover,visibility&timezone=auto` +
    `&past_days=2&forecast_days=3&wind_speed_unit=kmh`
  );
}

/** Tomorrow 9:00–16:00 local time at the place of the forecast. Pure, testable. */
export function summarizeTomorrow(top: OpenMeteoPoint, bottom: OpenMeteoPoint, topAlt: number, bottomAlt: number, now = Date.now()): Tomorrow | null {
  const off = top.utc_offset_seconds;
  const date = isoDay(now + 86400000, off);
  const start = Date.parse(`${date}T09:00:00Z`) - off * 1000;
  const end = Date.parse(`${date}T16:00:00Z`) - off * 1000;
  const w = summarize(top, bottom, start, end, topAlt, bottomAlt, false);
  if (!w) return null;
  const h = top.hourly as Hourly & { cloud_cover?: (number | null)[]; visibility?: (number | null)[] };
  const idx = h.time.map((_, i) => i).filter((i) => {
    const t = Date.parse(`${h.time[i]}:00Z`) - off * 1000;
    return t >= start && t <= end;
  });
  const avg = (xs: (number | null)[] | undefined) => {
    const v = idx.map((i) => xs?.[i]).filter((x): x is number => x != null && Number.isFinite(x));
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  const vis = avg(h.visibility);
  return { v: 1, fetched: now, date, w, cloud: avg(h.cloud_cover), visibilityKm: vis != null ? vis / 1000 : null };
}

/** Tomorrow's weather for the ski area of a recent day; cached for an hour. */
export async function tomorrowWeather(
  p: { lat: number; lon: number },
  topAlt: number,
  bottomAlt: number,
  cache: { get: (k: string) => string | null; set: (k: string, v: string) => void },
): Promise<Tomorrow | null> {
  const key = `tomorrow:${p.lat.toFixed(2)},${p.lon.toFixed(2)}`;
  const old = cache.get(key);
  const prev = old ? (JSON.parse(old) as Tomorrow) : null;
  const tomorrowDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  if (prev && prev.v === 1 && Date.now() - prev.fetched < 3600000) return prev;
  try {
    const res = await fetch(forecastUrl(p.lat, p.lon, topAlt, bottomAlt));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as OpenMeteoPoint[];
    if (!Array.isArray(json) || json.length < 2) throw new Error('unexpected answer');
    const t = summarizeTomorrow(json[0], json[1], topAlt, bottomAlt);
    if (t) cache.set(key, JSON.stringify(t));
    return t;
  } catch {
    // offline: an older forecast for the same date is still useful
    return prev && prev.date >= tomorrowDate.slice(0, 10) ? prev : null;
  }
}
