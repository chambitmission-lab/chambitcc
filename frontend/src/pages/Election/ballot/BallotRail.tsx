import type { ElectionCandidate } from '../../../types/election'
import { RailCard } from '../../Survey/surveyUi'
import { CandidateAvatar, ClosesAtNote } from '../electionUi'

/** PC 레일 — 내 투표용지. 고른 후보·남은 칸·투표하기가 스크롤과 상관없이 늘 보인다 */
export const BallotRail = ({
  roundNo,
  max,
  picked,
  pending,
  closesAt,
  onRemove,
  onSubmit,
  onAbstain,
}: {
  roundNo: number
  max: number
  picked: ElectionCandidate[]
  pending: boolean
  closesAt?: string | null
  onRemove: (id: number) => void
  /** 아무도 안 골랐을 때도 불린다 — 부르는 쪽이 "먼저 골라 주세요"를 알린다 */
  onSubmit: () => void
  /** 기권을 받는 선거만 */
  onAbstain?: () => void
}) => {
  const empty = Math.max(0, max - picked.length)
  return (
    <RailCard>
      <p className="text-[15px] font-bold text-ink-muted">{roundNo}차 · 내 투표용지</p>
      {closesAt ? <ClosesAtNote closesAt={closesAt} className="mt-1 text-[14px] text-ink-muted" /> : null}
      <p className="mt-1 text-ink-strong tabular-nums">
        <b className="text-[40px] font-extrabold text-brand leading-none">{picked.length}</b>
        <span className="text-[20px] font-bold"> / {max}명</span>
      </p>
      <ul className="mt-4 space-y-2">
        {picked.map((c) => (
          <li key={c.id} className="flex items-center gap-3 rounded-2xl bg-[var(--brand-soft)] pl-2 pr-1.5 py-2">
            <CandidateAvatar candidate={c} size={44} showNumber={false} />
            <p className="min-w-0 flex-1 text-[17px] font-bold text-ink-strong truncate">
              <span className="text-brand tabular-nums">{c.number}번</span> {c.name}
            </p>
            <button
              type="button"
              onClick={() => onRemove(c.id)}
              aria-label={`${c.name} 빼기`}
              className="shrink-0 h-10 px-3 rounded-xl text-[14px] font-semibold text-ink-muted hover:bg-white hover:text-ink-strong dark:hover:bg-white/10 transition-colors"
            >
              빼기
            </button>
          </li>
        ))}
        {Array.from({ length: empty }, (_, i) => (
          <li
            key={`empty-${i}`}
            className="flex items-center h-[60px] rounded-2xl border-2 border-dashed border-gray-200 dark:border-white/10 px-4 text-[15px] text-ink-muted"
          >
            빈 칸
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[15px] leading-relaxed text-ink break-keep">
        {!picked.length
          ? '왼쪽 후보 사진을 눌러 고르세요.'
          : empty
            ? `${empty}명 더 고를 수 있어요. 덜 골라도 투표할 수 있어요.`
            : '다 골랐어요. 바꾸려면 고른 후보를 다시 누르세요.'}
      </p>
      <button
        type="button"
        onClick={onSubmit}
        disabled={pending}
        aria-disabled={!picked.length || pending}
        className={`mt-4 w-full h-14 rounded-2xl bg-brand text-white text-[19px] font-bold transition-opacity ${
          !picked.length || pending ? 'opacity-40' : ''
        }`}
      >
        {pending ? '제출하는 중…' : '투표하기'}
      </button>
      <p className="mt-2.5 text-[13.5px] text-ink-muted text-center">무기명이라 제출하면 고칠 수 없어요</p>
      {onAbstain ? (
        <button
          type="button"
          onClick={onAbstain}
          disabled={pending}
          className="mt-3 w-full h-12 rounded-2xl border border-gray-200 dark:border-white/[0.12] text-[16px] font-bold text-ink-muted hover:text-ink-strong transition-colors disabled:opacity-40"
        >
          기권하기
        </button>
      ) : null}
    </RailCard>
  )
}
