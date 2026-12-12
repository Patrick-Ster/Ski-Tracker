// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Base images for an AI-drawn trail map: a clean top-down line map and a relief (hillshade) of a ski area,
// plus the geometry to put the finished drawing back on the map. Pure (no React Native), tested in Node.
// Everything is in Web Mercator, so a Leaflet image overlay lines up with the exported pictures.
import { zlibSync } from 'fflate';
import type { Difficulty, OsmArea } from './pistes';

export type Bounds = [number, number, number, number]; // south, west, north, east (degrees)
export type Frame = { bounds: Bounds; w: number; h: number };
export type Adjust = { dx: number; dy: number; sc: number; op: number }; // shift in % of width/height, scale, opacity

const D2R = Math.PI / 180;
export const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * D2R) / 2));
const unMercY = (y: number) => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / D2R;

/** Bounds of all pistes, lifts and huts of an area, or null when it is empty. */
export function areaBounds(area: OsmArea): Bounds | null {
  let s = 90, w = 180, n = -90, e = -180;
  const add = (lat: number, lon: number) => {
    if (lat < s) s = lat;
    if (lat > n) n = lat;
    if (lon < w) w = lon;
    if (lon > e) e = lon;
  };
  for (const p of area.pistes) for (const l of p.lines) for (const [a, o] of l) add(a, o);
  for (const l of area.lifts) for (const g of l.lines) for (const [a, o] of g) add(a, o);
  return n < s ? null : [s, w, n, e];
}

/**
 * Picture size and exact bounds for an export: the long side is `longSide` px, both sides are a multiple of 64
 * (what image models like) and the bounds are widened a little (pad) and to the picture's aspect ratio.
 */
export function frameFor(b: Bounds, longSide = 1536, pad = 0.06): Frame {
  let x0 = b[1] * D2R, x1 = b[3] * D2R, y0 = mercY(b[0]), y1 = mercY(b[2]);
  const px = (x1 - x0) * pad + 1e-4, py = (y1 - y0) * pad + 1e-4;
  x0 -= px; x1 += px; y0 -= py; y1 += py;
  let dx = x1 - x0, dy = y1 - y0;
  const snap = (v: number) => Math.max(64, Math.round(v / 64) * 64);
  let w: number, h: number;
  if (dx >= dy) {
    w = longSide;
    h = snap((longSide * dy) / dx);
  } else {
    h = longSide;
    w = snap((longSide * dx) / dy);
  }
  // widen the smaller side so the picture's aspect ratio matches the bounds exactly
  const aspect = w / h;
  if (dx / dy < aspect) {
    const nx = dy * aspect, c = (x0 + x1) / 2;
    x0 = c - nx / 2; x1 = c + nx / 2;
  } else {
    const ny = dx / aspect, c = (y0 + y1) / 2;
    y0 = c - ny / 2; y1 = c + ny / 2;
  }
  dx = x1 - x0; dy = y1 - y0;
  return { bounds: [unMercY(y0), x0 / D2R, unMercY(y1), x1 / D2R], w, h };
}

/** Pixel position of a coordinate in a frame. */
export function project(f: Frame, lat: number, lon: number): [number, number] {
  const [s, w, n, e] = f.bounds;
  const x0 = w * D2R, x1 = e * D2R, y0 = mercY(s), y1 = mercY(n);
  return [((lon * D2R - x0) / (x1 - x0)) * f.w, ((y1 - mercY(lat)) / (y1 - y0)) * f.h];
}

/** Bounds for the overlay after the user's nudge: shift in % of the picture, scale around the centre. */
export function adjustedBounds(b: Bounds, a: Adjust): Bounds {
  const x0 = b[1] * D2R, x1 = b[3] * D2R, y0 = mercY(b[0]), y1 = mercY(b[2]);
  const cx = (x0 + x1) / 2 + ((x1 - x0) * a.dx) / 100;
  const cy = (y0 + y1) / 2 - ((y1 - y0) * a.dy) / 100; // positive dy moves the picture down
  const hw = ((x1 - x0) / 2) * a.sc, hh = ((y1 - y0) / 2) * a.sc;
  return [unMercY(cy - hh), (cx - hw) / D2R, unMercY(cy + hh), (cx + hw) / D2R];
}

// ---------- drawing ----------
type Rgb = [number, number, number];
export const DIFF_RGB: Record<Difficulty, Rgb> = {
  novice: [34, 160, 80],
  easy: [30, 100, 230],
  intermediate: [215, 38, 46],
  advanced: [20, 20, 20],
  expert: [20, 20, 20],
  freeride: [240, 130, 20],
  extreme: [240, 130, 20],
  unknown: [140, 140, 140],
};

export class Canvas {
  readonly px: Uint8Array;
  constructor(readonly w: number, readonly h: number, bg: Rgb) {
    this.px = new Uint8Array(w * h * 3);
    for (let i = 0; i < w * h; i++) {
      this.px[i * 3] = bg[0];
      this.px[i * 3 + 1] = bg[1];
      this.px[i * 3 + 2] = bg[2];
    }
  }
  disc(cx: number, cy: number, r: number, c: Rgb): void {
    const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(this.w - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(this.h - 1, Math.ceil(cy + r));
    const r2 = r * r;
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        if (dx * dx + dy * dy <= r2) {
          const i = (y * this.w + x) * 3;
          this.px[i] = c[0]; this.px[i + 1] = c[1]; this.px[i + 2] = c[2];
        }
      }
  }
  line(ax: number, ay: number, bx: number, by: number, r: number, c: Rgb): void {
    const len = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.ceil(len / Math.max(0.5, r * 0.5)));
    for (let i = 0; i <= n; i++) this.disc(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n, r, c);
  }
  polyline(pts: [number, number][], r: number, c: Rgb): void {
    for (let i = 1; i < pts.length; i++) this.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], r, c);
  }
}

/** Clean line map: white, pistes thick in their colour (area outlines thin), lifts black with station dots, huts as squares. */
export function renderLines(area: OsmArea, f: Frame): Canvas {
  const cv = new Canvas(f.w, f.h, [255, 255, 255]);
  const k = f.w / 1536; // line widths scale with the picture
  const pr = (l: [number, number][]) => l.map(([a, o]) => project(f, a, o));
  // wide pistes first so narrow ones stay visible on top
  const order: Difficulty[] = ['unknown', 'novice', 'easy', 'intermediate', 'advanced', 'expert', 'freeride', 'extreme'];
  const sorted = [...area.pistes].sort((a, b) => order.indexOf(a.diff) - order.indexOf(b.diff));
  for (const p of sorted) {
    const c = DIFF_RGB[p.diff] ?? DIFF_RGB.unknown;
    for (const a of p.areas) cv.polyline(pr(a), 1.2 * k, [c[0] + (255 - c[0]) * 0.5, c[1] + (255 - c[1]) * 0.5, c[2] + (255 - c[2]) * 0.5].map(Math.round) as Rgb);
    for (const l of p.lines) cv.polyline(pr(l), 3.2 * k, c);
  }
  for (const l of area.lifts)
    for (const g of l.lines) {
      const q = pr(g);
      cv.polyline(q, 1.6 * k, [0, 0, 0]);
      for (const e of [q[0], q[q.length - 1]]) {
        cv.disc(e[0], e[1], 5 * k, [0, 0, 0]);
        cv.disc(e[0], e[1], 3 * k, [255, 255, 255]);
      }
    }
  for (const h of area.huts ?? []) {
    const [x, y] = project(f, h.lat, h.lon);
    cv.disc(x, y, 5 * k, [139, 90, 43]);
  }
  return cv;
}

/** Hillshade (light from the north-west) as a grey picture; flat grey where the terrain is not on the phone. */
export function renderRelief(heightAt: (lat: number, lon: number) => number | null, f: Frame): Canvas {
  const cv = new Canvas(f.w, f.h, [235, 235, 235]);
  const step = 2; // sample every 2nd pixel, fill 2x2
  const gw = Math.ceil(f.w / step), gh = Math.ceil(f.h / step);
  const [s, w, n, e] = f.bounds;
  const x0 = w * D2R, x1 = e * D2R, y0 = mercY(s), y1 = mercY(n);
  const grid = new Float32Array(gw * gh);
  let have = 0;
  for (let j = 0; j < gh; j++) {
    const lat = unMercY(y1 - ((j + 0.5) * step / f.h) * (y1 - y0));
    for (let i = 0; i < gw; i++) {
      const lon = (x0 + ((i + 0.5) * step / f.w) * (x1 - x0)) / D2R;
      const v = heightAt(lat, lon);
      grid[j * gw + i] = v == null ? NaN : v;
      if (v != null) have++;
    }
  }
  if (!have) return cv;
  // metres per grid cell
  const midLat = (s + n) / 2;
  const cell = (((x1 - x0) * 6378137 * Math.cos(midLat * D2R)) / f.w) * step;
  const az = 135 * D2R, alt = 40 * D2R; // compass 315° (north-west) as a mathematical angle
  const zf = 1.6; // slight vertical exaggeration: Alpine slopes look flat otherwise
  for (let j = 1; j < gh - 1; j++)
    for (let i = 1; i < gw - 1; i++) {
      const g = (a: number, b: number) => grid[(j + b) * gw + (i + a)];
      const nb = [g(-1, -1), g(0, -1), g(1, -1), g(-1, 0), g(1, 0), g(-1, 1), g(0, 1), g(1, 1)];
      if (nb.some(Number.isNaN)) continue;
      const dzdx = ((nb[2] + 2 * nb[4] + nb[7]) - (nb[0] + 2 * nb[3] + nb[5])) / (8 * cell) * zf;
      const dzdy = ((nb[5] + 2 * nb[6] + nb[7]) - (nb[0] + 2 * nb[1] + nb[2])) / (8 * cell) * zf;
      const slope = Math.atan(Math.hypot(dzdx, dzdy));
      const aspect = Math.atan2(dzdy, -dzdx);
      const shade = Math.cos(Math.PI / 2 - alt) * Math.cos(slope) + Math.sin(Math.PI / 2 - alt) * Math.sin(slope) * Math.cos(az - aspect);
      const v = Math.max(0, Math.min(255, Math.round(255 * (0.15 + 0.85 * Math.max(0, shade)))));
      for (let dy = 0; dy < step; dy++)
        for (let dx = 0; dx < step; dx++) {
          const x = i * step + dx, y = j * step + dy;
          if (x < f.w && y < f.h) {
            const o = (y * f.w + x) * 3;
            cv.px[o] = v; cv.px[o + 1] = v; cv.px[o + 2] = v;
          }
        }
    }
  return cv;
}

// ---------- PNG writer ----------
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** 8-bit RGB PNG. */
export function encodePng(w: number, h: number, rgb: Uint8Array): Uint8Array {
  const stride = w * 3;
  const raw = new Uint8Array(h * (stride + 1));
  for (let y = 0; y < h; y++) {
    raw[y * (stride + 1)] = 0;
    raw.set(rgb.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }
  const z = zlibSync(raw, { level: 6 });
  const chunk = (type: string, body: Uint8Array) => {
    const out = new Uint8Array(12 + body.length);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, body.length);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(body, 8);
    dv.setUint32(8 + body.length, crc32(out.subarray(4, 8 + body.length)));
    return out;
  };
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w);
  dv.setUint32(4, h);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', z), chunk('IEND', new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** Prompt for the image model (Dutch UI, English prompt: image models follow it better). */
export const AI_PROMPT =
  'Redraw this top-down ski trail map as a beautiful hand-illustrated winter sports map, in the style of a classic ' +
  'ski resort piste map seen from directly above: snow-covered mountains with soft painted shading, dark green pine forests, ' +
  'rocky cliffs, small chalets and huts. Keep every piste line, every lift line and all positions EXACTLY where they are in ' +
  'the input picture: same geometry, same scale, no rotation, no perspective, no cropping, same colours for the pistes ' +
  '(green, blue, red, black). Do not add text, logos, borders or a legend.';
