// /#/dev/news-xmas 2차 머리말 시안(E1~E4, 2026-12-11) — 지금 확정된 A4(전구 줄·트리·눈) 위에
// 머리말 띠(NEWS·교회소식·부제 자리)에만 성탄 느낌을 더 얹는다. 탭·소식 카드는 건드리지 않는다.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { mulberry32 } from '../../utils/random'
import { ensureFontFamily } from '../../utils/deferredFonts'
import './newsXmasHeaderSian.css'

// ── E1 참 빛 말씀 한 줄 ──────────────────────────────
// 교회 이름(참빛)이 나온 요 1:9 가 곧 성탄 말씀 — 부제 아래 한 줄, 등불 하나가 글자를 차례로 지나가며 켠다.
const VERSE = '참 빛 곧 세상에 와서 각 사람에게 비추는 빛이 있었나니'
export const E1VerseLine = () => {
  useEffect(() => { void ensureFontFamily('gowunBatang') }, [])
  const chars = [...VERSE]
  const step = 0.075
  const cycle = chars.length * step + 6
  return (
    <p className="ex-verse" aria-label={`${VERSE} 요한복음 1장 9절`}>
      <span className="ex-verse__lamp" aria-hidden>
        <svg width="14" height="14" viewBox="-50 -50 100 100"><path d="M0 -46 C3 -12 12 -3 46 0 C12 3 3 12 0 46 C-3 12 -12 3 -46 0 C-12 -3 -3 -12 0 -46 Z" fill="currentColor" /></svg>
      </span>
      <span className="ex-verse__text" aria-hidden>
        {chars.map((c, i) => (
          <span
            key={i}
            className={`ex-verse__ch ${i < 3 ? 'is-key' : ''}`}
            style={{ animationDelay: `${0.6 + i * step}s, ${0.6 + i * step}s`, animationDuration: `1.1s, ${cycle}s` }}
          >
            {c === ' ' ? ' ' : c}
          </span>
        ))}
      </span>
      <span className="ex-verse__ref" aria-hidden>요 1:9</span>
    </p>
  )
}

// (E2 전나무 가지 + 금종은 2026-12-11 확정 → pages/News/christmas/NewsChristmas.tsx 로 옮김)

// ── E3 별똥별이 트리 별을 켠다 ──────────────────────
// 머리말 하늘에 작은 별 몇 개가 깜빡이고, 10초마다 별똥별 하나가 비스듬히 흘러 트리 꼭대기 별에 닿아 환하게 번진다.
export const E3StarSky = ({ column }: { column: HTMLElement }) => {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [shot, setShot] = useState<{ k: number; x0: number; y0: number; x1: number; y1: number } | null>(null)
  useLayoutEffect(() => {
    const header = column.querySelector('header')
    const seg = column.querySelector<HTMLElement>('.news-seg-wrap')
    if (!header || !seg) return
    const calc = () => setSize({ w: column.clientWidth, h: header.offsetHeight + seg.offsetHeight })
    calc()
    const ro = new ResizeObserver(calc)
    ro.observe(header)
    ro.observe(column)
    return () => ro.disconnect()
  }, [column])

  const stars = useMemo(() => {
    const r = mulberry32(5)
    return Array.from({ length: 16 }, () => ({ x: 0.28 + r() * 0.55, y: 0.18 + r() * 0.5, s: 6 + r() * 7, d: r() * 5, big: r() < 0.3 }))
  }, [])

  useEffect(() => {
    if (!size.w || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let k = 0
    const fire = () => {
      const ov = box.current
      if (!ov) return
      const star = [...column.querySelectorAll<HTMLElement>('.nx-tree__star')].find(el => el.offsetParent)
      if (!star) return
      const o = ov.getBoundingClientRect()
      const s = star.getBoundingClientRect()
      const sx = ov.offsetWidth / o.width
      const x1 = (s.left + s.width / 2 - o.left) * sx
      const y1 = (s.top + s.height / 2 - o.top) * sx
      setShot({ k: ++k, x0: x1 - Math.min(420, ov.offsetWidth * 0.5), y0: -30, x1, y1 })
    }
    const t0 = setTimeout(fire, 1600)
    const iv = setInterval(fire, 10000)
    return () => { clearTimeout(t0); clearInterval(iv) }
  }, [size.w, column])

  const angle = shot ? (Math.atan2(shot.y1 - shot.y0, shot.x1 - shot.x0) * 180) / Math.PI : 0
  return (
    <div ref={box} className="ex-sky" style={{ height: size.h }} aria-hidden>
      {stars.map((st, i) => (
        <span key={i} className={`ex-sky__star ${st.big ? 'is-big' : ''}`} style={{ left: `${st.x * 100}%`, top: `${st.y * 100}%`, width: st.s, height: st.s, animationDelay: `${st.d}s` }}>
          <svg viewBox="-50 -50 100 100"><path d="M0 -48 C3 -12 12 -3 48 0 C12 3 3 12 0 48 C-3 12 -12 3 -48 0 C-12 -3 -3 -12 0 -48 Z" fill="currentColor" /></svg>
        </span>
      ))}
      {shot && (
        <span key={shot.k}>
          <span
            className="ex-meteor"
            style={{
              left: shot.x0, top: shot.y0, transform: `rotate(${angle}deg)`,
              ['--mx' as string]: `${shot.x1 - shot.x0}px`, ['--my' as string]: `${shot.y1 - shot.y0}px`, ['--ang' as string]: `${angle}deg`,
            }}
          >
            <span className="ex-meteor__tail" /><span className="ex-meteor__head" />
          </span>
          <span className="ex-flare" style={{ left: shot.x1, top: shot.y1 }}>
            <span className="ex-flare__ring" />
            {Array.from({ length: 6 }, (_, i) => {
              const a = (i / 6) * Math.PI * 2 + 0.4
              return <span key={i} className="ex-flare__dot" style={{ ['--dx' as string]: `${Math.cos(a) * 26}px`, ['--dy' as string]: `${Math.sin(a) * 26}px` }} />
            })}
          </span>
        </span>
      )}
    </div>
  )
}

// ── E4 손글씨 성탄 인사 ─────────────────────────────
// 제목 옆에 펜으로 쓰듯 '기쁜 성탄, ○밤 남았어요' — 쓰고 나면 밑줄 한 획, 끝에 작은 별 하나.
export const E4Greeting = ({ day }: { day: number }) => {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let alive = true
    void ensureFontFamily('nanumPen').then(() => document.fonts.load('28px "Nanum Pen Script"', '기쁜성탄밤남았어요')).finally(() => alive && setReady(true))
    return () => { alive = false }
  }, [])
  const left = Math.max(0, 25 - day)
  return (
    <span className={`ex-greet ${ready ? 'is-ready' : ''}`} aria-label={left > 0 ? `기쁜 성탄, ${left}밤 남았어요` : '기쁜 성탄!'}>
      <span className="ex-greet__ink" aria-hidden>
        {left > 0 ? <>기쁜 성탄, <em>{left}</em>밤 남았어요</> : <>기쁜 성탄!</>}
      </span>
      <svg className="ex-greet__swash" viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden>
        <path d="M4 9 C40 4 90 12 140 7 C165 5 182 6 196 4" pathLength="1" />
      </svg>
      <span className="ex-greet__star" aria-hidden>
        <svg width="14" height="14" viewBox="-50 -50 100 100"><path d="M0 -46 C3 -12 12 -3 46 0 C12 3 3 12 0 46 C-3 12 -12 3 -46 0 C-12 -3 -3 -12 0 -46 Z" fill="currentColor" /></svg>
      </span>
    </span>
  )
}
