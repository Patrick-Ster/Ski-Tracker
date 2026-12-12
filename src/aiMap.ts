// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// AI-drawn trail map: export a clean base picture of a ski area (for an image model such as FLUX in ComfyUI),
// import the finished drawing and keep it on the map. Geometry and drawing live in aiMapCore.ts.
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { getSetting, setSetting } from './db';
import { terrainHeight } from './dem';
import type { OsmArea } from './pistes';
import { Adjust, AI_PROMPT, areaBounds, encodePng, frameFor, Frame, renderLines, renderRelief } from './aiMapCore';

export { AI_PROMPT };
export type AiMap = { frame: Frame; ext: string; adj: Adjust };
const key = (regionKey: string) => `aimap:${regionKey}`;
export const DEFAULT_ADJUST: Adjust = { dx: 0, dy: 0, sc: 1, op: 1 };

type Stored = { frame: Frame; ext?: string; adj?: Adjust };
function read(regionKey: string): Stored | null {
  try {
    const v = getSetting(key(regionKey));
    return v ? (JSON.parse(v) as Stored) : null;
  } catch {
    return null;
  }
}
const save = (regionKey: string, s: Stored) => setSetting(key(regionKey), JSON.stringify(s));

const folder = (): Directory => {
  const d = new Directory(Paths.document, 'aimap');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
};
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'gebied';
const fileName = (regionKey: string, ext: string) => `${slug(regionKey)}.${ext}`;

const yieldUi = () => new Promise<void>((r) => setTimeout(r, 0));

/** Draws the base pictures, keeps the frame (bounds) for the import and shares both pictures. Returns the size. */
export async function exportAiBase(regionKey: string, regionName: string, area: OsmArea): Promise<{ w: number; h: number; relief: boolean }> {
  const b = areaBounds(area);
  if (!b) throw new Error('Dit gebied heeft geen pistes of liften.');
  const frame = frameFor(b);
  await yieldUi();
  const lines = renderLines(area, frame);
  await yieldUi();
  const rel = renderRelief(terrainHeight, frame);
  let relief = false;
  for (let i = 0; i < rel.px.length; i += 97) if (rel.px[i] !== 235) { relief = true; break; }
  const prev = read(regionKey);
  save(regionKey, { frame, ext: prev?.ext, adj: prev?.adj });
  const base = slug(regionName);
  const f1 = new File(Paths.cache, `${base}-lijnen.png`);
  f1.write(encodePng(frame.w, frame.h, lines.px));
  await Sharing.shareAsync(f1.uri, { mimeType: 'image/png', dialogTitle: 'Kaartbasis (lijnen)' });
  if (relief) {
    const f2 = new File(Paths.cache, `${base}-relief.png`);
    f2.write(encodePng(frame.w, frame.h, rel.px));
    await Sharing.shareAsync(f2.uri, { mimeType: 'image/png', dialogTitle: 'Reliëf' });
  }
  return { w: frame.w, h: frame.h, relief };
}

/** Lets the user pick the finished drawing; it is copied into the app and tied to the exported frame. */
export async function importAiDrawing(regionKey: string, area: OsmArea): Promise<'ok' | 'cancel'> {
  const picked = await File.pickFileAsync({ mimeTypes: ['image/png', 'image/jpeg', 'image/webp'] });
  if (picked.canceled || !picked.result) return 'cancel';
  const src = picked.result;
  const name = (src.name ?? 'x.png').toLowerCase();
  const ext = name.endsWith('.jpg') || name.endsWith('.jpeg') ? 'jpg' : name.endsWith('.webp') ? 'webp' : 'png';
  const prev = read(regionKey);
  let frame = prev?.frame;
  if (!frame) {
    const b = areaBounds(area);
    if (!b) throw new Error('Dit gebied heeft geen pistes of liften.');
    frame = frameFor(b); // same frame as an export of the same area would give
  }
  const dest = new File(folder(), fileName(regionKey, ext));
  if (dest.exists) dest.delete();
  dest.write(await src.bytes());
  save(regionKey, { frame, ext, adj: prev?.adj ?? DEFAULT_ADJUST });
  return 'ok';
}

export function getAiMap(regionKey: string): AiMap | null {
  const s = read(regionKey);
  if (!s?.ext) return null;
  const f = new File(folder(), fileName(regionKey, s.ext));
  if (!f.exists) return null;
  return { frame: s.frame, ext: s.ext, adj: s.adj ?? DEFAULT_ADJUST };
}

export function setAiAdjust(regionKey: string, adj: Adjust): void {
  const s = read(regionKey);
  if (s) save(regionKey, { ...s, adj });
}

export function removeAiMap(regionKey: string): void {
  const s = read(regionKey);
  if (!s) return;
  try {
    if (s.ext) {
      const f = new File(folder(), fileName(regionKey, s.ext));
      if (f.exists) f.delete();
    }
  } catch {
    // ignore
  }
  save(regionKey, { frame: s.frame });
}

/** data: URL of the drawing for the map page (the page cannot read app files). */
export async function aiMapDataUrl(regionKey: string): Promise<string | null> {
  const m = getAiMap(regionKey);
  if (!m) return null;
  const f = new File(folder(), fileName(regionKey, m.ext));
  const mime = m.ext === 'jpg' ? 'image/jpeg' : m.ext === 'webp' ? 'image/webp' : 'image/png';
  return `data:${mime};base64,${await f.base64()}`;
}
