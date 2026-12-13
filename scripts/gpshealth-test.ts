import { gpsHealth } from '../src/gpsHealth';
let fails = 0;
const ok = (c: boolean, m: string) => { if (!c) { fails++; console.log('FAIL', m); } };
const mk = (start: number, n: number, stepSec: number) => Array.from({ length: n }, (_, i) => ({ t: start + i * stepSec * 1000 }));
const now = 1_000_000_000;
// healthy: a point every 2 s for the last 20 minutes
const good = gpsHealth(mk(now - 1200_000, 600, 2), now, true);
ok(good.level === 'ok' && good.medianSec === 2 && good.gapCount === 0, 'good recording is ok');
// sparse: one point every 45 s
const sparse = gpsHealth(mk(now - 1200_000, 27, 45), now, true);
ok(sparse.level === 'sparse', `sparse (${sparse.recentMedianSec})`);
// stale: last point 5 minutes ago
const stale = gpsHealth(mk(now - 1500_000, 600, 2), now, true);
ok(stale.level === 'stale' && (stale.ageSec ?? 0) > 200, 'stale');
// not recording: never a warning
ok(gpsHealth(mk(now - 1500_000, 20, 60), now, false).level === 'ok', 'finished day has no warning');
// gaps are counted
const g = gpsHealth([...mk(now - 3000_000, 100, 2), ...mk(now - 1000_000, 100, 2)], now, false);
ok(g.gapCount === 1 && g.longestGapSec > 1500 && g.gapSec > 1500, `gap counted ${g.gapCount} ${g.longestGapSec}`);
ok(gpsHealth([], now, true).level === 'ok', 'no points yet: no warning');
ok(gpsHealth(mk(now - 20000, 3, 5), now, true).level === 'ok', 'too few points: no warning');
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
