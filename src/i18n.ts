// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Dutch and English UI. The app text is written in Dutch; `t()` translates it at display time through the dictionary in
// en.ts (keyed by the Dutch text). Text without an entry stays Dutch, so a missing translation never breaks anything.
import { EN, EN_PATTERNS } from './en';
import { HTML_EN } from './enHtml';

export type LangSetting = 'auto' | 'nl' | 'en';
export type Lang = 'nl' | 'en';

let current: Lang | null = null;
let getSet: ((k: string) => string | null) | null = null;

/** Called once with the settings reader (keeps this file free of the database, so it can be tested in node). */
export function initI18n(read: (k: string) => string | null) {
  getSet = read;
  current = null;
  cache.clear();
}

export function deviceLang(): Lang {
  try {
    const loc = Intl.DateTimeFormat().resolvedOptions().locale || '';
    return loc.toLowerCase().startsWith('nl') ? 'nl' : 'en';
  } catch {
    return 'nl';
  }
}

export function langSetting(): LangSetting {
  const s = getSet ? getSet('lang') : null;
  return s === 'nl' || s === 'en' ? s : 'auto';
}

export function lang(): Lang {
  if (current) return current;
  if (!getSet) return 'nl'; // not initialised (tests, tools): the app's own language
  const s = langSetting();
  current = s === 'auto' ? deviceLang() : s;
  return current;
}

export function setLangForTest(l: Lang | null) {
  current = l;
  cache.clear();
}

/** Locale for dates and numbers. */
export const LOCALE = () => (lang() === 'en' ? 'en-GB' : 'nl-NL');

type Pat = { re: RegExp; en: string; lit: number; order: string[] };
let pats: Pat[] | null = null;
const cache = new Map<string, string>();
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function patterns(): Pat[] {
  if (pats) return pats;
  pats = EN_PATTERNS.map(([nl, en]) => {
    const parts = nl.split(/\{(?:\d+|d)\}/);
    const caps = nl.match(/\{(\d+|d)\}/g) ?? [];
    const re = new RegExp('^' + parts.map(esc).join('([\\s\\S]*?)') + '$');
    const order = caps.map((c) => c.slice(1, -1));
    return { re, en, lit: parts.join('').length, order };
  }).sort((a, b) => b.lit - a.lit);
  return pats;
}

function translate(core: string): string {
  const hit = EN[core];
  if (hit !== undefined) return hit;
  for (const p of patterns()) {
    const m = p.re.exec(core);
    if (!m) continue;
    // captures are in the order of the Dutch pattern; the English text refers to them by name ({0}, {1}, {d})
    const val: Record<string, string> = {};
    p.order.forEach((name, i) => (val[name] = translateText(m[i + 1])));
    return p.en.replace(/\{(\d+|d)\}/g, (_, k) => val[k] ?? '');
  }
  return core;
}

function translateText(s: string): string {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s)!;
  if (!m[2]) return s;
  const core = m[2].replace(/\s+/g, ' ');
  return m[1] + translate(core).replace(/\bkm\/u\b/g, 'km/h') + m[3];
}

/** Translate one piece of UI text (Dutch in, language of the setting out). Numbers, names and unknown text stay as they are. */
export function t(s: string): string {
  if (typeof s !== 'string' || lang() === 'nl') return s;
  const c = cache.get(s);
  if (c !== undefined) return c;
  const out = translateText(s);
  if (cache.size > 4000) cache.clear();
  cache.set(s, out);
  return out;
}

/** Translate the strings inside React children (a string, or an array of strings and elements). */
export function tc<C>(children: C): C {
  if (lang() === 'nl') return children;
  if (typeof children === 'string') return t(children) as unknown as C;
  if (Array.isArray(children)) return children.map((c) => (typeof c === 'string' ? t(c) : c)) as unknown as C;
  return children;
}

/** Change the language setting (the caller stores it and redraws). */
export function setLang(l: LangSetting) {
  current = l === 'auto' ? deviceLang() : l;
  cache.clear();
}

/** Dictionary for the texts inside the map pages: empty in Dutch. */
export const htmlDict = (): Record<string, string> => (lang() === 'en' ? HTML_EN : {});
