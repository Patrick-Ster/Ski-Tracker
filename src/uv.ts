// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// UV index for today (MET Norway clear-sky forecast, no key) and the sunscreen reminder plan. Pure except uvToday().
// On snow at altitude the real UV load is higher than the index says (snow reflects up to ~80 %).

import { HOUR, refreshHours } from './weather';
import type { Hour } from './weather';
type Cache = { get: (k: string) => string | null; set: (k: string, v: string) => void };

export const UV_REMIND_FROM = 6; // "high" and up

export function uvWord(uv: number): string {
  return uv < 3 ? 'laag' : uv < 6 ? 'matig' : uv < 8 ? 'hoog' : uv < 11 ? 'zeer hoog' : 'extreem';
}

export type UvDay = { max: number; peakHour: number | null };

/** Today's clear-sky UV max (phone's local day) and the hour it peaks, from the stored MET Norway hours. */
export function uvFromHours(hours: Hour[], now: Date): UvDay | null {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  let max: number | null = null;
  let peak: number | null = null;
  for (const h of hours) {
    if (h.uv == null || h.t < day || h.t >= day + 24 * HOUR) continue;
    if (max == null || h.uv > max) {
      max = h.uv;
      peak = new Date(h.t).getHours();
    }
  }
  return max == null ? null : { max, peakHour: peak };
}

/** What to tell you: a message now, and (when still ahead) a reminder to put on more at 12:30. */
export function uvPlan(uv: UvDay, now: Date): { now: { title: string; body: string } | null; later: Date | null; laterBody: string } {
  const r = Math.round(uv.max);
  if (uv.max < UV_REMIND_FROM) return { now: null, later: null, laterBody: '' };
  const later = new Date(now);
  later.setHours(12, 30, 0, 0);
  const peak = uv.peakHour != null ? ` Het sterkst rond ${uv.peakHour}:00.` : '';
  return {
    now: {
      title: `UV-index vandaag ${r} (${uvWord(uv.max)})`,
      body: `Op sneeuw is het nog sterker. Smeer je in (factor 50) en zet je zonnebril op.${peak}`,
    },
    later: later.getTime() - now.getTime() > 20 * 60000 ? later : null,
    laterBody: `UV ${r}: tijd om opnieuw in te smeren, ook lippen en oren.`,
  };
}

export async function uvToday(lat: number, lon: number, cache: Cache): Promise<UvDay | null> {
  return uvFromHours(await refreshHours(lat, lon, cache), new Date());
}
