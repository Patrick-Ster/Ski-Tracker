// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
import { t as tr } from './i18n';
import { createContext, useContext } from 'react';
export type ThemeId = 'gletsjer' | 'pistebord' | 'topokaart';

export type Theme = {
  id: ThemeId;
  name: string;
  tagline: string;
  dark: boolean;
  c: {
    bg: string;
    surface: string; // cards
    border: string; // card border (transparent when none)
    divider: string;
    text: string;
    muted: string; // secondary text, >= 4.5:1 on bg and surface
    accent: string; // highlighted data
    rec: string; // recording / stop
    recSoftBg: string;
    recSoftText: string;
    primary: string; // primary button
    onPrimary: string;
    secondary: string; // secondary button
    onSecondary: string;
    hero: string; // background of the big speed block
    onHero: string;
    heroMuted: string;
    run: string;
    lift: string;
    other: string;
    profileFill: string;
    contour: string;
    pisteBlue: string;
    pisteRed: string;
    pisteBlack: string;
    pisteBlackBorder: string;
    pisteGreen: string;
    pisteOrange: string; // freeride / extreme
    good: string; // success / arrived banner
    star: string; // rating stars
    speed: [string, string, string, string, string]; // map colours <15, 15-30, 30-45, 45-60, 60+ km/h
  };
  f: {
    display: string; // big numbers
    heading: string;
    body: string;
    medium: string;
    semibold: string;
  };
  upper: boolean; // labels in capitals (Pistebord)
  radius: number;
  borderWidth: number;
  contours: boolean; // contour-line decoration (Topokaart)
  darkMap: boolean;
  scale?: number; // text size factor (sun mode)
};

export const THEMES: Record<ThemeId, Theme> = {
  gletsjer: {
    id: 'gletsjer',
    name: 'Gletsjer',
    tagline: 'Donker, hoog contrast, zuinig op OLED',
    dark: true,
    c: {
      bg: '#0B1117',
      surface: '#141C25',
      border: 'transparent',
      divider: '#232E3A',
      text: '#F2F6FA',
      muted: '#9AA8B6',
      accent: '#5CD3FF',
      rec: '#FF8A3D',
      recSoftBg: '#2A1508',
      recSoftText: '#FFB27D',
      primary: '#5CD3FF',
      onPrimary: '#06222E',
      secondary: '#1C2530',
      onSecondary: '#F2F6FA',
      hero: '#0B1117',
      onHero: '#5CD3FF',
      heroMuted: '#9AA8B6',
      run: '#5CD3FF',
      lift: '#FF8A3D',
      other: '#55616D',
      profileFill: '#12303D',
      contour: '#1C2733',
      pisteBlue: '#3E8EF7',
      pisteRed: '#E5484D',
      pisteBlack: '#05080B',
      pisteBlackBorder: '#F2F6FA',
      pisteGreen: '#3FBF6B',
      pisteOrange: '#FFA54F',
      good: '#1E8E3E',
      star: '#F5B301',
      speed: ['#3B6FB6', '#55A868', '#E1C340', '#F08A24', '#C8102E'],
    },
    f: { display: 'SG-700', heading: 'SG-700', body: 'Inter-400', medium: 'Inter-500', semibold: 'Inter-600' },
    upper: false,
    radius: 16,
    borderWidth: 0,
    contours: false,
    darkMap: true,
  },
  pistebord: {
    id: 'pistebord',
    name: 'Pistebord',
    tagline: 'Zwart op wit, het best leesbaar in de zon',
    dark: false,
    c: {
      bg: '#FFFFFF',
      surface: '#FFFFFF',
      border: '#0A0A0A',
      divider: '#D0D0D0',
      text: '#0A0A0A',
      muted: '#4A4A4A',
      accent: '#B3141C',
      rec: '#D7262E',
      recSoftBg: '#FFFFFF',
      recSoftText: '#B3141C',
      primary: '#0A0A0A',
      onPrimary: '#FFFFFF',
      secondary: '#FFFFFF',
      onSecondary: '#0A0A0A',
      hero: '#0A0A0A',
      onHero: '#FFFFFF',
      heroMuted: '#D9D9D9',
      run: '#D7262E',
      lift: '#0A0A0A',
      other: '#9A9A9A',
      profileFill: '#F1F3F5',
      contour: '#E4E7EA',
      pisteBlue: '#0057B8',
      pisteRed: '#D7262E',
      pisteBlack: '#0A0A0A',
      pisteBlackBorder: '#0A0A0A',
      pisteGreen: '#1E8E3E',
      pisteOrange: '#E8731A',
      good: '#1E8E3E',
      star: '#F5B301',
      speed: ['#3B6FB6', '#55A868', '#E1C340', '#F08A24', '#C8102E'],
    },
    f: { display: 'Archivo-900', heading: 'Archivo-900', body: 'Archivo-500', medium: 'Archivo-700', semibold: 'Archivo-800' },
    upper: true,
    radius: 12,
    borderWidth: 2,
    contours: false,
    darkMap: false,
  },
  topokaart: {
    id: 'topokaart',
    name: 'Topokaart',
    tagline: 'Warm als een wandelkaart, met hoogtelijnen',
    dark: false,
    c: {
      bg: '#F3F0E8',
      surface: '#FFFFFF',
      border: '#D8D0BD',
      divider: '#D8D0BD',
      text: '#1F2A24',
      muted: '#55625A',
      accent: '#2F5D46',
      rec: '#B44C1B',
      recSoftBg: 'transparent',
      recSoftText: '#B44C1B',
      primary: '#2F5D46',
      onPrimary: '#FFFFFF',
      secondary: '#FFFFFF',
      onSecondary: '#1F2A24',
      hero: 'transparent',
      onHero: '#1F2A24',
      heroMuted: '#55625A',
      run: '#B44C1B',
      lift: '#2F5D46',
      other: '#A39A86',
      profileFill: '#E6EDE6',
      contour: '#D8D0BD',
      pisteBlue: '#1E5AA8',
      pisteRed: '#C62828',
      pisteBlack: '#1F2A24',
      pisteBlackBorder: '#1F2A24',
      pisteGreen: '#3A7D44',
      pisteOrange: '#C8701E',
      good: '#1E8E3E',
      star: '#F5B301',
      speed: ['#3B6FB6', '#55A868', '#E1C340', '#F08A24', '#C8102E'],
    },
    f: { display: 'BarlowC-700', heading: 'BarlowC-700', body: 'Barlow-400', medium: 'Barlow-500', semibold: 'Barlow-600' },
    upper: false,
    radius: 14,
    borderWidth: 1,
    contours: true,
    darkMap: false,
  },
};

export const DEFAULT_THEME: ThemeId = 'pistebord';

export const ThemeContext = createContext<Theme>(THEMES[DEFAULT_THEME]);
export const useTheme = () => useContext(ThemeContext);

/** Label text: capitals in Pistebord, as written elsewhere. */
export const label = (t: Theme, s: string) => (t.upper ? tr(s).toUpperCase() : s);

/**
 * Sun mode: the chosen style with extra-large text and the highest contrast (secondary text as dark as
 * the main text), for reading the phone in bright sun with sunglasses.
 */
export function sunMode(t: Theme): Theme {
  return {
    ...t,
    scale: 1.15,
    c: {
      ...t.c,
      text: t.dark ? '#FFFFFF' : '#000000',
      muted: t.dark ? '#E0E0E0' : '#1A1A1A',
      divider: t.dark ? '#8A8A8A' : '#6A6A6A',
      border: t.dark ? '#FFFFFF' : '#000000',
    },
    borderWidth: Math.max(2, t.borderWidth),
  };
}

/** Accent per stats section, so Snelheid / Afstand / Hoogte / Afdalingen / Tijd don't all look the same. */
export type Tone = 'speed' | 'distance' | 'height' | 'runs' | 'time';
const TONES: Record<ThemeId, Record<Tone, string>> = {
  gletsjer: { speed: '#FF8A3D', distance: '#5CD3FF', height: '#6FDDA0', runs: '#C3A2FF', time: '#F2C94C' },
  pistebord: { speed: '#B3141C', distance: '#0057B8', height: '#1E7A3A', runs: '#6B3FA0', time: '#8A5A00' },
  topokaart: { speed: '#B44C1B', distance: '#1E5AA8', height: '#2F5D46', runs: '#6E4A8C', time: '#7A5B12' },
};
export const toneColor = (t: Theme, tone: Tone) => TONES[t.id][tone];
/** Same colour as a translucent tint for card backgrounds. */
export const toneTint = (t: Theme, tone: Tone) => TONES[t.id][tone] + (t.dark ? '24' : '14');
