// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Image to share (WhatsApp, Instagram): the day's route drawn from the GPS points (no map tiles,
// so no third-party map in the picture) and the main numbers, in the chosen theme.
// Captured with react-native-view-shot at 1080 × 1350 (4:5).
import { forwardRef, useMemo } from 'react';
import { Text, View } from 'react-native';
import Svg, { Polyline, Rect } from 'react-native-svg';
import type { Analysis } from '../analysis';
import { useTheme } from '../theme';

export const CARD_W = 360;
export const CARD_H = 450;

type Props = { analysis: Analysis; title: string; subtitle: string; kcal: number | null };

const nl = (n: number, d = 0) => n.toLocaleString('nl-NL', { minimumFractionDigits: d, maximumFractionDigits: d });

function routeLines(a: Analysis, w: number, h: number) {
  const pts = a.points;
  if (pts.length < 2) return [];
  let s = 90, n = -90, west = 180, e = -180;
  for (const p of pts) {
    s = Math.min(s, p.lat);
    n = Math.max(n, p.lat);
    west = Math.min(west, p.lon);
    e = Math.max(e, p.lon);
  }
  const kx = Math.cos((((s + n) / 2) * Math.PI) / 180);
  const spanX = Math.max(1e-6, (e - west) * kx);
  const spanY = Math.max(1e-6, n - s);
  const scale = Math.min(w / spanX, h / spanY);
  const ox = (w - spanX * scale) / 2;
  const oy = (h - spanY * scale) / 2;
  const xy = (i: number) => `${(ox + (pts[i].lon - west) * kx * scale).toFixed(1)},${(oy + (n - pts[i].lat) * scale).toFixed(1)}`;
  const kind = new Array<number>(pts.length).fill(0);
  a.segments.forEach((sg) => {
    for (let i = sg.start; i <= sg.end; i++) kind[i] = sg.kind === 'run' ? 1 : 2;
  });
  const step = Math.max(1, Math.floor(pts.length / 900));
  const lines: { kind: number; pts: string }[] = [];
  let cur = null as { kind: number; pts: string[] } | null;
  for (let i = 0; i < pts.length; i += step) {
    if (!cur || cur.kind !== kind[i]) {
      const prev: string | undefined = cur ? cur.pts[cur.pts.length - 1] : undefined;
      if (cur) lines.push({ kind: cur.kind, pts: cur.pts.join(' ') });
      cur = { kind: kind[i], pts: prev ? [prev] : [] };
    }
    cur.pts.push(xy(i));
  }
  if (cur) lines.push({ kind: cur.kind, pts: cur.pts.join(' ') });
  return lines.filter((l) => l.pts.includes(' '));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ShareCard = forwardRef<any, Props>(function ShareCard({ analysis, title, subtitle, kcal }, ref) {
  const t = useTheme();
  const st = analysis.stats;
  const mapW = CARD_W - 40;
  const mapH = 170;
  const lines = useMemo(() => routeLines(analysis, mapW - 16, mapH - 16), [analysis, mapW]);
  const dark = t.dark || t.id === 'pistebord';
  const bg = t.id === 'pistebord' ? '#0A0A0A' : t.c.bg;
  const fg = dark ? '#FFFFFF' : t.c.text;
  const muted = dark ? '#B8C0C8' : t.c.muted;
  const accent = t.id === 'pistebord' ? '#FF3B42' : t.c.accent;
  const run = t.id === 'pistebord' ? '#FF3B42' : t.c.run;
  const lift = t.id === 'pistebord' ? '#FFFFFF' : t.c.lift;
  const panel = t.id === 'pistebord' ? '#1A1A1A' : t.c.surface;
  const f = t.f;
  const up = (s: string) => (t.upper ? s.toUpperCase() : s);

  const big: [string, string][] = [
    [nl(st.descent), up('m omlaag')],
    [nl(st.maxSpeed * 3.6, 1), up('km/u top')],
    [String(st.runs), up('afdalingen')],
  ];
  const small: [string, string][] = [
    [`${nl(st.skiDistance / 1000, 1)} km`, up('geskied')],
    [st.maxAlt != null ? `${nl(st.maxAlt)} m` : '–', up('hoogste punt')],
    [`${Math.floor(st.runTime / 3600)}:${String(Math.floor((st.runTime % 3600) / 60)).padStart(2, '0')}`, up('op de piste')],
    [kcal != null ? `≈ ${nl(kcal)}` : '–', up('kcal')],
  ];

  return (
    <View ref={ref} collapsable={false} style={{ width: CARD_W, height: CARD_H, backgroundColor: bg, padding: 20 }}>
      <Text style={{ fontFamily: f.semibold, fontSize: 10, letterSpacing: 2, color: accent }}>SKITRACKER</Text>
      <Text numberOfLines={1} style={{ fontFamily: f.heading, fontSize: 24, color: fg, marginTop: 2, textTransform: t.upper ? 'uppercase' : 'none' }}>
        {title}
      </Text>
      <Text style={{ fontFamily: f.body, fontSize: 12, color: muted }}>{subtitle}</Text>

      <View style={{ marginTop: 12, height: mapH, borderRadius: t.radius - 4, backgroundColor: panel, padding: 8, overflow: 'hidden' }}>
        <Svg width={mapW - 16} height={mapH - 16}>
          <Rect x={0} y={0} width={mapW - 16} height={mapH - 16} fill="transparent" />
          {lines.map((l, i) => (
            <Polyline
              key={i}
              points={l.pts}
              fill="none"
              stroke={l.kind === 1 ? run : l.kind === 2 ? lift : muted}
              strokeWidth={l.kind === 1 ? 3 : 1.5}
              strokeDasharray={l.kind === 2 ? '4 4' : undefined}
              strokeLinejoin="round"
              strokeLinecap="round"
              opacity={l.kind === 0 ? 0.5 : 1}
            />
          ))}
        </Svg>
      </View>

      <View style={{ flexDirection: 'row', marginTop: 14 }}>
        {big.map(([v, c], i) => (
          <View key={c} style={{ flex: 1 }}>
            <Text style={{ fontFamily: f.display, fontSize: 30, color: i === 0 ? accent : fg }}>{v}</Text>
            <Text style={{ fontFamily: f.medium, fontSize: 10, color: muted, letterSpacing: t.upper ? 1 : 0 }}>{c}</Text>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', marginTop: 12, borderTopWidth: 1, borderColor: dark ? '#333B44' : t.c.divider, paddingTop: 10 }}>
        {small.map(([v, c]) => (
          <View key={c} style={{ flex: 1 }}>
            <Text style={{ fontFamily: f.semibold, fontSize: 15, color: fg }}>{v}</Text>
            <Text style={{ fontFamily: f.body, fontSize: 9, color: muted }}>{c}</Text>
          </View>
        ))}
      </View>
    </View>
  );
});

export default ShareCard;
