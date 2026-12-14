// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Photos of a ski day via the Android system photo picker: the app never gets access to the whole gallery
// (Google Play restricts READ_MEDIA_IMAGES). The picked photos of a day are copied into the app and listed.
import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { getSetting, setSetting } from './db';
import { exifTime } from './photos';
import type { PhotoIn } from './photos';

export type Picked = { uri: string; t: number | null; width: number; height: number };

/** Opens the system picker. Returns [] when cancelled. */
export async function pickPhotos(limit: number): Promise<Picked[]> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    exif: true,
    quality: 1,
  });
  if (res.canceled) return [];
  return res.assets.map((a) => ({ uri: a.uri, t: exifTime(a.exif as Record<string, unknown> | null), width: a.width, height: a.height }));
}

const key = (sessionId: number) => `dayphotos:${sessionId}`;
const folder = (): Directory => {
  const d = new Directory(Paths.document, 'dayphotos');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
};

/** Photos stored for this day. */
export function storedPhotos(sessionId: number): PhotoIn[] {
  try {
    return JSON.parse(getSetting(key(sessionId)) ?? '[]') as PhotoIn[];
  } catch {
    return [];
  }
}

/** Lets the user pick photos for this day, keeps a copy in the app. Returns how many were added and how many had no time. */
export async function addDayPhotos(sessionId: number): Promise<{ added: number; noTime: number }> {
  const picked = await pickPhotos(40);
  const list = storedPhotos(sessionId);
  let added = 0;
  let noTime = 0;
  for (const p of picked) {
    if (p.t == null) {
      noTime++;
      continue;
    }
    const id = `${sessionId}-${p.t}`;
    if (list.some((x) => x.id === id)) continue;
    const dest = new File(folder(), `${id}.jpg`);
    if (dest.exists) dest.delete();
    new File(p.uri).copy(dest);
    list.push({ id, uri: dest.uri, t: p.t, width: p.width, height: p.height });
    added++;
  }
  setSetting(key(sessionId), JSON.stringify(list));
  return { added, noTime };
}

/** Deletes the copies of this day's photos (the day itself is removed by deleteSession). */
export function removeDayPhotos(sessionId: number): void {
  for (const p of storedPhotos(sessionId)) {
    try {
      const f = new File(p.uri);
      if (f.exists) f.delete();
    } catch {
      // already gone
    }
  }
}

/** Deletes every file the app keeps (photos, AI maps, terrain). */
export function removeAllFiles(): void {
  for (const name of ['dayphotos', 'aimap', 'dem']) {
    try {
      const d = new Directory(Paths.document, name);
      if (d.exists) d.delete();
    } catch {
      // ignore
    }
  }
}
