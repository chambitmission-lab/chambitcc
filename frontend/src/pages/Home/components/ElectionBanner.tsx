// 홈 선거 배너 — 내가 선거인인 선거가 살아 있을 때 뜬다.
// 선거는 메뉴에 없다(명부 밖 성도에게는 빈 화면이라) — 이 배너가 선거인의 입구다.
// 공동의회로 여러 투표가 함께 열리면 배너 하나로 묶어 남은 개수를 알린다.
// 투표를 마친 뒤에도 사라지지 않는다 — 진행 중이면 '현황 보기', 끝난 지 얼마 안 됐으면 '결과 보기'로
// 남아 결과를 보러 갈 길이 된다(예전엔 투표하면 배너가 사라져 /elections 로 갈 길이 없었다).
import { useNavigate } from 'react-router-dom'
import { useElections } from '../../../hooks/useElections'
import { useHomeBundlePending } from '../../../hooks/useHomeSummary'
import { isAuthenticated } from '../../../utils/auth'
import { preloadRoute } from '../../../utils/routePreload'
import { BallotIcon } from '../../Election/electionIcons'
import { assemblyProgress } from '../../Election/electionShared'

/** 끝난 선거의 결과 배너를 남겨 두는 기간 — 목록에 종료 시각이 없어 만든 날로 잰다 */
const RESULT_BANNER_DAYS = 21
const isRecent = (createdAt?: string | null) =>
  !!createdAt && Date.now() - new Date(createdAt).getTime() < RESULT_BANNER_DAYS * 86_400_000

const ElectionBanner = () => {
  const navigate = useNavigate()
  const bundlePending = useHomeBundlePending()
  const { data } = useElections(isAuthenticated() && !bundlePending)

  const first = data?.find((e) => e.can_vote)
  // 투표할 것은 없지만 볼 것이 있는 선거 — 진행 중(내 표는 냄·다음 회차 대기)이 먼저, 그다음 최근에 끝난 선거
  const watching = first
    ? null
    : (data?.find((e) => e.status === 'active' && !!e.current_round_no) ??
      data?.find((e) => e.status === 'finished' && isRecent(e.created_at)) ??
      null)
  const shown = first ?? watching
  if (!shown) return null

  // 같은 공동의회에서 여러 투표가 함께 열려 있으면 배너는 하나 — 남은 첫 투표로 보낸다
  const group = first ? assemblyProgress(data, first.assembly_id) : null
  const election = group?.left[0] ?? shown
  const path = `/elections/${election.id}`
  const chip = first
    ? group
      ? `투표 ${group.ballots.length}개 중 ${group.left.length}개 남음`
      : `${election.current_round_no}차 투표 중`
    : election.status === 'finished'
      ? '선거 끝남'
      : election.has_voted && election.current_round_status === 'open'
        ? '투표 마침'
        : '진행 중'
  const hint = first
    ? group
      ? group.ballots.map((e) => e.title).join(' · ')
      : '선거인으로 등록되셨어요 · 지금 투표해 주세요'
    : election.status === 'finished'
      ? '눌러서 결과를 볼 수 있어요'
      : '눌러서 투표 현황을 볼 수 있어요'
  return (
    <section className="px-4 pt-3">
      <button
        type="button"
        onClick={() => navigate(path)}
        onMouseEnter={() => void preloadRoute(path)}
        onTouchStart={() => void preloadRoute(path)}
        className={`w-full text-left rounded-2xl border px-4 py-4 flex items-center gap-3 transition-transform active:scale-[0.99] ${
          first
            ? 'border-[var(--brand-soft-strong)] bg-[var(--brand-soft)]'
            : 'border-gray-200/80 dark:border-white/[0.08] bg-white dark:bg-card-dark'
        }`}
      >
        <span className="shrink-0 w-12 h-12 rounded-2xl bg-white/70 dark:bg-white/[0.08] text-brand flex items-center justify-center">
          <BallotIcon size={24} />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 mb-0.5">
            <span className="text-[13px] font-bold text-brand">{first ? '투표' : '선거'}</span>
            <span className="text-[12.5px] font-bold px-2 py-0.5 rounded-full bg-white/70 dark:bg-white/[0.1] text-brand">
              {chip}
            </span>
          </div>
          <p className="text-[17px] font-bold text-ink-strong truncate">{group ? group.title : election.title}</p>
          <p className="text-[14px] text-ink-muted mt-0.5 truncate">{hint}</p>
        </div>

        <span className="shrink-0 text-brand">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 6 15 12 9 18" />
          </svg>
        </span>
      </button>
    </section>
  )
}

export default ElectionBanner
