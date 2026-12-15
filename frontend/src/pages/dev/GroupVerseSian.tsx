/**
 * /dev/group-verse — 기도방 오늘 탭 '오늘의 말씀' 섹션 시안(2026-12-15).
 * 문제: 첫 두 어절("주께서 심지가")만 거대한 검정 명조 + 형광펜 밑줄 → 말이 끊기고, 위 섹션들(고딕 900·파랑 숫자)과 결이 다름.
 * ?v=all(기본) · now(지금) · a(한 문장 문법) · b(새벽빛 편지) · c(등불 한 줄)   &w=m(모바일 폭)
 * 라이트·다크는 앱의 주간/야간 모드 단추로 바꿔 본다. 위아래 섹션은 이음새 확인용.
 */
import { useSearchParams } from 'react-router-dom'
import type { ReactNode } from 'react'
import { Kicker } from '../Groups/components/GroupRoomUi'
import { useInView } from '../Groups/utils/roomMotion'
import '../Groups/groupRoom.css'
import './groupVerseSian.css'

const V = {
  theme: '평안이 필요할 때',
  text: '주께서 심지가 견고한 자를 평강하고 평강하도록 지키시리니 이는 그가 주를 신뢰함이니이다',
  ref: '이사야 26:3',
}
/** 새 끊기 — 첫 7어절 안에서 연결어미(고/니/며/라/요/다)로 끝나는 곳까지 = 한 호흡 */
const splitBreath = (text: string): [string, string] => {
  const w = text.trim().split(/\s+/)
  let cut = -1
  for (let i = 1; i < Math.min(7, w.length); i++) {
    if (/[라니고며요다],?$/.test(w[i])) {
      cut = i
      break
    }
  }
  if (cut < 0) cut = Math.ceil(w.length / 2) - 1
  return [w.slice(0, cut + 1).join(' '), w.slice(cut + 1).join(' ')]
}
const [HEAD, REST] = splitBreath(V.text)

const Foot = () => (
  <div className="gr-verse-foot">
    <span className="gr-ref">{V.ref}</span>
    <span className="gr-link">이 상황의 말씀 더 보기 →</span>
  </div>
)

/* 지금 */
const Now = () => {
  const [ref, inView] = useInView()
  return (
    <section ref={ref} className={`gr-sec gr-verse ${inView ? 'is-in' : ''}`}>
      <Kicker>오늘의 말씀 · {V.theme}</Kicker>
      <p className="gr-serif gr-verse-head">
        <mark>주께서 심지가</mark>
      </p>
      <p className="gr-serif gr-verse-rest">견고한 자를 평강하고 평강하도록 지키시리니 이는 그가 주를 신뢰함이니이다</p>
      <Foot />
    </section>
  )
}

/* A — 한 문장 문법: 위 섹션과 같은 고딕, 한 호흡 전체를 큰 글자로, 강조는 밑줄 대신 파란 글자 */
const A = () => {
  const [ref, inView] = useInView()
  return (
    <section ref={ref} className={`gr-sec gvA ${inView ? 'is-in' : ''}`}>
      <Kicker>오늘의 말씀 · {V.theme}</Kicker>
      <p className="gvA-head">
        {HEAD.split(' ').map((w, i, arr) => (
          <span key={i} style={{ animationDelay: `${i * 70}ms` }}>
            {i === arr.length - 1 ? <em>{w}</em> : w}{' '}
          </span>
        ))}
      </p>
      <p className="gvA-rest">{REST}</p>
      <Foot />
    </section>
  )
}

/* B — 새벽빛 편지: 이 섹션만 은은한 새벽 판, 큰 여는 따옴표, 구절 전체 명조 한 덩어리 */
const B = () => {
  const [ref, inView] = useInView()
  return (
    <section ref={ref} className={`gr-sec gvB-wrap ${inView ? 'is-in' : ''}`}>
      <Kicker>오늘의 말씀 · {V.theme}</Kicker>
      <div className="gvB">
        <span className="gvB-quote gr-serif" aria-hidden>
          “
        </span>
        <p className="gr-serif gvB-text">
          <b>{HEAD}</b> {REST}
        </p>
        <p className="gvB-ref">— {V.ref}</p>
      </div>
      <div className="gr-verse-foot gvB-foot">
        <span />
        <span className="gr-link">이 상황의 말씀 더 보기 →</span>
      </div>
    </section>
  )
}

/* C — 등불 한 줄: 왼쪽 가는 금빛 심지 선 + 명조, 한 호흡씩 줄 바꿈, 첫 호흡만 짙게 */
const C = () => {
  const [ref, inView] = useInView()
  const lines = [HEAD, ...REST.split(/(?<=리니|니이다)\s+/)]
  return (
    <section ref={ref} className={`gr-sec gvC-wrap ${inView ? 'is-in' : ''}`}>
      <Kicker>오늘의 말씀 · {V.theme}</Kicker>
      <blockquote className="gvC">
        {lines.map((l, i) => (
          <span key={i} className={`gr-serif gvC-line ${i === 0 ? 'is-first' : ''}`} style={{ animationDelay: `${i * 220}ms` }}>
            {l}
          </span>
        ))}
        <cite className="gvC-ref">{V.ref}</cite>
      </blockquote>
      <div className="gr-verse-foot">
        <span />
        <span className="gr-link">이 상황의 말씀 더 보기 →</span>
      </div>
    </section>
  )
}

const OPTS: Record<string, { label: string; desc: string; el: ReactNode }> = {
  now: { label: '지금', desc: '첫 두 어절만 거대한 검정 명조 + 형광펜 밑줄', el: <Now /> },
  a: {
    label: 'A · 한 문장 문법(일관성)',
    desc: '위 섹션들과 같은 고딕 900. 끊긴 두 어절 대신 한 호흡 전체를 크게, 강조는 밑줄 대신 파란 글자(“오늘 N명” 과 같은 규칙)',
    el: <A />,
  },
  b: {
    label: 'B · 새벽빛 편지(감성)',
    desc: '이 섹션만 은은한 새벽 판. 큰 파란 여는 따옴표 + 구절 전체를 명조 한 덩어리로, 장절은 편지 서명처럼',
    el: <B />,
  },
  c: {
    label: 'C · 등불 한 줄(감성+절제)',
    desc: '상자 없이 왼쪽 가는 금빛 선 하나. 명조를 한 호흡씩 줄 바꿔 시처럼, 첫 호흡만 짙게. 들어올 때 한 줄씩 떠오름',
    el: <C />,
  },
}

const Neighbor = ({ kicker, children }: { kicker: string; children: ReactNode }) => (
  <section className="gr-sec gv-ghost">
    <Kicker>{kicker}</Kicker>
    {children}
  </section>
)

export default function GroupVerseSian() {
  const [sp] = useSearchParams()
  const v = sp.get('v') ?? 'all'
  const keys = v === 'all' ? Object.keys(OPTS) : [v]
  const narrow = sp.get('w') === 'm'
  return (
    <div className="gv-page">
      <h1 className="gv-title">기도방 ‘오늘의 말씀’ 시안</h1>
      <div className={`gv-grid ${narrow ? 'is-narrow' : ''}`}>
        {keys.map((k) => (
          <div key={k} className="gv-col">
            <p className="gv-label">{OPTS[k].label}</p>
            <p className="gv-desc">{OPTS[k].desc}</p>
            <div className="gr-room gv-frame">
              <Neighbor kicker="이번 주의 이름 · 중보 릴레이">
                <p className="gr-lead">한 주 동안 우리 모두 이 이름을 부르며 기도해요</p>
              </Neighbor>
              {OPTS[k].el}
              <Neighbor kicker="함께 기도할 제목">
                <p className="gr-lead">어머니 수술이 잘 끝나도록</p>
              </Neighbor>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
