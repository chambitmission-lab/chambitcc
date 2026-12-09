// 사역과 섬김 · 제자리(RE:) 캠페인 탭 — 2022년 회복 캠페인 (옛 홈페이지 '제자RE 캠페인 사역')
// 2026-12-04 전면 개편: 담임목사 편지를 캠페인 페이지처럼 다섯 장면으로 읽힌다.
//   ① 포스터 — 네 색 'RE:' 키 비주얼, '제자리' 의 '리'가 'RE:' 로 바뀐다
//   ② 무너진 자리 — 비뚤게 쓰러진 네 자리(예배·교육·교제·훈련)가 화면에 들어오면 제자리로 맞춰진다
//   ③ 외침 — 편지의 한가운데 "안 된다고 하지 마십시오"
//   ④ 답장(Re:) — 편지 원문을 메일 답장 형식으로(편지가 'Re:' 이야기로 시작하므로)
//   ⑤ 네 가지 회복 — "영상에서 → 현장으로" 처럼 앞말을 긋고 뒷말로 건너가는 큰 글씨 + 지금 함께할 곳
// 내용은 원문 그대로(숫자·문구 임의 추가 금지). 원문 네 색(주황·파랑·초록·노랑)이 갈래 표시다.
// 동작 줄이기가 켜져 있으면 처음부터 맞춰진 상태로 보인다(campaign.css).
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { SignatureLine } from '../../components/common/SignatureLine'
import { ArrowRight, Church, GraduationCap, Handshake, Plant, type Icon } from '../../components/icons/phosphor'
import './campaign.css'

const LETTER: string[] = [
  "이메일을 보낼 때면 보낸 글에 대한 답장란에 'Re:'가 있습니다. 아마도 응답이라는 'Reply'의 약자일 겁니다. 그런데 요즘 우리 사회에서 언제부터인가 'Re:'라는 말을 많이 사용하고 있습니다. 코로나19로 무너졌던 것을 다시금 회복해 보자는 의미로 생각됩니다.",
  '교회는 어떤가요? 지난 2년 이상의 시간 동안 교회는 많은 것을 잃어버렸습니다. 세상의 과도한 억측과 오해로 인해 혹자는 60,000여 한국교회 중 10,000여 교회가 문을 닫거나 교회로서의 사명을 감당하지 못하게 되었다고 합니다. 코로나19의 쓰나미가 한국교회에 가져온 상처는 너무나 큽니다.',
  '우리 참빛교회도 지난 2년 이상의 시간 동안 코로나19와 교회 내부의 깊은 아픔으로 많은 것을 잃어버렸습니다. 예배, 교제, 교육, 훈련 등이 무너졌습니다. 성도들의 마음속에 영적인 패배감도 가득했습니다.',
  '이제 이 모든 무너졌던 것을 회복해야겠습니다. 그리고 회복을 넘어 참빛교회 제2의 부흥을 꿈꿔야겠습니다. 이를 위해 제자리(제자RE:) 캠페인을 시작합니다. 그동안 잃어버린 모든 것은 이제 제자리를 찾아야 합니다. "안 된다"고 하지 마십시오. "아직은 멀었다"는 말도 하지 마십시오. 주님과 함께, 성도들과 함께 다시 해 봅시다. 주님이 우리와 함께하실 것입니다.',
]

type Pillar = {
  key: string
  tag: string
  pair: string
  en: string
  /** 슬로건 "영상에서 현장으로!" 를 앞말·뒷말로 나눈 것 */
  from: string
  to: string
  lines: string[]
  note?: string
  icon: Icon
  /** 원문 색 */
  color: string
  /** 지금 이 자리에 함께할 수 있는 앱 화면 */
  go: { to: string; label: string }
}

const PILLARS: Pillar[] = [
  {
    key: 'worship',
    tag: '예배',
    pair: '대그룹',
    en: 'Worship',
    from: '영상',
    to: '현장',
    lines: ['코로나 전 예배의 자리를 회복합시다.', '서로서로 권면하고 돌아보아 빈자리를 채웁시다.', '6월부터 주일 1부 이른 예배를 회복합니다.'],
    icon: Church,
    color: '#e8582f',
    go: { to: '/worship', label: '예배 시간 보기' },
  },
  {
    key: 'education',
    tag: '교육',
    pair: '다음세대',
    en: 'Education',
    from: '오늘',
    to: '내일',
    lines: ['교육부서의 현장 예배를 회복합시다.', '부모(가정)와 교사(교회)가 함께합시다.', '내일(다음세대)을 꿈꾸며 헌신합시다.'],
    note: '가정에서 영상으로 예배드리는 자녀들을 교회학교 예배 현장으로 보내 주십시오.',
    icon: GraduationCap,
    color: '#2f9ee8',
    go: { to: '/education', label: '교육부서 보기' },
  },
  {
    key: 'relationship',
    tag: '교제',
    pair: '소그룹',
    en: 'Relationship',
    from: '격리',
    to: '결합',
    lines: [
      '교회의 각종 소그룹 모임(구역, 봉사부서, 기관 등)을 다시 시작합시다.',
      '소그룹에 소외된 지체가 없도록 권하여 함께 이끌어 주세요.',
      '구역모임 현황을 매주 보고해 주시고 성도의 교제를 사진으로 남겨 주세요.',
    ],
    icon: Handshake,
    color: '#4fae3c',
    go: { to: '/groups', label: '소그룹 보기' },
  },
  {
    key: 'discipleship',
    tag: '훈련',
    pair: '제자',
    en: 'Discipleship',
    from: '정체',
    to: '성장',
    lines: [
      '제자 되고 제자 삼기 — 배우고 가르쳐야 합니다.',
      '신앙 성장을 위해 교회에서 제공하는 각종 훈련에 동참합시다.',
      '훈련과 봉사의 균형을 이루는 참빛 성도가 됩시다.',
    ],
    note: '봉사부서에 사역자가 필요합니다. 자원하여 동참해 주시기 바랍니다.',
    icon: Plant,
    color: '#d39a0c',
    go: { to: '/serve?tab=service', label: '봉사부서 보기' },
  },
]

/** 화면에 한 번 들어오면 true — 장면 연출의 방아쇠. IntersectionObserver 가 없으면 바로 true */
const useSeen = <T extends Element>(threshold = 0.35) => {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true)
          io.disconnect()
        }
      },
      { threshold },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [seen, threshold])
  return [ref, seen] as const
}

const tint = (color: string) => ({ '--rc': color }) as CSSProperties

/* ① 포스터 — RE: 퍼즐: 잃어버린 조각이 날아와 제자리에 끼워진다.
   글자 = SVG <text>. 조각 = 글자 ∩ 조각 모양(clipPath), 홈 = 글자 − 조각 모양(mask), 이음선 = 조각 테두리 ∩ 글자.
   조각 모양이 글리프 밖으로 나가도 글자 잉크 부분만 보이므로 글꼴 치수가 조금 달라도 무너지지 않는다.
   좌표: 글자 크기 100, 기준선 y=80. E 의 x 는 R 의 실제 폭을 재서 놓는다. */
const PIECE_R = 'M-6 44 H10.5 A5 5 0 1 1 20.5 44 H27 V90 H-6 Z' // R 기둥 아래 — 위로 작은 혹, 오른쪽 끝은 기둥 바로 밖(다리 안 건드림)
const PIECE_E = 'M27 28 H70 V60 H27 V49 A5 5 0 1 1 27 39 Z' // E 가운데 팔 — 기둥 속으로 작은 혹

const LetterPiece = ({ ch, x, color, piece, uid, cls }: { ch: string; x: number; color: string; piece: string; uid: string; cls: string }) => {
  const text = (
    <text x={0} y={80}>
      {ch}
    </text>
  )
  return (
    <g transform={`translate(${x} 0)`} className={`rc-l ${cls}`} style={tint(color)}>
      <defs>
        <mask id={`${uid}-m`} maskUnits="userSpaceOnUse" x={-20} y={-20} width={160} height={140}>
          <rect x={-20} y={-20} width={160} height={140} fill="#fff" />
          <path d={piece} fill="#000" />
        </mask>
        <clipPath id={`${uid}-p`}>
          <path d={piece} />
        </clipPath>
        <clipPath id={`${uid}-t`}>{text}</clipPath>
      </defs>
      {/* 홈 난 글자 */}
      <g mask={`url(#${uid}-m)`} className="rc-l-body">
        {text}
      </g>
      {/* 이음선 — 끼워진 뒤 글자 안에만 가늘게 남는다 */}
      <g clipPath={`url(#${uid}-t)`}>
        <path d={piece} className="rc-seam" />
      </g>
      {/* 떨어져 나간 조각 */}
      <g className="rc-piece">
        <g clipPath={`url(#${uid}-p)`} className="rc-l-body">
          {text}
        </g>
      </g>
    </g>
  )
}

const PuzzleRE = () => {
  const uid = useId().replace(/:/g, '')
  const measureRef = useRef<SVGTextElement>(null)
  const [rw, setRw] = useState(70)
  const [ew, setEw] = useState(60)
  const [run, setRun] = useState(0)
  useLayoutEffect(() => {
    const el = measureRef.current
    if (!el) return
    const measure = () => {
      const spans = el.querySelectorAll('tspan')
      const a = (spans[0] as SVGTextContentElement | undefined)?.getComputedTextLength?.()
      const b = (spans[1] as SVGTextContentElement | undefined)?.getComputedTextLength?.()
      if (a) setRw(a)
      if (b) setEw(b)
    }
    measure()
    // 웹폰트가 늦게 오면 폭이 바뀐다
    document.fonts?.ready.then(measure).catch(() => {})
  }, [])
  const gap = -1 // 두 글자가 살짝 붙는 결(R 폭은 자간 0 으로 잰 실제 폭)
  const ex = rw + gap
  const w = Math.ceil(ex + ew + 2)
  return (
    <svg
      key={run}
      className="rc-re-svg"
      viewBox={`-4 0 ${w + 4} 84`}
      style={{ width: `${((w + 4) / 84) * 0.84}em` }}
      onClick={() => setRun((n) => n + 1)}
      aria-hidden
    >
      <text ref={measureRef} x={0} y={80} className="rc-measure">
        <tspan>R</tspan>
        <tspan>E</tspan>
      </text>
      <LetterPiece ch="R" x={0} color={PILLARS[0].color} piece={PIECE_R} uid={`${uid}r`} cls="rc-l--r" />
      <LetterPiece ch="E" x={ex} color={PILLARS[1].color} piece={PIECE_E} uid={`${uid}e`} cls="rc-l--e" />
    </svg>
  )
}

const Poster = () => (
  <section className="rc-poster" aria-labelledby="rc-title">
    <div className="rc-poster-re" aria-hidden>
      <PuzzleRE />
      <span className="rc-colon">
        <i style={tint(PILLARS[2].color)} />
        <i style={tint(PILLARS[3].color)} />
      </span>
    </div>
    <div className="rc-poster-body">
      <p className="rc-eyebrow">2022 회복(Restoration) 캠페인</p>
      <h2 id="rc-title" className="rc-title">
        <span className="sr-only">참빛교회 제자리(RE:) 캠페인</span>
        <span aria-hidden>
          제자
          <span className="rc-swap">
            <span className="rc-swap-a">리</span>
            <span className="rc-swap-b">RE:</span>
          </span>
        </span>
      </h2>
      <p className="rc-sub">잃어버린 자리마다, 다시 제자리로.</p>
      <blockquote className="rc-verse font-serif-kr">
        “만군의 하나님이여 우리를 회복하여 주시고 주의 얼굴의 광채를 비추사 우리가 구원을 얻게 하소서.”
        <cite>시편 80:7</cite>
      </blockquote>
    </div>
    <div className="rc-bands" aria-hidden>
      {PILLARS.map((p) => (
        <span key={p.key} style={tint(p.color)} />
      ))}
    </div>
  </section>
)

/* ② 무너진 자리 → 제자리 */
const Fallen = () => {
  const [ref, seen] = useSeen<HTMLElement>(0.45)
  return (
    <section ref={ref} className={`rc-fallen${seen ? ' is-in' : ''}`} aria-labelledby="rc-fallen-h">
      <p className="rc-kicker">지난 2년 이상의 시간 동안</p>
      <h3 id="rc-fallen-h" className="rc-h">
        예배, 교제, 교육, 훈련이
        <br />
        무너졌습니다.
      </h3>

      <div className="rc-stats">
        <div>
          {/* 편지가 '혹자는 …라고 합니다'로 옮긴 말 — 통계처럼 세우지 않고 인용으로 밝힌다(카운트업 없음) */}
          <b>
            1만<small>여 교회</small>
          </b>
          <span>
            “혹자는 60,000여 한국교회 중 10,000여 교회가 문을 닫거나 교회로서의 사명을 감당하지 못하게 되었다고 합니다.”
            <em className="rc-stat-src">편지 중</em>
          </span>
        </div>
        <div>
          <b>
            2<small>년 이상</small>
          </b>
          <span>코로나19와 교회 내부의 깊은 아픔으로 많은 것을 잃어버린 시간</span>
        </div>
      </div>

      <div className="rc-slots" role="list" aria-label="회복할 네 자리">
        {PILLARS.map((p, i) => {
          const PillarIcon = p.icon
          return (
            <div key={p.key} role="listitem" className={`rc-slot rc-slot--${i}`} style={tint(p.color)}>
              <span className="rc-slot-ghost" aria-hidden />
              <span className="rc-slot-tile">
                <span className="rc-slot-ico">
                  <PillarIcon size={20} weight="bold" />
                </span>
                <span className="rc-slot-txt">
                  <b>{p.tag}</b>
                  <small>
                    {p.en} · {p.pair}
                  </small>
                </span>
                <PillarIcon size={84} weight="duotone" className="rc-slot-mark" aria-hidden />
              </span>
            </div>
          )
        })}
      </div>
      <p className="rc-after">
        그동안 잃어버린 모든 것은
        <br />
        이제 <b>제자리</b>를 찾아야 합니다.
      </p>
    </section>
  )
}

/* ③ 외침 */
const Shout = () => {
  const [ref, seen] = useSeen<HTMLElement>(0.5)
  return (
    <section ref={ref} className={`rc-shout${seen ? ' is-in' : ''}`}>
      <p className="rc-shout-line">
        <s>“안 된다”</s>고 하지 마십시오.
      </p>
      <p className="rc-shout-line">
        <s>“아직은 멀었다”</s>는 말도 하지 마십시오.
      </p>
      <p className="rc-shout-go">
        주님과 함께, 성도들과 함께
        <br />
        <strong>다시 해 봅시다.</strong>
      </p>
    </section>
  )
}

/* ④ 답장 — 편지 원문을 편지지에. 문단마다 작은 제목(흐름 안내), 글은 한 글자도 바꾸지 않고
   네 자리 낱말만 갈래 색, 다짐 문장만 굵게. */
type Mark = { t: string; color?: string; strong?: boolean }
const LETTER_LABELS = ['Re:의 뜻', '교회가 잃은 것', '우리 교회의 아픔', '다시, 제자리로']
const LETTER_MARKS: Mark[][] = [
  [],
  [],
  PILLARS.map((p) => ({ t: p.tag, color: p.color })),
  [{ t: '그동안 잃어버린 모든 것은 이제 제자리를 찾아야 합니다.', strong: true }, { t: '다시 해 봅시다.', strong: true }],
]

/** 문단에서 표시할 말(첫 등장)을 찾아 칠한다. 원문 글자는 그대로 */
const markText = (text: string, marks: Mark[]) => {
  const hits = marks
    .map((m) => ({ m, i: text.indexOf(m.t) }))
    .filter((h) => h.i >= 0)
    .sort((x, y) => x.i - y.i)
  const out: ReactNode[] = []
  let at = 0
  hits.forEach(({ m, i }, k) => {
    if (i < at) return
    out.push(text.slice(at, i))
    out.push(
      m.strong ? (
        <strong key={k} className="rc-ltr-strong">
          {m.t}
        </strong>
      ) : (
        <b key={k} className="rc-ltr-word" style={tint(m.color ?? 'currentColor')}>
          {m.t}
        </b>
      ),
    )
    at = i + m.t.length
  })
  out.push(text.slice(at))
  return out
}

const Reply = () => (
  <section className="rc-letter" aria-labelledby="rc-letter-h">
    <header className="rc-letter-h">
      <span className="rc-stamp" aria-hidden>
        Re:
      </span>
      <div className="min-w-0">
        <h3 id="rc-letter-h">제자리(RE:) 캠페인을 시작하며</h3>
        <p>
          담임목사 안동철 <span aria-hidden>→</span>
          <span className="sr-only">이</span> 참빛교회 성도 여러분께
        </p>
      </div>
    </header>
    <ol className="rc-letter-body">
      {LETTER.map((para, i) => (
        <li key={i} className="rc-ltr-row">
          <p className="rc-ltr-label">
            <span>0{i + 1}</span>
            {LETTER_LABELS[i]}
          </p>
          <p className="rc-ltr-text font-serif-kr">{markText(para, LETTER_MARKS[i])}</p>
        </li>
      ))}
      <li className="rc-ltr-row">
        <span aria-hidden />
        {/* 서명 — 인사말(/greeting)·교회 소개(/about)와 같은 사인 잉크 */}
        <div className="rc-sign">
          <span>복있는 사람,</span>
          <span className="flex items-center">
            <SignatureLine
              text="참빛교회 담임목사 안동철"
              name="안동철"
              className="inline-block w-[5.1em] h-[2.1em] ml-[0.3em] align-middle object-contain opacity-[0.92] select-none [filter:var(--ink-glyph-filter,none)]"
            />
          </span>
        </div>
      </li>
    </ol>
  </section>
)

/* ⑤ 네 가지 회복 */
const PillarCard = ({ p, n }: { p: Pillar; n: number }) => {
  const [ref, seen] = useSeen<HTMLElement>(0.4)
  const PillarIcon = p.icon
  return (
    <article ref={ref} className={`rc-pillar${seen ? ' is-in' : ''}`} style={tint(p.color)}>
      <header className="rc-pillar-top">
        <span className="rc-pillar-no">0{n}</span>
        <span className="rc-pillar-ico">
          <PillarIcon size={22} weight="duotone" />
        </span>
        <span className="rc-pillar-tag">
          {p.tag} <i>· {p.pair}</i>
        </span>
        <span className="rc-pillar-en">{p.en}</span>
      </header>
      <h4 className="rc-shift" aria-label={`${p.from}에서 ${p.to}으로`}>
        <span className="rc-shift-from" aria-hidden>
          {p.from}
          <small>에서</small>
        </span>
        <span className="rc-shift-arrow" aria-hidden>
          <ArrowRight size={26} weight="bold" />
        </span>
        <span className="rc-shift-to" aria-hidden>
          {p.to}
          <small>으로!</small>
        </span>
      </h4>
      <ul className="rc-lines">
        {p.lines.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ul>
      {p.note && (
        <p className="rc-note">
          <b>부탁드려요</b>
          {p.note}
        </p>
      )}
      <Link to={p.go.to} className="rc-go">
        {p.go.label}
        <ArrowRight size={15} weight="bold" />
      </Link>
    </article>
  )
}

const CampaignTab = () => (
  <div className="rc">
    <Poster />
    <Fallen />
    <Shout />

    <section aria-labelledby="rc-four-h">
      <div className="rc-four-head">
        <p className="rc-kicker">회복을 넘어 제2의 부흥으로</p>
        <h3 id="rc-four-h" className="rc-h">
          네 가지 자리를
          <br className="lg:hidden" /> 회복합니다
        </h3>
      </div>
      <div className="rc-pillars">
        {PILLARS.map((p, i) => (
          <PillarCard key={p.key} p={p} n={i + 1} />
        ))}
      </div>
    </section>

    <Reply />

    <End />
  </div>
)

/* ⑤ 맺음 — 네 자리 색 띠가 '함께' 밑줄로 그어진다(네 자리가 모여 함께) */
const End = () => {
  const [ref, seen] = useSeen<HTMLElement>(0.6)
  return (
    <footer ref={ref} className={`rc-end${seen ? ' is-in' : ''}`}>
      <p className="rc-end-line font-serif-kr">
        주님이 우리와{' '}
        <span className="rc-end-with">
          함께
          <span className="rc-end-with-bands" aria-hidden>
            {PILLARS.map((p) => (
              <span key={p.key} style={tint(p.color)} />
            ))}
          </span>
        </span>
        하실 것입니다.
      </p>
      <p className="rc-end-note">
        2022년 6월에 시작한 캠페인이에요. 이후 이야기는{' '}
        <Link to="/history" className="inline-flex items-center gap-1 font-bold text-brand underline-offset-2 hover:underline">
          발자취에서 보기
          <ArrowRight size={15} weight="bold" />
        </Link>
      </p>
    </footer>
  )
}

export default CampaignTab
