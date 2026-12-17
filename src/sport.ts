// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Ski or snowboard per day. Stored on the session (null = ski); new days get the default from the settings.
export type Sport = 'ski' | 'snowboard';

export const sportOf = (s: { sport?: string | null } | null | undefined): Sport => (s?.sport === 'snowboard' ? 'snowboard' : 'ski');
export const otherSport = (s: Sport): Sport => (s === 'ski' ? 'snowboard' : 'ski');
export const SPORT_EMOJI: Record<Sport, string> = { ski: '⛷️', snowboard: '🏂' };
export const SPORT_NAME: Record<Sport, string> = { ski: 'Ski', snowboard: 'Snowboard' };

/** Question in the morning reminder, for the sport of the day just recorded. */
export const morningTitle = (s: Sport) => (s === 'snowboard' ? 'Goedemorgen! Gaan we snowboarden?' : 'Goedemorgen! Gaan we skiën?');

/** Days per sport, for the season line. */
export function countBySport(sessions: { sport?: string | null }[]): { ski: number; snowboard: number } {
  let snowboard = 0;
  for (const s of sessions) if (s.sport === 'snowboard') snowboard++;
  return { ski: sessions.length - snowboard, snowboard };
}
