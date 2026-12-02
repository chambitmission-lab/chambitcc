import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import treeLight from '../../assets/hero/xmas-tree-light.webp'
import treeDark from '../../assets/hero/xmas-tree-dark.webp'
import gifts from '../../assets/hero/xmas-gifts.webp'

/** 선물 꾸러미(제미나이, 마젠타 키 아웃 2026-12-02) — 트리 발치에 */
export const GiftsImg = ({ height, className = '' }: { height: number; className?: string }) => (
  <img src={gifts} alt="" aria-hidden className={`xs-gifts ${className}`} style={{ height }} />
)

/** 제미나이 트리 그림(마젠타 키 아웃, 2026-12-02) — 높이 기준. 라이트/다크 그림이 따로 있다 */
export const TreeImg = ({ height, className = '', style, lightOnly = false }: { height: number; className?: string; style?: CSSProperties; lightOnly?: boolean }) => (
  <span className={`xs-treeimg ${lightOnly ? 'xs-treeimg--lightonly' : ''} ${className}`} style={{ ...style, height }} aria-hidden>
    {/* 별 빛무리 — 작게 그려지면 그림 속 빛살이 묻혀서 그 자리에 빛을 한 겹 더 */}
    <span className="xs-flare">
      <span className="xs-flare__halo" />
      <span className="xs-flare__rays xs-flare__rays--cross" />
      <span className="xs-flare__rays xs-flare__rays--diag" />
      <span className="xs-flare__core" />
    </span>
    <img src={treeLight} alt="" className="xs-treeimg__light" style={{ height }} />
    <img src={treeDark} alt="" className="xs-treeimg__dark" style={{ height }} />
  </span>
)

/**
 * /news 성탄 시안 2차 그림 부품 — 눈 쌓임(SnowLedge) · 성탄 트리(XmasTree) · 전구 줄(StringLights).
 * 그림은 모두 SVG. 재질 흉내(나무결·천) 없이 빛·눈·형태로만.
 */

/** 같은 폭이면 같은 모양 — 다시 그려도 눈 둔덕이 흔들리지 않게 */
const seeded = (seed: number) => () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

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
/**
 * 판 윗변에 소복이 얹힌 눈. 판 모서리(radius)에서 가늘어지고, 가운데로 갈수록 두툼한 둔덕이 이어진다.
 * 윗면은 볼록한 덩어리들, 아랫면은 판 가장자리를 따라 흘러내린 고드름 같은 눈물방울 몇 개.
 * 윗면 하이라이트 · 아랫면 푸른 그늘 · 반짝이는 결정 점 몇 개.
 *  - edge: 판 윗변이 SVG 안 어디(y)인지. 그 위로 눈 둔덕, 그 아래로 흘러내림.
 */
export const SnowLedge = ({
  radius = 20,
  height = 12,
  drips = true,
  glints = 4,
  seed = 7,
  className = '',
  style,
  groundRef,
}: {
  radius?: number
  /** 둔덕 최대 높이(px) */
  height?: number
  drips?: boolean
  glints?: number
  seed?: number
  className?: string
  style?: CSSProperties
  /** 눈이 내려앉을 윗면 띠(LetterSeasonFx targetRef) */
  groundRef?: React.Ref<HTMLSpanElement>
}) => {
  const [ref, w] = useWidth<HTMLSpanElement>()
  const edge = height + 2
  const H = edge + 9
  const shape = useMemo(() => {
    if (w < 40) return null
    const r = seeded(seed + Math.round(w / 40))
    const x0 = radius * 0.35
    const x1 = w - radius * 0.35
    // 두께 — 모서리에서 0, 안쪽으로 들어가며 둥글게 차오른다
    const thick = (x: number) => {
      const d = Math.min(x - x0, x1 - x)
      const ramp = Math.min(1, d / (radius * 1.6 + 10))
      return Math.sin((ramp * Math.PI) / 2)
    }
    // 윗면 덩어리
    const pts: { x: number; y: number }[] = []
    let x = x0
    while (x < x1) {
      const lump = height * (0.55 + r() * 0.45)
      pts.push({ x, y: edge - lump * thick(x) })
      x += 16 + r() * 30
    }
    pts.push({ x: x1, y: edge })
    pts[0] = { x: x0, y: edge }
    let top = `M${x0} ${edge}`
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]
      const b = pts[i]
      const mx = (a.x + b.x) / 2
      // 덩어리 사이는 살짝 패인다
      const dip = Math.min(a.y, b.y) + (edge - Math.min(a.y, b.y)) * 0.22
      top += ` Q${a.x + (mx - a.x) * 0.5} ${a.y - 1.2} ${mx} ${Math.max(dip, Math.min(a.y, b.y))}`
      top += ` Q${mx + (b.x - mx) * 0.5} ${b.y - 1.2} ${b.x} ${b.y}`
    }
    // 아랫면 — 판 가장자리를 따라 돌아오며 흘러내린 방울
    let bottom = ''
    const dripList: { x: number; len: number; wd: number }[] = []
    if (drips) {
      let dx = x1 - 30 - r() * 40
      while (dx > x0 + 30) {
        if (thick(dx) > 0.7) dripList.push({ x: dx, len: 3 + r() * 6, wd: 4 + r() * 5 })
        dx -= 50 + r() * 90
      }
    }
    bottom = `L${x1} ${edge + 1.2}`
    for (const d of dripList) {
      bottom += ` L${d.x + d.wd} ${edge + 1.4} C${d.x + d.wd * 0.6} ${edge + 2} ${d.x + d.wd * 0.5} ${edge + d.len} ${d.x} ${edge + d.len}`
      bottom += ` C${d.x - d.wd * 0.5} ${edge + d.len} ${d.x - d.wd * 0.6} ${edge + 2} ${d.x - d.wd} ${edge + 1.4}`
    }
    bottom += ` L${x0} ${edge + 1.2} Z`
    const gl = Array.from({ length: glints }, () => {
      const gx = x0 + (x1 - x0) * (0.08 + r() * 0.84)
      return { x: gx, y: edge - height * 0.55 * thick(gx), d: r() * 4 }
    })
    return { body: top + ' ' + bottom, rim: top, gl }
  }, [w, radius, height, drips, glints, seed, edge])

  return (
    <span ref={ref} className={`xs-ledge ${className}`} style={{ ...style, height: H, top: -edge }} aria-hidden>
      {groundRef && <span ref={groundRef} className="xs-ledge__ground" style={{ top: 2, height: edge - 2 }} />}
      {shape && (
        <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`}>
          <defs>
            <linearGradient id={`xsl-${seed}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" className="xs-ledge__hi" />
              <stop offset="0.55" className="xs-ledge__mid" />
              <stop offset="1" className="xs-ledge__lo" />
            </linearGradient>
          </defs>
          <path d={shape.body} fill={`url(#xsl-${seed})`} className="xs-ledge__body" />
          {/* 윗면 빛줄 */}
          <path d={shape.rim} className="xs-ledge__rim" />
          {shape.gl.map((g, i) => (
            <g key={i} transform={`translate(${g.x} ${g.y})`} className="xs-ledge__glint" style={{ animationDelay: `${g.d}s` }}>
              <path d="M0 -3.4 L0.6 -0.6 L3.4 0 L0.6 0.6 L0 3.4 L-0.6 0.6 L-3.4 0 L-0.6 -0.6 Z" />
            </g>
          ))}
        </svg>
      )}
    </span>
  )
}

// ── 성탄 트리 ───────────────────────────────────────
/**
 * 다섯 층 전나무 — 층마다 아래 가장자리가 물결치며 늘어지고, 그 위에 눈이 얹힌다.
 * 전구는 나선으로 감긴 따뜻한 빛(하나씩 숨 쉬듯), 장식 구슬 몇 개, 꼭대기 별.
 */
const TIERS = [
  { top: 22, bot: 58, hw: 17 },
  { top: 38, bot: 80, hw: 26 },
  { top: 56, bot: 104, hw: 35 },
  { top: 76, bot: 130, hw: 45 },
  { top: 98, bot: 156, hw: 55 },
]

const tierPath = (t: (typeof TIERS)[number], scallops: number) => {
  const cx = 60
  let d = `M${cx} ${t.top}`
  d += ` C${cx - t.hw * 0.3} ${t.top + (t.bot - t.top) * 0.45} ${cx - t.hw * 0.75} ${t.bot - 8} ${cx - t.hw} ${t.bot}`
  const step = (t.hw * 2) / scallops
  for (let i = 0; i < scallops; i++) {
    const x0 = cx - t.hw + step * i
    const x1 = x0 + step
    d += ` Q${(x0 + x1) / 2} ${t.bot - 6.5} ${x1} ${t.bot + (i === scallops - 1 ? 0 : 0.5)}`
  }
  d += ` C${cx + t.hw * 0.75} ${t.bot - 8} ${cx + t.hw * 0.3} ${t.top + (t.bot - t.top) * 0.45} ${cx} ${t.top} Z`
  return d
}

/** 층 아래 가장자리 위 눈 — 물결 마루마다 솜뭉치 */
const tierSnow = (t: (typeof TIERS)[number], scallops: number) => {
  const cx = 60
  const step = (t.hw * 2) / scallops
  const lumps: { x: number; y: number; rx: number; ry: number }[] = []
  for (let i = 0; i <= scallops; i++) {
    const x = cx - t.hw + step * i
    // 바깥쪽 끝은 조금 아래, 가운데로 갈수록 위(층이 겹치는 자리)
    const edgeK = Math.abs(x - cx) / t.hw
    lumps.push({ x, y: t.bot - 3.2 - (1 - edgeK) * 1.5, rx: step * 0.42, ry: 2.4 + (1 - edgeK) * 0.6 })
  }
  return lumps
}

const LIGHT_COLORS = ['#ffd77a', '#fff1c4', '#ffc35a', '#ffe6a3']
const ORNAMENTS = [
  { x: 49, y: 70, c: '#d6404a' },
  { x: 74, y: 92, c: '#e7b54a' },
  { x: 41, y: 118, c: '#3182f6' },
  { x: 82, y: 122, c: '#d6404a' },
  { x: 60, y: 140, c: '#e7b54a' },
  { x: 30, y: 146, c: '#d6404a' },
  { x: 92, y: 148, c: '#3182f6' },
]

export const XmasTree = ({ size = 120, className = '', style }: { size?: number; className?: string; style?: CSSProperties }) => {
  const scallops = [3, 4, 5, 6, 7]
  // 나선 전구 — 층마다 왼쪽 위 → 오른쪽 아래로 처지는 줄 위에 점점이
  const lights = useMemo(() => {
    const out: { x: number; y: number; c: string; d: number }[] = []
    let k = 0
    TIERS.forEach((t, ti) => {
      const n = 3 + ti
      const yA = t.top + (t.bot - t.top) * 0.42
      const yB = t.bot - 9
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n
        const span = t.hw * (0.45 + 0.45 * f)
        const x = 60 + (ti % 2 ? 1 : -1) * (f * 2 - 1) * span * 0.95
        const y = yA + (yB - yA) * f + Math.sin(f * Math.PI) * 3
        out.push({ x, y, c: LIGHT_COLORS[k % LIGHT_COLORS.length], d: (k * 0.37) % 3 })
        k++
      }
    })
    return out
  }, [])
  const garlands = TIERS.map((t, ti) => {
    const yA = t.top + (t.bot - t.top) * 0.42
    const yB = t.bot - 9
    const s = ti % 2 ? 1 : -1
    const ax = 60 - s * t.hw * 0.45
    const bx = 60 + s * t.hw * 0.86
    return `M${ax} ${yA} Q${(ax + bx) / 2} ${(yA + yB) / 2 + 6} ${bx} ${yB}`
  })
  return (
    <span className={`xs-tree ${className}`} style={{ ...style, width: size, height: (size * 178) / 120 }} aria-hidden>
      <svg viewBox="0 0 120 178" width="100%" height="100%" overflow="visible">
        <defs>
          <linearGradient id="xsTreeFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="xs-tree__g1" />
            <stop offset="1" className="xs-tree__g2" />
          </linearGradient>
          <linearGradient id="xsTreeSide" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#000" stopOpacity="0" />
            <stop offset="0.55" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.22" />
          </linearGradient>
          <radialGradient id="xsBulb">
            <stop offset="0" stopColor="#fff" />
            <stop offset="0.5" stopColor="currentColor" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="xsOrnHi" cx="0.35" cy="0.3" r="0.6">
            <stop offset="0" stopColor="#fff" stopOpacity="0.85" />
            <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* 바닥 그늘 + 눈 둔덕 */}
        <ellipse cx="60" cy="171" rx="50" ry="6" className="xs-tree__mound" />
        <rect x="54.5" y="152" width="11" height="17" rx="2" className="xs-tree__trunk" />
        {[...TIERS].reverse().map((t, ri) => {
          const i = TIERS.length - 1 - ri
          return (
            <g key={i}>
              <path d={tierPath(t, scallops[i])} fill="url(#xsTreeFill)" />
              <path d={tierPath(t, scallops[i])} fill="url(#xsTreeSide)" />
              {/* 가지결 몇 줄 */}
              <path
                d={`M60 ${t.top + 8} L${60 - t.hw * 0.55} ${t.bot - 6} M60 ${t.top + 8} L${60 + t.hw * 0.55} ${t.bot - 6} M60 ${t.top + 12} L60 ${t.bot - 5}`}
                className="xs-tree__vein"
              />
              {tierSnow(t, scallops[i]).map((l, j) => (
                <ellipse key={j} cx={l.x} cy={l.y} rx={l.rx} ry={l.ry} className="xs-tree__snow" />
              ))}
              <path d={garlands[i]} className="xs-tree__wire" />
            </g>
          )
        })}
        {/* 꼭대기 눈 */}
        <ellipse cx="60" cy="25" rx="5" ry="2.2" className="xs-tree__snow" />
        {ORNAMENTS.map((o, i) => (
          <g key={i}>
            <circle cx={o.x} cy={o.y} r="3.6" fill={o.c} />
            <circle cx={o.x} cy={o.y} r="3.6" fill="url(#xsOrnHi)" />
          </g>
        ))}
        {lights.map((l, i) => (
          <g key={i} className="xs-tree__bulb" style={{ color: l.c, animationDelay: `${l.d}s` }}>
            <circle cx={l.x} cy={l.y} r="5.2" fill="url(#xsBulb)" opacity="0.55" />
            <circle cx={l.x} cy={l.y} r="1.6" fill="#fffaf0" />
          </g>
        ))}
        {/* 별 */}
        <g transform="translate(60 14)">
         <g className="xs-tree__star">
          <circle r="13" className="xs-tree__star-halo" />
          <path d="M0 -11 L3 -3.6 L10.6 -3.4 L4.6 1.6 L6.8 9.2 L0 4.8 L-6.8 9.2 L-4.6 1.6 L-10.6 -3.4 L-3 -3.6 Z" fill="#f7c948" stroke="#fff3c4" strokeWidth="0.8" strokeLinejoin="round" />
         </g>
        </g>
      </svg>
    </span>
  )
}

// ── 전구 줄 ─────────────────────────────────────────
/** 판 위에 늘어진 전구 줄 — 처진 줄 몇 구간, 구간마다 전구가 순서대로 숨 쉰다 */
export const StringLights = ({ swags = 3, sag = 18, className = '', style }: { swags?: number; sag?: number; className?: string; style?: CSSProperties }) => {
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
      d += `${s ? ' ' : 'M'}${s ? `M${x0} 4` : `${x0} 4`} Q${(x0 + x1) / 2} ${4 + sag * 2} ${x1} 4`
      for (let i = 1; i <= per; i++) {
        const t = i / (per + 1)
        const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * ((x0 + x1) / 2) + t * t * x1
        const y = (1 - t) * (1 - t) * 4 + 2 * (1 - t) * t * (4 + sag * 2) + t * t * 4
        const slope = 2 * (1 - t) * (sag * 2) - 2 * t * (sag * 2)
        bulbs.push({ x, y, a: (Math.atan2(slope, x1 - x0) * 180) / Math.PI, i: bulbs.length })
      }
    }
    return { d, bulbs }
  }, [w, swags, sag])
  const COLORS = ['#ffcf5c', '#ff8a7a', '#ffe9a8', '#8fd3a8', '#ffcf5c', '#9cc4ff']
  return (
    <span ref={ref} className={`xs-lights ${className}`} style={{ ...style, height: sag + 22 }} aria-hidden>
      {data && (
        <svg width={w} height={sag + 22} viewBox={`0 0 ${w} ${sag + 22}`} overflow="visible">
          <path d={data.d} className="xs-lights__wire" />
          {data.bulbs.map(b => (
            <g key={b.i} transform={`translate(${b.x} ${b.y}) rotate(${b.a})`}>
              <rect x="-1.6" y="-0.5" width="3.2" height="3" rx="0.6" className="xs-lights__cap" />
              <g className="xs-lights__bulb" style={{ color: COLORS[b.i % COLORS.length], animationDelay: `${(b.i % 6) * 0.45}s` }}>
                <circle cx="0" cy="8" r="8" className="xs-lights__glow" />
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

/**
 * 트리 + 선물 한 무리 — 같은 눈 바닥을 쓴다.
 * 트리 그림 아래 끝 = 트리 발치 눈더미 바닥. 선물은 그 눈더미 왼쪽 반을 덮으며 조금 앞(아래)에 앉고,
 * 선물 밑동은 작은 눈 둔덕에 묻힌다. 둘 아래로 하나의 바닥 그림자.
 */
export const TreeScene = ({ treeH, giftH, className = '', lightOnly = false }: { treeH: number; giftH: number; className?: string; lightOnly?: boolean }) => {
  const treeW = Math.round((treeH * 427) / 640)
  const giftW = Math.round((giftH * 364) / 360)
  const giftRight = Math.round(treeW * 0.5)
  const width = giftH > 0 ? giftRight + giftW : treeW
  return (
    <span className={`xs-scene ${className}`} style={{ width, height: treeH }} aria-hidden>
      <span className="xs-scene__shadow" style={{ width: width * 0.95, right: 0 }} />
      <TreeImg height={treeH} lightOnly={lightOnly} className="xs-scene__tree" style={{ right: 0, bottom: 0, left: 'auto', transform: 'none' }} />
      {giftH > 0 && (
        <>
          <img src={gifts} alt="" className="xs-scene__gifts" style={{ height: giftH, right: giftRight - giftW * 0.18, bottom: -Math.round(giftH * 0.08) }} />
          <span className="xs-scene__drift" style={{ width: giftW * 1.25, right: giftRight - giftW * 0.3, height: Math.max(6, giftH * 0.2) }} />
        </>
      )}
    </span>
  )
}
