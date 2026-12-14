// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Weather from MET Norway: parsing, hour store, day summary, snow estimate, tomorrow. Run: npx tsx scripts/weather-test.ts
process.env.TZ = 'Europe/Rome';
import { HOUR, LAPSE, Hour, MetAnswer, captureWeather, mergeHours, parseMet, refreshHours, skyFromSymbol, snowCm, summarize, summarizeTomorrow } from '../src/weather';

let ok = true;
const check = (name: string, cond: boolean, info: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}: ${info}`);
  if (!cond) ok = false;
};

// --- parse: shape of a real Locationforecast 2.0 complete answer (hourly part, then 6-hourly) ----
const entry = (time: string, temp: number, wind: number, precip: number | null, sym: string) => ({
  time,
  data: {
    instant: { details: { air_temperature: temp, wind_speed: wind, cloud_area_fraction: 80, fog_area_fraction: 5, ultraviolet_index_clear_sky: 1.2 } },
    ...(precip == null ? { next_6_hours: { summary: { symbol_code: 'cloudy' }, details: { precipitation_amount: 0.5 } } } : { next_1_hours: { summary: { symbol_code: sym }, details: { precipitation_amount: precip } } }),
  },
});
const ans: MetAnswer = { properties: { timeseries: [entry('2026-12-15T06:00:00Z', -6.1, 2, 0.4, 'lightsnow'), entry('2026-12-15T07:00:00Z', -5, 10, 0, 'cloudy'), entry('2026-12-21T12:00:00Z', -4, 1, null, '')] } };
const parsed = parseMet(ans, 2200);
check('parse hourly only', parsed.length === 2, `${parsed.length} hours (6-hourly skipped)`);
check('parse units', Math.abs(parsed[0].wind - 7.2) < 1e-9 && Math.abs(parsed[0].t0 - (-6.1 + LAPSE * 2200)) < 1e-9 && parsed[0].uv === 1.2, `wind ${parsed[0].wind} km/h, t0 ${parsed[0].t0.toFixed(1)}`);
check('altitude round trip', Math.abs(parsed[0].t0 - LAPSE * 1000 - (-6.1 + LAPSE * 2200 - LAPSE * 1000)) < 1e-9, 'T(1000 m) from the 2200 m request');

// --- snow estimate ------------------------------------------------------------------------------
check('snow: cold 1 mm = 1.2 cm', Math.abs(snowCm(1, -5) - 1.2) < 1e-9, `${snowCm(1, -5)} cm`);
check('snow: very cold = 1.5 cm', Math.abs(snowCm(1, -10) - 1.5) < 1e-9, `${snowCm(1, -10)} cm`);
check('snow: rain above 2 °C', snowCm(5, 3) === 0, `${snowCm(5, 3)} cm`);
check('snow: half at 0.5 °C', snowCm(1, 0.5) > 0 && snowCm(1, 0.5) < 0.8, `${snowCm(1, 0.5).toFixed(2)} cm`);
check('sky words', skyFromSymbol('clearsky_day') === 'Zonnig' && skyFromSymbol('lightsnowshowers_day') === 'Sneeuw' && skyFromSymbol('rainandthunder') === 'Onweer' &&
  skyFromSymbol('heavysleet') === 'Natte sneeuw' && skyFromSymbol('cloudy') === 'Bewolkt' && skyFromSymbol('fog') === 'Mist' && skyFromSymbol('partlycloudy_night') === 'Licht bewolkt', 'ok');

// --- a stored multi-day series ------------------------------------------------------------------
const day0 = Date.parse('2026-12-05T00:00:00Z');
const mk = (t: number): Hour => {
  const d = Math.floor((t - day0) / (24 * HOUR));
  const h = new Date(t).getUTCHours();
  return { t, t0: -9 + LAPSE * 2400 + (h >= 10 && h <= 14 ? 3 : 0), wind: 20, precip: d === 1 && h < 12 ? 1 : 0, sym: d === 2 ? 'clearsky_day' : 'snow', cloud: 10, fog: 0, uv: 3 };
};
const series = Array.from({ length: 72 }, (_, i) => mk(day0 + i * HOUR));
const start = Date.parse('2026-12-07T08:30:00Z');
const end = Date.parse('2026-12-07T15:00:00Z');
const w = summarize(series, start, end, 2400, 1300, true)!;
check('temps at both altitudes', Math.abs(w.tempTop.min - -9) < 1e-9 && Math.abs(w.tempTop.max - -6) < 1e-9 && Math.abs(w.tempBottom.min - (-9 + LAPSE * 1100)) < 1e-9, `top ${w.tempTop.min}..${w.tempTop.max}, dal ${w.tempBottom.min.toFixed(1)}..${w.tempBottom.max.toFixed(1)}`);
check('fresh snow 48 h before', !!w.freshSnow48h && Math.abs(w.freshSnow48h - 17.4) < 1e-6, `${w.freshSnow48h} cm`);
check('sky, wind, no gusts', w.sky === 'Zonnig' && w.windTop === 20 && w.gustTop === null, `${w.sky}, ${w.windTop} km/h, gust ${w.gustTop}`);
check('freezing level from t0', !!w.freezingLevel && Math.abs(w.freezingLevel - (-9 + LAPSE * 2400 + 1.5) / LAPSE) < 100, `${Math.round(w.freezingLevel ?? 0)} m`);
const sparse = summarize(series.filter((h) => h.t < start - 5 * HOUR), start, end, 2400, 1300, true);
check('no hours of the day → null', sparse === null, String(sparse));
const noBefore = summarize(series.filter((h) => h.t >= start - 6 * HOUR), start, end, 2400, 1300, true)!;
check('no history → fresh snow unknown', noBefore.freshSnow48h === null && noBefore.tempTop.min === -9, `${noBefore.freshSnow48h}`);

// --- merge keeps the earlier hours ------------------------------------------------------------------
const old = series.slice(0, 40);
const fresh = series.slice(30).map((h) => ({ ...h, wind: 99 }));
const m = mergeHours(old, fresh, day0 + 72 * HOUR);
check('merge: new wins, old kept, sorted', m.length === 72 && m[0].wind === 20 && m[35].wind === 99 && m.every((h, i) => i === 0 || m[i - 1].t < h.t), `${m.length} hours`);
const pruned = mergeHours(series, [], day0 + 30 * 24 * HOUR, 14);
check('merge: old hours pruned', pruned.length === 0, `${pruned.length} left`);

// --- tomorrow (9–16 local, TZ Europe/Rome) ----------------------------------------------------------
const now = Date.parse('2026-12-10T17:00:00Z');
const tom: Hour[] = [];
for (let t = Date.parse('2026-12-10T00:00:00Z'); t < Date.parse('2026-12-13T00:00:00Z'); t += HOUR)
  tom.push({ t, t0: -8 + LAPSE * 2500, wind: 15, precip: 0, sym: 'clearsky_day', cloud: 10, fog: 30, uv: 2 });
const tm = summarizeTomorrow(tom, 2500, 1240, now)!;
check('tomorrow date + numbers', tm.date === '2026-12-11' && tm.w.tempTop.avg === -8 && tm.w.sky === 'Zonnig' && tm.fog === 30 && tm.cloud === 10, `${tm.date} ${tm.w.tempTop.avg}° ${tm.w.sky} fog ${tm.fog}`);
check('tomorrow without hours → null', summarizeTomorrow([], 2500, 1240, now) === null, 'null');

// --- refresh: throttle, headers, failure --------------------------------------------------------------
(async () => {
  const mem = new Map<string, string>();
  const cache = { get: (k: string) => mem.get(k) ?? null, set: (k: string, v: string) => void mem.set(k, v) };
  const calls: { url: string; ua: string }[] = [];
  let fail = false;
  (globalThis as unknown as { fetch: unknown }).fetch = async (url: string, init?: { headers?: Record<string, string> }) => {
    calls.push({ url, ua: init?.headers?.['User-Agent'] ?? '' });
    if (fail) return { ok: false, status: 503, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => ans };
  };
  const t = Date.parse('2026-12-15T06:30:00Z');
  const a = await refreshHours(46.5412, 11.6389, cache, t);
  const b = await refreshHours(46.55, 11.63, cache, t + 10 * 60000); // same cell, 10 min later
  check('refresh: fetched once (30 min throttle)', calls.length === 1 && a.length === 2 && b.length === 2, `${calls.length} call(s)`);
  check('request: UA + 4 decimals + complete', /MET|SkiTracker/.test(calls[0].ua) && /locationforecast\/2\.0\/complete\?lat=46\.5412&lon=11\.6389/.test(calls[0].url), `${calls[0].ua} | ${calls[0].url.slice(0, 90)}`);
  fail = true;
  const c = await refreshHours(46.54, 11.64, cache, t + 40 * 60000);
  check('refresh: failure keeps stored hours', calls.length === 2 && c.length === 2, `${c.length} hours`);
  captureWeather(46.54, 11.64, cache, t + 41 * 60000);
  await new Promise((r) => setTimeout(r, 20));
  check('failed fetch is not retried at every GPS batch', calls.length === 2, `${calls.length} calls`);
  fail = false;
  captureWeather(46.54, 11.64, cache, t + 46 * 60000);
  await new Promise((r) => setTimeout(r, 20));
  check('retry after 5 min', calls.length === 3, `${calls.length} calls`);
  console.log(ok ? 'PASS' : 'FAIL');
  process.exit(ok ? 0 : 1);
})();
