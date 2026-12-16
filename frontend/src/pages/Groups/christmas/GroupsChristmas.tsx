// /groups 성탄 장식(대림절 ~ 12/31, utils/groupsChristmas.ts) — 그 기간에만 받는 지연 청크.
// 2026-12-16 시안 A3 확정(/#/dev/groups-xmas?v=a3):
//  - 머리말 위 /news 와 같은 전나무 가지·금종·전구 줄
//  - 무대(PC)·펼친 카드(모바일)·방 목록 판 윗변에 눈 쌓임, 무대 판 안에 눈이 내려 바닥에 앉는다
//  - 무대 오른쪽 위 눈더미에 꼬마 트리 셋 + 선물, 방 목록 판 위엔 산타 모자 쓴 눈사람(별을 들고 손 흔듦·누르면 인사)
//  - 고른 방 큰 커버 윗변엔 눈, 중보 모드 재생 버튼(흰 동그라미)이 산타 모자를 '쓴다'
//    (커버·목록 커버에 씌운 모자는 "앞에 붙인 것 같다"로 반려 — 모자는 동그란 머리에만)
//  - 들어오면 눈사람이 손을 돌려 눈 마법을 모았다가 날려 가운데 큰 트리의 꺼진 별을 켠다(castMagic)
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import LetterSeasonFx from '../../Ministry/LetterSeasonFx'
import { NewsXmasLights, SnowLedge, Tree } from '../../News/christmas/NewsChristmas'
import giftsImg from '../../../assets/hero/xmas-gifts.webp'
import treeImg from '../../../assets/news/xmas-tree.webp'
import './groupsChristmas.css'

// 트리·선물 그림은 장식이 렌더된 뒤에야 요청됐다 — 청크가 로드되는 순간 받아 디코드까지 해 둔다(그림이 한 박자 늦게 붙지 않게)
if (typeof Image !== 'undefined') {
  for (const src of [treeImg, giftsImg]) {
    const img = new Image()
    img.src = src
    void img.decode?.().catch(() => undefined)
  }
}

// ── 판 안 눈 ───────────────────────────────────────
/** afterStar: 트리 별이 켜진 뒤에야 눈이 내리기 시작한다(/groups 첫 인사 — 별이 켜지며 눈이 오는 순서) */
export const CardSnow = ({ amount = 0.8, afterStar = false }: { amount?: number; afterStar?: boolean }) => {
  // 콜백 ref 로 판·바닥 띠가 붙은 뒤에만 눈을 그린다(LetterSeasonFx 는 RefObject 를 받는다)
  const [box, setBox] = useState<HTMLSpanElement | null>(null)
  const [ground, setGround] = useState<HTMLSpanElement | null>(null)
  const boxRef = useMemo(() => ({ current: box }), [box])
  const groundRef = useMemo(() => ({ current: ground }), [ground])
  const lit = useStarLit(afterStar)
  // 이미 켜진 화면(방을 펼쳐 다시 마운트 등)에선 바로, 방금 켜졌으면 별이 번쩍인 뒤 한 박자 쉬고 내린다
  const [snowing, setSnowing] = useState(lit)
  // 별이 방금 켜져 시작하는 눈은 판 위에서부터 내려온다(이미 켜진 화면은 내리던 눈 그대로)
  const [fromTop] = useState(!lit)
  useEffect(() => {
    if (!lit || snowing) return
    const t = window.setTimeout(() => setSnowing(true), SNOW_AFTER_LIT_MS)
    return () => window.clearTimeout(t)
  }, [lit, snowing])
  return (
    <span ref={setBox} className="gx-snow" aria-hidden>
      <span ref={setGround} className="gx-snow__ground" />
      {snowing && box && ground && <LetterSeasonFx season="winter" boxRef={boxRef} targetRef={groundRef} amount={amount} fromTop={fromTop} />}
    </span>
  )
}

// ── 첫 인사: 눈사람이 손을 흔들어 트리 별을 켠다 ───────────────
// 화면에 들어오면 눈사람이 별 든 손을 크게 흔들고, 그 별빛이 포물선을 그리며 날아가 꺼져 있던 트리 꼭대기 별을 켠다.
// 눈사람과 트리는 서로 다른 판에 있어 화면 좌표로 잇는다(fixed 불티). 눈사람이 안 보이면 트리가 스스로 켜진다.
const LIT_EVENT = 'gx-star-lit'
// 첫 인사는 화면에 들어올 때 한 번만 — 모바일에서 방을 펼치면 눈사람이 다른 카드로 옮겨 다시 마운트되는데,
// 그때마다 마법이 또 날아가던 것을 막는다. 화면을 떠나면(머리말 장식 언마운트) 풀려서 다시 들어올 때 또 논다
let introPlayed = false
let starLit = false
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
/** 별이 켜진 뒤 눈이 내리기 시작할 때까지 — 별이 번쩍이는 동안은 기다린다 */
const SNOW_AFTER_LIT_MS = 700
/** 눈사람이 안 보이는 화면에서 별이 스스로 켜질 때까지 */
const LIT_FALLBACK_MS = 5200
/** 트리 별이 켜졌는가 — wait=false 거나 움직임 줄이기면 처음부터 켜진 것으로 본다.
 *  눈사람 별빛이 닿거나(LIT_EVENT), 눈사람이 없어 기다리다 지치면(폴백) 켜진다.
 *  폴백도 같은 신호를 쏴서 트리와 눈이 함께 움직이고, 뒤에 마운트되는 것들이 다시 기다리지 않는다 */
const useStarLit = (wait: boolean) => {
  const [lit, setLit] = useState(() => !wait || reducedMotion() || starLit)
  useEffect(() => {
    if (lit) return
    const on = () => setLit(true)
    window.addEventListener(LIT_EVENT, on)
    const fallback = window.setTimeout(() => {
      starLit = true
      window.dispatchEvent(new Event(LIT_EVENT))
    }, LIT_FALLBACK_MS)
    return () => {
      window.removeEventListener(LIT_EVENT, on)
      window.clearTimeout(fallback)
    }
  }, [lit])
  return lit
}
const visible = (el: Element | null): el is HTMLElement => {
  if (!el) return false
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0
}
/** 트리 별 자리(트리 그림 안 56.8%, 10.6%) */
const starPoint = (tree: HTMLElement) => {
  const r = tree.getBoundingClientRect()
  return { x: r.left + r.width * 0.568, y: r.top + r.height * 0.106 }
}
type Pt = { x: number; y: number }
type Mote = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; flake: boolean; rot: number; vr: number }
const MOTE_COLORS = ['#ffffff', '#ffffff', '#dff4ff', '#a8dcff', '#7cc4ff', '#ffe6a0']
const rand = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]

/** 눈 마법 — 손끝에 반짝이가 소용돌이로 모였다가(gather), 두 갈래 리본으로 꼬이며 날아가(flight),
 *  별 둘레를 빙 돌아 빨려 들고(converge) 눈 결정이 터지며 별이 켜진다. 화면 전체 fixed 캔버스 한 장 */
// 날아가는 중인 마법을 거두는 손잡이 — 캔버스가 body 에 붙은 fixed 라, 화면을 떠나도 그대로 두면
// 다음 화면 위에서 마저 날아가 터진다. /groups 를 떠날 때(GroupsXmasHeader 언마운트) 불러 지운다
let cancelMagic: (() => void) | null = null
const castMagic = (getFrom: () => Pt | null, to: Pt, onArrive: () => void) => {
  cancelMagic?.()
  let cancelled = false
  let raf = 0
  const GATHER = 900
  const FLIGHT = 1250
  const CONVERGE = 380
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const cv = document.createElement('canvas')
  cv.className = 'gx-magic'
  cv.width = Math.round(innerWidth * dpr)
  cv.height = Math.round(innerHeight * dpr)
  document.body.appendChild(cv)
  const ctx = cv.getContext('2d')
  if (!ctx) {
    cv.remove()
    onArrive()
    return
  }
  ctx.scale(dpr, dpr)
  const stop = () => {
    cancelled = true
    cancelAnimationFrame(raf)
    cv.remove()
    if (cancelMagic === stop) cancelMagic = null
  }
  cancelMagic = stop
  const dark =document.documentElement.classList.contains('dark')
  const motes: Mote[] = []
  const add = (x: number, y: number, vx: number, vy: number, max: number, size = rand(1, 2.4), flake = Math.random() < 0.16) =>
    motes.push({ x, y, vx, vy, life: 0, max, size: flake ? size + 2.2 : size, color: pick(MOTE_COLORS), flake, rot: rand(0, Math.PI), vr: rand(-0.008, 0.008) })

  let from = getFrom() ?? to
  let launch: Pt = from
  let ctrl: Pt = from
  const bez = (p: number): Pt => ({
    x: (1 - p) * (1 - p) * launch.x + 2 * (1 - p) * p * ctrl.x + p * p * to.x,
    y: (1 - p) * (1 - p) * launch.y + 2 * (1 - p) * p * ctrl.y + p * p * to.y,
  })
  const ease = (p: number) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2)
  let arrived = false
  let lit = false
  let flash = 0
  let last = performance.now()
  const t0 = last
  const heads: Pt[] = []

  const drawFlake = (m: Mote, a: number) => {
    ctx.save()
    ctx.translate(m.x, m.y)
    ctx.rotate(m.rot)
    ctx.strokeStyle = m.color
    ctx.globalAlpha = a
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let k = 0; k < 3; k++) {
      const ang = (k * Math.PI) / 3
      ctx.moveTo(Math.cos(ang) * -m.size, Math.sin(ang) * -m.size)
      ctx.lineTo(Math.cos(ang) * m.size, Math.sin(ang) * m.size)
    }
    ctx.stroke()
    ctx.restore()
  }
  const glow = (p: Pt, r: number, a: number) => {
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r)
    g.addColorStop(0, `rgba(255,255,255,${a})`)
    g.addColorStop(0.35, `rgba(190,230,255,${a * 0.7})`)
    g.addColorStop(1, 'rgba(140,200,255,0)')
    ctx.globalAlpha = 1
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
    ctx.fill()
  }

  const frame = (now: number) => {
    if (cancelled) return
    const t = now - t0
    const dt = Math.min(40, now - last)
    last = now
    heads.length = 0

    if (t < GATHER) {
      // 손끝 소용돌이 — 둘레에서 안쪽으로 감기며 모인다
      from = getFrom() ?? from
      const k = t / GATHER
      for (let i = 0; i < 6; i++) {
        const ang = rand(0, Math.PI * 2)
        const r = rand(14, 32) * (1 - k * 0.35)
        // 둘레를 돌며(접선) 안쪽으로 감겨 드는 속도
        add(from.x + Math.cos(ang) * r, from.y + Math.sin(ang) * r, -Math.sin(ang) * 0.09 - Math.cos(ang) * 0.035, Math.cos(ang) * 0.09 - Math.sin(ang) * 0.035, rand(420, 640), rand(1.2, 2.6))
      }
      heads.push(from)
      glow(from, 12 + k * 12, 0.55 + k * 0.4)
      launch = from
      ctrl = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - Math.min(46, Math.max(24, Math.abs(to.x - from.x) * 0.05)) }
    } else if (t < GATHER + FLIGHT) {
      // 두 갈래 리본 — 길을 따라 서로 꼬이며 날고, 지난 자리에 반짝이가 눈처럼 흩날린다
      const p = ease((t - GATHER) / FLIGHT)
      const c = bez(p)
      const n = bez(Math.min(1, p + 0.01))
      const len = Math.hypot(n.x - c.x, n.y - c.y) || 1
      const nx = -(n.y - c.y) / len
      const ny = (n.x - c.x) / len
      const amp = 11 * Math.sin(p * Math.PI)
      for (const ph of [0, Math.PI]) {
        const w = Math.sin(p * Math.PI * 5 + ph) * amp
        const h = { x: c.x + nx * w, y: c.y + ny * w }
        heads.push(h)
        for (let i = 0; i < 4; i++) add(h.x + rand(-2, 2), h.y + rand(-2, 2), rand(-0.03, 0.03), rand(-0.02, 0.03), rand(520, 900))
      }
      glow(c, 14, 0.55)
    } else if (!arrived) {
      arrived = true
      // 별 둘레를 빙 돌며 빨려 드는 반짝이
      for (let i = 0; i < 46; i++) {
        const ang = (i / 46) * Math.PI * 2
        const r = rand(22, 34)
        const x = to.x + Math.cos(ang) * r
        const y = to.y + Math.sin(ang) * r
        add(x, y, (-Math.sin(ang) * r * 0.9 - Math.cos(ang) * r) / CONVERGE, (Math.cos(ang) * r * 0.9 - Math.sin(ang) * r) / CONVERGE, CONVERGE, rand(1, 2.2), false)
      }
    } else if (!lit && t >= GATHER + FLIGHT + CONVERGE) {
      lit = true
      onArrive()
      // 켜지는 순간 — 눈 결정과 반짝이가 사방으로 터진다
      for (let i = 0; i < 72; i++) {
        const ang = rand(0, Math.PI * 2)
        const sp = rand(0.05, 0.16)
        add(to.x, to.y, Math.cos(ang) * sp, Math.sin(ang) * sp - 0.025, rand(700, 1150), rand(1.2, 3), Math.random() < 0.35)
      }
      flash = 1
    } else if (!lit) {
      glow(to, 10 + ((t - GATHER - FLIGHT) / CONVERGE) * 12, 0.75)
    }

    ctx.clearRect(0, 0, innerWidth, innerHeight)
    ctx.shadowColor = dark ? 'rgba(160,215,255,0.9)' : 'rgba(70,150,235,0.85)'
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i]
      m.life += dt
      if (m.life >= m.max) {
        motes.splice(i, 1)
        continue
      }
      m.vy += 0.00006 * dt // 눈처럼 천천히 가라앉는다
      m.x += m.vx * dt
      m.y += m.vy * dt
      m.rot += m.vr * dt
      const k = m.life / m.max
      const tw = 0.65 + 0.35 * Math.sin((m.life + i * 37) / 70) // 반짝임
      const a = (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85) * tw
      ctx.shadowBlur = m.flake ? 4 : 6
      if (m.flake) drawFlake(m, a)
      else {
        ctx.globalAlpha = a
        ctx.fillStyle = m.color
        ctx.beginPath()
        ctx.arc(m.x, m.y, m.size * (1 - k * 0.4), 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.shadowBlur = 0
    for (const h of heads) glow(h, 7, 0.9)
    if (flash > 0) {
      glow(to, 26 + (1 - flash) * 20, flash * 0.9) // 켜지는 순간 번쩍
      flash = Math.max(0, flash - dt / 420)
    }

    if (lit && motes.length === 0) stop()
    else raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
}

// ── 트리 ────────────────────────────────────────────
/** 트리 — 마우스를 올리면 살랑 흔들린다(/news 트리 그림 그대로).
 *  introStar: 별이 꺼진 채 시작해 눈사람 별빛(LIT_EVENT)이 닿으면 켜진다 */
export const WiggleTree = ({ height, className = '', introStar = false }: { height: number; className?: string; introStar?: boolean }) => {
  const [n, setN] = useState(0)
  const lit = useStarLit(introStar)
  const w = Math.round((height * 187) / 280)
  return (
    <span
      key={n}
      className={`gx-tree ${n ? 'is-wiggle' : ''} ${introStar ? (lit ? 'is-star-on' : 'is-star-off') : ''} ${className}`}
      style={{ height, width: w }}
      data-gx-star-target={introStar ? '' : undefined}
      onPointerEnter={() => setN((x) => x + 1)}
      onClick={() => setN((x) => x + 1)}
    >
      <Tree height={height} className="gx-tree__inner" />
      {introStar && (
        <>
          {/* 불 꺼진 트리 — 같은 그림을 통째로 어둡고 옅게 덮는다. 켜지면 스르르 걷히며 트리 전체가 환해진다 */}
          <span className="gx-tree__unlit" aria-hidden>
            <img src={treeImg} alt="" style={{ height, width: w }} draggable={false} />
          </span>
          {lit && <span className="gx-tree__ignite" aria-hidden />}
        </>
      )}
    </span>
  )
}

/** 트리 발치 눈덩이(cx, cy, rx, ry) — 둥근 덩이를 겹쳐 울퉁불퉁 쌓는다. 양 끝은 작게 잦아든다(칠한 띠처럼 보이지 않게) */
const DRIFT_LUMPS: [number, number, number, number][] = [
  [14, 18, 9, 4], [30, 16, 13, 6], [52, 15, 16, 7.5], [76, 14, 15, 8], [98, 15.5, 14, 7],
  [120, 14, 16, 8.5], [143, 15, 15, 7.5], [165, 14.5, 16, 8], [188, 15.5, 15, 7], [210, 16.5, 13, 6], [232, 18, 10, 4.2],
]
/** 흘러내림(cx, 반폭, 길이) — 길고 짧게 섞어 자연스럽게, 몇 개는 끝에 물방울 */
const DRIFT_DRIPS: [number, number, number][] = [
  [22, 4, 8], [44, 5.4, 15], [63, 3.6, 10], [88, 6, 19], [110, 4, 11],
  [131, 5.2, 16], [152, 3.6, 9], [174, 5.8, 20], [197, 4.2, 12], [219, 3.8, 8],
]
const DRIFT_BEADS: [number, number, number][] = [[88, 39.5, 1.9], [174, 40.5, 2], [131, 36, 1.5]]
const DRIFT_SPARKS: [number, number][] = [[48, 10], [116, 8.4], [170, 9.2], [205, 12]]

/** 꼬마 트리 숲 + 선물 */
export const TreeGrove = ({ scale = 1, intro = false }: { scale?: number; intro?: boolean }) => (
  <span className="gx-grove" style={{ '--sc': scale } as CSSProperties}>
    <WiggleTree height={Math.round(64 * scale)} className="is-small" />
    <WiggleTree height={Math.round(112 * scale)} introStar={intro} />
    <img src={giftsImg} alt="" className="gx-gifts" style={{ height: Math.round(52 * scale) }} />
    <WiggleTree height={Math.round(80 * scale)} className="is-mid" />
    <span className="gx-grove__drift" aria-hidden>
      <svg viewBox="0 0 250 22" preserveAspectRatio="none">
        {/* 판 윗변 아래로 흘러내린 눈 — 눈덩이 밑에 먼저 그려 위가 덩이에 묻힌다 */}
        {DRIFT_DRIPS.map(([cx, w, len], i) => (
          <path
            key={`d${i}`}
            d={`M${cx - w} 15 C${cx - w} ${18 + len * 0.55} ${cx - w * 0.6} ${16 + len} ${cx} ${16 + len} C${cx + w * 0.6} ${16 + len} ${cx + w} ${18 + len * 0.55} ${cx + w} 15 Z`}
            fill="url(#gxDrip)"
          />
        ))}
        {DRIFT_BEADS.map(([cx, cy, r], i) => (
          <circle key={`b${i}`} cx={cx} cy={cy} r={r} fill="url(#gxDrip)" />
        ))}
        {DRIFT_LUMPS.map(([cx, cy, rx, ry], i) => (
          <ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} fill="url(#gxLump)" />
        ))}
        {DRIFT_SPARKS.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="0.9" className="gx-grove__spark" style={{ animationDelay: `${i * 0.9}s` }} />
        ))}
      </svg>
    </span>
  </span>
)

/** 산타 모자·눈사람이 함께 쓰는 그라데이션·털 필터 — 화면에 한 번만 깐다 */
export const XmasDefs = () => (
  <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
    <defs>
      <radialGradient id="gxHatRed" cx="35%" cy="30%" r="80%">
        <stop offset="0" stopColor="#e94a40" />
        <stop offset="0.6" stopColor="#d02a27" />
        <stop offset="1" stopColor="#a3151a" />
      </radialGradient>
      <linearGradient id="gxFur" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.6" stopColor="#f6f2ec" />
        <stop offset="1" stopColor="#ddd5ca" />
      </linearGradient>
      <radialGradient id="gxFurBall" cx="38%" cy="35%" r="70%">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.7" stopColor="#f3eee7" />
        <stop offset="1" stopColor="#d8cfc3" />
      </radialGradient>
      <radialGradient id="gxSnowBody" cx="36%" cy="30%" r="72%">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.65" stopColor="#f1f5fb" />
        <stop offset="1" stopColor="#c6d5ea" />
      </radialGradient>
      {/* 트리 발치 눈덩이 — 판 윗변 눈(nx-ledge)과 같은 색, 다크도 그 토큰을 따른다 */}
      <linearGradient id="gxDrip" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" className="nx-ledge__mid" />
        <stop offset="1" className="nx-ledge__lo" />
      </linearGradient>
      <radialGradient id="gxLump" cx="42%" cy="28%" r="75%">
        <stop offset="0" className="nx-ledge__hi" />
        <stop offset="0.6" className="nx-ledge__mid" />
        <stop offset="1" className="nx-ledge__lo" />
      </radialGradient>
      <linearGradient id="gxCarrot" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#e9692a" />
        <stop offset="1" stopColor="#ffa94d" />
      </linearGradient>
      {/* 털 — 가장자리를 잘게 흔들어 복슬복슬하게 */}
      <filter id="gxFuzz" x="-15%" y="-25%" width="130%" height="150%">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="3" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </defs>
  </svg>
)

/** 산타 모자 그림(viewBox 0 0 64 56) — 가는 고깔이 솟았다가 끝이 뒤로 축 접혀 방울이 매달린다.
 *  반들거리는 광택 대신 천 주름·그늘로 — 헬멧처럼 보이지 않게(2026-12-16 "어색" 피드백) */
export const SantaHatArt = () => (
  <>
    {/* 몸통 */}
    <path d="M8 44 C10.5 31 16 18.5 25 10 C31 4.6 39 3 45 6.4 C50.4 9.6 54 15.6 55.4 23.6 C51.6 18.6 47.6 15.8 42.6 15.4 C41.8 25 43 34.6 47.4 44 Z" fill="url(#gxHatRed)" />
    {/* 접혀 내려온 끝의 안쪽 그늘 */}
    <path d="M42.6 15.4 C47.6 15.8 51.6 18.6 55.4 23.6 C52 21.2 48 19.6 43.4 19.2 Z" fill="#5e070c" opacity="0.45" />
    <path d="M42.6 15.4 C41.8 25 43 34.6 47.4 44 L43 44 C39.6 35 38.8 25.4 39.8 16.2 Z" fill="#6e0a10" opacity="0.42" />
    {/* 천 주름 */}
    <path d="M27 12 C29 21 29.6 31 28.4 42" stroke="#9c1218" strokeWidth="1.3" fill="none" opacity="0.4" strokeLinecap="round" />
    <path d="M35 8 C38.6 11 41 13.2 42.6 15.4" stroke="#9c1218" strokeWidth="1.1" fill="none" opacity="0.45" strokeLinecap="round" />
    <path d="M13.6 38 C15.4 29 19.6 20 26 13" stroke="#f0675d" strokeWidth="1.6" fill="none" opacity="0.5" strokeLinecap="round" />
    {/* 털 띠 + 방울 */}
    <g filter="url(#gxFuzz)">
      <path d="M3.6 47 C3.6 42.4 7.4 41 13 41.3 C23 41.8 35 41.8 46 40.8 C51.8 40.3 54.6 42.2 54.6 46.6 C54.6 51.2 51.4 53 45.6 52.8 C34.6 52.3 23 52.5 12 53.2 C6.6 53.6 3.6 51.6 3.6 47 Z" fill="url(#gxFur)" />
      <circle cx="56" cy="28" r="6.2" fill="url(#gxFurBall)" />
    </g>
    <path d="M8 50.4 C20 49.4 34 49.4 50 50.2" stroke="#cbbfb0" strokeWidth="1" fill="none" opacity="0.7" strokeLinecap="round" />
    <path d="M7.4 44.6 C12 43.6 18 44 22 44.2" stroke="#fff" strokeWidth="1.2" fill="none" opacity="0.9" strokeLinecap="round" />
    <circle cx="54.4" cy="26.2" r="1.6" fill="#fff" opacity="0.9" />
  </>
)

/** 동그란 머리에 '쓰는' 산타 모자 — 원 중심 (0,0)·반지름 50 좌표계.
 *  털 띠가 원 윗면을 따라 휘어 감싸고, 그 위 원의 정수리는 고깔 속으로 들어간다. 띠 아래 원 위엔 옅은 그늘 */
export const HeadHatArt = ({ id }: { id: string }) => (
  <>
    <defs>
      <clipPath id={`${id}-head`}>
        <circle r="50" />
      </clipPath>
    </defs>
    {/* 띠 아래 머리 위 그늘 — 원 안에서만 */}
    <g clipPath={`url(#${id}-head)`}>
      <path d="M-50 -12 Q0 4 50 -12" transform="translate(0 -8)" stroke="#5a1a1a" strokeWidth="9" fill="none" opacity="0.16" strokeLinecap="round" />
    </g>
    <g transform="translate(0 -8)">
    {/* 고깔 — 정수리를 덮고 솟았다가 오른쪽으로 접혀 내려온다 */}
    <path d="M-47 -24 C-47 -58 -30 -86 -2 -91 C22 -95 42 -82 52 -60 C45 -67 35 -70 25 -68 C29 -52 35 -38 45 -24 Z" fill="url(#gxHatRed)" />
    <path d="M25 -68 C29 -52 35 -38 45 -24 L37 -24 C29.6 -38 24.4 -52 23.4 -67 Z" fill="#6e0a10" opacity="0.42" />
    <path d="M25 -68 C35 -70 45 -67 52 -60 C46 -63 38 -64.4 30 -64 Z" fill="#5e070c" opacity="0.4" />
    <path d="M-6 -88 C-2 -68 -1 -48 -3 -28" stroke="#9c1218" strokeWidth="1.8" fill="none" opacity="0.32" strokeLinecap="round" />
    <path d="M-38 -34 C-36 -56 -26 -74 -10 -84" stroke="#f0675d" strokeWidth="3" fill="none" opacity="0.42" strokeLinecap="round" />
    {/* 털 띠 — 머리 윗면 곡선을 따라 휜다 */}
    <g filter="url(#gxFuzz)">
      <path d="M-50 -26 Q0 -10 50 -26" stroke="url(#gxFur)" strokeWidth="15" fill="none" strokeLinecap="round" />
      <circle cx="55" cy="-55" r="10" fill="url(#gxFurBall)" />
    </g>
    <path d="M-44 -20 Q0 -6 44 -20" stroke="#cbbfb0" strokeWidth="1.4" fill="none" opacity="0.6" strokeLinecap="round" />
    <path d="M-44 -31 Q-26 -24 -10 -22" stroke="#fff" strokeWidth="1.8" fill="none" opacity="0.9" strokeLinecap="round" />
    <circle cx="52" cy="-59" r="2.6" fill="#fff" opacity="0.9" />
    </g>
  </>
)

/** 재생 버튼(지름 size)이 쓰는 산타 모자 — 버튼 안(position: relative)에 넣는다 */
export const HeadHat = ({ size }: { size: number }) => {
  const u = size / 100
  return (
    <span className="gx-playhat" style={{ width: 136 * u, height: 108 * u, left: -12 * u, top: -56 * u, transformOrigin: `${62 * u}px ${106 * u}px` } as CSSProperties} aria-hidden>
      <svg viewBox="-62 -106 136 108" width={136 * u} height={108 * u} overflow="visible">
        <HeadHatArt id={`gxph-${size}`} />
      </svg>
    </span>
  )
}

/** 큰 커버 윗변에 소복한 눈 — 카드 안 커버 자리(부모 기준 좌표)에 얹는다 */
export const CoverSnow = ({ x, y, size }: { x: number; y: number; size: number }) => (
  <span className="gx-coversnow" style={{ left: x, top: y, width: size }} aria-hidden>
    <SnowLedge rich radius={size > 150 ? 14 : 10} height={size > 150 ? 10 : 8} seed={size} glints={size > 150 ? 3 : 2} />
  </span>
)

/** 산타 모자 쓴 눈사람 — 별을 든 손을 흔들고, 누르면 꾸벅 인사 */
export const Snowman = ({ size = 58, intro = false }: { size?: number; intro?: boolean }) => {
  const [bow, setBow] = useState(0)
  const [waving, setWaving] = useState(false)
  const root = useRef<HTMLSpanElement>(null)
  const h = size * 1.24
  // 첫 인사 — 손을 빙글빙글 돌려 눈 마법을 모았다가, 휙 뻗는 순간 트리 별로 날려 보낸다
  useEffect(() => {
    if (!intro || reducedMotion() || introPlayed) return
    const t1 = window.setTimeout(() => {
      if (!visible(root.current)) return
      introPlayed = true
      setWaving(true)
    }, 650)
    const t2 = window.setTimeout(() => {
      const star = root.current?.querySelector('.gx-snowman__star')
      const tree = [...document.querySelectorAll('[data-gx-star-target]')].find(visible)
      if (!visible(root.current) || !star || !tree) return
      const at = () => {
        const r = star.getBoundingClientRect()
        return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null
      }
      castMagic(at, starPoint(tree), () => {
        starLit = true
        window.dispatchEvent(new Event(LIT_EVENT))
      })
    }, 650 + 250)
    const t3 = window.setTimeout(() => setWaving(false), 650 + 2000)
    return () => [t1, t2, t3].forEach((t) => window.clearTimeout(t))
  }, [intro])
  return (
    <span ref={root} key={bow} className={`gx-snowman ${bow ? 'is-bow' : ''} ${waving ? 'is-intro' : ''}`} style={{ width: size, height: h }} onClick={() => setBow((x) => x + 1)} role="presentation">
      <svg viewBox="0 0 60 74" width={size} height={h} overflow="visible">
        {/* 왼팔(아래로) */}
        <path d="M19 40 L7 46 M10.5 44.4 L8 41 M9.5 45 L6 47.5" stroke="#6b4428" strokeWidth="1.7" strokeLinecap="round" fill="none" />
        {/* 몸 — 아래·가운데 */}
        <circle cx="30" cy="56" r="14.5" fill="url(#gxSnowBody)" />
        <path d="M19 62 C23 68 37 69 42 61" stroke="#b9cbe3" strokeWidth="1.4" fill="none" opacity="0.7" strokeLinecap="round" />
        <circle cx="30" cy="39" r="11" fill="url(#gxSnowBody)" />
        <path d="M22 44 C25 48 35 48 38 43" stroke="#b9cbe3" strokeWidth="1.2" fill="none" opacity="0.6" strokeLinecap="round" />
        {/* 석탄 단추 */}
        {[39.5, 45, 53.5].map((y) => (
          <g key={y}>
            <circle cx="30" cy={y} r="1.5" fill="#2e3440" />
            <circle cx="29.5" cy={y - 0.5} r="0.45" fill="#8892a6" />
          </g>
        ))}
        {/* 오른팔 — 별을 들고 흔든다 */}
        <g className="gx-snowman__arm-r">
          <path d="M40 37 L50 28 M47 30.5 L50.5 32 M48.5 29.4 L48 26" stroke="#6b4428" strokeWidth="1.7" strokeLinecap="round" fill="none" />
          <g transform="translate(51.5 24.5)">
            <g className="gx-snowman__star">
              <circle r="5.5" fill="#ffd66b" opacity="0.35" />
              <path d="M0 -4.6 L1.25 -1.5 L4.4 -1.4 L1.9 0.6 L2.8 3.8 L0 2 L-2.8 3.8 L-1.9 0.6 L-4.4 -1.4 L-1.25 -1.5 Z" fill="#f7c948" stroke="#fff3c4" strokeWidth="0.5" strokeLinejoin="round" />
            </g>
          </g>
        </g>
        {/* 머리 */}
        <g className="gx-snowman__head">
          <circle cx="30" cy="21.5" r="9.5" fill="url(#gxSnowBody)" />
          {/* 눈썹·눈 */}
          <path d="M25 16.6 Q26.4 15.6 27.8 16.4 M32.2 16.4 Q33.6 15.6 35 16.6" stroke="#4c566a" strokeWidth="0.7" fill="none" strokeLinecap="round" />
          <ellipse cx="26.6" cy="19.4" rx="1.3" ry="1.6" fill="#2b2f3a" />
          <ellipse cx="33.4" cy="19.4" rx="1.3" ry="1.6" fill="#2b2f3a" />
          <circle cx="27" cy="18.8" r="0.5" fill="#fff" />
          <circle cx="33.8" cy="18.8" r="0.5" fill="#fff" />
          <ellipse cx="24.4" cy="23.6" rx="2.1" ry="1.3" fill="#ff98a4" opacity="0.65" />
          <ellipse cx="35.6" cy="23.6" rx="2.1" ry="1.3" fill="#ff98a4" opacity="0.65" />
          {/* 당근 코 */}
          <path d="M30 21 C33 21 37 21.8 39.6 22.7 C37 23.4 33 23.9 30 24 Z" fill="url(#gxCarrot)" />
          <path d="M33 21.4 L33.4 23.7 M35.6 21.9 L35.8 23.4" stroke="#c4521d" strokeWidth="0.45" />
          {/* 석탄 미소 */}
          {[[26.4, 26.2], [28.1, 27.2], [30, 27.6], [31.9, 27.2], [33.6, 26.2]].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="0.62" fill="#2b2f3a" />
          ))}
          {/* 산타 모자 — 커버 모자와 같은 그림 */}
          <svg x="17.5" y="-4" width="29" height="25.4" viewBox="0 0 64 56" overflow="visible" transform="rotate(-8 30 12)">
            <SantaHatArt />
          </svg>
        </g>
        {/* 목도리 — 줄무늬·매듭·술 */}
        <path d="M20.6 29.4 Q30 34 39.4 29.4 L39 33 Q30 37.6 21 33 Z" fill="#2f8f5b" />
        {[24, 28, 32, 36].map((x) => (
          <path key={x} d={`M${x} ${x < 30 ? 30.6 + (30 - x) * 0.1 : 30.6 + (x - 30) * 0.1} l0.4 3.6`} stroke="#fff" strokeWidth="1" opacity="0.85" />
        ))}
        <path d="M34 32.6 L37.4 43.4 L33.4 44 L31.4 33.6 Z" fill="#2f8f5b" />
        <path d="M33.2 37 L36 36.6 M33.9 40 L36.8 39.6" stroke="#fff" strokeWidth="0.9" opacity="0.85" />
        <path d="M33.6 44 l-0.3 2 M35 43.8 l-0.1 2.1 M36.4 43.6 l0.1 2" stroke="#2f8f5b" strokeWidth="0.8" strokeLinecap="round" />
        <circle cx="33.4" cy="32.6" r="1.8" fill="#267a4c" />
      </svg>
    </span>
  )
}

// ── /groups 에 꽂는 묶음 ──────────────────────────────
/** 머리말 위 가지·금종·전구 줄(+ 모자·눈사람 그라데이션 정의) — 머리말(position: relative) 맨 앞에 */
export const GroupsXmasHeader = () => {
  useEffect(
    () => () => {
      cancelMagic?.()
      introPlayed = false
      starLit = false
    },
    [],
  )
  return (
    <>
      <XmasDefs />
      <NewsXmasLights />
    </>
  )
}

/** PC 방 목록 판 — 윗변 눈 + 눈사람. 판을 감싼(position 있는) 틀 안에 */
export const GroupsXmasLibrary = () => (
  <>
    <SnowLedge rich radius={24} height={10} seed={21} glints={3} />
    <span className="gx-snowman-seat">
      <Snowman size={66} intro />
    </span>
  </>
)

/** 무대(PC) / 펼친 카드(모바일) 바깥 — 윗변 눈 + 트리 숲 + 큰 커버 윗변 눈 */
export const GroupsXmasStageOuter = ({ mobile = false }: { mobile?: boolean }) =>
  mobile ? (
    <>
      <SnowLedge rich radius={22} height={11} seed={5} glints={3} />
      <span className="gx-tree-seat is-m">
        <TreeGrove scale={0.66} intro />
      </span>
      <CoverSnow x={14} y={14} size={124} />
    </>
  ) : (
    <>
      <SnowLedge rich radius={26} height={14} seed={11} glints={5} />
      <span className="gx-tree-seat">
        <TreeGrove intro />
      </span>
      <CoverSnow x={30} y={26} size={208} />
    </>
  )

/** 카드 판 안 맨 뒤 — 내리는 눈 */
export const GroupsXmasCardBack = ({ amount }: { amount: number }) => (
  <span className="gx-back">
    <CardSnow amount={amount} afterStar />
  </span>
)

/** 모바일 작은 카드 바깥 — 윗변 눈(+ 첫 카드엔 눈사람) */
export const GroupsXmasCompactOuter = ({ seed, snowman }: { seed: number; snowman?: boolean }) => (
  <>
    <SnowLedge rich radius={22} height={8} seed={seed} glints={1} />
    {snowman && (
      <span className="gx-snowman-seat is-m">
        <Snowman size={50} intro />
      </span>
    )}
  </>
)
