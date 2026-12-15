// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
import { t as tr } from '../i18n';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Line, LinearGradient, Polygon, Polyline, Stop, Text as SvgText } from 'react-native-svg';
import type { Segment } from '../analysis';
import type { Analysis } from '../analysis';
import { useTheme } from '../theme';
import { enoughForChart, indexAt, ScrubLabel, ScrubLine, useScrub } from './scrub';

// Altitude over time. Runs in their piste colour when known (else the run colour), lifts dashed,
// a soft gradient under the line and optional markers (e.g. 🍽️ at lunch). Works offline.
export type ProfileMarker = { t: number; label: string };
export default function AltitudeProfile({
  analysis,
  height = 140,
  colorFor,
  markers = [],
}: {
  analysis: Analysis;
  height?: number;
  colorFor?: (s: Segment) => string | undefined;
  markers?: ProfileMarker[];
}) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  const { points, alt, segments } = analysis;
  const padL = 40;
  const w = width - padL - 4;
  const scrub = useScrub(padL, w);
  const ok = enoughForChart(analysis);

  const content = useMemo(() => {
    if (width === 0 || !ok) return null;
    const t0 = points[0].t;
    const t1 = points[points.length - 1].t;
    let lo = Math.min(...alt);
    let hi = Math.max(...alt);
    if (hi - lo < 50) {
      lo -= 25;
      hi += 25;
    }
    const h = height - 18;
    const x = (t: number) => padL + ((t - t0) / Math.max(1, t1 - t0)) * w;
    const y = (a: number) => 4 + (1 - (a - lo) / (hi - lo)) * (h - 8);
    const step = Math.max(1, Math.floor(points.length / (w * 1.5)));
    const line = (from: number, to: number) => {
      const out: string[] = [];
      for (let i = from; i <= to; i += step) out.push(`${x(points[i].t).toFixed(1)},${y(alt[i]).toFixed(1)}`);
      out.push(`${x(points[to].t).toFixed(1)},${y(alt[to]).toFixed(1)}`);
      return out.join(' ');
    };
    const hours: number[] = [];
    const firstHour = new Date(t0);
    firstHour.setMinutes(0, 0, 0);
    for (let t = firstHour.getTime() + 3600000; t < t1; t += 3600000) hours.push(t);
    return (
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="alt" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={t.c.accent} stopOpacity={t.dark ? 0.35 : 0.22} />
            <Stop offset="1" stopColor={t.c.accent} stopOpacity={0.02} />
          </LinearGradient>
        </Defs>
        <Polygon points={`${padL},${h} ${line(0, points.length - 1)} ${padL + w},${h}`} fill="url(#alt)" />
        {hours.map((h0) => (
          <SvgText key={h0} x={x(h0)} y={height - 4} fontSize={10} fill={t.c.muted} fontFamily={t.f.body} textAnchor="middle">
            {new Date(h0).getHours()}:00
          </SvgText>
        ))}
        {[lo, (lo + hi) / 2, hi].map((a) => (
          <SvgText key={a} x={padL - 4} y={y(a) + 4} fontSize={10} fill={t.c.muted} fontFamily={t.f.body} textAnchor="end">
            {Math.round(a)}
          </SvgText>
        ))}
        <Line x1={padL} y1={h} x2={padL + w} y2={h} stroke={t.c.divider} />
        <Polyline points={line(0, points.length - 1)} fill="none" stroke={t.c.other} strokeWidth={1.5} />
        {segments.map((s) => (
          <Polyline
            key={`${s.kind}${s.start}`}
            points={line(s.start, s.end)}
            fill="none"
            stroke={s.kind === 'run' ? colorFor?.(s) ?? t.c.run : t.c.lift}
            strokeWidth={s.kind === 'run' ? 3 : 2}
            strokeDasharray={s.kind === 'lift' ? '5 4' : undefined}
            strokeLinecap="round"
          />
        ))}
        {markers
          .filter((m) => m.t >= t0 && m.t <= t1)
          .map((m) => {
            const i = indexAt(analysis, m.t);
            return (
              <SvgText key={m.t} x={x(m.t)} y={Math.max(14, y(alt[i]) - 6)} fontSize={14} textAnchor="middle">
                {m.label}
              </SvgText>
            );
          })}
      </Svg>
    );
  }, [width, height, points, alt, segments, t, ok, w, colorFor, markers, analysis]);

  const i = scrub.x != null && ok ? indexAt(analysis, points[0].t + ((scrub.x - padL) / Math.max(1, w)) * (points[points.length - 1].t - points[0].t)) : -1;
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }} {...(ok ? scrub.handlers : {})}>
      {content ?? <Text style={[styles.empty, { color: t.c.muted, fontFamily: t.f.body }]}>{tr('Nog te weinig data voor een hoogteprofiel.')}</Text>}
      {i >= 0 && scrub.x != null && (
        <>
          <Svg width={width} height={height} style={{ position: 'absolute' }} pointerEvents="none">
            <ScrubLine x={scrub.x} top={4} bottom={height - 18} />
          </Svg>
          <ScrubLabel x={scrub.x} width={width} a={analysis} i={i} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ empty: { color: '#777', paddingTop: 20, textAlign: 'center' } });
