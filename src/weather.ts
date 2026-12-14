// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Weather for a ski day from MET Norway Locationforecast 2.0 (free for commercial use, CC BY 4.0, no key;
// requires an identifying User-Agent, our own caching and attribution). It is a FORECAST service: no history,
// no gusts, no snowfall, no freezing level. So we (1) store every hourly forecast we fetch per ~25 km cell and
// merge them, so hours that are already over keep the value predicted earlier that day; (2) estimate snow from
// precipitation + temperature; (3) derive the temperature at any altitude and the freezing level from one
// sea-level-equivalent temperature (MET itself uses 6.0 K/km). Cached per day in the state table.
import type { Analysis } from './analysis';

export type DayWeather = {
  v: 2;
  fetched: number;
  topAlt: number;
  bottomAlt: number;
  tempTop: { min: number; avg: number; max: number };
  tempBottom: { min: number; avg: number; max: number };
  windTop: number; // km/h, max of the hourly means
  gustTop: number | null; // MET has no gusts
  freshSnow48h: number | null; // cm before the start of the day; null without stored hours
  snowDuring: number; // cm during the ski hours (estimate)
  freezingLevel: number | null; // m, average
  sky: string; // most frequent weather type during the day
  final: boolean; // false for today: may still change
};

/** One forecast hour. t0 = temperature reduced to sea level (T + LAPSE·alt). */
export type Hour = { t: number; t0: number; wind: number; precip: number; sym: string; cloud: number | null; fog: number | null; uv: number | null };

export const LAPSE = 0.006; // K per m, as MET uses for the altitude parameter
export const HOUR = 3600000;
export const MET_UA = 'SkiTracker/1.0 (+https://github.com/Patrick-Ster/Ski-Tracker)';

export function skyFromSymbol(sym: string): string {
  const s = sym.replace(/_(day|night|polartwilight)$/, '');
  if (s.includes('thunder')) return 'Onweer';
  if (s.includes('sleet')) return 'Natte sneeuw';
  if (s.includes('snow')) return 'Sneeuw';
  if (s.includes('drizzle')) return 'Motregen';
  if (s.includes('rain')) return 'Regen';
  if (s === 'fog') return 'Mist';
  if (s === 'clearsky') return 'Zonnig';
  if (s === 'fair' || s === 'partlycloudy') return 'Licht bewolkt';
  if (s === 'cloudy') return 'Bewolkt';
  return 'Wisselend';
}

/** Snow depth in cm from precipitation (mm) at temperature c (°C): rain above +2, snow below −1, drier snow when colder. */
export function snowCm(precipMm: number, c: number): number {
  if (!(precipMm > 0)) return 0;
  const f = Math.min(1, Math.max(0, (2 - c) / 3));
  const ratio = c <= -8 ? 15 : c <= -3 ? 12 : c <= 0 ? 10 : 8;
  return precipMm * f * ratio * 0.1;
}

type MetEntry = {
  time: string;
  data: {
    instant: { details: Record<string, number | undefined> };
    next_1_hours?: { summary?: { symbol_code?: string }; details?: { precipitation_amount?: number } };
  };
};
export type MetAnswer = { properties?: { timeseries?: MetEntry[] } };

/** Hourly entries of a Locationforecast answer requested at altitude `alt`. The later 6-hourly part is skipped. */
export function parseMet(json: MetAnswer, alt: number): Hour[] {
  const out: Hour[] = [];
  for (const e of json.properties?.timeseries ?? []) {
    const n = e.data?.next_1_hours;
    const d = e.data?.instant?.details;
    const t = Date.parse(e.time);
    if (!n || !d || !Number.isFinite(t) || d.air_temperature == null || d.wind_speed == null) continue;
    out.push({
      t,
      t0: d.air_temperature + LAPSE * alt,
      wind: d.wind_speed * 3.6,
      precip: n.details?.precipitation_amount ?? 0,
      sym: n.summary?.symbol_code ?? '',
      cloud: d.cloud_area_fraction ?? null,
      fog: d.fog_area_fraction ?? null,
      uv: d.ultraviolet_index_clear_sky ?? null,
    });
  }
  return out;
}

/** Merge new hours into the stored ones (new wins), drop what is older than `keepDays`. Sorted by time. */
export function mergeHours(old: Hour[], add: Hour[], now: number, keepDays = 14): Hour[] {
  const m = new Map<number, Hour>();
  for (const h of old) m.set(h.t, h);
  for (const h of add) m.set(h.t, h);
  return [...m.values()].filter((h) => h.t >= now - keepDays * 24 * HOUR).sort((a, b) => a.t - b.t);
}

type Cache = { get: (k: string) => string | null; set: (k: string, v: string) => void };
const cell = (lat: number, lon: number) => `${(Math.round(lat * 4) / 4).toFixed(2)},${(Math.round(lon * 4) / 4).toFixed(2)}`;

export function loadHours(lat: number, lon: number, cache: Cache): Hour[] {
  try {
    return JSON.parse(cache.get(`wxh:${cell(lat, lon)}`) ?? '[]') as Hour[];
  } catch {
    return [];
  }
}

const inflight = new Map<string, Promise<Hour[]>>();

/**
 * Fetches the forecast (at most every 30 min per cell, MET asks for restraint) and merges it into the store.
 * Returns the stored hours; on failure the old ones. force=false returns the store when it is fresh enough.
 */
export function refreshHours(lat: number, lon: number, cache: Cache, now = Date.now()): Promise<Hour[]> {
  const c = cell(lat, lon);
  const have = loadHours(lat, lon, cache);
  const last = Number(cache.get(`wxf:${c}`) ?? 0);
  if (now - last < 30 * 60000) return Promise.resolve(have);
  const hit = inflight.get(c);
  if (hit) return hit;
  const alt = 1500; // any altitude works: temperatures are stored sea-level-equivalent
  const url = `https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}&altitude=${alt}`;
  const p = (async () => {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': MET_UA, Accept: 'application/json' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const add = parseMet((await res.json()) as MetAnswer, alt);
      if (!add.length) throw new Error('unexpected answer');
      const merged = mergeHours(have, add, now);
      cache.set(`wxh:${c}`, JSON.stringify(merged));
      cache.set(`wxf:${c}`, String(now));
      return merged;
    } catch {
      cache.set(`wxf:${c}`, String(now - 25 * 60000)); // offline or refused: try again in 5 min, not at every GPS batch
      return have;
    } finally {
      inflight.delete(c);
    }
  })();
  inflight.set(c, p);
  return p;
}

const tempAt = (h: Hour, alt: number) => h.t0 - LAPSE * alt;

/** Summary over the ski hours [start, end] (ms) from stored hours. Null when too few hours cover the day. Pure, testable. */
export function summarize(hours: Hour[], start: number, end: number, topAlt: number, bottomAlt: number, final: boolean, now = Date.now()): DayWeather | null {
  const during = hours.filter((h) => h.t >= start - HOUR && h.t <= end);
  const wanted = Math.max(1, Math.ceil((end - start) / HOUR));
  if (during.length < Math.min(wanted, Math.ceil(wanted / 2)) || !during.length) return null;
  const stat = (xs: number[]) => ({ min: Math.min(...xs), avg: xs.reduce((a, b) => a + b, 0) / xs.length, max: Math.max(...xs) });
  const before = hours.filter((h) => h.t < start - HOUR && h.t >= start - 49 * HOUR);
  const count = new Map<string, number>();
  for (const h of during) {
    const w = skyFromSymbol(h.sym);
    count.set(w, (count.get(w) ?? 0) + 1);
  }
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const snow = (hs: Hour[]) => sum(hs.map((h) => snowCm(h.precip, tempAt(h, topAlt))));
  const fl = sum(during.map((h) => h.t0)) / during.length / LAPSE;
  return {
    v: 2,
    fetched: now,
    topAlt,
    bottomAlt,
    tempTop: stat(during.map((h) => tempAt(h, topAlt))),
    tempBottom: stat(during.map((h) => tempAt(h, bottomAlt))),
    windTop: Math.max(...during.map((h) => h.wind)),
    gustTop: null,
    freshSnow48h: before.length >= 24 ? snow(before) : null,
    snowDuring: snow(during),
    freezingLevel: Number.isFinite(fl) ? fl : null,
    sky: [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '–',
    final,
  };
}

/** Weather for this day, from the cache or MET Norway. Null without points, internet or stored hours. */
export async function dayWeather(sessionId: number, a: Analysis, live: boolean, cache: Cache): Promise<DayWeather | null> {
  const key = `weather:${sessionId}`;
  const raw = cache.get(key);
  const old = raw ? (JSON.parse(raw) as DayWeather) : null;
  const cached = old && old.v === 2 ? old : null;
  if (cached && (cached.final || Date.now() - cached.fetched < 30 * 60000)) return cached;
  const s = a.stats;
  if (a.points.length < 2 || s.maxAlt == null || s.minAlt == null) return cached;
  const run = a.segments.find((x) => x.kind === 'run') ?? null;
  const p = run ? a.points[run.start] : a.points[Math.floor(a.points.length / 2)];
  const start = a.points[0].t;
  const end = a.points[a.points.length - 1].t;
  // a day that is over only needs the network when we have not stored it yet
  const hours = Date.now() - end > 3 * HOUR && loadHours(p.lat, p.lon, cache).length ? loadHours(p.lat, p.lon, cache) : await refreshHours(p.lat, p.lon, cache);
  const final = !live && Date.now() - end > 3 * HOUR;
  const w = summarize(hours, start, end, s.maxAlt, s.minAlt, final);
  if (w) {
    cache.set(key, JSON.stringify(w));
    return w;
  }
  return cached;
}

/** Called when a recording starts: stores the forecast so the hours of the day are kept. */
export function captureWeather(lat: number, lon: number, cache: Cache, now = Date.now()): void {
  if (now - Number(cache.get(`wxf:${cell(lat, lon)}`) ?? 0) < 30 * 60000) return; // cheap check before parsing the store
  void refreshHours(lat, lon, cache, now);
}

// --- tomorrow at the top -----------------------------------------------------------------
export type Tomorrow = { v: 2; fetched: number; date: string; w: DayWeather; cloud: number | null; fog: number | null };

const localDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Tomorrow 9:00–16:00 (phone's local time, so at the ski area). Pure, testable. */
export function summarizeTomorrow(hours: Hour[], topAlt: number, bottomAlt: number, now = Date.now()): Tomorrow | null {
  const d = new Date(now);
  d.setDate(d.getDate() + 1);
  const date = localDate(d);
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 9).getTime();
  const end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 16).getTime();
  const w = summarize(hours, start, end, topAlt, bottomAlt, false, now);
  if (!w) return null;
  const idx = hours.filter((h) => h.t >= start && h.t <= end);
  const avg = (xs: (number | null)[]) => {
    const v = xs.filter((x): x is number => x != null && Number.isFinite(x));
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  return { v: 2, fetched: now, date, w, cloud: avg(idx.map((h) => h.cloud)), fog: avg(idx.map((h) => h.fog)) };
}

/** Tomorrow's weather for the ski area of a recent day; the forecast is refreshed at most every 30 min. */
export async function tomorrowWeather(p: { lat: number; lon: number }, topAlt: number, bottomAlt: number, cache: Cache): Promise<Tomorrow | null> {
  const key = `tomorrow2:${cell(p.lat, p.lon)}`;
  const old = cache.get(key);
  const prev = old ? (JSON.parse(old) as Tomorrow) : null;
  const hours = await refreshHours(p.lat, p.lon, cache);
  const t = summarizeTomorrow(hours, topAlt, bottomAlt);
  if (t) {
    cache.set(key, JSON.stringify(t));
    return t;
  }
  // offline: an older forecast for a date that is still ahead is still useful
  return prev && prev.v === 2 && prev.date >= localDate(new Date(Date.now() + 86400000)) ? prev : null;
}
