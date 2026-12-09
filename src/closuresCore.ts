// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Closed lifts and pistes: marked by hand for today, and lifts that are outside their OSM opening hours.
// Pure (no database), so it can be tested in Node.

/** Local date as YYYY-MM-DD. */
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

type Stored = { date: string; keys: string[] };

/** Keys marked closed today. A mark from an earlier day no longer counts. */
export function closedKeys(raw: string | null, today: string): Set<string> {
  try {
    const s = JSON.parse(raw ?? 'null') as Stored | null;
    return s && s.date === today && Array.isArray(s.keys) ? new Set(s.keys) : new Set();
  } catch {
    return new Set();
  }
}
/** The stored value after switching one key between open and closed (today). */
export function toggleClosed(raw: string | null, key: string, today: string): string {
  const cur = closedKeys(raw, today);
  if (!cur.delete(key)) cur.add(key);
  return JSON.stringify({ date: today, keys: [...cur] } satisfies Stored);
}

// --- OSM opening_hours (the simple part of the syntax) ---------------------------------------------
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']; // index = Date.getDay()

/** Expands "Dec-Mar,Jun" / "Mo-Fr,Su" into the set of indexes; null when it is not that kind of token. */
function span(tok: string, names: string[]): Set<number> | null {
  const out = new Set<number>();
  for (const part of tok.split(',')) {
    const m = /^([A-Za-z]{2,3})(?:-([A-Za-z]{2,3}))?$/.exec(part);
    if (!m) return null;
    const a = names.indexOf(m[1]);
    const b = m[2] ? names.indexOf(m[2]) : a;
    if (a < 0 || b < 0) return null;
    for (let i = a; ; i = (i + 1) % names.length) {
      out.add(i);
      if (i === b) break;
    }
  }
  return out;
}

type Rule = { months: Set<number> | null; days: Set<number> | null; times: [number, number][] | null; off: boolean };

export function parseHours(s: string): Rule[] | null {
  const rules: Rule[] = [];
  for (const raw of s.split(';')) {
    const rule: Rule = { months: null, days: null, times: null, off: false };
    const toks = raw.trim().split(/\s+/).filter(Boolean);
    if (!toks.length) continue;
    for (const tok of toks) {
      if (tok === 'off' || tok === 'closed') rule.off = true;
      else if (tok === '24/7') rule.times = [[0, 1440]];
      else if (/^\d{1,2}:\d{2}-\d{1,2}:\d{2}(,\d{1,2}:\d{2}-\d{1,2}:\d{2})*$/.test(tok)) {
        rule.times = (rule.times ?? []).concat(
          tok.split(',').map((r) => {
            const [a, b] = r.split('-').map((x) => x.split(':').map(Number));
            return [a[0] * 60 + a[1], b[0] * 60 + b[1]] as [number, number];
          }),
        );
      } else {
        const mo = span(tok, MONTHS);
        const dy = mo ? null : span(tok, DAYS);
        if (mo) rule.months = mo;
        else if (dy) rule.days = dy;
        else return null; // PH, sunrise, week numbers, comments, ...: do not guess
      }
    }
    if (!rule.times && !rule.off) return null;
    rules.push(rule);
  }
  return rules.length ? rules : null;
}

/** true/false: open or closed at that moment. null: unknown (no tag, too complex, or outside the season). */
export function openAt(hours: string | undefined, at: Date): boolean | null {
  if (!hours) return null;
  const rules = parseHours(hours);
  if (!rules) return null;
  const minute = at.getHours() * 60 + at.getMinutes();
  let res: boolean | null = null;
  for (const r of rules) {
    if (r.months && !r.months.has(at.getMonth())) continue;
    if (r.days && !r.days.has(at.getDay())) continue;
    res = r.off ? false : r.times!.some(([a, b]) => (a <= b ? minute >= a && minute < b : minute >= a || minute < b));
  }
  return res; // no rule for this date: unknown, so a wrong tag can never block a route
}

/** Opening hours in a short Dutch form for display: the raw tag, with the English day names translated. */
export function hoursLabel(hours: string): string {
  const nl: Record<string, string> = { Mo: 'ma', Tu: 'di', We: 'wo', Th: 'do', Fr: 'vr', Sa: 'za', Su: 'zo', off: 'dicht', Jan: 'jan', Feb: 'feb', Mar: 'mrt', Apr: 'apr', May: 'mei', Jun: 'jun', Jul: 'jul', Aug: 'aug', Sep: 'sep', Oct: 'okt', Nov: 'nov', Dec: 'dec' };
  return hours.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|off|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, (m) => nl[m]);
}
