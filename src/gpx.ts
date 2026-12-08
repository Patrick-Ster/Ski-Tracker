// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { correctAltitude, Point } from './analysis';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function toGpx(name: string, points: Point[]): string {
  // <ele> above sea level (GPS gives height above the ellipsoid)
  const pts = correctAltitude(points)
    .map(
      (p) =>
        `<trkpt lat="${p.lat.toFixed(7)}" lon="${p.lon.toFixed(7)}">` +
        (p.alt != null ? `<ele>${p.alt.toFixed(1)}</ele>` : '') +
        `<time>${new Date(p.t).toISOString()}</time></trkpt>`,
    )
    .join('\n      ');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="SkiTracker" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <name>${esc(name)}</name>
    <type>skiing</type>
    <trkseg>
      ${pts}
    </trkseg>
  </trk>
</gpx>
`;
}

export async function shareGpx(name: string, points: Point[]): Promise<void> {
  const safe = name.replace(/[^a-zA-Z0-9-_ ]/g, '').replace(/\s+/g, '_') || 'skidag';
  const file = new File(Paths.cache, `${safe}.gpx`);
  if (file.exists) file.delete();
  file.create();
  await file.write(toGpx(name, points));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/gpx+xml', dialogTitle: 'Exporteer GPX' });
}
