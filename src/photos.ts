// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Photos of a ski day on the map. A photo is placed on the track by its time (nearest GPS point
// within 3 minutes), so it works without location data in the photo. Pure, tested in round7-test.
export type PhotoIn = { id: string; uri: string; t: number; width: number; height: number };
export type DayPhoto = PhotoIn & { lat: number; lon: number; pointIndex: number };

/** "2026:12:07 10:42:11" (EXIF, local time of the phone) → ms, or null. */
export function exifTime(exif: Record<string, unknown> | null | undefined): number | null {
  const s = (exif?.DateTimeOriginal ?? exif?.DateTimeDigitized ?? exif?.DateTime) as string | undefined;
  const m = typeof s === 'string' ? /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(s) : null;
  if (!m) return null;
  const t = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime();
  return Number.isFinite(t) ? t : null;
}

export function placePhotos(photos: PhotoIn[], points: { t: number; lat: number; lon: number }[], maxGapMs = 180000): DayPhoto[] {
  if (!points.length) return [];
  const out: DayPhoto[] = [];
  for (const ph of photos) {
    let lo = 0, hi = points.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (points[mid].t < ph.t) lo = mid + 1;
      else hi = mid;
    }
    let i = lo;
    if (i > 0 && Math.abs(points[i - 1].t - ph.t) < Math.abs(points[i].t - ph.t)) i--;
    if (Math.abs(points[i].t - ph.t) > maxGapMs) continue;
    out.push({ ...ph, lat: points[i].lat, lon: points[i].lon, pointIndex: i });
  }
  return out.sort((a, b) => a.t - b.t);
}
