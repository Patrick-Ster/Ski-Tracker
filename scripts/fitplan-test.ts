import { EXERCISES, ymd } from '../src/fit';
import { doneIds, nextSession, parsePlan, phaseFor, planWeeks, SESSIONS, tripDate, weekIndex, withIds } from '../src/fitPlan';
let fails = 0;
const ok = (c: boolean, m: string) => { if (!c) { fails++; console.log('FAIL', m); } };
const ids = new Set(EXERCISES.map((e) => e.id));
for (const [ph, list] of Object.entries(SESSIONS)) for (const s of list) { ok(s.ex.every((x) => ids.has(x)), `${ph}/${s.key} exercise ids`); ok(s.day >= 0 && s.day <= 6, 'day'); }
ok(phaseFor(24, 0) === 'basis' && phaseFor(24, 13) === 'basis' && phaseFor(24, 14) === 'opbouw' && phaseFor(24, 22) === 'laatste' && phaseFor(4, 0) === 'opbouw' && phaseFor(4, 3) === 'laatste' && phaseFor(1, 0) === 'laatste', 'phases');
const thu = new Date(2026, 11, 17, 10).getTime(); // Thursday 17 Dec 2026
const plan = { start: thu, weeks: 8 };
const wk = planWeeks(plan);
ok(wk.length === 8, 'weeks');
ok(wk[0].sessions.every((s) => ymd(s.date) >= '2026-12-17'), 'no sessions before the start day');
ok(wk[0].sessions.length === 2 && wk[0].sessions[0].key === 'kracht2', 'first week starts on Thursday: ' + wk[0].sessions.map((s) => s.key));
ok(wk[7].phase === 'laatste' && wk[6].phase === 'laatste' && wk[5].phase === 'opbouw', 'phase per week');
ok(new Set(wk.flatMap((w) => w.sessions.map((s) => s.id))).size === wk.reduce((n, w) => n + w.sessions.length, 0), 'unique session ids');
const n1 = nextSession(plan, thu, new Set());
ok(!!n1 && n1.today && n1.session.key === 'kracht2', 'today session');
const done = doneIds(withIds([], '2026-12-17', [n1!.session.id, 'squat']));
const n2 = nextSession(plan, thu, done);
ok(!!n2 && !n2.today && ymd(n2.session.date) === '2026-12-19', 'next after done: ' + (n2 && ymd(n2.session.date)));
ok(nextSession(plan, new Date(2027, 1, 20).getTime(), new Set()) === null, 'plan over');
ok(weekIndex(plan, thu) === 0 && weekIndex(plan, thu + 8 * 86400000) === 1 && weekIndex(plan, thu + 400 * 86400000) === 7, 'week index');
ok(ymd(tripDate(plan)) === '2027-02-11', 'trip date ' + ymd(tripDate(plan)));
ok(parsePlan('x') === null && parsePlan('') === null && parsePlan('{"start":1,"weeks":0}') === null && parsePlan('{"start":1,"weeks":8}')?.weeks === 8, 'parse');
const l = withIds(withIds([], '2026-12-17', ['a']), '2026-12-17', ['a', 'b']);
ok(l.length === 1 && l[0].ids.length === 2, 'withIds merges');
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
