import { EXERCISES, GROUPS, PHASES, parseLog, toggled, weekStats, weekStart, ymd } from '../src/fit';
let fails = 0;
const ok = (c: boolean, m: string) => { if (!c) { fails++; console.log('FAIL', m); } };
ok(new Set(EXERCISES.map((e) => e.id)).size === EXERCISES.length, 'unique ids');
for (const e of EXERCISES) {
  ok(GROUPS.some((g) => g.id === e.group), 'group ' + e.id);
  for (const k of ['name', 'dose', 'how', 'why'] as const) ok(!!e[k].nl && !!e[k].en, `text ${e.id}.${k}`);
}
for (const g of GROUPS) ok(EXERCISES.some((e) => e.group === g.id), 'group has exercises ' + g.id);
ok(PHASES.length === 3 && PHASES.every((p) => p.week.length >= 3), 'phases');
ok(parseLog('garbage').length === 0 && parseLog(null).length === 0 && parseLog('{"a":1}').length === 0, 'parse robust');
let l = toggled([], 'squat', '2026-12-14');
l = toggled(l, 'plank', '2026-12-14');
ok(l.length === 1 && l[0].ids.length === 2, 'two on one day');
l = toggled(toggled(l, 'squat', '2026-12-14'), 'plank', '2026-12-14');
ok(l.length === 0, 'toggle off drops empty day');
// week stats: now = Thu 2026-12-17 (Mon 14). Last week Mon 7: 2 days; week before: 3 days; current: 1 day (in progress)
const now = new Date(2026, 11, 17, 10).getTime();
ok(ymd(weekStart(now)) === '2026-12-14', 'week starts Monday ' + ymd(weekStart(now)));
const log = [{ d: '2026-12-07', ids: ['a'] }, { d: '2026-12-09', ids: ['a'] }, { d: '2026-11-30', ids: ['a'] }, { d: '2026-12-01', ids: ['a'] }, { d: '2026-12-04', ids: ['a'] }, { d: '2026-12-15', ids: ['a'] }];
const s = weekStats(log, now);
ok(s.weeks.length === 8 && s.weeks[7].days === 1 && s.weeks[6].days === 2 && s.weeks[5].days === 3, JSON.stringify(s.weeks.map((w) => w.days)));
ok(s.streak === 2, 'streak ' + s.streak);
ok(weekStats([], now).streak === 0, 'empty streak');
ok(weekStats([{ d: '2026-12-14', ids: ['a'] }, { d: '2026-12-16', ids: ['a'] }], now).streak === 1, 'current week counts when reached');
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
