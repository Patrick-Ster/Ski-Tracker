import { memo, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { ANIMS, HEAD_R, poseAt, solve, Pt } from '../fitPose';
import { useTheme } from '../theme';

const L = (a: Pt, b: Pt, c: string, w: number, o = 1, k?: string) => (
  <Line key={k} x1={a.x} y1={-a.y} x2={b.x} y2={-b.y} stroke={c} strokeWidth={w} strokeLinecap="round" opacity={o} />
);

/** Animated stick figure that shows how an exercise is done (side view, loops forever). */
function ExerciseFigure({ id, width, paused }: { id: string; width: number; paused?: boolean }) {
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
  const near = t.c.text, far = t.c.muted;
  const w = 3.6;
  const board = anim.board ? { a: { x: -16, y: Math.max(0, s.ankle2.y - 1) }, b: { x: 16, y: Math.max(0, s.ankle1.y - 1) } } : null;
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
        {board && L(board.a, board.b, t.c.accent, 2.6, 1, 'board')}
        {L(s.hip, s.knee2, far, w, 0.7, 'k2a')}
        {L(s.knee2, s.ankle2, far, w, 0.7, 'k2b')}
        {L(s.shoulder, s.elbow2, far, w, 0.7, 'e2a')}
        {L(s.elbow2, s.hand2, far, w, 0.7, 'e2b')}
        {L(s.hip, s.shoulder, near, w + 1, 1, 'torso')}
        {L(s.hip, s.knee1, near, w, 1, 'k1a')}
        {L(s.knee1, s.ankle1, near, w, 1, 'k1b')}
        {L(s.shoulder, s.elbow1, near, w, 1, 'e1a')}
        {L(s.elbow1, s.hand1, near, w, 1, 'e1b')}
        {anim.weight && <Circle cx={s.hand1.x} cy={-s.hand1.y} r={4.2} fill={t.c.accent} />}
        <Circle cx={s.head.x} cy={-s.head.y} r={HEAD_R} fill={t.c.bg} stroke={near} strokeWidth={2.6} />
      </Svg>
    </View>
  );
}

export default memo(ExerciseFigure);
