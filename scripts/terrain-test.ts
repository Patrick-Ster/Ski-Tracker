// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Terrain model (DEM): PNG decoding (all 5 row filters), Terrarium heights, bilinear sampling, and the
// height correction of a ski day whose GPS height is 25-40 m too low and noisy (no barometer).
// Run: npx tsx scripts/terrain-test.ts
import { zlibSync } from 'fflate';
import { analyse, setTerrain, setStationHeights, haversine, Point } from '../src/analysis';
import { parseEle, parseStations } from '../src/pistes';
import { decodePng, sampleHeight, terrariumHeights, tileKey, tileXY, TILE, DEM_ZOOM, tilesFor } from '../src/demCore';
import { geoidHeight } from '../src/geoid';

let ok = true;
const check = (name: string, cond: boolean, info: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}: ${info}`);
  if (!cond) ok = false;
};
let seed = 7;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(2 * Math.PI * rand());

// --- PNG encoder for the test (RGB, filter type cycles 0..4 per row) ---------------------------------
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (b: Uint8Array) => {
  let c = 0xffffffff;
  for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type: string, body: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + body.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, body.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(body, 8);
  dv.setUint32(8 + body.length, crc(out.subarray(4, 8 + body.length)));
  return out;
}
function encodePng(w: number, h: number, rgb: Uint8Array): Uint8Array {
  const stride = w * 3;
  const raw = new Uint8Array(h * (stride + 1));
  for (let y = 0; y < h; y++) {
    const f = y % 5;
    raw[y * (stride + 1)] = f;
    for (let i = 0; i < stride; i++) {
      const x = rgb[y * stride + i];
      const a = i >= 3 ? rgb[y * stride + i - 3] : 0;
      const b = y > 0 ? rgb[(y - 1) * stride + i] : 0;
      const c = y > 0 && i >= 3 ? rgb[(y - 1) * stride + i - 3] : 0;
      let pred = 0;
      if (f === 1) pred = a;
      else if (f === 2) pred = b;
      else if (f === 3) pred = (a + b) >> 1;
      else if (f === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      raw[y * (stride + 1) + 1 + i] = (x - pred) & 255;
    }
  }
  const ihdr = new Uint8Array(13);
  new DataView(ihdr.buffer).setUint32(0, w);
  new DataView(ihdr.buffer).setUint32(4, h);
  ihdr[8] = 8; ihdr[9] = 2;
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlibSync(raw)), chunk('IEND', new Uint8Array())];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

// --- a smooth synthetic mountain, as Terrarium tiles --------------------------------------------------
const LAT = 46.54, LON = 11.61;
const ground = (lat: number, lon: number) => 1400 + ((lat - LAT) / 0.012) * 1000 + Math.sin((lon - LON) * 900) * 15;
function tileFor(z: number, x: number, y: number): Uint8Array {
  const rgb = new Uint8Array(TILE * TILE * 3);
  const n = 2 ** z;
  for (let py = 0; py < TILE; py++)
    for (let px = 0; px < TILE; px++) {
      const lon = ((x + (px + 0.5) / TILE) / n) * 360 - 180;
      const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + (py + 0.5) / TILE)) / n))) * 180) / Math.PI;
      const v = ground(lat, lon) + 32768;
      const i = (py * TILE + px) * 3;
      rgb[i] = Math.floor(v / 256); rgb[i + 1] = Math.floor(v) % 256; rgb[i + 2] = Math.floor((v % 1) * 256);
    }
  return encodePng(TILE, TILE, rgb);
}

// decoder round trip
const small = new Uint8Array(7 * 6 * 3).map(() => Math.floor(rand() * 256));
const dec = decodePng(encodePng(7, 6, small));
let same = true;
for (let i = 0; i < 42; i++) for (let c = 0; c < 3; c++) if (dec.data[i * 4 + c] !== small[i * 3 + c]) same = false;
check('PNG decode, filters 0-4', same && dec.w === 7 && dec.h === 6, `${dec.w}×${dec.h}, exact: ${same}`);

const store = new Map<string, Float32Array>();
for (const t of tilesFor([LAT - 0.01, LON - 0.02, LAT + 0.03, LON + 0.02])) store.set(tileKey(t.z, t.x, t.y), terrariumHeights(tileFor(t.z, t.x, t.y)));
check('Tiles for area', store.size >= 1 && store.size <= 6, `${store.size} tiles at z${DEM_ZOOM}`);
const get = (k: string) => store.get(k);
let maxErr = 0;
for (let i = 0; i < 200; i++) {
  const la = LAT + rand() * 0.012, lo = LON + (rand() - 0.5) * 0.02;
  maxErr = Math.max(maxErr, Math.abs((sampleHeight(get, la, lo) ?? 0) - ground(la, lo)));
}
check('Bilinear sample', maxErr < 1.5, `max error ${maxErr.toFixed(2)} m`);
const far = tileXY(LAT + 1, LON);
check('Missing tile → null', sampleHeight(get, LAT + 1, LON) == null, `tile ${Math.floor(far.x)}/${Math.floor(far.y)} not loaded`);

// --- a ski day: GPS too low by 40 m, drifting to 25 m, ±8 m noise ------------------------------------
const N = geoidHeight(LAT, LON);
const truth: number[] = [];
function day(): Point[] {
  seed = 7;
  truth.length = 0;
  const out: Point[] = [];
  let t = 0;
  const push = (lat: number, lon: number, h: number, spd: number) => {
    truth.push(h);
    const bias = -40 + (t / 3.6e6) * 5;
    out.push({ t, lat: lat + gauss() * 0.00003, lon: lon + gauss() * 0.00004, alt: h + N + bias + gauss() * 8, acc: 6, spd });
    t += 2000;
  };
  for (let c = 0; c < 3; c++) {
    const lonL = LON - 0.004, lonR = LON + 0.004;
    for (let i = 0; i < 120; i++) push(LAT, lonL, ground(LAT, lonL), 0); // queue at the bottom station
    for (let i = 0; i <= 400; i++) {
      const lat = LAT + (0.012 * i) / 400;
      push(lat, lonL, ground(lat, lonL) + 25 * Math.sin((Math.PI * i) / 400), 4); // chair: up to 25 m above the snow
    }
    for (let i = 0; i < 60; i++) push(LAT + 0.012, lonL, ground(LAT + 0.012, lonL), 0); // top station
    for (let i = 0; i <= 300; i++) {
      const f = i / 300;
      const lat = LAT + 0.012 * (1 - f), lon = lonL + (lonR - lonL) * Math.sin(Math.PI * f) * 0.5;
      push(lat, lon, ground(lat, lon), 13);
    }
  }
  return out;
}

setTerrain(null);
const plain = analyse(day());
setTerrain((la, lo) => sampleHeight(get, la, lo));
const fixed = analyse(day());
setTerrain(null);
const s0 = plain.stats, s1 = fixed.stats;
const top = Math.max(...truth), bottom = Math.min(...truth);
console.log(`     GPS only : top ${s0.maxAlt?.toFixed(0)}  bottom ${s0.minAlt?.toFixed(0)}  descent ${s0.descent.toFixed(0)}  runs ${s0.runs} lifts ${s0.lifts}`);
console.log(`     terrain  : top ${s1.maxAlt?.toFixed(0)}  bottom ${s1.minAlt?.toFixed(0)}  descent ${s1.descent.toFixed(0)}  runs ${s1.runs} lifts ${s1.lifts}`);
check('Terrain flag', s1.terrain === true && !s0.terrain, `${s1.terrain}`);
check('Top altitude', Math.abs((s1.maxAlt ?? 0) - top) < 8, `${s1.maxAlt?.toFixed(0)} m (true ${top.toFixed(0)}, GPS only ${s0.maxAlt?.toFixed(0)})`);
check('Bottom altitude', Math.abs((s1.minAlt ?? 0) - bottom) < 8, `${s1.minAlt?.toFixed(0)} m (true ${bottom.toFixed(0)}, GPS only ${s0.minAlt?.toFixed(0)})`);
const want = 3 * (ground(LAT + 0.012, LON - 0.004) - ground(LAT, LON + 0.004 - 0.008));
check('Descent', Math.abs(s1.descent - want) / want < 0.03, `${s1.descent.toFixed(0)} m (true ${want.toFixed(0)})`);
check('Runs and lifts', s1.runs === 3 && s1.lifts === 3, `${s1.runs} runs, ${s1.lifts} lifts`);
// standing in the queue: height = the snow, no noise
const q = fixed.points.map((p, i) => ({ p, a: fixed.alt[i] })).filter((x) => x.p.t < 200000);
const qErr = Math.max(...q.map((x) => Math.abs(x.a - ground(LAT, LON - 0.004))));
check('Queue height steady', qErr < 4, `max ${qErr.toFixed(1)} m from the snow`);
// on the chair: follow GPS shape, end on the stations, never 40 m low
const lift = fixed.segments.find((s) => s.kind === 'lift')!;
const lErr = [] as number[];
for (let i = lift.start; i <= lift.end; i++) {
  const k = fixed.points[i].t / 2000;
  lErr.push(fixed.alt[i] - truth[k]);
}
const mean = lErr.reduce((n, x) => n + x, 0) / lErr.length;
check('Lift heights', Math.abs(mean) < 6, `mean error ${mean.toFixed(1)} m on the chair (GPS only was ~-40)`);
// official station heights (OSM ele) pin the lift ends: top station 12 m above the terrain model there
const topSt = { lat: LAT + 0.012, lon: LON - 0.004, ele: ground(LAT + 0.012, LON - 0.004) + 12 };
setTerrain((la, lo) => sampleHeight(get, la, lo));
setStationHeights((la, lo) => (haversine({ lat: la, lon: lo }, topSt) < 100 ? topSt.ele : null));
const pinned = analyse(day());
setStationHeights(null);
const pl = pinned.segments.find((x) => x.kind === 'lift')!;
const topErr = pinned.alt[pl.end] - topSt.ele;
check('Lift pinned to station ele', Math.abs(topErr) < 6, `top of ride ${pinned.alt[pl.end].toFixed(0)} m, station ${topSt.ele.toFixed(0)} m`);
check('parseEle', parseEle('2015') === 2015 && parseEle('2.015') === 2015 && parseEle('2015 m') === 2015 && parseEle('1857,5') === 1857.5 && parseEle('abc') === null, '2015 / 2.015 / 2015 m / 1857,5 / abc');
const sts = parseStations([
  { type: 'node', id: 1, lat: 46.55, lon: 11.6, tags: { aerialway: 'station', ele: '2015', name: 'Panorama' } },
  { type: 'way', id: 2, tags: { aerialway: 'station', ele: '1815' }, geometry: [{ lat: 46.54, lon: 11.61 }, { lat: 46.5402, lon: 11.6102 }] },
  { type: 'node', id: 3, lat: 46.5, lon: 11.6, tags: { aerialway: 'station' } },
] as never);
check('parseStations', sts.length === 2 && sts[0].ele === 2015 && Math.abs(sts[1].lat - 46.5401) < 1e-6, `${sts.length} stations, ${sts.map((x) => `${x.name} ${x.ele}`).join(', ')}`);
// too little terrain data (outside the tiles) → plain GPS, no crash
setTerrain(() => null);
check('No tiles → GPS', analyse(day()).stats.terrain === false, 'falls back');
setTerrain(null);
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
