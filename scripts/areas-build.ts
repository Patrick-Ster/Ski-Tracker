// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Builds the pre-made piste/lift data per 0.5° cell from OpenStreetMap (Overpass). Used by .github/workflows/areas.yml.
//   npx tsx scripts/areas-build.ts index <out.json>              which cells hold pistes/lifts in Europe
//   npx tsx scripts/areas-build.ts shard <cells.json> <i> <n> <outdir>   build the cells with position % n == i (gzip)
// Data © OpenStreetMap contributors, ODbL 1.0. Polite use: one request at a time, a pause between requests.
/// <reference types="node" />
import { gzipSync } from 'fflate';
import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import { cellBbox, cellIndexOf, cellId } from '../src/areaCells';
import { LIFT_TYPES, overpassQuery, parseOverpass } from '../src/pistes';

const UA = 'SkiTracker-areabuild/1.0 (+https://github.com/Patrick-Ster/Ski-Tracker)';
const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function overpass(q: string, tries = 6): Promise<{ elements?: unknown[] }> {
  let last = '';
  for (let k = 0; k < tries; k++) {
    const url = ENDPOINTS[k % ENDPOINTS.length];
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA }, body: `data=${encodeURIComponent(q)}` });
      const text = await res.text();
      if (res.ok) {
        try {
          return JSON.parse(text) as { elements?: unknown[] };
        } catch {
          last = `${url.split('/')[2]} not JSON: ${text.replace(/\s+/g, ' ').slice(0, 200)}`;
          console.log(last);
          await sleep(20_000);
          continue;
        }
      }
      last = `${url.split('/')[2]} HTTP ${res.status}`;
      if (res.status === 429 || res.status >= 500) await sleep(30_000 * (k + 1));
    } catch (e) {
      last = `${url.split('/')[2]} ${(e as Error).message}`;
      await sleep(15_000);
    }
  }
  throw new Error(`Overpass failed: ${last}`);
}

/** Centre of every piste/lift of Europe, in four blocks so no single query is huge. */
export function indexQuery(s: number, w: number, n: number, e: number): string {
  const bb = `${s},${w},${n},${e}`;
  const lifts = [...LIFT_TYPES].join('|');
  return `[out:json][timeout:180];(way["piste:type"="downhill"](${bb});relation["piste:type"="downhill"](${bb});way["aerialway"~"^(${lifts})$"](${bb}););out center qt;`;
}

type Center = { center?: { lat: number; lon: number }; lat?: number; lon?: number };
/** Cell ids that have at least one element. */
export function occupiedCells(els: Center[]): string[] {
  const set = new Set<string>();
  for (const el of els) {
    const lat = el.center?.lat ?? el.lat;
    const lon = el.center?.lon ?? el.lon;
    if (lat == null || lon == null) continue;
    const [i, j] = cellIndexOf(lat, lon);
    set.add(cellId(i, j));
  }
  return [...set].sort();
}

export type Region = { name: string; cover: [number, number, number, number]; step: [number, number] };
/** Alps first (Overpass is shaky for Europe-wide runs); coverage is aligned to 0.5° cells. */
export const REGIONS: Record<string, Region> = {
  alps: { name: 'alps', cover: [43.5, 5.5, 48.5, 17.5], step: [2.5, 3] },
  europe: { name: 'europe', cover: [34.5, -25, 72, 45], step: [5, 10] },
};

/** The region cut into query tiles. */
export function blocks(r: Region = REGIONS.alps): [number, number, number, number][] {
  const [s0, w0, n0, e0] = r.cover;
  const out: [number, number, number, number][] = [];
  for (let s = s0; s < n0; s += r.step[0]) for (let w = w0; w < e0; w += r.step[1]) out.push([s, w, Math.min(n0, s + r.step[0]), Math.min(e0, w + r.step[1])]);
  return out;
}

async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  if (cmd === 'index') {
    const region = REGIONS[process.env.REGION ?? 'alps'];
    if (!region) throw new Error(`unknown REGION ${process.env.REGION}`);
    const cells = new Set<string>();
    // a tile that fails is split in four (up to two levels) before we give up
    const tile = async (b: [number, number, number, number], depth: number): Promise<void> => {
      try {
        const r = await overpass(indexQuery(...b), depth === 0 ? 3 : 4);
        for (const c of occupiedCells((r.elements ?? []) as Center[])) cells.add(c);
        console.log(`tile ${b.join(',')}: ${r.elements?.length ?? 0} elements, ${cells.size} cells so far`);
      } catch (e) {
        if (depth >= 2) throw e;
        console.log(`tile ${b.join(',')} failed (${(e as Error).message}); splitting`);
        const [s0, w0, n0, e0] = b;
        const ms = (s0 + n0) / 2;
        const mw = (w0 + e0) / 2;
        for (const q of [[s0, w0, ms, mw], [s0, mw, ms, e0], [ms, w0, n0, mw], [ms, mw, n0, e0]] as [number, number, number, number][]) await tile(q, depth + 1);
      }
      await sleep(12_000);
    };
    for (const b of blocks(region)) await tile(b, 0);
    writeFileSync(args[0], JSON.stringify({ coverage: region.cover, cells: [...cells].sort() }));
  } else if (cmd === 'shard') {
    const cells = (JSON.parse(readFileSync(args[0], 'utf8')) as { cells: string[] }).cells;
    const i = Number(args[1]);
    const n = Number(args[2]);
    const dir = args[3];
    mkdirSync(dir, { recursive: true });
    const mine = cells.filter((_, k) => k % n === i);
    const failed: string[] = [];
    for (const id of mine) {
      try {
        const area = parseOverpass((await overpass(overpassQuery(cellBbox(id)))) as Parameters<typeof parseOverpass>[0]);
        if (area.pistes.length + area.lifts.length === 0) {
          console.log(`${id}: empty`);
        } else {
          writeFileSync(`${dir}/${id}.json.gz`, gzipSync(new TextEncoder().encode(JSON.stringify(area)), { level: 9 }));
          console.log(`${id}: ${area.pistes.length} pistes, ${area.lifts.length} lifts`);
        }
      } catch (e) {
        console.log(`${id}: FAILED ${(e as Error).message}`);
        failed.push(id);
      }
      await sleep(8_000);
    }
    if (failed.length) writeFileSync(`${dir}/failed-${i}.txt`, failed.join('\n'));
  } else throw new Error('usage: index <out> | shard <cells> <i> <n> <dir>');
}

if (process.argv[1]?.endsWith('areas-build.ts')) main().catch((e) => { console.error(e); process.exit(1); });
