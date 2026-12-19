// /groups 성탄 첫 인사의 눈 마법 — 화면 전체 fixed 캔버스 한 장에 그리는 반짝이.
type Pt = { x: number; y: number }
/** at: 지금 화면 좌표(손끝 별·트리 별), anchor: 움직임 애니메이션이 없는 틀의 자리 — 스크롤로 밀린 양만 재는 기준 */
export type MagicEnd = { at: () => Pt | null; anchor: () => Pt | null }
type Mote = { w: number; x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; flake: boolean; rot: number; vr: number }
const MOTE_COLORS = ['#ffffff', '#ffffff', '#dff4ff', '#a8dcff', '#7cc4ff', '#ffe6a0']
const rand = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]

/** 눈 마법 — 손끝에 반짝이가 소용돌이로 모였다가(gather), 두 갈래 리본으로 꼬이며 날아가(flight),
 *  별 둘레를 빙 돌아 빨려 들고(converge) 눈 결정이 터지며 별이 켜진다. 화면 전체 fixed 캔버스 한 장 */
// 날아가는 중인 마법을 거두는 손잡이 — 캔버스가 body 에 붙은 fixed 라, 화면을 떠나도 그대로 두면
// 다음 화면 위에서 마저 날아가 터진다. /groups 를 떠날 때(GroupsXmasHeader 언마운트) 불러 지운다
let cancelMagic: (() => void) | null = null
// 캔버스는 fixed 인데 눈사람·트리는 문서와 함께 스크롤된다(PC 는 눈사람만 sticky 로 제자리) — 날아가는 동안
// 스크롤하면 도착점이 트리와 어긋났다(2026-12-19). 프레임마다 두 끝의 자리를 다시 재고, 이미 떠 있는 반짝이도
// 태어난 쪽(w: 0 눈사람 ~ 1 트리)이 밀린 만큼 같이 옮긴다
export const castMagic = (src: MagicEnd, dst: MagicEnd, onArrive: () => void) => {
  cancelMagic?.()
  const to0 = dst.at()
  if (!to0) {
    onArrive()
    return
  }
  let to: Pt = to0
  const getFrom = src.at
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
    motes.push({ w: spawnW, x, y, vx, vy, life: 0, max, size: flake ? size + 2.2 : size, color: pick(MOTE_COLORS), flake, rot: rand(0, Math.PI), vr: rand(-0.008, 0.008) })

  let spawnW = 0
  let fromAnchor = src.anchor()
  let toAnchor = dst.anchor()
  const shift = (prev: Pt | null, next: Pt | null): Pt => (prev && next ? { x: next.x - prev.x, y: next.y - prev.y } : { x: 0, y: 0 })
  const arc = () => ({ x: (launch.x + to.x) / 2, y: Math.min(launch.y, to.y) - Math.min(46, Math.max(24, Math.abs(to.x - launch.x) * 0.05)) })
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

  // 반짝이마다 shadowBlur 를 걸면 전체 화면 캔버스에서 프레임마다 수백 번 흐림을 계산한다(저사양에서 끊김).
  // 색·크기(0.25px 단위)별로 빛무리까지 한 번만 그려 둔 도장을 만들어 찍는다 — 보이는 모양은 그대로.
  const shadowColor = dark ? 'rgba(160,215,255,0.9)' : 'rgba(70,150,235,0.85)'
  const stamps = new Map<string, HTMLCanvasElement>()
  const stamp = (flake: boolean, color: string, size: number) => {
    const q = Math.max(1, Math.round(size * 4))
    const key = (flake ? 'f' : 'd') + color + q
    let cv2 = stamps.get(key)
    if (cv2) return cv2
    const r = (q / 4) * dpr
    const blur = flake ? 4 : 6
    const half = Math.ceil(r + blur * 2 + 2)
    cv2 = document.createElement('canvas')
    cv2.width = cv2.height = half * 2
    const c = cv2.getContext('2d')
    if (c) {
      c.translate(half, half)
      c.shadowColor = shadowColor
      c.shadowBlur = blur
      if (flake) {
        c.strokeStyle = color
        c.lineWidth = dpr
        c.beginPath()
        for (let k = 0; k < 3; k++) {
          const ang = (k * Math.PI) / 3
          c.moveTo(Math.cos(ang) * -r, Math.sin(ang) * -r)
          c.lineTo(Math.cos(ang) * r, Math.sin(ang) * r)
        }
        c.stroke()
      } else {
        c.fillStyle = color
        c.beginPath()
        c.arc(0, 0, r, 0, Math.PI * 2)
        c.fill()
      }
    }
    stamps.set(key, cv2)
    return cv2
  }
  /** 도장을 (x, y) 가운데에 찍는다 — 캔버스는 dpr 배율이라 도장 크기를 dpr 로 나눠 화소가 1:1 로 맞게 */
  const put = (s: HTMLCanvasElement, x: number, y: number) => {
    const w = s.width / dpr
    ctx.drawImage(s, x - w / 2, y - w / 2, w, w)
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

    // 스크롤로 밀린 만큼 — 두 끝과 떠 있는 반짝이를 같이 옮긴다
    const fa = src.anchor()
    const ta = dst.anchor()
    const dF = shift(fromAnchor, fa)
    const dT = shift(toAnchor, ta)
    fromAnchor = fa ?? fromAnchor
    toAnchor = ta ?? toAnchor
    to = dst.at() ?? { x: to.x + dT.x, y: to.y + dT.y }
    if (dF.x || dF.y || dT.x || dT.y) {
      from = { x: from.x + dF.x, y: from.y + dF.y }
      launch = { x: launch.x + dF.x, y: launch.y + dF.y }
      for (const m of motes) {
        m.x += dF.x * (1 - m.w) + dT.x * m.w
        m.y += dF.y * (1 - m.w) + dT.y * m.w
      }
    }

    if (t < GATHER) {
      spawnW = 0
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
      ctrl = arc()
    } else if (t < GATHER + FLIGHT) {
      // 두 갈래 리본 — 길을 따라 서로 꼬이며 날고, 지난 자리에 반짝이가 눈처럼 흩날린다
      const p = ease((t - GATHER) / FLIGHT)
      spawnW = p
      ctrl = arc()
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
      spawnW = 1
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
      ctx.globalAlpha = Math.max(0, a)
      if (m.flake) {
        ctx.save()
        ctx.translate(m.x, m.y)
        ctx.rotate(m.rot)
        put(stamp(true, m.color, m.size), 0, 0)
        ctx.restore()
      } else put(stamp(false, m.color, m.size * (1 - k * 0.4)), m.x, m.y)
    }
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

/** 날아가는 중인 마법을 거둔다 — /groups 를 떠날 때 */
export const stopMagic = () => cancelMagic?.()
