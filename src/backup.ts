// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Back-up of all days to one JSON file (share to Drive, mail, ...) and restore from such a file.
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { Point } from './analysis';
import { getPoints, getSetting, insertSession, listSessions, sessionExistsAt, sessionOverlaps, setSetting } from './db';
import { parseTrackFile } from './importTrack';

type BackupV1 = {
  format: 'skitracker-backup';
  version: 1;
  exportedAt: string;
  settings: Record<string, string>;
  sessions: { start: number; end: number | null; name: string | null; sport?: string | null; points: (number | null)[][] }[];
};

export async function exportBackup(): Promise<{ days: number; bytes: number }> {
  const sessions = listSessions().filter((s) => s.end != null);
  const data: BackupV1 = {
    format: 'skitracker-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: Object.fromEntries(['theme', 'notifyRuns', 'stopReminder', 'gpsSaver', 'autoStart', 'weight', 'sportDefault', 'fitLog', 'fitPlan', 'fitLook'].map((k) => [k, getSetting(k) ?? '']).filter(([, v]) => v)),
    sessions: sessions.map((s) => ({
      start: s.start,
      end: s.end,
      name: s.name,
      ...(s.sport ? { sport: s.sport } : {}),
      // compact rows: t, lat, lon, alt, acc, spd
      points: getPoints(s.id).map((p) => [p.t, +p.lat.toFixed(7), +p.lon.toFixed(7), p.alt, p.acc, p.spd, p.prs ?? null]),
    })),
  };
  const stamp = new Date().toISOString().slice(0, 10);
  const file = new File(Paths.cache, `skitracker-backup-${stamp}.json`);
  if (file.exists) file.delete();
  file.create();
  const text = JSON.stringify(data);
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Back-up opslaan' });
  setSetting('lastBackup', String(Date.now()));
  return { days: sessions.length, bytes: text.length };
}

export type RestoreResult = { added: number; skipped: number } | null;

/** Pick a back-up file and add the days that are not on this phone yet. Never deletes anything. */
export async function restoreBackup(): Promise<RestoreResult> {
  const picked = await File.pickFileAsync({ mimeTypes: ['application/json', 'text/plain', '*/*'] });
  if (picked.canceled || !picked.result) return null;
  const text = await picked.result.text();
  let data: BackupV1;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Dit bestand is geen geldige back-up.');
  }
  if (data?.format !== 'skitracker-backup' || !Array.isArray(data.sessions)) throw new Error('Dit is geen SkiTracker-back-up.');
  let added = 0;
  let skipped = 0;
  for (const s of data.sessions) {
    if (sessionExistsAt(s.start)) {
      skipped++;
      continue;
    }
    const pts: Point[] = s.points.map((r) => ({
      t: r[0] as number,
      lat: r[1] as number,
      lon: r[2] as number,
      alt: r[3],
      acc: r[4],
      spd: r[5],
      prs: r[6] ?? null, // pressure, only in back-ups from round 3 on
    }));
    insertSession(s.start, s.end, s.name, pts, s.sport ?? null);
    added++;
  }
  return { added, skipped };
}

export function lastBackupTime(): number | null {
  const v = getSetting('lastBackup');
  return v ? Number(v) : null;
}

export type ImportFileResult = { added: number; skipped: number; warning?: string } | null;

/** Pick a GPX or KML file (e.g. from Ski Tracks) and add its days. Days that overlap an existing day are skipped. */
export async function importTrackFile(): Promise<ImportFileResult> {
  const picked = await File.pickFileAsync({
    mimeTypes: ['application/gpx+xml', 'application/vnd.google-earth.kml+xml', 'application/xml', 'text/xml', '*/*'],
  });
  if (picked.canceled || !picked.result) return null;
  const res = parseTrackFile(await picked.result.text());
  let added = 0;
  let skipped = 0;
  for (const d of res.days) {
    if (sessionOverlaps(d.start, d.end)) {
      skipped++;
      continue;
    }
    insertSession(d.start, d.end, d.name, d.points);
    added++;
  }
  return { added, skipped, warning: res.warning };
}
