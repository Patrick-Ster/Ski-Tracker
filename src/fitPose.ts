/** Stick-figure animations for the fitness exercises. Pure maths: poses -> joints, no React. World units: x to the right (figure faces right), y up, floor at y = 0. */
export type Pose = {
  hx: number; hy: number; // hip
  t: number; hd: number; // torso lean from vertical (deg, forward positive) and extra head tilt
  f1x: number; f1y: number; f2x: number; f2y: number; // ankles of the near (1) and far (2) leg
  k1: number; k2: number; // knee side: 1 = bends forward, -1 = bends backward
  s1: number; e1: number; s2: number; e2: number; // arm: upper-arm angle from hanging down (deg, forward positive), elbow bend
};

export const LEG = 22, TORSO = 28, UPPER = 15, FORE = 14, HEAD_R = 6;

const BASE: Pose = { hx: 0, hy: 43, t: 0, hd: 0, f1x: 2, f1y: 0, f2x: -2, f2y: 0, k1: 1, k2: 1, s1: 8, e1: 10, s2: 4, e2: 10 };

type Sh = { f1?: [number, number]; f2?: [number, number]; a1?: [number, number]; a2?: [number, number] } & Partial<Pick<Pose, 'hx' | 'hy' | 't' | 'hd' | 'k1' | 'k2'>>;
export function P(o: Sh = {}): Pose {
  const { f1, f2, a1, a2, ...rest } = o;
  return {
    ...BASE, ...rest,
    ...(f1 ? { f1x: f1[0], f1y: f1[1] } : {}), ...(f2 ? { f2x: f2[0], f2y: f2[1] } : {}),
    ...(a1 ? { s1: a1[0], e1: a1[1] } : {}), ...(a2 ? { s2: a2[0], e2: a2[1] } : {}),
  };
}

export type Prop = { k: 'line'; x1: number; y1: number; x2: number; y2: number } | { k: 'rect'; x: number; y: number; w: number; h: number };
export type Anim = { keys: Pose[]; ms: number[]; weight?: boolean; board?: boolean; props?: Prop[] };

export type Pt = { x: number; y: number };
export type Skeleton = { hip: Pt; shoulder: Pt; head: Pt; knee1: Pt; ankle1: Pt; knee2: Pt; ankle2: Pt; elbow1: Pt; hand1: Pt; elbow2: Pt; hand2: Pt; reach: number };

const rad = (d: number) => (d * Math.PI) / 180;

function knee(h: Pt, f: Pt, side: number): { knee: Pt; d: number } {
  const dx = f.x - h.x, dy = f.y - h.y;
  const d = Math.hypot(dx, dy) || 0.001;
  const m = { x: (h.x + f.x) / 2, y: (h.y + f.y) / 2 };
  const half = Math.min(d, 2 * LEG) / 2;
  const hh = Math.sqrt(Math.max(0, LEG * LEG - half * half));
  const px = -dy / d, py = dx / d; // 90 degrees counter-clockwise
  return { knee: { x: m.x + px * hh * side, y: m.y + py * hh * side }, d };
}

export function solve(p: Pose): Skeleton {
  const hip = { x: p.hx, y: p.hy };
  const shoulder = { x: hip.x + TORSO * Math.sin(rad(p.t)), y: hip.y + TORSO * Math.cos(rad(p.t)) };
  const hd = rad(p.t + p.hd);
  const head = { x: shoulder.x + (HEAD_R + 6) * Math.sin(hd), y: shoulder.y + (HEAD_R + 6) * Math.cos(hd) };
  const a1 = { x: p.f1x, y: p.f1y }, a2 = { x: p.f2x, y: p.f2y };
  const k1 = knee(hip, a1, p.k1), k2 = knee(hip, a2, p.k2);
  const arm = (s: number, e: number) => {
    const el = { x: shoulder.x + UPPER * Math.sin(rad(s)), y: shoulder.y - UPPER * Math.cos(rad(s)) };
    return { el, hand: { x: el.x + FORE * Math.sin(rad(s + e)), y: el.y - FORE * Math.cos(rad(s + e)) } };
  };
  const r1 = arm(p.s1, p.e1), r2 = arm(p.s2, p.e2);
  return { hip, shoulder, head, knee1: k1.knee, ankle1: a1, knee2: k2.knee, ankle2: a2, elbow1: r1.el, hand1: r1.hand, elbow2: r2.el, hand2: r2.hand, reach: Math.max(k1.d, k2.d) };
}

const NUM = Object.keys(BASE) as (keyof Pose)[];
const ease = (x: number) => x * x * (3 - 2 * x);

/** Pose at time ms in the loop: keys[i] is reached ms[i] after keys[i-1] (keys[0] after the last one). */
export function poseAt(a: Anim, ms: number): Pose {
  const n = a.keys.length;
  const total = a.ms.reduce((x, y) => x + y, 0);
  let t = ((ms % total) + total) % total;
  for (let i = 0; i < n; i++) {
    const dur = a.ms[i];
    if (t <= dur) {
      const from = a.keys[(i + n - 1) % n], to = a.keys[i];
      const k = ease(dur > 0 ? t / dur : 1);
      const out = { ...to };
      for (const f of NUM) out[f] = from[f] + (to[f] - from[f]) * k;
      return out;
    }
    t -= dur;
  }
  return a.keys[0];
}

const W = { weight: true };
const FLAT: Pose = P();

export const ANIMS: Record<string, Anim> = {
  squat: { ...W, ms: [1200, 1400], keys: [P({ a1: [20, 100], a2: [15, 100] }), P({ hx: -13, hy: 25, t: 38, a1: [20, 100], a2: [15, 100] })] },
  eccentric: { ms: [1000, 4000], keys: [P({ a1: [20, 100], a2: [15, 100] }), P({ hx: -13, hy: 25, t: 38, a1: [20, 100], a2: [15, 100] })] },
  splitsquat: { ms: [1200, 1400], keys: [P({ hy: 38, t: 3, f1: [20, 0], f2: [-26, 4], a1: [15, 70], a2: [10, 70] }), P({ hy: 22, t: 3, f1: [20, 0], f2: [-26, 4], a1: [15, 70], a2: [10, 70] })] },
  wallsit: { ms: [1500, 1500], props: [{ k: 'line', x1: -28, y1: 0, x2: -28, y2: 75 }], keys: [P({ hx: -22, hy: 22, a1: [30, 60], a2: [25, 60] }), P({ hx: -22, hy: 21, a1: [30, 60], a2: [25, 60] })] },
  rdl: { ...W, ms: [1400, 1400, 400], keys: [P({ a1: [5, 0], a2: [5, 0] }), P({ hx: -16, hy: 39, t: 72, hd: -25, a1: [5, 0], a2: [5, 0] }), P({ hx: -16, hy: 39, t: 72, hd: -25, a1: [5, 0], a2: [5, 0] })] },
  band: { ms: [500, 500, 500, 500], keys: [P({ hx: -6, hy: 32, t: 15, a1: [40, 40], a2: [35, 40] }), P({ hx: -6, hy: 32, t: 15, f1: [16, 5], a1: [40, 40], a2: [35, 40] }), P({ hx: -6, hy: 32, t: 15, a1: [40, 40], a2: [35, 40] }), P({ hx: -6, hy: 32, t: 15, f2: [-16, 5], a1: [40, 40], a2: [35, 40] })] },
  plank: { ms: [1500, 1500], keys: [P({ hx: 0, hy: 9, t: 78, hd: -10, f1: [-40, 0], f2: [-42, 0], k1: -1, k2: -1, a1: [0, 90], a2: [0, 90] }), P({ hx: 0, hy: 10, t: 78, hd: -10, f1: [-40, 0], f2: [-42, 0], k1: -1, k2: -1, a1: [0, 90], a2: [0, 90] })] },
  deadbug: { ms: [1500, 1500], keys: [P({ hx: -10, hy: 4, t: 88, f1: [-32, 26], f2: [-52, 6], k1: -1, k2: -1, a1: [180, 0], a2: [180, 0] }), P({ hx: -10, hy: 4, t: 88, f1: [-52, 6], f2: [-32, 26], k1: -1, k2: -1, a1: [180, 0], a2: [180, 0] })] },
  pallof: { ms: [1100, 1100, 600], keys: [P({ hx: -2, hy: 40, t: 5, f1: [8, 0], f2: [-8, 0], a1: [35, 100], a2: [35, 100] }), P({ hx: -2, hy: 40, t: 5, f1: [8, 0], f2: [-8, 0], a1: [85, 5], a2: [85, 5] }), P({ hx: -2, hy: 40, t: 5, f1: [8, 0], f2: [-8, 0], a1: [85, 5], a2: [85, 5] })] },
  back: { ms: [1200, 1200, 800], keys: [P({ hx: -10, hy: 5, t: 88, f1: [-52, 4], f2: [-52, 3], k1: -1, k2: -1, a1: [92, 0], a2: [92, 0] }), P({ hx: -10, hy: 5, t: 74, hd: -10, f1: [-50, 16], f2: [-52, 14], k1: -1, k2: -1, a1: [112, 0], a2: [112, 0] }), P({ hx: -10, hy: 5, t: 74, hd: -10, f1: [-50, 16], f2: [-52, 14], k1: -1, k2: -1, a1: [112, 0], a2: [112, 0] })] },
  onelegstand: { ms: [800, 900, 1500], keys: [P({ a1: [55, 0], a2: [-40, 0] }), P({ f1: [0, 0], f2: [4, 22], a1: [55, 0], a2: [-40, 0] }), P({ f1: [0, 0], f2: [4, 22], a1: [55, 0], a2: [-40, 0] })] },
  slrdl: { ms: [1400, 1400, 600], keys: [P({ f1: [0, 0], f2: [-3, 0], k2: -1, a1: [5, 0], a2: [5, 0] }), P({ t: 82, hd: -30, f1: [0, 0], f2: [-40, 40], k2: -1, a1: [0, 0], a2: [0, 0] }), P({ t: 82, hd: -30, f1: [0, 0], f2: [-40, 40], k2: -1, a1: [0, 0], a2: [0, 0] })] },
  board: { board: true, ms: [900, 900], keys: [P({ hx: -3, hy: 36, t: 10, f1: [5, 2], f2: [-5, 0], a1: [50, 10], a2: [-40, 10] }), P({ hx: 3, hy: 36, t: 4, f1: [5, 0], f2: [-5, 2], a1: [-40, 10], a2: [50, 10] })] },
  skater: { ms: [450, 350, 450, 350], keys: [P({ hx: -6, hy: 34, t: 25, f1: [0, 0], f2: [-26, 10], a1: [-35, 20], a2: [40, 60] }), P({ hx: 3, hy: 52, t: 12, f1: [12, 10], f2: [-10, 12], a1: [30, 60], a2: [-20, 30] }), P({ hx: -6, hy: 34, t: 25, f1: [-26, 10], f2: [0, 0], a1: [40, 60], a2: [-35, 20] }), P({ hx: 3, hy: 52, t: 12, f1: [-10, 12], f2: [12, 10], a1: [-20, 30], a2: [30, 60] })] },
  boxjump: { ms: [700, 350, 350], keys: [P({ hx: -12, hy: 26, t: 40, a1: [-50, 10], a2: [-45, 10] }), P({ hx: 4, hy: 54, t: 8, f1: [2, 12], f2: [-2, 12], a1: [125, 0], a2: [120, 0] }), P({ hx: -10, hy: 28, t: 35, a1: [30, 30], a2: [25, 30] })] },
  rope: { ms: [260, 260], keys: [P({ a1: [30, 70], a2: [30, 70] }), P({ hy: 49, f1: [2, 6], f2: [-2, 6], a1: [30, 90], a2: [30, 90] })] },
  endurance: { ms: [330, 330, 330, 330], keys: runKeys(1) },
  intervals: { ms: [190, 190, 190, 190], keys: runKeys(1.4) },
  hipflex: { ms: [1500, 1500, 1000], keys: [P({ hy: 22, f1: [22, 0], f2: [-32, 6], a1: [10, 70], a2: [8, 70] }), P({ hx: 8, hy: 20, t: -4, f1: [22, 0], f2: [-32, 6], a1: [175, 0], a2: [170, 0] }), P({ hx: 8, hy: 20, t: -4, f1: [22, 0], f2: [-32, 6], a1: [175, 0], a2: [170, 0] })] },
  ankle: { ms: [1100, 1100, 500], keys: [P({ hx: 4, hy: 38, f1: [18, 0], f2: [-14, 0], a1: [20, 70], a2: [15, 70] }), P({ hx: 12, hy: 33, f1: [18, 0], f2: [-14, 0], a1: [20, 70], a2: [15, 70] }), P({ hx: 12, hy: 33, f1: [18, 0], f2: [-14, 0], a1: [20, 70], a2: [15, 70] })] },
  hamcalf: { ms: [1800, 1800, 800], props: [{ k: 'rect', x: 26, y: 0, w: 22, h: 17 }], keys: [P({ f1: [35, 18], f2: [-2, 0], a1: [5, 0], a2: [5, 0] }), P({ t: 55, hd: -20, f1: [35, 18], f2: [-2, 0], a1: [15, 0], a2: [12, 0] }), P({ t: 55, hd: -20, f1: [35, 18], f2: [-2, 0], a1: [15, 0], a2: [12, 0] })] },
};

function runKeys(k: number): Pose[] {
  const arm = (s: number) => [s * k, 90] as [number, number];
  return [
    P({ hy: 42, t: 8 * k, f1: [16 * k, 10], f2: [-22 * k, 12], a1: arm(-35), a2: arm(45) }),
    P({ hy: 40, t: 8 * k, f1: [2, 0], f2: [-6, 16], a1: arm(5), a2: arm(5) }),
    P({ hy: 42, t: 8 * k, f1: [-22 * k, 12], f2: [16 * k, 10], a1: arm(45), a2: arm(-35) }),
    P({ hy: 40, t: 8 * k, f1: [-6, 16], f2: [2, 0], a1: arm(5), a2: arm(5) }),
  ];
}
void FLAT;
