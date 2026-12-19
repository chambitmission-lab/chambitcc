/**
 * 발자국 달력 잉크 얼룩(2026-12-19 시범) — 기록이 많을수록 잉크가 크게 번진다.
 * 메뉴·나누기 버튼의 goo 필터는 56칸에 걸면 무거워서, 날짜를 시드로 일그러진 얼룩 모양(SVG path)을
 * 미리 계산해 그린다(필터 없음 — 비용은 예전 네모 칸과 같다). 같은 날은 항상 같은 모양.
 * 질감 = 일그러진 가장자리 + 옅은 번짐 테두리 + 튄 잔점(잉크로 읽히려면 셋 다 필요).
 */

type Pt = [number, number];

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++)
    h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const f = (n: number) => n.toFixed(1);

/** 닫힌 Catmull-Rom → 3차 베지어 */
const smoothClosed = (pts: Pt[]) => {
  const n = pts.length;
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + "Z";
};

/** 열린 곡선(펜 동그라미) */
const smoothOpen = (pts: Pt[]) => {
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(i + 2, pts.length - 1)];
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
};

/** 단계별 얼룩 반지름(viewBox 0~100, 칸 가장자리 = 50) */
const RADIUS = [0, 20, 31, 40, 47];
const DOTS = [0, 0, 1, 2, 3];

interface BlotShape {
  body: string;
  dots: { x: number; y: number; r: number }[];
}

const cache = new Map<string, BlotShape>();

const blotShape = (seed: string, level: number): BlotShape => {
  const key = seed + "|" + level;
  const hit = cache.get(key);
  if (hit) return hit;
  const rand = rng(hash(seed));
  const R = RADIUS[level];
  const n = 11;
  const rot = rand() * Math.PI * 2;
  // 한두 군데 불룩 — 진한 날일수록 잉크가 한쪽으로 더 흘러간다
  const bulgeAt = Math.floor(rand() * n);
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2 + (rand() - 0.5) * 0.3;
    let r = R * (1 + (rand() - 0.5) * 0.2);
    if (level >= 3 && i === bulgeAt) r *= 1.1;
    pts.push([50 + Math.cos(a) * r, 50 + Math.sin(a) * r]);
  }
  const dots = Array.from({ length: DOTS[level] }, () => {
    const a = rand() * Math.PI * 2;
    const dist = R + 5 + rand() * 7;
    return {
      x: 50 + Math.cos(a) * dist,
      y: 50 + Math.sin(a) * dist,
      r: 2.6 + rand() * 2.6,
    };
  });
  const shape = { body: smoothClosed(pts), dots };
  cache.set(key, shape);
  return shape;
};

const ringCache = new Map<string, string>();

/** 손으로 그은 동그라미 — 시작·끝이 살짝 겹치게 한 바퀴 조금 더 */
const ringPath = (seed: string) => {
  const hit = ringCache.get(seed);
  if (hit) return hit;
  const rand = rng(hash("ring" + seed));
  const start = rand() * Math.PI * 2;
  const turns = Math.PI * 2 + 0.55;
  const steps = 14;
  const pts: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = start + (i / steps) * turns;
    const r = 53 + (rand() - 0.5) * 4 - (i / steps) * 2.5;
    pts.push([50 + Math.cos(a) * r, 50 + Math.sin(a) * r * 0.97]);
  }
  const d = smoothOpen(pts);
  ringCache.set(seed, d);
  return d;
};

interface GrowthInkBlotProps {
  seed: string;
  level: number;
  /** 펜 동그라미(오늘·고른 날) */
  ring?: boolean;
}

const GrowthInkBlot = ({ seed, level, ring }: GrowthInkBlotProps) => {
  const shape = level > 0 ? blotShape(seed, level) : null;
  return (
    <svg
      className="grc-ink"
      viewBox="0 0 100 100"
      aria-hidden
      focusable="false"
    >
      {shape && (
        // 눌림(고른 날)은 바깥 g, 떨어짐(첫 등장)은 안쪽 g — 한 요소에 두 애니메이션을 번갈아 걸면
        // 선택이 풀릴 때 떨어짐이 다시 돌아 잠깐 사라진다
        <g className="grc-ink__press">
          <g className="grc-ink__blot">
            {/* 번짐 — 같은 모양을 조금 키워 옅게 깐다 */}
            <path className="grc-ink__bleed" d={shape.body} />
            <path className="grc-ink__body" d={shape.body} />
            {shape.dots.map((d, i) => (
              <circle
                key={i}
                className="grc-ink__dot"
                cx={d.x}
                cy={d.y}
                r={d.r}
              />
            ))}
          </g>
        </g>
      )}
      {ring && (
        <path className="grc-ink__ring" d={ringPath(seed)} pathLength={1} />
      )}
    </svg>
  );
};

export default GrowthInkBlot;
