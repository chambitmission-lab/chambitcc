import { useMediaQuery } from '../../../hooks/useMediaQuery'
import type { ElectionDetail as ElectionDetailData } from '../../../types/election'
import { cardCls } from '../electionShared'
import { CandidateAvatar } from '../electionUi'

export const ElectedStrip = ({ election }: { election: ElectionDetailData }) => {
  const isLg = useMediaQuery('(min-width: 1024px)')
  const elected = election.candidates.filter((c) => c.elected_round_no != null)
  if (!elected.length) return null
  return (
    <section className={`${cardCls} p-4 lg:p-6`}>
      <h3 className="text-[14.5px] font-extrabold text-ink-strong mb-3 lg:text-[20px] lg:mb-4">
        당선 <span className="text-brand tabular-nums">{elected.length}</span>
        <span className="text-ink-muted font-semibold"> / {election.seats}명</span>
      </h3>
      <div className="flex flex-wrap gap-3 lg:gap-5">
        {elected.map((c) => (
          <div key={c.id} className="flex items-center gap-2.5 lg:gap-3">
            <CandidateAvatar candidate={c} size={isLg ? 60 : 44} />
            <div>
              <p className="text-[14px] font-bold text-ink-strong leading-tight lg:text-[19px]">{c.name}</p>
              <p className="text-[11.5px] text-ink-muted lg:text-[14px] lg:mt-0.5">{c.elected_round_no}차 당선</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
