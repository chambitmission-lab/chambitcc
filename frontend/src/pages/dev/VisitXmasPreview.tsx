import { useEffect, useMemo, useRef, useState } from 'react'
import occDayUrl from '../Visit/xmas/occ-day.png'
import occNightUrl from '../Visit/xmas/occ-night.png'

/**
 * /visit 겨울 히어로 — 왼쪽 흰 동(가로 창이 층층이 난 벽)에 "별 + 늘어뜨린 빛줄" 성탄 트리 시안 (2차).
 * 1차 피드백: D(구슬) 방향, 별은 맨 위 창 바로 위까지 내려오고, 빛줄이 벽 면 밖(오른쪽 철망·유리)으로
 * 벗어나지 않게, 그리고 "성탄 느낌이 너무 안 난다" → 금빛 갈런드·오너먼트·큰 별로 트리 윤곽을 세웠다.
 * 앞의 눈 덮인 나무는 마스크(occ-*.png)로 전구를 가린다.
 *
 * ?v=all|d1|d2|d3  &t=night|day
 */

type Tod = 'day' | 'night'
type Variant = 'd1' | 'd2' | 'd3'

// 사진(2048x768) 안에서 캔버스를 얹을 영역 — 흰 동 전체를 덮는다
const REGION = { x: 1150, y: 250, w: 360, h: 470 }
const SCALE = 2

// 낮·밤 사진은 따로 만든 그림이라 벽 위치가 조금 다르다.
// star = 맨 위 창 바로 위, wall = 흰 벽 정면(오른쪽 철망·유리 전까지)
const GEO: Record<Tod, { star: [number, number]; baseY: number; x0: number; x1: number; wall: [number, number][] }> = {
  day: {
    star: [1337, 364],
    baseY: 662,
    x0: 1246,
    x1: 1374,
    wall: [[1300, 300], [1388, 300], [1384, 666], [1234, 666]],
  },
  night: {
    star: [1368, 370],
    baseY: 682,
    x0: 1278,
    x1: 1396,
    wall: [[1340, 304], [1404, 304], [1402, 686], [1266, 686]],
  },
}

const VARIANTS: { id: Variant; name: string; story: string }[] = [
  {
    id: 'd1',
    name: 'D1. 금빛 갈런드 트리',
    story: '흰 빛줄 위에 금빛 전구 줄을 다섯 단으로 늘어뜨려 트리 가지 모양을 세웠다. 단마다 붉은·금빛·초록 오너먼트가 매달리고, 꼭대기엔 큰 별. 낮에도 오너먼트와 금빛 별이 보여 성탄 트리로 읽힌다.',
  },
  {
    id: 'd2',
    name: 'D2. 빨강·초록 성탄 전구',
    story: '빛줄 전구 자체를 빨강·초록·금빛·흰빛으로 섞어 번갈아 깜빡인다. 어릴 적 교회 성탄 트리의 그 전구. 금빛 갈런드와 오너먼트는 D1과 같다.',
  },
  {
    id: 'd3',
    name: 'D3. 빛이 감아 오르는 트리',
    story: '금빛 전구가 트리를 나선으로 감아 오르고, 빛이 아래에서 별까지 천천히 타고 올라간다. 트리 안쪽엔 따뜻한 빛이 은은히 차 있어 멀리서도 한 그루 나무로 보인다.',
  },
]

// 0 따뜻한 흰빛 · 1 금빛 · 2 붉은빛 · 3 별빛 · 4 초록빛
const COLORS = ['255,228,178', '255,192,80', '255,70,62', '255,242,210', '90,230,120']
const BAUBLES = [
  ['#ff6b6b', '#c4162a', '#5e0a12'],
  ['#ffe39a', '#d39a2c', '#6b4510'],
  ['#7ee0a0', '#1d8a4e', '#0b3d22'],
]

type Bulb = { x: number; y: number; kind: 'strand' | 'swag' | 'spiral' | 'star'; color: number; phase: number; u: number; front?: number }
type Bauble = { x: number; y: number; hx: number; hy: number; c: number }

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

const rand = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}
const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

function buildTree(tod: Tod, variant: Variant) {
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

  // 빛줄
  for (let i = 0; i < N; i++) {
    const [ax, ay] = anchor(i)
    wires.push([apex[0], apex[1], ax, ay])
    const len = Math.hypot(ax - apex[0], ay - apex[1])
    const steps = Math.floor(len / 5)
    for (let k = 1; k <= steps; k++) {
      const t = k / steps
      const [x, y] = at(i, t)
      let color = 0
      if (variant === 'd2') color = [2, 4, 1, 0][(k + i) % 4]
      bulbs.push({ x, y, kind: 'strand', color, phase: rand(i * 1000 + k), u: t })
    }
  }

  // 금빛 갈런드 — 단마다 빛줄 사이를 늘어지게 잇는다
  if (variant !== 'd3') {
    const tiers = [0.18, 0.34, 0.5, 0.66, 0.82]
    tiers.forEach((T, ti) => {
      for (let i = 0; i < N - 1; i++) {
        const [x1, y1] = at(i, T)
        const [x2, y2] = at(i + 1, T)
        const sag = 2.5 + Math.hypot(x2 - x1, y2 - y1) * 0.55
        const cx = (x1 + x2) / 2
        const cy = (y1 + y2) / 2 + sag * 2
        const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 4.2))
        for (let j = 0; j < n; j++) {
          const s = j / n
          const x = (1 - s) * (1 - s) * x1 + 2 * (1 - s) * s * cx + s * s * x2
          const y = (1 - s) * (1 - s) * y1 + 2 * (1 - s) * s * cy + s * s * y2
          bulbs.push({ x, y, kind: 'swag', color: 1, phase: rand(ti * 97 + i * 13 + j), u: (i + s) / (N - 1) })
        }
        if (Math.hypot(x2 - x1, y2 - y1) >= 7 && rand(ti * 17 + i * 5 + 3) < 0.5) {
          const by = (y1 + y2) / 2 + sag
          baubles.push({ hx: cx, hy: by, x: cx, y: by + 3.6 + rand(ti * 7 + i) * 5, c: Math.floor(rand(ti * 3 + i * 11) * 3) })
        }
      }
    })
  } else {
    // 나선 갈런드 — 앞면은 또렷, 뒷면은 흐리게
    const turns = 5
    const M = 420
    for (let m = 0; m < M; m++) {
      const s = m / M
      const t = 0.06 + 0.92 * s
      const ang = s * Math.PI * 2 * turns
      const u = (Math.cos(ang) + 1) / 2
      const [lx, ly] = at(0, t)
      const [rx] = at(N - 1, t)
      const x = lx + (rx - lx) * u
      const front = Math.sin(ang)
      bulbs.push({ x, y: ly, kind: 'spiral', color: 1, phase: rand(m * 7), u: s, front })
      if (m % 38 === 19 && front > 0.3) {
        baubles.push({ hx: x, hy: ly, x, y: ly + 3.6, c: (m / 38) % 3 | 0 })
      }
    }
  }

  // 별 — 큰 별 테두리 전구
  const R = 18
  const r = 7.4
  const pts: [number, number][] = []
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5
    const rr = k % 2 === 0 ? R : r
    pts.push([sx + Math.cos(a) * rr, sy + Math.sin(a) * rr])
  }
  for (let k = 0; k < 10; k++) {
    const [x1, y1] = pts[k]
    const [x2, y2] = pts[(k + 1) % 10]
    const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 2.4))
    for (let j = 0; j < n; j++) {
      const s = j / n
      bulbs.push({ x: x1 + (x2 - x1) * s, y: y1 + (y2 - y1) * s, kind: 'star', color: 3, phase: rand(k * 31 + j), u: 0 })
    }
  }
  return { bulbs, baubles, wires, starPts: pts, apex, anchor, N }
}

function intensity(variant: Variant, b: Bulb, t: number): number {
  const tw = Math.sin(t * 1.2 + b.phase * 6.283)
  switch (b.kind) {
    case 'star':
      return 0.95 + 0.05 * Math.sin(t * 0.9)
    case 'strand':
      if (variant === 'd2') {
        // 색 무리별로 번갈아 — 어릴 적 성탄 전구
        const on = 0.5 + 0.5 * Math.sin(t * 1.3 + b.color * 1.6)
        return 0.35 + 0.65 * smooth(0.15, 0.85, on)
      }
      return 0.6 + 0.2 * tw
    case 'swag': {
      const wave = Math.sin(t * 1.8 - b.u * 9)
      return 0.6 + 0.4 * Math.max(0, wave) + 0.05 * tw
    }
    case 'spiral': {
      const head = (t * 0.09) % 1.25
      const d = (b.u - head) / 0.12
      const base = 0.55 + 0.1 * tw + 0.6 * Math.exp(-d * d)
      const f = b.front ?? 1
      return Math.min(1, base) * (f > 0 ? 1 : 0.35 + 0.35 * (1 + f))
    }
  }
}

function loadImg(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image()
    i.onload = () => res(i)
    i.onerror = rej
    i.src = src
  })
}

function Stage({ variant, tod }: { variant: Variant; tod: Tod }) {
  const overlayRef = useRef<HTMLCanvasElement>(null)
  const zoomRef = useRef<HTMLCanvasElement>(null)
  const sceneSrc = `/images/visit/scene-winter-${tod}.webp`
  const tree = useMemo(() => buildTree(tod, variant), [tod, variant])

  useEffect(() => {
    let raf = 0
    let alive = true
    let visible = true
    const ov = overlayRef.current!
    const zc = zoomRef.current!
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
    io.observe(ov)
    Promise.all([loadImg(sceneSrc), loadImg(tod === 'day' ? occDayUrl : occNightUrl)]).then(([scene, occ]) => {
      if (!alive) return
      const night = tod === 'night'
      const sprites = COLORS.map((c) => makeSprite(c, 64))
      const ctx = ov.getContext('2d')!
      const zx = zc.getContext('2d')!
      const W = REGION.w * SCALE
      const H = REGION.h * SCALE
      ov.width = zc.width = W
      ov.height = zc.height = H
      const g = GEO[tod]
      const map = (x: number, y: number): [number, number] => [(x - REGION.x) * SCALE, (y - REGION.y) * SCALE]
      const { bulbs, baubles, wires, starPts, apex, anchor, N } = tree

      const wallPath = () => {
        ctx.beginPath()
        g.wall.forEach(([x, y], i) => {
          const [a, b] = map(x, y)
          if (i) ctx.lineTo(a, b)
          else ctx.moveTo(a, b)
        })
        ctx.closePath()
      }

      const drawBauble = (bb: Bauble, k: number) => {
        const [hx, hy] = map(bb.hx, bb.hy)
        const [x, y] = map(bb.x, bb.y)
        const rr = 3.5 * SCALE
        ctx.strokeStyle = night ? 'rgba(255,220,160,0.5)' : 'rgba(120,100,70,0.6)'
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
        // 반짝이는 하이라이트 — 밤엔 주변 전구빛을 받아 살짝 빛난다
        ctx.globalAlpha = night ? 0.5 + 0.5 * k : 0.85
        ctx.fillStyle = 'rgba(255,255,255,0.9)'
        ctx.beginPath()
        ctx.arc(x - rr * 0.35, y - rr * 0.4, rr * 0.22, 0, Math.PI * 2)
        ctx.fill()
        ctx.globalAlpha = 1
      }

      const frame = (ms: number) => {
        if (!alive) return
        raf = requestAnimationFrame(frame)
        if (!visible) return
        const t = ms / 1000
        ctx.globalCompositeOperation = 'source-over'
        ctx.clearRect(0, 0, W, H)

        ctx.save()
        wallPath()
        ctx.clip()

        // 트리 안쪽 온기 — 밤에만
        if (night) {
          const [ax, ay] = map(apex[0], apex[1])
          const [lx, ly] = map(...anchor(0))
          const [rx, ry] = map(...anchor(N - 1))
          const grad = ctx.createLinearGradient(0, ay, 0, ly)
          const a = variant === 'd3' ? 0.2 : 0.13
          grad.addColorStop(0, `rgba(255,210,130,${a * 1.3})`)
          grad.addColorStop(1, `rgba(255,190,110,${a * 0.5})`)
          ctx.fillStyle = grad
          ctx.beginPath()
          ctx.moveTo(ax, ay)
          ctx.lineTo(rx, ry)
          ctx.lineTo(lx, ly)
          ctx.closePath()
          ctx.fill()
        }

        // 와이어 — 낮엔 벽에 드리운 옅은 그림자 + 가는 회색 줄(실제 낮 사진처럼)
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
        if (night) {
          ctx.lineWidth = 0.8
          ctx.strokeStyle = 'rgba(255,235,200,0.08)'
          strokeWires(0, 0)
        } else {
          ctx.lineWidth = 1.4
          ctx.strokeStyle = 'rgba(40,45,55,0.08)'
          strokeWires(1.6, 2.2)
          ctx.lineWidth = 1
          ctx.strokeStyle = 'rgba(105,108,108,0.3)'
          strokeWires(0, 0)
        }

        // 전구 — 밤에만 켠다. 낮엔 뼈대만.
        let sum = 0
        const glints: [number, number, number][] = []
        if (night) {
          ctx.globalCompositeOperation = 'lighter'
          for (const b of bulbs) {
            if (b.kind === 'star') continue
            const k = intensity(variant, b, t)
            sum += k
            const [x, y] = map(b.x, b.y)
            const big = b.kind === 'swag' || b.kind === 'spiral' ? 1.25 : 1
            const s = 16 * big * (0.6 + 0.4 * k) * (b.color === 2 || b.color === 4 ? 1.25 : 1)
            ctx.globalAlpha = Math.min(1, k)
            ctx.drawImage(sprites[b.color], x - s / 2, y - s / 2, s, s)
            const gl = (t * 0.13 + b.phase * 7.3) % 1
            if (gl < 0.025) glints.push([x, y, Math.sin((gl / 0.025) * Math.PI)])
          }
          ctx.globalAlpha = 1
          ctx.globalCompositeOperation = 'source-over'
        }
        const avg = sum / bulbs.length
        if (night) for (const bb of baubles) drawBauble(bb, avg)
        ctx.restore()

        // 반짝임 — 십자 빛(밤)
        ctx.globalCompositeOperation = 'lighter'
        for (const [x, y, a] of glints) {
          const L = 7 * SCALE * a
          ctx.strokeStyle = `rgba(255,248,225,${0.9 * a})`
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.moveTo(x - L, y)
          ctx.lineTo(x + L, y)
          ctx.moveTo(x, y - L)
          ctx.lineTo(x, y + L)
          ctx.stroke()
        }
        ctx.globalCompositeOperation = 'source-over'

        // 별 — 금빛 판이 아니라 실제 모티브 조명처럼 "LED 튜브로 휜 철제 별 틀".
        // 바깥 별 + 안쪽 작은 별 + 꼭짓점을 잇는 살. 벽이 살짝 비스듬해 가로를 조금 눌렀다.
        const [cx, cy] = map(g.star[0], g.star[1])
        const SQ = 0.9
        const starFrame = (dx: number, dy: number) => {
          const P = starPts.map(([x, y]) => {
            const [a, b] = map(x, y)
            return [cx + (a - cx) * SQ + dx, b + dy] as [number, number]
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
          ctx.globalCompositeOperation = 'source-over'
        } else {
          // 낮 — 꺼진 흰 LED 튜브. 벽에 진 그림자가 "붙어 있다"를 만든다
          ctx.lineWidth = 1.5 * SCALE
          ctx.strokeStyle = 'rgba(40,45,55,0.13)'
          starFrame(1.8 * SCALE * 0.6, 2.4 * SCALE * 0.6)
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

        // 밤 — 벽에 번지는 온기
        if (night) {
          ctx.globalCompositeOperation = 'destination-over'
          ctx.save()
          wallPath()
          ctx.clip()
          const [mx, my] = map((g.x0 + g.x1) / 2, (g.star[1] + g.baseY) / 2)
          const grad = ctx.createRadialGradient(mx, my, 0, mx, my, 200 * SCALE)
          grad.addColorStop(0, `rgba(255,200,130,${0.34 * avg})`)
          grad.addColorStop(1, 'rgba(255,200,130,0)')
          ctx.fillStyle = grad
          ctx.fillRect(0, 0, W, H)
          ctx.restore()
        }
        ctx.globalCompositeOperation = 'source-over'

        zx.drawImage(scene, REGION.x, REGION.y, REGION.w, REGION.h, 0, 0, W, H)
        zx.drawImage(ov, 0, 0)
      }
      raf = requestAnimationFrame(frame)
    })
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      io.disconnect()
    }
  }, [tree, sceneSrc, tod, variant])

  return (
    <div className="vx-stage-row">
      <div className="vx-stage">
        <img src={sceneSrc} alt="" />
        <canvas
          ref={overlayRef}
          className="vx-overlay"
          style={{
            left: `${(REGION.x / 2048) * 100}%`,
            top: `${(REGION.y / 768) * 100}%`,
            width: `${(REGION.w / 2048) * 100}%`,
            height: `${(REGION.h / 768) * 100}%`,
          }}
        />
      </div>
      <div className="vx-zoom">
        <canvas ref={zoomRef} />
        <span>가까이</span>
      </div>
    </div>
  )
}

export default function VisitXmasPreview() {
  const params = new URLSearchParams(window.location.hash.split('?')[1] ?? '')
  const [v, setV] = useState<string>(params.get('v') ?? 'all')
  const [tod, setTod] = useState<Tod>((params.get('t') as Tod) ?? 'night')
  const shown = v === 'all' ? VARIANTS : VARIANTS.filter((x) => x.id === v)

  return (
    <div className="vx-page">
      <style>{CSS}</style>
      <header className="vx-head">
        <div>
          <h1>/visit 겨울 히어로 — 벽에 그린 성탄 트리 (2차)</h1>
          <p>별은 맨 위 창 바로 위로 내리고, 빛줄은 흰 벽 면 안에서만. 금빛 갈런드·오너먼트·큰 별로 성탄 트리 느낌을 살렸습니다.</p>
        </div>
        <div className="vx-ctl">
          <div className="vx-seg">
            {(['night', 'day'] as Tod[]).map((x) => (
              <button key={x} className={tod === x ? 'on' : ''} onClick={() => setTod(x)}>
                {x === 'night' ? '밤' : '낮'}
              </button>
            ))}
          </div>
          <div className="vx-seg">
            {['all', 'd1', 'd2', 'd3'].map((x) => (
              <button key={x} className={v === x ? 'on' : ''} onClick={() => setV(x)}>
                {x === 'all' ? '전체' : x.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </header>
      {shown.map((x) => (
        <section key={x.id + tod} className="vx-card">
          <h2>{x.name}</h2>
          <p>{x.story}</p>
          <Stage variant={x.id} tod={tod} />
        </section>
      ))}
    </div>
  )
}

const CSS = `
.vx-page{max-width:1500px;margin:0 auto;padding:28px 24px 80px;color:#1b2333;font-family:inherit}
.vx-head{display:flex;justify-content:space-between;gap:24px;align-items:flex-end;margin-bottom:24px;flex-wrap:wrap}
.vx-head h1{font-size:22px;font-weight:800;margin:0 0 6px}
.vx-head p{margin:0;color:#4a5468;font-size:14px;max-width:720px;line-height:1.6}
.vx-ctl{display:flex;gap:10px}
.vx-seg{display:flex;background:#eef1f6;border-radius:999px;padding:3px}
.vx-seg button{border:0;background:transparent;padding:7px 14px;border-radius:999px;font-size:13px;font-weight:600;color:#4a5468;cursor:pointer}
.vx-seg button.on{background:#fff;color:#1b2333;box-shadow:0 1px 3px rgba(0,0,0,.12)}
.vx-card{margin-bottom:36px}
.vx-card h2{font-size:18px;font-weight:800;margin:0 0 4px}
.vx-card>p{margin:0 0 12px;color:#4a5468;font-size:14px;line-height:1.6;max-width:900px}
.vx-stage-row{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:14px;align-items:start}
.vx-stage{position:relative;border-radius:18px;overflow:hidden;aspect-ratio:2048/768;background:#0b1220}
.vx-stage img{position:absolute;inset:0;width:100%;height:100%;display:block}
.vx-overlay{position:absolute;pointer-events:none}
.vx-zoom{position:relative;border-radius:18px;overflow:hidden;background:#0b1220;aspect-ratio:360/470}
.vx-zoom canvas{width:100%;height:100%;display:block}
.vx-zoom span{position:absolute;left:10px;top:10px;font-size:11px;font-weight:700;color:#fff;background:rgba(0,0,0,.35);padding:3px 8px;border-radius:999px}
@media (max-width:900px){.vx-stage-row{grid-template-columns:1fr}.vx-zoom{max-width:360px}}
`
