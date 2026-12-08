// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import type { Analysis } from '../analysis';

// Altitude over time; runs in red, lifts in blue. Works offline.
export default function AltitudeProfile({ analysis, height = 160 }: { analysis: Analysis; height?: number }) {
  const [width, setWidth] = useState(0);
  const { points, alt, segments } = analysis;

  const content = useMemo(() => {
    if (width === 0 || points.length < 2) return null;
    const t0 = points[0].t;
    const t1 = points[points.length - 1].t;
    let lo = Math.min(...alt);
    let hi = Math.max(...alt);
    if (hi - lo < 50) {
      lo -= 25;
      hi += 25;
    }
    const padL = 40;
    const w = width - padL - 4;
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
        <Rect x={padL} y={0} width={w} height={h} fill="#f5f7fa" />
        {hours.map((t) => (
          <SvgText key={t} x={x(t)} y={height - 4} fontSize={10} fill="#666" textAnchor="middle">
            {new Date(t).getHours()}:00
          </SvgText>
        ))}
        {[lo, (lo + hi) / 2, hi].map((a) => (
          <SvgText key={a} x={padL - 4} y={y(a) + 4} fontSize={10} fill="#666" textAnchor="end">
            {Math.round(a)}
          </SvgText>
        ))}
        <Line x1={padL} y1={h} x2={padL + w} y2={h} stroke="#ccc" />
        <Polyline points={line(0, points.length - 1)} fill="none" stroke="#9e9e9e" strokeWidth={1.5} />
        {segments.map((s) => (
          <Polyline
            key={`${s.kind}${s.start}`}
            points={line(s.start, s.end)}
            fill="none"
            stroke={s.kind === 'run' ? '#d32f2f' : '#1565c0'}
            strokeWidth={2.5}
          />
        ))}
      </Svg>
    );
  }, [width, height, points, alt, segments]);

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }}>
      {content ?? <Text style={styles.empty}>Nog te weinig punten voor een hoogteprofiel.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({ empty: { color: '#777', paddingTop: 20, textAlign: 'center' } });
