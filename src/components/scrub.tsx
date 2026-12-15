// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Touch a chart and slide: a line with time, altitude and speed at that moment.
// Vertical swipes are handed back to the ScrollView.
import { t as tr } from '../i18n';
import { useMemo, useRef, useState } from 'react';
import { PanResponder, Text, View } from 'react-native';
import { Line } from 'react-native-svg';
import type { Analysis } from '../analysis';
import { clock } from '../analysis';
import { useTheme } from '../theme';

/** Enough data for a chart: two minutes and twenty points. */
export const enoughForChart = (a: Analysis) =>
  a.points.length >= 20 && a.points[a.points.length - 1].t - a.points[0].t >= 120000;

export function useScrub(left: number, width: number) {
  const [x, setX] = useState<number | null>(null);
  const hide = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bounds = useRef({ left, width });
  bounds.current = { left, width };
  const set = (px: number) => {
    const { left: l, width: w } = bounds.current;
    setX(Math.min(l + w, Math.max(l, px)));
  };
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderTerminationRequest: (_, g) => Math.abs(g.dy) > Math.abs(g.dx) * 1.5,
        onPanResponderGrant: (e) => {
          if (hide.current) clearTimeout(hide.current);
          set(e.nativeEvent.locationX);
        },
        onPanResponderMove: (e) => set(e.nativeEvent.locationX),
        onPanResponderRelease: () => {
          hide.current = setTimeout(() => setX(null), 2500);
        },
        onPanResponderTerminate: () => setX(null),
      }),
    [],
  );
  return { x, handlers: responder.panHandlers };
}

/** Index of the point closest in time (points sorted by t). */
export function indexAt(a: Analysis, t: number): number {
  let lo = 0;
  let hi = a.points.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (a.points[mid].t < t) lo = mid;
    else hi = mid;
  }
  return Math.abs(a.points[lo].t - t) <= Math.abs(a.points[hi].t - t) ? lo : hi;
}

export function ScrubLine({ x, top, bottom }: { x: number; top: number; bottom: number }) {
  const t = useTheme();
  return <Line x1={x} x2={x} y1={top} y2={bottom} stroke={t.c.text} strokeWidth={1} strokeDasharray="3 3" />;
}

/** Small label above the chart that follows the finger. */
export function ScrubLabel({ x, width, a, i }: { x: number; width: number; a: Analysis; i: number }) {
  const t = useTheme();
  const p = a.points[i];
  const w = 150;
  const left = Math.min(width - w, Math.max(0, x - w / 2));
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: -6,
        left,
        width: w,
        paddingVertical: 3,
        borderRadius: 8,
        backgroundColor: t.c.text,
        alignItems: 'center',
      }}
    >
      <Text style={{ color: t.c.bg, fontFamily: t.f.semibold, fontSize: 12 }}>
        {tr(`${clock(p.t)} · ${Math.round(a.alt[i])} m · ${Math.round(a.speed[i] * 3.6)} km/u`)}
      </Text>
    </View>
  );
}
