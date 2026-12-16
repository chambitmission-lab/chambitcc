// 초대 쪽지 도착 화면 (M3) — /groups/note/:token?pick=N
// 카톡 쪽지 카드의 [콜]·[무조건] 버튼(또는 카드 그림)을 누르면 여기로 온다(/g/{token}/N → Pages Function).
// 같은 쪽지를 크게 보여 주고, 고른 칸에 빨간 펜으로 체크를 그은 뒤 바로 들어가게 한다.
// 고르지 않고 왔으면(카드 그림·링크 복사) 쪽지 밑 세 답 중 하나를 누르면 체크가 그어진다.
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { fetchInviteNote } from '../../api/group'
import { useJoinGroup } from '../../hooks/useGroups'
import { isAuthenticated } from '../../utils/auth'
import { startKakaoAuth } from '../../utils/kakaoLogin'
import { redirectAfterLogin } from '../../utils/redirectAfterLogin'
import { toastFeedback } from '../../utils/toast'
import KakaoIcon from '../../components/icons/KakaoIcon'
import { useSocialProviders } from '../Auth/useSocialProviders'
import { timePhrase } from './components/inviteNote/inviteNoteText'
import './components/inviteNote/inviteNote.css'

const InviteNoteArrival = () => {
  const navigate = useNavigate()
  const { token = '' } = useParams<{ token: string }>()
  const [params] = useSearchParams()
  const initial = Number(params.get('pick'))
  const [pick, setPick] = useState<number | null>(initial >= 1 && initial <= 3 ? initial : null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['groups', 'invite-note', token],
    queryFn: () => fetchInviteNote(token),
    enabled: token.length >= 8,
    retry: false,
    staleTime: 60_000,
  })
  const note = data?.data
  const joinGroup = useJoinGroup(toastFeedback({ error: '기도방에 들어가지 못했어요' }))
  const kakaoClientId = useSocialProviders().data?.kakao?.client_id
  const loggedIn = isAuthenticated()

  const here = `/groups/note/${token}${pick ? `?pick=${pick}` : ''}`

  const handleJoin = async () => {
    if (!note) return
    try {
      const res = await joinGroup.mutateAsync({ invite_code: note.invite_code })
      navigate(`/groups/${res.data.id}`, { replace: true })
    } catch {
      /* 토스트는 훅에서 */
    }
  }

  const handleKakao = () => {
    if (!kakaoClientId) return
    redirectAfterLogin.set(here)
    startKakaoAuth('login', kakaoClientId)
  }

  const handleLogin = () => {
    redirectAfterLogin.set(here)
    navigate('/login')
  }

  if (isLoading) {
    return (
      <div className="inote-arrive">
        <div className="inote-arrive__skeleton animate-pulse" />
      </div>
    )
  }

  if (error || !note) {
    return (
      <div className="inote-arrive">
        <div className="inote-arrive__empty">
          <p className="inote-arrive__title">쪽지를 찾지 못했어요</p>
          <p className="inote-arrive__sub">링크가 잘렸거나 지워진 쪽지예요</p>
          <button type="button" className="inote-arrive__ghost" onClick={() => navigate('/groups')}>
            기도방 둘러보기
          </button>
        </div>
      </div>
    )
  }

  const picked = pick ? note.choices[pick - 1] : null
  const spot = pick ? note.picks[pick - 1] : null
  const time = timePhrase(note.prayer_time)

  return (
    <div className="inote-arrive">
      <p className="inote-arrive__from">{note.sender_name}님이 보낸 쪽지</p>

      <div className="inote-arrive__paper" style={{ aspectRatio: `${note.image_width} / ${note.image_height}` }}>
        <img src={note.image_url} alt={`${note.sender_name}님의 쪽지: ${note.line}`} />
        {spot && (
          // 빨간 펜 체크 — 고른 칸 위에, 칸보다 살짝 크게 삐져나오게
          <svg
            key={pick}
            className="inote-check"
            viewBox="0 0 40 40"
            style={{ left: `${spot.x * 100}%`, top: `${spot.y * 100}%` }}
            aria-hidden="true"
          >
            <path d="M6 21 C 10 24, 13 28, 16 33 C 21 22, 28 12, 37 4" />
          </svg>
        )}
      </div>

      {!picked && (
        <div className="inote-arrive__choose">
          <p>하나만 골라 주세요</p>
          <div>
            {note.choices.map((c, i) => (
              <button key={i} type="button" onClick={() => setPick(i + 1)}>
                {c}
              </button>
            ))}
          </div>
        </div>
      )}

      {picked && (
        <h1 className="inote-arrive__title">
          {picked}! <br />
          {note.group.name}에 들어갈게요
        </h1>
      )}

      <div className="inote-arrive__stats">
        <div>
          <span>식구</span>
          <b>{note.group.member_count}명</b>
        </div>
        <div>
          <span>함께 기도</span>
          <b>{time ? `매일 ${time}` : '언제든'}</b>
        </div>
      </div>

      <div className="inote-arrive__actions">
        {note.group.is_member ? (
          <button type="button" className="inote-arrive__primary" onClick={() => navigate(`/groups/${note.group.id}`, { replace: true })}>
            이미 함께하고 있어요 · 기도방으로 가기
          </button>
        ) : loggedIn ? (
          <button type="button" className="inote-arrive__primary" onClick={() => void handleJoin()} disabled={joinGroup.isPending}>
            {joinGroup.isPending ? '들어가는 중…' : '기도방 들어가기'}
          </button>
        ) : (
          <>
            {kakaoClientId && (
              <button type="button" className="inote-kakao" onClick={handleKakao}>
                <KakaoIcon size={20} />
                카카오로 시작하고 들어가기
              </button>
            )}
            <button type="button" className={kakaoClientId ? 'inote-arrive__ghost' : 'inote-arrive__primary'} onClick={handleLogin}>
              {kakaoClientId ? '이미 회원이에요 · 로그인' : '로그인하고 들어가기'}
            </button>
          </>
        )}
      </div>
    </div>
  )
}

export default InviteNoteArrival
