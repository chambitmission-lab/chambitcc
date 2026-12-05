// 투표 화면 본체 — 후보를 고르고(회차당 최대 max_select 명) 투표한다.
//
// 앱 회원(ElectionDetail, 로그인)과 명단 투표자(Vote/VoteElection, 입장권)가 같은 화면을 쓴다.
// 껍데기(Shell)·투표 요청(onVote)·위쪽 덧붙임(top)만 다르다.
//
// 무기명이라 제출하면 고칠 수 없다(서버도 어느 표가 내 표인지 모른다) → 제출 전에 한 번 더 확인한다.
// 득표는 공개 범위(rules.result_visibility) 안에서만 서버가 내려준다 — round.result 가 없으면
// 투표율만 보여 준다.
//
// PC(lg+)는 어르신이 큰 화면으로 투표하는 자리라 따로 다듬었다: 오른쪽 "내 투표용지" 레일에
// 고른 후보·남은 칸·투표하기가 스크롤과 상관없이 늘 보이고, 후보 카드는 이름·기호를 크게,
// 고른 카드엔 글자로 "선택함"을 붙인다(색·링만으론 구분이 어렵다). 모바일은 하단 고정 바 그대로.
//
// 찬반 투표(rules.ballot_type 'motion')는 후보 카드 대신 큰 '찬성'·'반대' 두 칸이고, 결과는 당선이 아니라
// 가결·부결 한 줄이다(찬성 칸이 elected 면 가결).
//
// 공동의회로 여러 선거가 함께 열려 있으면 위에 진행 단계(AssemblySteps)를, 투표를 마치면 다음 투표로 가는
// 큰 버튼(AssemblyNext)을 보여 준다. 표는 선거마다 따로 제출된다 — 저절로 넘기지 않는다.
import { useMemo, type ComponentType, type ReactNode } from 'react'
import { showToast } from '../../utils/toast'
import type { ElectionDetail as ElectionDetailData } from '../../types/election'
import { CheckIcon } from '../Survey/surveyUi'
import { AssemblyNext, AssemblySteps } from './AssemblySteps'
import {
  cardCls,
  isMotion,
  phaseLabel,
  resultNote,
  roundCandidates,
  thresholdText,
  type AssemblyProgress,
} from './electionShared'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { ClosesAtNote, PracticeBanner } from './electionUi'
import { BallotConfirm } from './ballot/BallotConfirm'
import { BallotRail } from './ballot/BallotRail'
import { CandidateBallotCard } from './ballot/CandidateBallotCard'
import { ElectedStrip } from './ballot/ElectedStrip'
import { MotionChoice, MotionVerdict } from './ballot/MotionBallot'
import { RoundResultCard } from './ballot/RoundResultCard'
import { useBallotSelection } from './ballot/useBallotSelection'

/** SurveyShell 과 같은 모양 — 회원은 SurveyShell, 명단 투표자는 앱 머리 없는 GuestShell */
export interface BallotShellProps {
  onBack: () => void
  title: ReactNode
  rail?: ReactNode
  pinRail?: boolean
  children: ReactNode
}

export type BallotVote = (vars: { candidateIds: number[]; abstain?: boolean }) => Promise<unknown>

/** 투표 화면 본체 — 상태(선택·확인 창)는 여기서, 데이터와 투표 요청은 껍데기가 준다 */
export const ElectionBallotView = ({
  election,
  assembly,
  Shell,
  onBack,
  onOpenElection,
  onVote,
  votePending,
  top,
  children,
}: {
  election: ElectionDetailData
  assembly: AssemblyProgress | null
  Shell: ComponentType<BallotShellProps>
  onBack: () => void
  onOpenElection: (id: number) => void
  onVote: BallotVote
  votePending: boolean
  /** 위쪽 덧붙임 — 회원 화면의 선거관리위원 카드 등 */
  top?: ReactNode
  /** 화면 위에 띄우는 것 — 현황판 등 */
  children?: ReactNode
}) => {
  const isLg = useMediaQuery('(min-width: 1024px)')

  const round = election.rounds.length ? election.rounds[election.rounds.length - 1] : null
  const openRound = round?.status === 'open' ? round : null
  const max = openRound?.max_select ?? 0
  const { selected, confirm, toggle, askVote: submit, askAbstain: abstain, cancelConfirm, clear } = useBallotSelection(
    openRound?.id,
    max
  )

  const ballotCandidates = useMemo(() => {
    if (!openRound) return []
    return roundCandidates(election.candidates, openRound.candidate_ids)
  }, [election, openRound])

  const abstaining = confirm === 'abstain'
  const castBallot = () => {
    onVote(abstaining ? { candidateIds: [], abstain: true } : { candidateIds: selected }).then(
      () => {
        clear()
        showToast(
          abstaining ? '기권 표를 냈어요. 참여해 주셔서 감사합니다' : '투표를 마쳤어요. 참여해 주셔서 감사합니다',
          'success'
        )
      },
      (e: unknown) => showToast(e instanceof Error ? e.message : '투표하지 못했어요', 'error')
    )
  }

  // 고른 순서가 아니라 기호 순서로 — 투표용지를 위에서부터 읽는 것과 같게
  const picked = ballotCandidates.filter((c) => selected.includes(c.id))
  const allowAbstain = !!openRound?.rules.allow_abstain
  const motionVote = isMotion(election.rules)

  const canVote = election.can_vote && !!openRound
  // 아무도 안 고르고 '투표하기'를 눌렀다 — 막힌 버튼처럼 조용히 무시하지 않고 할 일을 알린다
  const trySubmit = () => {
    if (selected.length) submit()
    else showToast(motionVote ? '찬성·반대 중 하나를 먼저 골라 주세요' : '후보를 먼저 골라 주세요', 'info')
  }
  const pastRounds = election.rounds.filter((r) => r !== openRound)

  return (
    <Shell
      onBack={onBack}
      // 선거 제목은 바로 아래 카드에 크게 있다 — 위 띠는 어느 회의인지를 말한다
      title={election.assembly_title ?? '투표'}
      // PC 에서 페이지가 스스로 스크롤해야 투표용지 레일이 화면에 붙는다(#root overflow 로 sticky 가 전역에서 죽어 있음)
      pinRail={canVote}
      rail={
        canVote && openRound ? (
          <BallotRail
            roundNo={openRound.round_no}
            max={max}
            picked={picked}
            pending={votePending}
            closesAt={openRound.closes_at}
            onRemove={toggle}
            onSubmit={trySubmit}
            onAbstain={allowAbstain ? abstain : undefined}
          />
        ) : undefined
      }
    >
      <div className={`px-4 pt-5 space-y-4 lg:px-6 lg:pt-6 lg:space-y-5 ${canVote ? 'pb-32 lg:pb-8' : 'lg:pb-4'}`}>
        {round?.is_practice ? <PracticeBanner large /> : null}

        {assembly ? (
          <AssemblySteps progress={assembly} currentId={election.id} onOpen={onOpenElection} />
        ) : null}

        {top}

        <section className={`${cardCls} p-4 lg:p-6`}>
          <p className="text-[13px] font-bold tracking-[0.1em] text-brand uppercase lg:text-[14px]">{phaseLabel(election)}</p>
          <h2 className="mt-1 text-[22px] font-extrabold tracking-[-0.02em] text-ink-strong leading-snug break-keep lg:mt-1.5 lg:text-[28px]">
            {election.title}
          </h2>
          {election.description ? (
            <p className="mt-2 text-[16px] text-ink leading-relaxed whitespace-pre-line break-keep lg:mt-3 lg:text-[17px] lg:leading-[1.75]">
              {election.description}
            </p>
          ) : null}
          <p className="mt-3 text-[15px] text-ink-muted leading-relaxed lg:mt-4 lg:text-[16px]">
            {motionVote ? (
              <>
                찬반 투표 · 찬성이 <b className="text-ink-strong">{thresholdText(election.rules)}</b>이면 가결
              </>
            ) : (
              <>
                {election.seats}명 선출 · 당선 기준은 <b className="text-ink-strong">{thresholdText(election.rules)}</b> 득표
              </>
            )}
          </p>
          {election.notice ? (
            <p className="mt-3 px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-white/[0.04] text-[15px] text-ink-muted leading-relaxed whitespace-pre-line break-keep lg:mt-4 lg:px-4 lg:py-3.5 lg:text-[15.5px]">
              {election.notice}
            </p>
          ) : null}
        </section>

        {motionVote ? <MotionVerdict election={election} /> : <ElectedStrip election={election} />}

        {openRound ? (
          canVote ? (
            <section>
              <div className="px-0.5 mb-3 lg:mb-5">
                <h2 className="text-[19px] font-extrabold text-ink-strong tracking-[-0.02em] leading-snug break-keep lg:text-[24px]">
                  {motionVote ? '찬성·반대 중 하나를 골라주세요' : `${openRound.round_no}차 투표 — ${max}명까지 골라주세요`}
                </h2>
                {openRound.closes_at ? (
                  <ClosesAtNote closesAt={openRound.closes_at} className="mt-1 text-[15px] text-ink-muted lg:hidden" />
                ) : null}
                <p className="mt-1.5 text-[15px] text-ink-muted leading-relaxed break-keep lg:text-[16px]">
                  {motionVote ? '누르면 골라지고, 다시 누르면 빠져요.' : '후보 사진을 누르면 골라지고, 다시 누르면 빠져요.'} 다 고르면{' '}
                  <span className="lg:hidden">아래</span>
                  <span className="hidden lg:inline">오른쪽</span> <b className="text-ink-strong">투표하기</b>를 누르세요.
                </p>
              </div>
              {motionVote ? (
                <div className="grid grid-cols-2 gap-3 lg:gap-4">
                  {ballotCandidates.map((c) => (
                    <MotionChoice key={c.id} candidate={c} selected={selected.includes(c.id)} onToggle={() => toggle(c.id)} />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 lg:grid-cols-[repeat(auto-fill,minmax(200px,1fr))] lg:gap-4">
                  {ballotCandidates.map((c) => (
                    <CandidateBallotCard
                      key={c.id}
                      candidate={c}
                      selected={selected.includes(c.id)}
                      disabled={max > 1 && selected.length >= max && !selected.includes(c.id)}
                      onToggle={() => toggle(c.id)}
                      onBlocked={() =>
                        showToast(`${max}명을 다 골랐어요. 바꾸려면 고른 분을 먼저 눌러 빼 주세요`, 'info')
                      }
                    />
                  ))}
                </div>
              )}
              {allowAbstain ? (
                <button
                  type="button"
                  onClick={abstain}
                  disabled={votePending}
                  className="lg:hidden mt-4 w-full h-14 rounded-2xl border border-gray-200 dark:border-white/[0.12] text-[16px] font-bold text-ink-muted disabled:opacity-40"
                >
                  {motionVote ? '고르지 않고 기권하기' : '아무도 고르지 않고 기권하기'}
                </button>
              ) : null}
            </section>
          ) : (
            <>
              {election.has_voted ? (
                <section className={`${cardCls} p-5 text-center lg:p-8`}>
                  <span className="mx-auto mb-2.5 flex w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300 items-center justify-center lg:w-16 lg:h-16 lg:mb-4">
                    <CheckIcon size={isLg ? 30 : 22} />
                  </span>
                  {/* 종이 투표용지를 받은 분도 참여 기록이 있다 — 아직 기표 전일 수 있으니 '마쳤어요'라고 하지 않는다 */}
                  <p className="text-[19px] font-bold text-ink-strong lg:text-[22px]">
                    {election.paper_issued
                      ? `${openRound.round_no}차는 종이 투표용지를 받으셨어요`
                      : `${openRound.round_no}차 투표를 마쳤어요`}
                  </p>
                  <p className="mt-1 text-[15px] text-ink-muted leading-relaxed break-keep lg:mt-2 lg:text-[16px]">
                    {election.paper_issued
                      ? '받으신 용지에 표시해 투표함에 넣어 주세요. 이 투표는 휴대폰으로 하지 않아요.'
                      : '누구를 골랐는지는 어디에도 남지 않아요.'}{' '}
                    {resultNote(election.rules)}
                  </p>
                </section>
              ) : null}
              {election.has_voted && assembly ? (
                <AssemblyNext progress={assembly} onOpen={onOpenElection} />
              ) : null}
              {/* 다 마친 분이 갈 곳 — 작은 뒤로 화살표를 찾게 두지 않는다 */}
              {election.has_voted && !assembly?.next ? (
                <button
                  type="button"
                  onClick={onBack}
                  className="w-full h-14 rounded-2xl bg-gray-100 dark:bg-white/[0.08] text-[17px] font-bold text-ink-strong lg:h-16 lg:text-[19px]"
                >
                  투표 목록으로 돌아가기
                </button>
              ) : null}
              <RoundResultCard round={openRound} candidates={election.candidates} />
            </>
          )
        ) : election.status === 'active' ? (
          <section className={`${cardCls} p-5 text-center lg:p-8`}>
            <p className="text-[17px] font-bold text-ink-strong lg:text-[22px]">
              {round ? `${round.round_no + 1}차 투표를 준비하고 있어요` : '곧 투표가 시작돼요'}
            </p>
            <p className="mt-1 text-[15px] text-ink-muted lg:mt-2 lg:text-[16px]">시작되면 이 화면이 바로 바뀌어요.</p>
          </section>
        ) : null}

        {pastRounds
          .slice()
          .reverse()
          .map((r) => (
            <RoundResultCard key={r.id} round={r} candidates={election.candidates} />
          ))}
      </div>

      {canVote ? (
        <div className="fixed bottom-0 inset-x-0 z-30 px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 bg-background-light/95 dark:bg-background-dark/95 backdrop-blur-sm border-t border-border-light dark:border-border-dark lg:hidden">
          {/* PC 는 오른쪽 BallotRail 이 같은 역할을 한다 */}
          <div className="max-w-md mx-auto flex items-center gap-3">
            <p className="shrink-0 text-[16px] font-semibold text-ink-muted tabular-nums">
              {motionVote ? (
                picked[0] ? <b className="text-[22px] text-ink-strong">{picked[0].name}</b> : '고르지 않음'
              ) : (
                <>
                  <b className="text-[24px] text-brand">{selected.length}</b> / {max}명
                </>
              )}
            </p>
            <button
              type="button"
              onClick={trySubmit}
              disabled={votePending}
              aria-disabled={!selected.length || votePending}
              className={`flex-1 h-14 rounded-2xl bg-brand text-white text-[19px] font-extrabold transition-opacity ${
                !selected.length || votePending ? 'opacity-40' : ''
              }`}
            >
              {votePending ? '제출하는 중…' : '투표하기'}
            </button>
          </div>
        </div>
      ) : null}

      {confirm && canVote ? (
        <BallotConfirm
          picked={abstaining ? [] : picked}
          max={max}
          abstain={abstaining}
          motionVote={motionVote}
          pending={votePending}
          onCancel={cancelConfirm}
          onConfirm={castBallot}
        />
      ) : null}

      {children}
    </Shell>
  )
}
