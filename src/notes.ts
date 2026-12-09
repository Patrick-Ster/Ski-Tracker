// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Your own notes per ski day: stars, snow, who you skied with, a few words. Stored as setting note:<id>
// (so they go along in the backup with the other settings).
import { getSetting, setSetting } from './db';
import { EMPTY_NOTE, type DayNote } from './notesCore';

export * from './notesCore';

export function getNote(id: number): DayNote {
  try {
    return { ...EMPTY_NOTE, ...(JSON.parse(getSetting(`note:${id}`) ?? 'null') ?? {}) };
  } catch {
    return { ...EMPTY_NOTE };
  }
}
export function saveNote(id: number, n: DayNote): void {
  setSetting(`note:${id}`, JSON.stringify(n));
}

