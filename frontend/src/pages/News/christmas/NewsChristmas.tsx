// /news 성탄 장식(대림절 ~ 12/31, utils/newsChristmas.ts) — 이 파일은 그 기간에만 받는 지연 청크다.
// 2026-12-02 시안 A4 확정(/#/dev/news-xmas?v=a4):
//  - 머리말 위 전구 줄(차례로 숨 쉼) — 12-11 전나무 가지·리본·금종(E2)을 그 아래에 엮음
//  - 머리말·탭 막대에 /worship 과 같은 눈(LetterSeasonFx) — 일부는 탭 막대 눈더미에 내려앉는다
//  - 탭 막대·소식 카드·오른쪽 주보 카드 윗변에 눈 쌓임(SnowLedge)
//  - 탭 막대 오른쪽 눈더미 위 트리(제미나이 그림, 라이트·다크 같은 그림) + 별 자리 은은한 빛무리
//  - 소식 카드 배경 = 눈 덮인 참빛교회(인사말 겨울 그림과 같은 파일, news-hero.css .nh-hero--xmas)
// 동작 줄이기면 눈·반짝임을 멈춘다(LetterSeasonFx 자체도 그리지 않는다).
import { useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import LetterSeasonFx from '../../Ministry/LetterSeasonFx'
import treeImg from '../../../assets/news/xmas-tree.webp'
import { mulberry32 } from '../../../utils/random'
import './newsChristmas.css'

const useWidth = <T extends HTMLElement>() => {
  const ref = useRef<T>(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(Math.round(el.clientWidth)))
    ro.observe(el)
    setW(Math.round(el.clientWidth))
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

// ── 눈 쌓임 ─────────────────────────────────────────
const fx = (n: number) => n.toFixed(2)
const polyLine = (list: [number, number][]) => list.map(([px, py]) => ` L${fx(px)} ${fx(py)}`).join('')

/** 모서리 호를 타고 흘러내리는 눈 한 줄기. side=-1 왼쪽, 1 오른쪽.
 *  호의 각 a(0=윗변 끝 → A=옆면 쪽)마다 카드 윤곽 점과 바깥 법선으로 두께를 준다 */
const cornerFlow = (side: -1 | 1, w: number, R: number, edge: number, tc: number, A: number) => {
  const cx = side < 0 ? R : w - R
  const steps = 18
  const inner: [number, number][] = []
  const outer: [number, number][] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const ang = A * t
    const sn = Math.sin(ang)
    const cs = Math.cos(ang)
    // 카드 윤곽에서 0.6px 안쪽(테두리를 덮는다)
    const ix = cx + side * (R - 0.6) * sn
    const iy = edge + R - (R - 0.6) * cs
    // 위는 두툼하게, 끝으로 갈수록 부드럽게 얇아져 카드 옆면에 녹아든다(smoothstep — 끝에서 기울기 0)
    const ease = 1 - t * t * (3 - 2 * t)
    const th = tc * ease
    inner.push([ix, iy])
    outer.push([ix + side * th * sn, iy - th * cs])
  }
  return { inner, outer }
}

/**
 * 세밀한 눈(rich) — 실제로 쌓인 눈처럼 보이게 하는 네 가지(2026-12-16 /groups "정말 눈이 쌓인 느낌"):
 *  ① 윗면: 일정한 물결 대신 길고 낮은 굴곡에 군데군데 더미가 솟는다. 뒤쪽 둔덕이 한 겹 더 비쳐 깊이가 생긴다
 *  ② 아랫면: 판 윗변 밖으로 살짝 넘쳐 처진 눈 처마 — 넓고 얕게 늘어지다 몇 곳은 묵직하게 처진다
 *  ③ 고드름: 둥근 물방울 대신 가늘고 끝이 뾰족한 반투명 얼음, 길고 짧은 것이 짝지어 달린다
 *  ④ 재질: 처마 밑 푸른 그늘·윗면 빛·고운 가루 알갱이는 SVG 필터로(렌더에서)
 */
const richLedge = (w: number, R: number, height: number, seed: number, glints: number) => {
  const edge = height + 2
  const r = mulberry32(seed + Math.round(w / 40))
  const tc = height * 0.62
  const hs = Math.min(1.2, Math.max(0.6, height / 12))
  const L = cornerFlow(-1, w, R, edge, tc, ((50 + r() * 16) * Math.PI) / 180)
  const Rt = cornerFlow(1, w, R, edge, tc, ((50 + r() * 16) * Math.PI) / 180)
  const x0 = R
  const x1 = w - R

  // 겹친 사인 물결(0..1) — 파장이 서로 달라 되풀이가 눈에 띄지 않는다
  const AMP = [0.5, 0.3, 0.2]
  const wave = (lens: number[]) => {
    const ph = lens.map(() => r() * Math.PI * 2)
    return (x: number) => 0.5 + 0.5 * lens.reduce((s, l, i) => s + AMP[i] * Math.sin((x / l) * Math.PI * 2 + ph[i]), 0)
  }
  type Bump = { x: number; a: number; s: number }
  const bump = (list: Bump[], x: number) => list.reduce((s, b) => s + b.a * Math.exp(-(((x - b.x) / b.s) ** 2)), 0)
  const nTop = wave([96, 41, 19])
  const nBack = wave([120, 53, 23])
  const nLip = wave([58, 27, 13])

  // 군데군데 솟은 더미
  const heaps: Bump[] = []
  for (let hx = x0 + 30 + r() * 90; hx < x1 - 30; hx += 110 + r() * 170) heaps.push({ x: hx, a: 0.3 + r() * 0.3, s: 12 + r() * 12 })
  // 묵직하게 처진 처마
  const sags: Bump[] = []
  for (let sx = x0 + 24 + r() * 60; sx < x1 - 24; sx += 70 + r() * 130) sags.push({ x: sx, a: (2 + r() * 2.8) * hs, s: 4.5 + r() * 5 })

  const ramp = (x: number) => Math.sin((Math.min(1, Math.max(0, Math.min(x - x0, x1 - x)) / (R + 30)) * Math.PI) / 2)
  const thick = (x: number, k: number) => tc + (height * Math.min(1.5, k) - tc) * ramp(x)
  const kFront = (x: number) => 0.48 + 0.52 * nTop(x) + bump(heaps, x)
  const kBack = (x: number) => 0.74 + 0.4 * nBack(x) + bump(heaps, x - 9) * 0.8
  const lipRamp = (x: number) => {
    const t = Math.min(1, Math.max(0, Math.min(x - x0, x1 - x) / (R * 0.5 + 12)))
    return t * t * (3 - 2 * t)
  }
  const lip = (x: number) => lipRamp(x) * ((0.6 + 2.4 * Math.pow(nLip(x), 1.7)) * hs + bump(sags, x))

  const STEP = 3
  const xs: number[] = []
  for (let x = x0; x < x1; x += STEP) xs.push(x)
  xs.push(x1)

  // 앞 눈: 왼쪽 흘러내린 끝 → 윗면 → 오른쪽 끝 → 처마(아랫면) → 왼쪽 끝
  const lOuterUp = [...L.outer].reverse()
  let body = `M${fx(lOuterUp[0][0])} ${fx(lOuterUp[0][1])}` + polyLine(lOuterUp.slice(1))
  for (const x of xs) body += ` L${fx(x)} ${fx(edge - thick(x, kFront(x)))}`
  body += polyLine(Rt.outer.slice(1)) + polyLine([...Rt.inner].reverse())
  for (let i = xs.length - 1; i >= 0; i--) body += ` L${fx(xs[i])} ${fx(edge + 0.6 + lip(xs[i]))}`
  body += polyLine(L.inner) + ' Z'

  // 뒤 둔덕 — 앞 눈이 낮은 곳에서만 비친다
  let back = `M${fx(x0)} ${fx(edge)}`
  for (const x of xs) back += ` L${fx(x)} ${fx(edge - thick(x, kBack(x)))}`
  back += ` L${fx(x1)} ${fx(edge)} Z`

  // 고드름 — 처진 곳 몇 군데에, 가끔 짧은 것이 곁에 하나 더
  const icicles: string[] = []
  const icicle = (x: number, len: number, wd: number) => {
    const y0 = edge + lip(x) * 0.5
    icicles.push(
      `M${fx(x - wd)} ${fx(y0)} Q${fx(x - wd * 0.3)} ${fx(y0 + len * 0.5)} ${fx(x)} ${fx(y0 + lip(x) * 0.5 + len)} Q${fx(x + wd * 0.3)} ${fx(y0 + len * 0.5)} ${fx(x + wd)} ${fx(y0)} Z`,
    )
  }
  for (const s of sags) {
    if (lipRamp(s.x) < 0.95 || r() > 0.5) continue
    const len = (6 + r() * 8) * hs
    icicle(s.x + (r() - 0.5) * 3, len, 1.5 + r() * 1.1)
    if (r() < 0.55) icicle(s.x + (r() < 0.5 ? -1 : 1) * (4.5 + r() * 4), len * (0.35 + r() * 0.3), 1.2 + r() * 0.6)
  }

  const gl = Array.from({ length: glints }, () => {
    const gx = x0 + (x1 - x0) * (0.08 + r() * 0.84)
    return { x: gx, y: edge - thick(gx, kFront(gx)) * 0.6, d: r() * 4 }
  })
  return { body, back, icicles, gl }
}

/**
 * 판 윗변에 얹힌 눈. 안쪽으로 두툼한 둔덕이 둥근 모서리를 타고 내려가며 점점 얇아져 옆면에 녹아든다
 * (2026-12-02 "붕 떠 보인다" — 모서리에서 뚝 끊기던 것을 카드 윤곽에 붙였다). 가장자리 고드름 몇 개,
 * 윗면 빛줄·아랫면 푸른 그늘·가끔 반짝이는 결정. 부모는 position 이 있어야 한다.
 */
export const SnowLedge = ({
  radius = 20,
  height = 12,
  glints = 4,
  seed = 7,
  className = '',
  style,
  groundRef,
  rich = false,
}: {
  /** 세밀한 눈(richLedge) — 굴곡진 더미·처진 처마·고드름·그늘과 가루 질감 */
  rich?: boolean
  radius?: number
  height?: number
  glints?: number
  seed?: number
  className?: string
  style?: CSSProperties
  /** 눈이 내려앉을 윗면 띠(LetterSeasonFx targetRef) */
  groundRef?: React.Ref<HTMLSpanElement>
}) => {
  const [ref, w] = useWidth<HTMLSpanElement>()
  const edge = height + 2
  // 둥근 모서리를 타고 옆면으로 흘러내린 눈까지 담는 높이
  const H = edge + radius + 8
  const uid = useId().replace(/:/g, '')
  const richShape = useMemo(() => (rich && w >= 40 ? richLedge(w, radius, height, seed, glints) : null), [rich, w, radius, height, seed, glints])
  const shape = useMemo(() => {
    if (rich || w < 40) return null
    // 같은 폭이면 같은 모양 — 다시 그려도 눈 둔덕이 흔들리지 않게
    const r = mulberry32(seed + Math.round(w / 40))
    const R = radius
    const f = fx
    // 모서리 눈 두께(윗변과 만나는 곳) — 윗변 둔덕보다 조금 얇다
    const tc = height * 0.62
    // 모서리를 다 돌지 않고 옆면에 닿기 전에 잦아든다(2026-12-02 "끝 둥근 방울이 어색" → 방울 없이 매끈하게)
    const corner = (side: -1 | 1) => cornerFlow(side, w, R, edge, tc, ((50 + r() * 16) * Math.PI) / 180)
    const L = corner(-1)
    const Rt = corner(1)

    // 윗변 둔덕 — 양 끝은 모서리 눈 두께에서 이어지고 안쪽으로 두툼해진다
    const x0 = R
    const x1 = w - R
    const ramp = (x: number) => {
      const d = Math.min(x - x0, x1 - x)
      return Math.sin((Math.min(1, d / (R + 30)) * Math.PI) / 2)
    }
    const topY = (x: number, k: number) => edge - (tc + (height * k - tc) * ramp(x))
    const pts: { x: number; y: number }[] = [{ x: x0, y: edge - tc }]
    let x = x0 + 14 + r() * 20
    while (x < x1 - 10) {
      pts.push({ x, y: topY(x, 0.55 + r() * 0.45) })
      x += 16 + r() * 30
    }
    pts.push({ x: x1, y: edge - tc })
    let top = ''
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]
      const b = pts[i]
      const mx = (a.x + b.x) / 2
      const hi = Math.min(a.y, b.y)
      const mid = Math.min(edge - tc * 0.9, hi + (edge - hi) * 0.22)
      top += ` Q${f(a.x + (mx - a.x) * 0.5)} ${f(a.y - 1.2)} ${f(mx)} ${f(Math.max(mid, hi))}`
      top += ` Q${f(mx + (b.x - mx) * 0.5)} ${f(b.y - 1.2)} ${f(b.x)} ${f(b.y)}`
    }
    const poly = polyLine
    // 윗면(빛줄): 왼쪽 흘러내린 끝 → 왼쪽 모서리 → 윗변 → 오른쪽 모서리 → 오른쪽 끝
    const lOuterUp = [...L.outer].reverse()
    const rim =
      `M${f(lOuterUp[0][0])} ${f(lOuterUp[0][1])}` + poly(lOuterUp.slice(1)) + top + poly(Rt.outer.slice(1))

    // 아랫면: 오른쪽 끝 → 카드 윤곽 따라 윗변으로 → 고드름 → 왼쪽 모서리 → 왼쪽 끝
    const drips: { x: number; len: number; wd: number }[] = []
    let dx = x1 - 30 - r() * 40
    while (dx > x0 + 30) {
      if (ramp(dx) > 0.7) drips.push({ x: dx, len: 3 + r() * 6, wd: 4 + r() * 5 })
      dx -= 50 + r() * 90
    }
    const rInnerUp = [...Rt.inner].reverse()
    let bottom = poly(rInnerUp)
    for (const d of drips) {
      bottom += ` L${f(d.x + d.wd)} ${f(edge + 1)} C${f(d.x + d.wd * 0.6)} ${f(edge + 1.6)} ${f(d.x + d.wd * 0.5)} ${f(edge + d.len)} ${f(d.x)} ${f(edge + d.len)}`
      bottom += ` C${f(d.x - d.wd * 0.5)} ${f(edge + d.len)} ${f(d.x - d.wd * 0.6)} ${f(edge + 1.6)} ${f(d.x - d.wd)} ${f(edge + 1)}`
    }
    bottom += poly(L.inner) + ' Z'

    const gl = Array.from({ length: glints }, () => {
      const gx = x0 + (x1 - x0) * (0.08 + r() * 0.84)
      return { x: gx, y: topY(gx, 0.55), d: r() * 4 }
    })
    return { body: `${rim} ${bottom}`, rim, gl }
  }, [rich, w, radius, height, glints, seed, edge])

  return (
    <span ref={ref} className={`nx-ledge ${rich ? 'nx-ledge--rich' : ''} ${className}`} style={{ ...style, height: H, top: -edge }} aria-hidden="true">
      {groundRef && <span ref={groundRef} className="nx-ledge__ground" style={{ top: 2, height: edge - 2 }} />}
      {richShape && (
        <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`}>
          <defs>
            <linearGradient id={`${uid}-f`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" className="nx-ledge__hi" />
              <stop offset="0.55" className="nx-ledge__mid" />
              <stop offset="1" className="nx-ledge__lo" />
            </linearGradient>
            <linearGradient id={`${uid}-b`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" className="nx-ledge__back-hi" />
              <stop offset="0.6" className="nx-ledge__back-lo" />
            </linearGradient>
            <linearGradient id={`${uid}-i`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" className="nx-ice__hi" />
              <stop offset="1" className="nx-ice__lo" />
            </linearGradient>
            {/* 눈 재질 — 판에 떨어지는 그림자 + 처마 밑 푸른 그늘 + 윗면 빛 + 고운 가루 알갱이. 반짝임(glint)은 필터 밖이라 다시 그리지 않는다 */}
            <filter id={`${uid}-v`} filterUnits="userSpaceOnUse" x={-10} y={-14} width={w + 20} height={H + 28} colorInterpolationFilters="sRGB">
              <feGaussianBlur in="SourceAlpha" stdDeviation="2.2" result="soft" />
              <feOffset in="soft" dy="2.6" result="dropAt" />
              <feFlood style={{ floodColor: 'var(--nx-drop)' }} />
              <feComposite in2="dropAt" operator="in" result="drop" />
              <feOffset in="soft" dx="-0.8" dy="-3.4" result="up" />
              <feComposite in="SourceAlpha" in2="up" operator="out" result="underAt" />
              <feFlood style={{ floodColor: 'var(--nx-shade)' }} />
              <feComposite in2="underAt" operator="in" result="under" />
              <feOffset in="soft" dx="0.6" dy="2.4" result="down" />
              <feComposite in="SourceAlpha" in2="down" operator="out" result="topAt" />
              <feFlood floodColor="#fff" floodOpacity="0.9" />
              <feComposite in2="topAt" operator="in" result="lit" />
              <feTurbulence type="fractalNoise" baseFrequency="1.15" numOctaves="2" seed={seed % 97} result="noise" />
              <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.56  0 0 0 0 0.78  1.2 0 0 0 -0.56" result="specks" />
              <feComposite in="specks" in2="SourceAlpha" operator="in" result="grain" />
              <feMerge>
                <feMergeNode in="drop" />
                <feMergeNode in="SourceGraphic" />
                <feMergeNode in="grain" />
                <feMergeNode in="under" />
                <feMergeNode in="lit" />
              </feMerge>
            </filter>
          </defs>
          {richShape.icicles.map((d, i) => (
            <path key={i} d={d} fill={`url(#${uid}-i)`} className="nx-ice" />
          ))}
          <g filter={`url(#${uid}-v)`}>
            <path d={richShape.back} fill={`url(#${uid}-b)`} />
            <path d={richShape.body} fill={`url(#${uid}-f)`} />
          </g>
          {richShape.gl.map((g, i) => (
            <g key={i} transform={`translate(${g.x} ${g.y})`} className="nx-ledge__glint" style={{ animationDelay: `${g.d}s` }}>
              <path d="M0 -3.4 L0.6 -0.6 L3.4 0 L0.6 0.6 L0 3.4 L-0.6 0.6 L-3.4 0 L-0.6 -0.6 Z" />
            </g>
          ))}
        </svg>
      )}
      {shape && (
        <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`}>
          <defs>
            <linearGradient id={`nxl-${seed}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" className="nx-ledge__hi" />
              <stop offset="0.55" className="nx-ledge__mid" />
              <stop offset="1" className="nx-ledge__lo" />
            </linearGradient>
          </defs>
          <path d={shape.body} fill={`url(#nxl-${seed})`} />
          <path d={shape.rim} className="nx-ledge__rim" />
          {shape.gl.map((g, i) => (
            <g key={i} transform={`translate(${g.x} ${g.y})`} className="nx-ledge__glint" style={{ animationDelay: `${g.d}s` }}>
              <path d="M0 -3.4 L0.6 -0.6 L3.4 0 L0.6 0.6 L0 3.4 L-0.6 0.6 L-3.4 0 L-0.6 -0.6 Z" />
            </g>
          ))}
        </svg>
      )}
    </span>
  )
}

// ── 전구 줄 ─────────────────────────────────────────
const BULB_COLORS = ['#ffcf5c', '#ff8a7a', '#ffe9a8', '#8fd3a8', '#ffcf5c', '#9cc4ff']

/** 머리말 위로 늘어진 전구 줄 — 처진 줄 몇 구간, 전구가 차례로 숨 쉰다 */
export const StringLights = ({ swags = 3, sag = 14 }: { swags?: number; sag?: number }) => {
  const [ref, w] = useWidth<HTMLSpanElement>()
  const per = 7
  const data = useMemo(() => {
    if (w < 40) return null
    const seg = w / swags
    let d = ''
    const bulbs: { x: number; y: number; a: number; i: number }[] = []
    for (let s = 0; s < swags; s++) {
      const x0 = seg * s
      const x1 = x0 + seg
      const cx = (x0 + x1) / 2
      d += `${s ? ' ' : ''}M${x0} 4 Q${cx} ${4 + sag * 2} ${x1} 4`
      for (let i = 1; i <= per; i++) {
        const t = i / (per + 1)
        const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1
        const y = (1 - t) * (1 - t) * 4 + 2 * (1 - t) * t * (4 + sag * 2) + t * t * 4
        const slope = 2 * (1 - t) * (sag * 2) - 2 * t * (sag * 2)
        bulbs.push({ x, y, a: (Math.atan2(slope, x1 - x0) * 180) / Math.PI, i: bulbs.length })
      }
    }
    return { d, bulbs }
  }, [w, swags, sag])
  return (
    <span ref={ref} className="nx-lights" style={{ height: sag + 22 }} aria-hidden="true">
      {data && (
        <svg width={w} height={sag + 22} viewBox={`0 0 ${w} ${sag + 22}`} overflow="visible">
          <path d={data.d} className="nx-lights__wire" />
          {data.bulbs.map((b) => (
            <g key={b.i} transform={`translate(${b.x} ${b.y}) rotate(${b.a})`}>
              <rect x="-1.6" y="-0.5" width="3.2" height="3" rx="0.6" className="nx-lights__cap" />
              <g className="nx-lights__bulb" style={{ color: BULB_COLORS[b.i % BULB_COLORS.length], animationDelay: `${(b.i % 6) * 0.45}s` }}>
                <circle cx="0" cy="8" r="8" className="nx-lights__glow" />
                <path d="M0 2 C2.8 2 3.6 5.4 3.6 7.6 C3.6 10.2 1.8 12 0 12 C-1.8 12 -3.6 10.2 -3.6 7.6 C-3.6 5.4 -2.8 2 0 2 Z" fill="currentColor" />
                <ellipse cx="-1.1" cy="6" rx="0.9" ry="1.8" fill="#fff" opacity="0.7" />
              </g>
            </g>
          ))}
        </svg>
      )}
    </span>
  )
}

// ── 전나무 가지 + 금종 ────────────────────────────────
// 2026-12-11 시안 E2 확정(/#/dev/news-xmas?v=e2): 전구 줄과 같은 처짐 곡선을 따라 전나무 가지를 엮고(전선은 숨김),
// 이음매마다 붉은 리본, 가운데 금종 한 쌍이 흔들린다. 종에 마우스를 올리거나 누르면 크게 흔들리며 금빛 가루가 튄다.
// 종은 모바일에서 작게(0.82배) — 1차(1.35배)는 "모바일에서 너무 크다". D-day 꼬리표는 넣지 않기로 함.
const NEEDLE = ['#24573a', '#2f6b45', '#3d8455', '#4e9a66', '#1d4a31']
const Garland = ({ swags = 3, sag = 14 }: { swags?: number; sag?: number }) => {
  const [ref, w] = useWidth<HTMLSpanElement>()
  const [ring, setRing] = useState(0)
  const data = useMemo(() => {
    if (w < 40) return null
    const r = mulberry32(17 + Math.round(w / 50))
    const seg = w / swags
    const needles: { d: string; c: string }[] = []
    const berries: { x: number; y: number; r: number }[] = []
    for (let s = 0; s < swags; s++) {
      const x0 = seg * s
      const x1 = x0 + seg
      const cx = (x0 + x1) / 2
      const cy = 4 + sag * 2
      const n = Math.round(seg / 2.4)
      for (let i = 0; i <= n; i++) {
        const t = i / n
        const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1
        const y = (1 - t) * (1 - t) * 4 + 2 * (1 - t) * t * cy + t * t * 4 + 2.5
        for (let k = 0; k < 3; k++) {
          const a = r() * Math.PI * 2
          const len = 4 + r() * 4.5
          needles.push({
            d: `M${(x + Math.cos(a) * 1).toFixed(1)} ${(y + Math.sin(a) * 1).toFixed(1)} L${(x + Math.cos(a) * len).toFixed(1)} ${(y + Math.sin(a) * len * 0.75).toFixed(1)}`,
            c: NEEDLE[Math.floor(r() * NEEDLE.length)],
          })
        }
        if (r() < 0.05 && t > 0.1 && t < 0.9) berries.push({ x: x + (r() - 0.5) * 6, y: y + 2 + r() * 3, r: 1.6 + r() * 0.8 })
      }
    }
    const bows = Array.from({ length: swags + 1 }, (_, s) => ({ x: seg * s, y: 6 }))
    // 솔잎 한 올마다 <path> 를 만들면 PC 폭에서 DOM 이 1,500개를 넘는다 — 같은 색끼리 한 path 로 묶는다(색 5개 = path 5개)
    const strands = NEEDLE.map((c) => ({ c, d: needles.filter((n) => n.c === c).map((n) => n.d).join(' ') })).filter((g) => g.d)
    return { needles: strands, berries, bows, bell: { x: seg * Math.floor(swags / 2) + seg / 2, y: 4 + sag + 6 } }
  }, [w, swags, sag])

  return (
    <span ref={ref} className="nx-garland" style={{ height: sag + 60 }} aria-hidden>
      {data && (
        <svg width={w} height={sag + 60} viewBox={`0 0 ${w} ${sag + 60}`} overflow="visible">
          <defs>
            <linearGradient id="nx-bell" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#b9851f" />
              <stop offset="0.35" stopColor="#ffe08a" />
              <stop offset="0.6" stopColor="#e9b43c" />
              <stop offset="1" stopColor="#9a6c12" />
            </linearGradient>
          </defs>
          <g className="nx-garland__green">
            {data.needles.map((n) => <path key={n.c} d={n.d} stroke={n.c} />)}
          </g>
          {data.berries.map((b, i) => (
            <g key={i}>
              <circle cx={b.x} cy={b.y} r={b.r} fill="#c8352f" />
              <circle cx={b.x - b.r * 0.35} cy={b.y - b.r * 0.35} r={b.r * 0.35} fill="#fff" opacity="0.6" />
            </g>
          ))}
          {data.bows.map((b, i) => (
            <g key={i} transform={`translate(${b.x} ${b.y})`} className="nx-bow">
              <path d="M0 0 C-4 6 -6 13 -9 18 L-5 16 L-3 19 C-2 12 -1 6 0 0 Z" fill="#a92a2a" />
              <path d="M0 0 C4 6 6 13 9 18 L5 16 L3 19 C2 12 1 6 0 0 Z" fill="#a92a2a" />
              <path d="M0 0 C-5 -7 -13 -6 -12 0 C-11 5 -5 3 0 0 Z" fill="#d23c3c" />
              <path d="M0 0 C5 -7 13 -6 12 0 C11 5 5 3 0 0 Z" fill="#d23c3c" />
              <path d="M-10 -2 C-7 -4 -4 -3 -2 -1" stroke="#ff8a80" strokeWidth="1" fill="none" opacity="0.8" />
              <ellipse cx="0" cy="0" rx="2.6" ry="2.3" fill="#b52f2f" />
            </g>
          ))}
          <g transform={`translate(${data.bell.x} ${data.bell.y - 8})`}>
           <g className="nx-bells-size">
            <g
              key={ring}
              className={`nx-bells ${ring ? 'is-ring' : ''}`}
              onPointerEnter={() => setRing(n => n + 1)}
              onClick={() => setRing(n => n + 1)}
            >
              <path d="M0 0 L0 8" stroke="#a92a2a" strokeWidth="1.4" />
              {[-1, 1].map(side => (
                <g key={side} className={`nx-bell nx-bell--${side < 0 ? 'l' : 'r'}`} transform={`translate(${side * 7} 9)`}>
                  <g className="nx-bell__swing">
                    <circle cx="0" cy="17.5" r="2.4" fill="#8a5d0f" className="nx-bell__clap" />
                    <path d="M0 0 C-4 0 -6 3 -6.5 8 C-7 13 -8.5 15 -10.5 17 L10.5 17 C8.5 15 7 13 6.5 8 C6 3 4 0 0 0 Z" fill="url(#nx-bell)" />
                    <path d="M-10.5 17 L10.5 17 L10 18.6 L-10 18.6 Z" fill="#b98a26" />
                    <path d="M-3 3 C-4.5 6 -4.8 10 -5.5 13" stroke="#fff6cf" strokeWidth="1.2" fill="none" opacity="0.75" strokeLinecap="round" />
                  </g>
                </g>
              ))}
              <g transform="translate(0 7)">
                <path d="M0 0 C-4 -5 -10 -4 -9 0 C-8 3 -4 2 0 0 Z" fill="#d23c3c" />
                <path d="M0 0 C4 -5 10 -4 9 0 C8 3 4 2 0 0 Z" fill="#d23c3c" />
                <circle r="2.2" fill="#b52f2f" />
              </g>
              {ring > 0 && (
                <g className="nx-bells__spark">
                  {Array.from({ length: 7 }, (_, i) => {
                    const a = (-160 + i * 23) * (Math.PI / 180)
                    return <circle key={i} cx="0" cy="22" r="1.5" fill="#ffd66b" style={{ ['--dx' as string]: `${Math.cos(a) * 24}px`, ['--dy' as string]: `${-Math.abs(Math.sin(a)) * 16 - 4}px` }} />
                  })}
                </g>
              )}
              <rect x="-22" y="-4" width="44" height="40" fill="transparent" />
            </g>
           </g>
          </g>
        </svg>
      )}
    </span>
  )
}

// ── 트리 ────────────────────────────────────────────
/** 눈더미 위 트리 + 바닥 그림자 + 별 자리 빛무리(그림 속 별 중심 = 가로 56.8% · 세로 10.6%) */
export const Tree = ({ height, className }: { height: number; className: string }) => (
  <span className={`nx-tree ${className}`} style={{ height, width: Math.round((height * 187) / 280) }} aria-hidden="true">
    <span className="nx-tree__shadow" />
    <img src={treeImg} alt="" className="nx-tree__img" style={{ height }} decoding="async" />
    <span className="nx-tree__star" />
  </span>
)

// ── /worship 눈 ────────────────────────────────────
const Snowfall = ({ ground, amount, className = '', style }: { ground: HTMLElement | null; amount: number; className?: string; style?: CSSProperties }) => {
  const box = useRef<HTMLDivElement>(null)
  const target = useMemo(() => ({ current: ground }), [ground])
  return (
    <div ref={box} className={`nx-fx ${className}`} style={style} aria-hidden="true">
      {ground && <LetterSeasonFx season="winter" boxRef={box} targetRef={target} amount={amount} />}
    </div>
  )
}

/** 머리말 + 탭 막대를 덮는 눈 — 본문 열(position: relative) 맨 위에 깐다. 일부는 탭 막대 눈더미에 앉는다 */
export const NewsXmasHeaderSnow = ({
  header,
  seg,
  ground,
}: {
  header: HTMLElement | null
  seg: HTMLElement | null
  ground: HTMLElement | null
}) => {
  const [h, setH] = useState(0)
  useLayoutEffect(() => {
    if (!header || !seg) return
    const calc = () => setH(header.offsetHeight + seg.offsetHeight + 4)
    calc()
    const ro = new ResizeObserver(calc)
    ro.observe(header)
    ro.observe(seg)
    return () => ro.disconnect()
  }, [header, seg])
  return h ? <Snowfall ground={ground} amount={0.55} className="nx-fx--header" style={{ height: h }} /> : null
}

/** 머리말 위 전나무 가지 + 금종 + 전구 줄(가지가 먼저 깔리고 전구가 그 위) */
export const NewsXmasLights = () => (
  <>
    <Garland swags={3} sag={14} />
    <StringLights swags={3} sag={14} />
  </>
)

/** 탭 막대 — 눈 쌓임(눈이 앉는 자리) + 오른쪽 끝 트리 */
export const NewsXmasSegDecor = ({ groundRef }: { groundRef: React.Ref<HTMLSpanElement> }) => (
  <>
    <SnowLedge radius={20} height={11} seed={3} className="nx-ledge--seg" groundRef={groundRef} />
    <Tree height={84} className="nx-tree--m" />
    <Tree height={124} className="nx-tree--pc" />
  </>
)

/** 고른 탭 구슬 위 작은 별빛 */
export const NewsXmasMarkerSpark = () => (
  <span className="nx-marker-spark" aria-hidden="true">
    <svg width="11" height="11" viewBox="-50 -50 100 100">
      <path d="M0 -48 C3 -12 12 -3 48 0 C12 3 3 12 0 48 C-3 12 -12 3 -48 0 C-12 -3 -3 -12 0 -48 Z" fill="currentColor" />
    </svg>
  </span>
)

/** 소식 카드(교회 배경) — 윗변 눈 쌓임 + 글자 쪽 옅은 막 + 카드 안 눈(바닥 띠에 내려앉아 녹는다) */
export const NewsXmasHeroDecor = () => {
  const [ground, setGround] = useState<HTMLSpanElement | null>(null)
  return (
    <>
      <SnowLedge radius={24} height={13} seed={11} className="nx-ledge--hero" />
      <span className="nx-scrim" aria-hidden="true" />
      <span className="nx-hero-fx" aria-hidden="true">
        <span ref={setGround} className="nx-hero-fx__ground" />
        <Snowfall ground={ground} amount={0.9} />
      </span>
    </>
  )
}

/** 오른쪽 레일 첫 카드 윗변 눈 쌓임 — 레일(aside) 의 padding-top(16px) 자리에 앉는다 */
export const NewsXmasRailLedge = () => (
  <span className="nx-rail-ledge" aria-hidden="true">
    <SnowLedge radius={16} height={10} seed={21} glints={3} />
  </span>
)

/**
 * 제목 글자 위 눈 — 같은 글자를 한 겹 더 깔고 SVG 필터로 '위를 향한 획의 윗면'만 남겨 흰 눈으로 칠한다
 * (위가 트인 윗면만 — 획 사이엔 안 쌓인다). 몽글몽글하게 흔든다.
 */
export const NewsXmasTitleSnow = ({ text }: { text: string }) => (
  <>
    <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
      <filter id="nx-title-snow" x="-5%" y="-40%" width="110%" height="170%" colorInterpolationFilters="sRGB">
        {/* 글자를 아래로 길게 늘여 본 그림자(3~23px 아래까지)를 빼면 위가 트인 윗면만 남는다 — 획 사이 안쪽엔 안 쌓인다 */}
        <feMorphology in="SourceAlpha" operator="dilate" radius="0 10" result="tall" />
        <feOffset in="tall" dy="13" result="down" />
        <feComposite in="SourceAlpha" in2="down" operator="out" result="tops" />
        <feMorphology in="tops" operator="dilate" radius="0.9" result="fat" />
        <feOffset in="fat" dy="-1.2" result="up" />
        <feTurbulence type="fractalNoise" baseFrequency="0.22" numOctaves="1" seed="4" result="noise" />
        <feDisplacementMap in="up" in2="noise" scale="3" xChannelSelector="R" yChannelSelector="G" result="lumpy" />
        <feGaussianBlur in="lumpy" stdDeviation="0.5" result="soft" />
        <feComponentTransfer in="soft" result="cap">
          <feFuncA type="linear" slope="2.6" intercept="-0.5" />
        </feComponentTransfer>
        <feFlood className="nx-title-snow__color" result="white" />
        <feComposite in="white" in2="cap" operator="in" />
      </filter>
    </svg>
    <span className="nx-title-snow" aria-hidden="true">
      {text}
    </span>
  </>
)
