// /news 성탄 장식(대림절 ~ 12/31, utils/newsChristmas.ts) — 이 파일은 그 기간에만 받는 지연 청크다.
// 2026-12-02 시안 A4 확정(/#/dev/news-xmas?v=a4):
//  - 머리말 위 전구 줄(차례로 숨 쉼)
//  - 머리말·탭 막대에 /worship 과 같은 눈(LetterSeasonFx) — 일부는 탭 막대 눈더미에 내려앉는다
//  - 탭 막대·소식 카드·오른쪽 주보 카드 윗변에 눈 쌓임(SnowLedge)
//  - 탭 막대 오른쪽 눈더미 위 트리(제미나이 그림, 라이트·다크 같은 그림) + 별 자리 은은한 빛무리
//  - 소식 카드 배경 = 눈 덮인 참빛교회(인사말 겨울 그림과 같은 파일, news-hero.css .nh-hero--xmas)
// 동작 줄이기면 눈·반짝임을 멈춘다(LetterSeasonFx 자체도 그리지 않는다).
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import LetterSeasonFx from '../../Ministry/LetterSeasonFx'
import treeImg from '../../../assets/news/xmas-tree.webp'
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

/** 같은 폭이면 같은 모양 — 다시 그려도 눈 둔덕이 흔들리지 않게 */
const seeded = (seed: number) => () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// ── 눈 쌓임 ─────────────────────────────────────────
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
}: {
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
  const shape = useMemo(() => {
    if (w < 40) return null
    const r = seeded(seed + Math.round(w / 40))
    const R = radius
    const f = (n: number) => n.toFixed(2)
    // 모서리 눈 두께(윗변과 만나는 곳) — 윗변 둔덕보다 조금 얇다
    const tc = height * 0.62
    /** 모서리 호를 타고 흘러내리는 눈 한 줄기. side=-1 왼쪽, 1 오른쪽.
     *  호의 각 a(0=윗변 끝 → A=옆면 쪽)마다 카드 윤곽 점과 바깥 법선으로 두께를 준다 */
    const corner = (side: -1 | 1) => {
      // 모서리를 다 돌지 않고 옆면에 닿기 전에 잦아든다(2026-12-02 "끝 둥근 방울이 어색" → 방울 없이 매끈하게)
      const A = ((50 + r() * 16) * Math.PI) / 180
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
    const poly = (list: [number, number][]) => list.map(([px, py]) => ` L${f(px)} ${f(py)}`).join('')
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
  }, [w, radius, height, glints, seed, edge])

  return (
    <span ref={ref} className={`nx-ledge ${className}`} style={{ ...style, height: H, top: -edge }} aria-hidden="true">
      {groundRef && <span ref={groundRef} className="nx-ledge__ground" style={{ top: 2, height: edge - 2 }} />}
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

// ── 트리 ────────────────────────────────────────────
/** 눈더미 위 트리 + 바닥 그림자 + 별 자리 빛무리(그림 속 별 중심 = 가로 56.8% · 세로 10.6%) */
const Tree = ({ height, className }: { height: number; className: string }) => (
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

/** 머리말 위 전구 줄 */
export const NewsXmasLights = () => <StringLights swags={3} sag={14} />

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
