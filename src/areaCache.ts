// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Pre-built piste/lift data from the GitHub release "areas" (see areas-build and .github/workflows/areas.yml).
// Tried before the public Overpass servers: faster, works for all of Europe and does not load Overpass.
// Data © OpenStreetMap contributors, ODbL 1.0.
import { gunzipSync } from 'fflate';
import { getSetting, setSetting } from './db';
import { AreaIndex, Bbox, cellsFor, inCoverage, mergeCells, RELEASE_BASE } from './areaCells';
import type { OsmArea } from './pistes';

const UA = 'SkiTracker/1.0 (+https://github.com/Patrick-Ster/Ski-Tracker)';
type Index = AreaIndex & { unknown?: string[] };

async function get(url: string): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 60_000);
  try {
    return await fetch(url, { headers: { 'User-Agent': UA }, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** The list of cells with data; kept on the phone, refreshed at most once a day. Null when it cannot be had. */
export async function loadIndex(now = Date.now()): Promise<Index | null> {
  const old = getSetting('areaIndex');
  const at = Number(getSetting('areaIndexAt') ?? 0);
  let have: Index | null = null;
  try {
    have = old ? (JSON.parse(old) as Index) : null;
  } catch {
    have = null;
  }
  if (have && now - at < 24 * 3600000) return have;
  try {
    const res = await get(`${RELEASE_BASE}index.json`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const idx = (await res.json()) as Index;
    if (idx?.v !== 1 || !Array.isArray(idx.cells)) throw new Error('unexpected index');
    setSetting('areaIndex', JSON.stringify(idx));
    setSetting('areaIndexAt', String(now));
    return idx;
  } catch {
    return have; // offline or release missing: an old index is still right for most places
  }
}

/**
 * Area for a box from the pre-built cells.
 *  - an OsmArea (maybe without pistes: the cells are known to be empty)
 *  - null when the cache cannot answer (no index, cell failed to build or to download): use Overpass instead
 */
export async function cachedAreaFromRelease(b: Bbox): Promise<OsmArea | null> {
  const idx = await loadIndex();
  if (!idx || !inCoverage(b, idx.coverage)) return null; // not built for this region: Overpass
  const want = cellsFor(b);
  if (want.some((c) => idx.unknown?.includes(c))) return null;
  const parts: OsmArea[] = [];
  for (const c of want) {
    if (!idx.cells.includes(c)) continue; // no pistes or lifts in this cell
    try {
      const res = await get(`${RELEASE_BASE}${c}.json.gz`);
      if (!res.ok) return null;
      const bytes = new Uint8Array(await res.arrayBuffer());
      parts.push(JSON.parse(new TextDecoder().decode(gunzipSync(bytes))) as OsmArea);
    } catch {
      return null;
    }
  }
  return parts.length ? mergeCells(parts) : { pistes: [], lifts: [], huts: [], stations: [] };
}
