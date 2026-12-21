// /capsule/:id PC 레일 — 아직 못 여는 캡슐의 정보 카드 본문(2026-12-21 R1 '세로 오솔길').
// 가운데 편지 카드의 '남은 밤 징검다리'가 앞으로 건널 밤을 보여 준다면, 여기는 봉인부터 지금까지
// 걸어온 길을 세로로 보여 준다. 지나온 길 = 붓 선, 남은 길 = 마른 붓 점선. 튄 점·goo는 넣지 않는다.
import type { CapsuleDetail } from '../../../types/timeCapsule'
import { formatMonthDay } from '../../../utils/date'
import { daysSealed, formatKoreanDate } from '../capsuleDates'

const DOT = 'M12 5.6c3.9-.2 6.6 2.6 6.4 6.3-.2 3.7-3 6.3-6.6 6.1-3.6-.1-6.1-2.9-5.9-6.4.2-3.4 2.6-5.8 6.1-6z'
const GOAL = 'M15.2 5.4c6.2-.5 11.3 4 11.3 10.4 0 6-4.8 10.6-10.6 10.6-5.9 0-10.5-4.5-10.4-10.4.1-4.4 2.7-8 6.6-9.6'

const InkDot = () => (
  <svg className="rail-path__mark" viewBox="0 0 24 24" aria-hidden>
    <g filter="url(#rail-path-ink)">
      <path d={DOT} />
    </g>
  </svg>
)

const InkGoal = () => (
  <svg className="rail-path__mark rail-path__mark--goal" viewBox="0 0 32 32" aria-hidden>
    <circle className="rail-path__wash" cx="16" cy="16.5" r="11" filter="url(#rail-path-wash)" />
    <g filter="url(#rail-path-ink)">
      <path className="rail-path__ring" d={GOAL} />
    </g>
  </svg>
)

const RailWaitingPath = ({ capsule, attachments }: { capsule: CapsuleDetail; attachments: string }) => {
  const sealed = new Date(capsule.sealed_at).getTime()
  const open = new Date(capsule.open_at).getTime()
  const total = Number.isNaN(sealed) || Number.isNaN(open) ? null : Math.max(1, Math.round((open - sealed) / 86_400_000))
  const openDate = formatMonthDay(capsule.open_at, { year: 'auto' }) || formatKoreanDate(capsule.open_at)
  const facts = [total ? `모두 ${total.toLocaleString()}일의 길` : null, attachments ? `${attachments} 동봉` : null].filter(
    (f): f is string => !!f,
  )
  return (
    <>
      <svg width="0" height="0" className="rail-path__defs" aria-hidden>
        <filter id="rail-path-ink" x="-30%" y="-30%" width="160%" height="160%">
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
        <filter id="rail-path-wash" x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="9" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="3.5" result="d" />
          <feGaussianBlur in="d" stdDeviation="0.8" />
        </filter>
        <filter id="rail-path-brush" x="-200%" y="-5%" width="500%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.3 0.04" numOctaves="2" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" />
        </filter>
      </svg>
      <ol className="rail-path">
        <li className="rail-path__step rail-path__step--done">
          <InkDot />
          <span className="rail-path__key">봉인한 날</span>
          <span className="rail-path__val">{formatKoreanDate(capsule.sealed_at)}</span>
        </li>
        <li className="rail-path__step rail-path__step--now">
          <InkDot />
          <span className="rail-path__key">지금</span>
          <span className="rail-path__val">{daysSealed(capsule.sealed_at)}일째 건너는 중</span>
        </li>
        <li className="rail-path__step rail-path__step--goal">
          <InkGoal />
          <span className="rail-path__key">열리는 날</span>
          <span className="rail-path__val">
            {openDate} <em>{capsule.open_label ? `${capsule.open_label} 아침` : '아침'}</em>
          </span>
        </li>
      </ol>
      {facts.length > 0 && (
        <p className="rail-path__facts">
          {facts.map((f, i) => (
            <span key={f} className="rail-path__fact">
              {i > 0 && <span className="rail-path__dot" aria-hidden />}
              {f}
            </span>
          ))}
        </p>
      )}
    </>
  )
}

export { RailWaitingPath }
