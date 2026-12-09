// 켜져 있는 외부 로그인(카카오) 조회 — 로그인·회원가입 화면의 카카오 버튼과 계정 설정의 연결 행이 같이 쓴다.
//
// 매번 새로 묻되(staleTime 0), 지난번에 받은 앱 키를 기억해 두고 응답을 기다리는 동안 먼저 보여준다 —
// 안 그러면 화면이 뜬 뒤 "또는 + 노란 버튼"이 한 박자 늦게 끼어든다.
// 기억하는 건 "있음"뿐이다. React Query persist 에서 이 쿼리를 뺀 이유(main.tsx)가 서버에 키를 넣기 전에
// 저장된 "없음"이 영영 복원되던 일이라, "없음"은 저장하지 않고 응답이 "없음"이면 기억도 지운다.
// (기억한 키가 틀려도 응답이 오면 곧바로 바로잡힌다 — 앱 키는 공개 값이라 저장해도 무방하다.)
import { useQuery } from '@tanstack/react-query'
import { getSocialProviders, type SocialProviders } from '../../api/socialAuth'
import { authKeys } from '../../hooks/queryKeys'
import { safeStorage } from '../../utils/safeStorage'

const KAKAO_CLIENT_ID_KEY = 'kakao_client_id_hint'

const fetchAndRemember = async (): Promise<SocialProviders> => {
  const data = await getSocialProviders()
  const clientId = data.kakao?.client_id
  if (clientId) safeStorage.set(KAKAO_CLIENT_ID_KEY, clientId)
  else safeStorage.remove(KAKAO_CLIENT_ID_KEY)
  return data
}

const rememberedProviders = (): SocialProviders | undefined => {
  const clientId = safeStorage.get(KAKAO_CLIENT_ID_KEY)
  return clientId ? { kakao: { client_id: clientId } } : undefined
}

export const useSocialProviders = () =>
  useQuery({
    queryKey: authKeys.socialProviders(),
    queryFn: fetchAndRemember,
    staleTime: 0,
    // 조회 실패는 로그인 자체를 막지 않는다 — 버튼만 생략된다
    retry: false,
    placeholderData: rememberedProviders,
  })
