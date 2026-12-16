// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { OsmArea } from '../pistes';
import { buildPisteMapHtml } from '../pisteMapHtml';
import type { Leg } from '../route';

export type MapRoute = { legs: Leg[]; stops?: { lat: number; lon: number; label: string }[] };
import { useTheme } from '../theme';

export type MapPick = { t: 'p' | 'l' | 'h'; i: number } | { t: 'pt'; a: number; o: number };

/** Piste map page; position, start and route are pushed in without reloading the page. */
export default function PisteMap({
  area,
  height,
  pos,
  start,
  route,
  focus,
  onDest,
  onLift,
  onStart,
  nav = false,
  hiLeg,
  fitTick,
  overlay,
}: {
  area: OsmArea;
  height: number;
  pos: { lat: number; lon: number; acc: number } | null;
  start: [number, number] | null;
  route: MapRoute | null;
  nav?: boolean;
  hiLeg?: number;
  fitTick?: number;
  /** AI-drawn picture under the pistes: data URL (sent once) plus bounds and opacity (cheap to change) */
  overlay?: { url: string; bounds: [number, number, number, number]; op: number } | null;
  focus: { i: number; n: number } | null;
  onDest?: (p: MapPick) => void;
  onLift?: (i: number) => void;
  onStart?: (ll: [number, number]) => void;
}) {
  const t = useTheme();
  const html = useMemo(() => buildPisteMapHtml(area, t), [area, t]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ref = useRef<any>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(false), [html]);
  const js = (code: string) => ref.current?.injectJavaScript(`try{${code}}catch(e){};true;`);
  useEffect(() => {
    if (ready && pos) js(`setPos(${pos.lat},${pos.lon},${Math.round(pos.acc)})`);
  }, [ready, pos]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (ready) js(`setStart(${start ? JSON.stringify(start) : 'null'})`);
  }, [ready, start]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!ready) return;
    const r = route
      ? {
          legs: route.legs.map((l) => ({ k: l.kind, d: l.diff, p: l.pts.map(([a, o]) => [+a.toFixed(5), +o.toFixed(5)]) })),
          s: (route.stops ?? []).map((x) => [x.lat, x.lon, x.label]),
        }
      : null;
    js(`setRoute(${JSON.stringify(r)})`);
  }, [ready, route]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (ready) js(`setNav(${nav ? 'true' : 'false'})`);
  }, [ready, nav]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (ready && hiLeg != null) js(`hiLeg(${hiLeg})`);
  }, [ready, hiLeg, route]); // eslint-disable-line react-hooks/exhaustive-deps
  const ovUrl = overlay?.url ?? null;
  useEffect(() => {
    if (ready) js(`setOverlayImage(${ovUrl ? JSON.stringify(ovUrl) : 'null'},${JSON.stringify(overlay?.bounds ?? [0, 0, 0, 0])},${overlay?.op ?? 1})`);
  }, [ready, ovUrl]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (ready && overlay) js(`setOverlayGeo(${JSON.stringify(overlay.bounds)},${overlay.op})`);
  }, [ready, overlay?.bounds, overlay?.op]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (ready && fitTick) js('fitRoute()');
  }, [ready, fitTick]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (ready && focus) js(`focusLeg(${focus.i})`);
  }, [ready, focus]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={{ height, overflow: 'hidden', borderRadius: t.radius, borderWidth: t.borderWidth, borderColor: t.c.border, backgroundColor: t.c.surface }}>
      <WebView
        ref={ref}
        key={html.length}
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://github.com/Patrick-Ster/Ski-Tracker/' }}
        style={{ flex: 1, backgroundColor: 'transparent' }}
        domStorageEnabled
        cacheEnabled
        cacheMode="LOAD_CACHE_ELSE_NETWORK"
        nestedScrollEnabled
        onMessage={(e) => {
          try {
            const m = JSON.parse(e.nativeEvent.data) as { ready?: number; dest?: MapPick; start?: [number, number]; lift?: number };
            if (m.ready) setReady(true);
            if (m.dest) onDest?.(m.dest);
            if (typeof m.lift === 'number') onLift?.(m.lift);
            if (m.start) onStart?.(m.start);
          } catch {
            // ignore
          }
        }}
      />
    </View>
  );
}
