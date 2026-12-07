// /visit 겨울 히어로 성탄 트리 — 대림절 ~ 12/31(utils/newsChristmas)에만 받는 지연 청크.
// 왼쪽 흰 동(가로 창이 층층이 난 벽)에 실제 교회에 설치한 뼈대 그대로 "맨 위 창 위의 별 + 부채꼴 빛줄"을 얹는다.
// 밤(다크) = 빨강·초록·금빛·흰빛 전구 + 금빛 갈런드 + 오너먼트(시안 D2, 2026-12-07 확정)
// 낮(라이트) = 전구를 끄고 별 틀·와이어 뼈대만 — 햇빛 아래 빛점은 스티커처럼 떠 보여 반려됨.
// 별은 금빛 판이 아니라 LED 튜브로 휜 이중 별 틀(판 모양은 "가짜 같다" 피드백).
// 앞의 눈 나무는 occ-*.png(사진 영역 마스크)로 전구를 가린다. 시안: /#/dev/visit-xmas?v=d2
import { useEffect, useLayoutEffect, useRef } from 'react'
import occDayUrl from './occ-day.png'
import occNightUrl from './occ-night.png'
import './heroXmas.css'

type Tod = 'day' | 'night'

// 풍경 사진(scene-winter-*.webp, 2048x768) 좌표. 캔버스는 이 영역만 덮는다(마스크도 같은 영역).
const IMG_W = 2048
const IMG_H = 768
const REGION = { x: 1150, y: 250, w: 360, h: 470 }
const SCALE = 2

// 낮·밤 사진은 따로 만든 그림이라 벽 위치가 조금 다르다.
// star = 맨 위 창 바로 위, wall = 흰 벽 정면(오른쪽 철망·유리 전까지 — 빛줄이 벗어나지 않게 잘라 낸다)
const GEO: Record<Tod, { star: [number, number]; baseY: number; x0: number; x1: number; wall: [number, number][] }> = {
  day: { star: [1337, 364], baseY: 662, x0: 1246, x1: 1374, wall: [[1300, 300], [1388, 300], [1384, 666], [1234, 666]] },
  night: { star: [1368, 370], baseY: 682, x0: 1278, x1: 1396, wall: [[1340, 304], [1404, 304], [1402, 686], [1266, 686]] },
}

// 0 따뜻한 흰빛 · 1 금빛 · 2 붉은빛 · 4 초록빛
const COLORS = ['255,228,178', '255,192,80', '255,70,62', '255,242,210', '90,230,120']
const BAUBLES = [
  ['#ff6b6b', '#c4162a', '#5e0a12'],
  ['#ffe39a', '#d39a2c', '#6b4510'],
  ['#7ee0a0', '#1d8a4e', '#0b3d22'],
]

type Bulb = { x: number; y: number; swag: boolean; color: number; phase: number; u: number }
type Bauble = { x: number; y: number; hx: number; hy: number; c: number }

const rand = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}
const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

function makeSprite(rgb: string, size: number) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  const r = size / 2
  const grad = g.createRadialGradient(r, r, 0, r, r, r)
  grad.addColorStop(0, 'rgba(255,255,250,1)')
  grad.addColorStop(0.13, `rgba(${rgb},0.95)`)
  grad.addColorStop(0.36, `rgba(${rgb},0.3)`)
  grad.addColorStop(1, `rgba(${rgb},0)`)
  g.fillStyle = grad
  g.fillRect(0, 0, size, size)
  return c
}

let spriteCache: HTMLCanvasElement[] | undefined
const spritesFor = () => (spriteCache ??= COLORS.map((c) => makeSprite(c, 64)))

function buildTree(tod: Tod) {
  const g = GEO[tod]
  const [sx, sy] = g.star
  const N = 15
  const apex: [number, number] = [sx, sy + 16]
  const anchor = (i: number): [number, number] => [g.x0 + ((g.x1 - g.x0) * i) / (N - 1), g.baseY]
  const at = (i: number, t: number): [number, number] => {
    const [ax, ay] = anchor(i)
    return [apex[0] + (ax - apex[0]) * t, apex[1] + (ay - apex[1]) * t]
  }
  const bulbs: Bulb[] = []
  const baubles: Bauble[] = []
  const wires: [number, number, number, number][] = []

  for (let i = 0; i < N; i++) {
    const [ax, ay] = anchor(i)
    wires.push([apex[0], apex[1], ax, ay])
    const steps = Math.floor(Math.hypot(ax - apex[0], ay - apex[1]) / 5)
    for (let k = 1; k <= steps; k++) {
      const t = k / steps
      const [x, y] = at(i, t)
      bulbs.push({ x, y, swag: false, color: [2, 4, 1, 0][(k + i) % 4], phase: rand(i * 1000 + k), u: t })
    }
  }
  // 금빛 갈런드 — 단마다 빛줄 사이를 늘어지게 잇고, 폭이 넉넉한 곳에만 오너먼트를 단다
  ;[0.18, 0.34, 0.5, 0.66, 0.82].forEach((T, ti) => {
    for (let i = 0; i < N - 1; i++) {
      const [x1, y1] = at(i, T)
      const [x2, y2] = at(i + 1, T)
      const span = Math.hypot(x2 - x1, y2 - y1)
      const sag = 2.5 + span * 0.55
      const cx = (x1 + x2) / 2
      const cy = (y1 + y2) / 2 + sag * 2
      const n = Math.max(2, Math.round(span / 4.2))
      for (let j = 0; j < n; j++) {
        const s = j / n
        bulbs.push({
          x: (1 - s) * (1 - s) * x1 + 2 * (1 - s) * s * cx + s * s * x2,
          y: (1 - s) * (1 - s) * y1 + 2 * (1 - s) * s * cy + s * s * y2,
          swag: true,
          color: 1,
          phase: rand(ti * 97 + i * 13 + j),
          u: (i + s) / (N - 1),
        })
      }
      if (span >= 7 && rand(ti * 17 + i * 5 + 3) < 0.5) {
        const by = (y1 + y2) / 2 + sag
        baubles.push({ hx: cx, hy: by, x: cx, y: by + 3.6 + rand(ti * 7 + i) * 5, c: Math.floor(rand(ti * 3 + i * 11) * 3) })
      }
    }
  })
  const starPts: [number, number][] = []
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5
    const rr = k % 2 === 0 ? 18 : 7.4
    starPts.push([sx + Math.cos(a) * rr, sy + Math.sin(a) * rr])
  }
  return { bulbs, baubles, wires, starPts, apex, anchor, N }
}

/** D2 — 색 무리별로 번갈아 깜빡이는 전구 + 금빛 갈런드에 흐르는 물결 */
function intensity(b: Bulb, t: number): number {
  if (b.swag) return 0.6 + 0.4 * Math.max(0, Math.sin(t * 1.8 - b.u * 9)) + 0.05 * Math.sin(t * 1.2 + b.phase * 6.283)
  const on = 0.5 + 0.5 * Math.sin(t * 1.3 + b.color * 1.6)
  return 0.35 + 0.65 * smooth(0.15, 0.85, on)
}

// 나무 가림 마스크 — 청크를 받는 순간 낮·밤 둘 다 받아 디코드해 둔다.
// 테마를 처음 바꿀 때 반대쪽 마스크를 그제야 받느라 트리가 한 박자 늦게 뜨던 것을 없앤다.
const OCC_SRC: Record<Tod, string> = { day: occDayUrl, night: occNightUrl }
const occReady: Partial<Record<Tod, HTMLImageElement>> = {}
const occLoading: Partial<Record<Tod, Promise<HTMLImageElement>>> = {}
const loadOcc = (tod: Tod): Promise<HTMLImageElement> =>
  (occLoading[tod] ??= new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image()
    i.src = OCC_SRC[tod]
    i.decode().then(
      () => {
        occReady[tod] = i
        res(i)
      },
      rej,
    )
  }))
if (typeof window !== 'undefined') {
  loadOcc('day').catch(() => {})
  loadOcc('night').catch(() => {})
}
// 트리 좌표는 테마당 한 번만 계산
const treeCache: Partial<Record<Tod, ReturnType<typeof buildTree>>> = {}
const treeFor = (tod: Tod) => (treeCache[tod] ??= buildTree(tod))

type Props = { theme: 'light' | 'dark' }

export default function HeroXmasTree({ theme }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const tod: Tod = theme === 'dark' ? 'night' : 'day'

  // 무대 안 사진 자리 — 배경은 cover + (PC 오른쪽 아래 / 모바일 86% 아래)라 무대 크기로 직접 계산한다(desktop.css 와 짝)
  useEffect(() => {
    const cv = ref.current
    const stage = cv?.parentElement
    if (!cv || !stage) return
    const place = () => {
      const W = stage.clientWidth
      const H = stage.clientHeight
      const s = Math.max(W / IMG_W, H / IMG_H)
      const iw = IMG_W * s
      const ih = IMG_H * s
      const px = window.matchMedia('(min-width: 1024px)').matches ? 1 : 0.86
      const ox = (W - iw) * px
      const oy = H - ih
      cv.style.left = `${ox + REGION.x * s}px`
      cv.style.top = `${oy + REGION.y * s}px`
      cv.style.width = `${REGION.w * s}px`
      cv.style.height = `${REGION.h * s}px`
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(stage)
    return () => ro.disconnect()
  }, [])

  useLayoutEffect(() => {
    const cv = ref.current
    if (!cv) return
    let alive = true
    let raf = 0
    let visible = true
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
    io.observe(cv)
    const night = tod === 'night'
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const start = (occ: HTMLImageElement) => {
      if (!alive) return
      const ctx = cv.getContext('2d')!
      const W = REGION.w * SCALE
      const H = REGION.h * SCALE
      cv.width = W
      cv.height = H
      const g = GEO[tod]
      const { bulbs, baubles, wires, starPts, apex, anchor, N } = treeFor(tod)
      const sprites = spritesFor()
      const map = (x: number, y: number): [number, number] => [(x - REGION.x) * SCALE, (y - REGION.y) * SCALE]

      const wallPath = () => {
        ctx.beginPath()
        g.wall.forEach(([x, y], i) => {
          const [a, b] = map(x, y)
          if (i) ctx.lineTo(a, b)
          else ctx.moveTo(a, b)
        })
        ctx.closePath()
      }
      const strokeWires = (dx: number, dy: number) => {
        ctx.beginPath()
        for (const [x1, y1, x2, y2] of wires) {
          const [a, b] = map(x1, y1)
          const [c, d] = map(x2, y2)
          ctx.moveTo(a + dx, b + dy)
          ctx.lineTo(c + dx, d + dy)
        }
        ctx.stroke()
      }
      const [cx, cy] = map(g.star[0], g.star[1])
      // LED 튜브 별 틀 — 바깥 별 + 안쪽 별 + 꼭짓점 살. 벽이 비스듬해 가로를 조금 누른다
      const starFrame = (dx: number, dy: number) => {
        const P = starPts.map(([x, y]) => {
          const [a, b] = map(x, y)
          return [cx + (a - cx) * 0.9 + dx, b + dy] as [number, number]
        })
        const I = P.map(([a, b]) => [cx + dx + (a - cx - dx) * 0.55, cy + dy + (b - cy - dy) * 0.55] as [number, number])
        ctx.beginPath()
        for (const ring of [P, I]) {
          ring.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)))
          ctx.closePath()
        }
        for (let k = 0; k < 10; k += 2) {
          ctx.moveTo(P[k][0], P[k][1])
          ctx.lineTo(I[k][0], I[k][1])
        }
        ctx.lineJoin = 'round'
        ctx.stroke()
      }
      const drawBauble = (bb: Bauble, k: number) => {
        const [hx, hy] = map(bb.hx, bb.hy)
        const [x, y] = map(bb.x, bb.y)
        const rr = 3.5 * SCALE
        ctx.strokeStyle = 'rgba(255,220,160,0.5)'
        ctx.lineWidth = 0.8
        ctx.beginPath()
        ctx.moveTo(hx, hy)
        ctx.lineTo(x, y - rr)
        ctx.stroke()
        const [hi, mid, lo] = BAUBLES[bb.c]
        const grad = ctx.createRadialGradient(x - rr * 0.35, y - rr * 0.4, rr * 0.1, x, y, rr)
        grad.addColorStop(0, hi)
        grad.addColorStop(0.55, mid)
        grad.addColorStop(1, lo)
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(x, y, rr, 0, Math.PI * 2)
        ctx.fill()
        ctx.globalAlpha = 0.5 + 0.5 * k
        ctx.fillStyle = 'rgba(255,255,255,0.9)'
        ctx.beginPath()
        ctx.arc(x - rr * 0.35, y - rr * 0.4, rr * 0.22, 0, Math.PI * 2)
        ctx.fill()
        ctx.globalAlpha = 1
      }

      const draw = (t: number) => {
        ctx.globalCompositeOperation = 'source-over'
        ctx.clearRect(0, 0, W, H)
        ctx.save()
        wallPath()
        ctx.clip()

        let avg = 0
        if (night) {
          // 트리 안쪽 온기
          const [ax, ay] = map(apex[0], apex[1])
          const [lx, ly] = map(...anchor(0))
          const [rx, ry] = map(...anchor(N - 1))
          const tg = ctx.createLinearGradient(0, ay, 0, ly)
          tg.addColorStop(0, 'rgba(255,210,130,0.17)')
          tg.addColorStop(1, 'rgba(255,190,110,0.065)')
          ctx.fillStyle = tg
          ctx.beginPath()
          ctx.moveTo(ax, ay)
          ctx.lineTo(rx, ry)
          ctx.lineTo(lx, ly)
          ctx.closePath()
          ctx.fill()

          ctx.lineWidth = 0.8
          ctx.strokeStyle = 'rgba(255,235,200,0.08)'
          strokeWires(0, 0)

          ctx.globalCompositeOperation = 'lighter'
          let sum = 0
          for (const b of bulbs) {
            const k = intensity(b, t)
            sum += k
            const [x, y] = map(b.x, b.y)
            const s = 16 * (b.swag ? 1.25 : 1) * (0.6 + 0.4 * k) * (b.color === 2 || b.color === 4 ? 1.25 : 1)
            ctx.globalAlpha = Math.min(1, k)
            ctx.drawImage(sprites[b.color], x - s / 2, y - s / 2, s, s)
          }
          ctx.globalAlpha = 1
          ctx.globalCompositeOperation = 'source-over'
          avg = sum / bulbs.length
          for (const bb of baubles) drawBauble(bb, avg)
        } else {
          // 낮 — 벽에 드리운 옅은 그림자 + 가는 회색 와이어(실제 낮 사진처럼)
          ctx.lineWidth = 1.4
          ctx.strokeStyle = 'rgba(40,45,55,0.08)'
          strokeWires(1.6, 2.2)
          ctx.lineWidth = 1
          ctx.strokeStyle = 'rgba(105,108,108,0.3)'
          strokeWires(0, 0)
        }
        ctx.restore()

        if (night) {
          const R = 34 * SCALE
          const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, R)
          halo.addColorStop(0, 'rgba(255,232,180,0.42)')
          halo.addColorStop(0.35, 'rgba(255,210,140,0.12)')
          halo.addColorStop(1, 'rgba(255,200,120,0)')
          ctx.fillStyle = halo
          ctx.fillRect(cx - R, cy - R, R * 2, R * 2)
          ctx.globalCompositeOperation = 'lighter'
          ctx.lineWidth = 5 * SCALE
          ctx.strokeStyle = 'rgba(255,200,120,0.16)'
          starFrame(0, 0)
          ctx.lineWidth = 2.4 * SCALE
          ctx.strokeStyle = 'rgba(255,215,150,0.35)'
          starFrame(0, 0)
          ctx.lineWidth = 1.1 * SCALE
          ctx.strokeStyle = 'rgba(255,246,220,0.95)'
          starFrame(0, 0)
        } else {
          ctx.lineWidth = 1.5 * SCALE
          ctx.strokeStyle = 'rgba(40,45,55,0.13)'
          starFrame(1.08 * SCALE, 1.44 * SCALE)
          ctx.lineWidth = 1.7 * SCALE
          ctx.strokeStyle = 'rgba(118,120,118,0.55)'
          starFrame(0, 0)
          ctx.lineWidth = 1.0 * SCALE
          ctx.strokeStyle = 'rgba(246,244,236,0.95)'
          starFrame(0, 0)
        }

        // 앞 나무가 가린다
        ctx.globalCompositeOperation = 'destination-out'
        ctx.drawImage(occ, 0, 0, W, H)

        // 밤 — 벽에 번지는 온기(나무도 함께 비치도록 마스크 뒤에)
        if (night) {
          ctx.globalCompositeOperation = 'destination-over'
          ctx.save()
          wallPath()
          ctx.clip()
          const [mx, my] = map((g.x0 + g.x1) / 2, (g.star[1] + g.baseY) / 2)
          const wg = ctx.createRadialGradient(mx, my, 0, mx, my, 200 * SCALE)
          wg.addColorStop(0, `rgba(255,200,130,${0.34 * avg})`)
          wg.addColorStop(1, 'rgba(255,200,130,0)')
          ctx.fillStyle = wg
          ctx.fillRect(0, 0, W, H)
          ctx.restore()
        }
        ctx.globalCompositeOperation = 'source-over'
      }

      // 낮·움직임 줄이기 = 한 번만 그린다. 밤은 30fps, 화면 밖·탭 숨김이면 쉰다
      if (!night || still) {
        draw(2)
        return
      }
      let last = 0
      const frame = (ms: number) => {
        if (!alive) return
        raf = requestAnimationFrame(frame)
        if (!visible || document.hidden || ms - last < 33) return
        last = ms
        draw(ms / 1000)
      }
      draw(performance.now() / 1000) // 첫 장은 기다리지 않고 바로
      raf = requestAnimationFrame(frame)
    }
    // 마스크가 이미 준비돼 있으면(보통 그렇다) 같은 커밋 안에서 바로 그린다 — 배경 사진과 같은 순간에 뜬다
    const ready = occReady[tod]
    if (ready) start(ready)
    else loadOcc(tod).then(start, () => {})
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      io.disconnect()
    }
  }, [tod])

  return <canvas ref={ref} className="visit-hero-xmas" aria-hidden="true" />
}
