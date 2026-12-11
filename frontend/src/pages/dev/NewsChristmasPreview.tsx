import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'react-router-dom'
import { useTheme } from '../../contexts/ThemeContext'
import News from '../News/News'
import LetterSeasonFx from '../Ministry/LetterSeasonFx'
import { SnowLedge, StringLights, TreeImg, TreeScene } from './xmasArt'
import './newsChristmasPreview.css'
import { E1VerseLine, E3StarSky, E4Greeting } from './newsXmasHeaderSian'

/**
 * /#/dev/news-xmas — /news 겨울(대림절·성탄) 이벤트 감성 시안.
 * 실제 /news 화면(운영 데이터)을 그대로 띄우고, 그 위에 성탄 레이어만 얹는다 — 틀·정보 배치는 지금 그대로.
 *   2차 머리말 시안(2026-12-11): ?v=e1 참 빛 말씀 | e3 별똥별→트리 별 | e4 손글씨 인사 (e2 전나무 가지+금종은 확정·적용) — 지금 장식(A4) 위에 머리말 띠만 더한다
 *   ?v=now | a 첫눈 오는 소식 | b 참빛교회의 성탄 밤 | c 대림 촛불 네 개 | d 별을 따라 25밤
 *   &day=1~25 (12월 며칠로 볼지) · &embed=1 (모바일 폭 iframe 안, 조작 막대 숨김)
 */

type VKey = 'now' | 'e1' | 'e3' | 'e4' | 'a4' | 'a1' | 'a2' | 'a3' | 'a' | 'b' | 'c' | 'd'
const VARIANTS: { key: VKey; label: string; note: string; old?: true }[] = [
  { key: 'now', label: '지금', note: '현재 /news 화면 그대로입니다(12-11 E2 전나무 가지 + 금종 적용).' },
  {
    key: 'e1',
    label: 'E1 참 빛 말씀 한 줄',
    note: '우리 교회 이름이 나온 요 1:9 가 곧 성탄 말씀이라, 부제 아래 고운 바탕체로 한 줄 놓았습니다. 처음엔 글자가 하나씩 떠오르고, 그 뒤로는 몇 초마다 등불 하나가 글자 위를 지나가며 금빛으로 켭니다. 앞의 별도 숨 쉽니다.',
  },
  {
    key: 'e3',
    label: 'E3 별똥별 → 트리 별',
    note: '머리말 하늘에 작은 별들이 드문드문 깜빡이고, 10초마다 별똥별 하나가 비스듬히 흘러 트리 꼭대기 별에 닿으며 환하게 번집니다. /visit 별똥별 점등과 같은 이야기입니다.',
  },
  {
    key: 'e4',
    label: 'E4 손글씨 성탄 인사',
    note: '"교회소식" 제목 옆에 펜으로 쓰듯 "기쁜 성탄, ○밤 남았어요"가 한 번 써지고, 금빛 밑줄 한 획과 작은 별이 붙습니다. 날짜 막대를 옮기면 밤 수가 바뀌고 25일엔 "기쁜 성탄!".',
  },
  {
    key: 'a4',
    old: true,
    label: 'A4 전구 줄 + 탭 위 트리',
    note: '라이트·다크 모두 머리말 위 전구 줄 + 눈 쌓인 탭 위 트리(밝은 트리 그림 그대로, 선물 없음). 소식 카드 배경은 눈 덮인 우리 교회, /worship 눈과 눈 쌓임은 둘 다 같습니다. 아래 "다크로/라이트로"로 바꿔 보세요.',
  },
  {
    key: 'a1',
    old: true,
    label: 'A1 탭 위에 선 트리',
    note: '소식 카드 배경 = 눈 덮인 우리 교회(라이트 아침 / 다크 밤) 눈은 /worship 과 같은 눈(먼 가루·솜뭉치·육각 결정, 천천히 바뀌는 바람)으로 바꿨습니다. 탭 막대·소식 카드·오른쪽 주보 위에 눈이 두툼하게 쌓이고 가장자리로 흘러내리며, 결정이 반짝입니다. 눈 쌓인 탭 막대 오른쪽 끝에 전구가 숨 쉬는 성탄 트리 한 그루와 발치의 선물 꾸러미 — 내리는 눈 일부가 탭 위 눈더미에 내려앉습니다.',
  },
  {
    key: 'a2',
    old: true,
    label: 'A2 전구 줄 + 교회 앞 트리',
    note: 'A1 의 눈·눈 쌓임에 더해 머리말 위로 따뜻한 전구 줄이 늘어지고(하나씩 차례로 숨 쉼), 트리는 교회 마당에 섭니다.',
  },
  {
    key: 'a3',
    old: true,
    label: 'A3 참빛교회 앞 트리',
    note: '소식 카드 배경을 눈 덮인 우리 교회 그림으로 바꾸고(라이트=눈 오는 아침 / 다크=불 켜진 밤) 교회 마당에 불 켜진 트리를 세웠습니다. 그림 위로 /worship 눈. 탭·카드 위 눈 쌓임은 A1 과 같습니다.',
  },
  {
    key: 'a',
    old: true,
    label: '1차 A',
    note: '가장 가벼운 안. 머리말·히어로에 눈이 천천히 내리고, 탭 막대 위에 눈이 소복이 쌓입니다. 고른 탭 구슬엔 작은 별빛 하나. 색·배치는 그대로.',
  },
  {
    key: 'b',
    old: true,
    label: 'B 참빛교회의 성탄 밤',
    note: '소식 히어로 배경을 눈 덮인 우리 교회 그림으로 바꾸고(라이트=눈 오는 아침 / 다크=불 켜진 밤), 종탑 십자가 위에 베들레헴 별이 반짝입니다. 머리말 오른쪽에 "성탄까지 ○밤".',
  },
  {
    key: 'c',
    old: true,
    label: 'C 대림 촛불 네 개',
    note: '참빛(요 1:9)답게 "빛"이 주인공. 머리말 오른쪽 초가 주일마다 하나씩 켜지고(소망→평화→기쁨→사랑), 성탄절엔 가운데 그리스도 초까지. 그 주의 말씀이 한 줄. 아래 날짜 막대를 옮겨 보세요.',
  },
  {
    key: 'd',
    old: true,
    label: 'D 별을 따라 25밤',
    note: '탭 아래 대림 달력 띠 — 12월 1일부터 별길이 하루씩 금빛으로 채워지고 끝에 말씀 퍼즐 "예수님 탄생" 그림. 소식 양들 하늘엔 별이 뜨고, 띠엔 그 주의 성탄 말씀. 매일 들어와 볼 이유가 생기는 안.',
  },
]

const isV = (s: string | null): s is VKey => !!s && VARIANTS.some(v => v.key === s)

// 대림절 주차별 말씀 — 개역개정 본문 그대로(부분 인용은 문장 단위)
const ADVENT_WEEKS = [
  { name: '소망', ref: '사 9:2', text: '흑암에 행하던 백성이 큰 빛을 보고 사망의 그늘진 땅에 거주하던 자에게 빛이 비치도다' },
  { name: '평화', ref: '눅 2:14', text: '지극히 높은 곳에서는 하나님께 영광이요 땅에서는 하나님이 기뻐하신 사람들 중에 평화로다' },
  { name: '기쁨', ref: '눅 2:10', text: '보라 내가 온 백성에게 미칠 큰 기쁨의 좋은 소식을 너희에게 전하노라' },
  { name: '사랑', ref: '요 3:16', text: '하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니' },
]
const CHRISTMAS_WORD = { name: '성탄', ref: '요 1:9', text: '참 빛 곧 세상에 와서 각 사람에게 비추는 빛이 있었나니' }

/** 2026 대림절 첫 주일 = 11/29. 12월 day 일의 대림 주차(1~4), 성탄절이면 5 */
const adventWeek = (day: number) => (day >= 25 ? 5 : Math.min(4, Math.floor((day + 1) / 7) + 1))
const wordOf = (day: number) => (day >= 25 ? CHRISTMAS_WORD : ADVENT_WEEKS[adventWeek(day) - 1])

// ── 실제 화면 안 자리 찾기 ─────────────────────────────
/** 실제 /news DOM 에서 selector 자리를 따라간다 — 탭이 바뀌어 사라지면 null */
const useSlot = (root: HTMLElement | null, selector: string) => {
  const [el, setEl] = useState<HTMLElement | null>(null)
  useEffect(() => {
    if (!root) return
    const find = () => setEl(prev => {
      const next = root.querySelector<HTMLElement>(selector)
      return next === prev ? prev : next
    })
    find()
    const mo = new MutationObserver(find)
    mo.observe(root, { childList: true, subtree: true })
    return () => mo.disconnect()
  }, [root, selector])
  return el
}

const Slot = ({ root, selector, up = false, children }: { root: HTMLElement | null; selector: string; up?: boolean; children: ReactNode }) => {
  const el = useSlot(root, selector)
  const host = up ? el?.parentElement : el
  return host ? createPortal(children, host) : null
}

// ── /worship 과 같은 눈(LetterSeasonFx) ──────────────────
/** 판(box) 위에 /worship 눈을 내린다. ground = 일부가 내려앉을 자리(눈 쌓임 윗면) */
const WorshipSnow = ({ ground, amount = 0.5, className = '', style }: { ground: HTMLElement | null; amount?: number; className?: string; style?: CSSProperties }) => {
  const box = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  const target = useMemo(() => ({ current: ground }), [ground])
  return (
    <div ref={box} className={`xs-fx ${className}`} style={style} aria-hidden>
      {ready && ground && <LetterSeasonFx key={String(!!ground)} season="winter" boxRef={box} targetRef={target} amount={amount} />}
    </div>
  )
}

/** 머리말 + 탭 막대를 덮는 눈 판 — 본문 열(header 의 부모) 맨 위에 깐다 */
const HeaderSnow = ({ column, ground }: { column: HTMLElement; ground: HTMLElement | null }) => {
  const [h, setH] = useState(0)
  useLayoutEffect(() => {
    const header = column.querySelector('header')
    const seg = column.querySelector('.news-seg-wrap')
    if (!header || !seg) return
    const calc = () => setH(header.offsetHeight + (seg as HTMLElement).offsetHeight + 4)
    calc()
    const ro = new ResizeObserver(calc)
    ro.observe(header)
    ro.observe(seg)
    return () => ro.disconnect()
  }, [column])
  return h ? <WorshipSnow ground={ground} amount={0.55} className="xs-fx--header" style={{ height: h }} /> : null
}

const ColumnSnow = ({ root, ground }: { root: HTMLElement | null; ground: HTMLElement | null }) => {
  const header = useSlot(root, 'header')
  const column = header?.parentElement
  return column ? createPortal(<HeaderSnow column={column} ground={ground} />, column) : null
}

/** 소식 카드 안 눈 — 바닥 띠에 내려앉아 녹는다 */
const HeroSnow = ({ amount = 0.6 }: { amount?: number }) => {
  const [ground, setGround] = useState<HTMLSpanElement | null>(null)
  return (
    <span className="xs-hero-fx" aria-hidden>
      <span ref={setGround} className="xs-hero-fx__ground" />
      <WorshipSnow ground={ground} amount={amount} />
    </span>
  )
}

/** A3 — 교회 그림(cover·오른쪽 정렬, 원본 1918×820) 위 한 점을 카드 좌표로 */
const useImagePoint = (ix: number, iy: number) => {
  const ref = useRef<HTMLSpanElement>(null)
  const [pos, setPos] = useState<{ x: number; y: number; s: number } | null>(null)
  useLayoutEffect(() => {
    const host = ref.current?.parentElement
    if (!host) return
    const calc = () => {
      const w = host.clientWidth, h = host.clientHeight
      const s = Math.max(w / 1918, h / 820)
      setPos({ x: w - 1918 * s + ix * s, y: (h - 820 * s) * 0.3 + iy * s, s })
    }
    calc()
    const ro = new ResizeObserver(calc)
    ro.observe(host)
    return () => ro.disconnect()
  }, [ix, iy])
  return [ref, pos] as const
}

const ChurchYardTree = ({ className = '' }: { className?: string }) => {
  // 건물 왼쪽 돌담 앞 마당(원본 x1290, 바닥 y660)
  const [ref, pos] = useImagePoint(1262, 650)
  const h = pos ? Math.max(92, 330 * pos.s) : 0
  return (
    <span ref={ref} className={`xs-abs-fill ${className}`} aria-hidden>
      {pos && <TreeImg height={h} className="xs-treeimg--yard" style={{ left: pos.x, top: pos.y - h }} />}
    </span>
  )
}

// ── 눈 ─────────────────────────────────────────────
const Snow = ({ density = 1, className = '' }: { density?: number; className?: string }) => {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const ctx = c.getContext('2d')
    if (!ctx) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let w = 0, h = 0, raf = 0
    type F = { x: number; y: number; r: number; s: number; d: number; o: number }
    let flakes: F[] = []
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      w = c.clientWidth
      h = c.clientHeight
      c.width = w * dpr
      c.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const n = Math.round(((w * h) / 9000) * density)
      flakes = Array.from({ length: n }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.8 + Math.random() * 2.2,
        s: 0.18 + Math.random() * 0.45,
        d: Math.random() * Math.PI * 2,
        o: 0.35 + Math.random() * 0.55,
      }))
    }
    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      const col = getComputedStyle(c).color
      for (const f of flakes) {
        if (!reduce) {
          f.y += f.s
          f.d += 0.012
          f.x += Math.sin(f.d) * 0.25
          if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w }
        }
        ctx.globalAlpha = f.o
        ctx.fillStyle = col
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
        ctx.fill()
      }
      if (!reduce) raf = requestAnimationFrame(draw)
    }
    resize()
    draw()
    const ro = new ResizeObserver(() => { resize(); if (reduce) draw() })
    ro.observe(c)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [density])
  return <canvas ref={ref} aria-hidden className={`xs-snow ${className}`} />
}

/** 눈 쌓임 — 가장자리 위에 얹는 부드러운 눈 둔덕 */
const SnowCap = ({ className = '' }: { className?: string }) => (
  <svg className={`xs-cap ${className}`} viewBox="0 0 400 16" preserveAspectRatio="none" aria-hidden>
    <path d="M0 16 V9 C12 4 22 6 34 7 C50 8 58 2 78 3 C98 4 104 9 124 8 C146 7 152 1 176 2 C198 3 206 8 228 8 C250 8 258 3 280 3 C302 3 310 9 332 8 C352 7 362 2 382 4 C392 5 398 8 400 9 V16 Z" />
  </svg>
)

/** 베들레헴 별 — 네 갈래 + 아래로 긴 빛줄기 */
const BethlehemStar = ({ size = 34, beam = 0, className = '', style }: { size?: number; beam?: number; className?: string; style?: CSSProperties }) => (
  <span className={`xs-star ${className}`} style={{ ...style, width: size, height: size }} aria-hidden>
    {beam > 0 && <span className="xs-star__beam" style={{ height: beam }} />}
    <span className="xs-star__halo" />
    <svg viewBox="-50 -50 100 100" width={size} height={size}>
      <path d="M0 -48 C3 -12 12 -3 48 0 C12 3 3 12 0 48 C-3 12 -12 3 -48 0 C-12 -3 -3 -12 0 -48 Z" fill="url(#xsStarFill)" />
      <path d="M0 -26 C1.5 -6 6 -1.5 26 0 C6 1.5 1.5 6 0 26 C-1.5 6 -6 1.5 -26 0 C-6 -1.5 -1.5 -6 0 -26 Z" transform="rotate(45)" fill="#fff" opacity="0.65" />
      <defs>
        <radialGradient id="xsStarFill">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.45" stopColor="#fff6d8" />
          <stop offset="1" stopColor="#f5c860" />
        </radialGradient>
      </defs>
    </svg>
  </span>
)

const StarGlyph = ({ size = 12 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="-50 -50 100 100" aria-hidden>
    <path d="M0 -48 C3 -12 12 -3 48 0 C12 3 3 12 0 48 C-3 12 -12 3 -48 0 C-12 -3 -3 -12 0 -48 Z" fill="currentColor" />
  </svg>
)

const Countdown = ({ day, className = '' }: { day: number; className?: string }) => {
  const left = 25 - day
  return (
    <span className={`xs-count ${className}`}>
      <StarGlyph size={13} />
      {left <= 0 ? '메리 크리스마스' : left === 1 ? '내일이 성탄절' : <>성탄까지 <b>{left}</b>밤</>}
    </span>
  )
}

// ── B: 히어로 = 눈 덮인 참빛교회 ─────────────────────
/** 배경(cover·오른쪽 정렬) 안 종탑 십자가 좌표(원본 1918×820 기준 x1520,y150)를 카드 좌표로 */
const ChurchStar = () => {
  const ref = useRef<HTMLSpanElement>(null)
  const [pos, setPos] = useState<{ x: number; y: number; s: number } | null>(null)
  useLayoutEffect(() => {
    const host = ref.current?.parentElement
    if (!host) return
    const calc = () => {
      const w = host.clientWidth, h = host.clientHeight
      const s = Math.max(w / 1918, h / 820)
      const ox = w - 1918 * s
      const oy = (h - 820 * s) * 0.3
      setPos({ x: ox + 1522 * s, y: oy + 118 * s, s })
    }
    calc()
    const ro = new ResizeObserver(calc)
    ro.observe(host)
    return () => ro.disconnect()
  }, [])
  return (
    <span ref={ref} className="xs-abs-fill" aria-hidden>
      {pos && (
        <BethlehemStar
          size={Math.max(26, 90 * pos.s)}
          beam={Math.max(40, 120 * pos.s)}
          className="xs-star--church"
          style={{ left: pos.x, top: pos.y }}
        />
      )}
    </span>
  )
}

// ── C: 대림 촛불 ─────────────────────────────────────
const Candle = ({ lit, label, christ = false }: { lit: boolean; label: string; christ?: boolean }) => (
  <span className={`xs-candle ${lit ? 'is-lit' : ''} ${christ ? 'is-christ' : ''}`}>
    <span className="xs-candle__flame-wrap">
      {lit && <span className="xs-candle__glow" />}
      <svg className="xs-candle__flame" viewBox="0 0 20 30" aria-hidden>
        {lit ? (
          <>
            <path d="M10 1 C14 9 18 14 18 20 C18 25.5 14.4 29 10 29 C5.6 29 2 25.5 2 20 C2 14 6 9 10 1 Z" fill="#ffb648" />
            <path d="M10 10 C12.4 15 14 17.5 14 21 C14 24.2 12.2 26.4 10 26.4 C7.8 26.4 6 24.2 6 21 C6 17.5 7.6 15 10 10 Z" fill="#fff4c9" />
          </>
        ) : (
          <path d="M10 22 V29" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        )}
      </svg>
    </span>
    <span className="xs-candle__body" />
    <span className="xs-candle__label">{label}</span>
  </span>
)

const AdventCandles = ({ day }: { day: number }) => {
  const wk = adventWeek(day)
  return (
    <div className="xs-candles" aria-label={`대림 ${Math.min(wk, 4)}주`}>
      {ADVENT_WEEKS.slice(0, 2).map((w, i) => <Candle key={w.name} lit={wk > i} label={w.name} />)}
      <Candle lit={wk >= 5} label="성탄" christ />
      {ADVENT_WEEKS.slice(2).map((w, i) => <Candle key={w.name} lit={wk > i + 2} label={w.name} />)}
    </div>
  )
}

const WeekWord = ({ day }: { day: number }) => {
  const word = wordOf(day)
  const wk = adventWeek(day)
  return (
    <div className="xs-word">
      <span className="xs-word__tag">{wk >= 5 ? '성탄절' : `대림 제${wk}주 · ${word.name}`}</span>
      <p className="xs-word__text">
        {word.text} <span className="xs-word__ref">{word.ref}</span>
      </p>
    </div>
  )
}

// ── D: 별을 따라 25밤 ────────────────────────────────
const StarRoad = ({ day }: { day: number }) => {
  const word = wordOf(day)
  // 살짝 물결치는 길 — 25칸, 마지막은 구유 그림
  const pts = Array.from({ length: 24 }, (_, i) => {
    const t = i / 24
    return { x: 2 + t * 86, y: 50 + Math.sin(t * Math.PI * 2.2) * 18 }
  })
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ') + ' L93 50'
  return (
    <section className="xs-road">
      <div className="xs-road__head">
        <p className="xs-road__title">
          <StarGlyph size={15} /> 별을 따라 성탄까지
        </p>
        <Countdown day={day} className="xs-count--plain" />
      </div>
      <div className="xs-road__track">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="xs-road__line" aria-hidden>
          <path d={path} />
        </svg>
        {pts.map((p, i) => {
          const d = i + 1
          const state = d < day ? 'past' : d === day ? 'today' : 'future'
          return (
            <span
              key={d}
              className={`xs-road__dot is-${state} ${d % 7 === 6 ? 'is-sunday' : ''}`}
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
              title={`12월 ${d}일`}
            >
              {state === 'today' ? <StarGlyph size={20} /> : null}
              {state === 'today' && <span className="xs-road__today">오늘 12.{d}</span>}
            </span>
          )
        })}
        <span className={`xs-road__manger ${day >= 25 ? 'is-arrived' : ''}`} style={{ left: '93%', top: '50%' }}>
          <img src="/images/puzzle/puzzle-nativity-thumb-v1.webp" alt="" />
          <span>12.25</span>
        </span>
      </div>
      <p className="xs-road__word">
        {word.text} <span className="xs-word__ref">{word.ref}</span>
      </p>
    </section>
  )
}

/** E3 — 머리말의 부모(본문 열)에 깐다 */
const E3SkySlot = () => {
  const [col, setCol] = useState<HTMLElement | null>(null)
  return (
    <>
      <span ref={el => setCol(el?.parentElement ?? null)} hidden />
      {col && <E3StarSky column={col} />}
    </>
  )
}

// ── 조작 막대 ─────────────────────────────────────────
const Panel = ({ v, setV, day, setDay, mobile, setMobile }: {
  v: VKey; setV: (v: VKey) => void; day: number; setDay: (d: number) => void; mobile: boolean; setMobile: (m: boolean) => void
}) => {
  const { theme, toggleTheme } = useTheme()
  const note = VARIANTS.find(x => x.key === v)?.note
  return (
    <div className="xs-panel">
      <div className="xs-panel__row">
        {VARIANTS.map(x => (
          <button key={x.key} type="button" onClick={() => setV(x.key)} className={`${v === x.key ? 'is-on' : ''} ${x.old ? 'is-old' : ''}`}>
            {x.label}
          </button>
        ))}
      </div>
      <p className="xs-panel__note">{note}</p>
      <div className="xs-panel__row xs-panel__row--tools">
        <label className="xs-panel__day">
          12월 <b>{day}</b>일
          <input type="range" min={1} max={25} value={day} onChange={e => setDay(Number(e.target.value))} />
        </label>
        <button type="button" onClick={toggleTheme}>{theme === 'dark' ? '라이트로' : '다크로'}</button>
        <button type="button" onClick={() => setMobile(!mobile)} className={mobile ? 'is-on' : ''}>모바일 폭</button>
      </div>
    </div>
  )
}

const NewsChristmasPreview = () => {
  const [params] = useSearchParams()
  const embed = params.get('embed') === '1'
  // News 가 탭을 바꿀 때 검색 파라미터를 통째로 갈아 끼우므로 시안 상태는 처음에만 URL 에서 읽는다
  const [v, setVState] = useState<VKey>(() => {
    const p = params.get('v')
    if (isV(p)) return p
    const s = sessionStorage.getItem('xs-v')
    return isV(s) ? s : 'now'
  })
  const [day, setDay] = useState(() => Math.min(25, Math.max(1, Number(params.get('day')) || (new Date().getMonth() === 11 ? new Date().getDate() : 2))))
  const [mobile, setMobile] = useState(false)
  const setV = (next: VKey) => { setVState(next); sessionStorage.setItem('xs-v', next) }
  const [root, setRoot] = useState<HTMLDivElement | null>(null)

  // iframe 안(모바일 폭)은 바깥 막대를 따라간다
  useEffect(() => {
    if (!embed) return
    const on = (e: MessageEvent) => {
      if (e.data?.type !== 'xs') return
      if (isV(e.data.v)) setVState(e.data.v)
      if (e.data.day) setDay(e.data.day)
    }
    window.addEventListener('message', on)
    return () => window.removeEventListener('message', on)
  }, [embed])
  const frame = useRef<HTMLIFrameElement>(null)
  useEffect(() => {
    frame.current?.contentWindow?.postMessage({ type: 'xs', v, day }, '*')
  }, [v, day, mobile])

  const on = v !== 'now' && !v.startsWith('e')
  const second = v === 'a1' || v === 'a2' || v === 'a3' || v === 'a4'
  const [segGround, setSegGround] = useState<HTMLSpanElement | null>(null)
  return (
    <div ref={setRoot} className={`xs xs--${v} ${embed ? 'xs--embed' : ''}`}>
      <News />

      {on && (
        <>
          {/* 공통 — 고른 탭 구슬의 작은 별빛 */}
          <Slot root={root} selector=".news-seg__marker">
            <span className="xs-marker-spark" aria-hidden><StarGlyph size={11} /></span>
          </Slot>
        </>
      )}

      {second && (
        <>
          {/* 공통 — /worship 눈 + 탭 막대·소식 카드·주보 위 눈 쌓임 */}
          <ColumnSnow root={root} ground={segGround} />
          <Slot root={root} selector=".news-seg">
            <SnowLedge radius={20} height={11} seed={3} className="xs-ledge--seg" groundRef={setSegGround} />
          </Slot>
          <Slot root={root} selector=".nh-hero--news">
            <SnowLedge radius={24} height={13} seed={11} className="xs-ledge--hero" />
            <span className="xs-scrim" aria-hidden />
            <HeroSnow amount={0.9} />
          </Slot>
          <Slot root={root} selector="aside.rail-lift > *">
            <SnowLedge radius={16} height={10} seed={21} glints={3} className="xs-ledge--rail" />
          </Slot>
        </>
      )}

      {v === 'e1' && (
        <Slot root={root} selector="header">
          <E1VerseLine />
        </Slot>
      )}
      {v === 'e3' && (
        <Slot root={root} selector="header" up>
          <E3SkySlot />
        </Slot>
      )}
      {v === 'e4' && (
        <Slot root={root} selector="header h1">
          <E4Greeting day={day} />
        </Slot>
      )}

      {v === 'a1' && (
        <Slot root={root} selector=".news-seg">
          <TreeScene treeH={84} giftH={33} className="xs-scene--seg xs-scene--m" />
          <TreeScene treeH={124} giftH={48} className="xs-scene--seg xs-scene--pc" />
        </Slot>
      )}

      {v === 'a4' && (
        <>
          {/* 라이트·다크 같은 구성 — 머리말 위 전구 줄 + 눈 쌓인 탭 위 트리(라이트 그림 그대로, 선물 없음) */}
          <Slot root={root} selector="header">
            <StringLights swags={3} sag={14} className="xs-lights--header" />
          </Slot>
          <Slot root={root} selector=".news-seg">
            <TreeScene treeH={84} giftH={0} lightOnly className="xs-scene--seg xs-scene--m" />
            <TreeScene treeH={124} giftH={0} lightOnly className="xs-scene--seg xs-scene--pc" />
          </Slot>
        </>
      )}

      {v === 'a2' && (
        <>
          <Slot root={root} selector="header">
            <StringLights swags={3} sag={14} className="xs-lights--header" />
          </Slot>
          <Slot root={root} selector=".nh-hero--news">
            <ChurchYardTree />
          </Slot>
        </>
      )}

      {v === 'a3' && (
        <Slot root={root} selector=".nh-hero--news">
          <ChurchYardTree />
        </Slot>
      )}

      {v === 'a' && (
        <>
          <Slot root={root} selector="header">
            <Snow density={0.9} className="xs-snow--header" />
          </Slot>
          <Slot root={root} selector=".news-seg">
            <SnowCap className="xs-cap--seg" />
          </Slot>
          <Slot root={root} selector=".nh-hero--news">
            <Snow density={1.1} />
          </Slot>
        </>
      )}

      {v === 'b' && (
        <>
          <Slot root={root} selector="header">
            <Countdown day={day} className="xs-count--header" />
          </Slot>
          <Slot root={root} selector=".nh-hero--news">
            <span className="xs-scrim" aria-hidden />
            <ChurchStar />
            <Snow density={0.8} className="xs-snow--hero-b" />
          </Slot>
        </>
      )}

      {v === 'c' && (
        <>
          <Slot root={root} selector="header">
            <AdventCandles day={day} />
            <WeekWord day={day} />
          </Slot>
          <Slot root={root} selector=".nh-hero--news">
            <span className="xs-candlelight" aria-hidden />
          </Slot>
        </>
      )}

      {v === 'd' && (
        <>
          <Slot root={root} selector=".news-seg-wrap">
            <StarRoad day={day} />
          </Slot>
          <Slot root={root} selector=".nh-hero--news">
            <BethlehemStar size={40} beam={90} className="xs-star--sheep" />
            <Snow density={0.5} />
          </Slot>
        </>
      )}

      {!embed && <Panel v={v} setV={setV} day={day} setDay={setDay} mobile={mobile} setMobile={setMobile} />}

      {mobile && !embed && (
        <div className="xs-phone" onClick={() => setMobile(false)}>
          <div className="xs-phone__frame" onClick={e => e.stopPropagation()}>
            <iframe
              ref={frame}
              title="모바일 폭"
              src={`${location.origin}${location.pathname}#/dev/news-xmas?embed=1&v=${v}&day=${day}`}
              onLoad={() => frame.current?.contentWindow?.postMessage({ type: 'xs', v, day }, '*')}
            />
          </div>
        </div>
      )}
    </div>
  )
}

export default NewsChristmasPreview
