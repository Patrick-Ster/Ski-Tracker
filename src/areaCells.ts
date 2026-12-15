// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// The pre-built piste/lift data (a GitHub release, built monthly from OpenStreetMap by .github/workflows/areas.yml)
// is split into cells of 0.5° x 0.5° (≈ 55 x 38 km). Pure helpers shared by the app and the build script.
// Data © OpenStreetMap contributors, ODbL 1.0.
import { mergeAreas } from './route';
import type { OsmArea } from './pistes';

export const CELL = 0.5;
export const RELEASE_BASE = 'https://github.com/Patrick-Ster/Ski-Tracker/releases/download/areas/';
export type Bbox = [number, number, number, number]; // s, w, n, e

/** "c_<lat*2>_<lon*2>" of the cell with its south-west corner at (lat, lon), e.g. c_93_23 for 46.5N 11.5E. Negative ok (c_-5_-3). */
export const cellId = (iLat: number, iLon: number) => `c_${iLat}_${iLon}`;
export const cellIndexOf = (lat: number, lon: number): [number, number] => [Math.floor(lat / CELL), Math.floor(lon / CELL)];
export const cellBbox = (id: string): Bbox => {
  const [, a, b] = id.split('_');
  const iLat = Number(a);
  const iLon = Number(b);
  return [iLat * CELL, iLon * CELL, (iLat + 1) * CELL, (iLon + 1) * CELL];
};

/** Ids of the cells a bbox touches. */
export function cellsFor(b: Bbox): string[] {
  const [s0, w0] = cellIndexOf(b[0], b[1]);
  // a box that ends exactly on a cell edge does not touch the next cell
  const n0 = Math.ceil(b[2] / CELL) - 1;
  const e0 = Math.ceil(b[3] / CELL) - 1;
  const out: string[] = [];
  for (let i = s0; i <= Math.max(s0, n0); i++) for (let j = w0; j <= Math.max(w0, e0); j++) out.push(cellId(i, j));
  return out;
}

/** coverage = the region the release was built for (s, w, n, e); outside it the app must use Overpass, not trust "no cell = no pistes". */
export type AreaIndex = { v: 1; generated: string; cells: string[]; coverage?: Bbox };

export const inCoverage = (b: Bbox, cov: Bbox | undefined): boolean => !!cov && b[0] >= cov[0] && b[1] >= cov[1] && b[2] <= cov[2] && b[3] <= cov[3];

/** Merges the stored cells of a box into one area (duplicates at the cell edges are removed). */
export function mergeCells(parts: OsmArea[]): OsmArea {
  const a = mergeAreas(parts);
  const st = new Map<string, NonNullable<OsmArea['stations']>[number]>();
  for (const p of parts) for (const s of p.stations ?? []) st.set(`${s.lat}|${s.lon}`, s);
  return { ...a, stations: [...st.values()] };
}
