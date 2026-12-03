import { useEffect, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLanguage } from '../../../contexts/LanguageContext'
import { preloadBudget, scheduleAfterFirstScreen } from '../../../utils/idlePreload'
import { DEFAULT_FLOOR, FLOORS, floorByKey, type Floor, type Lang } from '../floorData'
import { CompareFeedback, CompareNotice } from '../FloorsCompare'
import './floorsClassic.css'

/**
 * /floors/classic 예전 층별 안내(시범 운영 비교용) — 새 화면 '빛의 엘리베이터'(/floors)와 성도가 비교해 고른다.
 * 의견 수렴이 끝나면 이 폴더·/floors/classic 라우트·FloorsCompare 를 함께 정리한다.
 * 클래스는 새 화면과 겹치지 않게 flc- 접두사(라우트 CSS 는 한번 실리면 빠지지 않는다).
 *
 * (원래 설명) 시안 /#/dev/floor-guide C3 '걸어서 둘러보기'(2026-11-30 채택).
 *   층 버튼 → 그 층에 내려서 실제로 보게 될 장면 순서대로 사진 + 이끄는 말 + 한 줄.
 *   고른 층은 ?f= 에 남겨 링크로 바로 보낼 수 있다(/floors?f=b1).
 * 사진 전환·층 이동은 움직임 없이 즉시(어르신 어지러움 배려, smooth 스크롤 금지).
 */

const COPY = {
  ko: {
    kicker: '교회 층별 안내',
    title: '걸어서 둘러보기',
    lead: '층을 고르면, 그 층에 내려서 보게 될 모습을 순서대로 보여 드려요.',
    floorsLabel: '층 고르기',
    restroomHere: '이 층 복도 끝에 화장실이 있어요.',
    up: '한 층 위로',
    down: '한 층 아래로',
    restroom: '화장실',
    restroomText: '지하 1층 · 1층 · 2층 · 6층 — 복도 끝',
    parking: '주차장',
    parkingText: '주차장 출입구 → 지하 2층',
    visit: '오시는 길',
  },
  en: {
    kicker: 'Floor guide',
    title: 'Walk through our church',
    lead: 'Pick a floor to see what you will find there, in the order you will see it.',
    floorsLabel: 'Choose a floor',
    restroomHere: 'There is a restroom at the end of the hallway on this floor.',
    up: 'One floor up',
    down: 'One floor down',
    restroom: 'Restrooms',
    restroomText: 'B1 · 1F · 2F · 6F — end of the hallway',
    parking: 'Parking',
    parkingText: 'Parking entrance → Basement 2',
    visit: 'Directions',
  },
}

// 사진 칸 폭: PC 는 두 칸(카드 안쪽 절반), 모바일은 한 칸 — 이 값으로 800px / 큰 사진 중 하나를 고른다
const SIZES = '(min-width: 768px) min(50vw, 600px), 100vw'

// 다른 층 사진을 미리 받아 둔다 — 층 버튼을 누르는 순간 이미 캐시에 있어 바로 보인다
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

const Arrow = ({ dir }: { dir: 'up' | 'down' | 'right' }) => (
  <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
    <path
      d={dir === 'up' ? 'M4 13l6-6 6 6' : dir === 'down' ? 'M4 7l6 6 6-6' : 'M7 4l6 6-6 6'}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

export default function FloorsClassic() {
  const { language } = useLanguage()
  const lang: Lang = language === 'ko' ? 'ko' : 'en'
  const c = COPY[lang]
  const [params, setParams] = useSearchParams()
  const floor = floorByKey(params.get('f')) ?? floorByKey(DEFAULT_FLOOR)!
  const idx = FLOORS.indexOf(floor)
  const above = FLOORS[idx - 1]
  const below = FLOORS[idx + 1]
  const stepsRef = useRef<HTMLDivElement>(null)

  // 첫 화면이 끝나면 가까운 층부터 나머지 사진을 받아 둔다(절약 모드·2G 는 안 받고, 3G 는 위아래 층만)
  useEffect(() => {
    warmed.add(floor.key)
    const budget = preloadBudget()
    if (budget === 'none') return
    return scheduleAfterFirstScreen(
      () => {
        const byNear = FLOORS.map((f, i) => ({ f, d: Math.abs(i - idx) }))
          .filter((x) => x.d > 0 && (budget === 'full' || x.d === 1))
          .sort((a, b) => a.d - b.d)
        byNear.forEach((x) => warmFloor(x.f))
      },
      { settleMs: 600, idleTimeoutMs: 3000 },
    )
  }, [floor.key, idx])

  const pick = (key: string, jump = false) => {
    setParams({ f: key }, { replace: true })
    if (jump) stepsRef.current?.scrollIntoView({ block: 'start' })
  }

  return (
    <div className="bg-[var(--app-canvas)] dark:bg-background-dark min-h-screen page-stage">
      <div className={`flc-page lang-${lang} mx-auto max-w-[1240px] px-4 pt-3 pb-16 lg:px-5`}>
        <CompareNotice variant="classic" ko={lang === 'ko'} />
        <section className="flc-card">
          <p className="flc-kicker">{c.kicker}</p>
          <h1 className="flc-title">{c.title}</h1>
          <p className="flc-lead">{c.lead}</p>

          <div className="flc-floors" role="group" aria-label={c.floorsLabel}>
            {FLOORS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => pick(f.key)}
                onPointerEnter={() => warmFloor(f)}
                onPointerDown={() => warmFloor(f)}
                onFocus={() => warmFloor(f)}
                aria-pressed={f.key === floor.key}
                aria-label={f.label[lang]}
                className={f.key === floor.key ? 'is-on' : ''}
              >
                {f.short}
              </button>
            ))}
          </div>

          <div ref={stepsRef} className="flc-where">
            <b>{floor.label[lang]}</b>
            <span>{floor.rooms[lang]}</span>
          </div>

          <ol className={`flc-steps${floor.steps.length === 1 ? ' is-single' : ''}`}>
            {floor.steps.map((st, i) => (
              <li key={st.pic.src}>
                <img
                  src={st.pic.src}
                  srcSet={st.pic.srcSet}
                  sizes={SIZES}
                  alt={st.alt[lang]}
                  width={1280}
                  height={800}
                  loading={i < 2 ? 'eager' : 'lazy'}
                  fetchPriority={i === 0 ? 'high' : 'auto'}
                  decoding="async"
                  style={{ backgroundImage: `url(${st.pic.blur})` }}
                />
                <div>
                  <p className="flc-step-lead">
                    <span aria-hidden="true">{i + 1}</span>
                    {st.lead[lang]}
                  </p>
                  <p className="flc-step-text">{st.text[lang]}</p>
                </div>
              </li>
            ))}
          </ol>

          {floor.restroom && <p className="flc-restroom">{c.restroomHere}</p>}

          <nav className="flc-move">
            {above ? (
              <button type="button" onClick={() => pick(above.key, true)}>
                <Arrow dir="up" />
                <span>
                  {c.up} <b>{above.short}</b>
                </span>
              </button>
            ) : (
              <span />
            )}
            {below ? (
              <button type="button" onClick={() => pick(below.key, true)}>
                <Arrow dir="down" />
                <span>
                  {c.down} <b>{below.short}</b>
                </span>
              </button>
            ) : (
              <span />
            )}
          </nav>

          <div className="flc-extras">
            <p>
              <b>{c.restroom}</b>
              <span>{c.restroomText}</span>
            </p>
            <p>
              <b>{c.parking}</b>
              <span>{c.parkingText}</span>
              <Link to="/visit" className="flc-visit">
                {c.visit} <Arrow dir="right" />
              </Link>
            </p>
          </div>
        </section>
        <CompareFeedback variant="classic" ko={lang === 'ko'} />
      </div>
    </div>
  )
}
