import { useEffect, useRef } from 'react'
import type { SnowLevel } from '../../../hooks/useWeather'
import { LAMB_CROP, VERSE_SNOW_OUTLINE, type SnowLedge } from './verseSnowOutline'

/**
 * 겨울 말씀 장면(verse-scene-winter-*.webp)에 실제로 눈이 올 때만 얹는 레이어 — "눈 맞는 어린양".
 *
 *   1) 쌓임 — 어린양 머리·귀, 예수님 머리·어깨에 눈이 조금씩 앉는다(세기만큼 두껍게)
 *   2) 털기 — 어린양에게 눈이 다 쌓이면 부르르 털고 눈가루가 흩어진다. 누르면 바로 턴다
 *   3) 녹음 — 밤 장면에서는 모닥불 가까이 온 눈이 주황빛으로 물들다 사라지고 가끔 김이 오른다
 *
 * 캔버스 두 장: figure(삽화 바로 위 — 쌓인 눈·떠는 어린양, 삽화와 같은 상자·마스크)와
 * flakes(스크림 위·말씀 아래 — 내리는 눈·눈가루·김). 좌표는 전부 삽화 원본 픽셀(1600×533) 기준이고
 * 윤곽·어린양 조각은 scripts/gen-verse-scene-snow.py 가 만든다.
 * 움직임 줄이기 설정에서는 쌓인 눈만 멈춘 그림으로 남는다.
 */
const ART_W = 1600
const ART_H = 533
/** 모닥불 — 불꽃 한가운데와 눈이 녹는 반경 */
const FIRE = { x: 1105, y: 412, r: 95 }
/** 떠는 어린양 — 바닥(움직이지 않는 곳)과 정수리의 y */
const LAMB_BASE_Y = 480
const LAMB_TOP_Y = 295
const SHAKE_SEC = 0.8

const LEVELS: Record<SnowLevel, { back: number; front: number; depth: number; fall: number; fillSec: number }> = {
  light: { back: 14, front: 2, depth: 4, fall: 17, fillSec: 48 },
  normal: { back: 26, front: 4, depth: 7, fall: 22, fillSec: 38 },
  heavy: { back: 50, front: 8, depth: 10, fall: 30, fillSec: 28 },
}

interface Flake {
  x: number
  y: number
  r: number
  v: number
  phase: number
  sway: number
  alpha: number
  front: boolean
  /** 녹는 정도 0~1 */
  melt: number
}

interface Puff {
  steam: boolean
  x: number
  y: number
  vx: number
  vy: number
  r: number
  age: number
  life: number
}

const rand = (a: number, b: number) => a + Math.random() * (b - a)

/** 쌓인 눈의 울퉁불퉁한 윗면 — 자리마다 고정된 값이라 다시 그려도 일렁이지 않는다 */
const bump = (x: number) => 0.88 + 0.12 * Math.sin(x * 0.17) * Math.sin(x * 0.071 + 1.7)

/** 점들을 둥글게 잇는다 — 직선으로 이으면 눈이 종잇조각처럼 각져 보인다 */
const smoothLine = (c: CanvasRenderingContext2D, pts: (readonly [number, number])[]) => {
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i]
    const [nx, ny] = pts[i + 1]
    c.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2)
  }
  c.lineTo(...pts[pts.length - 1])
}

/** 쌓인 눈 색 [위, 아래] — 밤에는 그림 속 눈밭처럼 달빛에 가라앉고, 어린양 쪽만 불빛에 따뜻하다 */
const CAP_COLORS = {
  light: { lamb: ['#ffffff', '#dbe4f4'], jesus: ['#ffffff', '#d5dff1'] },
  dark: { lamb: ['#f8ecdc', '#cbc4cf'], jesus: ['#d3d6e2', '#949fc0'] },
} as const

/** 어린양의 y 높이마다 옆으로 밀리는 폭 — 바닥은 붙어 있고 머리로 갈수록 크게, 물결처럼 늦게 따라온다 */
const shakeOffset = (y: number, u: number) => {
  const h = Math.min(1, Math.max(0, (LAMB_BASE_Y - y) / (LAMB_BASE_Y - LAMB_TOP_Y)))
  const envelope = Math.pow(Math.sin(Math.PI * u), 0.7)
  return 7 * envelope * Math.pow(h, 1.3) * Math.sin(u * SHAKE_SEC * Math.PI * 2 * 5.5 - h * 2.2)
}

interface VerseSceneSnowProps {
  level?: SnowLevel
  dark: boolean
}

export default function VerseSceneSnow({ level = 'normal', dark }: VerseSceneSnowProps) {
  const figureRef = useRef<HTMLCanvasElement>(null)
  const flakesRef = useRef<HTMLCanvasElement>(null)
  const lambRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const figure = figureRef.current
    const flakes = flakesRef.current
    const lamb = lambRef.current
    const fctx = figure?.getContext('2d')
    const sctx = flakes?.getContext('2d')
    if (!figure || !flakes || !lamb || !fctx || !sctx) return

    const theme = dark ? 'dark' : 'light'
    const spec = LEVELS[level]
    const { lamb: lambLedges, jesus: jesusLedges, outline } = VERSE_SNOW_OUTLINE[theme]
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const verse = figure.parentElement?.querySelector<HTMLElement>('.meditation-verse-body') ?? null

    /* 삽화가 놓인 자리 — CSS 의 cover 를 그대로 재현한다(k: 원본 1px 이 화면 몇 px 인지) */
    const geo = { w: 0, h: 0, artTop: 0, figH: 0, k: 1, ox: 0, oy: 0, dpr: 1 }
    /** 말씀 글줄이 놓인 자리 — 모바일에서는 말씀 칸이 모닥불까지 덮으므로 칸이 아니라 글줄만 피한다 */
    let lines: { l: number; t: number; r: number; b: number }[] = []
    let clip = new Path2D()
    let fl: Flake[] = []
    let puffs: Puff[] = []
    let lambFill = still ? 0.8 : 0.45
    let jesusFill = still ? 0.8 : 0.4
    /** 떨기 시작한 뒤 지난 초, -1 = 가만히 */
    let shake = -1
    /** 눈이 다 쌓인 뒤 털기까지 뜸 들이는 초 */
    let hold = rand(0.5, 4)
    let sinceFigure = 1
    let windT = rand(0, 60)

    const sheet = new Image()
    sheet.src = `/images/home/verse-snow-lamb-${theme}.webp`

    const spawn = (front: boolean, anywhere: boolean): Flake => {
      const z = front ? rand(1, 1.3) : rand(0.6, 1)
      return {
        x: rand(-0.05, 1.08) * geo.w,
        y: anywhere ? rand(-0.05, 1) * geo.h : rand(-26, -6),
        r: front ? rand(2.1, 3.2) : rand(0.7, 1.7),
        v: spec.fall * z * rand(0.85, 1.2) * (front ? 1.35 : 1),
        phase: rand(0, Math.PI * 2),
        sway: rand(3, 9),
        alpha: front ? rand(0.55, 0.75) : rand(0.5, 0.95),
        front,
        melt: 0,
      }
    }

    const drawLedge = (ledge: SnowLedge, who: 'lamb' | 'jesus', fill: number, dx: (y: number) => number) => {
      // 예수님 쪽은 얇게 — 두꺼우면 흰 모자를 쓴 것처럼 보인다
      const depth = spec.depth * fill * (who === 'jesus' ? 0.65 : 1)
      if (depth < 0.3) return
      const top = ledge.map(([x, y, k]) => [x + dx(y), y - depth * k * bump(x)] as const)
      let minY = Infinity
      let maxY = -Infinity
      for (const [, y] of top) minY = Math.min(minY, y)
      for (const [, y] of ledge) maxY = Math.max(maxY, y)
      const g = fctx.createLinearGradient(0, minY, 0, maxY + 4)
      g.addColorStop(0, CAP_COLORS[theme][who][0])
      g.addColorStop(1, CAP_COLORS[theme][who][1])
      fctx.fillStyle = g
      fctx.beginPath()
      fctx.moveTo(...top[0])
      smoothLine(fctx, top)
      const under = ledge.map(([x, y, k]) => [x + dx(y), y + depth * k * (0.4 + 0.18 * Math.sin(x * 0.27))] as const).reverse()
      fctx.lineTo(...under[0])
      smoothLine(fctx, under)
      fctx.closePath()
      fctx.fill()
      // 낮에는 눈밭도 어린양도 희다 — 그림과 같은 가는 윤곽을 그어야 쌓인 눈이 보인다
      fctx.strokeStyle = dark ? 'rgba(120, 100, 110, 0.28)' : 'rgba(112, 134, 176, 0.55)'
      fctx.lineWidth = 1
      // 비탈 쪽 얇은 데까지 그으면 선만 남아 보여, 도톰한 구간만 긋는다
      const thick = top.filter((_, i) => ledge[i][2] > 0.3)
      if (thick.length < 3) return
      fctx.beginPath()
      fctx.moveTo(...thick[0])
      smoothLine(fctx, thick)
      fctx.stroke()
    }

    const drawFigure = () => {
      const s = geo.k * geo.dpr
      fctx.setTransform(1, 0, 0, 1, 0, 0)
      fctx.clearRect(0, 0, figure.width, figure.height)
      fctx.setTransform(s, 0, 0, s, geo.ox * geo.dpr, (geo.oy - geo.artTop) * geo.dpr)
      const u = shake / SHAKE_SEC
      const shaking = shake >= 0 && sheet.complete && sheet.naturalWidth > 0
      const dx = (y: number) => (shaking ? shakeOffset(y, u) : 0)
      if (shaking) {
        const { x, y, w, h } = LAMB_CROP
        fctx.drawImage(sheet, 0, 0, w, h, x, y, w, h)
        // 가로 띠로 잘라 띠마다 다르게 민다. 이음매가 안 보이게 1px 씩 겹친다
        for (let i = 0; i < h; i += 2) {
          const sh = Math.min(3, h - i)
          fctx.drawImage(sheet, w, i, w, sh, x + dx(y + i), y + i, w, sh)
        }
      }
      for (const l of jesusLedges) drawLedge(l, 'jesus', jesusFill, () => 0)
      for (const l of lambLedges) drawLedge(l, 'lamb', lambFill, dx)
    }

    const measure = () => {
      geo.w = flakes.offsetWidth
      geo.h = flakes.offsetHeight
      geo.artTop = figure.offsetTop
      geo.figH = figure.offsetHeight
      if (!geo.w || !geo.figH) return
      geo.dpr = Math.min(window.devicePixelRatio || 1, 2)
      const artH = Math.max(geo.figH, geo.w / 3)
      geo.k = artH / ART_H
      geo.ox = geo.w - ART_W * geo.k
      const bottom = getComputedStyle(figure).getPropertyValue('--vss-align').trim() === 'bottom'
      geo.oy = geo.artTop + (geo.figH - artH) / (bottom ? 1 : 2)
      for (const [c, h] of [[figure, geo.figH], [flakes, geo.h]] as const) {
        c.width = Math.round(geo.w * geo.dpr)
        c.height = Math.round(h * geo.dpr)
      }
      // 인물 바깥만 남기는 틀 — 잔 눈은 인물 뒤로 지나간다
      clip = new Path2D()
      clip.rect(0, 0, geo.w, geo.h)
      outline.forEach(([x, y], i) => clip[i ? 'lineTo' : 'moveTo'](geo.ox + x * geo.k, geo.oy + y * geo.k))
      clip.closePath()

      lines = []
      if (verse) {
        const box = flakes.getBoundingClientRect()
        const zoom = box.width / geo.w || 1 // PC 글씨 크기 zoom 보정
        const range = document.createRange()
        for (const el of verse.querySelectorAll('.meditation-verse-text, .meditation-verse-reference')) {
          range.selectNodeContents(el)
          for (const q of range.getClientRects()) {
            lines.push({
              l: (q.left - box.left) / zoom,
              t: (q.top - box.top) / zoom,
              r: (q.right - box.left) / zoom,
              b: (q.bottom - box.top) / zoom,
            })
          }
        }
      }

      lamb.style.left = `${geo.ox + 1172 * geo.k}px`
      lamb.style.top = `${geo.oy + 290 * geo.k}px`
      lamb.style.width = `${144 * geo.k}px`
      lamb.style.height = `${195 * geo.k}px`

      if (!still) {
        const area = Math.min(2, Math.max(1, geo.w / 340))
        const back = Math.round(spec.back * area)
        const front = Math.round(spec.front * area)
        if (fl.length !== back + front) {
          fl = Array.from({ length: back + front }, (_, i) => spawn(i >= back, true))
        }
      }
      drawFigure()
    }

    const startShake = () => {
      if (still || shake >= 0) return
      shake = 0
    }

    /** 어린양 윗선에서 눈가루가 튄다 */
    const burst = (power: number) => {
      const n = Math.round((8 + spec.depth) * power)
      for (let i = 0; i < n; i++) {
        const ledge = lambLedges[Math.floor(Math.random() * lambLedges.length)]
        const [x, y] = ledge[Math.floor(Math.random() * ledge.length)]
        const side = x < 1245 ? -1 : 1
        puffs.push({
          steam: false,
          x: geo.ox + x * geo.k,
          y: geo.oy + y * geo.k - 2,
          vx: side * rand(8, 62),
          vy: -rand(18, 74),
          r: rand(0.8, 2.3),
          age: 0,
          life: rand(0.6, 1.2),
        })
      }
    }

    const drawFlakes = (dt: number) => {
      const wind = Math.sin(windT * 0.23) * 7 + Math.sin(windT * 0.071 + 1.3) * 5 - 4
      const fx = geo.ox + FIRE.x * geo.k
      const fy = geo.oy + FIRE.y * geo.k
      const fr = FIRE.r * geo.k
      sctx.setTransform(geo.dpr, 0, 0, geo.dpr, 0, 0)
      sctx.clearRect(0, 0, geo.w, geo.h)

      const paint = (f: Flake) => {
        // 말씀 글줄 위에서는 거의 사라진다 — 글줄에서 14px 벗어나는 동안 서서히 돌아온다
        let gap = 14
        for (const q of lines) {
          gap = Math.min(gap, Math.hypot(Math.max(q.l - f.x, 0, f.x - q.r), Math.max(q.t - f.y, 0, f.y - q.b)))
        }
        const quiet = 0.14 + 0.86 * (gap / 14)
        const heat = dark ? Math.max(0, 1 - Math.hypot(f.x - fx, f.y - fy) / (fr * 1.7)) : 0
        const warm = Math.min(1, heat * 1.8)
        const a = f.alpha * quiet * (1 - f.melt)
        const r = f.r * (1 - 0.6 * f.melt)
        const color = dark ? `255,${(255 - 72 * warm) | 0},${(255 - 150 * warm) | 0}` : '255,255,255'
        if (!dark) {
          // 낮 — 흰 눈밭 위에서도 송이가 보이게 푸른 그늘을 한 겹 깐다
          sctx.fillStyle = `rgba(120,146,192,${a * 0.38})`
          sctx.beginPath()
          sctx.arc(f.x + 0.4, f.y + 0.7, r + 0.5, 0, Math.PI * 2)
          sctx.fill()
        }
        if (f.front) {
          const g = sctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r * 1.5)
          g.addColorStop(0, `rgba(${color},${a})`)
          g.addColorStop(0.5, `rgba(${color},${a * 0.7})`)
          g.addColorStop(1, `rgba(${color},0)`)
          sctx.fillStyle = g
        } else {
          sctx.fillStyle = `rgba(${color},${a})`
        }
        sctx.beginPath()
        sctx.arc(f.x, f.y, f.front ? r * 1.5 : r, 0, Math.PI * 2)
        sctx.fill()
      }

      fl.forEach((f, i) => {
        f.phase += dt * 1.3
        f.x += (wind * (f.front ? 1.4 : 1) + Math.cos(f.phase) * f.sway) * dt
        f.y += f.v * dt * (1 - 0.7 * f.melt)
        if (dark && !f.front && (f.melt > 0 || Math.hypot(f.x - fx, f.y - fy) < fr)) {
          f.melt += dt / 0.7
          if (f.melt >= 1) {
            if (Math.random() < 0.3) {
              puffs.push({ steam: true, x: f.x, y: f.y, vx: wind * 0.5, vy: -rand(9, 15), r: rand(4, 7), age: 0, life: rand(1.4, 2.2) })
            }
            fl[i] = spawn(false, false)
            return
          }
        }
        if (f.y > geo.h + 8 || f.x < -30 || f.x > geo.w * 1.12 + 10) fl[i] = spawn(f.front, false)
      })

      sctx.save()
      sctx.clip(clip, 'evenodd')
      for (const f of fl) if (!f.front) paint(f)
      sctx.restore()

      puffs = puffs.filter((p) => (p.age += dt) < p.life)
      for (const p of puffs) {
        const u = p.age / p.life
        if (!p.steam) p.vy += 130 * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        if (p.steam) {
          const r = p.r * (1 + 1.6 * u)
          const g = sctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r)
          g.addColorStop(0, `rgba(255,238,222,${0.16 * Math.sin(Math.PI * u)})`)
          g.addColorStop(1, 'rgba(255,238,222,0)')
          sctx.fillStyle = g
          sctx.fillRect(p.x - r, p.y - r, r * 2, r * 2)
          continue
        }
        const a = Math.pow(1 - u, 0.8)
        if (!dark) {
          sctx.fillStyle = `rgba(120,146,192,${a * 0.45})`
          sctx.beginPath()
          sctx.arc(p.x + 0.4, p.y + 0.6, p.r + 0.6, 0, Math.PI * 2)
          sctx.fill()
        }
        sctx.fillStyle = `rgba(255,255,255,${a})`
        sctx.beginPath()
        sctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        sctx.fill()
      }

      for (const f of fl) if (f.front) paint(f)
    }

    let raf = 0
    let last = 0
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      windT += dt
      sinceFigure += dt
      jesusFill = Math.min(1, jesusFill + dt / (spec.fillSec * 1.6))

      let redraw = sinceFigure > 0.25
      if (shake >= 0) {
        const before = shake
        shake += dt
        // 두 번에 나눠 튄다 — 첫 흔들림에 와락, 끝 무렵에 남은 가루
        if (before < 0.12 && shake >= 0.12) burst(0.35 + lambFill)
        if (before < 0.42 && shake >= 0.42) burst(0.3 + 0.4 * lambFill)
        lambFill *= Math.exp(-dt * 5)
        if (shake >= SHAKE_SEC) {
          shake = -1
          hold = rand(0.5, 6)
        }
        redraw = true
      } else {
        lambFill = Math.min(1, lambFill + dt / spec.fillSec)
        if (lambFill >= 1 && (hold -= dt) <= 0) startShake()
      }
      if (redraw) {
        sinceFigure = 0
        drawFigure()
      }
      drawFlakes(dt)
    }

    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(figure)
    ro.observe(flakes)
    if (verse) ro.observe(verse)

    // 화면 밖에서는 멈춘다(탭이 가려지면 requestAnimationFrame 이 스스로 멈춘다)
    const io = new IntersectionObserver((entries) => {
      const on = entries[entries.length - 1].isIntersecting
      if (on && !raf && !still) {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      } else if (!on) {
        cancelAnimationFrame(raf)
        raf = 0
      }
    })
    io.observe(flakes)
    lamb.addEventListener('click', startShake)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      lamb.removeEventListener('click', startShake)
    }
  }, [level, dark])

  return (
    <>
      <canvas ref={figureRef} className="verse-snow-figure" aria-hidden />
      <canvas ref={flakesRef} className="verse-snow-flakes" aria-hidden />
      {/* 어린양을 누르면 바로 턴다 — 정보가 없는 장난이라 스크린리더·키보드에는 내놓지 않는다 */}
      <div ref={lambRef} className="verse-snow-lamb" aria-hidden />
    </>
  )
}
