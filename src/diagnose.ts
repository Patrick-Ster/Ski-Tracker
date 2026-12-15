// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// "Meld een probleem": builds a diagnosis text and a prefilled GitHub issue link. No locations, names or addresses go in.

const ISSUES = 'https://github.com/Patrick-Ster/Ski-Tracker/issues/new';

export type Diag = {
  version: string;
  android: string;
  device: string;
  battery: string; // 'onbeperkt' | 'niet ingesteld' | ...
  gps: string; // last GPS health line of the latest day, or ''
  lang: string;
};

export const diagText = (d: Diag): string =>
  [`App: ${d.version}`, `Android: ${d.android}`, `Toestel: ${d.device}`, `Batterij: ${d.battery}`, `Taal: ${d.lang}`, d.gps ? `GPS laatste dag: ${d.gps}` : ''].filter(Boolean).join('\n');

/** Prefilled new-issue link; GitHub caps the URL length, so the text stays short. */
export function issueUrl(d: Diag, what = ''): string {
  const body = `${what ? what + '\n\n' : 'Wat ging er mis?\n\n\n'}---\n${diagText(d)}`;
  return `${ISSUES}?title=${encodeURIComponent('Probleem: ')}&body=${encodeURIComponent(body)}`;
}
