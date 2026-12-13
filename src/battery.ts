// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Asks Android to let SkiTracker run in the background without battery restrictions (the system dialog
// "Allow SkiTracker to always run in the background?") and opens the battery settings pages.
import { Linking, Platform } from 'react-native';
import { ActivityAction, startActivityAsync } from 'expo-intent-launcher';
import { getSetting, setSetting } from './db';

const PACKAGE = 'nl.skitracker.app';

/** Shows the system dialog. 'allowed' when the user tapped Allow. */
export async function requestUnrestricted(): Promise<'allowed' | 'denied' | 'error'> {
  if (Platform.OS !== 'android') return 'error';
  try {
    const r = await startActivityAsync(ActivityAction.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, { data: `package:${PACKAGE}` });
    const ok = r.resultCode === -1; // Activity.RESULT_OK
    setSetting('batteryAsked', '1');
    setSetting('batteryAllowed', ok ? '1' : '0');
    return ok ? 'allowed' : 'denied';
  } catch {
    return 'error';
  }
}

/** The list of apps with their battery optimisation (works without any extra permission). */
export function openBatteryList(): void {
  startActivityAsync(ActivityAction.IGNORE_BATTERY_OPTIMIZATION_SETTINGS).catch(() => Linking.openSettings());
}

export const batteryAsked = () => getSetting('batteryAsked') === '1';
export const batteryAllowed = () => getSetting('batteryAllowed') === '1';
