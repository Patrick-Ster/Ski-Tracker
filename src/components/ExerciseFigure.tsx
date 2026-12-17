import { memo, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, Path, Rect, Stop, LinearGradient } from 'react-native-svg';
import { ANIMS, HEAD_R, poseAt, solve, Pt } from '../fitPose';
import { useTheme } from '../theme';

const SKIN = '#F1C6A3';

function Limb({ a, b, c, w, o = 1 }: { a: Pt; b: Pt; c: string; w: number; o?: number }) {
  return <Line x1={a.x} y1={-a.y} x2={b.x} y2={-b.y} stroke={c} strokeWidth={w} strokeLinecap="round" opacity={o} />;
}

/** Animated figure that shows how an exercise is done (side view, loops forever): a mannequin in ski clothes. */
function ExerciseFigure({ id, width, paused, look = 'ski' }: { id: string; width: number; paused?: boolean; look?: 'ski' | 'stick' }) {
  const t = useTheme();
  const anim = ANIMS[id];
  const [ms, setMs] = useState(0);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    if (!anim || paused) return;
    const t0 = Date.now();
    let last = 0;
    const tick = () => {
      const now = Date.now() - t0;
      if (now - last >= 33) {
        last = now;
        setMs(now);
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current != null) cancelAnimationFrame(raf.current);
    };
  }, [anim, paused]);

  if (!anim) return null;
  const s = solve(poseAt(anim, ms));
  if (look === 'stick') {
    const near = t.c.text, far = t.c.muted, w = 3.6;
    const L = (a: Pt, b: Pt, c: string, sw: number, o = 1) => <Line x1={a.x} y1={-a.y} x2={b.x} y2={-b.y} stroke={c} strokeWidth={sw} strokeLinecap="round" opacity={o} />;
    const bd = anim.board ? { a: { x: -16, y: Math.max(0, s.ankle2.y - 1) }, b: { x: 16, y: Math.max(0, s.ankle1.y - 1) } } : null;
    return (
      <View accessible accessibilityRole="image" accessibilityLabel="Animatie van de oefening" style={{ width, height: width * 0.86, alignSelf: 'center' }}>
        <Svg width={width} height={width * 0.86} viewBox="-62 -100 124 108">
          <Line x1={-60} y1={0} x2={60} y2={0} stroke={t.c.divider} strokeWidth={1.2} />
          {(anim.props ?? []).map((p, i) =>
            p.k === 'line' ? (
              <Line key={i} x1={p.x1} y1={-p.y1} x2={p.x2} y2={-p.y2} stroke={t.c.divider} strokeWidth={2.4} strokeLinecap="round" />
            ) : (
              <Rect key={i} x={p.x} y={-p.y - p.h} width={p.w} height={p.h} fill={t.c.divider} rx={2} />
            ),
          )}
          {bd && L(bd.a, bd.b, t.c.accent, 2.6)}
          {L(s.hip, s.knee2, far, w, 0.7)}
          {L(s.knee2, s.ankle2, far, w, 0.7)}
          {L(s.shoulder, s.elbow2, far, w, 0.7)}
          {L(s.elbow2, s.hand2, far, w, 0.7)}
          {L(s.hip, s.shoulder, near, w + 1)}
          {L(s.hip, s.knee1, near, w)}
          {L(s.knee1, s.ankle1, near, w)}
          {L(s.shoulder, s.elbow1, near, w)}
          {L(s.elbow1, s.hand1, near, w)}
          {anim.weight && <Circle cx={s.hand1.x} cy={-s.hand1.y} r={4.2} fill={t.c.accent} />}
          <Circle cx={s.head.x} cy={-s.head.y} r={HEAD_R} fill={t.c.bg} stroke={near} strokeWidth={2.6} />
        </Svg>
      </View>
    );
  }
  const jacket = t.c.accent;
  const jacketFar = t.dark ? '#7b8494' : '#9aa3b2';
  const pants = t.dark ? '#7C8DB3' : '#2E3B55';
  const pantsFar = t.dark ? '#56658A' : '#1E2840';
  const boot = t.dark ? '#E8ECF2' : '#14171C';
  const glove = t.dark ? '#E8ECF2' : '#14171C';
  const beanie = t.c.rec;
  const ang = (Math.atan2(s.head.x - s.shoulder.x, s.head.y - s.shoulder.y) * 180) / Math.PI;
  const board = anim.board ? { a: { x: -18, y: Math.max(0, s.ankle2.y - 1) }, b: { x: 18, y: Math.max(0, s.ankle1.y - 1) } } : null;
  const mid = (s.ankle1.x + s.ankle2.x) / 2;
  const shadowLift = Math.min(s.ankle1.y, s.ankle2.y);
  const foot = (p: Pt, c: string) => <Line x1={p.x - 1} y1={-p.y - 1} x2={p.x + 6.5} y2={-p.y - 1} stroke={c} strokeWidth={5.6} strokeLinecap="round" />;
  const h = width * 0.86;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Animatie van de oefening" style={{ width, height: h, alignSelf: 'center', borderRadius: 16, overflow: 'hidden', backgroundColor: t.c.surface }}>
      <Svg width={width} height={h} viewBox="-62 -100 124 108">
        <Defs>
          <LinearGradient id="gnd" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={t.c.divider} stopOpacity="0.55" />
            <Stop offset="1" stopColor={t.c.divider} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect x={-62} y={0} width={124} height={8} fill="url(#gnd)" />
        <Line x1={-62} y1={0} x2={62} y2={0} stroke={t.c.divider} strokeWidth={1.2} />
        <Ellipse cx={mid} cy={1.2} rx={24 - Math.min(10, shadowLift)} ry={2.2} fill={t.c.text} opacity={0.1} />
        {(anim.props ?? []).map((p, i) =>
          p.k === 'line' ? (
            <Rect key={i} x={p.x1 - 3} y={-p.y2} width={3} height={p.y2 - p.y1} fill={t.c.divider} rx={1.5} />
          ) : (
            <Rect key={i} x={p.x} y={-p.y - p.h} width={p.w} height={p.h} fill={t.c.divider} stroke={t.c.muted} strokeWidth={0.8} rx={2.5} />
          ),
        )}
        {board && <Line x1={board.a.x} y1={-board.a.y} x2={board.b.x} y2={-board.b.y} stroke={t.c.muted} strokeWidth={3.6} strokeLinecap="round" />}
        {/* far side (behind) */}
        <Limb a={s.hip} b={s.knee2} c={pantsFar} w={9} />
        <Limb a={s.knee2} b={s.ankle2} c={pantsFar} w={7.6} />
        {foot(s.ankle2, boot)}
        <Limb a={s.shoulder} b={s.elbow2} c={jacketFar} w={6.8} />
        <Limb a={s.elbow2} b={s.hand2} c={jacketFar} w={6} />
        <Circle cx={s.hand2.x} cy={-s.hand2.y} r={3.3} fill={glove} opacity={0.85} />
        {/* torso */}
        <Limb a={s.hip} b={s.shoulder} c={jacket} w={14} />
        <Limb a={{ x: s.hip.x * 0.55 + s.shoulder.x * 0.45, y: s.hip.y * 0.55 + s.shoulder.y * 0.45 }} b={{ x: s.hip.x * 0.2 + s.shoulder.x * 0.8, y: s.hip.y * 0.2 + s.shoulder.y * 0.8 }} c="#ffffff" w={3} o={0.22} />
        {/* near side */}
        <Limb a={s.hip} b={s.knee1} c={pants} w={9.6} />
        <Limb a={s.knee1} b={s.ankle1} c={pants} w={8} />
        {foot(s.ankle1, boot)}
        <Limb a={s.shoulder} b={s.elbow1} c={jacket} w={7.2} />
        <Limb a={s.elbow1} b={s.hand1} c={jacket} w={6.4} />
        <Circle cx={s.hand1.x} cy={-s.hand1.y} r={3.6} fill={glove} />
        {anim.weight && (
          <G>
            <Circle cx={s.hand1.x} cy={-s.hand1.y} r={5.2} fill={t.c.text} />
            <Circle cx={s.hand1.x - 1.4} cy={-s.hand1.y - 1.4} r={1.6} fill="#ffffff" opacity={0.35} />
          </G>
        )}
        {/* head */}
        <G transform={`translate(${s.head.x} ${-s.head.y}) rotate(${ang})`}>
          <Circle r={HEAD_R + 0.4} fill={SKIN} />
          <Path d={`M ${-(HEAD_R + 0.8)} 0.4 A ${HEAD_R + 0.8} ${HEAD_R + 0.8} 0 0 1 ${HEAD_R + 0.8} 0.4 Z`} fill={beanie} />
          <Rect x={-(HEAD_R + 0.8)} y={-1.2} width={(HEAD_R + 0.8) * 2} height={2.2} rx={1.1} fill={beanie} opacity={0.75} />
          <Circle cx={0} cy={-(HEAD_R + 1.4)} r={2.1} fill={beanie} />
          <Rect x={1.4} y={-0.2} width={5.6} height={3.6} rx={1.8} fill="#1b2330" />
          <Rect x={2.2} y={0.5} width={3.8} height={1.6} rx={0.8} fill="#9fd7f5" opacity={0.9} />
        </G>
      </Svg>
    </View>
  );
}

export default memo(ExerciseFigure);
