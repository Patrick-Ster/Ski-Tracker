// Tests of the AI-map base images (geometry, drawing, PNG writer).
import { adjustedBounds, areaBounds, encodePng, frameFor, project, renderLines, renderRelief } from '../src/aiMapCore';
import { decodePng } from '../src/demCore';
import type { OsmArea } from '../src/pistes';
let fails = 0;
const ok = (c: boolean, m: string) => { if (!c) { fails++; console.log('FAIL', m); } };
const bb: [number, number, number, number] = [0, 0, 0, 0];
const area: OsmArea = {
  pistes: [
    { key: 'a', name: 'A', diff: 'easy', lines: [[[46.50, 11.60], [46.55, 11.65]]], areas: [], bbox: bb },
    { key: 'b', name: 'B', diff: 'advanced', lines: [[[46.52, 11.70], [46.56, 11.62]]], areas: [], bbox: bb },
  ],
  lifts: [{ key: 'l', name: 'L', type: 'gondola', lines: [[[46.50, 11.64], [46.57, 11.69]]], bbox: bb }],
  huts: [{ name: 'H', kind: 'hut', lat: 46.53, lon: 11.66 }],
};
const b = areaBounds(area)!;
ok(Math.abs(b[0] - 46.5) < 1e-9 && Math.abs(b[3] - 11.7) < 1e-9, 'bounds of area');
ok(areaBounds({ pistes: [], lifts: [] }) === null, 'empty area has no bounds');
const f = frameFor(b);
ok(f.w % 64 === 0 && f.h % 64 === 0, `multiples of 64 (${f.w}x${f.h})`);
ok(Math.max(f.w, f.h) === 1536, 'long side 1536');
ok(f.bounds[0] < b[0] && f.bounds[1] < b[1] && f.bounds[2] > b[2] && f.bounds[3] > b[3], 'bounds padded');
// corners project to the picture corners
const [x0, y0] = project(f, f.bounds[2], f.bounds[1]);
const [x1, y1] = project(f, f.bounds[0], f.bounds[3]);
ok(Math.abs(x0) < 1e-6 && Math.abs(y0) < 1e-6 && Math.abs(x1 - f.w) < 1e-6 && Math.abs(y1 - f.h) < 1e-6, 'corners project to corners');
// aspect of the bounds in Mercator equals the picture's
const [mx, my] = project(f, (f.bounds[0] + f.bounds[2]) / 2, (f.bounds[1] + f.bounds[3]) / 2);
ok(Math.abs(mx - f.w / 2) < 1 && Math.abs(my - f.h / 2) < 2, 'centre near middle');
// adjustments
const same = adjustedBounds(f.bounds, { dx: 0, dy: 0, sc: 1, op: 1 });
ok(same.every((v, i) => Math.abs(v - f.bounds[i]) < 1e-9), 'identity adjust');
const big = adjustedBounds(f.bounds, { dx: 0, dy: 0, sc: 1.2, op: 1 });
ok(big[0] < f.bounds[0] && big[2] > f.bounds[2] && big[1] < f.bounds[1] && big[3] > f.bounds[3], 'scale grows bounds');
const right = adjustedBounds(f.bounds, { dx: 10, dy: 0, sc: 1, op: 1 });
ok(right[1] > f.bounds[1] && right[3] > f.bounds[3], 'dx moves east');
const down = adjustedBounds(f.bounds, { dx: 0, dy: 10, sc: 1, op: 1 });
ok(down[0] < f.bounds[0] && down[2] < f.bounds[2], 'dy moves the picture south');
// narrow tall area keeps multiples too
const tall = frameFor([46.0, 11.0, 46.5, 11.05]);
ok(tall.h === 1536 && tall.w % 64 === 0, `tall frame ${tall.w}x${tall.h}`);
// drawing + PNG roundtrip
const t0 = Date.now();
const cv = renderLines(area, f);
const png = encodePng(f.w, f.h, cv.px);
const dec = decodePng(png);
ok(dec.w === f.w && dec.h === f.h, 'png size roundtrip');
const at = (lat: number, lon: number) => { const [x, y] = project(f, lat, lon); const i = (Math.round(y) * dec.w + Math.round(x)) * 4; return [dec.data[i], dec.data[i + 1], dec.data[i + 2]]; };
const mid = at(46.525, 11.625); // middle of piste A (blue)
ok(mid[2] > 180 && mid[0] < 80, `easy piste is blue ${mid}`);
const lift = at(46.535, 11.665);
ok(lift[0] < 40 && lift[1] < 40 && lift[2] < 40, `lift is black ${lift}`);
const bgp = at(46.50, 11.62);
ok(bgp[0] === 255 && bgp[1] === 255, 'background white');
console.log('lines ms', Date.now() - t0, 'png bytes', png.length);
// relief: a cone-shaped hill, west side lit more than the east (light from the north-west)
const t1 = Date.now();
const rel = renderRelief((lat, lon) => 2000 + 800 * Math.exp(-(((lat - 46.53) / 0.02) ** 2 + ((lon - 11.65) / 0.03) ** 2)), f);
const rp = decodePng(encodePng(f.w, f.h, rel.px));
const g = (lat: number, lon: number) => { const [x, y] = project(f, lat, lon); return rp.data[(Math.round(y) * rp.w + Math.round(x)) * 4]; };
ok(g(46.53, 11.62) > g(46.53, 11.68), `NW-lit side brighter (${g(46.53, 11.62)} vs ${g(46.53, 11.68)})`);
const none = renderRelief(() => null, f);
ok(none.px[0] === 235, 'no terrain: flat grey');
console.log('relief ms', Date.now() - t1);
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
