// 기도멍 — 비 오는 밤 창가(빗멍).
//
// 김 서린 유리 너머로 도시의 밤과 건너편 아파트가 번져 보인다. 건너편에 불 켜진 창 하나하나가
// 지금 이 화면에 함께 머무는 사람이다(숫자만, 신원 없음). 올려드린 기도는 유리에 손가락으로 쓴
// 글씨처럼 김을 닦아 내며 나타나고, 김이 다시 서리며 천천히 지워진다. 빗방울은 이따금 흘러내리며
// 김에 길을 내고, 그 길도 금세 다시 흐려진다.
//
// 그리는 법
//  - 풍경은 또렷한 판(sharp)과 흐린 판(blur, 축소→확대) 두 장. 김이 걷힌 곳만 또렷한 판이 보인다.
//  - "김이 걷힌 정도(clear)"를 매 프레임 기록에서 새로 그린다 — 글씨 블록·빗자국 점마다 나이로 알파를
//    정한다. 캔버스를 조금씩 지워 서서히 사라지게 하면 8비트 알파 반올림에 막혀 자국이 영영 남는다
//    (1차 시안의 검은 줄기 원인).
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { fitCanvas, wrapPrayerText, type WrappedLine } from './glyphLayout'
import type { SceneHandle, SceneProps } from './types'
import { prefersReducedMotion } from '../../../utils/prefersReducedMotion'

/** 창턱(글상자 자리) 높이 — CSS .pws-sill 과 같은 값 */
export const SILL_PX = 190
// 유리 위쪽은 말씀, 아래쪽은 함께 머무는 사람 한 줄이 차지한다
const GLASS_TOP_PAD = 132
const GLASS_BOTTOM_PAD = 64

const FOG_ALPHA = 0.5
// 글씨: 다 써진 뒤 또렷이 머무는 시간 → 다시 서리는 시간 — 글자 수에 맞춰 늘어난다
const WRITE_STEP = 0.1
/** 다 써진 뒤 읽을 여유 — 짧은 기도도 최소 6초, 긴 기도는 글자당 0.1초씩 더(최대 40초) */
const READ_MIN = 6
const READ_PER_CHAR = 0.1
const READ_MAX = 40
/** 서리는 시간 — 짧으면 8초, 길수록 조금 더 천천히(최대 14초) */
const FADE_MIN = 8
const FADE_PER_CHAR = 0.02
const FADE_MAX = 14

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** 글자 수 → 또렷이 머무는 시간(써지는 시간 포함)·서리는 시간 */
const textTiming = (n: number) => {
  const writeEnd = 0.2 + n * WRITE_STEP + 0.3
  const hold = writeEnd + clamp(n * READ_PER_CHAR, READ_MIN, READ_MAX)
  const fade = clamp(FADE_MIN + n * FADE_PER_CHAR, FADE_MIN, FADE_MAX)
  return { hold, fade }
}
// 빗자국이 다시 흐려지는 시간
const TRAIL_LIFE = 3.2

const rand = (a: number, b: number) => a + Math.random() * (b - a)

interface Block {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  /** 화면 좌표 — 블록 가운데·크기·기울기 */
  cx: number
  cy: number
  bw: number
  bh: number
  rot: number
  born: number
  /** 또렷이 머무는 시간(써지는 시간 포함)·서리는 시간 — 초 */
  hold: number
  fade: number
  chars: { ch: string; x: number; y: number; at: number; done: boolean; drip: number }[]
}

/** 손으로 쓴 글씨 한 묶음 — 쓰는 동안은 또렷하고, 다 쓴 뒤(sealed)부터 김이 다시 서린다.
    획은 이 캔버스에만 있다(점 기록도 남기지 않는다) — 서리고 나면 어디에도 없다 */
interface Ink {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  open: boolean
  down: boolean
  /** 다 쓴 시각(장면 시계) — 쓰는 중에는 -1 */
  born: number
  hold: number
  fade: number
  /** 그은 길이(px) — 머무는 시간과 '기도로 볼 만큼 썼나'를 정한다 */
  len: number
  /** 직전 점·직전 중간점·직전 굵기·직전 시각(ms) */
  lx: number
  ly: number
  mx: number
  my: number
  lw: number
  lt: number
  /** 지금 획의 가장 낮은 점 — 물이 맺혀 흘러내릴 자리 */
  lowX: number
  lowY: number
  strokeLen: number
  drips: { x: number; y: number; at: number }[]
}

// 손글씨: 이만큼은 그어야 기도로 본다(px) · 동시에 남겨 두는 묶음 수
const INK_MIN_LEN = 60
const INK_KEEP = 4

interface TrailPt {
  x: number
  y: number
  r: number
  born: number
}

interface Drop {
  x: number
  y: number
  r: number
  vy: number
  wait: number
  seed: number
  trail: TrailPt[]
  lastBead: number
  /** 다 흘러내렸다 — 자국만 사라지면 지운다 */
  gone: boolean
}

interface Bead {
  x: number
  y: number
  r: number
}

interface Cell {
  x: number
  y: number
  w: number
  h: number
  color: string
  /** 켜짐 정도 0~1 (부드럽게 켜지고 꺼진다) */
  on: number
  /** 잠깐 더 밝아지기 시작한 시각(누군가 기도를 올려드렸다) — 없으면 -1 */
  flareAt: number
  /** 내가 불빛을 건넨 시각 — 없으면 -1 */
  blessAt: number
  /** 먼저 다녀간 사람이 켜두고 간 불 — 사람이 있는 창과 달리 따뜻한 금빛으로 켜진다 */
  kept: boolean
}

// 올려드린 창이 밝아지는 흐름 — 천천히 밝아져 머물다 가라앉는다(초)
const FLARE_RISE = 0.9
const FLARE_HOLD = 3
const FLARE_FADE = 4
// 불빛을 건넬 때 번지는 고리(초)·손가락으로 누를 수 있는 거리
const BLESS_RING = 2.6
const HIT_RADIUS = 30
const GOLD = '255,214,150'

const flareOf = (c: Cell, t: number) => {
  if (c.flareAt < 0) return 0
  const a = t - c.flareAt
  let f: number
  if (a < FLARE_RISE) f = a / FLARE_RISE
  else if (a < FLARE_RISE + FLARE_HOLD) f = 1
  else {
    f = 1 - (a - FLARE_RISE - FLARE_HOLD) / FLARE_FADE
    if (f <= 0) {
      c.flareAt = -1
      return 0
    }
  }
  return f * f * (3 - 2 * f)
}

// 건너편 창 불빛 — 따뜻한 전구, 하얀 LED, 가끔 TV 빛
const WINDOW_COLORS = ['255,196,128', '255,206,150', '255,186,110', '236,240,255', '226,234,255', '150,180,255']

const seeded = (seed: number) => {
  let s = seed
  return () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
}

const WindowScene = forwardRef<SceneHandle, SceneProps>(({ others, kept = 0 }, ref) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const blocksRef = useRef<Block[]>([])
  const cellsRef = useRef<Cell[]>([])
  const clockRef = useRef(0)
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 })
  const litRef = useRef(others)
  litRef.current = others
  const keptRef = useRef(kept)
  keptRef.current = kept
  const inksRef = useRef<Ink[]>([])

  /** 화면 좌표 → 캔버스 좌표 (PC 글씨 크기 zoom 이 걸려 있어도 맞도록 비율로 잰다) */
  const toLocal = (clientX: number, clientY: number): [number, number] | null => {
    const rect = canvasRef.current?.getBoundingClientRect()
    const { w, h } = sizeRef.current
    if (!rect || !rect.width || !w) return null
    return [((clientX - rect.left) / rect.width) * w, ((clientY - rect.top) / rect.height) * h]
  }
  /** 손가락 굵기 — 화면 폭에 맞춘다 */
  const inkBase = () => clamp(sizeRef.current.w * 0.034, 12, 17)

  useImperativeHandle(ref, () => ({
    onGlass: (clientX, clientY) => {
      const p = toLocal(clientX, clientY)
      if (!p) return false
      const { w, h } = sizeRef.current
      return p[0] >= 0 && p[0] <= w && p[1] >= 0 && p[1] < h - SILL_PX
    },
    inkBegin: (clientX, clientY, pressure) => {
      const p = toLocal(clientX, clientY)
      const main = canvasRef.current
      if (!p || !main) return
      const inks = inksRef.current
      let ink = inks.find((i) => i.open)
      if (!ink) {
        const canvas = document.createElement('canvas')
        canvas.width = main.width
        canvas.height = main.height
        const ctx = canvas.getContext('2d')!
        const { dpr } = sizeRef.current
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.strokeStyle = '#fff'
        ctx.fillStyle = '#fff'
        // 손끝으로 닦은 자리는 가장자리가 살짝 번진다
        ctx.shadowColor = '#fff'
        ctx.shadowBlur = 5
        ink = {
          canvas, ctx, open: true, down: false, born: -1, hold: 0, fade: 0, len: 0,
          lx: 0, ly: 0, mx: 0, my: 0, lw: 0, lt: 0, lowX: 0, lowY: 0, strokeLen: 0, drips: [],
        }
        inks.push(ink)
        // 오래된 묶음부터 버린다 — 화면 크기 캔버스라 쌓아 두면 무겁다
        while (inks.length > INK_KEEP) inks.shift()
      }
      const [x, y] = p
      const width = pressure != null ? inkBase() * (0.4 + pressure * 0.9) : inkBase()
      ink.ctx.beginPath()
      ink.ctx.arc(x, y, width / 2, 0, Math.PI * 2)
      ink.ctx.fill()
      ink.down = true
      ink.lx = ink.mx = ink.lowX = x
      ink.ly = ink.my = ink.lowY = y
      ink.lw = width
      ink.lt = performance.now()
      ink.strokeLen = 0
    },
    inkMove: (clientX, clientY, pressure) => {
      const ink = inksRef.current.find((i) => i.open && i.down)
      const p = toLocal(clientX, clientY)
      if (!ink || !p) return
      const [x, y] = p
      const dist = Math.hypot(x - ink.lx, y - ink.ly)
      if (dist < 1.5) return
      const now = performance.now()
      // 펜은 필압대로, 손가락·마우스는 빨리 그을수록 조금 가늘게
      const speed = dist / Math.max(1, now - ink.lt)
      const target =
        pressure != null ? inkBase() * (0.4 + pressure * 0.9) : inkBase() * clamp(1.08 - speed * 0.22, 0.7, 1.08)
      const width = ink.lw + (target - ink.lw) * 0.3
      const midX = (ink.lx + x) / 2
      const midY = (ink.ly + y) / 2
      ink.ctx.lineWidth = width
      ink.ctx.beginPath()
      ink.ctx.moveTo(ink.mx, ink.my)
      ink.ctx.quadraticCurveTo(ink.lx, ink.ly, midX, midY)
      ink.ctx.stroke()
      ink.lx = x
      ink.ly = y
      ink.mx = midX
      ink.my = midY
      ink.lw = width
      ink.lt = now
      ink.len += dist
      ink.strokeLen += dist
      if (y > ink.lowY) {
        ink.lowX = x
        ink.lowY = y
      }
    },
    inkEnd: () => {
      const ink = inksRef.current.find((i) => i.open && i.down)
      if (!ink) return
      ink.down = false
      if (ink.strokeLen > 0) {
        ink.ctx.lineWidth = ink.lw
        ink.ctx.beginPath()
        ink.ctx.moveTo(ink.mx, ink.my)
        ink.ctx.lineTo(ink.lx, ink.ly)
        ink.ctx.stroke()
      }
      // 획 아래로 물이 맺혀 가끔 한 줄기 흘러내린다
      if (ink.strokeLen > 30 && ink.drips.length < 6 && Math.random() < 0.35) {
        ink.drips.push({ x: ink.lowX, y: ink.lowY + ink.lw * 0.4, at: clockRef.current + rand(0.8, 3) })
      }
    },
    inkSeal: () => {
      const ink = inksRef.current.find((i) => i.open)
      if (!ink) return false
      ink.open = false
      ink.down = false
      ink.born = clockRef.current
      const enough = ink.len >= INK_MIN_LEN
      // 스친 자국은 금방 서리고, 길게 쓴 기도는 그만큼 더 머문다
      ink.hold = enough ? clamp(READ_MIN + ink.len / 350, READ_MIN, 22) : 1.5
      ink.fade = enough ? clamp(FADE_MIN + ink.len / 900, FADE_MIN, FADE_MAX) : 5
      return enough
    },
    flare: () => {
      const cells = cellsRef.current
      const lit = Math.min(cells.length, litRef.current)
      const idle = cells.slice(0, lit).filter((c) => c.flareAt < 0)
      if (!idle.length) return false
      idle[Math.floor(Math.random() * idle.length)].flareAt = clockRef.current
      return true
    },
    hitTest: (clientX, clientY) => {
      const rect = canvasRef.current?.getBoundingClientRect()
      if (!rect) return null
      const x = clientX - rect.left
      const y = clientY - rect.top
      const cells = cellsRef.current
      const lit = Math.min(cells.length, litRef.current)
      let best: number | null = null
      let bestD = HIT_RADIUS
      for (let i = 0; i < lit; i++) {
        const c = cells[i]
        if (c.blessAt >= 0) continue
        const d = Math.hypot(c.x + c.w / 2 - x, c.y + c.h / 2 - y)
        if (d < bestD) {
          bestD = d
          best = i
        }
      }
      return best
    },
    bless: (index) => {
      const c = cellsRef.current[index]
      if (c && c.blessAt < 0) c.blessAt = clockRef.current
    },
    offer: (layout) => {
      const { w, h, dpr } = sizeRef.current
      if (!w) return
      const family = getComputedStyle(document.documentElement).getPropertyValue('--font-serif-kr') || 'serif'
      const glassTop = GLASS_TOP_PAD
      const glassBottom = h - SILL_PX - GLASS_BOTTOM_PAD
      const room = Math.max(80, glassBottom - glassTop)
      const measure = document.createElement('canvas').getContext('2d')!

      // 손가락 글씨 크기 — 길면 줄여 유리 안에 들인다. 한 블록은 유리 폭의 80%까지만
      const maxW = Math.min(w * 0.8, 520)
      let size = Math.max(24, Math.min(36, w * 0.07))
      let lines: WrappedLine[] = []
      for (;;) {
        measure.font = `500 ${size}px ${family}`
        lines = wrapPrayerText(layout.text, (t) => measure.measureText(t).width, maxW)
        const units = lines.reduce((sum, l) => sum + 1 + l.gap, 0)
        if (units * size * 1.45 <= room * 0.8 || size <= 15) break
        size -= 2
      }
      const lh = size * 1.45
      // 줄마다 가운데 y — 문단 간격만큼 아래로 밀린다
      const lineYs: number[] = []
      let acc = 0
      for (const l of lines) {
        acc += l.gap * lh
        lineYs.push(acc + lh / 2)
        acc += lh
      }
      const bw = Math.max(1, ...lines.map((l) => measure.measureText(l.text).width))
      const bh = acc

      // ── 자리 고르기 — 아직 남아 있는 글씨와 가장 덜 겹치는 곳 (새 글씨일수록 피한다)
      const now = clockRef.current
      const alive = blocksRef.current.filter((b) => now - b.born < b.hold + b.fade)
      const minX = 24 + bw / 2
      const maxX = w - 24 - bw / 2
      const minY = glassTop + bh / 2
      const maxY = Math.max(minY, glassBottom - bh / 2)
      let best = { x: w / 2, y: (minY + maxY) / 2, score: Infinity }
      for (let i = 0; i < 24; i++) {
        const x = maxX > minX ? rand(minX, maxX) : w / 2
        const y = rand(minY, maxY)
        let score = 0
        for (const b of alive) {
          const ox = Math.max(0, Math.min(x + bw / 2, b.cx + b.bw / 2) - Math.max(x - bw / 2, b.cx - b.bw / 2))
          const oy = Math.max(0, Math.min(y + bh / 2, b.cy + b.bh / 2) - Math.max(y - bh / 2, b.cy - b.bh / 2))
          const fresh = 1 - (now - b.born) / (b.hold + b.fade)
          score += ox * oy * (0.2 + fresh)
        }
        // 첫 글씨는 가운데 근처가 자연스럽다 — 동점이면 가운데 쪽
        score += (Math.abs(x - w / 2) + Math.abs(y - (minY + maxY) / 2)) * 0.5
        if (score < best.score) best = { x, y, score }
      }

      // ── 블록 캔버스 — 글자를 차례로 닦아 넣는다
      const pad = 16
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil((bw + pad * 2) * dpr)
      canvas.height = Math.ceil((bh + pad * 2) * dpr)
      const ctx = canvas.getContext('2d')!
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.font = `500 ${size}px ${family}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const chars: Block['chars'] = []
      let order = 0
      lines.forEach((ln, li) => {
        const lw = measure.measureText(ln.text).width
        let x = pad + (bw - lw) / 2
        for (const ch of Array.from(ln.text)) {
          const cw = measure.measureText(ch).width
          if (ch.trim()) {
            chars.push({
              ch,
              x: x + cw / 2,
              y: pad + lineYs[li],
              at: now + 0.2 + order * WRITE_STEP,
              done: false,
              drip: Math.random() < 0.22 ? rand(1, 4) : -1,
            })
            order += 1
          }
          x += cw
        }
      })
      blocksRef.current.push({
        canvas,
        ctx,
        cx: best.x,
        cy: best.y,
        bw: bw + pad * 2,
        bh: bh + pad * 2,
        rot: rand(-0.045, 0.045),
        born: now,
        ...textTiming(chars.length),
        chars,
      })
    },
  }))

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const reduce = prefersReducedMotion()

    let w = 0
    let h = 0
    let dpr = 1
    const mk = () => {
      const c = document.createElement('canvas')
      return { c, g: c.getContext('2d')! }
    }
    const sharp = mk() // 또렷한 풍경
    const blur = mk() // 흐린 풍경
    const fogTex = mk() // 김 — 아래로 갈수록, 가장자리일수록 짙다
    const beadMask = mk() // 맺힌 물방울 둘레의 걷힌 김 (고정)
    const beadLayer = mk() // 맺힌 물방울 그림 (고정)
    const clear = mk() // 이번 프레임의 걷힌 정도
    const tmp = mk()
    const fogFrame = mk()
    let cells: Cell[] = []
    const drops: Drop[] = []
    let beads: Bead[] = []
    // 맺힌 물방울 층은 물방울이 빠졌을 때(흡수·정리)만 다시 그린다 — 더해질 때는 addBead 가 그 자리에 덧그린다
    let beadsDirty = false
    // 건너편 창 빛망울 — 색마다 한 번 구워 두고 켜짐 정도는 globalAlpha 로 (매 프레임 그라데이션을 만들지 않는다)
    const GLOW_R = 26
    const glowSprites = new Map<string, HTMLCanvasElement>()
    const glowOf = (color: string) => {
      let c = glowSprites.get(color)
      if (!c) {
        c = document.createElement('canvas')
        c.width = c.height = Math.ceil(GLOW_R * 2 * dpr)
        const g = c.getContext('2d')!
        g.setTransform(dpr, 0, 0, dpr, 0, 0)
        const gr = g.createRadialGradient(GLOW_R, GLOW_R, 0, GLOW_R, GLOW_R, GLOW_R)
        gr.addColorStop(0, `rgba(${color},0.55)`)
        gr.addColorStop(1, `rgba(${color},0)`)
        g.fillStyle = gr
        g.fillRect(0, 0, GLOW_R * 2, GLOW_R * 2)
        glowSprites.set(color, c)
      }
      return c
    }

    const paintScenery = () => {
      const g = sharp.g
      const glassH = h - SILL_PX
      const sky = g.createLinearGradient(0, 0, 0, glassH)
      sky.addColorStop(0, '#090c18')
      sky.addColorStop(0.65, '#121729')
      sky.addColorStop(1, '#22202c')
      g.fillStyle = sky
      g.fillRect(0, 0, w, h)
      // 도시가 하늘에 비친 주황빛
      const haze = g.createRadialGradient(w * 0.4, glassH, 0, w * 0.4, glassH, Math.max(w, glassH) * 0.8)
      haze.addColorStop(0, 'rgba(255,150,90,0.16)')
      haze.addColorStop(1, 'rgba(255,150,90,0)')
      g.fillStyle = haze
      g.fillRect(0, 0, w, h)

      const rnd = seeded(11)
      // 먼 건물들 — 낮고 어둡게, 창은 희미하게 드문드문
      let x = -20
      while (x < w) {
        const bw = 40 + rnd() * 90
        const bh = glassH * (0.22 + rnd() * 0.34)
        g.fillStyle = `rgb(${14 + rnd() * 6},${17 + rnd() * 6},${30 + rnd() * 8})`
        g.fillRect(x, glassH - bh, bw, bh)
        for (let i = 0; i < bw * bh * 0.0006; i++) {
          g.fillStyle = `rgba(255,210,160,${0.08 + rnd() * 0.14})`
          g.fillRect(x + 4 + rnd() * (bw - 10), glassH - bh + 6 + rnd() * (bh - 12), 3, 2.5)
        }
        x += bw + rnd() * 12
      }
      // 길가 불빛 — 흐린 판에서 둥근 빛망울이 된다
      for (let i = 0; i < Math.max(10, w / 40); i++) {
        const lx = rnd() * w
        const ly = glassH * (0.86 + rnd() * 0.14)
        const r = 2 + rnd() * 3
        const c = rnd() < 0.5 ? '255,190,120' : rnd() < 0.5 ? '255,90,80' : '230,236,255'
        const gr = g.createRadialGradient(lx, ly, 0, lx, ly, r * 3)
        gr.addColorStop(0, `rgba(${c},0.9)`)
        gr.addColorStop(1, `rgba(${c},0)`)
        g.fillStyle = gr
        g.beginPath()
        g.arc(lx, ly, r * 3, 0, Math.PI * 2)
        g.fill()
      }
      // 건너편 아파트 — 창 격자(불은 매 프레임 따로 켠다)
      const bx = w < 640 ? w * 0.34 : w * 0.5
      const bwid = w < 640 ? w * 0.62 : Math.min(w * 0.4, 520)
      const btop = glassH * 0.16
      g.fillStyle = '#141827'
      g.fillRect(bx, btop, bwid, glassH - btop)
      g.fillStyle = 'rgba(255,255,255,0.035)'
      g.fillRect(bx, btop, 2, glassH - btop)
      const cw = 34
      const ch = 30
      const cols = Math.max(3, Math.floor((bwid - 16) / cw))
      const rows = Math.max(4, Math.floor((glassH - btop - 30) / ch))
      const ox = bx + (bwid - cols * cw) / 2
      const all: Cell[] = []
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = ox + c * cw + 8
          const cy = btop + 18 + r * ch
          g.fillStyle = 'rgba(40,46,66,0.7)'
          g.fillRect(cx, cy, 18, 14)
          all.push({ x: cx, y: cy, w: 18, h: 14, color: WINDOW_COLORS[Math.floor(rnd() * WINDOW_COLORS.length)], on: 0, flareAt: -1, blessAt: -1, kept: false })
        }
      }
      // 켜지는 차례 — 섞어 두면 사람이 들어올 때마다 여기저기 하나씩 켜진다
      for (let i = all.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1))
        ;[all[i], all[j]] = [all[j], all[i]]
      }
      cells = all
      cellsRef.current = all

      // 흐린 판 — 작게 줄였다가 키운다(두 번)
      const small = document.createElement('canvas')
      small.width = Math.max(8, Math.round(w / 8))
      small.height = Math.max(8, Math.round(h / 8))
      const sg = small.getContext('2d')!
      sg.drawImage(sharp.c, 0, 0, small.width, small.height)
      const tiny = document.createElement('canvas')
      tiny.width = Math.max(4, Math.round(w / 18))
      tiny.height = Math.max(4, Math.round(h / 18))
      const tg = tiny.getContext('2d')!
      tg.imageSmoothingQuality = 'high'
      tg.drawImage(small, 0, 0, tiny.width, tiny.height)
      blur.g.save()
      blur.g.setTransform(1, 0, 0, 1, 0, 0)
      blur.g.imageSmoothingQuality = 'high'
      blur.g.drawImage(tiny, 0, 0, blur.c.width, blur.c.height)
      blur.g.restore()
    }

    const paintFog = () => {
      const g = fogTex.g
      g.clearRect(0, 0, w, h)
      const v = g.createLinearGradient(0, 0, 0, h)
      v.addColorStop(0, 'rgba(176,186,204,0.78)')
      v.addColorStop(0.7, 'rgba(182,190,206,0.92)')
      v.addColorStop(1, 'rgba(190,196,210,1)')
      g.fillStyle = v
      g.fillRect(0, 0, w, h)
      // 고르지 않은 김 — 큰 얼룩 몇 개
      const rnd = seeded(5)
      for (let i = 0; i < 14; i++) {
        const x = rnd() * w
        const y = rnd() * h
        const r = 80 + rnd() * 220
        const gr = g.createRadialGradient(x, y, 0, x, y, r)
        gr.addColorStop(0, `rgba(200,206,220,${0.12 + rnd() * 0.15})`)
        gr.addColorStop(1, 'rgba(200,206,220,0)')
        g.fillStyle = gr
        g.fillRect(x - r, y - r, r * 2, r * 2)
      }
    }

    const drawBeadSprite = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => {
      // 작은 물방울 — 아래는 빛을 모아 밝고, 위 가장자리는 살짝 어둡고, 하이라이트 한 점
      const gr = g.createRadialGradient(x, y + r * 0.35, 0, x, y, r)
      gr.addColorStop(0, 'rgba(255,245,230,0.22)')
      gr.addColorStop(0.75, 'rgba(255,255,255,0.04)')
      gr.addColorStop(1, 'rgba(10,14,26,0.22)')
      g.fillStyle = gr
      g.beginPath()
      g.arc(x, y, r, 0, Math.PI * 2)
      g.fill()
      if (r > 0.9) {
        g.fillStyle = 'rgba(255,255,255,0.5)'
        g.beginPath()
        g.arc(x - r * 0.3, y - r * 0.35, r * 0.24, 0, Math.PI * 2)
        g.fill()
      }
    }

    const addBead = (x: number, y: number, r: number) => {
      beads.push({ x, y, r })
      beadMask.g.fillStyle = 'rgba(255,255,255,0.45)'
      beadMask.g.beginPath()
      beadMask.g.arc(x, y, r * 1.5, 0, Math.PI * 2)
      beadMask.g.fill()
      drawBeadSprite(beadLayer.g, x, y, r)
    }

    const resize = () => {
      // 화면을 나가는 순간·자리가 잡히기 전엔 크기가 0 — 0짜리 캔버스를 drawImage 하면 InvalidStateError 가 난다.
      // 그동안은 앞 크기를 그대로 둔다(다시 크기가 생기면 ResizeObserver 가 불러 준다)
      if (!canvas.clientWidth || !canvas.clientHeight) return
      const fit = fitCanvas(canvas, ctx, 1.5)
      w = fit.w
      h = fit.h
      dpr = fit.dpr
      sizeRef.current = { w, h, dpr }
      glowSprites.clear()
      for (const l of [sharp, blur, fogTex, beadMask, beadLayer, clear, tmp, fogFrame]) {
        l.c.width = canvas.width
        l.c.height = canvas.height
        l.g.setTransform(dpr, 0, 0, dpr, 0, 0)
      }
      paintScenery()
      paintFog()
      beads = []
      const n = Math.round((w * h) / 3800)
      for (let i = 0; i < n; i++) addBead(Math.random() * w, Math.random() * (h - SILL_PX), Math.pow(Math.random(), 2.6) * 2.2 + 0.4)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    const spawnDrop = (x: number, y: number, r: number) => {
      drops.push({ x, y, r, vy: 0, wait: rand(0.2, 1.2), seed: Math.random() * 100, trail: [], lastBead: y, gone: false })
    }

    /** 물방울 — 바깥 풍경을 거꾸로 담는 작은 렌즈 */
    const drawDrop = (d: Drop) => {
      const stretch = Math.min(0.45, d.vy / 260)
      const rx = d.r * (1 - stretch * 0.25)
      const ry = d.r * (1 + stretch)
      const cy = d.y - (ry - d.r) * 0.6
      ctx.save()
      ctx.beginPath()
      ctx.ellipse(d.x, cy, rx, ry, 0, 0, Math.PI * 2)
      ctx.clip()
      const R = d.r * 6
      const sx = Math.max(0, (d.x - R) * dpr)
      const sy = Math.max(0, (cy - R) * dpr)
      const sw = Math.min(sharp.c.width - sx, R * 2 * dpr)
      const sh = Math.min(sharp.c.height - sy, R * 2 * dpr)
      ctx.translate(d.x, cy)
      ctx.scale(1, -1)
      if (sw > 0 && sh > 0) ctx.drawImage(sharp.c, sx, sy, sw, sh, -rx, -ry, rx * 2, ry * 2)
      ctx.restore()
      // 가장자리 그늘 + 아래 밝은 초승달 + 하이라이트
      const edge = ctx.createRadialGradient(d.x, cy + ry * 0.15, Math.min(rx, ry) * 0.4, d.x, cy, Math.max(rx, ry))
      edge.addColorStop(0, 'rgba(0,0,0,0)')
      edge.addColorStop(1, 'rgba(6,8,16,0.45)')
      ctx.fillStyle = edge
      ctx.beginPath()
      ctx.ellipse(d.x, cy, rx, ry, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,240,220,0.22)'
      ctx.lineWidth = 0.8
      ctx.beginPath()
      ctx.ellipse(d.x, cy, rx * 0.82, ry * 0.82, 0, Math.PI * 0.15, Math.PI * 0.85)
      ctx.stroke()
      ctx.fillStyle = 'rgba(255,255,255,0.75)'
      ctx.beginPath()
      ctx.ellipse(d.x - rx * 0.32, cy - ry * 0.42, rx * 0.2, ry * 0.15, -0.5, 0, Math.PI * 2)
      ctx.fill()
    }

    let last = performance.now()
    let spawnIn = 0.8
    let raf = 0
    const tick = (now: number) => {
      // 아직 크기를 못 잡았으면(첫 resize 가 0 이었으면) 그리지 않고 기다린다
      if (!w || !h) {
        last = now
        raf = requestAnimationFrame(tick)
        return
      }
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      clockRef.current += dt
      const t = clockRef.current
      const glassH = h - SILL_PX

      // ── 빗방울 — 이따금 하나씩 맺혔다가 흘러내린다. 멈췄다 미끄러졌다 한다
      spawnIn -= dt
      if (spawnIn <= 0 && drops.filter((d) => !d.gone).length < 7) {
        spawnIn = reduce ? rand(4, 7) : rand(1.2, 3.2)
        spawnDrop(Math.random() * w, rand(-10, glassH * 0.55), rand(2.4, 4.2))
      }
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i]
        d.trail = d.trail.filter((p) => t - p.born < TRAIL_LIFE)
        if (d.gone) {
          if (!d.trail.length) drops.splice(i, 1)
          continue
        }
        if (d.wait > 0) {
          d.wait -= dt
          d.vy = 0
        } else {
          d.vy += (70 + d.r * 34 - d.vy) * dt * 1.6
          if (Math.random() < dt * 0.6) d.wait = rand(0.15, 0.9)
        }
        const prevY = d.y
        d.y += d.vy * dt
        // 미끄러질 때 가끔 옆으로 꺾인다
        if (d.vy > 0 && Math.random() < dt * 1.5) d.x += rand(-1.6, 1.6)
        if (d.y - prevY > 0.01) {
          d.trail.push({ x: d.x, y: d.y, r: d.r * 0.62, born: t })
          // 지나간 자리에 잔 물방울을 떨군다
          if (d.y - d.lastBead > rand(9, 20)) {
            d.lastBead = d.y
            if (Math.random() < 0.6) {
              const br = d.r * rand(0.18, 0.36)
              d.r = Math.max(1.6, d.r - br * 0.08)
              addBead(d.x + rand(-1, 1), d.y - d.r, br)
            }
          }
        }
        // 맺힌 물방울을 지나면 흡수해 조금 커진다
        for (let j = beads.length - 1; j >= 0; j--) {
          const b = beads[j]
          if (Math.abs(b.x - d.x) < d.r && Math.abs(b.y - d.y) < d.r && b.r > 0.9) {
            d.r = Math.min(5, d.r + b.r * 0.12)
            beads.splice(j, 1)
            beadsDirty = true
            break
          }
        }
        if (d.y - d.r > glassH) d.gone = true
      }

      // ── 이번 프레임의 걷힌 김 = 맺힌 물방울 + 빗자국 + 손글씨
      const cg = clear.g
      cg.globalCompositeOperation = 'source-over'
      cg.clearRect(0, 0, w, h)
      cg.globalAlpha = 1
      cg.drawImage(beadMask.c, 0, 0, w, h)
      cg.lineCap = 'round'
      cg.lineJoin = 'round'
      for (const d of drops) {
        const tr = d.trail
        if (tr.length < 2) continue
        // 나이 구간별로 한 경로씩 — 짧은 선분을 하나씩 그으면 겹친 끝마다 알파가 쌓인다
        const per = Math.max(2, Math.ceil(tr.length / 10))
        for (let s = 0; s < tr.length - 1; s += per) {
          const e = Math.min(tr.length - 1, s + per)
          const mid = tr[Math.floor((s + e) / 2)]
          const k = (t - mid.born) / TRAIL_LIFE
          cg.globalAlpha = Math.max(0, 0.85 * (1 - k) * (1 - k))
          cg.strokeStyle = '#fff'
          cg.lineWidth = mid.r * 2
          cg.beginPath()
          cg.moveTo(tr[s].x, tr[s].y)
          for (let q = s + 1; q <= e; q++) cg.lineTo(tr[q].x, tr[q].y)
          cg.stroke()
        }
      }
      const blocks = blocksRef.current
      for (let i = blocks.length - 1; i >= 0; i--) {
        const b = blocks[i]
        const age = t - b.born
        if (age > b.hold + b.fade) {
          blocks.splice(i, 1)
          continue
        }
        // 차례가 된 글자를 닦아 넣는다 — 0.3초에 걸쳐 문지르듯
        b.ctx.fillStyle = '#fff'
        for (const c of b.chars) {
          const local = t - c.at
          if (local < 0) continue
          if (!c.done) {
            b.ctx.globalAlpha = Math.min(1, dt / 0.3 + 0.06)
            b.ctx.shadowColor = '#fff'
            b.ctx.shadowBlur = 5
            b.ctx.fillText(c.ch, c.x, c.y)
            b.ctx.shadowBlur = 0
            if (local > 0.3) c.done = true
          }
          // 글씨 아래로 물이 맺혀 한 줄기 흘러내린다
          if (c.drip > 0 && local > c.drip) {
            c.drip = -1
            const cos = Math.cos(b.rot)
            const sin = Math.sin(b.rot)
            const lx = c.x - b.bw / 2
            const ly = c.y - b.bh / 2 + 12
            spawnDrop(b.cx + lx * cos - ly * sin, b.cy + lx * sin + ly * cos, rand(1.8, 2.6))
          }
        }
        const fade = age < b.hold ? 1 : Math.max(0, 1 - (age - b.hold) / b.fade)
        cg.save()
        cg.globalAlpha = fade * fade
        cg.translate(b.cx, b.cy)
        cg.rotate(b.rot)
        cg.drawImage(b.canvas, -b.bw / 2, -b.bh / 2, b.bw, b.bh)
        cg.restore()
      }
      // 손으로 쓴 글씨 — 쓰는 동안은 또렷하고, 다 쓴 뒤부터 서린다
      const inks = inksRef.current
      for (let i = inks.length - 1; i >= 0; i--) {
        const k = inks[i]
        const age = k.open ? 0 : t - k.born
        if (!k.open && age > k.hold + k.fade) {
          inks.splice(i, 1)
          continue
        }
        for (let j = k.drips.length - 1; j >= 0; j--) {
          if (t < k.drips[j].at) continue
          const d = k.drips[j]
          k.drips.splice(j, 1)
          if (d.y < glassH) spawnDrop(d.x, d.y, rand(1.8, 2.6))
        }
        const fade = k.open || age < k.hold ? 1 : Math.max(0, 1 - (age - k.hold) / k.fade)
        cg.globalAlpha = fade * fade
        cg.drawImage(k.canvas, 0, 0, w, h)
      }
      // 기도를 올려드린 창·불빛을 건넨 창은 둘레의 김이 잠깐 걷혀 또렷해진다
      const white = glowOf('255,255,255')
      for (const c of cells) {
        const f = flareOf(c, t)
        const b = c.blessAt >= 0 ? Math.max(0, 1 - (t - c.blessAt) / (BLESS_RING * 2)) : 0
        // 켜두고 간 불은 둘레의 김이 늘 조금 걷혀 있다 — 혼자 들어온 사람 눈에 띄게
        const k = Math.max(f, b, c.kept ? c.on * 0.7 : 0)
        if (k <= 0) continue
        cg.globalAlpha = k
        const s = GLOW_R * 2.4
        cg.drawImage(white, c.x + c.w / 2 - s / 2, c.y + c.h / 2 - s / 2, s, s)
      }
      cg.globalAlpha = 1

      // ── 건너편 창 — 함께 머무는 사람 수만큼 켜져 있다. 켜두고 간 불은 그 뒤 칸에 은은하게
      const lit = Math.min(cells.length, litRef.current)
      const keptN = Math.min(cells.length - lit, keptRef.current)
      cells.forEach((c, i) => {
        const target = i < lit + keptN ? 1 : 0
        // 꺼지는 동안에는 빛깔을 그대로 둔다 — 금빛이 사라지다 제 빛깔로 튀지 않게
        if (target) c.kept = i >= lit
        c.on += (target - c.on) * Math.min(1, dt * 1.2)
      })

      // ── 그리기: 흐린 풍경 → (걷힌 곳만) 또렷한 풍경 → 김 → 물방울
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      ctx.clearRect(0, 0, w, h)
      ctx.drawImage(blur.c, 0, 0, w, h)
      for (const c of cells) {
        if (c.on < 0.02) continue
        const f = flareOf(c, t)
        const cx = c.x + c.w / 2
        const cy = c.y + c.h / 2
        const s = GLOW_R * 2 * (1 + f * 1.3)
        ctx.globalAlpha = Math.min(1, c.on + f * 0.4)
        // 불빛을 건넨 창은 제 빛깔(하얀 LED·TV 빛) 대신 금빛으로 바뀐다 — 섞이면 그냥 하얗게 보인다
        ctx.drawImage(glowOf(c.blessAt >= 0 || c.kept ? GOLD : c.color), cx - s / 2, cy - s / 2, s, s)
        // 올려드리는 동안, 그리고 내가 불빛을 건넨 뒤로는 금빛이 한 겹 더 감돈다
        const gold = Math.max(f * 0.85, c.blessAt >= 0 || c.kept ? 0.7 : 0)
        if (gold > 0) {
          const gs = GLOW_R * 2 * (1.15 + f * 0.6)
          ctx.globalAlpha = gold * Math.min(1, c.on)
          ctx.drawImage(glowOf(GOLD), cx - gs / 2, cy - gs / 2, gs, gs)
        }
      }
      ctx.globalAlpha = 1
      const tg = tmp.g
      tg.globalCompositeOperation = 'source-over'
      tg.clearRect(0, 0, w, h)
      tg.drawImage(sharp.c, 0, 0, w, h)
      for (const c of cells) {
        if (c.on < 0.02) continue
        tg.fillStyle = `rgba(${c.blessAt >= 0 || c.kept ? GOLD : c.color},${0.92 * c.on})`
        tg.fillRect(c.x, c.y, c.w, c.h)
      }
      tg.globalCompositeOperation = 'destination-in'
      tg.drawImage(clear.c, 0, 0, w, h)
      ctx.drawImage(tmp.c, 0, 0, w, h)

      const fg = fogFrame.g
      fg.globalCompositeOperation = 'source-over'
      fg.clearRect(0, 0, w, h)
      fg.drawImage(fogTex.c, 0, 0, w, h)
      fg.globalCompositeOperation = 'destination-out'
      fg.drawImage(clear.c, 0, 0, w, h)
      ctx.globalAlpha = FOG_ALPHA
      ctx.drawImage(fogFrame.c, 0, 0, w, h)
      ctx.globalAlpha = 1

      // 흡수된 물방울은 그림에서도 빠지도록, 맺힌 물방울 층은 가끔 다시 그린다
      if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) {
        // 오래 쌓이면 무거워진다 — 너무 많으면 오래된 것부터 버린다
        if (beads.length > 900) {
          beads = beads.slice(beads.length - 900)
          beadsDirty = true
        }
      }
      if (beadsDirty && Math.floor(t * 2) !== Math.floor((t - dt) * 2)) {
        beadsDirty = false
        beadLayer.g.clearRect(0, 0, w, h)
        beadMask.g.clearRect(0, 0, w, h)
        beadMask.g.fillStyle = 'rgba(255,255,255,0.45)'
        for (const b of beads) {
          drawBeadSprite(beadLayer.g, b.x, b.y, b.r)
          beadMask.g.beginPath()
          beadMask.g.arc(b.x, b.y, b.r * 1.5, 0, Math.PI * 2)
          beadMask.g.fill()
        }
      }
      ctx.drawImage(beadLayer.c, 0, 0, w, h)
      for (const d of drops) if (!d.gone) drawDrop(d)

      // 불빛을 건넨 창에서 금빛 고리가 한 번 번진다
      for (const c of cells) {
        if (c.blessAt < 0) continue
        const k = (t - c.blessAt) / BLESS_RING
        if (k >= 1) continue
        ctx.strokeStyle = `rgba(${GOLD},${0.75 * (1 - k) * (1 - k)})`
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.arc(c.x + c.w / 2, c.y + c.h / 2, 12 + (reduce ? 14 : k * 36), 0, Math.PI * 2)
        ctx.stroke()
      }

      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [])

  return (
    <>
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden />
      <div className="pws-frame" aria-hidden />
      <div className="pws-sill" aria-hidden />
    </>
  )
})

WindowScene.displayName = 'WindowScene'
export default WindowScene
