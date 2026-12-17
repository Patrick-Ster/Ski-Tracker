import { getSetting, setSetting } from './db';
import { FitEntry, parseLog, toggled } from './fit';

export const loadLog = (): FitEntry[] => parseLog(getSetting('fitLog'));

export function toggleExercise(id: string, date: string): FitEntry[] {
  const next = toggled(loadLog(), id, date);
  setSetting('fitLog', JSON.stringify(next.slice(-400)));
  return next;
}

import { parsePlan, Plan, withIds } from './fitPlan';
import { ymd } from './fit';

export const loadPlan = (): Plan | null => parsePlan(getSetting('fitPlan'));
export const savePlan = (p: Plan): void => setSetting('fitPlan', JSON.stringify(p));
export const clearPlan = (): void => setSetting('fitPlan', '');

/** A finished session: marks it and logs its exercises for today. */
export function finishSession(sessionId: string, ids: string[], now = Date.now()): FitEntry[] {
  const next = withIds(loadLog(), ymd(now), [sessionId, ...ids]);
  setSetting('fitLog', JSON.stringify(next.slice(-400)));
  return next;
}
