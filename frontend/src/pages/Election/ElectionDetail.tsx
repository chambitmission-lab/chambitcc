// 선거 상세(앱 회원) — 로그인·명부 확인·선거관리위원 카드만 여기서, 투표 화면 본체는 ElectionBallotView.
//
// 현장 QR(관리자 현황판 '투표 QR')로 곧장 들어오는 화면이다. 로그인 안 한 폰이면 선거를 묻기 전에
// 로그인부터 청하고, 로그인 뒤 이 주소로 돌아온다(redirect_after_login). 투표 자격(선거인 명부)은
// 서버가 가른다 — 명부 밖이면 403 → 아래 "참여할 수 없어요" 안내.
// 앱 계정 없이 투표하는 명단 투표(공동의회 엑셀 명단)는 /vote (pages/Vote) 가 같은 본체를 쓴다.
import { Suspense, lazy, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useCastVote, useElection, useElections } from '../../hooks/useElections'
import { isAuthenticated } from '../../utils/auth'
import { CenterNote, Spinner, SurveyShell } from '../Survey/surveyUi'
import { assemblyProgress, cardCls } from './electionShared'
import { redirectAfterLogin } from '../../utils/redirectAfterLogin'
import { ElectionBallotView } from './ElectionBallotView'

// 선거관리위원만 여는 현황판 — 성도 대부분은 받지 않도록 따로 나눠 싣는다
const ElectionBoard = lazy(() => import('../Admin/components/ElectionBoard'))

const ElectionDetail = () => {
  const navigate = useNavigate()
  const id = Number(useParams().id) || 0
  const loggedIn = isAuthenticated()
  const { data: election, isLoading, error } = useElection(id, loggedIn)
  // 공동의회 이어서 투표 — 같은 공동의회에서 함께 열려 있는 내 투표들 (투표하면 목록이 다시 받아진다)
  const { data: myElections } = useElections(loggedIn && !!election?.assembly_id)
  const assembly = assemblyProgress(myElections, election?.assembly_id, id)
  const [showBoard, setShowBoard] = useState(false)
  const vote = useCastVote()

  const back = () => navigate('/elections')

  if (!loggedIn) {
    const goLogin = () => {
      redirectAfterLogin.set(`/elections/${id}`)
      navigate('/login')
    }
    return (
      <SurveyShell onBack={back} title="선거">
        <CenterNote
          title="투표하려면 로그인해 주세요"
          hint="로그인하면 이 선거 화면으로 바로 돌아와요. 선거인 명부에 있는 분만 투표할 수 있어요."
          actionLabel="로그인하기"
          onAction={goLogin}
        />
      </SurveyShell>
    )
  }
  if (isLoading) {
    return (
      <SurveyShell onBack={back} title="선거">
        <Spinner />
      </SurveyShell>
    )
  }
  if (!election) {
    return (
      <SurveyShell onBack={back} title="선거">
        <CenterNote
          title="이 선거에 참여할 수 없어요"
          hint={error instanceof Error ? error.message : '선거인 명부에 있는 성도만 볼 수 있어요.'}
          actionLabel="돌아가기"
          onAction={back}
        />
      </SurveyShell>
    )
  }

  return (
    <ElectionBallotView
      election={election}
      assembly={assembly}
      Shell={SurveyShell}
      onBack={back}
      onOpenElection={(eid) => navigate(`/elections/${eid}`)}
      onVote={({ candidateIds, abstain }) => vote.mutateAsync({ id: election.id, candidateIds, abstain })}
      votePending={vote.isPending}
      top={
        election.is_manager ? (
          <section className={`${cardCls} p-4 lg:p-5 flex items-center gap-3`}>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold tracking-[0.08em] text-brand lg:text-[13px]">선거관리위원</p>
              <p className="mt-0.5 text-[14px] font-bold text-ink-strong break-keep lg:text-[17px]">
                현황판에서 투표 시작·마감, 종이 표와 투표용지 교부를 다뤄요
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowBoard(true)}
              className="shrink-0 px-4 py-2.5 rounded-xl bg-brand text-white text-[13.5px] font-bold lg:text-[15px]"
            >
              현황판 열기
            </button>
          </section>
        ) : null
      }
    >
      {showBoard ? (
        <Suspense fallback={null}>
          <ElectionBoard electionId={election.id} onClose={() => setShowBoard(false)} />
        </Suspense>
      ) : null}
    </ElectionBallotView>
  )
}

export default ElectionDetail
