// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Reads the photos taken during a ski day from the phone's gallery (read-only).
import * as MediaLibrary from 'expo-media-library/legacy';
import type { PhotoIn } from './photos';

/** Photos between start and end. ask=false only checks an earlier permission (no prompt). */
export async function photosBetween(start: number, end: number, ask: boolean): Promise<PhotoIn[] | 'denied'> {
  const perm = ask ? await MediaLibrary.requestPermissionsAsync(false, ['photo']) : await MediaLibrary.getPermissionsAsync(false, ['photo']);
  if (!perm.granted) return 'denied';
  const out: PhotoIn[] = [];
  let after: string | undefined;
  for (let page = 0; page < 5; page++) {
    const res = await MediaLibrary.getAssetsAsync({
      mediaType: 'photo',
      createdAfter: start,
      createdBefore: end,
      first: 100,
      after,
      sortBy: [['creationTime', true]],
    });
    for (const a of res.assets) out.push({ id: a.id, uri: a.uri, t: a.creationTime, width: a.width, height: a.height });
    if (!res.hasNextPage) break;
    after = res.endCursor;
  }
  return out;
}
