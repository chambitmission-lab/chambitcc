import type { CSSProperties, ReactNode } from 'react'
import { CHANNEL_NAMES, type ChannelId } from '../Bible/Radio/catalog'
import RadioHomeCard from '../Home/components/RadioHomeCard'
import './radioHomeCompactPreview.css'

/**
 * /#/dev/radio-home-compact — 홈 라디오 배너를 지금 크기로 두고 사진만 바꾼 시안 (2026-12-26).
 * 1 소리 막대 · 2 주파수 눈금 · 3 라디오. 앱 테마와 상관없이 라이트·다크를 나란히 보인다.
 * 라디오는 생방송이 아니라 누르면 트는 것이라 '방송 중·LIVE' 라고 적지 않는다.
 */

const CHANNEL: ChannelId = 'advent'
const LINE = '밤일하던 목자들이 먼저 들었습니다'

const Close = () => (
  <button type="button" className="rhc-x" aria-label="라디오 안내 닫기">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
  </button>
)
const Words = () => (
  <div className="rhc-words">
    <p className="rhc-brand">참빛 성경 라디오</p>
    <h2>오늘의 채널, {CHANNEL_NAMES[CHANNEL]}</h2>
    <p className="rhc-line">{LINE}</p>
  </div>
)

/* 1. 소리 막대 */
const Bars = () => (
  <section className="rhc-card">
    <span className="rhc-bars" aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}</span>
    <Words /><Close />
  </section>
)

/* 2. 주파수 눈금 — 채널 이름이 눈금 위에 놓이고 바늘이 오늘 채널에 가서 선다 */
const STOPS: { c: ChannelId; at: number }[] = [{ c: 'tour', at: 15 }, { c: CHANNEL, at: 50 }, { c: 'peter', at: 85 }]
const Dial = () => (
  <section className="rhc-card is-dial">
    <Words /><Close />
    <div className="rhc-dial" aria-hidden="true">
      {STOPS.map((s) => <span key={s.c} className={s.c === CHANNEL ? 'is-now' : ''} style={{ left: s.at + '%' }}>{CHANNEL_NAMES[s.c]}</span>)}
      <div className="rhc-ticks">{Array.from({ length: 41 }, (_, i) => <i key={i} className={i % 5 === 0 ? 'is-major' : ''} />)}</div>
      <div className="rhc-needle"><b /></div>
    </div>
  </section>
)

/* 3. 라디오 — 작은 라디오에서 소리가 퍼진다 */
const Radio = () => (
  <section className="rhc-card">
    <svg className="rhc-radio" viewBox="0 0 76 68" aria-hidden="true">
      <path className="rhc-ant" d="M22 24 L46 7" />
      <g className="rhc-waves"><path d="M52 11a7 7 0 0 0 0-9" /><path d="M58 15a14 14 0 0 0 0-17" /></g>
      <rect className="rhc-body" x="4" y="22" width="68" height="42" rx="10" />
      <circle className="rhc-hole" cx="23" cy="43" r="13" />
      <circle className="rhc-cone" cx="23" cy="43" r="6" />
      <rect className="rhc-hole" x="42" y="30" width="24" height="12" rx="3" />
      <path className="rhc-hand" d="M54 31v10" />
      <circle className="rhc-hole" cx="47" cy="53" r="4" /><circle className="rhc-hole" cx="61" cy="53" r="4" />
    </svg>
    <Words /><Close />
  </section>
)

const ROWS: { name: string; note: string; card: ReactNode }[] = [
  { name: '1. 소리 막대', note: '소리가 나오는 듯 막대가 오르내린다', card: <Bars /> },
  { name: '2. 주파수 눈금', note: '바늘이 오늘의 채널을 찾아가 선다', card: <Dial /> },
  { name: '3. 라디오', note: '작은 라디오에서 소리가 퍼진다', card: <Radio /> },
]

export default function RadioHomeCompactPreview() {
  return (
    <div className="rhc">
      <div className="rhc-row">
        <h1>적용한 카드</h1>
        <p className="rhc-note">라디오 사진 위에 바늘과 불빛을 얹었다. 홈에 실제로 뜨는 카드 그대로</p>
        <div className="rhc-pair" inert>
          <div className="rhc-stage is-light"><RadioHomeCard forceTheme="light" onClose={() => {}} /></div>
          <div className="rhc-stage is-dark"><RadioHomeCard forceTheme="dark" onClose={() => {}} /></div>
        </div>
      </div>
      {ROWS.map((r) => (
        <div key={r.name} className="rhc-row">
          <h1>{r.name}</h1>
          <p className="rhc-note">{r.note}</p>
          <div className="rhc-pair">
            <div className="rhc-stage is-light">{r.card}</div>
            <div className="rhc-stage is-dark">{r.card}</div>
          </div>
        </div>
      ))}
    </div>
  )
}
