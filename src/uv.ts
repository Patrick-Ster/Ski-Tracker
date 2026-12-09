// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// UV index for today (Open-Meteo, no key) and the sunscreen reminder plan. Pure except uvToday().
// On snow at altitude the real UV load is higher than the index says (snow reflects up to ~80 %).

export const UV_REMIND_FROM = 6; // "high" and up

export function uvWord(uv: number): string {
  return uv < 3 ? 'laag' : uv < 6 ? 'matig' : uv < 8 ? 'hoog' : uv < 11 ? 'zeer hoog' : 'extreem';
}

export function uvUrl(lat: number, lon: number): string {
  return `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&hourly=uv_index&daily=uv_index_max&timezone=auto&forecast_days=1`;
}

export type UvDay = { max: number; peakHour: number | null };

/** Parses the Open-Meteo answer: today's max and the hour it peaks. */
export function parseUv(json: { daily?: { uv_index_max?: (number | null)[] }; hourly?: { time?: string[]; uv_index?: (number | null)[] } }): UvDay | null {
  const max = json.daily?.uv_index_max?.[0];
  if (max == null || !Number.isFinite(max)) return null;
  const v = json.hourly?.uv_index ?? [];
  const tm = json.hourly?.time ?? [];
  let peak: number | null = null;
  let best = -1;
  v.forEach((x, i) => {
    if (x != null && x > best && tm[i]) {
      best = x;
      peak = Number(tm[i].slice(11, 13));
    }
  });
  return { max, peakHour: peak };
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

export async function uvToday(lat: number, lon: number): Promise<UvDay | null> {
  const r = await fetch(uvUrl(lat, lon));
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return parseUv(await r.json());
}
