import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLanguage } from '../../contexts/LanguageContext'
import { preloadBudget, scheduleAfterFirstScreen } from '../../utils/idlePreload'
import { CompareFeedback, CompareNotice } from './FloorsCompare'
import { DEFAULT_FLOOR, floorByKey, type Floor, type Lang } from './floorData'
import './floors.css'

/**
 * /floors 교회 층별 안내 — '빛의 엘리베이터'(2026-12-03 채택, 시안 2차 A).
 *   층 버튼을 누르면 문이 닫히고 → 층 표시줄이 한 층씩 옮겨 가고 → 문이 열리며 그 층에서 보게 될 장면이 나온다.
 *   닫힌 문 틈의 빛은 문이 다 맞닿은 뒤에야 번진다(닫히는 중에 먼저 새지 않게 — CSS transition-delay).
 *   문 안 사진을 누르거나 아래 작은 사진으로 그 층의 다음 장면을 넘긴다.
 *   고른 층은 ?f= 에 남겨 링크로 바로 보낼 수 있다(/floors?f=b1).
 *   '동작 줄이기' 기기는 문 연출 없이 즉시 바뀐다(어르신 어지러움 배려 원칙 유지).
 *   시범 운영 중 — 위 띠·아래 의견 카드로 예전 화면(/floors/classic)과 비교해 고르게 한다(FloorsCompare).
 */

const COPY = {
  ko: {
    kicker: '참빛교회 층별 안내',
    title: '어느 층으로 모실까요?',
    lead: '버튼을 누르면 문이 열리고, 그 층에 내려서 보게 될 모습이 보여요.',
    floorsLabel: '층 고르기',
    plateTitle: '가실 층을 눌러 주세요',
    arrive: (label: string) => `${label}입니다`,
    stepsTitle: (label: string, n: number) => `${label}에 내리면 · ${n}곳`,
    prev: '이전 장면',
    next: '다음 장면',
    noFloor: '없어요',
    noFloorLong: '없어요 — 이유가 궁금하면 눌러 보세요',
    fourth: '4층은 없어요. 3층 예배실 천장이 높아서 5층까지 뚫려 있거든요. 위쪽 자리는 5층에서 들어가요.',
    restroomHere: '이 층 복도 끝에 화장실이 있어요.',
    upperSeats: '위쪽 자리는 5층 입구로 들어가요.',
    allFloors: '엘리베이터로 모든 층에 올라갈 수 있어요.',
    noRestroom: '이 층엔 화장실이 없어요. 한 층 위나 아래를 이용해 주세요.',
    restroom: '화장실',
    restroomText: '지하 1층 · 1층 · 2층 · 6층 — 복도 끝',
    parking: '주차',
    parkingText: '주차 출입구 → 지하 2층',
    visit: '오시는 길',
    keys: '키보드',
    scenes: '장면',
    msgs: [
      '참 빛 곧 세상에 와서 각 사람에게 비추는 빛이 있었나니 — 요 1:9',
      '처음 오셨다면 예배를 마치고 3층 새가족실에 들러 주세요',
      '화장실은 지하 1층 · 1층 · 2층 · 6층 복도 끝에 있어요',
    ],
  },
  en: {
    kicker: 'Floor guide',
    title: 'Which floor would you like?',
    lead: 'Press a button and the doors open to show what you will see on that floor.',
    floorsLabel: 'Choose a floor',
    plateTitle: 'Press your floor',
    arrive: (label: string) => label,
    stepsTitle: (label: string, n: number) => `${label} · ${n} places`,
    prev: 'Previous',
    next: 'Next',
    noFloor: 'None',
    noFloorLong: 'There is no 4th floor — press to see why',
    fourth: 'There is no 4th floor. The sanctuary on 3F is so tall that it rises up to 5F. The upper seats are entered from 5F.',
    restroomHere: 'There is a restroom at the end of the hallway on this floor.',
    upperSeats: 'The upper seats are entered from the 5th floor.',
    allFloors: 'The elevator goes to every floor.',
    noRestroom: 'No restroom on this floor. Please use the one a floor up or down.',
    restroom: 'Restrooms',
    restroomText: 'B1 · 1F · 2F · 6F — end of the hallway',
    parking: 'Parking',
    parkingText: 'Parking entrance → Basement 2',
    visit: 'Directions',
    keys: 'Keys',
    scenes: 'scenes',
    msgs: [
      'The true light, which gives light to everyone, was coming into the world — John 1:9',
      'New here? Please stop by the newcomer room on 3F after the service',
      'Restrooms are at the end of the hallway on B1, 1F, 2F and 6F',
    ],
  },
}

// 층 표시줄(아래 → 위)과 조작반(위 → 아래, 4층 자리 포함) 순서
const LANE = ['b2', 'b1', '1', '2', '3', '5', '6']
const PLATE = ['6', '5', '4', '3', '2', '1', 'b1', 'b2']
const num = (f: Floor) => f.short.replace('F', '')
// 버튼 옆 점자(숫자 표시 ⠼ + a~j) — 진짜 엘리베이터 조작반 느낌, 지하층은 생략
const BRAILLE: Record<string, string> = { '1': '⠼⠁', '2': '⠼⠃', '3': '⠼⠉', '4': '⠼⠙', '5': '⠼⠑', '6': '⠼⠋' }

// 문 안 큰 사진: PC 는 왼쪽 칸(≈820px), 모바일은 화면 폭
const SIZES = '(min-width: 1024px) 820px, 100vw'

// 문 연출 시간(floors.css 의 .fl-door transition 과 맞춘다)
const DOOR_MS = 420
const TICK_MS = 300

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// 다른 층 사진을 미리 받아 둔다 — 문이 닫혀 있는 동안 이미 캐시에 들어와 열리자마자 보인다
const warmed = new Set<string>()
const warmFloor = (f: Floor | undefined) => {
  if (!f || warmed.has(f.key)) return
  warmed.add(f.key)
  for (const st of f.steps) {
    const img = new Image()
    img.decoding = 'async'
    img.sizes = SIZES
    img.srcset = st.pic.srcSet
    img.src = st.pic.src
  }
}

const Chevron = ({ dir }: { dir: 'left' | 'right' }) => (
  <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
    <path d={dir === 'left' ? 'M12.5 4l-6 6 6 6' : 'M7.5 4l6 6-6 6'} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export default function Floors() {
  const { language } = useLanguage()
  const lang: Lang = language === 'ko' ? 'ko' : 'en'
  const c = COPY[lang]
  const [params, setParams] = useSearchParams()
  const target = (floorByKey(params.get('f')) ?? floorByKey(DEFAULT_FLOOR)!).key

  // 문 안에 보이는 층(cur)은 주소의 층(target)을 문 연출이 끝난 뒤에야 따라간다
  const [cur, setCur] = useState(target)
  const [lane, setLane] = useState(target) // 층 표시줄에 불이 켜진 층(이동 중엔 한 층씩)
  const [shut, setShut] = useState(false)
  const [dir, setDir] = useState<'up' | 'down' | null>(null)
  const [step, setStep] = useState(0)
  const [toast, setToast] = useState(false)
  const [msg, setMsg] = useState(0)
  const [msgOn, setMsgOn] = useState(true)
  const timers = useRef<number[]>([])
  const curRef = useRef(cur)
  const laneRef = useRef(lane)
  useEffect(() => {
    curRef.current = cur
  }, [cur])
  useEffect(() => {
    laneRef.current = lane
  }, [lane])

  const floor = floorByKey(cur)!
  const s = floor.steps[Math.min(step, floor.steps.length - 1)]
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms))
  }
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // 주소의 층이 바뀌면(버튼·뒤로가기·링크) 문을 닫고 한 층씩 옮겨 간 뒤 연다
  useEffect(() => {
    // 이동 중에 다른 층을 누르면 지금 불 켜진 층에서 이어 간다
    const from = laneRef.current
    if (target === from && target === curRef.current) return
    timers.current.forEach(clearTimeout)
    timers.current = []
    warmFloor(floorByKey(target))
    const arrive = () => {
      setDir(null)
      setLane(target)
      setCur(target)
      setStep(0)
      later(() => setShut(false), 260)
    }
    let i = LANE.indexOf(from)
    const t = LANE.indexOf(target)
    if (reducedMotion()) {
      later(() => {
        arrive()
        setShut(false)
      }, 0)
      return
    }
    // 이미 그 층 표시에 와 있으면(이동 중 되돌아온 경우) 바로 연다
    if (i === t) return later(arrive, 0)
    const d = t > i ? 1 : -1
    later(() => {
      setShut(true)
      setDir(d > 0 ? 'up' : 'down')
    }, 0)
    const tick = () => {
      i += d
      setLane(LANE[i])
      if (i !== t) return later(tick, TICK_MS)
      arrive()
    }
    later(tick, DOOR_MS + 100)
  }, [target])

  // 첫 화면이 끝나면 가까운 층부터 나머지 사진을 받아 둔다(절약 모드·2G 는 안 받고, 3G 는 위아래 층만)
  useEffect(() => {
    warmed.add(cur)
    const budget = preloadBudget()
    if (budget === 'none') return
    const idx = LANE.indexOf(cur)
    return scheduleAfterFirstScreen(
      () => {
        LANE.map((k, i) => ({ k, d: Math.abs(i - idx) }))
          .filter((x) => x.d > 0 && (budget === 'full' || x.d === 1))
          .sort((a, b) => a.d - b.d)
          .forEach((x) => warmFloor(floorByKey(x.k)))
      },
      { settleMs: 600, idleTimeoutMs: 3000 },
    )
  }, [cur])

  // 문 아래 안내 한 줄 — 5초마다 조용히 바뀐다(동작 줄이기면 페이드 없이)
  useEffect(() => {
    const reduce = reducedMotion()
    const id = window.setInterval(() => {
      if (reduce) return setMsg((m) => (m + 1) % c.msgs.length)
      setMsgOn(false)
      window.setTimeout(() => {
        setMsg((m) => (m + 1) % c.msgs.length)
        setMsgOn(true)
      }, 400)
    }, 5200)
    return () => clearInterval(id)
  }, [c.msgs.length])

  const toastTimer = useRef(0)
  const showFourth = useCallback(() => {
    setToast(true)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(false), 4200)
  }, [])
  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  const go = useCallback(
    (k: string) => {
      if (k === '4') return showFourth()
      if (!floorByKey(k)) return
      setParams({ f: k }, { replace: true })
    },
    [setParams, showFourth],
  )
  const nav = useCallback((d: number) => {
    const n = floorByKey(curRef.current)!.steps.length
    setStep((x) => (x + d + n) % n)
  }, [])

  // PC 키보드: 숫자 = 그 층, B = 지하 1층(지하 1층에서 한 번 더 = 지하 2층), ←→ = 장면
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const el = e.target as HTMLElement | null
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return
      if (/^[1-6]$/.test(e.key)) go(e.key)
      else if (e.key === 'b' || e.key === 'B') go(curRef.current === 'b1' ? 'b2' : 'b1')
      else if (e.key === 'ArrowRight') nav(1)
      else if (e.key === 'ArrowLeft') nav(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, nav])

  const here = floor.restroom ? c.restroomHere : cur === '3' ? c.upperSeats : cur === 'b2' ? c.allFloors : c.noRestroom
  const laneFloor = floorByKey(lane)!
  const lit = shut ? target : cur

  return (
    <div className="bg-[var(--app-canvas)] dark:bg-background-dark min-h-screen page-stage">
      <div className={`fl-page lang-${lang} mx-auto max-w-[1240px] px-4 pt-3 pb-16 lg:px-5`}>
        <CompareNotice variant="new" ko={lang === 'ko'} />
        <section className="fl-ev">
          <header className="fl-hd">
            <div>
              <p className="fl-kicker">{c.kicker}</p>
              <h1 className="fl-title">{c.title}</h1>
            </div>
            <p className="fl-lead">{c.lead}</p>
          </header>

          {/* 층 표시 + 문 */}
          <div className="fl-unit">
            <div className="fl-ind" aria-live="polite">
              <div className="fl-big">
                <span className={`fl-arrow${dir ? ' is-go' : ''}`} aria-hidden="true">
                  {dir === 'down' ? '▼' : '▲'}
                </span>
                <b>{num(laneFloor)}</b>
                {!lane.startsWith('b') && <i>F</i>}
              </div>
              <div className="fl-lane" aria-hidden="true">
                {LANE.map((k) => (
                  <span key={k} className={k === lane ? 'is-on' : ''}>
                    {num(floorByKey(k)!)}
                  </span>
                ))}
              </div>
            </div>

            <div className="fl-frame">
              <div className={`fl-car${shut ? ' is-shut' : ''}`} onClick={() => !shut && nav(1)}>
                <img
                  key={s.pic.src}
                  src={s.pic.src}
                  srcSet={s.pic.srcSet}
                  sizes={SIZES}
                  alt={s.alt[lang]}
                  width={1280}
                  height={800}
                  fetchPriority="high"
                  decoding="async"
                  style={{ backgroundImage: `url(${s.pic.blur})` }}
                />
                <span className="fl-count">
                  {step + 1} / {floor.steps.length}
                </span>
                <div className="fl-cap">
                  <b>{c.arrive(floor.label[lang])}</b>
                  <span>
                    <em>{s.lead[lang]}</em>
                    {lang === 'ko' ? ', ' : ' '}
                    {s.text[lang]}
                  </span>
                </div>
                {floor.steps.length > 1 && (
                  <>
                    <button type="button" className="fl-nav is-prev" aria-label={c.prev} onClick={(e) => { e.stopPropagation(); nav(-1) }}>
                      <Chevron dir="left" />
                    </button>
                    <button type="button" className="fl-nav is-next" aria-label={c.next} onClick={(e) => { e.stopPropagation(); nav(1) }}>
                      <Chevron dir="right" />
                    </button>
                  </>
                )}
                <div className="fl-door is-l" aria-hidden="true" />
                <div className="fl-door is-r" aria-hidden="true" />
                <div className="fl-seam" aria-hidden="true" />
                <div className="fl-mark" aria-hidden="true">
                  <span>CHAMBIT</span>
                </div>
              </div>
            </div>

            <div className="fl-dots" aria-hidden="true">
              {floor.steps.map((st, i) => (
                <i key={st.pic.src} className={i === step ? 'is-on' : ''} />
              ))}
            </div>
            <p className="fl-msg">
              <i aria-hidden="true" />
              <span style={{ opacity: msgOn ? 1 : 0 }}>{c.msgs[msg]}</span>
            </p>
          </div>

          {/* 걸음 — 이 층의 장면들 */}
          <section className="fl-steps">
            <h2>{c.stepsTitle(floor.label[lang], floor.steps.length)}</h2>
            <div className="fl-thumbs">
              {floor.steps.map((st, i) => (
                <button key={st.pic.src} type="button" className={i === step ? 'is-on' : ''} onClick={() => setStep(i)} aria-pressed={i === step}>
                  <img src={st.pic.srcSet.split(' ')[0]} alt="" loading="lazy" decoding="async" style={{ backgroundImage: `url(${st.pic.blur})` }} />
                  <span>
                    <i>{i + 1}</i>
                    {st.lead[lang]}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* 조작반 + 안내 (PC 에선 오른쪽 칸) */}
          <aside className="fl-side">
            <div className="fl-plate">
              <p className="fl-plate-t">
                <span>{c.plateTitle}</span>
                <b>{floor.short}</b>
              </p>
              <div className="fl-btns" role="group" aria-label={c.floorsLabel}>
                {PLATE.map((k) => {
                  const f = floorByKey(k)
                  if (!f)
                    return (
                      <button key={k} type="button" className="fl-b is-none" onClick={showFourth} aria-label={c.noFloorLong}>
                        <span className="c">4</span>
                        <small className="m">{c.noFloor}</small>
                        <small className="p">
                          <b>{lang === 'ko' ? '4층' : '4th floor'}</b>
                          {c.noFloorLong}
                        </small>
                        <span className="br" aria-hidden="true">{BRAILLE['4']}</span>
                      </button>
                    )
                  return (
                    <button
                      key={k}
                      type="button"
                      className={`fl-b${k === lit ? ' is-lit' : ''}`}
                      onClick={() => go(k)}
                      onPointerEnter={() => warmFloor(f)}
                      onPointerDown={() => warmFloor(f)}
                      onFocus={() => warmFloor(f)}
                      aria-pressed={k === lit}
                      aria-label={`${f.label[lang]} — ${f.rooms[lang]}`}
                    >
                      <span className="c">{num(f)}</span>
                      <small className="m">{f.tag[lang]}</small>
                      <small className="p">
                        <b>{f.tag[lang]}</b>
                        {f.rooms[lang].split(' · ').slice(0, 3).join(' · ')}
                      </small>
                      <span className="br" aria-hidden="true">{BRAILLE[k] ?? ''}</span>
                    </button>
                  )
                })}
              </div>
              <p className="fl-key" aria-hidden="true">
                {c.keys} <kbd>1</kbd>
                <kbd>2</kbd>
                <kbd>3</kbd>
                <kbd>5</kbd>
                <kbd>6</kbd>
                <kbd>B</kbd> · {c.scenes} <kbd>←</kbd>
                <kbd>→</kbd>
              </p>
            </div>

            <p className="fl-here">
              <i aria-hidden="true">!</i>
              <span>{here}</span>
            </p>

            <div className="fl-info">
              <p>
                <b>{c.restroom}</b>
                <span>{c.restroomText}</span>
              </p>
              <p>
                <b>{c.parking}</b>
                <span>{c.parkingText}</span>
                <Link to="/visit" className="fl-visit">
                  {c.visit} ›
                </Link>
              </p>
            </div>
          </aside>

          <div className={`fl-toast${toast ? ' is-on' : ''}`} role="status">
            {toast && c.fourth}
          </div>
        </section>
        <CompareFeedback variant="new" ko={lang === 'ko'} />
      </div>
    </div>
  )
}
