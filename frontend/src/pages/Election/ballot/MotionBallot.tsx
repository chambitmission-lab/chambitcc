// 찬반 투표(rules.ballot_type 'motion') — 큰 '찬성'·'반대' 두 칸과 가결·부결 한 줄
import type { ElectionCandidate, ElectionDetail as ElectionDetailData } from '../../../types/election'
import { CheckIcon } from '../../Survey/surveyUi'
import { cardCls, thresholdText } from '../electionShared'
import { motionTone } from './motionTone'

export const MotionChoice = ({
  candidate,
  selected,
  onToggle,
}: {
  candidate: ElectionCandidate
  selected: boolean
  onToggle: () => void
}) => (
  <button
    type="button"
    onClick={onToggle}
    aria-pressed={selected}
    className={`relative h-36 lg:h-48 rounded-3xl border-2 text-[34px] lg:text-[44px] font-extrabold tracking-[-0.02em] transition-colors ${
      selected ? motionTone(candidate.number).on : `border-transparent ${motionTone(candidate.number).box}`
    }`}
  >
    {candidate.name}
    {selected ? (
      <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-white/25 px-2.5 py-1 text-[13px] lg:text-[15px] font-bold">
        <CheckIcon size={14} /> 선택함
      </span>
    ) : null}
  </button>
)

/** 찬반 결과 — 마감된 회차의 찬성 칸이 elected 면 가결 */
export const MotionVerdict = ({ election }: { election: ElectionDetailData }) => {
  const last = [...election.rounds].reverse().find((r) => r.status === 'closed' && r.result)
  if (!last?.result || last.is_practice) return null
  const passed = last.result.tallies.some((t) => t.elected)
  return (
    <section className={`${cardCls} p-5 text-center lg:p-8`}>
      <p className="text-[13px] font-bold text-ink-muted lg:text-[16px]">투표 결과</p>
      <p
        className={`mt-1 text-[40px] lg:text-[56px] font-extrabold tracking-[-0.03em] ${
          passed ? 'text-brand' : 'text-rose-600 dark:text-rose-300'
        }`}
      >
        {passed ? '가결' : '부결'}
      </p>
      <p className="mt-1 text-[12.5px] text-ink-muted lg:text-[16px] break-keep">
        찬성이 {thresholdText(last.rules)}
        {passed ? '을 넘었어요' : '에 못 미쳤어요'}
      </p>
    </section>
  )
}
