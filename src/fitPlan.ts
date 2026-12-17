import { FitEntry, FitPhase, ymd } from './fit';

type Bi = { nl: string; en: string };
export type Plan = { start: number; weeks: number };
export type SessionDef = { day: number; key: string; title: Bi; ex: string[]; min: number };
export type PlannedSession = SessionDef & { w: number; date: number; id: string };
export type PlannedWeek = { w: number; phase: FitPhase; note: Bi; sessions: PlannedSession[] };

export const WEEK_CHOICES = [4, 8, 12, 16, 24];

export const SESSIONS: Record<FitPhase, SessionDef[]> = {
  basis: [
    { day: 0, key: 'kracht', title: { nl: 'Beenkracht + core', en: 'Leg strength + core' }, ex: ['squat', 'splitsquat', 'rdl', 'plank', 'deadbug', 'hipflex'], min: 40 },
    { day: 2, key: 'duur', title: { nl: 'Duurtraining + balans', en: 'Endurance + balance' }, ex: ['endurance', 'onelegstand', 'board', 'ankle'], min: 50 },
    { day: 4, key: 'kracht2', title: { nl: 'Beenkracht + mobiliteit', en: 'Leg strength + mobility' }, ex: ['squat', 'band', 'wallsit', 'back', 'hamcalf', 'hipflex'], min: 40 },
  ],
  opbouw: [
    { day: 0, key: 'kracht', title: { nl: 'Beenkracht (excentrisch) + core', en: 'Leg strength (eccentric) + core' }, ex: ['squat', 'eccentric', 'rdl', 'splitsquat', 'plank', 'pallof'], min: 45 },
    { day: 1, key: 'duur', title: { nl: 'Rustige duurtraining', en: 'Easy endurance' }, ex: ['endurance'], min: 40 },
    { day: 2, key: 'balans', title: { nl: 'Balans en mobiliteit', en: 'Balance and mobility' }, ex: ['onelegstand', 'slrdl', 'ankle', 'hipflex', 'hamcalf'], min: 20 },
    { day: 3, key: 'kracht2', title: { nl: 'Beenkracht met sprongen + core', en: 'Leg strength with jumps + core' }, ex: ['splitsquat', 'skater', 'boxjump', 'band', 'deadbug', 'back'], min: 45 },
    { day: 5, key: 'interval', title: { nl: 'Intervallen', en: 'Intervals' }, ex: ['intervals'], min: 35 },
  ],
  laatste: [
    { day: 0, key: 'licht', title: { nl: 'Lichte beenkracht', en: 'Light leg strength' }, ex: ['squat', 'splitsquat'], min: 20 },
    { day: 2, key: 'duur', title: { nl: 'Rustige duurtraining + mobiliteit', en: 'Easy endurance + mobility' }, ex: ['endurance', 'hipflex', 'hamcalf'], min: 35 },
    { day: 4, key: 'balans', title: { nl: 'Balans en core', en: 'Balance and core' }, ex: ['onelegstand', 'plank', 'deadbug'], min: 15 },
  ],
};

const DAY = 86400000;
const noon = (ms: number) => { const d = new Date(ms); d.setHours(12, 0, 0, 0); return d.getTime(); };
const monday = (ms: number) => { const d = new Date(noon(ms)); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
const addDays = (ms: number, n: number) => { const d = new Date(ms); d.setDate(d.getDate() + n); return d.getTime(); };

export function phaseFor(weeks: number, w: number): FitPhase {
  const remaining = weeks - w;
  return remaining <= 2 ? 'laatste' : remaining <= 10 ? 'opbouw' : 'basis';
}

const NOTES: Bi[] = [
  { nl: 'Normaal volume: het aantal sets bij de oefening.', en: 'Normal volume: the number of sets shown.' },
  { nl: 'Doe 1 set extra bij de krachtoefeningen.', en: 'Do 1 extra set on the strength exercises.' },
  { nl: 'Nog 1 set extra, en iets zwaarder gewicht als het te makkelijk voelt.', en: 'Another extra set, and slightly more weight if it feels too easy.' },
  { nl: 'Rustweek: de helft van de sets, zodat je lichaam kan herstellen.', en: 'Recovery week: half the sets so your body can recover.' },
];
const FINAL: Bi = { nl: 'Onderhoud: de helft van het volume. Kom uitgerust aan.', en: 'Maintenance: half the volume. Arrive rested.' };

export function planWeeks(plan: Plan): PlannedWeek[] {
  const m0 = monday(plan.start);
  const out: PlannedWeek[] = [];
  for (let w = 0; w < plan.weeks; w++) {
    const phase = phaseFor(plan.weeks, w);
    const wm = addDays(m0, 7 * w);
    out.push({
      w, phase, note: phase === 'laatste' ? FINAL : NOTES[w % 4],
      sessions: SESSIONS[phase].map((s) => ({ ...s, w, date: addDays(wm, s.day), id: `sess:${w}:${s.key}` })).filter((s) => s.date >= noon(plan.start) - DAY / 2),
    });
  }
  return out;
}

export const tripDate = (plan: Plan): number => addDays(noon(plan.start), 7 * plan.weeks);

export function doneIds(log: FitEntry[]): Set<string> {
  const s = new Set<string>();
  for (const e of log) for (const id of e.ids) if (id.startsWith('sess:')) s.add(id);
  return s;
}

/** Today's session if it is not done yet, else the next one that is not done (overdue sessions are skipped). */
export function nextSession(plan: Plan, now: number, done: Set<string>): { session: PlannedSession; today: boolean } | null {
  const today = ymd(now);
  for (const wk of planWeeks(plan)) {
    for (const s of wk.sessions) {
      if (done.has(s.id)) continue;
      const d = ymd(s.date);
      if (d >= today) return { session: s, today: d === today };
    }
  }
  return null;
}

export function weekIndex(plan: Plan, now: number): number {
  const w = Math.floor((monday(now) - monday(plan.start)) / (7 * DAY) + 0.01);
  return Math.max(0, Math.min(plan.weeks - 1, w));
}

export function parsePlan(raw: string | null): Plan | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw);
    if (p && Number.isFinite(p.start) && Number.isInteger(p.weeks) && p.weeks >= 1 && p.weeks <= 52) return { start: p.start, weeks: p.weeks };
  } catch {
    // ignore
  }
  return null;
}

/** Add exercise ids (and the session marker) to the log for a date. */
export function withIds(log: FitEntry[], date: string, ids: string[]): FitEntry[] {
  const cur = log.find((e) => e.d === date);
  if (!cur) return [...log, { d: date, ids: [...new Set(ids)] }].sort((a, b) => a.d.localeCompare(b.d));
  return log.map((e) => (e.d === date ? { d: date, ids: [...new Set([...e.ids, ...ids])] } : e));
}
