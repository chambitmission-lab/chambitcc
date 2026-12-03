import { useEscapeKey } from '../../../hooks/useEscapeKey'
import type { ElectionCandidate } from '../../../types/election'
import { CandidateAvatar } from '../electionUi'
import { motionTone } from './motionTone'

/**
 * 제출 전 마지막 확인 — 공용 confirmDialog 대신 이름만이 아니라 사진·기호로 한 번 더 보여 준다.
 * 포털이 아니라 페이지 안에 그려 PC 글씨 크기(zoom)도 함께 받는다. Enter 로 제출되지 않게 버튼만 받는다.
 */
export const BallotConfirm = ({
  picked,
  max,
  abstain,
  pending,
  onCancel,
  onConfirm,
  motionVote = false,
}: {
  picked: ElectionCandidate[]
  max: number
  motionVote?: boolean
  /** 기권 표 — 후보 없이 "기권"으로 낸다 */
  abstain: boolean
  pending: boolean
  onCancel: () => void
  onConfirm: () => void
}) => {
  useEscapeKey(onCancel)

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={onCancel}
      role="presentation"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="ballot-confirm-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md lg:max-w-[560px] max-h-[calc(90dvh/var(--az,1))] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-background-light dark:bg-background-dark border border-border-light dark:border-border-dark p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] sm:pb-5 lg:p-8 shadow-2xl animate-pop-in"
      >
        <h3 id="ballot-confirm-title" className="text-[22px] lg:text-[26px] font-extrabold text-ink-strong tracking-[-0.02em]">
          {abstain ? '기권할까요?' : '이대로 투표할까요?'}
        </h3>
        <p className="mt-1.5 text-[16px] lg:text-[16px] text-ink-muted leading-relaxed break-keep">
          {abstain
            ? `${motionVote ? '찬성도 반대도' : '아무 후보도'} 고르지 않은 기권 표로 들어가요. 투표에 참여한 것으로 세어져요. `
            : picked.length < max
              ? `${max}명까지 고를 수 있는데 ${picked.length}명만 골랐어요. `
              : ''}
          무기명 투표라 제출하면 고칠 수 없어요.
        </p>
        <ul className="mt-4 lg:mt-6 space-y-2 lg:space-y-3">
          {picked.map((c) =>
            motionVote ? (
              <li key={c.id} className={`rounded-2xl py-5 text-center text-[26px] lg:text-[32px] font-extrabold ${motionTone(c.number).box}`}>
                {c.name}
              </li>
            ) : (
              <li key={c.id} className="flex items-center gap-3 lg:gap-4 rounded-2xl bg-[var(--brand-soft)] p-2.5 lg:p-3">
                <CandidateAvatar candidate={c} size={52} showNumber={false} />
                <p className="text-[19px] lg:text-[22px] font-bold text-ink-strong">
                  <span className="text-brand tabular-nums">{c.number}번</span> {c.name}
                </p>
              </li>
            )
          )}
        </ul>
        <div className="mt-5 lg:mt-7 grid grid-cols-2 gap-2.5 lg:gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="h-14 lg:h-16 rounded-2xl bg-gray-100 dark:bg-white/[0.08] text-ink-strong text-[17px] lg:text-[19px] font-bold"
          >
            다시 고를게요
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={pending}
            className="h-14 lg:h-16 rounded-2xl bg-brand text-white text-[17px] lg:text-[19px] font-bold disabled:opacity-50"
          >
            {pending ? '제출하는 중…' : abstain ? '기권하기' : '투표하기'}
          </button>
        </div>
      </div>
    </div>
  )
}
