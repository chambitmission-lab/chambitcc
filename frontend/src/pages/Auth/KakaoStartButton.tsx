// "카카오로 시작하기" — 로그인·회원가입 화면의 제출 버튼 아래.
// 백엔드에 카카오 키가 설정돼 있을 때만 그린다(없으면 아무것도 그리지 않아 화면이 예전 그대로다).
// 색은 카카오 브랜드 가이드 고정값(노랑 #FEE500 위 검은 말풍선) — 다크에서도 바꾸지 않는다.
import { useQuery } from '@tanstack/react-query'
import { getSocialProviders } from '../../api/socialAuth'
import { authKeys } from '../../hooks/queryKeys'
import { useLanguage } from '../../contexts/LanguageContext'
import { startKakaoAuth } from '../../utils/kakaoLogin'
import KakaoIcon from '../../components/icons/KakaoIcon'

const KakaoStartButton = ({ disabled = false }: { disabled?: boolean }) => {
  const { t } = useLanguage()
  // 조회 실패는 로그인 자체를 막지 않는다 — 버튼만 생략된다
  const { data } = useQuery({
    queryKey: authKeys.socialProviders(),
    queryFn: getSocialProviders,
    // 매번 새로 묻는다 — 이 값은 로컬에 저장(persist)되지 않고(main.tsx), 예전에 저장된 값이 복원돼도
    // 바로 다시 받는다. 처음엔 staleTime: Infinity 였는데, 서버에 키를 넣기 전에 로그인 화면을 본
    // 브라우저가 "카카오 없음"을 저장해 두고 영영 다시 묻지 않아 버튼이 나오지 않았다.
    staleTime: 0,
    retry: false,
  })
  const clientId = data?.kakao?.client_id
  if (!clientId) return null

  return (
    <>
      <div className="auth-or" aria-hidden="true">
        <span>{t('kakaoOr')}</span>
      </div>
      <button
        type="button"
        disabled={disabled}
        onClick={() => startKakaoAuth('login', clientId)}
        className="auth-kakao w-full h-[52px] flex items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold active:scale-[0.98] transition-transform duration-200 disabled:opacity-60 disabled:cursor-not-allowed disabled:active:scale-100"
      >
        <KakaoIcon size={19} />
        {t('kakaoStart')}
      </button>
    </>
  )
}

export default KakaoStartButton
