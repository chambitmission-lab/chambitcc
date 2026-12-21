// 봉인 다이얼의 먹 붓 링 — 굵기가 같은 선(stroke)이 아니라 붓 한 획의 "모양"을 직접 그린다.
// 12시에서 눌러 시작(둥근 머리) → 굵기가 천천히 출렁이며 돌다 → 끝에서 붓이 말라 가닥으로 갈라진다.
// 고른 굵기의 원에 테두리만 흔들면 "찌그러진 파란 선"으로 읽혀 어색했다(2026-12-21 시안 C2 확정).
// 결정적 난수(seed)라 같은 진행률이면 매번 같은 획이 나온다.

const CX = 104
const CY = 104
export const INK_RING_R = 86

const rng = (seed: number) => {
  let s = seed
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) | 0
    return ((s ^ (s >>> 14)) >>> 0) / 4294967296
  }
}

/** 부드러운 1차원 잡음(0~1) — 굵기 출렁임과 마른 가닥의 끊김에 쓴다 */
const noise1 = (seed: number) => {
  const r = rng(seed)
  const v = Array.from({ length: 64 }, r)
  return (x: number) => {
    const i = Math.floor(x)
    const f = x - i
    const u = f * f * (3 - 2 * f)
    return v[i & 63] * (1 - u) + v[(i + 1) & 63] * u
  }
}

const at = (t: number, r: number): [number, number] => {
  const a = -Math.PI / 2 + t * 2 * Math.PI
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)]
}

/** t0~t1(바퀴 비율) 구간의 띠 — 반폭 w(t), 중심선 어긋남 off(t) */
const band = (t0: number, t1: number, w: (t: number) => number, off: (t: number) => number = () => 0, n = 220) => {
  const outer: string[] = []
  const inner: string[] = []
  for (let k = 0; k <= n; k++) {
    const t = t0 + ((t1 - t0) * k) / n
    const c = INK_RING_R + off(t)
    const [ox, oy] = at(t, c + w(t))
    const [ix, iy] = at(t, c - w(t))
    outer.push(ox.toFixed(2) + ' ' + oy.toFixed(2))
    inner.push(ix.toFixed(2) + ' ' + iy.toFixed(2))
  }
  return 'M' + outer.concat(inner.reverse()).join('L') + 'Z'
}

/** 붓 반폭 — 머리에서 빠르게 눌리고, 55%부터 끝으로 마른다 */
const bodyWidth = (p: number, maxW: number, seed: number) => {
  const n = noise1(seed)
  return (t: number) => {
    const u = t / p
    const head = Math.min(1, Math.sqrt(u / 0.025))
    const taper = u < 0.55 ? 1 : 1 - 0.55 * ((u - 0.55) / 0.45) ** 1.4
    return Math.max(0.15, maxW * head * taper * (0.88 + 0.24 * n(u * 14)))
  }
}

/** 마른 붓 꼬리 — 가닥 여러 개가 군데군데 끊긴다 */
const strands = (p: number, count: number, maxW: number, seed: number, from = 0.62) => {
  const out: string[] = []
  const r = rng(seed)
  for (let s = 0; s < count; s++) {
    const off = (s / (count - 1) - 0.5) * maxW * 1.5
    const n = noise1(seed + s * 7)
    const w = 0.55 + r() * 0.5
    let start: number | null = null
    const N = 160
    for (let k = 0; k <= N; k++) {
      const u = from + ((1 - from) * k) / N
      const dry = (u - from) / (1 - from)
      const on = n(u * 38) > 0.18 + dry * 0.55
      if (on && start === null) start = u
      if ((!on || k === N) && start !== null) {
        if (u - start > 0.004) {
          out.push(band(start * p, u * p, () => w * (1 - dry * 0.5), (t) => off + (n((t / p) * 9) - 0.5) * 1.2, 30))
        }
        start = null
      }
    }
  }
  return out
}

export interface InkRingPaths {
  body: string
  core: string
  strands: string[]
}

/** 진행률(0~1)만큼 칠한 붓 링의 path들 */
export const buildInkRing = (progress: number): InkRingPaths | null => {
  const p = Math.min(1, Math.max(0, progress))
  if (p < 0.01) return null
  const w = bodyWidth(p, 3.4, 5)
  return {
    body: band(0, p * 0.8, w),
    // 먹이 고인 진한 심 — 몸통 가운데를 지난다
    core: band(0, p * 0.72, (t) => w(t) * 0.45),
    strands: strands(p, 4, 3.4, 21),
  }
}
