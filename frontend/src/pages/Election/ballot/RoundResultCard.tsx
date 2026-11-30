import type { ElectionCandidate, ElectionRound } from '../../../types/election'
import { cardCls, isMotion, thresholdText } from '../electionShared'
import { ResultBreakdown, TallyBars, TurnoutBar } from '../electionUi'

/** 마감된(또는 실시간 공개인) 회차 한 장 */
export const RoundResultCard = ({ round, candidates }: { round: ElectionRound; candidates: ElectionCandidate[] }) => (
  <section className={`${cardCls} p-4 lg:p-6`}>
    <div className="flex items-baseline justify-between gap-2 mb-3 lg:mb-5">
      <h3 className="text-[14.5px] font-extrabold text-ink-strong lg:text-[20px]">
        {round.is_practice ? '연습 ' : ''}
        {round.round_no}차 {round.status === 'closed' ? '결과' : '현황'}
      </h3>
      <span className="text-[11.5px] text-ink-muted tabular-nums lg:text-[14.5px]">
        투표 {round.voted_count} / {round.voters_total}명 · {thresholdText(round.rules)}
      </span>
    </div>
    {round.result ? (
      <>
        <TallyBars
          result={round.result}
          candidates={candidates}
          basis={round.rules.threshold_basis}
          motionVote={isMotion(round.rules)}
          large
        />
        {round.status === 'closed' ? (
          <div className="mt-3 lg:mt-4">
            <ResultBreakdown result={round.result} large />
          </div>
        ) : null}
      </>
    ) : (
      <TurnoutBar voted={round.voted_count} total={round.voters_total} large />
    )}
  </section>
)
