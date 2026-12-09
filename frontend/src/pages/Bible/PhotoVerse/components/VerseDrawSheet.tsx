import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { getNaturalSeason } from '../../../../utils/naturalSeason'
import { DrawSeasonFall, DrawSeasonScene } from './DrawSeasonArt'
import { DRAW_CARD_COUNT, drawVerse, saveDrawn } from '../verseDraw'
import type { DrawPeriod, DrawnVerse } from '../verseDraw'
import type { PhotoVerseTexts } from '../texts'
import { prefersReducedMotion } from '../../../../utils/prefersReducedMotion'
import '../styles/draw.css'

interface VerseDrawSheetProps {
  t: PhotoVerseTexts
  period: DrawPeriod
  /** 이 기간에 이미 뽑은 말씀 — 있으면 고르는 단계 없이 그 카드를 다시 보여준다 */
  drawn: DrawnVerse | null
  onDrawn: (d: DrawnVerse) => void
  onMake: (d: DrawnVerse) => void
  onClose: () => void
}

/** 섞고 펼치는 시간 — draw.css 의 pv-draw-deal 길이 + 마지막 장 지연과 맞춘다 */
const SHUFFLE_MS = 1750
/** 고른 카드가 뽑혀 올라오는 시간 — 말씀이 먼저 와 있어도 이만큼은 뜸을 들인다 */
const LIFT_MS = 720
/** 부채 한 칸의 각도 — draw.css 의 --pvd-step 과 같은 값 */
const STEP_DEG = 8
/** 뽑혀 올라온 카드의 배율 — draw.css .pv-draw__back--picked 의 scale 과 같은 값 */
const PICKED_SCALE = 1.06

// 손으로 펼친 카드는 자로 잰 듯 고르지 않다 — 장마다 조금씩 틀어지고 들쭉날쭉하다 (각도 deg · 높이 px)
const JITTER: [number, number][] = [
  [-1.1, 2],
  [0.7, -1],
  [-0.4, 3],
  [0.9, 0],
  [-0.8, -2],
  [1.2, 2],
  [-0.5, -1],
]

/** 카드 뒷면 — 남색 지류에 금박으로 누른 빛살과 십자가(참 빛). 고르는 카드와 뒤집히는 카드가 같은 그림을 쓴다 */
const CardBack = () => (
  <svg className="pv-draw__back-art" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="pvd-navy" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#27489c" />
        <stop offset="0.55" stopColor="#172e6e" />
        <stop offset="1" stopColor="#0f2052" />
      </linearGradient>
      <linearGradient id="pvd-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#f6e3a6" />
        <stop offset="0.45" stopColor="#d2aa55" />
        <stop offset="0.7" stopColor="#f3dc9a" />
        <stop offset="1" stopColor="#b98f3e" />
      </linearGradient>
      <pattern id="pvd-lattice" width="8" height="8" patternUnits="userSpaceOnUse">
        <path d="M4 0 8 4 4 8 0 4Z" fill="none" stroke="url(#pvd-gold)" strokeWidth="0.3" opacity="0.34" />
        <circle cx="4" cy="4" r="0.45" fill="#e6c877" opacity="0.4" />
      </pattern>
    </defs>
    <rect width="100" height="140" fill="url(#pvd-navy)" />
    <rect x="8" y="8" width="84" height="124" rx="2.5" fill="url(#pvd-lattice)" />
    <g fill="none" stroke="url(#pvd-gold)">
      <rect x="4.5" y="4.5" width="91" height="131" rx="4" strokeWidth="0.8" />
      <rect x="7" y="7" width="86" height="126" rx="3" strokeWidth="0.35" />
    </g>
    {/* 네 귀의 작은 별 */}
    {[
      [13, 13],
      [87, 13],
      [13, 127],
      [87, 127],
    ].map(([x, y]) => (
      <path
        key={`${x}-${y}`}
        d={`M${x} ${y - 2.6}c.3 1.6 1 2.3 2.6 2.6-1.6.3-2.3 1-2.6 2.6-.3-1.6-1-2.3-2.6-2.6 1.6-.3 2.3-1 2.6-2.6Z`}
        fill="url(#pvd-gold)"
      />
    ))}
    {/* 한가운데 — 빛살에 둘러싸인 십자가 */}
    <circle cx="50" cy="70" r="24" fill="#142968" />
    <g stroke="url(#pvd-gold)" fill="none">
      <circle cx="50" cy="70" r="24" strokeWidth="0.7" />
      <circle cx="50" cy="70" r="21.6" strokeWidth="0.3" />
      <g strokeWidth="0.5" strokeLinecap="round">
        {Array.from({ length: 24 }, (_, k) => {
          const a = (k * Math.PI) / 12
          const r1 = 12.5
          const r2 = k % 2 === 0 ? 19.5 : 16.5
          return (
            <line
              key={k}
              x1={50 + Math.sin(a) * r1}
              y1={70 - Math.cos(a) * r1}
              x2={50 + Math.sin(a) * r2}
              y2={70 - Math.cos(a) * r2}
            />
          )
        })}
      </g>
      <path d="M50 61.5v17M44.6 66.6h10.8" strokeWidth="1.7" strokeLinecap="round" />
    </g>
    <path d="M50 37.5 52 40.5 50 43.5 48 40.5Z M50 96.5 52 99.5 50 102.5 48 99.5Z" fill="url(#pvd-gold)" />
  </svg>
)

/** 본문 크기를 잰 기준 카드 폭(px) — 화면이 낮아 카드가 줄면 글자도 같은 비율로 준다 (draw.css --pvd-cw) */
const CARD_BASE_W = 264

/** 글자 수에 맞춘 본문 크기(기준 폭에서의 px) — 긴 말씀도 카드 한 장 안에 담긴다 */
const faceFontSize = (text: string): number => {
  const n = text.replace(/\s/g, '').length
  if (n <= 30) return 19
  if (n <= 50) return 16.5
  if (n <= 72) return 14.5
  return 12.8
}

// 종이 스치는 소리 — 짧은 잡음 한 줄을 띠 필터로 훑는다. 파일 없이 즉석 합성, 실패해도 조용히 넘어간다
let audioCtx: AudioContext | null = null
const paperSound = (kind: 'slide' | 'flip') => {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    audioCtx ??= new AC()
    const ctx = audioCtx
    if (ctx.state === 'suspended') void ctx.resume()
    const dur = kind === 'flip' ? 0.2 : 0.14
    const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource()
    src.buffer = buf
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.Q.value = 0.9
    const now = ctx.currentTime
    band.frequency.setValueAtTime(kind === 'flip' ? 1400 : 2600, now)
    band.frequency.exponentialRampToValueAtTime(kind === 'flip' ? 4200 : 1500, now + dur)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(kind === 'flip' ? 0.09 : 0.06, now + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur)
    src.connect(band).connect(gain).connect(ctx.destination)
    src.start(now)
  } catch {
    /* 소리는 덤이다 */
  }
}

/** 말씀 뽑기 — 섞어 펼친 카드 일곱 장 가운데 한 장을 뽑으면, 그 카드가 날아와 뒤집히며 말씀이 나온다 */
const VerseDrawSheet = ({ t, period, drawn, onDrawn, onMake, onClose }: VerseDrawSheetProps) => {
  const qc = useQueryClient()
  // 이미 뽑은 말씀으로 열렸으면 섞고 뒤집는 연출 없이 앞면부터
  const [revisit] = useState(!!drawn)
  const [ready, setReady] = useState(false)
  const [picked, setPicked] = useState<number | null>(null)
  const [result, setResult] = useState<DrawnVerse | null>(drawn)
  /** 카드 앞면의 계절 — 언덕 위 예배당이 지금 계절의 옷을 입는다 */
  const [season] = useState(() => getNaturalSeason(new Date()))
  // 고르는 동안 미리 읽어 둔다 — 어느 장을 골라도 나올 말씀은 같은 확률이다
  const pendingRef = useRef<Promise<DrawnVerse> | null>(null)
  const aliveRef = useRef(true)
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([])
  /** 뽑힌 카드가 있던 자리 — 뒤집히는 카드가 여기서 날아온다 */
  const fromRef = useRef<{ cx: number; cy: number; w: number; rot: number } | null>(null)
  const tiltRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    aliveRef.current = true
    if (!drawn && !pendingRef.current) pendingRef.current = drawVerse(qc, period)
    return () => {
      aliveRef.current = false
    }
  }, [drawn, qc, period])

  // 섞는 동안에는 고를 수 없다
  const dealing = !result
  useEffect(() => {
    if (!dealing) return
    const reduce = prefersReducedMotion()
    const id = window.setTimeout(() => setReady(true), reduce ? 0 : SHUFFLE_MS)
    return () => window.clearTimeout(id)
  }, [dealing])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const mid = (DRAW_CARD_COUNT - 1) / 2

  const pick = async (i: number) => {
    if (!ready || picked != null || result) return
    setPicked(i)
    paperSound('slide')
    navigator.vibrate?.(10)
    const pending = pendingRef.current ?? drawVerse(qc, period)
    const [d] = await Promise.all([pending, new Promise((r) => setTimeout(r, LIFT_MS))])
    // 닫았더라도 뽑은 것은 뽑은 것 — 다시 열면 그 말씀이 기다린다
    saveDrawn(d)
    onDrawn(d)
    if (!aliveRef.current) return
    const el = cardRefs.current[i]
    if (el) {
      const r = el.getBoundingClientRect()
      fromRef.current = {
        cx: r.left + r.width / 2,
        cy: r.top + r.height / 2,
        w: el.offsetWidth * PICKED_SCALE,
        rot: (i - mid) * STEP_DEG + JITTER[i % JITTER.length][0],
      }
    }
    paperSound('flip')
    navigator.vibrate?.([14, 40, 18])
    setResult(d)
  }

  // 뒤집히는 카드가 붙는 순간(그리기 전) — 뽑힌 카드가 있던 자리·기울기·크기에서 출발하게 한다.
  // 연출을 잠깐 꺼서 제자리를 잰다(안 그러면 시작 변형이 섞인다). 화면 좌표끼리 뺀 값이라
  // PC 글씨 확대(zoom) 안에서는 그 배율만큼 되돌려야 translate 가 맞는다
  const placeStage = useCallback((el: HTMLDivElement | null) => {
    const from = fromRef.current
    if (!el || !from || el.dataset.fly) return
    el.style.animation = 'none'
    const r = el.getBoundingClientRect()
    el.style.animation = ''
    const zoom = el.offsetWidth ? r.width / el.offsetWidth : 1
    el.style.setProperty('--pvd-fx', `${(from.cx - (r.left + r.width / 2)) / zoom}px`)
    el.style.setProperty('--pvd-fy', `${(from.cy - (r.top + r.height / 2)) / zoom}px`)
    el.style.setProperty('--pvd-fr', `${from.rot}deg`)
    el.style.setProperty('--pvd-fs', `${from.w / el.offsetWidth}`)
    el.dataset.fly = '1'
  }, [])

  // 손끝(마우스)을 따라 카드가 기울고 빛이 미끄러진다 — 다시 그리지 않고 변수만 바꾼다
  const onTilt = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = tiltRef.current
    if (!el) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))
    el.style.setProperty('--pvd-ry', `${(x - 0.5) * 22}deg`)
    el.style.setProperty('--pvd-rx', `${(0.5 - y) * 16}deg`)
    el.style.setProperty('--pvd-gx', `${x * 100}%`)
    el.style.setProperty('--pvd-gy', `${y * 100}%`)
    el.dataset.tilting = '1'
  }
  const endTilt = () => {
    const el = tiltRef.current
    if (!el) return
    el.style.setProperty('--pvd-ry', '0deg')
    el.style.setProperty('--pvd-rx', '0deg')
    delete el.dataset.tilting
  }

  const isYear = period.mode === 'year'
  const eyebrow = isYear ? t.drawYearTitle : t.drawTitle

  return (
    <div
      className="pv-draw"
      role="dialog"
      aria-modal="true"
      aria-label={eyebrow}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <button type="button" className="pv-draw__close" aria-label={t.drawClose} onClick={onClose}>
        <span className="material-icons-round">close</span>
      </button>

      <p className="pv-draw__eyebrow">{eyebrow}</p>
      <h3 className="pv-draw__title" aria-live="polite">
        {result
          ? isYear && period.year
            ? t.drawDoneYearTitle(period.year)
            : t.drawDoneTitle
          : picked != null
            ? t.drawOpening
            : ready
              ? t.drawPick
              : t.drawShuffling}
      </h3>

      {!result && (
        <div className={`pv-draw__fan${picked != null ? ' pv-draw__fan--picked' : ''}${ready ? ' pv-draw__fan--ready' : ''}`}>
          {Array.from({ length: DRAW_CARD_COUNT }, (_, i) => (
            <button
              key={i}
              ref={(el) => {
                cardRefs.current[i] = el
              }}
              type="button"
              className={`pv-draw__back${picked === i ? ' pv-draw__back--picked' : ''}`}
              style={
                {
                  '--i': i - mid,
                  '--n': i,
                  '--side': i % 2 === 0 ? -1 : 1,
                  '--jr': `${JITTER[i % JITTER.length][0]}deg`,
                  '--jy': `${JITTER[i % JITTER.length][1]}px`,
                } as CSSProperties
              }
              aria-label={t.drawCardLabel(i + 1)}
              disabled={!ready || picked != null}
              onClick={() => void pick(i)}
            >
              <CardBack />
            </button>
          ))}
        </div>
      )}

      {result && (
        <>
          <div
            ref={placeStage}
            className={`pv-draw__stage${revisit ? ' pv-draw__stage--still' : ''}`}
            onPointerMove={onTilt}
            onPointerLeave={endTilt}
            onPointerUp={endTilt}
            onPointerCancel={endTilt}
          >
            <div className="pv-draw__tilt" ref={tiltRef}>
              <div className="pv-draw__flip">
                <div className="pv-draw__face pv-draw__face--back">
                  <CardBack />
                </div>
                {/* 앞면 — 아이보리 지류에 계절 풍경(언덕 위 예배당)을 인화하고 말씀을 얹은 말씀 카드 */}
                <div className="pv-draw__face pv-draw__face--front">
                  <div className={`pv-draw__print pv-draw__print--${season}`}>
                    <DrawSeasonScene season={season} />
                    <DrawSeasonFall season={season} />
                    <span className="pv-draw__face-label">
                      {t.drawSeason[season]} · {isYear && period.year ? t.drawFaceYear(period.year) : t.drawFaceDay}
                    </span>
                    <p
                      className="pv-draw__verse"
                      style={{ '--pvd-ts': faceFontSize(result.verse.text) / CARD_BASE_W } as CSSProperties}
                    >
                      {result.verse.text}
                    </p>
                    <span className="pv-draw__ref">{result.verse.refLabel}</span>
                  </div>
                  <span className="pv-draw__glare" aria-hidden="true" />
                </div>
              </div>
            </div>
          </div>
          <div className={`pv-draw__actions${revisit ? ' pv-draw__actions--still' : ''}`}>
            <button type="button" className="pv-draw__make" onClick={() => onMake(result)}>
              {t.drawMake}
            </button>
            <p className="pv-draw__note">{isYear ? t.drawOnceYear : t.drawOnceDay}</p>
          </div>
        </>
      )}
    </div>
  )
}

export default VerseDrawSheet
