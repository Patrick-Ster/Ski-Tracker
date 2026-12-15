// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
import { LOCALE } from '../i18n';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polygon, Polyline, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../theme';

// Speed (km/h) along the distance of one run; marks the top speed.
export default function SpeedProfile({ data, height = 170 }: { data: { d: number; v: number }[]; height?: number }) {
  const t = useTheme();
  const [width, setWidth] = useState(0);

  const content = useMemo(() => {
    if (width === 0 || data.length < 2) return null;
    const padL = 34;
    const padB = 18;
    const w = width - padL - 6;
    const h = height - padB - 6;
    const dMax = Math.max(1, data[data.length - 1].d);
    const vTop = Math.max(20, Math.ceil(Math.max(...data.map((p) => p.v)) / 10) * 10);
    const x = (d: number) => padL + (d / dMax) * w;
    const y = (v: number) => 6 + (1 - v / vTop) * h;
    const step = Math.max(1, Math.floor(data.length / (w * 1.5)));
    const pts: string[] = [];
    for (let i = 0; i < data.length; i += step) pts.push(`${x(data[i].d).toFixed(1)},${y(data[i].v).toFixed(1)}`);
    pts.push(`${x(data[data.length - 1].d).toFixed(1)},${y(data[data.length - 1].v).toFixed(1)}`);
    // same rule as the stats: a peak only counts when a neighbour supports it
    let iMax = 0;
    let best = -1;
    for (let i = 1; i < data.length - 1; i++) {
      const supported = Math.min(data[i].v, Math.max(data[i - 1].v, data[i + 1].v) * 1.25);
      if (supported > best) {
        best = supported;
        iMax = i;
      }
    }
    const gridV = [0, vTop / 2, vTop];
    const kmTicks: number[] = [];
    const tickStep = dMax > 3000 ? 1000 : dMax > 1200 ? 500 : 250;
    for (let d = tickStep; d < dMax; d += tickStep) kmTicks.push(d);
    return (
      <Svg width={width} height={height}>
        {gridV.map((v) => (
          <Line key={`g${v}`} x1={padL} x2={padL + w} y1={y(v)} y2={y(v)} stroke={t.c.divider} strokeWidth={1} />
        ))}
        {gridV.map((v) => (
          <SvgText key={`l${v}`} x={padL - 4} y={y(v) + 4} fontSize={10} fill={t.c.muted} fontFamily={t.f.body} textAnchor="end">
            {String(Math.round(v))}
          </SvgText>
        ))}
        {kmTicks.map((d) => (
          <SvgText key={`d${d}`} x={x(d)} y={height - 4} fontSize={10} fill={t.c.muted} fontFamily={t.f.body} textAnchor="middle">
            {d >= 1000 ? `${(d / 1000).toLocaleString(LOCALE())} km` : `${d} m`}
          </SvgText>
        ))}
        <Polygon points={`${padL},${y(0)} ${pts.join(' ')} ${padL + w},${y(0)}`} fill={t.c.profileFill} />
        <Polyline points={pts.join(' ')} fill="none" stroke={t.c.run} strokeWidth={2.5} strokeLinejoin="round" />
        <Circle cx={x(data[iMax].d)} cy={y(data[iMax].v)} r={5} fill={t.c.rec} stroke={t.c.surface} strokeWidth={2} />
      </Svg>
    );
  }, [width, height, data, t]);

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }}>
      {content}
    </View>
  );
}
