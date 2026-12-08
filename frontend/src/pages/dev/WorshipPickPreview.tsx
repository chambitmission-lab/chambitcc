import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import './worshipPickPreview.css'

/**
 * /#/dev/worship-pick — /worship "몇 시에 오실래요?" 시간 고르기 영역만 다시 짠 시안 (2026-12-08 3차).
 *   ?v=a 등불 넷 · b 주일 아침 길(해가 미끄러짐) · c 주보 순서지 · all 나란히
 * 지난 반려 교훈: 카드 N칸 뼈대 그대로 금지 · 고를 때 한 번 움직임 · 정보는 줄이고 크게 · 지난 예배 흐리게 금지.
 * 영역 바깥(제목·히어로·아침 길)은 건드리지 않는다. 표본 4예배만 쓴다.
 */

interface Svc { id: number; order: string; name: string; min: number }
const SVCS: Svc[] = [
  { id: 1, order: '1부', name: '이른예배', min: 7 * 60 + 30 },
  { id: 2, order: '2부', name: '밝은예배', min: 9 * 60 + 20 },
  { id: 3, order: '3부', name: '깊은예배', min: 11 * 60 + 20 },
  { id: 4, order: '4부', name: '열린예배', min: 13 * 60 + 30 },
]

const ap = (m: number) => (m < 720 ? '오전' : m < 780 ? '낮' : '오후')
const clock = (m: number) => {
  const h = Math.floor(m / 60) % 12 || 12
  return `${h}:${String(m % 60).padStart(2, '0')}`
}
const Time = ({ m }: { m: number }) => (
  <>
    <em>{ap(m)}</em>
    {clock(m)}
  </>
)

/* ── A. 등불 넷 ─────────────────────────────
 * 히어로 "자리 하나 비워둘게요"에 이어 — 고른 시간에 등불이 켜진다. 줄에 매달린 선화 등불, 고를 때 한 번 점화 */
const Lamp = () => (
  <svg className="wpk-lamp-svg" viewBox="0 0 64 96" aria-hidden="true">
    <path className="wpk-lamp-hook" d="M32 0v12" />
    <path className="wpk-lamp-ring" d="M27 16a5 5 0 0 1 10 0" />
    <path className="wpk-lamp-cap" d="M18 30 L24 18 H40 L46 30 Z" />
    <rect className="wpk-lamp-glass" x="17" y="30" width="30" height="40" rx="7" />
    <g className="wpk-lamp-flame">
      <path className="wpk-lamp-flame-out" d="M32 38c5 7 7 11 7 16a7 7 0 0 1-14 0c0-5 2-9 7-16z" />
      <path className="wpk-lamp-flame-in" d="M32 47c2.4 3.4 3.4 5.4 3.4 7.6a3.4 3.4 0 0 1-6.8 0c0-2.2 1-4.2 3.4-7.6z" />
    </g>
    <path className="wpk-lamp-wick" d="M32 60v5" />
    <path className="wpk-lamp-base" d="M15 70h34l-4 8H19z" />
  </svg>
)

function PickLamps() {
  const [on, setOn] = useState(3)
  const s = SVCS.find((x) => x.id === on)!
  return (
    <div className="wpk-a">
      <svg className="wpk-a-wire" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 1 Q 25 7 50 5 T 100 1" />
      </svg>
      <div className="wpk-a-row" role="radiogroup" aria-label="몇 시에 오실래요?">
        {SVCS.map((x) => (
          <button
            key={x.id}
            type="button"
            role="radio"
            aria-checked={x.id === on}
            className={`wpk-a-item${x.id === on ? ' is-on' : ''}`}
            onClick={() => setOn(x.id)}
          >
            <span className="wpk-a-glow" aria-hidden="true" />
            <Lamp />
            <span className="wpk-a-order"><b>{x.order}</b><i> · </i>{x.name}</span>
            <span className="wpk-a-clock"><Time m={x.min} /></span>
          </button>
        ))}
      </div>
      <p className="wpk-a-say" key={on}>
        <b>{s.order} {s.name}</b>, <b><Time m={s.min} /></b>에 등불 켜두고 기다릴게요
      </p>
    </div>
  )
}

/* ── B. 주일 아침 길 ─────────────────────────
 * 칸 대신 7시~2시 한 줄 길. 고르면 빛방울(해)이 그 자리로 미끄러지고, 아래 큰 숫자 하나 + 마치는 시각 */
const pos = (m: number) => 10 + 80 * ((m - 7 * 60) / (7 * 60))
const HOURS = [7, 8, 9, 10, 11, 12, 13, 14]

function PickTrack() {
  const [on, setOn] = useState(3)
  const s = SVCS.find((x) => x.id === on)!
  return (
    <div className="wpk-b">
      <div className="wpk-b-track" role="radiogroup" aria-label="몇 시에 오실래요?">
        <span className="wpk-b-road" aria-hidden="true" />
        {HOURS.map((h) => (
          <span key={h} className="wpk-b-tick" style={{ left: `${pos(h * 60)}%` }} aria-hidden="true">
            <i />
            <span>{h > 12 ? h - 12 : h}시</span>
          </span>
        ))}
        <span className="wpk-b-sun" style={{ left: `${pos(s.min)}%` }} aria-hidden="true" />
        {SVCS.map((x) => (
          <button
            key={x.id}
            type="button"
            role="radio"
            aria-checked={x.id === on}
            className={`wpk-b-stop${x.id === on ? ' is-on' : ''}`}
            style={{ left: `${pos(x.min)}%` }}
            onClick={() => setOn(x.id)}
          >
            <span className="wpk-b-stop-order">{x.order}</span>
            <span className="wpk-b-stop-clock">{clock(x.min)}</span>
            <span className="wpk-b-stop-dot" aria-hidden="true" />
          </button>
        ))}
      </div>
      <div className="wpk-b-read" key={on}>
        <p className="wpk-b-read-name">{s.order} · {s.name}</p>
        <p className="wpk-b-read-clock"><Time m={s.min} /></p>
        <p className="wpk-b-read-end">
          마치면 <b><Time m={s.min + 60} /></b>쯤이에요
        </p>
      </div>
    </div>
  )
}

/* ── C. 주보 순서지 ─────────────────────────
 * 주보에 늘 있던 예배 시간표 그대로 — 이름 ··· 시각 점선 줄. 고르면 '이 시간' 도장이 쿵 찍힌다 */
function PickBulletin() {
  const [on, setOn] = useState(3)
  return (
    <div className="wpk-c">
      <p className="wpk-c-head"><span>주일 예배</span><span>모두 본당</span></p>
      <div className="wpk-c-list" role="radiogroup" aria-label="몇 시에 오실래요?">
        {SVCS.map((x) => (
          <button
            key={x.id}
            type="button"
            role="radio"
            aria-checked={x.id === on}
            className={`wpk-c-row${x.id === on ? ' is-on' : ''}`}
            onClick={() => setOn(x.id)}
          >
            <span className="wpk-c-order">{x.order}</span>
            <span className="wpk-c-name">{x.name}</span>
            <span className="wpk-c-dots" aria-hidden="true" />
            <span className="wpk-c-clock"><Time m={x.min} /></span>
            {x.id === on && <span className="wpk-c-stamp" aria-hidden="true">이 시간</span>}
          </button>
        ))}
      </div>
    </div>
  )
}

const VARIANTS = {
  a: { label: 'A 등불 넷', el: PickLamps },
  b: { label: 'B 주일 아침 길', el: PickTrack },
  c: { label: 'C 주보 순서지', el: PickBulletin },
} as const
type V = keyof typeof VARIANTS

function Panel({ v, narrow }: { v: V; narrow?: boolean }) {
  const El = VARIANTS[v].el
  return (
    <div className={`wpk-panel worship-season--winter${narrow ? ' is-narrow' : ''}`}>
      <h2 className="wpk-h2">몇 시에 오실래요?</h2>
      <El />
    </div>
  )
}

export default function WorshipPickPreview() {
  const [sp, setSp] = useSearchParams()
  const raw = sp.get('v') ?? 'all'
  const list: V[] = raw in VARIANTS ? [raw as V] : (Object.keys(VARIANTS) as V[])
  return (
    <div className="wpk-page">
      <nav className="wpk-nav">
        {(['all', 'a', 'b', 'c'] as const).map((k) => (
          <button key={k} type="button" className={raw === k ? 'is-on' : ''} onClick={() => setSp({ v: k })}>
            {k === 'all' ? '나란히' : VARIANTS[k].label}
          </button>
        ))}
        <span className="wpk-nav-hint">눌러서 시간을 바꿔 보세요 — 고를 때 한 번 움직여요</span>
      </nav>
      {list.map((v) => (
        <section key={v} className="wpk-sec">
          <p className="wpk-sec-label">{VARIANTS[v].label}</p>
          <div className="wpk-pair">
            <div className="wpk-pc"><Panel v={v} /></div>
            <div className="wpk-mo"><Panel v={v} narrow /></div>
          </div>
        </section>
      ))}
    </div>
  )
}
