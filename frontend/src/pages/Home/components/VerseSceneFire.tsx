import { useEffect, useRef, type CSSProperties } from 'react'

/**
 * 겨울 밤 묵상 장면(verse-scene-winter-dark.webp)의 모닥불 위에 얹는 "타는 불" 레이어.
 *
 * 그림 속 불은 멈춰 있으므로 그 자리에 세 겹을 빛처럼 겹쳐(무대 전체 screen) 불멍 느낌을 낸다.
 *   1) 주변 불빛 — 눈밭·어린양·옷자락·장작 속 잉걸불(CSS 투명도 애니메이션)
 *   2) 입자 불 — 캔버스에 빛 알갱이를 쌓아 속을 채우고, 불티가 꼬리를 끌며 오른다
 *   3) 불꽃 혀 — SVG 불꽃 모양을 위로 흐르는 노이즈 필터로 일그러뜨려 날름거리게 한다
 * 입자 불의 느린 숨·바람 하나가 불꽃 혀의 키·쏠림과 주변 불빛 세기까지 이끌어, 전부 같은 박자로
 * 커졌다 잦아든다.
 *
 * 좌표는 전부 삽화 원본 픽셀(1964×640) 기준이고 FX·FY 가 장작 한가운데(불꽃 밑동)다 — 삽화를
 * 다시 구워 모닥불 위치가 바뀌면 이 두 값만 고친다(불꽃 혀 path·필터 영역은 FX=1540 기준으로
 * 그려져 있어 함께 옮긴다).
 *
 * 보이는 조건(다크·겨울·삽화 도착)은 CSS 가 맡는다(meditation-content.css "모닥불").
 * 장식이라 aria-hidden, 움직임 줄이기 설정에서는 통째로 숨는다.
 */
const W = 1964
const H = 640
const FX = 1540
const FY = 527

const box = (x: number, y: number, w: number, h: number): CSSProperties => ({
  left: `${(x / W) * 100}%`,
  top: `${(y / H) * 100}%`,
  width: `${(w / W) * 100}%`,
  height: `${(h / H) * 100}%`,
})

/** 입자 캔버스가 덮는 자리 — 불티가 오를 하늘까지 */
const CV = { x: 1400, y: 210, w: 280, h: 390 }
/** 불꽃 혀 SVG 가 덮는 자리 */
const SV = { x: 1400, y: 280, w: 280, h: 320 }
/** 초당 불꽃 알갱이 수 · 알갱이 하나의 밝기(불꽃 혀와 겹치므로 낮게) */
const FLAME_RATE = 40
const FLAME_ALPHA = 0.24

/** 물방울 불꽃 모양 — 밑동 가운데가 원점, 키 h·반폭 w */
const tear = (h: number, w: number) =>
  `M0 ${-h} C${0.41 * w} ${-0.73 * h} ${1.07 * w} ${-0.48 * h} ${w} ${-0.25 * h} ` +
  `C${0.97 * w} ${-0.1 * h} ${0.59 * w} 0 0 0 C${-0.59 * w} 0 ${-0.97 * w} ${-0.1 * h} ${-w} ${-0.25 * h} ` +
  `C${-1.07 * w} ${-0.48 * h} ${-0.41 * w} ${-0.73 * h} 0 ${-h} Z`

type Particle = {
  kind: 0 | 1 | 2 // 0 불꽃, 1 불티, 2 떨어져 나간 불꽃 끝
  x: number; y: number; vx: number; vy: number
  age: number; life: number; r: number; seed: number
}

/** 나이(0~1)에 따른 불꽃 색: 흰 노랑 → 호박 → 주황 → 검붉음 */
const FLAME_STOPS: [number, number, number, number][] = [
  [0, 255, 244, 205],
  [0.28, 255, 196, 92],
  [0.6, 255, 118, 36],
  [1, 170, 40, 14],
]
function flameColor(k: number): [number, number, number] {
  for (let i = 1; i < FLAME_STOPS.length; i++) {
    const [k1, r1, g1, b1] = FLAME_STOPS[i]
    if (k <= k1) {
      const [k0, r0, g0, b0] = FLAME_STOPS[i - 1]
      const t = (k - k0) / (k1 - k0)
      return [r0 + (r1 - r0) * t, g0 + (g1 - g0) * t, b0 + (b1 - b0) * t]
    }
  }
  return [170, 40, 14]
}

/** 그림 속 멈춘 불꽃 자리(삽화 원본 픽셀) — 덮개가 흐리고 낮추는 범위 */
const PAINTED = { x: FX - 62, y: FY - 122, w: 124, h: 140 }
/** 불꽃 심지 — 가장 밝은 속만 좁게 */
const PAINTED_CORE = { x: FX - 30, y: FY - 92, w: 60, h: 96 }

/**
 * cover — 그림 속 멈춘 불꽃을 흐리고 낮추는 덮개(2026-12-02 홈 적용). 무대가 screen 이라 그 안에서는
 * 어둡게 할 수 없어, 무대 바로 아래에 따로 깐다. 넓게는 흐리기만 하고 심지만 살짝 낮춘다.
 */
/**
 * rich — 모닥불다운 불규칙함(2026-12-02 홈 적용). 키가 다른 불꽃 혀 셋이 따로 놀고, 끝이 떨어져 나가며,
 * 가끔 장작이 "탁" 튀어 불티가 쏟아지고 불빛이 번쩍한다. 밑동은 가만히, 끝만 크게 흔들린다.
 */
export default function VerseSceneFire({ cover, rich }: { cover?: boolean; rich?: boolean } = {}) {
  const stageRef = useRef<HTMLDivElement>(null)
  const glowRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sparkRef = useRef<HTMLCanvasElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const flameRef = useRef<SVGGElement>(null)
  const leftRef = useRef<SVGGElement>(null)
  const rightRef = useRef<SVGGElement>(null)

  useEffect(() => {
    const stage = stageRef.current
    const cv = canvasRef.current
    const ctx = cv?.getContext('2d')
    if (!stage || !cv || !ctx) return
    // 불티 전용 캔버스 — 무대(screen) 밖에 따로 깐다. 2026-12-12 그림 교체 뒤 불 위쪽이 밤하늘이 아니라
    // 불빛 받은 밝은 눈 언덕이라, screen 으로 겹친 주황 불티는 바탕에 묻혀 보이지 않았다.
    // 여기서는 보통 합성으로 짙은 주황 테두리 + 밝은 심지를 그려 밝은 눈 위에서도 또렷하다.
    const scv = sparkRef.current
    const sctx = scv?.getContext('2d') ?? null
    const svg = svgRef.current
    const flame = flameRef.current
    const glow = glowRef.current

    const cx = FX - CV.x
    const cy = FY - CV.y
    const ps: Particle[] = []
    let raf = 0
    let running = false
    let last = 0
    let t = Math.random() * 20
    let flameAcc = 0
    let sparkAcc = 0
    let wispAcc = 0
    // 탁 — 장작이 튀는 순간. flash 는 1 에서 빠르게 잦아드는 번쩍임, nextPop 은 다음에 튈 때
    let flash = 0
    let nextPop = t + 3 + Math.random() * 6
    const flameAlpha = rich ? 0.3 : FLAME_ALPHA
    const left = leftRef.current
    const right = rightRef.current
    const pop = (power: number) => {
      flash = Math.max(flash, power)
      nextPop = t + 5 + Math.random() * 9
      const n = Math.round((3 + Math.random() * 5) * power)
      for (let i = 0; i < n; i++) {
        ps.push({
          kind: 1,
          x: cx + (Math.random() - 0.5) * 24,
          y: cy - 8 - Math.random() * 20,
          vx: (Math.random() - 0.5) * 120,
          vy: -(90 + Math.random() * 90),
          age: 0,
          life: 0.8 + Math.random() * 1.2,
          r: 1 + Math.random() * 1.3,
          seed: Math.random() * 6.28,
        })
      }
    }
    // 시안 페이지의 "지금 탁" 버튼용
    const onPop = () => { if (rich && running) pop(1) }
    stage.addEventListener('mvf-pop', onPop)

    const resize = () => {
      const r = cv.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      cv.width = Math.max(1, Math.round(r.width * dpr))
      cv.height = Math.max(1, Math.round(r.height * dpr))
      if (scv) {
        scv.width = cv.width
        scv.height = cv.height
      }
    }
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize)
    ro?.observe(cv)
    resize()

    const tick = (now: number) => {
      raf = 0
      if (!running) return
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      t += dt
      // 숨 — 불이 스스로 커졌다 잦아드는 느린 박자(불멍 리듬), 바람 — 불꽃 끝이 쏠리는 쪽
      const breath = 0.8 + 0.2 * Math.sin(t * 0.83) * Math.sin(t * 0.31 + 1.3) + 0.07 * Math.sin(t * 2.1)
      const wind = Math.sin(t * 0.47) * 7 + Math.sin(t * 1.63 + 2) * 3

      // 같은 숨·바람으로 불꽃 혀의 키·쏠림과 주변 불빛 세기를 맞춘다
      if (rich) {
        flash *= Math.exp(-dt / 0.4)
        if (t >= nextPop) pop(Math.random() < 0.35 ? 0.5 : 1)
        if (flame) {
          flame.style.transform =
            `skewX(${(-wind * 0.5).toFixed(2)}deg) scale(${(0.9 + 0.1 * breath).toFixed(3)}, ${((0.6 + 0.47 * breath) * 1.1 + 0.15 * flash).toFixed(3)})`
        }
        // 옆 혀 둘 — 가운데 혀와 다른 박자로 솟았다 가라앉고(가라앉으면 가운데 혀에 묻힌다) 좌우로 옮겨 다닌다
        const hl = 0.34 + 0.8 * (0.5 + 0.5 * Math.sin(t * 1.9 + 1) * Math.sin(t * 0.71 + 4)) + 0.08 * Math.sin(t * 6.1) + 0.2 * flash
        const hr = 0.34 + 0.8 * (0.5 + 0.5 * Math.sin(t * 1.43 + 3) * Math.sin(t * 0.53 + 0.6)) + 0.08 * Math.sin(t * 7.3 + 2) + 0.2 * flash
        if (left) {
          left.style.transform =
            `translateX(${(Math.sin(t * 0.9 + 2) * 4).toFixed(2)}px) skewX(${(-wind * 0.8 + 3).toFixed(2)}deg) scale(${(0.85 + 0.15 * hl).toFixed(3)}, ${(hl * breath).toFixed(3)})`
        }
        if (right) {
          right.style.transform =
            `translateX(${(Math.sin(t * 0.67 + 5) * 5).toFixed(2)}px) skewX(${(-wind * 0.8 - 3).toFixed(2)}deg) scale(${(0.85 + 0.15 * hr).toFixed(3)}, ${(hr * breath).toFixed(3)})`
        }
        if (glow) glow.style.opacity = Math.min(1, 0.45 + 0.42 * breath + 0.35 * flash).toFixed(3)
        // 불꽃 끝이 떨어져 나가 잠깐 떠오르다 사라진다
        wispAcc += dt * 1.5 * breath
        while (wispAcc >= 1) {
          wispAcc -= 1
          ps.push({
            kind: 2,
            x: cx + wind * 1.2 + (Math.random() - 0.5) * 22,
            y: cy - (58 + Math.random() * 30) * breath,
            vx: wind * 1.5,
            vy: -(60 + Math.random() * 50),
            age: 0,
            life: 0.32 + Math.random() * 0.3,
            r: 5 + Math.random() * 4,
            seed: Math.random() * 6.28,
          })
        }
      } else {
        if (flame) {
          flame.style.transform =
            `skewX(${(-wind * 0.5).toFixed(2)}deg) scale(${(0.9 + 0.1 * breath).toFixed(3)}, ${(0.6 + 0.47 * breath).toFixed(3)})`
        }
        if (glow) glow.style.opacity = Math.min(1, 0.5 + 0.5 * breath).toFixed(3)
      }

      flameAcc += dt * FLAME_RATE * breath * (1 + 0.8 * flash)
      while (flameAcc >= 1) {
        flameAcc -= 1
        const spread = (Math.random() + Math.random() - 1) * 15
        ps.push({
          kind: 0,
          x: cx + spread,
          y: cy - Math.random() * 6,
          vx: (Math.random() - 0.5) * 10,
          vy: -(54 + Math.random() * 44) * breath * (1 - Math.abs(spread) / 26),
          age: 0,
          life: 0.75 + Math.random() * 0.55,
          r: 11 + Math.random() * 7,
          seed: Math.random() * 6.28,
        })
      }
      // 불이 세질 때 불티가 더 튄다
      sparkAcc += dt * (0.9 + Math.max(0, breath - 0.85) * 9)
      while (sparkAcc >= 1) {
        sparkAcc -= 1
        ps.push({
          kind: 1,
          x: cx + (Math.random() - 0.5) * 20,
          y: cy - 24 - Math.random() * 22,
          vx: (Math.random() - 0.5) * 26,
          vy: -(58 + Math.random() * 64),
          age: 0,
          life: 1.7 + Math.random() * 2.1,
          r: 1 + Math.random() * 1.1,
          seed: Math.random() * 6.28,
        })
      }

      ctx.setTransform(cv.width / CV.w, 0, 0, cv.height / CV.h, 0, 0)
      ctx.clearRect(0, 0, CV.w, CV.h)
      ctx.globalCompositeOperation = 'lighter'
      // 불티는 전용 캔버스가 있으면 거기에(없으면 예전처럼 불 캔버스에)
      const sk = sctx ?? ctx
      if (sctx && scv) {
        sctx.setTransform(scv.width / CV.w, 0, 0, scv.height / CV.h, 0, 0)
        sctx.clearRect(0, 0, CV.w, CV.h)
        sctx.lineCap = 'round'
      }
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i]
        p.age += dt
        const k = p.age / p.life
        if (k >= 1) {
          ps.splice(i, 1)
          continue
        }
        if (p.kind === 0) {
          // 올라갈수록 가운데(+바람 쪽)로 모여 끝이 뾰족해진다
          p.vx += (cx + wind * k * 1.6 - p.x) * 3.2 * dt
          p.x += (p.vx + Math.sin(t * 5.2 + p.seed) * 7) * dt
          p.y += p.vy * dt
          const rad = p.r * (1 - k * 0.8)
          const [r, g, b] = flameColor(k)
          const a = Math.min(1, k * 9) * Math.pow(1 - k, 1.15) * flameAlpha
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad)
          grad.addColorStop(0, `rgba(${r | 0},${g | 0},${b | 0},${a})`)
          grad.addColorStop(0.55, `rgba(${r | 0},${g | 0},${b | 0},${a * 0.45})`)
          grad.addColorStop(1, `rgba(${r | 0},${g | 0},${b | 0},0)`)
          ctx.fillStyle = grad
          ctx.fillRect(p.x - rad, p.y - rad, rad * 2, rad * 2)
        } else if (p.kind === 2) {
          p.x += (p.vx + Math.sin(t * 7 + p.seed) * 9) * dt
          p.y += p.vy * dt
          const rad = p.r * (1 - k * 0.6)
          const [r, g, b] = flameColor(0.3 + 0.7 * k)
          const a = Math.min(1, k * 8) * Math.pow(1 - k, 1.3) * 0.5
          // 세로로 길쭉한 불 조각
          ctx.save()
          ctx.translate(p.x, p.y)
          ctx.scale(0.62, 1.45)
          const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rad)
          grad.addColorStop(0, `rgba(${r | 0},${g | 0},${b | 0},${a})`)
          grad.addColorStop(1, `rgba(${r | 0},${g | 0},${b | 0},0)`)
          ctx.fillStyle = grad
          ctx.fillRect(-rad, -rad, rad * 2, rad * 2)
          ctx.restore()
        } else {
          p.vx += (wind * 2.2 + Math.sin(t * 2.6 + p.seed) * 22 - p.vx) * 1.4 * dt
          p.vy *= 1 - 0.32 * dt
          const px = p.x
          const py = p.y
          p.x += p.vx * dt
          p.y += p.vy * dt
          const twinkle = 0.7 + 0.3 * Math.sin(t * 14 + p.seed * 3)
          const a = Math.min(1, k * 12) * Math.pow(1 - k, 1.4) * twinkle
          const g = 205 - 120 * k
          const b = 120 - 90 * k
          const tx = px - p.vx * 0.03
          const ty = py - p.vy * 0.03
          if (sctx) {
            // 테두리(짙은 주황) → 심지(밝은 노랑). 식어 갈수록 심지도 주황으로
            sk.strokeStyle = `rgba(226,${(96 - 40 * k) | 0},22,${a * 0.85})`
            sk.lineWidth = p.r + 2.2
            sk.beginPath()
            sk.moveTo(tx, ty)
            sk.lineTo(p.x, p.y)
            sk.stroke()
            sk.strokeStyle = `rgba(255,${(240 - 90 * k) | 0},${(170 - 120 * k) | 0},${a})`
            sk.lineWidth = p.r + 0.4
          } else {
            sk.strokeStyle = `rgba(255,${g | 0},${b | 0},${a})`
            sk.lineWidth = p.r
            sk.lineCap = 'round'
          }
          sk.beginPath()
          sk.moveTo(tx, ty)
          sk.lineTo(p.x, p.y)
          sk.stroke()
        }
      }
      raf = requestAnimationFrame(tick)
    }

    // 화면 밖에서는 전부 멈춘다 — 캔버스 루프·SVG 필터(SMIL)·CSS 애니메이션. 피드를 내려 읽는 동안
    // 안 보이는 불이 매 프레임을 먹지 않게 한다. 라이트 테마·움직임 줄이기(display:none)에서는
    // 교차가 잡히지 않아 처음부터 멈춘 채로 남는다.
    const setRunning = (on: boolean) => {
      if (on === running) return
      running = on
      stage.toggleAttribute('data-paused', !on)
      if (on) {
        svg?.unpauseAnimations()
        last = performance.now()
        raf = requestAnimationFrame(tick)
      } else {
        svg?.pauseAnimations()
        cancelAnimationFrame(raf)
        raf = 0
      }
    }
    svg?.pauseAnimations()

    let io: IntersectionObserver | null = null
    if (typeof IntersectionObserver === 'undefined') {
      setRunning(true)
    } else {
      io = new IntersectionObserver(([entry]) => setRunning(entry.isIntersecting))
      io.observe(stage)
    }
    return () => {
      running = false
      cancelAnimationFrame(raf)
      ro?.disconnect()
      io?.disconnect()
      stage.removeEventListener('mvf-pop', onPop)
    }
  }, [rich])

  return (
    <>
    {cover && (
      <div className="meditation-verse-fire-cover" aria-hidden>
        <div className="mvf-scene">
          <div className="mvf-cover-spot" style={box(PAINTED.x, PAINTED.y, PAINTED.w, PAINTED.h)} />
          <div className="mvf-cover-core" style={box(PAINTED_CORE.x, PAINTED_CORE.y, PAINTED_CORE.w, PAINTED_CORE.h)} />
        </div>
      </div>
    )}
    <div ref={stageRef} className="meditation-verse-fire" data-paused="" aria-hidden>
      <div className="mvf-scene">
        {/* 눈밭·어린양·옷자락에 번지는 불빛 + 장작 속 잉걸불 */}
        <div ref={glowRef} className="mvf-glow">
          <div className="mvf-light mvf-light-halo" style={box(FX - 150, FY - 175, 300, 300)} />
          <div className="mvf-light mvf-light-snow" style={box(FX - 230, FY - 12, 460, 110)} />
          <div className="mvf-light mvf-light-lamb" style={box(FX + 32, FY - 135, 120, 200)} />
          <div className="mvf-light mvf-light-robe" style={box(FX + 150, FY - 190, 150, 260)} />
          <div className="mvf-ember" style={box(FX - 34, FY - 10, 68, 24)} />
        </div>

        {/* 속을 채우는 입자 불 + 꼬리 끄는 불티 */}
        <canvas ref={canvasRef} className="mvf-canvas" style={box(CV.x, CV.y, CV.w, CV.h)} />

        {/* 날름거리는 불꽃 혀 */}
        <svg
          ref={svgRef}
          className="mvf-svg"
          style={box(SV.x, SV.y, SV.w, SV.h)}
          viewBox={`${SV.x} ${SV.y} ${SV.w} ${SV.h}`}
          preserveAspectRatio="none"
        >
          <defs>
            {/* 아래(장작)로 갈수록 투명 — 불꽃 밑동이 앞쪽 장작을 덮지 않게 */}
            <linearGradient id="mvf-outer-g" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#ff9a3a" stopOpacity="0" />
              <stop offset="0.14" stopColor="#ff8f30" stopOpacity="0.85" />
              <stop offset="0.6" stopColor="#f96a1e" stopOpacity="0.8" />
              <stop offset="1" stopColor="#d9401a" stopOpacity="0.35" />
            </linearGradient>
            <linearGradient id="mvf-mid-g" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#ffd876" stopOpacity="0" />
              <stop offset="0.16" stopColor="#ffd06a" stopOpacity="0.95" />
              <stop offset="1" stopColor="#ff9c34" stopOpacity="0.7" />
            </linearGradient>
            <linearGradient id="mvf-core-g" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#fff6d6" stopOpacity="0" />
              <stop offset="0.22" stopColor="#fff4cf" stopOpacity="0.95" />
              <stop offset="1" stopColor="#ffe08a" stopOpacity="0.75" />
            </linearGradient>
            {/* 노이즈 타일(200×200)을 이어 붙여 위로 흘린다 — dy 가 타일 높이만큼 가면 처음과 같아
              * 이음매가 없다. 필터 영역 높이가 타일의 두 배인 것은 흘러 올라온 만큼 아래를 채우기 위해서 */}
            <filter id="mvf-lick" filterUnits="userSpaceOnUse" x="1440" y="390" width="200" height="400"
              colorInterpolationFilters="sRGB">
              <feTurbulence type="fractalNoise" baseFrequency="0.02 0.014" numOctaves="2" seed="7"
                stitchTiles="stitch" x="1440" y="390" width="200" height="200" result="noise" />
              <feTile in="noise" result="tiled" />
              <feOffset in="tiled" dy="0" result="flow">
                <animate attributeName="dy" from="0" to="-200" dur="2.8s" repeatCount="indefinite" />
              </feOffset>
              <feDisplacementMap in="SourceGraphic" in2="flow" scale="30" xChannelSelector="R" yChannelSelector="G" />
              <feGaussianBlur stdDeviation="1.6" />
            </filter>
            {/* rich — 밑동은 가만히, 끝으로 갈수록 크게 흔들린다. 세로 띠 네 장을 흐려 만든 경사(위 밝음·
              * 아래 어두움)를 노이즈에 곱해(0.5 가 제자리) 일그러짐 세기를 높이에 따라 달리한다 */}
            <filter id="mvf-lick-rich" filterUnits="userSpaceOnUse" x="1440" y="390" width="200" height="400"
              colorInterpolationFilters="sRGB">
              <feTurbulence type="fractalNoise" baseFrequency="0.02 0.014" numOctaves="2" seed="7"
                stitchTiles="stitch" x="1440" y="390" width="200" height="200" result="noise" />
              <feTile in="noise" result="tiled" />
              <feOffset in="tiled" dy="0" result="flow0">
                <animate attributeName="dy" from="0" to="-200" dur="2.3s" repeatCount="indefinite" />
              </feOffset>
              <feColorMatrix in="flow0" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0 1" result="flow" />
              <feFlood floodColor="#ffffff" x="1440" y="390" width="200" height="72" result="b1" />
              <feFlood floodColor="#b4b4b4" x="1440" y="462" width="200" height="24" result="b2" />
              <feFlood floodColor="#686868" x="1440" y="486" width="200" height="22" result="b3" />
              <feFlood floodColor="#1c1c1c" x="1440" y="508" width="200" height="282" result="b4" />
              <feMerge result="bands">
                <feMergeNode in="b1" /><feMergeNode in="b2" /><feMergeNode in="b3" /><feMergeNode in="b4" />
              </feMerge>
              <feGaussianBlur in="bands" stdDeviation="0 11" result="rampSoft" />
              <feColorMatrix in="rampSoft" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0 1" result="ramp" />
              <feComposite in="flow" in2="ramp" operator="arithmetic" k1="1" k2="0" k3="-0.5" k4="0.5" result="map" />
              <feDisplacementMap in="SourceGraphic" in2="map" scale="48" xChannelSelector="R" yChannelSelector="G" />
              <feGaussianBlur stdDeviation="1.4" />
            </filter>
          </defs>
          <g filter={rich ? 'url(#mvf-lick-rich)' : 'url(#mvf-lick)'} opacity={rich ? 0.9 : 0.82}>
            {rich && (
              <>
                <g transform={`translate(${FX - 15} 529)`}>
                  <g ref={leftRef} className="mvf-flame">
                    <path fill="url(#mvf-outer-g)" d={tear(70, 17)} />
                    <path fill="url(#mvf-mid-g)" d={tear(46, 10)} />
                  </g>
                </g>
                <g transform={`translate(${FX + 16} 529)`}>
                  <g ref={rightRef} className="mvf-flame">
                    <path fill="url(#mvf-outer-g)" d={tear(82, 18)} />
                    <path fill="url(#mvf-mid-g)" d={tear(54, 11)} />
                  </g>
                </g>
              </>
            )}
            <g ref={flameRef} className="mvf-flame">
              <path className="mvf-flame-body" fill="url(#mvf-outer-g)"
                d="M1540 436 C1552 461 1571 484 1569 506 C1568 520 1557 529 1540 529 C1523 529 1512 520 1511 506 C1509 484 1528 461 1540 436 Z" />
              <path className="mvf-flame-body mvf-flame-mid" fill="url(#mvf-mid-g)"
                d="M1540 462 C1549 480 1561 494 1560 509 C1559 520 1551 528 1540 528 C1529 528 1521 520 1520 509 C1519 494 1531 480 1540 462 Z" />
              <path className="mvf-flame-body mvf-flame-core" fill="url(#mvf-core-g)"
                d="M1540 486 C1545 497 1551 505 1550 514 C1550 522 1546 527 1540 527 C1534 527 1530 522 1530 514 C1529 505 1535 497 1540 486 Z" />
            </g>
          </g>
        </svg>
      </div>
    </div>
    {/* 불티 — 무대(screen) 위에 보통 합성으로 따로 */}
    <div className="meditation-verse-fire-sparks" aria-hidden>
      <div className="mvf-scene">
        <canvas ref={sparkRef} className="mvf-canvas" style={box(CV.x, CV.y, CV.w, CV.h)} />
      </div>
    </div>
    </>
  )
}
