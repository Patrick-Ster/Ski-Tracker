// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Sun elevation (NOAA approximation, ±0.5°), to switch to the dark style after sunset. Pure.
const rad = Math.PI / 180;

/** Elevation of the sun's centre above the horizon in degrees, at time t (ms) and place lat/lon. */
export function sunElevation(t: number, lat: number, lon: number): number {
  const d = t / 86400000 + 2440587.5 - 2451545.0; // days since J2000
  const g = (357.529 + 0.98560028 * d) % 360; // mean anomaly
  const q = (280.459 + 0.98564736 * d) % 360; // mean longitude
  const L = q + 1.915 * Math.sin(g * rad) + 0.02 * Math.sin(2 * g * rad); // ecliptic longitude
  const e = 23.439 - 0.00000036 * d;
  const ra = Math.atan2(Math.cos(e * rad) * Math.sin(L * rad), Math.cos(L * rad)) / rad;
  const dec = Math.asin(Math.sin(e * rad) * Math.sin(L * rad)) / rad;
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const ha = ((gmst * 15 + lon - ra) % 360 + 540) % 360 - 180; // hour angle, -180..180
  const el = Math.asin(Math.sin(lat * rad) * Math.sin(dec * rad) + Math.cos(lat * rad) * Math.cos(dec * rad) * Math.cos(ha * rad)) / rad;
  return el;
}

/** After sunset / before sunrise (sun below -0.833°, the usual definition including refraction). */
export const isNight = (t: number, lat: number, lon: number) => sunElevation(t, lat, lon) < -0.833;
