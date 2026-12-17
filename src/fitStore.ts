import { getSetting, setSetting } from './db';
import { FitEntry, parseLog, toggled } from './fit';

export const loadLog = (): FitEntry[] => parseLog(getSetting('fitLog'));

export function toggleExercise(id: string, date: string): FitEntry[] {
  const next = toggled(loadLog(), id, date);
  setSetting('fitLog', JSON.stringify(next.slice(-400)));
  return next;
}
