// 로그인 성공 뒤의 공통 마무리 — 아이디 로그인(Login)과 카카오 로그인(KakaoCallback)이 같이 쓴다.
// 세션 확정 → 캐시 초기화 → 푸시 복원 → 홈 선요청 → 마중 연출과 함께 화면 전환.
import type { QueryClient } from '@tanstack/react-query'
import type { NavigateFunction } from 'react-router-dom'
import type { LoginResponse } from '../../api/auth'
import { establishSession } from '../../utils/auth'
import { restorePushSubscriptionForUser } from '../../utils/pushNotification'
import { playWelcomeTransition, type WelcomeTransitionOptions } from '../../utils/welcomeTransition'
import { prefetchTodayMeditation } from '../../hooks/useDailyMeditation'
import { prefetchTodayReadings } from '../../hooks/useBiblePlan'
import { loadHome } from '../../utils/homeChunk'
import { redirectAfterLogin } from '../../utils/redirectAfterLogin'

interface CompleteLoginOptions {
  data: LoginResponse
  /** 백엔드가 username 을 돌려주지 않을 때 쓸 값 (입력한 아이디) */
  fallbackUsername: string
  queryClient: QueryClient
  navigate: NavigateFunction
  language: WelcomeTransitionOptions['language']
  /** 마중 모먼트의 번짐 원점 — 없으면 화면 가운데에서 퍼진다 */
  originEl?: HTMLElement | null
}

export const completeLogin = ({
  data,
  fallbackUsername,
  queryClient,
  navigate,
  language,
  originEl,
}: CompleteLoginOptions): void => {
  // 토큰·세션 사용자 정보 저장 + 이전 사용자 캐시 제거
  establishSession(data, fallbackUsername)

  // React Query 캐시 초기화 (메모리 캐시)
  queryClient.clear()

  // 같은 사용자가 이전 세션에서 푸시 알림을 켜뒀다면 자동으로 재구독.
  // 로그아웃 시 브라우저 구독은 정리되지만 사용자별 'push_pref_<username>'
  // 플래그는 localStorage에 남아있어 복원이 가능하다. 다른 사용자로 로그인하면
  // 그 사용자의 플래그가 따로 적용되므로 사용자 간 격리는 유지된다.
  // 화면 전환을 막지 않도록 await 없이 백그라운드로 복원한다.
  const loggedInUsername = data.username || fallbackUsername
  restorePushSubscriptionForUser(loggedInUsername).catch((pushError) => {
    console.warn('로그인 후 푸시 자동 복원 중 에러 (무시):', pushError)
  })

  // 저장된 리다이렉트 경로가 있으면 그곳으로, 없으면 홈으로
  const redirectPath = redirectAfterLogin.consume()

  // 홈으로 갈 때는 오늘의 묵상·오늘의 읽기 카드를 마중 연출 동안 미리 받아 둔다 —
  // 방금 캐시를 비워서, 안 그러면 홈에 도착해 말씀 자리는 스켈레톤으로 기다리고
  // 읽기 플랜 카드는 뒤늦게 끼어든다.
  if (!redirectPath || redirectPath === '/') {
    void prefetchTodayMeditation(queryClient)
    void prefetchTodayReadings(queryClient)
  }
  // 홈 피드 청크는 메인 번들 밖 — 마중 연출이 도는 동안 받아 두면 도착 즉시 그린다
  void loadHome()

  // 마중 모먼트 — 이름을 부르며 맞아주는 짧은 환대 연출.
  // 라우트 교체는 화면이 브랜드색으로 덮인 정점에 실행돼 보이지 않고,
  // 연출이 어떤 이유로 실패해도 내부에서 navigate를 정확히 한 번 보장한다.
  playWelcomeTransition({
    name: data.full_name || loggedInUsername,
    username: loggedInUsername,
    language,
    originEl,
    onNavigate: () => navigate(redirectPath || '/', { replace: true }),
  })
}
