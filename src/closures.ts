// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Closed lifts and pistes (database part; the logic is in closuresCore.ts).
import { getSetting, setSetting } from './db';
import type { OsmArea } from './pistes';
import { closedKeys, dayKey, openAt, toggleClosed } from './closuresCore';

export * from './closuresCore';

/** Keys of lifts and pistes you marked as closed today. */
export const manualClosed = (now = new Date()) => closedKeys(getSetting('closedToday'), dayKey(now));
export function toggleManualClosed(key: string, now = new Date()): void {
  setSetting('closedToday', toggleClosed(getSetting('closedToday'), key, dayKey(now)));
}
/** Closed for a route: marked by hand, plus (for live navigation) lifts outside their opening hours right now. */
export function closedForRoute(area: OsmArea | null, live: boolean, now = new Date()): Set<string> {
  const out = manualClosed(now);
  if (live && area) for (const l of area.lifts) if (openAt(l.hours, now) === false) out.add(l.key);
  return out;
}
