// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Image to share (WhatsApp, Instagram): the day's route drawn from the GPS points (no map tiles,
// so no third-party map in the picture) and the main numbers, in the chosen theme.
// Captured with react-native-view-shot at 1080 × 1350 (4:5).
import { LOCALE, t as tr, tc } from '../i18n';
import { forwardRef, useMemo } from 'react';
import { Image, Text, TextProps, View } from 'react-native';
import Svg, { Defs, LinearGradient, Polyline, Rect, Stop } from 'react-native-svg';
import type { Analysis } from '../analysis';
import { useTheme } from '../theme';

/** Text in the picture ignores the phone's font-size setting, so the card always looks the same. */
const Tx = ({ children, ...p }: TextProps) => (
  <Text allowFontScaling={false} {...p}>
    {tc(children)}
  </Text>
);

export const CARD_W = 360;
export const CARD_H = 450;
export const KAART_H = 540;
export type ShareVariant = 'kaart' | 'story' | 'foto';
/** Height of the card on screen; captured at 3× (1080 wide). Story = 9:16. */
export const cardHeight = (v: ShareVariant) => (v === 'story' ? 640 : v === 'kaart' ? KAART_H : CARD_H);

/** A piste skied that day, with how often and the top speed on it (km/h). */
export type SharePiste = { name: string; diff: string | null; n: number; top: number };

type Props = { analysis: Analysis; title: string; subtitle: string; kcal: number | null; variant?: ShareVariant; photoUri?: string | null; pistes?: SharePiste[] };

const nl = (n: number, d = 0) => n.toLocaleString(LOCALE(), { minimumFractionDigits: d, maximumFractionDigits: d });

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
const ShareCard = forwardRef<any, Props>(function ShareCard({ analysis, title, subtitle, kcal, variant = 'kaart', photoUri, pistes = [] }, ref) {
  const t = useTheme();
  const st = analysis.stats;
  const mapW = CARD_W - 40;
  const mapH = variant === 'story' ? 220 : 150;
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
  const dot = (d: string | null) =>
    d === 'novice' ? t.c.pisteGreen : d === 'easy' ? t.c.pisteBlue : d === 'intermediate' ? t.c.pisteRed : d === 'advanced' || d === 'expert' ? (dark ? '#FFFFFF' : t.c.pisteBlack) : d === 'freeride' || d === 'extreme' ? t.c.pisteOrange : muted;
  const rows = variant === 'story' ? 7 : 5;
  const shown = pistes.slice(0, rows);
  const up = (s: string) => (t.upper ? tr(s).toUpperCase() : s);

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

  if (variant === 'foto') return <PhotoCard ref={ref} {...{ analysis, title, subtitle, photoUri, big, lines, mapW: CARD_W - 40, mapH: 170, f, accent, pistes }} />;

  return (
    <View ref={ref} collapsable={false} style={{ width: CARD_W, height: cardHeight(variant), backgroundColor: bg, padding: 20, justifyContent: 'flex-start' }}>
      <Tx style={{ fontFamily: f.semibold, fontSize: 10, letterSpacing: 2, color: accent }}>SKITRACKER</Tx>
      <Tx numberOfLines={1} style={{ fontFamily: f.heading, fontSize: 24, color: fg, marginTop: 2, textTransform: t.upper ? 'uppercase' : 'none' }}>
        {title}
      </Tx>
      <Tx style={{ fontFamily: f.body, fontSize: 12, color: muted }}>{subtitle}</Tx>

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
            <Tx style={{ fontFamily: f.display, fontSize: variant === 'story' ? 34 : 30, color: i === 0 ? accent : fg }}>{v}</Tx>
            <Tx style={{ fontFamily: f.medium, fontSize: 10, color: muted, letterSpacing: t.upper ? 1 : 0 }}>{c}</Tx>
          </View>
        ))}
      </View>
      {shown.length > 0 && (
        <View style={{ marginTop: 14 }}>
          <Tx style={{ fontFamily: f.semibold, fontSize: 9, letterSpacing: 1.5, color: muted }}>{up(`Pistes · ${pistes.length}`)}</Tx>
          {shown.map((p) => (
            <View key={p.name + p.diff} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 5, gap: 8 }}>
              <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: dot(p.diff), borderWidth: p.diff === 'advanced' || p.diff === 'expert' ? 1 : 0, borderColor: muted }} />
              <Tx numberOfLines={1} style={{ flex: 1, fontFamily: f.medium, fontSize: 13, color: fg }}>
                {p.name}
              </Tx>
              <Tx style={{ fontFamily: f.body, fontSize: 11, color: muted }}>{`${p.n}× · ${nl(p.top)} km/u`}</Tx>
            </View>
          ))}
          {pistes.length > shown.length && (
            <Tx style={{ fontFamily: f.body, fontSize: 11, color: muted, marginTop: 5 }}>{`+ ${pistes.length - shown.length} andere`}</Tx>
          )}
        </View>
      )}
      <View style={{ flexDirection: 'row', marginTop: 14, borderTopWidth: 1, borderColor: dark ? '#333B44' : t.c.divider, paddingTop: 10 }}>
        {small.map(([v, c]) => (
          <View key={c} style={{ flex: 1 }}>
            <Tx style={{ fontFamily: f.semibold, fontSize: 15, color: fg }}>{v}</Tx>
            <Tx style={{ fontFamily: f.body, fontSize: 9, color: muted }}>{c}</Tx>
          </View>
        ))}
      </View>
    </View>
  );
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PhotoCard = forwardRef<any, { analysis: Analysis; title: string; subtitle: string; photoUri?: string | null; big: [string, string][]; lines: { kind: number; pts: string }[]; mapW: number; mapH: number; f: Record<string, string>; accent: string; pistes?: SharePiste[] }>(
  function PhotoCard({ title, subtitle, photoUri, big, lines, mapW, mapH, f, pistes = [] }, ref) {
    return (
      <View ref={ref} collapsable={false} style={{ width: CARD_W, height: CARD_H, backgroundColor: '#111', overflow: 'hidden' }}>
        {photoUri ? <Image source={{ uri: photoUri }} style={{ position: 'absolute', width: CARD_W, height: CARD_H }} resizeMode="cover" /> : null}
        <Svg width={CARD_W} height={CARD_H} style={{ position: 'absolute' }}>
          <Defs>
            <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#000" stopOpacity={0.55} />
              <Stop offset="0.35" stopColor="#000" stopOpacity={0.05} />
              <Stop offset="0.6" stopColor="#000" stopOpacity={0.15} />
              <Stop offset="1" stopColor="#000" stopOpacity={0.8} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={CARD_W} height={CARD_H} fill="url(#shade)" />
        </Svg>
        <View style={{ padding: 20, flex: 1, justifyContent: 'space-between' }}>
          <View>
            <Tx style={{ fontFamily: f.semibold, fontSize: 10, letterSpacing: 2, color: '#FFFFFF', opacity: 0.85 }}>SKITRACKER</Tx>
            <Tx numberOfLines={1} style={{ fontFamily: f.heading, fontSize: 24, color: '#FFFFFF' }}>
              {title}
            </Tx>
            <Tx style={{ fontFamily: f.body, fontSize: 12, color: '#EEEEEE' }}>{subtitle}</Tx>
            {pistes.length > 0 && (
              <Tx numberOfLines={2} style={{ fontFamily: f.medium, fontSize: 12, color: '#FFFFFF', marginTop: 4 }}>
                {pistes.slice(0, 4).map((p) => p.name).join(' · ')}
              </Tx>
            )}
          </View>
          <View>
            <Svg width={mapW * 0.55} height={mapH * 0.55}>
              {lines.map((l, i) => (
                <Polyline key={i} points={l.pts} fill="none" stroke="#FFFFFF" strokeWidth={l.kind === 1 ? 2.2 : 1} strokeDasharray={l.kind === 2 ? '3 3' : undefined} opacity={l.kind === 0 ? 0.5 : 0.95} transform="scale(0.55)" />
              ))}
            </Svg>
            <View style={{ flexDirection: 'row', marginTop: 10 }}>
              {big.map(([v, c]) => (
                <View key={c} style={{ flex: 1 }}>
                  <Tx style={{ fontFamily: f.display, fontSize: 28, color: '#FFFFFF' }}>{v}</Tx>
                  <Tx style={{ fontFamily: f.medium, fontSize: 10, color: '#EEEEEE' }}>{c}</Tx>
                </View>
              ))}
            </View>
          </View>
        </View>
      </View>
    );
  },
);

export default ShareCard;
