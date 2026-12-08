// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Background GPS tracking. Imported from index.ts so the task is defined at module scope,
// also when Android starts the JS runtime headless for a location update.
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { addPoints, endSession, getActiveSessionId, startSession } from './db';
import type { Point } from './analysis';
import { onNewPoints, requestNotificationPermission } from './notify';

export const LOCATION_TASK = 'ski-location-task';

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(LOCATION_TASK, async ({ data, error }) => {
  if (error || !data) return;
  const sessionId = getActiveSessionId();
  if (sessionId == null) return;
  const pts: Point[] = data.locations.map((l) => ({
    t: l.timestamp,
    lat: l.coords.latitude,
    lon: l.coords.longitude,
    alt: l.coords.altitude,
    acc: l.coords.accuracy,
    spd: l.coords.speed,
  }));
  try {
    addPoints(sessionId, pts);
    await onNewPoints(sessionId, pts);
  } catch {
    // never let a storage or notification error kill the location service
  }
});

export type PermissionResult = { ok: boolean; background: boolean; message?: string };

export async function requestPermissions(): Promise<PermissionResult> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted')
    return { ok: false, background: false, message: 'Locatietoestemming is nodig om te kunnen tracken.' };
  // A foreground service started from the app keeps working with "while in use";
  // "always" is a safety net for when Android restarts the service.
  await requestNotificationPermission();
  const bg = await Location.requestBackgroundPermissionsAsync().catch(() => ({ status: 'denied' }));
  return { ok: true, background: bg.status === 'granted' };
}

export async function isTracking(): Promise<boolean> {
  return Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false);
}

async function startUpdates() {
  await Location.startLocationUpdatesAsync(LOCATION_TASK, {
    accuracy: Location.Accuracy.BestForNavigation,
    timeInterval: 2000, // ms
    distanceInterval: 0,
    pausesUpdatesAutomatically: false,
    activityType: Location.LocationActivityType.Fitness,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: 'SkiTracker neemt op',
      notificationBody: 'Je dag wordt bijgehouden. Open de app om te stoppen.',
      notificationColor: '#1565c0',
      killServiceOnDestroy: false,
    },
  });
}

export async function startTracking(): Promise<void> {
  if (getActiveSessionId() == null) startSession();
  await startUpdates();
}

/** After an app restart: if a session is active but the service is gone, start it again. */
export async function resumeIfNeeded(): Promise<void> {
  if (getActiveSessionId() != null && !(await isTracking())) {
    const fg = await Location.getForegroundPermissionsAsync();
    if (fg.status === 'granted') await startUpdates();
  }
}

export async function stopTracking(): Promise<void> {
  if (await isTracking()) await Location.stopLocationUpdatesAsync(LOCATION_TASK);
  endSession();
}
