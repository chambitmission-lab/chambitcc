// 봉인 대기 화면 조각 — 정보 칩 · 봉인 다이얼 · 가려진 편지 프리뷰.

import { Fragment, useMemo } from 'react'
import type { CapsuleDetail } from '../../../types/timeCapsule'
import { formatMonthDay } from '../../../utils/date'
import { daysUntil, formatKoreanDate, sealProgress } from '../capsuleDates'
import { Icon, LockShackle } from '../capsuleIcons'
import { buildInkRing, INK_RING_R } from './inkRing'

/* ── 봉인 다이얼 = 먹 붓 링(2026-12-21 C2) ─────────────────────────
   한 바퀴 옅은 물칠(남은 길) 위에 진행률만큼 먹 붓 한 획. 가운데는 남은 밤 수를 먹 숫자로 —
   그림 속 양이 캠핑하며 밤을 세는 이야기. 붓 모양은 inkRing.ts, 필터 결은 성경 레일 #rail-rough. */
const nightsCopy = (n: number) => (n <= 0 ? '오늘 아침 열려요' : n === 1 ? '밤만 자면 열려요' : '밤 자면 열려요')

const SealDial = ({ sealedAt, openAt }: { sealedAt: string; openAt: string }) => {
  const progress = sealProgress(sealedAt, openAt)
  const ring = useMemo(() => buildInkRing(progress), [progress])
  const nights = daysUntil(openAt)
  return (
    <div className="capsule-dial" role="img" aria-label={`개봉까지 ${nights}일 남음`}>
      <svg className="capsule-dial__svg" viewBox="0 0 208 208" aria-hidden>
        <defs>
          <filter id="capsule-ring-wash" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="9" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="5" result="d" />
            <feGaussianBlur in="d" stdDeviation="1.6" />
          </filter>
          <filter id="capsule-ring-ink" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="7" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="d" />
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="2" result="g" />
            <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -0.45 1.15" result="ga" />
            <feComposite in="d" in2="ga" operator="in" result="grain" />
            <feGaussianBlur in="d" stdDeviation="1.8" result="h" />
            <feComponentTransfer in="h" result="bleed">
              <feFuncA type="linear" slope="0.32" />
            </feComponentTransfer>
            <feMerge>
              <feMergeNode in="bleed" />
              <feMergeNode in="grain" />
            </feMerge>
          </filter>
          <filter id="capsule-num-ink" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="2" seed="5" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="d" />
            <feGaussianBlur in="d" stdDeviation="1.5" result="h" />
            <feComponentTransfer in="h" result="b">
              <feFuncA type="linear" slope="0.45" />
            </feComponentTransfer>
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="d" />
            </feMerge>
          </filter>
        </defs>
        <circle className="capsule-dial__wash" cx="104" cy="104" r={INK_RING_R} fill="none" strokeWidth="11" filter="url(#capsule-ring-wash)" />
        {ring && (
          <g className="capsule-dial__ink" filter="url(#capsule-ring-ink)">
            <path d={ring.body} />
            {ring.strands.map((d, i) => (
              <path key={i} d={d} />
            ))}
            <path className="capsule-dial__ink-core" d={ring.core} />
          </g>
        )}
      </svg>
      <div className="capsule-dial__core">
        <span className="capsule-dial__label">개봉까지</span>
        {nights > 0 && <span className="capsule-dial__nights">{nights}</span>}
        <span className="capsule-dial__night-copy">{nightsCopy(nights)}</span>
      </div>
    </div>
  )
}

/* ── 봉인 제목 = 잉크 글자(2026-12-21 T1) ───────────────────────
   홈 묵상 제목(#mpl-ink·#mpl-wash·#mpl-stroke)과 같은 문법: 먹 농담 글자 + 글자 아래 옅은 붓 밑칠 +
   눌러 시작해 가늘어지는 획. 회색 칩 상자는 걷고 정보는 먹 점으로 이은 한 줄. */
const SealedTitle = ({ capsule }: { capsule: CapsuleDetail }) => {
  const facts = [
    `${formatMonthDay(capsule.sealed_at, { year: 'auto' }) || formatKoreanDate(capsule.sealed_at)} 봉인`,
    (capsule.photo_count ?? 0) > 0 ? `사진 ${capsule.photo_count}장` : null,
    capsule.has_handwriting ? '손글씨 편지' : null,
    capsule.has_audio ? '음성 편지' : null,
  ].filter((f): f is string => !!f)
  return (
    <>
      <svg width="0" height="0" className="capsule-title-defs" aria-hidden>
        <filter id="capsule-title-ink" x="-10%" y="-30%" width="120%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="3" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feGaussianBlur in="d" stdDeviation="1.2" result="h" />
          <feComponentTransfer in="h" result="bleed">
            <feFuncA type="linear" slope="0.35" />
          </feComponentTransfer>
          <feMerge>
            <feMergeNode in="bleed" />
            <feMergeNode in="d" />
          </feMerge>
        </filter>
        <filter id="capsule-title-wash" x="-5%" y="-40%" width="110%" height="180%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035 0.09" numOctaves="2" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="7" />
        </filter>
        <filter id="capsule-title-stroke" x="-5%" y="-60%" width="110%" height="220%">
          <feTurbulence type="fractalNoise" baseFrequency="0.05 0.3" numOctaves="2" seed="11" />
          <feDisplacementMap in="SourceGraphic" scale="4" />
        </filter>
        <filter id="capsule-title-dot" x="-50%" y="-50%" width="200%" height="200%">
          <feTurbulence type="fractalNoise" baseFrequency="0.3" numOctaves="1" seed="4" />
          <feDisplacementMap in="SourceGraphic" scale="2" />
        </filter>
      </svg>
      <h2 className="capsule-ink-title">
        <span className="capsule-ink-title__wash" aria-hidden>
          <i />
        </span>
        <span className="capsule-ink-title__text">{capsule.title || '봉인된 타임캡슐'}</span>
        <span className="capsule-ink-title__stroke" aria-hidden>
          <i />
        </span>
      </h2>
      <p className="capsule-ink-facts">
        {facts.map((f, i) => (
          <span key={f} className="capsule-ink-facts__item">
            {i > 0 && <span className="capsule-ink-facts__dot" aria-hidden />}
            {f}
          </span>
        ))}
      </p>
    </>
  )
}

/* ── 봉인된 편지 프리뷰(2026-12-21 L3) ──────────────────────────────
   서버가 내용을 내려주지 않는다는 사실을 화면 언어로 — 글줄은 옅은 먹 붓으로 덮이고 사진 자리는 먹 번짐.
   아래는 오늘 → 열리는 아침까지 남은 밤 징검다리(다이얼 "4밤"과 짝). */
const REDACTED_WIDTHS = ['100%', '93%', '76%', '88%', '48%']
/** 징검다리에 다 그릴 수 있는 밤 수 — 넘으면 오늘 … 마지막 사흘 … 아침으로 줄인다 */
const TRAIL_FULL = 4
const TRAIL_TAIL = 3

interface TrailNode {
  key: string
  label: string
  kind: 'today' | 'night' | 'gap' | 'goal'
}

const buildTrail = (openAt: string, nights: number): TrailNode[] => {
  const open = new Date(openAt)
  if (Number.isNaN(open.getTime()) || nights <= 0) return []
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const dayOf = (offset: number) => {
    const d = new Date(today)
    d.setDate(d.getDate() + offset)
    return d
  }
  const offsets =
    nights <= TRAIL_FULL
      ? Array.from({ length: nights - 1 }, (_, i) => i + 1)
      : Array.from({ length: TRAIL_TAIL }, (_, i) => nights - TRAIL_TAIL + i)
  const nodes: TrailNode[] = [{ key: 'today', label: '오늘', kind: 'today' }]
  if (nights > TRAIL_FULL) nodes.push({ key: 'gap', label: '', kind: 'gap' })
  let prevMonth = today.getMonth()
  const dateLabel = (d: Date) => {
    const label = d.getMonth() === prevMonth ? `${d.getDate()}일` : `${d.getMonth() + 1}월 ${d.getDate()}일`
    prevMonth = d.getMonth()
    return label
  }
  offsets.forEach((o) => nodes.push({ key: `n${o}`, label: dateLabel(dayOf(o)), kind: 'night' }))
  nodes.push({ key: 'goal', label: `${dateLabel(dayOf(nights))} 아침`, kind: 'goal' })
  return nodes
}

/** 밤 하나 — 붓으로 콕 찍은 점(오늘) / 붓으로 그린 빈 원(남은 밤) / 물칠 위 굵은 원(열리는 아침) */
const TrailMark = ({ kind }: { kind: TrailNode['kind'] }) => {
  if (kind === 'today') {
    return (
      <svg className="capsule-nights__mark" viewBox="0 0 24 24" aria-hidden>
        <g filter="url(#capsule-nights-ink)">
          <path d="M12 5.6c3.9-.2 6.6 2.6 6.4 6.3-.2 3.7-3 6.3-6.6 6.1-3.6-.1-6.1-2.9-5.9-6.4.2-3.4 2.6-5.8 6.1-6z" />
        </g>
      </svg>
    )
  }
  if (kind === 'goal') {
    return (
      <svg className="capsule-nights__mark capsule-nights__mark--goal" viewBox="0 0 32 32" aria-hidden>
        <circle className="capsule-nights__wash" cx="16" cy="16.5" r="11" filter="url(#capsule-nights-wash)" />
        <g filter="url(#capsule-nights-ink)">
          <path
            className="capsule-nights__ring"
            d="M15.2 5.4c6.2-.5 11.3 4 11.3 10.4 0 6-4.8 10.6-10.6 10.6-5.9 0-10.5-4.5-10.4-10.4.1-4.4 2.7-8 6.6-9.6"
          />
        </g>
      </svg>
    )
  }
  if (kind === 'gap') {
    return (
      <svg className="capsule-nights__mark capsule-nights__mark--gap" viewBox="0 0 24 24" aria-hidden>
        <g filter="url(#capsule-nights-ink)">
          <circle cx="5" cy="12" r="1.4" />
          <circle cx="12" cy="12" r="1.4" />
          <circle cx="19" cy="12" r="1.4" />
        </g>
      </svg>
    )
  }
  return (
    <svg className="capsule-nights__mark" viewBox="0 0 24 24" aria-hidden>
      <g filter="url(#capsule-nights-ink)">
        {/* 손으로 그린 원 — 시작과 끝이 살짝 어긋나 겹친다 */}
        <path className="capsule-nights__ring capsule-nights__ring--thin" d="M11.4 5.8c3.8-.3 6.9 2.5 6.8 6.3-.1 3.6-2.9 6.2-6.4 6.1-3.5-.1-6.1-2.9-6-6.3.1-2.6 1.6-4.8 3.9-5.8" />
      </g>
    </svg>
  )
}

const NightsTrail = ({ openAt }: { openAt: string }) => {
  const nights = daysUntil(openAt)
  const nodes = useMemo(() => buildTrail(openAt, nights), [openAt, nights])
  if (nodes.length === 0) return null
  return (
    <ol className="capsule-nights" aria-label={`열리기까지 ${nights}밤`}>
      <svg width="0" height="0" className="capsule-title-defs" aria-hidden>
        <filter id="capsule-nights-ink" x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.18" numOctaves="2" seed="6" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="1.4" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feGaussianBlur in="d" stdDeviation="0.9" result="h" />
          <feComponentTransfer in="h" result="bleed">
            <feFuncA type="linear" slope="0.4" />
          </feComponentTransfer>
          <feMerge>
            <feMergeNode in="bleed" />
            <feMergeNode in="d" />
          </feMerge>
        </filter>
        <filter id="capsule-nights-wash" x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="9" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="3.5" result="d" />
          <feGaussianBlur in="d" stdDeviation="0.8" />
        </filter>
        <filter id="capsule-nights-dry" filterUnits="userSpaceOnUse" x="-5" y="-10" width="110" height="26">
          <feTurbulence type="fractalNoise" baseFrequency="0.06 0.4" numOctaves="2" seed="13" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" />
        </filter>
      </svg>
      {nodes.map((n, i) => (
        <Fragment key={n.key}>
          {i > 0 && (
            <li className="capsule-nights__path" aria-hidden>
              <svg viewBox="0 0 100 6" preserveAspectRatio="none">
                {/* 마른 붓으로 톡톡 찍은 점선 — 길이가 고르지 않다 */}
                <path
                  d="M3 3 L97 3"
                  filter="url(#capsule-nights-dry)"
                  strokeDasharray={n.kind === 'gap' || nodes[i - 1].kind === 'gap' ? '2 9' : '8 6 4 7 7 6 3 7 6 6 5 9'}
                />
              </svg>
            </li>
          )}
          <li className={`capsule-nights__node capsule-nights__node--${n.kind}`}>
            <TrailMark kind={n.kind} />
            {n.label && <span className="capsule-nights__label">{n.label}</span>}
          </li>
        </Fragment>
      ))}
    </ol>
  )
}

const SealedLetterPreview = ({ capsule }: { capsule: CapsuleDetail }) => {
  const when = capsule.open_label
    ? `${capsule.open_label} 아침에 열려요`
    : `${formatMonthDay(capsule.open_at, { year: 'auto' }) || formatKoreanDate(capsule.open_at)} 아침에 열려요`
  return (
    <div className="capsule-redacted">
      <p className="capsule-redacted__label">
        <Icon size={13}>
          <LockShackle />
        </Icon>
        봉인된 편지
      </p>
      <div className="capsule-redacted__lines" aria-hidden>
        {REDACTED_WIDTHS.map((w) => (
          <span key={w} className="capsule-redacted__line" style={{ width: w }}>
            <i />
          </span>
        ))}
      </div>
      {(capsule.photo_count ?? 0) > 0 && (
        <div className="capsule-redacted__strip" aria-hidden>
          {Array.from({ length: Math.min(capsule.photo_count ?? 0, 4) }).map((_, i) => (
            <span key={i} className="capsule-redacted__thumb">
              <i />
            </span>
          ))}
        </div>
      )}
      <div className="capsule-redacted__foot">
        <span className="capsule-redacted__sep" aria-hidden>
          <i />
        </span>
        <NightsTrail openAt={capsule.open_at} />
        <p className="capsule-redacted__when">
          {when} · 그날까지는 쓴 사람도 열어볼 수 없어요
        </p>
      </div>
    </div>
  )
}

// ── 같은 화면의 형제 모듈이 쓴다 ──
export { SealDial, SealedLetterPreview, SealedTitle }
