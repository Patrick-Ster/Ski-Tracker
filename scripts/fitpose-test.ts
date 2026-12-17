import { EXERCISES } from '../src/fit';
import { ANIMS, poseAt, solve } from '../src/fitPose';
let fails = 0;
const ok = (c: boolean, m: string) => { if (!c) { fails++; console.log('FAIL', m); } };
for (const e of EXERCISES) ok(!!ANIMS[e.id], 'animation for ' + e.id);
for (const id of Object.keys(ANIMS)) ok(EXERCISES.some((e) => e.id === id), 'animation without exercise ' + id);
for (const [id, a] of Object.entries(ANIMS)) {
  ok(a.keys.length === a.ms.length && a.keys.length >= 2, id + ' keys/ms');
  const total = a.ms.reduce((x, y) => x + y, 0);
  for (let i = 0; i <= 40; i++) {
    const s = solve(poseAt(a, (total * i) / 40));
    const pts = [s.hip, s.shoulder, s.head, s.knee1, s.ankle1, s.knee2, s.ankle2, s.elbow1, s.hand1, s.elbow2, s.hand2];
    ok(pts.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)), `${id}@${i} finite`);
    ok(s.reach <= 44.6, `${id}@${i} leg out of reach ${s.reach.toFixed(1)}`);
    const low = Math.min(...pts.map((p) => p.y));
    ok(low >= -1.5, `${id}@${i} below floor ${low.toFixed(1)}`);
    ok(pts.every((p) => Math.abs(p.x) <= 62 && p.y <= 100), `${id}@${i} outside view`);
  }
}
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
