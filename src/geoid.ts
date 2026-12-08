// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Android GPS altitude is height above the WGS84 ellipsoid. Heights on maps and resort signs are
// above sea level (geoid). The difference in the Alps is ~47-53 m. geoidHeight() gives that offset.
import { GEOID_B64, GEOID_COLS, GEOID_ROWS } from './geoidGrid';

let grid: Int16Array | null = null;

function load(): Int16Array {
  if (grid) return grid;
  const bin = atob(GEOID_B64);
  const g = new Int16Array(GEOID_ROWS * GEOID_COLS);
  for (let i = 0; i < g.length; i++) {
    const v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8);
    g[i] = v >= 0x8000 ? v - 0x10000 : v;
  }
  grid = g;
  return g;
}

/** EGM96 geoid height in metres (sea level above the ellipsoid) at this place. */
export function geoidHeight(lat: number, lon: number): number {
  const g = load();
  const y = Math.min(GEOID_ROWS - 1.000001, Math.max(0, lat + 90));
  const x = Math.min(GEOID_COLS - 1.000001, (((lon + 180) % 360) + 360) % 360);
  const y0 = Math.floor(y);
  const x0 = Math.floor(x);
  const fy = y - y0;
  const fx = x - x0;
  const v = (r: number, c: number) => g[r * GEOID_COLS + c] / 10;
  return (
    v(y0, x0) * (1 - fx) * (1 - fy) + v(y0, x0 + 1) * fx * (1 - fy) + v(y0 + 1, x0) * (1 - fx) * fy + v(y0 + 1, x0 + 1) * fx * fy
  );
}
