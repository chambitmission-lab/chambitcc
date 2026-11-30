// 명단 투표 — 투표 화면 (/vote/:id). 회원 투표와 같은 본체(ElectionBallotView)를 앱 머리 없는 껍데기로 띄운다.
//
// 입장권이 없거나 풀렸으면 입구(/vote)로 돌려보낸다. 공동의회로 여러 투표가 함께 열려 있으면
// 진행 단계와 "다음 투표" 버튼이 대기 화면 목록으로 이어진다.
import { useEffect } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { guestKeys, isPassRevoked, useCastGuestVote, useGuestElection, useGuestHome, useGuestLive } from '../../hooks/useElectionGuest'
import { votePass } from '../../utils/votePass'
import { CenterNote, Spinner } from '../Survey/surveyUi'
import { ElectionBallotView } from '../Election/ElectionBallotView'
import { assemblyProgress } from '../Election/electionShared'
import { GuestShell } from './GuestShell'

const VoteElection = () => {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const id = Number(useParams().id) || 0
  const pass = votePass.get()
  const { data: election, error, isLoading } = useGuestElection(id, !!pass)
  const { data: home } = useGuestHome(!!pass)
  useGuestLive(!!pass)
  const vote = useCastGuestVote()

  const revoked = isPassRevoked(error)
  useEffect(() => {
    if (!revoked) return
    votePass.clear()
    qc.removeQueries({ queryKey: guestKeys.all })
  }, [revoked, qc])

  const back = () => navigate('/vote')

  if (!pass || revoked) return <Navigate to="/vote" replace />
  if (isLoading) {
    return (
      <GuestShell onBack={back} title="투표">
        <Spinner />
      </GuestShell>
    )
  }
  if (!election) {
    return (
      <GuestShell onBack={back} title="투표">
        <CenterNote
          title="이 투표를 열 수 없어요"
          hint={error instanceof Error ? error.message : '목록으로 돌아가 다시 골라 주세요.'}
          actionLabel="목록으로"
          onAction={back}
        />
      </GuestShell>
    )
  }

  return (
    <ElectionBallotView
      election={election}
      assembly={assemblyProgress(home?.elections, election.assembly_id, id)}
      Shell={GuestShell}
      onBack={back}
      onOpenElection={(eid) => navigate(`/vote/${eid}`)}
      onVote={({ candidateIds, abstain }) => vote.mutateAsync({ id: election.id, candidateIds, abstain })}
      votePending={vote.isPending}
    />
  )
}

export default VoteElection
