import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { BookOpenText, House, ImageSquare, Path, Timer, UserCircle, UsersThree } from '../../components/icons/phosphor'
import { useTheme } from '../../contexts/ThemeContext'
import './railMenuSian.css'

/**
 * /#/dev/rail-menu — PC 좌측 레일 '지금 있는 메뉴' 표시 전면 개편 시안 (2026-12-16).
 *   지금 — 파란 인장 타일 + 수채 붓자국(2026-11-24 확정)
 *   A 계절 잎이 내려앉기 · B 위에서 내려오는 빛줄기 · C 수첩 인덱스 탭 · D 펜 동그라미 · E 잉크 방울
 * 각 칸의 메뉴를 눌러 보면 옮겨 가는 움직임까지 볼 수 있다. 실제 레일은 건드리지 않는다.
 */

type Variant = 'now' | 'a' | 'b' | 'c' | 'd' | 'e'
type Season = 'spring' | 'summer' | 'autumn' | 'winter'
type Item = { key: string; label: string; Icon: typeof House; status?: string }

const SECTIONS: { label: string; items: Item[] }[] = [
  { label: '매일', items: [
    { key: 'home', label: '홈', Icon: House },
    { key: 'bible', label: '성경', Icon: BookOpenText, status: '시편 71장 이어 읽기' },
    { key: 'focus', label: '집중 기도', Icon: Timer },
  ] },
  { label: '함께', items: [
    { key: 'card', label: '말씀 카드', Icon: ImageSquare },
    { key: 'groups', label: '모임', Icon: UsersThree },
  ] },
  { label: '나', items: [
    { key: 'growth', label: '신앙 여정', Icon: Path },
    { key: 'profile', label: '프로필', Icon: UserCircle },
  ] },
]

const PANELS: { v: Variant; title: string; note: string }[] = [
  { v: 'now', title: '지금', note: '파란 인장 타일 + 수채 붓자국' },
  { v: 'a', title: 'A · 계절 잎이 내려앉기', note: '타일·붓자국 없이 아이콘만 진하게, 어깨에 레일 아래 나무의 잎 하나. 메뉴를 옮기면 팔랑이며 날아가 앉는다. 주보 목차의 계절 장식과 같은 문법' },
  { v: 'b', title: 'B · 위에서 내려오는 빛줄기', note: '레일 위쪽에서 비스듬한 빛이 지금 줄에 떨어진다. 라이트=옅은 금빛, 다크=달빛. 옮기면 빛이 미끄러져 따라간다' },
  { v: 'c', title: 'C · 수첩 인덱스 탭', note: '지금 줄이 오른쪽 본문(흰 판)과 한 장으로 이어진 탭이 된다. “이 페이지를 펼쳐 두었다”가 구조로 보인다' },
  { v: 'd', title: 'D · 펜으로 동그라미', note: '메뉴 이름 둘레에 손으로 그린 동그라미가 0.5초 만에 그려진다. 나누기 엽서 손글씨·연필 밑줄과 같은 결' },
  { v: 'e', title: 'E · 잉크 방울', note: '하나의 물방울이 늘어나며 다음 줄로 흘러가 다시 둥글게 맺힌다. 가장 모던' },
]

const SEASON_LABEL: Record<Season, string> = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' }

function SeasonMark({ season }: { season: Season }) {
  if (season === 'winter')
    return (
      <svg viewBox="-12 -12 24 24" className="rms-mark rms-mark--snow">
        {[0, 60, 120].map((r) => (
          <g key={r} transform={'rotate(' + r + ')'}>
            <line x1="0" y1="-10" x2="0" y2="10" />
            <path d="M-3 -7 L0 -4.5 L3 -7 M-3 7 L0 4.5 L3 7" fill="none" />
          </g>
        ))}
      </svg>
    )
  if (season === 'spring')
    return (
      <svg viewBox="-12 -12 24 24" className="rms-mark">
        {[0, 72, 144, 216, 288].map((r) => (
          <ellipse key={r} cx="0" cy="-6" rx="4.2" ry="6" transform={'rotate(' + r + ')'} fill="#f7b8cb" />
        ))}
        <circle r="2.6" fill="#ee8aa9" />
      </svg>
    )
  if (season === 'summer')
    return (
      <svg viewBox="-12 -12 24 24" className="rms-mark">
        {[0, 120, 240].map((r) => (
          <path key={r} transform={'rotate(' + r + ')'} d="M0 0 C-6 -3 -7 -10 -2.6 -10.6 C-0.6 -10.8 0 -9 0 -8 C0 -9 0.6 -10.8 2.6 -10.6 C7 -10 6 -3 0 0 Z" fill="#5fb36a" />
        ))}
        <path d="M0 0 Q3 6 2 11" stroke="#4a9a55" strokeWidth="1.6" fill="none" />
      </svg>
    )
  return (
    <svg viewBox="0 0 24 24" className="rms-mark">
      <path d="M12 1.5 L14 7.5 L19 5.5 L17.2 10.8 L22.5 12 L17.4 14.8 L18.6 20 L13.2 17.2 L12 22.5 L10.8 17.2 L5.4 20 L6.6 14.8 L1.5 12 L6.8 10.8 L5 5.5 L10 7.5 Z" fill="#e8763c" />
      <path d="M12 22.5 L12 9" stroke="#b9531f" strokeWidth="1" />
    </svg>
  )
}

/** 손으로 그린 동그라미 — 끝이 시작점을 지나쳐 겹친다 */
const PEN_LOOP = 'M150 9 C110 1 42 3 15 17 C-3 28 9 50 60 55 C112 60 186 54 195 34 C203 15 160 4 106 6 C80 7 56 10 40 15'

function MiniRail({ v }: { v: Variant }) {
  const [active, setActive] = useState('home')
  const [season, setSeason] = useState<Season>('winter')
  const [hop, setHop] = useState(0)
  const refs = useRef<Record<string, HTMLButtonElement | null>>({})
  const [box, setBox] = useState({ top: 0, height: 50 })

  useLayoutEffect(() => {
    const el = refs.current[active]
    if (el) setBox({ top: el.offsetTop, height: el.offsetHeight })
  }, [active])

  const pick = (k: string) => {
    if (k === active) return
    setActive(k)
    setHop((h) => h + 1)
  }

  const blobTop = box.top + (box.height - 38) / 2

  let overlay: ReactNode = null
  if (v === 'a')
    overlay = (
      <div className="rms-leaf-pos" style={{ transform: 'translateY(' + (box.top + 2) + 'px)' }}>
        <span key={hop} className={'rms-leaf' + (hop ? ' is-hop' : '')}>
          <SeasonMark season={season} />
        </span>
      </div>
    )
  if (v === 'b')
    overlay = (
      <>
        <div className="rms-beam" style={{ height: box.top + box.height + 40 }} />
        <div className="rms-pool" style={{ transform: 'translateY(' + box.top + 'px)', height: box.height }} />
      </>
    )
  if (v === 'c')
    overlay = <div className="rms-tab" style={{ transform: 'translateY(' + box.top + 'px)', height: box.height }} />
  if (v === 'e')
    overlay = (
      <div className="rms-goo" aria-hidden>
        <span className="rms-blob rms-blob--head" style={{ transform: 'translateY(' + blobTop + 'px)' }} />
        <span className="rms-blob rms-blob--tail" style={{ transform: 'translateY(' + blobTop + 'px)' }} />
      </div>
    )

  return (
    <div className="rms-col">
      <div className={'rms-frame rms-v-' + v}>
        <aside className="rms-rail">
          <nav className="rms-nav">
            {overlay}
            {SECTIONS.map((sec, si) => (
              <div key={sec.label} className="rms-sec">
                <span className={'rms-sec-label' + (si ? ' pt' : '')}>{sec.label}</span>
                {sec.items.map(({ key, label, Icon, status }) => {
                  const on = key === active
                  return (
                    <button
                      key={key}
                      ref={(el) => { refs.current[key] = el }}
                      className={'rms-item' + (on ? ' is-on' : '')}
                      onClick={() => pick(key)}
                    >
                      {v === 'now' && on && <span className="rail-brush" aria-hidden />}
                      <span className={'rms-glyph' + (v === 'now' && on ? ' rail-seal seal-marker' : '')}>
                        <Icon size={v === 'now' && on ? 22 : 26} weight={on ? (v === 'now' || v === 'a' || v === 'b' ? 'duotone' : 'fill') : 'bold'} />
                      </span>
                      <span className="rms-text">
                        <span className="rms-label">
                          {label}
                          {v === 'd' && on && (
                            <svg key={hop} className="rms-pen" viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden>
                              <path d={PEN_LOOP} pathLength={1} />
                            </svg>
                          )}
                        </span>
                        {status && <span className="rms-status">{status}</span>}
                      </span>
                    </button>
                  )
                })}
              </div>
            ))}
          </nav>
        </aside>
        {v === 'c' && (
          <div className="rms-canvas" aria-hidden>
            <i /><i /><i /><i />
          </div>
        )}
      </div>
      {v === 'a' && (
        <div className="rms-seasons">
          {(Object.keys(SEASON_LABEL) as Season[]).map((s) => (
            <button key={s} className={s === season ? 'is-on' : ''} onClick={() => { setSeason(s); setHop((h) => h + 1) }}>
              {SEASON_LABEL[s]}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function RailMenuSian() {
  const { theme, toggleTheme } = useTheme()
  return (
    <div className="rms-page">
      <svg width="0" height="0" className="absolute" aria-hidden>
        <filter id="rail-rough" x="-5%" y="-30%" width="110%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035 0.09" numOctaves="2" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="9" />
        </filter>
        <filter id="rms-goo">
          <feGaussianBlur in="SourceGraphic" stdDeviation="6" />
          <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" />
        </filter>
      </svg>
      <header className="rms-head">
        <div>
          <h1>레일 ‘지금 있는 메뉴’ 표시 시안</h1>
          <p>각 칸의 메뉴를 눌러 보세요. 옮겨 가는 움직임까지 보여요.</p>
        </div>
        <button className="rms-theme" onClick={toggleTheme}>{theme === 'dark' ? '라이트로 보기' : '다크로 보기'}</button>
      </header>
      <div className="rms-grid">
        {PANELS.map((p) => (
          <section key={p.v} className="rms-panel">
            <h2>{p.title}</h2>
            <p>{p.note}</p>
            <MiniRail v={p.v} />
          </section>
        ))}
      </div>
    </div>
  )
}
