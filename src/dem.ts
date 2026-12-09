// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Terrain model tiles on the phone: downloaded once per ski area (~130 KB per 6×6 km tile), kept in the
// app's documents folder, decoded lazily and handed to the analysis as the ground truth for height.
import { Directory, File, Paths } from 'expo-file-system';
import { DEM_ZOOM, sampleHeight, terrariumHeights, tileKey, tilesFor, type TileKey } from './demCore';
import { setTerrain } from './analysis';

const URL = (z: number, x: number, y: number) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
const mem = new Map<TileKey, Float32Array | null>(); // null = not on the phone (checked)
const MAX_MEM = 64; // ~16 MB of decoded tiles at most

function dir(): Directory {
  const d = new Directory(Paths.document, 'dem');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}
const fileOf = (k: TileKey) => new File(dir(), `${k.replace(/\//g, '_')}.png`);

function load(k: TileKey): Float32Array | null {
  if (mem.has(k)) return mem.get(k)!;
  let h: Float32Array | null = null;
  try {
    const f = fileOf(k);
    if (f.exists) h = terrariumHeights(f.bytesSync());
  } catch {
    h = null;
  }
  if (mem.size >= MAX_MEM) mem.delete(mem.keys().next().value!);
  mem.set(k, h);
  return h;
}

/** Terrain height above sea level, or null when the tile is not downloaded. */
export function terrainHeight(lat: number, lon: number): number | null {
  return sampleHeight(load, lat, lon);
}

/** Makes sure the tiles for a box [s, w, n, e] are on the phone. Returns how many were downloaded;
 *  throws when some could not be fetched (offline), so callers can try again later. */
export async function ensureTerrain(b: [number, number, number, number]): Promise<number> {
  let got = 0;
  let failed = 0;
  for (const t of tilesFor(b, DEM_ZOOM)) {
    const k = tileKey(t.z, t.x, t.y);
    const f = fileOf(k);
    if (f.exists) continue;
    try {
      const r = await fetch(URL(t.z, t.x, t.y));
      if (!r.ok) {
        failed++;
        continue;
      }
      const bytes = new Uint8Array(await r.arrayBuffer());
      terrariumHeights(bytes); // only keep tiles that decode
      f.create({ overwrite: true });
      await f.write(bytes);
      mem.delete(k);
      got++;
    } catch {
      failed++;
    }
  }
  if (failed) throw new Error(`${failed} hoogtetegels niet geladen`);
  return got;
}

/** Around a point (km radius); used when tracking starts and when a ski area is downloaded. */
export function ensureTerrainAround(lat: number, lon: number, km = 6): Promise<number> {
  const dLat = km / 111.32;
  const dLon = km / (111.32 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  return ensureTerrain([lat - dLat, lon - dLon, lat + dLat, lon + dLon]);
}

/** Space used by terrain tiles (bytes) and their count. */
export function terrainUsage(): { tiles: number; bytes: number } {
  let tiles = 0;
  let bytes = 0;
  for (const e of dir().list()) if (e instanceof File) { tiles++; bytes += e.size ?? 0; }
  return { tiles, bytes };
}

setTerrain(terrainHeight);
