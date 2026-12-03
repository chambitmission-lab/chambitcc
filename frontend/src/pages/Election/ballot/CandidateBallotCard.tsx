import type { ElectionCandidate } from '../../../types/election'
import { CheckIcon } from '../../Survey/surveyUi'

/** 투표용 후보 카드 — 사진이 주인공, 고르면 브랜드 링 + 체크 (PC 는 "선택함" 띠까지) */
export const CandidateBallotCard = ({
  candidate,
  selected,
  disabled,
  onToggle,
  onBlocked,
}: {
  candidate: ElectionCandidate
  selected: boolean
  disabled: boolean
  onToggle: () => void
  /** 다 골라서 더 못 고르는 카드를 눌렀다 — 조용히 무시하지 않고 이유를 알린다 */
  onBlocked?: () => void
}) => (
  <button
    type="button"
    onClick={disabled ? onBlocked : onToggle}
    aria-disabled={disabled}
    aria-pressed={selected}
    aria-label={`기호 ${candidate.number}번 ${candidate.name}${selected ? ' · 선택함' : ''}`}
    className={`relative text-left rounded-2xl overflow-hidden bg-white dark:bg-card-dark border transition-[box-shadow,border-color,opacity] lg:rounded-3xl ${
      selected
        ? 'border-brand ring-2 ring-brand lg:ring-4'
        : disabled
          ? 'border-gray-200/70 dark:border-white/[0.06] opacity-45'
          : 'border-gray-200/70 dark:border-white/[0.06] lg:hover:border-brand lg:hover:shadow-md'
    }`}
  >
    <div className="relative aspect-[4/5] bg-gray-100 dark:bg-white/[0.04]">
      {candidate.photo_url ? (
        <img src={candidate.photo_url} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center text-[44px] lg:text-[64px] font-extrabold text-brand bg-[var(--brand-soft)]">
          {candidate.name.charAt(0)}
        </span>
      )}
      <span className="absolute top-2 left-2 min-w-[1.75rem] h-7 px-2 rounded-full bg-black/65 text-white text-[15px] font-extrabold flex items-center justify-center tabular-nums lg:top-3 lg:left-3 lg:h-10 lg:min-w-[2.5rem] lg:px-3 lg:text-[18px]">
        {candidate.number}
        <span className="text-[13px] font-bold ml-0.5 lg:text-[14px]">번</span>
      </span>
      {selected ? (
        <>
          <span className="absolute top-2 right-2 w-7 h-7 rounded-full bg-brand text-white flex items-center justify-center shadow-md lg:top-3 lg:right-3 lg:w-11 lg:h-11">
            <CheckIcon size={15} />
          </span>
          <span className="flex absolute inset-x-0 bottom-0 items-center justify-center gap-1.5 py-1.5 bg-brand text-white text-[15px] font-bold lg:py-2 lg:text-[16px]">
            <CheckIcon size={18} />
            선택함
          </span>
        </>
      ) : null}
    </div>
    <div className="px-3 py-2.5 lg:px-4 lg:py-3.5">
      <p className="text-[17px] font-bold text-ink-strong truncate lg:text-[21px] lg:tracking-[-0.02em]">{candidate.name}</p>
      {candidate.bio ? (
        <p className="mt-0.5 text-[14px] text-ink-muted leading-snug line-clamp-2 break-keep lg:mt-1 lg:text-[15px] lg:leading-relaxed lg:line-clamp-3">
          {candidate.bio}
        </p>
      ) : null}
    </div>
  </button>
)
