import { useEffect, useRef } from 'react'

/**
 * 참비 웰컴 계절 효과 — 캔버스 한 장에 계절 입자를 그린다.
 *   petal 벚꽃잎 · mote 여름 햇살 티끌 · firefly 여름밤 반딧불 · leaf 낙엽 · snow 눈
 * mode 'once'  : 열 때 한 번(약 4초) 흩날리고 멈춘다 — 어르신 기본값
 * mode 'gentle': 열 때 한 번 뒤에도 아주 드물게 계속
 * prefers-reduced-motion 이면 아무것도 그리지 않는다.
 */

export type FxKind = 'petal' | 'mote' | 'firefly' | 'leaf' | 'snow'
export type FxMode = 'once' | 'gentle' | 'off'

type P = {
  x: number
  y: number
  vx: number
  vy: number
  s: number
  r: number
  vr: number
  ph: number
  age: number
  life: number
  c: string
}

const LEAF_COLORS = ['#e0782f', '#c9512e', '#e8a83a', '#b8452a', '#d98a2b']
const PETAL_COLORS = ['#ffc4d2', '#ffb3c6', '#ffd6e0', '#f9a8bf']

const BURST_MS = 3800
const BURST_COUNT: Record<FxKind, number> = { petal: 46, mote: 34, firefly: 22, leaf: 26, snow: 80 }
const GENTLE_MAX: Record<FxKind, number> = { petal: 7, mote: 8, firefly: 7, leaf: 4, snow: 18 }

const rand = (a: number, b: number) => a + Math.random() * (b - a)

const spawn = (k: FxKind, w: number, h: number, burst: boolean): P => {
  const base: P = { x: rand(0, w), y: -12, vx: 0, vy: 0, s: 1, r: rand(0, Math.PI * 2), vr: 0, ph: rand(0, 6.28), age: 0, life: 99999, c: '#fff' }
  switch (k) {
    case 'petal':
      // 오른쪽 위 벚나무에서 왼쪽 아래로 흘러간다
      return { ...base, x: rand(w * 0.15, w * 1.15), y: burst ? rand(-h * 0.25, -8) : -10, vx: rand(-1.1, -0.35), vy: rand(0.55, 1.15), s: rand(3.6, 6.2), vr: rand(-0.04, 0.04), c: PETAL_COLORS[Math.floor(Math.random() * PETAL_COLORS.length)] }
    case 'leaf':
      return { ...base, y: burst ? rand(-h * 0.3, -10) : -14, vx: rand(-0.5, 0.3), vy: rand(0.75, 1.35), s: rand(6, 10), vr: rand(-0.035, 0.035), c: LEAF_COLORS[Math.floor(Math.random() * LEAF_COLORS.length)] }
    case 'snow':
      return { ...base, y: burst ? rand(-h * 0.5, -4) : -6, vx: rand(-0.25, 0.25), vy: rand(0.35, 1.0), s: rand(1.2, 3.4) }
    case 'mote':
      return { ...base, y: rand(h * 0.35, h * 1.0), vx: rand(-0.15, 0.15), vy: rand(-0.35, -0.12), s: rand(1.4, 3.2), life: rand(320, 520), c: '#ffe7a3' }
    case 'firefly':
      return { ...base, y: rand(h * 0.25, h * 0.95), vx: rand(-0.3, 0.3), vy: rand(-0.25, 0.15), s: rand(1.8, 3.0), life: rand(380, 620), c: '#e8ff9c' }
  }
}

const draw = (ctx: CanvasRenderingContext2D, k: FxKind, p: P) => {
  ctx.save()
  ctx.translate(p.x, p.y)
  switch (k) {
    case 'petal': {
      ctx.rotate(p.r)
      ctx.scale(1, 0.45 + 0.55 * Math.abs(Math.cos(p.ph)))
      ctx.fillStyle = p.c
      ctx.globalAlpha = 0.92
      ctx.beginPath()
      // 끝이 살짝 패인 꽃잎
      ctx.moveTo(0, -p.s)
      ctx.quadraticCurveTo(p.s * 0.95, -p.s * 0.2, 0.2, p.s)
      ctx.quadraticCurveTo(-p.s * 0.95, -p.s * 0.2, 0, -p.s)
      ctx.fill()
      break
    }
    case 'leaf': {
      ctx.rotate(p.r)
      ctx.scale(0.5 + 0.5 * Math.abs(Math.cos(p.ph)), 1)
      ctx.fillStyle = p.c
      ctx.globalAlpha = 0.95
      ctx.beginPath()
      ctx.moveTo(0, -p.s)
      ctx.quadraticCurveTo(p.s * 0.8, -p.s * 0.1, 0, p.s)
      ctx.quadraticCurveTo(-p.s * 0.8, -p.s * 0.1, 0, -p.s)
      ctx.fill()
      ctx.strokeStyle = 'rgba(90,40,10,0.35)'
      ctx.lineWidth = 0.8
      ctx.beginPath()
      ctx.moveTo(0, -p.s * 0.8)
      ctx.lineTo(0, p.s * 1.25)
      ctx.stroke()
      break
    }
    case 'snow': {
      ctx.globalAlpha = 0.9
      ctx.fillStyle = '#ffffff'
      ctx.shadowColor = 'rgba(255,255,255,0.8)'
      ctx.shadowBlur = p.s * 2
      ctx.beginPath()
      ctx.arc(0, 0, p.s, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'mote':
    case 'firefly': {
      const fadeIn = Math.min(1, p.age / 60)
      const fadeOut = Math.min(1, (p.life - p.age) / 90)
      const tw = k === 'firefly' ? 0.35 + 0.65 * Math.max(0, Math.sin(p.ph)) : 0.6 + 0.4 * Math.sin(p.ph)
      ctx.globalAlpha = Math.max(0, fadeIn * fadeOut * tw)
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, p.s * 4)
      g.addColorStop(0, p.c)
      g.addColorStop(0.35, k === 'firefly' ? 'rgba(220,255,140,0.55)' : 'rgba(255,228,150,0.45)')
      g.addColorStop(1, 'rgba(255,240,180,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(0, 0, p.s * 4, 0, Math.PI * 2)
      ctx.fill()
      break
    }
  }
  ctx.restore()
}

const step = (k: FxKind, p: P, t: number) => {
  p.age += t
  p.ph += (k === 'firefly' ? 0.035 : k === 'mote' ? 0.03 : 0.05) * t
  switch (k) {
    case 'petal':
      p.x += (p.vx + Math.sin(p.ph) * 0.6) * t
      p.y += p.vy * t
      p.r += p.vr * t
      break
    case 'leaf':
      p.x += (p.vx + Math.sin(p.ph * 0.7) * 1.1) * t
      p.y += p.vy * t
      p.r += (p.vr + Math.cos(p.ph * 0.7) * 0.02) * t
      break
    case 'snow':
      p.x += (p.vx + Math.sin(p.ph * 0.5) * 0.3) * t
      p.y += p.vy * t
      break
    default:
      p.x += (p.vx + Math.sin(p.ph * 0.4) * 0.25) * t
      p.y += (p.vy + Math.cos(p.ph * 0.3) * 0.12) * t
  }
}

export default function SeasonFx({ kind, mode, playKey }: { kind: FxKind; mode: FxMode; playKey: number | string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas || mode === 'off') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let w = 0
    let h = 0
    const fit = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      w = rect.width
      h = rect.height
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(canvas)

    const ps: P[] = []
    const start = performance.now()
    let last = start
    let spawned = 0
    let raf = 0

    const tick = (now: number) => {
      const t = Math.min(3, (now - last) / 16.67)
      last = now
      const el = now - start
      // 열 때 한 번 — BURST_MS 동안 고르게 뿌린다
      if (el < BURST_MS) {
        const want = Math.floor((el / BURST_MS) * BURST_COUNT[kind])
        while (spawned < want) {
          ps.push(spawn(kind, w, h, spawned < BURST_COUNT[kind] * 0.4))
          spawned++
        }
      } else if (mode === 'gentle' && ps.length < GENTLE_MAX[kind] && Math.random() < 0.02 * t) {
        ps.push(spawn(kind, w, h, false))
      }

      ctx.clearRect(0, 0, w, h)
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i]
        step(kind, p, t)
        const gone = p.y > h + 20 || p.x < -30 || p.x > w + 40 || p.age > p.life || p.y < -40
        if (gone) {
          ps.splice(i, 1)
          continue
        }
        draw(ctx, kind, p)
      }
      if (el < BURST_MS || ps.length > 0 || mode === 'gentle') raf = requestAnimationFrame(tick)
      else ctx.clearRect(0, 0, w, h)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      ctx.clearRect(0, 0, w, h)
    }
  }, [kind, mode, playKey])

  return <canvas ref={ref} className="season-fx" aria-hidden />
}
