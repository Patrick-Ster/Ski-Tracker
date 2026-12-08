// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
import { createContext, useContext } from 'react';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Archivo_500Medium } from '@expo-google-fonts/archivo/500Medium';
import { Archivo_700Bold } from '@expo-google-fonts/archivo/700Bold';
import { Archivo_800ExtraBold } from '@expo-google-fonts/archivo/800ExtraBold';
import { Archivo_900Black } from '@expo-google-fonts/archivo/900Black';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { Barlow_400Regular } from '@expo-google-fonts/barlow/400Regular';
import { Barlow_500Medium } from '@expo-google-fonts/barlow/500Medium';
import { Barlow_600SemiBold } from '@expo-google-fonts/barlow/600SemiBold';

// Font files bundled in the app (works offline). Keys become fontFamily names.
export const FONTS = {
  'SG-700': SpaceGrotesk_700Bold,
  'Inter-400': Inter_400Regular,
  'Inter-500': Inter_500Medium,
  'Inter-600': Inter_600SemiBold,
  'Archivo-500': Archivo_500Medium,
  'Archivo-700': Archivo_700Bold,
  'Archivo-800': Archivo_800ExtraBold,
  'Archivo-900': Archivo_900Black,
  'BarlowC-700': BarlowCondensed_700Bold,
  'Barlow-400': Barlow_400Regular,
  'Barlow-500': Barlow_500Medium,
  'Barlow-600': Barlow_600SemiBold,
};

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
export const label = (t: Theme, s: string) => (t.upper ? s.toUpperCase() : s);
