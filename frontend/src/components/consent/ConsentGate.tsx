// 기존 회원 재동의 — 약관 도입(2026-12-15) 전에 가입했거나 약관이 바뀐 회원에게 한 번 묻는다.
//
// /auth/me 의 consent_needed 가 true 면 동의 창을 띄운다. 창은 바깥을 눌러도 닫히지 않고,
// 동의하거나 로그아웃하는 길만 있다. 약관 글을 읽는 /terms·/privacy 와 로그인·가입 화면에선 띄우지 않는다.
// 창 본체(체크 목록·약관 글)는 필요할 때만 받는다 — 대부분의 회원은 한 번 동의하면 다시 볼 일이 없다.
import { lazy, Suspense } from 'react'
import { useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getMe } from '../../api/account'
import { accountKeys } from '../../hooks/queryKeys'
import { isAuthenticated } from '../../utils/auth'

const ConsentRenewModal = lazy(() => import('./ConsentRenewModal'))

const SKIP_PATHS = ['/login', '/register', '/oauth/kakao', '/terms', '/privacy']

const ConsentGate = () => {
  // 라우트가 바뀔 때마다 다시 그려져 로그인 직후에도 바로 확인한다
  const { pathname } = useLocation()
  const authed = isAuthenticated()
  const { data: me } = useQuery({
    queryKey: accountKeys.me(),
    queryFn: getMe,
    enabled: authed,
    staleTime: 5 * 60_000,
    retry: false,
  })

  if (!authed || !me?.consent_needed || SKIP_PATHS.includes(pathname)) return null
  return (
    <Suspense fallback={null}>
      <ConsentRenewModal />
    </Suspense>
  )
}

export default ConsentGate
