// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Auto-stop at the hotel: stops the recording once you are back at your hotel in the afternoon.
// Rules (decideHotel is pure, tested in scripts/round6-test.ts):
//  - you must have been more than AWAY_M from the hotel during this recording (so starting at the hotel doesn't stop it),
//  - it is 14:00 or later and the recording runs for at least an hour,
//  - you stay within NEAR_M of the hotel for STAY_S seconds.
import { haversine, Point } from './analysis';

export type Hotel = { lat: number; lon: number };
export type HotelState = { away: boolean; since: number | null };

export const NEAR_M = 200;
export const AWAY_M = 1000;
export const STAY_S = 180;
export const FROM_HOUR = 14;

export function decideHotel(state: HotelState, pts: Point[], hotel: Hotel, sessionStart: number): { state: HotelState; stop: boolean } {
  let { away, since } = state;
  for (const p of pts) {
    if ((p.acc ?? 0) > 100) continue; // too inaccurate to say where you are
    const d = haversine(p, hotel);
    if (d > AWAY_M) away = true;
    const near = d <= NEAR_M + Math.min(p.acc ?? 0, 50);
    const late = new Date(p.t).getHours() >= FROM_HOUR && p.t - sessionStart >= 3600000;
    if (near && away && late) {
      since = since ?? p.t;
      if (p.t - since >= STAY_S * 1000) return { state: { away, since }, stop: true };
    } else since = null;
  }
  return { state: { away, since }, stop: false };
}
