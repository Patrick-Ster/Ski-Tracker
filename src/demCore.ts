// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Terrain height (DEM) from Terrarium PNG tiles: pure part (tile maths, PNG decoding, sampling).
// Tiles: https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png  (no key; height = R*256 + G + B/256 - 32768, metres above sea level)
import { unzlibSync } from 'fflate';

export const DEM_ZOOM = 12; // ~26 m per pixel in the Alps, about the resolution of the source data
export const TILE = 256;

export type TileKey = string; // "z/x/y"
export const tileKey = (z: number, x: number, y: number): TileKey => `${z}/${x}/${y}`;

/** Fractional tile coordinates of a point. */
export function tileXY(lat: number, lon: number, z = DEM_ZOOM): { x: number; y: number } {
  const n = 2 ** z;
  const r = (lat * Math.PI) / 180;
  return { x: ((lon + 180) / 360) * n, y: ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n };
}

/** Tiles covering a box [s, w, n, e]. */
export function tilesFor(b: [number, number, number, number], z = DEM_ZOOM): { z: number; x: number; y: number }[] {
  const a = tileXY(b[2], b[1], z);
  const c = tileXY(b[0], b[3], z);
  const out: { z: number; x: number; y: number }[] = [];
  for (let x = Math.floor(a.x); x <= Math.floor(c.x); x++) for (let y = Math.floor(a.y); y <= Math.floor(c.y); y++) out.push({ z, x, y });
  return out;
}

/** Minimal PNG decoder: 8-bit greyscale/RGB/RGBA, non-interlaced (what tile servers send). Returns RGBA. */
export function decodePng(buf: Uint8Array): { w: number; h: number; data: Uint8Array } {
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < 8; i++) if (buf[i] !== sig[i]) throw new Error('not a PNG');
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let p = 8, w = 0, h = 0, depth = 0, ctype = 0, interlace = 0;
  const idat: Uint8Array[] = [];
  let palette: Uint8Array | null = null;
  while (p < buf.length) {
    const len = dv.getUint32(p);
    const type = String.fromCharCode(buf[p + 4], buf[p + 5], buf[p + 6], buf[p + 7]);
    const body = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') {
      w = dv.getUint32(p + 8); h = dv.getUint32(p + 12);
      depth = body[8]; ctype = body[9]; interlace = body[12];
    } else if (type === 'PLTE') palette = body;
    else if (type === 'IDAT') idat.push(body);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  if (depth !== 8 || interlace !== 0) throw new Error('unsupported PNG');
  const ch = ctype === 0 ? 1 : ctype === 2 ? 3 : ctype === 3 ? 1 : ctype === 4 ? 2 : ctype === 6 ? 4 : 0;
  if (!ch) throw new Error('unsupported PNG colour type');
  let total = 0;
  for (const c of idat) total += c.length;
  const z = new Uint8Array(total);
  let o = 0;
  for (const c of idat) { z.set(c, o); o += c.length; }
  const raw = unzlibSync(z);
  const stride = w * ch;
  const px = new Uint8Array(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const dst = y * stride;
    for (let i = 0; i < stride; i++) {
      const x = raw[src + i];
      const a = i >= ch ? px[dst + i - ch] : 0;
      const b = y > 0 ? px[dst - stride + i] : 0;
      const c = y > 0 && i >= ch ? px[dst - stride + i - ch] : 0;
      let v: number;
      if (f === 0) v = x;
      else if (f === 1) v = x + a;
      else if (f === 2) v = x + b;
      else if (f === 3) v = x + ((a + b) >> 1);
      else {
        const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c);
        v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      }
      px[dst + i] = v & 255;
    }
  }
  const data = new Uint8Array(w * h * 4);
  for (let i = 0, j = 0; i < w * h; i++, j += ch) {
    if (ctype === 3 && palette) { const k = px[j] * 3; data[i * 4] = palette[k]; data[i * 4 + 1] = palette[k + 1]; data[i * 4 + 2] = palette[k + 2]; }
    else if (ch <= 2) { data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = px[j]; }
    else { data[i * 4] = px[j]; data[i * 4 + 1] = px[j + 1]; data[i * 4 + 2] = px[j + 2]; }
    data[i * 4 + 3] = 255;
  }
  return { w, h, data };
}

/** Terrarium tile PNG → heights in metres (row-major, 256×256). */
export function terrariumHeights(png: Uint8Array): Float32Array {
  const { w, h, data } = decodePng(png);
  if (w !== TILE || h !== TILE) throw new Error('unexpected tile size');
  const out = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = data[i * 4] * 256 + data[i * 4 + 1] + data[i * 4 + 2] / 256 - 32768;
  return out;
}

export type TileStore = (key: TileKey) => Float32Array | null | undefined;

/** Bilinear terrain height at a point, or null when a needed tile is missing. Pixel centres at +0.5. */
export function sampleHeight(get: TileStore, lat: number, lon: number, z = DEM_ZOOM): number | null {
  const t = tileXY(lat, lon, z);
  const gx = t.x * TILE - 0.5;
  const gy = t.y * TILE - 0.5;
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = gx - x0, fy = gy - y0;
  const v = (px: number, py: number): number | null => {
    const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
    const tile = get(tileKey(z, tx, ty));
    if (!tile) return null;
    return tile[(py - ty * TILE) * TILE + (px - tx * TILE)];
  };
  const a = v(x0, y0), b = v(x0 + 1, y0), c = v(x0, y0 + 1), d = v(x0 + 1, y0 + 1);
  if (a == null || b == null || c == null || d == null) return null;
  return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy;
}
