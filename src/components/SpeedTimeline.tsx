// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
import { t as tr } from '../i18n';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Line, Polygon, Polyline, Text as SvgText } from 'react-native-svg';
import { Analysis, speedTimeline } from '../analysis';
import { useTheme } from '../theme';
import { enoughForChart, indexAt, ScrubLabel, ScrubLine, useScrub } from './scrub';

// Speed over the whole day (km/h against clock time). Works offline.
export default function SpeedTimeline({ analysis, height = 140 }: { analysis: Analysis; height?: number }) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  const padL = 34;
  const padB = 18;
  const w = width - padL - 4;
  const scrub = useScrub(padL, w);
  const ok = enoughForChart(analysis);

  const content = useMemo(() => {
    if (width === 0 || !ok) return null;
    const data = speedTimeline(analysis, Math.max(20, Math.floor(w / 2)));
    if (data.length < 2) return null;
    const h = height - padB - 6;
    const t0 = analysis.points[0].t;
    const t1 = analysis.points[analysis.points.length - 1].t;
    const vTop = Math.max(20, Math.ceil(Math.max(...data.map((p) => p.v)) / 10) * 10);
    const x = (tt: number) => padL + ((tt - t0) / Math.max(1, t1 - t0)) * w;
    const y = (v: number) => 6 + (1 - v / vTop) * h;
    const pts = data.map((p) => `${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
    const hours: number[] = [];
    const first = new Date(t0);
    first.setMinutes(0, 0, 0);
    for (let hh = first.getTime() + 3600000; hh < t1; hh += 3600000) hours.push(hh);
    return (
      <Svg width={width} height={height}>
        {[0, vTop / 2, vTop].map((v) => (
          <Line key={`g${v}`} x1={padL} x2={padL + w} y1={y(v)} y2={y(v)} stroke={t.c.divider} strokeWidth={1} />
        ))}
        {[0, vTop / 2, vTop].map((v) => (
          <SvgText key={`l${v}`} x={padL - 4} y={y(v) + 4} fontSize={10} fill={t.c.muted} fontFamily={t.f.body} textAnchor="end">
            {String(Math.round(v))}
          </SvgText>
        ))}
        {hours.map((hh) => (
          <SvgText key={hh} x={x(hh)} y={height - 4} fontSize={10} fill={t.c.muted} fontFamily={t.f.body} textAnchor="middle">
            {`${new Date(hh).getHours()}:00`}
          </SvgText>
        ))}
        <Polygon points={`${padL},${y(0)} ${pts} ${padL + w},${y(0)}`} fill={t.c.profileFill} />
        <Polyline points={pts} fill="none" stroke={t.c.run} strokeWidth={2} strokeLinejoin="round" />
      </Svg>
    );
  }, [width, height, analysis, t, ok, w]);

  const pts = analysis.points;
  const i = scrub.x != null && ok ? indexAt(analysis, pts[0].t + ((scrub.x - padL) / Math.max(1, w)) * (pts[pts.length - 1].t - pts[0].t)) : -1;
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }} {...(ok ? scrub.handlers : {})}>
      {content ?? (
        <Text style={{ color: t.c.muted, fontFamily: t.f.body, paddingTop: 20, textAlign: 'center' }}>{tr('Nog te weinig data voor een snelheidsprofiel.')}</Text>
      )}
      {i >= 0 && scrub.x != null && (
        <>
          <Svg width={width} height={height} style={{ position: 'absolute' }} pointerEvents="none">
            <ScrubLine x={scrub.x} top={6} bottom={height - padB} />
          </Svg>
          <ScrubLabel x={scrub.x} width={width} a={analysis} i={i} />
        </>
      )}
    </View>
  );
}
