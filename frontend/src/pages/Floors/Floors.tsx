import { useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLanguage } from '../../contexts/LanguageContext'
import { DEFAULT_FLOOR, FLOORS, floorByKey, type Lang } from './floorData'
import './floors.css'

/**
 * /floors 교회 층별 안내 — 시안 /#/dev/floor-guide C3 '걸어서 둘러보기'(2026-11-30 채택).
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

export default function Floors() {
  const { language } = useLanguage()
  const lang: Lang = language === 'ko' ? 'ko' : 'en'
  const c = COPY[lang]
  const [params, setParams] = useSearchParams()
  const floor = floorByKey(params.get('f')) ?? floorByKey(DEFAULT_FLOOR)!
  const idx = FLOORS.indexOf(floor)
  const above = FLOORS[idx - 1]
  const below = FLOORS[idx + 1]
  const stepsRef = useRef<HTMLDivElement>(null)

  const pick = (key: string, jump = false) => {
    setParams({ f: key }, { replace: true })
    if (jump) stepsRef.current?.scrollIntoView({ block: 'start' })
  }

  return (
    <div className="bg-[var(--app-canvas)] dark:bg-background-dark min-h-screen page-stage">
      <div className={`fl-page lang-${lang} mx-auto max-w-[1240px] px-4 pt-3 pb-16 lg:px-5`}>
        <section className="fl-card">
          <p className="fl-kicker">{c.kicker}</p>
          <h1 className="fl-title">{c.title}</h1>
          <p className="fl-lead">{c.lead}</p>

          <div className="fl-floors" role="group" aria-label={c.floorsLabel}>
            {FLOORS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => pick(f.key)}
                aria-pressed={f.key === floor.key}
                aria-label={f.label[lang]}
                className={f.key === floor.key ? 'is-on' : ''}
              >
                {f.short}
              </button>
            ))}
          </div>

          <div ref={stepsRef} className="fl-where">
            <b>{floor.label[lang]}</b>
            <span>{floor.rooms[lang]}</span>
          </div>

          <ol className={`fl-steps${floor.steps.length === 1 ? ' is-single' : ''}`}>
            {floor.steps.map((st, i) => (
              <li key={st.src}>
                <img src={st.src} alt={st.alt[lang]} loading={i < 2 ? 'eager' : 'lazy'} decoding="async" />
                <div>
                  <p className="fl-step-lead">
                    <span aria-hidden="true">{i + 1}</span>
                    {st.lead[lang]}
                  </p>
                  <p className="fl-step-text">{st.text[lang]}</p>
                </div>
              </li>
            ))}
          </ol>

          {floor.restroom && <p className="fl-restroom">{c.restroomHere}</p>}

          <nav className="fl-move">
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

          <div className="fl-extras">
            <p>
              <b>{c.restroom}</b>
              <span>{c.restroomText}</span>
            </p>
            <p>
              <b>{c.parking}</b>
              <span>{c.parkingText}</span>
              <Link to="/visit" className="fl-visit">
                {c.visit} <Arrow dir="right" />
              </Link>
            </p>
          </div>
        </section>
      </div>
    </div>
  )
}
